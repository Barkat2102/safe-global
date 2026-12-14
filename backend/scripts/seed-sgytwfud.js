// DEV / TEST ONLY - builds a full test team under the referral code SGYTWFUD and saves it to MongoDB.
// (login link: http://localhost:5173/login?ref=SGYTWFUD)
//
// Everything follows the Safe Global PDF and runs through the REAL engine, so the numbers are real:
//   * SGYTWFUD (root)  -> 15 direct referrals (each a "valid" 200+ SFP ID => all 25 levels unlock)
//   * Direct Sponsor Bonus : 5 levels (3% / 0.5% x4)           - paid on every stake
//   * Daily ROI            : 0.2% - 1% per day on every stake  (Safe Staking / Trade / Bond / Royal / Premium)
//   * Level Bonus          : 25 levels deep (15/8/5/3/2/4 %)   + Level Open Criteria (1..15 directs)
//   * Self ID business     : 200 .. 20000 SFP table
//   * Rank & Rewards       : sponsor reaches --rank (default F4) and gets the daily reward; F1..F11 demo accounts
//   * CTO bonus + Star Club: Royal 1-3 %, Premium 1-2 % monthly; 1..5 star pools
//   * Deposits / Withdrawals / ledger history
//
// STOP THE BACKEND FIRST, then from the backend folder:
//   node scripts/seed-sgytwfud.js --force            # build (NODE_ENV=production in .env => --force is required)
//   node scripts/seed-sgytwfud.js --force --rank F6  # reach rank F6 instead of F4 (F1..F11)
//   node scripts/seed-sgytwfud.js --force --members 8 --days 7
//   node scripts/seed-sgytwfud.js --force --no-ladder
//   node scripts/seed-sgytwfud.js --force --clean    # remove everything this script created
//
// Every record carries  seed: "sg-seed-sgytwfud"  so --clean removes exactly that (it never touches data of
// seed-sg62wpem.js). A JSON backup of the database is written to backend/data/ before anything changes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import 'dotenv/config';          // load backend/.env first, so the NODE_ENV check below sees the real value

// backend/.env has NODE_ENV=production, which the project guard refuses. This script is test-only, so it needs --force.
const FORCE = process.argv.includes('--force');
if (process.env.NODE_ENV === 'production') {
  if (!FORCE) {
    console.error('[seed] NODE_ENV=production -> refusing. This writes FAKE test data (balances, deposits, stakes).\n       Only run it on a test/dev database, then add --force:  node scripts/seed-sgytwfud.js --force');
    process.exit(1);
  }
  process.env.NODE_ENV = 'development';
}
const { config } = await import('../src/config/env.js');
const store = await import('../src/services/store.js');
const eng = await import('../src/services/engine.js');
const { collections } = await import('../src/models/index.js');
const { INCOME_TYPES } = await import('../src/config/constants.js');
const { utcDate, utcMonth, dayStartMs, r4 } = await import('../src/utils/helpers.js');

// ---------------------------------------------------------------- options
const TAG = 'sg-seed-sgytwfud';
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const CODE = String(opt('code', 'SGYTWFUD')).trim().toUpperCase();
const RANK = String(opt('rank', 'F4')).trim().toUpperCase();
const MEMBERS = Math.max(0, Math.min(30, Number(opt('members', 5)) || 0));
const DAYS = Math.max(1, Math.min(30, Number(opt('days', 5)) || 5));
const LADDER = !flag('no-ladder');
const ONLY_CLEAN = flag('clean');
const ALLOW_JSON = flag('allow-json') || process.env.USE_MEMORY_STORE === 'true';          // only for testing without MongoDB
const DAY = 864e5;
const now = Date.now();
const isSeed = (x) => Boolean(x) && x.seed === TAG;
const keep = (arr, fn) => { const k = arr.filter(fn); arr.length = 0; arr.push(...k); };
const walletFor = (key) => `0x${crypto.createHash('sha256').update(`safeglobal-seed|${TAG}|${key}`).digest('hex').slice(0, 40)}`;
const txh = () => `0x${crypto.randomBytes(32).toString('hex')}`;
const die = async (msg) => { console.error(`\n[seed] ${msg}`); try { await store.close(); } catch { /* ignore */ } process.exit(1); };

// ---------------------------------------------------------------- connect
await store.init();
if (store.getMode() !== 'mongo' && !ALLOW_JSON) await die('MongoDB is not connected. Set MONGO_URI (and USE_JSON_STORE=false) in backend/.env.');
console.log(`[seed] Saving to: ${store.getMode() === 'mongo' ? 'MongoDB' : 'JSON file (test mode)'}`);

let sponsor = store.userByCode(CODE);
if (!sponsor) {
  const list = store.users().filter((u) => !u.isTest && !u.isRoot).map((u) => `${u.referralCode} (${u.fullName || '-'})`).join(', ') || 'none';
  await die(`Referral code ${CODE} was not found in the database. Nothing was changed.\n        Accounts that exist: ${list}\n        Register ${CODE} in the app first (or pass --code <your code>).`);
}

// ---------------------------------------------------------------- backup
{
  const file = path.resolve(path.dirname(config.dataFile), `seed-backup-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ users: store.users(), stakes: store.stakes(), ledger: store.ledger(), deposits: store.deposits(), withdrawals: store.withdrawals(), jobs: store.jobs(), settings: store.settings() }));
  console.log(`[seed] Backup written: ${path.relative(process.cwd(), file)}`);
}

// ---------------------------------------------------------------- clean (removes only records tagged by this script)
function clean() {
  const L = store.ledger(); const settings = store.settings();
  const seedCodes = new Set(store.users().filter(isSeed).map((u) => u.referralCode));
  let reversed = 0;
  // 1. take back every credit/debit this script gave to accounts that stay (sponsor, the sponsor's upline ...)
  for (const e of L) {
    if (!isSeed(e) || seedCodes.has(e.userCode)) continue;
    const u = store.userByCode(e.userCode); if (!u) continue;
    if (e.bucket === 'income') u.incomeBalance = r4((u.incomeBalance || 0) - e.amount);
    else if (e.bucket === 'deposit') u.depositBalance = r4((u.depositBalance || 0) - e.amount);
    if (INCOME_TYPES.includes(e.type) && e.amount > 0) u.totalIncome = r4((u.totalIncome || 0) - e.amount);
    reversed++;
  }
  for (const w of store.withdrawals()) {
    if (!isSeed(w) || w.status !== 'paid' || seedCodes.has(w.userCode)) continue;
    const u = store.userByCode(w.userCode); if (u) u.totalWithdrawn = r4(Math.max(0, (u.totalWithdrawn || 0) - w.net));
  }
  // 2. put the sponsor back the way it was and fix the package "sold" counters
  for (const u of store.users().filter((x) => x._seedBefore && x._seedBefore.tag === TAG)) {
    const b = u._seedBefore;
    if (b.rank === null) delete u.rank; else u.rank = b.rank;
    u.isRoot = b.isRoot; if (b.noName) delete u.fullName;
    for (const [id, n] of Object.entries(b.sold || {})) { const p = settings.packages.find((x) => x.id === id); if (p) p.sold = Math.max(0, Number(p.sold) - n); }
    delete u._seedBefore;
  }
  // 3. delete the records
  const removed = { users: seedCodes.size };
  keep(store.users(), (u) => !isSeed(u));
  removed.ledger = L.length; keep(L, (e) => !isSeed(e) && !seedCodes.has(e.userCode)); removed.ledger -= L.length;
  removed.stakes = store.stakes().length; keep(store.stakes(), (s) => !isSeed(s) && !seedCodes.has(s.userCode)); removed.stakes -= store.stakes().length;
  removed.deposits = store.deposits().length; keep(store.deposits(), (d) => !isSeed(d) && !seedCodes.has(d.userCode)); removed.deposits -= store.deposits().length;
  removed.withdrawals = store.withdrawals().length; keep(store.withdrawals(), (w) => !isSeed(w) && !seedCodes.has(w.userCode)); removed.withdrawals -= store.withdrawals().length;
  removed.jobs = store.jobs().length; keep(store.jobs(), (j) => !isSeed(j)); removed.jobs -= store.jobs().length;
  return { ...removed, reversed };
}
const hasOldSeed = () => store.users().some((u) => isSeed(u) || (u._seedBefore && u._seedBefore.tag === TAG));

async function cleanAndReload() {
  const r = clean();
  await store.flush();
  // flush() retries in the background if MongoDB fails, so confirm the data is really gone before going on
  if (store.getMode() === 'mongo') {
    const left = await collections.users.countDocuments({ seed: TAG }) + await collections.ledger.countDocuments({ seed: TAG });
    if (left) await die('Old seed data could not be removed from MongoDB (save failed). Check your connection and run again.');
  }
  await store.init();      // reload from the database so the engine's idempotency keys are rebuilt
  return r;
}

if (hasOldSeed() || ONLY_CLEAN) {
  const r = await cleanAndReload();
  console.log(`[seed] Removed old seed data: ${r.users} users, ${r.stakes} stakes, ${r.ledger} ledger rows, ${r.deposits} deposits, ${r.withdrawals} withdrawals, ${r.jobs} jobs (${r.reversed} balance changes reversed).`);
  if (ONLY_CLEAN) { await store.close(); process.exit(process.exitCode || 0); }
}
sponsor = store.userByCode(CODE);

// ---------------------------------------------------------------- build
const settings = store.settings(); const pkgs = settings.packages;
const rankDef = settings.ranks.find((r) => r.rank === RANK);
if (!rankDef) await die(`Unknown rank "${RANK}". Use one of: ${settings.ranks.map((r) => r.rank).join(', ')}`);
const root = store.userByCode('SAFE-ROOT');
const month = utcMonth(new Date(now));
const dates = Array.from({ length: DAYS }, (_, k) => utcDate(new Date(now - (DAYS - 1 - k) * DAY)));   // oldest .. today

// drop old job records for the dates we are about to pay (a job runs once per date; credits stay idempotent by key)
{ const wanted = new Set([...dates.map((d) => `daily:${d}`), `monthly:${month}`]); keep(store.jobs(), (j) => !wanted.has(j.key)); }

const start = { users: store.users().length, stakes: store.stakes().length, ledger: store.ledger().length, deposits: store.deposits().length, withdrawals: store.withdrawals().length, jobs: store.jobs().length };
const soldBefore = Object.fromEntries(pkgs.map((p) => [p.id, Number(p.sold) || 0]));
const accounts = [];

sponsor._seedBefore = { tag: TAG, rank: sponsor.rank ?? null, isRoot: Boolean(sponsor.isRoot), noName: !sponsor.fullName, sold: {} };
sponsor.isRoot = false;
if (!sponsor.fullName) sponsor.fullName = sponsor.name || 'Sponsor SGYTWFUD';
for (const k of ['depositBalance', 'incomeBalance', 'totalIncome', 'totalWithdrawn']) if (typeof sponsor[k] !== 'number') sponsor[k] = 0;

// give every ledger row created since `from` a realistic timestamp
const stamp = (from, ts) => { const L = store.ledger(); for (let i = from; i < L.length; i++) L[i].ts = ts + (i - from) * 5; };
function fund(u, amount, at) {
  store.addDeposit({ id: store.uid('dp'), userCode: u.referralCode, txHash: txh(), amount, status: 'confirmed', ts: at - 60000, verified: 'seed', reviewedBy: 'seed', reviewedAt: at, note: 'seed deposit' });
  store.credit(u, 'deposit', amount, 'DEPOSIT', { note: 'seed deposit' });
}
function buy(u, packageId, amount, at) {
  const p = pkgs.find((x) => x.id === packageId);
  if (!p || p.active === false) { console.log(`[seed] skip ${packageId} (not available)`); return null; }
  const origSold = p.sold; const forced = eng.slotsLeft(p) === 0;
  if (forced) p.sold = Number(p.slots) - 1;                 // Royal shows "Sold Out" in the PDF - open one slot for this test purchase
  const li = store.ledger().length;
  const s = eng.purchase(u, { packageId, amount });
  if (forced) p.sold = origSold;                            // ...and put the counter back (Royal stays sold out for real users)
  const shift = s.createdAt - at; s.createdAt = at; if (s.lockEnd) s.lockEnd -= shift;
  stamp(li, at);
  return s;
}
function addMember({ name, sponsorUser, amount, pkg = 'safe-staking', key, ageDays = DAYS, offset = 0 }) {
  const at = now - ageDays * DAY - offset * 1000;
  const u = store.addUser(store.newUser({ fullName: name, walletAddress: walletFor(key), referralCode: store.generateCode(), referredBy: sponsorUser.referralCode }));
  u.isTest = true; u.seed = TAG; u.createdAt = at - 3600000;
  const li = store.ledger().length; fund(u, amount, at); stamp(li, at - 30000);
  buy(u, pkg, amount, at);
  accounts.push({ name, code: u.referralCode, wallet: u.walletAddress, sponsor: sponsorUser.referralCode, note: key });
  return u;
}
// "Volume" stakes: big team business (needed for ranks) that is already matured, so it does not pay ROI/level income.
function addVolumeUser({ name, parent, key, stakes }) {
  const u = store.addUser(store.newUser({ fullName: name, walletAddress: walletFor(key), referralCode: store.generateCode(), referredBy: parent.referralCode }));
  u.isTest = true; u.seed = TAG; u.createdAt = now - 36 * DAY;
  const p = pkgs.find((x) => x.id === 'safe-staking');
  for (const { amount, createdAt } of stakes) {
    if (!(amount > 0)) continue;
    store.addStake({ id: store.uid('st'), userCode: u.referralCode, packageId: p.id, amount: r4(amount), createdAt, status: 'matured', earned: 0, source: 'deposit', lockEnd: createdAt + 1,
      pkgSnap: { id: p.id, name: p.name, roiMin: p.roiMin, roiMax: p.roiMax, ctoMin: p.ctoMin, ctoMax: p.ctoMax, earlyExit: p.earlyExit }, volume: true });
  }
  accounts.push({ name, code: u.referralCode, wallet: u.walletAddress, sponsor: parent.referralCode, note: 'team volume (matured stakes)' });
  return u;
}
const OLD = now - 35 * DAY;          // previous month: counts as team business, but not as "this month" business
const boostOf = (r) => Math.ceil(r.other * 0.12);   // > 10% monthly new business in the other leg (rank rule)

// ---- 1. the sponsor: one stake in every package (Packages / My Stakes pages) + enough self business for all 25 levels
const needSelf = Math.max(20000, rankDef.self);
const fixed = [['safe-trade', 500], ['safe-bond', 300], ['royal', 9000], ['premium', 5000]];
const fixedSum = fixed.reduce((a, [id, a2]) => a + (pkgs.find((p) => p.id === id && p.active !== false) ? a2 : 0), 0);
const stakingAmt = Math.max(1000, needSelf - eng.selfBizOf(sponsor.referralCode) - fixedSum);
{
  const at = now - DAYS * DAY - 120000;
  for (const [id, amt] of [['safe-staking', stakingAmt], ...fixed]) {
    const li = store.ledger().length; fund(sponsor, amt, at); stamp(li, at - 30000); buy(sponsor, id, amt, at);
  }
}

// ---- 2. 15 direct referrals, each with its own members, + a 25-level chain under Direct 01
const cycle = ['safe-staking', 'safe-trade', 'safe-bond'];
const directs = []; let n = 0;
for (let i = 1; i <= 15; i++) directs.push(addMember({ name: `Direct ${String(i).padStart(2, '0')}`, sponsorUser: sponsor, amount: 1000, pkg: cycle[(i - 1) % 3], key: `direct-${i}`, offset: ++n }));
directs.forEach((d, i) => { for (let j = 1; j <= MEMBERS; j++) addMember({ name: `D${String(i + 1).padStart(2, '0')} Member ${j}`, sponsorUser: d, amount: 500, key: `d${i + 1}-m${j}`, offset: ++n }); });
let up = directs[0]; for (let L = 2; L <= 25; L++) up = addMember({ name: `Chain L${L}`, sponsorUser: up, amount: 500, key: `chain-${L}`, offset: ++n });

// ---- 3. rank volume for the sponsor (big business in two different legs)
{
  const g = eng.buildGraph(); const st = eng.legStats(sponsor.referralCode, g);
  const hiDirect = store.userByCode(st.hiCode) || directs[0];
  const otherDirect = directs.find((d) => d.referralCode !== hiDirect.referralCode);
  const needHi = Math.max(0, rankDef.hi - st.hi); const needOther = Math.max(0, rankDef.other - st.other);
  if (needHi > 0) addVolumeUser({ name: `Volume Leg A (${RANK})`, parent: hiDirect, key: `vol-a-${RANK}`, stakes: [{ amount: needHi + 1, createdAt: OLD }, { amount: boostOf(rankDef), createdAt: now - 60000 }] });   // both legs get this month's business, so the 10% rule holds whichever leg ends up as the strong one
  addVolumeUser({ name: `Volume Leg B (${RANK})`, parent: otherDirect, key: `vol-b-${RANK}`, stakes: [{ amount: needOther + 1, createdAt: OLD }, { amount: boostOf(rankDef), createdAt: now - 60000 }] });
}

// ---- 4. rank ladder F1..F11: one demo account per rank (they sit under the genesis root, outside the sponsor's team)
if (LADDER) {
  for (const r of settings.ranks) {
    const owner = addMember({ name: `Rank ${r.rank} Demo`, sponsorUser: root, amount: Math.max(1, r.self), key: `ladder-${r.rank}`, offset: ++n });
    owner._ladder = true;
    for (const side of ['A', 'B']) addVolumeUser({ name: `${r.rank} Leg ${side}`, parent: owner, key: `ladder-${r.rank}-${side}`, stakes: [{ amount: side === 'A' ? r.hi : r.other, createdAt: OLD }, { amount: boostOf(r), createdAt: now - 60000 }] });
  }
}

// ---- 5. payouts: daily ROI / Level / Rank for every date, then this month's CTO + Star Club
for (const date of dates) {
  const li = store.ledger().length;
  eng.runDaily(date);
  stamp(li, dayStartMs(date) + 60000);
}
const monthly = eng.runMonthly(month);

// ---- 6. deposits + withdrawals history for the sponsor (Wallet tab)
const t = settings.terms; const feePct = Number(t.withdrawFeePct) || 0;
store.addDeposit({ id: store.uid('dp'), userCode: sponsor.referralCode, txHash: txh(), amount: 250, status: 'pending', ts: now - 2 * 3600000, verified: 'manual', note: 'seed - waiting for admin approval' });
store.addDeposit({ id: store.uid('dp'), userCode: sponsor.referralCode, txHash: txh(), amount: 75, status: 'rejected', ts: now - DAY, verified: 'manual', reviewedBy: 'seed', reviewedAt: now - DAY + 3600000, note: 'seed - tx hash not found' });
function withdraw(amount, status, ageMs) {
  if (sponsor.incomeBalance < amount) return false;
  const fee = r4((amount * feePct) / 100); const net = r4(amount - fee); const ts = now - ageMs; const li = store.ledger().length;
  const w = store.addWithdrawal({ id: store.uid('wd'), userCode: sponsor.referralCode, amount, fee, net, address: sponsor.walletAddress, status, ts });
  store.credit(sponsor, 'income', -amount, 'WITHDRAW', { note: `Withdrawal request (${feePct}% fee)`, ref: w.id });
  if (status === 'paid') { Object.assign(w, { txHash: txh(), reviewedBy: 'seed', reviewedAt: ts + 3600000 }); sponsor.totalWithdrawn = r4((sponsor.totalWithdrawn || 0) + net); }
  if (status === 'rejected') { Object.assign(w, { reviewedBy: 'seed', reviewedAt: ts + 3600000, note: 'seed - rejected' }); store.credit(sponsor, 'income', amount, 'WITHDRAW_REFUND', { note: 'Withdrawal rejected - refunded', ref: w.id, key: `wdr:${w.id}` }); }
  stamp(li, ts); return true;
}
withdraw(100, 'paid', 2 * DAY); withdraw(30, 'rejected', DAY); withdraw(50, 'pending', 3600000);

// ---- 7. tag everything this run created (so --clean can remove exactly this) and record the package counters
for (const x of store.users().slice(start.users)) x.seed = TAG;
for (const x of store.stakes().slice(start.stakes)) x.seed = TAG;
for (const x of store.ledger().slice(start.ledger)) x.seed = TAG;
for (const x of store.deposits().slice(start.deposits)) x.seed = TAG;
for (const x of store.withdrawals().slice(start.withdrawals)) x.seed = TAG;
for (const x of store.jobs().slice(start.jobs)) x.seed = TAG;
for (const p of pkgs) { const d = (Number(p.sold) || 0) - soldBefore[p.id]; if (d) sponsor._seedBefore.sold[p.id] = d; }

// ---------------------------------------------------------------- save to MongoDB
await store.close();
if (process.exitCode) { console.error('\n[seed] FAILED - the data was NOT saved to MongoDB. See the error above.'); process.exit(1); }

// ---------------------------------------------------------------- report (computed from the in-memory state that was just saved)
const g = eng.buildGraph(); const ev = eng.evalRank(sponsor.referralCode, g); const st = ev.stats;
const tot = Object.fromEntries(INCOME_TYPES.map((k) => [k, 0]));
for (const e of store.ledger()) if (e.userCode === sponsor.referralCode && INCOME_TYPES.includes(e.type) && e.amount > 0) tot[e.type] = r4(tot[e.type] + e.amount);
const ladder = store.users().filter((u) => u._ladder).map((u) => ({ name: u.fullName, code: u.referralCode, wallet: u.walletAddress, rank: u.rank }));
const out = path.resolve(path.dirname(config.dataFile), 'seed-sgytwfud-accounts.json');
fs.writeFileSync(out, JSON.stringify({ sponsor: { code: sponsor.referralCode, wallet: sponsor.walletAddress }, ladder, accounts }, null, 2));

console.log('\n==================== SEED DONE ====================');
console.log(`Sponsor ${sponsor.referralCode}  wallet ${sponsor.walletAddress}`);
console.log(`  directs: ${st.directs}  valid directs: ${st.validDirects}  unlocked levels: ${eng.unlockedLevels(st.validDirects)}/25  team size: ${st.teamCount}`);
console.log(`  self business: ${st.self}  hi leg: ${st.hi}  other legs: ${st.other}`);
console.log(`  rank: ${ev.rank} (target ${RANK})  monthly 10% rule: ${ev.monthlyOk ? 'OK' : 'NOT met'}`);
console.log(`  income by type: ${JSON.stringify(tot)}`);
console.log(`  balances: deposit ${sponsor.depositBalance}  income ${sponsor.incomeBalance}  total income ${sponsor.totalIncome}  withdrawn ${sponsor.totalWithdrawn}`);
console.log(`  monthly job ${month}: CTO ${monthly.cto} (${monthly.ctoStakes} stakes)  Star Club ${monthly.star} (${monthly.starUsers} members)  turnover ${monthly.turnover}`);
if (ev.rank !== RANK) console.log(`  NOTE: sponsor ended at ${ev.rank}, not ${RANK} - other business in the existing database changed the legs.`);
if (ladder.length) { console.log('\nRank ladder accounts (log in with "Sign in without wallet" and the wallet):'); for (const l of ladder) console.log(`  ${String(l.rank).padEnd(4)} ${l.code}  ${l.wallet}  ${l.name}`); }
console.log(`\nAll account codes + wallets saved in: ${path.relative(process.cwd(), out)}`);

// confirm it is really in the database
if (store.getMode() === 'mongo') {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  const counts = {}; for (const [name, M] of Object.entries(collections)) counts[name] = await M.countDocuments();
  const seeded = await collections.users.countDocuments({ seed: TAG });
  await mongoose.disconnect();
  console.log(`\nMongoDB now holds -> ${Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(' | ')}   (seed users: ${seeded})`);
}
console.log(`\nNext: start the backend + client, open  http://localhost:5173/login  and sign in as ${sponsor.referralCode}'s wallet.\nRemove it all again with:  node scripts/seed-sgytwfud.js --force --clean`);