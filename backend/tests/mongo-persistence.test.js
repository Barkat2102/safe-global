import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import 'dotenv/config';

const configuredUri = process.env.MONGO_TEST_URI;
if (!configuredUri) {
  throw new Error('Set MONGO_TEST_URI to a separate MongoDB database whose name contains "test".');
}

const testUrl = new URL(configuredUri);
const configuredDb = testUrl.pathname.split('/').filter(Boolean)[0];
if (!configuredDb || !configuredDb.toLowerCase().includes('test')) {
  throw new Error('MONGO_TEST_URI must include a database name containing "test".');
}
const productionUrl = process.env.MONGO_URI ? new URL(process.env.MONGO_URI) : null;
const productionDb = productionUrl?.pathname.split('/').filter(Boolean)[0];
if (productionUrl && productionUrl.host === testUrl.host && productionDb === configuredDb) {
  throw new Error('MONGO_TEST_URI must not point to the same database as MONGO_URI.');
}

const testDatabaseName = `${configuredDb}_${process.pid}_${Date.now()}`;
testUrl.pathname = `/${testDatabaseName}`;
process.env.MONGO_URI = testUrl.toString();
process.env.USE_JSON_STORE = 'false';
const dataFile = path.join(os.tmpdir(), `sg-mongo-test-${process.pid}-${Date.now()}.json`);
process.env.DATA_FILE = dataFile;

const store = await import('../src/services/store.js');
const testUser = {
  fullName: 'Mongo persistence test',
  walletAddress: `0x${'a'.repeat(40)}`,
  referralCode: 'SGMONGOTEST',
};

try {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.collection('users').insertOne({
    name: 'Legacy Mongo user',
    walletAddress: `0x${'b'.repeat(40)}`,
    referralCode: 'SGLEGACY',
    createdAt: Date.now(),
    depositBalance: 0,
    incomeBalance: 0,
    totalIncome: 0,
    totalWithdrawn: 0,
    rank: '-',
    blocked: false,
    isRoot: false,
  });
  await mongoose.disconnect();

  await store.init();
  assert.equal(store.getMode(), 'mongo');
  store.resetAll();
  const user = store.addUser(store.newUser({
    ...testUser,
    referredBy: 'SAFE-ROOT',
  }));
  store.addStake({
    id: 'mongo-test-stake',
    userCode: user.referralCode,
    amount: 10,
    createdAt: Date.now(),
    status: 'active',
    earned: 0,
  });
  store.credit(user, 'income', 1, 'ROI', { key: 'mongo-test-ledger' });
  store.addDeposit({ id: 'mongo-test-deposit', userCode: user.referralCode, amount: 10, status: 'pending', ts: Date.now() });
  store.addWithdrawal({ id: 'mongo-test-withdrawal', userCode: user.referralCode, amount: 1, status: 'pending', ts: Date.now() });
  store.audit({ action: 'mongo-persistence-test' });
  store.addJob({ key: 'daily:2099-01-01', date: '2099-01-01' });
  store.setSection('terms', { ...store.settings().terms, tokenSymbol: 'MTEST' });
  await store.flush();

  await store.init();
  assert.equal(store.users().find((row) => row.referralCode === 'SGMONGOTEST')?.fullName, testUser.fullName);
  assert.equal(store.users().find((row) => row.referralCode === 'SGLEGACY')?.fullName, 'Legacy Mongo user');
  assert.equal(store.stakes().some((row) => row.id === 'mongo-test-stake'), true);
  assert.equal(store.ledger().some((row) => row.key === 'mongo-test-ledger'), true);
  assert.equal(store.deposits().some((row) => row.id === 'mongo-test-deposit'), true);
  assert.equal(store.withdrawals().some((row) => row.id === 'mongo-test-withdrawal'), true);
  assert.equal(store.auditLog().some((row) => row.action === 'mongo-persistence-test'), true);
  assert.equal(store.getJob('daily:2099-01-01')?.key, 'daily:2099-01-01');
  assert.equal(store.settings().terms.tokenSymbol, 'MTEST');
  console.log(`MongoDB persistence round-trip passed; data retained in "${testDatabaseName}".`);
} finally {
  if (mongoose.connection.readyState === 1) {
    await mongoose.disconnect();
  }
  for (const suffix of ['', '.tmp']) {
    const file = `${dataFile}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}
