import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Lock, MapPin, ShieldCheck, Fingerprint } from 'lucide-react';
import KittaLogo from '@/components/ui/KittaLogo';
import {
  FaqAccordion,
  LandingThemeToggle,
  QuickUnitConverter,
  RoleWorkflowTabs,
} from '@/components/landing/LandingClient';
import ContactSection from '@/components/landing/ContactSection';

const STATS = [
  { value: '04', label: 'Mandatory records checked' },
  { value: '77', label: 'Nepal districts supported' },
  { value: '00', label: 'Public deed scan URLs' },
  { value: '02', label: 'Unit systems (Hill & Terai)' },
] as const;

const CHECKS = [
  {
    no: '01',
    doc: 'Lalpurja',
    nep: 'लालपुर्जा',
    check: 'Title deed scan is hashed with SHA-256 and checked against previous submissions to block duplicate listings of the same land.',
    gate: 'HASH GUARD',
  },
  {
    no: '02',
    doc: 'Citizenship ID',
    nep: 'नागरिकता',
    check: 'Owner identity document matched against the registered title holder name before the parcel enters the review queue.',
    gate: 'OWNER MATCH',
  },
  {
    no: '03',
    doc: 'Cadastral Naksha',
    nep: 'नक्सा',
    check: 'Boundary polygon measured in Hill (Ropani) or Terai (Bigha) units and checked for geometric overlap against listed parcels.',
    gate: 'OVERLAP GUARD',
  },
  {
    no: '04',
    doc: 'Tax Receipt',
    nep: 'तिरो रसिद',
    check: 'Latest local revenue clearance verified for the current fiscal year to confirm active municipal standing.',
    gate: 'FISCAL CHECK',
  },
] as const;

const HILL_DISTRICTS = ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Kaski', 'Kavrepalanchok', 'Dhading'] as const;
const TERAI_DISTRICTS = ['Chitwan', 'Sunsari', 'Morang', 'Rupandehi', 'Jhapa', 'Banke'] as const;

const SAFEGUARDS = [
  {
    icon: Fingerprint,
    title: 'SHA-256 duplicate blocking',
    desc: 'Re-uploading an already-submitted Lalpurja flags the listing immediately.',
  },
  {
    icon: MapPin,
    title: 'Polygon overlap check',
    desc: 'Boundary geometry is verified against neighboring verified parcels.',
  },
  {
    icon: Lock,
    title: 'Private document buckets',
    desc: 'No public CDN links and no-store session APIs protect every scan.',
  },
  {
    icon: ShieldCheck,
    title: 'Audit-logged human review',
    desc: 'A named reviewer records every approval or rejection in the ledger.',
  },
] as const;

export default function HomePage() {
  return (
    <main className="min-h-[100svh] bg-[#f4efe4] dark:bg-[#08130e] text-[#0e2418] dark:text-[#f2ede2] font-sans transition-colors duration-200 selection:bg-[#0e2418] selection:text-[#f4efe4] dark:selection:bg-[#d49a45] dark:selection:text-[#08130e]">
      {/* Sticky archival ledger header */}
      <header className="sticky top-0 z-50 bg-[#f4efe4]/95 dark:bg-[#08130e]/95 backdrop-blur-sm border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="shrink-0">
            <KittaLogo
              size={22}
              markClassName="text-[#0e2418] dark:text-[#f2ede2] shrink-0"
              kittaClassName="font-extrabold text-[#0e2418] dark:text-[#f2ede2]"
              accentClassName="font-semibold text-[#a83228] dark:text-[#d49a45]"
              accentColor="#a83228"
              textClassName="text-xs sm:text-sm uppercase tracking-[0.14em] whitespace-nowrap leading-none"
            />
          </Link>

          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-7 font-mono text-[11px] uppercase tracking-[0.12em] text-[#0e2418]/75 dark:text-[#d5cec0]"
          >
            <a href="#records" className="hover:text-[#0e2418] dark:hover:text-[#f2ede2] transition-colors">
              Records
            </a>
            <a href="#workflow" className="hover:text-[#0e2418] dark:hover:text-[#f2ede2] transition-colors">
              Workflow
            </a>
            <a href="#converter" className="hover:text-[#0e2418] dark:hover:text-[#f2ede2] transition-colors">
              Units
            </a>
            <a href="#districts" className="hover:text-[#0e2418] dark:hover:text-[#f2ede2] transition-colors">
              Districts
            </a>
            <a href="#faq" className="hover:text-[#0e2418] dark:hover:text-[#f5f0e6] transition-colors">
              FAQ
            </a>
            <a href="#contact" className="hover:text-[#0e2418] dark:hover:text-[#f5f0e6] transition-colors">
              Contact
            </a>
            <Link
              href="/valley"
              className="font-bold text-[#a83228] dark:text-[#d49a45] hover:opacity-80 transition-opacity"
            >
              3D Valley ↗
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <LandingThemeToggle />
            <Link
              href="/login"
              className="hidden sm:inline-block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e2418] dark:text-[#f2ede2] hover:text-[#a83228] dark:hover:text-[#d49a45] transition-colors whitespace-nowrap"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 bg-[#0e2418] dark:bg-[#f2ede2] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#f4efe4] dark:text-[#08130e] hover:bg-[#193d29] dark:hover:bg-[#d49a45] transition-colors whitespace-nowrap rounded-sm"
            >
              Get started
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      {/* HERO — Editorial Front Page + Cadastral Survey Plate */}
      <section className="mx-auto max-w-7xl px-5 sm:px-8 pt-12 pb-16 sm:pt-20 sm:pb-20 border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#d49a45]">
              <span>Nepal Land Verification Ledger</span>
              <span className="text-[#0e2418]/30 dark:text-[#f2ede2]/30">/</span>
              <span className="text-[#0e2418]/65 dark:text-[#c7bfb0]">Pre-Transfer Registry</span>
            </div>

            <h1 className="text-4xl sm:text-6xl xl:text-[4.5rem] font-extrabold tracking-[-0.038em] leading-[0.96] text-[#0e2418] dark:text-[#f2ede2]">
              Papers checked before land goes live.
            </h1>

            <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[#0e2418]/80 dark:text-[#d5cec0]">
              A verified land listing platform built around Nepal&apos;s real documentation flow. No anonymous scraping, no duplicate deeds, no unverified listings—every parcel passes four checks and a named admin review before buyers see it.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 bg-[#0e2418] dark:bg-[#f2ede2] px-6 py-3.5 text-sm font-bold text-[#f4efe4] dark:text-[#08130e] hover:bg-[#193d29] dark:hover:bg-[#d49a45] transition-colors rounded-sm"
              >
                Create account
                <ArrowRight size={15} />
              </Link>
              <Link
                href="/map"
                className="inline-flex items-center gap-2 border border-[#0e2418] dark:border-[#f2ede2]/50 px-6 py-3.5 text-sm font-bold text-[#0e2418] dark:text-[#f2ede2] hover:bg-[#0e2418] hover:text-[#f4efe4] dark:hover:bg-[#f2ede2] dark:hover:text-[#08130e] transition-colors rounded-sm"
              >
                Explore map
              </Link>
              <Link
                href="/list-parcel"
                className="inline-flex items-center gap-1.5 px-2 py-3 text-sm font-bold text-[#a83228] dark:text-[#d49a45] hover:underline underline-offset-4"
              >
                List a parcel
                <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>

          {/* Authentic Cadastral Survey Plate SVG */}
          <div className="lg:col-span-5">
            <figure className="border border-[#0e2418] dark:border-[#f2ede2]/30 bg-[#faf7f0] dark:bg-[#0c1b14] p-3.5 rounded-sm">
              <svg
                viewBox="0 0 420 340"
                className="w-full h-auto block"
                role="img"
                aria-label="Architectural cadastral parcel survey plate"
              >
                {/* Survey grid */}
                <defs>
                  <pattern id="surveyGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                    <path
                      d="M 28 0 L 0 0 0 28"
                      fill="none"
                      className="stroke-[#0e2418]/10 dark:stroke-[#f2ede2]/10"
                      strokeWidth="0.8"
                    />
                  </pattern>
                </defs>
                <rect width="420" height="340" className="fill-[#f0e9da] dark:fill-[#091610]" />
                <rect width="420" height="340" fill="url(#surveyGrid)" />

                {/* Outer frame ticks */}
                <rect
                  x="12"
                  y="12"
                  width="396"
                  height="316"
                  fill="none"
                  className="stroke-[#0e2418]/45 dark:stroke-[#f2ede2]/30"
                  strokeWidth="1"
                />

                {/* Neighboring parcels (dashed context) */}
                <path
                  d="M42,88 L128,68 L142,158 L54,174 Z"
                  fill="none"
                  className="stroke-[#0e2418]/25 dark:stroke-[#f2ede2]/20"
                  strokeWidth="1"
                  strokeDasharray="4 3"
                />
                <path
                  d="M286,74 L374,94 L362,196 L278,180 Z"
                  fill="none"
                  className="stroke-[#0e2418]/25 dark:stroke-[#f2ede2]/20"
                  strokeWidth="1"
                  strokeDasharray="4 3"
                />
                <path
                  d="M118,224 L268,242 L254,296 L104,284 Z"
                  fill="none"
                  className="stroke-[#0e2418]/25 dark:stroke-[#f2ede2]/20"
                  strokeWidth="1"
                  strokeDasharray="4 3"
                />

                {/* Primary verified parcel polygon */}
                <polygon
                  points="134,82 276,68 294,162 248,222 128,208"
                  className="fill-[#0e2418]/10 dark:fill-[#d49a45]/15 stroke-[#a83228] dark:stroke-[#d49a45]"
                  strokeWidth="2.2"
                />

                {/* Corner boundary pegs */}
                {[
                  [134, 82],
                  [276, 68],
                  [294, 162],
                  [248, 222],
                  [128, 208],
                ].map(([cx, cy], i) => (
                  <g key={i}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="4.5"
                      className="fill-[#faf7f0] dark:fill-[#091610] stroke-[#0e2418] dark:stroke-[#f2ede2]"
                      strokeWidth="1.8"
                    />
                  </g>
                ))}

                {/* North arrow */}
                <g transform="translate(366,48)">
                  <line
                    x1="0"
                    y1="20"
                    x2="0"
                    y2="-14"
                    className="stroke-[#0e2418] dark:stroke-[#f2ede2]"
                    strokeWidth="1.4"
                  />
                  <polygon points="0,-20 -5,-8 5,-8" className="fill-[#a83228] dark:fill-[#d49a45]" />
                  <text
                    x="0"
                    y="32"
                    textAnchor="middle"
                    fontSize="9"
                    fontFamily="monospace"
                    fontWeight="700"
                    className="fill-[#0e2418] dark:fill-[#f2ede2]"
                  >
                    N
                  </text>
                </g>

                {/* Parcel label */}
                <text
                  x="208"
                  y="144"
                  textAnchor="middle"
                  fontSize="13"
                  fontFamily="monospace"
                  fontWeight="700"
                  className="fill-[#0e2418] dark:fill-[#f2ede2]"
                >
                  0-4-2-1 ROPANI
                </text>
                <text
                  x="208"
                  y="162"
                  textAnchor="middle"
                  fontSize="9.5"
                  fontFamily="monospace"
                  className="fill-[#0e2418]/65 dark:fill-[#f2ede2]/65"
                >
                  27.7172° N · 85.3240° E
                </text>
                <text
                  x="208"
                  y="179"
                  textAnchor="middle"
                  fontSize="9"
                  fontFamily="monospace"
                  fontWeight="700"
                  className="fill-[#a83228] dark:fill-[#d49a45]"
                >
                  OVERLAP: 0.0% · HASH OK
                </text>

                {/* Scale bar */}
                <g transform="translate(30,298)">
                  <line
                    x1="0"
                    y1="0"
                    x2="84"
                    y2="0"
                    className="stroke-[#0e2418] dark:stroke-[#f2ede2]"
                    strokeWidth="2"
                  />
                  <line
                    x1="0"
                    y1="-4"
                    x2="0"
                    y2="4"
                    className="stroke-[#0e2418] dark:stroke-[#f2ede2]"
                    strokeWidth="1.5"
                  />
                  <line
                    x1="42"
                    y1="-3"
                    x2="42"
                    y2="3"
                    className="stroke-[#0e2418] dark:stroke-[#f2ede2]"
                    strokeWidth="1.2"
                  />
                  <line
                    x1="84"
                    y1="-4"
                    x2="84"
                    y2="4"
                    className="stroke-[#0e2418] dark:stroke-[#f2ede2]"
                    strokeWidth="1.5"
                  />
                  <text
                    x="0"
                    y="14"
                    fontSize="8"
                    fontFamily="monospace"
                    className="fill-[#0e2418]/70 dark:fill-[#f2ede2]/70"
                  >
                    0
                  </text>
                  <text
                    x="42"
                    y="14"
                    textAnchor="middle"
                    fontSize="8"
                    fontFamily="monospace"
                    className="fill-[#0e2418]/70 dark:fill-[#f2ede2]/70"
                  >
                    25m
                  </text>
                  <text
                    x="84"
                    y="14"
                    textAnchor="end"
                    fontSize="8"
                    fontFamily="monospace"
                    className="fill-[#0e2418]/70 dark:fill-[#f2ede2]/70"
                  >
                    50m
                  </text>
                </g>

                <text
                  x="392"
                  y="312"
                  textAnchor="end"
                  fontSize="8.5"
                  fontFamily="monospace"
                  fontWeight="700"
                  letterSpacing="1.2"
                  className="fill-[#0e2418]/55 dark:fill-[#f2ede2]/55"
                >
                  SHEET 01 · SAMPLE NAKSHA
                </text>
              </svg>
              <figcaption className="mt-2.5 px-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/65 dark:text-[#c7bfb0]">
                <span>Fig. 01 — Cadastral Parcel Check</span>
                <span className="text-[#a83228] dark:text-[#d49a45] font-bold">Pre-Verified</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* Key Metrics Strip */}
      <section className="border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15 bg-[#ebe4d6]/60 dark:bg-[#0c1b14]/70">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {STATS.map((s) => (
            <div key={s.label}>
              <p className="font-mono text-3xl sm:text-4xl font-extrabold tabular-nums text-[#0e2418] dark:text-[#d49a45]">
                {s.value}
              </p>
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#0e2418]/65 dark:text-[#c7bfb0]">
                {s.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 01 — Four Required Records */}
      <section id="records" className="mx-auto max-w-7xl px-5 sm:px-8 py-16 sm:py-24 border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-4 space-y-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#d49a45]">
              Section 01 · Records
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.05]">
              Four documents verified on every listing.
            </h2>
            <p className="text-sm leading-relaxed text-[#0e2418]/75 dark:text-[#d5cec0] pt-1">
              Raw scans stay locked in non-public buckets with no public URLs. Buyers see pass/fail status and verified area—never an owner&apos;s private deed file.
            </p>
            <div className="pt-2">
              <Link
                href="/guide/privacy"
                className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#0e2418] dark:text-[#f2ede2] hover:text-[#a83228] dark:hover:text-[#d49a45] transition-colors"
              >
                Read privacy dossier
                <ArrowUpRight size={13} />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-8 border-t border-[#0e2418] dark:border-[#f2ede2]/35">
            {CHECKS.map((row) => (
              <div
                key={row.no}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 py-6 border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15 items-baseline"
              >
                <span className="sm:col-span-1 font-mono text-xs font-bold text-[#a83228] dark:text-[#d49a45] tabular-nums">
                  {row.no}
                </span>
                <div className="sm:col-span-4">
                  <span className="text-lg font-bold text-[#0e2418] dark:text-[#f2ede2]">
                    {row.doc}
                  </span>
                  <span className="ml-2 text-xs text-[#0e2418]/50 dark:text-[#b8b09f]">
                    {row.nep}
                  </span>
                </div>
                <p className="sm:col-span-5 text-sm leading-relaxed text-[#0e2418]/80 dark:text-[#d5cec0]">
                  {row.check}
                </p>
                <span className="sm:col-span-2 sm:text-right font-mono text-[10px] font-bold tracking-[0.14em] text-[#a83228] dark:text-[#d49a45]">
                  {row.gate}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 02 — Interactive Workflow Tabs (Buyer vs Owner) */}
      <section id="workflow" className="mx-auto max-w-7xl px-5 sm:px-8 py-16 sm:py-24 border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#d49a45]">
              Section 02 · Workflow
            </p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">
              Built for both sides of the deal.
            </h2>
          </div>
          <Link
            href="/guide/review-policy"
            className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#0e2418] dark:text-[#f2ede2] hover:text-[#a83228] dark:hover:text-[#d49a45] transition-colors"
          >
            Review policy
            <ArrowUpRight size={13} />
          </Link>
        </div>

        <RoleWorkflowTabs />
      </section>

      {/* SECTION 03 — Live Inline Land Unit Converter */}
      <section id="converter" className="mx-auto max-w-7xl px-5 sm:px-8 py-16 sm:py-24 border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#d49a45]">
              Section 03 · Measurement
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.05]">
              Hill &amp; Terai units without spreadsheet math.
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[#0e2418]/75 dark:text-[#d5cec0]">
              Nepal uses Ropani–Aana–Paisa–Daam in the hills and Bigha–Kattha–Dhur in the Terai. Convert instantly right here—every listing stores exact sq. ft. underneath so comparisons stay honest.
            </p>
            <ul className="pt-2 space-y-1.5 font-mono text-xs text-[#0e2418]/65 dark:text-[#c7bfb0]">
              <li>1 Ropani = 16 Aana = 5,476 sq. ft.</li>
              <li>1 Bigha = 20 Kattha = 72,900 sq. ft.</li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <QuickUnitConverter />
          </div>
        </div>
      </section>

      {/* SECTION 04 — District Coverage & Anti-Scam Safeguards */}
      <section id="districts" className="mx-auto max-w-7xl px-5 sm:px-8 py-16 sm:py-24 border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#d49a45]">
                Section 04 · Coverage
              </p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.05]">
                Hill &amp; Terai districts ready out of the box.
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-6 pt-2">
              <div className="border-t border-[#0e2418] dark:border-[#f2ede2]/30 pt-4">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#a83228] dark:text-[#d49a45]">
                  Hill (Ropani)
                </p>
                <ul className="mt-3 space-y-2 text-sm font-medium text-[#0e2418]/85 dark:text-[#f5f0e6]">
                  {HILL_DISTRICTS.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-[#0e2418] dark:border-[#f2ede2]/30 pt-4">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#a83228] dark:text-[#d49a45]">
                  Terai (Bigha)
                </p>
                <ul className="mt-3 space-y-2 text-sm font-medium text-[#0e2418]/85 dark:text-[#f5f0e6]">
                  {TERAI_DISTRICTS.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#d49a45]">
                Safeguards
              </p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.05]">
                Designed to stop broker spam &amp; duplicates.
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
              {SAFEGUARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="border-t border-[#0e2418]/25 dark:border-[#f2ede2]/20 pt-4">
                    <Icon size={18} className="text-[#a83228] dark:text-[#d49a45]" />
                    <h3 className="mt-3 text-base font-bold text-[#0e2418] dark:text-[#f2ede2]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#0e2418]/75 dark:text-[#d5cec0]">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 05 — 3D Kathmandu Valley Demo Plate */}
      <section className="mx-auto max-w-7xl px-5 sm:px-8 py-16 sm:py-24 border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7">
            <Link
              href="/valley"
              className="group block border border-[#0e2418] dark:border-[#f2ede2]/30 bg-[#0e2418] dark:bg-[#050d09] p-3 rounded-sm hover:border-[#a83228] dark:hover:border-[#d49a45] transition-colors"
            >
              <svg
                viewBox="0 0 640 300"
                className="w-full h-auto block"
                role="img"
                aria-label="Topographic plate preview of the Kathmandu Valley 3D demo"
              >
                <rect width="640" height="300" fill="#0b1f15" />
                <g stroke="#f4efe4" strokeOpacity="0.08" strokeWidth="1">
                  <line x1="0" y1="75" x2="640" y2="75" />
                  <line x1="0" y1="150" x2="640" y2="150" />
                  <line x1="0" y1="225" x2="640" y2="225" />
                  <line x1="160" y1="0" x2="160" y2="300" />
                  <line x1="320" y1="0" x2="320" y2="300" />
                  <line x1="480" y1="0" x2="480" y2="300" />
                </g>
                <path
                  d="M0,180 L78,118 L142,154 L224,80 L298,138 L368,94 L448,144 L524,104 L640,166"
                  fill="none"
                  stroke="#f4efe4"
                  strokeOpacity="0.72"
                  strokeWidth="1.5"
                />
                <path
                  d="M0,204 L92,148 L174,182 L262,120 L344,170 L424,132 L512,178 L640,188"
                  fill="none"
                  stroke="#f4efe4"
                  strokeOpacity="0.35"
                  strokeWidth="1.2"
                />
                <path
                  d="M0,228 Q160,195 320,226 T640,214"
                  fill="none"
                  stroke="#d49a45"
                  strokeWidth="1.8"
                />
                <g stroke="#f4efe4" strokeOpacity="0.6" strokeWidth="1">
                  <line x1="224" y1="70" x2="224" y2="90" />
                  <line x1="214" y1="80" x2="234" y2="80" />
                  <line x1="368" y1="84" x2="368" y2="104" />
                  <line x1="358" y1="94" x2="378" y2="94" />
                </g>
                <text x="20" y="30" fill="#f4efe4" fillOpacity="0.6" fontSize="11" fontFamily="monospace" letterSpacing="2">
                  PLATE 03 · KATHMANDU VALLEY (INTERACTIVE 3D)
                </text>
                <text x="20" y="280" fill="#f4efe4" fillOpacity="0.55" fontSize="10" fontFamily="monospace" letterSpacing="1.5">
                  27.7172° N, 85.3240° E — DAY TO NIGHT FLIGHT
                </text>
              </svg>
            </Link>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#d49a45]">
              Interactive Feature Demo
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.05]">
              Walk the valley in 3D when you want to.
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[#0e2418]/75 dark:text-[#d5cec0]">
              This landing page stays pure 2D so it paints instantly on any connection. Launch the standalone WebGL Kathmandu Valley demo anytime to fly past Dharahara, Newari pagodas, suspension bridges, and Swayambhunath from day to night.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/valley"
                className="inline-flex items-center gap-2 bg-[#0e2418] dark:bg-[#d49a45] px-5 py-3 text-sm font-bold text-[#f4efe4] dark:text-[#08130e] hover:bg-[#a83228] dark:hover:bg-[#f2ede2] transition-colors rounded-sm"
              >
                Launch 3D Valley
                <ArrowUpRight size={15} />
              </Link>
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#0e2418]/55 dark:text-[#b8b09f]">
                Loads on demand
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 06 — FAQ */}
      <section id="faq" className="mx-auto max-w-7xl px-5 sm:px-8 py-16 sm:py-24 border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-4 space-y-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#d49a45]">
              Section 05 · FAQ
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.05]">
              Straight answers before you sign up.
            </h2>
            <p className="text-sm leading-relaxed text-[#0e2418]/75 dark:text-[#d5cec0]">
              More detail lives inside the legal &amp; policy dossiers linked in the footer.
            </p>
          </div>
          <div className="lg:col-span-8">
            <FaqAccordion />
          </div>
        </div>
      </section>

      {/* Hybrid Direct Contact + Inquiry Form */}
      <ContactSection />

      {/* Closing CTA */}
      <section className="mx-auto max-w-7xl px-5 sm:px-8 py-14 sm:py-16 border-b border-[#0e2418]/20 dark:border-[#f5f0e6]/15">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a]">
              Start Now
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.035em] leading-[1.04] text-[#0e2418] dark:text-[#f5f0e6]">
              Ready to list or inspect verified land in Nepal?
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 bg-[#0e2418] dark:bg-[#f5f0e6] px-6 py-3.5 text-sm font-bold text-[#f4efe4] dark:text-[#08130e] hover:bg-[#193d29] dark:hover:bg-[#e6b35a] transition-colors rounded-sm"
            >
              Create free account
              <ArrowRight size={15} />
            </Link>
            <Link
              href="/list-parcel"
              className="inline-flex items-center gap-2 border border-[#0e2418] dark:border-[#f5f0e6]/55 px-6 py-3.5 text-sm font-bold text-[#0e2418] dark:text-[#f5f0e6] hover:bg-[#0e2418] hover:text-[#f4efe4] dark:hover:bg-[#f5f0e6] dark:hover:text-[#08130e] transition-colors rounded-sm"
            >
              List a parcel
            </Link>
          </div>
        </div>
      </section>

      {/* Structured 4-Column Footer */}
      <footer className="mx-auto max-w-7xl px-5 sm:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-10 border-b border-[#0e2418]/15 dark:border-[#f2ede2]/15">
          <div className="col-span-2 md:col-span-1 space-y-3">
            <KittaLogo
              size={20}
              markClassName="text-[#0e2418] dark:text-[#f2ede2] shrink-0"
              kittaClassName="font-extrabold text-[#0e2418] dark:text-[#f2ede2]"
              accentClassName="font-semibold text-[#a83228] dark:text-[#d49a45]"
              accentColor="#a83228"
              textClassName="text-xs uppercase tracking-[0.14em] whitespace-nowrap leading-none"
            />
            <p className="text-xs leading-relaxed text-[#0e2418]/65 dark:text-[#c7bfb0] max-w-xs">
              Pre-transfer land verification ledger for Nepal. Final deed transfer stays at official Malpot &amp; Napi offices.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#0e2418]/50 dark:text-[#b8b09f]">
              Platform
            </p>
            <ul className="space-y-2 text-sm text-[#0e2418]/80 dark:text-[#d5cec0]">
              <li><Link href="/map" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">Parcel Map</Link></li>
              <li><Link href="/list-parcel" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">List a Parcel</Link></li>
              <li><Link href="/converter" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">Unit Converter</Link></li>
              <li><Link href="/valley" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">3D Valley Demo</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#0e2418]/50 dark:text-[#b8b09f]">
              Dossiers
            </p>
            <ul className="space-y-2 text-sm text-[#0e2418]/80 dark:text-[#d5cec0]">
              <li><Link href="/guide/scope" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">Scope</Link></li>
              <li><Link href="/guide/privacy" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">Privacy Vault</Link></li>
              <li><Link href="/guide/listing-rules" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">Listing Rules</Link></li>
              <li><Link href="/guide/review-policy" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">Review Policy</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#0e2418]/50 dark:text-[#b8b09f]">
              Account &amp; Legal
            </p>
            <ul className="space-y-2 text-sm text-[#0e2418]/80 dark:text-[#d5cec0]">
              <li><Link href="/login" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">Sign in</Link></li>
              <li><Link href="/signup" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">Create account</Link></li>
              <li><Link href="/guide/malpot" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">Malpot Terms</Link></li>
              <li><Link href="/legal" className="hover:text-[#a83228] dark:hover:text-[#d49a45]">Legal Index</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/65 dark:text-[#b8b09f]">
          <span>KittaVerified · Nepal · Swastik Paudel</span>
          <span>
            <a href="tel:+9779767929476" className="hover:text-[#a83228] dark:hover:text-[#e6b35a]">
              +977 9767929476
            </a>
            {' · '}
            <a href="mailto:psamarpaudel@gmail.com" className="hover:text-[#a83228] dark:hover:text-[#e6b35a]">
              psamarpaudel@gmail.com
            </a>
          </span>
        </div>
      </footer>
    </main>
  );
}
