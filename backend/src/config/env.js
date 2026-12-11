import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';
if (isProd && !process.env.JWT_SECRET) throw new Error('JWT_SECRET is required in production');
if (isProd && (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12)) {
  throw new Error('ADMIN_PASSWORD must be set to a strong value (12+ chars) in production');
}
const flag = (n, d) => (process.env[n] === undefined || process.env[n] === '' ? d : process.env[n] === 'true');

export const config = {
  isProd,
  port: Number(process.env.PORT || 5002),
  jwtSecret: process.env.JWT_SECRET || 'dev_only_secret_change_me',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map((s) => s.trim()).filter(Boolean),
  mongoUri: process.env.USE_MEMORY_STORE === 'true' ? '' : (process.env.MONGO_URI || ''),
  allowMemoryStore: process.env.USE_MEMORY_STORE === 'true',   // automated tests only; nothing is persisted
  // OLD json file: no longer written by the app. Only read by `npm run migrate:json` (one-time import into MongoDB).
  dataFile: process.env.DATA_FILE || path.resolve(here, '../../data/safeglobal_db.json'),
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@safeglobal.io').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || 'admin12345',
  devLogin: false, // dev (wallet-less) sign-in has been removed
  depositMode: (process.env.DEPOSIT_MODE || 'manual').toLowerCase() === 'onchain' ? 'onchain' : 'manual',
  onchainPaymentsEnabled: process.env.ONCHAIN_PAYMENTS_ENABLED === 'true',
  chainId: Number(process.env.BSC_CHAIN_ID || 56),
  rpcUrl: process.env.BSC_RPC_URL || 'https://bsc-dataseed.binance.org',
  tokenAddress: (process.env.SFP_TOKEN_ADDRESS || '').trim(),
  tokenDecimals: Number(process.env.SFP_DECIMALS || 18),
  receiver: (process.env.DEPOSIT_RECEIVER_ADDRESS || '').trim(),
  minConfirmations: Number(process.env.MIN_CONFIRMATIONS || 3),
  // On-chain withdrawals: members claim from this vault contract with their own wallet (voucher signed by the backend).
  vaultAddress: (process.env.WITHDRAW_VAULT_ADDRESS || '').trim(),
  withdrawSignerKey: (process.env.WITHDRAW_SIGNER_PRIVATE_KEY || '').trim(),
  claimWindowMin: Number(process.env.WITHDRAW_CLAIM_WINDOW_MIN || 15),
  trustProxy: process.env.TRUST_PROXY === undefined || process.env.TRUST_PROXY === '' ? false : (Number.isNaN(Number(process.env.TRUST_PROXY)) ? process.env.TRUST_PROXY : Number(process.env.TRUST_PROXY)),
  // Business-day boundary for payouts. 330 = IST (UTC+5:30) so the daily payout runs at 12:00 AM India time. Use 0 for UTC.
  payoutTzOffsetMin: Number.isFinite(Number(process.env.PAYOUT_TZ_OFFSET_MIN)) && process.env.PAYOUT_TZ_OFFSET_MIN !== undefined && process.env.PAYOUT_TZ_OFFSET_MIN !== '' ? Number(process.env.PAYOUT_TZ_OFFSET_MIN) : 330,
  backfillDays: Number(process.env.PAYOUT_BACKFILL_DAYS || 60),
  backfillMonths: Number(process.env.PAYOUT_BACKFILL_MONTHS || 6),
  impersonationTtl: process.env.IMPERSONATION_TTL || '1h',
};
config.withdrawOnchain = /^0x[a-fA-F0-9]{40}$/.test(config.vaultAddress) && /^(0x)?[a-fA-F0-9]{64}$/.test(config.withdrawSignerKey) && config.withdrawSignerKey !== '';