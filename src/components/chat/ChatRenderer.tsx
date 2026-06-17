'use client';

import React, { useEffect, useRef } from 'react';
import { useChatStore } from '../../store/chatSlice';
import { useWebSocketStore } from '../../store/websocketSlice';
import { cn } from '../../lib/cn';
import { ChatMessage } from '../../types/protocol';
import {
  Send,
  Sparkles,
  Bot,
  User,
  Eye,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Cpu,
} from 'lucide-react';

// ─── Individual Message Bubble ───
const MessageBubble = React.memo(
  ({
    message,
    onToolCall,
    onGetResult,
  }: {
    message: ChatMessage;
    onToolCall: (msg: ChatMessage) => void;
    onGetResult: (msg: ChatMessage) => void;
  }) => {
    const isUser = message.role === 'user';

    return (
      <div className="flex flex-col w-full mb-6 animate-slide-up">
        <div className={cn('flex w-full gap-3', isUser ? 'justify-end' : 'justify-start')}>
          <div className={cn('flex max-w-[80%] gap-3', isUser ? 'flex-row-reverse' : 'flex-row')}>
            {/* Avatar */}
            <div className="flex-shrink-0 mt-1">
              {isUser ? (
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-gray-600 to-gray-700 flex items-center justify-center text-white shadow-lg">
                  <User size={14} />
                </div>
              ) : (
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-violet-500/20">
                  <Bot size={14} />
                </div>
              )}
            </div>

            {/* Content bubble */}
            <div className="flex flex-col gap-2 min-w-0">
              <div
                className={cn(
                  'px-4 py-3 rounded-2xl whitespace-pre-wrap leading-relaxed text-sm shadow-md',
                  isUser
                    ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white rounded-tr-md'
                    : 'bg-gray-800/70 text-gray-100 rounded-tl-md border border-white/5'
                )}
              >
                {message.content}
              </div>

              {/* Status & Action triggers (underneath user messages) */}
              {isUser && (
                <div className="flex flex-wrap items-center gap-2 mt-0.5 justify-end">
                  {/* Status Badge */}
                  {message.status === 'processing' && (
                    <span className="flex items-center gap-1.5 text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full font-mono">
                      <Loader2 size={10} className="animate-spin" />
                      processing...
                    </span>
                  )}
                  {message.status === 'completed' && message.resultHidden && (
                    <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full font-mono">
                      <CheckCircle2 size={10} />
                      ready
                    </span>
                  )}
                  {message.status === 'error' && (
                    <span className="flex items-center gap-1.5 text-[10px] text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full font-mono">
                      <AlertCircle size={10} />
                      {message.errorMessage || 'error'}
                    </span>
                  )}

                  {/* Manual trigger buttons */}
                  {message.status === 'stored' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onToolCall(message)}
                        className="flex items-center gap-1.5 text-[10px] font-medium text-violet-300 bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/20 px-2.5 py-1 rounded-full transition-all"
                      >
                        <Cpu size={10} />
                        Tool Call
                      </button>
                    </div>
                  )}

                  {message.status === 'completed' && message.resultHidden && (
                    <button
                      onClick={() => onGetResult(message)}
                      className="flex items-center gap-1.5 text-[10px] font-medium text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 px-2.5 py-1 rounded-full transition-all"
                    >
                      <Eye size={10} />
                      Show Result
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Streamed Token Preview (shown directly in center chat when message has hidden result) */}
        {isUser && message.result && message.resultHidden && (
          <div className="mt-3 ml-11 max-w-[80%] glass-panel border border-violet-500/15 rounded-xl p-3 bg-violet-500/5 animate-fade-in self-start">
            <div className="flex items-center justify-between gap-4 border-b border-white/[0.04] pb-2 mb-2">
              <span className="text-[10px] font-mono text-violet-400 uppercase tracking-widest flex items-center gap-1.5">
                <Loader2 size={10} className={cn('text-violet-400', message.status === 'processing' && 'animate-spin')} />
                {message.status === 'processing' ? 'Streaming tokens...' : 'Tokens Loaded (Hidden)'}
              </span>
              <button
                onClick={() => onGetResult(message)}
                className="flex items-center gap-1 text-[9px] font-medium text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 px-2 py-0.5 rounded-md transition-all"
              >
                <Eye size={9} />
                Show Result
              </button>
            </div>
            <div className="text-xs text-gray-300 font-mono whitespace-pre-wrap leading-relaxed max-h-[160px] overflow-y-auto custom-scrollbar pr-1">
              {message.result}
            </div>
          </div>
        )}
      </div>
    );
  }
);
MessageBubble.displayName = 'MessageBubble';

// ─── Chat Panel ───
export function ChatPanel({
  onToolCall,
  onGetResult,
  input,
  setInput,
  onSubmit,
}: {
  onToolCall: (message: ChatMessage) => void;
  onGetResult: (message: ChatMessage) => void;
  input: string;
  setInput: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const messages = useChatStore((s) => s.messages);
  const connected = useWebSocketStore((s) => s.connected);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll on message changes
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages]);

  return (
    <div
      className="flex flex-col h-full overflow-hidden relative noise-bg"
      style={{ background: 'linear-gradient(180deg, #0c0c14 0%, #0a0a0f 50%, #0d0c16 100%)' }}
    >
      {/* Conversation List */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6 custom-scrollbar relative z-10">
        <div className="max-w-3xl mx-auto w-full flex flex-col min-h-full">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center flex-1 text-center animate-fade-in py-12">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500/20 to-blue-500/20 border border-violet-500/10 flex items-center justify-center mb-5">
                <Sparkles size={28} className="text-violet-400" />
              </div>
              <h2 className="text-lg font-semibold text-gray-300 mb-2">AI Agent Console</h2>
              <p className="text-sm text-gray-500 max-w-sm leading-relaxed">
                Step through the protocol using the Flow Controls:
                <br />
                <span className="text-blue-400 font-medium">User Message</span> ➔
                <span className="text-amber-400 font-medium">Token</span> ➔
                <span className="text-purple-400 font-medium">Tool Call</span> ➔
                <span className="text-emerald-400 font-medium">Result</span>
              </p>
            </div>
          )}
          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              onToolCall={onToolCall}
              onGetResult={onGetResult}
            />
          ))}
        </div>
      </div>

      {/* Input Form Bar */}
      <div className="relative z-10 px-6 pb-5 pt-3">
        <form onSubmit={onSubmit} className="relative max-w-3xl mx-auto">
          <div className="flex items-center gap-3 glass-panel rounded-2xl p-1.5 shadow-2xl shadow-black/40 focus-within:border-violet-500/30 transition-all duration-300">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 bg-transparent text-gray-100 placeholder-gray-500 px-3.5 py-3 focus:outline-none text-sm"
            />

            {/* Connection indicator dot */}
            <div className="flex items-center gap-1.5 text-[10px] text-gray-500 mr-1 flex-shrink-0">
              <span className={cn('w-1.5 h-1.5 rounded-full', connected ? 'bg-emerald-400' : 'bg-red-500 animate-pulse')} />
              <span className="hidden sm:inline">{connected ? 'Live' : 'Offline'}</span>
            </div>

            <button
              type="submit"
              disabled={!input.trim()}
              className={cn(
                'w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 flex-shrink-0',
                input.trim()
                  ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-lg shadow-violet-500/25 hover:scale-105 active:scale-95'
                  : 'bg-gray-800/50 text-gray-600 cursor-not-allowed'
              )}
            >
              <Send size={16} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
