'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Menu, X } from 'lucide-react';

export default function PublicHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const linkClass = (active: boolean) =>
    `relative h-14 px-3 inline-flex items-center font-mono text-[11px] uppercase tracking-[0.16em] transition-colors whitespace-nowrap ${
      active
        ? 'text-white after:content-[""] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-emerald-400'
        : 'text-neutral-400 hover:text-white'
    }`;

  const mobileLinkClass = (active: boolean) =>
    `block px-4 py-3.5 font-mono text-xs uppercase tracking-[0.16em] border-l-2 transition-colors ${
      active
        ? 'border-emerald-400 bg-emerald-500/[0.08] text-white'
        : 'border-transparent text-neutral-300 hover:text-white hover:bg-white/[0.04]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.1] bg-[#080b0a]/92 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.95)]" />
          <span className="text-[11px] sm:text-[13px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.16em] text-white whitespace-nowrap">
            KittaVerified
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-2">
          <Link href="/parcels" className={linkClass(pathname.startsWith('/parcels') || pathname.startsWith('/parcel/'))}>
            Marketplace
          </Link>
          <Link href="/converter" className={linkClass(pathname === '/converter')}>
            Unit converter
          </Link>
          <Link
            href="/login"
            className="ml-2 pl-4 border-l border-white/[0.12] inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-300 hover:text-white transition-colors whitespace-nowrap"
          >
            <span>Sign in</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/signup"
            className="ml-2 bg-emerald-400 text-black font-mono text-[11px] font-bold uppercase tracking-[0.14em] px-3.5 py-2 hover:bg-emerald-300 transition-colors whitespace-nowrap"
          >
            Get started
          </Link>
        </nav>

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="md:hidden inline-flex items-center justify-center w-9 h-9 border border-white/[0.16] bg-white/[0.04] text-neutral-100 hover:border-emerald-400/60 transition-colors shrink-0"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {menuOpen && (
        <nav className="md:hidden border-t border-white/[0.1] bg-[#060a08]/98 backdrop-blur-xl" aria-label="Mobile menu">
          <div className="py-1">
            <Link href="/parcels" className={mobileLinkClass(pathname.startsWith('/parcels') || pathname.startsWith('/parcel/'))}>
              Marketplace
            </Link>
            <Link href="/converter" className={mobileLinkClass(pathname === '/converter')}>
              Unit converter
            </Link>
            <Link href="/login" className={mobileLinkClass(false)}>
              Sign in
            </Link>
          </div>
          <div className="p-3 border-t border-white/[0.08]">
            <Link
              href="/signup"
              className="block w-full text-center bg-emerald-400 text-black font-mono text-xs font-bold uppercase tracking-[0.16em] py-3 hover:bg-emerald-300 transition-colors"
            >
              Get started
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
