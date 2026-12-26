import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import KittaLogo from '@/components/ui/KittaLogo';
import { LandingThemeToggle } from '@/components/landing/LandingClient';

export const metadata = {
  title: 'Privacy Policy, Terms & Guidelines — KittaVerified',
  description:
    'Privacy policy, document verification rules, user guidelines, and legal limitations for KittaVerified Nepal.',
};

const DOSSIER_LINKS = [
  { num: '01', label: 'Platform Scope', href: '/guide/scope' },
  { num: '02', label: 'Privacy Vault', href: '/guide/privacy' },
  { num: '03', label: 'Listing Rules', href: '/guide/listing-rules' },
  { num: '04', label: 'Review Policy', href: '/guide/review-policy' },
  { num: '05', label: 'User Guidelines', href: '/guide/guidelines' },
  { num: '06', label: 'Malpot Terms', href: '/guide/malpot' },
] as const;

const SECTIONS = [
  {
    num: '01',
    title: 'Platform Scope & Legal Disclaimer',
    dossierHref: '/guide/scope',
    body: [
      'KittaVerified is an account-gated pre-transfer document review and inquiry platform for real property located within Nepal. It is not a government land registry, real estate brokerage, legal advisor, escrow service, or title insurer.',
      'Parcel boundaries displayed on satellite imagery are “owner-declared” and reviewed documents are “admin-checked”. Verification on KittaVerified reduces submission fraud risk but is never a legal guarantee of ownership, lien-free status, or title validity.',
      'Final due diligence (including checking rokkas, mortgages, court stays, and official Napi maps), payment, and legal deed transfer must be completed in person at the relevant Malpot (Land Revenue) Office.',
    ],
  },
  {
    num: '02',
    title: 'Privacy Policy & Data Protection',
    dossierHref: '/guide/privacy',
    body: [
      'Information collected: account credentials (email, hashed password, role), submitted parcel details (district, municipality, ward, kitta, sheet, area, coordinates, price), verification documents (Lalpurja, Citizenship ID, Naksha map, land tax receipt), listing photos, and inquiry messages.',
      'How data is stored & secured: uploaded verification documents and listing photos are stored in private buckets without public URLs. Sessions use HttpOnly signed HS256 JWT cookies, API mutations enforce CSRF Origin validation, critical endpoints are rate-limited, and password/OTP fields are never exposed by session endpoints.',
      'Who can access records: only the submitting owner, authorized reviewing administrators, and signed-in buyers within their permitted listing and inquiry thread scope. KittaVerified does not sell personal or land records to third parties.',
      'Retention & deletion: records associated with verified decisions or active disputes may be retained for audit and dispute-resolution integrity. Account deletion or data-correction requests can be submitted to Swastik Paudel at psamarpaudel@gmail.com or +977 9767929476.',
    ],
  },
  {
    num: '03',
    title: 'Listing & Spatial Verification Rules',
    dossierHref: '/guide/listing-rules',
    body: [
      'Every submission must include all four mandatory documents: current Lalpurja, Citizenship ID matching the account holder, Naksha parcel map, and latest land tax clearance receipt.',
      'Coordinates must fall inside Nepal and match the declared district. Plot polygon centroids are computed server-side.',
      'Automated integrity guards reject reused Lalpurja file hashes (SHA-256) and block new boundaries that overlap existing active or pending parcels.',
    ],
  },
  {
    num: '04',
    title: 'Review Accountability & Rejections',
    dossierHref: '/guide/review-policy',
    body: [
      'Every approval or rejection permanently preserves the reviewing administrator’s user ID and timestamp. Rejections require a recorded reason so owners can correct document or boundary issues.',
      'KittaVerified assumes no liability for undisclosed encumbrances, family claims, boundary disputes, or discrepancies identified during official Malpot or Napi verification.',
    ],
  },
  {
    num: '05',
    title: 'User Guidelines & Prohibited Conduct',
    dossierHref: '/guide/guidelines',
    body: [
      'Owners confirm they hold lawful ownership or documented authority to list the submitted kitta. Duplicate accounts, altered documents, or attempts to list the same parcel twice are prohibited.',
      'Buyers and owners should keep negotiations, photo exchanges, and clarifications inside the parcel’s recorded inquiry thread so evidence remains preserved if a dispute arises.',
      'Impersonation, harassment, scraping, automated abuse, or attempts to bypass authentication or rate limits will result in immediate suspension and potential record preservation for lawful authorities.',
    ],
  },
  {
    num: '06',
    title: 'Governing Law & Malpot Authority',
    dossierHref: '/guide/malpot',
    body: [
      'These terms, privacy commitments, and guidelines are governed by the laws of Nepal. Continued use of KittaVerified constitutes acceptance of updates published on this page.',
      'Last updated: December 2026.',
    ],
  },
] as const;

export default function LegalPage() {
  return (
    <main className="relative z-10 min-h-[100svh] bg-[#f4efe4] dark:bg-[#08130e] text-[#0e2418] dark:text-[#f2ede2] font-sans transition-colors duration-200 selection:bg-[#0e2418] selection:text-[#f4efe4] dark:selection:bg-[#d49a45] dark:selection:text-[#08130e]">
      {/* Sticky archival header */}
      <header className="sticky top-0 z-50 bg-[#f4efe4]/95 dark:bg-[#08130e]/95 backdrop-blur-sm border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-4 min-w-0">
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
            <span className="hidden sm:block h-4 w-px bg-[#0e2418]/20 dark:bg-[#f2ede2]/20" />
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e2418]/75 dark:text-[#d5cec0] hover:text-[#a83228] dark:hover:text-[#d49a45] transition-colors whitespace-nowrap"
            >
              <ArrowLeft size={13} />
              Back to home
            </Link>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <LandingThemeToggle />
            <Link
              href="/login"
              className="hidden sm:inline-block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e2418] dark:text-[#f2ede2] hover:text-[#a83228] dark:hover:text-[#d49a45] transition-colors"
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

      <div className="mx-auto max-w-6xl px-5 sm:px-8 py-12 sm:py-16">
        <Link
          href="/"
          className="sm:hidden inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e2418]/75 dark:text-[#d5cec0] mb-6"
        >
          <ArrowLeft size={13} />
          Back to home
        </Link>

        {/* Page title */}
        <div className="pb-10 border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#d49a45]">
            Legal Index · Privacy · Guidelines
          </p>
          <h1 className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-[1.04] max-w-3xl">
            Privacy Policy, Terms &amp; Verification Guidelines
          </h1>
          <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-[#0e2418]/75 dark:text-[#d5cec0]">
            Clear rules governing document privacy, spatial checks, review accountability, user conduct, and Malpot transfer limits on KittaVerified.
          </p>
        </div>

        {/* Two-column index layout */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          {/* Sidebar quick dossier links */}
          <aside className="lg:col-span-3">
            <div className="lg:sticky lg:top-24 space-y-6">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#0e2418]/55 dark:text-[#b8b09f] mb-3">
                  Jump to section
                </p>
                <ul className="space-y-1.5 font-mono text-xs">
                  {SECTIONS.map((s) => (
                    <li key={s.num}>
                      <a
                        href={`#section-${s.num}`}
                        className="flex items-center gap-2 py-1 text-[#0e2418]/75 dark:text-[#d5cec0] hover:text-[#a83228] dark:hover:text-[#d49a45] transition-colors"
                      >
                        <span className="text-[#a83228] dark:text-[#d49a45] font-bold">{s.num}</span>
                        <span className="truncate">{s.title.split('&')[0].trim()}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-5 border-t border-[#0e2418]/15 dark:border-[#f2ede2]/15">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#0e2418]/55 dark:text-[#b8b09f] mb-3">
                  Full Dossiers
                </p>
                <ul className="space-y-2 text-xs">
                  {DOSSIER_LINKS.map((d) => (
                    <li key={d.href}>
                      <Link
                        href={d.href}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#0e2418] dark:text-[#f2ede2] hover:text-[#a83228] dark:hover:text-[#d49a45] transition-colors"
                      >
                        <span className="font-mono text-[10px] text-[#0e2418]/50 dark:text-[#b8b09f]">
                          {d.num}
                        </span>
                        <span>{d.label}</span>
                        <ArrowUpRight size={12} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </aside>

          {/* Ruled legal clauses */}
          <div className="lg:col-span-9 border-t border-[#0e2418] dark:border-[#f2ede2]/30">
            {SECTIONS.map((sec) => (
              <section
                key={sec.num}
                id={`section-${sec.num}`}
                className="py-8 border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15 scroll-mt-24"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h2 className="flex items-baseline gap-3 text-xl sm:text-2xl font-bold tracking-tight">
                    <span className="font-mono text-xs font-bold text-[#a83228] dark:text-[#d49a45]">
                      {sec.num}
                    </span>
                    <span>{sec.title}</span>
                  </h2>
                  <Link
                    href={sec.dossierHref}
                    className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#a83228] dark:text-[#d49a45] hover:underline underline-offset-4"
                  >
                    Open dossier
                    <ArrowUpRight size={12} />
                  </Link>
                </div>

                <div className="mt-4 space-y-3 pl-0 sm:pl-7">
                  {sec.body.map((p, idx) => (
                    <p
                      key={idx}
                      className="text-sm sm:text-[15px] leading-relaxed text-[#0e2418]/80 dark:text-[#d5cec0]"
                    >
                      {p}
                    </p>
                  ))}
                </div>
              </section>
            ))}

            {/* Contact */}
            <section className="py-8 border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a]">
                Contact
              </p>
              <p className="mt-2 text-lg font-bold text-[#0e2418] dark:text-[#f5f0e6]">
                Swastik Paudel
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-sm">
                <a
                  href="tel:+9779767929476"
                  className="text-[#0e2418] dark:text-[#f5f0e6] hover:text-[#a83228] dark:hover:text-[#e6b35a]"
                >
                  +977 9767929476
                </a>
                <a
                  href="mailto:psamarpaudel@gmail.com"
                  className="text-[#0e2418] dark:text-[#d5cec0] hover:text-[#a83228] dark:hover:text-[#e6b35a]"
                >
                  psamarpaudel@gmail.com
                </a>
              </div>
            </section>

            {/* Closing actions */}
            <div className="pt-8 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-2 bg-[#0e2418] dark:bg-[#f2ede2] px-5 py-3 text-sm font-bold text-[#f4efe4] dark:text-[#08130e] hover:bg-[#193d29] dark:hover:bg-[#d49a45] transition-colors rounded-sm"
                >
                  Create account
                  <ArrowRight size={15} />
                </Link>
                <Link
                  href="/map"
                  className="inline-flex items-center gap-2 border border-[#0e2418] dark:border-[#f2ede2]/40 px-5 py-3 text-sm font-bold text-[#0e2418] dark:text-[#f2ede2] hover:bg-[#0e2418] hover:text-[#f4efe4] dark:hover:bg-[#f2ede2] dark:hover:text-[#08130e] transition-colors rounded-sm"
                >
                  Explore map
                </Link>
              </div>
              <Link
                href="/"
                className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#a83228] dark:text-[#d49a45] hover:underline underline-offset-4"
              >
                ← Back to home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
