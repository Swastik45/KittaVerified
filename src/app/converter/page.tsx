'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import KittaLogo from '@/components/ui/KittaLogo';
import { LandingThemeToggle } from '@/components/landing/LandingClient';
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
  const { user } = useSession({ redirectToLogin: false });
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
    <div className="relative z-10 min-h-[100svh] flex flex-col bg-[#f4efe4] dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] font-sans transition-colors duration-200 selection:bg-[#0e2418] selection:text-[#f4efe4] dark:selection:bg-[#e6b35a] dark:selection:text-[#08130e]">
      {user ? (
        <AppHeader
          user={user}
          backHref="/dashboard"
          backLabel="Dashboard"
          subtitle="Unit converter"
        />
      ) : (
        <header className="sticky top-0 z-50 bg-[#f4efe4]/95 dark:bg-[#08130e]/95 backdrop-blur-sm border-b border-[#0e2418]/20 dark:border-[#f5f0e6]/15">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
            <div className="flex items-center gap-4 min-w-0">
              <Link href="/" className="shrink-0">
                <KittaLogo
                  size={22}
                  markClassName="text-[#0e2418] dark:text-[#f5f0e6] shrink-0"
                  kittaClassName="font-extrabold text-[#0e2418] dark:text-[#f5f0e6]"
                  accentClassName="font-semibold text-[#a83228] dark:text-[#e6b35a]"
                  accentColor="#a83228"
                  textClassName="text-xs sm:text-sm uppercase tracking-[0.14em] whitespace-nowrap leading-none"
                />
              </Link>
              <span className="hidden sm:block h-4 w-px bg-[#0e2418]/20 dark:bg-[#f5f0e6]/20" />
              <Link
                href="/"
                className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e2418]/75 dark:text-[#d5cec0] hover:text-[#a83228] dark:hover:text-[#e6b35a] transition-colors whitespace-nowrap"
              >
                <ArrowLeft size={13} />
                Back to home
              </Link>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              <LandingThemeToggle />
              <Link
                href="/login"
                className="hidden sm:inline-block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e2418] dark:text-[#f5f0e6] hover:text-[#a83228] dark:hover:text-[#e6b35a] transition-colors"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 bg-[#0e2418] dark:bg-[#f5f0e6] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#f4efe4] dark:text-[#08130e] hover:bg-[#193d29] dark:hover:bg-[#e6b35a] transition-colors whitespace-nowrap rounded-sm"
              >
                Get started
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </header>
      )}

      <main className="max-w-5xl w-full mx-auto px-5 sm:px-8 py-12 sm:py-16 flex-1 space-y-10">
        <Link
          href={user ? '/dashboard' : '/'}
          className="sm:hidden inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e2418]/75 dark:text-[#d5cec0]"
        >
          <ArrowLeft size={13} />
          {user ? 'Back to dashboard' : 'Back to home'}
        </Link>

        <section className="space-y-3 pb-8 border-b border-[#0e2418]/20 dark:border-[#f5f0e6]/15 max-w-2xl">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a]">
            Nepal Land Calculator
          </p>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-[1.04]">
            Land unit &amp; price converter.
          </h1>
          <p className="text-sm sm:text-base text-[#0e2418]/80 dark:text-[#d5cec0] leading-relaxed">
            Convert instantly between Hill (Ropani–Aana–Paisa–Daam), Terai (Bigha–Kattha–Dhur), and metric units — plus estimated rate per unit.
          </p>
        </section>

        <section className="border border-[#0e2418]/25 dark:border-[#f5f0e6]/20 bg-[#faf7f0] dark:bg-[#0d1d16] rounded-sm p-6 sm:p-8 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#0e2418]/75 dark:text-[#d5cec0]">
                Area value
              </span>
              <input
                type="number"
                min="0"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] px-3.5 py-3 font-mono text-base font-bold text-[#0e2418] dark:text-[#f5f0e6] focus:outline-none focus:border-[#a83228] dark:focus:border-[#e6b35a]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#0e2418]/75 dark:text-[#d5cec0]">
                Input unit
              </span>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as InputUnit)}
                className="w-full rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] px-3.5 py-3 font-mono text-sm font-bold text-[#0e2418] dark:text-[#f5f0e6] focus:outline-none focus:border-[#a83228] dark:focus:border-[#e6b35a]"
              >
                {Object.entries(UNIT_SQM).map(([key, cfg]) => (
                  <option key={key} value={key}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#0e2418]/75 dark:text-[#d5cec0]">
                Total price (NPR, optional)
              </span>
              <input
                type="number"
                min="0"
                step="any"
                value={totalPrice}
                onChange={(e) => setTotalPrice(e.target.value)}
                placeholder="e.g. 12000000"
                className="w-full rounded-sm border border-[#0e2418]/30 dark:border-[#f5f0e6]/25 bg-white dark:bg-[#08130e] px-3.5 py-3 font-mono text-base font-bold text-[#0e2418] dark:text-[#f5f0e6] placeholder:text-[#0e2418]/40 dark:placeholder:text-[#b8b09f] focus:outline-none focus:border-[#a83228] dark:focus:border-[#e6b35a]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-6 border-t border-[#0e2418]/15 dark:border-[#f5f0e6]/15">
            {[
              ['Hill (R-A-P-D)', valid ? formatRopani(hectares) : '—'],
              ['Terai (B-K-D)', valid ? formatBigha(hectares) : '—'],
              ['Hectares (ha)', valid ? hectares.toFixed(4) : '—'],
              ['Square metres (m²)', valid ? sqm.toFixed(2) : '—'],
              ['Square feet (ft²)', valid ? Math.round(sqft).toLocaleString() : '—'],
              ['Aana / Ropani', valid ? `${aana.toFixed(2)} aana · ${ropani.toFixed(3)} ropani` : '—'],
            ].map(([label, val]) => (
              <div
                key={label}
                className="border-t-2 border-[#0e2418] dark:border-[#e6b35a] bg-[#f4efe4]/60 dark:bg-[#08130e] p-4"
              >
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#0e2418]/65 dark:text-[#b8b09f]">
                  {label}
                </div>
                <div className="font-mono text-lg font-bold text-[#0e2418] dark:text-[#f5f0e6] mt-1 tabular-nums">
                  {val}
                </div>
              </div>
            ))}
          </div>

          {hasPrice && (
            <div className="border-t border-[#0e2418]/15 dark:border-[#f5f0e6]/15 pt-6 space-y-3">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#a83228] dark:text-[#e6b35a]">
                Estimated rate breakdown (NPR)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ['Per Aana', Math.round(numericPrice / aana)],
                  ['Per Ropani', Math.round(numericPrice / ropani)],
                  ['Per Kattha', Math.round(numericPrice / kattha)],
                  ['Per Dhur', Math.round(numericPrice / dhur)],
                ].map(([label, val]) => (
                  <div
                    key={label as string}
                    className="border border-[#a83228]/35 dark:border-[#e6b35a]/40 bg-[#a83228]/5 dark:bg-[#e6b35a]/10 p-3.5 rounded-sm"
                  >
                    <div className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#a83228] dark:text-[#e6b35a]">
                      {label}
                    </div>
                    <div className="font-mono text-base font-bold text-[#0e2418] dark:text-[#f5f0e6] mt-1 tabular-nums">
                      Rs {(val as number).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-[#0e2418]/70 dark:text-[#b8b09f] leading-relaxed pt-2 border-t border-[#0e2418]/10 dark:border-[#f5f0e6]/10">
            Standard conversion factors: 1 Ropani = 508.737 m² (16 Aana = 64 Paisa = 256 Daam); 1 Bigha = 6,772.63 m² (20 Kattha = 400 Dhur). Official legal area is governed by Malpot/Napi records.
          </p>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t-2 border-[#0e2418] dark:border-[#e6b35a] pt-6">
          <p className="text-sm text-[#0e2418]/80 dark:text-[#d5cec0]">
            Looking for document-verified parcels with units already calculated?
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 bg-[#0e2418] dark:bg-[#f5f0e6] text-[#f4efe4] dark:text-[#08130e] font-mono font-bold text-xs uppercase tracking-[0.12em] px-5 py-2.5 rounded-sm hover:bg-[#193d29] dark:hover:bg-[#e6b35a] transition-colors"
          >
            Open dashboard <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </main>
    </div>
  );
}
