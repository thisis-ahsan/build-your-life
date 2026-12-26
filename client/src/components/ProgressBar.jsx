import { motion } from 'framer-motion';
import clsx from 'clsx';

export default function ProgressBar({ value = 0, max = 100, color = 'gradient', height = 'h-2', showLabel = false }) {
  const percent = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  const fill = {
    gradient: 'bg-gradient-to-r from-sky-400 via-indigo-500 to-purple-500 shadow-[0_0_12px_rgba(99,102,241,0.6)]',
    green: 'bg-gradient-to-r from-emerald-400 to-teal-400 shadow-[0_0_12px_rgba(52,211,153,0.5)]',
    purple: 'bg-gradient-to-r from-purple-500 to-fuchsia-500 shadow-[0_0_12px_rgba(168,85,247,0.5)]'
  }[color] || color;

  return (
    <div className="w-full">
      <div className={clsx('w-full rounded-full bg-white/[0.07] overflow-hidden', height)}>
        <motion.div
          className={clsx('h-full rounded-full', fill)}
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        />
      </div>
      {showLabel && <div className="flex justify-between text-xs text-slate-400 mt-1.5">
        <span>{value} / {max}</span>
        <span>{percent}%</span>
      </div>}
    </div>
  );
}
