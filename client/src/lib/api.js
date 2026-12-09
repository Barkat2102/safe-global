export const API = import.meta.env.VITE_API_URL || 'http://localhost:5002/api';
export const getToken = (kind) => (kind === 'admin' ? sessionStorage.getItem('sg_admin_token') : sessionStorage.getItem('sg_imp_token') || localStorage.getItem('sg_user_token'));
export const setToken = (kind, t) => {
  if (kind === 'admin') { if (t) sessionStorage.setItem('sg_admin_token', t); else sessionStorage.removeItem('sg_admin_token'); }
  else if (t) localStorage.setItem('sg_user_token', t); else localStorage.removeItem('sg_user_token');
};
export const impersonating = () => Boolean(sessionStorage.getItem('sg_imp_token'));

export async function request(kind, path, { method = 'GET', body, query } = {}) {
  const qs = query ? `?${new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== '' && v !== null))}` : '';
  const headers = { 'Content-Type': 'application/json' };
  const tok = getToken(kind); if (tok) headers.Authorization = `Bearer ${tok}`;
  let res;
  try { res = await fetch(`${API}${path}${qs}`, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error('Cannot reach the server. Is the backend running?'); }
  let data = null; try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok || data?.success === false) {
    if (res.status === 401 && tok) window.dispatchEvent(new CustomEvent(`sg:unauthorized:${kind}`));
    const err = new Error(data?.message || `Request failed (${res.status})`); err.status = res.status; err.data = data; throw err;
  }
  return data;
}
export const userApi = { get: (p, q) => request('user', p, { query: q }), post: (p, b) => request('user', p, { method: 'POST', body: b || {} }) };
const ap = (p) => (p.startsWith('/auth') ? p : `/admin${p}`);
export const adminApi = {
  get: (p, q) => request('admin', ap(p), { query: q }), post: (p, b) => request('admin', ap(p), { method: 'POST', body: b || {} }), put: (p, b) => request('admin', ap(p), { method: 'PUT', body: b }),
  async download(path, query, filename) {
    const qs = new URLSearchParams(Object.entries(query || {}).filter(([, v]) => v)).toString();
    const res = await fetch(`${API}${path}${qs ? `?${qs}` : ''}`, { headers: { Authorization: `Bearer ${getToken('admin')}` } });
    if (!res.ok) throw new Error('Export failed.');
    const url = URL.createObjectURL(await res.blob()); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  },
};
export const publicApi = { get: (p) => request('public', p) };
