import mongoose from 'mongoose';
import { Schema, embedded } from '../_base.js';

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

// Collection: settings
export const Settings = mongoose.models.Settings || mongoose.model('Settings', settingsDefinition);