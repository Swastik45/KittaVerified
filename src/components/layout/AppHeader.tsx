'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, LogOut } from 'lucide-react';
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

  const navLinkClass = (active: boolean) =>
    `relative h-14 px-3 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors ${
      active
        ? 'text-white after:content-[""] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-emerald-400'
        : 'text-neutral-400 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.1] bg-[#080b0a]/90 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {backHref && (
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 pr-4 border-r border-white/[0.12] font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-400 hover:text-emerald-300 transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{backLabel || 'Back'}</span>
            </Link>
          )}
          <Link href="/dashboard" className="flex items-center gap-2.5 shrink-0 group">
            <span className="w-2 h-2 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.95)]" />
            <span className="text-xs sm:text-[13px] font-semibold uppercase tracking-[0.16em] text-white">
              KittaVerified
            </span>
          </Link>
          {subtitle && (
            <span className="hidden md:inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500 truncate">
              <span className="text-white/20">/</span>
              <span className="text-neutral-300 truncate">{subtitle}</span>
            </span>
          )}
        </div>

        <nav className="flex items-center gap-1 sm:gap-2">
          <Link href="/dashboard" className={navLinkClass(pathname === '/dashboard')}>
            <span>Overview</span>
          </Link>

          {isOwner && (
            <Link href="/list-parcel" className={navLinkClass(pathname === '/list-parcel')}>
              <span className="text-emerald-300">+</span>
              <span className="hidden sm:inline">List parcel</span>
            </Link>
          )}

          {(isOwner || isAdmin) && (
            <Link href="/map" className={navLinkClass(pathname === '/map')}>
              <span>{isAdmin ? 'Audit map' : 'Map'}</span>
            </Link>
          )}

          {(isOwner || isBuyer) && (
            <Link href="/inbox" className={navLinkClass(pathname.startsWith('/inbox'))}>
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
            className="ml-2 pl-3 sm:pl-4 border-l border-white/[0.12] inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-400 hover:text-white transition-colors disabled:opacity-40"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{loggingOut ? 'Exit…' : 'Exit'}</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
