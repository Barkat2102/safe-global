import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Award, Copy, Coins, GitBranch, Gift, Landmark, Layers, PiggyBank, TrendingUp, Users2 } from 'lucide-react';
import { Badge, Button, Card, ErrorBox, Modal, Spinner, Stat, Status } from '../components/ui.jsx';
import { CountUp, GrowBar } from '../components/Anim.jsx';
import { userApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { compact, copy, fmt, fmtDate, fmtFixed, TYPE_LABEL, INCOME_TYPES } from '../lib/format.js';
import { useUser } from '../context/Session.jsx';
import { useToast } from '../context/Toast.jsx';

const Coin = lazy(() => import('../components/Scenes.jsx').then((m) => ({ default: m.CoinScene })));
export const refLink = (code) => `${window.location.origin}/login?ref=${code}`;

// Clickable box: whole box opens its section (keyboard accessible too).
const Go = ({ to, goTab, label, children }) => (
  <div className="gs-in ubox-wrap">
    <div className="ubox" role="link" tabIndex={0} aria-label={label} onClick={() => goTab(to)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goTab(to); } }}>
      {children}
      <i className="ubox-arrow" aria-hidden="true">&rarr;</i>
    </div>
  </div>
);

// Section heading (accent bar) + grid of big boxes.
const Section = ({ title, action, children }) => (
  <section>
    <div className="usec-h"><h2>{title}</h2>{action}</div>
    <div className="usec-grid">{children}</div>
  </section>
);


export default function Overview({ goTab }) {
  const { data, loading, error, reload } = useAsync(() => userApi.get('/me/dashboard'), []);
  const { refresh } = useUser(); const toast = useToast(); const root = useRef(null);
  const [quote, setQuote] = useState(null); const [busy, setBusy] = useState(false); const [showPk, setShowPk] = useState(false);
  useEffect(() => { if (!data || !root.current) return undefined; const c = gsap.context(() => gsap.from('.gs-in', { y: 26, opacity: 0, duration: 0.6, stagger: 0.07, ease: 'power3.out' }), root); return () => c.revert(); }, [data]);
  useEffect(() => { window.addEventListener('sg:roi-credited', reload); return () => window.removeEventListener('sg:roi-credited', reload); }, [reload]);
  if (loading && !data) return <Spinner />; if (error) return <ErrorBox error={error} retry={reload} />;
  const { user, stakes, totals, rank, team, todayIncome, estDaily } = data; const sum = INCOME_TYPES.reduce((a, t) => a + totals[t], 0) || 1;
  const release = async () => { setBusy(true); try { const r = await userApi.post(`/me/stakes/${quote.id}/withdraw-principal`); toast.success('Principal released', `${fmtFixed(r.payout)} SFP added to your income balance.`); setQuote(null); await Promise.all([reload(), refresh()]); } catch (e) { toast.error('Not possible', e.message); } finally { setBusy(false); } };
  const link = refLink(user.referralCode);

  return (
    <div className="col gap-l" ref={root}>
      <Card className="hero-card gs-in" pad={false}>
        <div className="hc-l"><span className="muted small">Total income earned</span><div className="big-num"><CountUp value={user.totalIncome} /> <span className="muted" style={{ fontSize: 18 }}>SFP</span></div>
          <div className="row wrap"><Badge tone="ok">Today +{fmtFixed(todayIncome)}</Badge><Badge tone="info">Est. daily {fmtFixed(estDaily)}</Badge>{rank.current !== '-' && <span className="rank-badge">{rank.current}</span>}</div>
          <div className="ref-box"><span className="mono">{link}</span><Button size="sm" variant="ghost" icon={Copy} onClick={async () => { await copy(link); toast.success('Referral link copied'); }}>Copy</Button></div>
          <div className="row wrap"><Button onClick={() => goTab('packages')} icon={PiggyBank}>Stake now</Button><Button variant="ghost" onClick={() => goTab('wallet')} icon={Landmark}>Deposit / Withdraw</Button></div></div>
        <div className="hc-r"><Suspense fallback={null}><Coin /></Suspense></div>
      </Card>

      <Section title="Account overview">
        <Go to="wallet" goTab={goTab} label="Open Wallet"><Stat label="Deposit balance" icon={Landmark}><CountUp value={user.depositBalance} /></Stat></Go>
        <Go to="incomes" goTab={goTab} label="Open Incomes"><Stat label="Available balance" icon={Coins} tone="gold"><CountUp value={user.incomeBalance} /></Stat></Go>
        <Go to="packages" goTab={goTab} label="Open Packages"><Stat label="Active stake" icon={TrendingUp} sub={<>{`${stakes.filter((s) => s.status === 'active').length} active package(s)`}<Button size="sm" variant="ghost" icon={Layers} onClick={(e) => { e.stopPropagation(); setShowPk(true); }} onKeyDown={(e) => e.stopPropagation()}>View packages</Button></>}><CountUp value={team.self} decimals={0} /></Stat></Go>
        <Go to="team" goTab={goTab} label="Open My Team"><Stat label="Team members" icon={Users2} sub={`${team.directs} direct · ${team.validDirects} active`}><CountUp value={team.teamCount} decimals={0} /></Stat></Go>
      </Section>

      <Section title="Income breakdown" action={<Button size="sm" variant="ghost" onClick={() => goTab('incomes')}>All incomes</Button>}>
        {INCOME_TYPES.map((t) => (
          <Go key={t} to={t === 'RANK' || t === 'STAR' ? 'rank' : 'incomes'} goTab={goTab} label={`Open ${TYPE_LABEL[t]}`}>
            <Stat label={TYPE_LABEL[t]} icon={TrendingUp} tone={t === 'RANK' || t === 'STAR' ? 'gold' : ''} sub={<GrowBar value={totals[t] / sum} tone={t === 'RANK' || t === 'STAR' ? 'gold' : 'accent'} />}>{fmtFixed(totals[t])}</Stat>
          </Go>
        ))}
      </Section>

      <Section title="Rank & levels" action={<Button size="sm" variant="ghost" onClick={() => goTab('rank')}>See rank progress</Button>}>
        <Go to="rank" goTab={goTab} label="Open Rank">
          <Stat label="Current rank" icon={Award} tone="gold" sub={<>{rank.next ? `Next: ${rank.next.rank}` : 'Top rank'}<GrowBar value={rank.next ? Math.min(1, team.self / rank.next.self) : 1} tone="gold" /></>}>{rank.current === '-' ? 'No rank' : rank.current}</Stat>
        </Go>
        <Go to="team" goTab={goTab} label="Open My Team (levels)">
          <Stat label="Levels unlocked" icon={Layers} sub={<GrowBar value={team.unlockedLevels / 25} />}>{team.unlockedLevels} / 25</Stat>
        </Go>
        <Go to="team" goTab={goTab} label="Open My Team (strong leg)"><Stat label="Strong leg" icon={GitBranch}>{compact(team.hi)}</Stat></Go>
        <Go to="team" goTab={goTab} label="Open My Team (other legs)"><Stat label="Other legs" icon={GitBranch}>{compact(team.other)}</Stat></Go>
      </Section>

      <Section title="My stakes" action={<Button size="sm" variant="ghost" onClick={() => goTab('packages')}>New stake</Button>}>
        {stakes.length === 0 ? <div className="empty"><Gift /><b>No stakes yet</b><p>Pick a package to start earning daily rewards.</p></div> :
          stakes.map((s) => {
            const life = s.lockEnd ? Math.min(1, (Date.now() - s.createdAt) / (s.lockEnd - s.createdAt)) : 0; return (
              <Go key={s.id} to="packages" goTab={goTab} label={`Open Packages (${s.pkgName})`}>
                <div className="stake-card"><div className="row between"><b>{s.pkgName}</b><Status s={s.status} /></div>
                  <div className="big-num" style={{ fontSize: 26 }}>{fmt(s.amount)} <span className="muted small">SFP</span></div>
                  <div className="small muted">Earned <b className="ok">{fmtFixed(s.earned)}</b>{s.status === 'active' && <> · today {s.todayRate}%</>}</div>
                  {s.lockEnd ? <><GrowBar value={life} tone="gold" /><div className="tiny muted">Valid till {fmtDate(s.lockEnd)}{s.status === 'active' && s.daysLeft != null && <> · <b>{s.daysLeft}</b> of {s.daysTotal} days left</>}</div></> : <div className="tiny muted">No lock period</div>}
                  {s.status !== 'closed' && <Button size="sm" variant={s.quote.ok ? 'ghost' : 'subtle'} onClick={(e) => { e.stopPropagation(); setQuote(s); }}>Withdraw principal</Button>}</div>
              </Go>);
          })}
      </Section>

      <Modal open={showPk} onClose={() => setShowPk(false)} title="My purchased packages" width={520} footer={<><Button variant="ghost" onClick={() => setShowPk(false)}>Close</Button><Button onClick={() => { setShowPk(false); goTab('packages'); }}>Buy new package</Button></>}>
        {stakes.length === 0 ? <div className="empty"><Gift /><b>No packages purchased yet</b><p>Pick a package to start earning daily rewards.</p></div> :
          <div className="col">
            {stakes.map((s) => (
              <div className="stake-card" key={s.id}>
                <div className="row between"><b>{s.pkgName}</b><Status s={s.status} /></div>
                <div className="big-num" style={{ fontSize: 22 }}>{fmt(s.amount)} <span className="muted small">SFP</span></div>
                <div className="small muted">Bought on <b>{fmtDate(s.createdAt)}</b>{s.lockEnd ? <> · valid till <b>{fmtDate(s.lockEnd)}</b></> : null}</div>
                <div className="small muted">Earned <b className="ok">{fmtFixed(s.earned)}</b>{s.status === 'active' && s.daysLeft != null && <> · <b>{s.daysLeft}</b> days left</>}</div>
              </div>
            ))}
          </div>}
      </Modal>

      <Modal open={!!quote} onClose={() => setQuote(null)} title="Withdraw principal" footer={<><Button variant="ghost" onClick={() => setQuote(null)}>Cancel</Button><Button loading={busy} disabled={!quote?.quote.ok} onClick={release}>Confirm</Button></>}>
        {quote && <div className="col"><dl className="kv"><dt>Package</dt><dd>{quote.pkgName}</dd><dt>Principal</dt><dd>{fmt(quote.amount)} SFP</dd><dt>Income deducted</dt><dd>{fmtFixed(quote.quote.deduction || 0)} SFP</dd><dt>You receive</dt><dd className="ok">{fmtFixed(quote.quote.payout || 0)} SFP</dd></dl>
          <div className={`note ${quote.quote.ok ? 'info' : ''}`}>{quote.quote.reason}</div>{quote.quote.ok && <div className="small muted">The stake closes and stops earning. The amount goes to your income balance (withdrawal fee applies when you cash out).</div>}</div>}
      </Modal>
    </div>
  );
}