import { useState } from 'react';
import { Star } from 'lucide-react';
import { Badge, Card, ErrorBox, Pagination, Spinner, Stat, Status, Table } from '../components/ui.jsx';
import { CountUp, GrowBar, Ring } from '../components/Anim.jsx';
import { userApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { compact, fmt, fmtDate, fmtFixed, fmtTime, TYPE_LABEL, INCOME_TYPES } from '../lib/format.js';

const Amount = ({ v }) => <b className={`num ${v >= 0 ? 'ok' : 'bad'}`}>{v >= 0 ? '+' : ''}{fmtFixed(v, 4)}</b>;
const ledgerCols = [{ h: 'Time', render: (e) => fmtTime(e.ts), cls: 'nw' }, { h: 'Type', render: (e) => <Badge tone={e.amount >= 0 ? 'ok' : 'neutral'}>{TYPE_LABEL[e.type] || e.type}</Badge> }, { h: 'Details', render: (e) => <span className="muted small">{e.note}</span> }, { h: 'Amount', render: (e) => <Amount v={e.amount} />, cls: 'r' }, { h: 'Balance', render: (e) => <span className="muted num">{fmtFixed(e.balanceAfter)}</span>, cls: 'r' }];

function Ledger({ path, types, withTotals }) {
  const [type, setType] = useState('ALL'); const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useAsync(() => userApi.get(path, { type, page }), [type, page]);
  return (
    <div className="col gap-l">
      {withTotals && data && <div className="g3">{INCOME_TYPES.map((t) => <Stat key={t} label={TYPE_LABEL[t]} tone={t === 'RANK' || t === 'STAR' ? 'gold' : ''}><CountUp value={data.totals[t]} /></Stat>)}</div>}
      <Card title="Records" action={<div className="chips">{['ALL', ...types].map((t) => <button key={t} className={`chip ${type === t ? 'on' : ''}`} onClick={() => { setType(t); setPage(1); }}>{t === 'ALL' ? 'All' : TYPE_LABEL[t]}</button>)}</div>}>
        {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : <><Table rows={data.items} cols={ledgerCols} empty="No records yet" /><Pagination {...data} onPage={setPage} /></>}
      </Card>
    </div>
  );
}
// Every package the member bought runs on its own clock: ROI is paid only until that package's own end date.
function StakeValidity() {
  const { data, loading, error, reload } = useAsync(() => userApi.get('/me/dashboard'), []);
  if (error) return <ErrorBox error={error} retry={reload} />; if (loading && !data) return <Spinner />;
  const cols = [
    { h: 'Package', render: (s) => <b>{s.pkgName}</b> }, { h: 'Amount', render: (s) => <span className="num">{fmt(s.amount)}</span>, cls: 'r' },
    { h: 'Started', render: (s) => fmtDate(s.createdAt), cls: 'nw' },
    { h: 'ROI valid till', render: (s) => (s.lockEnd ? fmtDate(s.lockEnd) : 'No expiry'), cls: 'nw' },
    { h: 'Validity', render: (s) => (s.daysTotal == null ? <span className="muted small">No limit</span> : <div style={{ minWidth: 150 }}><div className="small"><b>{s.daysLeft}</b> <span className="muted">of {s.daysTotal} days left</span></div><GrowBar value={s.daysTotal ? 1 - s.daysLeft / s.daysTotal : 1} tone="gold" /></div>) },
    { h: 'Earned', render: (s) => <b className="num ok">{fmtFixed(s.earned)}</b>, cls: 'r' }, { h: 'Status', render: (s) => <Status s={s.status} /> },
  ];
  return <Card title="My packages - validity"><Table rows={data.stakes} rowKey={(s) => s.id} cols={cols} empty="No packages yet" /></Card>;
}
export const Incomes = () => <div className="col gap-l"><StakeValidity /><Ledger path="/me/incomes" types={INCOME_TYPES} withTotals /></div>;
export const Transactions = () => <Ledger path="/me/transactions" types={['DEPOSIT', 'PURCHASE', 'ROI', 'DIRECT', 'LEVEL', 'RANK', 'CTO', 'STAR', 'WITHDRAW', 'PRINCIPAL']} />;

export function Rank() {
  const { data, loading, error, reload } = useAsync(() => userApi.get('/me/rank'), []);
  if (loading && !data) return <Spinner />; if (error) return <ErrorBox error={error} retry={reload} />;
  const { ranks, stats, current, monthlyOk, monthlyPct, starClub } = data; const next = ranks.find((r) => !r.achieved);
  return (
    <div className="col gap-l">
      <Card className="row" style={{ gap: 28, flexWrap: 'wrap' }}>
        <Ring value={next ? (next.progress.self + next.progress.hi + next.progress.other) / 3 : 1} size={150} stroke={12}><div><div className="rank-badge" style={{ fontSize: 22 }}>{current === '-' ? '—' : current}</div><div className="tiny muted" style={{ marginTop: 6 }}>{next ? `to ${next.rank}` : 'Max rank'}</div></div></Ring>
        <div className="grow col"><h2 style={{ fontSize: 24 }}>{current === '-' ? 'No rank yet' : `Rank ${current}`}</h2>
          <p className="muted small">Business counts 50% from your strongest (HI) leg and 50% from all other legs combined.</p>
          <div className="row wrap"><Badge tone="info">Self {fmt(stats.self)}</Badge><Badge tone="info">HI leg {compact(stats.hi)}</Badge><Badge tone="info">Other legs {compact(stats.other)}</Badge>{current !== '-' && <Badge tone={monthlyOk ? 'ok' : 'warn'}>{monthlyOk ? 'Monthly condition met' : `Add ≥${monthlyPct}% new business in other legs this month`}</Badge>}</div></div>
      </Card>
      <Card title="Rank ladder">
        <div className="ladder head"><span>Rank</span><span>Self</span><span>HI leg</span><span>Other legs</span><span>Reward / day</span></div>
        {ranks.map((r) => <div key={r.rank} className={`ladder ${r.rank === current ? 'me' : ''}`}><b className="gold" style={{ fontSize: 15 }}>{r.rank}</b>
          {['self', 'hi', 'other'].map((k) => <div key={k}><div className="tiny muted num">{compact(r[k])}</div><GrowBar value={r.progress[k]} tone={r.progress[k] >= 1 ? 'ok' : 'accent'} /></div>)}<b className="num gold">{fmt(r.reward)} SFP</b></div>)}
        <p className="small muted mt">Rank reward is credited daily while you qualify. Monthly new business in other legs of at least {monthlyPct}% of the rank requirement is needed to keep rank reward and Star Club.</p>
      </Card>
      <Card title="Star Club (CTO pool)">
        <div className="g5">{starClub.map((s) => <div className="card star-card" key={s.stars}><div className="stars">{'★'.repeat(s.stars)}</div><div className="pc grad-text">{s.pct}%</div><div className="small muted">of monthly turnover</div><Badge tone="gold">{s.ranks.split(',').join(' & ')}</Badge></div>)}</div>
      </Card>
    </div>
  );
}