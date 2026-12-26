import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Flame, ArrowRight } from 'lucide-react';

export default function SplashScreen({ onFinish }) {
  const [progress, setProgress] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const leavingRef = useRef(false);

  const finish = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    setTimeout(onFinish, 450);
  }, [onFinish]);

  useEffect(() => {
    const start = Date.now();
    const total = 2200;
    const timer = setInterval(() => {
      const pct = Math.min(100, Math.round(((Date.now() - start) / total) * 100));
      setProgress(pct);
      if (pct >= 100) {
        clearInterval(timer);
        finish();
      }
    }, 40);
    return () => clearInterval(timer);
  }, [finish]);

  return (
    <AnimatePresence>
      {!leaving && (
        <motion.div
          exit={{ opacity: 0, scale: 1.05 }}
          transition={{ duration: 0.45 }}
          className="fixed inset-0 z-[200] bg-[#05060b] grid-bg flex flex-col items-center justify-center overflow-hidden"
        >
          <div className="absolute w-[560px] h-[560px] rounded-full bg-sky-500/10 blur-[120px] animate-pulse-glow" />
          <div className="absolute w-[420px] h-[420px] rounded-full bg-purple-600/10 blur-[110px] animate-pulse-glow" style={{ animationDelay: '1.2s' }} />

          <div className="relative w-52 h-52 flex items-center justify-center mb-10">
            <motion.div
              animate={{ rotate: 360 }} transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0 rounded-full border border-sky-400/25 border-t-sky-400"
            />
            <motion.div
              animate={{ rotate: -360 }} transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-5 rounded-full border border-purple-400/25 border-b-purple-400"
            />
            <motion.div
              animate={{ scale: [1, 1.12, 1], rotate: [0, 8, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="w-24 h-24 rounded-3xl bg-neon-gradient flex items-center justify-center shadow-[0_0_70px_-10px_rgba(99,102,241,0.9)]"
            >
              <Flame className="w-12 h-12 text-white" />
            </motion.div>
          </div>

          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
            className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-center">
            BUILD<span className="gradient-text">YOUR</span>LIFE
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
            className="text-slate-400 text-sm sm:text-base mt-3 text-center max-w-md px-6">
            Turn daily discipline into a shared adventure. Compete, motivate, and become unstoppable together.
          </motion.p>

          <div className="w-64 mt-10">
            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
              <motion.div className="h-full bg-neon-gradient" animate={{ width: `${progress}%` }} transition={{ duration: 0.05 }} />
            </div>
            <div className="flex justify-between mt-3 text-[11px] uppercase tracking-widest text-slate-500">
              <span>Initializing habits</span><span>{progress}%</span>
            </div>
          </div>

          <button onClick={finish} className="mt-8 text-xs text-slate-500 hover:text-sky-300 transition inline-flex items-center gap-1.5">
            Skip intro <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
