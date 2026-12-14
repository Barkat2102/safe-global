import { config } from './config/env.js';
import * as store from './services/store.js';
import { createApp } from './app.js';
import { startScheduler } from './services/scheduler.js';
import { startWithdrawalWatcher } from './services/withdrawals.js';
import { startDemoWatcher, demoEnabled } from './services/demo-withdraw.js';

await store.init();

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`Safe Global API on :${config.port}  (store: ${store.getMode()}, deposits: ${config.depositMode}, withdrawals: ${demoEnabled() ? 'on-chain DEMO' : config.withdrawOnchain ? 'on-chain vault' : 'manual'})`);
});
startScheduler();
startWithdrawalWatcher();
startDemoWatcher();
const stop = async () => { await store.flush(); server.close(() => process.exit(0)); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);