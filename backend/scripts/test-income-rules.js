// TEST SCRIPT - checks that the project pays ROI, Direct Bonus and Level Income exactly like the Safe Global PDF.
//
// How it works
//   1. It builds a small, known team under a sponsor code (default SGMMFKCL), every member buys "Safe Trade".
//   2. It lets the REAL engine pay (purchase() for the Direct Bonus, runDaily() for ROI + Level income).
//   3. It then recalculates everything on its own, from the PDF numbers written in THIS file (not from the
//      database settings), and compares the two. Any difference is printed as FAIL.
//
// PDF rules used for the recalculation
//   Direct Bonus : L1 3%, L2..L5 0.5% of the new stake, one time. Upline needs >= 200 SFP own stake ("valid count").
//   Daily ROI    : Safe Trade 0.2% .. 1% per day, starts the day AFTER the stake is made.
//   Level Income : % of each downline member's daily ROI: L1 15%, L2 8%, L3 5%, L4 3%, L5-20 2%, L21-25 4%.
//                  Level N pays only if the upline has enough valid directs (200+ SFP each):
//                  L1:1 L2:2 L3:3 L4:4 L5:5 L6-7:6 L8-9:7 L10-11:8 L12-13:9 L14-15:10 L16-17:11 L18-19:12 L20-21:13 L22-23:14 L24-25:15
//                  AND enough own stake: 200 400 600 800 1000 1200 1500 1800 2100 2500 3000 3500 4000 5000 6000 7000 8000 9000 10000 11000 12000 14000 16000 18000 20000
//
// Team that is created (about 42 members)
//   SPONSOR (own stake topped up to 20,000 SFP)
//    |- 15 directs, 200+ SFP each (valid)        -> all 25 levels can open
//    |- chain from direct 1 down to level 25     -> every level has a payer
//    |- a WEAK member (100 SFP, not valid) with a child (1,000 SFP)  -> proves "no Direct Bonus below 200 SFP"
//    |- a LATE member who bought yesterday (300 SFP)                 -> proves "ROI starts the next day"
//
// STOP THE BACKEND FIRST, then (from the backend folder):
//   node scripts/test-income-rules.js                      # sponsor SGMMFKCL
//   node scripts/test-income-rules.js --code SGXXXXXX      # another sponsor
//   node scripts/test-income-rules.js --days 4             # more days of ROI (default 3)
//   node scripts/test-income-rules.js --clean              # remove everything this script created
//   node scripts/test-income-rules.js --allow-memory       # dry run without MongoDB (nothing saved)
// If NODE_ENV=production in backend/.env the script refuses; for a TEST database run it as:
//   PowerShell:  $env:NODE_ENV="development"; node scripts/test-income-rules.js
//
// Every record carries seed: "sg-test-rules-v1", so --clean removes exactly that and puts the sponsor's balances back.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../src/config/env.js';
import * as store from '../src/services/store.js';
import * as eng from '../src/services/engine.js';
import { cleanName } from '../src/utils/name.js';
import { INCOME_TYPES } from '../src/config/constants.js';
import { utcDate, dayStartMs, r4 } from '../src/utils/helpers.js';

if (config.isProd) { console.error('Refusing to run in production (NODE_ENV=production). See the note at the top of this file.'); process.exit(1); }

// ================================================================ PDF numbers (the "answer key")
const PDF = {
  validCount: 200,
  directPct: [3, 0.5, 0.5, 0.5, 0.5],
  roiMin: 0.2, roiMax: 1,
  levelPct: (L) => (L === 1 ? 15 : L === 2 ? 8 : L === 3 ? 5 : L === 4 ? 3 : L <= 20 ? 2 : 4),
  needDirects: [1, 2, 3, 4, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
  needSelf: [200, 400, 600, 800, 1000, 1200, 1500, 1800, 2100, 2500, 3000, 3500, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 14000, 16000, 18000, 20000],
};
const TAG = 'sg-test-rules-v1';
const PACKAGE = 'safe-trade';
const BIZ = ['active', 'matured'];

// ================================================================ options / helpers
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const CODE = String(opt('code', 'SGMMFKCL')).trim().toUpperCase();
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
  removed.stakes = store.stakes().length; keep(store.stakes(), (s) => !stakeIds.has(s.id)); removed.stakes -= store.stakes().length;
  removed.deposits = store.deposits().length; keep(store.deposits(), (d) => !isSeed(d) && !seedCodes.has(d.userCode)); removed.deposits -= store.deposits().length;
  keep(store.users(), (u) => !isSeed(u));
  for (const p of settings.packages || []) p.sold = store.stakes().filter((s) => s.packageId === p.id).length;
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
const stamp = (from, ts) => { const L = store.ledger(); for (let i = from; i < L.length; i++) L[i].ts = ts + (i - from) * 5; };
const selfBiz = (code) => store.stakes().reduce((a, s) => (s.userCode === code && BIZ.includes(s.status) ? a + s.amount : a), 0);

const expectedDirect = new Map();     // ledger key -> expected amount (calculated from the PDF)
const seedStakes = [];                // { stake, user, created }
const people = {};                    // role -> user
let seq = 0;

function buy(u, amount, at) {
  const li = store.ledger().length;
  store.addDeposit({ id: store.uid('dp'), userCode: u.referralCode, txHash: txh(), amount, status: 'confirmed', ts: at - 60000, verified: 'seed', reviewedBy: 'seed', reviewedAt: at, note: 'rules test', seed: TAG });
  const e = store.credit(u, 'deposit', amount, 'DEPOSIT', { note: 'rules test' }); if (e) e.seed = TAG;
  const s = eng.purchase(u, { packageId: PACKAGE, amount });
  s.createdAt = at; s.seed = TAG;
  if (s.lockEnd) { const d = new Date(at); d.setUTCMonth(d.getUTCMonth() + Number(pkg.lockMonths)); s.lockEnd = d.getTime(); }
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
function member(role, parent, amount, at = null) {
  seq++;
  const when = at ?? startAt + seq * 60000;
  const u = store.addUser(store.newUser({ fullName: nextName(), walletAddress: walletFor(`${role}`), referralCode: store.generateCode(), referredBy: parent.referralCode }));
  u.isTest = true; u.seed = TAG; u.createdAt = when - 3600000;
  buy(u, amount, when); people[role] = u; return u;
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

// ================================================================ let the REAL engine pay
const dates = Array.from({ length: DAYS }, (_, k) => utcDate(new Date(now - (DAYS - 1 - k) * DAY)));
{ const wanted = new Set(dates.map((d) => `daily:${d}`)); keep(store.jobs(), (j) => !wanted.has(j.key)); }
for (const d of dates) { const li = store.ledger().length; eng.runDaily(d); stamp(li, dayStartMs(d) + 60000); }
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
    rateByDate[date] = rateByDate[date] ?? rate; ok(Math.abs(rateByDate[date] - rate) < 0.001, `ROI rate differs between stakes on ${date}`);
  }
}
const late = seedStakes.find((s) => s.user === people.LATE);
ok(!ledger.some((e) => e.type === 'ROI' && e.ref === late.stake.id && e.key.endsWith(utcDate(late.createdAt))), 'LATE member got ROI on the day of purchase - must start the next day');
console.log(`  ROI checked for ${seedStakes.length} stakes over ${DAYS} days. Daily rates: ${Object.entries(rateByDate).map(([d, r]) => `${d.slice(5)}=${r.toFixed(2)}%`).join('  ')}`);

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

// ---- 4. level table for the sponsor
section(`4. ${CODE} level table  (own stake ${sb(CODE)} SFP, valid directs ${validDirects(CODE)})`);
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

// ---- summary
const tot = {}; ledger.filter((e) => e.userCode === CODE && (seedIds.has(e.ref) || isSeed(e))).forEach((e) => { tot[e.type] = r4((tot[e.type] || 0) + e.amount); });
console.log(`\n[test] ${CODE} income from this test:`, JSON.stringify(Object.fromEntries(['ROI', 'DIRECT', 'LEVEL'].map((t) => [t, tot[t] || 0]))));
console.log(fail ? `[test] RESULT: ${fail} CHECK(S) FAILED, ${pass} passed - the project does NOT match the PDF in the lines marked FAIL.` : `[test] RESULT: ALL ${pass} CHECKS PASSED - ROI, Direct Bonus and Level Income match the PDF.`);
console.log(`[test] See it in the app: log in as ${CODE} (Overview / Team / Income history). Undo: node scripts/test-income-rules.js --code ${CODE} --clean`);
await store.close();
process.exit(fail ? 1 : (process.exitCode || 0));