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

const REJECTION_PRESETS = [
  'Boundary does not match uploaded Naksha map',
  'Lalpurja or citizenship scan is blurry / unreadable',
  'Tax receipt is outdated or missing current fiscal year',
  'Declared district/kitta does not match Malpot record',
  'Encumbrance / ownership dispute found',
];

function docStreamUrl(listingId: string, docType: LandDocumentKey): string {
  return `/api/listings/${listingId}/land-verification/documents/${docType}?stream=1`;
}

interface AdminQueueProps {
  listings: ParcelPlot[];
  allListings?: ParcelPlot[];
  mode?: 'PENDING' | 'VERIFIED' | 'REJECTED';
  ready: boolean;
  onRefresh: () => Promise<void>;
  onMessage: (msg: { type: 'success' | 'error'; text: string } | null) => void;
}

export default function AdminQueue({
  listings,
  allListings = [],
  mode = 'PENDING',
  ready,
  onRefresh,
  onMessage,
}: AdminQueueProps) {
  const [actionLoading, setActionLoading] = useState(false);
  const [details, setDetails] = useState<Record<string, LandVerificationDetails>>({});
  const [checks, setChecks] = useState<Record<string, LandReviewChecks>>({});
  const [docMimes, setDocMimes] = useState<Record<string, Record<string, string>>>({});
  const [docNonce, setDocNonce] = useState<Record<string, number>>({});
  const [naksaErrors, setNaksaErrors] = useState<Record<string, boolean>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const handleLoadVerification = async (listingId: string) => {
    setLoadingId(listingId);
    onMessage(null);
    try {
      const [verRes, naksaMetaRes] = await Promise.all([
        fetch(`/api/listings/${listingId}/land-verification`, { cache: 'no-store' }),
        fetch(`/api/listings/${listingId}/land-verification/documents/naksa`, { cache: 'no-store' }).catch(
          () => null
        ),
      ]);
      const data = await verRes.json();
      if (!verRes.ok) throw new Error(data.error || 'Failed to load land verification.');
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
      setNaksaErrors((cur) => ({ ...cur, [listingId]: false }));
      setDocNonce((cur) => ({ ...cur, [listingId]: Date.now() }));

      if (naksaMetaRes && naksaMetaRes.ok) {
        const meta = await naksaMetaRes.json();
        if (meta?.mimeType) {
          setDocMimes((cur) => ({
            ...cur,
            [listingId]: { ...cur[listingId], naksa: meta.mimeType },
          }));
        }
      }
    } catch (err: any) {
      onMessage({ type: 'error', text: err?.message || 'Failed to load land verification.' });
    } finally {
      setLoadingId(null);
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

  const handleApprovePlot = async (listingId: string) => {
    setActionLoading(true);
    onMessage(null);
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, action: 'APPROVE' }),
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

  const handleConfirmReject = async (listingId: string) => {
    const reason = rejectReason.trim();
    if (!reason) {
      onMessage({ type: 'error', text: 'Please enter a rejection reason for the landowner.' });
      return;
    }
    setActionLoading(true);
    onMessage(null);
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, action: 'REJECT', rejectionReason: reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onMessage({ type: 'success', text: 'Parcel rejected and reason sent to owner.' });
      setRejectingId(null);
      setRejectReason('');
      await onRefresh();
    } catch (err: any) {
      onMessage({ type: 'error', text: err?.message || 'Rejection failed.' });
    } finally {
      setActionLoading(false);
    }
  };

  const sectionTitle =
    mode === 'VERIFIED'
      ? 'Live verified parcels'
      : mode === 'REJECTED'
        ? 'Rejected submissions'
        : 'Verification queue';

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm px-6 py-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a] mb-1">
            Audit docket
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0e2418] dark:text-[#f5f0e6]">
            {sectionTitle}
          </h2>
        </div>
        <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#0e2418]/70 dark:text-[#d5cec0]">
          {listings.length} record{listings.length === 1 ? '' : 's'}
        </span>
      </div>

      {listings.length === 0 ? (
        ready ? (
          <div className="bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm p-10 space-y-1.5">
            <p className="text-xl font-bold text-[#0e2418] dark:text-[#f5f0e6]">
              {mode === 'PENDING' ? 'Queue clear.' : 'No parcels in this view.'}
            </p>
            <p className="text-sm text-[#0e2418]/75 dark:text-[#d5cec0]">
              {mode === 'PENDING'
                ? 'New parcel submissions will appear here for document review and sign-off.'
                : 'Switch tabs above to inspect other parcel records.'}
            </p>
          </div>
        ) : null
      ) : (
        <div className="space-y-6">
          {listings.map((plot, idx) => {
            const detail = details[plot.id];
            const naksaStreamUrl = `${docStreamUrl(plot.id, 'naksa')}&v=${docNonce[plot.id] || 0}`;
            const naksaIsPdf = docMimes[plot.id]?.naksa === 'application/pdf';
            const deedHa = plot.areaHectares;
            const drawnHa = plot.measuredAreaHectares ?? plot.areaHectares;
            const diffPct = deedHa > 0 ? Math.round(((drawnHa - deedHa) / deedHa) * 100) : 0;
            const rejectionText = plot.rejectionReason || plot.landVerification?.rejectionReason;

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
                className="bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm p-6 sm:p-8 space-y-6"
              >
                {/* Header row */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#0e2418]/15 dark:border-[#f5f0e6]/15 pb-5">
                  <div className="flex gap-4 min-w-0">
                    <span className="font-mono text-sm font-bold text-[#a83228] dark:text-[#e6b35a] pt-1 tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em]">
                        <span
                          className={`px-2 py-0.5 border rounded-sm font-bold ${
                            plot.status === 'VERIFIED'
                              ? 'border-emerald-600/40 dark:border-emerald-400/50 bg-emerald-600/10 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                              : plot.status === 'REJECTED'
                                ? 'border-[#a83228]/50 dark:border-red-400/50 bg-[#a83228]/10 dark:bg-red-500/15 text-[#a83228] dark:text-red-200'
                                : 'border-amber-600/45 dark:border-amber-400/40 bg-amber-500/15 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200'
                          }`}
                        >
                          {plot.listingStatus || plot.status}
                        </span>
                        <span className="text-[#0e2418]/65 dark:text-[#b8b09f]">{plot.landParcelId || 'PENDING ID'}</span>
                      </div>
                      <h3 className="text-2xl font-bold text-[#0e2418] dark:text-[#f5f0e6] tracking-tight">{plot.title}</h3>
                      <p className="text-sm text-[#0e2418]/75 dark:text-[#d5cec0]">
                        {plot.owner?.name} ({plot.owner?.email}) · {plot.locationName}
                      </p>
                    </div>
                  </div>
                  <div className="font-mono text-sm tabular-nums text-right">
                    <div className="text-[#0e2418] dark:text-[#f5f0e6] font-bold">
                      {drawnHa} ha · {plot.landUse || '—'}
                    </div>
                    <div className="text-xs text-[#0e2418]/65 dark:text-[#b8b09f] mt-0.5">
                      {plot.latitude.toFixed(4)}°, {plot.longitude.toFixed(4)}°
                    </div>
                  </div>
                </div>

                {/* Show recorded rejection reason on rejected parcels */}
                {plot.status === 'REJECTED' && rejectionText && (
                  <div className="border-l-2 border-[#a83228] dark:border-red-400 bg-[#a83228]/10 px-4 py-3 text-sm text-[#a83228] dark:text-red-100">
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.16em] mb-1">
                      Rejection reason
                    </span>
                    {rejectionText}
                  </div>
                )}

                {/* Cadastral summary + inspect trigger */}
                {plot.landVerification && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-4 bg-[#f4efe4]/70 dark:bg-[#08130e] border border-[#0e2418]/15 dark:border-[#f5f0e6]/15 rounded-sm px-4 py-3.5">
                      <div className="font-mono text-xs sm:text-sm text-[#0e2418] dark:text-[#f5f0e6]">
                        {plot.landVerification.district}, {plot.landVerification.municipality} · Ward{' '}
                        {plot.landVerification.wardNo} · Kitta {plot.landVerification.kittaNo}
                        {plot.landVerification.sheetNo ? ` · Sheet ${plot.landVerification.sheetNo}` : ''}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLoadVerification(plot.id)}
                        disabled={loadingId === plot.id}
                        className="inline-flex items-center gap-2 rounded-sm bg-[#0e2418] dark:bg-[#e6b35a] text-[#f4efe4] dark:text-[#08130e] font-bold px-4 py-2 text-xs uppercase tracking-[0.12em] hover:bg-[#193d29] dark:hover:bg-[#f5f0e6] transition-colors disabled:opacity-50"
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
                            className={`flex items-center justify-between px-3 py-2 border rounded-sm text-xs ${
                              present
                                ? 'border-emerald-600/35 dark:border-emerald-400/30 bg-emerald-600/10 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
                                : 'border-[#a83228]/35 dark:border-red-400/30 bg-[#a83228]/10 dark:bg-red-500/10 text-[#a83228] dark:text-red-200'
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

                    {/* Expanded Inspection Panel: Side-by-side Satellite + Streamed Naksha Preview */}
                    {detail && (
                      <div className="border border-emerald-400/35 bg-black/50 p-5 sm:p-6 space-y-6">
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                          <div className="space-y-2">
                            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-300">
                              01 · Submitted satellite boundary
                            </div>
                            <ParcelPreviewMap plot={plot} nearbyPlots={allListings} />
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.16em]">
                              <span className="text-emerald-300">02 · Uploaded Naksha map</span>
                              <div className="flex items-center gap-3">
                                {detail.documents.naksa && (
                                  <>
                                    <a
                                      href={naksaStreamUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-neutral-200 hover:text-emerald-300 inline-flex items-center gap-1"
                                    >
                                      Open full <ArrowUpRight className="w-3 h-3" />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setNaksaErrors((cur) => ({ ...cur, [plot.id]: false }));
                                        setDocNonce((cur) => ({ ...cur, [plot.id]: Date.now() }));
                                      }}
                                      className="text-neutral-400 hover:text-white inline-flex items-center gap-1"
                                    >
                                      <RefreshCw className="w-3 h-3" />
                                      Reload
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="border border-white/[0.12] bg-[#080b0a] h-[296px] flex items-center justify-center overflow-hidden">
                              {!detail.documents.naksa ? (
                                <div className="text-xs text-red-300">No Naksha map uploaded</div>
                              ) : naksaErrors[plot.id] ? (
                                <div className="text-center space-y-2 p-4">
                                  <p className="text-xs text-amber-300">
                                    Could not load Naksha preview.
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setNaksaErrors((cur) => ({ ...cur, [plot.id]: false }));
                                      setDocNonce((cur) => ({ ...cur, [plot.id]: Date.now() }));
                                    }}
                                    className="px-3 py-1.5 border border-emerald-400/50 text-xs font-mono uppercase text-emerald-300 hover:bg-emerald-500/15 transition-colors"
                                  >
                                    Retry preview
                                  </button>
                                </div>
                              ) : naksaIsPdf ? (
                                <iframe
                                  key={naksaStreamUrl}
                                  src={naksaStreamUrl}
                                  title={`Naksha map for ${plot.title}`}
                                  className="w-full h-full bg-white"
                                />
                              ) : (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  key={naksaStreamUrl}
                                  src={naksaStreamUrl}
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

                        {/* Private documents + checklist */}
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
                              {DOCUMENT_FIELDS.map(([key, label]) =>
                                detail.documents[key] ? (
                                  <a
                                    key={key}
                                    href={docStreamUrl(plot.id, key)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    Open {label}
                                    <ArrowUpRight className="w-3 h-3" />
                                  </a>
                                ) : (
                                  <span
                                    key={key}
                                    className="px-3 py-1.5 text-xs border border-red-400/30 text-red-300"
                                  >
                                    {label} missing
                                  </span>
                                )
                              )}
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
                                    disabled={mode !== 'PENDING'}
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

                            {mode === 'PENDING' && (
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
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Decision Footer (Pending tab only) */}
                {mode === 'PENDING' && (
                  <div className="pt-5 border-t border-white/[0.12] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="font-mono text-xs sm:text-sm text-neutral-300">
                        {plot.boundaryGeoJson ? 'Boundary attached' : 'No boundary'} ·{' '}
                        <span className="text-emerald-300 font-semibold">
                          {plot.price != null ? `Rs ${plot.price.toLocaleString()} NPR` : 'Price on request'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleApprovePlot(plot.id)}
                          disabled={actionLoading || plot.landVerification?.status !== 'VERIFIED'}
                          className="inline-flex items-center gap-2 bg-white text-black font-bold px-5 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-emerald-300 transition-colors disabled:opacity-30"
                        >
                          <Check className="w-4 h-4" />
                          Publish live
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (rejectingId === plot.id) {
                              setRejectingId(null);
                              setRejectReason('');
                            } else {
                              setRejectingId(plot.id);
                              setRejectReason('');
                            }
                          }}
                          disabled={actionLoading}
                          className="inline-flex items-center gap-2 border border-red-400/50 bg-red-500/10 text-red-200 px-5 py-2.5 font-mono text-xs uppercase tracking-[0.12em] hover:bg-red-500/20 transition-colors disabled:opacity-30"
                        >
                          <X className="w-4 h-4" />
                          Reject
                        </button>
                      </div>
                    </div>

                    {/* Inline required rejection reason drawer */}
                    {rejectingId === plot.id && (
                      <div className="border border-red-400/40 bg-red-950/30 p-5 space-y-4">
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-red-300 mb-2">
                            Required rejection reason (visible to owner)
                          </div>
                          <div className="flex flex-wrap gap-2 mb-3">
                            {REJECTION_PRESETS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setRejectReason(preset)}
                                className="px-2.5 py-1 text-[11px] border border-white/[0.15] bg-black/40 text-neutral-200 hover:border-red-300 hover:text-white transition-colors"
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                          <textarea
                            rows={2}
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Explain exactly what the landowner needs to fix…"
                            className="w-full bg-black/60 border border-white/[0.2] p-3 text-sm text-white placeholder:text-neutral-500 focus:border-red-400 focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleConfirmReject(plot.id)}
                            disabled={actionLoading || !rejectReason.trim()}
                            className="bg-red-500 text-white font-bold px-5 py-2 text-xs uppercase tracking-[0.12em] hover:bg-red-400 transition-colors disabled:opacity-40"
                          >
                            Confirm rejection
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(null);
                              setRejectReason('');
                            }}
                            className="font-mono text-xs uppercase tracking-[0.12em] text-neutral-400 hover:text-white"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
