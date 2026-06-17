import { describe, it, expect, vi } from 'vitest';
import { ProtocolEngine } from '../src/services/protocol';
import { ConnectionFSM } from '../src/state-machine/connectionFSM';
import type { ProtocolMessage } from '../src/types/protocol';

describe('ProtocolEngine', () => {
  it('should deliver sequential messages immediately', () => {
    const onMessage = vi.fn();
    const engine = new ProtocolEngine(onMessage);

    const firstMessage: ProtocolMessage = { type: 'USER_MESSAGE', seq: 1, timestamp: 0, payload: { content: 'test' } };
    engine.processIncoming(firstMessage);
    expect(onMessage).toHaveBeenCalledTimes(1);
    expect(engine.getHighestProcessedSeq()).toBe(1);

    const secondMessage: ProtocolMessage = { type: 'TOKEN', seq: 2, timestamp: 0, payload: { token: 'a', messageId: '1' } };
    engine.processIncoming(secondMessage);
    expect(onMessage).toHaveBeenCalledTimes(2);
    expect(engine.getHighestProcessedSeq()).toBe(2);
  });

  it('should buffer out-of-order messages and deliver when ready', () => {
    const onMessage = vi.fn();
    const engine = new ProtocolEngine(onMessage);

    // Receive seq 3 before seq 1 and 2
    engine.processIncoming({ type: 'TOKEN', seq: 3, timestamp: 0, payload: { token: 'b', messageId: '1' } });
    expect(onMessage).not.toHaveBeenCalled(); // Buffered
    
    // Receive seq 1
    engine.processIncoming({ type: 'USER_MESSAGE', seq: 1, timestamp: 0, payload: { content: 'hello' } });
    expect(onMessage).toHaveBeenCalledTimes(1); // Only 1 processed, 3 is still buffered (missing 2)

    // Receive seq 2
    engine.processIncoming({ type: 'TOKEN', seq: 2, timestamp: 0, payload: { token: 'a', messageId: '1' } });
    
    // Should now process 2, and then immediately flush the buffer to process 3
    expect(onMessage).toHaveBeenCalledTimes(3);
    expect(engine.getHighestProcessedSeq()).toBe(3);
  });

  it('should drop duplicate messages', () => {
    const onMessage = vi.fn();
    const engine = new ProtocolEngine(onMessage);

    const duplicateMessage: ProtocolMessage = { type: 'USER_MESSAGE', seq: 1, timestamp: 0, payload: { content: 'a' } };
    engine.processIncoming(duplicateMessage);
    engine.processIncoming(duplicateMessage);

    expect(onMessage).toHaveBeenCalledTimes(1);
  });
});

describe('ConnectionFSM', () => {
  it('should transition correctly from DISCONNECTED to CONNECTING to CONNECTED', () => {
    const fsm = new ConnectionFSM();
    expect(fsm.getState()).toBe('DISCONNECTED');

    fsm.dispatch({ type: 'INITIATE_CONNECTION' });
    expect(fsm.getState()).toBe('CONNECTING');

    fsm.dispatch({ type: 'CONNECTION_ESTABLISHED' });
    expect(fsm.getState()).toBe('CONNECTED');
  });

  it('should ignore invalid transitions', () => {
    const fsm = new ConnectionFSM();
    // Cannot receive token when disconnected
    fsm.dispatch({ type: 'RECEIVE_TOKEN' });
    expect(fsm.getState()).toBe('DISCONNECTED');
  });

  it('should handle tool calls correctly', () => {
    const fsm = new ConnectionFSM();
    fsm.dispatch({ type: 'INITIATE_CONNECTION' });
    fsm.dispatch({ type: 'CONNECTION_ESTABLISHED' });
    
    fsm.dispatch({ type: 'RECEIVE_TOKEN' });
    expect(fsm.getState()).toBe('STREAMING');

    fsm.dispatch({ type: 'RECEIVE_TOOL_CALL' });
    expect(fsm.getState()).toBe('TOOL_CALL_PENDING');

    fsm.dispatch({ type: 'RECEIVE_TOOL_RESULT' });
    expect(fsm.getState()).toBe('STREAMING');

    fsm.dispatch({ type: 'RECEIVE_STREAM_END' });
    expect(fsm.getState()).toBe('CONNECTED');
  });
});
