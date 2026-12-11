import { defineModel } from '../_base.js';

// Collection: withdrawals
export const Withdrawal = defineModel('Withdrawal', 'withdrawals', {
  id: { type: String, required: true, unique: true },
  userCode: { type: String, required: true, index: true },
  amount: Number,
  fee: Number,
  net: Number,
  address: String,
  status: String,
  ts: Number,
  txHash: { type: String, default: null },
  reviewedBy: String,
  reviewedAt: Number,
  note: String,
  mode: String, vaultId: String, deadline: Number, startBlock: Number, blockNumber: Number, claimedAt: Number, expiredAt: Number,
  seed: String,
});