import { defineModel } from '../_base.js';

// Collection: ledger
export const LedgerEntry = defineModel('LedgerEntry', 'ledger', {
  id: { type: String, required: true, unique: true },
  ts: Number,
  userCode: { type: String, required: true, index: true },
  type: String,
  bucket: String,
  amount: Number,
  balanceAfter: Number,
  note: String,
  ref: { type: String, default: null },
  key: { type: String, default: null },
  seed: String,
}, [[{ key: 1 }, { unique: true, partialFilterExpression: { key: { $type: 'string' } } }]]);