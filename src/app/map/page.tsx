'use client';

import React, { useEffect, useLayoutEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppHeader from '@/components/layout/AppHeader';
import ParcelMap from '@/components/map/ParcelMap';
import {
  clearSessionCache,
  isAdminRole,
  isBuyerRole,
  readSessionCache,
  SESSION_PLOTS_CACHE_KEY,
  SESSION_USER_CACHE_KEY,
  writeSessionCache,
} from '@/hooks/useSession';
import type { ParcelPlot, UserProfile } from '@/types/parcel';

export default function MapPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [listings, setListings] = useState<ParcelPlot[]>([]);

  useLayoutEffect(() => {
    const cachedUser = readSessionCache<UserProfile>(SESSION_USER_CACHE_KEY);
    if (cachedUser) setUser(cachedUser);
    const cachedPlots = readSessionCache<ParcelPlot[]>(SESSION_PLOTS_CACHE_KEY);
    if (cachedPlots) setListings(cachedPlots);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Fetch session and listings in parallel to avoid a 2x cross-region waterfall
        const [userRes, res] = await Promise.all([
          fetch('/api/auth/me', { cache: 'no-store' }),
          fetch('/api/listings', { cache: 'no-store' }),
        ]);
        const userData = await userRes.json().catch(() => ({}));
        if (cancelled) return;

        if (userRes.status === 401 || userRes.status === 403) {
          clearSessionCache();
          router.replace('/login');
          return;
        }

        if (userRes.ok && userData?.authenticated && userData?.user) {
          const profile = userData.user as UserProfile;
          setUser(profile);
          writeSessionCache(SESSION_USER_CACHE_KEY, profile);
        }

        if (res.ok) {
          const data = await res.json();
          const plots = (data.listings || []) as ParcelPlot[];
          if (!cancelled) {
            setListings(plots);
            writeSessionCache(SESSION_PLOTS_CACHE_KEY, plots);
          }
        }
      } catch (err) {
        console.error('Failed to load map listings:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const isAdmin = isAdminRole(user?.role);
  const subtitle = isAdmin ? 'Audit map' : isBuyerRole(user?.role) ? 'Verified map' : 'Parcel map';

  return (
    <div className="min-h-screen flex flex-col bg-[#f4efe4] dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] font-sans relative overflow-x-clip transition-colors duration-200">
      <div className="relative z-10 flex flex-col flex-1">
      <AppHeader user={user} backHref="/dashboard" backLabel="Overview" subtitle={subtitle} />

      <main className="max-w-[1440px] w-full mx-auto px-5 sm:px-8 py-10 flex-1 space-y-8">
        <section className="space-y-2">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a]">
            {isAdmin ? 'Spatial Audit' : 'Boundaries'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0e2418] dark:text-[#f5f0e6]">
            {subtitle}
          </h1>
          <p className="text-sm text-[#0e2418]/75 dark:text-[#d5cec0]">
            Submitted parcel coordinates and owner-declared boundaries across Nepal.
          </p>
        </section>

        <ParcelMap listings={listings} />
      </main>
      </div>
    </div>
  );
}
