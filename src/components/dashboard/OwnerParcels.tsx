import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, Copy, Plus } from 'lucide-react';
import { formatBigha, formatRopani } from '@/lib/landUnits';
import type { ParcelPlot } from '@/types/parcel';

interface OwnerParcelsProps {
  listings: ParcelPlot[];
  ready: boolean;
}

function statusDot(plot: ParcelPlot): string {
  if (plot.listingStatus === 'LIVE') return 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]';
  if (plot.status === 'REJECTED') return 'bg-red-400';
  return 'bg-amber-300';
}

export default function OwnerParcels({ listings, ready }: OwnerParcelsProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string) => {
    navigator.clipboard?.writeText(id).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    });
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 bg-[#060a08]/78 backdrop-blur-md border border-white/[0.12] px-6 py-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-emerald-300 mb-1">
            Registry ledger
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Your parcels
          </h2>
        </div>
        <Link
          href="/list-parcel"
          className="inline-flex items-center gap-2 bg-emerald-400 text-black font-bold px-5 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-emerald-300 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          New parcel filing
        </Link>
      </div>

      {listings.length === 0 ? (
        ready ? (
          <div className="bg-[#060a08]/85 backdrop-blur-md border border-white/[0.12] p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <p className="text-lg font-bold text-white">No filings on record.</p>
              <p className="text-sm text-neutral-300 max-w-md">
                Upload your lalpurja, citizenship, naksha, and tax receipt, then trace the parcel boundary.
              </p>
            </div>
            <Link
              href="/list-parcel"
              className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.16em] text-emerald-300 hover:text-white transition-colors shrink-0"
            >
              Start filing <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        ) : null
      ) : (
        <div className="space-y-4">
          {listings.map((plot, idx) => {
            const areaHa = plot.measuredAreaHectares ?? plot.areaHectares;
            const docs = plot.landVerification?.documents;
            const docsCount = docs ? Object.values(docs).filter(Boolean).length : 0;

            return (
              <article
                key={plot.id}
                className="group grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 p-6 bg-[#060a08]/84 backdrop-blur-md border border-white/[0.14] hover:border-emerald-400/45 transition-colors shadow-[0_12px_36px_rgba(0,0,0,0.4)]"
              >
                <div className="lg:col-span-5 flex gap-4 min-w-0">
                  <span className="font-mono text-xs font-bold text-emerald-300/90 pt-1 shrink-0 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDot(plot)}`} />
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-200">
                        {plot.listingStatus || plot.status}
                      </span>
                      <span className="font-mono text-[10px] text-neutral-600">·</span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                        Docs {plot.landVerification?.status || 'Pending'} ({docsCount}/4)
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-white tracking-tight truncate">
                      {plot.title}
                    </h3>
                    <p className="text-xs text-neutral-300 truncate">{plot.locationName}</p>
                  </div>
                </div>

                <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-4 items-center pl-8 lg:pl-0">
                  <div>
                    <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400 mb-1">
                      Parcel ID
                    </span>
                    {plot.landParcelId ? (
                      <button
                        type="button"
                        onClick={() => handleCopy(plot.landParcelId!)}
                        className="inline-flex items-center gap-1.5 font-mono text-xs text-neutral-100 hover:text-emerald-300 transition-colors max-w-full"
                        title="Copy Parcel ID"
                      >
                        <span className="truncate">{plot.landParcelId}</span>
                        {copiedId === plot.landParcelId ? (
                          <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                        ) : (
                          <Copy className="w-3 h-3 text-neutral-500 shrink-0" />
                        )}
                      </button>
                    ) : (
                      <span className="font-mono text-xs text-neutral-500">—</span>
                    )}
                  </div>
                  <div>
                    <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400 mb-1">
                      Area
                    </span>
                    <span className="font-mono text-xs text-white tabular-nums block">
                      {areaHa} ha
                    </span>
                    <span className="font-mono text-[10px] text-neutral-400 block">
                      {formatRopani(areaHa)}
                    </span>
                  </div>
                  <div>
                    <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400 mb-1">
                      Terai (est.)
                    </span>
                    <span className="font-mono text-[11px] text-neutral-200 block">
                      {formatBigha(areaHa)}
                    </span>
                    <span className="text-[11px] text-neutral-400 block">
                      {plot.landUse || '—'}
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-2 flex lg:flex-col lg:items-end justify-between lg:justify-center pl-8 lg:pl-0 gap-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                    Asking
                  </span>
                  <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums">
                    {plot.price != null ? `Rs ${plot.price.toLocaleString()}` : 'On request'}
                  </span>
                </div>

                {plot.status === 'REJECTED' &&
                  (plot.rejectionReason || plot.landVerification?.rejectionReason) && (
                    <div className="lg:col-span-12 border-l-2 border-red-400 bg-red-500/[0.08] px-4 py-2.5 text-xs text-red-100">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-red-300 mr-2">
                        Rejected:
                      </span>
                      {plot.rejectionReason || plot.landVerification?.rejectionReason}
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
