import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Copy,
  ExternalLink,
  Wallet,
} from 'lucide-react';

import {
  Badge,
  Button,
  Card,
  ErrorBox,
  Field,
  Spinner,
  Status,
  Table,
} from '../components/ui.jsx';

import { userApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import {
  copy,
  fmt,
  fmtFixed,
  fmtTime,
  shortAddr,
} from '../lib/format.js';

import {
  claimFromVault,
  connectForWithdraw,
  explorerTx,
  hasWallet,
  isUserRejected,
  sendSfpDeposit,
  verifyWithRetry,
} from '../lib/wallet.js';

import { useUser } from '../context/Session.jsx';
import { useToast } from '../context/Toast.jsx';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const TONE = {
  paid: 'ok',
  awaiting_claim: 'info',
  expired: 'neutral',
  cancelled: 'neutral',
  failed: 'danger',
  pending: 'warn',
};

const WdStatus = ({ s }) => (
  <Badge tone={TONE[s] || 'neutral'}>
    {s === 'awaiting_claim' ? 'Awaiting wallet' : s}
  </Badge>
);

const TxLink = ({ explorer, hash }) => {
  const url = explorerTx(explorer, hash);

  if (!hash) return <span className="muted">-</span>;

  return url ? (
    <a href={url} target="_blank" rel="noreferrer" className="mono tiny">
      {shortAddr(hash)} <ExternalLink size={11} />
    </a>
  ) : (
    <span className="mono tiny">{shortAddr(hash)}</span>
  );
};

export default function WalletTab() {
  const {
    data,
    loading,
    error,
    reload,
  } = useAsync(() => userApi.get('/me/wallet'), []);

  const { refresh, user, impersonating } = useUser();
  const toast = useToast();

  const [tx, setTx] = useState('');
  const [dAmt, setDAmt] = useState('');
  const [wAmt, setWAmt] = useState('');
  const [busy, setBusy] = useState('');
  const [step, setStep] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [now, setNow] = useState(Date.now());
  const activeWd = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const withdrawals = data?.withdrawals || [];

  const waiting = withdrawals.find(
    (item) =>
      item.status === 'awaiting_claim' &&
      Number(item.deadline) * 1000 > now
  );

  useEffect(() => {
    if (!waiting) return undefined;

    const timer = setInterval(() => {
      reload();
      refresh();
    }, 5000);

    return () => clearInterval(timer);
  }, [Boolean(waiting), reload, refresh]);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} retry={reload} />;

  const {
    terms,
    depositMode,
    receiver,
    deposits,
    withdrawConfigured,
    vault,
    vaultError,
  } = data;

  const configured = Boolean(withdrawConfigured);
  const amount = Number(wAmt) || 0;
  const fee = (amount * Number(terms.withdrawFeePct || 0)) / 100;
  const receive = amount - fee;

  const run = async (kind, fn, successMessage) => {
    setBusy(kind);

    try {
      const result = await fn();

      toast.success(successMessage, result.message || '');
      await Promise.all([reload(), refresh()]);

      return true;
    } catch (error) {
      toast.error('Request failed', error);
      return false;
    } finally {
      setBusy('');
    }
  };

  const onchainDeposit = depositMode === 'onchain';

  // ---- On-chain deposit: member's wallet sends SFP to the platform address, server verifies the transfer and credits it ----
  const depositFromWallet = async () => {
    const value = Number(dAmt);
    const min = Number(terms.minDeposit || 0);

    if (!(value > 0) || value < min) {
      toast.error('Invalid amount', `Minimum deposit is ${min} ${terms.tokenSymbol || 'SFP'}.`);
      return;
    }

    if (!hasWallet()) {
      toast.error('No wallet found', 'Open this site in MetaMask, Trust Wallet or SafePal and try again.');
      return;
    }

    setBusy('dep');
    let id = null;
    let hash = null;

    try {
      const payment = data.payment?.tokenAddress
        ? data.payment
        : (await userApi.get('/packages')).payment;

      if (!payment?.tokenAddress || !payment?.receiver) {
        throw new Error('On-chain deposit is not configured by the server.');
      }

      id = toast.loading('Confirm in your wallet', `Approve the transfer of ${fmt(value)} ${terms.tokenSymbol || 'SFP'} in your wallet.`);

      const sent = await sendSfpDeposit({
        payment,
        amount: value,
        expectedAddress: user.walletAddress,
      });

      hash = sent.txHash;
      toast.update(id, 'loading', 'Transaction sent', 'Waiting for BNB Smart Chain confirmations…');

      await sent.tx.wait(Number(payment.minConfirmations || 1));

      toast.update(id, 'loading', 'Verifying deposit', 'Checking the transfer on-chain…');

      const result = await verifyWithRetry(() => userApi.post('/me/deposit', { txHash: hash }));

      toast.update(
        id,
        'success',
        'Deposit credited',
        `${fmtFixed(result.deposit?.amount ?? value)} ${terms.tokenSymbol || 'SFP'} added to your deposit balance.`
      );

      setDAmt('');
      setTx('');
      setShowManual(false);
      await Promise.all([reload(), refresh()]);
    } catch (error) {
      if (hash) {
        // The SFP already left the wallet: keep the hash so the member can finish with "Verify & credit".
        setTx(hash);
        setShowManual(true);
        const msg = `Transfer ${hash.slice(0, 10)}…${hash.slice(-6)} is on-chain but not credited yet. Press "Verify & credit" below in a minute. Do not send again.`;
        if (id) toast.update(id, 'warn', 'Deposit sent, credit pending', msg);
        else toast.warn('Deposit sent, credit pending', msg);
      } else {
        if (id) toast.dismiss(id);
        toast.error('Deposit failed', error);
      }
    } finally {
      setBusy('');
    }
  };

  const verifyByHash = async () => {
    const success = await run(
      'dep',
      () => userApi.post('/me/deposit', { txHash: tx, amount: Number(dAmt) }),
      'Deposit credited'
    );

    if (success) {
      setTx('');
      setDAmt('');
    }
  };

  const demoMode = Boolean(data?.withdrawDemo);

  // Release a pending demo withdrawal (balance goes back, amount field is usable again).
  const cancelPending = async (id) => {
    try {
      await userApi.post(`/me/withdraw/${id}/voucher`, { cancel: true });
      return true;
    } catch {
      return false;
    }
  };

  const claimAndConfirm = async (withdrawal, voucher) => {
    activeWd.current = withdrawal.id;
    setStep('Confirm the transaction in your wallet...');

    const { txHash, tx: walletTx } = await claimFromVault({ voucher });

    setStep('Waiting for BNB Smart Chain confirmation...');

    // Wait for the transaction to be mined in the member's wallet.
    await walletTx.wait();

    // Backend independently verifies the actual vault event.
    for (let i = 0; i < 60; i++) {
      try {
        await userApi.post(
          `/me/withdraw/${withdrawal.id}/confirm`,
          { txHash }
        );

        return txHash;
      } catch (error) {
        if (error.status !== 404 && error.status !== 409) {
          throw error;
        }

        await sleep(3000);
      }
    }

    throw new Error(
      'Transaction was sent. Backend verification is still pending. Check your withdrawal history shortly.'
    );
  };

  const finish = async (fn) => {
    setBusy('wd');

    try {
      await fn();

      toast.success(
        'Withdrawal successful',
        'Your SFP claim was confirmed on BNB Smart Chain.'
      );

      setWAmt('');
    } catch (error) {
      if (isUserRejected(error)) {
        // Demo withdrawals are released at once, so the member can enter an amount again.
        const released = demoMode && activeWd.current
          ? await cancelPending(activeWd.current)
          : false;

        toast.info(
          'Wallet transaction cancelled',
          released
            ? 'Withdrawal cancelled. Your balance has been restored.'
            : 'Your reserved balance remains in the pending withdrawal. You can claim it again.'
        );
      } else {
        toast.error('Withdrawal failed', error);
      }
    } finally {
      setStep('');
      setBusy('');

      await Promise.all([reload(), refresh()]);
    }
  };

  const startOnchain = () => finish(async () => {
    if (!hasWallet()) {
      throw new Error(
        'No wallet found. Open the site in MetaMask or Trust Wallet.'
      );
    }

    if (!configured || !vault) {
      throw new Error(vaultError || 'Withdrawal vault is not configured.');
    }

    setStep('Connecting your wallet...');

    const address = await connectForWithdraw(vault.chainId);

    if (
      address.toLowerCase() !==
      String(user.walletAddress || '').toLowerCase()
    ) {
      throw new Error(
        'Connected wallet does not match your registered account wallet.'
      );
    }

    setStep('Checking income balance and vault liquidity...');

    const result = await userApi.post('/me/withdraw', {
      amount,
      address,
    });

    await Promise.all([reload(), refresh()]);

    await claimAndConfirm(
      result.withdrawal,
      result.voucher
    );
  });

  const resume = (withdrawal) => finish(async () => {
    const result = await userApi.post(
      `/me/withdraw/${withdrawal.id}/voucher`
    );

    await claimAndConfirm(
      result.withdrawal,
      result.voucher
    );
  });

  return (
    <div className="col gap-l">
      <div className="g2">
        <Card
          title="Deposit SFP"
          action={
            <Badge tone="info">
              {depositMode === 'onchain' ? 'Auto-verified' : 'Admin verified'}
            </Badge>
          }
        >
          <div className="form">
            {receiver ? (
              <div className="ref-box">
                <span className="mono">{receiver}</span>

                <Button
                  size="sm"
                  icon={Copy}
                  onClick={async () => {
                    await copy(receiver);
                    toast.success('Address copied');
                  }}
                >
                  Copy
                </Button>
              </div>
            ) : (
              <div className="note">
                Platform deposit address is not configured.
              </div>
            )}

            {onchainDeposit && (
              <>
                <Field label={`Amount (${terms.tokenSymbol || 'SFP'})`} hint={`Min ${terms.minDeposit}`}>
                  <input
                    type="number"
                    min={terms.minDeposit}
                    value={dAmt}
                    onChange={(e) => setDAmt(e.target.value)}
                    disabled={busy === 'dep'}
                    placeholder={`Min ${terms.minDeposit}`}
                  />
                </Field>

                <Button
                  icon={Wallet}
                  loading={busy === 'dep'}
                  disabled={impersonating || !terms.depositsOpen || !receiver || !(Number(dAmt) > 0)}
                  onClick={depositFromWallet}
                >
                  Deposit from wallet
                </Button>

                <p className="tiny muted">
                  Your wallet opens and sends SFP straight to the platform address on BNB Smart Chain.
                  The deposit is verified on-chain and credited automatically. You need a little BNB for gas.
                </p>

                <button
                  type="button"
                  className="tiny muted"
                  style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer', textDecoration: 'underline' }}
                  onClick={() => setShowManual((v) => !v)}
                >
                  {showManual ? 'Hide' : 'Already sent SFP? Verify with transaction hash'}
                </button>
              </>
            )}

            {(!onchainDeposit || showManual) && (
              <>
                <Field label="Transaction hash">
                  <input
                    value={tx}
                    onChange={(e) => setTx(e.target.value.trim())}
                    placeholder="0x..."
                    className="mono"
                  />
                </Field>

                {depositMode === 'manual' && (
                  <Field label={`Amount sent (min ${terms.minDeposit} ${terms.tokenSymbol})`}>
                    <input
                      type="number"
                      value={dAmt}
                      onChange={(e) => setDAmt(e.target.value)}
                    />
                  </Field>
                )}

                <Button
                  icon={ArrowDownToLine}
                  loading={busy === 'dep'}
                  disabled={impersonating || !terms.depositsOpen || !tx}
                  onClick={verifyByHash}
                >
                  {onchainDeposit ? 'Verify & credit' : 'Submit for approval'}
                </Button>
              </>
            )}
          </div>
        </Card>

        <Card
          title="Withdraw SFP"
          action={
            <span className="row">
              <Badge tone={configured ? 'ok' : 'neutral'}>
                {configured ? 'Vault On-chain' : 'Unavailable'}
              </Badge>

              <Badge tone="warn">
                {terms.withdrawFeePct}% Fee
              </Badge>
            </span>
          }
        >
          <div className="form">
            <dl className="kv">
              <dt>Income balance</dt>
              <dd className="gold">
                {fmtFixed(user.incomeBalance)} SFP
              </dd>

              <dt>Minimum withdrawal</dt>
              <dd>{terms.minWithdraw} SFP</dd>
            </dl>

            <Field label="Amount (SFP)">
              <input
                type="number"
                min={terms.minWithdraw}
                value={wAmt}
                onChange={(e) => setWAmt(e.target.value)}
                disabled={Boolean(waiting)}
              />
            </Field>

            <dl className="kv">
              <dt>Fee</dt>
              <dd>{fmtFixed(fee)} SFP</dd>

              <dt>You receive</dt>
              <dd className="ok">{fmtFixed(receive)} SFP</dd>
            </dl>

            <p className="tiny muted">
              Your withdrawal is paid from the platform SFP vault.
              MetaMask or Trust Wallet will open for your confirmation.
              You need BNB in your wallet to pay the network gas fee.
            </p>

            {!configured && (
              <div className="note">
                {vaultError ||
                  'On-chain withdrawal configuration is unavailable. Please contact platform support.'}
              </div>
            )}

            {step && (
              <div className="note row">
                <Spinner />
                <span>{step}</span>
              </div>
            )}

            {waiting ? (
              <div className="note col gap-s">
                <span>
                  <b>{fmtFixed(waiting.net)} SFP</b> is waiting for your
                  wallet confirmation.
                </span>

                <Button
                  icon={Wallet}
                  loading={busy === 'wd'}
                  disabled={impersonating}
                  onClick={() => resume(waiting)}
                >
                  Claim in wallet
                </Button>

                {demoMode && (
                  <Button
                    disabled={impersonating || busy === 'wd'}
                    onClick={async () => {
                      const ok = await cancelPending(waiting.id);

                      if (ok) {
                        toast.success('Withdrawal cancelled', 'Your balance has been restored.');
                      } else {
                        toast.error('Could not cancel', 'Please try again.');
                      }

                      await Promise.all([reload(), refresh()]);
                    }}
                  >
                    Cancel withdrawal
                  </Button>
                )}
              </div>
            ) : (
              <Button
                icon={Wallet}
                loading={busy === 'wd'}
                disabled={
                  impersonating ||
                  !configured ||
                  !terms.withdrawalsOpen ||
                  !amount ||
                  amount < terms.minWithdraw ||
                  amount > user.incomeBalance
                }
                onClick={startOnchain}
              >
                Withdraw on-chain
              </Button>
            )}

            <p className="tiny muted">
              Every successful withdrawal is publicly verifiable on BscScan.
            </p>
          </div>
        </Card>
      </div>

      <div className="g2">
        <Card title="Deposit history">
          <Table
            rows={deposits}
            empty="No deposits yet"
            cols={[
              {
                h: 'Time',
                render: (item) => fmtTime(item.ts),
                cls: 'nw',
              },
              {
                h: 'Transaction',
                render: (item) => (
                  <span className="mono tiny">
                    {shortAddr(item.txHash)}
                  </span>
                ),
              },
              {
                h: 'Amount',
                render: (item) => (
                  <b className="num">{fmtFixed(item.amount)}</b>
                ),
                cls: 'r',
              },
              {
                h: 'Status',
                render: (item) => <Status s={item.status} />,
              },
            ]}
          />
        </Card>

        <Card title="Withdrawal history">
          <Table
            rows={withdrawals}
            empty="No withdrawals yet"
            cols={[
              {
                h: 'Time',
                render: (item) => fmtTime(item.ts),
                cls: 'nw',
              },
              {
                h: 'Net',
                render: (item) => (
                  <b className="num">{fmtFixed(item.net)}</b>
                ),
                cls: 'r',
              },
              {
                h: 'To',
                render: (item) => (
                  <span className="mono tiny">
                    {shortAddr(item.address)}
                  </span>
                ),
              },
              {
                h: 'Transaction',
                render: (item) => (
                  <TxLink explorer={vault?.explorer} hash={item.txHash} />
                ),
              },
              {
                h: 'Status',
                render: (item) => <WdStatus s={item.status} />,
              },
            ]}
          />
        </Card>
      </div>
    </div>
  );
}