// import { createContext, useCallback, useContext, useMemo, useState } from 'react';
// import { AnimatePresence, motion } from 'framer-motion';
// import { CheckCircle2, Info, XCircle } from 'lucide-react';

// const Ctx = createContext(null);
// export const useToast = () => useContext(Ctx);
// const ICON = { success: CheckCircle2, error: XCircle, info: Info };

// export function ToastProvider({ children }) {
//   const [items, setItems] = useState([]);
//   const push = useCallback((tone, title, text) => {
//     const id = Math.random().toString(36).slice(2);
//     setItems((l) => [...l.slice(-3), { id, tone, title, text }]);
//     setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), tone === 'error' ? 6000 : 3800);
//   }, []);
//   const api = useMemo(() => ({ success: (t, x) => push('success', t, x), error: (t, x) => push('error', t, x), info: (t, x) => push('info', t, x) }), [push]);
//   return (
//     <Ctx.Provider value={api}>
//       {children}
//       <div className="toasts" aria-live="polite">
//         <AnimatePresence>
//           {items.map((t) => {
//             const I = ICON[t.tone];
//             return (
//               <motion.div key={t.id} layout initial={{ opacity: 0, y: -40, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -40 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }} className={`toast toast-${t.tone}`}>
//                 <I size={26} /><div><b>{t.title}</b>{t.text && <p>{t.text}</p>}</div>
//               </motion.div>
//             );
//           })}
//         </AnimatePresence>
//       </div>
//     </Ctx.Provider>
//   );
// }


import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, XCircle } from 'lucide-react';

const Ctx = createContext(null);
export const useToast = () => useContext(Ctx);
const ICON = { success: CheckCircle2, error: XCircle, info: Info };

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((tone, title, text) => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => (l.some((x) => x.tone === tone && x.title === title && x.text === text) ? l : [...l.slice(-3), { id, tone, title, text }]));
    setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), tone === 'error' ? 6000 : 3800);
  }, []);
  const api = useMemo(() => ({ success: (t, x) => push('success', t, x), error: (t, x) => push('error', t, x), info: (t, x) => push('info', t, x) }), [push]);
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite" style={{ top: 20, right: 20, left: 'auto', transform: 'none', width: 'min(380px, calc(100vw - 32px))', alignItems: 'stretch' }}>
        <AnimatePresence>
          {items.map((t) => {
            const I = ICON[t.tone];
            return (
              <motion.div key={t.id} layout initial={{ opacity: 0, x: 80, scale: 0.95 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 80 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }} className={`toast toast-${t.tone}`}>
                <I size={26} /><div><b>{t.title}</b>{t.text && <p>{t.text}</p>}</div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}