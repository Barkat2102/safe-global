import { defineModel } from '../_base.js';

// Collection: deposits
export const Deposit = defineModel('Deposit', 'deposits', {
  id: { type: String, required: true, unique: true },
  userCode: { type: String, required: true, index: true },
  txHash: String,
  amount: Number,
  status: String,
  ts: Number,
  verified: String,
  reviewedBy: String,
  reviewedAt: Number,
  note: String,
  seed: String,
});