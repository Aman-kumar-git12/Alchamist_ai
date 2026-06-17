'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useWebSocketStore } from '../store/websocketSlice';
import { useChatStore } from '../store/chatSlice';
import { useTimelineStore } from '../store/timelineSlice';
import { ProtocolMessageType } from '../types/protocol';

const WS_URL = 'ws://localhost:8080';

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shouldReconnect = useRef(true);
  const connectRef = useRef<() => void>(() => {});
  const setConnected = useWebSocketStore((s) => s.setConnected);

  // Chat Store
  const setContextSnapshot = useChatStore((s) => s.setContextSnapshot);
  const setToolCall = useChatStore((s) => s.setToolCall);
  const appendToken = useChatStore((s) => s.appendToken);
  const setMessageStatus = useChatStore((s) => s.setMessageStatus);
  const setMessageResult = useChatStore((s) => s.setMessageResult);
  const setMessageError = useChatStore((s) => s.setMessageError);
  const revealResult = useChatStore((s) => s.revealResult);

  // Timeline Store
  const addTimelineEvent = useTimelineStore((s) => s.addEvent);
  const addBatchedToken = useTimelineStore((s) => s.addBatchedToken);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    shouldReconnect.current = true;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('[WS] Connected');
      setConnected(true);
      addTimelineEvent({
        id: `ev-conn-${Date.now()}`,
        type: 'CONNECTED',
        timestamp: Date.now(),
        detail: 'WebSocket connection established to server.mjs',
      });
      // Immediately request a context snapshot on startup
      ws.send(JSON.stringify({ type: 'CONTEXT_SNAPSHOT', payload: {}, timestamp: Date.now() }));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        const type: ProtocolMessageType = msg.type;

        switch (type) {
          case 'USER_MESSAGE': {
            const { id, content } = msg.payload;
            addTimelineEvent({
              id: `ev-user-${Date.now()}`,
              type: 'USER_MESSAGE',
              timestamp: msg.timestamp || Date.now(),
              detail: `User Message (${id}): "${content}"`,
            });
            break;
          }
          case 'TOKEN': {
            const { userMessageId, token } = msg.payload;
            appendToken(userMessageId, token);
            addBatchedToken(token);
            break;
          }
          case 'TOOL_CALL': {
            const { userMessageId, toolCall } = msg.payload;
            setToolCall(userMessageId, toolCall);
            addTimelineEvent({
              id: `ev-tool-${Date.now()}`,
              type: 'TOOL_CALL',
              timestamp: msg.timestamp || Date.now(),
              detail: `Tool Call for ${userMessageId}: ${toolCall.name} with arguments ${toolCall.arguments}`,
            });
            break;
          }
          case 'TOOL_RESULT': {
            const { userMessageId, result } = msg.payload;
            const resultText = typeof result === 'string' ? result : '';
            if (resultText) {
              setMessageResult(userMessageId, resultText);
            }
            addTimelineEvent({
              id: `ev-res-${Date.now()}`,
              type: 'TOOL_RESULT',
              timestamp: msg.timestamp || Date.now(),
              detail: `Result for ${userMessageId}: "${resultText.substring(0, 100)}..."`,
            });
            break;
          }
          case 'CONTEXT_SNAPSHOT': {
            const { messages } = msg.payload;
            setContextSnapshot(messages);
            break;
          }
          case 'STREAM_END': {
            const { userMessageId, fullContent } = msg.payload;
            setMessageStatus(userMessageId, 'completed');
            const fullText = typeof fullContent === 'string' ? fullContent : '';
            if (fullText.length > 0) {
              setMessageResult(userMessageId, fullText);
            }
            addTimelineEvent({
              id: `ev-end-${Date.now()}`,
              type: 'STREAM_END',
              timestamp: msg.timestamp || Date.now(),
              detail: `Stream ended for user message ${userMessageId}. Bytes: ${fullText.length}`,
            });
            break;
          }
          case 'ERROR': {
            const { userMessageId, message } = msg.payload as {
              userMessageId?: string;
              message?: string;
            };
            if (typeof userMessageId === 'string' && typeof message === 'string') {
              setMessageError(userMessageId, message);
            }
            addTimelineEvent({
              id: `ev-err-${Date.now()}`,
              type: 'ERROR',
              timestamp: msg.timestamp || Date.now(),
              detail: typeof message === 'string' ? message : 'Unknown backend error',
            });
            break;
          }
        }
      } catch (e) {
        console.error('[WS] Parse error:', e);
      }
    };

    ws.onclose = () => {
      setConnected(false);
      addTimelineEvent({
        id: `ev-disc-${Date.now()}`,
        type: 'DISCONNECTED',
        timestamp: Date.now(),
        detail: 'WebSocket disconnected from server.mjs',
      });
      if (shouldReconnect.current) {
        reconnectTimer.current = setTimeout(() => {
          connectRef.current();
        }, 2000);
      }
    };

    ws.onerror = () => {
      setConnected(false);
    };
  }, [
    setConnected,
    appendToken,
    setToolCall,
    setContextSnapshot,
    setMessageStatus,
    setMessageResult,
    setMessageError,
    revealResult,
    addTimelineEvent,
    addBatchedToken,
  ]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    connect();
    return () => {
      shouldReconnect.current = false;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const sendMessage = useCallback(
    (type: ProtocolMessageType, payload: Record<string, unknown>) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type, payload, timestamp: Date.now() }));
      } else {
        console.warn('[WS] WebSocket not connected');
      }
    },
    []
  );

  return { sendMessage };
}
