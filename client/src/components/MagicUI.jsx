import { motion } from 'framer-motion';

/**
 * Magic UI BorderBeam — animated rotating conic-gradient border highlight.
 */
export function BorderBeam({ colorFrom = '#fbbf24', colorTo = '#10b981', duration = 6 }) {
  return (
    <span
      className="magic-border-beam"
      style={{
        '--beam-from': colorFrom,
        '--beam-to': colorTo,
        '--beam-dur': `${duration}s`,
      }}
      aria-hidden="true"
    />
  );
}

/**
 * Magic UI MagicCard — Framer Motion spring lift + mouse-tracking radial spotlight.
 */
export function MagicCard({
  children,
  className = '',
  spotlightColor = 'rgba(245, 158, 11, 0.17)',
  lift = -6,
  ...rest
}) {
  const handlePointerMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
  };

  return (
    <motion.div
      onPointerMove={handlePointerMove}
      whileHover={{ y: lift }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      style={{ '--spot-color': spotlightColor }}
      className={`magic-card ${className}`}
      {...rest}
    >
      <div className="lp-pkg-sheen" aria-hidden="true" />
      {children}
    </motion.div>
  );
}

/**
 * Magic UI ShimmerButton — sweeping light beam + Motion press physics.
 */
export function ShimmerButton({ children, className = '', onClick, disabled = false, type = 'button' }) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      whileHover={disabled ? undefined : { scale: 1.015 }}
      whileTap={disabled ? undefined : { scale: 0.975 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      className={`magic-shimmer-btn ${className}`}
    >
      <span className="magic-shimmer-sweep" aria-hidden="true" />
      <span className="magic-shimmer-inner">{children}</span>
    </motion.button>
  );
}
