import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, ShieldCheck, Wallet } from 'lucide-react';
import { Button, Field, Segmented } from '../components/ui.jsx';
import ParticleWave from '../components/ParticleWave.jsx';
import { BorderBeam, MagicCard, ShimmerButton } from '../components/MagicUI.jsx';
import SafeGlobalLogo from '../components/SafeGlobalLogo.jsx';
import { request } from '../lib/api.js';
import { connectWallet, hasWallet } from '../lib/wallet.js';
import { useUser } from '../context/Session.jsx';
import { useToast } from '../context/Toast.jsx';

export default function Auth() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { user, signIn } = useUser();

  const selectedPkg = sp.get('pkg');
  const selectedAmount = sp.get('amount');

  const [mode, setMode] = useState(
    sp.get('mode') === 'register' || sp.get('ref') || selectedPkg ? 'register' : 'login',
  );
  const [name, setName] = useState('');
  const [sponsor, setSponsor] = useState((sp.get('ref') || '').toUpperCase());
  const [sponsorInfo, setSponsorInfo] = useState(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [devAddr, setDevAddr] = useState('');

  useEffect(() => {
    request('public', '/auth/status').then(setStatus).catch(() => {});
    // If wallet is already connected in browser, check if already registered -> switch to login
    if (window.ethereum?.request) {
      window.ethereum
        .request({ method: 'eth_accounts' })
        .then((accounts) => {
          const addr = accounts?.[0];
          if (!addr) return;
          request('public', '/auth/nonce', {
            query: { address: addr, isRegistration: true },
          }).catch((e) => {
            if (e.data?.alreadyRegistered) {
              setMode('login');
              toast.info('Already registered', 'Your connected wallet is already registered — sign in below.');
            }
          });
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    setSponsorInfo(null);
    if (sponsor.length < 4) return undefined;
    const t = setTimeout(
      () =>
        request('public', `/auth/sponsor/${sponsor}`)
          .then((r) => setSponsorInfo(r.sponsor))
          .catch(() => setSponsorInfo({ error: true })),
      350,
    );
    return () => clearTimeout(t);
  }, [sponsor]);

  if (user) return <Navigate to="/app" replace />;

  const needSponsor = mode === 'register' && status && !status.isFirstUser;

  const validate = () => {
    if (mode === 'register') {
      if (name.trim().length < 2) {
        toast.error('Name required', 'Enter your full name (2-60 characters).');
        return false;
      }
      if (needSponsor && !sponsorInfo?.verified) {
        toast.error(
          'Sponsor code required',
          'A valid sponsor referral code is mandatory to register.',
        );
        return false;
      }
    }
    return true;
  };

  const go = async () => {
    if (!validate()) return;
    setBusy(true);
    try {
      const reg = mode === 'register';
      const { address, signer } = await connectWallet();
      const n = await request('public', '/auth/nonce', {
        query: { address, isRegistration: reg },
      });
      const signature = await signer.signMessage(n.message);
      const r = await request('public', '/auth/verify', {
        method: 'POST',
        body: { address, signature, fullName: name, sponsorCode: sponsor },
      });
      signIn(r.token, r.user);
      toast.success(reg ? 'Welcome to Safe Global' : 'Signed in');
      nav('/app');
    } catch (e) {
      if (e.data?.notRegistered) {
        setMode('register');
        toast.info('Wallet not registered', 'Create your account first.');
      } else if (e.data?.alreadyRegistered) {
        setMode('login');
        toast.info('Already registered', 'Sign in with this wallet.');
      } else {
        toast.error('Could not continue', e.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const dev = async () => {
    setBusy(true);
    try {
      const r = await request('public', '/auth/dev-login', {
        method: 'POST',
        body: { address: devAddr.trim() },
      });
      signIn(r.token, r.user);
      toast.success('Dev session started');
      nav('/app');
    } catch (e) {
      toast.error('Dev sign-in failed', e.message);
    } finally {
      setBusy(false);
    }
  };

  const walletMissing = mode === 'register' && !hasWallet();

  return (
    <div className="auth auth-lp">
      <ParticleWave />
      <div className="lp-ambient-glow" aria-hidden="true" />
      <div className="lp-hero-grid-overlay" aria-hidden="true" />

      <div className="auth-l">
        <motion.div
          className="txt"
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75 }}
        >
          <Link to="/" className="lp-btn lp-btn-ghost lp-btn-sm auth-back">
            <ArrowLeft size={14} /> Back to Home
          </Link>

          <SafeGlobalLogo className="mt" />

          <div className="lp-pill" style={{ marginTop: 22 }}>
            <span className="lp-pill-dot" />
            <span>BNB Smart Chain (BEP20) · Wallet Authentication</span>
          </div>

          <h1 style={{ marginTop: 18 }}>
            Your wallet is <span className="gold-grad">your account.</span>
          </h1>
          <p className="auth-lead">
            Sign a cryptographic message with SafePal or MetaMask to access your staking dashboard—no
            passwords, no emails. Never share your recovery phrase with anyone.
          </p>
        </motion.div>
      </div>

      <div className="auth-r">
        <MagicCard
          lift={0}
          spotlightColor="rgba(34, 211, 238, 0.18)"
          className="card pad auth-card auth-lp-card"
        >
          <BorderBeam colorFrom="#22d3ee" colorTo="#8b5cf6" duration={7} />

          <div className="row between mb" style={{ gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div className="auth-eyebrow">
                {mode === 'register' ? 'NEW BEP20 MEMBER' : 'MEMBER ACCESS'}
              </div>
              <h2 style={{ fontSize: 24, fontFamily: 'var(--lp-font-head)' }}>
                {mode === 'register' ? 'Create account' : 'Welcome back'}
              </h2>
            </div>
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: 'login', label: 'Sign in' },
                { value: 'register', label: 'Register' },
              ]}
            />
          </div>

          <div className="form">
            {mode === 'register' && selectedPkg && (
              <div className="note info row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <span>
                  Selected Package: <b>{selectedPkg}</b>
                </span>
                {selectedAmount && (
                  <span className="mono" style={{ fontWeight: 700 }}>
                    {Number(selectedAmount).toLocaleString()} SFP
                  </span>
                )}
              </div>
            )}

            {mode === 'register' && (
              <>
                <Field label="Full name">
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    maxLength={60}
                  />
                </Field>
                <Field
                  label={`Sponsor code${status?.isFirstUser ? ' (optional - you are the first member)' : ''}`}
                  hint={
                    sponsorInfo?.verified
                      ? undefined
                      : 'Ask the person who invited you for their code.'
                  }
                  error={sponsorInfo?.error ? 'Sponsor code not found.' : undefined}
                >
                  <input
                    value={sponsor}
                    onChange={(e) => setSponsor(e.target.value.toUpperCase().trim())}
                    placeholder="e.g. SG7K2Q9M"
                  />
                </Field>
                {sponsorInfo?.verified && (
                  <div className="note info row" style={{ flexWrap: 'wrap' }}>
                    <CheckCircle2 size={16} /> Sponsor verified:{' '}
                    <b>{sponsorInfo.fullName || sponsorInfo.referralCode}</b>
                    <span className="mono tiny" style={{ opacity: 0.85 }}>
                      ({sponsorInfo.referralCode})
                    </span>
                  </div>
                )}
              </>
            )}

            <ShimmerButton
              type="button"
              disabled={busy || walletMissing}
              onClick={go}
              className={`lp-btn lp-btn-gold lp-btn-lg auth-submit ${busy || walletMissing ? 'is-disabled' : ''}`}
            >
              <Wallet size={17} />
              {busy
                ? 'Connecting wallet…'
                : mode === 'register'
                  ? 'Connect wallet & register'
                  : 'Connect wallet & sign in'}
            </ShimmerButton>

            {!hasWallet() && (
              <div className="note">
                {mode === 'register' ? 'A wallet is required to create an account. ' : ''}No wallet
                detected — open this site in the SafePal / MetaMask in-app browser or install a
                wallet extension.
              </div>
            )}

            <div className="note info row">
              <ShieldCheck size={16} /> We only ask you to sign a message. We never ask for your
              private key or recovery phrase.
            </div>

            {status?.devLogin && mode === 'login' && (
              <>
                <div className="divider" />
                <div className="small muted">
                  Developer mode — sign in without a wallet (existing accounts only, disabled in
                  production)
                </div>
                <Field label="Wallet address of an existing account">
                  <input
                    value={devAddr}
                    onChange={(e) => setDevAddr(e.target.value)}
                    placeholder="0x…"
                    className="mono"
                  />
                </Field>
                <Button
                  variant="ghost"
                  loading={busy}
                  disabled={!devAddr.trim()}
                  onClick={dev}
                >
                  Sign in without wallet
                </Button>
              </>
            )}
          </div>
        </MagicCard>
      </div>
    </div>
  );
}
