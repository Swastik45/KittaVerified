'use client';

import React, { useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowUpRight, LogOut, Menu, X } from 'lucide-react';
import type { UserProfile } from '@/types/parcel';
import {
  clearSessionCache,
  formatRoleLabel,
  readSessionCache,
  SESSION_USER_CACHE_KEY,
  writeSessionCache,
} from '@/hooks/useSession';

export default function PublicHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Instant hydration from sessionStorage so signed-in users never flash "Sign in"
  useLayoutEffect(() => {
    const cached = readSessionCache<UserProfile>(SESSION_USER_CACHE_KEY);
    if (cached) {
      setUser(cached);
    }
  }, []);

  // Always verify session against the server cookie so stale cache can never spoof auth
  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.authenticated && data.user) {
          setUser(data.user as UserProfile);
          writeSessionCache(SESSION_USER_CACHE_KEY, data.user);
        } else {
          setUser(null);
          clearSessionCache();
        }
      })
      .catch(() => {
        if (!cancelled) setAuthChecked(true);
      })
      .finally(() => {
        if (!cancelled) setAuthChecked(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    clearSessionCache();
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      router.replace('/login');
    }
  };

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
        <Link href={user ? '/dashboard' : '/'} className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.95)]" />
          <span className="text-[11px] sm:text-[13px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.16em] text-white whitespace-nowrap">
            KittaVerified
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-2">
          {user && (
            <Link href="/dashboard" className={linkClass(pathname === '/dashboard')}>
              Dashboard
            </Link>
          )}
          <Link href="/parcels" className={linkClass(pathname.startsWith('/parcels') || pathname.startsWith('/parcel/'))}>
            Marketplace
          </Link>
          <Link href="/converter" className={linkClass(pathname === '/converter')}>
            Unit converter
          </Link>

          {user ? (
            <>
              <div className="hidden lg:flex items-center gap-2.5 pl-4 ml-2 border-l border-white/[0.12] font-mono text-[10px] uppercase tracking-[0.16em]">
                <span className="text-neutral-300 truncate max-w-[140px]">{user.name}</span>
                <span className="text-emerald-300">[{formatRoleLabel(user.role)}]</span>
              </div>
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
            </>
          ) : authChecked ? (
            <>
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
            </>
          ) : (
            <div className="w-32 h-5 ml-2" aria-hidden="true" />
          )}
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
          {user && (
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
              <span className="text-neutral-200 truncate">{user.name}</span>
              <span className="text-emerald-300 shrink-0">[{formatRoleLabel(user.role)}]</span>
            </div>
          )}

          <div className="py-1">
            {user && (
              <Link href="/dashboard" className={mobileLinkClass(pathname === '/dashboard')}>
                Dashboard
              </Link>
            )}
            <Link href="/parcels" className={mobileLinkClass(pathname.startsWith('/parcels') || pathname.startsWith('/parcel/'))}>
              Marketplace
            </Link>
            <Link href="/converter" className={mobileLinkClass(pathname === '/converter')}>
              Unit converter
            </Link>
            {!user && authChecked && (
              <Link href="/login" className={mobileLinkClass(false)}>
                Sign in
              </Link>
            )}
          </div>

          <div className="p-3 border-t border-white/[0.08]">
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full px-3 py-3 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors disabled:opacity-40"
              >
                <LogOut className="w-3.5 h-3.5 text-neutral-400" />
                <span>{loggingOut ? 'Signing out…' : 'Sign out'}</span>
              </button>
            ) : authChecked ? (
              <Link
                href="/signup"
                className="block w-full text-center bg-emerald-400 text-black font-mono text-xs font-bold uppercase tracking-[0.16em] py-3 hover:bg-emerald-300 transition-colors"
              >
                Get started
              </Link>
            ) : null}
          </div>
        </nav>
      )}
    </header>
  );
}
