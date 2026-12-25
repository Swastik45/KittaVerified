'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calculator, MapPin, Search, ShieldCheck } from 'lucide-react';
import PublicHeader from '@/components/layout/PublicHeader';
import { formatBigha, formatRopani } from '@/lib/landUnits';

type PublicParcel = {
  id: string;
  title: string;
  description: string;
  locationName: string;
  areaHectares: number;
  measuredAreaHectares: number | null;
  landUse: string | null;
  price: number | null;
  verification: {
    district: string;
    municipality: string;
    malpotVerified: boolean;
    noEncumbranceConfirmed: boolean;
    napiMapVerified: boolean;
    taxCleared: boolean;
    verifiedAt: string | null;
    reviewerName: string | null;
  } | null;
};

type SortKey = 'newest' | 'price_asc' | 'price_desc' | 'area_desc';

export default function ParcelsMarketplacePage() {
  const [parcels, setParcels] = useState<PublicParcel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [landUseFilter, setLandUseFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('newest');

  useEffect(() => {
    fetch('/api/parcels')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load parcels'))))
      .then((data) => {
        setParcels((data.parcels || []) as PublicParcel[]);
      })
      .catch((err) => setError(err?.message || 'Could not load verified parcels.'))
      .finally(() => setLoading(false));
  }, []);

  const landUses = useMemo(() => {
    const set = new Set<string>();
    parcels.forEach((p) => {
      if (p.landUse) set.add(p.landUse);
    });
    return ['ALL', ...Array.from(set)];
  }, [parcels]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = parcels.filter((p) => {
      if (landUseFilter !== 'ALL' && p.landUse !== landUseFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.locationName.toLowerCase().includes(q) ||
        (p.verification?.district || '').toLowerCase().includes(q) ||
        (p.verification?.municipality || '').toLowerCase().includes(q) ||
        (p.landUse || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return (a.price ?? Infinity) - (b.price ?? Infinity);
      if (sortBy === 'price_desc') return (b.price ?? -1) - (a.price ?? -1);
      if (sortBy === 'area_desc') {
        return (b.measuredAreaHectares ?? b.areaHectares) - (a.measuredAreaHectares ?? a.areaHectares);
      }
      return 0;
    });
  }, [parcels, query, landUseFilter, sortBy]);

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-white font-sans relative overflow-x-clip">
      <div className="relative z-10 flex flex-col flex-1">
        <PublicHeader />

        <main className="max-w-[1440px] w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 flex-1 space-y-8">
          {/* Header */}
          <section className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-emerald-300">
                [ PUBLIC REGISTRY ]
              </p>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                Verified parcels across Nepal.
              </h1>
              <p className="text-sm text-neutral-300 leading-relaxed">
                Every listing here passed a four-document admin review before going live. Open any parcel to inspect its shareable verification certificate and satellite boundary.
              </p>
            </div>
            <Link
              href="/converter"
              className="inline-flex items-center gap-2 border border-white/[0.16] bg-[#080b0a]/85 backdrop-blur px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-200 hover:text-emerald-300 hover:border-emerald-400/60 transition-colors shrink-0 self-start md:self-auto"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Unit converter</span>
            </Link>
          </section>

          {/* Controls */}
          <section className="border border-white/[0.12] bg-[#060a08]/85 backdrop-blur-md p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search district, municipality, title, or land use…"
                  className="w-full bg-[#0b100e] border border-white/[0.12] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-emerald-400"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="Sort parcels"
                className="bg-[#0b100e] border border-white/[0.12] px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-neutral-200 focus:outline-none focus:border-emerald-400"
              >
                <option value="newest">Sort: Newest</option>
                <option value="price_asc">Price: Low to high</option>
                <option value="price_desc">Price: High to low</option>
                <option value="area_desc">Area: Largest first</option>
              </select>
            </div>

            {landUses.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                {landUses.map((lu) => (
                  <button
                    key={lu}
                    type="button"
                    onClick={() => setLandUseFilter(lu)}
                    className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] border transition-colors ${
                      landUseFilter === lu
                        ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/[0.12] text-neutral-400 hover:text-white'
                    }`}
                  >
                    {lu === 'ALL' ? 'All types' : lu}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Grid */}
          {loading ? (
            <div className="border border-white/[0.12] bg-[#060a08]/80 p-12 text-center font-mono text-xs uppercase tracking-[0.18em] text-neutral-400">
              Loading verified registry…
            </div>
          ) : error ? (
            <div className="border border-red-400/30 bg-red-500/10 p-8 text-center text-sm text-red-200">
              {error}
            </div>
          ) : filtered.length === 0 ? (
            <div className="border border-white/[0.12] bg-[#060a08]/80 p-12 text-center space-y-3">
              <p className="text-sm text-neutral-300">No verified parcels match your filters yet.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setLandUseFilter('ALL');
                }}
                className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-300 hover:text-white"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filtered.map((p) => {
                const area = p.measuredAreaHectares ?? p.areaHectares;
                const checks = p.verification
                  ? [
                      p.verification.malpotVerified,
                      p.verification.noEncumbranceConfirmed,
                      p.verification.napiMapVerified,
                      p.verification.taxCleared,
                    ].filter(Boolean).length
                  : 0;
                const aana = area * (10_000 / (508.737 / 16));
                const pricePerAana = p.price != null && aana > 0 ? Math.round(p.price / aana) : null;

                return (
                  <Link
                    key={p.id}
                    href={`/parcel/${p.id}`}
                    className="group border border-white/[0.12] bg-[#060a08]/86 backdrop-blur-md p-6 flex flex-col justify-between gap-6 hover:border-emerald-400/70 transition-colors"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-300">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verified · {checks}/4
                        </span>
                        {p.landUse && (
                          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400 border border-white/[0.1] px-2 py-0.5">
                            {p.landUse}
                          </span>
                        )}
                      </div>

                      <div>
                        <h2 className="text-xl font-bold tracking-tight text-white group-hover:text-emerald-200 transition-colors">
                          {p.title}
                        </h2>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-400">
                          <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="truncate">
                            {p.verification
                              ? `${p.verification.municipality}, ${p.verification.district}`
                              : p.locationName}
                          </span>
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/[0.08] text-xs">
                        <div>
                          <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-neutral-500">
                            Area (Metric)
                          </div>
                          <div className="font-mono text-white mt-0.5 tabular-nums">
                            {area.toFixed(2)} ha
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-neutral-500">
                            Hill unit
                          </div>
                          <div className="font-mono text-neutral-200 mt-0.5 tabular-nums text-[11px]">
                            {formatRopani(area)}
                          </div>
                        </div>
                        <div className="col-span-2">
                          <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-neutral-500">
                            Terai unit
                          </div>
                          <div className="font-mono text-neutral-200 mt-0.5 tabular-nums text-[11px]">
                            {formatBigha(area)}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-white/[0.1] flex items-end justify-between gap-3">
                      <div>
                        <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-neutral-500">
                          Asking price
                        </div>
                        <div className="font-mono text-lg font-bold text-emerald-300 tabular-nums">
                          {p.price != null ? `Rs ${p.price.toLocaleString()}` : 'On request'}
                        </div>
                        {pricePerAana != null && (
                          <div className="font-mono text-[10px] text-neutral-400 tabular-nums">
                            ≈ Rs {pricePerAana.toLocaleString()} / aana
                          </div>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white group-hover:text-emerald-300 transition-colors shrink-0">
                        Certificate <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
