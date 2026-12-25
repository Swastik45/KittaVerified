'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ShieldCheck, FileCheck2, Landmark } from 'lucide-react';
import AmbientAudio from '@/components/AmbientAudio';
import KittaLogo from '@/components/ui/KittaLogo';

type PublicStats = {
  totalListings: number;
  liveListings: number;
  verifiedDocuments: number;
  totalHectares: number;
};

const TIME_LABELS = ['DAY', 'MORNING', 'GOLDEN HOUR', 'SUNSET', 'DUSK', 'NIGHT'] as const;

const STEPS = [
  {
    kicker: 'Nepal land marketplace',
    title: 'Land whose papers\nwere checked first.',
    body: 'Every parcel here passed an admin document check before it could be listed. Scroll through the Nepal valley — from morning light to moonlit ridge.',
  },
  {
    kicker: 'Verification',
    title: 'Four documents.\nOne accountable checklist.',
    body: '',
  },
  {
    kicker: 'Spatial check',
    title: 'Boundary meets\nthe record.',
    body: 'Owners trace their plot on satellite imagery beside declared ward and kitta details — reviewers inspect it directly against the uploaded Naksha map.',
  },
  {
    kicker: 'Trust structure',
    title: 'Provable,\nnot promised.',
    body: '',
  },
  {
    kicker: 'From field to deed',
    title: 'One record.\nEvery party aligned.',
    body: '',
  },
  {
    kicker: 'Negotiate',
    title: 'Deal inside\nthe parcel record.',
    body: 'Inquiries open only on live verified parcels — messages and photos stay attached to that parcel’s evidence trail. Final transfer happens at Malpot.',
  },
] as const;

const SPATIAL_ROWS = [
  ['Live district match', 'Coordinates checked automatically against the declared district before submission.'],
  ['Overlap & duplicate guard', 'Blocks overlapping plot polygons and reused Lalpurja file hashes.'],
  ['Nepal units built in', 'Ropani–Aana–Paisa–Daam and Bigha–Kattha–Dhur alongside hectares.'],
] as const;

const FLOW_ROWS = [
  ['01', 'Owner files', 'Uploads Lalpurja, citizenship, Naksha & tax receipt with traced plot boundary.'],
  ['02', 'Admin verifies', 'Inspects streamed documents side-by-side with satellite polygon; signs or rejects with reason.'],
  ['03', 'Buyer deals', 'Filters live verified parcels and negotiates inside a locked evidence trail before Malpot.'],
] as const;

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

const KICKER_CLASS =
  'font-mono text-[10px] md:text-xs tracking-[0.28em] uppercase text-emerald-300 mb-3 md:mb-6 [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]';

const H2_CLASS =
  'text-[clamp(1.45rem,6vw,2rem)] sm:text-3xl md:text-5xl font-extrabold leading-[1.08] tracking-tight whitespace-pre-line [text-shadow:0_4px_34px_rgba(0,0,0,0.9)]';

export default function HomePage() {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [activeStep, setActiveStep] = useState(1);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const contentRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dayScrimRef = useRef<HTMLDivElement | null>(null);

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
      const scrollY = window.scrollY;
      const max = Math.max(document.documentElement.scrollHeight - vh, 1);
      const progress = Math.min(Math.max(scrollY / max, 0), 1);

      // Align step indicator to 6-section centers (0, 0.2, 0.4, 0.6, 0.8, 1)
      const step = Math.min(6, Math.max(1, Math.round(progress * 5) + 1));
      setActiveStep(step);

      // Extra soft glare protection during bright DAY / MORNING scenes; fades out smoothly by SUNSET/NIGHT
      if (dayScrimRef.current) {
        const glare = Math.max(0, 1 - progress / 0.55);
        dayScrimRef.current.style.opacity = (glare * 0.14).toFixed(3);
      }

      sectionRefs.current.forEach((sec, idx) => {
        const el = contentRefs.current[idx];
        if (!sec || !el) return;
        const rect = sec.getBoundingClientRect();
        const center = rect.top + rect.height * 0.5;
        const dist = Math.abs(center - vh * 0.5) / vh;

        // Smooth bell curve only — no hard clamps (those caused visible
        // opacity pops while the first/last section crossed the threshold).
        // First and last sections are naturally fully opaque when centered.
        const opacity = Math.max(0, Math.min(1, 1 - Math.pow(dist * 1.25, 1.8)));

        // Gentle vertical parallax clamped so it never drifts into the header
        const rawY = (center - vh * 0.5) * 0.032;
        const translateY = Math.max(-18, Math.min(18, rawY));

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
    // Recompute when fonts/stats change section heights without a resize event
    const observer = new ResizeObserver(onScroll);
    observer.observe(document.body);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <main className="relative min-h-[100svh] bg-transparent text-white font-sans selection:bg-emerald-500/30 overflow-x-clip">
      {/* Persistent 3D world is mounted once in RootLayout (zero flash across routes) */}

      {/* Single continuous seamless vignette (zero section seams) */}
      <div
        className="fixed inset-0 z-[1] pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 84% 74% at 50% 48%, rgba(4,10,8,0.04) 0%, rgba(4,10,8,0.16) 68%, rgba(4,10,8,0.42) 100%)',
        }}
        aria-hidden="true"
      />
      {/* Soft left-to-right gradient shadow behind white hero copy — keeps sky, sun & valley bright */}
      <div
        className="fixed inset-y-0 left-0 w-full md:w-[62vw] z-[1] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(4,10,14,0.52) 0%, rgba(4,10,14,0.34) 48%, rgba(4,10,14,0.08) 78%, rgba(4,10,14,0) 100%)',
        }}
        aria-hidden="true"
      />
      {/* Dynamic glare shield: strengthens subtly during bright DAY/MORNING, fades out toward DUSK/NIGHT */}
      <div
        ref={dayScrimRef}
        className="fixed inset-0 z-[1] bg-[#060c0a] pointer-events-none transition-opacity duration-150"
        style={{ opacity: 0.14 }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-x-0 top-0 h-28 z-[1] bg-gradient-to-b from-black/48 to-transparent pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="fixed inset-x-0 bottom-0 h-44 z-[1] bg-gradient-to-t from-black/52 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10">
        <header className="fixed top-0 inset-x-0 z-50 flex items-center justify-between px-4 sm:px-6 md:px-14 h-16 md:h-20 bg-[#060c0a]/72 backdrop-blur-md border-b border-white/[0.08]">
          <Link href="/" className="flex items-center shrink-0">
            <KittaLogo
              size={22}
              textClassName="text-xs sm:text-sm font-semibold tracking-wider uppercase whitespace-nowrap"
            />
          </Link>
          <div className="flex items-center gap-2.5 sm:gap-5">
            <AmbientAudio />
            <span className="font-mono text-[10px] sm:text-xs text-neutral-200 uppercase tracking-wider sm:tracking-widest whitespace-nowrap">
              <span className="hidden sm:inline">[ 0{activeStep} / 06 · {TIME_LABELS[activeStep - 1]} ]</span>
              <span className="sm:hidden">{TIME_LABELS[activeStep - 1]}</span>
            </span>
            <Link
              href="/login"
              className="font-mono text-[11px] sm:text-xs tracking-wider text-neutral-100 hover:text-white transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Sign In</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </header>

        {/* Step 1 — Hero: bottom-anchored on phones so the landscape owns the top of the screen */}
        <section
          data-world-section
          ref={(el) => {
            sectionRefs.current[0] = el;
          }}
          className="relative min-h-[100svh] flex items-end md:items-center px-5 md:px-14 pt-24 md:pt-32 pb-10 md:pb-24"
        >
          <div
            ref={(el) => {
              contentRefs.current[0] = el;
            }}
            className="w-full max-w-2xl will-change-[transform,opacity] [text-shadow:0_2px_10px_rgba(0,0,0,0.85)] md:[text-shadow:0_2px_22px_rgba(0,0,0,0.92),0_0_42px_rgba(0,0,0,0.52)]"
          >
            <p className={KICKER_CLASS}>{STEPS[0].kicker}</p>
            <h1 className="text-[clamp(1.65rem,7.4vw,2.4rem)] sm:text-5xl md:text-7xl font-extrabold leading-[1.05] tracking-tight whitespace-pre-line [text-shadow:0_4px_34px_rgba(0,0,0,0.9)]">
              {STEPS[0].title}
            </h1>
            <p className="mt-4 md:mt-7 max-w-md md:max-w-xl text-sm md:text-lg text-neutral-100 leading-relaxed [text-shadow:0_2px_20px_rgba(0,0,0,0.95)]">
              {STEPS[0].body}
            </p>
            <div className="mt-5 md:mt-9 flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link
                href="/parcels"
                className="inline-flex items-center gap-2 bg-emerald-400 text-black font-bold px-5 md:px-6 py-3 md:py-3.5 text-sm hover:bg-emerald-300 transition-colors shadow-[0_10px_36px_rgba(16,185,129,0.4)]"
              >
                Browse verified parcels <ArrowRight size={16} />
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 px-1 py-3 text-sm font-bold text-white hover:text-emerald-300 transition-colors [text-shadow:0_2px_16px_rgba(0,0,0,0.95)]"
              >
                List your land <ArrowUpRight size={16} />
              </Link>
            </div>
            {/* Reserved min-h prevents layout shift when stats load */}
            <div className="mt-5 md:mt-11 min-h-[1.25rem] flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] md:text-xs tracking-[0.12em] md:tracking-widest uppercase text-neutral-100 [text-shadow:0_2px_10px_rgba(0,0,0,0.95)]">
              {stats ? (
                <>
                  <span className="whitespace-nowrap">
                    {stats.liveListings} {stats.liveListings === 1 ? 'live parcel' : 'live parcels'}
                  </span>
                  <span aria-hidden="true" className="text-neutral-400">·</span>
                  <span className="whitespace-nowrap">
                    {stats.verifiedDocuments} {stats.verifiedDocuments === 1 ? 'doc' : 'docs'} verified
                  </span>
                  <span aria-hidden="true" className="text-neutral-400">·</span>
                  <span className="whitespace-nowrap">
                    {Number(stats.totalHectares).toFixed(2)} ha listed
                  </span>
                </>
              ) : (
                <span>{'\u00A0'}</span>
              )}
            </div>
          </div>
          <div className="ml-auto hidden md:flex flex-col items-center gap-2 text-neutral-300" aria-hidden="true">
            <span className="font-mono text-[10px] tracking-[0.3em] uppercase [writing-mode:vertical-rl] [text-shadow:0_2px_10px_rgba(0,0,0,0.95)]">
              Scroll to fly
            </span>
            <span className="block w-px h-10 bg-gradient-to-b from-white/70 to-transparent" />
          </div>
        </section>

        {/* Step 2 — Verification */}
        <section
          data-world-section
          ref={(el) => {
            sectionRefs.current[1] = el;
          }}
          className="relative min-h-[100svh] flex items-end md:items-center justify-end px-5 md:px-14 pt-24 md:pt-32 pb-10 md:pb-24"
        >
          <div
            ref={(el) => {
              contentRefs.current[1] = el;
            }}
            className="w-full max-w-xl md:mr-[6vw] will-change-[transform,opacity] [text-shadow:0_2px_10px_rgba(0,0,0,0.85)] md:[text-shadow:0_2px_22px_rgba(0,0,0,0.92),0_0_42px_rgba(0,0,0,0.52)]"
          >
            <p className={KICKER_CLASS}>{STEPS[1].kicker}</p>
            <h2 className={H2_CLASS}>{STEPS[1].title}</h2>
            <div className="mt-5 md:mt-12">
              {DOC_ROWS.map(([num, title, text]) => (
                <div key={num} className="flex gap-4 md:gap-6 py-3 md:py-5 border-t border-white/25 last:border-b">
                  <span className="font-mono text-[10px] md:text-xs text-emerald-300 pt-0.5 md:pt-1 [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">
                    {num}
                  </span>
                  <div className="space-y-0.5 md:space-y-1">
                    <div className="font-bold text-sm sm:text-base md:text-lg [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">{title}</div>
                    <div className="text-xs sm:text-sm text-neutral-200 leading-relaxed [text-shadow:0_2px_16px_rgba(0,0,0,0.95)]">
                      {text}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Step 3 — Spatial Check (Golden Hour over mid-valley hamlet) */}
        <section
          data-world-section
          ref={(el) => {
            sectionRefs.current[2] = el;
          }}
          className="relative min-h-[100svh] flex items-end md:items-center px-5 md:px-14 pt-24 md:pt-32 pb-10 md:pb-24"
        >
          <div
            ref={(el) => {
              contentRefs.current[2] = el;
            }}
            className="w-full max-w-xl md:ml-[2vw] will-change-[transform,opacity] [text-shadow:0_2px_10px_rgba(0,0,0,0.85)] md:[text-shadow:0_2px_22px_rgba(0,0,0,0.92),0_0_42px_rgba(0,0,0,0.52)]"
          >
            <p className={KICKER_CLASS}>{STEPS[2].kicker}</p>
            <h2 className={H2_CLASS}>{STEPS[2].title}</h2>
            <p className="mt-3 md:mt-5 text-xs sm:text-sm md:text-base text-neutral-100 leading-relaxed [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">
              {STEPS[2].body}
            </p>
            <div className="mt-5 md:mt-10 space-y-3.5 md:space-y-6">
              {SPATIAL_ROWS.map(([title, text]) => (
                <div key={title} className="space-y-0.5 md:space-y-1 border-l-2 border-amber-300/60 pl-4 md:pl-5">
                  <div className="font-bold text-sm sm:text-base md:text-lg [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">{title}</div>
                  <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed [text-shadow:0_2px_16px_rgba(0,0,0,0.95)]">
                    {text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Step 4 — Trust (Sunset over terraced hillside) */}
        <section
          data-world-section
          ref={(el) => {
            sectionRefs.current[3] = el;
          }}
          className="relative min-h-[100svh] flex items-end md:items-center justify-end px-5 md:px-14 pt-24 md:pt-32 pb-10 md:pb-24"
        >
          <div
            ref={(el) => {
              contentRefs.current[3] = el;
            }}
            className="w-full max-w-xl md:mr-[5vw] will-change-[transform,opacity] [text-shadow:0_2px_10px_rgba(0,0,0,0.85)] md:[text-shadow:0_2px_22px_rgba(0,0,0,0.92),0_0_42px_rgba(0,0,0,0.52)]"
          >
            <p className={KICKER_CLASS}>{STEPS[3].kicker}</p>
            <h2 className={H2_CLASS}>{STEPS[3].title}</h2>
            <div className="mt-5 md:mt-12 space-y-3.5 md:space-y-8">
              {TRUST_ROWS.map(([title, text]) => (
                <div key={title} className="space-y-0.5 md:space-y-1.5 border-l-2 border-emerald-400/50 pl-4 md:pl-5">
                  <div className="font-bold text-sm sm:text-base md:text-lg [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">{title}</div>
                  <p className="text-xs sm:text-sm md:text-base text-neutral-200 leading-relaxed [text-shadow:0_2px_16px_rgba(0,0,0,0.95)]">
                    {text}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-5 md:mt-12 text-[11px] md:text-xs text-neutral-300 leading-relaxed [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">
              Boundaries are labelled “owner-declared”, documents “admin-checked”. Verification is not a legal title guarantee — transfer happens at Malpot.
            </p>
          </div>
        </section>

        {/* Step 5 — Record Flow (Indigo Dusk — rising moon & glowing lanterns) */}
        <section
          data-world-section
          ref={(el) => {
            sectionRefs.current[4] = el;
          }}
          className="relative min-h-[100svh] flex items-end md:items-center px-5 md:px-14 pt-24 md:pt-32 pb-10 md:pb-24"
        >
          <div
            ref={(el) => {
              contentRefs.current[4] = el;
            }}
            className="w-full max-w-3xl will-change-[transform,opacity] [text-shadow:0_2px_10px_rgba(0,0,0,0.85)] md:[text-shadow:0_2px_22px_rgba(0,0,0,0.92),0_0_42px_rgba(0,0,0,0.52)]"
          >
            <p className={KICKER_CLASS}>{STEPS[4].kicker}</p>
            <h2 className={H2_CLASS}>{STEPS[4].title}</h2>
            <div className="mt-6 md:mt-12 grid grid-cols-1 sm:grid-cols-3 gap-5 md:gap-8">
              {FLOW_ROWS.map(([num, title, text]) => (
                <div key={num} className="space-y-1.5 border-t border-white/25 pt-4">
                  <span className="font-mono text-[10px] md:text-xs text-emerald-300 tracking-widest [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">
                    {num}
                  </span>
                  <div className="font-bold text-sm sm:text-base md:text-lg [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">{title}</div>
                  <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed [text-shadow:0_2px_16px_rgba(0,0,0,0.95)]">
                    {text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Step 6 — Closing (Starry Night — moonlit overlook) */}
        <section
          data-world-section
          ref={(el) => {
            sectionRefs.current[5] = el;
          }}
          className="relative min-h-[100svh] flex items-end md:items-center px-5 md:px-14 pt-24 md:pt-32 pb-[max(3.5rem,env(safe-area-inset-bottom))] md:pb-24"
        >
          <div
            ref={(el) => {
              contentRefs.current[5] = el;
            }}
            className="w-full max-w-3xl will-change-[transform,opacity] [text-shadow:0_2px_10px_rgba(0,0,0,0.85)] md:[text-shadow:0_2px_22px_rgba(0,0,0,0.92),0_0_42px_rgba(0,0,0,0.52)]"
          >
            <p className={KICKER_CLASS}>{STEPS[5].kicker}</p>
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-5 md:gap-8">
              <div className="max-w-xl">
                <h2 className={H2_CLASS}>{STEPS[5].title}</h2>
                <p className="mt-3 md:mt-5 text-[13px] md:text-base text-neutral-100 leading-relaxed [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">
                  {STEPS[5].body}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-2 bg-emerald-400 text-black font-bold px-5 md:px-6 py-3 md:py-3.5 text-sm hover:bg-emerald-300 transition-colors shadow-[0_10px_36px_rgba(16,185,129,0.35)]"
                >
                  Get started <ArrowRight size={16} />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 px-2 py-3 text-sm font-semibold text-white hover:text-emerald-300 transition-colors [text-shadow:0_2px_16px_rgba(0,0,0,0.95)]"
                >
                  Sign In <ArrowUpRight size={15} />
                </Link>
              </div>
            </div>

            <div className="mt-5 md:mt-10 pt-5 md:pt-7 border-t border-white/20 grid grid-cols-1 sm:grid-cols-3 gap-3.5 md:gap-6">
              {FINAL_PILLARS.map(({ icon: Icon, label, detail }) => (
                <div key={label} className="flex items-start gap-3">
                  <Icon size={17} className="text-emerald-300 shrink-0 mt-0.5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]" />
                  <div className="space-y-0.5">
                    <div className="text-xs sm:text-sm font-semibold text-white [text-shadow:0_2px_16px_rgba(0,0,0,0.95)]">{label}</div>
                    <div className="text-[11px] sm:text-xs text-neutral-200 leading-relaxed [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">{detail}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 md:mt-8 pb-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 md:gap-3 text-[10px] font-mono leading-relaxed tracking-[0.14em] sm:tracking-widest uppercase text-neutral-300 [text-shadow:0_2px_10px_rgba(0,0,0,0.95)]">
              <span>KittaVerified — verified parcel listings for Nepal</span>
              <span className="shrink-0">Final deed transfer at Malpot</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
