// DEV ONLY - ONE command for the full demo, saved to MongoDB.
//   1. removes any old test / demo data (from seed-full.js or seed-team.js)
//   2. builds a complete demo team so EVERY dashboard section has data:
//      Direct bonus, Staking ROI, Level income (25 levels), Rank reward, CTO bonus, Star Club,
//      packages bought (all 5), deposits, a pending + a paid withdrawal, team tree, ledger history.
//   3. saves everything to MongoDB (MONGO_URI in backend/.env)
//
// STOP THE BACKEND FIRST, then:
//   node scripts/seed-all.js                      # demo under a new "Test Leader"
//   node scripts/seed-all.js --code SGXXXXXX      # demo under YOUR own account (your normal login shows it)
//   node scripts/seed-all.js --clean              # only remove the demo data
//
// Test Leader login: Sign in without wallet -> 0x000000000000000000000000000000000000ab01
import fs from 'node:fs';
import crypto from 'node:crypto';
import crypto from 'node:crypto';
const { config } = await import('../src/config/env.js');
const store = await import('../src/services/store.js');
const eng = await import('../src/services/engine.js');
const { utcDate, utcMonth, r4 } = await import('../src/utils/helpers.js');
if (config.isProd) { console.error('Refusing to run in production.'); process.exit(1); }

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? String(argv[i + 1] || '').trim().toUpperCase() : ''; };
const CODE = opt('code');
const ONLY_CLEAN = argv.includes('--clean');
const LEADER_WALLET = `0x${'0'.repeat(36)}ab01`;
const DAY = 864e5; const now = Date.now();

await store.init();
if (store.getMode() !== 'mongo') { console.error('MongoDB is not connected. Set MONGO_URI and USE_JSON_STORE=false in backend/.env.'); await store.close(); process.exit(1); }
console.log('[seed] Connected to MongoDB');


// check the --code account BEFORE changing anything, so nothing is removed or saved when it is wrong
if (CODE && !store.userByCode(CODE)) {
  const real = store.users().filter((u) => !u.isTest && !u.isRoot);
  console.error(`Referral code ${CODE} not found in MongoDB. Nothing was changed.`);
  console.error(`Accounts in MongoDB: ${real.map((u) => `${u.referralCode} (${u.fullName || u.name || '-'})`).join(', ') || 'none'}`);
  console.error('If your account is missing, restore it first:  node scripts/restore-json.js');
  await store.close(); process.exit(1);
}
const backup = `${config.dataFile}.bak-${Date.now()}`;
if (fs.existsSync(config.dataFile)) { fs.copyFileSync(config.dataFile, backup); console.log(`[seed] Backup: ${backup.split(/[\\/]/).pop()}`); }

// ---------- 1. clean old demo data ----------
function clean() {
  const users = store.users(); const stakes = store.stakes(); const ledger = store.ledger();
  const keep = (arr, fn) => { const k = arr.filter(fn); arr.length = 0; arr.push(...k); };
  for (const u of users.filter((x) => x._demoSince)) {
    keep(ledger, (e) => !(e.userCode === u.referralCode && e.ts >= u._demoSince));
    keep(stakes, (x) => !(x.userCode === u.referralCode && x.demo));
    keep(store.deposits(), (x) => !(x.userCode === u.referralCode && x.demo));
    keep(store.withdrawals(), (x) => !(x.userCode === u.referralCode && x.demo));
    for (const [k, v] of Object.entries(u._demoBefore || {})) { if (v === null) delete u[k]; else u[k] = v; }
    u.isRoot = u._wasRoot; if (u._addedFullName) delete u.fullName;
    delete u._demoBefore; delete u._demoSince; delete u._wasRoot; delete u._addedFullName;
  }
  const testCodes = new Set(users.filter((u) => u.isTest).map((u) => u.referralCode));
  const testStakeIds = new Set(stakes.filter((s) => testCodes.has(s.userCode)).map((s) => s.id));
  for (const e of ledger) {
    if (testCodes.has(e.userCode) || !testStakeIds.has(e.ref)) continue;
    const u = store.userByCode(e.userCode); if (!u) continue;
    if (e.bucket === 'income') u.incomeBalance = r4(u.incomeBalance - e.amount);
    if (['ROI', 'DIRECT', 'LEVEL', 'RANK', 'CTO', 'STAR'].includes(e.type)) u.totalIncome = r4(u.totalIncome - e.amount);
  }
  keep(ledger, (e) => !testCodes.has(e.userCode) && !testStakeIds.has(e.ref));
  keep(stakes, (s) => !testStakeIds.has(s.id));
  keep(store.deposits(), (d) => !testCodes.has(d.userCode));
  keep(store.withdrawals(), (w) => !testCodes.has(w.userCode));
  keep(users, (u) => !u.isTest);
  for (const p of store.settings().packages || []) p.sold = stakes.filter((s) => s.packageId === p.id).length;
  return testCodes.size;
}
const removed = clean();
console.log(`[seed] Removed ${removed} old test members.`);
if (ONLY_CLEAN) { await store.close(); process.exit(); }

// ---------- 2. build the demo ----------
const backdate = Math.min(3, new Date().getUTCDate() - 1) * DAY;   // stay inside the current month (monthly rule)
let n = 0;
const txh = () => `0x${crypto.randomBytes(32).toString('hex')}`;
function deposit(u, amount, demo = false) {
  store.addDeposit({ id: store.uid('dp'), userCode: u.referralCode, txHash: txh(), amount, status: 'confirmed', ts: now - backdate - 60000, verified: 'demo', reviewedBy: 'seed', reviewedAt: now - backdate, note: 'demo seed', ...(demo ? { demo: true } : {}) });
  store.credit(u, 'deposit', amount, 'DEPOSIT', { note: 'demo seed' });
}
function buy(u, pkg, amount, demo = false) {
  const s = eng.purchase(u, { packageId: pkg, amount }); s.createdAt = now - backdate; if (demo) s.demo = true; return s;
}
function member(name, sponsor, amount, pkg = 'safe-staking', wallet = null) {
  n++;
  const u = store.addUser(store.newUser({ fullName: name, walletAddress: wallet || `0x${crypto.randomBytes(20).toString('hex')}`, referralCode: store.generateCode(), referredBy: sponsor.referralCode }));
  u.isTest = true; u.createdAt = now - backdate - 1000 * (10000 - n);
  deposit(u, amount); buy(u, pkg, amount); return u;
}

const root = store.userByCode('SAFE-ROOT');
let leader; const own = Boolean(CODE);
if (own) {
  leader = store.userByCode(CODE);
  if (!leader) { console.error(`Referral code ${CODE} not found in the database.`); await store.close(); process.exit(1); }
  leader._demoBefore = { depositBalance: leader.depositBalance ?? null, incomeBalance: leader.incomeBalance ?? null, totalIncome: leader.totalIncome ?? null, rank: leader.rank ?? null };
  leader._demoSince = now - backdate - 120000; leader._wasRoot = Boolean(leader.isRoot); leader._addedFullName = !leader.fullName;
  leader.isRoot = false;
  if (!leader.fullName) leader.fullName = leader.name || 'Member';
  for (const k of ['depositBalance', 'incomeBalance', 'totalIncome']) if (typeof leader[k] !== 'number') leader[k] = 0;
  const topUp = 20000 - eng.selfBizOf(leader.referralCode);
  if (topUp > 0) { deposit(leader, topUp, true); buy(leader, 'safe-staking', topUp, true); }
} else {
  leader = member('Test Leader', root, 20000, 'safe-staking', LEADER_WALLET);
}

// every package once on the leader, so the Packages / My stakes pages show all of them
const extra = [['safe-trade', 500], ['safe-bond', 300], ['royal', 9000], ['premium', 5000]];
for (const [pkg, amt] of extra) {
  const p = store.settings().packages.find((x) => x.id === pkg);
  if (!p || p.active === false || eng.slotsLeft?.(p) === 0 || (Number(p.slots) > 0 && Number(p.sold) >= Number(p.slots))) { console.log(`[seed] skip ${pkg} (not available / sold out)`); continue; }
  const a = p.type === 'fixed' ? Number(p.minAmount) : Math.max(amt, Number(p.minAmount));
  deposit(leader, a, own); buy(leader, pkg, a, own);
}

// team: 15 directs x 10 members, a 25-level chain, and two big legs for rank / star club
const directs = [];
const pkgCycle = ['safe-staking', 'safe-trade', 'safe-bond'];
for (let i = 1; i <= 15; i++) directs.push(member(`Direct ${i}`, leader, 1000, pkgCycle[i % 3]));
directs.forEach((d, i) => { for (let j = 1; j <= 10; j++) member(`D${i + 1} Member ${j}`, d, 1000); });
let up = directs[0]; for (let L = 2; L <= 25; L++) up = member(`Chain L${L}`, up, 1000);
member('Whale A (leg 1)', directs[0], 120000);
member('Whale B (leg 2)', directs[1], 120000);

// payouts: 3 days of daily jobs + this month's monthly job
const days = 3;
const month = utcMonth(new Date(now));
const dates = Array.from({ length: days }, (_, k) => utcDate(new Date(now - k * DAY)));
const jobKeys = new Set([...dates.map((d) => `daily:${d}`), `monthly:${month}`]);
const jobs = store.jobs(); for (let i = jobs.length - 1; i >= 0; i--) if (jobKeys.has(jobs[i].key)) jobs.splice(i, 1);
for (let i = days; i >= 1; i--) eng.runDaily(utcDate(new Date(now - (i - 1) * DAY)));
const monthly = eng.runMonthly(month);

// withdrawals history: one paid, one pending (taken from the leader's income)
const wd = (amount, status) => {
  if (leader.incomeBalance < amount) return;
  const fee = r4(amount * Number(store.settings().terms?.withdrawFeePct || 0) / 100);
  store.credit(leader, 'income', -amount, 'WITHDRAW', { note: 'demo seed' });
  store.addWithdrawal({ id: store.uid('wd'), userCode: leader.referralCode, amount, fee, net: r4(amount - fee), address: leader.walletAddress, status, ts: now - (status === 'paid' ? DAY : 3600000), txHash: status === 'paid' ? txh() : null, reviewedBy: status === 'paid' ? 'seed' : undefined, reviewedAt: status === 'paid' ? now - DAY / 2 : undefined, note: 'demo seed', ...(own ? { demo: true } : {}) });
  if (status === 'paid') leader.totalWithdrawn = r4((leader.totalWithdrawn || 0) + r4(amount - fee));
};
wd(100, 'paid'); wd(50, 'pending');

// ---------- 3. save to MongoDB ----------
await store.close();
if (process.exitCode) { console.error('Demo was NOT saved to MongoDB - see the error above.'); process.exit(1); }

const tot = {}; store.ledger().filter((e) => e.userCode === leader.referralCode).forEach((e) => { tot[e.type] = r4((tot[e.type] || 0) + e.amount); });
console.log(own ? `Created ${n} demo members under YOUR account ${leader.referralCode}.` : `Created ${n} demo members. Leader code: ${leader.referralCode}   wallet: ${LEADER_WALLET}`);
console.log(`Leader rank: ${leader.rank}`);
console.log('Leader income by type:', JSON.stringify(Object.fromEntries(['ROI', 'DIRECT', 'LEVEL', 'RANK', 'CTO', 'STAR'].map((t) => [t, tot[t] || 0]))));
console.log('Monthly job:', JSON.stringify({ cto: monthly.cto, star: monthly.star, starUsers: monthly.starUsers }));
console.log(own ? `\nNext: npm run dev, then log in normally - ${CODE} shows the whole team and every income.` : '\nNext: npm run dev, log out, then "Sign in without wallet" with the wallet above.');