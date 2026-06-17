// ─── Message Types ───

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  status: 'stored' | 'processing' | 'completed' | 'error';
  resultHidden: boolean; // true = result exists but user hasn't clicked "Result" to reveal it
  toolCall?: {
    id: string;
    name: string;
    arguments: string;
  };
  result?: string; // AI-generated result or tool result, stored but not shown until user requests
  errorMessage?: string;
}

// ─── Token Types ───

export interface TokenUsageRecord {
  id: string;
  messageId: string;
  tokensUsed: number;
  timestamp: number;
  action: string; // e.g. "tool_call", "token_gen"
}

// ─── JSON Helper Types ───

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue }
  | JsonValue[];

// ─── Unified Protocol Event Types ───

export type ProtocolMessageType =
  | 'USER_MESSAGE'
  | 'TOKEN'
  | 'TOOL_CALL'
  | 'TOOL_RESULT'
  | 'CONTEXT_SNAPSHOT'
  | 'STREAM_END'
  | 'PING'
  | 'PONG'
  | 'ERROR'
  | 'RESUME'
  | 'TOOL_ACK';

export interface ProtocolEventMessage {
  type: ProtocolMessageType;
  payload?: Record<string, unknown>;
  timestamp: number;
  seq: number;
}
export type ProtocolMessage = ProtocolEventMessage;
