'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  X,
} from 'lucide-react';
import AmbientAudio from '@/components/AmbientAudio';
import KittaLogo from '@/components/ui/KittaLogo';
import { VALLEY_SIGNBOARDS } from '@/components/world/kathmanduSignboard';

const TIME_LABELS = ['DAY', 'MORNING', 'GOLDEN HOUR', 'SUNSET', 'DUSK', 'NIGHT'] as const;

const STORY_STOPS = [
  {
    eyebrow: '02 · Privacy Policy',
    title: 'Your papers stay private.',
    body: 'Lalpurja scans and identity documents are stored in private, encrypted buckets—never exposed publicly or indexed by search engines.',
    cta: 'Read privacy policy',
    boardIdx: 1,
  },
  {
    eyebrow: '03 · Listing Rules',
    title: 'Real boundaries. No duplicates.',
    body: 'Every parcel requires a verified title hash and mapped polygon so duplicate deeds and overlapping claims are rejected automatically.',
    cta: 'Read listing rules',
    boardIdx: 2,
  },
  {
    eyebrow: '04 · Review Policy',
    title: 'Checked before buyers see it.',
    body: 'Admins verify ownership documents, district match, and site details before any parcel is published to authenticated buyers.',
    cta: 'Read review policy',
    boardIdx: 3,
  },
  {
    eyebrow: '05 · User Guidelines',
    title: 'Account-gated for safety.',
    body: 'There is no guest marketplace. Verified owners and buyers communicate inside protected threads with parcel IDs shielded until handoff.',
    cta: 'Read user guidelines',
    boardIdx: 4,
  },
] as const;

const BRASS_BTN =
  'inline-flex items-center gap-2 rounded-md bg-gradient-to-b from-[#f3cb68] to-[#c9952a] border border-[#ffe7a6]/80 text-[#122419] font-extrabold px-4 sm:px-5 py-2.5 text-xs sm:text-sm tracking-wide shadow-[0_6px_22px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.5)] hover:brightness-110 active:translate-y-px transition-all';

const WOOD_BTN =
  'inline-flex items-center gap-1.5 rounded-md bg-gradient-to-b from-[#1b5034]/95 to-[#0e2d1d]/95 border border-[#c49f59]/60 text-[#f5f3ea] font-semibold px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm tracking-wide shadow-[0_6px_20px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,238,196,0.18)] hover:border-[#f0cb6c] hover:text-[#ffe7a6] active:translate-y-px transition-all';

export default function HomePage() {
  const [activeStep, setActiveStep] = useState(1);
  const [openBoardIdx, setOpenBoardIdx] = useState<number | null>(null);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const contentRefs = useRef<(HTMLDivElement | null)[]>([]);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOpen = (ev: Event) => {
      const idx = (ev as CustomEvent<{ index?: number }>).detail?.index;
      if (typeof idx === 'number' && idx >= 0 && idx < VALLEY_SIGNBOARDS.length) {
        setOpenBoardIdx(idx);
      }
    };
    window.addEventListener('kitta:open-signboard', onOpen);
    return () => window.removeEventListener('kitta:open-signboard', onOpen);
  }, []);

  useEffect(() => {
    if (openBoardIdx === null) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpenBoardIdx(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openBoardIdx]);

  useEffect(() => {
    let raf = 0;

    const update = () => {
      const vh = window.innerHeight || 1;
      const scrollY = window.scrollY;
      const max = Math.max(document.documentElement.scrollHeight - vh, 1);
      const progress = Math.min(Math.max(scrollY / max, 0), 1);

      const step = Math.min(6, Math.max(1, Math.round(progress * 5) + 1));
      setActiveStep((prev) => (prev === step ? prev : step));
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.max(0.03, progress).toFixed(4)})`;
      }

      sectionRefs.current.forEach((sec, idx) => {
        const el = contentRefs.current[idx];
        if (!sec || !el) return;
        const rect = sec.getBoundingClientRect();
        const center = rect.top + rect.height * 0.5;
        const dist = Math.abs(center - vh * 0.5) / vh;

        const opacity = Math.max(0, Math.min(1, 1 - Math.pow(dist * 1.35, 1.8)));
        const rawY = (center - vh * 0.5) * 0.025;
        const translateY = Math.max(-14, Math.min(14, rawY));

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
    const observer = new ResizeObserver(onScroll);
    observer.observe(document.body);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const activeBoard = openBoardIdx !== null ? VALLEY_SIGNBOARDS[openBoardIdx] : null;

  return (
    <main className="relative min-h-[100svh] bg-transparent text-white font-sans selection:bg-emerald-500/30 overflow-x-clip">
      <div
        className="fixed inset-x-0 top-0 h-[2px] z-[60] bg-white/10 pointer-events-none"
        aria-hidden="true"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-gradient-to-r from-[#f3cb68] via-[#ffe7a6] to-[#c9952a] shadow-[0_0_8px_rgba(243,203,104,0.75)] will-change-transform"
          style={{ transform: 'scaleX(0.03)' }}
        />
      </div>

      {/* Gentle top/bottom edge darkening only — text blocks carry their own frosted blur backing */}
      <div
        className="fixed inset-x-0 bottom-0 h-32 z-[1] bg-gradient-to-t from-[#030b07]/45 to-transparent pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="fixed inset-x-0 top-0 h-20 z-[1] bg-gradient-to-b from-black/38 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      <header className="fixed top-0 inset-x-0 z-50 flex items-center justify-between px-3 sm:px-6 md:px-10 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 sm:py-3.5 pointer-events-none">
        <Link
          href="/"
          className="pointer-events-auto inline-flex items-center shrink-0 rounded-md bg-gradient-to-b from-[#17462d]/95 to-[#0b2316]/95 border border-[#c49f59]/65 px-2.5 sm:px-3.5 py-1.5 shadow-[0_6px_22px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,238,196,0.22)] hover:border-[#f0cb6c] transition-colors"
        >
          <KittaLogo
            size={20}
            textClassName="text-xs sm:text-sm font-extrabold tracking-wider uppercase whitespace-nowrap text-[#fffaf0]"
          />
        </Link>
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2.5">
          <div className="inline-flex items-center rounded-md bg-gradient-to-b from-[#17462d]/95 to-[#0b2316]/95 border border-[#c49f59]/55 px-2 sm:px-2.5 py-1 text-[#f8f5ec] shadow-[0_6px_18px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,238,196,0.18)]">
            <AmbientAudio />
          </div>
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-md bg-gradient-to-b from-[#17462d]/95 to-[#0b2316]/95 border border-[#c49f59]/60 px-2.5 py-1.5 font-mono text-xs font-semibold text-[#ffe8a3] uppercase tracking-wider whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,238,196,0.18)]">
            <Compass size={12} className="text-[#f3cb68] shrink-0" />
            <span>0{activeStep}/06 · {TIME_LABELS[activeStep - 1]}</span>
          </span>
          <Link
            href="/login"
            className="inline-flex items-center gap-1 rounded-md bg-gradient-to-b from-[#1b5034]/95 to-[#0e2d1d]/95 border border-[#c49f59]/65 px-2.5 sm:px-3.5 py-1.5 font-mono text-[10px] sm:text-xs font-bold tracking-wider text-[#fffaf0] hover:border-[#f0cb6c] hover:text-[#ffe7a6] transition-colors whitespace-nowrap shrink-0 shadow-[0_6px_18px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,238,196,0.2)]"
          >
            <span>Sign In</span>
            <ArrowUpRight size={13} />
          </Link>
        </div>
      </header>

      <div className="relative z-10">
        {/* 01 · Opening hero copy (clear explanation for first-time visitors, open 3D view) */}
        <section
          data-world-section
          ref={(el) => {
            sectionRefs.current[0] = el;
          }}
          className="relative min-h-[100svh] flex items-end justify-between gap-6 px-5 sm:px-8 md:px-12 pb-[max(2.75rem,env(safe-area-inset-bottom))] pt-24 pointer-events-none"
        >
          <div
            ref={(el) => {
              contentRefs.current[0] = el;
            }}
            className="pointer-events-auto max-w-md rounded-xl border border-[#c49f59]/45 bg-[#071a10]/72 backdrop-blur-md p-5 sm:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.48)] will-change-[transform,opacity]"
          >
            <span className="inline-flex items-center rounded-md border border-[#c49f59]/65 bg-[#0e2a1c]/90 px-2.5 py-1 font-mono text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase text-[#ffe8a3] shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
              Nepal Document-Verified Land
            </span>
            <h1 className="mt-2.5 text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-[1.1] [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">
              Land whose papers are checked first.
            </h1>
            <p className="mt-2.5 text-sm sm:text-[15px] text-white/95 font-medium leading-relaxed [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">
              Owners submit their Lalpurja and site photos. Admins verify every deed before authenticated buyers ever see a listing.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <Link href="/signup" className={BRASS_BTN}>
                Get started <ArrowRight size={15} />
              </Link>
              <button
                type="button"
                onClick={() => setOpenBoardIdx(0)}
                className={WOOD_BTN}
              >
                How it works
              </button>
            </div>
            <p className="mt-3 font-mono text-[10px] tracking-[0.16em] uppercase text-[#e8e3d4]/85 [text-shadow:0_2px_10px_rgba(0,0,0,0.9)]">
              Scroll to walk the valley
            </p>
          </div>
          <div
            className="hidden md:flex flex-col items-center gap-2 text-[#f6e3a8]/90 pb-2"
            aria-hidden="true"
          >
            <span className="font-mono text-[10px] tracking-[0.28em] uppercase [writing-mode:vertical-rl] [text-shadow:0_2px_10px_rgba(0,0,0,0.9)]">
              Scroll to walk
            </span>
            <span className="block w-px h-9 bg-gradient-to-b from-[#f0c75e]/85 to-transparent" />
          </div>
        </section>

        {/* 02–05 · Clear, concise policy & process beats synced to roadside signboards */}
        {STORY_STOPS.map((stop, idx) => (
          <section
            key={stop.eyebrow}
            data-world-section
            ref={(el) => {
              sectionRefs.current[idx + 1] = el;
            }}
            aria-label={stop.eyebrow}
            className="relative min-h-[100svh] flex items-end justify-start px-5 sm:px-8 md:px-12 pb-[max(3rem,env(safe-area-inset-bottom))] pointer-events-none"
          >
            <div
              ref={(el) => {
                contentRefs.current[idx + 1] = el;
              }}
              className="pointer-events-auto max-w-md rounded-xl border border-[#c49f59]/45 bg-[#071a10]/72 backdrop-blur-md p-5 sm:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.48)] will-change-[transform,opacity]"
            >
              <span className="inline-flex items-center rounded-md border border-[#c49f59]/65 bg-[#0e2a1c]/90 px-2.5 py-1 font-mono text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase text-[#ffe8a3] shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
                {stop.eyebrow}
              </span>
              <h2 className="mt-2 text-xl sm:text-3xl font-extrabold tracking-tight text-white leading-[1.15] [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">
                {stop.title}
              </h2>
              <p className="mt-2 text-sm sm:text-[15px] text-white/95 font-medium leading-relaxed [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">
                {stop.body}
              </p>
              <button
                type="button"
                onClick={() => setOpenBoardIdx(stop.boardIdx)}
                className="mt-3.5 inline-flex items-center gap-1.5 rounded-md border border-[#c49f59]/65 bg-[#0e2a1c]/90 px-3 py-1.5 font-mono text-[11px] font-bold tracking-[0.14em] uppercase text-[#ffe8a3] shadow-[0_4px_14px_rgba(0,0,0,0.45)] hover:border-[#f3cb68] hover:text-white transition-colors cursor-pointer"
              >
                <span>{stop.cta}</span>
                <ArrowUpRight size={13} />
              </button>
            </div>
          </section>
        ))}

        {/* 06 · Closing Stupa overlook */}
        <section
          data-world-section
          ref={(el) => {
            sectionRefs.current[5] = el;
          }}
          className="relative min-h-[100svh] flex items-end justify-start px-5 sm:px-8 md:px-12 pt-20 pb-[max(3rem,env(safe-area-inset-bottom))] pointer-events-none"
        >
          <div
            ref={(el) => {
              contentRefs.current[5] = el;
            }}
            className="pointer-events-auto max-w-md rounded-xl border border-[#c49f59]/45 bg-[#071a10]/72 backdrop-blur-md p-5 sm:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.48)] will-change-[transform,opacity]"
          >
            <span className="inline-flex items-center rounded-md border border-[#c49f59]/65 bg-[#0e2a1c]/90 px-2.5 py-1 font-mono text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase text-[#ffe8a3] shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
              06 · Malpot &amp; Handoff
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-[1.12] [text-shadow:0_2px_18px_rgba(0,0,0,0.95)]">
              Ready to list or buy verified land?
            </h2>
            <p className="mt-2 text-sm sm:text-[15px] text-white/95 font-medium leading-relaxed [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">
              Create a free account to browse admin-verified parcels or submit your land documents for review. Final transfer completes at Malpot.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <Link href="/signup" className={BRASS_BTN}>
                Get started <ArrowRight size={15} />
              </Link>
              <Link href="/login" className={WOOD_BTN}>
                Sign In <ArrowUpRight size={14} />
              </Link>
              <Link
                href="/legal"
                className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#ffe8a3]/90 hover:text-[#fffaf0] px-2 py-1.5 [text-shadow:0_2px_10px_rgba(0,0,0,0.85)]"
              >
                Terms &amp; Privacy ↗
              </Link>
            </div>
          </div>
        </section>
      </div>

      {activeBoard && openBoardIdx !== null && (
        <div
          data-signboard-modal
          role="dialog"
          aria-modal="true"
          aria-labelledby="signboard-modal-title"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6 bg-[#030806]/70 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-xl rounded-xl bg-[#0e2a1c] border border-[#c49f59]/75 shadow-[0_28px_80px_rgba(0,0,0,0.75)] overflow-hidden">
            <div className="flex items-start justify-between gap-4 px-6 sm:px-8 pt-6 pb-4">
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.24em] uppercase text-[#f3cb68]">
                  {activeBoard.step} · {activeBoard.kicker}
                </p>
                <h2
                  id="signboard-modal-title"
                  className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#fffaf0] leading-tight"
                >
                  {activeBoard.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenBoardIdx(null)}
                aria-label="Close guide"
                className="shrink-0 flex h-9 w-9 items-center justify-center rounded-full border border-[#c49f59]/50 text-[#f5f0e2] hover:bg-[#f3cb68] hover:text-[#122419] hover:border-[#f3cb68] transition-colors cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <div className="h-px mx-6 sm:mx-8 bg-[#c49f59]/40" />

            <div className="ledger-scroll px-6 sm:px-8 py-5 max-h-[58vh] overflow-y-auto space-y-5">
              <p className="text-sm sm:text-[15px] text-[#f3efe2]/95 leading-relaxed">
                {activeBoard.summary}
              </p>

              <ol className="divide-y divide-[#c49f59]/25 border-y border-[#c49f59]/25">
                {activeBoard.items.map((item, i) => (
                  <li key={item.label} className="flex items-start gap-3.5 py-3 text-sm text-[#fffaf0]/95">
                    <span className="font-mono text-xs font-bold text-[#f3cb68] pt-0.5 tabular-nums">
                      0{i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#fffaf0] leading-snug">{item.label}</p>
                      <p className="mt-0.5 text-xs sm:text-sm text-[#e8e3d4]/85 leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              {activeBoard.footnote && (
                <p className="text-xs text-[#e8e3d4]/75 leading-relaxed">
                  {activeBoard.footnote}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 px-6 sm:px-8 py-4 border-t border-[#c49f59]/30 bg-[#091d13]">
              <button
                type="button"
                onClick={() => setOpenBoardIdx(null)}
                className="font-mono text-xs uppercase tracking-wider text-[#e8e3d4]/80 hover:text-[#ffe7a6] transition-colors cursor-pointer"
              >
                Continue walking →
              </button>
              <Link
                href="/legal"
                onClick={() => setOpenBoardIdx(null)}
                className="font-mono text-xs uppercase tracking-wider text-[#f3cb68] hover:text-[#fffaf0] transition-colors"
              >
                Full Privacy &amp; Terms ↗
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
