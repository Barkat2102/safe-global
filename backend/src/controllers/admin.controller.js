import * as store from '../services/store.js';
import * as eng from '../services/engine.js';
import { config } from '../config/env.js';
import { INCOME_TYPES } from '../config/constants.js';
import { signImpersonationToken } from '../middleware/auth.js';
import { HttpError, asyncHandler, isTxHash, paginate, r4, utcDate, addDays, dayStartMs } from '../utils/helpers.js';
import * as scheduler from '../services/scheduler.js';
import { explorerBase, inspectSfpPayment } from '../services/chain.js';

const adminName = (req) => req.user?.email || 'admin';
const matches = (u, q) => !q || [u.fullName, u.referralCode, u.walletAddress].some((x) => String(x).toLowerCase().includes(q));

export const overview = asyncHandler(async (_req, res) => {
  const users = store.realUsers(); const stakes = store.stakes(); const ledger = store.ledger();
  const active = stakes.filter((s) => s.status === 'active');
  const income = Object.fromEntries(INCOME_TYPES.map((t) => [t, 0]));
  const days = Array.from({ length: 14 }, (_, i) => utcDate(new Date(Date.now() - (13 - i) * 864e5)));
  const series = Object.fromEntries(days.map((d) => [d, { date: d, deposits: 0, stakes: 0, income: 0 }]));
  for (const e of ledger) {
    if (INCOME_TYPES.includes(e.type) && e.amount > 0) income[e.type] = r4(income[e.type] + e.amount);
    const d = series[utcDate(e.ts)]; if (!d) continue;
    if (e.type === 'DEPOSIT') d.deposits += e.amount; if (e.type === 'PURCHASE') d.stakes += -e.amount; if (INCOME_TYPES.includes(e.type) && e.amount > 0) d.income += e.amount;
  }
  const byPkg = store.settings().packages.map((p) => ({ id: p.id, name: p.name, sold: p.sold, staked: r4(stakes.filter((s) => s.packageId === p.id && s.status !== 'closed').reduce((a, s) => a + s.amount, 0)) }));
  res.json({
    success: true,
    totals: {
      members: users.length, activeStakes: active.length, totalStaked: r4(active.reduce((a, s) => a + s.amount, 0)),
      depositBalances: r4(users.reduce((a, u) => a + u.depositBalance, 0)), incomeBalances: r4(users.reduce((a, u) => a + u.incomeBalance, 0)),
      totalIncomePaid: r4(Object.values(income).reduce((a, b) => a + b, 0)), pendingDeposits: store.deposits().filter((d) => d.status === 'pending').length,
      pendingWithdrawals: store.withdrawals().filter((w) => w.status === 'pending').length, totalWithdrawn: r4(users.reduce((a, u) => a + u.totalWithdrawn, 0)),
    },
    income, series: Object.values(series).map((d) => ({ ...d, deposits: r4(d.deposits), stakes: r4(d.stakes), income: r4(d.income) })), byPkg,
    recentUsers: [...users].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6).map((u) => ({ fullName: u.fullName, referralCode: u.referralCode, createdAt: u.createdAt, referredBy: u.referredBy })),
  });
});

export const users = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase(); const g = eng.buildGraph();
  const list = store.realUsers().filter((u) => matches(u, q)).sort((a, b) => b.createdAt - a.createdAt)
    .map((u) => ({ ...u, selfBiz: g.self.get(u.referralCode) || 0, teamBiz: g.sub.get(u.referralCode) || 0, teamCount: g.cnt.get(u.referralCode) || 0 }));
  res.json({ success: true, ...paginate(list, req.query.page, req.query.limit || 20) });
});
export const userDetail = asyncHandler(async (req, res) => {
  const u = store.userByCode(req.params.code); if (!u) throw new HttpError(404, 'Member not found.');
  const g = eng.buildGraph(); const ev = eng.evalRank(u.referralCode, g);
  res.json({
    success: true, explorer: explorerBase(), user: u, sponsor: store.userByCode(u.referredBy)?.fullName || '-', rank: ev.rank, stats: ev.stats, unlockedLevels: eng.unlockedLevels(ev.stats.validDirects),
    stakes: store.stakes().filter((s) => s.userCode === u.referralCode).map((s) => ({ ...s, pkgName: eng.pkgOf(s)?.name })),
    ledger: store.ledger().filter((e) => e.userCode === u.referralCode).sort((a, b) => b.ts - a.ts).slice(0, 40),
  });
});
export const toggleBlock = asyncHandler(async (req, res) => {
  const u = store.userByCode(req.params.code); if (!u || u.isRoot) throw new HttpError(404, 'Member not found.');
  u.blocked = req.body?.blocked !== undefined ? Boolean(req.body.blocked) : !u.blocked; store.save();
  store.audit({ action: u.blocked ? 'USER_BLOCKED' : 'USER_UNBLOCKED', admin: adminName(req), member: u.referralCode });
  res.json({ success: true, user: u });
});
export const adjustBalance = asyncHandler(async (req, res) => {
  const u = store.userByCode(req.params.code); if (!u || u.isRoot) throw new HttpError(404, 'Member not found.');
  const amount = r4(Number(req.body?.amount)); const bucket = req.body?.bucket === 'income' ? 'income' : 'deposit'; const reason = String(req.body?.reason || '').trim();
  if (!amount) throw new HttpError(400, 'Enter a non-zero amount (negative to debit).');
  if (reason.length < 3) throw new HttpError(400, 'A reason is required for manual adjustments.');
  if ((bucket === 'income' ? u.incomeBalance : u.depositBalance) + amount < 0) throw new HttpError(400, 'Adjustment would make the balance negative.');
  store.credit(u, bucket, amount, 'ADMIN_ADJUST', { note: reason });
  store.audit({ action: 'BALANCE_ADJUST', admin: adminName(req), member: u.referralCode, bucket, amount, reason });
  res.json({ success: true, user: u });
});
export const accessUser = asyncHandler(async (req, res) => {
  const u = store.userByCode(req.params.code); if (!u || u.isRoot) throw new HttpError(404, 'Member not found.');
  store.audit({ action: 'ADMIN_VIEW_AS_MEMBER', admin: adminName(req), member: u.referralCode });
  res.json({ success: true, token: signImpersonationToken(u, adminName(req)), user: { fullName: u.fullName, referralCode: u.referralCode }, readOnly: true });
});

export const deposits = asyncHandler(async (req, res) => {
  const s = String(req.query.status || 'all'); const q = String(req.query.q || '').toLowerCase();
  const list = store.deposits().filter((d) => (s === 'all' || d.status === s) && (!q || d.txHash.toLowerCase().includes(q) || d.userCode.toLowerCase().includes(q))).sort((a, b) => b.ts - a.ts)
    .map((d) => ({ ...d, userName: store.userByCode(d.userCode)?.fullName }));
  res.json({ success: true, ...paginate(list, req.query.page, req.query.limit || 20) });
});
export const approveDeposit = asyncHandler(async (req, res) => {
  const d = store.deposits().find((x) => x.id === req.params.id); if (!d) throw new HttpError(404, 'Deposit not found.');
  if (d.status !== 'pending') throw new HttpError(400, `Deposit is already ${d.status}.`);
  const amount = req.body?.amount !== undefined ? r4(Number(req.body.amount)) : d.amount;
  if (!(amount > 0)) throw new HttpError(400, 'Enter a valid amount.');
  const u = store.userByCode(d.userCode); d.amount = amount; d.status = 'confirmed'; d.reviewedBy = adminName(req); d.reviewedAt = Date.now();
  store.credit(u, 'deposit', amount, 'DEPOSIT', { note: 'Deposit approved by admin', ref: d.id, key: `dep:${d.id}` });
  store.audit({ action: 'DEPOSIT_APPROVED', admin: adminName(req), deposit: d.id, member: u.referralCode, amount });
  res.json({ success: true, deposit: d });
});
export const rejectDeposit = asyncHandler(async (req, res) => {
  const d = store.deposits().find((x) => x.id === req.params.id); if (!d) throw new HttpError(404, 'Deposit not found.');
  if (d.status !== 'pending') throw new HttpError(400, `Deposit is already ${d.status}.`);
  d.status = 'rejected'; d.note = String(req.body?.note || '').slice(0, 200); d.reviewedBy = adminName(req); d.reviewedAt = Date.now(); store.save();
  store.audit({ action: 'DEPOSIT_REJECTED', admin: adminName(req), deposit: d.id });
  res.json({ success: true, deposit: d });
});

export const withdrawals = asyncHandler(async (req, res) => {
  const s = String(req.query.status || 'all');
  const list = store.withdrawals().filter((w) => s === 'all' || w.status === s).sort((a, b) => b.ts - a.ts).map((w) => ({ ...w, userName: store.userByCode(w.userCode)?.fullName }));
  res.json({ success: true, ...paginate(list, req.query.page, req.query.limit || 20) });
});
export const updateWithdrawal = asyncHandler(async (req, res) => {
  const w = store.withdrawals().find((x) => x.id === req.params.id); if (!w) throw new HttpError(404, 'Withdrawal not found.');
  const status = String(req.body?.status || ''); const u = store.userByCode(w.userCode);
  if (!['paid', 'rejected'].includes(status)) throw new HttpError(400, 'Status must be paid or rejected.');
  if (!['pending'].includes(w.status)) throw new HttpError(400, `Withdrawal is already ${w.status}.`);
  if (status === 'paid') {
    const txHash = String(req.body?.txHash || '').trim(); if (txHash && !isTxHash(txHash)) throw new HttpError(400, 'Invalid transaction hash.');
    w.status = 'paid'; w.txHash = txHash || null; u.totalWithdrawn = r4(u.totalWithdrawn + w.net);
  } else {
    w.status = 'rejected'; w.note = String(req.body?.note || '').slice(0, 200);
    store.credit(u, 'income', w.amount, 'WITHDRAW_REFUND', { note: 'Withdrawal rejected - refunded', ref: w.id, key: `wdr:${w.id}` });
  }
  w.reviewedBy = adminName(req); w.reviewedAt = Date.now(); store.save();
  store.audit({ action: `WITHDRAWAL_${status.toUpperCase()}`, admin: adminName(req), withdrawal: w.id, member: u.referralCode, net: w.net });
  res.json({ success: true, withdrawal: w });
});

const ledgerFilter = (req) => {
  const type = String(req.query.type || 'ALL').toUpperCase(); const q = String(req.query.q || '').trim().toUpperCase();
  return store.ledger().filter((e) => (type === 'ALL' || e.type === type) && (!q || e.userCode.includes(q))).sort((a, b) => b.ts - a.ts);
};
export const ledger = asyncHandler(async (req, res) => res.json({ success: true, ...paginate(ledgerFilter(req), req.query.page, req.query.limit || 25) }));
export const ledgerExport = asyncHandler(async (req, res) => {
  const rows = ledgerFilter(req).slice(0, 50000);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = ['time,member,type,bucket,amount,balance_after,note', ...rows.map((e) => [new Date(e.ts).toISOString(), e.userCode, e.type, e.bucket, e.amount, e.balanceAfter, esc(e.note)].join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv'); res.setHeader('Content-Disposition', 'attachment; filename="ledger.csv"'); res.send(csv);
});

// ---------- settings (packages, bonus tables, ranks...) ----------
const SCHEMA = {
  terms: { tokenSymbol: 's', minDeposit: 'n', minWithdraw: 'n', withdrawFeePct: 'n', validCount: 'n', monthlyOtherLegPct: 'n', oneXRule: 'b', depositsOpen: 'b', withdrawalsOpen: 'b', registrationOpen: 'b' },
  packages: { id: 's', name: 's', type: 's', minAmount: 'n', maxAmount: 'n', roiMin: 'n', roiMax: 'n', ctoMin: 'n', ctoMax: 'n', lockMonths: 'n', earlyExit: 'b', slots: 'n', sold: 'n', active: 'b', desc: 's' },
  directBonus: { level: 'n', pct: 'n' }, levelBonus: { from: 'n', to: 'n', pct: 'n' }, levelOpen: { from: 'n', to: 'n', directs: 'n' }, selfBusiness: { level: 'n', amount: 'n' },
  ranks: { rank: 's', self: 'n', hi: 'n', other: 'n', reward: 'n' }, starClub: { stars: 'n', pct: 'n', ranks: 's' },
};
const cast = (schema, row, where) => {
  const o = {};
  for (const [k, t] of Object.entries(schema)) {
    const v = row?.[k];
    if (t === 'n') { const n = Number(v); if (v === '' || v === null || v === undefined || !Number.isFinite(n) || n < 0) throw new HttpError(400, `${where}: "${k}" must be a number >= 0.`); o[k] = n; }
    else if (t === 'b') o[k] = Boolean(v);
    else o[k] = String(v ?? '').trim();
  }
  return o;
};
function sanitize(section, value) {
  const schema = SCHEMA[section]; if (!schema) throw new HttpError(404, 'Unknown settings section.');
  if (section === 'terms') {
    const t = cast(schema, value, 'terms'); if (!t.tokenSymbol) t.tokenSymbol = 'SFP'; if (t.withdrawFeePct > 100 || t.monthlyOtherLegPct > 100) throw new HttpError(400, 'Percentages cannot exceed 100.'); return t;
  }
  if (!Array.isArray(value)) throw new HttpError(400, 'Expected a list.');
  const rows = value.map((r, i) => cast(schema, r, `Row ${i + 1}`));
  if (section === 'packages') {
    const seen = new Set();
    rows.forEach((p, i) => {
      if (!p.name) throw new HttpError(400, `Row ${i + 1}: name is required.`);
      p.id = (p.id || p.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `pkg-${i + 1}`;
      if (seen.has(p.id)) throw new HttpError(400, `Duplicate package id "${p.id}".`); seen.add(p.id);
      if (!['fixed', 'flexible'].includes(p.type)) p.type = 'flexible';
      if (p.roiMax < p.roiMin) throw new HttpError(400, `${p.name}: max ROI cannot be below min ROI.`);
      if (p.maxAmount > 0 && p.maxAmount < p.minAmount) throw new HttpError(400, `${p.name}: max amount cannot be below min amount.`);
      if (p.type === 'fixed') p.maxAmount = p.minAmount;
    });
  }
  if (section === 'levelBonus' || section === 'levelOpen') rows.forEach((r, i) => { if (r.from < 1 || r.to > 25 || r.from > r.to) throw new HttpError(400, `Row ${i + 1}: levels must be within 1-25 and from <= to.`); });
  return rows;
}
// Admin: re-check a package payment on the BSC chain (what BscScan shows) and remember the result on the stake.
export const checkStakePayment = asyncHandler(async (req, res) => {
  const stake = store.stakes().find((s) => s.id === String(req.params.id));
  if (!stake) throw new HttpError(404, 'Purchase not found.');
  const user = store.userByCode(stake.userCode);
  const txHash = stake.payment?.txHash || '';
  let result;
  if (!txHash) {
    result = { state: 'internal', message: stake.source === 'income' ? 'Paid from the member income balance (re-invest). There is no on-chain payment for this purchase.' : 'Paid from the member deposit balance. There is no direct on-chain payment for this purchase - check the member\'s deposit (Deposits tab) instead.' };
  } else {
    result = await inspectSfpPayment({ txHash, from: user?.walletAddress, expectedAmount: stake.amount, token: stake.payment?.tokenAddress, receiver: stake.payment?.to });
  }
  const base = explorerBase();
  const check = { state: result.state, message: result.message, at: Date.now(), by: adminName(req), confirmations: result.confirmations ?? null, blockNumber: result.blockNumber ?? null };
  stake.paymentCheck = check; store.save();
  store.audit({ action: 'PAYMENT_CHECK', admin: adminName(req), member: stake.userCode, amount: stake.amount, reason: `${result.state}: ${txHash || 'no tx'}` });
  res.json({ success: true, ...result, txHash, explorerUrl: txHash && base ? `${base}/tx/${txHash}` : null, check });
});
// Everyone who bought a given package: member name / code / wallet, amount, status, exact date & time.
export const packageBuyers = asyncHandler(async (req, res) => {
  const id = String(req.params.id);
  const all = store.stakes().filter((s) => s.packageId === id).sort((a, b) => b.createdAt - a.createdAt);
  const pkg = store.settings().packages.find((p) => p.id === id);
  const buyers = all.map((s) => {
    const u = store.userByCode(s.userCode);
    return { id: s.id, userCode: s.userCode, fullName: u?.fullName || u?.name || '', walletAddress: u?.walletAddress || '', amount: s.amount, status: s.status, earned: s.earned || 0, source: s.source || '', createdAt: s.createdAt, lockEnd: s.lockEnd || null, txHash: s.payment?.txHash || '', paymentCheck: s.paymentCheck || null };
  });
  res.json({
    success: true,
    package: { id, name: pkg?.name || all[0]?.pkgSnap?.name || id, deleted: !pkg },
    explorer: explorerBase(), count: buyers.length, uniqueMembers: new Set(buyers.map((b) => b.userCode)).size,
    totalAmount: r4(buyers.filter((b) => b.status !== 'closed').reduce((a, b) => a + b.amount, 0)),
    buyers,
  });
});
export const getSettings = asyncHandler(async (_req, res) => { res.set('Cache-Control', 'no-store'); res.json({ success: true, settings: store.settings() }); });
export const putSection = asyncHandler(async (req, res) => {
  const section = req.params.section; const before = JSON.stringify(store.settings()[section]);
  const clean = sanitize(section, req.body?.value);
  const backup = store.settings()[section];
  store.setSection(section, clean);
  // Reply "saved" only after the data is really stored in the database; otherwise undo and show the real error.
  try { await store.saveSettingsNow(); }
  catch (e) { store.setSection(section, backup); throw new HttpError(500, `Not saved - ${e.message}`); }
  store.audit({ action: 'SETTINGS_UPDATED', admin: adminName(req), section, changed: before !== JSON.stringify(clean) });
  res.json({ success: true, section, value: clean });
});
export const setRate = asyncHandler(async (req, res) => {
  const { date, packageId, rate } = req.body || {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) throw new HttpError(400, 'Date must be YYYY-MM-DD.');
  const p = store.settings().packages.find((x) => x.id === packageId); if (!p) throw new HttpError(404, 'Package not found.');
  if (store.getJob(`daily:${date}`)) throw new HttpError(400, `The payout for ${date} has already run automatically - set rates for a later date.`);
  const o = { ...(store.settings().rateOverrides || {}) }; o[date] = { ...(o[date] || {}) };
  if (rate === '' || rate === null || rate === undefined) delete o[date][packageId];
  else { const n = Number(rate); if (!(n >= 0 && n <= 100)) throw new HttpError(400, 'Rate must be between 0 and 100.'); o[date][packageId] = n; }
  store.setSection('rateOverrides', o); store.audit({ action: 'ROI_RATE_OVERRIDE', admin: adminName(req), date, packageId, rate });
  res.json({ success: true, overrides: o });
});

// ---------- payouts / jobs ----------
export const payouts = asyncHandler(async (req, res) => {
  const t = utcDate(); const next = addDays(t, 1); const st = store.settings();
  res.json({
    success: true, ...(() => { // job history: newest first, 10 per page
      const all = [...store.jobs()].sort((a, b) => b.ts - a.ts || String(b.key).localeCompare(String(a.key)));
      const pg = paginate(all, req.query.page, 10);
      return { jobs: pg.items, jobsPage: { page: pg.page, pages: pg.pages, total: pg.total, limit: pg.limit } };
    })(), today: t,
    schedule: { automatic: true, timezoneOffsetMin: config.payoutTzOffsetMin, nextDailyRunAt: dayStartMs(next), nextDate: next, backfillDays: config.backfillDays, lastTickAt: scheduler.status.lastTickAt, lastRunAt: scheduler.status.lastRunAt, lastError: scheduler.status.lastError },
    rateDate: next, rates: st.packages.map((p) => ({ id: p.id, name: p.name, min: p.roiMin, max: p.roiMax, rate: eng.rateFor(p, next), overridden: st.rateOverrides?.[next]?.[p.id] !== undefined })), overrides: st.rateOverrides || {},
  });
});

export const system = asyncHandler(async (_req, res) => {
  res.json({
    success: true, store: store.getMode(), node: process.version, uptime: Math.round(process.uptime()), depositMode: config.depositMode,
    tokenConfigured: Boolean(config.tokenAddress && config.receiver), devLogin: config.devLogin, env: config.isProd ? 'production' : 'development',
    counts: { users: store.users().length, stakes: store.stakes().length, ledger: store.ledger().length, deposits: store.deposits().length, withdrawals: store.withdrawals().length },
  });
});
export const auditList = asyncHandler(async (req, res) => res.json({ success: true, ...paginate([...store.auditLog()].sort((a, b) => b.ts - a.ts), req.query.page, req.query.limit || 25) }));