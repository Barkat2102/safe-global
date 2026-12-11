import { defineModel } from '../_base.js';

// Collection: users
export const User = defineModel('User', 'users', {
  id: { type: String, required: true, unique: true },
  fullName: { type: String, required: true },
  walletAddress: { type: String, required: true, lowercase: true, unique: true },
  referralCode: { type: String, required: true, uppercase: true, unique: true },
  referredBy: { type: String, default: null },
  createdAt: Number,
  depositBalance: { type: Number, default: 0 },
  incomeBalance: { type: Number, default: 0 },
  totalIncome: { type: Number, default: 0 },
  totalWithdrawn: { type: Number, default: 0 },
  rank: { type: String, default: '-' },
  blocked: { type: Boolean, default: false },
  isRoot: { type: Boolean, default: false },
  isTest: Boolean,
  seed: String,
  _ladder: Boolean,
  _seedBefore: Object,
});