import * as store from '../services/store.js';
import * as eng from '../services/engine.js';
import { verifySfpDeposit, verifySfpPayment } from '../services/chain.js';
import { config } from '../config/env.js';
import { INCOME_TYPES, MAX_LEVELS } from '../config/constants.js';
import { HttpError, asyncHandler, isTxHash, paginate, r4, utcDate, addDays, dayStartMs } from '../utils/helpers.js';

const pubUser = (u) => ({ fullName: u.fullName || u.name || u.referralCode, referralCode: u.referralCode, walletAddress: u.walletAddress, depositBalance: u.depositBalance, incomeBalance: u.incomeBalance, totalIncome: u.totalIncome, totalWithdrawn: u.totalWithdrawn, rank: u.rank, createdAt: u.createdAt });
const pkgView = (p, date = utcDate()) => ({ ...p, slotsLeft: eng.slotsLeft(p), soldOut: eng.slotsLeft(p) === 0, todayRate: eng.rateFor(p, date) });
// Every stake runs on its own clock: validity is counted from that stake's own purchase date to its own lockEnd.
const DAY_MS = 864e5;
const validityOf = (s) => (s.lockEnd
  ? { daysTotal: Math.round((s.lockEnd - s.createdAt) / DAY_MS), daysLeft: s.status === 'closed' ? 0 : Math.max(0, Math.ceil((s.lockEnd - Date.now()) / DAY_MS)) }
  : { daysTotal: null, daysLeft: null });
const stakeView = (s) => ({ ...s, ...validityOf(s), pkgName: eng.pkgOf(s)?.name, quote: eng.principalQuote(s), todayRate: s.status === 'active' ? eng.rateFor(eng.pkgOf(s), utcDate()) : 0 });

export const packages = asyncHandler(async (_req, res) => {
  const st = store.settings();
  res.json({ success: true, packages: st.packages.map((p) => pkgView(p)), terms: st.terms, payment: { enabled: config.onchainPaymentsEnabled, chainId: config.chainId, tokenAddress: config.tokenAddress || null, receiver: config.receiver || null, decimals: config.tokenDecimals, minConfirmations: config.minConfirmations, symbol: st.terms.tokenSymbol || 'SFP' } });
});

// Tiny public endpoint for the header countdown: when the next daily ROI payout runs (12:00 AM business-day clock).
export const payoutTime = asyncHandler(async (_req, res) => {
  res.json({ success: true, nextAt: dayStartMs(addDays(utcDate(), 1)), serverNow: Date.now(), tzOffsetMin: config.payoutTzOffsetMin });
});

export const publicStats = asyncHandler(async (_req, res) => {
  const st = store.settings();
  const staked = store.stakes().filter((s) => s.status !== 'closed').reduce((a, s) => a + s.amount, 0);
  const paid = store.ledger().filter((e) => eng && ['ROI', 'DIRECT', 'LEVEL', 'RANK', 'CTO', 'STAR'].includes(e.type) && e.amount > 0).reduce((a, e) => a + e.amount, 0);
  res.json({ success: true, members: store.realUsers().length, totalStaked: r4(staked), totalPaid: r4(paid), packages: st.packages.map((p) => pkgView(p)), levelBonus: st.levelBonus, directBonus: st.directBonus, ranks: st.ranks, starClub: st.starClub, terms: st.terms });
});

export const dashboard = asyncHandler(async (req, res) => {
  const u = req.user; const code = u.referralCode; const g = eng.buildGraph(); const ev = eng.evalRank(code, g);
  const st = ev.stats; const settings = store.settings();
  const stakes = store.stakes().filter((s) => s.userCode === code).sort((a, b) => b.createdAt - a.createdAt).map(stakeView);
  const totals = Object.fromEntries(INCOME_TYPES.map((t) => [t, 0]));
  const todayKey = utcDate(); let today = 0;
  for (const e of store.ledger()) {
    if (e.userCode !== code || !INCOME_TYPES.includes(e.type) || e.amount <= 0) continue;
    totals[e.type] = r4(totals[e.type] + e.amount);
    if (utcDate(e.ts) === todayKey) today = r4(today + e.amount);
  }
  const estDaily = r4(stakes.filter((s) => s.status === 'active').reduce((a, s) => a + (s.amount * s.todayRate) / 100, 0));
  const nextRank = settings.ranks.find((r) => !(r.self <= st.self && r.hi <= st.hi && r.other <= st.other));
  res.json({
    success: true, user: pubUser(u), stakes, totals, todayIncome: today, estDaily,
    rank: { current: ev.rank, def: ev.def, monthlyOk: ev.monthlyOk, next: nextRank || null },
    team: { ...st, unlockedLevels: eng.unlockedLevels(st.validDirects) },
    terms: settings.terms, depositMode: config.depositMode, depositReceiver: config.receiver || null,
    // When the next daily ROI payout runs (12:00 AM on the business-day clock). serverNow lets the browser count down without clock drift.
    payout: { nextAt: dayStartMs(addDays(utcDate(), 1)), serverNow: Date.now(), tzOffsetMin: config.payoutTzOffsetMin },
  });
});

export const rankProgress = asyncHandler(async (req, res) => {
  const g = eng.buildGraph(); const ev = eng.evalRank(req.user.referralCode, g); const st = ev.stats; const pct = Number(store.settings().terms.monthlyOtherLegPct) || 0;
  const ranks = store.settings().ranks.map((r) => ({
    ...r, achieved: st.self >= r.self && st.hi >= r.hi && st.other >= r.other,
    progress: { self: Math.min(1, st.self / r.self), hi: Math.min(1, st.hi / r.hi), other: Math.min(1, st.other / r.other) },
    monthlyNeed: r4((r.other * pct) / 100),
  }));
  res.json({ success: true, current: ev.rank, stats: st, monthlyOk: ev.monthlyOk, monthlyPct: pct, ranks, starClub: store.settings().starClub });
});

export const teamSummary = asyncHandler(async (req, res) => {
  const code = req.user.referralCode; const g = eng.buildGraph(); const st = eng.legStats(code, g); const S = store.settings();
  const lv = eng.levelsOf(code, g); const unlocked = eng.unlockedLevels(st.validDirects);
  const levels = Array.from({ length: MAX_LEVELS }, (_, i) => {
    const L = i + 1; const row = lv.find((x) => x.level === L);
    return { level: L, pct: eng.rangeVal(S.levelBonus, L, 'pct'), needDirects: eng.rangeVal(S.levelOpen, L, 'directs'), needSelf: S.selfBusiness.find((x) => x.level === L)?.amount || 0,
      unlocked: L <= unlocked && st.self >= (S.selfBusiness.find((x) => x.level === L)?.amount || 0), count: row ? row.codes.length : 0, business: row ? row.codes.reduce((a, c) => a + (g.self.get(c) || 0), 0) : 0 };
  });
  const directs = (g.children.get(code) || []).map((c) => memberRow(c, g));
  // Flat list of the whole downline (all levels) - drives the animated referral tree and the searchable table.
  const downlines = lv.flatMap((x) => x.codes.map((c) => { const m = store.userByCode(c); return { fullName: m.fullName || m.name || m.referralCode, referralCode: c, referredBy: m.referredBy, level: x.level, rank: m.rank, stakedAmount: g.self.get(c) || 0, teamCount: g.cnt.get(c) || 0, createdAt: m.createdAt }; }));
  const sp = store.userByCode(req.user.referredBy);
  const sponsor = sp ? { fullName: sp.fullName || sp.name || sp.referralCode, referralCode: sp.referralCode, rank: sp.rank, isRoot: Boolean(sp.isRoot) } : null;
  res.json({ success: true, stats: { ...st, unlockedLevels: unlocked }, levels, directs, downlines, sponsor, directPct: store.settings().directBonus.find((d) => d.level === 1)?.pct ?? 0, referralCode: code, you: { fullName: req.user.fullName, referralCode: code, stakedAmount: st.self, createdAt: req.user.createdAt, referredBy: req.user.referredBy } });
});
const memberRow = (c, g) => { const u = store.userByCode(c); return { code: c, name: u.fullName || u.name || u.referralCode, joined: u.createdAt, rank: u.rank, selfBiz: g.self.get(c) || 0, teamBiz: g.sub.get(c) || 0, directs: (g.children.get(c) || []).length, teamCount: g.cnt.get(c) || 0, wallet: u.walletAddress }; };
export const teamLevel = asyncHandler(async (req, res) => {
  const L = Number(req.params.n); if (!(L >= 1 && L <= MAX_LEVELS)) throw new HttpError(400, 'Level must be 1-25.');
  const g = eng.buildGraph(); const row = eng.levelsOf(req.user.referralCode, g, L).find((x) => x.level === L);
  const members = (row?.codes || []).map((c) => memberRow(c, g)).sort((a, b) => b.joined - a.joined);
  res.json({ success: true, ...paginate(members, req.query.page, req.query.limit || 20) });
});
export const teamChildren = asyncHandler(async (req, res) => {
  const code = String(req.query.code || req.user.referralCode).toUpperCase();
  if (code !== req.user.referralCode && !eng.isInDownline(req.user.referralCode, code)) throw new HttpError(403, 'That member is not in your team.');
  const g = eng.buildGraph();
  res.json({ success: true, children: (g.children.get(code) || []).map((c) => memberRow(c, g)) });
});

const mine = (req, filter) => store.ledger().filter((e) => e.userCode === req.user.referralCode && filter(e)).sort((a, b) => b.ts - a.ts);
export const incomes = asyncHandler(async (req, res) => {
  const type = String(req.query.type || 'ALL').toUpperCase();
  const list = mine(req, (e) => INCOME_TYPES.includes(e.type) && (type === 'ALL' || e.type === type));
  const totals = Object.fromEntries(INCOME_TYPES.map((t) => [t, 0]));
  for (const e of mine(req, (x) => INCOME_TYPES.includes(x.type) && x.amount > 0)) totals[e.type] = r4(totals[e.type] + e.amount);
  res.json({ success: true, totals, ...paginate(list, req.query.page, req.query.limit || 15) });
});
export const transactions = asyncHandler(async (req, res) => {
  const type = String(req.query.type || 'ALL').toUpperCase();
  res.json({ success: true, ...paginate(mine(req, (e) => type === 'ALL' || e.type === type), req.query.page, req.query.limit || 15) });
});

export const purchase = asyncHandler(async (req, res) => {
  const { packageId, amount, source } = req.body || {};
  const stake = eng.purchase(req.user, { packageId, amount: Number(amount), source });
  res.json({ success: true, stake: stakeView(stake), user: pubUser(req.user) });
});

export const purchaseOnchain = asyncHandler(async (req, res) => {
  const { packageId, amount, txHash } = req.body || {};
  const value = r4(Number(amount));
  if (!config.onchainPaymentsEnabled) throw new HttpError(503, 'Direct on-chain package payments are disabled.');
  if (store.stakes().some((s) => s.payment?.txHash?.toLowerCase() === String(txHash || '').toLowerCase())) throw new HttpError(409, 'This transaction has already been used for a package purchase.');
  if (store.deposits().some((d) => d.txHash?.toLowerCase() === String(txHash || '').toLowerCase())) throw new HttpError(409, 'This transaction has already been used as a deposit.');
  const verified = await verifySfpPayment(String(txHash || '').trim(), req.user.walletAddress, value);
  if (verified.amount !== value) throw new HttpError(400, 'Verified on-chain amount does not match the selected package amount.');
  const stake = eng.purchase(req.user, { packageId, amount: value, source: 'onchain', payment: verified });
  res.json({ success: true, stake: stakeView(stake), user: pubUser(req.user), payment: verified });
});

export const withdrawPrincipal = asyncHandler(async (req, res) => {
  const r = eng.withdrawPrincipal(req.user, req.params.id);
  res.json({ success: true, payout: r.payout, deduction: r.deduction, user: pubUser(req.user) });
});

// ---------- wallet: deposits & withdrawals ----------
export const wallet = asyncHandler(async (req, res) => {
  const code = req.user.referralCode;
  res.json({
    success: true, user: pubUser(req.user), terms: store.settings().terms, depositMode: config.depositMode, receiver: config.receiver || null,
    deposits: store.deposits().filter((d) => d.userCode === code).sort((a, b) => b.ts - a.ts),
    withdrawals: store.withdrawals().filter((w) => w.userCode === code).sort((a, b) => b.ts - a.ts),
  });
});
// Hashes being processed right now: stops a double click / two tabs from crediting the same transfer twice.
const depositsInFlight = new Set();
export const deposit = asyncHandler(async (req, res) => {
  const key = String(req.body?.txHash || '').trim().toLowerCase();
  if (depositsInFlight.has(key)) throw new HttpError(409, 'This deposit is already being verified. Please wait a moment.');
  depositsInFlight.add(key);
  try { return await depositInner(req, res); } finally { depositsInFlight.delete(key); }
});
const depositInner = (async (req, res) => {
  const t = store.settings().terms; if (!t.depositsOpen) throw new HttpError(403, 'Deposits are temporarily closed.');
  const txHash = String(req.body?.txHash || '').trim();
  if (!isTxHash(txHash)) throw new HttpError(400, 'Enter a valid transaction hash (0x + 64 hex characters).');
  if (store.deposits().some((d) => d.txHash.toLowerCase() === txHash.toLowerCase() && d.status !== 'rejected')) throw new HttpError(409, 'This transaction hash was already submitted.');
  const claimed = Number(req.body?.amount);
  if (config.depositMode === 'onchain') {
    const amt = await verifySfpDeposit(txHash, req.user.walletAddress);
    if (amt < t.minDeposit) throw new HttpError(400, `Minimum deposit is ${t.minDeposit} ${t.tokenSymbol}.`);
    const d = store.addDeposit({ id: store.uid('dp'), userCode: req.user.referralCode, txHash, amount: r4(amt), status: 'confirmed', ts: Date.now(), verified: 'onchain' });
    store.credit(req.user, 'deposit', d.amount, 'DEPOSIT', { note: 'On-chain deposit', ref: d.id, key: `dep:${d.id}` });
    return res.json({ success: true, deposit: d, user: pubUser(req.user) });
  }
  if (!(claimed >= t.minDeposit)) throw new HttpError(400, `Minimum deposit is ${t.minDeposit} ${t.tokenSymbol}.`);
  const d = store.addDeposit({ id: store.uid('dp'), userCode: req.user.referralCode, txHash, amount: r4(claimed), status: 'pending', ts: Date.now(), verified: 'manual' });
  res.json({ success: true, deposit: d, message: 'Deposit submitted. It will be credited after admin verification.' });
});
export const withdraw = asyncHandler(async (req, res) => {
  const t = store.settings().terms; const u = req.user;
  if (!t.withdrawalsOpen) throw new HttpError(403, 'Withdrawals are temporarily closed.');
  const amount = r4(Number(req.body?.amount)); const address = String(req.body?.address || u.walletAddress).trim();
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) throw new HttpError(400, 'Enter a valid BEP-20 wallet address.');
  if (!(amount >= t.minWithdraw)) throw new HttpError(400, `Minimum withdrawal is ${t.minWithdraw} ${t.tokenSymbol}.`);
  if (amount > u.incomeBalance) throw new HttpError(400, 'Amount exceeds your income balance.');
  const fee = r4((amount * t.withdrawFeePct) / 100);
  const w = store.addWithdrawal({ id: store.uid('wd'), userCode: u.referralCode, amount, fee, net: r4(amount - fee), address, status: 'pending', ts: Date.now() });
  store.credit(u, 'income', -amount, 'WITHDRAW', { note: `Withdrawal request (${t.withdrawFeePct}% fee)`, ref: w.id });
  res.json({ success: true, withdrawal: w, user: pubUser(u) });
});