import { useState } from 'react';

import { Badge, Button, Card, ErrorBox, Field, Pagination, Spinner, Table } from '../components/ui.jsx';
import { adminApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useToast } from '../context/Toast.jsx';
import { fmt, fmtFixed, fmtTime } from '../lib/format.js';

const fmtOffset = (m) => { const sign = m < 0 ? '-' : '+'; const a = Math.abs(m); return `UTC${sign}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''}`; };
function Payouts() {
  const [page, setPage] = useState(1); // job history: 10 rows per page
  const { data, loading, error, reload } = useAsync(() => adminApi.get('/payouts', { page }), [page]); const toast = useToast();
  const [rates, setRates] = useState({});
  if (loading && !data) return <Spinner />; if (error) return <ErrorBox error={error} retry={reload} />;
  const setRate = async (p, rate) => { try { await adminApi.post('/rates', { date: data.rateDate, packageId: p.id, rate }); toast.success('Rate override saved'); reload(); } catch (e) { toast.error('Failed', e.message); } };
  return (
    <div className="col gap-l">
      <Card title="Automatic payouts" action={<Badge tone="ok">automatic · {fmtOffset(data.schedule.timezoneOffsetMin)}</Badge>}>
        <dl className="kv">
          <dt>Daily payout</dt><dd>Every day at 12:00 AM ({fmtOffset(data.schedule.timezoneOffsetMin)}) - staking ROI, level income, rank reward</dd>
          <dt>Monthly payout</dt><dd>Right after a month ends - package CTO bonus and Star Club</dd>
          <dt>Next daily payout</dt><dd>{fmtTime(data.schedule.nextDailyRunAt)} <span className="muted">(for {data.schedule.nextDate})</span></dd>
          <dt>Last check</dt><dd>{data.schedule.lastTickAt ? fmtTime(data.schedule.lastTickAt) : 'starting…'} {data.schedule.lastError && <Badge tone="danger">{data.schedule.lastError}</Badge>}</dd>
          <dt>Missed days</dt><dd>Paid automatically on restart (up to {data.schedule.backfillDays} days back). Nobody loses ROI if the server is down.</dd>
        </dl>
        <p className="small muted mt">This page is read-only: payouts cannot be started or repeated from the admin panel, and every credit has a unique key so nothing is ever paid twice.</p>
      </Card>
      <Card title={`ROI rates for the next payout · ${data.rateDate}`}><p className="small muted mb">By default each package gets a deterministic rate inside its range for the day. Today’s payout already ran at 12:00 AM, so a rate set here applies to the <b>next</b> payout.</p>
        <Table rows={data.rates} rowKey={(r) => r.id} cols={[{ h: 'Package', render: (p) => <b>{p.name}</b> }, { h: 'Range', render: (p) => `${p.min}–${p.max}%` }, { h: "Today's rate", render: (p) => <b className="num ok">{p.rate}%</b> }, { h: '', render: (p) => p.overridden && <Badge tone="warn">overridden</Badge> },
          { h: 'Override %', cls: 'r', render: (p) => <span className="row" style={{ justifyContent: 'flex-end' }}><input className="input" style={{ width: 90, padding: '6px 8px' }} type="number" step="0.05" placeholder={String(p.rate)} value={rates[p.id] ?? ''} onChange={(e) => setRates({ ...rates, [p.id]: e.target.value })} /><Button size="sm" variant="ghost" onClick={() => setRate(p, rates[p.id])}>Set</Button>{p.overridden && <Button size="sm" variant="subtle" onClick={() => setRate(p, '')}>Clear</Button>}</span> }]} /></Card>
      <Card title="Job history"><Table rows={data.jobs} rowKey={(j) => j.key + j.ts} empty="No jobs yet" cols={[{ h: 'Job', render: (j) => <b className="mono">{j.key}</b> }, { h: 'Ran at', render: (j) => fmtTime(j.ts), cls: 'nw' }, { h: 'Stakes', render: (j) => j.stakes ?? j.ctoStakes ?? '-', cls: 'r' }, { h: 'ROI / CTO', render: (j) => fmtFixed(j.roi ?? j.cto ?? 0), cls: 'r' }, { h: 'Level', render: (j) => (j.level !== undefined ? fmtFixed(j.level) : '-'), cls: 'r' }, { h: 'Rank / Star', render: (j) => fmtFixed(j.rank ?? j.star ?? 0), cls: 'r' }]} />
        <Pagination page={data.jobsPage.page} pages={data.jobsPage.pages} total={data.jobsPage.total} onPage={setPage} /></Card>
    </div>
  );
}

function System() {
  const { data, loading, error, reload } = useAsync(() => adminApi.get('/system'), []); const [page, setPage] = useState(1);
  const au = useAsync(() => adminApi.get('/audit', { page }), [page]);
  if (loading && !data) return <Spinner />; if (error) return <ErrorBox error={error} retry={reload} />;
  return (
    <div className="col gap-l">
      <div className="g2">
        <Card title="Runtime"><dl className="kv"><dt>Database</dt><dd>{data.store === 'mongo' ? <Badge tone="ok">MongoDB</Badge> : <Badge tone="warn">JSON file fallback</Badge>}</dd><dt>Environment</dt><dd>{data.env}</dd><dt>Node</dt><dd>{data.node}</dd><dt>Uptime</dt><dd>{fmt(data.uptime)} s</dd><dt>Deposit mode</dt><dd>{data.depositMode}{data.depositMode === 'onchain' && !data.tokenConfigured && <Badge tone="danger">not configured</Badge>}</dd></dl></Card>
        <Card title="Records"><dl className="kv">{Object.entries(data.counts).map(([k, v]) => [<dt key={k + 't'} style={{ textTransform: 'capitalize' }}>{k}</dt>, <dd key={k}>{fmt(v)}</dd>])}</dl></Card>
      </div>
      <Card title="Audit log">{au.loading && !au.data ? <Spinner /> : <><Table rows={au.data?.items} empty="No audit entries" cols={[{ h: 'Time', render: (a) => fmtTime(a.ts), cls: 'nw' }, { h: 'Action', render: (a) => <Badge tone={/FAIL|BLOCK|LOCK/.test(a.action) ? 'danger' : 'info'}>{a.action}</Badge> }, { h: 'Actor', render: (a) => a.admin || a.email || '-' }, { h: 'Details', render: (a) => <span className="muted small mono">{JSON.stringify(Object.fromEntries(Object.entries(a).filter(([k]) => !['id', 'ts', 'action', 'admin', 'email'].includes(k))))}</span> }]} /><Pagination {...(au.data || {})} onPage={setPage} /></>}</Card>
    </div>
  );
}
export default function Ops({ view }) { return view === 'payouts' ? <Payouts /> : <System />; }