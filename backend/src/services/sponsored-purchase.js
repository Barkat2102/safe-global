import { ethers } from 'ethers';
import * as store from './store.js';
import * as eng from './engine.js';
import { config } from '../config/env.js';
import { HttpError, r4 } from '../utils/helpers.js';

const transferIface = new ethers.Interface(['function transfer(address to,uint256 value) returns (bool)', 'event Transfer(address indexed from,address indexed to,uint256 value)']);
let provider;
const rpc = () => (provider ||= new ethers.JsonRpcProvider(config.rpcUrl, 56));
const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();

function validatePackage(user, packageId, amount) {
  const settings = store.settings();
  const pkg = settings.packages.find((p) => p.id === packageId);
  amount = r4(Number(amount));
  if (!pkg) throw new HttpError(404, 'Package not found.');
  if (!pkg.active) throw new HttpError(400, 'This package is not available right now.');
  if (eng.slotsLeft(pkg) === 0) throw new HttpError(400, `${pkg.name} is sold out.`);
  if (!(amount > 0)) throw new HttpError(400, 'Enter a valid amount.');
  const minimum = Math.max(Number(pkg.minAmount), Number(settings.terms.minDeposit));
  if (amount < minimum) throw new HttpError(400, `Minimum for ${pkg.name} is ${minimum} SFP.`);
  if (Number(pkg.maxAmount) > 0 && amount > Number(pkg.maxAmount)) throw new HttpError(400, `Maximum for ${pkg.name} is ${pkg.maxAmount} SFP.`);
  if (pkg.type === 'fixed' && amount !== Number(pkg.minAmount)) throw new HttpError(400, `${pkg.name} is a fixed ${pkg.minAmount} SFP package.`);
  if (!config.tokenAddress || !config.receiver) throw new HttpError(503, 'SFP token and receiver are not configured on the server.');
  if (!config.megafuelPolicyUuid) throw new HttpError(503, 'MegaFuel sponsorship policy UUID is not configured on the server.');
  return { pkg, amount };
}

export async function submitSponsoredPurchase(user, { packageId, amount, signedTx }) {
  const { amount: expected } = validatePackage(user, packageId, amount);
  if (!signedTx || typeof signedTx !== 'string' || !signedTx.startsWith('0x')) throw new HttpError(400, 'Signed transaction is required.');
  let tx;
  try { tx = ethers.Transaction.from(signedTx); } catch { throw new HttpError(400, 'Wallet returned an invalid signed transaction.'); }
  if (!tx.from || !same(tx.from, user.walletAddress)) throw new HttpError(403, 'Signed transaction wallet does not match your logged-in wallet.');
  if (Number(tx.chainId) !== 56) throw new HttpError(400, 'Transaction must use BNB Smart Chain Mainnet (56).');
  if (!same(tx.to, config.tokenAddress)) throw new HttpError(400, 'Transaction target is not the configured SFP token contract.');
  if (tx.gasPrice !== 0n) throw new HttpError(400, 'Transaction must have zero gas price so the platform can sponsor it.');
  if (tx.value !== 0n) throw new HttpError(400, 'SFP transfer transaction must not include a BNB value.');
  let decoded;
  try { decoded = transferIface.decodeFunctionData('transfer', tx.data); } catch { throw new HttpError(400, 'Transaction is not an SFP transfer.'); }
  const tokenAmount = ethers.parseUnits(String(expected), config.tokenDecimals);
  if (!same(decoded.to, config.receiver) || decoded.value !== tokenAmount) throw new HttpError(400, 'Signed SFP transfer does not match the selected package amount and platform receiver.');
  const duplicate = store.stakes().find((s) => same(s.txHash, tx.hash));
  if (duplicate) throw new HttpError(409, 'This transaction has already been used for a package purchase.');

  const url = config.megafuelUrl;
  const headers = { 'content-type': 'application/json', 'user-agent': 'SafeGlobal/1.0' };
  if (config.megafuelPolicyUuid) headers['X-MegaFuel-Policy-Uuid'] = config.megafuelPolicyUuid;
  const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_sendRawTransaction', params: [signedTx] }) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.error) throw new HttpError(502, payload.error?.message || 'MegaFuel could not submit the sponsored transaction. Check the sponsor policy and wallet compatibility.');
  const txHash = payload.result;
  if (!txHash || !same(txHash, tx.hash)) throw new HttpError(502, 'MegaFuel returned an unexpected transaction hash.');
  return { txHash, packageId, amount: expected };
}

export async function confirmSponsoredPurchase(user, { packageId, amount, txHash }) {
  const { pkg, amount: expected } = validatePackage(user, packageId, amount);
  if (!/^0x[a-fA-F0-9]{64}$/.test(String(txHash || ''))) throw new HttpError(400, 'A valid transaction hash is required.');
  const existing = store.stakes().find((s) => same(s.txHash, txHash));
  if (existing) {
    if (existing.userCode !== user.referralCode) throw new HttpError(409, 'This transaction is already associated with another account.');
    return { stake: existing, alreadyProcessed: true };
  }
  const receipt = await rpc().getTransactionReceipt(txHash);
  if (!receipt) return { pending: true, message: 'Waiting for the sponsored transaction to be mined.' };
  if (receipt.status !== 1) throw new HttpError(400, 'SFP payment transaction failed on-chain.');
  const confirmations = await receipt.confirmations();
  if (confirmations < config.minConfirmations) return { pending: true, confirmations, requiredConfirmations: config.minConfirmations, message: `Waiting for confirmations (${confirmations}/${config.minConfirmations}).` };
  const transaction = await rpc().getTransaction(txHash);
  if (!transaction || !same(transaction.from, user.walletAddress) || !same(transaction.to, config.tokenAddress)) throw new HttpError(403, 'Transaction sender or token contract does not match your account/payment settings.');
  let transferred = 0n;
  for (const log of receipt.logs) {
    if (!same(log.address, config.tokenAddress)) continue;
    try {
      const parsed = transferIface.parseLog(log);
      if (parsed && same(parsed.args.from, user.walletAddress) && same(parsed.args.to, config.receiver)) transferred += parsed.args.value;
    } catch { /* ignore unrelated token logs */ }
  }
  const expectedRaw = ethers.parseUnits(String(expected), config.tokenDecimals);
  if (transferred !== expectedRaw) throw new HttpError(400, 'Confirmed SFP transfer amount does not exactly match the package price.');
  if (store.stakes().some((s) => same(s.txHash, txHash))) throw new HttpError(409, 'This transaction has already been processed.');

  const now = Date.now();
  const addMonths = (ts, m) => { const d = new Date(ts); d.setUTCMonth(d.getUTCMonth() + m); return d.getTime(); };
  const stake = store.addStake({
    id: store.uid('st'), userCode: user.referralCode, packageId: pkg.id, amount: expected,
    createdAt: now, status: 'active', earned: 0, source: 'onchain', txHash: String(txHash).toLowerCase(),
    lockEnd: Number(pkg.lockMonths) > 0 ? addMonths(now, Number(pkg.lockMonths)) : null,
    pkgSnap: { id: pkg.id, name: pkg.name, roiMin: pkg.roiMin, roiMax: pkg.roiMax, ctoMin: pkg.ctoMin, ctoMax: pkg.ctoMax, earlyExit: pkg.earlyExit },
  });
  pkg.sold = Number(pkg.sold) + 1;
  // Preserve the existing direct-referral bonus rules for on-chain package purchases.
  const settings = store.settings();
  let upline = store.userByCode(user.referredBy);
  for (let level = 1; upline && level <= settings.directBonus.length; level++, upline = store.userByCode(upline.referredBy)) {
    if (upline.isRoot || upline.blocked) continue;
    const pct = settings.directBonus.find((d) => d.level === level)?.pct || 0;
    if (!pct || eng.selfBizOf(upline.referralCode) < settings.terms.validCount) continue;
    store.credit(upline, 'income', (expected * pct) / 100, 'DIRECT', { note: `Direct bonus L${level} from ${user.referralCode}`, ref: stake.id, key: `direct:${stake.id}:${upline.referralCode}` });
  }
  store.audit({ action: 'ONCHAIN_PACKAGE_PURCHASE', member: user.referralCode, packageId: pkg.id, amount: expected, reason: `SFP payment verified: ${txHash}` });
  store.save();
  return { stake, alreadyProcessed: false };
}