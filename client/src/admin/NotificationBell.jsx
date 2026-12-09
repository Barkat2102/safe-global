import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownToLine, ArrowUpFromLine, Bell, CheckCheck, Package, ShieldAlert, UserPlus, X } from 'lucide-react';
import { adminApi } from '../lib/api.js';
import { useToast } from '../context/Toast.jsx';

const SEEN_KEY = 'sg_admin_notif_seen';
const POLL_MS = 15000;

const KIND = {
  member: { icon: UserPlus, label: 'Members' },
  package: { icon: Package, label: 'Packages' },
  deposit: { icon: ArrowDownToLine, label: 'Deposits' },
  withdrawal: { icon: ArrowUpFromLine, label: 'Withdrawals' },
  security: { icon: ShieldAlert, label: 'Security' },
};
const FILTERS = [['all', 'All'], ['action', 'Needs action'], ...Object.entries(KIND).map(([k, v]) => [k, v.label])];
const TONE = { ok: '#34d399', warn: '#fbbf24', bad: '#fb7185', info: '#38bdf8' };

const getSeen = () => { try { return Number(localStorage.getItem(SEEN_KEY)) || 0; } catch { return 0; } };
const setSeenLs = (v) => { try { localStorage.setItem(SEEN_KEY, String(v)); } catch { /* ignore */ } };

function ago(ts) {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(ts).toLocaleDateString();
}

const css = `
.nb{position:relative}
.nb-btn{position:relative;width:38px;height:38px;border-radius:10px;display:grid;place-items:center;background:transparent;border:1px solid var(--border,#1f2630);color:var(--text,#e6eaf0);cursor:pointer}
.nb-btn:hover{background:var(--hover,rgba(255,255,255,.045))}
.nb-badge{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#fb7185;color:#fff;font-size:11px;font-weight:700;display:grid;place-items:center;border:2px solid var(--bg,#0a0c10)}
.nb-panel{position:absolute;right:0;top:48px;width:420px;max-width:calc(100vw - 20px);max-height:min(620px,80vh);display:flex;flex-direction:column;background:var(--modal,#14181f);border:1px solid var(--border-strong,#2b3441);border-radius:14px;box-shadow:0 24px 60px rgba(0,0,0,.55);z-index:90;color:var(--text,#e6eaf0);overflow:hidden}
.nb-h{flex:none;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid var(--border,#1f2630)}
.nb-h b{font-size:15px}.nb-h small{display:block;color:var(--muted,#8893a4);font-size:12px;margin-top:2px}
.nb-ic{background:transparent;border:0;color:var(--muted,#8893a4);cursor:pointer;display:inline-flex;align-items:center;gap:5px;font-size:12px;padding:5px 7px;border-radius:8px}
.nb-ic:hover{color:var(--text,#e6eaf0);background:var(--hover,rgba(255,255,255,.045))}
.nb-f{flex:none;display:flex;flex-wrap:nowrap;gap:6px;padding:10px 14px;min-height:50px;box-sizing:border-box;align-items:center;overflow-x:auto;overflow-y:hidden;border-bottom:1px solid var(--border,#1f2630);scrollbar-width:none}
.nb-f::-webkit-scrollbar{display:none}
.nb-chip{flex:none;white-space:nowrap;font-size:12px;line-height:1.3;padding:5px 11px;border-radius:999px;border:1px solid var(--border,#1f2630);background:transparent;color:var(--muted,#8893a4);cursor:pointer}
.nb-chip.on{color:var(--text,#e6eaf0);border-color:#38bdf8;background:rgba(56,189,248,.12)}
.nb-list{overflow-y:auto;overflow-x:hidden;flex:1 1 auto;min-height:0;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--border-strong,#2b3441) transparent}
.nb-list::-webkit-scrollbar{width:6px}
.nb-list::-webkit-scrollbar-thumb{background:var(--border-strong,#2b3441);border-radius:6px}
.nb-it{display:flex;gap:12px;align-items:flex-start;width:100%;box-sizing:border-box;text-align:left;padding:12px 16px;background:transparent;border:0;border-bottom:1px solid var(--border,#1f2630);border-left:3px solid transparent;color:inherit;font:inherit;cursor:pointer;transition:background .15s}
.nb-it:hover{background:var(--hover,rgba(255,255,255,.045))}
.nb-it:last-child{border-bottom:0}
.nb-it.new{background:rgba(56,189,248,.07)}
.nb-it.act{border-left-color:#fbbf24;background:rgba(251,191,36,.06)}
.nb-it.act:hover{background:rgba(251,191,36,.12)}
.nb-tag{flex:none;font-size:10px;font-weight:700;letter-spacing:.05em;line-height:1.4;text-transform:uppercase;color:#fbbf24;background:rgba(251,191,36,.14);padding:2px 7px;border-radius:6px}
.nb-dot{width:34px;height:34px;border-radius:10px;flex:none;display:grid;place-items:center}
.nb-t{flex:1;min-width:0}
.nb-t b{display:flex;align-items:center;gap:7px;font-size:13.5px;line-height:1.35;flex-wrap:wrap}
.nb-t b i{width:7px;height:7px;border-radius:50%;background:#38bdf8;flex:none}
.nb-t p{margin:2px 0 0;font-size:12.5px;color:var(--muted,#8893a4);overflow-wrap:anywhere}
.nb-t small{display:block;margin-top:4px;font-size:11px;color:var(--muted,#8893a4);opacity:.8}
.nb-empty{padding:34px 16px;text-align:center;color:var(--muted,#8893a4);font-size:13px}
@media(max-width:640px){.nb-panel{position:fixed;left:10px;right:10px;top:62px;width:auto;max-width:none}}
`;

export default function NotificationBell({ setTab }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  const [seen, setSeen] = useState(() => getSeen());
  const knownTop = useRef(null);
  const box = useRef(null);

  const load = useCallback(async () => {
    try {
      const r = await adminApi.get('/notifications', { limit: 150 });
      setData(r);
      // First time this admin opens the console: start with a clean badge instead of hundreds of "new".
      if (!getSeen()) { setSeenLs(r.serverTime); setSeen(r.serverTime); }
      const newest = r.items.reduce((m, i) => Math.max(m, i.ts), 0);
      if (knownTop.current !== null && newest > knownTop.current) {
        const fresh = r.items.filter((i) => i.ts > knownTop.current).sort((a, b) => b.ts - a.ts);
        toast.info(fresh.length === 1 ? fresh[0].title : `${fresh.length} new notifications`, fresh[0].body);
      }
      knownTop.current = newest;
    } catch { /* keep the previous list; try again on the next poll */ }
  }, [toast]);

  useEffect(() => {
    load();
    const t = setInterval(load, POLL_MS);
    const vis = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const click = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const key = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', click);
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', click); window.removeEventListener('keydown', key); };
  }, [open]);

  const items = data?.items || [];
  const unread = useMemo(() => items.filter((i) => i.ts > seen).length, [items, seen]);
  const shown = useMemo(
    () => items.filter((i) => (filter === 'all' ? true : filter === 'action' ? i.action : i.kind === filter)),
    [items, filter],
  );

  const markAll = () => { const v = data?.serverTime || Date.now(); setSeenLs(v); setSeen(v); };
  const go = (i) => { setOpen(false); if (i.tab && setTab) setTab(i.tab); };
  const badge = unread; // Mark all read clears it; pending items stay pinned on top of the list

  return (
    <div className="nb" ref={box}>
      <style>{css}</style>
      <button type="button" className="nb-btn" onClick={() => setOpen((o) => !o)} aria-label="Notifications" aria-expanded={open}>
        <Bell size={18} />
        {badge > 0 && <span className="nb-badge">{badge > 99 ? '99+' : badge}</span>}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div className="nb-panel" initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }} role="dialog" aria-label="Notifications">
            <div className="nb-h">
              <div>
                <b>Notifications</b>
                <small>{unread} new{data?.needsAction ? ` · ${data.needsAction} need action` : ''}</small>
              </div>
              <div className="row" style={{ gap: 2 }}>
                <button type="button" className="nb-ic" onClick={markAll} disabled={!unread}><CheckCheck size={14} /> Mark all read</button>
                <button type="button" className="nb-ic" onClick={() => setOpen(false)} aria-label="Close"><X size={16} /></button>
              </div>
            </div>

            <div className="nb-f">
              {FILTERS.map(([k, l]) => (
                <button key={k} type="button" className={`nb-chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>
                  {l}{k === 'action' && data?.needsAction ? ` (${data.needsAction})` : k !== 'all' && k !== 'action' && data?.counts?.[k] ? ` (${data.counts[k]})` : ''}
                </button>
              ))}
            </div>

            <div className="nb-list">
              {!data ? <div className="nb-empty">Loading…</div> : shown.length === 0 ? <div className="nb-empty">No notifications here yet.</div> : shown.map((i) => {
                const K = KIND[i.kind] || KIND.member; const Icon = K.icon; const c = TONE[i.level] || TONE.info;
                return (
                  <button key={i.id} type="button" className={`nb-it ${i.action ? 'act' : i.ts > seen ? 'new' : ''}`} onClick={() => go(i)}>
                    <span className="nb-dot" style={{ background: `${c}22`, color: c }}><Icon size={17} /></span>
                    <span className="nb-t">
                      <b>{i.ts > seen && !i.action && <i />}{i.title}{i.action && <span className="nb-tag">Action required</span>}</b>
                      <p>{i.body}</p>
                      <small>{ago(i.ts)}{i.action ? ' · waiting for your review' : ''}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}