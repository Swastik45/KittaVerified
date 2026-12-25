'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft, LogOut, Menu, X } from 'lucide-react';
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
    `relative h-14 px-3 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors whitespace-nowrap ${
      active
        ? 'text-white after:content-[""] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-emerald-400'
        : 'text-neutral-400 hover:text-white'
    }`;

  const mobileLinkClass = (active: boolean) =>
    `flex items-center justify-between px-4 py-3.5 font-mono text-xs uppercase tracking-[0.16em] border-l-2 transition-colors ${
      active
        ? 'border-emerald-400 bg-emerald-500/[0.08] text-white'
        : 'border-transparent text-neutral-300 hover:text-white hover:bg-white/[0.04]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.1] bg-[#080b0a]/92 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          {backHref && (
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 pr-2.5 sm:pr-4 border-r border-white/[0.12] font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-400 hover:text-emerald-300 transition-colors shrink-0"
              aria-label={backLabel || 'Back'}
            >
              <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">{backLabel || 'Back'}</span>
            </Link>
          )}
          <Link href="/dashboard" className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.95)]" />
            <span className="text-[11px] sm:text-[13px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.16em] text-white whitespace-nowrap">
              KittaVerified
            </span>
          </Link>
          {subtitle && (
            <span className="hidden lg:inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500 truncate">
              <span className="text-white/20">/</span>
              <span className="text-neutral-300 truncate">{subtitle}</span>
            </span>
          )}
        </div>

        {/* Desktop navigation */}
        <nav className="hidden md:flex items-center gap-1 lg:gap-2">
          <Link href="/dashboard" className={desktopLinkClass(pathname === '/dashboard')}>
            <span>Overview</span>
          </Link>

          <Link href="/parcels" className={desktopLinkClass(pathname.startsWith('/parcels') || pathname.startsWith('/parcel/'))}>
            <span>Marketplace</span>
          </Link>

          <Link href="/converter" className={desktopLinkClass(pathname === '/converter')}>
            <span>Units</span>
          </Link>

          {isOwner && (
            <Link href="/list-parcel" className={desktopLinkClass(pathname === '/list-parcel')}>
              <span className="text-emerald-300">+</span>
              <span>List parcel</span>
            </Link>
          )}

          {(isOwner || isAdmin) && (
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
            <div className="hidden lg:flex items-center gap-2.5 pl-4 ml-2 border-l border-white/[0.12] font-mono text-[10px] uppercase tracking-[0.16em]">
              <span className="text-neutral-300 truncate max-w-[140px]">{user.name}</span>
              <span className="text-emerald-300">[{formatRoleLabel(user.role)}]</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="ml-2 pl-4 border-l border-white/[0.12] inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-400 hover:text-white transition-colors disabled:opacity-40 whitespace-nowrap"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{loggingOut ? 'Exit…' : 'Exit'}</span>
          </button>
        </nav>

        {/* Mobile hamburger trigger */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="md:hidden inline-flex items-center justify-center w-9 h-9 border border-white/[0.16] bg-white/[0.04] text-neutral-100 hover:text-white hover:border-emerald-400/60 transition-colors shrink-0"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {/* Mobile slide-down drawer */}
      {menuOpen && (
        <nav
          className="md:hidden border-t border-white/[0.1] bg-[#060a08]/98 backdrop-blur-xl"
          aria-label="Mobile navigation"
        >
          {user && (
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
              <span className="text-neutral-200 truncate">{user.name}</span>
              <span className="text-emerald-300 shrink-0">[{formatRoleLabel(user.role)}]</span>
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
              href="/parcels"
              className={mobileLinkClass(pathname.startsWith('/parcels') || pathname.startsWith('/parcel/'))}
              onClick={() => setMenuOpen(false)}
            >
              <span>Marketplace</span>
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

            {(isOwner || isAdmin) && (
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
