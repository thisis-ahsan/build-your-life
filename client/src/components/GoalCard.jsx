import { motion } from 'framer-motion';
import { Check, Pencil, Trash2, Zap } from 'lucide-react';
import { DifficultyBadge, MinutesBadge } from './Badges.jsx';

export default function GoalCard({ goal, onToggle, onEdit, onArchive, canEditDefinition = true, busy = false }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.22 }}
      className={`group glass card-hover p-4 flex items-center gap-3 sm:gap-4 ${goal.isCompleted ? 'border-emerald-400/25 bg-emerald-500/[0.04]' : ''}`}
    >
      <button
        type="button"
        disabled={busy}
        onClick={() => onToggle(!goal.isCompleted)}
        aria-label={`${goal.isCompleted ? 'Mark incomplete' : 'Mark complete'}: ${goal.title}`}
        className={`relative w-7 h-7 shrink-0 rounded-xl border-2 flex items-center justify-center transition-all duration-150 disabled:cursor-wait ${
          goal.isCompleted
            ? 'bg-gradient-to-br from-emerald-400 to-teal-500 border-emerald-300 shadow-glow-green scale-100'
            : 'border-white/25 bg-white/[0.03] hover:border-sky-400/70 hover:bg-sky-400/10'
        }`}
      >
        <AnimateCheck done={goal.isCompleted} />
      </button>

      <div className="flex-1 min-w-0">
        <p className={`font-medium text-sm sm:text-base line-clamp-2 sm:truncate transition-colors ${
          goal.isCompleted ? 'text-slate-400 line-through decoration-emerald-400/60' : 'text-white'
        }`}>{goal.title}</p>
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          <DifficultyBadge difficulty={goal.difficulty} />
          <MinutesBadge minutes={goal.estimatedMinutes} />
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-300">
            <Zap className="w-3 h-3 text-purple-400" /> +{goal.xp} XP
          </span>
        </div>
      </div>

      {(onEdit || onArchive) && canEditDefinition && (
        <div className="flex items-center gap-1 opacity-100 sm:opacity-60 sm:group-hover:opacity-100 transition-opacity shrink-0">
          {onEdit && (
            <button onClick={() => onEdit(goal)} className="btn-ghost px-2 py-2" title="Edit goal" aria-label="Edit goal">
              <Pencil className="w-4 h-4" />
            </button>
          )}
          {onArchive && (
            <button onClick={() => onArchive(goal)} className="btn-ghost px-2 py-2 hover:text-rose-400" title="Remove goal" aria-label="Remove goal">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}

function AnimateCheck({ done }) {
  return (
    <motion.span
      initial={false}
      animate={{ scale: done ? 1 : 0, opacity: done ? 1 : 0 }}
      transition={{ type: 'spring', stiffness: 500, damping: 24 }}
    >
      <Check className="w-4 h-4 text-void stroke-[3]" />
    </motion.span>
  );
}
