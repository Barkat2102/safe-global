# Safe Global - SFP staking & referral platform

Built from the *Safe Global* PDF, using the same architecture as EV.STAR.

| Layer | Tech |
|---|---|
| Runtime | Node 18+/20+, native ES modules |
| API | Express 4.21+, helmet, rate limiting, CORS whitelist from `.env` |
| Auth | Members: EIP-191 wallet signature -> 7-day JWT. Admin: email + password from `.env` (constant-time compare, lockout, audit) |
| Database | MongoDB (typed Mongoose collections) primary, automatic JSON-file fallback (`backend/data/safeglobal_db.json`) |
| Client | React 18, React Router v7 (`?tab=` synced), Three.js, GSAP + ScrollTrigger, Framer Motion, Lottie, Anime.js |

## Two separate panels
* **Member panel** `/app` - theme *Aurora Navy* (navy glass, cyan + violet, gold rewards), 3D globe/coin/particles.
* **Admin panel** `/<VITE_ADMIN_PATH>` (default `/sg-ops-x7k2q9`) - theme *Obsidian Command* (graphite + emerald), dense tables & charts.

## Nothing is hardcoded
Packages, ROI ranges, CTO %, lock periods, slots / sold-out, direct bonus, level bonus, level-unlock rules,
self-business table, ranks, Star Club and terms (fees, minimums) live in the database and are edited in
**Admin > Packages** and **Admin > Plans & Rates**. The PDF values are only the first-boot seed (`backend/src/config/constants.js`).

MongoDB stores users, stakes, ledger entries, deposits, withdrawals, audit entries, jobs and settings in
separate Mongoose-schema-backed collections. Set `MONGO_URI` in `backend/.env` to enable it; an existing
snapshot-based MongoDB store is migrated to these collections on startup. If MongoDB is not configured
or cannot be reached, the app continues using the JSON file fallback.

## Business rules implemented
* **Staking ROI** daily per active stake (rate inside the package range; deterministic per UTC day or admin override). Starts the day after activation.
* **Direct bonus** one-time % of a new stake to 5 uplines (upline needs >= *valid count* self stake).
* **Level income** % of each downline member's daily ROI, 25 levels; level N pays only if the upline has enough valid directs *and* self business (tables from the PDF).
* **Rank & reward** F1-F11: self business + HI-leg + other-legs business; daily SFP reward; monthly "other leg" new-business condition (configurable %, 0 = off).
* **CTO bonus** monthly % on Royal/Premium stakes; **Star Club** pools = % of monthly stake turnover split among tier achievers.
* **Principal withdrawal** early exit (income earned is deducted, blocked after 1X), or full principal after the lock period.
* **Withdrawals** min 10, 10% deduction, admin approval; **re-invest** from income has no deduction.
* All credits are idempotent (unique ledger keys) - re-running a payout never pays twice.

## Assumptions made where the PDF was unclear (all editable in Admin)
* F1 team business `125,00` read as 12,500; F11 self business `220000` read as 22,000.
* *Safe Trade* has no terms in the PDF -> placeholder (min 100, 0.2-1%/day, 18 months). Edit it.
* Daily rate inside 0.2-1% is chosen per package per UTC day (override in Admin > Payouts).
* HI leg = strongest direct leg, "other" = all remaining legs (not a strict left/right binary).
* "Turbine / 1X" read as: early principal withdrawal stops once the stake has earned 1x its principal.

## Legal / risk note
Fixed daily returns plus multi-level referral income can be classed as an unregulated deposit / pyramid scheme
(e.g. India's BUDS Act 2019). Get legal advice before taking real funds. The UI shows a risk notice and never promises guaranteed profit.
