import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_FILE = path.join(os.tmpdir(), `sg-payout-${Date.now()}.json`);
process.env.USE_JSON_STORE = 'true'; process.env.MONGO_URI = ''; process.env.PAYOUT_TZ_OFFSET_MIN = '330';   // IST
const store = await import('../src/services/store.js');
const eng = await import('../src/services/engine.js');
const { utcDate, dayStartMs, addDays } = await import('../src/utils/helpers.js');
await store.init(); store.resetAll();
const DAY = 864e5; const HOUR = 36e5;

// ---------- 1. the business day starts at 12:00 AM India time ----------
assert.equal(utcDate(Date.parse('2026-12-06T18:29:59Z')), '2026-12-06', '11:59:59 PM IST is still the 6th');
assert.equal(utcDate(Date.parse('2026-12-06T18:30:00Z')), '2026-12-07', '12:00:00 AM IST is the 7th');
assert.equal(dayStartMs('2026-12-07'), Date.parse('2026-12-06T18:30:00Z'));
console.log('✓ day boundary = 12:00 AM IST');

const mk = (name, sponsor, amount, daysAgo) => {
  const u = store.addUser(store.newUser({ fullName: name, walletAddress: `0x${Buffer.from(name).toString('hex').padEnd(40, '0')}`, referralCode: store.generateCode(), referredBy: sponsor }));
  store.credit(u, 'deposit', amount, 'DEPOSIT', { note: 'test' });
  const s = eng.purchase(u, { packageId: 'safe-staking', amount }); s.createdAt -= daysAgo * DAY; return u;
};
const A = mk('A', 'SAFE-ROOT', 1000, 10); const B = mk('B', A.referralCode, 500, 10); const C = mk('C', B.referralCode, 300, 10);
const count = (type, u) => store.ledger().filter((e) => e.type === type && (!u || e.userCode === u.referralCode)).length;
const NOW = Date.now(); const today = utcDate(NOW);

// ---------- 2. long downtime: nothing was ever run, every day since the stakes were bought gets paid ----------
const r1 = eng.catchUp(NOW);
const days = r1.filter((x) => x.key.startsWith('daily:')).length;
assert.ok(days >= 10, `all missed days paid (got ${days})`);
const firstDay = utcDate(NOW - 10 * DAY);
const expectedDays = []; for (let d = addDays(firstDay, 1); d <= today; d = addDays(d, 1)) expectedDays.push(d);
for (const u of [A, B, C]) assert.equal(count('ROI', u), expectedDays.length, 'one ROI per day since purchase, none missing');
assert.ok(count('LEVEL', A) > 0 && count('LEVEL', B) > 0);
console.log(`✓ after long downtime ${expectedDays.length} missed days were paid in one go`);

// ---------- 3. running again (restart, two server instances...) pays nothing twice ----------
const before = store.ledger().length;
assert.equal(eng.catchUp(NOW).length, 0); eng.runDaily(today, { force: true }); eng.catchUp(NOW);
assert.equal(store.ledger().length, before, 'no double payment');
console.log('✓ re-running is harmless (no double pay)');

// ---------- 4. exactly at midnight: yesterday is done, the new day is paid right after 12:00 AM ----------
const nextMidnight = dayStartMs(addDays(today, 1));
assert.equal(eng.catchUp(nextMidnight - 1000).length, 0, 'one second before midnight: nothing new due');
const atMidnight = eng.catchUp(nextMidnight + 1000);
assert.equal(atMidnight.filter((x) => x.key === `daily:${addDays(today, 1)}`).length, 1, 'right after 12:00 AM the new day is paid');
for (const u of [A, B, C]) assert.equal(count('ROI', u), expectedDays.length + 1);
console.log('✓ payout fires right after 12:00 AM');

// ---------- 5. a stake bought just after midnight starts earning the next day (not the same day) ----------
const D = mk('D', B.referralCode, 400, 0); store.stakes().find((s) => s.userCode === D.referralCode).createdAt = nextMidnight + 5000;
eng.catchUp(nextMidnight + 60 * 1000);
assert.equal(count('ROI', D), 0, 'bought on the 8th -> no ROI for the 8th');
const dayAfter = dayStartMs(addDays(today, 2)); eng.catchUp(dayAfter + 1000);
assert.equal(count('ROI', D), 1, 'first ROI at the next 12:00 AM');
console.log('✓ new stake earns from the next midnight');

// ---------- 6. crash half-way through a run: the rest is completed on the next run, ROI is not duplicated ----------
const crashDay = addDays(today, 3); const crashAt = dayStartMs(crashDay) + 1000;
eng.runDaily(crashDay);
const lvlBefore = count('LEVEL'); const roiBefore = count('ROI');
const ledger = store.ledger(); for (let i = ledger.length - 1; i >= 0; i--) if (ledger[i].type === 'LEVEL' && ledger[i].key.includes(`:${crashDay}:`)) ledger.splice(i, 1);
const jobs = store.jobs(); for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].key === `daily:${crashDay}`) jobs.splice(i, 1);   // job never finished
await store.flush(); await store.init();   // process restarted: in-memory state is rebuilt from the saved file
eng.catchUp(crashAt);
assert.equal(count('ROI'), roiBefore, 'ROI not duplicated');
assert.equal(count('LEVEL'), lvlBefore, 'missing level income restored after the interrupted run');
console.log('✓ interrupted run is completed, nothing duplicated');

// ---------- 7. monthly job (CTO + Star Club) runs for closed months automatically ----------
const nextMonthStart = Date.UTC(new Date(NOW).getUTCFullYear(), new Date(NOW).getUTCMonth() + 1, 1) - 330 * 60000;
const rm = eng.catchUp(nextMonthStart + 2000).filter((x) => x.key.startsWith('monthly:'));
assert.ok(rm.length >= 1, 'monthly payout fires after the month closes');
assert.equal(eng.catchUp(nextMonthStart + 4000).filter((x) => x.key.startsWith('monthly:')).length, 0);
console.log('✓ monthly payout runs automatically once per closed month');

console.log('\nALL PAYOUT AUTOMATION TESTS PASSED');