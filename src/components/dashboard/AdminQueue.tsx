import React, { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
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
  ready: boolean;
  onRefresh: () => Promise<void>;
  onMessage: (msg: { type: 'success' | 'error'; text: string } | null) => void;
}

export default function AdminQueue({
  listings,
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
    <section className="space-y-5">
      <div className="border-b border-white/[0.08] pb-3 flex items-baseline justify-between">
        <div>
          <h2 className="text-xl font-medium text-white">Parcel verification queue</h2>
          <p className="text-xs text-neutral-400 mt-1">
            Inspect private records, sign the checklist, then publish approved parcels live
          </p>
        </div>
        <span className="text-xs font-mono text-neutral-500">{listings.length} pending</span>
      </div>

      <div className="grid grid-cols-1 gap-5">
        {listings.map((plot) => (
          <div
            key={plot.id}
            className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
              <h3 className="text-base font-semibold text-white">{plot.title}</h3>
              <span className="text-xs text-neutral-400">
                Owner: <strong className="text-neutral-200 font-medium">{plot.owner?.name}</strong>{' '}
                <span className="text-neutral-500">({plot.owner?.email})</span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-neutral-500 text-[10px] uppercase tracking-wider block mb-1">
                  Land parcel ID
                </span>
                <span className="text-white font-medium">{plot.landParcelId || 'Pending'}</span>
              </div>
              <div>
                <span className="text-neutral-500 text-[10px] uppercase tracking-wider block mb-1">
                  Location
                </span>
                <span className="text-neutral-300">{plot.locationName}</span>
              </div>
              <div>
                <span className="text-neutral-500 text-[10px] uppercase tracking-wider block mb-1">
                  Coordinates
                </span>
                <span className="font-mono text-neutral-300">
                  {plot.latitude.toFixed(4)}°, {plot.longitude.toFixed(4)}°
                </span>
              </div>
              <div>
                <span className="text-neutral-500 text-[10px] uppercase tracking-wider block mb-1">
                  Area / use
                </span>
                <span className="text-neutral-300">
                  {plot.measuredAreaHectares ?? plot.areaHectares} ha · {plot.landUse || '—'}
                </span>
              </div>
            </div>

            <div className="p-4 bg-white/[0.02] border border-white/[0.06] rounded-lg space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-neutral-300 font-medium">Land verification</div>
                  <div className="text-[11px] text-neutral-500 mt-0.5">
                    {plot.landVerification
                      ? `${plot.landVerification.district}, ${plot.landVerification.municipality} · Ward ${plot.landVerification.wardNo} · Kitta ${plot.landVerification.kittaNo}${plot.landVerification.sheetNo ? ` · Sheet ${plot.landVerification.sheetNo}` : ''}`
                      : 'No land verification submission'}
                  </div>
                </div>
                <span className="text-[11px] font-mono uppercase tracking-wide text-neutral-300">
                  {plot.landVerification?.status || 'NOT SUBMITTED'}
                </span>
              </div>

              {plot.landVerification && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-neutral-400">
                    {DOCUMENT_FIELDS.map(([key, label]) => (
                      <span key={key}>
                        {label}: {plot.landVerification?.documents[key] ? 'uploaded' : 'missing'}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLoadVerification(plot.id)}
                    disabled={loadingId === plot.id}
                    className="px-3 py-2 rounded-lg border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-neutral-200 transition disabled:opacity-50"
                  >
                    {loadingId === plot.id ? 'Loading private record…' : 'Inspect private record'}
                  </button>

                  {details[plot.id] && (
                    <div className="space-y-3 border-t border-white/[0.08] pt-3">
                      <div className="text-xs text-neutral-300">
                        Owner citizenship number:{' '}
                        <span className="font-mono text-white">
                          {details[plot.id].ownerCitizenshipNo}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        {DOCUMENT_FIELDS.map(([key, label]) => (
                          <span key={key} className="inline-flex items-center gap-2 text-xs">
                            {details[plot.id].documents[key] ? (
                              docUrls[plot.id]?.[key] ? (
                                <a
                                  href={docUrls[plot.id][key]}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-emerald-300 underline underline-offset-2"
                                >
                                  Open {label}
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handlePrepareDocument(plot.id, key)}
                                  className="text-neutral-200 underline underline-offset-2"
                                >
                                  Create link: {label}
                                </button>
                              )
                            ) : (
                              <span className="text-red-300">{label} missing</span>
                            )}
                          </span>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {CHECKLIST_FIELDS.map(([key, label]) => (
                          <label key={key} className="flex items-center gap-2 text-neutral-300">
                            <input
                              type="checkbox"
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
                      <button
                        type="button"
                        onClick={() => handleSaveReview(plot.id)}
                        disabled={
                          actionLoading ||
                          plot.landVerification.status === 'VERIFIED' ||
                          !Object.values(checks[plot.id] || {}).every(Boolean)
                        }
                        className="px-3.5 py-2 rounded-lg bg-emerald-500 text-black text-xs font-semibold hover:bg-emerald-400 transition disabled:opacity-40"
                      >
                        Save verification approval
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-mono text-neutral-400">
                {plot.boundaryGeoJson ? 'Boundary attached' : 'No boundary'} ·{' '}
                {plot.price != null ? `Rs ${plot.price.toLocaleString()} NPR` : 'Price on request'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleVerifyPlot(plot.id, 'APPROVE')}
                  disabled={actionLoading || plot.landVerification?.status !== 'VERIFIED'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition disabled:opacity-40"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Publish live
                </button>
                <button
                  type="button"
                  onClick={() => handleVerifyPlot(plot.id, 'REJECT')}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-500/30 bg-red-500/10 text-red-300 text-xs font-medium hover:bg-red-500/20 transition disabled:opacity-40"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject
                </button>
              </div>
            </div>
          </div>
        ))}

        {ready && listings.length === 0 && (
          <div className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-12 text-center text-sm">
            <CheckCircle2 className="w-7 h-7 text-neutral-500 mx-auto mb-3" />
            <p className="text-white font-medium">Verification queue is clear.</p>
            <p className="text-xs text-neutral-500 mt-1">
              New parcel submissions will appear here for review.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
