import { config } from './config/env.js';
import * as store from './services/store.js';
import { createApp } from './app.js';
import { startScheduler } from './services/scheduler.js';
import { startWithdrawalWatcher } from './services/withdrawals.js';

await store.init();
const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`Safe Global API on :${config.port}  (store: ${store.getMode()}, deposits: ${config.depositMode}, withdrawals: ${config.withdrawOnchain ? 'on-chain vault' : 'manual'})`);
  if (config.devLogin) console.log('Dev login is ENABLED (set NODE_ENV=production to disable).');
});
startScheduler();
startWithdrawalWatcher();
const stop = async () => { await store.flush(); server.close(() => process.exit(0)); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);