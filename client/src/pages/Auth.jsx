import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, ShieldCheck, Wallet } from 'lucide-react';
import { Field, Segmented } from '../components/ui.jsx';
import ParticleWave from '../components/ParticleWave.jsx';
import { BorderBeam, MagicCard, ShimmerButton } from '../components/MagicUI.jsx';
import SafeGlobalLogo from '../components/SafeGlobalLogo.jsx';
import { request } from '../lib/api.js';
import { nameError, sanitizeName, NAME_MAX } from '../lib/name.js';
import { connectWallet, hasWallet, peekAccounts } from '../lib/wallet.js';
import WalletModal from '../components/WalletModal.jsx';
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
  const [fullName, setFullName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [sponsor, setSponsor] = useState((sp.get('ref') || '').toUpperCase());
  const [sponsorInfo, setSponsorInfo] = useState(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickingId, setPickingId] = useState(null);
  const [conn, setConn] = useState(null); // { address, signer, walletName } once a wallet is connected

  useEffect(() => {
    request('public', '/auth/status').then(setStatus).catch(() => {});
    // If the wallet used last time is still connected, check if it is already registered -> switch to login
    peekAccounts().then((accounts) => {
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
    });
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

  const needSponsor = mode === 'register'; // sponsor code is mandatory for every new member

  const validate = () => {
    if (mode === 'register') {
      const err = nameError(fullName);
      if (err) {
        setNameTouched(true);
        toast.error('Name required', err);
        return false;
      }
    }
    if (mode === 'register' && needSponsor && !sponsorInfo?.verified) {
      toast.error('Sponsor code required', 'A valid sponsor referral code is mandatory to register.');
      return false;
    }
    return true;
  };

  // Step 1: the popup lists the wallets. Picking one connects it and shows its address.
  const pickWallet = async (walletId) => {
    setBusy(true);
    setPickingId(walletId);
    try {
      const c = await connectWallet(walletId);
      setConn({ address: c.address, signer: c.signer, walletName: c.walletName });
      setPickerOpen(false);
      // Is this wallet already a member? Switch to the matching section automatically.
      try {
        await request('public', '/auth/nonce', { query: { address: c.address, isRegistration: true } });
        if (mode === 'login') {
          setMode('register');
          toast.info('New wallet', 'This wallet is not registered yet - create your account.');
        }
      } catch (e) {
        if (e.data?.alreadyRegistered && mode === 'register') {
          setMode('login');
          toast.info('Already registered', 'This wallet is already a member - sign in.');
        }
      }
    } catch (e) {
      toast.error('Could not connect', e.message);
    } finally {
      setBusy(false);
      setPickingId(null);
    }
  };

  // Step 2: sign a message with the connected wallet -> register (name required) / log in.
  const go = async () => {
    if (!conn || !validate()) return;
    setBusy(true);
    try {
      const reg = mode === 'register';
      const { address, signer } = conn;
      const n = await request('public', '/auth/nonce', {
        query: { address, isRegistration: reg },
      });
      const signature = await signer.signMessage(n.message);
      const r = await request('public', '/auth/verify', {
        method: 'POST',
        body: { address, signature, sponsorCode: sponsor, fullName: fullName.replace(/\s+/g, ' ').trim() },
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
            Connect any wallet — MetaMask, SafePal, Trust Wallet and more — and sign a message to access your
            staking dashboard. No password and no email needed. Never share your recovery phrase with anyone.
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
                <Field
                  label="Your name (required)"
                  hint={nameTouched && !nameError(fullName) ? undefined : 'Letters and spaces only. This name is shown to your sponsor and the admin.'}
                  error={nameTouched ? nameError(fullName) || undefined : undefined}
                >
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(sanitizeName(e.target.value))}
                    onBlur={() => setNameTouched(true)}
                    maxLength={NAME_MAX}
                    autoComplete="name"
                    placeholder="e.g. Rahul Sharma"
                  />
                </Field>
                <Field
                  label="Sponsor code (required)"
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

            {conn ? (
              <div className="note info" style={{ display: 'grid', gap: 6 }}>
                <div className="row between" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <span className="tiny muted">
                    {mode === 'register' ? 'Registering with' : 'Signing in with'} {conn.walletName}
                  </span>
                  <button
                    type="button"
                    className="tiny"
                    style={{ background: 'none', border: 0, color: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}
                    onClick={() => setPickerOpen(true)}
                    disabled={busy}
                  >
                    Change wallet
                  </button>
                </div>
                <b className="mono" style={{ overflowWrap: 'anywhere' }}>{conn.address}</b>
              </div>
            ) : (
              mode === 'register' && (
                <div className="note">
                  Enter your name and sponsor code, then connect your wallet to finish.
                </div>
              )
            )}

            <ShimmerButton
              type="button"
              disabled={busy}
              onClick={conn ? go : () => setPickerOpen(true)}
              className={`lp-btn lp-btn-gold lp-btn-lg auth-submit ${busy ? 'is-disabled' : ''}`}
            >
              <Wallet size={17} />
              {busy
                ? conn ? 'Waiting for signature…' : 'Connecting wallet…'
                : !conn
                  ? 'Connect wallet'
                  : mode === 'register'
                    ? 'Sign & create account'
                    : 'Sign & sign in'}
            </ShimmerButton>

            {!conn && !hasWallet() && (
              <div className="note">
                {mode === 'register' ? 'A wallet is required to create an account. ' : ''}No wallet
                detected — press the button above to see the supported wallets and install one, or
                open this site inside your wallet&apos;s in-app browser.
              </div>
            )}

            <div className="note info row">
              <ShieldCheck size={16} /> We only ask you to sign a message. We never ask for your
              private key or recovery phrase.
            </div>
          </div>
        </MagicCard>
      </div>

      <WalletModal
        open={pickerOpen}
        onClose={() => !busy && setPickerOpen(false)}
        onSelect={pickWallet}
        busyId={pickingId}
        title="Connect a wallet"
        subtitle="Choose a wallet — use the same one every time you sign in"
      />
    </div>
  );
}