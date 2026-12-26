import { motion } from 'framer-motion';
import { Flame } from 'lucide-react';

export default function LoadingScreen() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <motion.div animate={{ rotate: 360 }} transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
        className="w-12 h-12 rounded-2xl bg-neon-gradient flex items-center justify-center shadow-glow">
        <Flame className="w-6 h-6 text-white" />
      </motion.div>
      <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Loading your universe</p>
    </div>
  );
}
