import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Button, Field } from '../components/ui.jsx';
import LottieIcon from '../components/LottieIcon.jsx';
import { useAdmin } from '../context/Session.jsx';
import { useToast } from '../context/Toast.jsx';
import { ADMIN_BASE } from '../lib/adminPath.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export default function AdminLogin() {
  const { admin, login } = useAdmin(); const toast = useToast(); const nav = useNavigate();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [show, setShow] = useState(false); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false);
  if (admin && !done) return <Navigate to={ADMIN_BASE} replace />;
  const submit = async (e) => {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) return toast.error('Validation error', 'Enter a valid admin email address.');
    if (pw.length < 6) return toast.error('Validation error', 'Password must be at least 6 characters.');
    setBusy(true);
    try { await login(email.trim(), pw); setDone(true); setTimeout(() => nav(ADMIN_BASE, { replace: true }), 900); }
    catch (err) { toast.error('Sign-in failed', err.message); setBusy(false); }
  };
  return (
    <div className="login-bg"><motion.form onSubmit={submit} className="card pad" style={{ width: '100%', maxWidth: 400 }} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      <div className="pulse-bar" style={{ margin: '-20px -20px 20px', borderRadius: '10px 10px 0 0' }} />
      <div className="a-brand" style={{ padding: 0, marginBottom: 18 }}><i><ShieldCheck size={17} /></i><div>Safe Global<small>Operations console</small></div></div>
      {done ? <div className="center"><LottieIcon kind="success" size={110} loop={false} /><p className="muted">Access granted</p></div> : <div className="form">
        <Field label="Admin email"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus /></Field>
        <Field label="Password"><div style={{ position: 'relative' }}><input type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" style={{ paddingRight: 40 }} /><button type="button" className="icon-btn" style={{ position: 'absolute', right: 3, top: 3 }} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></Field>
        <Button loading={busy} type="submit" size="lg">Sign in</Button>
        <p className="tiny muted center">Authorised personnel only. Failed attempts are rate-limited and audited.</p></div>}
    </motion.form></div>
  );
}
