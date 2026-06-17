'use client';

import React from 'react';
import { useWebSocketStore } from '../../store/websocketSlice';
import { cn } from '../../lib/cn';
import { Wifi, WifiOff } from 'lucide-react';

export function ConnectionStatus() {
  const connected = useWebSocketStore((state) => state.connected);

  const icon = connected ? <Wifi size={13} /> : <WifiOff size={13} />;
  const text = connected ? 'Connected' : 'Disconnected';
  const dotColor = connected ? 'bg-emerald-400' : 'bg-red-500';
  const borderColor = connected ? 'border-emerald-500/20' : 'border-red-500/20';
  const bgColor = connected ? 'bg-emerald-500/5' : 'bg-red-500/5';
  const textColor = connected ? 'text-emerald-400' : 'text-red-400';

  return (
    <div className={cn(
      "flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border text-[11px] font-medium tracking-wide uppercase transition-all duration-300",
      borderColor, bgColor, textColor
    )}>
      <span className="relative flex h-2 w-2">
        <span className={cn("absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping", dotColor)} />
        <span className={cn("relative inline-flex rounded-full h-2 w-2", dotColor)} />
      </span>
      <span className="flex items-center gap-1.5">
        {icon}
        <span>{text}</span>
      </span>
    </div>
  );
}
