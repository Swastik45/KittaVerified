'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { UserProfile } from '@/types/parcel';

export const SESSION_USER_CACHE_KEY = 'kv_session_user';
export const SESSION_PLOTS_CACHE_KEY = 'kv_session_plots';
export const SESSION_THREADS_CACHE_KEY = 'kv_session_threads';
export const SESSION_THREAD_DETAIL_PREFIX = 'kv_session_thread:';

export function threadDetailCacheKey(threadId: string): string {
  return `${SESSION_THREAD_DETAIL_PREFIX}${threadId}`;
}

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
    sessionStorage.removeItem(SESSION_THREADS_CACHE_KEY);
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(SESSION_THREAD_DETAIL_PREFIX)) {
        sessionStorage.removeItem(key);
      }
    }
    sessionStorage.removeItem('cc_dashboard_user');
    sessionStorage.removeItem('cc_dashboard_plots');
    sessionStorage.removeItem('cc_map_plots');
    sessionStorage.removeItem('cc_map_label');
  } catch {
    // ignore
  }
}

export function isAdminRole(role?: string): boolean {
  return (role || '').toUpperCase() === 'ADMIN';
}

export function isOwnerRole(role?: string): boolean {
  const r = (role || '').toUpperCase();
  return r === 'OWNER' || r === 'USER';
}

export function isBuyerRole(role?: string): boolean {
  const r = (role || '').toUpperCase();
  return r === 'BUYER' || r === 'COMPANY';
}

export function formatRoleLabel(role?: string): string {
  if (isAdminRole(role)) return 'Admin';
  if (isBuyerRole(role)) return 'Buyer';
  if (isOwnerRole(role)) return 'Landowner';
  return 'Account';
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
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.status === 401 || res.status === 403 || data?.authenticated === false) {
          if (res.status === 401 || res.status === 403) {
            clearSessionCache();
            setUser(null);
            if (redirectToLogin) router.replace('/login');
          }
          return;
        }
        if (res.ok && data?.user) {
          setUser(data.user as UserProfile);
          writeSessionCache(SESSION_USER_CACHE_KEY, data.user);
        }
      } catch {
        // Keep cached session on transient network errors instead of forcing logout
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
