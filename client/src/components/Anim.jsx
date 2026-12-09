import { useEffect, useRef, useState } from 'react';
import anime from 'animejs/lib/anime.es.js';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { fmtFixed } from '../lib/format.js';
import { reducedMotion } from '../lib/hooks.js';

// Number that counts up (anime.js) whenever its value changes.
export function CountUp({ value = 0, decimals = 2, prefix = '', suffix = '', duration = 1100 }) {
  const ref = useRef(null); const last = useRef(0);
  useEffect(() => {
    const target = Number(value) || 0; const o = { v: last.current };
    if (reducedMotion()) { if (ref.current) ref.current.textContent = `${prefix}${fmtFixed(target, decimals)}${suffix}`; last.current = target; return undefined; }
    const a = anime({ targets: o, v: target, duration, easing: 'easeOutExpo', update: () => { if (ref.current) ref.current.textContent = `${prefix}${fmtFixed(o.v, decimals)}${suffix}`; } });
    last.current = target; return () => a.pause();
  }, [value, decimals, prefix, suffix, duration]);
  return <span ref={ref} className="num">{prefix}{fmtFixed(0, decimals)}{suffix}</span>;
}

// Circular progress (anime.js animates the stroke).
export function Ring({ value = 0, size = 120, stroke = 10, children, colors = ['#22D3EE', '#8B5CF6'] }) {
  const ref = useRef(null); const id = useRef(`g${Math.random().toString(36).slice(2, 7)}`);
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r; const v = Math.max(0, Math.min(1, value));
  useEffect(() => { if (!ref.current) return undefined; const a = anime({ targets: ref.current, strokeDashoffset: [c, c * (1 - v)], duration: 1400, easing: 'easeOutCubic' }); return () => a.pause(); }, [c, v]);
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs><linearGradient id={id.current} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={colors[0]} /><stop offset="1" stopColor={colors[1]} /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth={stroke} />
        <circle ref={ref} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id.current})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="ring-in">{children}</div>
    </div>
  );
}

// Bar that grows with anime.js.
export function GrowBar({ value = 0, tone = 'accent' }) {
  const ref = useRef(null);
  useEffect(() => { if (!ref.current) return undefined; const a = anime({ targets: ref.current, width: `${Math.max(0, Math.min(1, value)) * 100}%`, duration: 900, easing: 'easeOutQuart' }); return () => a.pause(); }, [value]);
  return <div className="bar"><i ref={ref} className={`bar-${tone}`} style={{ width: 0 }} /></div>;
}

export function Reveal({ children, delay = 0, y = 18, className = '', as = 'div' }) {
  const M = motion[as] || motion.div;
  return <M className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}>{children}</M>;
}
export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
export const rise = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

// 3D tilt on hover (framer-motion springs).
export function Tilt({ children, className = '', max = 8 }) {
  const x = useMotionValue(0); const y = useMotionValue(0);
  const rx = useSpring(useTransform(y, [-0.5, 0.5], [max, -max]), { stiffness: 220, damping: 18 });
  const ry = useSpring(useTransform(x, [-0.5, 0.5], [-max, max]), { stiffness: 220, damping: 18 });
  const [hover, setHover] = useState(false);
  return (
    <motion.div className={className} style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - b.left) / b.width - 0.5); y.set((e.clientY - b.top) / b.height - 0.5); setHover(true); }}
      onPointerLeave={() => { x.set(0); y.set(0); setHover(false); }} data-hover={hover}>
      {children}
    </motion.div>
  );
}
