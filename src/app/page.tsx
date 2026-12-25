'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Compass,
  X,
} from 'lucide-react';
import AmbientAudio from '@/components/AmbientAudio';
import KittaLogo from '@/components/ui/KittaLogo';
import { VALLEY_SIGNBOARDS } from '@/components/world/kathmanduSignboard';

const TIME_LABELS = ['DAY', 'MORNING', 'GOLDEN HOUR', 'SUNSET', 'DUSK', 'NIGHT'] as const;
const NAV_LABELS = ['Scope', 'Privacy', 'Rules', 'Review', 'Guide', 'Malpot'] as const;

const WOOD_BAR =
  'bg-gradient-to-b from-[#17462d]/95 via-[#113522]/95 to-[#0b2316]/95 border border-[#c49f59]/55 shadow-[0_10px_28px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,238,196,0.22)]';

const BRASS_BTN =
  'inline-flex items-center gap-2 rounded-md bg-gradient-to-b from-[#f3cb68] to-[#c9952a] border border-[#ffe7a6]/80 text-[#122419] font-extrabold px-4 sm:px-5 py-2.5 text-xs sm:text-sm tracking-wide shadow-[0_6px_22px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.5)] hover:brightness-110 active:translate-y-px transition-all';

const WOOD_BTN =
  'inline-flex items-center gap-1.5 rounded-md bg-gradient-to-b from-[#1b5034]/95 to-[#0e2d1d]/95 border border-[#c49f59]/60 text-[#f5f3ea] font-semibold px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm tracking-wide shadow-[0_6px_20px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,238,196,0.18)] hover:border-[#f0cb6c] hover:text-[#ffe7a6] active:translate-y-px transition-all';

export default function HomePage() {
  const [activeStep, setActiveStep] = useState(1);
  const [openBoardIdx, setOpenBoardIdx] = useState<number | null>(null);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const contentRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Listen for 3D signboard raycaster clicks from LandWorld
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

  // Escape closes the open signboard ledger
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
      setActiveStep(step);

      sectionRefs.current.forEach((sec, idx) => {
        const el = contentRefs.current[idx];
        if (!sec || !el) return;
        const rect = sec.getBoundingClientRect();
        const center = rect.top + rect.height * 0.5;
        const dist = Math.abs(center - vh * 0.5) / vh;

        // Smooth bell curve only — no hard clamps (zero scroll opacity pops)
        const opacity = Math.max(0, Math.min(1, 1 - Math.pow(dist * 1.35, 1.8)));
        const rawY = (center - vh * 0.5) * 0.02;
        const translateY = Math.max(-12, Math.min(12, rawY));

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

  const jumpToStep = (idx: number) => {
    const vh = window.innerHeight || 1;
    const max = Math.max(document.documentElement.scrollHeight - vh, 1);
    const targetY = (idx / 5) * max;
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  const activeBoard = openBoardIdx !== null ? VALLEY_SIGNBOARDS[openBoardIdx] : null;

  return (
    <main className="relative min-h-[100svh] bg-transparent text-white font-sans selection:bg-emerald-500/30 overflow-x-clip">
      {/* Persistent 3D world is mounted once in RootLayout (zero flash across routes) */}

      {/* Ultra-light edge fades only — sky, sun, Himalayas & valley stay unobstructed */}
      <div
        className="fixed inset-x-0 top-0 h-20 z-[1] bg-gradient-to-b from-black/38 to-transparent pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="fixed inset-x-0 bottom-0 h-28 z-[1] bg-gradient-to-t from-black/40 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      {/* Floating forest-green wood & brass game HUD top bar */}
      <header className="fixed top-0 inset-x-0 z-50 flex items-center justify-between px-3 sm:px-6 md:px-10 py-2.5 sm:py-3.5 pointer-events-none">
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
          <span className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-b from-[#17462d]/95 to-[#0b2316]/95 border border-[#c49f59]/60 px-2.5 py-1.5 font-mono text-[10px] sm:text-xs font-semibold text-[#ffe8a3] uppercase tracking-wider whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,238,196,0.18)]">
            <Compass size={12} className="text-[#f3cb68] shrink-0" />
            <span className="hidden sm:inline">0{activeStep}/06 · {TIME_LABELS[activeStep - 1]}</span>
            <span className="sm:hidden">{TIME_LABELS[activeStep - 1]}</span>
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

      {/* Carved green-wood & brass compass waypoint bar + quick Info slide trigger */}
      <nav
        aria-label="Valley trail waypoints"
        className={`fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1 rounded-lg p-1.5 max-w-[96vw] overflow-x-auto ${WOOD_BAR}`}
      >
        {NAV_LABELS.map((label, i) => {
          const isCurrent = activeStep === i + 1;
          return (
            <button
              key={label}
              type="button"
              onClick={() => jumpToStep(i)}
              className={`px-2.5 sm:px-3.5 py-1.5 rounded font-mono text-[10px] sm:text-[11px] uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                isCurrent
                  ? 'bg-gradient-to-b from-[#f3cb68] to-[#c9952a] text-[#122419] font-extrabold border border-[#ffe7a6]/80 shadow-[0_0_16px_rgba(240,199,94,0.45)]'
                  : 'text-[#e8e3d4]/85 border border-transparent hover:text-[#ffe7a6] hover:border-[#c49f59]/45 hover:bg-white/[0.06]'
              }`}
            >
              <span className="hidden sm:inline mr-1 opacity-75">0{i + 1}</span>
              {label}
            </button>
          );
        })}
      </nav>

      {/* Pure Exploration Canvas — click any 3D green-wood signpost in the valley to read its full slide */}
      <div className="relative z-10">
        {/* 01 — Pure cinematic open Kathmandu Valley (top bar holds Sign In) */}
        <section
          data-world-section
          ref={(el) => {
            sectionRefs.current[0] = el;
          }}
          className="relative min-h-[100svh] flex items-end justify-end px-4 sm:px-6 md:px-12 pb-20 sm:pb-24 pt-20 pointer-events-none"
        >
          <div
            ref={(el) => {
              contentRefs.current[0] = el;
            }}
            className="hidden md:flex flex-col items-center gap-2 text-[#f6e3a8]/90 pb-2 will-change-[transform,opacity]"
            aria-hidden="true"
          >
            <span className="font-mono text-[10px] tracking-[0.28em] uppercase [writing-mode:vertical-rl] [text-shadow:0_2px_10px_rgba(0,0,0,0.9)]">
              Scroll to explore
            </span>
            <span className="block w-px h-9 bg-gradient-to-b from-[#f0c75e]/85 to-transparent" />
          </div>
        </section>

        {/* 02–05 — 100% open 3D exploration stops; click any signboard for full interactive slide */}
        {['02 · Privacy policy', '03 · Listing rules', '04 · Review policy', '05 · User guidelines'].map(
          (label, idx) => (
            <section
              key={label}
              data-world-section
              ref={(el) => {
                sectionRefs.current[idx + 1] = el;
              }}
              aria-label={label}
              className="relative min-h-[100svh] flex items-end justify-start px-4 sm:px-6 md:px-12 pb-20 sm:pb-24 pointer-events-none"
            >
              <div
                ref={(el) => {
                  contentRefs.current[idx + 1] = el;
                }}
                className="pointer-events-auto will-change-[transform,opacity]"
              >
                <button
                  type="button"
                  onClick={() => setOpenBoardIdx(idx + 1)}
                  className="inline-flex items-center gap-2 rounded-md border border-[#c49f59]/55 bg-[#0f2f1e]/88 backdrop-blur-sm px-3 py-1.5 font-mono text-[10px] sm:text-xs tracking-[0.18em] uppercase text-[#ffe8a3] shadow-[0_6px_18px_rgba(0,0,0,0.42)] hover:border-[#f3cb68] hover:bg-[#17462d] transition-colors cursor-pointer"
                >
                  <BookOpen size={12} className="text-[#f3cb68]" />
                  <span>{label}</span>
                  <ChevronRight size={13} className="opacity-80" />
                </button>
              </div>
            </section>
          )
        )}

        {/* 06 — Closing moonlit Swayambhunath brass & wood plaques */}
        <section
          data-world-section
          ref={(el) => {
            sectionRefs.current[5] = el;
          }}
          className="relative min-h-[100svh] flex items-end justify-center sm:justify-start px-4 sm:px-6 md:px-12 pt-20 pb-[max(4.75rem,env(safe-area-inset-bottom))] pointer-events-none"
        >
          <div
            ref={(el) => {
              contentRefs.current[5] = el;
            }}
            className="pointer-events-auto flex flex-wrap items-center justify-center sm:justify-start gap-2.5 will-change-[transform,opacity]"
          >
            <Link href="/signup" className={BRASS_BTN}>
              Get started <ArrowRight size={15} />
            </Link>
            <Link href="/login" className={WOOD_BTN}>
              Sign In <ArrowUpRight size={14} />
            </Link>
          </div>
        </section>
      </div>

      {/* Clean editorial field-ledger slide modal (stays open until ✕ or Esc) */}
      {activeBoard && openBoardIdx !== null && (
        <div
          data-signboard-modal
          role="dialog"
          aria-modal="true"
          aria-labelledby="signboard-modal-title"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6 bg-[#030806]/70 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-xl rounded-xl bg-[#0e2a1c] border border-[#c49f59]/75 shadow-[0_28px_80px_rgba(0,0,0,0.75)] overflow-hidden">
            {/* Compact header */}
            <div className="flex items-start justify-between gap-4 px-6 sm:px-8 pt-6 pb-4">
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.24em] uppercase text-[#f3cb68]">
                  {activeBoard.step} / 06 — {activeBoard.kicker}
                </p>
                <h2
                  id="signboard-modal-title"
                  className="mt-1.5 text-2xl sm:text-[1.75rem] font-extrabold leading-tight tracking-tight text-[#fffdf7]"
                >
                  {activeBoard.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenBoardIdx(null)}
                aria-label="Close guide"
                className="shrink-0 w-9 h-9 rounded-md border border-white/20 text-[#f5f2e8] hover:border-[#f3cb68] hover:text-[#ffe7a6] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            {/* Clean ruled-ledger body (zero repetitive rounded SaaS boxes) */}
            <div className="kitta-scroll px-6 sm:px-8 pb-6 space-y-5 max-h-[62svh] overflow-y-auto">
              <p className="text-sm text-[#e4ece5] leading-relaxed">
                {activeBoard.summary}
              </p>

              <div className="divide-y divide-[#c49f59]/20 border-y border-[#c49f59]/25">
                {activeBoard.items.map((item, idx) => (
                  <div key={item.label} className="flex gap-4 py-3">
                    <span className="font-mono text-xs text-[#f3cb68] pt-0.5 shrink-0 tabular-nums">
                      0{idx + 1}
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-sm font-bold text-[#fffdf7]">{item.label.replace(/^0\d\s*·\s*/, '')}</div>
                      <p className="text-xs sm:text-[13px] text-[#cfdcd2] leading-relaxed">{item.detail}</p>
                    </div>
                  </div>
                ))}
              </div>

              {activeBoard.footnote && (
                <p className="text-[11px] text-[#c7d4c9]/90 leading-relaxed italic">
                  {activeBoard.footnote}
                </p>
              )}

              {openBoardIdx === VALLEY_SIGNBOARDS.length - 1 && (
                <div className="pt-1">
                  <Link href="/login" className={BRASS_BTN}>
                    Sign in to continue <ArrowRight size={15} />
                  </Link>
                </div>
              )}
            </div>

            {/* Simple close bar + direct link to full legal/privacy page */}
            <div className="flex items-center justify-between gap-4 px-6 sm:px-8 py-3.5 border-t border-[#c49f59]/25 bg-[#081a11]">
              <Link
                href="/legal"
                className="font-mono text-[11px] uppercase tracking-wider text-[#d6e2d8] hover:text-[#ffe7a6] transition-colors"
              >
                Full Privacy &amp; Terms ↗
              </Link>
              <button
                type="button"
                onClick={() => setOpenBoardIdx(null)}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#f3cb68] hover:text-[#fff2c2] transition-colors cursor-pointer"
              >
                Continue exploring <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
