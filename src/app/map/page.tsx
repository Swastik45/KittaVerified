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
        const userData = await userRes.json();
        if (cancelled) return;

        if (!userRes.ok || !userData.authenticated) {
          clearSessionCache();
          router.replace('/login');
          return;
        }

        const profile = userData.user as UserProfile;
        if (isBuyerRole(profile.role)) {
          router.replace('/dashboard');
          return;
        }

        setUser(profile);
        writeSessionCache(SESSION_USER_CACHE_KEY, profile);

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

  const subtitle = isAdminRole(user?.role) ? 'Audit map' : 'My parcel map';

  return (
    <div className="min-h-screen flex flex-col bg-[#0c0f0e] text-neutral-200 font-sans">
      <AppHeader user={user} backHref="/dashboard" backLabel="Dashboard" subtitle={subtitle} />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex-1 space-y-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-medium text-white tracking-tight">{subtitle}</h1>
          <p className="text-sm text-neutral-400">
            Inspect submitted parcel locations and owner-declared boundaries across Nepal.
          </p>
        </div>

        <ParcelMap listings={listings} />
      </main>
    </div>
  );
}
