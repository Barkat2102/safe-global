// // import { AnimatePresence, motion } from 'framer-motion';
// // import { ChevronLeft, ChevronRight, X } from 'lucide-react';
// // import { useEffect } from 'react';
// // import LottieIcon from './LottieIcon.jsx';

// // export const Button = ({ variant = 'primary', size = 'md', loading, icon: Icon, children, className = '', ...p }) => (
// //   <button className={`btn btn-${variant} btn-${size} ${className}`} disabled={loading || p.disabled} {...p}>
// //     {loading ? <LottieIcon kind="spinner" size={size === 'sm' ? 18 : 22} color="#ffffff" /> : Icon && <Icon size={size === 'sm' ? 15 : 17} />}{children}
// //   </button>
// // );
// // export const Card = ({ className = '', title, action, children, pad = true, ...p }) => (
// //   <section className={`card ${pad ? 'pad' : ''} ${className}`} {...p}>
// //     {(title || action) && <header className="card-h"><h3>{title}</h3>{action}</header>}
// //     {children}
// //   </section>
// // );
// // export const Badge = ({ tone = 'neutral', children }) => <span className={`badge badge-${tone}`}>{children}</span>;
// // export const STATUS_TONE = { active: 'ok', confirmed: 'ok', paid: 'ok', pending: 'warn', matured: 'info', closed: 'neutral', rejected: 'danger', blocked: 'danger' };
// // export const Status = ({ s }) => <Badge tone={STATUS_TONE[s] || 'neutral'}>{s}</Badge>;
// // export const Field = ({ label, hint, error, children }) => (
// //   <label className="field"><span className="field-l">{label}</span>{children}{error ? <em className="field-e">{error}</em> : hint && <em className="field-h">{hint}</em>}</label>
// // );
// // export const Spinner = ({ size = 56 }) => <div className="center-pad"><LottieIcon kind="spinner" size={size} /></div>;
// // export const Empty = ({ title = 'Nothing here yet', text }) => (
// //   <div className="empty"><LottieIcon kind="pulse" size={84} /><b>{title}</b>{text && <p>{text}</p>}</div>
// // );
// // export const ErrorBox = ({ error, retry }) => (
// //   <div className="errbox"><b>Something went wrong</b><p>{error?.message}</p>{retry && <Button variant="ghost" size="sm" onClick={retry}>Try again</Button>}</div>
// // );
// // export const Stat = ({ label, children, sub, icon: Icon, tone = '' }) => (
// //   <div className={`stat ${tone}`}><div className="stat-top"><span>{label}</span>{Icon && <Icon size={17} />}</div><div className="stat-v">{children}</div>{sub && <div className="stat-s">{sub}</div>}</div>
// // );
// // export const Segmented = ({ value, onChange, options }) => (
// //   <div className="seg">{options.map((o) => { const v = o.value ?? o; const l = o.label ?? o; return <button key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)} type="button">{l}{value === v && <motion.i layoutId={`seg-${options.map((x) => x.value ?? x).join('')}`} className="seg-bg" />}</button>; })}</div>
// // );
// // export const Pagination = ({ page, pages, total, onPage }) => (pages > 1 ? (
// //   <div className="pager"><span>{total} records</span><div><button disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={16} /></button><b>{page} / {pages}</b><button disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={16} /></button></div></div>
// // ) : null);

// // export function Modal({ open, onClose, title, children, width = 480, footer }) {
// //   useEffect(() => { if (!open) return undefined; const k = (e) => e.key === 'Escape' && onClose?.(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open, onClose]);
// //   return (
// //     <AnimatePresence>
// //       {open && (
// //         <motion.div className="modal-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
// //           <motion.div className="modal" style={{ maxWidth: width }} initial={{ opacity: 0, y: 30, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }} transition={{ type: 'spring', stiffness: 340, damping: 28 }} role="dialog" aria-modal="true">
// //             <header><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
// //             <div className="modal-b">{children}</div>
// //             {footer && <footer>{footer}</footer>}
// //           </motion.div>
// //         </motion.div>
// //       )}
// //     </AnimatePresence>
// //   );
// // }

// // export const Table = ({ cols, rows, empty = 'No records', onRow, rowKey = (r, i) => r.id || r.key || i }) => (
// //   rows?.length ? (
// //     <div className="table-wrap"><table className="table"><thead><tr>{cols.map((c) => <th key={c.h} className={c.cls}>{c.h}</th>)}</tr></thead>
// //       <tbody>{rows.map((r, i) => <tr key={rowKey(r, i)} onClick={onRow ? () => onRow(r) : undefined} className={onRow ? 'click' : ''}>{cols.map((c) => <td key={c.h} className={c.cls}>{c.render(r, i)}</td>)}</tr>)}</tbody></table></div>
// //   ) : <Empty title={empty} />
// // );



// import { AnimatePresence, motion } from 'framer-motion';
// import { ChevronLeft, ChevronRight, X } from 'lucide-react';
// import { useEffect } from 'react';
// import LottieIcon from './LottieIcon.jsx';

// export const Button = ({ variant = 'primary', size = 'md', loading, icon: Icon, children, className = '', ...p }) => (
//   <button className={`btn btn-${variant} btn-${size} ${className}`} disabled={loading || p.disabled} {...p}>
//     {loading ? <LottieIcon kind="spinner" size={size === 'sm' ? 18 : 22} color="#ffffff" /> : Icon && <Icon size={size === 'sm' ? 15 : 17} />}{children}
//   </button>
// );
// export const Card = ({ className = '', title, action, children, pad = true, ...p }) => (
//   <section className={`card ${pad ? 'pad' : ''} ${className}`} {...p}>
//     {(title || action) && <header className="card-h"><h3>{title}</h3>{action}</header>}
//     {children}
//   </section>
// );
// export const Badge = ({ tone = 'neutral', children }) => <span className={`badge badge-${tone}`}>{children}</span>;
// export const STATUS_TONE = { active: 'ok', confirmed: 'ok', paid: 'ok', pending: 'warn', matured: 'info', closed: 'neutral', rejected: 'danger', blocked: 'danger' };
// export const Status = ({ s }) => <Badge tone={STATUS_TONE[s] || 'neutral'}>{s}</Badge>;
// export const Field = ({ label, hint, error, children }) => (
//   <label className="field"><span className="field-l">{label}</span>{children}{error ? <em className="field-e">{error}</em> : hint && <em className="field-h">{hint}</em>}</label>
// );
// export const Spinner = ({ size = 56 }) => <div className="center-pad"><LottieIcon kind="spinner" size={size} /></div>;
// export const Empty = ({ title = 'Nothing here yet', text }) => (
//   <div className="empty"><LottieIcon kind="pulse" size={84} /><b>{title}</b>{text && <p>{text}</p>}</div>
// );
// export const ErrorBox = ({ error, retry }) => (
//   <div className="errbox"><b>Something went wrong</b><p>{error?.message}</p>{retry && <Button variant="ghost" size="sm" onClick={retry}>Try again</Button>}</div>
// );
// export const Stat = ({ label, children, sub, icon: Icon, tone = '' }) => (
//   <div className={`stat ${tone}`}><div className="stat-top"><span>{label}</span>{Icon && <Icon size={17} />}</div><div className="stat-v">{children}</div>{sub && <div className="stat-s">{sub}</div>}</div>
// );
// export const Segmented = ({ value, onChange, options }) => (
//   <div className="seg">{options.map((o) => { const v = o.value ?? o; const l = o.label ?? o; return <button key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)} type="button">{l}{value === v && <motion.i layoutId={`seg-${options.map((x) => x.value ?? x).join('')}`} className="seg-bg" />}</button>; })}</div>
// );
// export const Pagination = ({ page, pages, total, onPage }) => (pages > 1 ? (
//   <div className="pager"><span>{total} records</span><div><button disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={16} /></button><b>{page} / {pages}</b><button disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={16} /></button></div></div>
// ) : null);

// export function Modal({ open, onClose, title, children, width = 480, footer }) {
//   useEffect(() => { if (!open) return undefined; const k = (e) => e.key === 'Escape' && onClose?.(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open, onClose]);
//   return (
//     <AnimatePresence>
//       {open && (
//         <motion.div className="modal-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
//           <motion.div className="modal" style={{ maxWidth: width }} initial={{ opacity: 0, y: 30, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }} transition={{ type: 'spring', stiffness: 340, damping: 28 }} role="dialog" aria-modal="true">
//             <header><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
//             <div className="modal-b">{children}</div>
//             {footer && <footer>{footer}</footer>}
//           </motion.div>
//         </motion.div>
//       )}
//     </AnimatePresence>
//   );
// }

// export const Table = ({ cols, rows, empty = 'No records', onRow, rowKey = (r, i) => r.id || r.key || i }) => (
//   rows?.length ? (
//     <div className="table-wrap"><table className="table"><thead><tr>{cols.map((c) => <th key={c.h} className={c.cls}>{c.h}</th>)}</tr></thead>
//       <tbody>{rows.map((r, i) => <tr key={rowKey(r, i)} onClick={onRow ? () => onRow(r) : undefined} className={onRow ? 'click' : ''}>{cols.map((c) => <td key={c.h} className={c.cls} data-label={c.h}>{c.render(r, i)}</td>)}</tr>)}</tbody></table></div>
//   ) : <Empty title={empty} />
// );


import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect } from 'react';
import LottieIcon from './LottieIcon.jsx';

export const Button = ({ variant = 'primary', size = 'md', loading, icon: Icon, children, className = '', ...p }) => (
  <button className={`btn btn-${variant} btn-${size} ${className}`} {...p} disabled={!!loading || !!p.disabled}>
    {loading ? <LottieIcon kind="spinner" size={size === 'sm' ? 18 : 22} color="#ffffff" /> : Icon && <Icon size={size === 'sm' ? 15 : 17} />}{children}
  </button>
);
export const Card = ({ className = '', title, action, children, pad = true, ...p }) => (
  <section className={`card ${pad ? 'pad' : ''} ${className}`} {...p}>
    {(title || action) && <header className="card-h"><h3>{title}</h3>{action}</header>}
    {children}
  </section>
);
export const Badge = ({ tone = 'neutral', children }) => <span className={`badge badge-${tone}`}>{children}</span>;
export const STATUS_TONE = { active: 'ok', confirmed: 'ok', paid: 'ok', pending: 'warn', matured: 'info', closed: 'neutral', rejected: 'danger', blocked: 'danger' };
export const Status = ({ s }) => <Badge tone={STATUS_TONE[s] || 'neutral'}>{s}</Badge>;
export const Field = ({ label, hint, error, children }) => (
  <label className="field"><span className="field-l">{label}</span>{children}{error ? <em className="field-e">{error}</em> : hint && <em className="field-h">{hint}</em>}</label>
);
export const Spinner = ({ size = 56 }) => <div className="center-pad"><LottieIcon kind="spinner" size={size} /></div>;
export const Empty = ({ title = 'Nothing here yet', text }) => (
  <div className="empty"><LottieIcon kind="pulse" size={84} /><b>{title}</b>{text && <p>{text}</p>}</div>
);
export const ErrorBox = ({ error, retry }) => (
  <div className="errbox"><b>Something went wrong</b><p>{error?.message}</p>{retry && <Button variant="ghost" size="sm" onClick={retry}>Try again</Button>}</div>
);
export const Stat = ({ label, children, sub, icon: Icon, tone = '' }) => (
  <div className={`stat ${tone}`}><div className="stat-top"><span>{label}</span>{Icon && <Icon size={17} />}</div><div className="stat-v">{children}</div>{sub && <div className="stat-s">{sub}</div>}</div>
);
export const Segmented = ({ value, onChange, options }) => (
  <div className="seg">{options.map((o) => { const v = o.value ?? o; const l = o.label ?? o; return <button key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)} type="button">{l}{value === v && <motion.i layoutId={`seg-${options.map((x) => x.value ?? x).join('')}`} className="seg-bg" />}</button>; })}</div>
);
export const Pagination = ({ page, pages, total, onPage }) => (pages > 1 ? (
  <div className="pager"><span>{total} records</span><div><button disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={16} /></button><b>{page} / {pages}</b><button disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={16} /></button></div></div>
) : null);

export function Modal({ open, onClose, title, children, width = 480, footer }) {
  useEffect(() => { if (!open) return undefined; const k = (e) => e.key === 'Escape' && onClose?.(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
          <motion.div className="modal" style={{ maxWidth: width }} initial={{ opacity: 0, y: 30, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }} transition={{ type: 'spring', stiffness: 340, damping: 28 }} role="dialog" aria-modal="true">
            <header><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
            <div className="modal-b">{children}</div>
            {footer && <footer>{footer}</footer>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export const Table = ({ cols, rows, empty = 'No records', onRow, rowKey = (r, i) => r.id || r.key || i }) => (
  rows?.length ? (
    <div className="table-wrap"><table className="table"><thead><tr>{cols.map((c) => <th key={c.h} className={c.cls}>{c.h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={rowKey(r, i)} onClick={onRow ? () => onRow(r) : undefined} className={onRow ? 'click' : ''}>{cols.map((c) => <td key={c.h} className={c.cls} data-label={c.h}>{c.render(r, i)}</td>)}</tr>)}</tbody></table></div>
  ) : <Empty title={empty} />
);