// Demo data: a 3-level team with stakes, backdated 6 days, with 5 days of payouts. DEV ONLY.
// WARNING: this wipes ALL data in the database first (resetAll), then saves the demo to MongoDB.
import { config } from '../src/config/env.js';
import * as store from '../src/services/store.js';
import * as eng from '../src/services/engine.js';
import { utcDate } from '../src/utils/helpers.js';

if (config.isProd) { console.error('Refusing to seed in production.'); process.exit(1); }
await store.init(); store.resetAll();
const DAY = 864e5; let n = 0;
const mk = (name, sponsor, amt, pkg = 'safe-staking') => {
  n++; const u = store.addUser(store.newUser({ fullName: name, walletAddress: `0x${String(n).padStart(40, '0')}`, referralCode: store.generateCode(), referredBy: sponsor }));
  store.credit(u, 'deposit', 100000, 'DEPOSIT', { note: 'seed' });
  const s = eng.purchase(u, { packageId: pkg, amount: amt }); s.createdAt -= 6 * DAY; u.createdAt -= 7 * DAY; return u;
};
const lead = mk('Demo Leader', 'SAFE-ROOT', 2500);
const a = [1, 2, 3, 4].map((i) => mk(`Direct ${i}`, lead.referralCode, 300 + i * 150, i === 4 ? 'safe-bond' : 'safe-staking'));
a.forEach((d, i) => [1, 2].forEach((j) => mk(`Team ${i + 1}.${j}`, d.referralCode, 250 + j * 200)));
for (let i = 5; i >= 1; i--) eng.runDaily(utcDate(new Date(Date.now() - (i - 1) * DAY)));
await store.flush();
console.log(`Seeded ${store.realUsers().length} members. Leader referral code: ${lead.referralCode}  (wallet 0x${'0'.repeat(39)}1)`);
await store.close();