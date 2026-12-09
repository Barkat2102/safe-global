// import { useCallback, useEffect, useRef, useState } from 'react';
// import { useSearchParams } from 'react-router-dom';

// // Tab state lives in the URL (?tab=...) so refresh / back / share links keep the same tab.
// export function useTab(allowed, fallback) {
//   const [sp, setSp] = useSearchParams();
//   const cur = sp.get('tab'); const tab = allowed.includes(cur) ? cur : fallback;
//   const setTab = useCallback((t) => { const n = new URLSearchParams(sp); n.set('tab', t); setSp(n); window.scrollTo({ top: 0, behavior: 'smooth' }); }, [sp, setSp]);
//   return [tab, setTab];
// }
// export function useAsync(fn, deps = []) {
//   const [state, set] = useState({ loading: true, data: null, error: null });
//   const alive = useRef(true);
//   const run = useCallback(async () => {
//     set((s) => ({ ...s, loading: true, error: null }));
//     try { const data = await fn(); if (alive.current) set({ loading: false, data, error: null }); return data; }
//     catch (error) { if (alive.current) set({ loading: false, data: null, error }); return null; }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, deps);
//   useEffect(() => { alive.current = true; run(); return () => { alive.current = false; }; }, [run]);
//   return { ...state, reload: run };
// }
// export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;


import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { API } from './api.js';

// Tab state lives in the URL (?tab=...) so refresh / back / share links keep the same tab.
export function useTab(allowed, fallback) {
  const [sp, setSp] = useSearchParams();
  const cur = sp.get('tab'); const tab = allowed.includes(cur) ? cur : fallback;
  const setTab = useCallback((t) => { const n = new URLSearchParams(sp); n.set('tab', t); setSp(n); window.scrollTo({ top: 0, behavior: 'smooth' }); }, [sp, setSp]);
  return [tab, setTab];
}
export function useAsync(fn, deps = []) {
  const [state, set] = useState({ loading: true, data: null, error: null });
  const alive = useRef(true);
  const run = useCallback(async () => {
    set((s) => ({ ...s, loading: true, error: null }));
    try { const data = await fn(); if (alive.current) set({ loading: false, data, error: null }); return data; }
    catch (error) { if (alive.current) set({ loading: false, data: null, error }); return null; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { alive.current = true; run(); return () => { alive.current = false; }; }, [run]);
  return { ...state, reload: run };
}
export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ---------- live updates (server pushes 'packages' when admin changes packages) ----------
const LIVE_EVENTS = ['packages'];
const subs = new Map(LIVE_EVENTS.map((e) => [e, new Set()]));
let stream = null; let wasDown = false;
const fire = (name) => subs.get(name)?.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
const total = () => [...subs.values()].reduce((a, s) => a + s.size, 0);
function openStream() {
  if (stream || typeof EventSource === 'undefined') return;
  stream = new EventSource(`${API}/public/events`);
  LIVE_EVENTS.forEach((name) => stream.addEventListener(name, () => fire(name)));
  stream.onerror = () => { wasDown = true; };
  stream.onopen = () => { if (wasDown) { wasDown = false; LIVE_EVENTS.forEach(fire); } }; // re-sync after a dropped connection
}
const onVisible = () => { if (document.visibilityState === 'visible') LIVE_EVENTS.forEach(fire); };
export function useLive(name, cb) {
  const ref = useRef(cb); ref.current = cb;
  useEffect(() => {
    const fn = () => ref.current?.();
    subs.get(name)?.add(fn); openStream();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      subs.get(name)?.delete(fn); document.removeEventListener('visibilitychange', onVisible);
      if (stream && total() === 0) { stream.close(); stream = null; }
    };
  }, [name]);
}