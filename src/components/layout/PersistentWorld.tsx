'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import KittaLogo from '@/components/ui/KittaLogo';

const LandWorld = dynamic(() => import('@/components/LandWorld'), {
  ssr: false,
  loading: () => null,
});

/**
 * Mounted ONCE inside RootLayout and kept alive across ALL routes — including
 * '/' ↔ '/login' ↔ '/signup' ↔ '/dashboard' ↔ '/map' ↔ '/list-parcel' ↔ '/inbox'.
 *
 * Uses one unified Kathmandu Valley 3D world (LandWorld) across desktop and
 * mobile, with a crafted game-style loading screen shown once while the hero
 * 3D assets load on initial visit.
 */
export default function PersistentWorld() {
  const pathname = usePathname();
  const isLanding = pathname === '/';
  const isAuth = pathname === '/login' || pathname === '/signup';
  const [progress, setProgress] = useState(12);
  const [loadLabel, setLoadLabel] = useState('Preparing Kathmandu Valley...');
  const [worldReady, setWorldReady] = useState(false);
  const [hideLoader, setHideLoader] = useState(false);

  useEffect(() => {
    const onProgress = (ev: Event) => {
      const detail = (ev as CustomEvent<{ progress?: number; label?: string }>).detail;
      if (typeof detail?.progress === 'number') {
        setProgress((prev) => Math.max(prev, Math.min(100, detail.progress!)));
      }
      if (detail?.label) setLoadLabel(detail.label);
    };
    const onReady = () => {
      setProgress(100);
      setLoadLabel('Welcome to Kathmandu Valley');
      setWorldReady(true);
      setTimeout(() => setHideLoader(true), 650);
    };
    window.addEventListener('kitta:world-progress', onProgress);
    window.addEventListener('kitta:world-ready', onReady);
    // Hard safety net so loader never traps users even if WebGL is unavailable
    const fallback = setTimeout(onReady, 6500);
    return () => {
      window.removeEventListener('kitta:world-progress', onProgress);
      window.removeEventListener('kitta:world-ready', onReady);
      clearTimeout(fallback);
    };
  }, []);

  return (
    <>
      <div
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
        style={{
          background: isLanding
            ? 'linear-gradient(180deg, #1565c0 0%, #2e8ae0 32%, #6cb8f0 64%, #b3e0fa 86%, #fff4d6 100%)'
            : 'linear-gradient(180deg, #122130 0%, #1d323a 42%, #2b3c35 76%, #18231e 100%)',
        }}
        aria-hidden="true"
      >
        <LandWorld ambient={!isLanding} />

        {/* Landing owns its own light vignette; inner pages cross-fade a readability scrim */}
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            opacity: isLanding ? 0 : isAuth ? 0.65 : 1,
            background:
              'radial-gradient(ellipse 84% 76% at 55% 32%, rgba(6,10,8,0.52) 0%, rgba(6,10,8,0.72) 64%, rgba(6,10,8,0.9) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#060a08]/75 to-transparent transition-opacity duration-500"
          style={{ opacity: isLanding ? 0 : 1 }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#060a08]/88 to-transparent transition-opacity duration-500"
          style={{ opacity: isLanding ? 0 : 1 }}
        />
      </div>

      {/* Crafted game-style expedition loading screen (top-level stacking context above header & dock) */}
      {isLanding && !hideLoader ? (
        <div
          className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 transition-opacity duration-500 ease-out ${
            worldReady ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          style={{
            background:
              'radial-gradient(ellipse 75% 65% at 50% 42%, #163d28 0%, #0b2016 58%, #040b08 100%)',
          }}
        >
          <div className="w-full max-w-sm flex flex-col items-center text-center gap-6">
            <KittaLogo
              size={40}
              textClassName="text-xl sm:text-2xl font-extrabold tracking-[0.14em] uppercase text-[#f8f5ec]"
            />

            <div className="w-full space-y-2.5">
              {/* Forged brass-framed progress bar */}
              <div className="h-3 w-full rounded-md border border-[#c49f59]/65 bg-[#06150d] p-0.5 shadow-[0_6px_24px_rgba(0,0,0,0.5),inset_0_2px_4px_rgba(0,0,0,0.6)] overflow-hidden">
                <div
                  className="h-full rounded-[3px] bg-gradient-to-r from-[#c9952a] via-[#f3cb68] to-[#ffe69f] transition-all duration-300 ease-out shadow-[0_0_14px_rgba(243,203,104,0.55)]"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-[#e7dfc8]">
                <span className="truncate">{loadLabel}</span>
                <span className="text-[#f3cb68] font-bold tabular-nums ml-3">{progress}%</span>
              </div>
            </div>

            <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-emerald-300/75">
              Nepal verified land marketplace
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
