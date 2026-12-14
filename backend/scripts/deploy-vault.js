// Deploys the SFPVault contract (backend/contracts/SFPVault.sol, already compiled in contracts/SFPVault.json)
// to the chain set in backend/.env, optionally funds it with SFP, and can write the new address into .env.
//
// WHY: WITHDRAW_VAULT_ADDRESS must be the address of a deployed SFPVault CONTRACT. It must NOT be a normal wallet
// (and not the same address as DEPOSIT_RECEIVER_ADDRESS) - otherwise on-chain withdrawals fail with 503.
//
// You need:  - a wallet with a little BNB for gas (its private key goes ONLY into your terminal, see below)
//            - WITHDRAW_SIGNER_PRIVATE_KEY already in backend/.env (the backend signs vouchers with it)
//
// Run from the backend folder (PowerShell):
//   $env:DEPLOYER_PRIVATE_KEY="0x...."                       # the wallet that pays gas and becomes the vault OWNER
//   node scripts/deploy-vault.js --dry-run                   # only checks everything, spends nothing
//   node scripts/deploy-vault.js --write-env                 # deploy + put the address in .env
//   node scripts/deploy-vault.js --write-env --fund 5000     # ... and also send 5000 SFP from the deployer to the vault
// (Linux/Mac:  DEPLOYER_PRIVATE_KEY=0x... node scripts/deploy-vault.js --write-env)
//
// The deployer key is never written to any file. Afterwards close the terminal, and restart the backend.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import 'dotenv/config';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };
const die = (m) => { console.error(`\n[deploy-vault] ${m}`); process.exit(1); };
const isAddr = (a) => /^0x[a-fA-F0-9]{40}$/.test(String(a || ''));
const hexKey = (k) => { const v = String(k || '').trim(); return /^(0x)?[a-fA-F0-9]{64}$/.test(v) ? (v.startsWith('0x') ? v : `0x${v}`) : null; };

const rpcUrl = process.env.BSC_RPC_URL || 'https://bsc-dataseed.binance.org';
const chainId = Number(process.env.BSC_CHAIN_ID || 56);
const tokenAddress = String(process.env.SFP_TOKEN_ADDRESS || '').trim();
const decimals = Number(process.env.SFP_DECIMALS || 18);
const receiver = String(process.env.DEPOSIT_RECEIVER_ADDRESS || '').trim();
const signerKey = hexKey(process.env.WITHDRAW_SIGNER_PRIVATE_KEY);
const deployerKey = hexKey(process.env.DEPLOYER_PRIVATE_KEY);

if (![56, 97].includes(chainId)) die(`BSC_CHAIN_ID must be 56 (mainnet) or 97 (testnet), got ${chainId}.`);
if (!isAddr(tokenAddress)) die('SFP_TOKEN_ADDRESS in backend/.env is missing or not a valid address.');
if (!signerKey) die('WITHDRAW_SIGNER_PRIVATE_KEY in backend/.env is missing or not a 64-hex private key.');
if (!deployerKey) die('Set DEPLOYER_PRIVATE_KEY in your terminal first (PowerShell:  $env:DEPLOYER_PRIVATE_KEY="0x..."). It is not read from .env on purpose.');

const artifactFile = path.resolve(here, '../contracts/SFPVault.json');
if (!fs.existsSync(artifactFile)) die('backend/contracts/SFPVault.json not found (the compiled contract).');
const artifact = JSON.parse(fs.readFileSync(artifactFile, 'utf8'));

const provider = new ethers.JsonRpcProvider(rpcUrl, chainId, { staticNetwork: true, cacheTimeout: -1 });   // no response cache => always a fresh nonce
const deployer = new ethers.Wallet(deployerKey, provider);
const signerAddress = new ethers.Wallet(signerKey).address;
const ERC20 = ['function balanceOf(address) view returns (uint256)', 'function transfer(address,uint256) returns (bool)', 'function symbol() view returns (string)'];

console.log(`[deploy-vault] network  : chain ${chainId}  (${rpcUrl})`);
console.log(`[deploy-vault] token    : ${tokenAddress}`);
console.log(`[deploy-vault] deployer : ${deployer.address}   (becomes vault OWNER)`);
console.log(`[deploy-vault] signer   : ${signerAddress}   (from WITHDRAW_SIGNER_PRIVATE_KEY, signs vouchers only)`);

let net; try { net = await provider.getNetwork(); } catch (e) { die(`Cannot reach the RPC (${e.shortMessage || e.message}). Use a better BSC_RPC_URL (Ankr / QuickNode / Alchemy).`); }
if (Number(net.chainId) !== chainId) die(`RPC is on chain ${net.chainId}, but BSC_CHAIN_ID is ${chainId}.`);
if ((await provider.getCode(tokenAddress)) === '0x') die('SFP_TOKEN_ADDRESS has no contract on this chain. Wrong address or wrong network.');
if (deployer.address.toLowerCase() === signerAddress.toLowerCase()) console.log('[deploy-vault] WARNING: deployer and signer are the same key. Better use two different wallets.');

const bnb = await provider.getBalance(deployer.address);
console.log(`[deploy-vault] deployer BNB: ${ethers.formatEther(bnb)}`);
const token = new ethers.Contract(tokenAddress, ERC20, deployer);
const sfp = await token.balanceOf(deployer.address);
console.log(`[deploy-vault] deployer SFP: ${ethers.formatUnits(sfp, decimals)}`);

const fundAmount = opt('fund') ? Number(opt('fund')) : 0;
if (opt('fund') && !(fundAmount > 0)) die('--fund needs a positive number, e.g. --fund 5000');
const fundRaw = fundAmount > 0 ? ethers.parseUnits(String(fundAmount), decimals) : 0n;
if (fundRaw > sfp) die(`--fund ${fundAmount} is more than the deployer's SFP balance.`);

const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, deployer);
const deployTx = await factory.getDeployTransaction(tokenAddress, signerAddress);
let gas; try { gas = await provider.estimateGas({ ...deployTx, from: deployer.address }); } catch (e) { die(`Deployment would fail: ${e.shortMessage || e.message}`); }
const fee = (await provider.getFeeData()).gasPrice || 0n;
console.log(`[deploy-vault] estimated deploy cost: ~${ethers.formatEther(gas * fee)} BNB`);
if (bnb < gas * fee) die('Deployer has not enough BNB for gas.');

if (flag('dry-run')) { console.log('\n[deploy-vault] DRY RUN OK - nothing was sent. Run again without --dry-run to deploy.'); process.exit(0); }

console.log('\n[deploy-vault] deploying SFPVault ...');
const vault = await factory.deploy(tokenAddress, signerAddress);
await vault.waitForDeployment();
const vaultAddress = await vault.getAddress();
console.log(`[deploy-vault] deployed at ${vaultAddress}`);

// verify on-chain, so a wrong signer / token can never go unnoticed
const chk = new ethers.Contract(vaultAddress, ['function signer() view returns (address)', 'function token() view returns (address)', 'function owner() view returns (address)'], provider);
const [vs, vt, vo] = await Promise.all([chk.signer(), chk.token(), chk.owner()]);
if (vs.toLowerCase() !== signerAddress.toLowerCase() || vt.toLowerCase() !== tokenAddress.toLowerCase()) die(`Verification FAILED (signer ${vs}, token ${vt}). Do not use ${vaultAddress}.`);
console.log(`[deploy-vault] verified: signer ${vs}, token ${vt}, owner ${vo}`);

if (fundRaw > 0n) {
  console.log(`[deploy-vault] sending ${fundAmount} SFP to the vault ...`);
  const nonce = await provider.getTransactionCount(deployer.address, 'pending');   // fresh nonce (the RPC may cache the old one right after the deploy)
  const tx = await token.transfer(vaultAddress, fundRaw, { nonce }); await tx.wait();
  console.log(`[deploy-vault] vault SFP balance: ${ethers.formatUnits(await token.balanceOf(vaultAddress), decimals)}`);
}

if (flag('write-env')) {
  const envFile = path.resolve(here, '../.env');
  let txt = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
  if (fs.existsSync(envFile)) fs.copyFileSync(envFile, `${envFile}.bak-${Date.now()}`);
  const line = `WITHDRAW_VAULT_ADDRESS=${vaultAddress}`;
  txt = /^WITHDRAW_VAULT_ADDRESS=.*$/m.test(txt) ? txt.replace(/^WITHDRAW_VAULT_ADDRESS=.*$/m, line) : `${txt.replace(/\s*$/, '\n')}${line}\n`;
  fs.writeFileSync(envFile, txt);
  console.log('[deploy-vault] backend/.env updated (a .env.bak-<time> copy was saved).');
} else console.log(`\n[deploy-vault] Put this in backend/.env:\n  WITHDRAW_VAULT_ADDRESS=${vaultAddress}`);

if (receiver && receiver.toLowerCase() === vaultAddress.toLowerCase()) console.log('[deploy-vault] note: DEPOSIT_RECEIVER_ADDRESS equals the vault - unusual, check it.');
console.log(`\nNext: ${fundRaw > 0n ? '' : 'send SFP to the vault address (members claim from it), then '}restart the backend.\nBscScan: ${chainId === 56 ? 'https://bscscan.com' : 'https://testnet.bscscan.com'}/address/${vaultAddress}`);