import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Users } from 'lucide-react';
import { Badge, Button, Card, Empty, Segmented } from './ui.jsx';
import { fmt, fmtDate } from '../lib/format.js';

// One colour per generation (cycles after 8) so depth is readable at a glance.
const LEVEL_COLORS = ['#10d98a', '#38bdf8', '#a78bfa', '#fbbf24', '#fb7185', '#22D3EE', '#f472b6', '#a3e635'];
const colorOf = (level) => LEVEL_COLORS[(level - 1) % LEVEL_COLORS.length];
const YOU_COLOR = '#f1f8f4';
const COL_W = 104; const MIN_COL_W = 52; const ROW_H = 118; const PAD_X = 40; const PAD_Y = 44; const MAX_PARTICLES = 90;
const initials = (n) => (n || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const clip = (s = '', n) => { s = String(s ?? ''); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

// Tidy tree layout: leaves get consecutive columns, parents are centred above their children.
function buildLayout(you, downlines, colW) {
  const kids = new Map();
  for (const d of downlines) { if (!kids.has(d.referredBy)) kids.set(d.referredBy, []); kids.get(d.referredBy).push(d); }
  const nodes = []; const links = []; let leaf = 0;
  const place = (item, level, parent) => {
    const children = kids.get(item.referralCode) || []; const node = { ...item, level, parent, children: [] }; nodes.push(node);
    if (!children.length) node.x = leaf++;
    else { const placed = children.map((c) => place(c, level + 1, node)); node.children = placed; node.x = (placed[0].x + placed[placed.length - 1].x) / 2; }
    return node;
  };
  place({ ...you, isYou: true }, 0, null);
  for (const n of nodes) { n.px = PAD_X + n.x * colW; n.py = PAD_Y + n.level * ROW_H; if (n.parent) links.push({ from: n.parent, to: n }); }
  const leaves = Math.max(1, leaf);
  return { nodes, links, leaves, width: Math.max(300, (leaves - 1) * colW + PAD_X * 2), height: PAD_Y * 2 + Math.max(...nodes.map((n) => n.level)) * ROW_H + 40 };
}
const curve = (a, b) => { const my = (a.py + b.py) / 2; return `M${a.px},${a.py + 22} C${a.px},${my} ${b.px},${my} ${b.px},${b.py - 22}`; };
const curveUp = (a, b) => { const my = (a.py + b.py) / 2; return `M${b.px},${b.py - 22} C${b.px},${my} ${a.px},${my} ${a.px},${a.py + 22}`; };

function SponsorBar({ sponsor, referredBy, directPct }) {
  if (!sponsor && !referredBy) return null;
  return (
    <div className="sponsor-bar"><div className="row wrap"><span className="muted">Referred by:</span><b>{sponsor?.fullName || 'Sponsor'}</b><span className="mono tiny" style={{ padding: '2px 7px', borderRadius: 6, border: '1px solid var(--border-strong)' }}>{sponsor?.referralCode || referredBy}</span>{sponsor?.isRoot ? <Badge tone="info">Genesis Root</Badge> : sponsor?.rank && sponsor.rank !== '-' && <Badge tone="gold">{sponsor.rank}</Badge>}</div>
      <span className="tiny muted">Your direct sponsor earns {directPct}% direct bonus on your stakes & a share of your daily ROI</span></div>
  );
}

export default function TeamTree({ you, downlines, levels, sponsor, directPct = 3 }) {
  const [run, setRun] = useState(0); const [hoverLevel, setHoverLevel] = useState(null); const [selected, setSelected] = useState(null); const [depth, setDepth] = useState(5);
  const wrapRef = useRef(null); const [boxW, setBoxW] = useState(0);
  const maxLevel = Math.max(0, ...downlines.map((d) => d.level));
  const shown = useMemo(() => downlines.filter((d) => d.level <= depth), [downlines, depth]);
  useEffect(() => {
    const el = wrapRef.current; if (!el) return undefined;
    const update = () => setBoxW(el.clientWidth); update();
    const ro = new ResizeObserver(update); ro.observe(el); return () => ro.disconnect();
  }, [shown.length]);
  const layout = useMemo(() => {
    const probe = buildLayout(you, shown, COL_W); const avail = boxW > 0 ? boxW : 900;
    const colW = probe.leaves > 1 ? Math.min(COL_W, Math.max(MIN_COL_W, (avail - PAD_X * 2) / (probe.leaves - 1))) : COL_W;
    return { ...buildLayout(you, shown, colW), colW };
  }, [you, shown, boxW]);
  const scale = boxW > 0 ? Math.min(1, boxW / layout.width) : 1; const nameChars = Math.max(6, Math.min(13, Math.floor(layout.colW / 7))); const showNames = scale >= 0.6;

  if (!downlines.length) return (<Card pad={false} style={{ overflow: 'hidden' }}><SponsorBar sponsor={sponsor} referredBy={you.referredBy} directPct={directPct} /><Empty title="No network to draw yet" text="When someone registers with your referral link, they appear here as a glowing node connected to you." /></Card>);

  const pathIds = new Set(); for (let n = layout.nodes.find((x) => x.referralCode === selected); n; n = n.parent) pathIds.add(n.referralCode);
  const sel = layout.nodes.find((x) => x.referralCode === selected); const showParticles = layout.nodes.length <= MAX_PARTICLES;
  const isDim = (n) => (hoverLevel !== null && n.level !== hoverLevel && !n.isYou) || (selected && !pathIds.has(n.referralCode));
  const legend = levels.filter((l) => l.level <= depth && (l.count > 0 || l.level <= 5));
  const depthOpts = [3, 5, 10, 25].filter((d, i, a) => d <= Math.max(5, maxLevel) || i === 0).map((d) => ({ value: d, label: d === 25 ? 'All' : `${d} levels` }));

  return (
    <Card pad={false} style={{ overflow: 'hidden' }}>
      <SponsorBar sponsor={sponsor} referredBy={you.referredBy} directPct={directPct} />
      <div className="tree-bar"><div><h3 style={{ fontFamily: 'var(--font-head)', fontSize: 16 }}>Your network, drawn live</h3><p className="small muted">You are at the top. Each row down is one generation. Moving dots show income flowing up to you.</p></div>
        <div className="row wrap">{maxLevel > 3 && <Segmented value={depth} onChange={(v) => { setDepth(v); setSelected(null); }} options={depthOpts} />}<Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => { setRun((r) => r + 1); setSelected(null); }}>Replay</Button></div></div>
      <div className="legend">
        {legend.map((l) => <button key={l.level} type="button" onMouseEnter={() => setHoverLevel(l.level)} onMouseLeave={() => setHoverLevel(null)} onFocus={() => setHoverLevel(l.level)} onBlur={() => setHoverLevel(null)}><i style={{ background: colorOf(l.level), boxShadow: `0 0 8px ${colorOf(l.level)}` }} /><b>Level {l.level}</b><span className="muted">{l.count} member{l.count === 1 ? '' : 's'} · {l.pct}% bonus</span></button>)}
        <span className="tiny muted row" style={{ padding: '0 8px', gap: 8 }}><i style={{ width: 10, height: 10, borderRadius: '50%', border: '1px dashed #8E9ACB', display: 'inline-block' }} />Dashed = no active stake yet</span>
      </div>
      <div ref={wrapRef} className="tree-svg-wrap">
        <svg key={`${run}-${depth}`} width={Math.min(layout.width, boxW || layout.width)} height={layout.height * scale} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={`Referral tree with ${shown.length} members`} style={{ display: 'block', margin: '0 auto', maxWidth: '100%', height: 'auto' }}>
          <defs><filter id="tt-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
          {Array.from(new Set(layout.nodes.map((n) => n.level))).map((l) => (<g key={l} opacity={hoverLevel === null || hoverLevel === l ? 1 : 0.35}><line x1={0} x2={layout.width} y1={PAD_Y + l * ROW_H} y2={PAD_Y + l * ROW_H} stroke="#26356b" strokeDasharray="2 6" /><text x={8} y={PAD_Y + l * ROW_H - 30} fontSize="10" fill="#8E9ACB" fontWeight="600">{l === 0 ? 'YOU' : `LEVEL ${l}`}</text></g>))}
          {layout.links.map(({ from, to }) => { const active = pathIds.has(to.referralCode) && selected; return <path key={`l-${to.referralCode}`} d={curve(from, to)} fill="none" stroke={colorOf(to.level)} strokeWidth={active ? 3 : 1.6} pathLength={1} strokeLinecap="round" className="tt-link" opacity={isDim(to) ? 0.12 : active ? 1 : 0.55} style={{ animationDelay: `${Math.min(to.level - 1, 6) * 0.45}s` }} />; })}
          {showParticles && layout.links.map(({ from, to }, i) => (<circle key={`p-${to.referralCode}`} r={3} fill={colorOf(to.level)} className="tt-particle" opacity={isDim(to) ? 0 : 1} filter="url(#tt-glow)"><animateMotion dur={`${2.2 + (i % 5) * 0.3}s`} begin={`${Math.min(to.level, 7) * 0.45 + 0.6 + (i % 7) * 0.2}s`} repeatCount="indefinite" path={curveUp(from, to)} /></circle>))}
          {layout.nodes.map((n) => {
            const color = n.isYou ? YOU_COLOR : colorOf(n.level); const active = n.stakedAmount > 0 || n.isYou; const isSel = selected === n.referralCode;
            return (
              <g key={n.referralCode} transform={`translate(${n.px} ${n.py})`} opacity={isDim(n) ? 0.25 : 1} style={{ transition: 'opacity .25s', cursor: n.isYou ? 'default' : 'pointer' }} tabIndex={n.isYou ? -1 : 0} role={n.isYou ? undefined : 'button'} aria-label={n.isYou ? 'You' : `${n.fullName}, level ${n.level}`}
                onClick={() => !n.isYou && setSelected(isSel ? null : n.referralCode)} onKeyDown={(e) => { if (!n.isYou && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setSelected(isSel ? null : n.referralCode); } }}>
                <g className="tt-node" style={{ animationDelay: `${Math.min(n.level, 7) * 0.45}s` }}>
                  {n.isYou && <circle r={34} fill="none" stroke={color} strokeOpacity={0.4} className="tt-pulse" />}
                  {isSel && <circle r={30} fill="none" stroke={color} strokeWidth={2} />}
                  <circle r={22} fill="#0a1230" stroke={color} strokeWidth={2.2} strokeDasharray={active ? undefined : '4 3'} filter={active ? 'url(#tt-glow)' : undefined} />
                  <text textAnchor="middle" dy="4" fontSize="12" fontWeight="700" fill={color}>{n.isYou ? 'YOU' : initials(n.fullName)}</text>
                  {(showNames || isSel || n.isYou) && <text textAnchor="middle" y={38} fontSize="11" fontWeight="600" fill="#E8ECFF">{clip(n.fullName, nameChars)}</text>}
                  {(showNames || isSel || n.isYou) && <text textAnchor="middle" y={51} fontSize="10" fill="#8E9ACB">{n.stakedAmount > 0 ? `${fmt(n.stakedAmount)} SFP` : n.isYou ? n.referralCode : 'no stake'}</text>}
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="tree-foot">
        {sel ? <div className="row wrap" style={{ gap: '8px 20px' }}><b>{sel.fullName}</b><Badge tone="info">Level {sel.level}</Badge><span className="mono muted tiny">{sel.referralCode}</span><span className="muted">Rank: <b style={{ color: 'var(--text)' }}>{sel.rank === '-' ? 'none yet' : sel.rank}</b></span><span className="muted">Staked: <b style={{ color: 'var(--text)' }}>{fmt(sel.stakedAmount)} SFP</b></span><span className="muted">Joined {fmtDate(sel.createdAt)}</span><span className="muted">Your level income: <b className="acc">{levels.find((l) => l.level === sel.level)?.pct ?? 0}%</b></span><span className="tiny muted">Highlighted line = path back to you</span></div>
          : <p className="tiny muted">Tip: click any member to highlight their path back to you and see their details. Hover a level above to spotlight it.{maxLevel > depth && ` Showing ${depth} of ${maxLevel} levels - widen with the selector.`}</p>}
      </div>
    </Card>
  );
}