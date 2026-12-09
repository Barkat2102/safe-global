import { lazy, Suspense, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Coins, GitBranch, LayoutDashboard, LogOut, Menu, Package, Receipt, Wallet, X } from 'lucide-react';
import { useUser } from '../context/Session.jsx';
import { useTab } from '../lib/hooks.js';
import { Spinner } from '../components/ui.jsx';
import RoiCountdown from '../components/RoiCountdown.jsx';
import { SafeGlobalMark } from '../components/SafeGlobalLogo.jsx';
import { fmtFixed, shortAddr } from '../lib/format.js';
import Overview from './Overview.jsx';
import Packages from './Packages.jsx';
import Team from './Team.jsx';
import { Incomes, Rank, Transactions } from './IncomeRank.jsx';
import WalletTab from './WalletTab.jsx';

const Particles = lazy(() => import('../components/Scenes.jsx').then((m) => ({ default: m.ParticleField })));
const TABS = [
  ['overview', 'Dashboard', LayoutDashboard, Overview], ['packages', 'Packages', Package, Packages], ['team', 'My Team', GitBranch, Team],
  ['incomes', 'Incomes', Coins, Incomes], ['rank', 'Rank & Star', Award, Rank], ['wallet', 'Wallet', Wallet, WalletTab], ['transactions', 'History', Receipt, Transactions],
];

export default function UserApp() {
  const { user, ready, signOut, impersonating, exitImpersonation, refresh } = useUser(); const nav = useNavigate();
  const [tab, setTab] = useTab(TABS.map((t) => t[0]), 'overview');
  const [menuOpen, setMenuOpen] = useState(false);
  if (!ready) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  const [, label, , View] = TABS.find((t) => t[0] === tab);
  const pickTab = (k) => { setTab(k); setMenuOpen(false); };
  return (
    <>
      {impersonating && <div className="imp-banner">Viewing {user.fullName}'s account (read-only) <button className="btn btn-sm" style={{ background: '#1a0b00', color: '#fff' }} onClick={exitImpersonation}>Exit</button></div>}
      <Suspense fallback={null}><Particles /></Suspense>
      <div className="u-shell">
        {menuOpen && <div className="u-backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
        <aside className={`u-side ${menuOpen ? 'open' : ''}`}>
          <div className="row between" style={{ alignItems: 'flex-start' }}>
            <div className="brand"><SafeGlobalMark size={34} />Safe <b>Global</b></div>
            <button type="button" className="icon-btn u-close-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} /></button>
          </div>
          <nav className="u-nav">{TABS.map(([k, l, I]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => pickTab(k)}>{tab === k && <motion.i layoutId="u-nav-bg" className="navbg" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}<I size={19} /><span>{l}</span></button>))}</nav>
          <div className="u-me"><div className="row"><div className="avatar">{String(user.walletAddress || '0x').slice(2, 4).toUpperCase()}</div><div className="grow"><div className="trunc mono" style={{ fontWeight: 700 }} title={user.walletAddress}>{shortAddr(user.walletAddress)}</div><div className="tiny muted mono">{user.referralCode}</div></div></div>
            <button className="btn btn-ghost btn-sm" onClick={() => { signOut(); nav('/'); }}><LogOut size={15} /> Sign out</button></div>
        </aside>
        <main className="u-main">
          <div className="u-top">
            <div className="row" style={{ gap: 12 }}>
              <button type="button" className="icon-btn u-menu-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
              <div><h1>{label}</h1><p>{shortAddr(user.walletAddress)} · Code <b className="mono">{user.referralCode}</b></p></div>
            </div>
            <div className="row wrap"><RoiCountdown onCredited={refresh} /><span className="pill muted">Deposit <b className="acc">{fmtFixed(user.depositBalance)}</b></span><span className="pill muted">Income <b className="gold">{fmtFixed(user.incomeBalance)}</b></span></div></div>
          <AnimatePresence mode="wait"><motion.div key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}><View goTab={setTab} /></motion.div></AnimatePresence>
        </main>
      </div>
    </>
  );
}