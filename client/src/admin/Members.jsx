import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, Search, ShieldBan, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { Badge, Button, Card, ErrorBox, Field, Modal, Pagination, Segmented, Spinner, Status, Table } from '../components/ui.jsx';
import { adminApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import PaymentCheck from './PaymentCheck.jsx';
import { useToast } from '../context/Toast.jsx';
import { compact, fmt, fmtDate, fmtFixed, fmtTime, shortAddr, TYPE_LABEL } from '../lib/format.js';

function Drawer({ code, onClose, onChanged }) {
  const { data, loading, error, reload } = useAsync(() => adminApi.get(`/users/${code}`), [code]); const toast = useToast();
  const [adj, setAdj] = useState(false); const [amount, setAmount] = useState(''); const [bucket, setBucket] = useState('deposit'); const [reason, setReason] = useState(''); const [busy, setBusy] = useState(false);
  const act = async (fn, ok) => { setBusy(true); try { await fn(); toast.success(ok); await reload(); onChanged(); } catch (e) { toast.error('Failed', e.message); } finally { setBusy(false); } };
  const viewAs = async () => { try { const r = await adminApi.post(`/users/${code}/access`); sessionStorage.setItem('sg_imp_token', r.token); window.open('/app', '_blank'); } catch (e) { toast.error('Failed', e.message); } };
  return (
    <><motion.div className="drawer-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.aside className="drawer" initial={{ x: 580 }} animate={{ x: 0 }} exit={{ x: 580 }} transition={{ type: 'spring', stiffness: 320, damping: 36 }}>
        <div className="row between"><h3>Member detail</h3><button className="icon-btn" onClick={onClose}><X size={18} /></button></div>
        {loading && !data ? <Spinner /> : error ? <ErrorBox error={error} retry={reload} /> : <>
          <div className="row between wrap"><div><div style={{ fontSize: 17, fontWeight: 700, overflowWrap: 'anywhere' }}>{data.user.fullName || '-'}</div><div className="mono muted small" style={{ overflowWrap: 'anywhere' }}>{data.user.walletAddress}</div><span className="mono muted small">{data.user.referralCode}</span></div><div className="row">{data.user.blocked && <Badge tone="danger">blocked</Badge>}<Badge tone="info">Rank {data.rank}</Badge></div></div>
          <div className="row wrap"><Button size="sm" variant="ghost" icon={Eye} onClick={viewAs}>View as member</Button><Button size="sm" variant="ghost" icon={SlidersHorizontal} onClick={() => setAdj(true)}>Adjust balance</Button>
            <Button size="sm" variant={data.user.blocked ? 'ghost' : 'danger'} icon={data.user.blocked ? ShieldCheck : ShieldBan} loading={busy} onClick={() => act(() => adminApi.post(`/users/${code}/block`), data.user.blocked ? 'Unblocked' : 'Blocked')}>{data.user.blocked ? 'Unblock' : 'Block'}</Button></div>
          <Card><dl className="kv"><dt>Sponsor</dt><dd>{data.sponsor} <span className="mono muted">{data.user.referredBy}</span></dd><dt>Joined</dt><dd>{fmtDate(data.user.createdAt)}</dd><dt>Deposit balance</dt><dd>{fmtFixed(data.user.depositBalance)}</dd><dt>Income balance</dt><dd>{fmtFixed(data.user.incomeBalance)}</dd><dt>Total income</dt><dd>{fmtFixed(data.user.totalIncome)}</dd><dt>Withdrawn</dt><dd>{fmtFixed(data.user.totalWithdrawn)}</dd><dt>Directs (valid)</dt><dd>{data.stats.directs} ({data.stats.validDirects})</dd><dt>Team size</dt><dd>{data.stats.teamCount}</dd><dt>HI / other leg</dt><dd>{compact(data.stats.hi)} / {compact(data.stats.other)}</dd><dt>Levels unlocked</dt><dd>{data.unlockedLevels}</dd></dl></Card>
          <Card title="Stakes"><Table rows={data.stakes} empty="No stakes" cols={[{ h: 'Package', render: (s) => s.pkgName }, { h: 'Amount', render: (s) => fmt(s.amount), cls: 'r' }, { h: 'Earned', render: (s) => fmtFixed(s.earned), cls: 'r' }, { h: 'Payment', render: (s) => s.source === 'onchain' ? 'SFP on-chain' : s.source === 'income' ? 'Re-invest' : 'Deposit balance' }, { h: 'Payment (BscScan)', render: (s) => <PaymentCheck stakeId={s.id} txHash={s.payment?.txHash} source={s.source} explorer={data.explorer} initial={s.paymentCheck} /> }, { h: 'Status', render: (s) => <Status s={s.status} /> }]} /></Card>
          <Card title="Recent ledger"><Table rows={data.ledger} empty="No entries" cols={[{ h: 'Time', render: (e) => fmtTime(e.ts), cls: 'nw' }, { h: 'Type', render: (e) => TYPE_LABEL[e.type] || e.type }, { h: 'Amount', render: (e) => <b className={e.amount >= 0 ? 'ok' : 'bad'}>{fmtFixed(e.amount)}</b>, cls: 'r' }]} /></Card>
          <Modal open={adj} onClose={() => setAdj(false)} title="Manual balance adjustment" footer={<><Button variant="ghost" onClick={() => setAdj(false)}>Cancel</Button><Button loading={busy} onClick={() => act(async () => { await adminApi.post(`/users/${code}/adjust`, { amount: Number(amount), bucket, reason }); setAdj(false); setAmount(''); setReason(''); }, 'Balance adjusted')}>Apply</Button></>}>
            <div className="form"><Segmented value={bucket} onChange={setBucket} options={[{ value: 'deposit', label: 'Deposit' }, { value: 'income', label: 'Income' }]} /><Field label="Amount (negative to debit)"><input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field><Field label="Reason (audited)"><input value={reason} onChange={(e) => setReason(e.target.value)} /></Field></div></Modal></>}
      </motion.aside></>
  );
}

export default function Members() {
  const [q, setQ] = useState(''); const [page, setPage] = useState(1); const [sel, setSel] = useState(null);
  const { data, loading, error, reload } = useAsync(() => adminApi.get('/users', { q, page }), [q, page]);
  return (
    <Card title="Members" action={<div style={{ position: 'relative', width: 260 }}><Search size={15} style={{ position: 'absolute', left: 10, top: 10, opacity: 0.5 }} /><input className="input" style={{ paddingLeft: 32, padding: '8px 10px 8px 32px' }} placeholder="Search name, code or wallet" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>}>
      {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : <><Table rows={data.items} rowKey={(r) => r.referralCode} onRow={(u) => setSel(u.referralCode)} empty="No members found" cols={[
        { h: 'Member', render: (u) => <div><b style={{ overflowWrap: 'anywhere' }}>{u.fullName || '-'}</b> {u.blocked && <Badge tone="danger">blocked</Badge>}<div className="mono tiny muted" style={{ overflowWrap: 'anywhere' }}>{shortAddr(u.walletAddress)} &middot; {u.referralCode}</div></div> },
        { h: 'Sponsor', render: (u) => <span className="mono muted">{u.referredBy}</span> }, { h: 'Rank', render: (u) => u.rank }, { h: 'Self', render: (u) => fmt(u.selfBiz), cls: 'r' }, { h: 'Team biz', render: (u) => compact(u.teamBiz), cls: 'r' }, { h: 'Team', render: (u) => u.teamCount, cls: 'r' },
        { h: 'Income bal.', render: (u) => fmtFixed(u.incomeBalance), cls: 'r' }, { h: 'Joined', render: (u) => fmtDate(u.createdAt), cls: 'nw' }]} /><Pagination {...data} onPage={setPage} /></>}
      <AnimatePresence>{sel && <Drawer key={sel} code={sel} onClose={() => setSel(null)} onChanged={reload} />}</AnimatePresence>
    </Card>
  );
}