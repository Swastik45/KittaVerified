'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calculator } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import { useSession } from '@/hooks/useSession';
import { formatBigha, formatRopani } from '@/lib/landUnits';

const SQM_PER_HECTARE = 10_000;
const SQM_PER_ROPANI = 508.737;
const SQM_PER_AANA = SQM_PER_ROPANI / 16;
const SQM_PER_BIGHA = 6772.63;
const SQM_PER_KATTHA = SQM_PER_BIGHA / 20;
const SQM_PER_DHUR = SQM_PER_KATTHA / 20;
const SQM_PER_SQFT = 0.092903;

type InputUnit = 'hectare' | 'ropani' | 'aana' | 'bigha' | 'kattha' | 'dhur' | 'sqm' | 'sqft';

const UNIT_SQM: Record<InputUnit, { label: string; factor: number }> = {
  aana: { label: 'Aana (Hill)', factor: SQM_PER_AANA },
  ropani: { label: 'Ropani (Hill)', factor: SQM_PER_ROPANI },
  kattha: { label: 'Kattha (Terai)', factor: SQM_PER_KATTHA },
  dhur: { label: 'Dhur (Terai)', factor: SQM_PER_DHUR },
  bigha: { label: 'Bigha (Terai)', factor: SQM_PER_BIGHA },
  hectare: { label: 'Hectare (Metric)', factor: SQM_PER_HECTARE },
  sqm: { label: 'Square metres (m²)', factor: 1 },
  sqft: { label: 'Square feet (ft²)', factor: SQM_PER_SQFT },
};

export default function ConverterPage() {
  const { user } = useSession();
  const [amount, setAmount] = useState('4');
  const [unit, setUnit] = useState<InputUnit>('aana');
  const [totalPrice, setTotalPrice] = useState('');

  const numericAmount = Number(amount);
  const valid = Number.isFinite(numericAmount) && numericAmount > 0;
  const sqm = valid ? numericAmount * UNIT_SQM[unit].factor : 0;
  const hectares = sqm / SQM_PER_HECTARE;
  const sqft = sqm / SQM_PER_SQFT;
  const aana = sqm / SQM_PER_AANA;
  const ropani = sqm / SQM_PER_ROPANI;
  const kattha = sqm / SQM_PER_KATTHA;
  const dhur = sqm / SQM_PER_DHUR;

  const numericPrice = Number(totalPrice);
  const hasPrice = valid && Number.isFinite(numericPrice) && numericPrice > 0;

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-white font-sans relative overflow-x-clip">
      <div className="relative z-10 flex flex-col flex-1">
        <AppHeader user={user} backHref="/dashboard" backLabel="Dashboard" subtitle="Unit converter" />

        <main className="max-w-[1040px] w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 flex-1 space-y-8">
          <section className="space-y-2.5 max-w-2xl">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-emerald-300">
              <Calculator className="w-3.5 h-3.5" />
              <span>[ NEPAL LAND CALCULATOR ]</span>
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
              Land unit &amp; price converter.
            </h1>
            <p className="text-sm text-neutral-300 leading-relaxed">
              Convert instantly between Hill (Ropani–Aana–Paisa–Daam), Terai (Bigha–Kattha–Dhur), and metric units — plus estimated rate per unit.
            </p>
          </section>

          <section className="border border-white/[0.14] bg-[#060a08]/90 backdrop-blur-md p-5 sm:p-8 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-400">
                  Area value
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-[#0b100e] border border-white/[0.14] px-3.5 py-3 font-mono text-base text-white focus:outline-none focus:border-emerald-400"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-400">
                  Input unit
                </span>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as InputUnit)}
                  className="w-full bg-[#0b100e] border border-white/[0.14] px-3.5 py-3 font-mono text-sm text-white focus:outline-none focus:border-emerald-400"
                >
                  {Object.entries(UNIT_SQM).map(([key, cfg]) => (
                    <option key={key} value={key}>
                      {cfg.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-400">
                  Total price (NPR, optional)
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={totalPrice}
                  onChange={(e) => setTotalPrice(e.target.value)}
                  placeholder="e.g. 12000000"
                  className="w-full bg-[#0b100e] border border-white/[0.14] px-3.5 py-3 font-mono text-base text-white placeholder:text-neutral-600 focus:outline-none focus:border-emerald-400"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-white/[0.1]">
              {[
                ['Hill (R-A-P-D)', valid ? formatRopani(hectares) : '—'],
                ['Terai (B-K-D)', valid ? formatBigha(hectares) : '—'],
                ['Hectares (ha)', valid ? hectares.toFixed(4) : '—'],
                ['Square metres (m²)', valid ? sqm.toFixed(2) : '—'],
                ['Square feet (ft²)', valid ? Math.round(sqft).toLocaleString() : '—'],
                ['Aana / Ropani', valid ? `${aana.toFixed(2)} aana · ${ropani.toFixed(3)} ropani` : '—'],
              ].map(([label, val]) => (
                <div key={label} className="border border-white/[0.1] bg-white/[0.02] p-4">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                    {label}
                  </div>
                  <div className="font-mono text-lg font-bold text-white mt-1 tabular-nums">
                    {val}
                  </div>
                </div>
              ))}
            </div>

            {hasPrice && (
              <div className="border-t border-white/[0.1] pt-6 space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300">
                  Estimated rate breakdown (NPR)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    ['Per Aana', Math.round(numericPrice / aana)],
                    ['Per Ropani', Math.round(numericPrice / ropani)],
                    ['Per Kattha', Math.round(numericPrice / kattha)],
                    ['Per Dhur', Math.round(numericPrice / dhur)],
                  ].map(([label, val]) => (
                    <div key={label as string} className="border border-emerald-400/25 bg-emerald-500/[0.06] p-3.5">
                      <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-emerald-200/80">
                        {label}
                      </div>
                      <div className="font-mono text-base font-bold text-emerald-300 mt-1 tabular-nums">
                        Rs {(val as number).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[11px] text-neutral-400 leading-relaxed pt-2">
              Standard conversion factors: 1 Ropani = 508.737 m² (16 Aana = 64 Paisa = 256 Daam); 1 Bigha = 6,772.63 m² (20 Kattha = 400 Dhur). Official legal area is governed by Malpot/Napi records.
            </p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-4 border border-white/[0.12] bg-[#060a08]/80 px-6 py-5">
            <div className="text-sm text-neutral-200">
              Looking for document-verified parcels with units already calculated?
            </div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 bg-emerald-400 text-black font-bold text-xs uppercase tracking-[0.12em] font-mono px-5 py-2.5 hover:bg-emerald-300 transition-colors"
            >
              Open dashboard <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}
