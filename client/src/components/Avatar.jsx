import clsx from 'clsx';
import { initials } from '../utils/format.js';

const palette = {
  blue: 'from-sky-500/30 to-blue-600/30 text-sky-200 border-sky-400/30',
  purple: 'from-purple-500/30 to-fuchsia-600/30 text-purple-200 border-purple-400/30',
  emerald: 'from-emerald-500/30 to-teal-600/30 text-emerald-200 border-emerald-400/30',
  pink: 'from-pink-500/30 to-rose-600/30 text-pink-200 border-pink-400/30',
  amber: 'from-amber-500/30 to-orange-600/30 text-amber-200 border-amber-400/30',
  cyan: 'from-cyan-500/30 to-sky-600/30 text-cyan-200 border-cyan-400/30',
  indigo: 'from-indigo-500/30 to-violet-600/30 text-indigo-200 border-indigo-400/30',
  rose: 'from-rose-500/30 to-pink-600/30 text-rose-200 border-rose-400/30'
};

export default function Avatar({ name, color = 'blue', size = 'md', ring = false }) {
  const sizes = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-14 h-14 text-lg', xl: 'w-20 h-20 text-2xl' };
  return (
    <div className={clsx(
      'shrink-0 rounded-xl bg-gradient-to-br border flex items-center justify-center font-display font-bold',
      palette[color] || palette.blue, sizes[size],
      ring && 'ring-2 ring-white/20 ring-offset-2 ring-offset-[#05060b]'
    )}>
      {initials(name)}
    </div>
  );
}
