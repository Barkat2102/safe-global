import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { adminApi, getToken, setToken, userApi, impersonating } from '../lib/api.js';

// ---- member session ----
const UserCtx = createContext(null);
export const useUser = () => useContext(UserCtx);
// A usable member always has a referral code; anything else is treated as "not signed in" instead of crashing the UI.
// const clean = (u) => (u && typeof u === 'object' && u.referralCode ? { fullName: 'Member', walletAddress: '', depositBalance: 0, incomeBalance: 0, totalIncome: 0, totalWithdrawn: 0, rank: '-', ...u } : null);

const clean = (u) => (u && typeof u === 'object' && u.referralCode ? { walletAddress: '', depositBalance: 0, incomeBalance: 0, totalIncome: 0, totalWithdrawn: 0, rank: '-', ...u, fullName: String(u.fullName || u.name || u.username || '').trim() || u.referralCode } : null);
export function UserSessionProvider({ children }) {

  const [user, setUserRaw] = useState(null);
  const setUser = useCallback((u) => setUserRaw(clean(u)), []);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    if (!getToken('user')) { setUser(null); setReady(true); return null; }
    try { const r = await userApi.get('/me/wallet'); setUser(r.user); return r.user; }
    catch (e) { if (e.status === 401 || e.status === 403) { setToken('user', null); sessionStorage.removeItem('sg_imp_token'); setUser(null); } return null; }
    finally { setReady(true); }
  }, [setUser]);
  useEffect(() => { refresh(); const h = () => { setUser(null); }; window.addEventListener('sg:unauthorized:user', h); return () => window.removeEventListener('sg:unauthorized:user', h); }, [refresh]);
  const signIn = useCallback((token, u) => { setToken('user', token); setUser(u); setReady(true); }, [setUser]);
  const signOut = useCallback(() => { setToken('user', null); sessionStorage.removeItem('sg_imp_token'); setUser(null); }, [setUser]);
  const exitImpersonation = useCallback(() => { sessionStorage.removeItem('sg_imp_token'); window.close(); window.location.href = '/'; }, []);
  const value = useMemo(() => ({ user, ready, refresh, signIn, signOut, impersonating: impersonating(), exitImpersonation }), [user, ready, refresh, signIn, signOut, exitImpersonation]);
  return <UserCtx.Provider value={value}>{children}</UserCtx.Provider>;
}

// ---- admin session (separate token, separate storage) ----
const AdminCtx = createContext(null);
export const useAdmin = () => useContext(AdminCtx);
export function AdminSessionProvider({ children }) {
  const [admin, setAdmin] = useState(() => (getToken('admin') ? { email: sessionStorage.getItem('sg_admin_email') || 'admin' } : null));
  useEffect(() => { const h = () => setAdmin(null); window.addEventListener('sg:unauthorized:admin', h); return () => window.removeEventListener('sg:unauthorized:admin', h); }, []);
  const login = useCallback(async (email, password) => {
    const r = await adminApi.post('/auth/admin-login', { email, password });
    setToken('admin', r.token); sessionStorage.setItem('sg_admin_email', r.user.email); setAdmin({ email: r.user.email }); return r;
  }, []);
  const logout = useCallback(() => { setToken('admin', null); sessionStorage.removeItem('sg_admin_email'); setAdmin(null); }, []);
  const value = useMemo(() => ({ admin, login, logout }), [admin, login, logout]);
  return <AdminCtx.Provider value={value}>{children}</AdminCtx.Provider>;
}