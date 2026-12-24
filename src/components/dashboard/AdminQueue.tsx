import React, { useState } from 'react';
import { ArrowUpRight, Check, FileText, RefreshCw, X } from 'lucide-react';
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

function isPdfUrl(url: string): boolean {
  return /\.pdf(\?|$)/i.test(url);
}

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
  const [loadingDoc, setLoadingDoc] = useState<string | null>(null);
  const [naksaErrors, setNaksaErrors] = useState<Record<string, boolean>>({});

  const fetchSignedDocUrl = async (listingId: string, docType: LandDocumentKey) => {
    const res = await fetch(
      `/api/listings/${listingId}/land-verification/documents/${docType}`,
      { cache: 'no-store' }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Could not open ${docType}.`);
    setDocUrls((cur) => ({
      ...cur,
      [listingId]: { ...cur[listingId], [docType]: data.url },
    }));
    if (docType === 'naksa') {
      setNaksaErrors((cur) => ({ ...cur, [listingId]: false }));
    }
    return data.url as string;
  };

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

      // Automatically sign the Naksha map so it previews immediately beside the satellite plot
      if (v.documents.naksa) {
        fetchSignedDocUrl(listingId, 'naksa').catch(() => {
          // Non-fatal: admin can still manually retry from the button
        });
      }
    } catch (err: any) {
      onMessage({ type: 'error', text: err?.message || 'Failed to load land verification.' });
    } finally {
      setLoadingId(null);
    }
  };

  const handlePrepareDocument = async (listingId: string, docType: LandDocumentKey) => {
    const key = `${listingId}:${docType}`;
    setLoadingDoc(key);
    try {
      await fetchSignedDocUrl(listingId, docType);
    } catch (err: any) {
      onMessage({ type: 'error', text: err?.message || 'Could not open private document.' });
    } finally {
      setLoadingDoc(null);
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
      <div className="flex flex-wrap items-end justify-between gap-4 bg-[#060a08]/78 backdrop-blur-md border border-white/[0.12] px-6 py-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-emerald-300 mb-1">
            Audit docket
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Verification queue
          </h2>
        </div>
        <span className="font-mono text-xs uppercase tracking-[0.16em] text-neutral-300">
          {listings.length} awaiting decision
        </span>
      </div>

      {listings.length === 0 ? (
        ready ? (
          <div className="bg-[#060a08]/85 backdrop-blur-md border border-white/[0.12] p-10 space-y-1.5">
            <p className="text-xl font-bold text-white">Queue clear.</p>
            <p className="text-sm text-neutral-300">
              New parcel submissions will appear here for document review and sign-off.
            </p>
          </div>
        ) : null
      ) : (
        <div className="space-y-6">
          {listings.map((plot, idx) => {
            const detail = details[plot.id];
            const naksaUrl = docUrls[plot.id]?.naksa;
            const deedHa = plot.areaHectares;
            const drawnHa = plot.measuredAreaHectares ?? plot.areaHectares;
            const diffPct = deedHa > 0 ? Math.round(((drawnHa - deedHa) / deedHa) * 100) : 0;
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
              <article
                key={plot.id}
                className="bg-[#060a08]/88 backdrop-blur-md border border-white/[0.15] p-6 sm:p-8 space-y-6 shadow-[0_16px_48px_rgba(0,0,0,0.45)]"
              >
                {/* Header row */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.12] pb-5">
                  <div className="flex gap-4 min-w-0">
                    <span className="font-mono text-sm font-bold text-emerald-300 pt-1 tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em]">
                        <span
                          className={`px-2 py-0.5 border ${
                            plot.landVerification?.status === 'VERIFIED'
                              ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                              : 'border-amber-400/40 bg-amber-500/10 text-amber-200'
                          }`}
                        >
                          {plot.landVerification?.status || 'NOT SUBMITTED'}
                        </span>
                        <span className="text-neutral-400">{plot.landParcelId || 'PENDING ID'}</span>
                      </div>
                      <h3 className="text-2xl font-bold text-white tracking-tight">{plot.title}</h3>
                      <p className="text-sm text-neutral-300">
                        {plot.owner?.name} ({plot.owner?.email}) · {plot.locationName}
                      </p>
                    </div>
                  </div>
                  <div className="font-mono text-sm tabular-nums text-right">
                    <div className="text-white font-bold">
                      {drawnHa} ha · {plot.landUse || '—'}
                    </div>
                    <div className="text-xs text-neutral-400 mt-0.5">
                      {plot.latitude.toFixed(4)}°, {plot.longitude.toFixed(4)}°
                    </div>
                  </div>
                </div>

                {/* Cadastral summary + inspect trigger */}
                {plot.landVerification && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-4 bg-white/[0.04] border border-white/[0.1] px-4 py-3.5">
                      <div className="font-mono text-xs sm:text-sm text-neutral-100">
                        {plot.landVerification.district}, {plot.landVerification.municipality} · Ward{' '}
                        {plot.landVerification.wardNo} · Kitta {plot.landVerification.kittaNo}
                        {plot.landVerification.sheetNo ? ` · Sheet ${plot.landVerification.sheetNo}` : ''}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLoadVerification(plot.id)}
                        disabled={loadingId === plot.id}
                        className="inline-flex items-center gap-2 bg-emerald-400 text-black font-bold px-4 py-2 text-xs uppercase tracking-[0.12em] hover:bg-emerald-300 transition-colors disabled:opacity-50"
                      >
                        {loadingId === plot.id ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            Loading…
                          </>
                        ) : (
                          <>
                            {detail ? 'Refresh record' : 'Inspect private record'}
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    </div>

                    {/* 4-doc status pills */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {DOCUMENT_FIELDS.map(([key, label]) => {
                        const present = plot.landVerification?.documents[key];
                        return (
                          <div
                            key={key}
                            className={`flex items-center justify-between px-3 py-2 border text-xs ${
                              present
                                ? 'border-emerald-400/30 bg-emerald-500/[0.08] text-emerald-100'
                                : 'border-red-400/30 bg-red-500/[0.08] text-red-200'
                            }`}
                          >
                            <span className="font-medium">{label}</span>
                            <span className="font-mono text-[10px] uppercase">
                              {present ? 'Uploaded' : 'Missing'}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Expanded Inspection Panel: Side-by-side Satellite + Naksha Preview */}
                    {detail && (
                      <div className="border border-emerald-400/35 bg-black/50 p-5 sm:p-6 space-y-6">
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                          {/* Left: Plotted Satellite Polygon */}
                          <div className="space-y-2">
                            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-300">
                              01 · Submitted satellite boundary
                            </div>
                            <ParcelPreviewMap plot={plot} nearbyPlots={allListings} />
                          </div>

                          {/* Right: Inline Signed Naksha Map Preview */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.16em]">
                              <span className="text-emerald-300">02 · Uploaded Naksha map</span>
                              <div className="flex items-center gap-3">
                                {naksaUrl && (
                                  <a
                                    href={naksaUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-neutral-200 hover:text-emerald-300 inline-flex items-center gap-1"
                                  >
                                    Open full <ArrowUpRight className="w-3 h-3" />
                                  </a>
                                )}
                                {detail.documents.naksa && (
                                  <button
                                    type="button"
                                    onClick={() => handlePrepareDocument(plot.id, 'naksa')}
                                    className="text-neutral-400 hover:text-white inline-flex items-center gap-1"
                                    title="Refresh 60s signed URL"
                                  >
                                    <RefreshCw
                                      className={`w-3 h-3 ${
                                        loadingDoc === `${plot.id}:naksa` ? 'animate-spin' : ''
                                      }`}
                                    />
                                    Reload
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="border border-white/[0.12] bg-[#080b0a] h-[296px] flex items-center justify-center overflow-hidden">
                              {!detail.documents.naksa ? (
                                <div className="text-xs text-red-300">No Naksha map uploaded</div>
                              ) : !naksaUrl ? (
                                <div className="text-xs text-neutral-400 flex items-center gap-2">
                                  <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                                  Signing private Naksha URL…
                                </div>
                              ) : naksaErrors[plot.id] ? (
                                <div className="text-center space-y-2 p-4">
                                  <p className="text-xs text-amber-300">
                                    Signed Naksha preview expired or failed to load.
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => handlePrepareDocument(plot.id, 'naksa')}
                                    className="px-3 py-1.5 border border-emerald-400/50 text-xs font-mono uppercase text-emerald-300 hover:bg-emerald-500/15 transition-colors"
                                  >
                                    Reload fresh link
                                  </button>
                                </div>
                              ) : isPdfUrl(naksaUrl) ? (
                                <iframe
                                  src={naksaUrl}
                                  title={`Naksha map for ${plot.title}`}
                                  className="w-full h-full bg-white"
                                />
                              ) : (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={naksaUrl}
                                  alt={`Naksha map for ${plot.title}`}
                                  className="w-full h-full object-contain bg-[#0c0f0e]"
                                  onError={() =>
                                    setNaksaErrors((cur) => ({ ...cur, [plot.id]: true }))
                                  }
                                />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Quantitative comparison strip */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-white/[0.1] py-3.5 font-mono text-xs">
                          <div>
                            <span className="block text-[10px] uppercase tracking-[0.14em] text-neutral-400 mb-0.5">
                              Deed vs drawn
                            </span>
                            <strong
                              className={
                                Math.abs(diffPct) > 25
                                  ? 'text-red-300'
                                  : Math.abs(diffPct) > 15
                                    ? 'text-amber-300'
                                    : 'text-emerald-300'
                              }
                            >
                              {deedHa} / {drawnHa} ha ({diffPct > 0 ? '+' : ''}
                              {diffPct}%)
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase tracking-[0.14em] text-neutral-400 mb-0.5">
                              Perimeter
                            </span>
                            <strong className="text-white">
                              {perimeterM != null ? `${perimeterM.toLocaleString()} m` : '—'}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase tracking-[0.14em] text-neutral-400 mb-0.5">
                              Hill (est.)
                            </span>
                            <strong className="text-neutral-200">{formatRopani(drawnHa)}</strong>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase tracking-[0.14em] text-neutral-400 mb-0.5">
                              Terai (est.)
                            </span>
                            <strong className="text-neutral-200">{formatBigha(drawnHa)}</strong>
                          </div>
                        </div>

                        {/* Other private documents + checklist */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                          <div className="lg:col-span-5 space-y-3">
                            <div className="text-xs text-neutral-300">
                              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400 block mb-1">
                                Owner citizenship number
                              </span>
                              <span className="font-mono text-sm font-bold text-white">
                                {detail.ownerCitizenshipNo}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-2 pt-1">
                              {DOCUMENT_FIELDS.map(([key, label]) => {
                                const url = docUrls[plot.id]?.[key];
                                const present = detail.documents[key];
                                if (!present) {
                                  return (
                                    <span
                                      key={key}
                                      className="px-3 py-1.5 text-xs border border-red-400/30 text-red-300"
                                    >
                                      {label} missing
                                    </span>
                                  );
                                }
                                return url ? (
                                  <a
                                    key={key}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    Open {label}
                                    <ArrowUpRight className="w-3 h-3" />
                                  </a>
                                ) : (
                                  <button
                                    key={key}
                                    type="button"
                                    onClick={() => handlePrepareDocument(plot.id, key)}
                                    disabled={loadingDoc === `${plot.id}:${key}`}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-white/[0.18] bg-white/[0.05] text-white hover:border-emerald-400 transition-colors"
                                  >
                                    <FileText className="w-3.5 h-3.5 text-neutral-300" />
                                    {loadingDoc === `${plot.id}:${key}` ? 'Signing…' : `Open ${label}`}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="lg:col-span-7 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                              {CHECKLIST_FIELDS.map(([key, label]) => (
                                <label
                                  key={key}
                                  className="flex items-center gap-3 px-3 py-2.5 border border-white/[0.12] bg-white/[0.03] text-neutral-100 cursor-pointer hover:border-emerald-400/50 transition-colors"
                                >
                                  <input
                                    type="checkbox"
                                    className="w-4 h-4 accent-emerald-400 shrink-0"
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
                                  <span>{label}</span>
                                </label>
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => handleSaveReview(plot.id)}
                                disabled={
                                  actionLoading ||
                                  plot.landVerification.status === 'VERIFIED' ||
                                  !Object.values(checks[plot.id] || {}).every(Boolean)
                                }
                                className="bg-emerald-400 text-black font-bold px-5 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-emerald-300 transition-colors disabled:opacity-35"
                              >
                                Approve document checklist
                              </button>
                              <span className="text-[11px] text-neutral-400">
                                Legal transfer happens at Malpot/Napi.
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Decision Footer */}
                <div className="pt-5 border-t border-white/[0.12] flex flex-wrap items-center justify-between gap-4">
                  <div className="font-mono text-xs sm:text-sm text-neutral-300">
                    {plot.boundaryGeoJson ? 'Boundary attached' : 'No boundary'} ·{' '}
                    <span className="text-emerald-300 font-semibold">
                      {plot.price != null ? `Rs ${plot.price.toLocaleString()} NPR` : 'Price on request'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleVerifyPlot(plot.id, 'APPROVE')}
                      disabled={actionLoading || plot.landVerification?.status !== 'VERIFIED'}
                      className="inline-flex items-center gap-2 bg-white text-black font-bold px-5 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-emerald-300 transition-colors disabled:opacity-30"
                    >
                      <Check className="w-4 h-4" />
                      Publish live
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyPlot(plot.id, 'REJECT')}
                      disabled={actionLoading}
                      className="inline-flex items-center gap-2 border border-red-400/50 bg-red-500/10 text-red-200 px-5 py-2.5 font-mono text-xs uppercase tracking-[0.12em] hover:bg-red-500/20 transition-colors disabled:opacity-30"
                    >
                      <X className="w-4 h-4" />
                      Reject
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
