import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Download, ExternalLink, Loader2, ShieldCheck, X } from 'lucide-react';
import { getWallets, onWalletsChanged } from '../lib/wallet.js';
import { WALLET_ICONS } from '../lib/walletIcons.js';

const isMobile = () => typeof navigator !== 'undefined' && /android|iphone|ipad|ipod/i.test(navigator.userAgent);

const css = `
.wm-bg{position:fixed;inset:0;z-index:120;background:rgba(2,5,18,.72);backdrop-filter:blur(8px);display:grid;place-items:center;padding:16px}
.wm{width:100%;max-width:440px;max-height:90vh;display:flex;flex-direction:column;background:var(--lp-surface,#0b1636);border:1px solid var(--lp-border-strong,rgba(139,92,246,.34));border-radius:20px;box-shadow:0 30px 80px rgba(0,0,0,.6);color:var(--lp-text,#f8fafc);overflow:hidden}
.wm-h{display:flex;justify-content:space-between;align-items:center;padding:18px 20px;border-bottom:1px solid var(--lp-border,rgba(56,189,248,.16))}
.wm-h h3{font-family:var(--lp-font-head,inherit);font-size:18px;margin:0}
.wm-h p{margin:3px 0 0;font-size:12.5px;color:var(--lp-muted,#94a3b8)}
.wm-x{background:transparent;border:0;color:var(--lp-muted,#94a3b8);cursor:pointer;padding:6px;border-radius:8px;display:grid;place-items:center}
.wm-x:hover{color:#fff;background:rgba(255,255,255,.06)}
.wm-b{padding:14px 16px;overflow:auto;display:flex;flex-direction:column;gap:8px}
.wm-sec{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--lp-muted,#94a3b8);margin:6px 4px 2px}
.wm-row{display:flex;align-items:center;gap:12px;padding:11px 12px;border-radius:14px;border:1px solid var(--lp-border,rgba(56,189,248,.16));background:var(--lp-surface-2,rgba(15,29,70,.72));text-align:left;width:100%;color:inherit;font:inherit}
button.wm-row{cursor:pointer;transition:border-color .15s,transform .15s,background .15s}
button.wm-row:hover:not(:disabled){border-color:var(--lp-gold-bd,rgba(34,211,238,.38));background:var(--lp-gold-bg,rgba(34,211,238,.13));transform:translateY(-1px)}
button.wm-row:disabled{opacity:.6;cursor:wait}
.wm-ic{width:38px;height:38px;border-radius:10px;flex:none;display:grid;place-items:center;font-weight:800;font-size:16px;color:#fff;overflow:hidden}
.wm-ic img{width:100%;height:100%;object-fit:cover}
.wm-n{flex:1;min-width:0}
.wm-n b{display:block;font-size:14.5px}
.wm-n small{font-size:12px;color:var(--lp-muted,#94a3b8)}
.wm-ok{color:var(--lp-emerald-bright,#a78bfa);display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:600}
.wm-inst{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:10px;font-size:12.5px;font-weight:600;text-decoration:none;color:var(--lp-gold-bright,#38bdf8);border:1px solid var(--lp-gold-bd,rgba(34,211,238,.38));background:var(--lp-gold-bg,rgba(34,211,238,.13))}
.wm-inst:hover{filter:brightness(1.2)}
.wm-f{padding:12px 20px;border-top:1px solid var(--lp-border,rgba(56,189,248,.16));font-size:12px;color:var(--lp-muted,#94a3b8);display:flex;gap:8px;align-items:center}
.wm-spin{animation:wm-rot 1s linear infinite}
@keyframes wm-rot{to{transform:rotate(360deg)}}
`;

function Icon({ w }) {
  const src = WALLET_ICONS[w.id] || w.icon; // original logo (works even when the wallet is not installed)
  return (
    <span className="wm-ic" style={{ background: src ? 'transparent' : w.color }}>
      {src ? <img src={src} alt="" /> : w.name.charAt(0)}
    </span>
  );
}

/**
 * Popup listing every supported wallet.
 *  - installed wallets  -> "Connect" button (calls onSelect(walletId))
 *  - missing wallets    -> "Install" link (or "Open app" on mobile where a deep link exists)
 */
export default function WalletModal({ open, onClose, onSelect, busyId = null, title = 'Connect a wallet', subtitle = 'Choose the wallet you want to use' }) {
  const [wallets, setWallets] = useState(() => getWallets());

  useEffect(() => {
    if (!open) return undefined;
    const refresh = () => setWallets(getWallets());
    refresh();
    const off = onWalletsChanged(refresh);
    const t = setTimeout(refresh, 600); // late-injecting extensions
    const key = (e) => e.key === 'Escape' && !busyId && onClose?.();
    window.addEventListener('keydown', key);
    return () => { off(); clearTimeout(t); window.removeEventListener('keydown', key); };
  }, [open, busyId, onClose]);

  const installed = wallets.filter((w) => w.installed);
  const missing = wallets.filter((w) => !w.installed);
  const mobile = isMobile();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="wm-bg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && !busyId && onClose?.()}
        >
          <style>{css}</style>
          <motion.div
            className="wm"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
          >
            <div className="wm-h">
              <div>
                <h3>{title}</h3>
                <p>{subtitle}</p>
              </div>
              <button type="button" className="wm-x" onClick={onClose} disabled={Boolean(busyId)} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <div className="wm-b">
              {installed.length > 0 && <div className="wm-sec">Detected on this device</div>}
              {installed.map((w) => (
                <button key={w.id} type="button" className="wm-row" disabled={Boolean(busyId)} onClick={() => onSelect(w.id)}>
                  <Icon w={w} />
                  <span className="wm-n"><b>{w.name}</b><small>{busyId === w.id ? 'Approve in your wallet…' : 'Installed'}</small></span>
                  {busyId === w.id
                    ? <Loader2 size={18} className="wm-spin" />
                    : <span className="wm-ok"><CheckCircle2 size={14} /> Connect</span>}
                </button>
              ))}

              {missing.length > 0 && <div className="wm-sec">{installed.length ? 'Not installed' : 'Install a wallet to continue'}</div>}
              {missing.map((w) => {
                const useDeep = mobile && w.deeplink;
                const href = useDeep ? w.deeplink : w.install;
                return (
                  <div key={w.id} className="wm-row">
                    <Icon w={w} />
                    <span className="wm-n"><b>{w.name}</b><small>Not installed</small></span>
                    <a className="wm-inst" href={href} target="_blank" rel="noopener noreferrer">
                      {useDeep ? <><ExternalLink size={13} /> Open app</> : <><Download size={13} /> Install</>}
                    </a>
                  </div>
                );
              })}
            </div>

            <div className="wm-f">
              <ShieldCheck size={15} /> We only ask you to sign a message — never your private key or recovery phrase.
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}