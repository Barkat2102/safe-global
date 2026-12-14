// TEST SCRIPT - checks that the project works exactly like the Safe Global PDF.
//
// How it works
//   1. It builds a known team under a sponsor code (default SGYTWFUD); every member buys a package.
//   2. It lets the REAL engine pay (purchase() = Direct Bonus, runDaily() = ROI + Level income + Rank reward,
//      runMonthly() = package CTO bonus + Star Club) and runs the real withdrawal / re-invest / principal code.
//   3. It then recalculates everything on its own, from the PDF numbers written in THIS file (not from the
//      database settings) and compares. Any difference is printed as FAIL; the exit code is 1 if anything failed.
//
// What is checked
//   1  Direct Bonus   L1 3%, L2-L5 0.5% of the stake; upline needs 200+ SFP own stake (valid count)
//   2  Daily ROI      Safe Trade 0.2%-1% per day, starts the day AFTER the stake
//   3  Level Income   15/8/5/3/2(L5-20)/4(L21-25) % of downline ROI; needs valid directs AND own stake per level
//   4  Rank & Reward  F1..F11 from self business + HI leg + all other legs; 15 SFP/day for F1 ... ; the monthly 10%
//                     new business in the other legs is compulsory
//   5  Package rules  min 100 for Safe Trade, Royal Package sold out, Premium fixed 5000
//   6  Principal      early exit deducts the income earned, no early exit after 1X, full capital after the lock
//   7  Withdrawal     min 10, 10% fee, cannot exceed the income balance;  re-invest from income = no deduction
//   8  (--monthly)    Premium CTO bonus 1%-2% per month + Star Club share (needs F4: 110,000 SFP on both sides)
//
// Team that is created (about 45 members, more with --monthly)
//   SPONSOR (own stake topped up to 20,000 SFP)
//    |- 15 directs, 200+ SFP each (valid)        -> all 25 levels can open
//    |- chain from direct 1 down to level 25     -> every level has a payer
//    |- HI 13,000 SFP and OT 6,000 SFP           -> gives the sponsor Rank F1 (12,500 on the HI leg and on the other legs)
//    |- a WEAK member (100 SFP, not valid) with a child (1,000 SFP)  -> proves "no Direct Bonus below 200 SFP"
//    |- a LATE member who bought yesterday (300 SFP)                 -> proves "ROI starts the next day"
//
// STOP THE BACKEND FIRST, then (from the backend folder):
//   node scripts/test-income-rules.js                      # sponsor SGYTWFUD
//   node scripts/test-income-rules.js --code SGXXXXXX      # another sponsor
//   node scripts/test-income-rules.js --days 4             # more days of ROI (default 3)
//   node scripts/test-income-rules.js --monthly            # ALSO test CTO bonus + Star Club (adds ~240,000 SFP of test stakes)
//   node scripts/test-income-rules.js --clean              # remove everything this script created (do this when you are done)
//   node scripts/test-income-rules.js --allow-memory       # dry run without MongoDB (nothing saved)
// If NODE_ENV=production in backend/.env the script refuses; for a TEST database run it as:
//   PowerShell:  $env:NODE_ENV="development"; node scripts/test-income-rules.js
//
// Every record carries seed: "sg-test-rules-v1", so --clean removes exactly that and puts the balances back.
// The sponsor gets a 100 SFP test withdrawal (pending) and a 50 SFP re-invest - both are removed by --clean.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../src/config/env.js';
import * as store from '../src/services/store.js';
import * as eng from '../src/services/engine.js';
import { cleanName } from '../src/utils/name.js';
import { INCOME_TYPES } from '../src/config/constants.js';
import { utcDate, utcMonth, dayStartMs, r4 } from '../src/utils/helpers.js';
import { withdraw as manualWithdraw } from '../src/controllers/member.controller.js';

if (config.isProd) { console.error('Refusing to run in production (NODE_ENV=production). See the note at the top of this file.'); process.exit(1); }

// ================================================================ PDF numbers (the "answer key")
const PDF = {
  validCount: 200,
  directPct: [3, 0.5, 0.5, 0.5, 0.5],
  roiMin: 0.2, roiMax: 1,
  levelPct: (L) => (L === 1 ? 15 : L === 2 ? 8 : L === 3 ? 5 : L === 4 ? 3 : L <= 20 ? 2 : 4),
  needDirects: [1, 2, 3, 4, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
  ranks: [['F1', 400, 12500, 12500, 15], ['F2', 1000, 25000, 25000, 25], ['F3', 2000, 55000, 55000, 50], ['F4', 3500, 110000, 110000, 105], ['F5', 5500, 250000, 250000, 250], ['F6', 12000, 500000, 500000, 450],
    ['F7', 14000, 1250000, 1250000, 1000], ['F8', 16000, 2500000, 2500000, 2000], ['F9', 18000, 5000000, 5000000, 4000], ['F10', 20000, 12500000, 12500000, 10000], ['F11', 22000, 25000000, 25000000, 25000]]
    .map(([rank, self, hi, other, reward]) => ({ rank, self, hi, other, reward })),
  monthlyOtherLegPct: 10,
  star: [{ pct: 2, ranks: ['F4', 'F5'] }, { pct: 1.5, ranks: ['F6', 'F7'] }, { pct: 1, ranks: ['F8', 'F9'] }, { pct: 0.75, ranks: ['F10'] }, { pct: 0.5, ranks: ['F11'] }],
  premiumCto: [1, 2], minWithdraw: 10, withdrawFeePct: 10,
  needSelf: [200, 400, 600, 800, 1000, 1200, 1500, 1800, 2100, 2500, 3000, 3500, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 14000, 16000, 18000, 20000],
};
const TAG = 'sg-test-rules-v1';
const PACKAGE = 'safe-trade';
const BIZ = ['active', 'matured'];

// ================================================================ options / helpers
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const CODE = String(opt('code', 'SGYTWFUD')).trim().toUpperCase();
const DAYS = Math.max(2, Math.min(30, Number(opt('days', 3)) || 3));
const DAY = 864e5; const now = Date.now();
const keep = (arr, fn) => { const k = arr.filter(fn); arr.length = 0; arr.push(...k); };
const isSeed = (x) => Boolean(x) && x.seed === TAG;
const walletFor = (k) => `0x${crypto.createHash('sha256').update(`safeglobal-rulestest|${k}`).digest('hex').slice(0, 40)}`;
const txh = () => `0x${crypto.randomBytes(32).toString('hex')}`;
const near = (a, b) => Math.abs(a - b) < 0.00011;
const die = async (msg) => { console.error(`\n[test] ${msg}`); try { await store.close(); } catch { /* ignore */ } process.exit(1); };

const FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Arjun', 'Rohan', 'Kabir', 'Ishaan', 'Rahul', 'Amit', 'Sanjay', 'Vikram', 'Manish', 'Ananya', 'Priya', 'Neha', 'Pooja', 'Sneha', 'Kavya', 'Riya', 'Meera', 'Isha', 'Divya', 'Sunita', 'Anjali', 'Subrata', 'Sourav', 'Arnab', 'Soumya', 'Moumita', 'Sayan'];
const LAST = ['Sharma', 'Verma', 'Gupta', 'Singh', 'Patel', 'Mehta', 'Joshi', 'Das', 'Ghosh', 'Mukherjee', 'Banerjee', 'Sen', 'Bose', 'Roy', 'Dutta', 'Mondal', 'Biswas', 'Saha'];
const pool = []; for (const f of FIRST) for (const l of LAST) pool.push(`${f} ${l}`);
let rng = 777; const rand = () => { rng = (rng * 1103515245 + 12345) & 0x7fffffff; return rng / 0x7fffffff; };
for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
const nextName = () => cleanName(pool.pop());

// ================================================================ connect
await store.init();
if (store.getMode() !== 'mongo' && !flag('allow-memory')) await die('MongoDB is not connected. Set MONGO_URI in backend/.env, or add --allow-memory for a dry run.');
console.log(`[test] Store: ${store.getMode() === 'mongo' ? 'MongoDB' : 'memory (dry run, nothing saved)'}   sponsor: ${CODE}`);
let sponsor = store.userByCode(CODE);
if (!sponsor) {
  const list = store.users().filter((u) => !u.isTest && !u.isRoot).map((u) => `${u.referralCode} (${u.fullName || '-'})`).join(', ') || 'none';
  await die(`Sponsor code ${CODE} not found. Nothing was changed.\n        Accounts that exist: ${list}\n        Register it first: http://localhost:5173/login?ref=SAFE-ROOT  (then use its code with --code)`);
}
if (store.getMode() === 'mongo') {
  const file = path.resolve(path.dirname(config.dataFile), `rulestest-backup-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ users: store.users(), stakes: store.stakes(), ledger: store.ledger(), deposits: store.deposits(), withdrawals: store.withdrawals(), jobs: store.jobs(), settings: store.settings() }));
  console.log(`[test] Backup written: ${path.relative(process.cwd(), file)}`);
}

// ================================================================ clean (only records tagged by this script)
function clean() {
  const L = store.ledger(); const settings = store.settings();
  const seedCodes = new Set(store.users().filter(isSeed).map((u) => u.referralCode));
  const stakeIds = new Set(store.stakes().filter((s) => isSeed(s) || seedCodes.has(s.userCode)).map((s) => s.id));
  let reversed = 0;
  for (const e of L) {
    if (seedCodes.has(e.userCode) || !(isSeed(e) || stakeIds.has(e.ref))) continue;
    const u = store.userByCode(e.userCode); if (!u) continue;
    if (e.bucket === 'income') u.incomeBalance = r4((u.incomeBalance || 0) - e.amount);
    else if (e.bucket === 'deposit') u.depositBalance = r4((u.depositBalance || 0) - e.amount);
    if (INCOME_TYPES.includes(e.type) && e.amount > 0) u.totalIncome = r4((u.totalIncome || 0) - e.amount);
    reversed++;
  }
  const removed = { users: seedCodes.size };
  removed.ledger = L.length; keep(L, (e) => !isSeed(e) && !seedCodes.has(e.userCode) && !stakeIds.has(e.ref)); removed.ledger -= L.length;
  const soldDec = {}; for (const st of store.stakes()) if (stakeIds.has(st.id)) soldDec[st.packageId] = (soldDec[st.packageId] || 0) + 1;
  removed.stakes = store.stakes().length; keep(store.stakes(), (s) => !stakeIds.has(s.id)); removed.stakes -= store.stakes().length;
  keep(store.withdrawals(), (w) => !isSeed(w));
  removed.deposits = store.deposits().length; keep(store.deposits(), (d) => !isSeed(d) && !seedCodes.has(d.userCode)); removed.deposits -= store.deposits().length;
  keep(store.users(), (u) => !isSeed(u));
  for (const p of settings.packages || []) p.sold = Math.max(0, Number(p.sold) - (soldDec[p.id] || 0));   // keeps Royal 'sold out'
  return { ...removed, reversed };
}
if (store.users().some(isSeed) || flag('clean')) {
  const r = clean(); await store.flush();
  console.log(`[test] Removed old test data: ${r.users} users, ${r.stakes} stakes, ${r.ledger} ledger rows, ${r.deposits} deposits (${r.reversed} balance changes reversed).`);
  if (flag('clean')) { await store.close(); process.exit(process.exitCode || 0); }
  await store.init(); sponsor = store.userByCode(CODE);
}

// ================================================================ build the known team
const settings = store.settings();
const pkg = settings.packages.find((p) => p.id === PACKAGE);
if (!pkg || pkg.active === false) await die('Package "Safe Trade" is not available (Admin > Packages).');
const startAt = now - DAYS * DAY;
const stamp = (from, ts) => { const L = store.ledger(); for (let i = from; i < L.length; i++) { L[i].ts = ts + (i - from) * 5; L[i].seed = TAG; } };   // seed tag => --clean can undo it
const selfBiz = (code) => store.stakes().reduce((a, s) => (s.userCode === code && BIZ.includes(s.status) ? a + s.amount : a), 0);

const expectedDirect = new Map();     // ledger key -> expected amount (calculated from the PDF)
const seedStakes = [];                // { stake, user, created }
const people = {};                    // role -> user
let seq = 0;

function buy(u, amount, at, pkgId = PACKAGE) {
  const li = store.ledger().length;
  store.addDeposit({ id: store.uid('dp'), userCode: u.referralCode, txHash: txh(), amount, status: 'confirmed', ts: at - 60000, verified: 'seed', reviewedBy: 'seed', reviewedAt: at, note: 'rules test', seed: TAG });
  const e = store.credit(u, 'deposit', amount, 'DEPOSIT', { note: 'rules test' }); if (e) e.seed = TAG;
  const s = eng.purchase(u, { packageId: pkgId, amount });
  s.createdAt = at; s.seed = TAG;
  const sp = store.settings().packages.find((p) => p.id === pkgId);
  if (s.lockEnd) { const d = new Date(at); d.setUTCMonth(d.getUTCMonth() + Number(sp.lockMonths)); s.lockEnd = d.getTime(); }
  stamp(li, at);
  // PDF: Direct Bonus to 5 uplines, only if the upline has >= 200 SFP own stake
  let up = store.userByCode(u.referredBy);
  for (let L = 1; up && L <= 5; L++, up = store.userByCode(up.referredBy)) {
    if (up.isRoot || up.blocked) continue;
    if (selfBiz(up.referralCode) < PDF.validCount) continue;
    expectedDirect.set(`direct:${s.id}:${up.referralCode}`, r4((amount * PDF.directPct[L - 1]) / 100));
  }
  seedStakes.push({ stake: s, user: u, createdAt: at });
  return s;
}
function member(role, parent, amount, at = null, pkgId = PACKAGE) {
  seq++;
  const when = at ?? startAt + seq * 60000;
  const u = store.addUser(store.newUser({ fullName: nextName(), walletAddress: walletFor(`${role}`), referralCode: store.generateCode(), referredBy: parent.referralCode }));
  u.isTest = true; u.seed = TAG; u.createdAt = when - 3600000;
  buy(u, amount, when, pkgId); people[role] = u; return u;
}

// 0. sponsor own stake -> 20,000 SFP (needed for level 25; also >= 200 for the Direct Bonus)
const topUp = 20000 - selfBiz(CODE);
if (topUp >= Math.max(Number(pkg.minAmount), 1)) { buy(sponsor, topUp, startAt); console.log(`[test] Sponsor own stake topped up by ${topUp} SFP (now ${selfBiz(CODE)}).`); }
// 1. 15 valid directs
for (let i = 1; i <= 15; i++) member(`D${i}`, sponsor, i === 1 ? 500 : 200);
// 2. chain from D1 down to level 25 (levels 2..25)
let up = people.D1;
for (let L = 2; L <= 25; L++) up = member(`C${L}`, up, 100);
// 3. weak branch: W below 200 SFP, X below W
member('W', sponsor, 100); member('X', people.W, 1000);
// 4. late buyer: bought yesterday, so ROI may only start today
member('LATE', sponsor, 300, now - DAY);
// 5. Rank F1 needs 12,500 SFP on the biggest leg (HI) and 12,500 on all the other legs together
member('HI', sponsor, 13000); member('OT', sponsor, 6000);
// 6. (--monthly) Rank F4 + Star Club need 110,000 SFP on the HI leg and on the other legs; one Premium stake for the CTO bonus
if (flag('monthly')) { member('BIG1', sponsor, 115000); member('BIG2', sponsor, 60000); member('BIG3', sponsor, 60000); member('PREM', sponsor, 5000, null, 'premium'); }

// ================================================================ let the REAL engine pay
const dates = Array.from({ length: DAYS }, (_, k) => utcDate(new Date(now - (DAYS - 1 - k) * DAY)));
{ const wanted = new Set(dates.map((d) => `daily:${d}`)); keep(store.jobs(), (j) => !wanted.has(j.key)); }
for (const d of dates) { const li = store.ledger().length; eng.runDaily(d); stamp(li, dayStartMs(d) + 60000); }
const MONTH = utcMonth(now);
if (flag('monthly')) { keep(store.jobs(), (j) => j.key !== `monthly:${MONTH}`); const li = store.ledger().length; eng.runMonthly(MONTH); stamp(li, now); keep(store.jobs(), (j) => j.key !== `monthly:${MONTH}`); }   // job record removed again, so the real month-end payout is not blocked
await store.flush();

// ================================================================ the checks
const ledger = store.ledger();
const byKey = new Map(ledger.filter((e) => e.key).map((e) => [e.key, e]));
const seedIds = new Set(seedStakes.map((x) => x.stake.id));
let pass = 0; let fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log(`  FAIL  ${msg}`); } };
const section = (t) => console.log(`\n[test] ${t}`);

// ---- 1. Direct Bonus
section('1. Direct Bonus  (L1 3%, L2-L5 0.5%, upline needs 200+ SFP own stake)');
for (const [key, amt] of expectedDirect) { const e = byKey.get(key); ok(e && near(e.amount, amt), `${key}: expected ${amt}, got ${e ? e.amount : 'nothing'}`); }
const extraDirect = ledger.filter((e) => e.type === 'DIRECT' && seedIds.has(e.ref) && !expectedDirect.has(e.key));
ok(extraDirect.length === 0, `${extraDirect.length} Direct Bonus row(s) paid that the PDF does not allow (e.g. ${extraDirect[0]?.userCode})`);
ok(!ledger.some((e) => e.type === 'DIRECT' && e.userCode === people.W.referralCode && e.ref === seedStakes.find((x) => x.user === people.X).stake.id), 'WEAK member (100 SFP) received a Direct Bonus - must not');
const x = seedStakes.find((s) => s.user === people.X).stake;
ok(near(byKey.get(`direct:${x.id}:${CODE}`)?.amount ?? -1, r4(1000 * 0.5 / 100)), 'sponsor should get 0.5% (5 SFP) from the level-2 member X');
const c6 = seedStakes.find((s) => s.user === people.C6)?.stake;
ok(!c6 || !byKey.has(`direct:${c6.id}:${CODE}`), 'level-6 member must NOT pay the sponsor a Direct Bonus');
console.log(`  ${expectedDirect.size} expected Direct Bonus payments checked.`);

// ---- 2. ROI
section('2. Daily ROI  (Safe Trade 0.2% - 1% per day, starts the day after the stake)');
const rateByDate = {};
for (const { stake, createdAt } of seedStakes) {
  const want = dates.filter((d) => utcDate(createdAt) < d);
  const rows = ledger.filter((e) => e.type === 'ROI' && e.ref === stake.id);
  const got = rows.map((e) => e.key.split(':')[2]).sort();
  ok(JSON.stringify(got) === JSON.stringify(want), `stake ${stake.id} (${stake.amount} SFP): ROI days ${JSON.stringify(got)} expected ${JSON.stringify(want)}`);
  for (const e of rows) {
    const date = e.key.split(':')[2]; const rate = (e.amount / stake.amount) * 100;
    ok(rate >= PDF.roiMin - 0.0001 && rate <= PDF.roiMax + 0.0001, `ROI rate ${rate.toFixed(4)}% on ${date} is outside 0.2% - 1%`);
    const rk = `${stake.packageId} ${date}`; rateByDate[rk] = rateByDate[rk] ?? rate; ok(Math.abs(rateByDate[rk] - rate) < 0.001, `ROI rate differs between ${stake.packageId} stakes on ${date}`);
  }
}
const late = seedStakes.find((s) => s.user === people.LATE);
ok(!ledger.some((e) => e.type === 'ROI' && e.ref === late.stake.id && e.key.endsWith(utcDate(late.createdAt))), 'LATE member got ROI on the day of purchase - must start the next day');
console.log(`  ROI checked for ${seedStakes.length} stakes over ${DAYS} days. Daily rates (Safe Trade): ${Object.entries(rateByDate).filter(([k]) => k.startsWith('safe-trade')).map(([k, r]) => `${k.slice(-5)}=${r.toFixed(2)}%`).join('  ')}`);

// ---- 3. Level Income (full recalculation)
section('3. Level Income  (% of downline ROI; needs enough valid directs AND own stake per level)');
const users = store.users(); const children = new Map(users.map((u) => [u.referralCode, []]));
users.forEach((u) => { if (u.referredBy && children.has(u.referredBy)) children.get(u.referredBy).push(u.referralCode); });
const validDirects = (code) => (children.get(code) || []).filter((c) => selfBiz(c) >= PDF.validCount).length;
const selfCache = new Map(); const sb = (c) => { if (!selfCache.has(c)) selfCache.set(c, selfBiz(c)); return selfCache.get(c); };
const expectedLevel = new Map(); let blocked = 0;
for (const e of ledger.filter((r) => r.type === 'ROI' && seedIds.has(r.ref))) {
  const date = e.key.split(':')[2]; const owner = store.userByCode(e.userCode);
  let upu = store.userByCode(owner.referredBy);
  for (let L = 1; upu && L <= 25; L++, upu = store.userByCode(upu.referredBy)) {
    if (upu.isRoot || upu.blocked) continue;
    const okSelf = sb(upu.referralCode) >= PDF.needSelf[L - 1]; const okDir = validDirects(upu.referralCode) >= PDF.needDirects[L - 1];
    if (!okSelf || !okDir) { blocked++; continue; }
    expectedLevel.set(`lvl:${e.ref}:${date}:${upu.referralCode}`, r4((e.amount * PDF.levelPct(L)) / 100));
  }
}
let missing = 0; let wrong = 0;
for (const [key, amt] of expectedLevel) { const r = byKey.get(key); if (!r) { missing++; if (missing <= 3) console.log(`  FAIL  missing level income ${key} (expected ${amt})`); } else if (!near(r.amount, amt)) { wrong++; if (wrong <= 3) console.log(`  FAIL  ${key}: expected ${amt}, got ${r.amount}`); } }
const unexpected = ledger.filter((e) => e.type === 'LEVEL' && seedIds.has(e.ref) && !expectedLevel.has(e.key));
unexpected.slice(0, 3).forEach((e) => console.log(`  FAIL  level income paid that the PDF does not allow: ${e.key} (${e.amount})`));
ok(missing === 0, `${missing} level income payment(s) missing`); ok(wrong === 0, `${wrong} level income payment(s) with a wrong amount`); ok(unexpected.length === 0, `${unexpected.length} unexpected level income payment(s)`);
console.log(`  ${expectedLevel.size} payments expected and compared, ${blocked} correctly blocked by the open-criteria / self-business rules.`);

// ---- 3b. level table for the sponsor
section(`3b. ${CODE} level table  (own stake ${sb(CODE)} SFP, valid directs ${validDirects(CODE)})`);
console.log('  Level | pay % | need directs | need self | open | members | level income');
const depth = new Map([[CODE, 0]]); const q = [CODE];
while (q.length) { const c = q.shift(); for (const k of children.get(c) || []) { depth.set(k, depth.get(c) + 1); q.push(k); } }
for (let L = 1; L <= 25; L++) {
  const open = validDirects(CODE) >= PDF.needDirects[L - 1] && sb(CODE) >= PDF.needSelf[L - 1];
  const n = [...depth.values()].filter((d) => d === L).length;
  const got = r4(ledger.filter((e) => e.type === 'LEVEL' && e.userCode === CODE && seedIds.has(e.ref) && Number((/^Level (\d+)/.exec(e.note || '') || [])[1]) === L).reduce((a, e) => a + e.amount, 0));
  console.log(`  L${String(L).padEnd(4)}| ${String(PDF.levelPct(L)).padStart(4)}% | ${String(PDF.needDirects[L - 1]).padStart(7)}      | ${String(PDF.needSelf[L - 1]).padStart(6)}    | ${open ? 'yes ' : 'NO  '} | ${String(n).padStart(4)}    | ${got}`);
  if (open && n > 0 && !(got > 0)) { fail++; console.log(`  FAIL  level ${L} is open and has members but paid nothing`); } else pass++;
}

// ---- 4. Rank & Reward (own recalculation of every member's rank)
section('4. Rank & Reward  (self + HI leg + other legs; monthly 10% new business in the other legs)');
const allStakes = store.stakes().filter((s) => BIZ.includes(s.status));
const selfByMonth = new Map();                                   // month ('' = all time) -> Map(user -> SFP)
const selfMap = (month) => { if (!selfByMonth.has(month)) { const m = new Map(); allStakes.forEach((s) => { if (!month || utcMonth(s.createdAt) === month) m.set(s.userCode, (m.get(s.userCode) || 0) + s.amount); }); selfByMonth.set(month, m); } return selfByMonth.get(month); };
const subCache = new Map();
const subtree = (code, month) => { const k = `${code}|${month}`; if (subCache.has(k)) return subCache.get(k); let t = selfMap(month).get(code) || 0; for (const c of children.get(code) || []) t += subtree(c, month); subCache.set(k, t); return t; };
function rankOf(code, month) {
  const self = selfMap('').get(code) || 0;
  const legs = (children.get(code) || []).map((c) => ({ biz: subtree(c, ''), mon: subtree(c, month) }));
  let hi = null; for (const l of legs) if (!hi || l.biz > hi.biz) hi = l;
  const hiBiz = hi ? hi.biz : 0; const other = legs.reduce((a, l) => a + l.biz, 0) - hiBiz; const otherMonth = legs.filter((l) => l !== hi).reduce((a, l) => a + l.mon, 0);
  let best = null; for (const r of PDF.ranks) if (self >= r.self && hiBiz >= r.hi && other >= r.other && (!best || r.reward >= best.reward)) best = r;
  return { best, self, hiBiz, other, otherMonth, monthlyOk: !best || otherMonth >= (best.other * PDF.monthlyOtherLegPct) / 100 };
}
const realUsers = users.filter((u) => !u.isRoot);
const expectedRank = new Map();
for (const d of dates) for (const u of realUsers) { const r = rankOf(u.referralCode, d.slice(0, 7)); if (r.best && r.monthlyOk && !u.blocked) expectedRank.set(`rank:${u.referralCode}:${d}`, r.best.reward); }
let rMissing = 0; let rWrong = 0;
for (const [key, amt] of expectedRank) { const r = byKey.get(key); if (!r) { rMissing++; if (rMissing <= 3) console.log(`  FAIL  missing rank reward ${key} (expected ${amt})`); } else if (!near(r.amount, amt)) { rWrong++; console.log(`  FAIL  ${key}: expected ${amt}, got ${r.amount}`); } }
const rExtra = ledger.filter((e) => e.type === 'RANK' && isSeed(e) && !expectedRank.has(e.key));
rExtra.slice(0, 3).forEach((e) => console.log(`  FAIL  rank reward paid that the PDF does not allow: ${e.key} (${e.amount})`));
ok(rMissing === 0, `${rMissing} rank reward(s) missing`); ok(rWrong === 0, `${rWrong} rank reward(s) with a wrong amount`); ok(rExtra.length === 0, `${rExtra.length} unexpected rank reward(s)`);
const sr = rankOf(CODE, dates[dates.length - 1].slice(0, 7));
ok(Boolean(sr.best), `sponsor reached no rank (self ${sr.self}, HI leg ${sr.hiBiz}, other legs ${sr.other}) - expected at least F1`);
console.log(`  ${CODE}: self ${sr.self}, HI leg ${sr.hiBiz}, other legs ${sr.other} -> rank ${sr.best ? sr.best.rank : '-'} (${sr.best ? sr.best.reward : 0} SFP/day), monthly 10% rule ${sr.monthlyOk ? 'met' : 'NOT met'}. ${expectedRank.size} rank payments compared.`);

// ---- 5. Monthly: package CTO + Star Club
if (flag('monthly')) {
  section(`5. CTO bonus + Star Club for ${MONTH}  (Premium CTO 1%-2% per month; Star Club % of the month's turnover shared by the rank holders)`);
  const prem = seedStakes.find((x) => x.user === people.PREM).stake;
  const cto = ledger.filter((e) => e.type === 'CTO' && seedIds.has(e.ref));
  ok(cto.length === 1 && cto[0].ref === prem.id, `expected exactly 1 CTO payment (Premium stake) - got ${cto.length}`);
  if (cto[0]) { const rate = (cto[0].amount / prem.amount) * 100; ok(rate >= PDF.premiumCto[0] - 0.0001 && rate <= PDF.premiumCto[1] + 0.0001 && Math.abs(((rate - PDF.premiumCto[0]) / 0.25) - Math.round((rate - PDF.premiumCto[0]) / 0.25)) < 0.001, `Premium CTO rate ${rate.toFixed(4)}% is not a 0.25% step between 1% and 2%`); console.log(`  Premium CTO this month: ${cto[0].amount} SFP = ${rate.toFixed(2)}% of ${prem.amount}`); }
  const turnover = store.stakes().filter((st) => utcMonth(st.createdAt) === MONTH && st.status !== 'closed').reduce((a, st) => a + st.amount, 0);
  const holders = realUsers.map((u) => ({ u, r: rankOf(u.referralCode, MONTH) })).filter((x) => x.r.best && x.r.monthlyOk && !x.u.blocked);
  let starChecked = 0;
  for (const tier of PDF.star) {
    const qual = holders.filter((x) => tier.ranks.includes(x.r.best.rank)); if (!qual.length) continue;
    const share = r4((turnover * tier.pct) / 100 / qual.length);
    for (const x of qual) { const e = byKey.get(`star:${x.u.referralCode}:${MONTH}`); ok(e && near(e.amount, share), `Star Club ${x.u.referralCode} (${x.r.best.rank}): expected ${share}, got ${e ? e.amount : 'nothing'}`); starChecked++; }
  }
  const starExtra = ledger.filter((e) => e.type === 'STAR' && isSeed(e) && !holders.some((x) => e.key === `star:${x.u.referralCode}:${MONTH}`));
  ok(starExtra.length === 0, `${starExtra.length} Star Club payment(s) to members who do not qualify`);
  ok(starChecked > 0, 'no Star Club holder found - the sponsor should be F4 (110,000 SFP on the HI leg and on the other legs)');
  console.log(`  Month turnover ${turnover} SFP, ${starChecked} Star Club payment(s) compared. (Job record is removed again; run --clean when you are done.)`);
}

// ---- 6. Package rules
section('6. Package rules  (Safe Trade min 100, Royal sold out, Premium fixed 5000)');
const tryBuy = (u, args) => { try { eng.purchase(u, args); return null; } catch (e) { return e.message || String(e); } };
const probe = people.W;
const e1 = tryBuy(probe, { packageId: 'safe-trade', amount: 99 }); ok(e1 && /Minimum/i.test(e1), `Safe Trade with 99 SFP should be refused (got: ${e1 || 'accepted'})`);
const e2 = tryBuy(probe, { packageId: 'royal', amount: 9000 }); ok(e2 && /sold out/i.test(e2), `Royal Package must be sold out (got: ${e2 || 'accepted'})`);
const e3 = tryBuy(probe, { packageId: 'premium', amount: 4000 }); ok(e3 && /Minimum|fixed/i.test(e3), `Premium with 4000 SFP should be refused (got: ${e3 || 'accepted'})`);
const e4 = tryBuy(probe, { packageId: 'premium', amount: 5001 }); ok(e4 && /Maximum|fixed/i.test(e4), `Premium with 5001 SFP should be refused (got: ${e4 || 'accepted'})`);
console.log('  4 package rules checked.');

// ---- 7. Principal withdrawal (calculated on sample stakes, nothing is saved)
section('7. Principal withdrawal  (income earned is deducted; no early exit after 1X; full capital after the lock)');
const sample = (o) => ({ id: 'sample', userCode: 'x', packageId: 'safe-trade', amount: 100, earned: 0, status: 'active', lockEnd: now + 400 * DAY, createdAt: now, ...o });
const p1 = eng.principalQuote(sample({ earned: 30 })); ok(p1.ok && near(p1.payout, 70) && near(p1.deduction, 30), `early exit with 30 earned: expected payout 70 / deduction 30, got ${JSON.stringify(p1)}`);
const p2 = eng.principalQuote(sample({ earned: 100 })); ok(p2.ok === false, '1X reached (earned = stake): early principal withdrawal must be refused');
const p3 = eng.principalQuote(sample({ earned: 100, lockEnd: now - DAY })); ok(p3.ok && near(p3.payout, 100) && p3.deduction === 0, 'after the lock period the full principal must be paid');
const p4 = eng.principalQuote(sample({ packageId: 'premium', amount: 5000, pkgSnap: undefined })); ok(p4.ok === false, 'Premium (no early exit) must be locked until the lock period ends');
console.log('  4 principal rules checked.');

// ---- 8. Withdrawal + re-invest (real code, on the sponsor account; removed by --clean)
section('8. Withdrawal & re-invest  (min 10, 10% fee, not above the balance; re-invest from income = no deduction)');
const callWithdraw = async (amount) => { const res = { body: null, json(o) { this.body = o; } }; let err = null; await manualWithdraw({ user: sponsor, body: { amount, address: /^0x[a-fA-F0-9]{40}$/.test(sponsor.walletAddress || '') ? sponsor.walletAddress : `0x${'a'.repeat(40)}` } }, res, (e) => { err = e; }); return { res: res.body, err }; };
const wli = store.ledger().length;
const w1 = await callWithdraw(PDF.minWithdraw - 1); ok(w1.err && /Minimum/i.test(w1.err.message), `withdrawal of ${PDF.minWithdraw - 1} SFP must be refused (minimum ${PDF.minWithdraw})`);
const w2 = await callWithdraw(sponsor.incomeBalance + 1000); ok(w2.err && /exceeds/i.test(w2.err.message), 'withdrawal above the income balance must be refused');
const before = sponsor.incomeBalance;
const w3 = await callWithdraw(100);
ok(!w3.err && w3.res?.withdrawal, `withdrawal of 100 SFP failed: ${w3.err?.message}`);
if (w3.res?.withdrawal) {
  const w = w3.res.withdrawal; w.seed = TAG;
  ok(near(w.fee, 100 * PDF.withdrawFeePct / 100) && near(w.net, 100 - 100 * PDF.withdrawFeePct / 100), `fee/net should be 10/90, got ${w.fee}/${w.net}`);
  ok(near(before - sponsor.incomeBalance, 100), `income balance should drop by exactly 100, dropped ${r4(before - sponsor.incomeBalance)}`);
  ok(w.status === 'pending', `withdrawal status should be pending, is ${w.status}`);
}
const b2 = sponsor.incomeBalance; const st2 = tryBuy(sponsor, { packageId: 'safe-staking', amount: 50, source: 'income' });
ok(st2 === null && near(b2 - sponsor.incomeBalance, 50), `re-invest of 50 SFP from income should cost exactly 50 (no deduction), cost ${r4(b2 - sponsor.incomeBalance)} ${st2 || ''}`);
{ const ns = store.stakes().filter((x) => x.userCode === CODE && x.source === 'income' && !x.seed); ns.forEach((x) => { x.seed = TAG; }); }
stamp(wli, Date.now());
await store.flush();
console.log('  withdrawal limits, 10% fee, balance check and no-deduction re-invest checked.');

// ---- summary
const tot = {}; ledger.filter((e) => e.userCode === CODE && (seedIds.has(e.ref) || isSeed(e))).forEach((e) => { tot[e.type] = r4((tot[e.type] || 0) + e.amount); });
console.log(`\n[test] ${CODE} income from this test:`, JSON.stringify(Object.fromEntries(['ROI', 'DIRECT', 'LEVEL', 'RANK', 'CTO', 'STAR'].map((t) => [t, tot[t] || 0]))));
console.log(fail ? `[test] RESULT: ${fail} CHECK(S) FAILED, ${pass} passed - the project does NOT match the PDF in the lines marked FAIL.` : `[test] RESULT: ALL ${pass} CHECKS PASSED - the project matches the PDF.`);
console.log(`[test] See it in the app: log in as ${CODE} (Overview / Team / Income history / Withdraw). Undo everything: node scripts/test-income-rules.js --code ${CODE} --clean`);
await store.close();
process.exit(fail ? 1 : (process.exitCode || 0));