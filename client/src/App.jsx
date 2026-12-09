import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { UserSessionProvider, AdminSessionProvider } from './context/Session.jsx';
import { ADMIN_BASE } from './lib/adminPath.js';
import { Spinner } from './components/ui.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

const Landing = lazy(() => import('./pages/Landing.jsx'));
const Auth = lazy(() => import('./pages/Auth.jsx'));
const UserApp = lazy(() => import('./user/UserApp.jsx'));
const AdminLogin = lazy(() => import('./admin/AdminLogin.jsx'));
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

const UserShellRoute = () => <UserSessionProvider><div className="t-user"><Outlet /></div></UserSessionProvider>;
const AdminShellRoute = () => <AdminSessionProvider><div className="t-admin"><Outlet /></div></AdminSessionProvider>;

export default function App() {
  return (
    <ErrorBoundary><Suspense fallback={<div className="t-user" style={{ minHeight: '100vh' }}><Spinner /></div>}>
      <Routes>
        <Route element={<UserShellRoute />}>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/app" element={<UserApp />} />
        </Route>
        <Route element={<AdminShellRoute />}>
          <Route path={`${ADMIN_BASE}/login`} element={<AdminLogin />} />
          <Route path={ADMIN_BASE} element={<AdminApp />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense></ErrorBoundary>
  );
}