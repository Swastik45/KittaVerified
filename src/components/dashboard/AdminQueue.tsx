import React, { useState } from 'react';
import { ArrowUpRight, Check, X } from 'lucide-react';
import ParcelPreviewMap from '@/components/map/ParcelPreviewMap';
import { formatBigha, formatRopani, polygonPerimeterMeters } from '@/lib/landUnits';
import type {
  LandDocumentKey,
  LandReviewChecks,
  LandVerificationDetails,
  ParcelPlot,
} from '@/types/parcel';

const DOCUMENT_FIELDS: readonly [LandDocumentKey, string][] = [
  ['lalpurja', 'Lalpurja'],
  ['citizenship', 'Citizenship'],
  ['naksa', 'Naksha map'],
  ['taxReceipt', 'Tax receipt'],
];

const CHECKLIST_FIELDS: readonly [keyof LandReviewChecks, string][] = [
  ['malpotVerified', 'Malpot record verified'],
  ['noEncumbranceConfirmed', 'No encumbrance confirmed'],
  ['napiMapVerified', 'Naksha map verified'],
  ['taxCleared', 'Land tax cleared'],
];

interface AdminQueueProps {
  listings: ParcelPlot[];
  allListings?: ParcelPlot[];
  ready: boolean;
  onRefresh: () => Promise<void>;
  onMessage: (msg: { type: 'success' | 'error'; text: string } | null) => void;
}

export default function AdminQueue({
  listings,
  allListings = [],
  ready,
  onRefresh,
  onMessage,
}: AdminQueueProps) {
  const [actionLoading, setActionLoading] = useState(false);
  const [details, setDetails] = useState<Record<string, LandVerificationDetails>>({});
  const [checks, setChecks] = useState<Record<string, LandReviewChecks>>({});
  const [docUrls, setDocUrls] = useState<Record<string, Record<string, string>>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleLoadVerification = async (listingId: string) => {
    setLoadingId(listingId);
    onMessage(null);
    try {
      const res = await fetch(`/api/listings/${listingId}/land-verification`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load land verification.');
      if (!data.verification) throw new Error('No land verification submission was found.');
      const v = data.verification as LandVerificationDetails;
      setDetails((cur) => ({ ...cur, [listingId]: v }));
      setChecks((cur) => ({
        ...cur,
        [listingId]: {
          malpotVerified: v.malpotVerified,
          noEncumbranceConfirmed: v.noEncumbranceConfirmed,
          napiMapVerified: v.napiMapVerified,
          taxCleared: v.taxCleared,
        },
      }));
    } catch (err: any) {
      onMessage({ type: 'error', text: err?.message || 'Failed to load land verification.' });
    } finally {
      setLoadingId(null);
    }
  };

  const handlePrepareDocument = async (listingId: string, docType: LandDocumentKey) => {
    try {
      const res = await fetch(
        `/api/listings/${listingId}/land-verification/documents/${docType}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not open private document.');
      setDocUrls((cur) => ({
        ...cur,
        [listingId]: { ...cur[listingId], [docType]: data.url },
      }));
    } catch (err: any) {
      onMessage({ type: 'error', text: err?.message || 'Could not open private document.' });
    }
  };

  const handleSaveReview = async (listingId: string) => {
    const plotChecks = checks[listingId];
    if (!plotChecks) return;
    setActionLoading(true);
    onMessage(null);
    try {
      const res = await fetch(`/api/admin/listings/${listingId}/land-verification`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...plotChecks, status: 'VERIFIED' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Land verification review failed.');
      onMessage({ type: 'success', text: data.message });
      await onRefresh();
    } catch (err: any) {
      onMessage({ type: 'error', text: err?.message || 'Land verification review failed.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyPlot = async (listingId: string, action: 'APPROVE' | 'REJECT') => {
    setActionLoading(true);
    onMessage(null);
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onMessage({ type: 'success', text: data.message });
      await onRefresh();
    } catch (err: any) {
      onMessage({ type: 'error', text: err?.message || 'Verification workflow failed.' });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-emerald-300 mb-2">
            Audit docket
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Verification queue
          </h2>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-neutral-500">
          {listings.length} awaiting decision
        </span>
      </div>

      {listings.length === 0 ? (
        ready ? (
          <div className="border-y border-white/[0.12] py-14 space-y-1">
            <p className="text-lg font-bold text-white">Queue clear.</p>
            <p className="text-sm text-neutral-400">
              New parcel submissions will appear here for document review and sign-off.
            </p>
          </div>
        ) : null
      ) : (
        <div className="border-t border-white/[0.14]">
          {listings.map((plot, idx) => (
            <article
              key={plot.id}
              className="py-7 border-b border-white/[0.12] space-y-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex gap-4 min-w-0">
                  <span className="font-mono text-xs text-emerald-300 pt-1 tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-400 mb-1">
                      {plot.landVerification?.status || 'NOT SUBMITTED'} · {plot.landParcelId || 'PENDING ID'}
                    </div>
                    <h3 className="text-xl font-bold text-white tracking-tight">{plot.title}</h3>
                    <p className="text-xs text-neutral-400 mt-1">
                      {plot.owner?.name} ({plot.owner?.email}) · {plot.locationName}
                    </p>
                  </div>
                </div>
                <div className="font-mono text-xs text-neutral-400 tabular-nums text-right">
                  <div className="text-white font-semibold">
                    {plot.measuredAreaHectares ?? plot.areaHectares} ha · {plot.landUse || '—'}
                  </div>
                  <div className="text-neutral-500 mt-0.5">
                    {plot.latitude.toFixed(4)}°, {plot.longitude.toFixed(4)}°
                  </div>
                </div>
              </div>

              {plot.landVerification && (
                <div className="pl-0 lg:pl-8 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/[0.08] py-3">
                    <div className="font-mono text-xs text-neutral-300">
                      {plot.landVerification.district}, {plot.landVerification.municipality} · Ward{' '}
                      {plot.landVerification.wardNo} · Kitta {plot.landVerification.kittaNo}
                      {plot.landVerification.sheetNo ? ` · Sheet ${plot.landVerification.sheetNo}` : ''}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLoadVerification(plot.id)}
                      disabled={loadingId === plot.id}
                      className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-300 hover:text-white inline-flex items-center gap-1 transition-colors disabled:opacity-40"
                    >
                      {loadingId === plot.id ? 'Loading…' : 'Inspect private record'}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    {DOCUMENT_FIELDS.map(([key, label]) => {
                      const present = plot.landVerification?.documents[key];
                      return (
                        <div key={key} className="flex items-center gap-2">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              present ? 'bg-emerald-400' : 'bg-red-400'
                            }`}
                          />
                          <span className="text-neutral-300">{label}</span>
                          <span className="font-mono text-[10px] uppercase text-neutral-500">
                            {present ? 'ok' : 'missing'}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {details[plot.id] && (() => {
                    const deedHa = plot.areaHectares;
                    const drawnHa = plot.measuredAreaHectares ?? plot.areaHectares;
                    const diffPct =
                      deedHa > 0 ? Math.round(((drawnHa - deedHa) / deedHa) * 100) : 0;
                    let parsedPoly: GeoJSON.Polygon | null = null;
                    if (plot.boundaryGeoJson) {
                      try {
                        parsedPoly =
                          typeof plot.boundaryGeoJson === 'string'
                            ? JSON.parse(plot.boundaryGeoJson)
                            : plot.boundaryGeoJson;
                      } catch {
                        parsedPoly = null;
                      }
                    }
                    const perimeterM = polygonPerimeterMeters(parsedPoly);
                    return (
                    <div className="border-l-2 border-emerald-400/70 pl-5 py-4 space-y-5 bg-[#060a08]/80 backdrop-blur-md">
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        <div className="lg:col-span-6 space-y-2">
                          <ParcelPreviewMap plot={plot} nearbyPlots={allListings} />
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 font-mono text-[10px]">
                            <div>
                              <span className="block uppercase text-neutral-500">Deed vs drawn</span>
                              <span
                                className={
                                  Math.abs(diffPct) > 25
                                    ? 'text-red-300 font-semibold'
                                    : Math.abs(diffPct) > 15
                                      ? 'text-amber-300 font-semibold'
                                      : 'text-emerald-300 font-semibold'
                                }
                              >
                                {deedHa} / {drawnHa} ha ({diffPct > 0 ? '+' : ''}
                                {diffPct}%)
                              </span>
                            </div>
                            <div>
                              <span className="block uppercase text-neutral-500">Perimeter</span>
                              <span className="text-neutral-200">
                                {perimeterM != null ? `${perimeterM.toLocaleString()} m` : '—'}
                              </span>
                            </div>
                            <div>
                              <span className="block uppercase text-neutral-500">Hill (est.)</span>
                              <span className="text-neutral-200">{formatRopani(drawnHa)}</span>
                            </div>
                            <div>
                              <span className="block uppercase text-neutral-500">Terai (est.)</span>
                              <span className="text-neutral-200">{formatBigha(drawnHa)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="lg:col-span-6 space-y-4">
                          <div className="font-mono text-xs text-neutral-400">
                            Citizenship No:{' '}
                            <span className="text-white">{details[plot.id].ownerCitizenshipNo}</span>
                          </div>

                          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
                            {DOCUMENT_FIELDS.map(([key, label]) => (
                              <span key={key}>
                                {details[plot.id].documents[key] ? (
                                  docUrls[plot.id]?.[key] ? (
                                    <a
                                      href={docUrls[plot.id][key]}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-emerald-300 underline underline-offset-4"
                                    >
                                      Open {label} <ArrowUpRight className="w-3 h-3" />
                                    </a>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handlePrepareDocument(plot.id, key)}
                                      className="text-neutral-200 hover:text-emerald-300 underline underline-offset-4"
                                    >
                                      Sign URL: {label}
                                    </button>
                                  )
                                ) : (
                                  <span className="text-red-300">{label} missing</span>
                                )}
                              </span>
                            ))}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-2 border-t border-white/[0.08]">
                            {CHECKLIST_FIELDS.map(([key, label]) => (
                              <label
                                key={key}
                                className="flex items-center gap-2.5 text-neutral-200 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  className="accent-emerald-400"
                                  checked={checks[plot.id]?.[key] || false}
                                  onChange={(event) =>
                                    setChecks((cur) => ({
                                      ...cur,
                                      [plot.id]: {
                                        ...(cur[plot.id] || {
                                          malpotVerified: false,
                                          noEncumbranceConfirmed: false,
                                          napiMapVerified: false,
                                          taxCleared: false,
                                        }),
                                        [key]: event.target.checked,
                                      },
                                    }))
                                  }
                                />
                                {label}
                              </label>
                            ))}
                          </div>

                          <p className="text-[11px] text-neutral-500">
                            Compare satellite polygon shape against the uploaded Naksha map. Legal transfer happens at Malpot/Napi.
                          </p>

                          <button
                            type="button"
                            onClick={() => handleSaveReview(plot.id)}
                            disabled={
                              actionLoading ||
                              plot.landVerification.status === 'VERIFIED' ||
                              !Object.values(checks[plot.id] || {}).every(Boolean)
                            }
                            className="bg-emerald-400 text-black font-bold px-4 py-2 text-xs uppercase tracking-[0.12em] hover:bg-emerald-300 transition-colors disabled:opacity-35"
                          >
                            Approve document checklist
                          </button>
                        </div>
                      </div>
                    </div>
                    );
                  })()}
                </div>
              )}

              <div className="pl-0 lg:pl-8 flex flex-wrap items-center justify-between gap-4">
                <div className="font-mono text-xs text-neutral-500">
                  {plot.boundaryGeoJson ? 'Boundary attached' : 'No boundary'} ·{' '}
                  {plot.price != null ? `Rs ${plot.price.toLocaleString()} NPR` : 'Price on request'}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleVerifyPlot(plot.id, 'APPROVE')}
                    disabled={actionLoading || plot.landVerification?.status !== 'VERIFIED'}
                    className="inline-flex items-center gap-1.5 bg-white text-black font-bold px-4 py-2 text-xs uppercase tracking-[0.12em] hover:bg-emerald-300 transition-colors disabled:opacity-30"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Publish live
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerifyPlot(plot.id, 'REJECT')}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 border border-red-400/40 text-red-300 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] hover:bg-red-500/15 transition-colors disabled:opacity-30"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
