import { defineModel } from '../_base.js';

// Collection: packages
export const Package = defineModel('Package', 'packages', {
  id: { type: String, required: true, unique: true },
  name: String, type: String, minAmount: Number, maxAmount: Number, roiMin: Number, roiMax: Number,
  ctoMin: Number, ctoMax: Number, lockMonths: Number, earlyExit: Boolean, slots: Number, sold: Number,
  active: Boolean, desc: String,
  totalStaked: Number, activeStakes: Number,
});