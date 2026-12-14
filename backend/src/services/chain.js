// import { ethers } from 'ethers';
// import { config } from '../config/env.js';
// import { HttpError, isTxHash } from '../utils/helpers.js';

// const iface = new ethers.Interface(['event Transfer(address indexed from, address indexed to, uint256 value)']);
// let provider;
// const prov = () => (provider ||= new ethers.JsonRpcProvider(config.rpcUrl, config.chainId, { staticNetwork: true }));

// /** Verify one exact BEP-20 Transfer log for a package purchase. */
// export async function verifySfpPayment(txHash, fromWallet, expectedAmount) {
//   if (!config.onchainPaymentsEnabled) throw new HttpError(503, 'Direct on-chain package payments are disabled.');
//   if (!config.tokenAddress || !config.receiver) throw new HttpError(503, 'Set SFP_TOKEN_ADDRESS and DEPOSIT_RECEIVER_ADDRESS in backend/.env.');
//   if (!/^0x[a-fA-F0-9]{40}$/.test(config.tokenAddress) || !/^0x[a-fA-F0-9]{40}$/.test(config.receiver)) throw new HttpError(503, 'Invalid SFP token or receiver address configuration.');
//   if (!isTxHash(txHash)) throw new HttpError(400, 'Invalid transaction hash.');
//   if (!/^0x[a-fA-F0-9]{40}$/.test(String(fromWallet || ''))) throw new HttpError(400, 'Your account wallet address is invalid.');
//   const network = await prov().getNetwork();
//   if (Number(network.chainId) !== Number(config.chainId)) throw new HttpError(503, `RPC network mismatch. Expected ${config.chainId}, received ${network.chainId}.`);
//   const receipt = await prov().getTransactionReceipt(txHash);
//   if (!receipt) throw new HttpError(404, 'Transaction is not mined yet.');
//   if (receipt.status !== 1) throw new HttpError(400, 'Transaction failed on-chain.');
//   const latest = await prov().getBlockNumber();
//   const confirmations = latest - receipt.blockNumber + 1;
//   if (confirmations < config.minConfirmations) throw new HttpError(409, `Waiting for confirmations (${confirmations}/${config.minConfirmations}).`);
//   const expected = ethers.parseUnits(String(expectedAmount), config.tokenDecimals);
//   const sender = fromWallet.toLowerCase();
//   const receiver = config.receiver.toLowerCase();
//   const token = config.tokenAddress.toLowerCase();
//   const matches = [];
//   for (let i = 0; i < receipt.logs.length; i++) {
//     const log = receipt.logs[i];
//     if (log.address.toLowerCase() !== token) continue;
//     let event;
//     try { event = iface.parseLog(log); } catch { continue; }
//     if (event?.name !== 'Transfer') continue;
//     if (String(event.args.from).toLowerCase() !== sender) continue;
//     if (String(event.args.to).toLowerCase() !== receiver) continue;
//     if (event.args.value === expected) matches.push({ logIndex: log.index ?? i, amount: ethers.formatUnits(event.args.value, config.tokenDecimals) });
//   }
//   if (matches.length !== 1) throw new HttpError(400, matches.length ? 'Transaction contains multiple matching payment transfers. Use a transaction with one exact package payment.' : 'No exact SFP package payment was found. Check token, sender, receiver and amount.');
//   return { amount: Number(matches[0].amount), chainId: Number(config.chainId), txHash: txHash.toLowerCase(), tokenAddress: config.tokenAddress.toLowerCase(), from: sender, to: receiver, blockNumber: receipt.blockNumber, logIndex: matches[0].logIndex, confirmations };
// }

// const EXPLORERS = { 56: 'https://bscscan.com', 97: 'https://testnet.bscscan.com' };
// export const explorerBase = () => EXPLORERS[Number(config.chainId)] || null;
// export const _setProviderForTests = (p) => { provider = p; };

// /**
//  * Admin re-check of a package payment straight from the BSC node (same data BscScan shows).
//  * Never throws for business problems: it returns { state, message, ... } where state is
//  * verified | pending | failed | mismatch | error.
//  */
// export async function inspectSfpPayment({ txHash, from, expectedAmount, token, receiver }) {
//   const out = (state, message, extra = {}) => ({ state, message, ...extra });
//   const addr = /^0x[a-f0-9]{40}$/;
//   token = String(token || config.tokenAddress || '').toLowerCase();
//   receiver = String(receiver || config.receiver || '').toLowerCase();
//   const sender = String(from || '').toLowerCase();
//   if (!isTxHash(txHash)) return out('error', 'The stored transaction hash is not valid.');
//   if (!addr.test(token) || !addr.test(receiver)) return out('error', 'SFP token / receiver address is not configured (SFP_TOKEN_ADDRESS, DEPOSIT_RECEIVER_ADDRESS in backend/.env).');
//   let receipt; let latest;
//   try { receipt = await prov().getTransactionReceipt(txHash); latest = await prov().getBlockNumber(); }
//   catch (e) { return out('error', `Could not reach the BSC node: ${e.shortMessage || e.message}`); }
//   if (!receipt) return out('pending', 'Transaction not found / not mined yet on BSC.');
//   if (receipt.status !== 1) return out('failed', 'Transaction FAILED on-chain - no tokens were moved.', { blockNumber: receipt.blockNumber });
//   const confirmations = latest - receipt.blockNumber + 1;
//   let minedAt = null;
//   try { const b = await prov().getBlock(receipt.blockNumber); minedAt = b?.timestamp ? b.timestamp * 1000 : null; } catch { /* optional */ }
//   const transfers = [];
//   for (const log of receipt.logs) {
//     if (log.address.toLowerCase() !== token) continue;
//     let ev; try { ev = iface.parseLog(log); } catch { continue; }
//     if (ev?.name !== 'Transfer') continue;
//     transfers.push({ from: String(ev.args.from).toLowerCase(), to: String(ev.args.to).toLowerCase(), raw: ev.args.value });
//   }
//   const expected = ethers.parseUnits(Number(expectedAmount).toFixed(4), config.tokenDecimals);
//   const shown = transfers.filter((t) => t.to === receiver || t.from === sender).slice(0, 5)
//     .map((t) => ({ from: t.from, to: t.to, amount: Number(ethers.formatUnits(t.raw, config.tokenDecimals)) }));
//   const base = { blockNumber: receipt.blockNumber, confirmations, minedAt, transfers: shown };
//   const exact = transfers.filter((t) => t.from === sender && t.to === receiver && t.raw === expected);
//   if (!exact.length) {
//     const toReceiver = transfers.filter((t) => t.to === receiver);
//     if (!toReceiver.length) return out('mismatch', 'This transaction has no SFP transfer to the platform address.', base);
//     const t = toReceiver[0];
//     return out('mismatch', `A transfer to the platform address exists, but it does not match: expected ${expectedAmount} SFP from the member wallet, found ${Number(ethers.formatUnits(t.raw, config.tokenDecimals))} SFP from ${t.from.slice(0, 6)}...${t.from.slice(-4)}.`, base);
//   }
//   if (confirmations < config.minConfirmations) return out('pending', `Payment found, waiting for confirmations (${confirmations}/${config.minConfirmations}).`, base);
//   return out('verified', `Confirmed on BSC: ${expectedAmount} SFP sent from the member wallet to the platform address (block ${receipt.blockNumber}, ${confirmations} confirmations).`, base);
// }

// // Existing wallet-deposit verification remains available for the Wallet tab.
// export async function verifySfpDeposit(txHash, fromWallet) {
//   if (!config.tokenAddress || !config.receiver) throw new HttpError(503, 'On-chain deposits are not configured.');
//   if (!isTxHash(txHash)) throw new HttpError(400, 'Invalid transaction hash.');
//   const receipt = await prov().getTransactionReceipt(txHash);
//   if (!receipt) throw new HttpError(404, 'Transaction not found yet.');
//   if (receipt.status !== 1) throw new HttpError(400, 'That transaction failed on-chain.');
//   const latest = await prov().getBlockNumber();
//   const confirmations = latest - receipt.blockNumber + 1;
//   if (confirmations < config.minConfirmations) throw new HttpError(409, `Waiting for confirmations (${confirmations}/${config.minConfirmations}).`);
//   let total = 0n;
//   for (const log of receipt.logs) {
//     if (log.address.toLowerCase() !== config.tokenAddress.toLowerCase()) continue;
//     let ev; try { ev = iface.parseLog(log); } catch { continue; }
//     if (ev?.name === 'Transfer' && String(ev.args.to).toLowerCase() === config.receiver.toLowerCase() && String(ev.args.from).toLowerCase() === String(fromWallet).toLowerCase()) total += ev.args.value;
//   }
//   if (total === 0n) throw new HttpError(400, 'No SFP transfer from your wallet to the platform address was found.');
//   return Number(ethers.formatUnits(total, config.tokenDecimals));
// }

// // ---------------------------------------------------------------------------------------------
// // On-chain withdrawals (SFPVault). The backend signs a one-time voucher; the member's wallet claims it.
// // ---------------------------------------------------------------------------------------------
// const vaultIface = new ethers.Interface([
//   'event Claimed(bytes32 indexed id, address indexed to, uint256 amount)',
//   'function claimed(bytes32) view returns (bool)',
//   'function signer() view returns (address)',
//   'function paused() view returns (bool)',
// ]);
// const VOUCHER_TYPES = { Withdraw: [{ name: 'id', type: 'bytes32' }, { name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' }, { name: 'deadline', type: 'uint256' }] };
// let signerWallet;
// const signer = () => (signerWallet ||= new ethers.Wallet(config.withdrawSignerKey.startsWith('0x') ? config.withdrawSignerKey : `0x${config.withdrawSignerKey}`));
// const vault = () => new ethers.Contract(config.vaultAddress, vaultIface, prov());
// const token = () => new ethers.Contract(config.tokenAddress, ['function balanceOf(address) view returns (uint256)'], prov());
// const needVault = () => { if (!config.withdrawOnchain) throw new HttpError(503, 'On-chain withdrawals are not configured.'); };

// export const toRaw = (amount) => ethers.parseUnits(Number(amount).toFixed(4), config.tokenDecimals);
// export const voucherId = (withdrawalId) => ethers.id(String(withdrawalId));
// export const latestBlock = () => prov().getBlockNumber();

// /** Token balance of the vault = how much can be claimed right now. */
// export async function vaultLiquidity() {
//   needVault();
//   if (!/^0x[a-fA-F0-9]{40}$/.test(config.tokenAddress)) throw new HttpError(503, 'Set SFP_TOKEN_ADDRESS in backend/.env.');
//   return Number(ethers.formatUnits(await token().balanceOf(config.vaultAddress), config.tokenDecimals));
// }

// export async function vaultStatus() {
//   needVault();
//   const [balance, paused, onchainSigner] = await Promise.all([vaultLiquidity(), vault().paused(), vault().signer()]);
//   return { address: config.vaultAddress, balance, paused, signer: onchainSigner, signerMatches: String(onchainSigner).toLowerCase() === signer().address.toLowerCase() };
// }

// /** EIP-712 voucher: only `to` can use it (contract checks msg.sender), only once, only before `deadline`. */
// export async function signVoucher({ id, to, amount, deadline }) {
//   needVault();
//   const message = { id, to, amount: toRaw(amount), deadline: BigInt(deadline) };
//   const signature = await signer().signTypedData({ name: 'SFPVault', version: '1', chainId: config.chainId, verifyingContract: config.vaultAddress }, VOUCHER_TYPES, message);
//   return { id, to, amount: message.amount.toString(), deadline: Number(deadline), signature, vault: config.vaultAddress, chainId: config.chainId };
// }

// export async function isClaimed(id) { needVault(); return vault().claimed(id); }

// /** Find the claim transaction of a voucher (used when the member closed the browser before we saw it). */
// export async function findClaimTx(id, fromBlock) {
//   needVault();
//   const logs = await vault().queryFilter(vault().filters.Claimed(id), Math.max(0, Number(fromBlock) || 0), 'latest');
//   return logs.length ? { txHash: logs[0].transactionHash, blockNumber: logs[0].blockNumber } : null;
// }

// /** Verify that `txHash` is the vault's Claimed event for exactly this withdrawal (id, wallet, amount). */
// export async function verifyVaultClaim(txHash, { id, to, amount }) {
//   needVault();
//   if (!isTxHash(txHash)) throw new HttpError(400, 'Invalid transaction hash.');
//   const receipt = await prov().getTransactionReceipt(txHash);
//   if (!receipt) throw new HttpError(404, 'Transaction is not mined yet.');
//   if (receipt.status !== 1) throw new HttpError(400, 'The claim transaction failed on-chain.');
//   const confirmations = (await prov().getBlockNumber()) - receipt.blockNumber + 1;
//   if (confirmations < config.minConfirmations) throw new HttpError(409, `Waiting for confirmations (${confirmations}/${config.minConfirmations}).`);
//   const want = toRaw(amount);
//   for (const log of receipt.logs) {
//     if (log.address.toLowerCase() !== config.vaultAddress.toLowerCase()) continue;
//     let ev; try { ev = vaultIface.parseLog(log); } catch { continue; }
//     if (ev?.name !== 'Claimed' || ev.args.id !== id) continue;
//     if (String(ev.args.to).toLowerCase() === String(to).toLowerCase() && ev.args.amount === want) return { txHash: txHash.toLowerCase(), blockNumber: receipt.blockNumber, confirmations };
//   }
//   throw new HttpError(400, 'This transaction is not the claim for this withdrawal (vault, wallet or amount does not match).');
// }


import { ethers } from 'ethers';
import { config } from '../config/env.js';
import { HttpError, isTxHash } from '../utils/helpers.js';

// ============================================================
// PROVIDER
// ============================================================

let provider;

const prov = () => (
  provider ||= new ethers.JsonRpcProvider(
    config.rpcUrl,
    config.chainId,
    { staticNetwork: true }
  )
);

const iface = new ethers.Interface([
  'event Transfer(address indexed from, address indexed to, uint256 value)',
]);

const EXPLORERS = {
  56: 'https://bscscan.com',
  97: 'https://testnet.bscscan.com',
};

export const explorerBase = () =>
  EXPLORERS[Number(config.chainId)] || null;

export const _setProviderForTests = (p) => {
  provider = p;
};

// ============================================================
// PACKAGE PURCHASE VERIFICATION
// ============================================================

export async function verifySfpPayment(
  txHash,
  fromWallet,
  expectedAmount
) {
  if (!config.onchainPaymentsEnabled) {
    throw new HttpError(
      503,
      'Direct on-chain package payments are disabled.'
    );
  }

  if (!config.tokenAddress || !config.receiver) {
    throw new HttpError(
      503,
      'Set SFP_TOKEN_ADDRESS and DEPOSIT_RECEIVER_ADDRESS.'
    );
  }

  if (
    !ethers.isAddress(config.tokenAddress) ||
    !ethers.isAddress(config.receiver)
  ) {
    throw new HttpError(
      503,
      'Invalid SFP token or receiver address configuration.'
    );
  }

  if (!isTxHash(txHash)) {
    throw new HttpError(400, 'Invalid transaction hash.');
  }

  if (!ethers.isAddress(String(fromWallet || ''))) {
    throw new HttpError(400, 'Your account wallet address is invalid.');
  }

  const network = await prov().getNetwork();

  if (Number(network.chainId) !== Number(config.chainId)) {
    throw new HttpError(
      503,
      `RPC network mismatch. Expected ${config.chainId}, received ${network.chainId}.`
    );
  }

  const receipt = await prov().getTransactionReceipt(txHash);

  if (!receipt) {
    throw new HttpError(404, 'Transaction is not mined yet.');
  }

  if (receipt.status !== 1) {
    throw new HttpError(400, 'Transaction failed on-chain.');
  }

  const latest = await prov().getBlockNumber();
  const confirmations = latest - receipt.blockNumber + 1;

  if (confirmations < config.minConfirmations) {
    throw new HttpError(
      409,
      `Waiting for confirmations (${confirmations}/${config.minConfirmations}).`
    );
  }

  const expected = ethers.parseUnits(
    String(expectedAmount),
    config.tokenDecimals
  );

  const sender = fromWallet.toLowerCase();
  const receiver = config.receiver.toLowerCase();
  const tokenAddress = config.tokenAddress.toLowerCase();

  const matches = [];

  for (let i = 0; i < receipt.logs.length; i++) {
    const log = receipt.logs[i];

    if (log.address.toLowerCase() !== tokenAddress) continue;

    let event;

    try {
      event = iface.parseLog(log);
    } catch {
      continue;
    }

    if (event?.name !== 'Transfer') continue;

    if (
      String(event.args.from).toLowerCase() !== sender ||
      String(event.args.to).toLowerCase() !== receiver
    ) {
      continue;
    }

    if (event.args.value === expected) {
      matches.push({
        logIndex: log.index ?? i,
        amount: ethers.formatUnits(
          event.args.value,
          config.tokenDecimals
        ),
      });
    }
  }

  if (matches.length !== 1) {
    throw new HttpError(
      400,
      matches.length
        ? 'Multiple matching package payment transfers found.'
        : 'No exact SFP package payment was found.'
    );
  }

  return {
    amount: Number(matches[0].amount),
    chainId: Number(config.chainId),
    txHash: txHash.toLowerCase(),
    tokenAddress,
    from: sender,
    to: receiver,
    blockNumber: receipt.blockNumber,
    logIndex: matches[0].logIndex,
    confirmations,
  };
}

// ============================================================
// DEPOSIT VERIFICATION
// ============================================================

export async function verifySfpDeposit(txHash, fromWallet) {
  if (!config.tokenAddress || !config.receiver) {
    throw new HttpError(
      503,
      'On-chain deposits are not configured.'
    );
  }

  if (!isTxHash(txHash)) {
    throw new HttpError(400, 'Invalid transaction hash.');
  }

  const receipt = await prov().getTransactionReceipt(txHash);

  if (!receipt) {
    throw new HttpError(404, 'Transaction not found yet.');
  }

  if (receipt.status !== 1) {
    throw new HttpError(400, 'That transaction failed on-chain.');
  }

  const latest = await prov().getBlockNumber();
  const confirmations = latest - receipt.blockNumber + 1;

  if (confirmations < config.minConfirmations) {
    throw new HttpError(
      409,
      `Waiting for confirmations (${confirmations}/${config.minConfirmations}).`
    );
  }

  let total = 0n;

  for (const log of receipt.logs) {
    if (
      log.address.toLowerCase() !==
      config.tokenAddress.toLowerCase()
    ) {
      continue;
    }

    let event;

    try {
      event = iface.parseLog(log);
    } catch {
      continue;
    }

    if (
      event?.name === 'Transfer' &&
      String(event.args.to).toLowerCase() ===
        config.receiver.toLowerCase() &&
      String(event.args.from).toLowerCase() ===
        String(fromWallet).toLowerCase()
    ) {
      total += event.args.value;
    }
  }

  if (total === 0n) {
    throw new HttpError(
      400,
      'No SFP transfer from your wallet to the platform address was found.'
    );
  }

  return Number(
    ethers.formatUnits(total, config.tokenDecimals)
  );
}

// ============================================================
// ADMIN PACKAGE PAYMENT INSPECTION
// ============================================================

export async function inspectSfpPayment({
  txHash,
  from,
  expectedAmount,
  token,
  receiver,
}) {
  const out = (state, message, extra = {}) => ({
    state,
    message,
    ...extra,
  });

  token = String(token || config.tokenAddress || '').toLowerCase();
  receiver = String(receiver || config.receiver || '').toLowerCase();
  const sender = String(from || '').toLowerCase();

  if (!isTxHash(txHash)) {
    return out('error', 'Invalid stored transaction hash.');
  }

  if (!ethers.isAddress(token) || !ethers.isAddress(receiver)) {
    return out('error', 'Invalid SFP token or receiver configuration.');
  }

  let receipt;
  let latest;

  try {
    receipt = await prov().getTransactionReceipt(txHash);
    latest = await prov().getBlockNumber();
  } catch (error) {
    return out(
      'error',
      `Could not reach BSC node: ${error.message}`
    );
  }

  if (!receipt) {
    return out('pending', 'Transaction not mined yet.');
  }

  if (receipt.status !== 1) {
    return out('failed', 'Transaction failed on-chain.');
  }

  const confirmations = latest - receipt.blockNumber + 1;

  const transfers = [];

  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== token) continue;

    let event;

    try {
      event = iface.parseLog(log);
    } catch {
      continue;
    }

    if (event?.name !== 'Transfer') continue;

    transfers.push({
      from: String(event.args.from).toLowerCase(),
      to: String(event.args.to).toLowerCase(),
      raw: event.args.value,
    });
  }

  const expected = ethers.parseUnits(
    Number(expectedAmount).toFixed(4),
    config.tokenDecimals
  );

  const exact = transfers.filter(
    (item) =>
      item.from === sender &&
      item.to === receiver &&
      item.raw === expected
  );

  const shown = transfers
    .filter((item) => item.to === receiver || item.from === sender)
    .slice(0, 5)
    .map((item) => ({
      from: item.from,
      to: item.to,
      amount: Number(
        ethers.formatUnits(item.raw, config.tokenDecimals)
      ),
    }));

  const base = {
    blockNumber: receipt.blockNumber,
    confirmations,
    transfers: shown,
  };

  if (!exact.length) {
    return out(
      'mismatch',
      'No exact matching SFP payment found.',
      base
    );
  }

  if (confirmations < config.minConfirmations) {
    return out(
      'pending',
      'Waiting for payment confirmations.',
      base
    );
  }

  return out(
    'verified',
    'Package payment verified on BSC.',
    base
  );
}

// ============================================================
// ON-CHAIN WITHDRAWAL - SFP VAULT
// ============================================================

const vaultIface = new ethers.Interface([
  'event Claimed(bytes32 indexed id, address indexed to, uint256 amount)',
  'function claimed(bytes32) view returns (bool)',
  'function signer() view returns (address)',
  'function paused() view returns (bool)',
]);

const VOUCHER_TYPES = {
  Withdraw: [
    { name: 'id', type: 'bytes32' },
    { name: 'to', type: 'address' },
    { name: 'amount', type: 'uint256' },
    { name: 'deadline', type: 'uint256' },
  ],
};

let signerWallet;
let vaultChecked = false;

const signer = () => {
  if (!signerWallet) {
    const key = String(config.withdrawSignerKey || '');

    if (!key) {
      throw new HttpError(
        503,
        'WITHDRAW_SIGNER_PRIVATE_KEY is missing.'
      );
    }

    signerWallet = new ethers.Wallet(
      key.startsWith('0x') ? key : `0x${key}`
    );
  }

  return signerWallet;
};

const vault = () =>
  new ethers.Contract(
    config.vaultAddress,
    vaultIface,
    prov()
  );

const token = () =>
  new ethers.Contract(
    config.tokenAddress,
    ['function balanceOf(address) view returns (uint256)'],
    prov()
  );

const needVault = () => {
  if (!config.withdrawOnchain) {
    throw new HttpError(
      503,
      'On-chain withdrawals are not configured.'
    );
  }
};

export const toRaw = (amount) =>
  ethers.parseUnits(
    Number(amount).toFixed(4),
    config.tokenDecimals
  );

export const voucherId = (withdrawalId) =>
  ethers.id(String(withdrawalId));

export const latestBlock = () =>
  prov().getBlockNumber();

async function assertVaultContract() {
  if (vaultChecked) return;

  const code = await prov().getCode(config.vaultAddress);

  if (code === '0x') {
    throw new HttpError(
      503,
      'WITHDRAW_VAULT_ADDRESS is not a deployed SFPVault contract.'
    );
  }

  vaultChecked = true;
}

export async function vaultLiquidity() {
  needVault();
  await assertVaultContract();

  return Number(
    ethers.formatUnits(
      await token().balanceOf(config.vaultAddress),
      config.tokenDecimals
    )
  );
}

export async function vaultStatus() {
  needVault();
  await assertVaultContract();

  const [balance, paused, onchainSigner] = await Promise.all([
    vaultLiquidity(),
    vault().paused(),
    vault().signer(),
  ]);

  return {
    address: config.vaultAddress,
    balance,
    paused,
    signer: onchainSigner,
    signerMatches:
      String(onchainSigner).toLowerCase() ===
      signer().address.toLowerCase(),
  };
}

/** Create EIP-712 voucher for member wallet claim. */
export async function signVoucher({
  id,
  to,
  amount,
  deadline,
}) {
  needVault();

  if (!ethers.isAddress(to)) {
    throw new HttpError(400, 'Invalid withdrawal wallet.');
  }

  const status = await vaultStatus();

  if (status.paused || !status.signerMatches) {
    throw new HttpError(
      503,
      'Vault is paused or signer configuration does not match.'
    );
  }

  const message = {
    id,
    to,
    amount: toRaw(amount),
    deadline: BigInt(deadline),
  };

  const signature = await signer().signTypedData(
    {
      name: 'SFPVault',
      version: '1',
      chainId: config.chainId,
      verifyingContract: config.vaultAddress,
    },
    VOUCHER_TYPES,
    message
  );

  return {
    id,
    to,
    amount: message.amount.toString(),
    deadline: Number(deadline),
    signature,
    vault: config.vaultAddress,
    chainId: config.chainId,
  };
}

export async function isClaimed(id) {
  needVault();
  return vault().claimed(id);
}

/** Find claim transaction after member closes browser. */
export async function findClaimTx(id, fromBlock) {
  needVault();

  const logs = await vault().queryFilter(
    vault().filters.Claimed(id),
    Math.max(0, Number(fromBlock) || 0),
    'latest'
  );

  return logs.length
    ? {
        txHash: logs[0].transactionHash,
        blockNumber: logs[0].blockNumber,
      }
    : null;
}

/** Independently verify the member's claim receipt. */
export async function verifyVaultClaim(
  txHash,
  { id, to, amount }
) {
  needVault();

  if (!isTxHash(txHash)) {
    throw new HttpError(400, 'Invalid transaction hash.');
  }

  const receipt = await prov().getTransactionReceipt(txHash);

  if (!receipt) {
    throw new HttpError(404, 'Transaction is not mined yet.');
  }

  if (receipt.status !== 1) {
    throw new HttpError(
      400,
      'The claim transaction failed on-chain.'
    );
  }

  const confirmations =
    (await prov().getBlockNumber()) - receipt.blockNumber + 1;

  if (confirmations < config.minConfirmations) {
    throw new HttpError(
      409,
      `Waiting for confirmations (${confirmations}/${config.minConfirmations}).`
    );
  }

  const want = toRaw(amount);

  for (const log of receipt.logs) {
    if (
      log.address.toLowerCase() !==
      config.vaultAddress.toLowerCase()
    ) {
      continue;
    }

    let event;

    try {
      event = vaultIface.parseLog(log);
    } catch {
      continue;
    }

    if (event?.name !== 'Claimed') continue;
    if (event.args.id !== id) continue;

    if (
      String(event.args.to).toLowerCase() ===
        String(to).toLowerCase() &&
      event.args.amount === want
    ) {
      return {
        txHash: txHash.toLowerCase(),
        blockNumber: receipt.blockNumber,
        confirmations,
      };
    }
  }

  throw new HttpError(
    400,
    'Transaction does not match this withdrawal voucher.'
  );
}
