'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

const LandWorld = dynamic(() => import('@/components/LandWorld'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-[#0b100e]" />,
});

/**
 * Mounted ONCE inside RootLayout and kept alive across ALL routes — including
 * '/' ↔ '/login' ↔ '/signup' ↔ '/dashboard' ↔ '/map' ↔ '/list-parcel' ↔ '/inbox'.
 *
 * Uses LandWorld's ambientRef so toggling between scroll-driven landing flight
 * and ambient inner-page flight NEVER destroys or rebuilds the WebGL context.
 * Zero black flash, zero shader recompile lag, seamless motion everywhere.
 */
export default function PersistentWorld() {
  const pathname = usePathname();
  const isLanding = pathname === '/';
  const isAuth = pathname === '/login' || pathname === '/signup';

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#0b100e]"
      aria-hidden="true"
    >
      <LandWorld ambient={!isLanding} />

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
