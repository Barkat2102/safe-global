import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react';
import { humanizeError } from '../lib/errors.js';
import '../styles/toast.css';

const Ctx = createContext(null);
export const useToast = () => useContext(Ctx);
const ICON = { success: CheckCircle2, error: XCircle, info: Info, warn: AlertTriangle, loading: Loader2 };
const LIFE = { success: 4200, info: 4500, warn: 6500, error: 7500, loading: 0 };
const MAX = 4;

/**
 * toast.success(title, text)   toast.info(...)   toast.warn(...)
 * toast.error(title, textOrError)  - pass the caught error object: wallet / ethers noise is cleaned up automatically
 * const id = toast.loading(title, text);  toast.update(id, 'success', title, text);  toast.dismiss(id);
 */
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id)); timers.current.delete(id);
    setItems((l) => l.filter((x) => x.id !== id));
  }, []);

  const arm = useCallback((id, tone) => {
    clearTimeout(timers.current.get(id));
    const ms = LIFE[tone];
    if (ms) timers.current.set(id, setTimeout(() => dismiss(id), ms));
  }, [dismiss]);

  // Normalise (tone, title, text) - errors get friendly wording; a cancelled wallet request is info, not an error.
  const normalise = (tone, title, text) => {
    if (tone === 'error' && (text instanceof Error || (text && typeof text === 'object') || typeof text === 'string')) {
      const h = humanizeError(typeof text === 'string' ? { message: text } : text);
      if (h.kind !== 'other' && h.kind !== 'server') return { tone: h.tone, title: h.title || title, text: h.text };
      return { tone, title, text: h.text };
    }
    return { tone, title, text: typeof text === 'string' ? text : '' };
  };

  const push = useCallback((tone, title, text, forcedId) => {
    const n = normalise(tone, title, text);
    const id = forcedId || Math.random().toString(36).slice(2);
    setItems((l) => {
      if (!forcedId && l.some((x) => x.tone === n.tone && x.title === n.title && x.text === n.text)) return l;
      return [...l.filter((x) => x.id !== id).slice(-(MAX - 1)), { id, ...n, k: Date.now() }];
    });
    arm(id, n.tone);
    return id;
  }, [arm]);

  const update = useCallback((id, tone, title, text) => {
    const n = normalise(tone, title, text);
    setItems((l) => (l.some((x) => x.id === id) ? l.map((x) => (x.id === id ? { ...x, ...n, k: Date.now() } : x)) : [...l, { id, ...n, k: Date.now() }]));
    arm(id, n.tone);
    return id;
  }, [arm]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const api = useMemo(() => ({
    success: (t, x) => push('success', t, x),
    error: (t, x) => push('error', t, x),
    info: (t, x) => push('info', t, x),
    warn: (t, x) => push('warn', t, x),
    loading: (t, x) => push('loading', t, x),
    update,
    dismiss,
  }), [push, update, dismiss]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts sg-toasts" aria-live="polite">
        <AnimatePresence initial={false}>
          {items.map((t) => {
            const I = ICON[t.tone] || Info;
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, x: 60, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 60, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className={`toast toast-${t.tone}`}
                role={t.tone === 'error' ? 'alert' : 'status'}
                onMouseEnter={() => clearTimeout(timers.current.get(t.id))}
                onMouseLeave={() => arm(t.id, t.tone)}
              >
                <I size={22} />
                <div><b>{t.title}</b>{t.text && <p>{t.text}</p>}</div>
                <button type="button" className="toast-x" aria-label="Dismiss" onClick={() => dismiss(t.id)}><X size={15} /></button>
                {LIFE[t.tone] > 0 && <span key={t.k} className="toast-bar" style={{ animationDuration: `${LIFE[t.tone]}ms` }} />}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}