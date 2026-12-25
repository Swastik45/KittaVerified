import Link from 'next/link';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import KittaLogo from '@/components/ui/KittaLogo';

export const metadata = {
  title: 'Privacy Policy, Terms & Guidelines — KittaVerified',
  description:
    'Privacy policy, document verification rules, user guidelines, and legal limitations for KittaVerified Nepal.',
};

const SECTIONS = [
  {
    num: '01',
    title: 'Platform Scope & Legal Disclaimer',
    body: [
      'KittaVerified is an account-gated pre-transfer document review and inquiry platform for real property located within Nepal. It is not a government land registry, real estate brokerage, legal advisor, escrow service, or title insurer.',
      'Parcel boundaries displayed on satellite imagery are “owner-declared” and reviewed documents are “admin-checked”. Verification on KittaVerified reduces submission fraud risk but is never a legal guarantee of ownership, lien-free status, or title validity.',
      'Final due diligence (including checking rokkas, mortgages, court stays, and official Napi maps), payment, and legal deed transfer must be completed in person at the relevant Malpot (Land Revenue) Office.',
    ],
  },
  {
    num: '02',
    title: 'Privacy Policy & Data Protection',
    body: [
      'Information collected: account credentials (email, hashed password, role), submitted parcel details (district, municipality, ward, kitta, sheet, area, coordinates, price), verification documents (Lalpurja, Citizenship ID, Naksha map, land tax receipt), listing photos, and inquiry messages.',
      'How data is stored & secured: uploaded verification documents and listing photos are stored in private buckets without public URLs. Sessions use HttpOnly signed HS256 JWT cookies, API mutations enforce CSRF Origin validation, critical endpoints are rate-limited, and password/OTP fields are never exposed by session endpoints.',
      'Who can access records: only the submitting owner, authorized reviewing administrators, and signed-in buyers within their permitted listing and inquiry thread scope. KittaVerified does not sell personal or land records to third parties.',
      'Retention & deletion: records associated with verified decisions or active disputes may be retained for audit and dispute-resolution integrity. Account deletion or data-correction requests can be submitted to platform administrators.',
    ],
  },
  {
    num: '03',
    title: 'Listing & Spatial Verification Rules',
    body: [
      'Every submission must include all four mandatory documents: current Lalpurja, Citizenship ID matching the account holder, Naksha parcel map, and latest land tax clearance receipt.',
      'Coordinates must fall inside Nepal and match the declared district. Plot polygon centroids are computed server-side.',
      'Automated integrity guards reject reused Lalpurja file hashes (SHA-256) and block new boundaries that overlap existing active or pending parcels.',
    ],
  },
  {
    num: '04',
    title: 'Review Accountability & Rejections',
    body: [
      'Every approval or rejection permanently preserves the reviewing administrator’s user ID and timestamp. Rejections require a recorded reason so owners can correct document or boundary issues.',
      'KittaVerified assumes no liability for undisclosed encumbrances, family claims, boundary disputes, or discrepancies identified during official Malpot or Napi verification.',
    ],
  },
  {
    num: '05',
    title: 'User Guidelines & Prohibited Conduct',
    body: [
      'Owners confirm they hold lawful ownership or documented authority to list the submitted kitta. Duplicate accounts, altered documents, or attempts to list the same parcel twice are prohibited.',
      'Buyers and owners should keep negotiations, photo exchanges, and clarifications inside the parcel’s recorded inquiry thread so evidence remains preserved if a dispute arises.',
      'Impersonation, harassment, scraping, automated abuse, or attempts to bypass authentication or rate limits will result in immediate suspension and potential record preservation for lawful authorities.',
    ],
  },
  {
    num: '06',
    title: 'Governing Law',
    body: [
      'These terms, privacy commitments, and guidelines are governed by the laws of Nepal. Continued use of KittaVerified constitutes acceptance of updates published on this page.',
      'Last updated: December 2026.',
    ],
  },
];

export default function LegalPage() {
  return (
    <main className="relative z-10 min-h-screen text-[#f5f3ec] font-sans px-4 sm:px-8 py-8 sm:py-12">
      <div className="max-w-3xl mx-auto rounded-2xl bg-[#0b2316]/92 backdrop-blur-md border border-[#c49f59]/60 shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden">
        <header className="flex items-center justify-between gap-4 px-6 sm:px-9 py-5 border-b border-[#c49f59]/30 bg-[#081a10]/85">
          <Link href="/" className="inline-flex items-center">
            <KittaLogo size={22} textClassName="text-sm font-extrabold tracking-wider uppercase text-[#fffaf0]" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#f3cb68] hover:text-[#fff2c2] transition-colors"
          >
            <ArrowLeft size={14} /> Back to valley
          </Link>
        </header>

        <div className="px-6 sm:px-9 py-8 sm:py-10 space-y-8">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-[#6ee7b7]">
              <ShieldCheck size={14} />
              Legal · Privacy · Guidelines
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              Privacy Policy, Terms &amp; Verification Guidelines
            </h1>
            <p className="text-sm text-[#d4e0d6] leading-relaxed">
              Clear rules governing data privacy, document review accountability, user conduct, and Malpot transfer limits on KittaVerified.
            </p>
          </div>

          <div className="divide-y divide-[#c49f59]/22 border-y border-[#c49f59]/28">
            {SECTIONS.map((sec) => (
              <section key={sec.num} className="py-6 space-y-3">
                <h2 className="flex items-baseline gap-3 text-lg sm:text-xl font-bold text-[#fffdf7]">
                  <span className="font-mono text-xs text-[#f3cb68]">{sec.num}</span>
                  <span>{sec.title}</span>
                </h2>
                <div className="space-y-2.5 pl-0 sm:pl-7">
                  {sec.body.map((p, idx) => (
                    <p key={idx} className="text-sm text-[#d8e3da] leading-relaxed">
                      {p}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-md bg-gradient-to-b from-[#f3cb68] to-[#c9952a] border border-[#ffe7a6]/80 text-[#122419] font-extrabold px-5 py-2.5 text-sm shadow-[0_6px_22px_rgba(0,0,0,0.45)] hover:brightness-110 transition-all"
            >
              Sign in <ArrowRight size={15} />
            </Link>
            <Link
              href="/signup"
              className="font-mono text-xs uppercase tracking-wider text-[#f3cb68] hover:text-[#fff2c2] transition-colors"
            >
              Create account →
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
