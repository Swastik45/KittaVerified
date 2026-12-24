'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

const LandWorld = dynamic(() => import('@/components/LandWorld'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-[#0b100e]" />,
});

/**
 * Mounted ONCE inside RootLayout so the Three.js WebGL context, textures, and
 * GLB models persist across all inner route navigations (/login, /signup,
 * /dashboard, /map, /list-parcel, /inbox) — zero black flashes, seamless motion.
 *
 * Returns null on '/' because the landing page drives its own scroll-linked LandWorld.
 */
export default function PersistentWorld() {
  const pathname = usePathname();
  if (pathname === '/') return null;

  const isAuth = pathname === '/login' || pathname === '/signup';

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#0b100e]"
      aria-hidden="true"
    >
      <LandWorld ambient />

      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          background: isAuth
            ? 'radial-gradient(ellipse 80% 72% at 50% 48%, rgba(6,10,8,0.22) 0%, rgba(6,10,8,0.5) 68%, rgba(6,10,8,0.82) 100%)'
            : 'radial-gradient(ellipse 86% 78% at 55% 32%, rgba(6,10,8,0.56) 0%, rgba(6,10,8,0.72) 64%, rgba(6,10,8,0.9) 100%)',
        }}
      />
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#060a08]/75 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#060a08]/88 to-transparent" />
    </div>
  );
}
