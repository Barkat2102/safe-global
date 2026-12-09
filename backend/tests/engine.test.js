import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_FILE = path.join(os.tmpdir(), `sg-test-${Date.now()}.json`);
process.env.USE_JSON_STORE = 'true';
const store = await import('../src/services/store.js');
const eng = await import('../src/services/engine.js');
const { utcDate } = await import('../src/utils/helpers.js');
await store.init(); store.resetAll();

const mk = (name, sponsor) => { const u = store.addUser(store.newUser({ fullName: name, walletAddress: `0x${Buffer.from(name).toString('hex').padEnd(40, '0')}`, referralCode: store.generateCode(), referredBy: sponsor })); store.credit(u, 'deposit', 50000, 'DEPOSIT', { note: 'test' }); return u; };
const A = mk('A', 'SAFE-ROOT'); const B = mk('B', A.referralCode); const C = mk('C', B.referralCode);

eng.purchase(A, { packageId: 'safe-staking', amount: 1000 });
eng.purchase(B, { packageId: 'safe-staking', amount: 500 });
eng.purchase(C, { packageId: 'safe-bond', amount: 300 });
const direct = (u) => store.ledger().filter((e) => e.userCode === u.referralCode && e.type === 'DIRECT').reduce((a, e) => a + e.amount, 0);
assert.equal(direct(A), 15 + 1.5, 'A: 3% of B + 0.5% of C');
assert.equal(direct(B), 9, 'B: 3% of C');
console.log('✓ direct bonus (3% / 0.5%) paid to 5 levels');

assert.throws(() => eng.purchase(A, { packageId: 'royal', amount: 9000 }), /sold out/);
assert.throws(() => eng.purchase(A, { packageId: 'premium', amount: 4000 }), /Minimum|fixed/);
assert.throws(() => eng.purchase(A, { packageId: 'safe-staking', amount: 999999999 }), /Insufficient/);
console.log('✓ sold-out / fixed-amount / balance validation');

const tomorrow = utcDate(new Date(Date.now() + 864e5));
const r1 = eng.runDaily(tomorrow);
assert.equal(r1.stakes, 3);
const roiB = store.ledger().find((e) => e.userCode === B.referralCode && e.type === 'ROI').amount;
const lvlA = store.ledger().filter((e) => e.userCode === A.referralCode && e.type === 'LEVEL');
assert.equal(lvlA.length, 1, 'A gets L1 from B only; L2 (C) needs 2 directs');
assert.ok(Math.abs(lvlA[0].amount - roiB * 0.15) < 1e-3);
const lvlB = store.ledger().filter((e) => e.userCode === B.referralCode && e.type === 'LEVEL');
assert.equal(lvlB.length, 1);
console.log('✓ daily ROI + level income (15% L1, unlock rules)');

const before = store.ledger().length;
assert.ok(eng.runDaily(tomorrow).skipped);
eng.runDaily(tomorrow, { force: true });
assert.equal(store.ledger().length, before, 'idempotent - no double pay');
console.log('✓ daily job idempotent');

const stakeB = store.stakes().find((s) => s.userCode === B.referralCode);
const q = eng.principalQuote(stakeB);
assert.ok(q.ok && Math.abs(q.payout - (500 - stakeB.earned)) < 1e-3);
const wp = eng.withdrawPrincipal(B, stakeB.id);
assert.equal(stakeB.status, 'closed'); assert.ok(wp.payout > 0);
assert.throws(() => eng.withdrawPrincipal(B, stakeB.id), /already/);
console.log('✓ principal withdrawal (income deducted, one time)');

const m = eng.runMonthly(utcDate().slice(0, 7)); assert.ok(m.turnover > 0);
const q2 = store.stakes().find((s) => s.userCode === A.referralCode);
q2.lockEnd = Date.now() - 1; eng.runDaily(utcDate(new Date(Date.now() + 2 * 864e5)));
assert.equal(q2.status, 'matured'); assert.equal(eng.principalQuote(q2).payout, 1000);
console.log('✓ monthly job + maturity releases full principal');
console.log('\nALL ENGINE TESTS PASSED');
