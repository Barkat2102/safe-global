export const fmt = (n, d = 2) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
export const fmtFixed = (n, d = 2) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const compact = (n) => { const v = Number(n || 0); if (Math.abs(v) >= 1e7) return `${(v / 1e7).toFixed(2)} Cr`; if (Math.abs(v) >= 1e5) return `${(v / 1e5).toFixed(2)} L`; if (Math.abs(v) >= 1e3) return `${(v / 1e3).toFixed(1)}K`; return fmt(v); };
export const shortAddr = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '-');
export const fmtDate = (t) => (t ? new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
export const fmtTime = (t) => (t ? new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-');
export const copy = async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };
export const TYPE_LABEL = { ROI: 'Staking ROI', DIRECT: 'Direct bonus', LEVEL: 'Level income', RANK: 'Rank reward', CTO: 'CTO bonus', STAR: 'Star Club', DEPOSIT: 'Deposit', PURCHASE: 'Stake purchase', WITHDRAW: 'Withdrawal', WITHDRAW_REFUND: 'Withdrawal refund', PRINCIPAL: 'Principal release', ADMIN_ADJUST: 'Admin adjustment' };
export const INCOME_TYPES = ['ROI', 'DIRECT', 'LEVEL', 'RANK', 'CTO', 'STAR'];
