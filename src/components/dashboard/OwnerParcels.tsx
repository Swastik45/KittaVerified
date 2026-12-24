import React from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import type { ParcelPlot } from '@/types/parcel';

interface OwnerParcelsProps {
  listings: ParcelPlot[];
  ready: boolean;
}

export default function OwnerParcels({ listings, ready }: OwnerParcelsProps) {
  return (
    <section className="space-y-5">
      <div className="border-b border-white/[0.08] pb-3 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            Your parcels
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            Verification and listing status for every parcel you have submitted
          </p>
        </div>
        <Link
          href="/list-parcel"
          className="shrink-0 px-3.5 py-2 rounded-lg bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition"
        >
          List parcel
        </Link>
      </div>

      {listings.length === 0 ? (
        ready ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-10 text-center text-sm text-neutral-400">
            No parcels yet.{' '}
            <Link href="/list-parcel" className="text-emerald-300 underline underline-offset-2">
              List your first parcel
            </Link>{' '}
            — documents first, then draw the boundary.
          </div>
        ) : null
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {listings.map((plot) => (
            <div
              key={plot.id}
              className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] pb-3">
                <h3 className="text-base font-semibold text-white">{plot.title}</h3>
                <span className="text-[11px] font-mono uppercase tracking-wide text-neutral-300">
                  {plot.listingStatus || plot.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-neutral-500 block mb-0.5">Parcel ID</span>
                  <span className="font-mono text-emerald-300">{plot.landParcelId || '—'}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block mb-0.5">Documents</span>
                  <span className="font-medium text-neutral-200">
                    {plot.landVerification?.status || 'Not submitted'}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block mb-0.5">Location</span>
                  <span className="font-medium text-neutral-200">{plot.locationName}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block mb-0.5">Area</span>
                  <span className="font-medium text-neutral-200">
                    {plot.measuredAreaHectares ?? plot.areaHectares} ha
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block mb-0.5">Land use</span>
                  <span className="font-medium text-neutral-200">{plot.landUse || '—'}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block mb-0.5">Asking price</span>
                  <span className="font-medium text-emerald-300">
                    {plot.price != null ? `Rs ${plot.price.toLocaleString()} NPR` : 'On request'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
