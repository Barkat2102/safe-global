import { useEffect, useRef, useState } from 'react';
import { Timer } from 'lucide-react';
import { publicApi } from '../lib/api.js';

// Compact header countdown to the next daily ROI credit. Counts on the server clock, so a wrong device clock cannot skew it.
// When it reaches zero it waits for the payout to run, re-syncs, and fires 'sg:roi-credited' so open pages can refresh their numbers.
export default function RoiCountdown({ onCredited }) {
  const [t, setT] = useState(null); const [now, setNow] = useState(Date.now()); const skew = useRef(0); const fired = useRef(null);
  const load = () => publicApi.get('/public/payout-time').then((r) => { skew.current = r.serverNow - Date.now(); setT(r); }).catch(() => { });
  useEffect(() => { load(); }, []);
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const left = t ? Math.max(0, t.nextAt - (now + skew.current)) : null;
  useEffect(() => {
    if (!t || left === null || left > 0 || fired.current === t.nextAt) return undefined;
    fired.current = t.nextAt;
    const id = setTimeout(async () => { await load(); onCredited?.(); window.dispatchEvent(new CustomEvent('sg:roi-credited')); }, 25000); // payout runs within ~20s of 12:00 AM
    return () => clearTimeout(id);
  }, [left, t]); // eslint-disable-line react-hooks/exhaustive-deps
  if (left === null) return null;
  const p = (n) => String(n).padStart(2, '0');
  const h = Math.floor(left / 3600000); const m = Math.floor((left % 3600000) / 60000); const s = Math.floor((left % 60000) / 1000);
  const at = new Date(t.nextAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <span className="pill" title={`Daily ROI is credited automatically at ${at} (your local time)`} style={{ borderColor: 'var(--accent-bd)', background: 'var(--accent-bg)' }}>
      <Timer size={14} style={{ color: 'var(--accent)' }} />
      <span className="muted" style={{ fontWeight: 500 }}>Next ROI</span>
      {left > 0 ? <b className="mono" style={{ color: 'var(--accent)', letterSpacing: '.02em' }}>{p(h)}:{p(m)}:{p(s)}</b> : <b className="ok">crediting…</b>}
    </span>
  );
}