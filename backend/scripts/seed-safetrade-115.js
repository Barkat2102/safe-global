// DEV / TEST ONLY - creates 115 members under referral code SG62WPEM, and EVERY member buys the "Safe Trade" package.
// Saved to MongoDB. Uses the real engine (same logic as the app / Safe Global PDF), so these are real numbers:
//   * Safe Trade purchase  : flexible package, min 100 SFP, 0.2%-1% ROI per day, 18 month lock (from Admin > Packages)
//   * Direct Sponsor Bonus : 3% / 0.5% x4 to 5 uplines (upline needs >= 200 SFP self stake = "valid count")
//   * Daily ROI            : on every active Safe Trade stake
//   * Level Bonus          : 15% / 8% / 5% / 3% / 2% / 4% of the team's ROI, up to 25 levels
//   * Level Open Criteria  : 15 valid directs under SG62WPEM unlock all 25 levels
//
// Rules from the PDF that this script keeps (they are read from the database settings, i.e. Admin > Plans & Rates):
//   * Level Open Criteria : level N pays only if the upline has enough VALID directs (200+ SFP each):
//                           L1:1  L2:2  L3:3  L4:4  L5:5  L6-7:6  L8-9:7  L10-11:8  L12-13:9  L14-15:10  L16-17:11  L18-19:12  L20-21:13  L22-23:14  L24-25:15
//   * Self ID Business    : level N also needs the upline's own stake >= 200,400,600,800,1000,1200,1500,1800,2100,2500,3000,3500,4000,
//                           5000,6000,7000,8000,9000,10000,11000,12000,14000,16000,18000,20000 (levels 1..25)
//   * Direct Bonus        : 3% / 0.5% / 0.5% / 0.5% / 0.5% of every new stake to 5 uplines (upline needs >= 200 SFP own stake)
//   So SG62WPEM gets: 15 valid directs and 20,000 SFP of its own Safe Trade stake (topped up by this script) => ALL 25 levels open,
//   and a chain of members goes down to level 25 so every level really pays. The report at the end checks each rule.
//
// Team shape (115 members):
//   SG62WPEM  (own Safe Trade stake topped up to 20,000 SFP)
//    |- 15 direct members (level 1, each stakes 200+ = valid)   -> unlocks all 25 levels
//    |- a chain from direct 1 down to level 25 (24 members)       -> every level 1..25 has a member
//    |- the rest placed under random earlier members              -> a natural tree
// Names are real-looking (letters only, accepted by the app's name rule). Same names / same tree on every run.
//
// STOP THE BACKEND FIRST (it keeps its own copy of the data in memory and would overwrite this), then:
//
//   cd backend
//   node scripts/seed-safetrade-115.js                  # build (an older run of this script is removed first)
//   node scripts/seed-safetrade-115.js --days 5         # days of daily ROI history (default 3)
//   node scripts/seed-safetrade-115.js --count 115      # total members (default 115)
//   node scripts/seed-safetrade-115.js --code SG62WPEM  # another sponsor code
//   node scripts/seed-safetrade-115.js --sponsor-self 0 # do NOT top up the sponsor's own stake (default tops up to 20000)
//   node scripts/seed-safetrade-115.js --clean          # remove everything this script created
//   node scripts/seed-safetrade-115.js --allow-memory   # dry run without MongoDB (nothing is saved)
//
// Every record carries  seed: "sg-safetrade-v1"  so --clean removes exactly that (balances it paid to SG62WPEM are reversed).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../src/config/env.js';
import * as store from '../src/services/store.js';
import * as eng from '../src/services/engine.js';
import { cleanName } from '../src/utils/name.js';
import { INCOME_TYPES } from '../src/config/constants.js';
import { utcDate, dayStartMs, r4 } from '../src/utils/helpers.js';

if (config.isProd) { console.error('Refusing to run in production.'); process.exit(1); }

// ---------------------------------------------------------------- options
const TAG = 'sg-safetrade-v1';
const PACKAGE = 'safe-trade';
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const CODE = String(opt('code', 'SG62WPEM')).trim().toUpperCase();
const COUNT = Math.max(1, Math.min(500, Number(opt('count', 115)) || 115));
const DAYS = Math.max(0, Math.min(30, Number(opt('days', 3)) || 0));
const DIRECTS = Math.min(15, COUNT);                 // 15 valid directs unlock all 25 levels
const SPONSOR_SELF = Math.max(0, Number(opt('sponsor-self', 20000)) || 0);
const ONLY_CLEAN = flag('clean');
const ALLOW_MEMORY = flag('allow-memory');
const DAY = 864e5; const now = Date.now();

const keep = (arr, fn) => { const k = arr.filter(fn); arr.length = 0; arr.push(...k); };
const isSeed = (x) => Boolean(x) && x.seed === TAG;
const walletFor = (key) => `0x${crypto.createHash('sha256').update(`safeglobal-safetrade|${key}`).digest('hex').slice(0, 40)}`;
const txh = () => `0x${crypto.randomBytes(32).toString('hex')}`;
const die = async (msg) => { console.error(`\n[seed] ${msg}`); try { await store.close(); } catch { /* ignore */ } process.exit(1); };

// deterministic random (same tree / names / amounts every run)
let rng = 20260611; const rand = () => { rng = (rng * 1103515245 + 12345) & 0x7fffffff; return rng / 0x7fffffff; };

// ---------------------------------------------------------------- names
const FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Arjun', 'Rohan', 'Kabir', 'Ishaan', 'Rahul', 'Amit', 'Sanjay', 'Vikram', 'Manish', 'Suresh', 'Deepak', 'Nikhil', 'Karan',
  'Ananya', 'Priya', 'Neha', 'Pooja', 'Sneha', 'Kavya', 'Riya', 'Meera', 'Isha', 'Divya', 'Sunita', 'Anjali', 'Swati', 'Nisha', 'Tanvi', 'Shreya',
  'Subrata', 'Debashish', 'Sourav', 'Arnab', 'Tapas', 'Soumya', 'Rima', 'Moumita', 'Puja', 'Sayan', 'Abhijit', 'Biswajit', 'Koushik', 'Rupa', 'Mitali', 'Payel'];
const LAST = ['Sharma', 'Verma', 'Gupta', 'Singh', 'Patel', 'Mehta', 'Joshi', 'Reddy', 'Nair', 'Iyer', 'Das', 'Ghosh', 'Mukherjee', 'Banerjee', 'Chatterjee', 'Sen',
  'Bose', 'Roy', 'Dutta', 'Mondal', 'Biswas', 'Saha', 'Pal', 'Khan', 'Ansari', 'Yadav', 'Mishra', 'Tiwari', 'Kapoor', 'Malhotra', 'Bhatt', 'Chopra'];
const pool = [];
for (const f of FIRST) for (const l of LAST) pool.push(`${f} ${l}`);
for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
const nextName = () => cleanName(pool.pop());

// ---------------------------------------------------------------- connect
await store.init();
if (store.getMode() !== 'mongo' && !ALLOW_MEMORY) await die('MongoDB is not connected. Set MONGO_URI (and USE_JSON_STORE=false) in backend/.env, or add --allow-memory for a dry run.');
console.log(`[seed] Saving to: ${store.getMode() === 'mongo' ? 'MongoDB' : 'memory (dry run, nothing is saved)'}`);

let sponsor = store.userByCode(CODE);
if (!sponsor) {
  const list = store.users().filter((u) => !u.isTest && !u.isRoot).map((u) => `${u.referralCode} (${u.fullName || '-'})`).join(', ') || 'none';
  await die(`Referral code ${CODE} was not found. Nothing was changed.\n        Accounts that exist: ${list}\n        Register ${CODE} in the app first (http://localhost:5173/login?ref=${CODE}), or pass --code <your code>.`);
}

// ---------------------------------------------------------------- backup
if (store.getMode() === 'mongo') {
  const file = path.resolve(path.dirname(config.dataFile), `safetrade-backup-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ users: store.users(), stakes: store.stakes(), ledger: store.ledger(), deposits: store.deposits(), withdrawals: store.withdrawals(), jobs: store.jobs(), settings: store.settings() }));
  console.log(`[seed] Backup written: ${path.relative(process.cwd(), file)}`);
}

// ---------------------------------------------------------------- clean (only records tagged by this script)
function clean() {
  const L = store.ledger(); const settings = store.settings();
  const seedCodes = new Set(store.users().filter(isSeed).map((u) => u.referralCode));
  const stakeIds = new Set(store.stakes().filter((s) => isSeed(s) || seedCodes.has(s.userCode)).map((s) => s.id));
  let reversed = 0;
  // take back what the seed paid to accounts that stay (SG62WPEM and its upline)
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
if (store.users().some(isSeed) || ONLY_CLEAN) {
  const r = clean();
  await store.flush();
  console.log(`[seed] Removed old Safe Trade seed: ${r.users} users, ${r.stakes} stakes, ${r.ledger} ledger rows, ${r.deposits} deposits (${r.reversed} balance changes reversed).`);
  if (ONLY_CLEAN) { await store.close(); process.exit(process.exitCode || 0); }
  await store.init();                         // reload so the engine's idempotency keys are rebuilt
  sponsor = store.userByCode(CODE);
}

// ---------------------------------------------------------------- build
const settings = store.settings();
const pkg = settings.packages.find((p) => p.id === PACKAGE);
if (!pkg || pkg.active === false) await die('Package "Safe Trade" is not available (Admin > Packages).');
const minAmt = Math.max(Number(pkg.minAmount), Number(settings.terms.minDeposit));
const validCount = Number(settings.terms.validCount || 200);
const MAXL = 25;

const startAt = now - DAYS * DAY;
const members = []; const accounts = [];
const depthMap = new Map([[CODE, 0]]);
// deposit + Safe Trade purchase, backdated; every record carries the seed tag so --clean can undo it
// give every ledger row created since index `from` a realistic time (so the dashboard shows the right days, not "all today")
const stamp = (from, ts) => { const L = store.ledger(); for (let i = from; i < L.length; i++) L[i].ts = ts + (i - from) * 5; };
function fundAndBuy(u, amount, at) {
  const li = store.ledger().length;
  store.addDeposit({ id: store.uid('dp'), userCode: u.referralCode, txHash: txh(), amount, status: 'confirmed', ts: at - 60000, verified: 'seed', reviewedBy: 'seed', reviewedAt: at, note: 'safe trade seed', seed: TAG });
  const e = store.credit(u, 'deposit', amount, 'DEPOSIT', { note: 'safe trade seed' }); if (e) e.seed = TAG;
  const s = eng.purchase(u, { packageId: PACKAGE, amount });   // Safe Trade for everyone
  s.createdAt = at; s.seed = TAG;
  if (s.lockEnd) { const d = new Date(at); d.setUTCMonth(d.getUTCMonth() + Number(pkg.lockMonths)); s.lockEnd = d.getTime(); }
  stamp(li, at);
  return s;
}
function addMember(parent, amount) {
  const i = members.length + 1;
  const at = startAt + i * 60000;                              // one minute apart, oldest first
  const u = store.addUser(store.newUser({ fullName: nextName(), walletAddress: walletFor(`m${i}`), referralCode: store.generateCode(), referredBy: parent.referralCode }));
  u.isTest = true; u.seed = TAG; u.createdAt = at - 3600000;
  fundAndBuy(u, amount, at);
  depthMap.set(u.referralCode, (depthMap.get(parent.referralCode) || 0) + 1);
  members.push({ u, parent, amount });
  accounts.push({ name: u.fullName, code: u.referralCode, sponsor: parent.referralCode, amount });
  return u;
}
const amountFor = (valid) => { const base = valid ? Math.max(validCount, minAmt) : minAmt; return base + Math.floor(rand() * 9) * 50; };   // directs 200..600, others 100..500

// 0. Self ID Business: the sponsor needs 20,000 SFP of its own stake for Level 25 (and >= 200 for the Direct Bonus).
//    Done FIRST, so the sponsor is already valid when the members buy (Direct Bonus is paid at purchase time).
if (SPONSOR_SELF > 0) {
  const need = SPONSOR_SELF - eng.selfBizOf(CODE);
  if (need >= minAmt) { fundAndBuy(sponsor, need, startAt); console.log(`[seed] ${CODE} own Safe Trade stake topped up by ${need} SFP (self business now ${eng.selfBizOf(CODE)}).`); }
}

// 1. Level Open Criteria: 15 valid directs (each >= 200 SFP) unlock all 25 levels
for (let i = 0; i < DIRECTS; i++) addMember(sponsor, amountFor(true));
// 2. a chain from direct 1 down to level 25, so every level 1..25 has a member
let up = members[0].u;
for (let L = 2; L <= MAXL && members.length < COUNT; L++) up = addMember(up, amountFor(false));
// 3. everyone else under random earlier members (never deeper than level 25)
while (members.length < COUNT) {
  const open = members.filter((m) => depthMap.get(m.u.referralCode) < MAXL);
  addMember(open[Math.floor(rand() * open.length)].u, amountFor(false));
}

// payouts: daily ROI + level income for the last DAYS days (a job runs once per date, so drop old job records for those dates first)
const dates = Array.from({ length: DAYS }, (_, k) => utcDate(new Date(now - (DAYS - 1 - k) * DAY)));
{ const wanted = new Set(dates.map((d) => `daily:${d}`)); keep(store.jobs(), (j) => !wanted.has(j.key)); }
for (const d of dates) { const li = store.ledger().length; eng.runDaily(d); stamp(li, dayStartMs(d) + 60000); }   // each day's payout is dated on its own day
await store.flush();

// ---------------------------------------------------------------- rule check (reads the same tables the engine uses)
const rv = (arr, L, f) => (arr.find((x) => L >= x.from && L <= x.to) || {})[f] || 0;
const selfReq = (L) => settings.selfBusiness.find((x) => x.level === L)?.amount ?? 0;
const sponsorSelf = eng.selfBizOf(CODE);
const validDirects = members.filter((m) => m.parent.referralCode === CODE && eng.selfBizOf(m.u.referralCode) >= validCount).length;
const stakeIds = new Set(store.stakes().filter(isSeed).map((s) => s.id));
const myLedger = store.ledger().filter((e) => e.userCode === CODE);
const levelPaid = {}; const levelNo = (e) => Number((/^Level (\d+) income/.exec(e.note || '') || [])[1]);
myLedger.filter((e) => e.type === 'LEVEL' && stakeIds.has(e.ref)).forEach((e) => { const L = levelNo(e); levelPaid[L] = r4((levelPaid[L] || 0) + e.amount); });
const perLevel = {}; members.forEach((m) => { const d = depthMap.get(m.u.referralCode); perLevel[d] = (perLevel[d] || 0) + 1; });

console.log(`\n[check] ${CODE}: own stake ${sponsorSelf} SFP, valid directs ${validDirects}/15`);
console.log('[check] Level | need directs | need self | open? | members | level income');
let problems = 0;
for (let L = 1; L <= MAXL; L++) {
  const needD = rv(settings.levelOpen, L, 'directs'); const needS = selfReq(L);
  const open = validDirects >= needD && sponsorSelf >= needS;
  const paid = levelPaid[L] || 0;
  const bad = (paid > 0 && !open) || (DAYS > 0 && open && (perLevel[L] || 0) > 0 && paid === 0);
  if (bad) problems++;
  console.log(`[check]  L${String(L).padEnd(3)}| ${String(needD).padStart(5)}        | ${String(needS).padStart(6)}    | ${open ? 'yes' : 'NO '}   | ${String(perLevel[L] || 0).padStart(4)}    | ${paid}${bad ? '   <-- unexpected' : ''}`);
}
// Direct Bonus: 3%, 0.5% x4 on every stake of the first 5 levels (sponsor needs >= 200 own stake)
let expDirect = 0;
if (sponsorSelf >= validCount) for (const m of members) { const L = depthMap.get(m.u.referralCode); if (L >= 1 && L <= 5) expDirect += (m.amount * rv(settings.directBonus.map((d) => ({ from: d.level, to: d.level, pct: d.pct })), L, 'pct')) / 100; }
const gotDirect = r4(myLedger.filter((e) => e.type === 'DIRECT' && stakeIds.has(e.ref)).reduce((a, e) => a + e.amount, 0));
expDirect = r4(expDirect);
if (Math.abs(expDirect - gotDirect) > 0.01) problems++;
console.log(`[check] Direct Bonus (3% + 0.5% x4): expected ${expDirect}, paid ${gotDirect} ${Math.abs(expDirect - gotDirect) <= 0.01 ? 'OK' : '<-- MISMATCH'}`);
console.log(problems ? `[check] ${problems} rule check(s) failed - see lines marked above.` : '[check] All rule checks passed.');

// ---------------------------------------------------------------- report
const tot = {}; myLedger.forEach((e) => { tot[e.type] = r4((tot[e.type] || 0) + e.amount); });
const volume = members.reduce((a, m) => a + m.amount, 0);
console.log(`\n[seed] Created ${members.length} members under ${CODE}, all with Safe Trade. Total staked by members: ${volume} SFP.`);
console.log('[seed] Members per level:', Object.entries(perLevel).map(([l, c]) => `L${l}:${c}`).join('  '));
console.log('[seed] Sample names:', accounts.slice(0, 5).map((a) => a.name).join(', '));
console.log('[seed] Safe Trade packages sold now:', settings.packages.find((p) => p.id === PACKAGE).sold);
console.log(`[seed] ${CODE} income (all sources):`, JSON.stringify(Object.fromEntries(INCOME_TYPES.map((t) => [t, tot[t] || 0]))));
if (sponsorSelf < validCount) console.log(`[seed] Note: ${CODE} has only ${sponsorSelf} SFP of its own stake (needs ${validCount}) - it earns no direct / level income. Run without --sponsor-self 0.`);
console.log('[seed] Undo with:  node scripts/seed-safetrade-115.js --clean');
await store.close();