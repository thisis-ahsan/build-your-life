import { motion } from 'framer-motion';
import { Flame, Zap, Trophy, Users, Snowflake } from 'lucide-react';

const FEATURES = [
  { icon: Flame, title: 'Build unbreakable streaks', text: 'One active day at a time, protected by earned streak freezes.' },
  { icon: Users, title: 'Compete with your circle', text: 'Private rooms with shared leaderboards and live progress.' },
  { icon: Zap, title: 'Earn XP for real effort', text: 'Difficulty and effort automatically determine your rewards.' },
  { icon: Trophy, title: 'Level up together', text: 'Stay accountable with friends who push you forward.' }
];

export default function AuthShell({ children }) {
  return (
    <div className="min-h-screen grid-bg flex flex-col lg:flex-row">
      <div className="relative hidden lg:flex lg:w-[52%] flex-col justify-between p-12 xl:p-16 overflow-hidden border-r border-white/[0.07]">
        <div className="absolute -top-32 -left-32 w-[520px] h-[520px] rounded-full bg-sky-500/15 blur-[130px] animate-pulse-glow" />
        <div className="absolute -bottom-40 right-0 w-[520px] h-[520px] rounded-full bg-purple-600/15 blur-[130px] animate-pulse-glow" style={{ animationDelay: '1s' }} />

        <div className="relative flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-neon-gradient flex items-center justify-center shadow-glow">
            <Flame className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="font-display font-bold text-xl tracking-tight">BUILD<span className="gradient-text">YOUR</span>LIFE</p>
            <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Discipline is a team sport</p>
          </div>
        </div>

        <div className="relative max-w-xl">
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            className="font-display text-5xl xl:text-6xl font-bold leading-[1.08] tracking-tight">
            Every day is a <span className="gradient-text">chance to level up.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
            className="text-slate-400 mt-6 text-base leading-relaxed">
            Set your daily and weekly goals, build streaks, earn XP, and rise up the leaderboard with the people who matter most.
          </motion.p>

          <div className="grid grid-cols-2 gap-4 mt-10">
            {FEATURES.map(({ icon: Icon, title, text }, i) => (
              <motion.div key={title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.08 }}
                className="glass p-4">
                <Icon className="w-5 h-5 text-sky-400 mb-2.5" />
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">{text}</p>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center gap-6 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5"><Snowflake className="w-3.5 h-3.5 text-sky-400" /> Streak freezes every 7 days</span>
          <span>·</span>
          <span>Private by default, social by choice</span>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}
          className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-neon-gradient flex items-center justify-center"><Flame className="w-5 h-5 text-white" /></div>
            <span className="font-display font-bold text-lg">BUILD<span className="gradient-text">YOUR</span>LIFE</span>
          </div>
          {children}
        </motion.div>
      </div>
    </div>
  );
}
