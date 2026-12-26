'use client';

import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import DashboardMetrics, { MetricItem } from '@/components/dashboard/DashboardMetrics';
import Toast from '@/components/ui/Toast';
import AdminQueue from '@/components/dashboard/AdminQueue';
import OwnerParcels from '@/components/dashboard/OwnerParcels';
import BuyerListings from '@/components/dashboard/BuyerListings';
import {
  clearSessionCache,
  isAdminRole,
  isBuyerRole,
  isOwnerRole,
  readSessionCache,
  SESSION_PLOTS_CACHE_KEY,
  SESSION_USER_CACHE_KEY,
  writeSessionCache,
} from '@/hooks/useSession';
import type { ParcelPlot, UserProfile } from '@/types/parcel';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [listings, setListings] = useState<ParcelPlot[]>([]);
  const [listReady, setListReady] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [adminTab, setAdminTab] = useState<'PENDING' | 'VERIFIED' | 'REJECTED'>('PENDING');
  const [inquiringId, setInquiringId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [userRes, listingsRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        fetch('/api/listings', { cache: 'no-store' }),
      ]);
      const userData = await userRes.json().catch(() => ({}));

      if (userRes.status === 401 || userRes.status === 403) {
        clearSessionCache();
        router.replace('/login');
        return;
      }

      if (userRes.ok && userData?.authenticated && userData?.user) {
        setUser(userData.user as UserProfile);
        writeSessionCache(SESSION_USER_CACHE_KEY, userData.user);
      }

      if (listingsRes.ok) {
        const listingsData = await listingsRes.json();
        const plots = (listingsData.listings || []) as ParcelPlot[];
        setListings(plots);
        writeSessionCache(SESSION_PLOTS_CACHE_KEY, plots);
      }
    } catch (err) {
      console.error('Error loading dashboard data:', err);
      // Do not force logout on transient network hiccups
    } finally {
      setListReady(true);
    }
  }, [router]);

  useLayoutEffect(() => {
    const cachedUser = readSessionCache<UserProfile>(SESSION_USER_CACHE_KEY);
    if (cachedUser) setUser(cachedUser);
    const cachedPlots = readSessionCache<ParcelPlot[]>(SESSION_PLOTS_CACHE_KEY);
    if (cachedPlots) {
      setListings(cachedPlots);
      setListReady(true);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleInquire = async (listingId: string) => {
    setInquiringId(listingId);
    setMessage(null);
    try {
      const res = await fetch(`/api/listings/${listingId}/threads`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start inquiry.');
      router.push(`/inbox/${data.threadId}`);
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Failed to start inquiry.' });
      setInquiringId(null);
    }
  };

  const isAdmin = isAdminRole(user?.role);
  const isOwner = isOwnerRole(user?.role);
  const isBuyer = isBuyerRole(user?.role);

  const q = searchQuery.toLowerCase();
  const filteredListings = listings.filter(
    (plot) =>
      q === '' ||
      plot.title.toLowerCase().includes(q) ||
      plot.locationName.toLowerCase().includes(q) ||
      (plot.landUse || '').toLowerCase().includes(q) ||
      (plot.landParcelId && plot.landParcelId.toLowerCase().includes(q)) ||
      (plot.owner?.name && plot.owner.name.toLowerCase().includes(q)) ||
      (plot.owner?.email && plot.owner.email.toLowerCase().includes(q))
  );

  const pendingListings = filteredListings.filter((p) => p.status === 'PENDING');
  const verifiedListings = filteredListings.filter((p) => p.status === 'VERIFIED');
  const rejectedListings = filteredListings.filter((p) => p.status === 'REJECTED');
  const liveListings = filteredListings.filter((p) => p.listingStatus === 'LIVE');
  const userListings = listings.filter((p) => {
    if (!user) return false;
    if (p.ownerId && p.ownerId === user.id) return true;
    if (p.owner?.email && user.email && p.owner.email.toLowerCase() === user.email.toLowerCase()) {
      return true;
    }
    return false;
  });

  const metrics: MetricItem[] = isAdmin
    ? [
        { label: 'Pending audits', value: pendingListings.length },
        { label: 'Live parcels', value: listings.filter((p) => p.listingStatus === 'LIVE').length },
        {
          label: 'Total area',
          value: listings.reduce((sum, p) => sum + (p.areaHectares || 0), 0).toFixed(1),
          unit: 'ha',
        },
        { label: 'Submissions', value: listings.length },
      ]
    : isBuyer
      ? [
          { label: 'Live parcels', value: liveListings.length },
          {
            label: 'Locations',
            value: new Set(liveListings.map((p) => p.locationName)).size,
          },
          {
            label: 'Available area',
            value: liveListings.reduce((s, p) => s + (p.areaHectares || 0), 0).toFixed(1),
            unit: 'ha',
          },
          {
            label: 'Priced listings',
            value: liveListings.filter((p) => p.price != null).length,
          },
        ]
      : [
          { label: 'Your parcels', value: userListings.length },
          {
            label: 'Live',
            value: userListings.filter((p) => p.listingStatus === 'LIVE').length,
          },
          {
            label: 'Pending / other',
            value: userListings.filter((p) => p.listingStatus !== 'LIVE').length,
          },
          {
            label: 'Live area',
            value: userListings
              .filter((p) => p.listingStatus === 'LIVE')
              .reduce((s, p) => s + (p.measuredAreaHectares ?? p.areaHectares ?? 0), 0)
              .toFixed(1),
            unit: 'ha',
          },
        ];

  const kicker = !user
    ? '[ LOADING SESSION ]'
    : isAdmin
      ? '[ ADMIN VERIFICATION ]'
      : isBuyer
        ? '[ MARKETPLACE ]'
        : '[ LANDOWNER ]';
  const heading = !user
    ? 'Loading dashboard…'
    : isAdmin
      ? 'Clear the docket.'
      : isBuyer
        ? 'Checked land.\nReady to inquire.'
        : 'Your land,\non record.';
  const subheading = !user
    ? 'Checking your verified session and role permissions.'
    : isAdmin
      ? 'Inspect private lalpurja records, sign the four-point checklist, and publish cleared parcels.'
      : isBuyer
        ? 'Every parcel below passed document verification before going live.'
        : 'Track document verification status or file a new lalpurja-first listing.';

  return (
    <div className="min-h-screen flex flex-col bg-[#f4efe4] dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] font-sans relative overflow-x-clip transition-colors duration-200">
      <div className="relative z-10 flex flex-col flex-1">
      <AppHeader user={user} subtitle="Overview" />

      <main className="max-w-[1440px] w-full mx-auto px-5 sm:px-8 py-10 sm:py-14 flex-1 space-y-10">
        <Toast message={message} onDismiss={() => setMessage(null)} />

        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 p-6 sm:p-8 rounded-sm">
          <div className="space-y-4 max-w-2xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a]">
              {kicker}
            </p>
            <h1 className="text-4xl sm:text-5xl font-extrabold leading-[1.04] tracking-tight whitespace-pre-line text-[#0e2418] dark:text-[#f5f0e6]">
              {heading}
            </h1>
            <p className="text-sm sm:text-base text-[#0e2418]/80 dark:text-[#d5cec0] max-w-xl leading-relaxed">
              {subheading}
            </p>
          </div>

          {(isBuyer || isAdmin) && (
            <div className="relative w-full lg:w-80 shrink-0">
              <Search className="w-4 h-4 text-[#0e2418]/50 dark:text-[#b8b09f] absolute left-0 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isBuyer ? 'Search location, use, title…' : 'Search parcel ID, owner…'}
                className="w-full pl-7 pr-2 py-2.5 bg-transparent border-b border-[#0e2418]/30 dark:border-[#f5f0e6]/25 text-sm text-[#0e2418] dark:text-[#f5f0e6] placeholder-[#0e2418]/45 dark:placeholder-[#b8b09f] focus:border-[#a83228] dark:focus:border-[#e6b35a] focus:outline-none transition-colors"
              />
            </div>
          )}
        </section>

        <DashboardMetrics items={metrics} />

        {isAdmin && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-6 border-b border-[#0e2418]/20 dark:border-[#f5f0e6]/15 font-mono text-xs uppercase tracking-[0.14em]">
              {(
                [
                  ['PENDING', `Pending (${pendingListings.length})`],
                  ['VERIFIED', `Live (${verifiedListings.length})`],
                  ['REJECTED', `Rejected (${rejectedListings.length})`],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setAdminTab(tab)}
                  className={`pb-3 border-b-2 transition-colors ${
                    adminTab === tab
                      ? 'border-[#a83228] dark:border-[#e6b35a] text-[#0e2418] dark:text-[#f5f0e6] font-bold'
                      : 'border-transparent text-[#0e2418]/65 dark:text-[#b8b09f] hover:text-[#0e2418] dark:hover:text-[#f5f0e6]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <AdminQueue
              listings={
                adminTab === 'PENDING'
                  ? pendingListings
                  : adminTab === 'VERIFIED'
                    ? verifiedListings
                    : rejectedListings
              }
              allListings={listings}
              mode={adminTab}
              ready={listReady}
              onRefresh={fetchData}
              onMessage={setMessage}
            />
          </div>
        )}

        {isOwner && <OwnerParcels listings={userListings} ready={listReady} />}

        {isBuyer && (
          <BuyerListings
            listings={liveListings}
            ready={listReady}
            inquiringId={inquiringId}
            onInquire={handleInquire}
          />
        )}
      </main>
      </div>
    </div>
  );
}
