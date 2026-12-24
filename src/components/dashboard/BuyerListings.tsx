import React from 'react';
import { ShieldCheck, Send } from 'lucide-react';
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
    <section className="space-y-5">
      <div className="border-b border-white/[0.08] pb-3">
        <h2 className="text-xl font-medium text-white">Verified parcels for sale</h2>
        <p className="text-xs text-neutral-400 mt-1">
          Document-checked by admin before listing. Inquire to open a parcel-bound thread with the owner.
        </p>
      </div>

      {listings.length === 0 ? (
        ready ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-10 text-center text-sm text-neutral-400">
            No live parcels yet. Check back soon — new verified listings appear here.
          </div>
        ) : null
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {listings.map((plot) => (
            <div
              key={plot.id}
              className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-5 flex flex-col gap-3"
            >
              <div>
                <h3 className="font-semibold text-white line-clamp-1">{plot.title}</h3>
                <p className="text-xs text-neutral-400 line-clamp-1 mt-0.5">{plot.locationName}</p>
              </div>
              <div className="text-xs space-y-1.5 text-neutral-300">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Area</span>
                  <span>{plot.measuredAreaHectares ?? plot.areaHectares} ha</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Land use</span>
                  <span>{plot.landUse || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Owner</span>
                  <span>{plot.owner?.name || 'Verified owner'}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-neutral-500">Documents</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <ShieldCheck className="w-3.5 h-3.5" /> Admin-verified
                  </span>
                </div>
              </div>
              <div className="mt-auto pt-3 border-t border-white/[0.06]">
                <div className="text-lg font-semibold text-white mb-2.5">
                  {plot.price != null ? `Rs ${plot.price.toLocaleString()} NPR` : 'Price on request'}
                </div>
                <button
                  type="button"
                  onClick={() => onInquire(plot.id)}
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
  );
}
