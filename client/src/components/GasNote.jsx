import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';

const POLL_MS = 20000;

/** Runs `load()` (debounced) whenever `deps` change and every 20s, so the BNB balance updates after the member tops up. */
export function useGasPreview(load, deps) {
  const [state, setState] = useState({ loading: false, data: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), POLL_MS);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let off = false;
    setState((s) => ({ ...s, loading: true }));
    const t = setTimeout(async () => {
      let data = null;
      try { data = await load(); } catch { data = null; }
      if (!off) setState({ loading: false, data });
    }, 400);
    return () => { off = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return state;
}

const n6 = (v) => {
  const x = Number(v);
  if (!Number.isFinite(x)) return '0';
  return x === 0 ? '0' : x < 0.000001 ? '<0.000001' : x.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
};

/** Small box: wallet BNB balance + estimated network fee. Never blocks when the preview is unavailable. */
export default function GasNote({ loading, data }) {
  if (!data) {
    return (
      <div className="tiny muted row" style={{ gap: 6 }}>
        <Zap size={13} /> {loading ? 'Checking your BNB for gas…' : 'You need a little BNB in your wallet to pay the network (gas) fee.'}
      </div>
    );
  }

  if (!data.enough) {
    return (
      <div className="note" style={{ borderColor: 'rgba(251,113,133,.55)' }}>
        <div className="row" style={{ gap: 6 }}><Zap size={14} /> <b>Not enough {data.symbol} for gas</b></div>
        <div className="tiny">Network fee ≈ {n6(data.fee)} {data.symbol} · Your wallet has {n6(data.balance)} {data.symbol}.</div>
        <div className="tiny">Add some {data.symbol} to your wallet, then try again.</div>
      </div>
    );
  }

  return (
    <div className="tiny row wrap" style={{ gap: 6 }}>
      <Zap size={13} />
      <span>Network fee ≈ <b>{n6(data.fee)} {data.symbol}</b></span>
      <span className="muted">·</span>
      <span>Your balance <b className="ok">{n6(data.balance)} {data.symbol}</b> ✓</span>
    </div>
  );
}