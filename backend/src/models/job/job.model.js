import { defineModel } from '../_base.js';

// Collection: jobs
export const Job = defineModel('Job', 'jobs', {
  key: { type: String, required: true, unique: true },
  ts: Number, date: String, month: String,
  stakes: Number, roi: Number, level: Number, rank: Number, rankUsers: Number,
  cto: Number, ctoStakes: Number, star: Number, starUsers: Number, turnover: Number,
  seed: String,
});