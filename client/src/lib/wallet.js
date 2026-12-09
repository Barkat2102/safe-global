import { BrowserProvider, Contract, formatUnits, parseUnits } from 'ethers';

const ERC20_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function transfer(address to, uint256 value) returns (bool)',
];

// ---------------------------------------------------------------------------------------------
// Multi-wallet support (EIP-6963 + legacy detection)
// ---------------------------------------------------------------------------------------------
const SAVED_KEY = 'sg_wallet_id';
const origin = () => (typeof window !== 'undefined' ? window.location.href : '');
const stripProto = (u) => u.replace(/^https?:\/\//, '');

// Wallets we always show in the popup. If one is not installed, the popup shows an Install button.
export const WALLET_CATALOG = [
  {
    id: 'metamask', name: 'MetaMask', color: '#f6851b',
    rdns: ['io.metamask', 'io.metamask.flask'],
    install: 'https://metamask.io/download/',
    deeplink: () => `https://metamask.app.link/dapp/${stripProto(origin())}`,
    match: (p) => p.isMetaMask && !p.isBraveWallet && !p.isTrust && !p.isTrustWallet && !p.isSafePal
      && !p.isCoinbaseWallet && !p.isRabby && !p.isOkxWallet && !p.isTokenPocket && !p.isBinance,
  },
  {
    id: 'safepal', name: 'SafePal', color: '#3b82f6',
    rdns: ['io.safepal', 'app.safepal', 'com.safepal', 'io.safepal.wallet'],
    install: 'https://www.safepal.com/download',
    global: () => window.safepalProvider,
    match: (p) => p.isSafePal,
  },
  {
    id: 'trust', name: 'Trust Wallet', color: '#0500ff',
    rdns: ['com.trustwallet.app'],
    install: 'https://trustwallet.com/download',
    deeplink: () => `https://link.trustwallet.com/open_url?coin_id=20000714&url=${encodeURIComponent(origin())}`,
    global: () => window.trustwallet,
    match: (p) => p.isTrust || p.isTrustWallet,
  },
  {
    id: 'binance', name: 'Binance Web3 Wallet', color: '#f0b90b',
    rdns: ['com.binance.w3w'],
    install: 'https://www.binance.com/en/web3wallet',
    match: (p) => p.isBinance,
  },
  {
    id: 'okx', name: 'OKX Wallet', color: '#111111',
    rdns: ['com.okex.wallet'],
    install: 'https://www.okx.com/download',
    global: () => window.okxwallet,
    match: (p) => p.isOkxWallet || p.isOKExWallet,
  },
  {
    id: 'coinbase', name: 'Coinbase Wallet', color: '#1652f0',
    rdns: ['com.coinbase.wallet'],
    install: 'https://www.coinbase.com/wallet/downloads',
    deeplink: () => `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(origin())}`,
    match: (p) => p.isCoinbaseWallet,
  },
  {
    id: 'tokenpocket', name: 'TokenPocket', color: '#2980fe',
    rdns: ['pro.tokenpocket'],
    install: 'https://www.tokenpocket.pro/en/download/app',
    match: (p) => p.isTokenPocket,
  },
  {
    id: 'rabby', name: 'Rabby Wallet', color: '#8697ff',
    rdns: ['io.rabby'],
    install: 'https://rabby.io/',
    match: (p) => p.isRabby,
  },
];

// ---- EIP-6963: wallets announce themselves, so several wallets can live in one browser ----
const announced = new Map(); // uuid -> { info, provider }
const listeners = new Set();
let discoveryStarted = false;

export function startWalletDiscovery() {
  if (discoveryStarted || typeof window === 'undefined') return;
  discoveryStarted = true;
  window.addEventListener('eip6963:announceProvider', (e) => {
    const d = e.detail;
    if (!d?.info?.uuid || !d?.provider) return;
    announced.set(d.info.uuid, d);
    listeners.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
  });
  window.dispatchEvent(new Event('eip6963:requestProvider'));
}
startWalletDiscovery();

/** Subscribe to "a new wallet appeared". Returns an unsubscribe function. */
export function onWalletsChanged(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function legacyProviders() {
  if (typeof window === 'undefined') return [];
  const list = [];
  const eth = window.ethereum;
  if (eth) (Array.isArray(eth.providers) && eth.providers.length ? eth.providers : [eth]).forEach((p) => list.push(p));
  ['safepalProvider', 'trustwallet', 'okxwallet'].forEach((k) => { if (window[k]) list.push(window[k]); });
  return [...new Set(list)];
}

/** Every wallet we know about with its install state. Installed wallets are listed first. */
export function getWallets() {
  if (typeof window === 'undefined') return [];
  startWalletDiscovery();
  const ann = [...announced.values()];
  const legacy = legacyProviders();
  const used = new Set();

  const rows = WALLET_CATALOG.map((w) => {
    let provider = null;
    let icon = null;
    const a = ann.find((x) => w.rdns.includes(x.info.rdns));
    if (a) { provider = a.provider; icon = a.info.icon; }
    if (!provider && w.global) { try { provider = w.global() || null; } catch { provider = null; } }
    if (!provider) provider = legacy.find((p) => { try { return w.match(p); } catch { return false; } }) || null;
    if (provider) used.add(provider);
    return { id: w.id, name: w.name, color: w.color, icon, installed: Boolean(provider), provider, install: w.install, deeplink: w.deeplink?.() || null };
  });

  // Wallets that announced themselves but are not in our catalog.
  ann.forEach((a) => {
    if (used.has(a.provider) || WALLET_CATALOG.some((w) => w.rdns.includes(a.info.rdns))) return;
    used.add(a.provider);
    rows.push({ id: `rdns:${a.info.rdns}`, name: a.info.name, color: '#64748b', icon: a.info.icon, installed: true, provider: a.provider, install: null, deeplink: null });
  });

  // In-app browsers / unknown wallets that only expose window.ethereum.
  const rest = legacy.find((p) => !used.has(p));
  if (rest && !rows.some((r) => r.installed)) {
    rows.unshift({ id: 'injected', name: 'Browser Wallet', color: '#64748b', icon: null, installed: true, provider: rest, install: null, deeplink: null });
  }

  return [...rows.filter((r) => r.installed), ...rows.filter((r) => !r.installed)];
}

export const hasWallet = () => getWallets().some((w) => w.installed);

const savedId = () => { try { return localStorage.getItem(SAVED_KEY); } catch { return null; } };
const saveId = (id) => { try { localStorage.setItem(SAVED_KEY, id); } catch { /* ignore */ } };

function pickProvider(walletId) {
  const wallets = getWallets();
  const installed = wallets.filter((w) => w.installed);
  if (!installed.length) {
    throw new Error('No wallet found. Install a wallet (MetaMask, SafePal, Trust Wallet…) or open this site in your wallet\'s in-app browser.');
  }
  if (walletId) {
    const w = wallets.find((x) => x.id === walletId);
    if (!w) throw new Error('Unknown wallet selected.');
    if (!w.installed) throw new Error(`${w.name} is not installed. Please install it first.`);
    return w;
  }
  // No explicit choice (deposit / withdraw screens): use the wallet the member signed in with.
  return installed.find((w) => w.id === savedId()) || installed[0];
}

/** eth_accounts of the previously used wallet, without opening a popup. */
export async function peekAccounts() {
  try {
    const id = savedId();
    const w = id && getWallets().find((x) => x.id === id && x.installed);
    if (!w) return [];
    return (await w.provider.request({ method: 'eth_accounts' })) || [];
  } catch { return []; }
}

async function requestWallet(walletId) {
  const w = pickProvider(walletId);
  const provider = new BrowserProvider(w.provider);
  const accounts = await provider.send('eth_requestAccounts', []);
  if (!accounts?.length) {
    throw new Error('Wallet connection was cancelled. Please connect your wallet and try again.');
  }

  const signer = await provider.getSigner();
  const address = (await signer.getAddress()).toLowerCase();
  saveId(w.id);

  return { address, signer, provider, walletId: w.id, walletName: w.name };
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

/** Connect a specific wallet (id from getWallets()). Without an id the last used / first installed wallet is used. */
export async function connectWallet(walletId) {
  return requestWallet(walletId);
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

  // This is the point at which the wallet opens the transaction confirmation popup.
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