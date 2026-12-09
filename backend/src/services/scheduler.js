import * as eng from './engine.js';
import * as store from './store.js';

// Fully automatic payouts - there is no HTTP endpoint that can start them.
//  * Daily (ROI, level income, rank reward): right after 12:00 AM on the business-day clock (default IST).
//  * Monthly (package CTO + Star Club): right after a month closes.
//  * Missed runs (server down, crash, deploy) are caught up on the next start - see eng.catchUp().
export const status = { startedAt: null, lastTickAt: null, lastRunAt: null, lastError: null, running: false };
const log = (x) => console.log('[payout]', JSON.stringify(x));

export function startScheduler() {
  status.startedAt = Date.now();
  const tick = async () => {
    if (status.running) return; status.running = true;
    try {
      const done = eng.catchUp().filter((x) => !x.skipped);
      if (done.length) { done.forEach(log); await store.flush(); status.lastRunAt = Date.now(); }
      status.lastError = null;
    } catch (e) { status.lastError = e.message; console.error('[payout] failed, will retry:', e.message); }
    finally { status.lastTickAt = Date.now(); status.running = false; }
  };
  setTimeout(tick, 2000);
  return setInterval(tick, 20_000);
}