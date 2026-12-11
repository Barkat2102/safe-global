import { defineModel } from '../_base.js';

// Collection: audit
export const AuditEntry = defineModel('AuditEntry', 'audit', {
  id: { type: String, required: true, unique: true },
  ts: Number,
  action: { type: String, required: true },
  admin: String, email: String, ip: String, member: String,
  bucket: String, amount: Number, reason: String, deposit: String, withdrawal: String, net: Number,
  section: String, changed: Boolean, date: String, packageId: String, rate: Number, month: String, skipped: Boolean, path: String,
});