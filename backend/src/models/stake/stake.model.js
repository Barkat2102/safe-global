import { defineModel, embedded } from '../_base.js';

const packageSnapshot = embedded({
  id: String, name: String, roiMin: Number, roiMax: Number, ctoMin: Number, ctoMax: Number, earlyExit: Boolean,
});
const payment = embedded({
  method: String, txHash: String, chainId: Number, tokenAddress: String, from: String, to: String,
  blockNumber: Number, logIndex: Number, confirmations: Number,
});

// Collection: stakes
export const Stake = defineModel('Stake', 'stakes', {
  id: { type: String, required: true, unique: true },
  userCode: { type: String, required: true, index: true },
  packageId: String,
  amount: Number,
  createdAt: Number,
  status: String,
  earned: { type: Number, default: 0 },
  source: String,
  lockEnd: { type: Number, default: null },
  closedAt: Number,
  pkgSnap: packageSnapshot,
  payment,
  paymentCheck: Object,
  seed: String, demo: Boolean, volume: Boolean,
});