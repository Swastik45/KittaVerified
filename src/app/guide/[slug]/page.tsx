import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ArrowUpRight, ShieldCheck } from 'lucide-react';
import KittaLogo from '@/components/ui/KittaLogo';
import { LandingThemeToggle } from '@/components/landing/LandingClient';
import GuidePlateArt, { type GuideSlug } from '@/components/guide/GuidePlateArt';
import { VALLEY_SIGNBOARDS } from '@/components/world/kathmanduSignboard';

const CHAPTER_META: {
  slug: GuideSlug;
  boardIndex: number;
  accent: string;
  label: string;
  plateLabel: string;
  highlights: string[];
}[] = [
  {
    slug: 'scope',
    boardIndex: 0,
    accent: '#6ee7b7',
    label: 'Scope',
    plateLabel: 'FIG. 01 · PLATFORM BOUNDARY & SURVEY SCOPE',
    highlights: ['Account-gated only', 'Pre-transfer review', 'Official Malpot authority'],
  },
  {
    slug: 'privacy',
    boardIndex: 1,
    accent: '#93c5fd',
    label: 'Privacy',
    plateLabel: 'FIG. 02 · PRIVATE DOCUMENT VAULT PROTOCOL',
    highlights: ['Private buckets', 'No public URLs', 'No-store session APIs'],
  },
  {
    slug: 'listing-rules',
    boardIndex: 2,
    accent: '#f5b971',
    label: 'Listing Rules',
    plateLabel: 'FIG. 03 · CADASTRAL BOUNDARY & DUPLICATE GUARD',
    highlights: ['SHA-256 deed check', 'Overlap rejection', 'Hill & Terai units'],
  },
  {
    slug: 'review-policy',
    boardIndex: 3,
    accent: '#f3cb68',
    label: 'Review Policy',
    plateLabel: 'FIG. 04 · FOUR-STAGE VERIFICATION PIPELINE',
    highlights: ['District verification', 'Admin audit log', 'Pre-listing gate'],
  },
  {
    slug: 'guidelines',
    boardIndex: 4,
    accent: '#5eead4',
    label: 'Guidelines',
    plateLabel: 'FIG. 05 · PROTECTED OWNER–BUYER PROTOCOL',
    highlights: ['Zero guest browsing', 'Shielded parcel IDs', 'Verified inquiries'],
  },
  {
    slug: 'malpot',
    boardIndex: 5,
    accent: '#f3cb68',
    label: 'Malpot Terms',
    plateLabel: 'FIG. 06 · OFFICIAL MALPOT & NAPI HANDOFF',
    highlights: ['No platform escrow', 'In-person transfer', 'Signed registry record'],
  },
];

export function generateStaticParams() {
  return CHAPTER_META.map((c) => ({ slug: c.slug }));
}

export default function GuideChapterPage({ params }: { params: { slug: string } }) {
  const idx = CHAPTER_META.findIndex((c) => c.slug === params.slug);
  if (idx === -1) notFound();

  const meta = CHAPTER_META[idx];
  const board = VALLEY_SIGNBOARDS[meta.boardIndex];

  return (
    <main className="relative z-10 min-h-[100svh] bg-[#f4efe4] dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] font-sans transition-colors duration-200 selection:bg-[#0e2418] selection:text-[#f4efe4] dark:selection:bg-[#e6b35a] dark:selection:text-[#08130e]">
      {/* Sticky archival header */}
      <header className="sticky top-0 z-50 border-b border-[#0e2418]/20 dark:border-[#f5f0e6]/15 bg-[#f4efe4]/95 dark:bg-[#08130e]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/" className="shrink-0">
              <KittaLogo
                size={22}
                markClassName="text-[#0e2418] dark:text-[#f5f0e6] shrink-0"
                kittaClassName="font-extrabold text-[#0e2418] dark:text-[#f5f0e6]"
                accentClassName="font-semibold text-[#a83228] dark:text-[#e6b35a]"
                accentColor="#a83228"
                textClassName="text-xs sm:text-sm uppercase tracking-[0.14em] whitespace-nowrap leading-none"
              />
            </Link>
            <span className="hidden sm:block h-4 w-px bg-[#0e2418]/20 dark:bg-[#f5f0e6]/20" />
            <Link
              href="/legal"
              className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e2418]/75 dark:text-[#d5cec0] hover:text-[#a83228] dark:hover:text-[#e6b35a] transition-colors whitespace-nowrap"
            >
              <ArrowLeft size={13} />
              Legal Index
            </Link>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <LandingThemeToggle />
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e2418] dark:text-[#f5f0e6] hover:text-[#a83228] dark:hover:text-[#e6b35a] transition-colors"
            >
              Home
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#0e2418] dark:bg-[#f5f0e6] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#f4efe4] dark:text-[#08130e] hover:bg-[#193d29] dark:hover:bg-[#e6b35a] transition-colors whitespace-nowrap"
            >
              Get started
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 sm:px-8 py-10 sm:py-14">
        {/* Clean doc switcher tabs */}
        <nav
          aria-label="Policy documents"
          className="mb-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#0e2418]/15 dark:border-[#f5f0e6]/15 pb-3 font-mono text-[11px] uppercase tracking-[0.12em]"
        >
          {CHAPTER_META.map((doc) => {
            const active = doc.slug === meta.slug;
            return (
              <Link
                key={doc.slug}
                href={`/guide/${doc.slug}`}
                className={`pb-1 transition-colors whitespace-nowrap ${
                  active
                    ? 'font-bold text-[#a83228] dark:text-[#e6b35a] border-b-2 border-[#a83228] dark:border-[#e6b35a]'
                    : 'text-[#0e2418]/65 dark:text-[#b8b09f] hover:text-[#0e2418] dark:hover:text-[#f5f0e6]'
                }`}
              >
                {doc.label}
              </Link>
            );
          })}
        </nav>

        {/* Hero split: editorial typography + dark framed architectural plate */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pb-12 sm:pb-16 border-b border-[#0e2418]/20 dark:border-[#f5f0e6]/15">
          <div className="lg:col-span-6 space-y-5">
            <p className="font-mono text-[11px] font-bold tracking-[0.2em] uppercase text-[#a83228] dark:text-[#e6b35a]">
              Policy Document · {board.kicker}
            </p>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-[1.04]">
              {board.title}
            </h1>

            <p className="text-base sm:text-lg text-[#0e2418]/80 dark:text-[#d5cec0] leading-relaxed max-w-xl">
              {board.summary}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {meta.highlights.map((h) => (
                <span
                  key={h}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-[#0e2418]/25 dark:border-[#f5f0e6]/25 bg-[#faf7f0] dark:bg-[#0d1d16] px-3 py-1 font-mono text-[11px] font-semibold text-[#0e2418] dark:text-[#f5f0e6]"
                >
                  <ShieldCheck size={12} className="text-[#a83228] dark:text-[#e6b35a]" />
                  {h}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <figure className="rounded-sm border border-[#0e2418] dark:border-[#f5f0e6]/30 bg-[#0b1f15] p-4 sm:p-5">
              <GuidePlateArt slug={meta.slug} accent={meta.accent} />
              <figcaption className="mt-4 flex items-center justify-between gap-2 border-t border-white/15 pt-3 font-mono text-[10px] tracking-[0.16em] uppercase text-[#d5cec0]">
                <span>{meta.plateLabel}</span>
                <span>KittaVerified</span>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Ruled editorial clauses */}
        <section className="py-12 sm:py-16">
          <div className="flex items-end justify-between gap-4 mb-8">
            <h2 className="font-mono text-xs font-bold tracking-[0.22em] uppercase text-[#a83228] dark:text-[#e6b35a]">
              Key Provisions &amp; Standards
            </h2>
            <span className="font-mono text-[11px] text-[#0e2418]/65 dark:text-[#b8b09f] tabular-nums">
              {board.items.length} CLAUSES
            </span>
          </div>

          <ol className="divide-y divide-[#0e2418]/20 dark:divide-[#f5f0e6]/15 border-y border-[#0e2418] dark:border-[#f5f0e6]/30">
            {board.items.map((item, i) => (
              <li
                key={item.label}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-8 py-6 sm:py-7 items-baseline"
              >
                <div className="md:col-span-1 font-mono text-sm font-bold tabular-nums text-[#a83228] dark:text-[#e6b35a]">
                  0{i + 1}
                </div>
                <h3 className="md:col-span-4 text-lg sm:text-xl font-bold leading-snug">
                  {item.label}
                </h3>
                <p className="md:col-span-7 text-sm sm:text-[15px] text-[#0e2418]/80 dark:text-[#d5cec0] leading-relaxed">
                  {item.detail}
                </p>
              </li>
            ))}
          </ol>

          {board.footnote && (
            <p className="mt-8 border-l-2 border-[#a83228] dark:border-[#e6b35a] pl-4 text-xs sm:text-sm text-[#0e2418]/75 dark:text-[#d5cec0] leading-relaxed max-w-3xl">
              {board.footnote}
            </p>
          )}
        </section>

        {/* Clean standalone footer actions (no chapter prev/next cards) */}
        <div className="pt-8 border-t border-[#0e2418]/20 dark:border-[#f5f0e6]/15 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-sm bg-[#0e2418] dark:bg-[#f5f0e6] px-5 py-3 text-sm font-bold text-[#f4efe4] dark:text-[#08130e] hover:bg-[#193d29] dark:hover:bg-[#e6b35a] transition-colors"
            >
              Create account
              <ArrowRight size={15} />
            </Link>
            <Link
              href="/map"
              className="inline-flex items-center gap-2 rounded-sm border border-[#0e2418] dark:border-[#f5f0e6]/45 px-5 py-3 text-sm font-bold text-[#0e2418] dark:text-[#f5f0e6] hover:bg-[#0e2418] hover:text-[#f4efe4] dark:hover:bg-[#f5f0e6] dark:hover:text-[#08130e] transition-colors"
            >
              Explore map
              <ArrowUpRight size={14} />
            </Link>
          </div>
          <Link
            href="/legal"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#a83228] dark:text-[#e6b35a] hover:underline underline-offset-4"
          >
            <ArrowLeft size={13} />
            All legal documents
          </Link>
        </div>
      </div>
    </main>
  );
}
