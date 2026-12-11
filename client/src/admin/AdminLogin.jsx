import { Suspense, lazy, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownToLine, ArrowUpFromLine, BookOpen, CalendarClock, LayoutGrid, LogOut, Menu, Package, Server, Settings2, Users, X } from 'lucide-react';
import { useAdmin } from '../context/Session.jsx';
import { useTab, useAsync } from '../lib/hooks.js';
import { adminApi } from '../lib/api.js';
import { ADMIN_LOGIN } from '../lib/adminPath.js';
import { Spinner } from '../components/ui.jsx';
import NotificationBell from './NotificationBell.jsx';
import AdminBackdrop from './AdminBackdrop.jsx';
import { SafeGlobalMark } from '../components/SafeGlobalLogo.jsx';

const Overview = lazy(() => import('./Overview.jsx'));
const Members = lazy(() => import('./Members.jsx'));
const PackagesTab = lazy(() => import('./PackagesTab.jsx'));
const Plans = lazy(() => import('./Plans.jsx'));
const Money = lazy(() => import('./Money.jsx'));
const Ops = lazy(() => import('./Ops.jsx'));

const TABS = [
  ['overview', 'Overview', LayoutGrid, Overview, 'Monitor'], ['members', 'Members', Users, Members, 'Monitor'],
  ['packages', 'Packages', Package, PackagesTab, 'Configure'], ['plans', 'Plans & Rates', Settings2, Plans, 'Configure'],
  ['deposits', 'Deposits', ArrowDownToLine, (p) => <Money {...p} view="deposits" />, 'Money'], ['withdrawals', 'Withdrawals', ArrowUpFromLine, (p) => <Money {...p} view="withdrawals" />, 'Money'], ['ledger', 'Ledger', BookOpen, (p) => <Money {...p} view="ledger" />, 'Money'],
  ['payouts', 'Payouts', CalendarClock, (p) => <Ops {...p} view="payouts" />, 'System'], ['system', 'System & Audit', Server, (p) => <Ops {...p} view="system" />, 'System'],
];

export default function AdminApp() {
  const { admin, logout } = useAdmin(); const nav = useNavigate();
  const [tab, setTab] = useTab(TABS.map((t) => t[0]), 'overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const pend = useAsync(async () => (admin ? (await adminApi.get('/overview')).totals : null), [tab, admin]);
  if (!admin) return <Navigate to={ADMIN_LOGIN} replace />;
  const [, label, , View] = TABS.find((t) => t[0] === tab); const counts = { deposits: pend.data?.pendingDeposits, withdrawals: pend.data?.pendingWithdrawals };
  const pickTab = (k) => { setTab(k); setMenuOpen(false); };
  let last = '';
  return (
    <div className="a-shell">
      <AdminBackdrop />
      {menuOpen && <div className="a-backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
      <aside className={`a-side ${menuOpen ? 'open' : ''}`}>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div className="a-brand"><SafeGlobalMark size={36} /><div>Safe Global<small>Operations</small></div></div>
          <button type="button" className="icon-btn a-close-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <nav className="a-nav">{TABS.map(([k, l, I, , g]) => { const head = g !== last; last = g; return (<span key={k} style={{ display: 'contents' }}>{head && <div className="a-group">{g}</div>}<button className={tab === k ? 'on' : ''} onClick={() => pickTab(k)}><I size={17} />{l}{counts[k] > 0 && <span className="cnt">{counts[k]}</span>}</button></span>); })}</nav>
        <div className="a-foot"><span className="trunc">{admin.email}</span><button className="btn btn-ghost btn-sm" onClick={() => { logout(); nav(ADMIN_LOGIN); }}><LogOut size={14} />Sign out</button></div></aside>
      <div className="a-main">
        <div className="a-top">
          <div className="row" style={{ gap: 12 }}>
            <button type="button" className="icon-btn a-menu-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
            <div><h1>{label}</h1><p>Safe Global operations console</p></div>
          </div>
          <div className="row" style={{ gap: 14 }}><span className="live"><i />Live</span><NotificationBell setTab={setTab} /></div>
        </div>
        <div className="a-body"><Suspense fallback={<Spinner />}><AnimatePresence mode="wait"><motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}><View setTab={setTab} /></motion.div></AnimatePresence></Suspense></div>
      </div>
    </div>
  );
}