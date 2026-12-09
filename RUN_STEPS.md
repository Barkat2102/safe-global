# Run steps

```bash
# 1. install
cd backend && npm install && cd ../client && npm install && cd ..

# 2. backend env (already created as backend/.env from .env.example) - edit ADMIN_EMAIL / ADMIN_PASSWORD / JWT_SECRET
#    MONGO_URI is optional. Empty or unreachable = JSON file store.

# 3. (optional) demo data: 13 members, stakes and 5 days of payouts
cd backend && npm run seed        # prints the demo leader's referral code

# 4. start
cd backend && npm run dev         # http://localhost:5002/api/health
cd client  && npm run dev         # http://localhost:5173
```

* Member app: http://localhost:5173  (Register needs a wallet; in development the *Continue without wallet* button is shown.
  Demo leader wallet after seeding: `0x0000000000000000000000000000000000000001` -> use Sign in + that address.)
* Admin: http://localhost:5173/sg-ops-x7k2q9/login  (credentials from `backend/.env`)
* Tests: `cd backend && npm test`

## Going live checklist
1. `NODE_ENV=production` (disables dev login), strong `JWT_SECRET` and `ADMIN_PASSWORD` (12+ chars).
2. Set `VITE_ADMIN_PATH` to a secret value and `CORS_ORIGIN` to your real domain.
3. For automatic deposits: `DEPOSIT_MODE=onchain`, `SFP_TOKEN_ADDRESS`, `DEPOSIT_RECEIVER_ADDRESS`, `BSC_RPC_URL`.
   Otherwise deposits are approved by an admin in *Admin > Deposits*.
4. Withdrawals are paid manually from your treasury wallet, then marked paid in *Admin > Withdrawals*.
5. Put the API behind HTTPS / nginx and set `TRUST_PROXY=1`.
6. MongoDB stores one snapshot document per collection (16 MB limit each). For large scale, move ledger/stakes to per-record collections.
