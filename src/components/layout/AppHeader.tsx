'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  PlusCircle,
  Map as MapIcon,
  MessageSquare,
  LogOut,
  UserCheck,
  ArrowLeft,
} from 'lucide-react';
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
    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition border ${
      active
        ? 'bg-white/[0.08] border-white/[0.14] text-white'
        : 'bg-transparent border-white/[0.08] text-neutral-300 hover:bg-white/[0.05] hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0b0e0d]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {backHref && (
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/[0.08] text-xs font-medium text-neutral-300 hover:text-white hover:bg-white/[0.05] transition shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{backLabel || 'Back'}</span>
            </Link>
          )}
          <Link href="/dashboard" className="flex items-center gap-2.5 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.6)]" />
            <span className="text-white text-sm sm:text-base font-semibold tracking-tight">
              Kitta<span className="text-emerald-400">Verified</span>
            </span>
          </Link>
          {subtitle && (
            <span className="hidden sm:inline-flex items-center gap-2 text-xs text-neutral-500 truncate">
              <span>/</span>
              <span className="text-neutral-300 truncate">{subtitle}</span>
            </span>
          )}
        </div>

        <nav className="flex items-center gap-2">
          <Link href="/dashboard" className={navLinkClass(pathname === '/dashboard')}>
            <LayoutDashboard className="w-3.5 h-3.5 text-neutral-400" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>

          {isOwner && (
            <Link href="/list-parcel" className={navLinkClass(pathname === '/list-parcel')}>
              <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">List parcel</span>
            </Link>
          )}

          {(isOwner || isAdmin) && (
            <Link href="/map" className={navLinkClass(pathname === '/map')}>
              <MapIcon className="w-3.5 h-3.5 text-neutral-400" />
              <span className="hidden sm:inline">{isAdmin ? 'Audit map' : 'Map'}</span>
            </Link>
          )}

          {(isOwner || isBuyer) && (
            <Link href="/inbox" className={navLinkClass(pathname.startsWith('/inbox'))}>
              <MessageSquare className="w-3.5 h-3.5 text-neutral-400" />
              <span className="hidden sm:inline">Inbox</span>
            </Link>
          )}

          {user && (
            <div className="hidden lg:flex items-center gap-2 pl-2 ml-1 border-l border-white/[0.08] text-xs text-neutral-300">
              <UserCheck className="w-3.5 h-3.5 text-neutral-500" />
              <span className="font-medium text-white truncate max-w-[140px]">{user.name}</span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                {formatRoleLabel(user.role)}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.08] text-xs font-medium text-neutral-300 hover:text-white hover:bg-white/[0.05] transition disabled:opacity-50"
          >
            <LogOut className="w-3.5 h-3.5 text-neutral-400" />
            <span className="hidden sm:inline">{loggingOut ? 'Signing out…' : 'Logout'}</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
