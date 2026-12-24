import React, { useMemo, useState } from 'react';
import { ArrowUpRight, MapPin, ShieldCheck, X } from 'lucide-react';
import ParcelPreviewMap from '@/components/map/ParcelPreviewMap';
import { formatBigha, formatRopani, polygonPerimeterMeters } from '@/lib/landUnits';
import type { ParcelPlot } from '@/types/parcel';

interface BuyerListingsProps {
  listings: ParcelPlot[];
  ready: boolean;
  inquiringId: string | null;
  onInquire: (listingId: string) => void;
}

type SortKey = 'NEWEST' | 'PRICE_ASC' | 'PRICE_DESC' | 'AREA_DESC';

export default function BuyerListings({
  listings,
  ready,
  inquiringId,
  onInquire,
}: BuyerListingsProps) {
  const [selectedUse, setSelectedUse] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('NEWEST');
  const [previewPlot, setPreviewPlot] = useState<ParcelPlot | null>(null);

  const landUses = useMemo(() => {
    const set = new Set<string>();
    for (const plot of listings) {
      if (plot.landUse?.trim()) set.add(plot.landUse.trim());
    }
    return Array.from(set).sort();
  }, [listings]);

  const visibleListings = useMemo(() => {
    const filtered =
      selectedUse === 'ALL'
        ? listings
        : listings.filter((p) => (p.landUse || '').trim() === selectedUse);

    const copy = [...filtered];
    if (sortBy === 'PRICE_ASC') {
      copy.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    } else if (sortBy === 'PRICE_DESC') {
      copy.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    } else if (sortBy === 'AREA_DESC') {
      copy.sort(
        (a, b) =>
          (b.measuredAreaHectares ?? b.areaHectares) - (a.measuredAreaHectares ?? a.areaHectares)
      );
    }
    return copy;
  }, [listings, selectedUse, sortBy]);

  const previewMeta = useMemo(() => {
    if (!previewPlot) return null;
    const areaHa = previewPlot.measuredAreaHectares ?? previewPlot.areaHectares;
    let poly: GeoJSON.Polygon | null = null;
    if (previewPlot.boundaryGeoJson) {
      try {
        poly =
          typeof previewPlot.boundaryGeoJson === 'string'
            ? JSON.parse(previewPlot.boundaryGeoJson)
            : previewPlot.boundaryGeoJson;
      } catch {
        poly = null;
      }
    }
    return {
      areaHa,
      ropani: formatRopani(areaHa),
      bigha: formatBigha(areaHa),
      perimeterM: polygonPerimeterMeters(poly),
    };
  }, [previewPlot]);

  return (
    <section className="space-y-6">
      <div className="bg-[#060a08]/78 backdrop-blur-md border border-white/[0.12] px-6 py-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-emerald-300 mb-1">
            Verified inventory
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Live parcels
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {landUses.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em]">
              <button
                type="button"
                onClick={() => setSelectedUse('ALL')}
                className={`px-2.5 py-1.5 border transition-colors ${
                  selectedUse === 'ALL'
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                    : 'border-white/[0.12] text-neutral-400 hover:text-white'
                }`}
              >
                All ({listings.length})
              </button>
              {landUses.map((use) => (
                <button
                  key={use}
                  type="button"
                  onClick={() => setSelectedUse(use)}
                  className={`px-2.5 py-1.5 border transition-colors ${
                    selectedUse === use
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/[0.12] text-neutral-400 hover:text-white'
                  }`}
                >
                  {use}
                </button>
              ))}
            </div>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort parcels"
            className="bg-[#0a0e0d] border border-white/[0.16] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-neutral-200 focus:border-emerald-400 focus:outline-none"
          >
            <option value="NEWEST">Sort: Newest</option>
            <option value="PRICE_ASC">Price: Low → High</option>
            <option value="PRICE_DESC">Price: High → Low</option>
            <option value="AREA_DESC">Area: Largest</option>
          </select>
        </div>
      </div>

      {visibleListings.length === 0 ? (
        ready ? (
          <div className="bg-[#060a08]/85 backdrop-blur-md border border-white/[0.12] p-10 text-sm text-neutral-300">
            No live parcels match your filter. New admin-verified listings appear here automatically.
          </div>
        ) : null
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visibleListings.map((plot, idx) => {
            const areaHa = plot.measuredAreaHectares ?? plot.areaHectares;
            return (
              <article
                key={plot.id}
                className="p-6 bg-[#060a08]/86 backdrop-blur-md border border-white/[0.14] hover:border-emerald-400/50 transition-colors flex flex-col justify-between gap-6 shadow-[0_12px_36px_rgba(0,0,0,0.4)]"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-neutral-400 tracking-[0.2em]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Admin-verified
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xl font-bold text-white tracking-tight leading-snug line-clamp-2">
                      {plot.title}
                    </h3>
                    <p className="text-xs text-neutral-300 mt-1 line-clamp-1 inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-emerald-400/80 shrink-0" />
                      {plot.locationName}
                    </p>
                  </div>

                  <dl className="grid grid-cols-2 gap-y-3 gap-x-4 pt-4 border-t border-white/[0.1] text-xs">
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                        Area
                      </dt>
                      <dd className="font-mono text-white mt-0.5 tabular-nums">{areaHa} ha</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                        Land use
                      </dt>
                      <dd className="text-neutral-200 mt-0.5">{plot.landUse || '—'}</dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                        Approx. local unit
                      </dt>
                      <dd className="font-mono text-[11px] text-neutral-300 mt-0.5">
                        {formatRopani(areaHa)} · {formatBigha(areaHa)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="pt-4 border-t border-white/[0.1] space-y-3">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400 mb-0.5">
                        Asking price
                      </span>
                      <span className="font-mono text-lg font-extrabold text-white tabular-nums">
                        {plot.price != null ? `Rs ${plot.price.toLocaleString()}` : 'On request'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewPlot(plot)}
                      className="px-3 py-1.5 border border-white/[0.2] hover:border-emerald-400 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-200 hover:text-emerald-300 transition-colors"
                    >
                      View plot
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInquire(plot.id)}
                    disabled={inquiringId === plot.id}
                    className="w-full inline-flex items-center justify-center gap-1.5 bg-emerald-400 text-black font-bold px-4 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-emerald-300 transition-colors disabled:opacity-40"
                  >
                    <span>{inquiringId === plot.id ? 'Opening thread…' : 'Inquire — message owner'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Buyer Satellite Boundary Preview Modal */}
      {previewPlot && previewMeta && (
        <div
          className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm p-4 sm:p-6 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={`Parcel preview: ${previewPlot.title}`}
          onClick={() => setPreviewPlot(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#060a08] border border-white/[0.2] shadow-[0_24px_80px_rgba(0,0,0,0.85)] p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.12] pb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-300 mb-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin-verified parcel
                </div>
                <h3 className="text-2xl font-extrabold text-white tracking-tight">
                  {previewPlot.title}
                </h3>
                <p className="text-xs text-neutral-300 mt-0.5">{previewPlot.locationName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPlot(null)}
                aria-label="Close preview"
                className="p-1.5 border border-white/[0.15] text-neutral-300 hover:text-white hover:border-white/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ParcelPreviewMap plot={previewPlot} />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-white/[0.1] py-3.5 font-mono text-xs">
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                  Measured area
                </span>
                <strong className="text-white">{previewMeta.areaHa} ha</strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                  Perimeter
                </span>
                <strong className="text-white">
                  {previewMeta.perimeterM != null
                    ? `${previewMeta.perimeterM.toLocaleString()} m`
                    : '—'}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                  Hill (est.)
                </span>
                <strong className="text-neutral-200">{previewMeta.ropani}</strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                  Terai (est.)
                </span>
                <strong className="text-neutral-200">{previewMeta.bigha}</strong>
              </div>
            </div>

            {previewPlot.description && (
              <p className="text-sm text-neutral-300 leading-relaxed">{previewPlot.description}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div>
                <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                  Asking price · {previewPlot.owner?.name || 'Verified owner'}
                </span>
                <span className="font-mono text-2xl font-extrabold text-emerald-300">
                  {previewPlot.price != null
                    ? `Rs ${previewPlot.price.toLocaleString()} NPR`
                    : 'Price on request'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onInquire(previewPlot.id)}
                disabled={inquiringId === previewPlot.id}
                className="inline-flex items-center gap-2 bg-emerald-400 text-black font-bold px-6 py-3 text-xs uppercase tracking-[0.14em] hover:bg-emerald-300 transition-colors disabled:opacity-40"
              >
                <span>{inquiringId === previewPlot.id ? 'Opening…' : 'Inquire now'}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
