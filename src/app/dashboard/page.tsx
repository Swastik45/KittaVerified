'use client';

import React, { useEffect, useLayoutEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  LogOut,
  ShieldCheck,
  PlusCircle,
  CheckCircle2,
  XCircle,
  Globe,
  AlertCircle,
  Search,
  UserCheck,
  MessageSquare,
  Send,
} from 'lucide-react';
import RealLeafletMapContainer from '@/components/RealLeafletMapContainer';
import { PlantationPlot } from '@/components/InteractiveMap';

type UserProfile = {
  id: string;
  name: string;
  email: string;
  companyName: string | null;
  role: 'ADMIN' | 'OWNER' | 'BUYER' | 'USER' | 'COMPANY' | 'AUDITOR';
  createdAt: string;
};

type LandReviewChecks = {
  malpotVerified: boolean;
  noEncumbranceConfirmed: boolean;
  napiMapVerified: boolean;
  taxCleared: boolean;
};

type LandVerificationDetails = {
  district: string;
  municipality: string;
  wardNo: string;
  kittaNo: string;
  sheetNo: string | null;
  ownerCitizenshipNo: string;
  status: string;
  documents: {
    lalpurja: boolean;
    citizenship: boolean;
    naksa: boolean;
    taxReceipt: boolean;
  };
} & LandReviewChecks;

const USER_CACHE_KEY = 'cc_dashboard_user';
const PLOTS_CACHE_KEY = 'cc_dashboard_plots';

function readJsonCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [plantations, setPlantations] = useState<PlantationPlot[]>([]);
  const [listReady, setListReady] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [landVerificationDetails, setLandVerificationDetails] = useState<Record<string, LandVerificationDetails>>({});
  const [landReviewChecks, setLandReviewChecks] = useState<Record<string, LandReviewChecks>>({});
  const [landDocumentUrls, setLandDocumentUrls] = useState<Record<string, Record<string, string>>>({});
  const [loadingLandVerificationId, setLoadingLandVerificationId] = useState<string | null>(null);
  const [inquiringId, setInquiringId] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      // Parallel: session check and listings are independent (server scopes by session)
      const [userRes, plantationsRes] = await Promise.all([fetch('/api/auth/me'), fetch('/api/plantations')]);
      const userData = await userRes.json();

      if (!userRes.ok || !userData.authenticated) {
        try {
          sessionStorage.removeItem(USER_CACHE_KEY);
          sessionStorage.removeItem(PLOTS_CACHE_KEY);
        } catch {
          // ignore
        }
        router.replace('/login');
        return;
      }

      setUser(userData.user);
      try {
        sessionStorage.setItem(USER_CACHE_KEY, JSON.stringify(userData.user));
      } catch {
        // ignore
      }

      if (plantationsRes.ok) {
        const plantationsData = await plantationsRes.json();
        const plots = plantationsData.plantations || [];
        setPlantations(plots);
        try {
          sessionStorage.setItem(PLOTS_CACHE_KEY, JSON.stringify(plots));
        } catch {
          // ignore
        }
      }
    } catch (err) {
      console.error('Error loading dashboard data:', err);
      router.replace('/login');
    } finally {
      setListReady(true);
    }
  };

  useLayoutEffect(() => {
    const cachedUser = readJsonCache<UserProfile>(USER_CACHE_KEY);
    if (cachedUser) setUser(cachedUser);
    const cachedPlots = readJsonCache<PlantationPlot[]>(PLOTS_CACHE_KEY);
    if (cachedPlots) {
      setPlantations(cachedPlots);
      setListReady(true);
    }
  }, []);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      sessionStorage.removeItem(USER_CACHE_KEY);
      sessionStorage.removeItem(PLOTS_CACHE_KEY);
    } catch {
      // ignore
    }
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.replace('/login');
    } catch {
      router.replace('/login');
    }
  };

  const handleVerifyPlot = async (plantationId: string, action: 'APPROVE' | 'REJECT') => {
    setActionLoading(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plantationId, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage({ type: 'success', text: data.message });
      fetchData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Verification workflow failed.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleLoadLandVerification = async (plantationId: string) => {
    setLoadingLandVerificationId(plantationId);
    setMessage(null);
    try {
      const res = await fetch(`/api/plantations/${plantationId}/land-verification`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load land verification.');
      if (!data.verification) throw new Error('No land verification submission was found.');
      const verification = data.verification as LandVerificationDetails;
      setLandVerificationDetails((current) => ({ ...current, [plantationId]: verification }));
      setLandReviewChecks((current) => ({
        ...current,
        [plantationId]: {
          malpotVerified: verification.malpotVerified,
          noEncumbranceConfirmed: verification.noEncumbranceConfirmed,
          napiMapVerified: verification.napiMapVerified,
          taxCleared: verification.taxCleared,
        },
      }));
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Failed to load land verification.' });
    } finally {
      setLoadingLandVerificationId(null);
    }
  };

  const handlePrepareLandDocument = async (plantationId: string, documentType: string) => {
    try {
      const res = await fetch(`/api/plantations/${plantationId}/land-verification/documents/${documentType}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not open private document.');
      setLandDocumentUrls((current) => ({
        ...current,
        [plantationId]: { ...current[plantationId], [documentType]: data.url },
      }));
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Could not open private document.' });
    }
  };

  const handleSaveLandReview = async (plantationId: string) => {
    const checks = landReviewChecks[plantationId];
    if (!checks) return;
    setActionLoading(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/plantations/${plantationId}/land-verification`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...checks, status: 'VERIFIED' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Land verification review failed.');
      setMessage({ type: 'success', text: data.message });
      await fetchData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Land verification review failed.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleInquire = async (plantationId: string) => {
    setInquiringId(plantationId);
    setMessage(null);
    try {
      const res = await fetch(`/api/plantations/${plantationId}/threads`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start inquiry.');
      router.push(`/inbox/${data.threadId}`);
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Failed to start inquiry.' });
      setInquiringId(null);
    }
  };

  const isAdmin = user?.role === 'ADMIN';
  const isFarmer = user?.role === 'OWNER' || user?.role === 'USER';
  const isBusiness = user?.role === 'BUYER' || user?.role === 'COMPANY';

  const filteredPlantations = plantations.filter((plot) => {
    const q = searchQuery.toLowerCase();
    return (
      searchQuery === '' ||
      plot.title.toLowerCase().includes(q) ||
      plot.locationName.toLowerCase().includes(q) ||
      (plot.landUse || '').toLowerCase().includes(q) ||
      (plot.landParcelId && plot.landParcelId.toLowerCase().includes(q)) ||
      (plot.farmer?.name && plot.farmer.name.toLowerCase().includes(q)) ||
      (plot.farmer?.email && plot.farmer.email.toLowerCase().includes(q))
    );
  });

  const pendingPlantations = filteredPlantations.filter((p) => p.status === 'PENDING');
  const livePlantations = filteredPlantations.filter((p) => p.listingStatus === 'LIVE');

  const userPlantations = plantations.filter((p) => {
    if (!user) return false;
    if (p.farmerId && p.farmerId === user.id) return true;
    if (p.farmer?.email && user.email && p.farmer.email.toLowerCase() === user.email.toLowerCase()) return true;
    return false;
  });

  const userLivePlots = userPlantations.filter((p) => p.listingStatus === 'LIVE').length;
  const userPendingPlots = userPlantations.filter((p) => p.status === 'PENDING').length;
  const adminLiveCount = plantations.filter((p) => p.listingStatus === 'LIVE').length;
  const adminTotalArea = plantations.reduce((sum, p) => sum + (p.areaHectares || 0), 0);
  const mapPlantations = isFarmer ? userPlantations : isAdmin ? filteredPlantations : [];

  const heroCount = isAdmin ? adminLiveCount : isFarmer ? userLivePlots : livePlantations.length;
  const heroLabel = isAdmin ? 'Live verified parcels' : isBusiness ? 'Live parcels to browse' : 'Your live parcels';

  return (
    <div className="portal-world-root portal-dashboard-root min-h-screen flex flex-col relative font-sans text-neutral-200">
      <header className="portal-header sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="portal-brand-mark" />
            <span className="text-white text-base font-semibold tracking-tight">
              Kitta<span className="text-emerald-400">Verified</span>
            </span>
          </Link>

          <nav className="flex flex-wrap items-center gap-2 sm:gap-3">
            {isFarmer && (
              <Link href="/farmer" className="btn-download py-1.5 px-3 text-xs font-medium rounded-lg">
                <PlusCircle className="w-3.5 h-3.5 text-neutral-400" />
                <span>List parcel</span>
              </Link>
            )}

            {(isFarmer || isAdmin) && (
              <Link href="/map" className="btn-download py-1.5 px-3 text-xs font-medium rounded-lg">
                <Globe className="w-3.5 h-3.5 text-neutral-400" />
                <span>{isAdmin ? 'Audit map' : 'My parcel map'}</span>
              </Link>
            )}

            {(isFarmer || isBusiness) && (
              <Link href="/inbox" className="btn-download py-1.5 px-3 text-xs font-medium rounded-lg">
                <MessageSquare className="w-3.5 h-3.5 text-neutral-400" />
                <span>Inbox</span>
              </Link>
            )}

            {user && (
              <div className="hidden md:flex items-center gap-2 text-xs text-neutral-300">
                <UserCheck className="w-3.5 h-3.5 text-neutral-400" />
                <span className="font-medium text-white">{user.name}</span>
                <span className="text-neutral-600">·</span>
                <span className="font-mono text-[11px] text-neutral-400 uppercase tracking-wider">
                  {isAdmin ? 'Admin' : isBusiness ? 'Buyer' : 'Landowner'}
                </span>
              </div>
            )}

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="portal-logout px-3 py-1.5 text-xs font-medium flex items-center gap-2 rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5 text-neutral-400" />
              <span>{loggingOut ? 'Signing out…' : 'Logout'}</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 py-6 sm:px-6 sm:py-10 flex-1 space-y-12">
        {message && (
          <div className={`p-4 rounded-xl border text-xs flex items-center justify-between ${message.type === 'success' ? 'border-white/10 bg-white/[0.04] text-neutral-200' : 'border-red-500/20 bg-red-500/[0.08] text-red-200'}`}>
            <div className="flex items-center gap-3">
              {message.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-neutral-300 shrink-0" /> : <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />}
              <span>{message.text}</span>
            </div>
            <button onClick={() => setMessage(null)} className="text-neutral-400 hover:text-white ml-4">✕</button>
          </div>
        )}

        <section className="portal-welcome pt-2">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-1.5 h-1.5 rounded-full bg-white/70"></span>
            <span className="text-xs text-neutral-400 font-medium tracking-wide">Verified land parcels · Nepal</span>
          </div>
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
            <div className="space-y-3 max-w-3xl">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-normal text-white tracking-tight leading-tight">
                Land you can check <br className="hidden sm:inline" />before you chase it.
              </h1>
              <p className="text-sm sm:text-base text-neutral-400 leading-relaxed max-w-2xl">
                Every live parcel here passed an admin document check — lalpurja, citizenship, naksha, and tax — signed by a named verifier.
              </p>
            </div>
            <div className="shrink-0 bg-[#101412]/80 border border-white/[0.08] rounded-xl p-5 sm:p-6 min-w-[260px]">
              <span className="text-xs text-neutral-400 block mb-1">{heroLabel}</span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-semibold font-mono text-white tracking-tight">{heroCount}</span>
                <span className="text-xs text-neutral-400">parcels</span>
              </div>
              <div className="mt-2 pt-2 border-t border-white/[0.06] text-[11px] text-neutral-400 flex items-center justify-between">
                <span>{user?.name}</span>
                <span className="font-mono text-[10px] uppercase text-neutral-500">{isAdmin ? 'Admin' : isBusiness ? 'Buyer' : 'Landowner'}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4" aria-label="Platform metrics">
          {isFarmer && (
            <>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">Your parcels</span>
                <span className="text-2xl font-mono font-semibold text-white">{userPlantations.length}</span>
              </div>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">Live listings</span>
                <span className="text-2xl font-mono font-semibold text-white">{userLivePlots}</span>
              </div>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">In verification</span>
                <span className="text-2xl font-mono font-semibold text-white">{userPendingPlots}</span>
              </div>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">Total area listed</span>
                <span className="text-2xl font-mono font-semibold text-white">
                  {userPlantations.reduce((s, p) => s + (p.areaHectares || 0), 0).toFixed(1)} <span className="text-xs text-neutral-400">ha</span>
                </span>
              </div>
            </>
          )}
          {isAdmin && (
            <>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">Pending audits</span>
                <span className="text-2xl font-mono font-semibold text-white">{pendingPlantations.length}</span>
              </div>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">Live parcels</span>
                <span className="text-2xl font-mono font-semibold text-white">{adminLiveCount}</span>
              </div>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">Total land listed</span>
                <span className="text-2xl font-mono font-semibold text-white">{adminTotalArea.toFixed(1)} <span className="text-xs text-neutral-400 font-normal">ha</span></span>
              </div>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">All submissions</span>
                <span className="text-2xl font-mono font-semibold text-white">{plantations.length}</span>
              </div>
            </>
          )}
          {isBusiness && (
            <>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">Live parcels</span>
                <span className="text-2xl font-mono font-semibold text-white">{livePlantations.length}</span>
              </div>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">Districts covered</span>
                <span className="text-2xl font-mono font-semibold text-white">{new Set(livePlantations.map((p) => p.locationName)).size}</span>
              </div>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">Total area available</span>
                <span className="text-2xl font-mono font-semibold text-white">
                  {livePlantations.reduce((s, p) => s + (p.areaHectares || 0), 0).toFixed(1)} <span className="text-xs text-neutral-400 font-normal">ha</span>
                </span>
              </div>
              <div className="p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80">
                <span className="text-neutral-400 text-xs block mb-1">With asking price</span>
                <span className="text-2xl font-mono font-semibold text-white">{livePlantations.filter((p) => p.price != null).length}</span>
              </div>
            </>
          )}
        </section>

        {(isBusiness || isAdmin) && (
          <section className="p-4 sm:p-5 rounded-xl border border-white/[0.08] bg-[#101412]/80 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="relative flex-1 min-w-0 sm:min-w-[260px]">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isBusiness ? 'Search parcels by title, location, or land use…' : 'Search pending parcels by title, parcel ID, or owner…'}
                className="w-full pl-9 pr-3 py-2 bg-neutral-900/60 border border-white/10 rounded-lg text-white placeholder-neutral-500 text-xs focus:border-white/30 focus:outline-none transition"
              />
            </div>
          </section>
        )}

        {isAdmin && (
          <section className="space-y-6">
            <div className="border-b border-white/[0.08] pb-3 flex items-baseline justify-between">
              <div>
                <h2 className="text-xl sm:text-2xl font-normal text-white">Parcel verification queue</h2>
                <p className="text-xs text-neutral-400 mt-1">Inspect private records, sign the checklist, then publish approved parcels live</p>
              </div>
              <span className="text-xs font-mono text-neutral-500">{pendingPlantations.length} Pending</span>
            </div>

            <div className="grid grid-cols-1 gap-5">
              {pendingPlantations.map((plot) => (
                <div key={plot.id} className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                    <h3 className="text-base font-semibold text-white">{plot.title}</h3>
                    <span className="text-xs text-neutral-400">
                      Owner: <strong className="text-neutral-200 font-medium">{plot.farmer?.name}</strong>{' '}
                      <span className="text-neutral-500">({plot.farmer?.email})</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
                    <div>
                      <span className="text-neutral-500 text-[10px] uppercase tracking-wider block mb-1">Land parcel ID</span>
                      <span className="text-white font-medium text-xs font-sans">{plot.landParcelId || 'Pending'}</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 text-[10px] uppercase tracking-wider block mb-1">Location</span>
                      <span className="font-sans font-medium text-neutral-300">{plot.locationName}</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 text-[10px] uppercase tracking-wider block mb-1">Coordinates</span>
                      <span className="font-medium text-neutral-300">{plot.latitude.toFixed(4)}°, {plot.longitude.toFixed(4)}°</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 text-[10px] uppercase tracking-wider block mb-1">Area / use</span>
                      <span className="font-medium text-neutral-300">{plot.areaHectares} ha · {plot.landUse || '—'}</span>
                    </div>
                  </div>

                  <div className="p-4 bg-white/[0.02] border border-white/[0.06] rounded-lg space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs text-neutral-300 font-medium">Land verification</div>
                        <div className="text-[11px] text-neutral-500 mt-1">
                          {plot.landVerification
                            ? `${plot.landVerification.district}, ${plot.landVerification.municipality} · Ward ${plot.landVerification.wardNo} · Kitta ${plot.landVerification.kittaNo}${plot.landVerification.sheetNo ? ` · Sheet ${plot.landVerification.sheetNo}` : ''}`
                            : 'No land verification submission'}
                        </div>
                      </div>
                      <span className="text-[11px] uppercase tracking-wide text-neutral-300">{plot.landVerification?.status || 'NOT SUBMITTED'}</span>
                    </div>

                    {plot.landVerification && (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-neutral-400">
                          {([
                            ['Lalpurja', 'lalpurja'],
                            ['Citizenship', 'citizenship'],
                            ['Naksha map', 'naksa'],
                            ['Tax receipt', 'taxReceipt'],
                          ] as const).map(([label, key]) => (
                            <span key={key}>{label}: {plot.landVerification?.documents[key] ? 'uploaded' : 'missing'}</span>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleLoadLandVerification(plot.id)}
                          disabled={loadingLandVerificationId === plot.id}
                          className="btn-download py-2 px-3 text-xs font-medium rounded-lg"
                        >
                          {loadingLandVerificationId === plot.id ? 'Loading private record…' : 'Inspect private record'}
                        </button>

                        {landVerificationDetails[plot.id] && (
                          <div className="space-y-3 border-t border-white/[0.08] pt-3">
                            <div className="text-xs text-neutral-300">
                              Owner citizenship number:{' '}
                              <span className="font-mono text-white">{landVerificationDetails[plot.id].ownerCitizenshipNo}</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {([
                                ['Lalpurja', 'lalpurja'],
                                ['Citizenship', 'citizenship'],
                                ['Naksha map', 'naksa'],
                                ['Tax receipt', 'taxReceipt'],
                              ] as const).map(([label, key]) => (
                                <span key={key} className="inline-flex items-center gap-2 text-xs">
                                  {landVerificationDetails[plot.id].documents[key] ? (
                                    landDocumentUrls[plot.id]?.[key] ? (
                                      <a href={landDocumentUrls[plot.id][key]} target="_blank" rel="noopener noreferrer" className="text-emerald-300 underline underline-offset-2">
                                        Open {label}
                                      </a>
                                    ) : (
                                      <button type="button" onClick={() => handlePrepareLandDocument(plot.id, key)} className="text-neutral-200 underline underline-offset-2">
                                        Create private link: {label}
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-red-300">{label} missing</span>
                                  )}
                                </span>
                              ))}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                              {([
                                ['malpotVerified', 'Malpot record verified'],
                                ['noEncumbranceConfirmed', 'No encumbrance confirmed'],
                                ['napiMapVerified', 'Naksha map verified'],
                                ['taxCleared', 'Land tax cleared'],
                              ] as const).map(([key, label]) => (
                                <label key={key} className="flex items-center gap-2 text-neutral-300">
                                  <input
                                    type="checkbox"
                                    checked={landReviewChecks[plot.id]?.[key] || false}
                                    onChange={(event) =>
                                      setLandReviewChecks((current) => ({
                                        ...current,
                                        [plot.id]: {
                                          ...(current[plot.id] || { malpotVerified: false, noEncumbranceConfirmed: false, napiMapVerified: false, taxCleared: false }),
                                          [key]: event.target.checked,
                                        },
                                      }))
                                    }
                                  />
                                  {label}
                                </label>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleSaveLandReview(plot.id)}
                              disabled={actionLoading || plot.landVerification.status === 'VERIFIED' || !Object.values(landReviewChecks[plot.id] || {}).every(Boolean)}
                              className="btn-enroll py-2 px-3 text-xs font-semibold rounded-lg disabled:opacity-40"
                            >
                              Save land verification approval
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div className="pt-3 border-t border-white/[0.06] flex flex-col gap-3 bg-black/30 rounded-lg p-4">
                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                      <span className="text-neutral-400">
                        Area {plot.measuredAreaHectares ?? plot.areaHectares} ha{plot.boundaryGeoJson ? ' · boundary ✓' : ' · no boundary'}
                      </span>
                      <span className="text-neutral-400">{plot.price != null ? `Asking Rs ${plot.price.toLocaleString()} NPR` : 'Price on request'}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        onClick={() => handleVerifyPlot(plot.id, 'APPROVE')}
                        disabled={actionLoading || plot.landVerification?.status !== 'VERIFIED'}
                        className="btn-enroll py-2 px-3.5 text-xs font-semibold rounded-lg disabled:opacity-40"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Publish listing live</span>
                      </button>
                      <button
                        onClick={() => handleVerifyPlot(plot.id, 'REJECT')}
                        disabled={actionLoading}
                        className="portal-danger px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 rounded-lg"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-neutral-500">Publishing requires approved land documents. The plot must sit in the declared district (checked at submission).</p>
                  </div>
                </div>
              ))}

              {listReady && pendingPlantations.length === 0 && (
                <div className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-12 text-center text-sm">
                  <CheckCircle2 className="w-8 h-8 text-neutral-500 mx-auto mb-3" />
                  <p className="font-normal text-white">Verification queue is clear.</p>
                  <p className="text-xs text-neutral-500 mt-1">New parcel submissions will appear here for review.</p>
                </div>
              )}
            </div>
          </section>
        )}

        {isFarmer && (
          <section className="space-y-6">
            <div className="border-b border-white/[0.08] pb-3">
              <h2 className="text-xl sm:text-2xl font-normal text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" /> Your parcels
              </h2>
              <p className="text-xs text-neutral-400 mt-1">Verification and listing status for everything you have submitted</p>
            </div>

            {userPlantations.length === 0 ? (
              listReady ? (
                <div className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-10 text-center text-sm text-neutral-400">
                  No parcels yet.{' '}
                  <Link href="/farmer" className="text-emerald-300 underline underline-offset-2">List your first parcel</Link>{' '}
                  — documents first, then draw the boundary.
                </div>
              ) : null
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {userPlantations.map((plot) => (
                  <div key={plot.id} className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] pb-3">
                      <h3 className="text-base font-semibold text-white">{plot.title}</h3>
                      <span className="text-[11px] uppercase tracking-wide text-neutral-300">{plot.listingStatus || plot.status}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-neutral-500 block mb-0.5">Parcel</span>
                        <span className="font-mono text-emerald-300">{plot.landParcelId || '—'}</span>
                      </div>
                      <div>
                        <span className="text-neutral-500 block mb-0.5">Documents</span>
                        <span className="font-medium text-neutral-200">{plot.landVerification?.status || 'Not submitted'}</span>
                      </div>
                      <div>
                        <span className="text-neutral-500 block mb-0.5">Location</span>
                        <span className="font-medium text-neutral-200">{plot.locationName}</span>
                      </div>
                      <div>
                        <span className="text-neutral-500 block mb-0.5">Area</span>
                        <span className="font-medium text-neutral-200">{plot.measuredAreaHectares ?? plot.areaHectares} ha</span>
                      </div>
                      <div>
                        <span className="text-neutral-500 block mb-0.5">Land use</span>
                        <span className="font-medium text-neutral-200">{plot.landUse || '—'}</span>
                      </div>
                      <div>
                        <span className="text-neutral-500 block mb-0.5">Asking price</span>
                        <span className="font-medium text-emerald-300">{plot.price != null ? `Rs ${plot.price.toLocaleString()} NPR` : 'On request'}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {isBusiness && (
          <section className="space-y-6">
            <div className="border-b border-white/[0.08] pb-3">
              <h2 className="text-xl sm:text-2xl font-normal text-white">Verified parcels for sale</h2>
              <p className="text-xs text-neutral-400 mt-1">Document-checked by admin before listing. Inquire to open a parcel-bound thread with the owner.</p>
            </div>

            {livePlantations.length === 0 ? (
              listReady ? (
                <div className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-10 text-center text-sm text-neutral-400">
                  No live parcels yet. Check back soon — new verified listings appear here.
                </div>
              ) : null
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {livePlantations.map((plot) => (
                  <div key={plot.id} className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-5 flex flex-col gap-3">
                    <div>
                      <h3 className="font-semibold text-white line-clamp-1">{plot.title}</h3>
                      <p className="text-xs text-neutral-400 line-clamp-1 mt-0.5">{plot.locationName}</p>
                    </div>
                    <div className="text-xs space-y-1.5 text-neutral-300">
                      <div className="flex justify-between"><span className="text-neutral-500">Area</span><span>{plot.measuredAreaHectares ?? plot.areaHectares} ha</span></div>
                      <div className="flex justify-between"><span className="text-neutral-500">Land use</span><span>{plot.landUse || '—'}</span></div>
                      <div className="flex justify-between"><span className="text-neutral-500">Owner</span><span>{plot.farmer?.name || 'Verified owner'}</span></div>
                      <div className="flex justify-between items-center">
                        <span className="text-neutral-500">Documents</span>
                        <span className="inline-flex items-center gap-1 text-emerald-300"><ShieldCheck className="w-3.5 h-3.5" /> Admin-verified</span>
                      </div>
                    </div>
                    <div className="mt-auto pt-3 border-t border-white/[0.06]">
                      <div className="text-lg font-bold text-white mb-2">
                        {plot.price != null ? `Rs ${plot.price.toLocaleString()} NPR` : 'Price on request'}
                      </div>
                      <button
                        onClick={() => handleInquire(plot.id)}
                        disabled={inquiringId === plot.id}
                        className="w-full py-2.5 text-xs font-semibold rounded-lg bg-white text-black hover:bg-neutral-200 transition disabled:opacity-40 flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{inquiringId === plot.id ? 'Opening thread…' : 'Inquire — message owner'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {(isFarmer || isAdmin) && mapPlantations.length > 0 && (
          <section className="space-y-4">
            <div className="border-b border-white/[0.08] pb-3">
              <h2 className="text-lg sm:text-xl font-normal text-white">{isAdmin ? 'Audit map' : 'Your parcel map'}</h2>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-2 overflow-hidden">
              <RealLeafletMapContainer plantations={mapPlantations} />
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
