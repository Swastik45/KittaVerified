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
      <div className="bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm px-6 py-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a] mb-1">
            Verified inventory
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0e2418] dark:text-[#f5f0e6]">
            Live parcels
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {landUses.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em]">
              <button
                type="button"
                onClick={() => setSelectedUse('ALL')}
                className={`px-2.5 py-1.5 border rounded-sm transition-colors ${
                  selectedUse === 'ALL'
                    ? 'border-[#a83228] dark:border-[#e6b35a] bg-[#a83228]/10 dark:bg-[#e6b35a]/15 text-[#0e2418] dark:text-[#f5f0e6] font-bold'
                    : 'border-[#0e2418]/20 dark:border-[#f5f0e6]/15 text-[#0e2418]/70 dark:text-[#b8b09f] hover:text-[#0e2418] dark:hover:text-[#f5f0e6]'
                }`}
              >
                All ({listings.length})
              </button>
              {landUses.map((use) => (
                <button
                  key={use}
                  type="button"
                  onClick={() => setSelectedUse(use)}
                  className={`px-2.5 py-1.5 border rounded-sm transition-colors ${
                    selectedUse === use
                      ? 'border-[#a83228] dark:border-[#e6b35a] bg-[#a83228]/10 dark:bg-[#e6b35a]/15 text-[#0e2418] dark:text-[#f5f0e6] font-bold'
                      : 'border-[#0e2418]/20 dark:border-[#f5f0e6]/15 text-[#0e2418]/70 dark:text-[#b8b09f] hover:text-[#0e2418] dark:hover:text-[#f5f0e6]'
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
            className="bg-white dark:bg-[#08130e] border border-[#0e2418]/25 dark:border-[#f5f0e6]/20 rounded-sm px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#0e2418] dark:text-[#f5f0e6] focus:border-[#a83228] dark:focus:border-[#e6b35a] focus:outline-none"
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
          <div className="bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm p-10 text-sm text-[#0e2418]/80 dark:text-[#d5cec0]">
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
                className="p-6 bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm hover:border-[#a83228] dark:hover:border-[#e6b35a]/60 transition-colors flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-[#0e2418]/60 dark:text-[#b8b09f] tracking-[0.2em]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#a83228] dark:text-[#e6b35a]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Admin-verified
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xl font-bold text-[#0e2418] dark:text-[#f5f0e6] tracking-tight leading-snug line-clamp-2">
                      {plot.title}
                    </h3>
                    <p className="text-xs text-[#0e2418]/75 dark:text-[#d5cec0] mt-1 line-clamp-1 inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#a83228] dark:text-[#e6b35a] shrink-0" />
                      {plot.locationName}
                    </p>
                  </div>

                  <dl className="grid grid-cols-2 gap-y-3 gap-x-4 pt-4 border-t border-[#0e2418]/15 dark:border-[#f5f0e6]/15 text-xs">
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                        Area
                      </dt>
                      <dd className="font-mono text-[#0e2418] dark:text-[#f5f0e6] mt-0.5 tabular-nums">{areaHa} ha</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                        Land use
                      </dt>
                      <dd className="text-[#0e2418]/85 dark:text-[#d5cec0] mt-0.5">{plot.landUse || '—'}</dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                        Approx. local unit
                      </dt>
                      <dd className="font-mono text-[11px] text-[#0e2418]/80 dark:text-[#d5cec0] mt-0.5">
                        {formatRopani(areaHa)} · {formatBigha(areaHa)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="pt-4 border-t border-[#0e2418]/15 dark:border-[#f5f0e6]/15 space-y-3">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418]/60 dark:text-[#b8b09f] mb-0.5">
                        Asking price
                      </span>
                      <span className="font-mono text-lg font-extrabold text-[#0e2418] dark:text-[#f5f0e6] tabular-nums">
                        {plot.price != null ? `Rs ${plot.price.toLocaleString()}` : 'On request'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewPlot(plot)}
                      className="px-3 py-1.5 rounded-sm border border-[#0e2418]/25 dark:border-[#f5f0e6]/25 hover:border-[#a83228] dark:hover:border-[#e6b35a] font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418] dark:text-[#f5f0e6] transition-colors"
                    >
                      View plot
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInquire(plot.id)}
                    disabled={inquiringId === plot.id}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-sm bg-[#0e2418] dark:bg-[#e6b35a] text-[#f4efe4] dark:text-[#08130e] font-bold px-4 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-[#193d29] dark:hover:bg-[#f5f0e6] transition-colors disabled:opacity-40"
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
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/25 dark:border-[#f5f0e6]/20 rounded-sm shadow-[0_24px_80px_rgba(0,0,0,0.65)] p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#0e2418]/15 dark:border-[#f5f0e6]/15 pb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#a83228] dark:text-[#e6b35a] mb-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin-verified parcel
                </div>
                <h3 className="text-2xl font-extrabold text-[#0e2418] dark:text-[#f5f0e6] tracking-tight">
                  {previewPlot.title}
                </h3>
                <p className="text-xs text-[#0e2418]/75 dark:text-[#d5cec0] mt-0.5">{previewPlot.locationName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPlot(null)}
                aria-label="Close preview"
                className="p-1.5 rounded-sm border border-[#0e2418]/25 dark:border-[#f5f0e6]/25 text-[#0e2418] dark:text-[#f5f0e6] hover:border-[#a83228] dark:hover:border-[#e6b35a]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ParcelPreviewMap plot={previewPlot} />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-[#0e2418]/15 dark:border-[#f5f0e6]/15 py-3.5 font-mono text-xs">
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                  Measured area
                </span>
                <strong className="text-[#0e2418] dark:text-[#f5f0e6]">{previewMeta.areaHa} ha</strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                  Perimeter
                </span>
                <strong className="text-[#0e2418] dark:text-[#f5f0e6]">
                  {previewMeta.perimeterM != null
                    ? `${previewMeta.perimeterM.toLocaleString()} m`
                    : '—'}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                  Hill (est.)
                </span>
                <strong className="text-[#0e2418] dark:text-[#f5f0e6]">{previewMeta.ropani}</strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                  Terai (est.)
                </span>
                <strong className="text-[#0e2418] dark:text-[#f5f0e6]">{previewMeta.bigha}</strong>
              </div>
            </div>

            {previewPlot.description && (
              <p className="text-sm text-[#0e2418]/80 dark:text-[#d5cec0] leading-relaxed">{previewPlot.description}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div>
                <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418]/60 dark:text-[#b8b09f]">
                  Asking price · {previewPlot.owner?.name || 'Verified owner'}
                </span>
                <span className="font-mono text-2xl font-extrabold text-[#a83228] dark:text-[#e6b35a]">
                  {previewPlot.price != null
                    ? `Rs ${previewPlot.price.toLocaleString()} NPR`
                    : 'Price on request'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onInquire(previewPlot.id)}
                disabled={inquiringId === previewPlot.id}
                className="inline-flex items-center gap-2 rounded-sm bg-[#0e2418] dark:bg-[#e6b35a] text-[#f4efe4] dark:text-[#08130e] font-bold px-6 py-3 text-xs uppercase tracking-[0.14em] hover:bg-[#193d29] dark:hover:bg-[#f5f0e6] transition-colors disabled:opacity-40"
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
