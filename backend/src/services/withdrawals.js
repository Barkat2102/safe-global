// import * as store from './store.js';
// import * as chain from './chain.js';
// import { config } from '../config/env.js';
// import { r4 } from '../utils/helpers.js';

// const GRACE_MS = 120_000; // wait past the voucher deadline before refunding, so a late-mined claim is never missed
// const log = (...a) => console.log('[withdraw]', ...a);

// export const awaitingList = () => store.withdrawals().filter((w) => w.status === 'awaiting_claim');
// export const awaitingTotal = () => r4(awaitingList().reduce((a, w) => a + w.net, 0));

// /** Mark an on-chain withdrawal as paid. Idempotent: a second call does nothing. */
// export function markPaid(w, txHash, blockNumber, by = 'system') {
//   if (w.status === 'paid') return w;
//   const u = store.userByCode(w.userCode);
//   w.status = 'paid'; w.txHash = String(txHash).toLowerCase(); w.blockNumber = blockNumber || null; w.claimedAt = Date.now();
//   if (u) u.totalWithdrawn = r4((u.totalWithdrawn || 0) + w.net);
//   store.audit({ action: 'WITHDRAWAL_ONCHAIN_PAID', admin: by, withdrawal: w.id, member: w.userCode, net: w.net });
//   store.save();
//   return w;
// }

// /** Voucher expired and nothing was claimed on-chain: give the amount back to the income balance. */
// export function expire(w) {
//   if (w.status !== 'awaiting_claim') return w;
//   const u = store.userByCode(w.userCode);
//   w.status = 'expired'; w.expiredAt = Date.now(); w.note = 'Not claimed in time - refunded';
//   if (u) store.credit(u, 'income', w.amount, 'WITHDRAW_REFUND', { note: 'Withdrawal not claimed in wallet - refunded', ref: w.id, key: `wdr:${w.id}` });
//   store.audit({ action: 'WITHDRAWAL_EXPIRED', admin: 'system', withdrawal: w.id, member: w.userCode, net: w.net });
//   store.save();
//   return w;
// }

// /** Look at the chain for every waiting voucher: claimed -> paid, expired and unclaimed -> refund. */
// export async function sweep() {
//   if (!config.withdrawOnchain) return;
//   for (const w of awaitingList()) {
//     try {
//       if (await chain.isClaimed(w.vaultId)) {
//         const found = await chain.findClaimTx(w.vaultId, w.startBlock);
//         if (found) { markPaid(w, found.txHash, found.blockNumber); log('paid', w.id, found.txHash); }
//       } else if (Date.now() > w.deadline * 1000 + GRACE_MS) { expire(w); log('expired', w.id); }
//     } catch (e) { console.error('[withdraw] sweep skipped', w.id, e.message); }
//   }
// }

// export function startWithdrawalWatcher() {
//   if (!config.withdrawOnchain) return null;
//   let busy = false;
//   const tick = async () => { if (busy) return; busy = true; try { await sweep(); } finally { busy = false; } };
//   setTimeout(tick, 3000);
//   return setInterval(tick, 20_000);
// }


import * as store from './store.js';
import * as chain from './chain.js';
import { config } from '../config/env.js';
import { r4 } from '../utils/helpers.js';

const GRACE_MS = 120_000;
const log = (...args) => console.log('[withdraw]', ...args);

export const awaitingList = () =>
  store.withdrawals().filter((w) => w.status === 'awaiting_claim');

export const awaitingTotal = () =>
  r4(awaitingList().reduce((total, w) => total + Number(w.net || 0), 0));

/** Mark an on-chain withdrawal paid. */
export function markPaid(w, txHash, blockNumber, by = 'system') {
  if (w.status === 'paid') return w;

  if (w.status !== 'awaiting_claim') return w;

  const user = store.userByCode(w.userCode);

  w.status = 'paid';
  w.txHash = String(txHash).toLowerCase();
  w.blockNumber = blockNumber || null;
  w.claimedAt = Date.now();
  w.note = '';

  if (user) {
    user.totalWithdrawn = r4(
      (user.totalWithdrawn || 0) + Number(w.net || 0)
    );
  }

  store.audit({
    action: 'WITHDRAWAL_ONCHAIN_PAID',
    admin: by,
    withdrawal: w.id,
    member: w.userCode,
    net: w.net,
  });

  store.save();
  return w;
}

/** Refund only after the voucher is expired and unclaimed. */
export function expire(w) {
  if (w.status !== 'awaiting_claim') return w;

  const user = store.userByCode(w.userCode);

  w.status = 'expired';
  w.expiredAt = Date.now();
  w.note = 'Claim expired. Withdrawal amount refunded.';

  if (user) {
    store.credit(
      user,
      'income',
      w.amount,
      'WITHDRAW_REFUND',
      {
        note: 'Wallet claim expired - withdrawal refunded',
        ref: w.id,
        key: `wdr:${w.id}`,
      }
    );
  }

  store.audit({
    action: 'WITHDRAWAL_EXPIRED',
    admin: 'system',
    withdrawal: w.id,
    member: w.userCode,
    net: w.net,
  });

  store.save();
  return w;
}

/** Check every outstanding voucher against BNB Smart Chain. */
export async function sweep() {
  if (!config.withdrawOnchain) return;

  for (const w of awaitingList()) {
    try {
      const claimed = await chain.isClaimed(w.vaultId);

      if (claimed) {
        const found = await chain.findClaimTx(
          w.vaultId,
          w.startBlock
        );

        // Never refund if the contract says it was claimed.
        if (found) {
          markPaid(w, found.txHash, found.blockNumber);
          log('paid', w.id, found.txHash);
        }

        continue;
      }

      if (Date.now() > (Number(w.deadline) * 1000) + GRACE_MS) {
        expire(w);
        log('expired', w.id);
      }
    } catch (error) {
      console.error(
        '[withdraw] sweep skipped',
        w.id,
        error.message
      );
    }
  }
}

export function startWithdrawalWatcher() {
  if (!config.withdrawOnchain) return null;

  let busy = false;

  const tick = async () => {
    if (busy) return;

    busy = true;

    try {
      await sweep();
    } finally {
      busy = false;
    }
  };

  setTimeout(tick, 3000);

  return setInterval(tick, 20_000);
}
