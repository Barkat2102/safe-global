import { useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Coins, Layers, Search, TrendingUp, UserPlus, Users, Wallet } from 'lucide-react';
import { Badge, Button, Card, ErrorBox, Modal, Spinner, Stat, Status } from '../components/ui.jsx';
import { CountUp, GrowBar } from '../components/Anim.jsx';
import { LineChart } from './charts.jsx';
import { adminApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { fmt, fmtDate, fmtFixed, TYPE_LABEL } from '../lib/format.js';

// Clickable box: whole box navigates to its section (keyboard accessible too).
const Go = ({ to, setTab, label, className = '', children }) => (
  <div className={`gobox ${className}`} role="link" tabIndex={0} aria-label={label} onClick={() => setTab(to)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTab(to); } }}>
    {children}
    <i className="gobox-arrow" aria-hidden="true">&rarr;</i>
  </div>
);

// Same look as Go, but runs a custom action (used by the package boxes to open the buyers list).
const GoAct = ({ onOpen, label, children }) => (
  <div className="gobox" role="button" tabIndex={0} aria-label={label} onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
    {children}
    <i className="gobox-arrow" aria-hidden="true">&rarr;</i>
  </div>
);

const fullTime = (t) => (t ? new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-');
// true on phones / narrow screens (switches the buyers list from a table to cards)
const useNarrow = (px = 760) => {
  const q = `(max-width: ${px}px)`;
  const [n, setN] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const f = () => setN(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]);
  return n;
};
const shortAddr = (a) => (a ? `${a.slice(0, 6)}...${a.slice(-4)}` : '-');

// Popup: every member who bought this package (name, ID, amount, status, date & time).
function BuyersModal({ pkg, onClose }) {
  const { data, loading, error, reload } = useAsync(() => (pkg ? adminApi.get(`/packages/${encodeURIComponent(pkg.id)}/buyers`) : Promise.resolve(null)), [pkg?.id]);
  const [q, setQ] = useState(''); const narrow = useNarrow();
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase(); const all = data?.buyers || [];
    return t ? all.filter((b) => [b.fullName, b.userCode, b.walletAddress, b.txHash].some((x) => String(x || '').toLowerCase().includes(t))) : all;
  }, [data, q]);
  return (
    <Modal open={!!pkg} onClose={() => { setQ(''); onClose(); }} title={pkg ? `${pkg.name} - buyers` : ''} width={980} footer={<Button variant="ghost" onClick={() => { setQ(''); onClose(); }}>Close</Button>}>
      {loading && !data ? <Spinner /> : error ? <ErrorBox error={error} retry={reload} /> : data && (
        <div className="col" style={{ minWidth: 0 }}>
          <div className="row wrap">
            <Badge tone="info">{data.count} purchase(s)</Badge><Badge tone="neutral">{data.uniqueMembers} member(s)</Badge><Badge tone="ok">Active staked {fmt(data.totalAmount)} SFP</Badge>
            {data.package.deleted && <Badge tone="warn">Package deleted</Badge>}
          </div>
          <div style={{ position: 'relative', width: '100%', maxWidth: 320 }}><Search size={15} style={{ position: 'absolute', left: 10, top: 10, opacity: 0.5 }} /><input className="input" style={{ padding: '8px 10px 8px 32px' }} placeholder="Search name, ID, wallet or tx hash" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {rows.length === 0 ? <div className="empty"><b>No purchases found</b></div> : narrow ? (
            <div className="col" style={{ maxHeight: '60vh', overflowY: 'auto', gap: 10, minWidth: 0 }}>
              {rows.map((b, i) => (
                <div key={b.id} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--glass)', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                  <div className="row between" style={{ gap: 8 }}><b style={{ overflowWrap: 'anywhere' }}>{i + 1}. {b.fullName || '-'}</b><Status s={b.status} /></div>
                  <div className="row between small"><span className="muted">ID</span><span className="mono">{b.userCode}</span></div>
                  <div className="row between small"><span className="muted">Amount</span><b>{fmt(b.amount)} SFP</b></div>
                  <div className="row between small"><span className="muted">Date &amp; time</span><span style={{ textAlign: 'right' }}>{fullTime(b.createdAt)}</span></div>
                  <div className="row between small"><span className="muted">Wallet</span><span className="mono" title={b.walletAddress}>{shortAddr(b.walletAddress)}</span></div>
                  <div className="row between small"><span className="muted">Paid from</span><span>{b.source || '-'}</span></div>
                  <div className="row between small"><span className="muted">Valid till</span><span>{b.lockEnd ? fmtDate(b.lockEnd) : 'No lock'}</span></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="table-wrap" style={{ maxHeight: '55vh', overflow: 'auto' }}>
              <table className="table">
                <thead><tr><th>#</th><th>Member</th><th>ID</th><th>Wallet</th><th className="r">Amount (SFP)</th><th>Status</th><th>Paid from</th><th>Date &amp; time</th><th>Valid till</th></tr></thead>
                <tbody>
                  {rows.map((b, i) => (
                    <tr key={b.id}>
                      <td>{i + 1}</td>
                      <td><b>{b.fullName || '-'}</b></td>
                      <td className="mono nw">{b.userCode}</td>
                      <td className="mono nw" title={b.walletAddress}>{shortAddr(b.walletAddress)}</td>
                      <td className="r nw"><b>{fmt(b.amount)}</b></td>
                      <td><Status s={b.status} /></td>
                      <td className="nw">{b.source || '-'}</td>
                      <td className="nw">{fullTime(b.createdAt)}</td>
                      <td className="nw">{b.lockEnd ? fmtDate(b.lockEnd) : 'No lock'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

// Section heading (with accent bar) + a grid of big boxes underneath.
const Section = ({ title, action, children }) => (
  <section className="sec">
    <div className="sec-h"><h2>{title}</h2>{action}</div>
    <div className="sec-grid">{children}</div>
  </section>
);

export default function Overview({ setTab }) {
  const { data, loading, error, reload } = useAsync(() => adminApi.get('/overview'), []);
  const [buyPkg, setBuyPkg] = useState(null);
  if (loading && !data) return <Spinner />; if (error) return <ErrorBox error={error} retry={reload} />;
  const { totals: t, income, series, byPkg, recentUsers } = data; const incMax = Math.max(1, ...Object.values(income));
  return (
    <div className="col gap-l">
      {(t.pendingDeposits > 0 || t.pendingWithdrawals > 0) && <div className="note row between wrap"><span>Action needed: <b>{t.pendingDeposits}</b> deposit(s) and <b>{t.pendingWithdrawals}</b> withdrawal(s) awaiting review.</span><span className="row"><Button size="sm" variant="ghost" onClick={() => setTab('deposits')}>Deposits</Button><Button size="sm" variant="ghost" onClick={() => setTab('withdrawals')}>Withdrawals</Button></span></div>}

      <Section title="Platform overview">
        <Go to="members" setTab={setTab} label="Open Members"><Stat label="Members" icon={Users}><CountUp value={t.members} decimals={0} /></Stat></Go>
        <Go to="packages" setTab={setTab} label="Open Packages"><Stat label="Total staked (SFP)" icon={Layers} sub={`${t.activeStakes} active stakes`}><CountUp value={t.totalStaked} decimals={0} /></Stat></Go>
        <Go to="deposits" setTab={setTab} label="Open Deposits"><Stat label="Deposit balances" icon={ArrowDownToLine}><CountUp value={t.depositBalances} decimals={0} /></Stat></Go>
        <Go to="ledger" setTab={setTab} label="Open Ledger"><Stat label="Income liabilities" icon={Wallet} sub="owed to members"><CountUp value={t.incomeBalances} decimals={0} /></Stat></Go>
        <Go to="payouts" setTab={setTab} label="Open Payouts"><Stat label="Income paid (all time)" icon={Coins}><CountUp value={t.totalIncomePaid} decimals={0} /></Stat></Go>
        <Go to="withdrawals" setTab={setTab} label="Open Withdrawals"><Stat label="Withdrawn (net)" icon={ArrowUpFromLine}><CountUp value={t.totalWithdrawn} decimals={0} /></Stat></Go>
      </Section>

      <Section title="Income distribution" action={<Button size="sm" variant="ghost" onClick={() => setTab('ledger')}>Open ledger</Button>}>
        {Object.entries(income).map(([k, v]) => (
          <Go key={k} to="ledger" setTab={setTab} label={`Open Ledger (${TYPE_LABEL[k]})`}>
            <Stat label={TYPE_LABEL[k]} icon={TrendingUp} sub={<GrowBar value={v / incMax} tone={k === 'ROI' ? 'ok' : 'accent'} />}>{fmt(v)}</Stat>
          </Go>
        ))}
      </Section>

      <Section title="Package sales" action={<Button size="sm" variant="ghost" onClick={() => setTab('packages')}>Open packages</Button>}>
        {byPkg.map((p) => (
          <GoAct key={p.id || p.name} onOpen={() => setBuyPkg(p)} label={`Show buyers of ${p.name}`}>
            <Stat label={p.name} icon={Layers} sub={`${p.sold} sold - SFP staked`}>{fmt(p.staked)}</Stat>
          </GoAct>
        ))}
      </Section>

      <Section title="Newest members" action={<Button size="sm" variant="ghost" icon={UserPlus} onClick={() => setTab('members')}>All members</Button>}>
        {recentUsers.map((u) => (
          <Go key={u.referralCode} to="members" setTab={setTab} label={`Open Members (${u.fullName || u.referralCode})`}>
            <Stat label={u.fullName || 'Unnamed member'} icon={Users} sub={<>Sponsor: <span className="mono">{u.referredBy || '-'}</span> &middot; {fmtDate(u.createdAt)}</>}><span className="mono stat-code">{u.referralCode}</span></Stat>
          </Go>
        ))}
      </Section>

      <BuyersModal pkg={buyPkg} onClose={() => setBuyPkg(null)} />

      {/* Graph at the very bottom */}
      <Card title="Last 14 days"><LineChart data={series} series={[{ key: 'deposits', label: 'Deposits', color: '#38BDF8' }, { key: 'stakes', label: 'New stakes', color: '#34D399' }, { key: 'income', label: 'Income paid', color: '#F59E0B' }]} /></Card>
    </div>
  );
}