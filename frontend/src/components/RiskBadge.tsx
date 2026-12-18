import React from 'react';
import type { PriorityLevel, RiskLevel } from '../types';

export const RiskBadge: React.FC<{ level: RiskLevel | PriorityLevel | string; size?: 'sm' | 'md' }> = ({
  level,
  size = 'sm',
}) => {
  const styles: Record<string, string> = {
    Critical: 'bg-red-500/20 text-red-300 border-red-500/50',
    High: 'bg-orange-500/20 text-orange-300 border-orange-500/50',
    Moderate: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50',
    Medium: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50',
    Low: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
  };
  const cls = styles[level] || 'bg-slate-700/40 text-slate-300 border-slate-600';
  const pad = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2 py-0.5 text-[11px]';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide ${pad} ${cls}`}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          level === 'Critical'
            ? 'bg-red-400 animate-pulse'
            : level === 'High'
            ? 'bg-orange-400'
            : level === 'Moderate' || level === 'Medium'
            ? 'bg-yellow-400'
            : 'bg-emerald-400'
        }`}
      />
      {level}
    </span>
  );
};
