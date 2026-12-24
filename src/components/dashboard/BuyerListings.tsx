import React from 'react';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import type { ParcelPlot } from '@/types/parcel';

interface BuyerListingsProps {
  listings: ParcelPlot[];
  ready: boolean;
  inquiringId: string | null;
  onInquire: (listingId: string) => void;
}

export default function BuyerListings({
  listings,
  ready,
  inquiringId,
  onInquire,
}: BuyerListingsProps) {
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-emerald-300 mb-2">
            Verified inventory
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Live parcels
          </h2>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-neutral-500">
          {listings.length} cleared for inquiry
        </span>
      </div>

      {listings.length === 0 ? (
        ready ? (
          <div className="border-y border-white/[0.12] py-14 text-sm text-neutral-400">
            No live parcels match your filter. New admin-verified listings appear here automatically.
          </div>
        ) : null
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {listings.map((plot, idx) => (
            <article
              key={plot.id}
              className="p-6 bg-[#060a08]/86 backdrop-blur-md border border-white/[0.14] hover:border-emerald-400/50 transition-colors flex flex-col justify-between gap-6 shadow-[0_12px_36px_rgba(0,0,0,0.4)]"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-neutral-500 tracking-[0.2em]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-300">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified
                  </span>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight leading-snug line-clamp-2">
                    {plot.title}
                  </h3>
                  <p className="text-xs text-neutral-400 mt-1 line-clamp-1">{plot.locationName}</p>
                </div>

                <dl className="grid grid-cols-2 gap-y-3 gap-x-4 pt-4 border-t border-white/[0.08] text-xs">
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                      Area
                    </dt>
                    <dd className="font-mono text-white mt-0.5 tabular-nums">
                      {plot.measuredAreaHectares ?? plot.areaHectares} ha
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                      Land use
                    </dt>
                    <dd className="text-neutral-200 mt-0.5">{plot.landUse || '—'}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                      Listed by
                    </dt>
                    <dd className="text-neutral-300 mt-0.5">
                      {plot.owner?.name || 'Verified owner'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="pt-4 border-t border-white/[0.08] flex items-end justify-between gap-4">
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500 mb-0.5">
                    Asking price
                  </span>
                  <span className="font-mono text-lg font-extrabold text-white tabular-nums">
                    {plot.price != null ? `Rs ${plot.price.toLocaleString()}` : 'On request'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onInquire(plot.id)}
                  disabled={inquiringId === plot.id}
                  className="shrink-0 inline-flex items-center gap-1.5 bg-emerald-400 text-black font-bold px-4 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-emerald-300 transition-colors disabled:opacity-40"
                >
                  <span>{inquiringId === plot.id ? 'Opening…' : 'Inquire'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
