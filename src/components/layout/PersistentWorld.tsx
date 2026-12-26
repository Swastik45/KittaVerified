'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

/**
 * Lightweight pure-CSS backdrop mounted inside RootLayout.
 * Zero Three.js / WebGL overhead anywhere in the global app shell.
 * The interactive 3D Kathmandu Valley demo lives on-demand at '/valley'.
 */
export default function PersistentWorld() {
  const pathname = usePathname() || '/';
  // Landing page and /valley manage their own bespoke backgrounds
  if (pathname === '/' || pathname === '/valley') {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none bg-[#f4efe4] dark:bg-[#08130e] transition-colors duration-200"
      aria-hidden="true"
    />
  );
}
