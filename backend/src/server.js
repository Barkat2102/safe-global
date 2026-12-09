import { config } from './config/env.js';
import * as store from './services/store.js';
import { createApp } from './app.js';
import { startScheduler } from './services/scheduler.js';
import { startWithdrawalWatcher } from './services/withdrawals.js';

await store.init();

// Members have no name - the wallet address is their identity. Make sure older accounts that were
// created with a name show their wallet address instead (runs once, then it is a no-op).
{
  const short = (w) => `${String(w).slice(0, 6)}…${String(w).slice(-4)}`;
  let changed = false;
  for (const u of store.users()) {
    if (u.isRoot || !u.walletAddress) continue;
    const label = short(u.walletAddress);
    if (u.fullName !== label) { u.fullName = label; changed = true; }
  }
  if (changed) store.save();
}
const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`Safe Global API on :${config.port}  (store: ${store.getMode()}, deposits: ${config.depositMode}, withdrawals: ${config.withdrawOnchain ? 'on-chain vault' : 'manual'})`);
});
startScheduler();
startWithdrawalWatcher();
const stop = async () => { await store.flush(); server.close(() => process.exit(0)); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);