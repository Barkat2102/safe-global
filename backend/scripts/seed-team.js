// DEV ONLY: builds a test downline (up to 25 levels) under an existing referral code, saved to MongoDB.
//
// Stop the backend first (it keeps its own copy of the data in memory and would overwrite this).
//
//   node scripts/seed-team.js --code SG-0172C2876EBF
//   node scripts/seed-team.js --code SG-0172C2876EBF --directs 10 --per-direct 5 --depth 25 --amount 100 --direct-amount 200 --target-stake 200 --run-daily 3
//   node scripts/seed-team.js --code SG-0172C2876EBF --clean      # removes everything this script created
//
// Shape of the tree:
//   target
//    |- Direct 1..N            (level 1, each stakes --direct-amount, default 200 = "valid" direct)
//    |    |- M members each    (level 2, each stakes --amount, default 100)
//    |- Direct 1 also gets a single chain (spine) down to level --depth (default 25), each stakes --amount
//
import fs from 'node:fs';
import crypto from 'node:crypto';
const { config } = await import('../src/config/env.js');
const store = await import('../src/services/store.js');
const eng = await import('../src/services/engine.js');
const { utcDate, r4 } = await import('../src/utils/helpers.js');

if (config.isProd) { console.error('Refusing to run in production.'); process.exit(1); }

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const num = (n, d) => Number(opt(n, d));

const CODE = String(opt('code', '')).trim().toUpperCase();
const DIRECTS = num('directs', 10);
const PER_DIRECT = num('per-direct', 5);
const DEPTH = Math.min(25, num('depth', 25));
const AMOUNT = num('amount', 100);
const DIRECT_AMOUNT = num('direct-amount', 200);
const TARGET_STAKE = num('target-stake', 0);
const PACKAGE = opt('package', 'safe-staking');
const DAYS = num('run-daily', 0);
const DAY = 864e5;

if (!CODE) { console.error('Usage: node scripts/seed-team.js --code <REFERRAL_CODE> [options]  (see header of this file)'); process.exit(1); }

await store.init();
console.log(`[seed] Saving to: ${store.getMode() === 'mongo' ? 'MongoDB' : 'JSON file'}`);
const target = store.userByCode(CODE);
if (!target) { console.error(`Referral code ${CODE} not found in the database.`); await store.close(); process.exit(1); }

if (flag('clean')) {
  const users = store.users(); const stakes = store.stakes(); const ledger = store.ledger();
  const keep = (arr, fn) => { const k = arr.filter(fn); arr.length = 0; arr.push(...k); };
  // accounts that were used as the leader by seed-full.js --code: undo everything the demo added to them
  for (const u of users.filter((x) => x._demoSince)) {
    keep(ledger, (e) => !(e.userCode === u.referralCode && e.ts >= u._demoSince));
    keep(stakes, (x) => !(x.userCode === u.referralCode && x.demo));
    for (const [k, v] of Object.entries(u._demoBefore || {})) { if (v === null) delete u[k]; else u[k] = v; }
    u.isRoot = u._wasRoot; if (u._addedFullName) delete u.fullName;
    delete u._demoBefore; delete u._demoSince; delete u._wasRoot; delete u._addedFullName;
  }
  const testCodes = new Set(users.filter((u) => u.isTest).map((u) => u.referralCode));
  const testStakeIds = new Set(stakes.filter((s) => testCodes.has(s.userCode)).map((s) => s.id));
  // reverse bonuses that real users earned from test stakes
  for (const e of ledger) {
    if (testCodes.has(e.userCode) || !testStakeIds.has(e.ref)) continue;
    const u = store.userByCode(e.userCode); if (!u) continue;
    if (e.bucket === 'income') u.incomeBalance = r4(u.incomeBalance - e.amount);
    if (['ROI', 'DIRECT', 'LEVEL', 'RANK', 'CTO', 'STAR'].includes(e.type)) u.totalIncome = r4(u.totalIncome - e.amount);
  }
  keep(ledger, (e) => !testCodes.has(e.userCode) && !testStakeIds.has(e.ref));
  keep(stakes, (s) => !testStakeIds.has(s.id));
  keep(users, (u) => !u.isTest);
  const pkg = store.settings().packages.find((p) => p.id === PACKAGE); if (pkg) pkg.sold = stakes.filter((s) => s.packageId === PACKAGE).length;
  await store.flush();
  console.log(`Removed ${testCodes.size} test users and ${testStakeIds.size} stakes.`);
  await store.close();
  process.exit(0);
}

// backup of the local JSON copy before changing anything (only if it exists)
if (fs.existsSync(config.dataFile)) fs.copyFileSync(config.dataFile, `${config.dataFile}.bak-${Date.now()}`);

let n = 0; const created = []; const t0 = Date.now();
const backdate = DAYS > 0 ? DAYS * DAY : 0;
function member(name, sponsor, amount, level, wallet = null) {
  n++;
  const u = store.addUser(store.newUser({ fullName: name, walletAddress: wallet || `0x${crypto.randomBytes(20).toString('hex')}`, referralCode: store.generateCode(), referredBy: sponsor.referralCode }));
  u.isTest = true; u.createdAt = t0 - backdate - 1000 * (1000 - n);
  store.credit(u, 'deposit', amount, 'DEPOSIT', { note: 'test seed' });
  const s = eng.purchase(u, { packageId: PACKAGE, amount }); s.createdAt = t0 - backdate;
  created.push({ level, code: u.referralCode, sponsor: sponsor.referralCode, amount, name }); return u;
}

// Root accounts (isRoot) never earn direct / level / rank income in the engine, so under a root account we
// create a normal test leader and build the team below that leader instead.
let top = target;
if (target.isRoot) {
  const LEADER_WALLET = `0x${'0'.repeat(36)}ab01`;
  top = store.userByWallet(LEADER_WALLET) || member('Test Leader', target, Math.max(TARGET_STAKE, 200), 0, LEADER_WALLET);
  console.log(`${CODE} is a ROOT account (earns no income by design). Team is built under a normal test leader:\n  leader code: ${top.referralCode}   dev-login wallet: ${LEADER_WALLET}`);
} else if (TARGET_STAKE > 0 && eng.selfBizOf(target.referralCode) < TARGET_STAKE) {
  const add = TARGET_STAKE - eng.selfBizOf(target.referralCode);
  store.credit(target, 'deposit', add, 'DEPOSIT', { note: 'test seed top-up' });
  const s = eng.purchase(target, { packageId: PACKAGE, amount: add }); s.createdAt = t0 - backdate;
  console.log(`Target staked +${add} SFP (self business now ${eng.selfBizOf(target.referralCode)}).`);
}

const directs = [];
for (let i = 1; i <= DIRECTS; i++) directs.push(member(`Test Direct ${i}`, top, DIRECT_AMOUNT, 1));
directs.forEach((d, i) => { for (let j = 1; j <= PER_DIRECT; j++) member(`Test D${i + 1}-M${j}`, d, AMOUNT, 2); });
let up = directs[0];
for (let L = 2; L <= DEPTH; L++) up = member(`Test Chain L${L}`, up, AMOUNT, L);   // spine to level DEPTH

{ const jobs = store.jobs(); for (let i = jobs.length - 1; i >= 0; i--) { const k = String(jobs[i].key); if (Array.from({ length: DAYS }, (_, d) => `daily:${utcDate(new Date(Date.now() - d * DAY))}`).includes(k)) jobs.splice(i, 1); } }
for (let i = DAYS; i >= 1; i--) eng.runDaily(utcDate(new Date(Date.now() - (i - 1) * DAY)));
await store.flush();

const byLevel = {}; created.forEach((c) => { byLevel[c.level] = (byLevel[c.level] || 0) + 1; });
console.log(`Created ${created.length} test members under ${top.referralCode}. Members per level (relative to ${CODE}):`);
console.log(Object.entries(byLevel).map(([l, c]) => `L${l}:${c}`).join('  '));
console.log(`Deepest level reached: ${DEPTH}. Test members are flagged isTest; undo with --clean.`);

await store.close();