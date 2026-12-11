import * as store from '../services/store.js';
import { asyncHandler } from '../utils/helpers.js';

// Admin notification feed. It is built live from the platform data (members, stakes, deposits,
// withdrawals, security audit), so nothing extra has to be stored and old activity is covered too.
const addrOf = (code) => store.userByCode(code)?.walletAddress || code || '-';
const short = (a) => (a && String(a).startsWith('0x') ? `${a.slice(0, 6)}…${a.slice(-4)}` : a || '-');
const num = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 4 });
const SECURITY = { ADMIN_LOGIN_FAILED: 'Failed admin login', ADMIN_LOGIN_LOCKED: 'Admin login locked' };

export const list = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 150, 1), 500);
  const items = [];

  for (const u of store.realUsers()) {
    items.push({
      id: `member:${u.id}`, kind: 'member', level: 'info', ts: u.createdAt, tab: 'members',
      // title: 'New member joined', body: `${short(u.walletAddress)} · sponsor ${u.referredBy || '-'}`,
      title: 'New member joined', body: `${u.fullName ? `${u.fullName} · ` : ''}${short(u.walletAddress)} · sponsor ${u.referredBy || '-'}`,
    });
  }

  for (const s of store.stakes()) {
    items.push({
      id: `stake:${s.id}`, kind: 'package', level: 'ok', ts: s.createdAt, tab: 'members',
      title: 'Package purchased',
      body: `${short(addrOf(s.userCode))} staked ${num(s.amount)} SFP in ${s.pkgSnap?.name || s.packageId}${s.source ? ` (${s.source === 'onchain' ? 'on-chain' : s.source === 'income' ? 're-invest' : 'deposit balance'})` : ''}`,
    });
  }

  for (const d of store.deposits()) {
    const pending = d.status === 'pending';
    items.push({
      id: `deposit:${d.id}`, kind: 'deposit', level: pending ? 'warn' : d.status === 'rejected' ? 'bad' : 'ok', action: pending, ts: d.ts, tab: 'deposits',
      title: pending ? 'Deposit awaiting review' : d.status === 'rejected' ? 'Deposit rejected' : 'Deposit confirmed',
      body: `${short(addrOf(d.userCode))} · ${num(d.amount)} SFP`,
    });
  }

  for (const w of store.withdrawals()) {
    const pending = w.status === 'pending';
    const title = pending ? 'Withdrawal requested' : w.status === 'awaiting_claim' ? 'Withdrawal awaiting wallet claim'
      : w.status === 'paid' ? 'Withdrawal paid' : w.status === 'rejected' ? 'Withdrawal rejected' : `Withdrawal ${w.status}`;
    items.push({
      id: `withdrawal:${w.id}`, kind: 'withdrawal', level: pending ? 'warn' : w.status === 'rejected' ? 'bad' : w.status === 'paid' ? 'ok' : 'info', action: pending, ts: w.ts, tab: 'withdrawals',
      title, body: `${short(addrOf(w.userCode))} · ${num(w.amount)} SFP (net ${num(w.net)})`,
    });
  }

  for (const a of store.auditLog()) {
    if (!SECURITY[a.action]) continue;
    items.push({
      id: `audit:${a.id}`, kind: 'security', level: 'bad', ts: a.ts, tab: 'system',
      title: SECURITY[a.action], body: `${a.email || '-'}${a.ip ? ` · ${a.ip}` : ''}`,
    });
  }

  // Items that still need the admin (pending deposits / withdrawals) are pinned on top, then newest first.
  items.sort((x, y) => (y.action ? 1 : 0) - (x.action ? 1 : 0) || y.ts - x.ts);
  const counts = items.reduce((acc, i) => { acc[i.kind] = (acc[i.kind] || 0) + 1; return acc; }, {});
  res.json({
    success: true, serverTime: Date.now(), total: items.length, counts,
    needsAction: items.filter((i) => i.action).length,
    items: items.slice(0, limit),
  });
});