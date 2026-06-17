'use client';

import React, { useEffect, useState } from 'react';
import { ChatPanel } from '../components/chat/ChatRenderer';
import { ContextPanel } from '../components/context/ContextInspector';
import { TimelineRenderer } from '../components/timeline/TimelineRenderer';
import { useWebSocket } from '../hooks/useWebSocket';
import { useWebSocketStore } from '../store/websocketSlice';
import { useChatStore } from '../store/chatSlice';
import { useContextStore } from '../store/contextSlice';
import { useTokenStore } from '../store/tokenSlice';
import { useTimelineStore } from '../store/timelineSlice';
import { ChatMessage } from '../types/protocol';
import {
  Sparkles,
  PanelLeftClose,
  PanelRightClose,
  Cpu,
  Play,
  CheckCircle2,
  Send,
  Sliders,
  Database,
} from 'lucide-react';
import { cn } from '../lib/cn';

export default function AgentConsole() {
  const { sendMessage } = useWebSocket();
  const connected = useWebSocketStore((s) => s.connected);
  
  // Chat store actions
  const messages = useChatStore((s) => s.messages);
  const addMessage = useChatStore((s) => s.addMessage);
  const setMessageStatus = useChatStore((s) => s.setMessageStatus);
  const revealResult = useChatStore((s) => s.revealResult);
  
  // Hydration
  const hydrateChat = useChatStore((s) => s.hydrate);
  const hydrateTimeline = useTimelineStore((s) => s.hydrate);
  const hydrateContext = useContextStore((s) => s.hydrate);
  const chatHydrated = useChatStore((s) => s.hydrated);
  const timelineHydrated = useTimelineStore((s) => s.hydrated);
  const contextHydrated = useContextStore((s) => s.hydrated);
  
  // Token store hydration for stats in ContextPanel
  const hydrateTokens = useTokenStore((s) => s.hydrate);
  const tokensHydrated = useTokenStore((s) => s.hydrated);

  // Layout UI states
  const [showTimeline, setShowTimeline] = useState(true);
  const [showContext, setShowContext] = useState(true);
  const [showFlowPanel, setShowFlowPanel] = useState(true);
  
  // Shared Chat Input state
  const [input, setInput] = useState('');

  // Hydrate from local storage on mount
  useEffect(() => {
    hydrateChat();
    hydrateTimeline();
    hydrateContext();
    hydrateTokens();
  }, [hydrateChat, hydrateTimeline, hydrateContext, hydrateTokens]);

  // Find last user message in the active list
  const getLastUserMessage = (): ChatMessage | null => {
    const userMsgs = messages.filter((m) => m.role === 'user');
    return userMsgs.length > 0 ? userMsgs[userMsgs.length - 1] : null;
  };

  // 1. Action: USER MESSAGE
  const triggerUserMessage = (textToSend?: string) => {
    const messageText = textToSend || input.trim() || 'hii how are you';
    setInput('');

    const newMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: messageText,
      timestamp: Date.now(),
      status: 'stored',
      resultHidden: false,
    };

    // Store message locally
    addMessage(newMsg);

    // Send through WebSocket immediately
    if (connected) {
      sendMessage('USER_MESSAGE', { id: newMsg.id, content: newMsg.content });
    } else {
      console.warn('[Console] WebSocket disconnected; stored locally.');
    }
  };

  // 2. Action: TOKEN
  const triggerToken = () => {
    const lastUserMsg = getLastUserMessage();
    if (!lastUserMsg) {
      alert('Please send a "User Message" first before generating tokens.');
      return;
    }

    // Set message to processing
    setMessageStatus(lastUserMsg.id, 'processing');

    // Trigger backend processing via WebSocket
    if (connected) {
      sendMessage('TOKEN', { userMessageId: lastUserMsg.id });
    } else {
      alert('WebSocket not connected. Please run: node server.mjs');
    }
  };

  // 3. Action: TOOL CALL
  const triggerToolCall = () => {
    const lastUserMsg = getLastUserMessage();
    if (!lastUserMsg) {
      alert('Please send a "User Message" first before triggering a tool call.');
      return;
    }

    // Send through WebSocket
    if (connected) {
      sendMessage('TOOL_CALL', { userMessageId: lastUserMsg.id });
    } else {
      alert('WebSocket not connected. Please run: node server.mjs');
    }
  };

  // 4. Action: RESULT
  const triggerResult = () => {
    const lastUserMsg = getLastUserMessage();
    if (!lastUserMsg) {
      alert('No user message found to retrieve results.');
      return;
    }

    // Request result from backend or trigger show/reveal
    if (connected) {
      sendMessage('TOOL_RESULT', { userMessageId: lastUserMsg.id });
    } else {
      // Offline fallback: Reveal locally stored result
      revealResult(lastUserMsg.id);
    }
  };

  // 5. Action: CONTEXT
  const triggerContext = () => {
    // Show context panel
    setShowContext(true);
    // Request latest snapshot from backend
    if (connected) {
      sendMessage('CONTEXT_SNAPSHOT', {});
    }
  };

  // Standard submit from chat text input box
  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    triggerUserMessage(input.trim());
  };

  // Loading state
  if (!chatHydrated || !timelineHydrated || !contextHydrated || !tokensHydrated) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#0a0a0f]">
        <div className="flex flex-col items-center gap-3 animate-pulse">
          <Sparkles size={32} className="text-violet-500" />
          <span className="text-gray-500 text-sm">Initializing Console...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-[#0a0a0f] text-gray-100 overflow-hidden font-sans">
      {/* ─── Header ─── */}
      <header className="h-14 border-b border-white/[0.04] flex items-center justify-between px-5 flex-shrink-0 relative z-20 glass-panel">
        <div className="flex items-center gap-3.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-violet-500/20 animate-pulse-glow">
            <Sparkles size={16} />
          </div>
          <div>
            <h1 className="font-semibold text-sm text-gray-100 tracking-wide">AI Agent Console</h1>
            <p className="text-[10px] text-gray-500 -mt-0.5 font-mono">FLOW INTEGRATION ACTIVE</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* ─── Developer Flow Toggle ─── */}
          <button
            onClick={() => setShowFlowPanel(!showFlowPanel)}
            className={cn(
              'relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all duration-300',
              showFlowPanel
                ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-500/30'
                : 'glass-panel text-gray-400 hover:text-gray-200'
            )}
          >
            <Sliders size={13} className="relative z-10" />
            <span className="relative z-10 hidden sm:inline">Flow Control</span>
          </button>

          {/* ─── Timeline Toggle ─── */}
          <button
            onClick={() => setShowTimeline(!showTimeline)}
            className={cn(
              'relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all duration-300',
              showTimeline
                ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-500/30'
                : 'glass-panel text-gray-400 hover:text-gray-200'
            )}
          >
            <PanelLeftClose size={13} className="relative z-10" />
            <span className="relative z-10 hidden sm:inline">Pipeline</span>
          </button>

          {/* ─── Context Toggle ─── */}
          <button
            onClick={() => setShowContext(!showContext)}
            className={cn(
              'relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all duration-300',
              showContext
                ? 'bg-gradient-to-r from-pink-600 to-rose-600 text-white shadow-lg shadow-pink-500/30'
                : 'glass-panel text-gray-400 hover:text-gray-200'
            )}
          >
            <PanelRightClose size={13} className="relative z-10" />
            <span className="relative z-10 hidden sm:inline">Context</span>
          </button>

          {/* Connection Status */}
          <div
            className={cn(
              'flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-mono tracking-wide uppercase transition-all',
              connected
                ? 'text-emerald-400 bg-emerald-500/5 border-emerald-500/20'
                : 'text-red-400 bg-red-500/5 border-red-500/20'
            )}
          >
            <span className="relative flex h-1.5 w-1.5">
              <span className={cn('absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping', connected ? 'bg-emerald-400' : 'bg-red-500')} />
              <span className={cn('relative inline-flex rounded-full h-1.5 w-1.5', connected ? 'bg-emerald-400' : 'bg-red-500')} />
            </span>
            {connected ? 'CONNECTED' : 'DISCONNECTED'}
          </div>
        </div>
      </header>

      {/* ─── Developer Flow panel (Subheader action controls) ─── */}
      {showFlowPanel && (
        <div className="bg-[#0e0e16]/95 border-b border-white/[0.04] px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 z-10 shadow-lg relative">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-mono tracking-widest text-violet-400/80 bg-violet-500/10 px-2.5 py-1 rounded-md border border-violet-500/10">
              Flow Steps
            </span>
            <p className="text-[11px] text-gray-500 hidden md:block">
              Manually step through the agent execution pipeline:
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            {/* Step 1: User Message */}
            <button
              onClick={() => triggerUserMessage()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/10 border border-blue-500/20 text-blue-300 hover:bg-blue-500/25 transition-all shadow-sm"
              title="Send input message through WebSocket"
            >
              <Send size={11} />
              User Message
            </button>

            {/* Step 2: Token */}
            <button
              onClick={triggerToken}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/10 border border-amber-500/20 text-amber-300 hover:bg-amber-500/25 transition-all shadow-sm"
              title="Trigger backend token-by-token streaming"
            >
              <Play size={11} />
              Token
            </button>

            {/* Step 3: Tool Call */}
            <button
              onClick={triggerToolCall}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-purple-500/10 border border-purple-500/20 text-purple-300 hover:bg-purple-500/25 transition-all shadow-sm"
              title="Dispatch simulated Tool Call"
            >
              <Cpu size={11} />
              Tool Call
            </button>

            {/* Step 4: Result */}
            <button
              onClick={triggerResult}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 hover:bg-emerald-500/25 transition-all shadow-sm"
              title="Display result in Chat UI"
            >
              <CheckCircle2 size={11} />
              Result
            </button>
          </div>
        </div>
      )}

      {/* ─── Main Three-Panel Layout ─── */}
      <main className="flex-1 flex overflow-hidden">
        {/* Left: Agent Trace Timeline */}
        {showTimeline && (
          <section className="w-[280px] min-w-[240px] max-w-[360px] hidden md:flex flex-col border-r border-white/[0.04] relative z-10 animate-fade-in">
            <TimelineRenderer />
          </section>
        )}

        {/* Center: Chat */}
        <section className="flex-1 flex flex-col relative z-0">
          <ChatPanel
            onToolCall={triggerToolCall}
            onGetResult={triggerResult}
            input={input}
            setInput={setInput}
            onSubmit={handleChatSubmit}
          />
        </section>

        {/* Right: Context Panel */}
        {showContext && (
          <section className="w-[340px] min-w-[280px] max-w-[440px] hidden lg:flex flex-col border-l border-white/[0.04] relative z-10 animate-fade-in">
            <ContextPanel onClose={() => setShowContext(false)} />
          </section>
        )}
      </main>
    </div>
  );
}
