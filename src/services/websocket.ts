import { ProtocolMessage } from '../types/protocol';
import { ConnectionFSM } from '../state-machine/connectionFSM';
import { ProtocolEngine } from './protocol';

type WSMessageHandler = (msg: ProtocolMessage) => void;

export class WebSocketManager {
  private url: string;
  private ws: WebSocket | null = null;
  private fsm: ConnectionFSM;
  private protocolEngine: ProtocolEngine;
  
  private reconnectAttempts = 0;
  private readonly maxReconnectInterval = 10000; // 10s
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  
  private onMessageDelivered: WSMessageHandler;

  constructor(url: string, fsm: ConnectionFSM, onMessageDelivered: WSMessageHandler) {
    this.url = url;
    this.fsm = fsm;
    this.onMessageDelivered = onMessageDelivered;

    // Initialize the protocol engine
    this.protocolEngine = new ProtocolEngine((msg) => {
      this.onMessageDelivered(msg);
    });
  }

  public simulateIncomingMessage(message: ProtocolMessage): void {
    this.protocolEngine.processIncoming(message);
  }

  public connect(): void {
    if (this.fsm.getState() === 'CONNECTED' || this.fsm.getState() === 'CONNECTING') return;

    this.fsm.dispatch({ type: 'INITIATE_CONNECTION' });
    this.establishConnection();
  }

  private establishConnection(): void {
    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = this.handleOpen.bind(this);
      this.ws.onmessage = this.handleMessage.bind(this);
      this.ws.onclose = this.handleClose.bind(this);
      this.ws.onerror = this.handleError.bind(this);
    } catch (err) {
      console.error('Failed to create WebSocket:', err);
      this.fsm.dispatch({ type: 'RECEIVE_ERROR', payload: err });
      this.scheduleReconnect();
    }
  }

  private handleOpen(): void {
    this.reconnectAttempts = 0; // Reset backoff on successful connect
    
    // If we are recovering from a reconnect, we need to send RESUME instead of just marking CONNECTED
    if (this.fsm.getState() === 'RECONNECTING') {
      this.fsm.dispatch({ type: 'CONNECTION_ESTABLISHED' }); // Goes to RESUMING
      
      const lastSeq = this.protocolEngine.getHighestProcessedSeq();
      const resumeMessage: ProtocolMessage = {
        type: 'RESUME',
        seq: lastSeq + 1, // Doesn't matter as long as server handles RESUME seq uniquely or ignores
        timestamp: Date.now(),
        payload: { lastProcessedSeq: lastSeq },
      };
      this.sendMessage(resumeMessage);

      // We optimistically assume RESUME is successful for this implementation.
      // A robust server would send an ACK for resume.
      this.fsm.dispatch({ type: 'RESUME_SUCCESS' });
    } else {
      this.fsm.dispatch({ type: 'CONNECTION_ESTABLISHED' });
    }
  }

  private handleMessage(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data) as ProtocolMessage;

      // Handle Ping/Pong gracefully without putting through sequence engine
      if (data.type === 'PING') {
        const pongMessage: ProtocolMessage = {
          type: 'PONG',
          seq: 0,
          timestamp: Date.now(),
        };
        this.sendMessage(pongMessage);
        return; // Don't forward PING to application layer
      }

      if (data.type === 'ERROR') {
        this.fsm.dispatch({ type: 'RECEIVE_ERROR', payload: data.payload });
      } else if (data.type === 'TOKEN') {
        this.fsm.dispatch({ type: 'RECEIVE_TOKEN' });
      } else if (data.type === 'TOOL_CALL') {
        this.fsm.dispatch({ type: 'RECEIVE_TOOL_CALL' });
        // Automatically send TOOL_ACK
        const ackMessage: ProtocolMessage = {
          type: 'TOOL_ACK',
          seq: -1, // ACKs often don't need seq, or server assigns
          timestamp: Date.now(),
          payload: { toolCallId: data.payload?.toolCallId },
        };
        this.sendMessage(ackMessage);
      } else if (data.type === 'TOOL_RESULT') {
        this.fsm.dispatch({ type: 'RECEIVE_TOOL_RESULT' });
      } else if (data.type === 'STREAM_END') {
        this.fsm.dispatch({ type: 'RECEIVE_STREAM_END' });
      }

      // Hand over to sequencer
      this.protocolEngine.processIncoming(data);
    } catch (err) {
      console.error('Failed to parse WS message:', err);
    }
  }

  private handleClose(): void {
    if (this.fsm.getState() === 'DISCONNECTED') return; // Expected close
    this.fsm.dispatch({ type: 'CONNECTION_DROPPED' });
    this.scheduleReconnect();
  }

  private handleError(): void {
    // Browsers don't give much info in WS error event
    this.fsm.dispatch({ type: 'RECEIVE_ERROR', payload: 'WebSocket Error' });
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }

    // Exponential backoff: 500ms, 1s, 2s, 4s, 8s, 10s max
    const backoffTable = [500, 1000, 2000, 4000, 8000];
    const delay = this.reconnectAttempts < backoffTable.length
      ? backoffTable[this.reconnectAttempts]
      : this.maxReconnectInterval;

    this.reconnectAttempts++;

    console.log(`[WebSocket] Scheduling reconnect in ${delay}ms...`);
    this.reconnectTimeout = setTimeout(() => {
      this.fsm.dispatch({ type: 'INITIATE_RECONNECT' });
      this.establishConnection();
    }, delay);
  }

  public sendMessage(msg: ProtocolMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      console.warn('Tried to send message without open connection:', msg);
    }
  }

  public disconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    this.fsm.dispatch({ type: 'FORCE_DISCONNECT' });
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
