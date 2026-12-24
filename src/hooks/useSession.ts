'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { UserProfile } from '@/types/parcel';

export const SESSION_USER_CACHE_KEY = 'kv_session_user';
export const SESSION_PLOTS_CACHE_KEY = 'kv_session_plots';

export function readSessionCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeSessionCache<T>(key: string, value: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSessionCache(): void {
  try {
    sessionStorage.removeItem(SESSION_USER_CACHE_KEY);
    sessionStorage.removeItem(SESSION_PLOTS_CACHE_KEY);
    sessionStorage.removeItem('cc_dashboard_user');
    sessionStorage.removeItem('cc_dashboard_plots');
    sessionStorage.removeItem('cc_map_plots');
    sessionStorage.removeItem('cc_map_label');
  } catch {
    // ignore
  }
}

export function isAdminRole(role?: string): boolean {
  return role === 'ADMIN';
}

export function isOwnerRole(role?: string): boolean {
  return role === 'OWNER' || role === 'USER';
}

export function isBuyerRole(role?: string): boolean {
  return role === 'BUYER' || role === 'COMPANY';
}

export function formatRoleLabel(role?: string): string {
  if (isAdminRole(role)) return 'Admin';
  if (isBuyerRole(role)) return 'Buyer';
  return 'Landowner';
}

export function useSession(options?: { redirectToLogin?: boolean }) {
  const redirectToLogin = options?.redirectToLogin ?? true;
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cached = readSessionCache<UserProfile>(SESSION_USER_CACHE_KEY);
    if (cached) {
      setUser(cached);
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok || !data.authenticated) {
          clearSessionCache();
          setUser(null);
          if (redirectToLogin) router.replace('/login');
          return;
        }
        setUser(data.user as UserProfile);
        writeSessionCache(SESSION_USER_CACHE_KEY, data.user);
      } catch {
        if (!cancelled && redirectToLogin) router.replace('/login');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router, redirectToLogin]);

  return { user, setUser, loading };
}
