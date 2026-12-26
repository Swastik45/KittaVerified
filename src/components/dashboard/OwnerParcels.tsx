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
      <div className="flex flex-wrap items-end justify-between gap-4 bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm px-6 py-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a] mb-1">
            Registry ledger
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0e2418] dark:text-[#f5f0e6]">
            Your parcels
          </h2>
        </div>
        <Link
          href="/list-parcel"
          className="inline-flex items-center gap-2 rounded-sm bg-[#0e2418] dark:bg-[#e6b35a] text-[#f4efe4] dark:text-[#08130e] font-bold px-5 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-[#193d29] dark:hover:bg-[#f5f0e6] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          New parcel filing
        </Link>
      </div>

      {listings.length === 0 ? (
        ready ? (
          <div className="bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <p className="text-lg font-bold text-[#0e2418] dark:text-[#f5f0e6]">No filings on record.</p>
              <p className="text-sm text-[#0e2418]/75 dark:text-[#d5cec0] max-w-md">
                Upload your lalpurja, citizenship, naksha, and tax receipt, then trace the parcel boundary.
              </p>
            </div>
            <Link
              href="/list-parcel"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#a83228] dark:text-[#e6b35a] hover:underline shrink-0"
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
                className="group grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 p-6 bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm hover:border-[#a83228] dark:hover:border-[#e6b35a]/60 transition-colors"
              >
                <div className="lg:col-span-5 flex gap-4 min-w-0">
                  <span className="font-mono text-xs font-bold text-[#a83228] dark:text-[#e6b35a] pt-1 shrink-0 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDot(plot)}`} />
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0e2418]/85 dark:text-[#f5f0e6]">
                        {plot.listingStatus || plot.status}
                      </span>
                      <span className="font-mono text-[10px] text-[#0e2418]/40 dark:text-[#b8b09f]">·</span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418]/65 dark:text-[#b8b09f]">
                        Docs {plot.landVerification?.status || 'Pending'} ({docsCount}/4)
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-[#0e2418] dark:text-[#f5f0e6] tracking-tight truncate">
                      {plot.title}
                    </h3>
                    <p className="text-xs text-[#0e2418]/75 dark:text-[#d5cec0] truncate">{plot.locationName}</p>
                  </div>
                </div>

                <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-4 items-center pl-8 lg:pl-0">
                  <div>
                    <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418]/60 dark:text-[#b8b09f] mb-1">
                      Parcel ID
                    </span>
                    {plot.landParcelId ? (
                      <button
                        type="button"
                        onClick={() => handleCopy(plot.landParcelId!)}
                        className="inline-flex items-center gap-1.5 font-mono text-xs text-[#0e2418] dark:text-[#f5f0e6] hover:text-[#a83228] dark:hover:text-[#e6b35a] transition-colors max-w-full"
                        title="Copy Parcel ID"
                      >
                        <span className="truncate">{plot.landParcelId}</span>
                        {copiedId === plot.landParcelId ? (
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <Copy className="w-3 h-3 text-[#0e2418]/45 dark:text-[#b8b09f] shrink-0" />
                        )}
                      </button>
                    ) : (
                      <span className="font-mono text-xs text-[#0e2418]/50 dark:text-[#b8b09f]">—</span>
                    )}
                  </div>
                  <div>
                    <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418]/60 dark:text-[#b8b09f] mb-1">
                      Area
                    </span>
                    <span className="font-mono text-xs font-bold text-[#0e2418] dark:text-[#f5f0e6] tabular-nums block">
                      {areaHa} ha
                    </span>
                    <span className="font-mono text-[10px] text-[#0e2418]/65 dark:text-[#d5cec0] block">
                      {formatRopani(areaHa)}
                    </span>
                  </div>
                  <div>
                    <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418]/60 dark:text-[#b8b09f] mb-1">
                      Terai (est.)
                    </span>
                    <span className="font-mono text-[11px] text-[#0e2418]/85 dark:text-[#f5f0e6] block">
                      {formatBigha(areaHa)}
                    </span>
                    <span className="text-[11px] text-[#0e2418]/65 dark:text-[#b8b09f] block">
                      {plot.landUse || '—'}
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-2 flex lg:flex-col lg:items-end justify-between lg:justify-center pl-8 lg:pl-0 gap-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                    Asking
                  </span>
                  <span className="font-mono text-sm font-bold text-[#a83228] dark:text-[#e6b35a] tabular-nums">
                    {plot.price != null ? `Rs ${plot.price.toLocaleString()}` : 'On request'}
                  </span>
                </div>

                {plot.status === 'REJECTED' &&
                  (plot.rejectionReason || plot.landVerification?.rejectionReason) && (
                    <div className="lg:col-span-12 border-l-2 border-[#a83228] dark:border-red-400 bg-[#a83228]/10 px-4 py-2.5 text-xs text-[#a83228] dark:text-red-100">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] mr-2">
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
