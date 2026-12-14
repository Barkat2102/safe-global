import * as store from '../services/store.js';
import * as chain from '../services/chain.js';
import * as wd from '../services/withdrawals.js';
import * as demo from '../services/demo-withdraw.js';
import { config } from '../config/env.js';
import {
  HttpError,
  asyncHandler,
  isTxHash,
  r4,
} from '../utils/helpers.js';

const EXPLORER = {
  56: 'https://bscscan.com',
  97: 'https://testnet.bscscan.com',
};

const isAddr = (value) =>
  /^0x[a-fA-F0-9]{40}$/.test(String(value || ''));

const pubUser = (user) => ({
  fullName: user.fullName || user.name || user.referralCode,
  referralCode: user.referralCode,
  walletAddress: user.walletAddress,
  depositBalance: user.depositBalance,
  incomeBalance: user.incomeBalance,
  totalIncome: user.totalIncome,
  totalWithdrawn: user.totalWithdrawn,
  rank: user.rank,
  createdAt: user.createdAt,
});

const requireOnchain = () => {
  if (demo.demoEnabled()) return;

  if (!config.withdrawOnchain) {
    throw new HttpError(
      503,
      'Vault withdrawal is not configured. Check backend environment settings.'
    );
  }
};

const vaultInfo = () => (
  demo.demoEnabled()
    ? demo.demoVaultInfo()
    : {
        address: config.vaultAddress,
        chainId: config.chainId,
        decimals: config.tokenDecimals,
        symbol: store.settings().terms.tokenSymbol || 'SFP',
        explorer: EXPLORER[config.chainId] || null,
        claimWindowMin: config.claimWindowMin,
      }
);

const mineWithdrawal = (req, id) => {
  const withdrawal = store.withdrawals().find(
    (item) =>
      item.id === id &&
      item.userCode === req.user.referralCode
  );

  if (!withdrawal) {
    throw new HttpError(404, 'Withdrawal not found.');
  }

  return withdrawal;
};

const voucherFor = (withdrawal) =>
  demo.isDemoWithdrawal(withdrawal)
    ? demo.demoVoucher(withdrawal)
    : chain.signVoucher({
        id: withdrawal.vaultId,
        to: withdrawal.address,
        amount: withdrawal.net,
        deadline: withdrawal.deadline,
      });

/** GET /me/wallet */
export const wallet = asyncHandler(async (req, res) => {
  const code = req.user.referralCode;
  const isDemo = demo.demoEnabled();

  let vault = null;
  let vaultError = null;

  if (isDemo) {
    vault = demo.demoVaultInfo();
  } else if (config.withdrawOnchain) {
    try {
      vault = {
        ...vaultInfo(),
        ...(await chain.vaultStatus()),
      };

      if (vault.paused) {
        vaultError = 'Withdrawal vault is paused.';
      } else if (!vault.signerMatches) {
        vaultError = 'Vault signer does not match backend signer.';
      }
    } catch (error) {
      vaultError = error.message;
    }
  }

  const configured = isDemo || Boolean(
    config.withdrawOnchain &&
    vault &&
    !vault.paused &&
    vault.signerMatches
  );

  res.json({
    success: true,
    user: pubUser(req.user),
    terms: store.settings().terms,
    depositMode: config.depositMode,
    receiver: config.receiver || null,
    payment: {
      enabled: Boolean(config.tokenAddress && config.receiver),
      chainId: config.chainId,
      tokenAddress: config.tokenAddress || null,
      receiver: config.receiver || null,
      decimals: config.tokenDecimals,
      minConfirmations: config.minConfirmations,
      symbol: store.settings().terms.tokenSymbol || 'SFP',
    },
    withdrawMode: configured ? 'onchain' : 'manual',
    withdrawConfigured: configured,
    withdrawDemo: isDemo,
    vault,
    vaultError,
    deposits: store.deposits()
      .filter((item) => item.userCode === code)
      .sort((a, b) => b.ts - a.ts),
    withdrawals: store.withdrawals()
      .filter((item) => item.userCode === code)
      .sort((a, b) => b.ts - a.ts),
  });
});

/** POST /me/withdraw */
export const withdraw = asyncHandler(async (req, res) => {
  requireOnchain();

  const isDemo = demo.demoEnabled();
  const terms = store.settings().terms;
  const user = req.user;

  if (!terms.withdrawalsOpen) {
    throw new HttpError(403, 'Withdrawals are temporarily closed.');
  }

  const amount = r4(Number(req.body?.amount));
  const address = String(req.body?.address || '').trim();

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new HttpError(400, 'Enter a valid withdrawal amount.');
  }

  if (!isAddr(address)) {
    throw new HttpError(400, 'Connect a valid BNB Smart Chain wallet.');
  }

  // Only the wallet registered to this account can receive the voucher.
  if (
    !user.walletAddress ||
    address.toLowerCase() !== user.walletAddress.toLowerCase()
  ) {
    throw new HttpError(
      403,
      'Connected wallet does not match your registered wallet.'
    );
  }

  if (amount < Number(terms.minWithdraw)) {
    throw new HttpError(
      400,
      `Minimum withdrawal is ${terms.minWithdraw} ${terms.tokenSymbol}.`
    );
  }

  if (amount > Number(user.incomeBalance || 0)) {
    throw new HttpError(400, 'Amount exceeds your income balance.');
  }

  const checkOpen = () => {
    const existing = wd.awaitingList().find(
      (item) => item.userCode === user.referralCode
    );

    if (existing) {
      throw new HttpError(
        409,
        'You already have a withdrawal waiting for wallet confirmation.',
        { withdrawalId: existing.id }
      );
    }
  };

  checkOpen();

  const fee = r4(
    (amount * Number(terms.withdrawFeePct || 0)) / 100
  );

  const net = r4(amount - fee);

  if (!(net > 0)) {
    throw new HttpError(400, 'Withdrawal amount is too small after fee.');
  }

  let startBlock = null;

  if (!isDemo) {
    // Verify the deployed vault, its signer and its liquidity.
    const [vault, block] = await Promise.all([
      chain.vaultStatus(),
      chain.latestBlock(),
    ]);

    startBlock = block;

    if (vault.paused) {
      throw new HttpError(503, 'Withdrawal vault is paused.');
    }

    if (!vault.signerMatches) {
      throw new HttpError(503, 'Backend signer does not match vault signer.');
    }

    checkOpen();

    if (amount > Number(user.incomeBalance || 0)) {
      throw new HttpError(400, 'Insufficient income balance.');
    }

    if (
      Number(vault.balance) <
      r4(net + wd.awaitingTotal())
    ) {
      throw new HttpError(
        503,
        'Withdrawal vault has insufficient SFP liquidity.'
      );
    }
  }

  const id = store.uid('wd');
  const deadline =
    Math.floor(Date.now() / 1000) +
    Number(config.claimWindowMin) * 60;

  const withdrawal = store.addWithdrawal({
    id,
    mode: 'onchain',
    demo: isDemo,
    userCode: user.referralCode,
    amount,
    fee,
    net,
    address: address.toLowerCase(),
    status: 'awaiting_claim',
    ts: Date.now(),
    txHash: null,
    vaultId: isDemo ? demo.demoMarker(id) : chain.voucherId(id),
    deadline,
    startBlock,
    note: isDemo ? 'Demo withdrawal - no SFP is transferred' : undefined,
  });

  // Reserve the gross withdrawal amount, including the fee.
  store.credit(
    user,
    'income',
    -amount,
    'WITHDRAW',
    {
      note: `On-chain withdrawal (${terms.withdrawFeePct}% fee)${isDemo ? ' - demo' : ''}`,
      ref: withdrawal.id,
      key: `wdr-debit:${withdrawal.id}`,
    }
  );

  try {
    const voucher = await voucherFor(withdrawal);

    store.audit({
      action: 'WITHDRAWAL_VOUCHER_CREATED',
      admin: 'system',
      withdrawal: withdrawal.id,
      member: user.referralCode,
      net,
    });

    store.save();

    res.json({
      success: true,
      withdrawal,
      voucher,
      vault: vaultInfo(),
      user: pubUser(user),
      message: 'Withdrawal created. Confirm the claim in your wallet.',
    });
  } catch (error) {
    // Signing failed before a voucher was issued.
    wd.expire(withdrawal);
    throw error;
  }
});

/**
 * Cancel a pending DEMO withdrawal (member closed / rejected the wallet popup): the reserved amount
 * goes straight back to the income balance.
 * Real vault withdrawals cannot be cancelled early: the signed voucher stays valid until its deadline,
 * so the refund only happens after expiry (withdrawal watcher).
 */
const cancelWithdrawal = (req, res) => {
  const withdrawal = mineWithdrawal(req, req.params.id);

  if (!demo.isDemoWithdrawal(withdrawal)) {
    throw new HttpError(
      409,
      'A vault withdrawal can only be released after its claim window expires.'
    );
  }

  if (withdrawal.status !== 'awaiting_claim') {
    throw new HttpError(
      400,
      `This withdrawal is ${withdrawal.status}.`
    );
  }

  withdrawal.status = 'cancelled';
  withdrawal.demo = true;
  withdrawal.cancelledAt = Date.now();
  withdrawal.note = 'Cancelled by member - amount returned to income balance';

  store.credit(
    req.user,
    'income',
    withdrawal.amount,
    'WITHDRAW_REFUND',
    {
      note: 'Withdrawal cancelled - refunded',
      ref: withdrawal.id,
      key: `wdr:${withdrawal.id}`,
    }
  );

  store.audit({
    action: 'WITHDRAWAL_CANCELLED',
    admin: 'member',
    withdrawal: withdrawal.id,
    member: req.user.referralCode,
    net: withdrawal.net,
  });

  store.save();

  res.json({
    success: true,
    withdrawal,
    user: pubUser(req.user),
    message: 'Withdrawal cancelled. Your balance has been restored.',
  });
};

/** POST /me/withdraw/:id/voucher  (body { cancel: true } cancels a pending demo withdrawal) */
export const reissue = asyncHandler(async (req, res) => {
  requireOnchain();

  if (req.body?.cancel === true) {
    return cancelWithdrawal(req, res);
  }

  const withdrawal = mineWithdrawal(req, req.params.id);

  if (withdrawal.status !== 'awaiting_claim') {
    throw new HttpError(
      400,
      `This withdrawal is ${withdrawal.status}.`
    );
  }

  if (Date.now() / 1000 >= Number(withdrawal.deadline)) {
    throw new HttpError(
      410,
      'This claim has expired. The refund will be processed by the withdrawal watcher.'
    );
  }

  const voucher = await voucherFor(withdrawal);

  res.json({
    success: true,
    withdrawal,
    voucher,
    vault: vaultInfo(),
  });
});

/** POST /me/withdraw/:id/confirm */
export const confirm = asyncHandler(async (req, res) => {
  requireOnchain();

  const withdrawal = mineWithdrawal(req, req.params.id);
  const txHash = String(req.body?.txHash || '').trim();

  if (withdrawal.status === 'paid') {
    return res.json({
      success: true,
      withdrawal,
      user: pubUser(req.user),
    });
  }

  if (withdrawal.status !== 'awaiting_claim') {
    throw new HttpError(
      400,
      `This withdrawal is ${withdrawal.status}.`
    );
  }

  if (!isTxHash(txHash)) {
    throw new HttpError(400, 'Invalid transaction hash.');
  }

  const duplicate = store.withdrawals().some(
    (item) =>
      item.id !== withdrawal.id &&
      String(item.txHash || '').toLowerCase() === txHash.toLowerCase()
  );

  if (duplicate) {
    throw new HttpError(
      409,
      'This transaction has already been used.'
    );
  }

  const isDemo = demo.isDemoWithdrawal(withdrawal);

  const verified = isDemo
    ? await demo.verifyDemoClaim(txHash, {
        id: withdrawal.vaultId,
        to: withdrawal.address,
      })
    : await chain.verifyVaultClaim(txHash, {
        id: withdrawal.vaultId,
        to: withdrawal.address,
        amount: withdrawal.net,
      });

  wd.markPaid(
    withdrawal,
    verified.txHash,
    verified.blockNumber,
    req.user.referralCode
  );

  if (isDemo) {
    withdrawal.demo = true;
    withdrawal.note = 'Demo withdrawal - no SFP was transferred';
    store.save();
  }

  res.json({
    success: true,
    withdrawal,
    user: pubUser(req.user),
    message: isDemo
      ? 'Demo withdrawal confirmed on BNB Smart Chain (no SFP transferred).'
      : 'SFP withdrawal confirmed on BNB Smart Chain.',
    explorerUrl: `${EXPLORER[config.chainId]}/tx/${verified.txHash}`,
  });
});