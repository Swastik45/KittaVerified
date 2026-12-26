'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft, LogOut, Menu, X } from 'lucide-react';
import KittaLogo from '@/components/ui/KittaLogo';
import { LandingThemeToggle } from '@/components/landing/LandingClient';
import type { UserProfile } from '@/types/parcel';
import {
  clearSessionCache,
  formatRoleLabel,
  isAdminRole,
  isBuyerRole,
  isOwnerRole,
} from '@/hooks/useSession';

interface AppHeaderProps {
  user: UserProfile | null;
  backHref?: string;
  backLabel?: string;
  subtitle?: string;
}

export default function AppHeader({ user, backHref, backLabel, subtitle }: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const isAdmin = isAdminRole(user?.role);
  const isOwner = isOwnerRole(user?.role);
  const isBuyer = isBuyerRole(user?.role);

  const handleLogout = async () => {
    setLoggingOut(true);
    clearSessionCache();
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
    }
  };

  const desktopLinkClass = (active: boolean) =>
    `relative h-14 px-3 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors whitespace-nowrap ${
      active
        ? 'text-[#0e2418] dark:text-[#f5f0e6] font-bold after:content-[""] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-[#a83228] dark:after:bg-[#e6b35a]'
        : 'text-[#0e2418]/70 dark:text-[#b8b09f] hover:text-[#0e2418] dark:hover:text-[#f5f0e6]'
    }`;

  const mobileLinkClass = (active: boolean) =>
    `flex items-center justify-between px-4 py-3.5 font-mono text-xs uppercase tracking-[0.14em] border-l-2 transition-colors ${
      active
        ? 'border-[#a83228] dark:border-[#e6b35a] bg-[#a83228]/10 dark:bg-[#e6b35a]/10 text-[#0e2418] dark:text-[#f5f0e6] font-bold'
        : 'border-transparent text-[#0e2418]/75 dark:text-[#d5cec0] hover:text-[#0e2418] dark:hover:text-[#f5f0e6] hover:bg-[#0e2418]/5 dark:hover:bg-white/[0.04]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#0e2418]/20 dark:border-[#f5f0e6]/15 bg-[#f4efe4]/95 dark:bg-[#08130e]/95 backdrop-blur-sm transition-colors duration-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          {backHref && (
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 pr-2.5 sm:pr-4 border-r border-[#0e2418]/20 dark:border-[#f5f0e6]/15 font-mono text-[11px] uppercase tracking-[0.14em] text-[#0e2418]/70 dark:text-[#b8b09f] hover:text-[#a83228] dark:hover:text-[#e6b35a] transition-colors shrink-0"
              aria-label={backLabel || 'Back'}
            >
              <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">{backLabel || 'Back'}</span>
            </Link>
          )}
          <Link href="/dashboard" className="flex items-center shrink-0">
            <KittaLogo
              size={20}
              markClassName="text-[#0e2418] dark:text-[#f5f0e6] shrink-0"
              kittaClassName="font-extrabold text-[#0e2418] dark:text-[#f5f0e6]"
              accentClassName="font-semibold text-[#a83228] dark:text-[#e6b35a]"
              accentColor="#a83228"
              textClassName="text-xs uppercase tracking-[0.14em] whitespace-nowrap leading-none"
            />
          </Link>
          {subtitle && (
            <span className="hidden lg:inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#0e2418]/55 dark:text-[#b8b09f] truncate">
              <span className="text-[#0e2418]/25 dark:text-[#f5f0e6]/25">/</span>
              <span className="text-[#0e2418]/80 dark:text-[#d5cec0] truncate">{subtitle}</span>
            </span>
          )}
        </div>

        {/* Desktop navigation */}
        <nav className="hidden md:flex items-center gap-1 lg:gap-2">
          <Link href="/dashboard" className={desktopLinkClass(pathname === '/dashboard')}>
            <span>Overview</span>
          </Link>

          <Link href="/converter" className={desktopLinkClass(pathname === '/converter')}>
            <span>Units</span>
          </Link>

          {isOwner && (
            <Link href="/list-parcel" className={desktopLinkClass(pathname === '/list-parcel')}>
              <span className="text-[#e6b35a]">+</span>
              <span>List parcel</span>
            </Link>
          )}

          {(isOwner || isAdmin || isBuyer) && (
            <Link href="/map" className={desktopLinkClass(pathname === '/map')}>
              <span>{isAdmin ? 'Audit map' : 'Map'}</span>
            </Link>
          )}

          {(isOwner || isBuyer) && (
            <Link href="/inbox" className={desktopLinkClass(pathname.startsWith('/inbox'))}>
              <span>Inbox</span>
            </Link>
          )}

          {user && (
            <div className="hidden lg:flex items-center gap-2.5 pl-4 ml-2 border-l border-[#0e2418]/20 dark:border-[#f5f0e6]/15 font-mono text-[10px] uppercase tracking-[0.14em]">
              <span className="text-[#0e2418]/80 dark:text-[#d5cec0] truncate max-w-[140px]">{user.name}</span>
              <span className="text-[#a83228] dark:text-[#e6b35a] font-bold">[{formatRoleLabel(user.role)}]</span>
            </div>
          )}

          <div className="ml-2 pl-3 border-l border-[#0e2418]/20 dark:border-[#f5f0e6]/15 flex items-center gap-2.5">
            <LandingThemeToggle />
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#0e2418]/70 dark:text-[#b8b09f] hover:text-[#a83228] dark:hover:text-[#f5f0e6] transition-colors disabled:opacity-40 whitespace-nowrap"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{loggingOut ? 'Exit…' : 'Exit'}</span>
            </button>
          </div>
        </nav>

        {/* Mobile theme + hamburger trigger */}
        <div className="md:hidden flex items-center gap-2 shrink-0">
          <LandingThemeToggle />
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center w-8 h-8 rounded-sm border border-[#0e2418]/25 dark:border-[#f5f0e6]/25 text-[#0e2418] dark:text-[#f5f0e6] hover:border-[#a83228] dark:hover:border-[#e6b35a] transition-colors shrink-0"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down drawer */}
      {menuOpen && (
        <nav
          className="md:hidden border-t border-[#0e2418]/15 dark:border-[#f5f0e6]/15 bg-[#faf7f0] dark:bg-[#08130e]"
          aria-label="Mobile navigation"
        >
          {user && (
            <div className="px-4 py-3 border-b border-[#0e2418]/15 dark:border-[#f5f0e6]/15 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
              <span className="text-[#0e2418] dark:text-[#f5f0e6] truncate">{user.name}</span>
              <span className="text-[#a83228] dark:text-[#e6b35a] font-bold shrink-0">[{formatRoleLabel(user.role)}]</span>
            </div>
          )}

          <div className="py-1">
            <Link
              href="/dashboard"
              className={mobileLinkClass(pathname === '/dashboard')}
              onClick={() => setMenuOpen(false)}
            >
              <span>Overview</span>
            </Link>

            <Link
              href="/converter"
              className={mobileLinkClass(pathname === '/converter')}
              onClick={() => setMenuOpen(false)}
            >
              <span>Unit converter</span>
            </Link>

            {isOwner && (
              <Link
                href="/list-parcel"
                className={mobileLinkClass(pathname === '/list-parcel')}
                onClick={() => setMenuOpen(false)}
              >
                <span className="flex items-center gap-2">
                  <span className="text-emerald-300 font-bold">+</span>
                  <span>List parcel</span>
                </span>
              </Link>
            )}

            {(isOwner || isAdmin || isBuyer) && (
              <Link
                href="/map"
                className={mobileLinkClass(pathname === '/map')}
                onClick={() => setMenuOpen(false)}
              >
                <span>{isAdmin ? 'Audit map' : 'Map'}</span>
              </Link>
            )}

            {(isOwner || isBuyer) && (
              <Link
                href="/inbox"
                className={mobileLinkClass(pathname.startsWith('/inbox'))}
                onClick={() => setMenuOpen(false)}
              >
                <span>Inbox</span>
              </Link>
            )}
          </div>

          <div className="border-t border-white/[0.08] p-2">
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="w-full px-3 py-3 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors disabled:opacity-40"
            >
              <LogOut className="w-3.5 h-3.5 text-neutral-400" />
              <span>{loggingOut ? 'Signing out…' : 'Sign out'}</span>
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
