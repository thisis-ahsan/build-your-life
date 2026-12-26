import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Sparkles, X } from 'lucide-react';

const AchievementContext = createContext(null);

export function AchievementProvider({ children }) {
  const [queue, setQueue] = useState([]);
  const seenRef = useRef(new Set());
  const readyRef = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('byl_seen_achievements');
      if (raw) seenRef.current = new Set(JSON.parse(raw));
    } catch { /* ignore */ }
    readyRef.current = true;
  }, []);

  const persist = useCallback(() => {
    try { localStorage.setItem('byl_seen_achievements', JSON.stringify([...seenRef.current])); } catch { /* ignore */ }
  }, []);

  const celebrate = useCallback((achievements, { silent = false } = {}) => {
    const fresh = (achievements || []).filter((a) => a && a.id && a.unlocked !== false && !seenRef.current.has(a.id));
    if (!fresh.length) return;
    fresh.forEach((a) => seenRef.current.add(a.id));
    persist();
    if (!silent && readyRef.current) {
      setQueue((q) => [...q, ...fresh.map((a) => ({ ...a, unlocked: true }))]);
    }
  }, [persist]);

  const markReady = useCallback(() => { readyRef.current = true; }, []);
  const dismiss = useCallback((id) => setQueue((q) => q.filter((a) => a.id !== id)), []);

  const current = queue[0] || null;
  const value = useMemo(() => ({ celebrate, markReady }), [celebrate, markReady]);

  return (
    <AchievementContext.Provider value={value}>
      {children}
      <AchievementCelebration achievement={current} onClose={() => current && dismiss(current.id)} />
    </AchievementContext.Provider>
  );
}

export function useAchievements() {
  const ctx = useContext(AchievementContext);
  if (!ctx) throw new Error('useAchievements must be used within AchievementProvider');
  return ctx;
}

function AchievementCelebration({ achievement, onClose }) {
  useEffect(() => {
    if (!achievement) return undefined;
    const t = setTimeout(onClose, 2600);
    return () => clearTimeout(t);
  }, [achievement, onClose]);

  const particles = Array.from({ length: 26 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / 26;
    const dist = 110 + (i % 4) * 34;
    return {
      id: i,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist - 20,
      delay: (i % 7) * 0.04,
      size: 6 + (i % 3) * 3,
      color: ['#38bdf8', '#a855f7', '#34d399', '#fbbf24', '#f472b6'][i % 5]
    };
  });

  return (
    <AnimatePresence>
      {achievement && (
        <motion.div className="fixed inset-0 z-[120] flex items-center justify-center p-4 pointer-events-none"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}>
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-[3px] pointer-events-auto" onClick={onClose} />
          <div className="absolute pointer-events-none" aria-hidden="true">
            <motion.div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full border-2 border-purple-400/60"
              initial={{ scale: 0.2, opacity: 0.9 }} animate={{ scale: [0.2, 1.8, 2.3], opacity: [0.9, 0.45, 0] }}
              transition={{ duration: 1.6, ease: 'easeOut' }} />
            <motion.div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full bg-amber-400/25 blur-2xl"
              initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: [0.4, 1.6, 1.1], opacity: [0, 0.9, 0] }}
              transition={{ duration: 2.1, ease: 'easeOut' }} />
            {particles.map((p) => (
              <motion.span key={p.id}
                initial={{ x: 0, y: 0, scale: 0, opacity: 0, rotate: 0 }}
                animate={{ x: p.x, y: [0, p.y, p.y + 36], scale: [0, 1.3, 0.7], opacity: [0, 1, 0], rotate: 180 }}
                transition={{ duration: 2, delay: p.delay, ease: 'easeOut' }}
                className="absolute left-1/2 top-1/2 rounded-full"
                style={{ width: p.size, height: p.size, backgroundColor: p.color, boxShadow: `0 0 14px ${p.color}` }} />
            ))}
          </div>
          <motion.div initial={{ opacity: 0, scale: 0.6, y: 40 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 18 }}
            className="relative glass-strong w-full max-w-sm p-6 sm:p-8 text-center shadow-[0_0_80px_-16px_rgba(168,85,247,0.85)] border-purple-400/35 overflow-hidden">
            <motion.div className="absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent -skew-x-12 pointer-events-none"
              initial={{ x: 0 }} animate={{ x: 560 }} transition={{ duration: 1.3, delay: 0.35, ease: 'easeInOut' }} />
            <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full bg-purple-500/25 blur-[70px] pointer-events-none" />
            <button onClick={onClose} className="absolute top-3 right-3 btn-ghost p-2 pointer-events-auto" aria-label="Close"><X className="w-4 h-4" /></button>
            <motion.div animate={{ rotate: [0, -10, 10, -7, 7, 0], scale: [1, 1.14, 1] }}
              transition={{ duration: 1.1, delay: 0.1, ease: 'easeInOut' }}
              className="mx-auto w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 via-orange-400 to-purple-500 flex items-center justify-center shadow-glow mb-5 relative">
              <Award className="w-10 h-10 text-white" />
              <motion.span animate={{ scale: [1, 1.4, 1], opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 1.4, repeat: 1 }}
                className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-sky-400 flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </motion.span>
            </motion.div>
            <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
              className="text-xs uppercase tracking-[0.24em] text-amber-300 font-semibold">Achievement unlocked</motion.p>
            <motion.h2 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28 }}
              className="font-display text-2xl sm:text-3xl font-bold text-white mt-2">{achievement.label}</motion.h2>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.36 }}
              className="text-slate-400 text-sm mt-2">{achievement.description}</motion.p>
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 260, damping: 16 }}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-purple-500/15 border border-purple-400/30 px-4 py-2">
              <span className="font-display font-bold text-purple-200">+{achievement.xpReward} XP</span>
              <span className="text-xs text-purple-300/80">reward</span>
            </motion.div>
            <p className="text-[11px] text-slate-500 mt-5">Keep building. Your consistency is paying off.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
