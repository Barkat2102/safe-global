import { useState } from 'react';
import { Check, Download, X } from 'lucide-react';
import { Button, Card, ErrorBox, Field, Modal, Pagination, Spinner, Status, Table } from '../components/ui.jsx';
import { adminApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useToast } from '../context/Toast.jsx';
import Withdrawals from './Withdrawals.jsx';
import { fmtFixed, fmtTime, shortAddr, TYPE_LABEL } from '../lib/format.js';

const STATUSES = ['all', 'pending', 'confirmed', 'paid', 'rejected'];
const Filter = ({ value, onChange, list }) => <select className="input" style={{ width: 150, padding: '7px 10px' }} value={value} onChange={(e) => onChange(e.target.value)}>{list.map((s) => <option key={s}>{s}</option>)}</select>;
const Who = ({ r }) => <div><b>{r.userName || '-'}</b><div className="mono tiny muted">{r.userCode}</div></div>;

function Deposits() {
  const [status, setStatus] = useState('pending'); const [page, setPage] = useState(1); const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => adminApi.get('/deposits', { status, page }), [status, page]);
  const [m, setM] = useState(null); const [amt, setAmt] = useState(''); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const go = async (fn, ok) => { setBusy(true); try { await fn(); toast.success(ok); setM(null); reload(); } catch (e) { toast.error('Failed', e.message); } finally { setBusy(false); } };
  return (
    <Card title="Deposits" action={<Filter value={status} onChange={(v) => { setStatus(v); setPage(1); }} list={['all', 'pending', 'confirmed', 'rejected']} />}>
      {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : <><Table rows={data.items} empty="No deposits" cols={[{ h: 'Time', render: (d) => fmtTime(d.ts), cls: 'nw' }, { h: 'Member', render: (d) => <Who r={d} /> }, { h: 'Tx hash', render: (d) => <span className="mono tiny" title={d.txHash}>{shortAddr(d.txHash)}</span> }, { h: 'Amount', render: (d) => <b className="num">{fmtFixed(d.amount)}</b>, cls: 'r' }, { h: 'Mode', render: (d) => d.verified }, { h: 'Status', render: (d) => <Status s={d.status} /> },
        { h: '', cls: 'r nw', render: (d) => d.status === 'pending' && <span className="row" style={{ justifyContent: 'flex-end' }}><Button size="sm" icon={Check} onClick={() => { setM({ kind: 'approve', d }); setAmt(String(d.amount)); }}>Approve</Button><Button size="sm" variant="danger" icon={X} onClick={() => { setM({ kind: 'reject', d }); setNote(''); }}>Reject</Button></span> }]} /><Pagination {...data} onPage={setPage} /></>}
      <Modal open={!!m} onClose={() => setM(null)} title={m?.kind === 'approve' ? 'Approve deposit' : 'Reject deposit'} footer={<><Button variant="ghost" onClick={() => setM(null)}>Cancel</Button>{m?.kind === 'approve' ? <Button loading={busy} onClick={() => go(() => adminApi.post(`/deposits/${m.d.id}/approve`, { amount: Number(amt) }), 'Deposit credited')}>Credit member</Button> : <Button variant="danger" loading={busy} onClick={() => go(() => adminApi.post(`/deposits/${m.d.id}/reject`, { note }), 'Deposit rejected')}>Reject</Button>}</>}>
        {m && <div className="form"><dl className="kv"><dt>Member</dt><dd>{m.d.userName} ({m.d.userCode})</dd><dt>Tx</dt><dd className="mono tiny">{m.d.txHash}</dd></dl><p className="small warn">Verify this transaction on BscScan before approving.</p>
          {m.kind === 'approve' ? <Field label="Confirmed amount (SFP)"><input type="number" value={amt} onChange={(e) => setAmt(e.target.value)} /></Field> : <Field label="Reason (shown to audit log)"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>}</div>}
      </Modal>
    </Card>
  );
}

function Ledger() {
  const [type, setType] = useState('ALL'); const [q, setQ] = useState(''); const [page, setPage] = useState(1); const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => adminApi.get('/ledger', { type, q, page }), [type, q, page]);
  return (
    <Card title="Ledger" action={<div className="row wrap"><input className="input" style={{ width: 150, padding: '7px 10px' }} placeholder="Member code" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /><Filter value={type} onChange={(v) => { setType(v); setPage(1); }} list={['ALL', ...Object.keys(TYPE_LABEL)]} />
      <Button size="sm" variant="ghost" icon={Download} onClick={() => adminApi.download('/admin/ledger/export', { type, q }, 'ledger.csv').catch((e) => toast.error('Export failed', e.message))}>CSV</Button></div>}>
      {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : <><Table rows={data.items} empty="No entries" cols={[{ h: 'Time', render: (e) => fmtTime(e.ts), cls: 'nw' }, { h: 'Member', render: (e) => <span className="mono">{e.userCode}</span> }, { h: 'Type', render: (e) => TYPE_LABEL[e.type] || e.type }, { h: 'Bucket', render: (e) => e.bucket }, { h: 'Amount', render: (e) => <b className={`num ${e.amount >= 0 ? 'ok' : 'bad'}`}>{fmtFixed(e.amount, 4)}</b>, cls: 'r' }, { h: 'Note', render: (e) => <span className="muted small">{e.note}</span> }]} /><Pagination {...data} onPage={setPage} /></>}
    </Card>
  );
}
export default function Money({ view }) { return view === 'deposits' ? <Deposits /> : view === 'withdrawals' ? <Withdrawals /> : <Ledger />; }