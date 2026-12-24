import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Plus } from 'lucide-react';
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
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-emerald-300 mb-2">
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
          <div className="border-y border-white/[0.12] py-14 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <p className="text-lg font-bold text-white">No filings on record.</p>
              <p className="text-sm text-neutral-400 max-w-md">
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
          {listings.map((plot, idx) => (
            <article
              key={plot.id}
              className="group grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 p-6 bg-[#060a08]/84 backdrop-blur-md border border-white/[0.14] hover:border-emerald-400/45 transition-colors shadow-[0_12px_36px_rgba(0,0,0,0.4)]"
            >
              <div className="lg:col-span-5 flex gap-4 min-w-0">
                <span className="font-mono text-xs text-emerald-300/80 pt-1 shrink-0 tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDot(plot)}`} />
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-300">
                      {plot.listingStatus || plot.status}
                    </span>
                    <span className="font-mono text-[10px] text-neutral-600">·</span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                      Docs {plot.landVerification?.status || 'Pending'}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white tracking-tight truncate">
                    {plot.title}
                  </h3>
                  <p className="text-xs text-neutral-400 truncate">{plot.locationName}</p>
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-3 gap-4 items-center pl-8 lg:pl-0">
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500 mb-1">
                    Parcel ID
                  </span>
                  <span className="font-mono text-xs text-neutral-200 truncate block">
                    {plot.landParcelId || '—'}
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500 mb-1">
                    Area
                  </span>
                  <span className="font-mono text-xs text-white tabular-nums">
                    {plot.measuredAreaHectares ?? plot.areaHectares} ha
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500 mb-1">
                    Land use
                  </span>
                  <span className="text-xs text-neutral-300">{plot.landUse || '—'}</span>
                </div>
              </div>

              <div className="lg:col-span-2 flex lg:flex-col lg:items-end justify-between lg:justify-center pl-8 lg:pl-0 gap-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                  Asking
                </span>
                <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums">
                  {plot.price != null ? `Rs ${plot.price.toLocaleString()}` : 'On request'}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
