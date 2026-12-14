// backend/scripts/local-setup.js   -- 100% FREE local test chain (no faucet, no real BNB)
// 1) Terminal A:  cd local-chain && npx hardhat node          (keep it running)
// 2) Terminal B:  cd backend && node scripts/local-setup.js [member wallet addresses...]
// Deploys test SFP token + SFPVault on the local chain, funds the vault, gives each wallet free gas + test SFP,
// and points backend/.env at the local chain (a .env.bak-<time> backup is saved; use --restore to undo).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import 'dotenv/config';

const here = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.resolve(here, '../.env');
const RPC = 'http://127.0.0.1:8545';
const die = (m) => { console.error('[local] ' + m); process.exit(1); };

if (process.argv.includes('--restore')) {
  const baks = fs.readdirSync(path.dirname(envFile)).filter((f) => f.startsWith('.env.bak-')).sort();
  if (!baks.length) die('no .env backup found');
  fs.copyFileSync(path.resolve(path.dirname(envFile), baks[0]), envFile);   // oldest = original
  console.log('[local] restored .env from ' + baks[0]); process.exit(0);
}

const wallets = process.argv.slice(2).filter((a) => /^0x[a-fA-F0-9]{40}$/.test(a));
if (!wallets.length) wallets.push('0xE2Af51E1a855ee9D807dDa79b6B47e83380D034A');   // your dashboard wallet

const sk = String(process.env.WITHDRAW_SIGNER_PRIVATE_KEY || '').trim();
if (!/^(0x)?[a-fA-F0-9]{64}$/.test(sk)) die('WITHDRAW_SIGNER_PRIVATE_KEY missing in .env');
const signerAddr = new ethers.Wallet(sk.startsWith('0x') ? sk : '0x' + sk).address;

const provider = new ethers.JsonRpcProvider(RPC, 97, { staticNetwork: true, cacheTimeout: -1 });
try { await provider.getBlockNumber(); } catch { die('Local chain not running. In another terminal: cd local-chain && npx hardhat node'); }
// hardhat account #0 - its key is PUBLIC and only valid on local chains
const deployer = new ethers.Wallet('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80', provider);
const nm = new ethers.NonceManager(deployer);
const dp = (n) => ethers.parseUnits(String(n), 18);

const tokArt = JSON.parse(fs.readFileSync(path.resolve(here, '../contracts/TestSFP.json'), 'utf8'));
const vltArt = JSON.parse(fs.readFileSync(path.resolve(here, '../contracts/SFPVault.json'), 'utf8'));

const token = await new ethers.ContractFactory(tokArt.abi, tokArt.bytecode, nm).deploy(); await token.waitForDeployment();
const tokenAddr = await token.getAddress();
const vault = await new ethers.ContractFactory(vltArt.abi, vltArt.bytecode, nm).deploy(tokenAddr, signerAddr); await vault.waitForDeployment();
const vaultAddr = await vault.getAddress();
await (await token.mint(vaultAddr, dp(1000000))).wait();
console.log('token ' + tokenAddr + '\nvault ' + vaultAddr + '  (funded 1,000,000 SFP)');

for (const w of wallets) {
  await provider.send('hardhat_setBalance', [w, '0x' + (100n * 10n ** 18n).toString(16)]);   // 100 free gas coins
  await (await token.mint(w, dp(10000))).wait();
  console.log('wallet ' + w + ': 100 gas coins + 10,000 test SFP');
}

fs.copyFileSync(envFile, envFile + '.bak-' + Date.now());
let t = fs.readFileSync(envFile, 'utf8');
const set = (k, v) => { const re = new RegExp('^' + k + '=.*$', 'm'); t = re.test(t) ? t.replace(re, k + '=' + v) : t.replace(/\s*$/, '\n') + k + '=' + v + '\n'; };
set('BSC_CHAIN_ID', '97'); set('BSC_RPC_URL', RPC); set('SFP_TOKEN_ADDRESS', tokenAddr);
set('WITHDRAW_VAULT_ADDRESS', vaultAddr); set('MIN_CONFIRMATIONS', '1');
fs.writeFileSync(envFile, t);
console.log('\n.env updated. Restart backend (npm run dev), then in MetaMask use RPC ' + RPC + ' (chain id 97).');
console.log('Re-run this script whenever you restart the local chain (it starts empty each time).');