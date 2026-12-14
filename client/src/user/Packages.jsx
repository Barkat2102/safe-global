// import { useEffect, useState } from 'react';
// import { motion } from 'framer-motion';
// import { Crown, Gem, Layers, Lock, Repeat, TrendingUp, Wallet } from 'lucide-react';
// import { Badge, Button, ErrorBox, Field, Modal, Spinner } from '../components/ui.jsx';
// import { Tilt, stagger, rise } from '../components/Anim.jsx';
// import { userApi } from '../lib/api.js';
// import { useAsync, useLive } from '../lib/hooks.js';
// import { fmt, fmtFixed } from '../lib/format.js';
// import { useUser } from '../context/Session.jsx';
// import { useToast } from '../context/Toast.jsx';
// import { getSfpWalletInfo, previewTransferGas, sendSfpPackagePayment, verifyWithRetry } from '../lib/wallet.js';
// import GasNote, { useGasPreview } from '../components/GasNote.jsx';

// const ICONS = [Layers, TrendingUp, Crown, Gem];

// export default function Packages({ goTab }) {
//   const { data, loading, error, reload } = useAsync(() => userApi.get('/packages'), []);
//   const { user, refresh, impersonating } = useUser();
//   const toast = useToast();

//   const [sel, setSel] = useState(null);
//   const [amount, setAmount] = useState('');
//   const [source, setSource] = useState('onchain');
//   const [busy, setBusy] = useState(false);
//   const [walletInfo, setWalletInfo] = useState(null);

//   // Admin changed / deleted a package -> refresh instantly for every member.
//   useLive('packages', reload);

//   // BNB balance + estimated gas for the pay-with-wallet option (read-only, no wallet popup).
//   const gasAmount = Number(amount) || 0;
//   const gas = useGasPreview(
//     () => (sel && source === 'onchain' && data?.payment?.enabled && user.walletAddress
//       ? previewTransferGas({ payment: data.payment, amount: gasAmount, from: user.walletAddress })
//       : null),
//     [sel?.id, source, gasAmount, user.walletAddress, Boolean(data)]
//   );
//   const noGas = Boolean(gas.data && !gas.data.enough);
//   useEffect(() => {
//     if (!sel || !data) return;
//     const fresh = data.packages.find((p) => p.id === sel.id);
//     if (!fresh || fresh.active === false || fresh.soldOut) { setSel(null); setWalletInfo(null); toast.info('Package updated', `${sel.name} is no longer available.`); } else setSel(fresh);
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [data]);

//   if (loading && !data) return <Spinner />;
//   if (error) return <ErrorBox error={error} retry={reload} />;

//   const payment = data.payment || {};
//   const dep = Number(user.depositBalance || 0); const inc = Number(user.incomeBalance || 0);
//   const needFor = (p) => Math.max(Number(p.minAmount), Number(data.terms?.minDeposit || 0));
//   const open = (p) => {
//     setSel(p);
//     setAmount(String(p.minAmount));
//     // Prefer paying from the member's own balance when it is enough; otherwise fall back to wallet / deposit.
//     setSource(dep >= needFor(p) ? 'deposit' : inc >= needFor(p) ? 'income' : payment.enabled ? 'onchain' : 'deposit');
//     setWalletInfo(null);
//   };

//   const bal = source === 'income' ? Number(user.incomeBalance || 0) : Number(user.depositBalance || 0);
//   const a = Number(amount) || 0;
//   const submit = async () => {
//     if (!sel || !(a > 0)) return;
//     setBusy(true);
//     let loadingId = null; let txHash = null;
//     try {
//       if (source === 'onchain') {
//         if (!payment.enabled) throw new Error('Direct SFP package payment is not enabled by the server.');
//         // Connect MetaMask and check the live SFP balance first.
//         const info = await getSfpWalletInfo({ payment, amount: a });
//         setWalletInfo(info);
//         if (!info.sufficient) {
//           toast.error('Insufficient balance', `You have ${info.balance} ${payment.symbol || 'SFP'}; this package requires ${fmt(a)} ${payment.symbol || 'SFP'}.`);
//           return;
//         }
//         loadingId = toast.loading('Confirm in your wallet', 'Approve the SFP transfer in your wallet to continue.');
//         const sent = await sendSfpPackagePayment({ payment, amount: a, expectedAddress: user.walletAddress });
//         txHash = sent.txHash;
//         toast.update(loadingId, 'loading', 'Transaction sent', 'Waiting for BNB Smart Chain confirmations…');
//         await sent.tx.wait(Number(payment.minConfirmations || 1));
//         toast.update(loadingId, 'loading', 'Verifying payment', 'Activating your package…');
//         await verifyWithRetry(() => userApi.post('/me/purchase/onchain', { packageId: sel.id, amount: a, txHash }));
//         toast.dismiss(loadingId); loadingId = null;
//       } else {
//         await userApi.post('/me/purchase', { packageId: sel.id, amount: a, source });
//       }

//       toast.success('Package activated', `${sel.name} · ${fmt(a)} SFP.`);
//       setSel(null);
//       setWalletInfo(null);
//       await Promise.all([refresh(), reload()]);
//       goTab('overview');
//     } catch (e) {
//       if (loadingId) toast.dismiss(loadingId);
//       if (txHash) {
//         // Money already left the wallet: never show a plain failure, give the member the hash to quote.
//         toast.warn('Payment sent, activation pending', `Your transfer ${txHash.slice(0, 10)}…${txHash.slice(-6)} is on-chain but the package was not activated yet. Do not pay again - contact support with this hash.`);
//       } else {
//         toast.error('Could not stake', e);
//       }
//     } finally {
//       setBusy(false);
//     }
//   };

//   return <>
//     <div className="row wrap" style={{ marginBottom: 16 }}>
//       <span className="pill muted">Deposit balance <b className="acc">{fmtFixed(dep)}</b></span>
//       <span className="pill muted">Income balance <b className="gold">{fmtFixed(inc)}</b></span>
//       <span className="small muted">You can stake straight from these balances - no wallet payment needed.</span>
//     </div>
//     <motion.div className="auto" variants={stagger} initial="hidden" animate="show" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(290px,1fr))' }}>
//       {data.packages.map((p, i) => {
//         const I = ICONS[i % 4];
//         return <motion.div variants={rise} key={p.id} style={{ height: '100%' }}>
//           <Tilt className="pkg-tilt" max={6}>
//             <div className={`card pad pkg ${p.type === 'fixed' ? 'fixedp' : ''} ${p.soldOut || !p.active ? 'soldout' : ''}`}>
//               {p.soldOut && <div className="ribbon">SOLD OUT</div>}
//               <div className="row"><I className={p.type === 'fixed' ? 'gold' : 'acc'} size={24} /><h3>{p.name}</h3></div>
//               <div>
//                 <div className="rate">{p.roiMin === p.roiMax ? p.roiMin : `${p.roiMin}–${p.roiMax}`}%<span className="muted small"> / day</span></div>
//                 <div className="tiny muted">Today’s rate: <b className="ok">{p.todayRate}%</b></div>
//               </div>
//               <div className="spec">
//                 <div><small>{p.type === 'fixed' ? 'Fixed stake' : 'Minimum'}</small><b>{fmt(p.minAmount)} SFP</b></div>
//                 <div><small>Lock period</small><b>{p.lockMonths ? `${p.lockMonths} months` : 'None'}</b></div>
//                 {p.ctoMax > 0 && <div><small>CTO bonus</small><b>{p.ctoMin}–{p.ctoMax}% / month</b></div>}
//                 <div><small>Early exit</small><b>{p.earlyExit ? 'Yes (1X rule)' : 'No'}</b></div>
//                 {p.slotsLeft !== null && <div><small>Slots left</small><b>{p.slotsLeft}</b></div>}
//               </div>
//               <p className="small muted" style={{ lineHeight: 1.55 }}>{p.desc}</p>
//               {!p.soldOut && p.active && Math.max(dep, inc) >= needFor(p) && <div><Badge tone="ok">You can stake this from your balance</Badge></div>}
//               <Button style={{ marginTop: 'auto' }} disabled={p.soldOut || !p.active || impersonating} icon={Lock} onClick={() => open(p)}>
//                 {p.soldOut ? 'Sold out' : p.active ? 'Stake now' : 'Unavailable'}
//               </Button>
//             </div>
//           </Tilt>
//         </motion.div>;
//       })}
//     </motion.div>

//     <div className="note mt-l">Reward rates are variable and not guaranteed. Rewards start the day after activation.</div>

//     <Modal
//       open={!!sel}
//       onClose={() => { if (!busy) { setSel(null); setWalletInfo(null); } }}
//       title={sel ? `Stake · ${sel.name}` : ''}
//       footer={<>
//         <Button variant="ghost" disabled={busy} onClick={() => { setSel(null); setWalletInfo(null); }}>Cancel</Button>
//         {source !== 'onchain' && <Button loading={busy} disabled={!(a > 0) || bal < a} onClick={submit}>
//           Confirm stake
//         </Button>}
//       </>}
//     >
//       {sel && <div className="form">
//         {(() => {
//           const pick = (next) => { setSource(next); setWalletInfo(null); };
//           const Opt = ({ v, label, value }) => (
//             <button type="button" className={`pay-opt ${source === v ? 'on' : ''}`} onClick={() => pick(v)} disabled={busy}>
//               <span>{label}</span>{value !== undefined && <b>{value}</b>}
//             </button>
//           );
//           return <div className={`pay-src ${payment.enabled ? '' : 'no-wallet'}`}>
//             {payment.enabled && <div className="pay-left"><Opt v="onchain" label="Pay with wallet" /></div>}
//             <div className="pay-right">
//               <Opt v="deposit" label="Deposit balance" value={fmt(dep)} />
//               <Opt v="income" label="Re-invest income" value={fmt(inc)} />
//             </div>
//           </div>;
//         })()}

//         <Field label={`Amount (SFP)${sel.type === 'fixed' ? ' - fixed' : ''}`} hint={`Min ${fmt(sel.minAmount)}${sel.maxAmount > 0 ? ` · max ${fmt(sel.maxAmount)}` : ''}`}>
//           <div className="row" style={{ gap: 8 }}>
//             <input
//               type="number"
//               min="0"
//               value={amount}
//               disabled={sel.type === 'fixed' || busy}
//               style={{ flex: 1 }}
//               onChange={(e) => {
//                 setAmount(e.target.value);
//                 setWalletInfo(null);
//               }}
//             />
//             {sel.type !== 'fixed' && source !== 'onchain' && <Button type="button" size="sm" variant="ghost" disabled={busy || bal <= 0} onClick={() => setAmount(String(Math.floor((sel.maxAmount > 0 ? Math.min(bal, sel.maxAmount) : bal) * 1e4) / 1e4))}>Max</Button>}
//           </div>
//         </Field>

//         <dl className="kv">
//           <dt>Est. daily (today)</dt><dd className="ok">{fmtFixed((a * sel.todayRate) / 100)} SFP</dd>
//           <dt>Lock</dt><dd>{sel.lockMonths ? `${sel.lockMonths} months` : 'None'}</dd>
//           {source !== 'onchain' && <><dt>Available balance</dt><dd>{fmtFixed(bal)} SFP</dd><dt>Balance after staking</dt><dd className={bal - a < 0 ? 'bad' : ''}>{fmtFixed(bal - a)} SFP</dd></>}
//         </dl>

//         {source === 'onchain' && <div className="note info">
//           <div className="row"><Wallet size={16} /> Pay directly from your MetaMask wallet.</div>
//           <div className="tiny">Network: BNB Smart Chain · Chain ID: {payment.chainId || 56}</div>
//           <div className="tiny">Receiver: {payment.receiver || 'Not configured'}</div>
//           <GasNote {...gas} />
//           <Button block icon={Wallet} loading={busy} disabled={busy || !(a > 0) || noGas} onClick={submit}>
//             Confirm to pay
//           </Button>
//           {walletInfo && <div className="tiny" style={{ marginTop: 8, overflowWrap: 'anywhere' }}>
//             <b>Connected:</b> {walletInfo.address}
//           </div>}
//           <div className="tiny" style={{ marginTop: 8 }}>Press Confirm to pay to connect MetaMask and approve the payment. You also need BNB in your wallet for network gas.</div>
//         </div>}

//         {source === 'income' && <div className="note info row"><Repeat size={16} /> Re-investing uses internal income balance.</div>}
//         {source === 'deposit' && bal < a && <div className="note">Not enough deposit balance. Deposit SFP from the Wallet tab first.</div>}
//         {source === 'income' && bal < a && <div className="note">Not enough income balance for this amount.</div>}
//       </div>}
//     </Modal>
//   </>;
// }


import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, Gem, Layers, Lock, Repeat, TrendingUp, Wallet } from 'lucide-react';
import { Badge, Button, ErrorBox, Field, Modal, Spinner } from '../components/ui.jsx';
import { Tilt, stagger, rise } from '../components/Anim.jsx';
import { userApi } from '../lib/api.js';
import { useAsync, useLive } from '../lib/hooks.js';
import { fmt, fmtFixed } from '../lib/format.js';
import { useUser } from '../context/Session.jsx';
import { useToast } from '../context/Toast.jsx';
import { getSfpWalletInfo, sendSfpPackagePayment } from '../lib/wallet.js';

const ICONS = [Layers, TrendingUp, Crown, Gem];

export default function Packages({ goTab }) {
  const { data, loading, error, reload } = useAsync(() => userApi.get('/packages'), []);
  const { user, refresh, impersonating } = useUser();
  const toast = useToast();

  const [sel, setSel] = useState(null);
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState('onchain');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false); // blocks double-click / double-tap purchases
  const [walletInfo, setWalletInfo] = useState(null);

  // Admin changed / deleted a package -> refresh instantly for every member.
  useLive('packages', reload);
  useEffect(() => {
    if (!sel || !data) return;
    const fresh = data.packages.find((p) => p.id === sel.id);
    if (!fresh || fresh.active === false || fresh.soldOut) { setSel(null); setWalletInfo(null); toast.info('Package updated', `${sel.name} is no longer available.`); } else setSel(fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} retry={reload} />;

  const payment = data.payment || {};
  const dep = Number(user.depositBalance || 0); const inc = Number(user.incomeBalance || 0);
  const needFor = (p) => Math.max(Number(p.minAmount), Number(data.terms?.minDeposit || 0));
  const open = (p) => {
    setSel(p);
    setAmount(String(p.minAmount));
    // Prefer paying from the member's own balance when it is enough; otherwise fall back to wallet / deposit.
    setSource(dep >= needFor(p) ? 'deposit' : inc >= needFor(p) ? 'income' : payment.enabled ? 'onchain' : 'deposit');
    setWalletInfo(null);
  };

  const bal = source === 'income' ? Number(user.incomeBalance || 0) : Number(user.depositBalance || 0);
  const a = Number(amount) || 0;
  const submit = async () => {
    if (!sel || !(a > 0) || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      if (source === 'onchain') {
        if (!payment.enabled) throw new Error('Direct SFP package payment is not enabled by the server.');
        // Connect MetaMask and check the live SFP balance first.
        const info = await getSfpWalletInfo({ payment, amount: a });
        setWalletInfo(info);
        if (!info.sufficient) {
          toast.error('Insufficient balance', `You have ${info.balance} ${payment.symbol || 'SFP'}; this package requires ${fmt(a)} ${payment.symbol || 'SFP'}.`);
          return;
        }
        const sent = await sendSfpPackagePayment({ payment, amount: a });
        toast.info('Transaction sent', 'Waiting for BSC confirmations and server verification.');
        await sent.tx.wait(Number(payment.minConfirmations || 1));
        await userApi.post('/me/purchase/onchain', {
          packageId: sel.id,
          amount: a,
          txHash: sent.txHash,
        });
      } else {
        await userApi.post('/me/purchase', { packageId: sel.id, amount: a, source });
      }

      toast.success('Package activated', `${sel.name} · ${fmt(a)} SFP.`);
      setSel(null);
      setWalletInfo(null);
      await Promise.all([refresh(), reload()]);
      goTab('overview');
    } catch (e) {
      toast.error('Could not stake', e?.message || 'Package purchase failed.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return <>
    <div className="row wrap" style={{ marginBottom: 16 }}>
      <span className="pill muted">Deposit balance <b className="acc">{fmtFixed(dep)}</b></span>
      <span className="pill muted">Income balance <b className="gold">{fmtFixed(inc)}</b></span>
      <span className="small muted">You can stake straight from these balances - no wallet payment needed.</span>
    </div>
    <motion.div className="auto" variants={stagger} initial="hidden" animate="show" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(290px,1fr))' }}>
      {data.packages.map((p, i) => {
        const I = ICONS[i % 4];
        return <motion.div variants={rise} key={p.id} style={{ height: '100%' }}>
          <Tilt className="pkg-tilt" max={6}>
            <div className={`card pad pkg ${p.type === 'fixed' ? 'fixedp' : ''} ${p.soldOut || !p.active ? 'soldout' : ''}`}>
              {p.soldOut && <div className="ribbon">SOLD OUT</div>}
              <div className="row"><I className={p.type === 'fixed' ? 'gold' : 'acc'} size={24} /><h3>{p.name}</h3></div>
              <div>
                <div className="rate">{p.roiMin === p.roiMax ? p.roiMin : `${p.roiMin}–${p.roiMax}`}%<span className="muted small"> / day</span></div>
                <div className="tiny muted">Today’s rate: <b className="ok">{p.todayRate}%</b></div>
              </div>
              <div className="spec">
                <div><small>{p.type === 'fixed' ? 'Fixed stake' : 'Minimum'}</small><b>{fmt(p.minAmount)} SFP</b></div>
                <div><small>Lock period</small><b>{p.lockMonths ? `${p.lockMonths} months` : 'None'}</b></div>
                {p.ctoMax > 0 && <div><small>CTO bonus</small><b>{p.ctoMin}–{p.ctoMax}% / month</b></div>}
                <div><small>Early exit</small><b>{p.earlyExit ? 'Yes (1X rule)' : 'No'}</b></div>
                {p.slotsLeft !== null && <div><small>Slots left</small><b>{p.slotsLeft}</b></div>}
              </div>
              <p className="small muted" style={{ lineHeight: 1.55 }}>{p.desc}</p>
              {!p.soldOut && p.active && Math.max(dep, inc) >= needFor(p) && <div><Badge tone="ok">You can stake this from your balance</Badge></div>}
              <Button style={{ marginTop: 'auto' }} disabled={p.soldOut || !p.active || impersonating} icon={Lock} onClick={() => open(p)}>
                {p.soldOut ? 'Sold out' : p.active ? 'Stake now' : 'Unavailable'}
              </Button>
            </div>
          </Tilt>
        </motion.div>;
      })}
    </motion.div>

    <div className="note mt-l">Reward rates are variable and not guaranteed. Rewards start the day after activation.</div>

    <Modal
      open={!!sel}
      onClose={() => { if (!busy) { setSel(null); setWalletInfo(null); } }}
      title={sel ? `Stake · ${sel.name}` : ''}
      footer={<>
        <Button variant="ghost" disabled={busy} onClick={() => { setSel(null); setWalletInfo(null); }}>Cancel</Button>
        {source !== 'onchain' && <Button loading={busy} disabled={!(a > 0) || bal < a} onClick={submit}>
          Confirm stake
        </Button>}
      </>}
    >
      {sel && <div className="form">
        {(() => {
          const pick = (next) => { setSource(next); setWalletInfo(null); };
          const Opt = ({ v, label, value }) => (
            <button type="button" className={`pay-opt ${source === v ? 'on' : ''}`} onClick={() => pick(v)} disabled={busy}>
              <span>{label}</span>{value !== undefined && <b>{value}</b>}
            </button>
          );
          return <div className={`pay-src ${payment.enabled ? '' : 'no-wallet'}`}>
            {payment.enabled && <div className="pay-left"><Opt v="onchain" label="Pay with wallet" /></div>}
            <div className="pay-right">
              <Opt v="deposit" label="Deposit balance" value={fmt(dep)} />
              <Opt v="income" label="Re-invest income" value={fmt(inc)} />
            </div>
          </div>;
        })()}

        <Field label={`Amount (SFP)${sel.type === 'fixed' ? ' - fixed' : ''}`} hint={`Min ${fmt(sel.minAmount)}${sel.maxAmount > 0 ? ` · max ${fmt(sel.maxAmount)}` : ''}`}>
          <div className="row" style={{ gap: 8 }}>
            <input
              type="number"
              min="0"
              value={amount}
              disabled={sel.type === 'fixed' || busy}
              style={{ flex: 1 }}
              onChange={(e) => {
                setAmount(e.target.value);
                setWalletInfo(null);
              }}
            />
            {sel.type !== 'fixed' && source !== 'onchain' && <Button type="button" size="sm" variant="ghost" disabled={busy || bal <= 0} onClick={() => setAmount(String(Math.floor((sel.maxAmount > 0 ? Math.min(bal, sel.maxAmount) : bal) * 1e4) / 1e4))}>Max</Button>}
          </div>
        </Field>

        <dl className="kv">
          <dt>Est. daily (today)</dt><dd className="ok">{fmtFixed((a * sel.todayRate) / 100)} SFP</dd>
          <dt>Lock</dt><dd>{sel.lockMonths ? `${sel.lockMonths} months` : 'None'}</dd>
          {source !== 'onchain' && <><dt>Available balance</dt><dd>{fmtFixed(bal)} SFP</dd><dt>Balance after staking</dt><dd className={bal - a < 0 ? 'bad' : ''}>{fmtFixed(bal - a)} SFP</dd></>}
        </dl>

        {source === 'onchain' && <div className="note info">
          <div className="row"><Wallet size={16} /> Pay directly from your MetaMask wallet.</div>
          <div className="tiny">Network: BNB Smart Chain · Chain ID: {payment.chainId || 56}</div>
          <div className="tiny">Receiver: {payment.receiver || 'Not configured'}</div>
          <Button block icon={Wallet} loading={busy} disabled={busy || !(a > 0)} onClick={submit}>
            Confirm to pay
          </Button>
          {walletInfo && <div className="tiny" style={{ marginTop: 8, overflowWrap: 'anywhere' }}>
            <b>Connected:</b> {walletInfo.address}
          </div>}
          <div className="tiny" style={{ marginTop: 8 }}>Press Confirm to pay to connect MetaMask and approve the payment. You also need BNB in your wallet for network gas.</div>
        </div>}

        {source === 'income' && <div className="note info row"><Repeat size={16} /> Re-invest uses internal income balance.</div>}
        {source === 'deposit' && bal < a && <div className="note">Not enough deposit balance. Deposit SFP from the Wallet tab first.</div>}
        {source === 'income' && bal < a && <div className="note">Not enough income balance for this amount.</div>}
      </div>}
    </Modal>
  </>;
}