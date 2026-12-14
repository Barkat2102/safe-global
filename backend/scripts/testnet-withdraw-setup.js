// backend/scripts/testnet-withdraw-setup.js
// BSC TESTNET (chain 97) only. Checks why "Withdraw on-chain" is unavailable, and fixes it:
//   1. checks RPC / chain id, 2. checks WITHDRAW_VAULT_ADDRESS is a real SFPVault contract,
//   3. deploys a new vault if not, 4. funds the vault with test SFP, 5. writes .env.
//
// Usage (from backend/):
//   node scripts/testnet-withdraw-setup.js                      -> diagnose only (spends nothing)
//   DEPLOYER_PRIVATE_KEY=0x... node scripts/testnet-withdraw-setup.js --fix --fund 100000
// PowerShell:  $env:DEPLOYER_PRIVATE_KEY="0x..."; node scripts/testnet-withdraw-setup.js --fix --fund 100000
//
// The deployer wallet needs: test BNB (https://www.bnbchain.org/en/testnet-faucet) and test SFP
// (or SFP_TOKEN must have a public mint(address,uint256), then the script tries mint).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import 'dotenv/config';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const FIX = argv.includes('--fix');
const fundIdx = argv.indexOf('--fund');
const FUND = fundIdx >= 0 ? Number(argv[fundIdx + 1]) : 0;
const die = (m) => { console.error('\n[setup] ' + m); process.exit(1); };
const hexKey = (k) => { const v = String(k || '').trim(); return /^(0x)?[a-fA-F0-9]{64}$/.test(v) ? (v.startsWith('0x') ? v : '0x' + v) : null; };

const chainId = Number(process.env.BSC_CHAIN_ID || 97);
if (chainId !== 97) die('This helper is for BSC TESTNET only (BSC_CHAIN_ID=97). Refusing on chain ' + chainId + '.');
const rpc = process.env.BSC_RPC_URL || 'https://data-seed-prebsc-1-s1.bnbchain.org:8545';
const tokenAddr = (process.env.SFP_TOKEN_ADDRESS || '').trim();
const dec = Number(process.env.SFP_DECIMALS || 18);
const vaultAddr = (process.env.WITHDRAW_VAULT_ADDRESS || '').trim();
const signerKey = hexKey(process.env.WITHDRAW_SIGNER_PRIVATE_KEY);
if (!signerKey) die('WITHDRAW_SIGNER_PRIVATE_KEY missing/invalid in backend/.env');
const signerAddr = new ethers.Wallet(signerKey).address;

const provider = new ethers.JsonRpcProvider(rpc, chainId, { staticNetwork: true, cacheTimeout: -1 });
const ERC20 = ['function balanceOf(address) view returns (uint256)', 'function transfer(address,uint256) returns (bool)',
  'function mint(address,uint256)', 'function symbol() view returns (string)'];
const VAULT = ['function signer() view returns (address)', 'function token() view returns (address)', 'function paused() view returns (bool)'];

const ok = (m) => console.log('  [OK]   ' + m);
const bad = (m) => console.log('  [FAIL] ' + m);

console.log('--- Diagnose ---');
let net; try { net = await provider.getNetwork(); } catch (e) { die('RPC unreachable: ' + (e.shortMessage || e.message) + '\nTry another BSC_RPC_URL, e.g. https://data-seed-prebsc-2-s1.bnbchain.org:8545'); }
Number(net.chainId) === 97 ? ok('RPC is BSC testnet (97)') : die('RPC chain is ' + net.chainId);
(await provider.getCode(tokenAddr)) !== '0x' ? ok('SFP token contract exists') : die('SFP_TOKEN_ADDRESS has no contract on testnet');

let vaultOk = false;
if (/^0x[a-fA-F0-9]{40}$/.test(vaultAddr) && (await provider.getCode(vaultAddr)) !== '0x') {
  try {
    const v = new ethers.Contract(vaultAddr, VAULT, provider);
    const [s, t, p] = await Promise.all([v.signer(), v.token(), v.paused()]);
    vaultOk = true;
    ok('Vault contract found at ' + vaultAddr);
    s.toLowerCase() === signerAddr.toLowerCase() ? ok('Vault signer matches backend signer') : (vaultOk = false, bad('Vault signer ' + s + ' != backend signer ' + signerAddr));
    t.toLowerCase() === tokenAddr.toLowerCase() ? ok('Vault token matches') : (vaultOk = false, bad('Vault token mismatch'));
    p ? (vaultOk = false, bad('Vault is paused')) : ok('Vault not paused');
  } catch { bad('Address has code but is not an SFPVault'); }
} else bad('WITHDRAW_VAULT_ADDRESS (' + (vaultAddr || 'empty') + ') is NOT a deployed contract on testnet -> this is your error');

const token = new ethers.Contract(tokenAddr, ERC20, provider);
if (vaultOk) {
  const bal = Number(ethers.formatUnits(await token.balanceOf(vaultAddr), dec));
  bal > 0 ? ok('Vault holds ' + bal + ' SFP') : bad('Vault has 0 SFP -> claims will fail. Fund it: --fix --fund <amount>');
}
if (!FIX) { console.log('\nDiagnosis done. Add --fix [--fund N] with DEPLOYER_PRIVATE_KEY set to repair.'); process.exit(0); }

console.log('\n--- Fix ---');
const dk = hexKey(process.env.DEPLOYER_PRIVATE_KEY);
if (!dk) die('Set DEPLOYER_PRIVATE_KEY in your terminal (not in .env).');
const deployer = new ethers.Wallet(dk, provider);
console.log('deployer: ' + deployer.address + '  BNB: ' + ethers.formatEther(await provider.getBalance(deployer.address)));

let target = vaultAddr;
if (!vaultOk) {
  const art = JSON.parse(fs.readFileSync(path.resolve(here, '../contracts/SFPVault.json'), 'utf8'));
  const f = new ethers.ContractFactory(art.abi, art.bytecode, deployer);
  const c = await f.deploy(tokenAddr, signerAddr); await c.waitForDeployment();
  target = await c.getAddress(); ok('Deployed SFPVault at ' + target);
  const envFile = path.resolve(here, '../.env');
  let txt = fs.readFileSync(envFile, 'utf8'); fs.copyFileSync(envFile, envFile + '.bak-' + Date.now());
  const line = 'WITHDRAW_VAULT_ADDRESS=' + target;
  txt = /^WITHDRAW_VAULT_ADDRESS=.*$/m.test(txt) ? txt.replace(/^WITHDRAW_VAULT_ADDRESS=.*$/m, line) : txt + '\n' + line + '\n';
  fs.writeFileSync(envFile, txt); ok('.env updated (backup saved)');
}
if (FUND > 0) {
  const amt = ethers.parseUnits(String(FUND), dec);
  const t = new ethers.Contract(tokenAddr, ERC20, deployer);
  if ((await t.balanceOf(deployer.address)) < amt) {
    try { console.log('deployer has not enough SFP, trying mint() ...'); await (await t.mint(deployer.address, amt)).wait(); ok('minted ' + FUND + ' test SFP'); }
    catch { die('Deployer has too little SFP and token has no public mint(). Get test SFP into the deployer wallet first.'); }
  }
  await (await t.transfer(target, amt)).wait();
  ok('Vault funded. Balance: ' + ethers.formatUnits(await token.balanceOf(target), dec) + ' SFP');
}
console.log('\nDONE. Restart the backend (npm run dev), then try Withdraw on-chain.');
console.log('Explorer: https://testnet.bscscan.com/address/' + target);