import { BrowserProvider, Contract, formatUnits, parseUnits } from 'ethers';

const ERC20_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function transfer(address to, uint256 value) returns (bool)',
];

export const hasWallet = () =>
  typeof window !== 'undefined' && Boolean(window.ethereum);

async function requestWallet() {
  if (!hasWallet()) {
    throw new Error('No wallet found. Install MetaMask or open this site in a supported wallet browser.');
  }

  const provider = new BrowserProvider(window.ethereum);
  const accounts = await provider.send('eth_requestAccounts', []);
  if (!accounts?.length) {
    throw new Error('Wallet connection was cancelled. Please connect your wallet and try again.');
  }

  const signer = await provider.getSigner();
  const address = (await signer.getAddress()).toLowerCase();

  return { address, signer, provider };
}

async function ensurePaymentNetwork(provider, chainId) {
  const expected = Number(chainId || 56);
  let network = await provider.getNetwork();

  if (Number(network.chainId) !== expected) {
    try {
      await provider.send('wallet_switchEthereumChain', [
        { chainId: `0x${expected.toString(16)}` },
      ]);
    } catch (error) {
      if (error?.code === 4902) {
        throw new Error('BNB Smart Chain is not added to your wallet. Add BNB Smart Chain and try again.');
      }
      throw new Error(`Please switch your wallet to BNB Smart Chain (Chain ID ${expected}).`);
    }

    // Re-read the network after the wallet switch before making any contract call.
    network = await provider.getNetwork();
    if (Number(network.chainId) !== expected) {
      throw new Error(`Wrong network. Please select BNB Smart Chain (Chain ID ${expected}).`);
    }
  }

  return network;
}

export async function connectWallet() {
  return requestWallet();
}

export async function getSfpWalletInfo({ payment, amount }) {
  if (!payment?.enabled || !payment.tokenAddress || !payment.receiver) {
    throw new Error('Direct SFP package payment is not configured by the server.');
  }

  const decimals = Number(payment.decimals);
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
    throw new Error('Invalid SFP token decimals in server configuration.');
  }

  const { address, signer, provider } = await requestWallet();
  await ensurePaymentNetwork(provider, payment.chainId);

  const token = new Contract(payment.tokenAddress, ERC20_ABI, provider);
  const balanceRaw = await token.balanceOf(address);
  const balance = formatUnits(balanceRaw, decimals);
  const requiredRaw = parseUnits(String(amount), decimals);

  return {
    address,
    signer,
    provider,
    balance,
    balanceRaw: balanceRaw.toString(),
    requiredRaw: requiredRaw.toString(),
    sufficient: balanceRaw >= requiredRaw,
  };
}

export async function sendSfpPackagePayment({ payment, amount }) {
  if (!payment?.enabled || !payment.tokenAddress || !payment.receiver) {
    throw new Error('Direct SFP package payment is not configured by the server.');
  }

  const decimals = Number(payment.decimals);
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
    throw new Error('Invalid SFP token decimals in server configuration.');
  }

  const { address, signer, provider } = await requestWallet();
  await ensurePaymentNetwork(provider, payment.chainId);

  const token = new Contract(payment.tokenAddress, ERC20_ABI, signer);
  const raw = parseUnits(String(amount), decimals);
  const balance = await token.balanceOf(address);

  if (balance < raw) {
    throw new Error(
      `Insufficient ${payment.symbol || 'SFP'} balance. Wallet balance: ${formatUnits(balance, decimals)}; required: ${amount}.`,
    );
  }

  // This is the point at which MetaMask opens the transaction confirmation popup.
  // User pays the BNB network gas for this standard BEP-20 transfer.
  const tx = await token.transfer(payment.receiver, raw);

  return {
    txHash: tx.hash,
    address,
    tx,
  };
}


// ---------------------------------------------------------------------------------------------
// On-chain withdrawal: the member's own wallet opens and claims the voucher from the SFPVault.
// ---------------------------------------------------------------------------------------------
const VAULT_ABI = ['function claim(bytes32 id, uint256 amount, uint256 deadline, bytes sig)'];

/** Step 1: open the wallet (connect popup) and make sure it is on the right chain. Returns the wallet address in use. */
export async function connectForWithdraw(chainId) {
  const { address, provider } = await requestWallet();
  await ensurePaymentNetwork(provider, chainId);
  return address;
}

/** Step 2: wallet popup with the claim transaction. The wallet must be the one the voucher was issued for. */
export async function claimFromVault({ voucher }) {
  const { address, signer, provider } = await requestWallet();
  await ensurePaymentNetwork(provider, voucher.chainId);
  if (address.toLowerCase() !== String(voucher.to).toLowerCase()) {
    throw new Error(`Switch your wallet to ${voucher.to.slice(0, 6)}…${voucher.to.slice(-4)} - this withdrawal was issued for that address.`);
  }
  const vault = new Contract(voucher.vault, VAULT_ABI, signer);
  const tx = await vault.claim(voucher.id, voucher.amount, voucher.deadline, voucher.signature);
  return { txHash: tx.hash, tx };
}

export const isUserRejected = (e) => e?.code === 4001 || e?.code === 'ACTION_REJECTED' || /user (rejected|denied)/i.test(String(e?.message || e?.info?.error?.message || ''));
export const explorerTx = (explorer, hash) => (explorer && hash ? `${explorer}/tx/${hash}` : null);