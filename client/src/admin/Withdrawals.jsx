// import { useState } from 'react';
// import { Check, ExternalLink, X } from 'lucide-react';
// import { Badge, Button, Card, ErrorBox, Field, Modal, Pagination, Spinner, Table } from '../components/ui.jsx';
// import { adminApi } from '../lib/api.js';
// import { useAsync } from '../lib/hooks.js';
// import { useToast } from '../context/Toast.jsx';
// import { fmtFixed, fmtTime, shortAddr } from '../lib/format.js';

// const TONE = { paid: 'ok', awaiting_claim: 'info', pending: 'warn', expired: 'neutral', rejected: 'danger' };
// const LIST = ['all', 'awaiting_claim', 'paid', 'pending', 'expired', 'rejected'];
// const Who = ({ r }) => <div><b>{r.userName || '-'}</b><div className="mono tiny muted">{r.userCode}</div></div>;
// const Link = ({ base, kind, v }) => (v ? (base ? <a href={`${base}/${kind}/${v}`} target="_blank" rel="noreferrer" className="mono tiny" title={v}>{shortAddr(v)} <ExternalLink size={11} /></a> : <span className="mono tiny" title={v}>{shortAddr(v)}</span>) : <span className="muted">-</span>);

// export default function Withdrawals() {
//   const [status, setStatus] = useState('all'); const [q, setQ] = useState(''); const [page, setPage] = useState(1); const toast = useToast();
//   const { data, loading, error, reload } = useAsync(() => adminApi.get('/withdrawals', { status, q, page }), [status, q, page]);
//   const [m, setM] = useState(null); const [tx, setTx] = useState(''); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
//   const go = async (body, ok) => { setBusy(true); try { await adminApi.post(`/withdrawals/${m.w.id}/status`, body); toast.success(ok); setM(null); reload(); } catch (e) { toast.error('Failed', e.message); } finally { setBusy(false); } };
//   const v = data?.vault; const ex = data?.explorer;
//   return (
//     <div className="col gap-l">
//       {data?.mode === 'onchain' && v && (
//         <Card title="Withdrawal vault" action={<Badge tone={v.error || v.paused ? 'danger' : 'ok'}>{v.error ? 'RPC error' : v.paused ? 'Paused' : 'Live'}</Badge>}>
//           {v.error && <p className="small warn">{v.error}</p>}
//           <dl className="kv">
//             <dt>Vault contract</dt><dd><Link base={ex} kind="address" v={v.address} /></dd>
//             <dt>Pool balance</dt><dd className="ok">{v.balance === undefined ? '-' : `${fmtFixed(v.balance)} ${v.symbol}`}</dd>
//             <dt>Waiting to be claimed</dt><dd>{fmtFixed(v.awaiting)} {v.symbol}</dd>
//             <dt>Total paid out</dt><dd>{fmtFixed(data.totalPaid)} {v.symbol}</dd>
//             <dt>Signer matches contract</dt><dd>{v.signerMatches === undefined ? '-' : v.signerMatches ? <span className="ok">Yes</span> : <span className="bad">No - vouchers will fail</span>}</dd>
//           </dl>
//           <p className="tiny muted">Members claim from this pool with their own wallet. Keep the pool funded - send SFP to the vault address when the balance runs low.</p>
//         </Card>
//       )}
//       <Card title="Withdrawals - all transactions" action={<div className="row wrap"><input className="input" style={{ width: 190, padding: '7px 10px' }} placeholder="Member / tx / wallet" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
//         <select className="input" style={{ width: 150, padding: '7px 10px' }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>{LIST.map((s) => <option key={s} value={s}>{s === 'awaiting_claim' ? 'awaiting wallet' : s}</option>)}</select></div>}>
//         {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : <><Table rows={data.items} empty="No withdrawals" cols={[
//           { h: 'Time', render: (w) => fmtTime(w.ts), cls: 'nw' }, { h: 'Member', render: (w) => <Who r={w} /> },
//           { h: 'Requested', render: (w) => fmtFixed(w.amount), cls: 'r' }, { h: 'Fee', render: (w) => <span className="muted">{fmtFixed(w.fee)}</span>, cls: 'r' }, { h: 'Paid out', render: (w) => <b className="num ok">{fmtFixed(w.net)}</b>, cls: 'r' },
//           { h: 'Wallet', render: (w) => <Link base={ex} kind="address" v={w.address} /> }, { h: 'Tx hash', render: (w) => <Link base={ex} kind="tx" v={w.txHash} /> },
//           { h: 'Mode', render: (w) => <span className="muted small">{w.mode === 'onchain' ? 'on-chain' : 'manual'}</span> },
//           { h: 'Status', render: (w) => <Badge tone={TONE[w.status] || 'neutral'}>{w.status === 'awaiting_claim' ? 'awaiting wallet' : w.status}</Badge> },
//           { h: '', cls: 'r nw', render: (w) => w.status === 'pending' && <span className="row" style={{ justifyContent: 'flex-end' }}><Button size="sm" icon={Check} onClick={() => { setM({ kind: 'paid', w }); setTx(''); }}>Mark paid</Button><Button size="sm" variant="danger" icon={X} onClick={() => { setM({ kind: 'rejected', w }); setNote(''); }}>Reject</Button></span> }]} /><Pagination {...data} onPage={setPage} /></>}
//         <Modal open={!!m} onClose={() => setM(null)} title={m?.kind === 'paid' ? 'Mark withdrawal as paid' : 'Reject & refund'} footer={<><Button variant="ghost" onClick={() => setM(null)}>Cancel</Button>{m?.kind === 'paid' ? <Button loading={busy} onClick={() => go({ status: 'paid', txHash: tx }, 'Marked as paid')}>Confirm paid</Button> : <Button variant="danger" loading={busy} onClick={() => go({ status: 'rejected', note }, 'Rejected and refunded')}>Reject & refund</Button>}</>}>
//           {m && <div className="form"><dl className="kv"><dt>Member</dt><dd>{m.w.userName} ({m.w.userCode})</dd><dt>Send</dt><dd className="ok">{fmtFixed(m.w.net)} SFP</dd><dt>To</dt><dd className="mono tiny">{m.w.address}</dd></dl>
//             {m.kind === 'paid' ? <><p className="small muted">Send the SFP from your treasury wallet first (manual mode), then paste the transaction hash.</p><Field label="Payout tx hash (optional)"><input value={tx} onChange={(e) => setTx(e.target.value.trim())} className="mono" placeholder="0x…" /></Field></> : <Field label="Reason"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>}</div>}
//         </Modal>
//       </Card>
//     </div>
//   );
// }


import { useState } from 'react';
import { ExternalLink } from 'lucide-react';

import {
  Badge,
  Card,
  ErrorBox,
  Pagination,
  Spinner,
  Table,
} from '../components/ui.jsx';

import { adminApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { fmtFixed, fmtTime, shortAddr } from '../lib/format.js';

const TONE = {
  paid: 'ok',
  awaiting_claim: 'info',
  pending: 'warn',
  expired: 'neutral',
  rejected: 'danger',
};

const LIST = [
  'all',
  'awaiting_claim',
  'paid',
  'pending',
  'expired',
  'rejected',
];

const Who = ({ row }) => (
  <div>
    <b>{row.userName || '-'}</b>
    <div className="mono tiny muted">{row.userCode}</div>
  </div>
);

const ExplorerLink = ({ base, kind, value }) => {
  if (!value) return <span className="muted">-</span>;

  const url = base
    ? `${base}/${kind}/${value}`
    : null;

  return url ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="mono tiny"
      title={value}
    >
      {shortAddr(value)} <ExternalLink size={11} />
    </a>
  ) : (
    <span className="mono tiny">{shortAddr(value)}</span>
  );
};

export default function Withdrawals() {
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const {
    data,
    loading,
    error,
    reload,
  } = useAsync(
    () => adminApi.get('/withdrawals', { status, q, page }),
    [status, q, page]
  );

  const vault = data?.vault;
  const explorer = data?.explorer;

  return (
    <div className="col gap-l">
      {vault && (
        <Card
          title="SFP Withdrawal Vault"
          action={
            <Badge
              tone={
                vault.error || vault.paused
                  ? 'danger'
                  : 'ok'
              }
            >
              {vault.error
                ? 'RPC Error'
                : vault.paused
                  ? 'Paused'
                  : 'Live'}
            </Badge>
          }
        >
          {vault.error && (
            <p className="small warn">{vault.error}</p>
          )}

          <dl className="kv">
            <dt>Network</dt>
            <dd>BNB Smart Chain</dd>

            <dt>Vault contract</dt>
            <dd>
              <ExplorerLink
                base={explorer}
                kind="address"
                value={vault.address}
              />
            </dd>

            <dt>Pool balance</dt>
            <dd className="ok">
              {vault.balance === undefined
                ? '-'
                : `${fmtFixed(vault.balance)} ${vault.symbol}`}
            </dd>

            <dt>Waiting to be claimed</dt>
            <dd>
              {fmtFixed(vault.awaiting)} {vault.symbol}
            </dd>

            <dt>Total paid out</dt>
            <dd>
              {fmtFixed(data.totalPaid)} {vault.symbol}
            </dd>

            <dt>Signer matches contract</dt>
            <dd>
              {vault.signerMatches === undefined
                ? '-'
                : vault.signerMatches
                  ? <span className="ok">Yes</span>
                  : <span className="bad">No - check signer</span>}
            </dd>
          </dl>

          <p className="tiny muted">
            Withdrawals are executed by the SFPVault smart contract.
            Admin cannot manually mark a withdrawal as paid.
          </p>
        </Card>
      )}

      <Card
        title="On-chain withdrawals"
        action={
          <div className="row wrap">
            <input
              className="input"
              style={{ width: 190, padding: '7px 10px' }}
              placeholder="Member / tx / wallet"
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
            />

            <select
              className="input"
              style={{ width: 160, padding: '7px 10px' }}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              {LIST.map((item) => (
                <option key={item} value={item}>
                  {item === 'awaiting_claim'
                    ? 'Awaiting wallet'
                    : item}
                </option>
              ))}
            </select>
          </div>
        }
      >
        {error ? (
          <ErrorBox error={error} retry={reload} />
        ) : loading && !data ? (
          <Spinner />
        ) : (
          <>
            <Table
              rows={data?.items || []}
              empty="No withdrawals found"
              cols={[
                {
                  h: 'Time',
                  render: (row) => fmtTime(row.ts),
                  cls: 'nw',
                },
                {
                  h: 'Member',
                  render: (row) => <Who row={row} />,
                },
                {
                  h: 'Requested',
                  render: (row) => fmtFixed(row.amount),
                  cls: 'r',
                },
                {
                  h: 'Fee',
                  render: (row) => (
                    <span className="muted">
                      {fmtFixed(row.fee)}
                    </span>
                  ),
                  cls: 'r',
                },
                {
                  h: 'Net payout',
                  render: (row) => (
                    <b className="num ok">
                      {fmtFixed(row.net)}
                    </b>
                  ),
                  cls: 'r',
                },
                {
                  h: 'Wallet',
                  render: (row) => (
                    <ExplorerLink
                      base={explorer}
                      kind="address"
                      value={row.address}
                    />
                  ),
                },
                {
                  h: 'BscScan transaction',
                  render: (row) => (
                    <ExplorerLink
                      base={explorer}
                      kind="tx"
                      value={row.txHash}
                    />
                  ),
                },
                {
                  h: 'Status',
                  render: (row) => (
                    <Badge tone={TONE[row.status] || 'neutral'}>
                      {row.status === 'awaiting_claim'
                        ? 'Awaiting wallet'
                        : row.status}
                    </Badge>
                  ),
                },
              ]}
            />

            <Pagination
              {...(data || {})}
              onPage={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}
