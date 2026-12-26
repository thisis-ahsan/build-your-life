import { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const styles = {
  success: { icon: CheckCircle2, ring: 'border-emerald-400/30', iconColor: 'text-emerald-400' },
  error: { icon: AlertTriangle, ring: 'border-rose-400/30', iconColor: 'text-rose-400' },
  info: { icon: Info, ring: 'border-sky-400/30', iconColor: 'text-sky-400' }
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((current) => [...current, { id, message, type }]);
    setTimeout(() => dismiss(id), 4200);
    return id;
  }, [dismiss]);

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div className="fixed bottom-24 lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-[100] flex flex-col gap-3 w-auto sm:w-[min(380px,calc(100vw-2rem))] pointer-events-none">
        <AnimatePresence>
          {toasts.map((item) => {
            const style = styles[item.type] || styles.info;
            const Icon = style.icon;
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: 40, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40, scale: 0.95 }}
                className={`pointer-events-auto glass-strong px-4 py-3.5 flex items-start gap-3 shadow-2xl border ${style.ring}`}
              >
                <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${style.iconColor}`} />
                <p className="text-sm text-slate-100 flex-1 leading-relaxed">{item.message}</p>
                <button onClick={() => dismiss(item.id)} className="text-slate-500 hover:text-white transition" aria-label="Dismiss">
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
