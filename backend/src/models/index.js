import mongoose from 'mongoose';

const { Schema } = mongoose;
const embedded = (definition) => new Schema(definition, { _id: false, id: false, strict: true });
const model = (name, collection, definition, indexes = []) => {
  const schema = new Schema(definition, { collection, strict: false, versionKey: false, minimize: false });
  for (const index of indexes) schema.index(...index);
  return mongoose.models[name] || mongoose.model(name, schema);
};

const packageSnapshot = embedded({
  id: String, name: String, roiMin: Number, roiMax: Number, ctoMin: Number, ctoMax: Number, earlyExit: Boolean,
});
const packageDefinition = embedded({
  id: String, name: String, type: String, minAmount: Number, maxAmount: Number, roiMin: Number, roiMax: Number,
  ctoMin: Number, ctoMax: Number, lockMonths: Number, earlyExit: Boolean, slots: Number, sold: Number, active: Boolean, desc: String,
});
const termsDefinition = embedded({
  tokenSymbol: String, minDeposit: Number, minWithdraw: Number, withdrawFeePct: Number, validCount: Number,
  monthlyOtherLegPct: Number, oneXRule: Boolean, depositsOpen: Boolean, withdrawalsOpen: Boolean, registrationOpen: Boolean,
});
const settingsDefinition = new Schema({
  _id: { type: String, default: 'settings' },
  terms: termsDefinition,
  packages: [packageDefinition],
  directBonus: [embedded({ level: Number, pct: Number })],
  levelBonus: [embedded({ from: Number, to: Number, pct: Number })],
  levelOpen: [embedded({ from: Number, to: Number, directs: Number })],
  selfBusiness: [embedded({ level: Number, amount: Number })],
  ranks: [embedded({ rank: String, self: Number, hi: Number, other: Number, reward: Number })],
  starClub: [embedded({ stars: Number, pct: Number, ranks: String })],
  rateOverrides: { type: Map, of: Schema.Types.Mixed, default: {} },
}, { collection: 'settings', strict: false, versionKey: false, minimize: false });
export const Settings = mongoose.models.Settings || mongoose.model('Settings', settingsDefinition);

export const User = model('User', 'users', {
  id: { type: String, required: true, unique: true },
  fullName: { type: String, required: true },
  walletAddress: { type: String, required: true, lowercase: true, unique: true },
  referralCode: { type: String, required: true, uppercase: true, unique: true },
  referredBy: { type: String, default: null },
  createdAt: Number, depositBalance: Number, incomeBalance: Number, totalIncome: Number, totalWithdrawn: Number,
  rank: String, blocked: Boolean, isRoot: Boolean,
});
export const Stake = model('Stake', 'stakes', {
  id: { type: String, required: true, unique: true },
  userCode: { type: String, required: true, index: true },
  packageId: String, amount: Number, createdAt: Number, status: String, earned: Number, source: String,
  lockEnd: { type: Number, default: null }, closedAt: Number, pkgSnap: packageSnapshot,
  payment: embedded({ method: String, txHash: String, chainId: Number, tokenAddress: String, from: String, to: String, blockNumber: Number, logIndex: Number, confirmations: Number }),
});
export const LedgerEntry = model('LedgerEntry', 'ledger', {
  id: { type: String, required: true, unique: true },
  ts: Number, userCode: { type: String, required: true, index: true }, type: String, bucket: String,
  amount: Number, balanceAfter: Number, note: String, ref: { type: String, default: null }, key: { type: String, default: null },
}, [[{ key: 1 }, { unique: true, partialFilterExpression: { key: { $type: 'string' } } }]]);
export const Deposit = model('Deposit', 'deposits', {
  id: { type: String, required: true, unique: true },
  userCode: { type: String, required: true, index: true }, txHash: String, amount: Number, status: String, ts: Number,
  verified: String, reviewedBy: String, reviewedAt: Number, note: String,
});
export const Withdrawal = model('Withdrawal', 'withdrawals', {
  id: { type: String, required: true, unique: true },
  userCode: { type: String, required: true, index: true }, amount: Number, fee: Number, net: Number,
  address: String, status: String, ts: Number, txHash: { type: String, default: null },
  reviewedBy: String, reviewedAt: Number, note: String,
  mode: String, vaultId: String, deadline: Number, startBlock: Number, blockNumber: Number, claimedAt: Number, expiredAt: Number,
});
export const AuditEntry = model('AuditEntry', 'audit', {
  id: { type: String, required: true, unique: true },
  ts: Number, action: { type: String, required: true }, admin: String, email: String, ip: String, member: String,
  bucket: String, amount: Number, reason: String, deposit: String, withdrawal: String, net: Number, section: String,
  changed: Boolean, date: String, packageId: String, rate: Number, month: String, skipped: Boolean, path: String,
});
export const Job = model('Job', 'jobs', {
  key: { type: String, required: true, unique: true },
  ts: Number, date: String, month: String, stakes: Number, roi: Number, level: Number, rank: Number, rankUsers: Number,
  cto: Number, ctoStakes: Number, star: Number, starUsers: Number, turnover: Number,
});

// Read-only mirror of settings.packages (the app reads packages from the settings document;
// this collection is kept in sync so every package and its sold count is visible on its own in MongoDB).
export const Package = model('Package', 'packages', {
  id: { type: String, required: true, unique: true },
  name: String, type: String, minAmount: Number, maxAmount: Number, roiMin: Number, roiMax: Number,
  ctoMin: Number, ctoMax: Number, lockMonths: Number, earlyExit: Boolean, slots: Number, sold: Number, active: Boolean, desc: String,
  totalStaked: Number, activeStakes: Number,
});



export const LegacySnapshot = mongoose.models.Snapshot || mongoose.model(
  'Snapshot',
  new Schema({ _id: String, data: Schema.Types.Mixed }, { collection: 'snapshots', versionKey: false, minimize: false }),
);

export const collections = {
  users: User,
  stakes: Stake,
  ledger: LedgerEntry,
  deposits: Deposit,
  withdrawals: Withdrawal,
  audit: AuditEntry,
  jobs: Job,
  packages: Package,
};