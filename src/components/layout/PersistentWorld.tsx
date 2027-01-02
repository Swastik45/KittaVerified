'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

/**
 * Lightweight pure-CSS backdrop mounted inside RootLayout.
 */
export default function PersistentWorld() {
  const pathname = usePathname() || '/';
  // Landing page manages its own bespoke background
  if (pathname === '/') {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none bg-[#f4efe4] dark:bg-[#08130e] transition-colors duration-200"
      aria-hidden="true"
    />
  );
}
