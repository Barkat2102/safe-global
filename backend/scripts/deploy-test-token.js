// backend/scripts/deploy-test-token.js   (BSC TESTNET only)
// Deploys a free "Test SFP" token, mints some to the deployer, writes SFP_TOKEN_ADDRESS into .env.
// PowerShell:  $env:DEPLOYER_PRIVATE_KEY="0xYOUR_TESTNET_KEY"; node scripts/deploy-test-token.js 1000000
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import 'dotenv/config';

const here = path.dirname(fileURLToPath(import.meta.url));
const die = (m) => { console.error('[token] ' + m); process.exit(1); };
if (Number(process.env.BSC_CHAIN_ID || 97) !== 97) die('Testnet only (BSC_CHAIN_ID=97).');
const k = String(process.env.DEPLOYER_PRIVATE_KEY || '').trim();
if (!/^(0x)?[a-fA-F0-9]{64}$/.test(k)) die('Set a REAL DEPLOYER_PRIVATE_KEY first (64 hex chars, testnet wallet, not the "0x...testnet wallet key..." placeholder).');
const mintAmt = process.argv[2] || '1000000';

const provider = new ethers.JsonRpcProvider(process.env.BSC_RPC_URL || 'https://data-seed-prebsc-1-s1.bnbchain.org:8545', 97, { staticNetwork: true, cacheTimeout: -1 });
const w = new ethers.Wallet(k.startsWith('0x') ? k : '0x' + k, provider);
const bnb = await provider.getBalance(w.address);
console.log('deployer ' + w.address + '  test BNB: ' + ethers.formatEther(bnb));
if (bnb === 0n) die('No test BNB. Get some free at https://www.bnbchain.org/en/testnet-faucet');

const art = JSON.parse(fs.readFileSync(path.resolve(here, '../contracts/TestSFP.json'), 'utf8'));
const c = await new ethers.ContractFactory(art.abi, art.bytecode, w).deploy();
await c.waitForDeployment();
const addr = await c.getAddress();
await (await c.mint(w.address, ethers.parseUnits(mintAmt, 18))).wait();
console.log('Test SFP deployed: ' + addr + '  minted ' + mintAmt + ' to deployer');

const envFile = path.resolve(here, '../.env');
fs.copyFileSync(envFile, envFile + '.bak-' + Date.now());
let t = fs.readFileSync(envFile, 'utf8');
t = t.replace(/^SFP_TOKEN_ADDRESS=.*$/m, 'SFP_TOKEN_ADDRESS=' + addr);
fs.writeFileSync(envFile, t);
console.log('.env updated. Next: node scripts/testnet-withdraw-setup.js --fix --fund 100000');