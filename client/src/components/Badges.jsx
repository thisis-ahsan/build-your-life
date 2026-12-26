import { Flame, Snowflake, Zap, Clock } from 'lucide-react';
import clsx from 'clsx';
import { DIFFICULTY_META } from '../utils/format.js';

export function StreakBadge({ value = 0, size = 'md' }) {
  return (
    <span className={clsx(
      'inline-flex items-center gap-1.5 rounded-xl border font-display font-bold',
      value > 0 ? 'bg-orange-500/10 border-orange-400/30 text-orange-300' : 'bg-white/5 border-white/10 text-slate-400',
      size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm'
    )}>
      <Flame className={clsx(size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4', value > 0 && 'text-orange-400')} />
      {value}
    </span>
  );
}

export function FreezeBadge({ value = 0, size = 'md' }) {
  return (
    <span className={clsx(
      'inline-flex items-center gap-1.5 rounded-xl border font-display font-bold',
      value > 0 ? 'bg-sky-500/10 border-sky-400/30 text-sky-300' : 'bg-white/5 border-white/10 text-slate-500',
      size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm'
    )}>
      <Snowflake className={clsx(size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4', value > 0 && 'text-sky-400')} />
      {value}
    </span>
  );
}

export function XpBadge({ value = 0, size = 'md' }) {
  return (
    <span className={clsx(
      'inline-flex items-center gap-1.5 rounded-xl border bg-purple-500/10 border-purple-400/30 text-purple-200 font-display font-bold',
      size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm'
    )}>
      <Zap className={clsx(size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4', 'text-purple-400')} />
      {value} XP
    </span>
  );
}

export function DifficultyBadge({ difficulty }) {
  const meta = DIFFICULTY_META[difficulty] || DIFFICULTY_META.medium;
  return (
    <span className={clsx('inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold', meta.bg, meta.color)}>
      {meta.label}
    </span>
  );
}

export function MinutesBadge({ minutes }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
      <Clock className="w-3 h-3" /> {minutes}m
    </span>
  );
}
