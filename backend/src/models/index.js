export { User } from './user/user.model.js';
export { Stake } from './stake/stake.model.js';
export { LedgerEntry } from './ledger/ledger.model.js';
export { Deposit } from './deposit/deposit.model.js';
export { Withdrawal } from './withdrawal/withdrawal.model.js';
export { AuditEntry } from './audit/audit.model.js';
export { Job } from './job/job.model.js';
export { Package } from './package/package.model.js';
export { Settings } from './settings/settings.model.js';
export { LegacySnapshot } from './snapshot/snapshot.model.js';

import { User } from './user/user.model.js';
import { Stake } from './stake/stake.model.js';
import { LedgerEntry } from './ledger/ledger.model.js';
import { Deposit } from './deposit/deposit.model.js';
import { Withdrawal } from './withdrawal/withdrawal.model.js';
import { AuditEntry } from './audit/audit.model.js';
import { Job } from './job/job.model.js';
import { Package } from './package/package.model.js';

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