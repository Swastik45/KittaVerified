'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ShieldCheck, FileCheck2, Landmark } from 'lucide-react';
import LandWorld from '@/components/LandWorld';

type PublicStats = {
  totalListings: number;
  liveListings: number;
  verifiedDocuments: number;
  totalHectares: number;
};

const STEPS = [
  {
    kicker: 'Nepal land marketplace',
    title: 'Land whose papers\nwere checked first.',
    body: 'Every parcel here passed an admin document check before it could be listed. Fly over the terrain — each glowing plot is a verified listing.',
    cta: { label: 'Browse verified parcels', href: '/signup' },
    secondary: { label: 'List your land', href: '/signup' },
  },
  {
    kicker: 'Verification',
    title: 'Four documents.\nOne accountable checklist.',
    body: '',
    cta: null,
    secondary: null,
  },
  {
    kicker: 'Trust structure',
    title: 'Provable,\nnot promised.',
    body: '',
    cta: null,
    secondary: null,
  },
  {
    kicker: 'Negotiate',
    title: 'Deal inside\nthe parcel record.',
    body: 'Inquiries open only on live verified parcels — messages and photos stay attached to that parcel’s evidence trail. Final transfer happens at Malpot.',
    cta: { label: 'Get started', href: '/signup' },
    secondary: null,
  },
];

const DOC_ROWS = [
  ['01', 'Lalpurja', 'Title chain vs district · municipality · ward · kitta · sheet'],
  ['02', 'Citizenship', 'Seller identity matched to the account holder'],
  ['03', 'Naksha map', 'Official parcel map reviewed against the plot'],
  ['04', 'Tax receipt', 'Clearance confirmed before going live'],
] as const;

const TRUST_ROWS = [
  ['Named verifier', 'A specific admin signs each checklist — accountable by name and timestamp.'],
  ['One kitta, one listing', 'The same land cannot be quietly sold twice.'],
  ['Evidence that survives', 'Documents, messages, photos stored unedited for disputes.'],
] as const;

const FINAL_PILLARS = [
  { icon: FileCheck2, label: 'Locked evidence trail', detail: 'Chats & photos stay tied to kitta' },
  { icon: ShieldCheck, label: 'Signed checklist', detail: 'Admin name & timestamp recorded' },
  { icon: Landmark, label: 'Malpot handoff', detail: 'Clearance before legal transfer' },
] as const;

export default function HomePage() {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [activeStep, setActiveStep] = useState(1);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const contentRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setStats(data);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let raf = 0;

    const update = () => {
      const vh = window.innerHeight || 1;
      const max = Math.max(document.documentElement.scrollHeight - vh, 1);
      const scrollY = window.scrollY;
      const progress = Math.min(Math.max(scrollY / max, 0), 1);

      setActiveStep(progress < 0.25 ? 1 : progress < 0.5 ? 2 : progress < 0.75 ? 3 : 4);

      sectionRefs.current.forEach((sec, idx) => {
        const el = contentRefs.current[idx];
        if (!sec || !el) return;
        const rect = sec.getBoundingClientRect();
        const center = rect.top + rect.height * 0.5;
        const dist = Math.abs(center - vh * 0.5) / vh;

        const isLast = idx === sectionRefs.current.length - 1;
        const nearBottom = isLast && progress > 0.78;
        const opacity = nearBottom
          ? Math.min(1, 0.45 + (progress - 0.78) * 3.2)
          : Math.max(0, Math.min(1, 1 - Math.pow(dist * 1.35, 1.8)));
        const translateY = nearBottom ? 0 : (center - vh * 0.5) * 0.06;

        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0)`;
      });
    };

    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <main className="relative min-h-[100dvh] bg-[#0b100e] text-white font-sans selection:bg-emerald-500/30 overflow-x-hidden">
      {/* Fixed 3D flight canvas */}
      <div className="fixed inset-0 z-0">
        <LandWorld />
      </div>

      {/* Single seamless edge vignette */}
      <div
        className="fixed inset-0 z-[1] pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 78% 68% at 50% 50%, rgba(4,10,8,0.06) 0%, rgba(4,10,8,0.34) 68%, rgba(4,10,8,0.74) 100%)',
        }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-x-0 top-0 h-28 z-[1] bg-gradient-to-b from-black/50 to-transparent pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="fixed inset-x-0 bottom-0 h-36 z-[1] bg-gradient-to-t from-black/65 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10">
        <header className="fixed top-0 inset-x-0 z-50 flex items-center justify-between px-6 md:px-12 py-6">
          <Link href="/" className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-300 shadow-[0_0_14px_rgba(52,211,153,1)]" />
            <span className="text-sm font-semibold tracking-wider uppercase [text-shadow:0_2px_16px_rgba(0,0,0,0.95)]">
              KittaVerified
            </span>
          </Link>
          <div className="flex items-center gap-5">
            <span className="hidden md:inline-block font-mono text-xs text-neutral-200 uppercase tracking-widest [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">
              [ 0{activeStep} / 04 ]
            </span>
            <Link
              href="/login"
              className="font-mono text-xs tracking-wider text-neutral-100 hover:text-white transition-colors flex items-center gap-1 [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]"
            >
              <span>Sign In</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </header>

        {/* Step 1 — hero */}
        <section
          ref={(el) => {
            sectionRefs.current[0] = el;
          }}
          className="relative min-h-[100dvh] flex items-end px-6 md:px-12 pb-24 md:pb-28"
        >
          <div
            ref={(el) => {
              contentRefs.current[0] = el;
            }}
            className="max-w-2xl will-change-transform transition-opacity duration-150"
          >
            <p className="font-mono text-[11px] md:text-xs tracking-[0.3em] uppercase text-emerald-300 mb-5 [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">
              {STEPS[0].kicker}
            </p>
            <h1 className="text-5xl md:text-7xl font-extrabold leading-[1.02] tracking-tight whitespace-pre-line [text-shadow:0_4px_34px_rgba(0,0,0,0.9)]">
              {STEPS[0].title}
            </h1>
            <p className="mt-6 text-base md:text-lg text-neutral-100 leading-relaxed max-w-xl [text-shadow:0_2px_20px_rgba(0,0,0,0.95)]">
              {STEPS[0].body}
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 bg-emerald-400 text-black font-bold px-6 py-3.5 text-sm hover:bg-emerald-300 transition-colors shadow-[0_10px_36px_rgba(16,185,129,0.4)]"
              >
                Browse verified parcels <ArrowRight size={16} />
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 px-2 py-3.5 text-sm font-bold text-white hover:text-emerald-300 transition-colors [text-shadow:0_2px_16px_rgba(0,0,0,0.95)]"
              >
                List your land <ArrowUpRight size={16} />
              </Link>
            </div>
            {stats && (
              <p className="mt-10 font-mono text-[11px] md:text-xs tracking-widest uppercase text-neutral-200 [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">
                {stats.liveListings} live parcels&nbsp;&nbsp;·&nbsp;&nbsp;{stats.verifiedDocuments} documents verified&nbsp;&nbsp;·&nbsp;&nbsp;{stats.totalHectares} ha listed
              </p>
            )}
          </div>
          <div className="ml-auto hidden md:flex flex-col items-center gap-2 text-neutral-300" aria-hidden="true">
            <span className="font-mono text-[10px] tracking-[0.3em] uppercase [writing-mode:vertical-rl] [text-shadow:0_2px_10px_rgba(0,0,0,0.95)]">
              Scroll to fly
            </span>
            <span className="block w-px h-10 bg-gradient-to-b from-white/70 to-transparent" />
          </div>
        </section>

        {/* Step 2 — verification */}
        <section
          ref={(el) => {
            sectionRefs.current[1] = el;
          }}
          className="relative min-h-[100dvh] flex items-center justify-end px-6 md:px-12"
        >
          <div
            ref={(el) => {
              contentRefs.current[1] = el;
            }}
            className="max-w-xl w-full md:mr-[8vw] will-change-transform transition-opacity duration-150"
          >
            <p className="font-mono text-[11px] md:text-xs tracking-[0.3em] uppercase text-emerald-300 mb-5 [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">
              {STEPS[1].kicker}
            </p>
            <h2 className="text-4xl md:text-6xl font-extrabold leading-[1.05] tracking-tight whitespace-pre-line [text-shadow:0_4px_34px_rgba(0,0,0,0.9)]">
              {STEPS[1].title}
            </h2>
            <div className="mt-10 space-y-0">
              {DOC_ROWS.map(([num, title, text]) => (
                <div key={num} className="flex gap-5 py-4 border-t border-white/25 last:border-b">
                  <span className="font-mono text-xs text-emerald-300 pt-1 [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">
                    {num}
                  </span>
                  <div>
                    <div className="font-bold text-lg [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">{title}</div>
                    <div className="text-sm text-neutral-200 [text-shadow:0_2px_16px_rgba(0,0,0,0.95)]">{text}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Step 3 — trust */}
        <section
          ref={(el) => {
            sectionRefs.current[2] = el;
          }}
          className="relative min-h-[100dvh] flex items-center px-6 md:px-12"
        >
          <div
            ref={(el) => {
              contentRefs.current[2] = el;
            }}
            className="max-w-xl md:ml-[6vw] will-change-transform transition-opacity duration-150"
          >
            <p className="font-mono text-[11px] md:text-xs tracking-[0.3em] uppercase text-emerald-300 mb-5 [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">
              {STEPS[2].kicker}
            </p>
            <h2 className="text-4xl md:text-6xl font-extrabold leading-[1.05] tracking-tight whitespace-pre-line [text-shadow:0_4px_34px_rgba(0,0,0,0.9)]">
              {STEPS[2].title}
            </h2>
            <div className="mt-10 space-y-6">
              {TRUST_ROWS.map(([title, text]) => (
                <div key={title}>
                  <div className="font-bold text-lg [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">{title}</div>
                  <p className="text-sm md:text-base text-neutral-200 leading-relaxed [text-shadow:0_2px_16px_rgba(0,0,0,0.95)]">
                    {text}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-10 text-xs text-neutral-300 [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">
              Boundaries are labelled “owner-declared”, documents “admin-checked”. Verification is not a legal title guarantee — transfer happens at Malpot.
            </p>
          </div>
        </section>

        {/* Step 4 — grounded closing dock over the flight */}
        <section
          ref={(el) => {
            sectionRefs.current[3] = el;
          }}
          className="relative min-h-[100dvh] flex items-end justify-center px-6 md:px-12 pb-16 md:pb-24"
        >
          <div
            ref={(el) => {
              contentRefs.current[3] = el;
            }}
            className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#07110d]/78 backdrop-blur-md px-6 py-8 md:px-10 md:py-10 shadow-[0_24px_80px_rgba(0,0,0,0.65)] will-change-transform transition-opacity duration-150"
          >
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
              <div className="max-w-xl">
                <p className="font-mono text-[11px] md:text-xs tracking-[0.3em] uppercase text-emerald-300 mb-3">
                  {STEPS[3].kicker}
                </p>
                <h2 className="text-3xl md:text-5xl font-extrabold leading-[1.05] tracking-tight whitespace-pre-line">
                  {STEPS[3].title}
                </h2>
                <p className="mt-4 text-sm md:text-base text-neutral-200 leading-relaxed">
                  {STEPS[3].body}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-2 bg-emerald-400 text-black font-bold px-6 py-3.5 text-sm hover:bg-emerald-300 transition-colors shadow-[0_10px_36px_rgba(16,185,129,0.35)]"
                >
                  Get started <ArrowRight size={16} />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 border border-white/20 px-4 py-3.5 text-sm font-semibold text-neutral-100 hover:border-emerald-300/60 hover:text-white transition-colors"
                >
                  Sign In <ArrowUpRight size={15} />
                </Link>
              </div>
            </div>

            <div className="mt-7 pt-6 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {FINAL_PILLARS.map(({ icon: Icon, label, detail }) => (
                <div key={label} className="flex items-start gap-3">
                  <Icon size={18} className="text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-white">{label}</div>
                    <div className="text-xs text-neutral-300">{detail}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[10px] font-mono tracking-widest uppercase text-neutral-400">
              <span>KittaVerified — verified parcel listings for Nepal</span>
              <span>Final deed transfer at Malpot</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}