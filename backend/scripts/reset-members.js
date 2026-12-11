// DANGER - deletes ALL member data from the database. Cannot be undone (except from the backup this script writes first).
//
// DELETED : every member (users), stakes, ledger / income history, deposits, withdrawals, payout job records, audit log
// KEPT    : the admin account (it lives in backend/.env: ADMIN_EMAIL / ADMIN_PASSWORD, not in the database),
//           the system root account SAFE-ROOT (needed as the top sponsor), and every setting you edited in the admin
//           panel (packages, plans, rates, terms). Package "sold" counters go back to their first-boot values.
//
// STOP THE BACKEND FIRST, then run from the backend folder:
//
//   cd backend
//   node scripts/reset-members.js                                   # only shows what WOULD be deleted (nothing changes)
//   node scripts/reset-members.js --confirm DELETE-ALL-MEMBERS      # really deletes
//   node scripts/reset-members.js --confirm DELETE-ALL-MEMBERS --keep-audit   # ...but keeps the audit log
//
// A full JSON backup is written to backend/data/members-backup-<time>.json before anything is deleted.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../src/config/env.js';
import * as store from '../src/services/store.js';
import { defaultSettings } from '../src/config/constants.js';
import { r4 } from '../src/utils/helpers.js';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? String(argv[i + 1] || '') : ''; };
const CONFIRMED = opt('confirm') === 'DELETE-ALL-MEMBERS';
const KEEP_AUDIT = flag('keep-audit');
const ALLOW_MEMORY = flag('allow-memory');

await store.init();
if (store.getMode() !== 'mongo' && !ALLOW_MEMORY) { console.error('MongoDB is not connected (check MONGO_URI in backend/.env). Nothing was changed.'); await store.close(); process.exit(1); }

let host = 'memory (dry run)';
if (store.getMode() === 'mongo') { try { host = new URL(config.mongoUri).host; } catch { host = 'MongoDB'; } }
const members = store.users().filter((u) => !u.isRoot);
const counts = { members: members.length, stakes: store.stakes().length, ledger: store.ledger().length, deposits: store.deposits().length, withdrawals: store.withdrawals().length, jobs: store.jobs().length, audit: KEEP_AUDIT ? 0 : store.auditLog().length };
console.log(`[reset] Database: ${host}   NODE_ENV=${process.env.NODE_ENV || '-'}`);
console.log('[reset] Will delete:', JSON.stringify(counts));

if (!CONFIRMED) {
  console.log('\n[reset] Nothing was deleted. To really delete everything above, run:\n        node scripts/reset-members.js --confirm DELETE-ALL-MEMBERS');
  await store.close(); process.exit(0);
}

// ---- backup first
if (store.getMode() === 'mongo') {
  const file = path.resolve(path.dirname(config.dataFile), `members-backup-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ users: store.users(), stakes: store.stakes(), ledger: store.ledger(), deposits: store.deposits(), withdrawals: store.withdrawals(), jobs: store.jobs(), audit: store.auditLog(), settings: store.settings() }));
  console.log(`[reset] Backup written: ${path.relative(process.cwd(), file)}`);
}

// ---- delete
const clear = (arr) => { const n = arr.length; arr.length = 0; return n; };
const users = store.users();
for (let i = users.length - 1; i >= 0; i--) if (!users[i].isRoot) users.splice(i, 1);
for (const u of users) { u.depositBalance = 0; u.incomeBalance = 0; u.totalIncome = 0; u.totalWithdrawn = 0; delete u.rank; }   // SAFE-ROOT stays, with empty balances
clear(store.stakes()); clear(store.ledger()); clear(store.deposits()); clear(store.withdrawals()); clear(store.jobs());
if (!KEEP_AUDIT) clear(store.auditLog());
const seedSold = Object.fromEntries(defaultSettings().packages.map((p) => [p.id, Number(p.sold) || 0]));
for (const p of store.settings().packages || []) p.sold = seedSold[p.id] ?? 0;      // e.g. Royal stays "sold out" as in the PDF
await store.flush();

// ---- verify: reload from the database and count again
await store.init();
const left = { members: store.users().filter((u) => !u.isRoot).length, stakes: store.stakes().length, ledger: store.ledger().length, deposits: store.deposits().length, withdrawals: store.withdrawals().length };
console.log('[reset] Left in database:', JSON.stringify(left), `+ system root ${store.users().filter((u) => u.isRoot).map((u) => u.referralCode).join(', ') || '(will be recreated on start)'}`);
const ok = Object.values(left).every((n) => n === 0);
console.log(ok ? '[reset] Done. Only the admin account (from .env) and the root account remain. Start the backend again.' : '[reset] WARNING: some data is still there - run the script again.');
await store.close();
process.exit(ok ? (process.exitCode || 0) : 1);