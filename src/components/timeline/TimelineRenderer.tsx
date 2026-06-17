'use client';

import React, { useRef, useState, useMemo } from 'react';
import { useTimelineStore, TimelineEvent } from '../../store/timelineSlice';
import { useVirtualizer } from '@tanstack/react-virtual';
import { cn } from '../../lib/cn';
import {
  Activity,
  Type,
  ArrowRight,
  Zap,
  AlertTriangle,
  User,
  ChevronDown,
  Search,
  Send,
  CheckCircle2,
} from 'lucide-react';

const EVENT_STYLES: Record<string, { icon: React.ReactNode; accent: string; dot: string }> = {
  USER_MESSAGE: { icon: <User size={12} />, accent: 'text-blue-400', dot: 'bg-blue-500' },
  TOKEN_GROUP: { icon: <Type size={12} />, accent: 'text-gray-400', dot: 'bg-gray-600' },
  TOOL_CALL: { icon: <Zap size={12} />, accent: 'text-amber-400', dot: 'bg-amber-500' },
  PROCESS_REQUEST: { icon: <Send size={12} />, accent: 'text-violet-400', dot: 'bg-violet-500' },
  PROCESS_RESULT: { icon: <ArrowRight size={12} />, accent: 'text-emerald-400', dot: 'bg-emerald-500' },
  STREAM_END: { icon: <CheckCircle2 size={12} />, accent: 'text-emerald-400', dot: 'bg-emerald-500' },
  TOKEN: { icon: <Type size={12} />, accent: 'text-cyan-400', dot: 'bg-cyan-500' },
  ERROR: { icon: <AlertTriangle size={12} />, accent: 'text-red-400', dot: 'bg-red-500' },
  CONNECTED: { icon: <Activity size={12} />, accent: 'text-emerald-400', dot: 'bg-emerald-500' },
  DISCONNECTED: { icon: <Activity size={12} />, accent: 'text-red-400', dot: 'bg-red-500' },
  DEFAULT: { icon: <Activity size={12} />, accent: 'text-gray-500', dot: 'bg-gray-700' },
};

const getStyle = (type: string) => EVENT_STYLES[type] || EVENT_STYLES.DEFAULT;

const TimelineItem = React.memo(({ event }: { event: TimelineEvent }) => {
  const [expanded, setExpanded] = useState(false);
  const date = new Date(event.timestamp);
  const time = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`;
  const ms = `.${date.getMilliseconds().toString().padStart(3, '0')}`;
  const style = getStyle(event.type);

  return (
    <div className="flex gap-3 text-xs group animate-float-in">
      <div className="w-[72px] flex-shrink-0 text-right mt-1.5 font-mono text-[10px] tracking-tight">
        <span className="text-gray-500">{time}</span>
        <span className="text-gray-700">{ms}</span>
      </div>

      <div className="flex flex-col items-center relative">
        <div className={cn('w-2.5 h-2.5 rounded-full mt-1.5 ring-2 ring-black z-10 transition-all', style.dot, expanded && 'ring-4 ring-violet-500/20 scale-125')} />
        <div className="w-px flex-1 bg-gradient-to-b from-gray-800 to-transparent group-last:bg-transparent" />
      </div>

      <div className="flex-1 pb-5 min-w-0">
        <div
          className={cn('flex items-center gap-2 cursor-pointer transition-all duration-200 hover:translate-x-0.5', expanded ? 'text-white' : 'text-gray-300 hover:text-gray-100')}
          onClick={() => setExpanded(!expanded)}
        >
          <span className={cn('flex-shrink-0', style.accent)}>{style.icon}</span>
          <span className="font-medium text-[11px] truncate">{event.type.replace(/_/g, ' ')}</span>
          {event.isTokenGroup && (
            <span className="text-[10px] text-gray-500 bg-gray-800 px-1.5 py-0.5 rounded-md font-mono">{event.tokens?.length}</span>
          )}
          <ChevronDown size={12} className={cn('ml-auto text-gray-600 transition-transform duration-200 flex-shrink-0', expanded && 'rotate-180 text-gray-400')} />
        </div>

        {expanded && (
          <div className="mt-2 glass-panel rounded-lg p-2.5 font-mono text-[10px] text-gray-400 overflow-x-auto max-w-full animate-fade-in">
            {event.isTokenGroup ? (
              <span className="break-all whitespace-pre-wrap text-gray-300">{event.tokens?.join('')}</span>
            ) : (
              <span className="break-all whitespace-pre-wrap">{event.detail || event.type}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
TimelineItem.displayName = 'TimelineItem';

export function TimelineRenderer() {
  const events = useTimelineStore((s) => s.events);
  const parentRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState('');

  const filtered = useMemo(() => {
    if (!filter) return events;
    return events.filter((e) => e.type.toLowerCase().includes(filter.toLowerCase()));
  }, [events, filter]);

  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 10,
  });

  return (
    <div className="flex flex-col h-full text-gray-300" style={{ background: 'linear-gradient(180deg, #08080e 0%, #0a0a0f 100%)' }}>
      {/* Header */}
      <div className="p-4 border-b border-white/5 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-blue-500/20 to-violet-500/20 flex items-center justify-center">
            <Activity size={13} className="text-blue-400" />
          </div>
          <span className="font-semibold text-sm text-gray-200">Agent Trace</span>
        </div>
        <div className="text-[10px] text-gray-500 font-mono bg-black/40 border border-white/5 px-2 py-1 rounded-md">{events.length}</div>
      </div>

      {/* Search */}
      <div className="px-4 py-2.5 border-b border-white/5 flex-shrink-0">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-600" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter events..."
            className="w-full bg-black/30 border border-white/5 rounded-lg pl-8 pr-3 py-1.5 text-[11px] text-gray-300 placeholder-gray-600 focus:outline-none focus:border-violet-500/30 transition-colors"
          />
        </div>
      </div>

      {/* Events */}
      <div ref={parentRef} className="flex-1 overflow-y-auto px-4 pt-4 custom-scrollbar">
        <div style={{ height: `${virtualizer.getTotalSize()}px`, width: '100%', position: 'relative' }}>
          {virtualizer.getVirtualItems().map((vi) => (
            <div
              key={vi.key}
              data-index={vi.index}
              ref={virtualizer.measureElement}
              style={{ position: 'absolute', top: 0, left: 0, width: '100%', transform: `translateY(${vi.start}px)` }}
            >
              <TimelineItem event={filtered[vi.index]} />
            </div>
          ))}
        </div>
        {filtered.length === 0 && (
          <div className="text-center text-gray-600 mt-16 text-xs flex flex-col items-center animate-fade-in">
            <div className="w-10 h-10 rounded-xl bg-gray-800/50 flex items-center justify-center mb-3">
              <Zap size={18} className="text-gray-600" />
            </div>
            <span className="text-gray-500">{filter ? 'No matching events' : 'Waiting for events...'}</span>
          </div>
        )}
      </div>
    </div>
  );
}
