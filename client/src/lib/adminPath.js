// Secret admin URL. Change it with VITE_ADMIN_PATH in client/.env (letters, digits and dashes only).
const clean = (import.meta.env.VITE_ADMIN_PATH || 'sg-ops-x7k2q9').replace(/[^a-zA-Z0-9-]/g, '');
export const ADMIN_BASE = `/${clean}`;
export const ADMIN_LOGIN = `${ADMIN_BASE}/login`;
