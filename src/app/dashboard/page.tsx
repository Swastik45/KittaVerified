'use client';

import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Search } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import DashboardMetrics, { MetricItem } from '@/components/dashboard/DashboardMetrics';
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
  const [inquiringId, setInquiringId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [userRes, listingsRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        fetch('/api/listings', { cache: 'no-store' }),
      ]);
      const userData = await userRes.json();

      if (!userRes.ok || !userData.authenticated) {
        clearSessionCache();
        router.replace('/login');
        return;
      }

      setUser(userData.user as UserProfile);
      writeSessionCache(SESSION_USER_CACHE_KEY, userData.user);

      if (listingsRes.ok) {
        const listingsData = await listingsRes.json();
        const plots = (listingsData.listings || []) as ParcelPlot[];
        setListings(plots);
        writeSessionCache(SESSION_PLOTS_CACHE_KEY, plots);
      }
    } catch (err) {
      console.error('Error loading dashboard data:', err);
      router.replace('/login');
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
          label: 'Total land listed',
          value: listings.reduce((sum, p) => sum + (p.areaHectares || 0), 0).toFixed(1),
          unit: 'ha',
        },
        { label: 'All submissions', value: listings.length },
      ]
    : isBuyer
      ? [
          { label: 'Live parcels', value: liveListings.length },
          {
            label: 'Locations covered',
            value: new Set(liveListings.map((p) => p.locationName)).size,
          },
          {
            label: 'Total area available',
            value: liveListings.reduce((s, p) => s + (p.areaHectares || 0), 0).toFixed(1),
            unit: 'ha',
          },
          {
            label: 'With asking price',
            value: liveListings.filter((p) => p.price != null).length,
          },
        ]
      : [
          { label: 'Your parcels', value: userListings.length },
          {
            label: 'Live listings',
            value: userListings.filter((p) => p.listingStatus === 'LIVE').length,
          },
          {
            label: 'In verification',
            value: userListings.filter((p) => p.status === 'PENDING').length,
          },
          {
            label: 'Total area listed',
            value: userListings.reduce((s, p) => s + (p.areaHectares || 0), 0).toFixed(1),
            unit: 'ha',
          },
        ];

  const heading = isAdmin
    ? 'Verification workspace'
    : isBuyer
      ? 'Verified land marketplace'
      : 'Your land portfolio';
  const subheading = isAdmin
    ? 'Review owner documents, sign the verification checklist, and publish approved parcels.'
    : isBuyer
      ? 'Browse document-verified parcels across Nepal and message owners directly.'
      : 'Track submitted parcels and start a new lalpurja-first listing.';

  return (
    <div className="min-h-screen flex flex-col bg-[#0c0f0e] text-neutral-200 font-sans">
      <AppHeader user={user} subtitle="Dashboard" />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 flex-1 space-y-8">
        {message && (
          <div
            className={`p-4 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              message.type === 'success'
                ? 'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-200'
                : 'border-red-500/20 bg-red-500/[0.08] text-red-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {message.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setMessage(null)}
              className="text-neutral-400 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        <section className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-medium text-white tracking-tight">{heading}</h1>
          <p className="text-sm text-neutral-400">{subheading}</p>
        </section>

        <DashboardMetrics items={metrics} />

        {(isBuyer || isAdmin) && (
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isBuyer
                  ? 'Search by title, location, or land use…'
                  : 'Search pending parcels by title, parcel ID, or owner…'
              }
              className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#101412] border border-white/[0.08] text-sm text-white placeholder-neutral-500 focus:border-white/25 focus:outline-none transition"
            />
          </div>
        )}

        {isAdmin && (
          <AdminQueue
            listings={pendingListings}
            ready={listReady}
            onRefresh={fetchData}
            onMessage={setMessage}
          />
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
  );
}
