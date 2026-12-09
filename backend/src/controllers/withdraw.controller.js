import * as store from '../services/store.js';
import * as chain from '../services/chain.js';
import * as wd from '../services/withdrawals.js';
import { withdraw as manualWithdraw } from './member.controller.js';
import { config } from '../config/env.js';
import { HttpError, asyncHandler, isTxHash, paginate, r4 } from '../utils/helpers.js';

const pubUser = (u) => ({ fullName: u.fullName || u.name || u.referralCode, referralCode: u.referralCode, walletAddress: u.walletAddress, depositBalance: u.depositBalance, incomeBalance: u.incomeBalance, totalIncome: u.totalIncome, totalWithdrawn: u.totalWithdrawn, rank: u.rank, createdAt: u.createdAt });
const EXPLORER = { 56: 'https://bscscan.com', 97: 'https://testnet.bscscan.com' };
const vaultInfo = () => (config.withdrawOnchain ? { address: config.vaultAddress, chainId: config.chainId, decimals: config.tokenDecimals, symbol: store.settings().terms.tokenSymbol || 'SFP', explorer: EXPLORER[config.chainId] || null, claimWindowMin: config.claimWindowMin } : null);
const isAddr = (a) => /^0x[a-fA-F0-9]{40}$/.test(String(a || ''));
const mineW = (req, id) => { const w = store.withdrawals().find((x) => x.id === id && x.userCode === req.user.referralCode); if (!w) throw new HttpError(404, 'Withdrawal not found.'); return w; };
const voucherFor = (w) => chain.signVoucher({ id: w.vaultId, to: w.address, amount: w.net, deadline: w.deadline });

// GET /me/wallet - same data as before + withdraw mode and vault details
export const wallet = asyncHandler(async (req, res) => {
  const code = req.user.referralCode;
  res.json({
    success: true, user: pubUser(req.user), terms: store.settings().terms, depositMode: config.depositMode, receiver: config.receiver || null,
    withdrawMode: config.withdrawOnchain ? 'onchain' : 'manual', vault: vaultInfo(),
    deposits: store.deposits().filter((d) => d.userCode === code).sort((a, b) => b.ts - a.ts),
    withdrawals: store.withdrawals().filter((w) => w.userCode === code).sort((a, b) => b.ts - a.ts),
  });
});

// POST /me/withdraw - on-chain: check balances (account + vault), reserve the amount, return a voucher for the wallet to claim.
export const withdraw = asyncHandler(async (req, res, next) => {
  if (!config.withdrawOnchain) return manualWithdraw(req, res, next);
  const t = store.settings().terms; const u = req.user;
  if (!t.withdrawalsOpen) throw new HttpError(403, 'Withdrawals are temporarily closed.');
  const amount = r4(Number(req.body?.amount)); const address = String(req.body?.address || u.walletAddress).trim().toLowerCase();
  if (!isAddr(address)) throw new HttpError(400, 'Connect a valid BEP-20 wallet.');
  if (!(amount >= t.minWithdraw)) throw new HttpError(400, `Minimum withdrawal is ${t.minWithdraw} ${t.tokenSymbol}.`);
  if (amount > u.incomeBalance) throw new HttpError(400, 'Amount exceeds your income balance.');
  const alreadyOpen = () => wd.awaitingList().find((w) => w.userCode === u.referralCode);
  const dup = () => { const o = alreadyOpen(); if (o) throw new HttpError(409, 'You already have a withdrawal waiting to be claimed in your wallet. Claim it or wait until it expires.', { withdrawalId: o.id }); };
  dup();
  const fee = r4((amount * t.withdrawFeePct) / 100); const net = r4(amount - fee);
  if (!(net > 0)) throw new HttpError(400, 'Amount is too small after the fee.');
  // Blockchain check: the vault must really hold enough SFP for this and every other waiting claim.
  const [liquidity, startBlock] = await Promise.all([chain.vaultLiquidity(), chain.latestBlock()]);
  // Re-check after the awaits so two quick clicks can never reserve the balance twice.
  dup();
  if (amount > u.incomeBalance) throw new HttpError(400, 'Amount exceeds your income balance.');
  if (liquidity < r4(net + wd.awaitingTotal())) throw new HttpError(503, 'Withdrawal pool has low liquidity right now. Please try again later.');
  const id = store.uid('wd'); const deadline = Math.floor(Date.now() / 1000) + config.claimWindowMin * 60;
  const w = store.addWithdrawal({ id, mode: 'onchain', userCode: u.referralCode, amount, fee, net, address, status: 'awaiting_claim', ts: Date.now(), vaultId: chain.voucherId(id), deadline, startBlock });
  store.credit(u, 'income', -amount, 'WITHDRAW', { note: `On-chain withdrawal (${t.withdrawFeePct}% fee) - claim in wallet`, ref: w.id });
  res.json({ success: true, withdrawal: w, voucher: await voucherFor(w), vault: vaultInfo(), user: pubUser(u) });
});

// POST /me/withdraw/:id/voucher - fresh signature for a still-valid voucher (wallet popup was closed / rejected)
export const reissue = asyncHandler(async (req, res) => {
  const w = mineW(req, req.params.id);
  if (w.status !== 'awaiting_claim') throw new HttpError(400, `This withdrawal is ${w.status}.`);
  if (Date.now() / 1000 >= w.deadline) throw new HttpError(410, 'This claim has expired. The amount will be refunded to your income balance shortly.');
  res.json({ success: true, withdrawal: w, voucher: await voucherFor(w), vault: vaultInfo() });
});

// POST /me/withdraw/:id/confirm { txHash } - verify the claim transaction on-chain, then mark paid
export const confirm = asyncHandler(async (req, res) => {
  const w = mineW(req, req.params.id); const txHash = String(req.body?.txHash || '').trim();
  if (w.status === 'paid') return res.json({ success: true, withdrawal: w, user: pubUser(req.user) });
  if (w.status !== 'awaiting_claim') throw new HttpError(400, `This withdrawal is ${w.status}.`);
  if (!isTxHash(txHash)) throw new HttpError(400, 'Invalid transaction hash.');
  if (store.withdrawals().some((x) => x.id !== w.id && x.txHash === txHash.toLowerCase())) throw new HttpError(409, 'This transaction belongs to another withdrawal.');
  const v = await chain.verifyVaultClaim(txHash, { id: w.vaultId, to: w.address, amount: w.net });
  wd.markPaid(w, v.txHash, v.blockNumber, req.user.referralCode);
  res.json({ success: true, withdrawal: w, user: pubUser(req.user) });
});

// GET /admin/withdrawals - every withdrawal (all statuses, tx hash, wallet) + vault health
export const adminList = asyncHandler(async (req, res) => {
  const s = String(req.query.status || 'all'); const q = String(req.query.q || '').trim().toLowerCase();
  const all = store.withdrawals();
  const list = all.filter((w) => (s === 'all' || w.status === s) && (!q || [w.userCode, w.txHash, w.address].some((x) => String(x || '').toLowerCase().includes(q)))).sort((a, b) => b.ts - a.ts).map((w) => ({ ...w, userName: store.userByCode(w.userCode)?.fullName }));
  const counts = {}; for (const w of all) counts[w.status] = (counts[w.status] || 0) + 1;
  let vault = null;
  if (config.withdrawOnchain) {
    vault = { ...vaultInfo(), awaiting: wd.awaitingTotal(), error: null };
    try { Object.assign(vault, await chain.vaultStatus()); } catch (e) { vault.error = e.message; }
  }
  res.json({ success: true, mode: config.withdrawOnchain ? 'onchain' : 'manual', explorer: EXPLORER[config.chainId] || null, vault, counts, totalPaid: r4(all.filter((w) => w.status === 'paid').reduce((a, w) => a + w.net, 0)), ...paginate(list, req.query.page, req.query.limit || 20) });
});