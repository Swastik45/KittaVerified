'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

const DesktopLandWorld = dynamic(() => import('@/components/LandWorld'), {
  ssr: false,
  loading: () => null,
});

const MobileLandWorld = dynamic(() => import('@/components/MobileLandWorld'), {
  ssr: false,
  loading: () => null,
});

/**
 * Mounted ONCE inside RootLayout and kept alive across ALL routes — including
 * '/' ↔ '/login' ↔ '/signup' ↔ '/dashboard' ↔ '/map' ↔ '/list-parcel' ↔ '/inbox'.
 *
 * Strictly splits desktop vs. mobile 3D bundles:
 * - Phones (< 768px) ONLY load MobileLandWorld (zero desktop LandWorld presence).
 * - Desktop / tablet (>= 768px) ONLY loads DesktopLandWorld.
 *
 * Defers WebGL chunk mount until after first paint so the hero H1 (LCP)
 * renders with zero main-thread contention over the instant-paint CSS sky.
 */
export default function PersistentWorld() {
  const pathname = usePathname();
  const isLanding = pathname === '/';
  const isAuth = pathname === '/login' || pathname === '/signup';
  const [isMobile, setIsMobile] = useState<boolean | null>(null);
  const [readyToMount3D, setReadyToMount3D] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);

    // Let initial HTML/CSS/LCP paint finish before kicking off WebGL + GLB downloads
    const win = window as typeof window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | undefined;
    let timerId: ReturnType<typeof setTimeout> | undefined;

    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(() => setReadyToMount3D(true), { timeout: 280 });
    } else {
      timerId = setTimeout(() => setReadyToMount3D(true), 120);
    }

    return () => {
      mq.removeEventListener('change', sync);
      if (idleId !== undefined && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) clearTimeout(timerId);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      style={{
        background: isLanding
          ? 'linear-gradient(180deg, #1a4f78 0%, #3c7ba6 28%, #7ba494 56%, #d8bc84 82%, #f2e0b4 100%)'
          : 'linear-gradient(180deg, #122130 0%, #1d323a 42%, #2b3c35 76%, #18231e 100%)',
      }}
      aria-hidden="true"
    >
      {readyToMount3D && isMobile === true ? (
        <MobileLandWorld ambient={!isLanding} />
      ) : readyToMount3D && isMobile === false ? (
        <DesktopLandWorld ambient={!isLanding} />
      ) : null}

      {/* Landing owns its own lighter vignette; inner pages cross-fade a readability scrim */}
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
