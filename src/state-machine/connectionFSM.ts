export type ConnectionState =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'STREAMING'
  | 'TOOL_CALL_PENDING'
  | 'RECONNECTING'
  | 'RESUMING'
  | 'ERROR';

export type FSMEvent =
  | { type: 'INITIATE_CONNECTION' }
  | { type: 'CONNECTION_ESTABLISHED' }
  | { type: 'CONNECTION_DROPPED' }
  | { type: 'RECEIVE_TOKEN' }
  | { type: 'RECEIVE_TOOL_CALL' }
  | { type: 'RECEIVE_TOOL_RESULT' }
  | { type: 'RECEIVE_STREAM_END' }
  | { type: 'RECEIVE_ERROR'; payload?: unknown }
  | { type: 'INITIATE_RECONNECT' }
  | { type: 'RESUME_SUCCESS' }
  | { type: 'FORCE_DISCONNECT' };

type TransitionMap = Partial<Record<FSMEvent['type'], ConnectionState>>;

const fsmTransitions: Record<ConnectionState, TransitionMap> = {
  DISCONNECTED: {
    INITIATE_CONNECTION: 'CONNECTING',
    INITIATE_RECONNECT: 'RECONNECTING',
  },
  CONNECTING: {
    CONNECTION_ESTABLISHED: 'CONNECTED',
    CONNECTION_DROPPED: 'DISCONNECTED',
    FORCE_DISCONNECT: 'DISCONNECTED',
    RECEIVE_ERROR: 'ERROR',
  },
  CONNECTED: {
    RECEIVE_TOKEN: 'STREAMING',
    RECEIVE_TOOL_CALL: 'TOOL_CALL_PENDING',
    CONNECTION_DROPPED: 'RECONNECTING',
    FORCE_DISCONNECT: 'DISCONNECTED',
    RECEIVE_ERROR: 'ERROR',
  },
  STREAMING: {
    RECEIVE_TOKEN: 'STREAMING',
    RECEIVE_TOOL_CALL: 'TOOL_CALL_PENDING',
    RECEIVE_STREAM_END: 'CONNECTED',
    CONNECTION_DROPPED: 'RECONNECTING',
    FORCE_DISCONNECT: 'DISCONNECTED',
    RECEIVE_ERROR: 'ERROR',
  },
  TOOL_CALL_PENDING: {
    RECEIVE_TOOL_RESULT: 'STREAMING',
    CONNECTION_DROPPED: 'RECONNECTING',
    FORCE_DISCONNECT: 'DISCONNECTED',
    RECEIVE_ERROR: 'ERROR',
  },
  RECONNECTING: {
    CONNECTION_ESTABLISHED: 'RESUMING',
    CONNECTION_DROPPED: 'RECONNECTING',
    FORCE_DISCONNECT: 'DISCONNECTED',
    RECEIVE_ERROR: 'ERROR',
  },
  RESUMING: {
    RESUME_SUCCESS: 'CONNECTED',
    CONNECTION_DROPPED: 'RECONNECTING',
    FORCE_DISCONNECT: 'DISCONNECTED',
    RECEIVE_ERROR: 'ERROR',
  },
  ERROR: {
    INITIATE_CONNECTION: 'CONNECTING',
    INITIATE_RECONNECT: 'RECONNECTING',
    FORCE_DISCONNECT: 'DISCONNECTED',
  },
};

export class ConnectionFSM {
  private currentState: ConnectionState = 'DISCONNECTED';
  private subscribers: Set<(state: ConnectionState) => void> = new Set();

  public getState(): ConnectionState {
    return this.currentState;
  }

  public dispatch(event: FSMEvent): void {
    const transitions = fsmTransitions[this.currentState];
    if (!transitions) return;

    const nextState = transitions[event.type];
    if (nextState && nextState !== this.currentState) {
      this.currentState = nextState;
      this.notify();
    }
  }

  public subscribe(callback: (state: ConnectionState) => void): () => void {
    this.subscribers.add(callback);
    callback(this.currentState);
    return () => {
      this.subscribers.delete(callback);
    };
  }

  private notify(): void {
    for (const sub of this.subscribers) {
      sub(this.currentState);
    }
  }
}

// Singleton instance for global app usage, or it could be instantiated in the store.
// We'll expose the class so it can be wrapped by Zustand.
