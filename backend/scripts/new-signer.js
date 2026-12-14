// Signer helper for on-chain withdrawals. The private key is NEVER printed.
//
//   node scripts/new-signer.js --check   # shows WHY withdrawals are disabled (no secrets printed)
//   node scripts/new-signer.js           # creates a NEW signer wallet and writes it into backend/.env
//
// The new key replaces EVERY existing WITHDRAW_SIGNER_PRIVATE_KEY line (a duplicate or empty line further down
// in .env would otherwise win), a copy of the old file is saved as .env.bak-<time>.
// Run this BEFORE scripts/deploy-vault.js, because the vault is deployed with this signer's address.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import dotenv from 'dotenv';

const envFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env');
if (!fs.existsSync(envFile)) { console.error('backend/.env not found.'); process.exit(1); }
const raw = fs.readFileSync(envFile, 'utf8');
const KEY = 'WITHDRAW_SIGNER_PRIVATE_KEY';
const keyLines = raw.split(/\r?\n/).map((l, i) => ({ l, n: i + 1 })).filter(({ l }) => new RegExp(`^\\s*${KEY}\\s*=`).test(l));

if (process.argv.includes('--check')) {
  const env = dotenv.parse(raw);
  const addr = (v) => /^0x[a-fA-F0-9]{40}$/.test(String(v || ''));
  const row = (name, ok, extra = '') => console.log(`${ok ? 'OK     ' : 'PROBLEM'}  ${name}${extra ? `  ${extra}` : ''}`);
  const lines = (name) => raw.split(/\r?\n/).map((l, i) => (new RegExp(`^\\s*${name}\\s*=`).test(l) ? i + 1 : 0)).filter(Boolean);
  row('BSC_CHAIN_ID is 56 or 97', [56, 97].includes(Number(env.BSC_CHAIN_ID)), `(value: ${env.BSC_CHAIN_ID || 'missing'})`);
  row('SFP_TOKEN_ADDRESS valid', addr(env.SFP_TOKEN_ADDRESS));
  row('WITHDRAW_VAULT_ADDRESS valid', addr(env.WITHDRAW_VAULT_ADDRESS));
  const same = env.WITHDRAW_VAULT_ADDRESS && env.WITHDRAW_VAULT_ADDRESS === env.DEPOSIT_RECEIVER_ADDRESS;
  row('vault address differs from DEPOSIT_RECEIVER_ADDRESS', !same, same ? '(they are the SAME address - deploy a vault contract)' : '');
  const sk = String(env[KEY] || '');
  row(`${KEY} is 0x + 64 hex`, /^(0x)?[a-fA-F0-9]{64}$/.test(sk), `(length ${sk.length}, expected 66; ${keyLines.length} line(s): ${keyLines.map((x) => x.n).join(', ') || 'none'})`);
  if (keyLines.length > 1) console.log('         -> more than one signer line: the LAST one wins. Run  node scripts/new-signer.js  to clean it up.');
  for (const name of ['BSC_CHAIN_ID', 'SFP_TOKEN_ADDRESS', 'WITHDRAW_VAULT_ADDRESS', 'DEPOSIT_MODE']) { const n = lines(name); if (n.length > 1) console.log(`NOTE     ${name} appears on lines ${n.join(', ')} (the last one wins)`); }
  process.exit(0);
}

const wallet = ethers.Wallet.createRandom();
fs.copyFileSync(envFile, `${envFile}.bak-${Date.now()}`);
const nl = raw.includes('\r\n') ? '\r\n' : '\n';
const kept = raw.split(/\r?\n/).filter((l) => !new RegExp(`^\\s*${KEY}\\s*=`).test(l));
while (kept.length && kept[kept.length - 1].trim() === '') kept.pop();
fs.writeFileSync(envFile, `${kept.join(nl)}${nl}${KEY}=${wallet.privateKey}${nl}`);
console.log(`New signer saved to backend/.env (${keyLines.length} old signer line(s) removed).\nSigner address (public, safe to share): ${wallet.address}`);
console.log('Do not screenshot or share backend/.env. Restart the backend afterwards.');