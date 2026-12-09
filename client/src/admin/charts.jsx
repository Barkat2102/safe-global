import { useEffect, useRef } from 'react';
import anime from 'animejs/lib/anime.es.js';
import { compact } from '../lib/format.js';

// Lightweight SVG area/line chart; lines draw in with anime.js.
export function LineChart({ data, series, height = 220 }) {
  const ref = useRef(null); const W = 720; const H = height; const P = { l: 44, r: 12, t: 12, b: 26 };
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => d[s.key]))) * 1.12;
  const x = (i) => P.l + (i * (W - P.l - P.r)) / Math.max(1, data.length - 1); const y = (v) => H - P.b - (v / max) * (H - P.t - P.b);
  useEffect(() => { if (!ref.current) return undefined; const a = anime({ targets: ref.current.querySelectorAll('.ln'), strokeDashoffset: [anime.setDashoffset, 0], duration: 1300, easing: 'easeInOutQuart', delay: anime.stagger(150) }); return () => a.pause(); }, [data]);
  return (
    <div className="chart-wrap"><div className="chart-legend">{series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label}</span>)}</div>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width="100%" role="img">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => <g key={t}><line x1={P.l} x2={W - P.r} y1={y(max * t)} y2={y(max * t)} stroke="#1F2630" /><text x={P.l - 8} y={y(max * t) + 4} textAnchor="end" fontSize="10" fill="#8893A4">{compact(max * t)}</text></g>)}
        {series.map((s) => { const d = data.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p[s.key])}`).join(' '); return <g key={s.key}><path d={`${d} L${x(data.length - 1)} ${H - P.b} L${x(0)} ${H - P.b} Z`} fill={s.color} opacity=".07" /><path className="ln" d={d} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />{data.map((p, i) => <circle key={i} cx={x(i)} cy={y(p[s.key])} r="2.6" fill={s.color} />)}</g>; })}
        {data.map((p, i) => (i % 2 === 0 ? <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#8893A4">{p.date.slice(5)}</text> : null))}
      </svg></div>
  );
}
