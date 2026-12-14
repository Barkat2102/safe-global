import { ethers } from 'ethers';
import { config } from '../config/env.js';
import * as store from './store.js';
import * as wd from './withdrawals.js';
import { HttpError, isTxHash } from '../utils/helpers.js';

/**
 * DEMO WITHDRAWALS
 * ----------------
 * Income balances created by the seed scripts are demo numbers, so no real SFP can be paid for them.
 * With WITHDRAW_DEMO_MODE=true the withdrawal still runs the full on-chain process:
 *   1. member enters amount and clicks "Withdraw on-chain"
 *   2. backend checks the (demo) income balance and reserves the amount
 *   3. the member's wallet popup opens and the member confirms
 *   4. the wallet sends a 0-value transaction to DEMO_TARGET that carries the
 *      withdrawal id in its data field (the member only pays testnet gas).
 *      (MetaMask blocks data-carrying transactions to the user's own account, so a different address is used.)
 *   5. backend verifies that transaction on BNB Smart Chain, then marks the withdrawal Paid
 * No SFP is transferred. Balance goes down, history shows Paid + a real BscScan link.
 */

const EXPLORERS = {
  56: 'https://bscscan.com',
  97: 'https://testnet.bscscan.com',
};
const GRACE_MS = 120_000;

// Nobody controls this address. The demo transaction carries 0 value, so nothing is ever sent to it.
export const DEMO_TARGET = '0x000000000000000000000000000000000000dEaD';

export const demoEnabled = () =>
  String(process.env.WITHDRAW_DEMO_MODE || '').trim().toLowerCase() === 'true';

/** While demo mode is on, every withdrawal is a demo withdrawal (even if the stored flag is missing). */
export const isDemoWithdrawal = (w) => Boolean(w?.demo) || demoEnabled();

let provider;
const prov = () => (
  provider ||= new ethers.JsonRpcProvider(config.rpcUrl, config.chainId, { staticNetwork: true })
);
export const _setDemoProviderForTests = (p) => { provider = p; };

export const demoMarker = (withdrawalId) => ethers.id(String(withdrawalId));

export const demoVaultInfo = () => ({
  address: null,
  demo: true,
  chainId: config.chainId,
  decimals: config.tokenDecimals,
  symbol: store.settings().terms.tokenSymbol || 'SFP',
  explorer: EXPLORERS[config.chainId] || null,
  claimWindowMin: config.claimWindowMin,
});

/** What the browser needs to open the wallet popup. */
export const demoVoucher = (w) => ({
  demo: true,
  id: w.vaultId,
  to: w.address,
  target: DEMO_TARGET,
  amount: String(w.net),
  deadline: Number(w.deadline),
  chainId: config.chainId,
  data: w.vaultId,
});

/** Check the member's wallet transaction for exactly this withdrawal. */
export async function verifyDemoClaim(txHash, { id, to }) {
  if (!isTxHash(txHash)) throw new HttpError(400, 'Invalid transaction hash.');

  const [tx, receipt] = await Promise.all([
    prov().getTransaction(txHash),
    prov().getTransactionReceipt(txHash),
  ]);

  if (!tx || !receipt) throw new HttpError(404, 'Transaction is not mined yet.');
  if (receipt.status !== 1) throw new HttpError(400, 'The transaction failed on-chain.');

  const confirmations = (await prov().getBlockNumber()) - receipt.blockNumber + 1;
  if (confirmations < config.minConfirmations) {
    throw new HttpError(409, `Waiting for confirmations (${confirmations}/${config.minConfirmations}).`);
  }

  const ok =
    String(tx.from).toLowerCase() === String(to).toLowerCase() &&
    String(tx.to || '').toLowerCase() === DEMO_TARGET.toLowerCase() &&
    BigInt(tx.value) === 0n &&
    String(tx.data).toLowerCase() === String(id).toLowerCase();

  if (!ok) {
    throw new HttpError(400, 'This transaction does not match your withdrawal request.');
  }

  return { txHash: txHash.toLowerCase(), blockNumber: receipt.blockNumber, confirmations };
}

/** Refund demo withdrawals that were never confirmed in the wallet. */
export function sweepDemo() {
  for (const w of wd.awaitingList()) {
    if (!isDemoWithdrawal(w)) continue;
    if (Date.now() > Number(w.deadline) * 1000 + GRACE_MS) wd.expire(w);
  }
}

export function startDemoWatcher() {
  if (!demoEnabled()) return null;
  console.log('[withdraw] DEMO MODE ON - wallet popup is real, no SFP is transferred.');
  return setInterval(() => {
    try { sweepDemo(); } catch (e) { console.error('[withdraw] demo sweep failed', e.message); }
  }, 20_000);
}