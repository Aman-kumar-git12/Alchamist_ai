'use client';

import React, { useState } from 'react';
import { useChatStore } from '../../store/chatSlice';
import { useTokenStore } from '../../store/tokenSlice';
import { useTimelineStore } from '../../store/timelineSlice';
import {
  Database,
  Trash2,
  X,
  FileJson,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '../../lib/cn';

function escapeHTML(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function highlightJSON(json: string) {
  if (!json) return '';
  const escaped = escapeHTML(json);
  return escaped.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g, function (match) {
    let cls = 'text-amber-400'; // number
    if (/^"/.test(match)) {
      if (/:$/.test(match)) {
        cls = 'text-violet-300 font-semibold'; // key
      } else {
        cls = 'text-emerald-400'; // string
      }
    } else if (/true|false/.test(match)) {
      cls = 'text-blue-400'; // boolean
    } else if (/null/.test(match)) {
      cls = 'text-gray-500'; // null
    }
    return `<span class="${cls}">${match}</span>`;
  });
}

export function ContextPanel({ onClose }: { onClose: () => void }) {
  const messages = useChatStore((s) => s.messages);
  const clearMessages = useChatStore((s) => s.clearMessages);
  const tokenBalance = useTokenStore((s) => s.balance);
  const tokenHistory = useTokenStore((s) => s.history);
  const clearTokens = useTokenStore((s) => s.clearHistory);
  const clearTimeline = useTimelineStore((s) => s.clearEvents);

  const [copied, setCopied] = useState(false);

  const totalTokensUsed = tokenHistory.reduce((sum, t) => sum + t.tokensUsed, 0);
  const latestTimestamp = messages.length > 0 ? messages[messages.length - 1].timestamp : 0;

  const handleClearAll = () => {
    if (confirm('Are you sure you want to clear all messages, tokens, and timeline history?')) {
      clearMessages();
      clearTokens();
      clearTimeline();
    }
  };

  // Build the full context state object containing all message contents and histories
  const contextSnapshot = {
    metadata: {
      timestamp: latestTimestamp,
      totalMessages: messages.length,
      tokenBalance,
      totalTokensUsed,
    },
    messages: messages.map(m => ({
      id: m.id,
      role: m.role,
      status: m.status,
      content: m.content,
      toolCall: m.toolCall,
      result: m.result,
      resultHidden: m.resultHidden,
      timestamp: m.timestamp,
    })),
    tokenHistory: tokenHistory,
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(JSON.stringify(contextSnapshot, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="flex flex-col h-full text-gray-300 animate-fade-in"
      style={{ background: 'linear-gradient(180deg, #08080e 0%, #0a0a0f 100%)' }}
    >
      {/* Header */}
      <div className="p-4 border-b border-white/5 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-violet-500/20 to-pink-500/20 flex items-center justify-center">
            <Database size={13} className="text-violet-400" />
          </div>
          <span className="font-semibold text-sm text-gray-200">Context (JSON)</span>
        </div>
        <div className="flex items-center gap-2">
          {/* Copy Button */}
          <button
            onClick={handleCopy}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-medium border transition-all duration-300",
              copied
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                : "bg-white/[0.02] border-white/5 text-gray-400 hover:text-gray-200 hover:bg-white/5"
            )}
            title="Copy Context JSON"
          >
            {copied ? (
              <>
                <CheckCircle2 size={12} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <FileJson size={12} />
                <span>Copy JSON</span>
              </>
            )}
          </button>

          {/* Clear Button */}
          <button
            onClick={handleClearAll}
            className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all"
            title="Clear all data"
          >
            <Trash2 size={14} />
          </button>
          
          {/* Close Button (mobile/tablet layout) */}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-600 hover:text-gray-300 hover:bg-white/5 transition-all lg:hidden"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* JSON Viewer */}
      <div className="flex-1 overflow-auto p-4 custom-scrollbar font-mono text-[10px] leading-relaxed bg-black/10 selection:bg-violet-500/30">
        <pre
          className="whitespace-pre-wrap break-all"
          dangerouslySetInnerHTML={{ __html: highlightJSON(JSON.stringify(contextSnapshot, null, 2)) }}
        />
      </div>
    </div>
  );
}
