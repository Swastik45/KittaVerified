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
 * Mounts 3D immediately on the first user interaction (scroll, touch, pointer, key)
 * or after a short idle fallback so the instant-paint CSS sky & hero H1 (LCP)
 * render cleanly with near-zero Total Blocking Time.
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
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (readyToMount3D || isMobile === null) return;

    let done = false;
    const activate = () => {
      if (done) return;
      done = true;
      setReadyToMount3D(true);
      cleanup();
    };

    const events: (keyof WindowEventMap)[] = ['scroll', 'touchstart', 'pointerdown', 'mousemove', 'keydown'];
    const cleanup = () => {
      events.forEach((ev) => window.removeEventListener(ev, activate));
      clearTimeout(timerId);
    };

    events.forEach((ev) => window.addEventListener(ev, activate, { passive: true, once: true }));

    // Inner pages mount promptly; landing waits briefly for calm first paint unless user interacts
    const delayMs = !isLanding ? 150 : isMobile ? 3800 : 3200;
    const timerId = setTimeout(activate, delayMs);

    return cleanup;
  }, [readyToMount3D, isMobile, isLanding]);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      style={{
        background: isLanding
          ? 'linear-gradient(180deg, #10549a 0%, #2e82c6 28%, #76b9df 56%, #c6e2f2 82%, #fff3d4 100%)'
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
