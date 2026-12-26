'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Compass } from 'lucide-react';
import { KittaLogoMark } from '@/components/ui/KittaLogo';

const LandWorld = dynamic(() => import('@/components/LandWorld'), {
  ssr: false,
  loading: () => null,
});

const TIME_LABELS = ['DAY', 'MORNING', 'GOLDEN HOUR', 'SUNSET', 'DUSK', 'NIGHT'] as const;

function labelForProgress(pct: number): string {
  if (pct < 20) return 'Initializing valley scene…';
  if (pct < 40) return 'Shaping hills & river corridor…';
  if (pct < 65) return 'Raising Himalayan ridge…';
  if (pct < 88) return 'Placing trees & heritage landmarks…';
  if (pct < 100) return 'Calibrating sky & lighting…';
  return 'Entering valley…';
}

export default function ValleyDemoPage() {
  const [activeStep, setActiveStep] = useState(1);
  const [progress, setProgress] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [loaderGone, setLoaderGone] = useState(false);

  const targetRef = useRef(18);
  const readyRef = useRef(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  // Smooth step-by-step percentage loader synced to real WebGL events
  useEffect(() => {
    if (sceneReady) return;
    let disposed = false;
    let finishTimer: ReturnType<typeof setTimeout> | null = null;
    let rafId = 0;

    const onProgress = (e: Event) => {
      const detail = (e as CustomEvent<{ progress?: number }>).detail;
      if (typeof detail?.progress === 'number' && Number.isFinite(detail.progress)) {
        const clamped = Math.max(0, Math.min(98, Math.round(detail.progress)));
        if (clamped > targetRef.current) targetRef.current = clamped;
      }
    };

    const markReady = () => {
      if (readyRef.current) return;
      readyRef.current = true;
      targetRef.current = 100;
    };

    const nudgeTimer = setInterval(() => {
      if (!readyRef.current && targetRef.current < 92) {
        targetRef.current = Math.min(92, targetRef.current + 6);
      }
    }, 180);

    const stepTimer = setInterval(() => {
      if (disposed) return;
      setProgress((prev) => {
        const target = targetRef.current;
        if (prev >= 100) return 100;
        if (prev >= target) return prev;
        const remaining = target - prev;
        const step = readyRef.current
          ? Math.max(3, Math.ceil(remaining * 0.35))
          : Math.max(1, Math.min(4, Math.ceil(remaining * 0.25)));
        const next = Math.min(100, prev + step);

        if (next === 100 && readyRef.current && !finishTimer) {
          finishTimer = setTimeout(() => {
            if (disposed) return;
            rafId = requestAnimationFrame(() => setSceneReady(true));
          }, 140);
        }
        return next;
      });
    }, 40);

    window.addEventListener('kitta:world-progress', onProgress);
    window.addEventListener('kitta:world-ready', markReady, { once: true });
    const fallbackTimer = setTimeout(markReady, 2200);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearInterval(nudgeTimer);
      clearInterval(stepTimer);
      clearTimeout(fallbackTimer);
      if (finishTimer) clearTimeout(finishTimer);
      window.removeEventListener('kitta:world-progress', onProgress);
      window.removeEventListener('kitta:world-ready', markReady);
    };
  }, [sceneReady]);

  useEffect(() => {
    if (!sceneReady || loaderGone) return;
    const t = setTimeout(() => setLoaderGone(true), 550);
    return () => clearTimeout(t);
  }, [sceneReady, loaderGone]);

  // Track scroll progress for compass & thin top hairline
  useEffect(() => {
    let raf = 0;

    const update = () => {
      const vh = window.innerHeight || 1;
      const max = Math.max(document.documentElement.scrollHeight - vh, 1);
      const prog = Math.min(Math.max(window.scrollY / max, 0), 1);

      const step = Math.min(6, Math.max(1, Math.round(prog * 5) + 1));
      setActiveStep((prev) => (prev === step ? prev : step));
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.max(0.02, prog).toFixed(4)})`;
      }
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
    <main className="relative min-h-[100svh] text-white font-sans overflow-x-clip">
      {/* Live 3D Kathmandu Valley Canvas (unobstructed full screen) */}
      <div
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
        style={{
          background: 'linear-gradient(180deg, #5ca9e6 0%, #9ad0f5 38%, #dff1fc 72%, #fff9ea 100%)',
        }}
        aria-hidden="true"
      >
        <LandWorld active ambient={false} />
      </div>

      {/* Full-screen opaque loading screen with smooth step-by-step percentage */}
      {!loaderGone ? (
        <div
          role="status"
          aria-live="polite"
          aria-label={`Loading 3D Valley Demo ${progress}%`}
          className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-b from-[#061810] via-[#0b2316] to-[#06150d] transition-opacity duration-500 ease-out ${
            sceneReady ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
          }`}
        >
          <div className="flex w-full max-w-xs flex-col items-center gap-5 px-6 text-center">
            <div className="rounded-2xl border border-[#d4ae60]/50 bg-[#091d13] p-4 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
              <KittaLogoMark size={36} className="text-[#fffaf0]" accentColor="#f3cb68" />
            </div>

            <div className="space-y-1">
              <p className="font-mono text-xs font-bold tracking-[0.26em] uppercase text-[#ffe8a3]">
                3D Valley Demo
              </p>
              <p className="text-xs sm:text-sm text-[#e6e1d3]/80">{labelForProgress(progress)}</p>
            </div>

            <div className="w-full space-y-2">
              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#c9952a] via-[#ffe7a6] to-[#f3cb68] shadow-[0_0_10px_rgba(243,203,104,0.6)] transition-[width] duration-75 ease-linear"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[11px] tracking-wider uppercase">
                <span className="text-white/45">Loading</span>
                <span className="font-bold text-[#ffe8a3] tabular-nums">{progress}%</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Hairline scroll progress */}
      <div
        className="fixed inset-x-0 top-0 h-[2px] z-[60] bg-white/10 pointer-events-none"
        aria-hidden="true"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-gradient-to-r from-[#f3cb68] via-[#ffe7a6] to-[#c9952a] will-change-transform"
          style={{ transform: 'scaleX(0.02)' }}
        />
      </div>

      {/* Minimal floating HUD */}
      <header className="fixed top-0 inset-x-0 z-50 flex items-center justify-between gap-2 px-4 sm:px-6 md:px-10 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 pointer-events-none">
        <Link
          href="/"
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/20 px-3.5 py-1.5 font-mono text-[11px] font-bold tracking-wider uppercase text-white hover:border-[#f3cb68] hover:text-[#ffe8a3] transition-colors"
        >
          <ArrowLeft size={13} />
          <span>Home</span>
        </Link>

        <div className="pointer-events-auto flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/20 px-3 py-1.5 font-mono text-[10px] sm:text-[11px] font-semibold text-[#ffe8a3] uppercase tracking-wider">
            <Compass size={12} className="text-[#f3cb68] shrink-0" />
            <span>
              0{activeStep}/06 · {TIME_LABELS[activeStep - 1]}
            </span>
          </span>
          <Link
            href="/signup"
            className="hidden sm:inline-flex items-center gap-1 rounded-full bg-gradient-to-b from-[#f5cf6e] to-[#c9952a] px-3.5 py-1.5 font-mono text-[11px] font-extrabold tracking-wider uppercase text-[#102116] hover:brightness-110 transition-all"
          >
            <span>Get started</span>
            <ArrowRight size={12} />
          </Link>
        </div>
      </header>

      {/* Subtle corner scroll cue (only fades subtly after scrolling) */}
      <div
        className={`fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 pointer-events-none transition-opacity duration-500 ${
          activeStep === 1 ? 'opacity-90' : 'opacity-0'
        }`}
        aria-hidden="true"
      >
        <span className="inline-flex items-center gap-2 rounded-full bg-black/40 backdrop-blur-sm border border-white/20 px-4 py-1.5 font-mono text-[10px] font-semibold tracking-[0.22em] uppercase text-[#fffaf0]">
          Scroll to fly through the valley
        </span>
      </div>

      {/* Pure empty scroll track for LandWorld's 6 camera anchors */}
      <div className="relative z-10 pointer-events-none" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <section key={n} data-world-section className="h-[100svh]" />
        ))}
      </div>
    </main>
  );
}
