import { Link } from 'react-router-dom';

/**
 * Safe Global interlocking two-piece S-mark (violet-to-cyan gradient)
 * matching the official brand logo.
 */
export function SafeGlobalMark({ size = 32 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ flexShrink: 0, filter: 'drop-shadow(0 0 10px rgba(56, 189, 248, 0.3))' }}
    >
      <defs>
        <linearGradient id="sg-top-grad" x1="8" y1="30" x2="58" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6D5CAE" />
          <stop offset="55%" stopColor="#7C5CBF" />
          <stop offset="100%" stopColor="#4FE3F7" />
        </linearGradient>
        <linearGradient id="sg-bot-grad" x1="6" y1="54" x2="56" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4FE3F7" />
          <stop offset="45%" stopColor="#7C5CBF" />
          <stop offset="100%" stopColor="#6D5CAE" />
        </linearGradient>
      </defs>
      {/* Top curved ribbon */}
      <path
        d="M54 11H28C16.5 11 10 18.2 10 26.5C10 31.2 13.5 34 18.5 34C15.8 31.6 15.2 27.6 18.2 25C20.5 23 24 22.5 29 22.5H40.5L54 11Z"
        fill="url(#sg-top-grad)"
      />
      {/* Bottom interlocking curved ribbon */}
      <path
        d="M10 53H36C47.5 53 54 45.8 54 37.5C54 32.8 50.5 30 45.5 30C48.2 32.4 48.8 36.4 45.8 39C43.5 41 40 41.5 35 41.5H23.5L10 53Z"
        fill="url(#sg-bot-grad)"
      />
    </svg>
  );
}

export default function SafeGlobalLogo({ to = '/', className = '' }) {
  return (
    <Link to={to} className={`lp-brand ${className}`}>
      <SafeGlobalMark size={32} />
      <span className="lp-brand-text">
        Safe <b>Global</b>
      </span>
      <span className="lp-brand-domain">safeglobal.io</span>
    </Link>
  );
}
