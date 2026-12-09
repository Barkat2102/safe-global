// import { useEffect, useMemo, useRef, useState } from 'react';
// import { Link, useNavigate } from 'react-router-dom';
// import gsap from 'gsap';
// import { ScrollTrigger } from 'gsap/ScrollTrigger';
// import { motion } from 'framer-motion';
// import {
//   ArrowRight,
//   Award,
//   CheckCircle2,
//   Lock,
//   Menu,
//   ShieldCheck,
//   Sliders,
//   TrendingUp,
//   Wallet,
//   X,
// } from 'lucide-react';
// import ParticleWave from '../components/ParticleWave.jsx';
// import { BorderBeam, MagicCard, ShimmerButton } from '../components/MagicUI.jsx';
// import SafeGlobalLogo, { SafeGlobalMark } from '../components/SafeGlobalLogo.jsx';
// import { publicApi } from '../lib/api.js';
// import { fmt } from '../lib/format.js';
// import { useUser } from '../context/Session.jsx';

// gsap.registerPlugin(ScrollTrigger);

// const HERO_METRICS = [
//   { label: 'SFP MARKET CAP', value: '$140M–$180M', sub: 'USDT Valuation', accent: 'gold' },
//   { label: 'MAX SUPPLY', value: '500,000,000', sub: 'Total SFP Supply', accent: 'emerald' },
//   { label: 'DAILY ROI RANGE', value: '0.2% – 1.0%', sub: '6% to 30% Monthly Yield', accent: 'gold' },
//   { label: 'NETWORK DEPTH', value: '25 Levels', sub: 'Up to 15% L1 Bonus Share', accent: 'emerald' },
// ];

// const TICKER_ITEMS = [
//   'VALID ACCOUNT THRESHOLD: ≥ 200 SFP ACTIVE STAKE',
//   'DIRECT SPONSOR BONUS: 3.0% L1 + 0.5% L2–L5',
//   'NETWORK: BNB SMART CHAIN (BEP20)',
//   'MIN DEPOSIT: 1 SFP | MIN WITHDRAWAL: 10 SFP',
//   'RE-INVESTMENT / COMPOUNDING FEE: 0%',
//   'STANDARD WITHDRAWAL FEE: 10%',
//   'STAR CLUB CTO: 1-STAR TO 5-STAR POOLS',
// ];

// const PACKAGES = [
//   {
//     id: 'safe-staking',
//     tier: 'CORE TIER',
//     capBadge: 'Min 1 SFP',
//     name: 'Safe Staking',
//     sub: 'Standard locked compounding tier',
//     rate: '0.2% – 1.0%',
//     rateUnit: '/ day',
//     monthly: '6% to 30% Monthly Yield',
//     specs: [
//       { label: 'Required Stake', value: 'Minimum 1 SFP' },
//       { label: 'Lock-in', value: 'Capital locked for 18 months' },
//       { label: '1X Cap Rule', value: 'Principal non-withdrawable once earnings reach 100% (1X)' },
//     ],
//     cta: 'Stake Safe Staking',
//     preset: { label: 'Safe Staking', amount: 1000, roi: 0.6, days: 540 },
//     theme: 'gold',
//     featured: false,
//     soldOut: false,
//   },
//   {
//     id: 'safe-bond',
//     tier: 'LIQUID TIER',
//     capBadge: 'No Lock-in',
//     name: 'Safe Bond',
//     sub: 'Flexible principal liquidity option',
//     rate: '0.2%',
//     rateUnit: '/ day',
//     monthly: '6% Fixed Monthly Yield',
//     specs: [
//       { label: 'Required Stake', value: 'Flexible SFP deposit' },
//       { label: 'Liquidity', value: 'Principal withdrawable anytime without 18-month lock-in' },
//       { label: 'Withdrawal Rule', value: 'Subject to standard 10% platform fee' },
//     ],
//     cta: 'Stake Safe Bond',
//     preset: { label: 'Safe Bond', amount: 1000, roi: 0.2, days: 30 },
//     theme: 'emerald',
//     featured: false,
//     soldOut: false,
//   },
//   {
//     id: 'premium',
//     tier: 'CTO BONUS TIER',
//     capBadge: 'Cap: 1,000',
//     name: 'Premium Package',
//     sub: 'High-tier stake + monthly CTO share',
//     rate: '0.2% – 1.0%',
//     rateUnit: '/ day',
//     monthly: '+ 1% to 2% Monthly CTO Bonus',
//     specs: [
//       { label: 'Required Stake', value: '5,000 SFP' },
//       { label: 'Lock-in', value: '18-month locking period' },
//       { label: 'Supply Cap', value: 'Capped at 1,000 available packages globally' },
//     ],
//     cta: 'Stake 5,000 SFP',
//     preset: { label: 'Premium Package', amount: 5000, roi: 0.6, days: 30 },
//     theme: 'gold',
//     featured: true,
//     soldOut: false,
//   },
//   {
//     id: 'royal',
//     tier: 'ROYAL CTO TIER',
//     capBadge: 'Sold Out (100)',
//     name: 'Royal Package',
//     sub: 'Executive 12-month CTO tier',
//     rate: '0.2% – 1.0%',
//     rateUnit: '/ day',
//     monthly: '+ 1% to 3% Monthly CTO Bonus',
//     specs: [
//       { label: 'Required Stake', value: '9,000 SFP' },
//       { label: 'Lock-in', value: '12-month locking period' },
//       { label: 'Supply Cap', value: 'Limited to 100 global executive packages' },
//     ],
//     cta: 'Sold Out (9,000 SFP)',
//     preset: { label: 'Royal Package', amount: 9000, roi: 0.8, days: 365 },
//     theme: 'gold',
//     featured: false,
//     soldOut: true,
//   },
// ];

// const DIRECT_SPONSOR = [
//   { level: 'Level 1 (Direct Referral)', pct: '3.0%' },
//   { level: 'Level 2 Downline', pct: '0.5%' },
//   { level: 'Level 3 Downline', pct: '0.5%' },
//   { level: 'Level 4 Downline', pct: '0.5%' },
//   { level: 'Level 5 Downline', pct: '0.5%' },
// ];

// const ROI_LEVELS = [
//   { level: 'Level 1', share: '15%', directs: '1 Direct ID', self: '200 SFP' },
//   { level: 'Level 2', share: '8%', directs: '2 Direct IDs', self: '400 SFP' },
//   { level: 'Level 3', share: '5%', directs: '3 Direct IDs', self: '600 SFP' },
//   { level: 'Level 4', share: '3%', directs: '4 Direct IDs', self: '800 SFP' },
//   { level: 'Levels 5 to 20', share: '2% per level', directs: '5 to 13 Direct IDs (incremental)', self: '1,000 – 11,000 SFP' },
//   { level: 'Levels 21 to 25', share: '4% per level', directs: '13 to 15 Direct IDs (incremental)', self: '12,000 – 20,000 SFP' },
// ];

// const RANKS = [
//   { rank: 'F1', self: '400 SFP', hi: '12,500', other: '12,500', reward: '15 / day', cto: '—', group: 'base' },
//   { rank: 'F2', self: '1,000 SFP', hi: '25,000', other: '25,000', reward: '25 / day', cto: '—', group: 'base' },
//   { rank: 'F3', self: '2,000 SFP', hi: '55,000', other: '55,000', reward: '50 / day', cto: '—', group: 'base' },
//   { rank: 'F4', self: '3,500 SFP', hi: '110,000', other: '110,000', reward: '105 / day', cto: '1 Star CTO: 2.0%', group: 'cto' },
//   { rank: 'F5', self: '5,500 SFP', hi: '250,000', other: '250,000', reward: '250 / day', cto: '1 Star CTO: 2.0%', group: 'cto' },
//   { rank: 'F6', self: '12,000 SFP', hi: '500,000', other: '500,000', reward: '450 / day', cto: '2 Star CTO: 1.5%', group: 'cto' },
//   { rank: 'F7', self: '14,000 SFP', hi: '1,250,000', other: '1,250,000', reward: '1,000 / day', cto: '2 Star CTO: 1.5%', group: 'cto' },
//   { rank: 'F8', self: '16,000 SFP', hi: '2,500,000 (25 Lakh)', other: '2,500,000 (25 Lakh)', reward: '2,000 / day', cto: '3 Star CTO: 1.0%', group: 'cto' },
//   { rank: 'F9', self: '18,000 SFP', hi: '5,000,000 (50 Lakh)', other: '5,000,000 (50 Lakh)', reward: '4,000 / day', cto: '3 Star CTO: 1.0%', group: 'cto' },
//   { rank: 'F10', self: '20,000 SFP', hi: '12,500,000 (1.25 Cr)', other: '12,500,000 (1.25 Cr)', reward: '10,000 / day', cto: '4 Star CTO: 0.75%', group: 'cto' },
//   { rank: 'F11', self: '220,000 SFP', hi: '25,000,000 (2.5 Cr)', other: '25,000,000 (2.5 Cr)', reward: '25,000 / day', cto: '5 Star CTO: 0.5%', group: 'cto' },
// ];

// const TERMS_ITEMS = [
//   { num: '01', text: 'Minimum Deposit: 1 SFP', tone: 'violet' },
//   { num: '02', text: 'Minimum Withdrawal: 10 SFP', tone: 'cyan' },
//   { num: '03', text: 'Turbine Applicable, Withdrawal Same Amount', tone: 'violet' },
//   { num: '04', text: 'All Withdrawal Deduction: 10%', tone: 'cyan' },
//   { num: '05', text: 'Re-Invest: No Deduction', tone: 'violet' },
//   {
//     num: '06',
//     text: 'All Working Bonus & Direct Sponsor Counts Are Based on ',
//     highlight: '200 SFP',
//     suffix: ' Valid Count.',
//     tone: 'cyan',
//   },
// ];

// function getUnlockedDepth(amount) {
//   if (amount >= 20000) return 'Levels 1 to 25 (Full Depth)';
//   if (amount >= 12000) return 'Levels 1 to 21+';
//   if (amount >= 1000) return 'Levels 1 to 20 Tier';
//   if (amount >= 800) return 'Levels 1 to 4';
//   if (amount >= 600) return 'Levels 1 to 3';
//   if (amount >= 400) return 'Levels 1 to 2';
//   if (amount >= 200) return 'Level 1 (15% Share)';
//   return 'Below 200 SFP threshold';
// }

// export default function Landing() {
//   const { user } = useUser();
//   const nav = useNavigate();
//   const rootRef = useRef(null);
//   const [solid, setSolid] = useState(false);
//   const [liveStats, setLiveStats] = useState(null);

//   // Simulator state
//   const [presetLabel, setPresetLabel] = useState('Custom Stake');
//   const [stakeAmount, setStakeAmount] = useState(5000);
//   const [dailyRate, setDailyRate] = useState(0.6);
//   const [durationDays, setDurationDays] = useState(30);
//   const [strategy, setStrategy] = useState('withdraw'); // 'withdraw' (10% fee) | 'reinvest' (0% fee)

//   // Ranks filter tab
//   const [rankFilter, setRankFilter] = useState('all');
//   const [mobileMenu, setMobileMenu] = useState(false);

//   useEffect(() => {
//     publicApi.get('/public/stats').then(setLiveStats).catch(() => { });
//     const onScroll = () => setSolid(window.scrollY > 24);
//     onScroll();
//     window.addEventListener('scroll', onScroll, { passive: true });
//     return () => window.removeEventListener('scroll', onScroll);
//   }, []);

//   useEffect(() => {
//     const ctx = gsap.context(() => {
//       gsap.from('.hero-stagger', {
//         y: 28,
//         opacity: 0,
//         duration: 0.85,
//         stagger: 0.1,
//         ease: 'power3.out',
//         delay: 0.08,
//       });
//       gsap.utils.toArray('.sec-reveal').forEach((el) => {
//         gsap.from(el, {
//           y: 30,
//           opacity: 0,
//           duration: 0.75,
//           ease: 'power3.out',
//           scrollTrigger: { trigger: el, start: 'top 86%', once: true },
//         });
//       });
//     }, rootRef);
//     return () => ctx.revert();
//   }, []);

//   const sim = useMemo(() => {
//     const amt = Math.max(1, Number(stakeAmount) || 0);
//     const rate = Math.min(1.0, Math.max(0.2, Number(dailyRate) || 0.2));
//     const days = Math.min(540, Math.max(7, Number(durationDays) || 30));

//     const grossDaily = amt * (rate / 100);
//     const grossPeriod = grossDaily * days;
//     const feeRate = strategy === 'withdraw' ? 0.1 : 0;
//     const feeAmount = grossPeriod * feeRate;
//     const netDaily = grossDaily * (1 - feeRate);
//     const netPeriod = grossPeriod - feeAmount;
//     const apr = rate * 365;

//     return {
//       amt,
//       rate,
//       days,
//       grossDaily,
//       grossPeriod,
//       feeAmount,
//       netDaily,
//       netPeriod,
//       apr,
//       depth: getUnlockedDepth(amt),
//     };
//   }, [stakeAmount, dailyRate, durationDays, strategy]);

//   const filteredRanks = useMemo(() => {
//     if (rankFilter === 'base') return RANKS.filter((r) => r.group === 'base');
//     if (rankFilter === 'cto') return RANKS.filter((r) => r.group === 'cto');
//     return RANKS;
//   }, [rankFilter]);

//   const handlePackageClick = (pkg) => {
//     if (pkg.soldOut) return;
//     if (user) {
//       nav('/app');
//       return;
//     }
//     nav(
//       `/login?mode=register&pkg=${encodeURIComponent(pkg.name)}&amount=${pkg.preset.amount}`,
//     );
//   };

//   return (
//     <div className="lp" id="top" ref={rootRef}>
//       <ParticleWave />
//       <div className="lp-ambient-glow" aria-hidden="true" />

//       {/* Fixed Navigation */}
//       <nav className={`lp-nav ${solid ? 'solid' : ''}`}>
//         <div className="wrap-w lp-nav-in">
//           <SafeGlobalLogo />
//           <div className="lp-links">
//             <a href="#packages">Packages</a>
//             <a href="#simulator">Simulator</a>
//             <a href="#referral">Referral Plan</a>
//             <a href="#ranks">Ranks &amp; CTO</a>
//             <a href="#terms">Terms</a>
//           </div>
//           <div className="lp-nav-actions">
//             {user ? (
//               <Link to="/app" className="lp-btn lp-btn-gold lp-btn-sm">
//                 Open Dashboard <ArrowRight size={14} />
//               </Link>
//             ) : (
//               <>
//                 <Link to="/login" className="lp-btn lp-btn-ghost lp-btn-sm">
//                   Login
//                 </Link>
//                 <Link to="/login?mode=register" className="lp-btn lp-btn-gold lp-btn-sm lp-nav-reg">
//                   Register <ArrowRight size={14} />
//                 </Link>
//               </>
//             )}
//             <button
//               type="button"
//               className="lp-mobile-toggle"
//               onClick={() => setMobileMenu((v) => !v)}
//               aria-label={mobileMenu ? 'Close navigation' : 'Open navigation'}
//             >
//               {mobileMenu ? <X size={20} /> : <Menu size={20} />}
//             </button>
//           </div>
//         </div>
//         {mobileMenu && (
//           <div className="lp-mobile-drawer">
//             <a href="#packages" onClick={() => setMobileMenu(false)}>Packages</a>
//             <a href="#simulator" onClick={() => setMobileMenu(false)}>Simulator</a>
//             <a href="#referral" onClick={() => setMobileMenu(false)}>Referral Plan</a>
//             <a href="#ranks" onClick={() => setMobileMenu(false)}>Ranks &amp; CTO</a>
//             <a href="#terms" onClick={() => setMobileMenu(false)}>Terms</a>
//             {!user && (
//               <Link
//                 to="/login?mode=register"
//                 className="lp-btn lp-btn-gold lp-btn-md"
//                 style={{ marginTop: 6 }}
//                 onClick={() => setMobileMenu(false)}
//               >
//                 Register Now <ArrowRight size={15} />
//               </Link>
//             )}
//           </div>
//         )}
//       </nav>

//       {/* Hero Section */}
//       <header className="lp-hero">
//         <div className="lp-hero-grid-overlay" aria-hidden="true" />
//         <div className="wrap-w lp-hero-content">
//           <div className="lp-pill hero-stagger">
//             <span className="lp-pill-dot" />
//             <span>BNB Smart Chain (BEP20) · SafePal (SFP) Decentralized Staking Protocol</span>
//           </div>

//           <h1 className="hero-stagger">
//             Next-Gen SFP Staking &amp; <span className="gold-grad">Global Yield Architecture</span>
//           </h1>

//           <p className="lp-hero-lead hero-stagger">
//             Experience <b>Safe Global (safeglobal.io)</b>—combining flexible and fixed-term SafePal (SFP)
//             staking tiers, a 25-level referral engine, and F1–F11 Star Club Company Turnover pools.
//           </p>

//           <div className="lp-hero-ctas hero-stagger">
//             <a href="#packages" className="lp-btn lp-btn-gold lp-btn-lg">
//               Explore Staking Packages <ArrowRight size={17} />
//             </a>
//             <Link to="/login?mode=register" className="lp-btn lp-btn-outline lp-btn-lg">
//               <Wallet size={17} /> Connect SafePal &amp; Register
//             </Link>
//           </div>

//           {/* 4 Metric Cards (MagicCard) */}
//           <div className="lp-metrics hero-stagger">
//             {HERO_METRICS.map((m) => (
//               <MagicCard
//                 className="lp-metric-card"
//                 key={m.label}
//                 lift={-3}
//                 spotlightColor={
//                   m.accent === 'emerald'
//                     ? 'rgba(139, 92, 246, 0.22)'
//                     : 'rgba(34, 211, 238, 0.22)'
//                 }
//               >
//                 <div className="lp-metric-label">{m.label}</div>
//                 <div className={`lp-metric-val ${m.accent}`}>{m.value}</div>
//                 <div className="lp-metric-sub">{m.sub}</div>
//               </MagicCard>
//             ))}
//           </div>

//           {liveStats && (liveStats.members > 0 || liveStats.totalStaked > 0) && (
//             <div className="lp-live-bar hero-stagger">
//               <span>
//                 <span className="lp-live-dot" /> Live Ledger:
//               </span>
//               <span>
//                 <b>{fmt(liveStats.members || 0)}</b> Active Members
//               </span>
//               <span>
//                 <b>{fmt(liveStats.totalStaked || 0)}</b> SFP Staked
//               </span>
//               <span>
//                 <b>{fmt(liveStats.totalPaid || 0)}</b> SFP Distributed
//               </span>
//             </div>
//           )}
//         </div>
//       </header>

//       {/* Scrolling Marquee Strip */}
//       <div className="lp-marquee" aria-hidden="true">
//         <div className="lp-marquee-track">
//           {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
//             <span className="lp-marquee-item" key={idx}>
//               <i className="lp-marquee-dot" />
//               {item}
//             </span>
//           ))}
//         </div>
//       </div>

//       {/* Section 01: Packages */}
//       <section className="lp-sec" id="packages">
//         <div className="wrap-w">
//           <div className="lp-sec-head sec-reveal">
//             <div className="lp-sec-tag">01 // STAKING TIERS &amp; CTO POOLS</div>
//             <h2>Investment &amp; Staking Packages</h2>
//             <p>
//               Select any SafePal (SFP) staking package below to pre-configure your simulator and begin
//               earning daily BEP20 staking rewards.
//             </p>
//           </div>

//           <div className="lp-pkg-grid sec-reveal">
//             {PACKAGES.map((pkg) => (
//               <MagicCard
//                 key={pkg.id}
//                 lift={pkg.soldOut ? -2 : -6}
//                 spotlightColor={
//                   pkg.theme === 'emerald'
//                     ? 'rgba(139, 92, 246, 0.22)'
//                     : 'rgba(34, 211, 238, 0.22)'
//                 }
//                 className={`lp-pkg-card theme-${pkg.theme} ${pkg.featured ? 'is-featured' : ''} ${pkg.soldOut ? 'is-soldout' : ''}`}
//               >
//                 {pkg.featured && <BorderBeam colorFrom="#22d3ee" colorTo="#8b5cf6" duration={6} />}
//                 <div className="lp-pkg-top">
//                   <span className={`lp-tier-badge ${pkg.theme}`}>{pkg.tier}</span>
//                   <span className={`lp-cap-tag ${pkg.soldOut ? 'danger' : ''}`}>{pkg.capBadge}</span>
//                 </div>

//                 <div className="lp-pkg-title">
//                   <h3>{pkg.name}</h3>
//                   <p>{pkg.sub}</p>
//                 </div>

//                 <div className="lp-pkg-rate-box">
//                   <div className="lp-pkg-rate-lbl">
//                     {pkg.id === 'safe-bond' ? 'FIXED DAILY RETURN' : pkg.featured || pkg.soldOut ? 'DAILY + MONTHLY CTO' : 'DAILY STAKING RETURN'}
//                   </div>
//                   <div className="lp-pkg-rate-val">
//                     <b>{pkg.rate}</b>
//                     <span>{pkg.rateUnit}</span>
//                   </div>
//                   <div className="lp-pkg-monthly">{pkg.monthly}</div>
//                 </div>

//                 <ul className="lp-pkg-specs">
//                   {pkg.specs.map((s) => (
//                     <li key={s.label}>
//                       <CheckCircle2 size={15} className="lp-spec-ic" />
//                       <div>
//                         <b>{s.label}:</b> <span>{s.value}</span>
//                       </div>
//                     </li>
//                   ))}
//                 </ul>

//                 {pkg.featured ? (
//                   <ShimmerButton
//                     type="button"
//                     onClick={() => handlePackageClick(pkg)}
//                     className="lp-btn lp-pkg-cta lp-btn-gold"
//                   >
//                     {pkg.cta} <ArrowRight size={15} />
//                   </ShimmerButton>
//                 ) : (
//                   <motion.button
//                     type="button"
//                     disabled={pkg.soldOut}
//                     onClick={() => handlePackageClick(pkg)}
//                     whileHover={pkg.soldOut ? undefined : { scale: 1.015 }}
//                     whileTap={pkg.soldOut ? undefined : { scale: 0.975 }}
//                     className={`lp-btn lp-pkg-cta lp-btn-tier-${pkg.theme} ${pkg.soldOut ? 'is-disabled' : ''}`}
//                   >
//                     {pkg.soldOut ? <Lock size={15} /> : null}
//                     {pkg.cta}
//                     {!pkg.soldOut ? <ArrowRight size={15} /> : null}
//                   </motion.button>
//                 )}
//               </MagicCard>
//             ))}
//           </div>
//         </div>
//       </section>

//       {/* Section 02: Interactive Yield & Withdrawal Simulator */}
//       <section className="lp-sec" id="simulator">
//         <div className="wrap-w">
//           <div className="lp-sec-head sec-reveal">
//             <div className="lp-sec-tag">02 // INTERACTIVE YIELD ENGINE</div>
//             <h2>Staking Yield &amp; Withdrawal Simulator</h2>
//             <p>
//               Adjust your SFP stake, daily ROI rate, and projection duration to compare net returns under the{' '}
//               <span className="gold-txt">10% Withdrawal Fee</span> vs{' '}
//               <span className="emerald-txt">0% Re-Investment</span> mode.
//             </p>
//           </div>

//           <div className="lp-sim-grid sec-reveal">
//             {/* Left Panel: Configure Parameters */}
//             <div className="lp-panel">
//               <div className="lp-panel-head">
//                 <div className="lp-panel-title">
//                   <Sliders size={18} className="gold-txt" />
//                   <h3>Configure Parameters</h3>
//                 </div>
//                 <span className="lp-badge-pill">{presetLabel}</span>
//               </div>

//               <div className="lp-sim-control">
//                 <div className="lp-sim-label-row">
//                   <span>STAKED AMOUNT (SFP)</span>
//                   <div className="lp-sim-num-wrap">
//                     <input
//                       type="number"
//                       min={1}
//                       max={50000}
//                       value={stakeAmount}
//                       onChange={(e) => {
//                         setPresetLabel('Custom Stake');
//                         setStakeAmount(Math.max(1, Math.min(50000, Number(e.target.value) || 0)));
//                       }}
//                     />
//                     <span>SFP</span>
//                   </div>
//                 </div>
//                 <input
//                   type="range"
//                   min={1}
//                   max={50000}
//                   step={50}
//                   value={sim.amt}
//                   onChange={(e) => {
//                     setPresetLabel('Custom Stake');
//                     setStakeAmount(Number(e.target.value));
//                   }}
//                   className="lp-slider"
//                 />
//                 <div className="lp-slider-scale">
//                   <span>1 SFP</span>
//                   <span>10,000 SFP</span>
//                   <span>25,000 SFP</span>
//                   <span>50,000 SFP</span>
//                 </div>
//               </div>

//               <div className="lp-sim-control">
//                 <div className="lp-sim-label-row">
//                   <span>DAILY ROI RATE (%)</span>
//                   <b className="emerald-txt mono">{sim.rate.toFixed(1)}% / day</b>
//                 </div>
//                 <input
//                   type="range"
//                   min={0.2}
//                   max={1.0}
//                   step={0.1}
//                   value={sim.rate}
//                   onChange={(e) => setDailyRate(Number(e.target.value))}
//                   className="lp-slider emerald"
//                 />
//                 <div className="lp-slider-scale">
//                   <span>0.2% (6%/mo)</span>
//                   <span>0.6% (18%/mo)</span>
//                   <span>1.0% (30%/mo)</span>
//                 </div>
//               </div>

//               <div className="lp-sim-control">
//                 <div className="lp-sim-label-row">
//                   <span>PROJECTION DURATION (DAYS)</span>
//                   <b className="gold-txt mono">
//                     {sim.days} Days ({(sim.days / 30).toFixed(1)} Mo)
//                   </b>
//                 </div>
//                 <input
//                   type="range"
//                   min={7}
//                   max={540}
//                   step={1}
//                   value={sim.days}
//                   onChange={(e) => setDurationDays(Number(e.target.value))}
//                   className="lp-slider"
//                 />
//                 <div className="lp-slider-scale">
//                   <span>7 Days</span>
//                   <span>180 Days</span>
//                   <span>365 Days (1 Yr)</span>
//                   <span>540 Days (18 Mo)</span>
//                 </div>
//               </div>

//               <div className="lp-sim-control" style={{ marginBottom: 0 }}>
//                 <div className="lp-sim-label-row">
//                   <span>REWARD HANDLING STRATEGY</span>
//                 </div>
//                 <div className="lp-strategy-toggle">
//                   <button
//                     type="button"
//                     className={strategy === 'withdraw' ? 'active-gold' : ''}
//                     onClick={() => setStrategy('withdraw')}
//                   >
//                     Withdrawal (10% Fee)
//                   </button>
//                   <button
//                     type="button"
//                     className={strategy === 'reinvest' ? 'active-emerald' : ''}
//                     onClick={() => setStrategy('reinvest')}
//                   >
//                     Re-Invest (0% Fee)
//                   </button>
//                 </div>
//               </div>
//             </div>

//             {/* Right Panel: Projected Yield Breakdown */}
//             <div className="lp-panel">
//               <div className="lp-panel-head">
//                 <div className="lp-panel-title">
//                   <TrendingUp size={18} className="emerald-txt" />
//                   <h3>Projected Yield Breakdown</h3>
//                 </div>
//               </div>

//               <div className="lp-sim-highlights">
//                 <div className="lp-highlight-box">
//                   <div className="lp-hl-label">NET DAILY EARNING</div>
//                   <div className="lp-hl-val gold-txt">{sim.netDaily.toFixed(2)} SFP</div>
//                   <div className="lp-hl-sub">At {sim.rate.toFixed(1)}% daily rate</div>
//                 </div>
//                 <div className="lp-highlight-box is-emerald">
//                   <div className="lp-hl-label">{sim.days}-DAY NET RETURN</div>
//                   <div className="lp-hl-val emerald-txt">{sim.netPeriod.toFixed(2)} SFP</div>
//                   <div className="lp-hl-sub">
//                     {strategy === 'withdraw' ? 'Gross minus 10% fee' : 'Compounded / 0% fee'}
//                   </div>
//                 </div>
//               </div>

//               <div className="lp-breakdown-list">
//                 <div className="lp-bd-row">
//                   <span>Gross Period Yield (Before Fee)</span>
//                   <b className="mono">{sim.grossPeriod.toFixed(2)} SFP</b>
//                 </div>
//                 <div className="lp-bd-row">
//                   <span>Fee Deduction</span>
//                   <b className={`mono ${strategy === 'withdraw' ? 'danger-txt' : 'emerald-txt'}`}>
//                     {strategy === 'withdraw' ? `-${sim.feeAmount.toFixed(2)} SFP` : '0.00 SFP (0% Exempt)'}
//                   </b>
//                 </div>
//                 <div className="lp-bd-row">
//                   <span>Annualized Simple Rate (APR)</span>
//                   <b className="mono">{sim.apr.toFixed(2)}%</b>
//                 </div>
//                 <div className="lp-bd-row">
//                   <span>Unlocked Downline ROI Depth</span>
//                   <b className="gold-txt">{sim.depth}</b>
//                 </div>
//               </div>

//               <div className="lp-sim-footer">
//                 <span>Ready to activate this stake on BEP20?</span>
//                 <Link
//                   to={`/login?mode=register&amount=${sim.amt}`}
//                   className="lp-btn lp-btn-emerald lp-btn-md"
//                 >
//                   Register with {fmt(sim.amt)} SFP <ArrowRight size={15} />
//                 </Link>
//               </div>
//             </div>
//           </div>
//         </div>
//       </section>

//       {/* Section 03: Referral & Team Compensation Plan */}
//       <section className="lp-sec" id="referral">
//         <div className="wrap-w">
//           <div className="lp-sec-head sec-reveal">
//             <div className="lp-sec-tag">03 // MULTI-TIER NETWORK REWARDS</div>
//             <h2>Referral &amp; Team Compensation Plan</h2>
//             <p>
//               Earn instant one-time Direct Sponsor bonuses across 5 levels plus daily ROI matching shares
//               up to 25 team levels (valid downlines require ≥ 200 SFP active stake).
//             </p>
//           </div>

//           <div className="lp-ref-grid sec-reveal">
//             {/* Left: Direct Sponsor Bonus */}
//             <div className="lp-panel">
//               <div className="lp-panel-head">
//                 <div>
//                   <span className="lp-mini-tag gold">INSTANT BONUS</span>
//                   <h3 style={{ marginTop: 8 }}>Direct Sponsor Bonus (5 Levels)</h3>
//                   <p className="lp-panel-sub">
//                     Paid as a one-time percentage on the initial staking deposit made by recruited team
//                     members across five generations.
//                   </p>
//                 </div>
//                 <span className="lp-total-pill">5.0% Total Payout</span>
//               </div>

//               <div className="lp-direct-list">
//                 {DIRECT_SPONSOR.map((item, idx) => (
//                   <div className={`lp-direct-row ${idx === 0 ? 'is-l1' : ''}`} key={item.level}>
//                     <span>{item.level}</span>
//                     <b className={`mono ${idx === 0 ? 'gold-txt' : ''}`}>{item.pct}</b>
//                   </div>
//                 ))}
//               </div>

//               <div className="lp-rule-note">
//                 <span>Valid Referral Rule:</span>
//                 <b>≥ 200 SFP Active Stake</b>
//               </div>
//             </div>

//             {/* Right: Daily ROI Level Bonus (25 Levels) */}
//             <div className="lp-panel">
//               <div className="lp-panel-head">
//                 <div>
//                   <h3 style={{ marginBottom: 4 }}>Daily ROI Level Bonus (25 Levels)</h3>
//                   <p className="lp-panel-sub">
//                     Share of daily staking ROI generated by downline across up to 25 levels.
//                   </p>
//                 </div>
//                 <span className="lp-badge-pill emerald">15 Directs Unlocks All 25</span>
//               </div>

//               <div className="lp-table-wrap">
//                 <table className="lp-table">
//                   <thead>
//                     <tr>
//                       <th>TEAM LEVEL</th>
//                       <th>ROI BONUS SHARE</th>
//                       <th>DIRECT IDS REQUIRED</th>
//                       <th>SELF-ID BUSINESS</th>
//                     </tr>
//                   </thead>
//                   <tbody>
//                     {ROI_LEVELS.map((r) => (
//                       <tr key={r.level}>
//                         <td className="strong">{r.level}</td>
//                         <td className="emerald-txt mono strong">{r.share}</td>
//                         <td>{r.directs}</td>
//                         <td className="mono">{r.self}</td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>
//             </div>
//           </div>
//         </div>
//       </section>

//       {/* Section 04: Leadership Ranks (F1-F11) & Star Club CTO */}
//       <section className="lp-sec" id="ranks">
//         <div className="wrap-w">
//           <div className="lp-ranks-header sec-reveal">
//             <div>
//               <div className="lp-sec-tag">04 // RANKED BALANCED LEG STRUCTURE</div>
//               <h2>Leadership Ranks (F1–F11) &amp; Star Club CTO</h2>
//               <p>
//                 Awarded based on personal staking and balanced team volume split 50/50 between the
//                 strongest leg (HI Leg) and all remaining legs combined (Other Leg).
//               </p>
//             </div>

//             <div className="lp-rank-tabs">
//               {[
//                 ['all', 'All Ranks (F1–F11)'],
//                 ['base', 'F1–F3 Base Ranks'],
//                 ['cto', 'F4–F11 Star Club CTO'],
//               ].map(([key, label]) => (
//                 <button
//                   key={key}
//                   type="button"
//                   className={rankFilter === key ? 'active' : ''}
//                   onClick={() => setRankFilter(key)}
//                 >
//                   {rankFilter === key && (
//                     <motion.span
//                       layoutId="rank-tab-pill"
//                       className="lp-rank-tab-bg"
//                       transition={{ type: 'spring', stiffness: 380, damping: 30 }}
//                     />
//                   )}
//                   <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
//                 </button>
//               ))}
//             </div>
//           </div>

//           <div className="lp-qual-banner sec-reveal">
//             <Award size={18} className="gold-txt" />
//             <p>
//               <b className="gold-txt">Monthly Qualification Rule:</b> Leaders must generate at least{' '}
//               <b>10% new business volume</b> in their weaker leg every month to maintain daily Rank
//               Rewards and monthly Star Club Company Turnover (CTO) shares.
//             </p>
//           </div>

//           <div className="lp-panel lp-table-panel sec-reveal">
//             <div className="lp-table-wrap">
//               <table className="lp-table lp-ranks-table">
//                 <thead>
//                   <tr>
//                     <th>RANK</th>
//                     <th>SELF BUSINESS (SFP)</th>
//                     <th>TEAM BUSINESS (LEFT / HI LEG)</th>
//                     <th>TEAM BUSINESS (RIGHT / OTHER LEG)</th>
//                     <th>DAILY REWARD (SFP)</th>
//                     <th>STAR CLUB CTO SHARE</th>
//                   </tr>
//                 </thead>
//                 <tbody>
//                   {filteredRanks.map((r) => (
//                     <tr key={r.rank}>
//                       <td>
//                         <span className="lp-rank-badge">{r.rank}</span>
//                       </td>
//                       <td className="mono strong">{r.self}</td>
//                       <td className="mono">{r.hi}</td>
//                       <td className="mono">{r.other}</td>
//                       <td className="emerald-txt mono strong">{r.reward}</td>
//                       <td>
//                         {r.cto === '—' ? (
//                           <span className="muted">—</span>
//                         ) : (
//                           <span className="lp-cto-pill">{r.cto}</span>
//                         )}
//                       </td>
//                     </tr>
//                   ))}
//                 </tbody>
//               </table>
//             </div>
//           </div>
//         </div>
//       </section>

//       {/* Section 05: Terms and Conditions */}
//       <section className="lp-sec" id="terms">
//         <div className="wrap-w">
//           <div className="lp-sec-head sec-reveal">
//             <div className="lp-sec-tag">05 // PROTOCOL RULES &amp; GUIDELINES</div>
//             <h2>
//               Terms and <span className="gold-grad">Conditions</span>
//             </h2>
//             <p>
//               Core operational rules governing deposits, withdrawals, re-investments, and working
//               bonus eligibility on Safe Global.
//             </p>
//           </div>

//           <div className="lp-terms-grid sec-reveal">
//             <div className="lp-terms-list">
//               {TERMS_ITEMS.map((item) => (
//                 <motion.div
//                   key={item.num}
//                   whileHover={{ x: 6 }}
//                   transition={{ type: 'spring', stiffness: 360, damping: 26 }}
//                   className="lp-term-row"
//                 >
//                   <span className={`lp-term-num ${item.tone}`}>{item.num}</span>
//                   <div className="lp-term-body">
//                     {item.text}
//                     {item.highlight && <b className="gold-txt">{item.highlight}</b>}
//                     {item.suffix}
//                   </div>
//                 </motion.div>
//               ))}
//             </div>

//             <MagicCard
//               lift={-4}
//               spotlightColor="rgba(34, 211, 238, 0.2)"
//               className="lp-panel lp-terms-visual"
//             >
//               <BorderBeam colorFrom="#22d3ee" colorTo="#8b5cf6" duration={6} />
//               <div className="lp-terms-card-inner">
//                 <SafeGlobalMark size={44} />
//                 <div className="lp-terms-shield">
//                   <ShieldCheck size={34} />
//                 </div>
//                 <h3>Verified Protocol Rules</h3>
//                 <p>
//                   All deposits, 10% withdrawal deductions, 0% re-investment compounding, and 200 SFP
//                   valid-count checks are enforced automatically.
//                 </p>
//                 <div className="lp-terms-checklist">
//                   <div>
//                     <CheckCircle2 size={15} /> <span>1 SFP Minimum Entry</span>
//                   </div>
//                   <div>
//                     <CheckCircle2 size={15} /> <span>0% Re-Invest Fee</span>
//                   </div>
//                   <div>
//                     <CheckCircle2 size={15} /> <span>200 SFP Working Threshold</span>
//                   </div>
//                 </div>
//               </div>
//             </MagicCard>
//           </div>
//         </div>
//       </section>

//       {/* Footer */}
//       <footer className="lp-foot">
//         <div className="wrap-w">
//           <div className="lp-foot-top">
//             <div className="lp-foot-brand">
//               <SafeGlobalLogo />
//               <span className="lp-foot-net">BNB Smart Chain (BEP20)</span>
//             </div>
//             <div className="lp-foot-links">
//               <a href="#packages">Packages</a>
//               <a href="#simulator">Simulator</a>
//               <a href="#referral">Referral Plan</a>
//               <a href="#ranks">Ranks &amp; CTO</a>
//               <a href="#terms">Terms</a>
//               <Link to="/login">Login</Link>
//             </div>
//           </div>
//           <p className="lp-disclaimer">
//             Risk &amp; Due Diligence Notice: Digital assets and high-yield staking programs carry
//             significant financial risk. Reward rates shown (0.2%–1.0% daily), lock-in periods (12–18
//             months), 10% withdrawal deductions, and monthly qualification rules are platform parameters
//             and are not guaranteed. Only participate with capital you can afford to lose and verify
//             legality in your jurisdiction.
//           </p>
//         </div>
//       </footer>
//     </div>
//   );
// }


import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Lock,
  Menu,
  ShieldCheck,
  Sliders,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import ParticleWave from '../components/ParticleWave.jsx';
import { BorderBeam, MagicCard, ShimmerButton } from '../components/MagicUI.jsx';
import SafeGlobalLogo, { SafeGlobalMark } from '../components/SafeGlobalLogo.jsx';
import { publicApi } from '../lib/api.js';
import { useLive } from '../lib/hooks.js';
import { fmt } from '../lib/format.js';
import { useUser } from '../context/Session.jsx';

gsap.registerPlugin(ScrollTrigger);

const HERO_METRICS = [
  { label: 'SFP MARKET CAP', value: '$140M–$180M', sub: 'USDT Valuation', accent: 'gold' },
  { label: 'MAX SUPPLY', value: '500,000,000', sub: 'Total SFP Supply', accent: 'emerald' },
  { label: 'DAILY ROI RANGE', value: '0.2% – 1.0%', sub: '6% to 30% Monthly Yield', accent: 'gold' },
  { label: 'NETWORK DEPTH', value: '25 Levels', sub: 'Up to 15% L1 Bonus Share', accent: 'emerald' },
];

const TICKER_ITEMS = [
  'VALID ACCOUNT THRESHOLD: ≥ 200 SFP ACTIVE STAKE',
  'DIRECT SPONSOR BONUS: 3.0% L1 + 0.5% L2–L5',
  'NETWORK: BNB SMART CHAIN (BEP20)',
  'MIN DEPOSIT: 1 SFP | MIN WITHDRAWAL: 10 SFP',
  'RE-INVESTMENT / COMPOUNDING FEE: 0%',
  'STANDARD WITHDRAWAL FEE: 10%',
  'STAR CLUB CTO: 1-STAR TO 5-STAR POOLS',
];

const PACKAGES = [
  {
    id: 'safe-staking',
    tier: 'CORE TIER',
    capBadge: 'Min 1 SFP',
    name: 'Safe Staking',
    sub: 'Standard locked compounding tier',
    rate: '0.2% – 1.0%',
    rateUnit: '/ day',
    monthly: '6% to 30% Monthly Yield',
    specs: [
      { label: 'Required Stake', value: 'Minimum 1 SFP' },
      { label: 'Lock-in', value: 'Capital locked for 18 months' },
      { label: '1X Cap Rule', value: 'Principal non-withdrawable once earnings reach 100% (1X)' },
    ],
    cta: 'Stake Safe Staking',
    preset: { label: 'Safe Staking', amount: 1000, roi: 0.6, days: 540 },
    theme: 'gold',
    featured: false,
    soldOut: false,
  },
  {
    id: 'safe-bond',
    tier: 'LIQUID TIER',
    capBadge: 'No Lock-in',
    name: 'Safe Bond',
    sub: 'Flexible principal liquidity option',
    rate: '0.2%',
    rateUnit: '/ day',
    monthly: '6% Fixed Monthly Yield',
    specs: [
      { label: 'Required Stake', value: 'Flexible SFP deposit' },
      { label: 'Liquidity', value: 'Principal withdrawable anytime without 18-month lock-in' },
      { label: 'Withdrawal Rule', value: 'Subject to standard 10% platform fee' },
    ],
    cta: 'Stake Safe Bond',
    preset: { label: 'Safe Bond', amount: 1000, roi: 0.2, days: 30 },
    theme: 'emerald',
    featured: false,
    soldOut: false,
  },
  {
    id: 'premium',
    tier: 'CTO BONUS TIER',
    capBadge: 'Cap: 1,000',
    name: 'Premium Package',
    sub: 'High-tier stake + monthly CTO share',
    rate: '0.2% – 1.0%',
    rateUnit: '/ day',
    monthly: '+ 1% to 2% Monthly CTO Bonus',
    specs: [
      { label: 'Required Stake', value: '5,000 SFP' },
      { label: 'Lock-in', value: '18-month locking period' },
      { label: 'Supply Cap', value: 'Capped at 1,000 available packages globally' },
    ],
    cta: 'Stake 5,000 SFP',
    preset: { label: 'Premium Package', amount: 5000, roi: 0.6, days: 30 },
    theme: 'gold',
    featured: true,
    soldOut: false,
  },
  {
    id: 'royal',
    tier: 'ROYAL CTO TIER',
    capBadge: 'Sold Out (100)',
    name: 'Royal Package',
    sub: 'Executive 12-month CTO tier',
    rate: '0.2% – 1.0%',
    rateUnit: '/ day',
    monthly: '+ 1% to 3% Monthly CTO Bonus',
    specs: [
      { label: 'Required Stake', value: '9,000 SFP' },
      { label: 'Lock-in', value: '12-month locking period' },
      { label: 'Supply Cap', value: 'Limited to 100 global executive packages' },
    ],
    cta: 'Sold Out (9,000 SFP)',
    preset: { label: 'Royal Package', amount: 9000, roi: 0.8, days: 365 },
    theme: 'gold',
    featured: false,
    soldOut: true,
  },
];

// Build a landing-page card from a package the admin configured (live data from the server).
const num = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 4 });
const toCard = (p, firstCto) => {
  const cto = Number(p.ctoMax) > 0; const lock = Number(p.lockMonths) || 0; const fixed = p.type === 'fixed';
  const sameRate = Number(p.roiMin) === Number(p.roiMax); const soldOut = Boolean(p.soldOut);
  const unit = fixed ? `${num(p.minAmount)} SFP` : Number(p.maxAmount) > 0 ? `${num(p.minAmount)} – ${num(p.maxAmount)} SFP` : `Minimum ${num(p.minAmount)} SFP`;
  return {
    id: p.id,
    tier: cto ? 'CTO BONUS TIER' : lock === 0 ? 'LIQUID TIER' : 'CORE TIER',
    capBadge: soldOut ? `Sold Out (${num(p.slots)})` : Number(p.slots) > 0 ? `Cap: ${num(p.slots)}` : lock === 0 ? 'No Lock-in' : fixed ? `${num(p.minAmount)} SFP` : `Min ${num(p.minAmount)} SFP`,
    name: p.name,
    sub: p.desc || (lock > 0 ? `${lock}-month locked staking tier` : 'Flexible staking tier'),
    rate: sameRate ? `${num(p.roiMin)}%` : `${num(p.roiMin)}% – ${num(p.roiMax)}%`,
    rateUnit: '/ day',
    fixedRate: sameRate,
    monthly: cto ? `+ ${num(p.ctoMin)}% to ${num(p.ctoMax)}% Monthly CTO Bonus` : sameRate ? `${num(p.roiMin * 30)}% Fixed Monthly Yield` : `${num(p.roiMin * 30)}% to ${num(p.roiMax * 30)}% Monthly Yield`,
    specs: [
      { label: 'Required Stake', value: unit },
      { label: 'Lock-in', value: lock > 0 ? `Capital locked for ${lock} months` : 'No lock-in period' },
      Number(p.slots) > 0 ? { label: 'Supply Cap', value: `Limited to ${num(p.slots)} global packages` } : { label: 'Withdrawal Rule', value: p.earlyExit ? 'Principal can be withdrawn early (standard fee applies)' : 'Principal released after the lock period' },
    ],
    cta: soldOut ? `Sold Out (${num(p.minAmount)} SFP)` : fixed ? `Stake ${num(p.minAmount)} SFP` : `Stake ${p.name}`,
    preset: { label: p.name, amount: Number(p.minAmount) || 1000, roi: Number(((Number(p.roiMin) + Number(p.roiMax)) / 2).toFixed(2)), days: lock > 0 ? lock * 30 : 30 },
    theme: !cto && lock === 0 ? 'emerald' : 'gold',
    featured: cto && !soldOut && p.id === firstCto,
    soldOut,
  };
};

const DIRECT_SPONSOR = [
  { level: 'Level 1 (Direct Referral)', pct: '3.0%' },
  { level: 'Level 2 Downline', pct: '0.5%' },
  { level: 'Level 3 Downline', pct: '0.5%' },
  { level: 'Level 4 Downline', pct: '0.5%' },
  { level: 'Level 5 Downline', pct: '0.5%' },
];

const ROI_LEVELS = [
  { level: 'Level 1', share: '15%', directs: '1 Direct ID', self: '200 SFP' },
  { level: 'Level 2', share: '8%', directs: '2 Direct IDs', self: '400 SFP' },
  { level: 'Level 3', share: '5%', directs: '3 Direct IDs', self: '600 SFP' },
  { level: 'Level 4', share: '3%', directs: '4 Direct IDs', self: '800 SFP' },
  { level: 'Levels 5 to 20', share: '2% per level', directs: '5 to 13 Direct IDs (incremental)', self: '1,000 – 11,000 SFP' },
  { level: 'Levels 21 to 25', share: '4% per level', directs: '13 to 15 Direct IDs (incremental)', self: '12,000 – 20,000 SFP' },
];

const RANKS = [
  { rank: 'F1', self: '400 SFP', hi: '12,500', other: '12,500', reward: '15 / day', cto: '—', group: 'base' },
  { rank: 'F2', self: '1,000 SFP', hi: '25,000', other: '25,000', reward: '25 / day', cto: '—', group: 'base' },
  { rank: 'F3', self: '2,000 SFP', hi: '55,000', other: '55,000', reward: '50 / day', cto: '—', group: 'base' },
  { rank: 'F4', self: '3,500 SFP', hi: '110,000', other: '110,000', reward: '105 / day', cto: '1 Star CTO: 2.0%', group: 'cto' },
  { rank: 'F5', self: '5,500 SFP', hi: '250,000', other: '250,000', reward: '250 / day', cto: '1 Star CTO: 2.0%', group: 'cto' },
  { rank: 'F6', self: '12,000 SFP', hi: '500,000', other: '500,000', reward: '450 / day', cto: '2 Star CTO: 1.5%', group: 'cto' },
  { rank: 'F7', self: '14,000 SFP', hi: '1,250,000', other: '1,250,000', reward: '1,000 / day', cto: '2 Star CTO: 1.5%', group: 'cto' },
  { rank: 'F8', self: '16,000 SFP', hi: '2,500,000 (25 Lakh)', other: '2,500,000 (25 Lakh)', reward: '2,000 / day', cto: '3 Star CTO: 1.0%', group: 'cto' },
  { rank: 'F9', self: '18,000 SFP', hi: '5,000,000 (50 Lakh)', other: '5,000,000 (50 Lakh)', reward: '4,000 / day', cto: '3 Star CTO: 1.0%', group: 'cto' },
  { rank: 'F10', self: '20,000 SFP', hi: '12,500,000 (1.25 Cr)', other: '12,500,000 (1.25 Cr)', reward: '10,000 / day', cto: '4 Star CTO: 0.75%', group: 'cto' },
  { rank: 'F11', self: '220,000 SFP', hi: '25,000,000 (2.5 Cr)', other: '25,000,000 (2.5 Cr)', reward: '25,000 / day', cto: '5 Star CTO: 0.5%', group: 'cto' },
];

const TERMS_ITEMS = [
  { num: '01', text: 'Minimum Deposit: 1 SFP', tone: 'violet' },
  { num: '02', text: 'Minimum Withdrawal: 10 SFP', tone: 'cyan' },
  { num: '03', text: 'Turbine Applicable, Withdrawal Same Amount', tone: 'violet' },
  { num: '04', text: 'All Withdrawal Deduction: 10%', tone: 'cyan' },
  { num: '05', text: 'Re-Invest: No Deduction', tone: 'violet' },
  {
    num: '06',
    text: 'All Working Bonus & Direct Sponsor Counts Are Based on ',
    highlight: '200 SFP',
    suffix: ' Valid Count.',
    tone: 'cyan',
  },
];

function getUnlockedDepth(amount) {
  if (amount >= 20000) return 'Levels 1 to 25 (Full Depth)';
  if (amount >= 12000) return 'Levels 1 to 21+';
  if (amount >= 1000) return 'Levels 1 to 20 Tier';
  if (amount >= 800) return 'Levels 1 to 4';
  if (amount >= 600) return 'Levels 1 to 3';
  if (amount >= 400) return 'Levels 1 to 2';
  if (amount >= 200) return 'Level 1 (15% Share)';
  return 'Below 200 SFP threshold';
}

export default function Landing() {
  const { user } = useUser();
  const nav = useNavigate();
  const rootRef = useRef(null);
  const [solid, setSolid] = useState(false);
  const [liveStats, setLiveStats] = useState(null);

  // Simulator state
  const [presetLabel, setPresetLabel] = useState('Custom Stake');
  const [stakeAmount, setStakeAmount] = useState(5000);
  const [dailyRate, setDailyRate] = useState(0.6);
  const [durationDays, setDurationDays] = useState(30);
  const [strategy, setStrategy] = useState('withdraw'); // 'withdraw' (10% fee) | 'reinvest' (0% fee)

  // Ranks filter tab
  const [rankFilter, setRankFilter] = useState('all');
  const [mobileMenu, setMobileMenu] = useState(false);

  const loadStats = () => publicApi.get('/public/stats').then(setLiveStats).catch(() => { });
  useLive('packages', loadStats); // admin adds / edits / deletes a package -> landing updates instantly

  // Packages shown on the landing page = whatever the admin has set (falls back to the static list if the server is unreachable).
  const cards = useMemo(() => {
    if (!liveStats?.packages) return PACKAGES;
    const act = liveStats.packages.filter((p) => p.active !== false);
    const firstCto = act.find((p) => Number(p.ctoMax) > 0 && !p.soldOut)?.id;
    return act.map((p) => toCard(p, firstCto));
  }, [liveStats]);

  useEffect(() => {
    loadStats();
    const onScroll = () => setSolid(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.hero-stagger', {
        y: 28,
        opacity: 0,
        duration: 0.85,
        stagger: 0.1,
        ease: 'power3.out',
        delay: 0.08,
      });
      gsap.utils.toArray('.sec-reveal').forEach((el) => {
        gsap.from(el, {
          y: 30,
          opacity: 0,
          duration: 0.75,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 86%', once: true },
        });
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const sim = useMemo(() => {
    const amt = Math.max(1, Number(stakeAmount) || 0);
    const rate = Math.min(1.0, Math.max(0.2, Number(dailyRate) || 0.2));
    const days = Math.min(540, Math.max(7, Number(durationDays) || 30));

    const grossDaily = amt * (rate / 100);
    const grossPeriod = grossDaily * days;
    const feeRate = strategy === 'withdraw' ? 0.1 : 0;
    const feeAmount = grossPeriod * feeRate;
    const netDaily = grossDaily * (1 - feeRate);
    const netPeriod = grossPeriod - feeAmount;
    const apr = rate * 365;

    return {
      amt,
      rate,
      days,
      grossDaily,
      grossPeriod,
      feeAmount,
      netDaily,
      netPeriod,
      apr,
      depth: getUnlockedDepth(amt),
    };
  }, [stakeAmount, dailyRate, durationDays, strategy]);

  const filteredRanks = useMemo(() => {
    if (rankFilter === 'base') return RANKS.filter((r) => r.group === 'base');
    if (rankFilter === 'cto') return RANKS.filter((r) => r.group === 'cto');
    return RANKS;
  }, [rankFilter]);

  const handlePackageClick = (pkg) => {
    if (pkg.soldOut) return;
    if (user) {
      nav('/app');
      return;
    }
    nav(
      `/login?mode=register&pkg=${encodeURIComponent(pkg.name)}&amount=${pkg.preset.amount}`,
    );
  };

  return (
    <div className="lp" id="top" ref={rootRef}>
      <ParticleWave />
      <div className="lp-ambient-glow" aria-hidden="true" />

      {/* Fixed Navigation */}
      <nav className={`lp-nav ${solid ? 'solid' : ''}`}>
        <div className="wrap-w lp-nav-in">
          <SafeGlobalLogo />
          <div className="lp-links">
            <a href="#packages">Packages</a>
            <a href="#simulator">Simulator</a>
            <a href="#referral">Referral Plan</a>
            <a href="#ranks">Ranks &amp; CTO</a>
            <a href="#terms">Terms</a>
          </div>
          <div className="lp-nav-actions">
            {user ? (
              <Link to="/app" className="lp-btn lp-btn-gold lp-btn-sm">
                Open Dashboard <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="lp-btn lp-btn-ghost lp-btn-sm">
                  Login
                </Link>
                <Link to="/login?mode=register" className="lp-btn lp-btn-gold lp-btn-sm lp-nav-reg">
                  Register <ArrowRight size={14} />
                </Link>
              </>
            )}
            <button
              type="button"
              className="lp-mobile-toggle"
              onClick={() => setMobileMenu((v) => !v)}
              aria-label={mobileMenu ? 'Close navigation' : 'Open navigation'}
            >
              {mobileMenu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {mobileMenu && (
          <div className="lp-mobile-drawer">
            <a href="#packages" onClick={() => setMobileMenu(false)}>Packages</a>
            <a href="#simulator" onClick={() => setMobileMenu(false)}>Simulator</a>
            <a href="#referral" onClick={() => setMobileMenu(false)}>Referral Plan</a>
            <a href="#ranks" onClick={() => setMobileMenu(false)}>Ranks &amp; CTO</a>
            <a href="#terms" onClick={() => setMobileMenu(false)}>Terms</a>
            {!user && (
              <Link
                to="/login?mode=register"
                className="lp-btn lp-btn-gold lp-btn-md"
                style={{ marginTop: 6 }}
                onClick={() => setMobileMenu(false)}
              >
                Register Now <ArrowRight size={15} />
              </Link>
            )}
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <header className="lp-hero">
        <div className="lp-hero-grid-overlay" aria-hidden="true" />
        <div className="wrap-w lp-hero-content">
          <div className="lp-pill hero-stagger">
            <span className="lp-pill-dot" />
            <span>BNB Smart Chain (BEP20) · SafePal (SFP) Decentralized Staking Protocol</span>
          </div>

          <h1 className="hero-stagger">
            Next-Gen SFP Staking &amp; <span className="gold-grad">Global Yield Architecture</span>
          </h1>

          <p className="lp-hero-lead hero-stagger">
            Experience <b>Safe Global (safeglobal.io)</b>—combining flexible and fixed-term SafePal (SFP)
            staking tiers, a 25-level referral engine, and F1–F11 Star Club Company Turnover pools.
          </p>

          <div className="lp-hero-ctas hero-stagger">
            <a href="#packages" className="lp-btn lp-btn-gold lp-btn-lg">
              Explore Staking Packages <ArrowRight size={17} />
            </a>
            <Link to="/login?mode=register" className="lp-btn lp-btn-outline lp-btn-lg">
              <Wallet size={17} /> Connect SafePal &amp; Register
            </Link>
          </div>

          {/* 4 Metric Cards (MagicCard) */}
          <div className="lp-metrics hero-stagger">
            {HERO_METRICS.map((m) => (
              <MagicCard
                className="lp-metric-card"
                key={m.label}
                lift={-3}
                spotlightColor={
                  m.accent === 'emerald'
                    ? 'rgba(139, 92, 246, 0.22)'
                    : 'rgba(34, 211, 238, 0.22)'
                }
              >
                <div className="lp-metric-label">{m.label}</div>
                <div className={`lp-metric-val ${m.accent}`}>{m.value}</div>
                <div className="lp-metric-sub">{m.sub}</div>
              </MagicCard>
            ))}
          </div>

          {liveStats && (liveStats.members > 0 || liveStats.totalStaked > 0) && (
            <div className="lp-live-bar hero-stagger">
              <span>
                <span className="lp-live-dot" /> Live Ledger:
              </span>
              <span>
                <b>{fmt(liveStats.members || 0)}</b> Active Members
              </span>
              <span>
                <b>{fmt(liveStats.totalStaked || 0)}</b> SFP Staked
              </span>
              <span>
                <b>{fmt(liveStats.totalPaid || 0)}</b> SFP Distributed
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Scrolling Marquee Strip */}
      <div className="lp-marquee" aria-hidden="true">
        <div className="lp-marquee-track">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
            <span className="lp-marquee-item" key={idx}>
              <i className="lp-marquee-dot" />
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Section 01: Packages */}
      <section className="lp-sec" id="packages">
        <div className="wrap-w">
          <div className="lp-sec-head sec-reveal">
            <div className="lp-sec-tag">01 // STAKING TIERS &amp; CTO POOLS</div>
            <h2>Investment &amp; Staking Packages</h2>
            <p>
              Select any SafePal (SFP) staking package below to pre-configure your simulator and begin
              earning daily BEP20 staking rewards.
            </p>
          </div>

          <div className="lp-pkg-grid sec-reveal">
            {cards.map((pkg) => (
              <MagicCard
                key={pkg.id}
                lift={pkg.soldOut ? -2 : -6}
                spotlightColor={
                  pkg.theme === 'emerald'
                    ? 'rgba(139, 92, 246, 0.22)'
                    : 'rgba(34, 211, 238, 0.22)'
                }
                className={`lp-pkg-card theme-${pkg.theme} ${pkg.featured ? 'is-featured' : ''} ${pkg.soldOut ? 'is-soldout' : ''}`}
              >
                {pkg.featured && <BorderBeam colorFrom="#22d3ee" colorTo="#8b5cf6" duration={6} />}
                <div className="lp-pkg-top">
                  <span className={`lp-tier-badge ${pkg.theme}`}>{pkg.tier}</span>
                  <span className={`lp-cap-tag ${pkg.soldOut ? 'danger' : ''}`}>{pkg.capBadge}</span>
                </div>

                <div className="lp-pkg-title">
                  <h3>{pkg.name}</h3>
                  <p>{pkg.sub}</p>
                </div>

                <div className="lp-pkg-rate-box">
                  <div className="lp-pkg-rate-lbl">
                    {pkg.fixedRate || pkg.id === 'safe-bond' ? 'FIXED DAILY RETURN' : pkg.featured || pkg.soldOut ? 'DAILY + MONTHLY CTO' : 'DAILY STAKING RETURN'}
                  </div>
                  <div className="lp-pkg-rate-val">
                    <b>{pkg.rate}</b>
                    <span>{pkg.rateUnit}</span>
                  </div>
                  <div className="lp-pkg-monthly">{pkg.monthly}</div>
                </div>

                <ul className="lp-pkg-specs">
                  {pkg.specs.map((s) => (
                    <li key={s.label}>
                      <CheckCircle2 size={15} className="lp-spec-ic" />
                      <div>
                        <b>{s.label}:</b> <span>{s.value}</span>
                      </div>
                    </li>
                  ))}
                </ul>

                {pkg.featured ? (
                  <ShimmerButton
                    type="button"
                    onClick={() => handlePackageClick(pkg)}
                    className="lp-btn lp-pkg-cta lp-btn-gold"
                  >
                    {pkg.cta} <ArrowRight size={15} />
                  </ShimmerButton>
                ) : (
                  <motion.button
                    type="button"
                    disabled={pkg.soldOut}
                    onClick={() => handlePackageClick(pkg)}
                    whileHover={pkg.soldOut ? undefined : { scale: 1.015 }}
                    whileTap={pkg.soldOut ? undefined : { scale: 0.975 }}
                    className={`lp-btn lp-pkg-cta lp-btn-tier-${pkg.theme} ${pkg.soldOut ? 'is-disabled' : ''}`}
                  >
                    {pkg.soldOut ? <Lock size={15} /> : null}
                    {pkg.cta}
                    {!pkg.soldOut ? <ArrowRight size={15} /> : null}
                  </motion.button>
                )}
              </MagicCard>
            ))}
          </div>
        </div>
      </section>

      {/* Section 02: Interactive Yield & Withdrawal Simulator */}
      <section className="lp-sec" id="simulator">
        <div className="wrap-w">
          <div className="lp-sec-head sec-reveal">
            <div className="lp-sec-tag">02 // INTERACTIVE YIELD ENGINE</div>
            <h2>Staking Yield &amp; Withdrawal Simulator</h2>
            <p>
              Adjust your SFP stake, daily ROI rate, and projection duration to compare net returns under the{' '}
              <span className="gold-txt">10% Withdrawal Fee</span> vs{' '}
              <span className="emerald-txt">0% Re-Investment</span> mode.
            </p>
          </div>

          <div className="lp-sim-grid sec-reveal">
            {/* Left Panel: Configure Parameters */}
            <div className="lp-panel">
              <div className="lp-panel-head">
                <div className="lp-panel-title">
                  <Sliders size={18} className="gold-txt" />
                  <h3>Configure Parameters</h3>
                </div>
                <span className="lp-badge-pill">{presetLabel}</span>
              </div>

              <div className="lp-sim-control">
                <div className="lp-sim-label-row">
                  <span>STAKED AMOUNT (SFP)</span>
                  <div className="lp-sim-num-wrap">
                    <input
                      type="number"
                      min={1}
                      max={50000}
                      value={stakeAmount}
                      onChange={(e) => {
                        setPresetLabel('Custom Stake');
                        setStakeAmount(Math.max(1, Math.min(50000, Number(e.target.value) || 0)));
                      }}
                    />
                    <span>SFP</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={1}
                  max={50000}
                  step={50}
                  value={sim.amt}
                  onChange={(e) => {
                    setPresetLabel('Custom Stake');
                    setStakeAmount(Number(e.target.value));
                  }}
                  className="lp-slider"
                />
                <div className="lp-slider-scale">
                  <span>1 SFP</span>
                  <span>10,000 SFP</span>
                  <span>25,000 SFP</span>
                  <span>50,000 SFP</span>
                </div>
              </div>

              <div className="lp-sim-control">
                <div className="lp-sim-label-row">
                  <span>DAILY ROI RATE (%)</span>
                  <b className="emerald-txt mono">{sim.rate.toFixed(1)}% / day</b>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={1.0}
                  step={0.1}
                  value={sim.rate}
                  onChange={(e) => setDailyRate(Number(e.target.value))}
                  className="lp-slider emerald"
                />
                <div className="lp-slider-scale">
                  <span>0.2% (6%/mo)</span>
                  <span>0.6% (18%/mo)</span>
                  <span>1.0% (30%/mo)</span>
                </div>
              </div>

              <div className="lp-sim-control">
                <div className="lp-sim-label-row">
                  <span>PROJECTION DURATION (DAYS)</span>
                  <b className="gold-txt mono">
                    {sim.days} Days ({(sim.days / 30).toFixed(1)} Mo)
                  </b>
                </div>
                <input
                  type="range"
                  min={7}
                  max={540}
                  step={1}
                  value={sim.days}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="lp-slider"
                />
                <div className="lp-slider-scale">
                  <span>7 Days</span>
                  <span>180 Days</span>
                  <span>365 Days (1 Yr)</span>
                  <span>540 Days (18 Mo)</span>
                </div>
              </div>

              <div className="lp-sim-control" style={{ marginBottom: 0 }}>
                <div className="lp-sim-label-row">
                  <span>REWARD HANDLING STRATEGY</span>
                </div>
                <div className="lp-strategy-toggle">
                  <button
                    type="button"
                    className={strategy === 'withdraw' ? 'active-gold' : ''}
                    onClick={() => setStrategy('withdraw')}
                  >
                    Withdrawal (10% Fee)
                  </button>
                  <button
                    type="button"
                    className={strategy === 'reinvest' ? 'active-emerald' : ''}
                    onClick={() => setStrategy('reinvest')}
                  >
                    Re-Invest (0% Fee)
                  </button>
                </div>
              </div>
            </div>

            {/* Right Panel: Projected Yield Breakdown */}
            <div className="lp-panel">
              <div className="lp-panel-head">
                <div className="lp-panel-title">
                  <TrendingUp size={18} className="emerald-txt" />
                  <h3>Projected Yield Breakdown</h3>
                </div>
              </div>

              <div className="lp-sim-highlights">
                <div className="lp-highlight-box">
                  <div className="lp-hl-label">NET DAILY EARNING</div>
                  <div className="lp-hl-val gold-txt">{sim.netDaily.toFixed(2)} SFP</div>
                  <div className="lp-hl-sub">At {sim.rate.toFixed(1)}% daily rate</div>
                </div>
                <div className="lp-highlight-box is-emerald">
                  <div className="lp-hl-label">{sim.days}-DAY NET RETURN</div>
                  <div className="lp-hl-val emerald-txt">{sim.netPeriod.toFixed(2)} SFP</div>
                  <div className="lp-hl-sub">
                    {strategy === 'withdraw' ? 'Gross minus 10% fee' : 'Compounded / 0% fee'}
                  </div>
                </div>
              </div>

              <div className="lp-breakdown-list">
                <div className="lp-bd-row">
                  <span>Gross Period Yield (Before Fee)</span>
                  <b className="mono">{sim.grossPeriod.toFixed(2)} SFP</b>
                </div>
                <div className="lp-bd-row">
                  <span>Fee Deduction</span>
                  <b className={`mono ${strategy === 'withdraw' ? 'danger-txt' : 'emerald-txt'}`}>
                    {strategy === 'withdraw' ? `-${sim.feeAmount.toFixed(2)} SFP` : '0.00 SFP (0% Exempt)'}
                  </b>
                </div>
                <div className="lp-bd-row">
                  <span>Annualized Simple Rate (APR)</span>
                  <b className="mono">{sim.apr.toFixed(2)}%</b>
                </div>
                <div className="lp-bd-row">
                  <span>Unlocked Downline ROI Depth</span>
                  <b className="gold-txt">{sim.depth}</b>
                </div>
              </div>

              <div className="lp-sim-footer">
                <span>Ready to activate this stake on BEP20?</span>
                <Link
                  to={`/login?mode=register&amount=${sim.amt}`}
                  className="lp-btn lp-btn-emerald lp-btn-md"
                >
                  Register with {fmt(sim.amt)} SFP <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 03: Referral & Team Compensation Plan */}
      <section className="lp-sec" id="referral">
        <div className="wrap-w">
          <div className="lp-sec-head sec-reveal">
            <div className="lp-sec-tag">03 // MULTI-TIER NETWORK REWARDS</div>
            <h2>Referral &amp; Team Compensation Plan</h2>
            <p>
              Earn instant one-time Direct Sponsor bonuses across 5 levels plus daily ROI matching shares
              up to 25 team levels (valid downlines require ≥ 200 SFP active stake).
            </p>
          </div>

          <div className="lp-ref-grid sec-reveal">
            {/* Left: Direct Sponsor Bonus */}
            <div className="lp-panel">
              <div className="lp-panel-head">
                <div>
                  <span className="lp-mini-tag gold">INSTANT BONUS</span>
                  <h3 style={{ marginTop: 8 }}>Direct Sponsor Bonus (5 Levels)</h3>
                  <p className="lp-panel-sub">
                    Paid as a one-time percentage on the initial staking deposit made by recruited team
                    members across five generations.
                  </p>
                </div>
                <span className="lp-total-pill">5.0% Total Payout</span>
              </div>

              <div className="lp-direct-list">
                {DIRECT_SPONSOR.map((item, idx) => (
                  <div className={`lp-direct-row ${idx === 0 ? 'is-l1' : ''}`} key={item.level}>
                    <span>{item.level}</span>
                    <b className={`mono ${idx === 0 ? 'gold-txt' : ''}`}>{item.pct}</b>
                  </div>
                ))}
              </div>

              <div className="lp-rule-note">
                <span>Valid Referral Rule:</span>
                <b>≥ 200 SFP Active Stake</b>
              </div>
            </div>

            {/* Right: Daily ROI Level Bonus (25 Levels) */}
            <div className="lp-panel">
              <div className="lp-panel-head">
                <div>
                  <h3 style={{ marginBottom: 4 }}>Daily ROI Level Bonus (25 Levels)</h3>
                  <p className="lp-panel-sub">
                    Share of daily staking ROI generated by downline across up to 25 levels.
                  </p>
                </div>
                <span className="lp-badge-pill emerald">15 Directs Unlocks All 25</span>
              </div>

              <div className="lp-table-wrap">
                <table className="lp-table">
                  <thead>
                    <tr>
                      <th>TEAM LEVEL</th>
                      <th>ROI BONUS SHARE</th>
                      <th>DIRECT IDS REQUIRED</th>
                      <th>SELF-ID BUSINESS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ROI_LEVELS.map((r) => (
                      <tr key={r.level}>
                        <td className="strong">{r.level}</td>
                        <td className="emerald-txt mono strong">{r.share}</td>
                        <td>{r.directs}</td>
                        <td className="mono">{r.self}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 04: Leadership Ranks (F1-F11) & Star Club CTO */}
      <section className="lp-sec" id="ranks">
        <div className="wrap-w">
          <div className="lp-ranks-header sec-reveal">
            <div>
              <div className="lp-sec-tag">04 // RANKED BALANCED LEG STRUCTURE</div>
              <h2>Leadership Ranks (F1–F11) &amp; Star Club CTO</h2>
              <p>
                Awarded based on personal staking and balanced team volume split 50/50 between the
                strongest leg (HI Leg) and all remaining legs combined (Other Leg).
              </p>
            </div>

            <div className="lp-rank-tabs">
              {[
                ['all', 'All Ranks (F1–F11)'],
                ['base', 'F1–F3 Base Ranks'],
                ['cto', 'F4–F11 Star Club CTO'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={rankFilter === key ? 'active' : ''}
                  onClick={() => setRankFilter(key)}
                >
                  {rankFilter === key && (
                    <motion.span
                      layoutId="rank-tab-pill"
                      className="lp-rank-tab-bg"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="lp-qual-banner sec-reveal">
            <Award size={18} className="gold-txt" />
            <p>
              <b className="gold-txt">Monthly Qualification Rule:</b> Leaders must generate at least{' '}
              <b>10% new business volume</b> in their weaker leg every month to maintain daily Rank
              Rewards and monthly Star Club Company Turnover (CTO) shares.
            </p>
          </div>

          <div className="lp-panel lp-table-panel sec-reveal">
            <div className="lp-table-wrap">
              <table className="lp-table lp-ranks-table">
                <thead>
                  <tr>
                    <th>RANK</th>
                    <th>SELF BUSINESS (SFP)</th>
                    <th>TEAM BUSINESS (LEFT / HI LEG)</th>
                    <th>TEAM BUSINESS (RIGHT / OTHER LEG)</th>
                    <th>DAILY REWARD (SFP)</th>
                    <th>STAR CLUB CTO SHARE</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRanks.map((r) => (
                    <tr key={r.rank}>
                      <td>
                        <span className="lp-rank-badge">{r.rank}</span>
                      </td>
                      <td className="mono strong">{r.self}</td>
                      <td className="mono">{r.hi}</td>
                      <td className="mono">{r.other}</td>
                      <td className="emerald-txt mono strong">{r.reward}</td>
                      <td>
                        {r.cto === '—' ? (
                          <span className="muted">—</span>
                        ) : (
                          <span className="lp-cto-pill">{r.cto}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Section 05: Terms and Conditions */}
      <section className="lp-sec" id="terms">
        <div className="wrap-w">
          <div className="lp-sec-head sec-reveal">
            <div className="lp-sec-tag">05 // PROTOCOL RULES &amp; GUIDELINES</div>
            <h2>
              Terms and <span className="gold-grad">Conditions</span>
            </h2>
            <p>
              Core operational rules governing deposits, withdrawals, re-investments, and working
              bonus eligibility on Safe Global.
            </p>
          </div>

          <div className="lp-terms-grid sec-reveal">
            <div className="lp-terms-list">
              {TERMS_ITEMS.map((item) => (
                <motion.div
                  key={item.num}
                  whileHover={{ x: 6 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                  className="lp-term-row"
                >
                  <span className={`lp-term-num ${item.tone}`}>{item.num}</span>
                  <div className="lp-term-body">
                    {item.text}
                    {item.highlight && <b className="gold-txt">{item.highlight}</b>}
                    {item.suffix}
                  </div>
                </motion.div>
              ))}
            </div>

            <MagicCard
              lift={-4}
              spotlightColor="rgba(34, 211, 238, 0.2)"
              className="lp-panel lp-terms-visual"
            >
              <BorderBeam colorFrom="#22d3ee" colorTo="#8b5cf6" duration={6} />
              <div className="lp-terms-card-inner">
                <SafeGlobalMark size={44} />
                <div className="lp-terms-shield">
                  <ShieldCheck size={34} />
                </div>
                <h3>Verified Protocol Rules</h3>
                <p>
                  All deposits, 10% withdrawal deductions, 0% re-investment compounding, and 200 SFP
                  valid-count checks are enforced automatically.
                </p>
                <div className="lp-terms-checklist">
                  <div>
                    <CheckCircle2 size={15} /> <span>1 SFP Minimum Entry</span>
                  </div>
                  <div>
                    <CheckCircle2 size={15} /> <span>0% Re-Invest Fee</span>
                  </div>
                  <div>
                    <CheckCircle2 size={15} /> <span>200 SFP Working Threshold</span>
                  </div>
                </div>
              </div>
            </MagicCard>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="lp-foot">
        <div className="wrap-w">
          <div className="lp-foot-top">
            <div className="lp-foot-brand">
              <SafeGlobalLogo />
              <span className="lp-foot-net">BNB Smart Chain (BEP20)</span>
            </div>
            <div className="lp-foot-links">
              <a href="#packages">Packages</a>
              <a href="#simulator">Simulator</a>
              <a href="#referral">Referral Plan</a>
              <a href="#ranks">Ranks &amp; CTO</a>
              <a href="#terms">Terms</a>
              <Link to="/login">Login</Link>
            </div>
          </div>
          <p className="lp-disclaimer">
            Risk &amp; Due Diligence Notice: Digital assets and high-yield staking programs carry
            significant financial risk. Reward rates shown (0.2%–1.0% daily), lock-in periods (12–18
            months), 10% withdrawal deductions, and monthly qualification rules are platform parameters
            and are not guaranteed. Only participate with capital you can afford to lose and verify
            legality in your jurisdiction.
          </p>
        </div>
      </footer>
    </div>
  );
}