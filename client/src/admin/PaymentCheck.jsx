import { useState } from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { Badge, Button } from '../components/ui.jsx';
import { adminApi } from '../lib/api.js';
import { useToast } from '../context/Toast.jsx';
import { fmtTime, shortAddr } from '../lib/format.js';

const TONE = { verified: 'ok', pending: 'warn', failed: 'danger', mismatch: 'danger', error: 'warn', internal: 'neutral' };
const LABEL = { verified: 'Verified on BSC', pending: 'Pending', failed: 'Tx failed', mismatch: 'Does not match', error: 'Check error', internal: 'Balance payment' };

// BscScan link + "Verify" button for one package purchase. The server re-reads the transaction from the BSC node
// (same data as BscScan) and compares token, sender, receiver and amount with the purchase.
export default function PaymentCheck({ stakeId, txHash, source, explorer, initial, compact = false }) {
  const toast = useToast();
  const [res, setRes] = useState(initial || null); const [busy, setBusy] = useState(false);
  const base = explorer || 'https://bscscan.com';
  const run = async () => {
    setBusy(true);
    try { const r = await adminApi.post(`/stakes/${encodeURIComponent(stakeId)}/check-payment`); setRes({ state: r.state, message: r.message, at: r.check?.at }); }
    catch (e) { toast.error('Check failed', e.message); } finally { setBusy(false); }
  };
  return (
    <div className="col" style={{ gap: 6, alignItems: 'flex-start', minWidth: 0 }}>
      {txHash
        ? <a href={`${base}/tx/${txHash}`} target="_blank" rel="noreferrer" className="mono tiny" title={`Open on BscScan: ${txHash}`}>{shortAddr(txHash)} <ExternalLink size={11} /></a>
        : <span className="muted tiny">{source === 'income' ? 'Re-invest (income balance)' : 'Deposit balance'}</span>}
      <div className="row wrap" style={{ gap: 6 }}>
        <Button size="sm" variant="ghost" icon={ShieldCheck} loading={busy} onClick={run}>{res ? 'Re-check' : 'Verify'}</Button>
        {res && <span title={res.message}><Badge tone={TONE[res.state] || 'neutral'}>{LABEL[res.state] || res.state}</Badge></span>}
      </div>
      {res && !compact && <div className="tiny muted" style={{ maxWidth: 260, overflowWrap: 'anywhere' }}>{res.message}{res.at ? ` (checked ${fmtTime(res.at)})` : ''}</div>}
    </div>
  );
}