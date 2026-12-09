import { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Copy, ExternalLink, Wallet } from 'lucide-react';
import { Badge, Button, Card, ErrorBox, Field, Spinner, Status, Table } from '../components/ui.jsx';
import { userApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { copy, fmtFixed, fmtTime, shortAddr } from '../lib/format.js';
import { claimFromVault, connectForWithdraw, explorerTx, hasWallet, isUserRejected } from '../lib/wallet.js';
import { useUser } from '../context/Session.jsx';
import { useToast } from '../context/Toast.jsx';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TONE = { paid: 'ok', awaiting_claim: 'info', pending: 'warn', expired: 'neutral', rejected: 'danger', confirmed: 'ok' };
const WdStatus = ({ s }) => <Badge tone={TONE[s] || 'neutral'}>{s === 'awaiting_claim' ? 'awaiting wallet' : s}</Badge>;
const TxLink = ({ explorer, hash }) => { const u = explorerTx(explorer, hash); return hash ? (u ? <a href={u} target="_blank" rel="noreferrer" className="mono tiny">{shortAddr(hash)} <ExternalLink size={11} /></a> : <span className="mono tiny">{shortAddr(hash)}</span>) : <span className="muted">-</span>; };

export default function WalletTab() {
  const { data, loading, error, reload } = useAsync(() => userApi.get('/me/wallet'), []); const { refresh, user, impersonating } = useUser(); const toast = useToast();
  const [tx, setTx] = useState(''); const [dAmt, setDAmt] = useState(''); const [wAmt, setWAmt] = useState(''); const [addr, setAddr] = useState(''); const [busy, setBusy] = useState(''); const [step, setStep] = useState('');
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (loading && !data) return <Spinner />; if (error) return <ErrorBox error={error} retry={reload} />;
  const { terms, depositMode, receiver, deposits, withdrawals, withdrawMode, vault } = data; const onchain = withdrawMode === 'onchain';
  const w = Number(wAmt) || 0; const fee = (w * terms.withdrawFeePct) / 100;
  const waiting = withdrawals.find((x) => x.status === 'awaiting_claim' && x.deadline * 1000 > now);
  const run = async (kind, fn, ok) => { setBusy(kind); try { const r = await fn(); toast.success(ok, r.message); await Promise.all([reload(), refresh()]); return true; } catch (e) { toast.error('Request failed', e.message); return false; } finally { setBusy(''); } };

  // wallet popup -> claim tx -> backend verifies the Claimed event on-chain
  const claimAndConfirm = async (wd, voucher) => {
    setStep('Confirm the transaction in your wallet…');
    const { txHash } = await claimFromVault({ voucher });
    setStep('Waiting for blockchain confirmation…');
    for (let i = 0; i < 60; i++) {
      try { await userApi.post(`/me/withdraw/${wd.id}/confirm`, { txHash }); return txHash; }
      catch (e) { if (e.status !== 404 && e.status !== 409) throw e; await sleep(3000); }
    }
    throw new Error('Transaction sent but not confirmed yet. It will be marked paid automatically once the chain confirms it.');
  };
  const finish = async (fn) => {
    setBusy('wd');
    try { await fn(); toast.success('Withdrawal sent to your wallet', 'SFP received on-chain.'); setWAmt(''); }
    catch (e) { toast.error(isUserRejected(e) ? 'Cancelled in wallet' : 'Withdrawal failed', isUserRejected(e) ? 'Your balance stays reserved - press "Claim in wallet" below before the timer ends.' : e.message); }
    finally { setStep(''); setBusy(''); await Promise.all([reload(), refresh()]); }
  };
  const startOnchain = () => finish(async () => {
    if (!hasWallet()) throw new Error('No wallet found. Open this site in MetaMask / Trust Wallet browser.');
    setStep('Connecting your wallet…'); const address = await connectForWithdraw(vault.chainId);
    setStep('Verifying your balance…');
    const r = await userApi.post('/me/withdraw', { amount: w, address }); await Promise.all([reload(), refresh()]);
    await claimAndConfirm(r.withdrawal, r.voucher);
  });
  const resume = (wd) => finish(async () => { const r = await userApi.post(`/me/withdraw/${wd.id}/voucher`); await claimAndConfirm(r.withdrawal, r.voucher); });
  const left = (wd) => { const s = Math.max(0, Math.floor(wd.deadline - now / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  return (
    <div className="col gap-l">
      <div className="g2">
        <Card title="Deposit SFP" action={<Badge tone="info">{depositMode === 'onchain' ? 'Auto-verified' : 'Admin verified'}</Badge>}>
          <div className="form">
            {receiver ? <div className="ref-box"><span className="mono">{receiver}</span><Button size="sm" icon={Copy} onClick={async () => { await copy(receiver); toast.success('Address copied'); }}>Copy</Button></div> : <div className="note">Send SFP (BEP-20) to the platform address shown by support, then submit the transaction hash below.</div>}
            <Field label="Transaction hash"><input value={tx} onChange={(e) => setTx(e.target.value.trim())} placeholder="0x…" className="mono" /></Field>
            {depositMode === 'manual' && <Field label={`Amount sent (min ${terms.minDeposit} ${terms.tokenSymbol})`}><input type="number" value={dAmt} onChange={(e) => setDAmt(e.target.value)} /></Field>}
            <Button icon={ArrowDownToLine} loading={busy === 'dep'} disabled={impersonating || !terms.depositsOpen} onClick={async () => { if (await run('dep', () => userApi.post('/me/deposit', { txHash: tx, amount: Number(dAmt) }), 'Deposit submitted')) { setTx(''); setDAmt(''); } }}>{depositMode === 'onchain' ? 'Verify & credit' : 'Submit for approval'}</Button>
          </div></Card>
        <Card title="Withdraw income" action={<span className="row"><Badge tone={onchain ? 'ok' : 'neutral'}>{onchain ? 'On-chain' : 'Admin pays'}</Badge><Badge tone="warn">{terms.withdrawFeePct}% fee</Badge></span>}>
          <div className="form">
            <dl className="kv"><dt>Income balance</dt><dd className="gold">{fmtFixed(user.incomeBalance)} SFP</dd><dt>Minimum</dt><dd>{terms.minWithdraw} SFP</dd></dl>
            <Field label="Amount (SFP)"><input type="number" value={wAmt} onChange={(e) => setWAmt(e.target.value)} disabled={!!waiting} /></Field>
            {!onchain && <Field label="Receive address (BEP-20)" hint="Defaults to your login wallet"><input value={addr} onChange={(e) => setAddr(e.target.value.trim())} placeholder={user.walletAddress} className="mono" /></Field>}
            <dl className="kv"><dt>Fee</dt><dd>{fmtFixed(fee)}</dd><dt>You receive</dt><dd className="ok">{fmtFixed(w - fee)} SFP</dd></dl>
            {onchain && <p className="tiny muted">We check your balance and the withdrawal pool on the blockchain, then your wallet opens so you can confirm. You pay a small BNB network fee. The wallet you connect receives the SFP.</p>}
            {step && <div className="note row"><Spinner /> <span>{step}</span></div>}
            {onchain && waiting
              ? <div className="note col gap-s"><span>You have <b>{fmtFixed(waiting.net)} SFP</b> waiting to be claimed. Expires in <b>{left(waiting)}</b>.</span><Button icon={Wallet} loading={busy === 'wd'} disabled={impersonating} onClick={() => resume(waiting)}>Claim in wallet</Button></div>
              : <Button icon={onchain ? Wallet : ArrowUpFromLine} loading={busy === 'wd'} disabled={impersonating || !terms.withdrawalsOpen}
                onClick={onchain ? startOnchain : async () => { if (await run('wd', () => userApi.post('/me/withdraw', { amount: w, address: addr || undefined }), 'Withdrawal requested')) setWAmt(''); }}>{onchain ? 'Withdraw to wallet' : 'Request withdrawal'}</Button>}
            <p className="tiny muted">Re-investing from income into a package has no deduction - use the Packages tab.</p>
          </div></Card>
      </div>
      <div className="g2">
        <Card title="Deposit history"><Table rows={deposits} empty="No deposits yet" cols={[{ h: 'Time', render: (d) => fmtTime(d.ts), cls: 'nw' }, { h: 'Tx', render: (d) => <span className="mono tiny">{shortAddr(d.txHash)}</span> }, { h: 'Amount', render: (d) => <b className="num">{fmtFixed(d.amount)}</b>, cls: 'r' }, { h: 'Status', render: (d) => <Status s={d.status} /> }]} /></Card>
        <Card title="Withdrawal history"><Table rows={withdrawals} empty="No withdrawals yet" cols={[{ h: 'Time', render: (x) => fmtTime(x.ts), cls: 'nw' }, { h: 'Net', render: (x) => <b className="num">{fmtFixed(x.net)}</b>, cls: 'r' }, { h: 'To', render: (x) => <span className="mono tiny">{shortAddr(x.address)}</span> }, { h: 'Tx', render: (x) => <TxLink explorer={vault?.explorer} hash={x.txHash} /> }, { h: 'Status', render: (x) => <WdStatus s={x.status === 'awaiting_claim' && x.deadline * 1000 <= now ? 'expired' : x.status} /> }]} /></Card>
      </div>
    </div>
  );
}