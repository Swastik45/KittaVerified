'use client';

import React, { useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  MapPin,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import PublicHeader from '@/components/layout/PublicHeader';
import { KittaLogoMark } from '@/components/ui/KittaLogo';
import ParcelPreviewMap from '@/components/map/ParcelPreviewMap';
import Toast from '@/components/ui/Toast';
import {
  isAdminRole,
  isBuyerRole,
  isOwnerRole,
  readSessionCache,
  SESSION_USER_CACHE_KEY,
} from '@/hooks/useSession';
import { formatBigha, formatRopani } from '@/lib/landUnits';
import type { ParcelPlot, UserProfile } from '@/types/parcel';

type PublicParcelDetail = {
  id: string;
  title: string;
  description: string;
  locationName: string;
  latitude: number;
  longitude: number;
  areaHectares: number;
  measuredAreaHectares: number | null;
  landUse: string | null;
  price: number | null;
  boundaryGeoJson: string | null;
  createdAt: string;
  verification: {
    district: string;
    municipality: string;
    malpotVerified: boolean;
    noEncumbranceConfirmed: boolean;
    napiMapVerified: boolean;
    taxCleared: boolean;
    verifiedAt: string | null;
    reviewerName: string | null;
  } | null;
};

export default function PublicParcelCertificatePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;
  const [parcel, setParcel] = useState<PublicParcelDetail | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [inquiring, setInquiring] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useLayoutEffect(() => {
    const cached = readSessionCache<UserProfile>(SESSION_USER_CACHE_KEY);
    if (cached) setUser(cached);
  }, []);

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user) setUser(data.user as UserProfile);
        else setUser(null);
      })
      .catch(() => undefined);
  }, []);

  const handleInquire = async () => {
    if (!parcel) return;
    setInquiring(true);
    try {
      const res = await fetch(`/api/listings/${parcel.id}/threads`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start inquiry.');
      router.push(`/inbox/${data.threadId}`);
    } catch (err: any) {
      setToast({ type: 'error', text: err?.message || 'Could not start inquiry.' });
      setInquiring(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    fetch(`/api/parcels/${id}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Verified parcel not found.'))))
      .then((data) => setParcel(data.parcel as PublicParcelDetail))
      .catch((err) => setError(err?.message || 'Could not load parcel certificate.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setToast({ type: 'success', text: 'Certificate link copied to clipboard.' });
    } catch {
      setToast({ type: 'error', text: 'Could not copy link.' });
    }
  };

  const area = parcel ? (parcel.measuredAreaHectares ?? parcel.areaHectares) : 0;
  const sqm = area * 10_000;
  const sqft = sqm * 10.7639;
  const aana = sqm / (508.737 / 16);
  const kattha = sqm / (6772.63 / 20);
  const pricePerAana = parcel?.price != null && aana > 0 ? Math.round(parcel.price / aana) : null;
  const pricePerKattha = parcel?.price != null && kattha > 0 ? Math.round(parcel.price / kattha) : null;

  const previewPlot: ParcelPlot | null = parcel
    ? {
        id: parcel.id,
        title: parcel.title,
        description: parcel.description,
        locationName: parcel.locationName,
        latitude: parcel.latitude,
        longitude: parcel.longitude,
        areaHectares: parcel.areaHectares,
        measuredAreaHectares: parcel.measuredAreaHectares,
        landUse: parcel.landUse,
        price: parcel.price,
        status: 'VERIFIED',
        listingStatus: 'LIVE',
        boundaryGeoJson: parcel.boundaryGeoJson,
      }
    : null;

  const checks = [
    { label: 'Malpot title chain verified', ok: Boolean(parcel?.verification?.malpotVerified) },
    { label: 'No encumbrance confirmed', ok: Boolean(parcel?.verification?.noEncumbranceConfirmed) },
    { label: 'Napi / Naksha map reviewed', ok: Boolean(parcel?.verification?.napiMapVerified) },
    { label: 'Tax clearance confirmed', ok: Boolean(parcel?.verification?.taxCleared) },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-white font-sans relative overflow-x-clip">
      <Toast message={toast} onDismiss={() => setToast(null)} />
      <div className="relative z-10 flex flex-col flex-1">
        <div className="print:hidden">
          <PublicHeader />
        </div>

        <main className="max-w-[1160px] w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 flex-1 space-y-6">
          <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/parcels"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-300 hover:text-emerald-300 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to marketplace</span>
            </Link>

            {parcel && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 border border-white/[0.15] bg-[#080b0a]/85 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-200 hover:border-emerald-400/60 hover:text-white transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy link</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 border border-white/[0.15] bg-[#080b0a]/85 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-200 hover:border-emerald-400/60 hover:text-white transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="border border-white/[0.12] bg-[#060a08]/85 p-12 text-center font-mono text-xs uppercase tracking-[0.18em] text-neutral-400">
              Loading verification certificate…
            </div>
          ) : error || !parcel ? (
            <div className="border border-white/[0.12] bg-[#060a08]/85 p-12 text-center space-y-4">
              <p className="text-sm text-neutral-300">{error || 'Parcel certificate unavailable.'}</p>
              <Link
                href="/parcels"
                className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-300 hover:text-white"
              >
                Browse live parcels <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <article className="border border-white/[0.14] bg-[#060a08]/92 backdrop-blur-md">
              {/* Certificate Header */}
              <div className="p-6 sm:p-8 border-b border-white/[0.12] flex flex-col md:flex-row md:items-start justify-between gap-6">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300">
                    <KittaLogoMark size={18} className="text-white shrink-0" />
                    <span>KittaVerified · Public Verification Certificate</span>
                  </div>
                  <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                    {parcel.title}
                  </h1>
                  <p className="flex items-center gap-1.5 text-sm text-neutral-300">
                    <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {parcel.verification
                        ? `${parcel.verification.municipality}, ${parcel.verification.district}`
                        : parcel.locationName}
                    </span>
                  </p>
                </div>

                <div className="md:text-right space-y-1 shrink-0">
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-500">
                    Asking price
                  </div>
                  <div className="font-mono text-2xl sm:text-3xl font-extrabold text-emerald-300 tabular-nums">
                    {parcel.price != null ? `Rs ${parcel.price.toLocaleString()}` : 'On request'}
                  </div>
                  {pricePerAana != null && (
                    <div className="font-mono text-[11px] text-neutral-400 tabular-nums">
                      ≈ Rs {pricePerAana.toLocaleString()} / aana
                      {pricePerKattha != null ? ` · Rs ${pricePerKattha.toLocaleString()} / kattha` : ''}
                    </div>
                  )}
                </div>
              </div>

              {/* Satellite Preview + Verification Checklist */}
              <div className="grid grid-cols-1 lg:grid-cols-5 border-b border-white/[0.12]">
                <div className="lg:col-span-3 p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-white/[0.1] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-400">
                      Owner-declared boundary preview
                    </span>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${parcel.latitude},${parcel.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-300 hover:text-white"
                    >
                      {parcel.latitude.toFixed(4)}°, {parcel.longitude.toFixed(4)}°
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  {previewPlot && <ParcelPreviewMap plot={previewPlot} />}
                </div>

                <div className="lg:col-span-2 p-5 sm:p-6 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-emerald-300">
                      Admin verification checklist
                    </h2>
                    <ul className="space-y-3">
                      {checks.map((c) => (
                        <li key={c.label} className="flex items-start gap-2.5 text-sm">
                          {c.ok ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-neutral-600 shrink-0 mt-0.5" />
                          )}
                          <span className={c.ok ? 'text-white' : 'text-neutral-500'}>{c.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="border-t border-white/[0.1] pt-4 space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-500">
                        Verified by
                      </span>
                      <span className="text-neutral-200 font-medium">
                        {parcel.verification?.reviewerName || 'KittaVerified Admin'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-500">
                        Verified on
                      </span>
                      <span className="font-mono text-neutral-200 tabular-nums">
                        {parcel.verification?.verifiedAt
                          ? new Date(parcel.verification.verifiedAt).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'Recorded'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-500">
                        Certificate ID
                      </span>
                      <span className="font-mono text-neutral-300">
                        KV-{parcel.id.slice(-8).toUpperCase()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Unit Conversions & Description */}
              <div className="p-6 sm:p-8 space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  {[
                    ['Metric', `${area.toFixed(3)} ha`],
                    ['Hill (R-A-P-D)', formatRopani(area)],
                    ['Terai (B-K-D)', formatBigha(area)],
                    ['Square metres', `${Math.round(sqm).toLocaleString()} m²`],
                    ['Square feet', `${Math.round(sqft).toLocaleString()} ft²`],
                  ].map(([label, val]) => (
                    <div key={label} className="border border-white/[0.1] bg-white/[0.02] p-3.5">
                      <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-neutral-500">
                        {label}
                      </div>
                      <div className="font-mono text-sm font-bold text-white mt-1 tabular-nums">
                        {val}
                      </div>
                    </div>
                  ))}
                </div>

                {parcel.description && (
                  <p className="text-sm text-neutral-300 leading-relaxed max-w-3xl">
                    {parcel.description}
                  </p>
                )}

                <div className="print:hidden pt-4 border-t border-white/[0.1] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-[11px] text-neutral-400 leading-relaxed max-w-xl">
                    Private seller documents (Lalpurja, citizenship, tax receipt) are never published on public links. Verification is not a legal title guarantee — final deed transfer takes place at Malpot.
                  </p>
                  {user && isBuyerRole(user.role) ? (
                    <button
                      type="button"
                      onClick={handleInquire}
                      disabled={inquiring}
                      className="inline-flex items-center justify-center gap-2 bg-emerald-400 text-black font-bold text-sm px-6 py-3 hover:bg-emerald-300 transition-colors disabled:opacity-60 shrink-0"
                    >
                      {inquiring ? 'Opening record…' : 'Inquire inside record'} <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : user && isAdminRole(user.role) ? (
                    <Link
                      href="/map"
                      className="inline-flex items-center justify-center gap-2 bg-emerald-400 text-black font-bold text-sm px-6 py-3 hover:bg-emerald-300 transition-colors shrink-0"
                    >
                      Open Audit Map <ArrowRight className="w-4 h-4" />
                    </Link>
                  ) : user && isOwnerRole(user.role) ? (
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center justify-center gap-2 bg-emerald-400 text-black font-bold text-sm px-6 py-3 hover:bg-emerald-300 transition-colors shrink-0"
                    >
                      Manage in dashboard <ArrowRight className="w-4 h-4" />
                    </Link>
                  ) : (
                    <Link
                      href="/login"
                      className="inline-flex items-center justify-center gap-2 bg-emerald-400 text-black font-bold text-sm px-6 py-3 hover:bg-emerald-300 transition-colors shrink-0"
                    >
                      Sign in to inquire <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}
                </div>
              </div>
            </article>
          )}
        </main>
      </div>
    </div>
  );
}
