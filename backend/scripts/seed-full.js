// DEV ONLY - one command that builds a complete DEMO team so that EVERY income type shows up in the UI:
// Direct bonus, Staking ROI, Level income (25 levels), Rank reward (F4), CTO bonus (Premium package), Star Club.
// Writes only to the local JSON file (never MongoDB). Stop the backend first, start it again afterwards.
//
//   node scripts/seed-full.js            # build the demo
//   node scripts/seed-team.js --code SG-0172C2876EBF --clean     # remove all demo members again
//
// Login in the app:  Sign in  ->  wallet 0x000000000000000000000000000000000000ab01   (Test Leader)
import fs from 'node:fs';
import crypto from 'node:crypto';
// process.env.USE_JSON_STORE = 'true'; process.env.MONGO_URI = '';
const { config } = await import('../src/config/env.js');
const store = await import('../src/services/store.js');
const eng = await import('../src/services/engine.js');
const { utcDate, utcMonth } = await import('../src/utils/helpers.js');
if (config.isProd) { console.error('Refusing to run in production.'); process.exit(1); }

await store.init();
// if (store.getMode() !== 'json') { console.error('Not using the JSON store - aborting.'); process.exit(1); }
// fs.copyFileSync(config.dataFile, `${config.dataFile}.bak-${Date.now()}`);
console.log(`[seed] Saving to: ${store.getMode() === 'mongo' ? 'MongoDB' : 'JSON file'}`);
if (fs.existsSync(config.dataFile)) fs.copyFileSync(config.dataFile, `${config.dataFile}.bak-${Date.now()}`);

const DAY = 864e5; const now = Date.now();
const LEADER_WALLET = `0x${'0'.repeat(36)}ab01`;
if (!process.argv.includes('--code') && store.userByWallet(LEADER_WALLET)) { console.error('Demo leader already exists. Remove it first:\n  node scripts/seed-team.js --code SG-0172C2876EBF --clean'); process.exit(1); }
const backdate = Math.min(3, new Date().getUTCDate() - 1) * DAY;   // stay inside the current month (monthly rule)
let n = 0;
function member(name, sponsor, amount, pkg = 'safe-staking', wallet = null) {
  n++;
  const u = store.addUser(store.newUser({ fullName: name, walletAddress: wallet || `0x${crypto.randomBytes(20).toString('hex')}`, referralCode: store.generateCode(), referredBy: sponsor.referralCode }));
  u.isTest = true; u.createdAt = now - backdate - 1000 * (10000 - n);
  store.credit(u, 'deposit', amount, 'DEPOSIT', { note: 'demo seed' });
  const s = eng.purchase(u, { packageId: pkg, amount }); s.createdAt = now - backdate; return u;
}

const argIdx = process.argv.indexOf('--code'); const CODE = argIdx > 0 ? String(process.argv[argIdx + 1] || '').trim().toUpperCase() : '';
const root = store.userByCode('SAFE-ROOT');
let leader;
if (CODE) {
  // Use YOUR OWN account as the team leader (so your normal login shows everything).
  leader = store.userByCode(CODE);
  if (!leader) { console.error(`Referral code ${CODE} not found in ${config.dataFile}.`); process.exit(1); }
  if (leader._demoSince) { console.error('This account already has a demo applied. Run:  node scripts/seed-team.js --code ' + CODE + ' --clean'); process.exit(1); }
  leader._demoBefore = { depositBalance: leader.depositBalance ?? null, incomeBalance: leader.incomeBalance ?? null, totalIncome: leader.totalIncome ?? null, rank: leader.rank ?? null };   // null = field did not exist
  leader._demoSince = now - 1; leader._wasRoot = Boolean(leader.isRoot); leader._addedFullName = !leader.fullName;
  leader.isRoot = false;                                   // root accounts earn no income by design
  if (!leader.fullName) leader.fullName = leader.name || 'Member';
  for (const k of ['depositBalance', 'incomeBalance', 'totalIncome']) if (typeof leader[k] !== 'number') leader[k] = 0;
  const topUp = 20000 - eng.selfBizOf(leader.referralCode);
  if (topUp > 0) { store.credit(leader, 'deposit', topUp, 'DEPOSIT', { note: 'demo seed' }); const st = eng.purchase(leader, { packageId: 'safe-staking', amount: topUp }); st.createdAt = now - backdate; st.demo = true; }
} else {
  leader = member('Test Leader', root, 20000, 'safe-staking', LEADER_WALLET);
}
// CTO bonus: Premium package (fixed 5,000 SFP, 1-2% monthly)
store.credit(leader, 'deposit', 5000, 'DEPOSIT', { note: 'demo seed' });
const pr = eng.purchase(leader, { packageId: 'premium', amount: 5000 }); pr.createdAt = now - backdate; pr.demo = true;

// 15 direct IDs (all 25 levels unlock), each with 10 members; direct 1 also carries a chain down to level 25
const directs = [];
for (let i = 1; i <= 15; i++) directs.push(member(`Direct ${i}`, leader, 1000));
directs.forEach((d, i) => { for (let j = 1; j <= 10; j++) member(`D${i + 1} Member ${j}`, d, 1000); });
let up = directs[0]; for (let L = 2; L <= 25; L++) up = member(`Chain L${L}`, up, 1000);
// big business on two different legs -> F4 (self 3,500 / 110,000 strong leg / 110,000 other legs) => Star Club 1-star
member('Whale A (leg 1)', directs[0], 120000);
member('Whale B (leg 2)', directs[1], 120000);

const days = 3;
// Daily / monthly jobs are "run once per date". Leftovers from an earlier seed or the live scheduler would make
// them get skipped (ROI / level / rank = 0), so drop the job records for the dates used here first.
const month = utcMonth(new Date(now));
const dates = Array.from({ length: days }, (_, k) => utcDate(new Date(now - k * DAY)));
const jobKeys = new Set([...dates.map((d) => `daily:${d}`), `monthly:${month}`]);
const jobs = store.jobs(); for (let i = jobs.length - 1; i >= 0; i--) if (jobKeys.has(jobs[i].key)) jobs.splice(i, 1);
for (let i = days; i >= 1; i--) eng.runDaily(utcDate(new Date(now - (i - 1) * DAY)));
const monthly = eng.runMonthly(month);
await store.flush();

const tot = {}; store.ledger().filter((e) => e.userCode === leader.referralCode).forEach((e) => { tot[e.type] = Math.round(((tot[e.type] || 0) + e.amount) * 100) / 100; });
console.log(CODE ? `Created ${n} demo members under YOUR account ${leader.referralCode}.` : `Created ${n} demo members. Leader code: ${leader.referralCode}   wallet: ${LEADER_WALLET}`);
console.log(`Leader rank: ${leader.rank}`);
console.log('Leader income by type:', JSON.stringify(Object.fromEntries(['ROI', 'DIRECT', 'LEVEL', 'RANK', 'CTO', 'STAR'].map((t) => [t, tot[t] || 0]))));
console.log('Monthly job:', JSON.stringify({ cto: monthly.cto, star: monthly.star, starUsers: monthly.starUsers }));
console.log(CODE ? `\nNext: start the backend and open the app with your normal login - ${CODE} now shows the whole team and every income.` : '\nNext: start the backend, log out, then use "Sign in without wallet" with the wallet above.');
await store.close();