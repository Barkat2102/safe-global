// import crypto from 'node:crypto';
// import * as store from './store.js';
// import { HttpError, r4, utcDate, utcMonth, OFFSET_MS, addDays } from '../utils/helpers.js';
// import { config } from '../config/env.js';
// import { MAX_LEVELS } from '../config/constants.js';

// const S = () => store.settings();
// const BIZ = ['active', 'matured'];
// export const pkgOf = (stake) => S().packages.find((p) => p.id === stake.packageId) || stake.pkgSnap;
// export const rangeVal = (rows, level, key) => { const r = rows.find((x) => level >= x.from && level <= x.to); return r ? Number(r[key]) : 0; };

// // ---------- daily ROI rate (admin override, else a deterministic value inside the package range) ----------
// export function rateFor(pkg, date) {
//   const o = S().rateOverrides?.[date]?.[pkg.id];
//   if (o !== undefined && o !== null && o !== '') return Number(o);
//   const lo = Number(pkg.roiMin); const hi = Number(pkg.roiMax);
//   if (!(hi > lo)) return lo;
//   const steps = Math.max(1, Math.round((hi - lo) / 0.05));
//   const h = crypto.createHash('sha256').update(`${pkg.id}|${date}`).digest().readUInt32BE(0);
//   return r4(lo + (h % (steps + 1)) * ((hi - lo) / steps));
// }
// export function ctoRateFor(pkg, month) {
//   const lo = Number(pkg.ctoMin); const hi = Number(pkg.ctoMax);
//   if (!(hi > lo)) return lo;
//   const steps = Math.max(1, Math.round((hi - lo) / 0.25));
//   const h = crypto.createHash('sha256').update(`cto|${pkg.id}|${month}`).digest().readUInt32BE(0);
//   return r4(lo + (h % (steps + 1)) * ((hi - lo) / steps));
// }

// // ---------- team graph (one pass, reused by every calculation) ----------
// export function buildGraph(month = utcMonth()) {
//   const users = store.users();
//   const children = new Map(); const self = new Map(); const selfM = new Map();
//   users.forEach((u) => children.set(u.referralCode, []));
//   users.forEach((u) => { if (u.referredBy && children.has(u.referredBy)) children.get(u.referredBy).push(u.referralCode); });
//   for (const s of store.stakes()) {
//     if (!BIZ.includes(s.status)) continue;
//     self.set(s.userCode, (self.get(s.userCode) || 0) + s.amount);
//     if (utcMonth(s.createdAt) === month) selfM.set(s.userCode, (selfM.get(s.userCode) || 0) + s.amount);
//   }
//   const order = []; const q = users.filter((u) => !u.referredBy || !children.has(u.referredBy)).map((u) => u.referralCode);
//   while (q.length) { const c = q.shift(); order.push(c); for (const k of children.get(c)) q.push(k); }
//   const sub = new Map(); const subM = new Map(); const cnt = new Map();
//   for (let i = order.length - 1; i >= 0; i--) {
//     const c = order[i]; let t = self.get(c) || 0; let tm = selfM.get(c) || 0; let n = 0;
//     for (const k of children.get(c)) { t += sub.get(k); tm += subM.get(k); n += 1 + cnt.get(k); }
//     sub.set(c, t); subM.set(c, tm); cnt.set(c, n);
//   }
//   return { children, self, selfM, sub, subM, cnt, month };
// }

// export function legStats(code, g) {
//   const kids = g.children.get(code) || [];
//   const legs = kids.map((k) => ({ code: k, biz: g.sub.get(k) || 0, month: g.subM.get(k) || 0 }));
//   let hi = null; for (const l of legs) if (!hi || l.biz > hi.biz) hi = l;
//   const total = legs.reduce((a, l) => a + l.biz, 0);
//   const hiBiz = hi ? hi.biz : 0;
//   const otherMonth = legs.filter((l) => l !== hi).reduce((a, l) => a + l.month, 0);
//   const validCount = S().terms.validCount;
//   return {
//     self: g.self.get(code) || 0, hi: hiBiz, other: total - hiBiz, total, otherMonth,
//     directs: kids.length, validDirects: kids.filter((k) => (g.self.get(k) || 0) >= validCount).length,
//     teamCount: g.cnt.get(code) || 0, hiCode: hi?.code || null,
//   };
// }

// export function evalRank(code, g) {
//   const st = legStats(code, g); const pct = Number(S().terms.monthlyOtherLegPct) || 0;
//   let best = null;
//   for (const r of S().ranks) if (st.self >= r.self && st.hi >= r.hi && st.other >= r.other) if (!best || r.reward >= best.reward) best = r;
//   return { rank: best?.rank || '-', def: best, stats: st, monthlyOk: !best || pct <= 0 || st.otherMonth >= (best.other * pct) / 100 };
// }
// export function unlockedLevels(validDirects) {
//   let n = 0; for (let L = 1; L <= MAX_LEVELS; L++) if (validDirects >= rangeVal(S().levelOpen, L, 'directs') && rangeVal(S().levelOpen, L, 'directs') > 0) n = L;
//   return n;
// }
// const selfReq = (L) => S().selfBusiness.find((x) => x.level === L)?.amount ?? 0;

// // ---------- purchase ----------
// const addMonths = (ts, m) => { const d = new Date(ts); d.setUTCMonth(d.getUTCMonth() + m); return d.getTime(); };
// export const selfBizOf = (code) => store.stakes().reduce((a, s) => (s.userCode === code && BIZ.includes(s.status) ? a + s.amount : a), 0);
// export const slotsLeft = (p) => (Number(p.slots) > 0 ? Math.max(0, Number(p.slots) - Number(p.sold)) : null);

// export function purchase(user, { packageId, amount, source = 'deposit', payment = null }) {
//   const st = S(); const pkg = st.packages.find((p) => p.id === packageId);
//   amount = r4(amount);
//   if (!pkg) throw new HttpError(404, 'Package not found.');
//   if (!pkg.active) throw new HttpError(400, 'This package is not available right now.');
//   if (slotsLeft(pkg) === 0) throw new HttpError(400, `${pkg.name} is sold out.`);
//   if (!(amount > 0)) throw new HttpError(400, 'Enter a valid amount.');
//   if (amount < Math.max(Number(pkg.minAmount), st.terms.minDeposit)) throw new HttpError(400, `Minimum for ${pkg.name} is ${Math.max(Number(pkg.minAmount), st.terms.minDeposit)} ${st.terms.tokenSymbol}.`);
//   if (Number(pkg.maxAmount) > 0 && amount > Number(pkg.maxAmount)) throw new HttpError(400, `Maximum for ${pkg.name} is ${pkg.maxAmount} ${st.terms.tokenSymbol}.`);
//   if (pkg.type === 'fixed' && amount !== Number(pkg.minAmount)) throw new HttpError(400, `${pkg.name} is a fixed ${pkg.minAmount} ${st.terms.tokenSymbol} package.`);
//   const onchain = source === 'onchain';
//   const bucket = source === 'income' ? 'income' : 'deposit';
//   const bal = bucket === 'income' ? user.incomeBalance : user.depositBalance;
//   if (!onchain && bal < amount) throw new HttpError(400, `Insufficient ${bucket === 'income' ? 'income' : 'deposit'} balance.`);
//   const now = Date.now();
//   const stake = store.addStake({
//     id: store.uid('st'), userCode: user.referralCode, packageId: pkg.id, amount, createdAt: now, status: 'active', earned: 0, source: bucket,
//     lockEnd: Number(pkg.lockMonths) > 0 ? addMonths(now, Number(pkg.lockMonths)) : null,
//     pkgSnap: { id: pkg.id, name: pkg.name, roiMin: pkg.roiMin, roiMax: pkg.roiMax, ctoMin: pkg.ctoMin, ctoMax: pkg.ctoMax, earlyExit: pkg.earlyExit },
//     ...(onchain ? { payment: { method: 'onchain', ...payment } } : {}),
//     source: onchain ? 'onchain' : bucket,
//   });
//   if (!onchain) store.credit(user, bucket, -amount, 'PURCHASE', { note: `${pkg.name} stake${bucket === 'income' ? ' (re-invest, no deduction)' : ''}`, ref: stake.id });
//   else {
//     store.ledger().push({ id: store.uid('le'), ts: Date.now(), userCode: user.referralCode, type: 'PURCHASE', bucket: 'onchain', amount: -amount, balanceAfter: null, note: `${pkg.name} direct SFP on-chain purchase`, ref: stake.id, key: `onchain-purchase:${payment.txHash}:${payment.logIndex}` });
//     store.save();
//   }
//   pkg.sold = Number(pkg.sold) + 1; store.save();
//   // direct bonus, up to 5 uplines, one time on the stake amount
//   let up = store.userByCode(user.referredBy);
//   for (let L = 1; up && L <= st.directBonus.length; L++, up = store.userByCode(up.referredBy)) {
//     if (up.isRoot || up.blocked) continue;
//     const pct = st.directBonus.find((d) => d.level === L)?.pct || 0;
//     if (!pct || selfBizOf(up.referralCode) < st.terms.validCount) continue;
//     store.credit(up, 'income', (amount * pct) / 100, 'DIRECT', { note: `Direct bonus L${L} from ${user.referralCode}`, ref: stake.id, key: `direct:${stake.id}:${up.referralCode}` });
//   }
//   return stake;
// }

// export function principalQuote(stake) {
//   if (stake.status === 'closed') return { ok: false, reason: 'Principal already withdrawn.' };
//   const pkg = pkgOf(stake); const matured = stake.status === 'matured' || (stake.lockEnd && Date.now() >= stake.lockEnd);
//   if (matured) return { ok: true, payout: stake.amount, deduction: 0, reason: 'Lock period completed - full principal.' };
//   if (!pkg.earlyExit) return { ok: false, reason: `Locked until ${utcDate(stake.lockEnd)}.` };
//   if (S().terms.oneXRule && stake.earned >= stake.amount) return { ok: false, reason: '1X income reached - principal can no longer be withdrawn early.' };
//   const ded = Math.min(stake.earned, stake.amount);
//   return { ok: true, payout: r4(stake.amount - ded), deduction: r4(ded), reason: 'Early exit - income already earned on this stake is deducted.' };
// }
// export function withdrawPrincipal(user, stakeId) {
//   const s = store.stakes().find((x) => x.id === stakeId && x.userCode === user.referralCode);
//   if (!s) throw new HttpError(404, 'Stake not found.');
//   const q = principalQuote(s); if (!q.ok) throw new HttpError(400, q.reason);
//   s.status = 'closed'; s.closedAt = Date.now(); store.save();
//   store.credit(user, 'income', q.payout, 'PRINCIPAL', { note: `Principal released (${pkgOf(s).name})`, ref: s.id, key: `principal:${s.id}` });
//   return { stake: s, ...q };
// }

// // ---------- daily job ----------
// function payLevels(owner, roiAmount, date, stakeId, g, cache) {
//   let total = 0; let up = store.userByCode(owner.referredBy);
//   for (let L = 1; up && L <= MAX_LEVELS; L++, up = store.userByCode(up.referredBy)) {
//     if (up.isRoot || up.blocked) continue;
//     const pct = rangeVal(S().levelBonus, L, 'pct'); if (!pct) continue;
//     let c = cache.get(up.referralCode); if (!c) { c = legStats(up.referralCode, g); cache.set(up.referralCode, c); }
//     if (c.self < selfReq(L) || c.validDirects < rangeVal(S().levelOpen, L, 'directs')) continue;
//     const e = store.credit(up, 'income', (roiAmount * pct) / 100, 'LEVEL', { note: `Level ${L} income (${pct}%) from ${owner.referralCode}`, ref: stakeId, key: `lvl:${stakeId}:${date}:${up.referralCode}` });
//     if (e) total += e.amount;
//   }
//   return total;
// }

// export function runDaily(date = utcDate(), { force = false } = {}) {
//   const jobKey = `daily:${date}`;
//   if (store.getJob(jobKey) && !force) return { ...store.getJob(jobKey), skipped: true };
//   const g = buildGraph(date.slice(0, 7)); const cache = new Map();
//   const out = { key: jobKey, date, stakes: 0, roi: 0, level: 0, rank: 0, rankUsers: 0 };
//   const now = Date.now();
//   for (const s of store.stakes()) {
//     if (s.status !== 'active') continue;
//     if (s.lockEnd && now >= s.lockEnd) { s.status = 'matured'; continue; }
//     if (utcDate(s.createdAt) >= date) continue;
//     const owner = store.userByCode(s.userCode); if (!owner || owner.blocked) continue;
//     const pkg = pkgOf(s); const rate = rateFor(pkg, date); const amt = r4((s.amount * rate) / 100);
//     const e = store.credit(owner, 'income', amt, 'ROI', { note: `${pkg.name} ROI ${rate}%`, ref: s.id, key: `roi:${s.id}:${date}` });
//     if (e) { s.earned = r4(s.earned + amt); out.stakes++; out.roi = r4(out.roi + amt); }
//     // Level income is attempted even when the ROI row already existed: every credit has a unique key, so a run that was
//     // interrupted half-way (crash / restart) is completed on the next run and nothing is ever paid twice.
//     out.level = r4(out.level + payLevels(owner, amt, date, s.id, g, cache));
//   }
//   for (const u of store.realUsers()) {
//     const ev = evalRank(u.referralCode, g); u.rank = ev.rank;
//     if (!ev.def || u.blocked || !ev.monthlyOk) continue;
//     const e = store.credit(u, 'income', ev.def.reward, 'RANK', { note: `Rank ${ev.rank} daily reward`, key: `rank:${u.referralCode}:${date}` });
//     if (e) { out.rank = r4(out.rank + e.amount); out.rankUsers++; }
//   }
//   store.addJob(out); store.save();
//   return out;
// }

// // ---------- monthly job: package CTO bonus + Star Club pool ----------
// export function runMonthly(month = utcMonth(new Date(Date.now() - 28 * 864e5))) {
//   const jobKey = `monthly:${month}`;
//   if (store.getJob(jobKey)) return { ...store.getJob(jobKey), skipped: true };
//   const g = buildGraph(month); const out = { key: jobKey, month, cto: 0, ctoStakes: 0, star: 0, starUsers: 0, turnover: 0 };
//   const monthEnd = Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1) - OFFSET_MS;
//   for (const s of store.stakes()) {
//     if (!BIZ.includes(s.status) || s.createdAt >= monthEnd) continue;
//     const pkg = pkgOf(s); if (!(Number(pkg.ctoMax) > 0)) continue;
//     const owner = store.userByCode(s.userCode); if (!owner || owner.blocked) continue;
//     const rate = ctoRateFor(pkg, month);
//     const e = store.credit(owner, 'income', (s.amount * rate) / 100, 'CTO', { note: `${pkg.name} CTO bonus ${rate}% (${month})`, ref: s.id, key: `cto:${s.id}:${month}` });
//     if (e) { s.earned = r4(s.earned + e.amount); out.cto = r4(out.cto + e.amount); out.ctoStakes++; }
//   }
//   out.turnover = store.stakes().filter((s) => utcMonth(s.createdAt) === month && s.status !== 'closed').reduce((a, s) => a + s.amount, 0);
//   const members = store.realUsers().map((u) => ({ u, ev: evalRank(u.referralCode, g) })).filter((x) => x.ev.def && x.ev.monthlyOk && !x.u.blocked);
//   for (const tier of S().starClub) {
//     const ranks = String(tier.ranks).split(',').map((x) => x.trim()).filter(Boolean);
//     const q = members.filter((x) => ranks.includes(x.ev.rank)); if (!q.length) continue;
//     const share = r4((out.turnover * Number(tier.pct)) / 100 / q.length);
//     for (const x of q) {
//       const e = store.credit(x.u, 'income', share, 'STAR', { note: `${tier.stars} Star CTO share (${month})`, key: `star:${x.u.referralCode}:${month}` });
//       if (e) { out.star = r4(out.star + e.amount); out.starUsers++; }
//     }
//   }
//   store.addJob(out); store.save();
//   return out;
// }

// // Pays everything that is due and has not been paid yet. Called by the scheduler every few seconds, so:
// //  * the daily payout runs right after 12:00 AM (business-day boundary, see PAYOUT_TZ_OFFSET_MIN),
// //  * after downtime / a crash / a deploy every missed day (up to PAYOUT_BACKFILL_DAYS) and closed month is paid on the next start.
// // Safe to call any number of times - each job and each credit is idempotent.
// const prevMonthOf = (m) => { const y = Number(m.slice(0, 4)); const mo = Number(m.slice(5, 7)); return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`; };
// export function catchUp(now = Date.now()) {
//   const res = []; const today = utcDate(now); const month = utcMonth(now);
//   const all = store.stakes(); if (!all.length) return res;
//   const first = utcDate(Math.min(...all.map((s) => s.createdAt)));
//   const earliest = addDays(today, -Math.max(1, config.backfillDays));
//   for (let d = first > earliest ? first : earliest; d <= today; d = addDays(d, 1)) if (!store.getJob(`daily:${d}`)) res.push(runDaily(d));
//   const firstMonth = utcMonth(Math.min(...all.map((s) => s.createdAt)));
//   let m = prevMonthOf(month); const months = [];
//   for (let k = 0; k < config.backfillMonths && m >= firstMonth; k++, m = prevMonthOf(m)) months.push(m);
//   for (const mm of months.reverse()) if (!store.getJob(`monthly:${mm}`)) res.push(runMonthly(mm));
//   return res;
// }

// // ---------- team helpers for the member panel ----------
// export function levelsOf(code, g, depth = MAX_LEVELS) {
//   const out = []; let cur = g.children.get(code) || [];
//   for (let L = 1; L <= depth && cur.length; L++) {
//     out.push({ level: L, codes: cur });
//     const next = []; for (const c of cur) next.push(...(g.children.get(c) || [])); cur = next;
//   }
//   return out;
// }
// export function isInDownline(root, code) {
//   let u = store.userByCode(code);
//   for (let i = 0; u && i < 5000; i++) { if (u.referralCode === root) return true; u = store.userByCode(u.referredBy); }
//   return false;
// }



import crypto from 'node:crypto';
import * as store from './store.js';
import { HttpError, r4, utcDate, utcMonth, OFFSET_MS, addDays } from '../utils/helpers.js';
import { config } from '../config/env.js';
import { MAX_LEVELS } from '../config/constants.js';

const S = () => store.settings();
const BIZ = ['active', 'matured'];
export const pkgOf = (stake) => S().packages.find((p) => p.id === stake.packageId) || stake.pkgSnap;
export const rangeVal = (rows, level, key) => { const r = rows.find((x) => level >= x.from && level <= x.to); return r ? Number(r[key]) : 0; };

// ---------- daily ROI rate (admin override, else a deterministic value inside the package range) ----------
export function rateFor(pkg, date) {
  const o = S().rateOverrides?.[date]?.[pkg.id];
  if (o !== undefined && o !== null && o !== '') return Number(o);
  const lo = Number(pkg.roiMin); const hi = Number(pkg.roiMax);
  if (!(hi > lo)) return lo;
  const steps = Math.max(1, Math.round((hi - lo) / 0.05));
  const h = crypto.createHash('sha256').update(`${pkg.id}|${date}`).digest().readUInt32BE(0);
  return r4(lo + (h % (steps + 1)) * ((hi - lo) / steps));
}
export function ctoRateFor(pkg, month) {
  const lo = Number(pkg.ctoMin); const hi = Number(pkg.ctoMax);
  if (!(hi > lo)) return lo;
  const steps = Math.max(1, Math.round((hi - lo) / 0.25));
  const h = crypto.createHash('sha256').update(`cto|${pkg.id}|${month}`).digest().readUInt32BE(0);
  return r4(lo + (h % (steps + 1)) * ((hi - lo) / steps));
}

// ---------- team graph (one pass, reused by every calculation) ----------
export function buildGraph(month = utcMonth()) {
  const users = store.users();
  const children = new Map(); const self = new Map(); const selfM = new Map();
  users.forEach((u) => children.set(u.referralCode, []));
  users.forEach((u) => { if (u.referredBy && children.has(u.referredBy)) children.get(u.referredBy).push(u.referralCode); });
  for (const s of store.stakes()) {
    if (!BIZ.includes(s.status)) continue;
    self.set(s.userCode, (self.get(s.userCode) || 0) + s.amount);
    if (utcMonth(s.createdAt) === month) selfM.set(s.userCode, (selfM.get(s.userCode) || 0) + s.amount);
  }
  const order = []; const q = users.filter((u) => !u.referredBy || !children.has(u.referredBy)).map((u) => u.referralCode);
  while (q.length) { const c = q.shift(); order.push(c); for (const k of children.get(c)) q.push(k); }
  const sub = new Map(); const subM = new Map(); const cnt = new Map();
  for (let i = order.length - 1; i >= 0; i--) {
    const c = order[i]; let t = self.get(c) || 0; let tm = selfM.get(c) || 0; let n = 0;
    for (const k of children.get(c)) { t += sub.get(k); tm += subM.get(k); n += 1 + cnt.get(k); }
    sub.set(c, t); subM.set(c, tm); cnt.set(c, n);
  }
  return { children, self, selfM, sub, subM, cnt, month };
}

export function legStats(code, g) {
  const kids = g.children.get(code) || [];
  const legs = kids.map((k) => ({ code: k, biz: g.sub.get(k) || 0, month: g.subM.get(k) || 0 }));
  let hi = null; for (const l of legs) if (!hi || l.biz > hi.biz) hi = l;
  const total = legs.reduce((a, l) => a + l.biz, 0);
  const hiBiz = hi ? hi.biz : 0;
  const otherMonth = legs.filter((l) => l !== hi).reduce((a, l) => a + l.month, 0);
  const validCount = S().terms.validCount;
  return {
    self: g.self.get(code) || 0, hi: hiBiz, other: total - hiBiz, total, otherMonth,
    directs: kids.length, validDirects: kids.filter((k) => (g.self.get(k) || 0) >= validCount).length,
    teamCount: g.cnt.get(code) || 0, hiCode: hi?.code || null,
  };
}

export function evalRank(code, g) {
  const st = legStats(code, g); const pct = Number(S().terms.monthlyOtherLegPct) || 0;
  let best = null;
  for (const r of S().ranks) if (st.self >= r.self && st.hi >= r.hi && st.other >= r.other) if (!best || r.reward >= best.reward) best = r;
  return { rank: best?.rank || '-', def: best, stats: st, monthlyOk: !best || pct <= 0 || st.otherMonth >= (best.other * pct) / 100 };
}
export function unlockedLevels(validDirects) {
  let n = 0; for (let L = 1; L <= MAX_LEVELS; L++) if (validDirects >= rangeVal(S().levelOpen, L, 'directs') && rangeVal(S().levelOpen, L, 'directs') > 0) n = L;
  return n;
}
const selfReq = (L) => S().selfBusiness.find((x) => x.level === L)?.amount ?? 0;

// ---------- purchase ----------
const addMonths = (ts, m) => { const d = new Date(ts); d.setUTCMonth(d.getUTCMonth() + m); return d.getTime(); };
export const selfBizOf = (code) => store.stakes().reduce((a, s) => (s.userCode === code && BIZ.includes(s.status) ? a + s.amount : a), 0);
export const slotsLeft = (p) => (Number(p.slots) > 0 ? Math.max(0, Number(p.slots) - Number(p.sold)) : null);

export function purchase(user, { packageId, amount, source = 'deposit', payment = null }) {
  const st = S(); const pkg = st.packages.find((p) => p.id === packageId);
  amount = r4(amount);
  if (!pkg) throw new HttpError(404, 'Package not found.');
  if (!pkg.active) throw new HttpError(400, 'This package is not available right now.');
  if (slotsLeft(pkg) === 0) throw new HttpError(400, `${pkg.name} is sold out.`);
  if (!(amount > 0)) throw new HttpError(400, 'Enter a valid amount.');
  if (amount < Math.max(Number(pkg.minAmount), st.terms.minDeposit)) throw new HttpError(400, `Minimum for ${pkg.name} is ${Math.max(Number(pkg.minAmount), st.terms.minDeposit)} ${st.terms.tokenSymbol}.`);
  if (Number(pkg.maxAmount) > 0 && amount > Number(pkg.maxAmount)) throw new HttpError(400, `Maximum for ${pkg.name} is ${pkg.maxAmount} ${st.terms.tokenSymbol}.`);
  if (pkg.type === 'fixed' && amount !== Number(pkg.minAmount)) throw new HttpError(400, `${pkg.name} is a fixed ${pkg.minAmount} ${st.terms.tokenSymbol} package.`);
  const onchain = source === 'onchain';
  const bucket = source === 'income' ? 'income' : 'deposit';
  const bal = bucket === 'income' ? user.incomeBalance : user.depositBalance;
  if (!onchain && bal < amount) throw new HttpError(400, `Insufficient ${bucket === 'income' ? 'income' : 'deposit'} balance.`);
  const now = Date.now();
  // Duplicate-click guard: same user + same package + same amount within 10s is treated as a double submit.
  if (!onchain && store.stakes().some((s) => s.userCode === user.referralCode && s.packageId === pkg.id && s.amount === amount && now - s.createdAt < 10_000)) {
    throw new HttpError(409, 'This purchase was already submitted. Please check My purchased packages.');
  }
  const stake = store.addStake({
    id: store.uid('st'), userCode: user.referralCode, packageId: pkg.id, amount, createdAt: now, status: 'active', earned: 0, source: bucket,
    lockEnd: Number(pkg.lockMonths) > 0 ? addMonths(now, Number(pkg.lockMonths)) : null,
    pkgSnap: { id: pkg.id, name: pkg.name, roiMin: pkg.roiMin, roiMax: pkg.roiMax, ctoMin: pkg.ctoMin, ctoMax: pkg.ctoMax, earlyExit: pkg.earlyExit },
    ...(onchain ? { payment: { method: 'onchain', ...payment } } : {}),
    source: onchain ? 'onchain' : bucket,
  });
  if (!onchain) store.credit(user, bucket, -amount, 'PURCHASE', { note: `${pkg.name} stake${bucket === 'income' ? ' (re-invest, no deduction)' : ''}`, ref: stake.id });
  else {
    store.ledger().push({ id: store.uid('le'), ts: Date.now(), userCode: user.referralCode, type: 'PURCHASE', bucket: 'onchain', amount: -amount, balanceAfter: null, note: `${pkg.name} direct SFP on-chain purchase`, ref: stake.id, key: `onchain-purchase:${payment.txHash}:${payment.logIndex}` });
    store.save();
  }
  pkg.sold = Number(pkg.sold) + 1; store.save();
  // direct bonus, up to 5 uplines, one time on the stake amount
  let up = store.userByCode(user.referredBy);
  for (let L = 1; up && L <= st.directBonus.length; L++, up = store.userByCode(up.referredBy)) {
    if (up.isRoot || up.blocked) continue;
    const pct = st.directBonus.find((d) => d.level === L)?.pct || 0;
    if (!pct || selfBizOf(up.referralCode) < st.terms.validCount) continue;
    store.credit(up, 'income', (amount * pct) / 100, 'DIRECT', { note: `Direct bonus L${L} from ${user.referralCode}`, ref: stake.id, key: `direct:${stake.id}:${up.referralCode}` });
  }
  return stake;
}

export function principalQuote(stake) {
  if (stake.status === 'closed') return { ok: false, reason: 'Principal already withdrawn.' };
  const pkg = pkgOf(stake); const matured = stake.status === 'matured' || (stake.lockEnd && Date.now() >= stake.lockEnd);
  if (matured) return { ok: true, payout: stake.amount, deduction: 0, reason: 'Lock period completed - full principal.' };
  if (!pkg.earlyExit) return { ok: false, reason: `Locked until ${utcDate(stake.lockEnd)}.` };
  if (S().terms.oneXRule && stake.earned >= stake.amount) return { ok: false, reason: '1X income reached - principal can no longer be withdrawn early.' };
  const ded = Math.min(stake.earned, stake.amount);
  return { ok: true, payout: r4(stake.amount - ded), deduction: r4(ded), reason: 'Early exit - income already earned on this stake is deducted.' };
}
export function withdrawPrincipal(user, stakeId) {
  const s = store.stakes().find((x) => x.id === stakeId && x.userCode === user.referralCode);
  if (!s) throw new HttpError(404, 'Stake not found.');
  const q = principalQuote(s); if (!q.ok) throw new HttpError(400, q.reason);
  s.status = 'closed'; s.closedAt = Date.now(); store.save();
  store.credit(user, 'income', q.payout, 'PRINCIPAL', { note: `Principal released (${pkgOf(s).name})`, ref: s.id, key: `principal:${s.id}` });
  return { stake: s, ...q };
}

// ---------- daily job ----------
function payLevels(owner, roiAmount, date, stakeId, g, cache) {
  let total = 0; let up = store.userByCode(owner.referredBy);
  for (let L = 1; up && L <= MAX_LEVELS; L++, up = store.userByCode(up.referredBy)) {
    if (up.isRoot || up.blocked) continue;
    const pct = rangeVal(S().levelBonus, L, 'pct'); if (!pct) continue;
    let c = cache.get(up.referralCode); if (!c) { c = legStats(up.referralCode, g); cache.set(up.referralCode, c); }
    if (c.self < selfReq(L) || c.validDirects < rangeVal(S().levelOpen, L, 'directs')) continue;
    const e = store.credit(up, 'income', (roiAmount * pct) / 100, 'LEVEL', { note: `Level ${L} income (${pct}%) from ${owner.referralCode}`, ref: stakeId, key: `lvl:${stakeId}:${date}:${up.referralCode}` });
    if (e) total += e.amount;
  }
  return total;
}

export function runDaily(date = utcDate(), { force = false } = {}) {
  const jobKey = `daily:${date}`;
  if (store.getJob(jobKey) && !force) return { ...store.getJob(jobKey), skipped: true };
  const g = buildGraph(date.slice(0, 7)); const cache = new Map();
  const out = { key: jobKey, date, stakes: 0, roi: 0, level: 0, rank: 0, rankUsers: 0 };
  const now = Date.now();
  for (const s of store.stakes()) {
    if (s.status !== 'active') continue;
    if (s.lockEnd && now >= s.lockEnd) { s.status = 'matured'; continue; }
    if (utcDate(s.createdAt) >= date) continue;
    const owner = store.userByCode(s.userCode); if (!owner || owner.blocked) continue;
    const pkg = pkgOf(s); const rate = rateFor(pkg, date); const amt = r4((s.amount * rate) / 100);
    const e = store.credit(owner, 'income', amt, 'ROI', { note: `${pkg.name} ROI ${rate}%`, ref: s.id, key: `roi:${s.id}:${date}` });
    if (e) { s.earned = r4(s.earned + amt); out.stakes++; out.roi = r4(out.roi + amt); }
    // Level income is attempted even when the ROI row already existed: every credit has a unique key, so a run that was
    // interrupted half-way (crash / restart) is completed on the next run and nothing is ever paid twice.
    out.level = r4(out.level + payLevels(owner, amt, date, s.id, g, cache));
  }
  for (const u of store.realUsers()) {
    const ev = evalRank(u.referralCode, g); u.rank = ev.rank;
    if (!ev.def || u.blocked || !ev.monthlyOk) continue;
    const e = store.credit(u, 'income', ev.def.reward, 'RANK', { note: `Rank ${ev.rank} daily reward`, key: `rank:${u.referralCode}:${date}` });
    if (e) { out.rank = r4(out.rank + e.amount); out.rankUsers++; }
  }
  store.addJob(out); store.save();
  return out;
}

// ---------- monthly job: package CTO bonus + Star Club pool ----------
export function runMonthly(month = utcMonth(new Date(Date.now() - 28 * 864e5))) {
  const jobKey = `monthly:${month}`;
  if (store.getJob(jobKey)) return { ...store.getJob(jobKey), skipped: true };
  const g = buildGraph(month); const out = { key: jobKey, month, cto: 0, ctoStakes: 0, star: 0, starUsers: 0, turnover: 0 };
  const monthEnd = Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1) - OFFSET_MS;
  for (const s of store.stakes()) {
    if (!BIZ.includes(s.status) || s.createdAt >= monthEnd) continue;
    const pkg = pkgOf(s); if (!(Number(pkg.ctoMax) > 0)) continue;
    const owner = store.userByCode(s.userCode); if (!owner || owner.blocked) continue;
    const rate = ctoRateFor(pkg, month);
    const e = store.credit(owner, 'income', (s.amount * rate) / 100, 'CTO', { note: `${pkg.name} CTO bonus ${rate}% (${month})`, ref: s.id, key: `cto:${s.id}:${month}` });
    if (e) { s.earned = r4(s.earned + e.amount); out.cto = r4(out.cto + e.amount); out.ctoStakes++; }
  }
  out.turnover = store.stakes().filter((s) => utcMonth(s.createdAt) === month && s.status !== 'closed').reduce((a, s) => a + s.amount, 0);
  const members = store.realUsers().map((u) => ({ u, ev: evalRank(u.referralCode, g) })).filter((x) => x.ev.def && x.ev.monthlyOk && !x.u.blocked);
  for (const tier of S().starClub) {
    const ranks = String(tier.ranks).split(',').map((x) => x.trim()).filter(Boolean);
    const q = members.filter((x) => ranks.includes(x.ev.rank)); if (!q.length) continue;
    const share = r4((out.turnover * Number(tier.pct)) / 100 / q.length);
    for (const x of q) {
      const e = store.credit(x.u, 'income', share, 'STAR', { note: `${tier.stars} Star CTO share (${month})`, key: `star:${x.u.referralCode}:${month}` });
      if (e) { out.star = r4(out.star + e.amount); out.starUsers++; }
    }
  }
  store.addJob(out); store.save();
  return out;
}

// Pays everything that is due and has not been paid yet. Called by the scheduler every few seconds, so:
//  * the daily payout runs right after 12:00 AM (business-day boundary, see PAYOUT_TZ_OFFSET_MIN),
//  * after downtime / a crash / a deploy every missed day (up to PAYOUT_BACKFILL_DAYS) and closed month is paid on the next start.
// Safe to call any number of times - each job and each credit is idempotent.
const prevMonthOf = (m) => { const y = Number(m.slice(0, 4)); const mo = Number(m.slice(5, 7)); return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`; };
export function catchUp(now = Date.now()) {
  const res = []; const today = utcDate(now); const month = utcMonth(now);
  const all = store.stakes(); if (!all.length) return res;
  const first = utcDate(Math.min(...all.map((s) => s.createdAt)));
  const earliest = addDays(today, -Math.max(1, config.backfillDays));
  for (let d = first > earliest ? first : earliest; d <= today; d = addDays(d, 1)) if (!store.getJob(`daily:${d}`)) res.push(runDaily(d));
  const firstMonth = utcMonth(Math.min(...all.map((s) => s.createdAt)));
  let m = prevMonthOf(month); const months = [];
  for (let k = 0; k < config.backfillMonths && m >= firstMonth; k++, m = prevMonthOf(m)) months.push(m);
  for (const mm of months.reverse()) if (!store.getJob(`monthly:${mm}`)) res.push(runMonthly(mm));
  return res;
}

// ---------- team helpers for the member panel ----------
export function levelsOf(code, g, depth = MAX_LEVELS) {
  const out = []; let cur = g.children.get(code) || [];
  for (let L = 1; L <= depth && cur.length; L++) {
    out.push({ level: L, codes: cur });
    const next = []; for (const c of cur) next.push(...(g.children.get(c) || [])); cur = next;
  }
  return out;
}
export function isInDownline(root, code) {
  let u = store.userByCode(code);
  for (let i = 0; u && i < 5000; i++) { if (u.referralCode === root) return true; u = store.userByCode(u.referredBy); }
  return false;
}