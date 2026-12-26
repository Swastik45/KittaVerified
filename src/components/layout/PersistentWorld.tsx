'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

if (typeof window !== 'undefined') {
  // Eagerly prefetch the 3D world chunk in parallel with hydration
  void import('@/components/LandWorld');
}

const LandWorld = dynamic(() => import('@/components/LandWorld'), {
  ssr: false,
  loading: () => null,
});

/**
 * Mounted ONCE inside RootLayout and kept alive across ALL routes — including
 * '/' ↔ '/login' ↔ '/signup' ↔ '/dashboard' ↔ '/map' ↔ '/list-parcel' ↔ '/inbox' ↔ '/legal'.
 *
 * Uses one unified Kathmandu Valley 3D world (LandWorld) across desktop and
 * mobile. On refresh, immediately paints the last pure-3D WebGL frame snapshot
 * from sessionStorage so there is never a blank blue sky while WebGL re-initializes.
 */
export default function PersistentWorld() {
  const pathname = usePathname();
  const isLanding = pathname === '/';
  const isAuth = pathname === '/login' || pathname === '/signup';
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [frameReady, setFrameReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem('kitta:valley-snapshot');
      if (saved && saved.startsWith('data:image/jpeg;base64,')) {
        setSnapshot(saved);
      }
    } catch {
      // Ignore storage access restrictions
    }
    const onFirstFrame = () => setFrameReady(true);
    window.addEventListener('kitta:first-frame', onFirstFrame);
    return () => window.removeEventListener('kitta:first-frame', onFirstFrame);
  }, []);

  return (
    <div
      className="fixed inset-x-0 top-0 h-[100lvh] min-h-full w-full z-0 pointer-events-none overflow-hidden"
      style={{
        background: isLanding
          ? 'linear-gradient(180deg, #5ca9e6 0%, #9ad0f5 38%, #dff1fc 72%, #fff9ea 100%)'
          : 'linear-gradient(180deg, #122130 0%, #1d323a 42%, #2b3c35 76%, #18231e 100%)',
      }}
      aria-hidden="true"
    >
      {/* Instant 0ms pure-3D snapshot shown during hard refresh until live WebGL paints frame 1 */}
      {isLanding && snapshot ? (
        <img
          src={snapshot}
          alt=""
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
            frameReady ? 'opacity-0' : 'opacity-100'
          }`}
        />
      ) : null}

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
  );
}
