'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';

export function LandingThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-[#0e2418]/25 dark:border-[#f2ede2]/25 text-[#0e2418] dark:text-[#f2ede2] hover:bg-[#0e2418] hover:text-[#f4efe4] dark:hover:bg-[#f2ede2] dark:hover:text-[#08130e] transition-colors"
    >
      {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
    </button>
  );
}

const ROLE_FLOWS = {
  buyer: [
    {
      step: '01',
      title: 'Verify your account',
      body: 'Sign in with a verified account to unlock the live parcel map. Anonymous scraping and guest browsing are disabled.',
    },
    {
      step: '02',
      title: 'Inspect verified metadata',
      body: 'See district, converted area (Ropani & Bigha), pass/fail document checkmarks, and boundary outline—without exposing raw owner scans.',
    },
    {
      step: '03',
      title: 'Send a logged inquiry',
      body: 'Contact the owner directly inside the platform inbox. No middleman broker numbers injected into the middle of the deal.',
    },
    {
      step: '04',
      title: 'Close at Malpot & Napi',
      body: 'Meet in person at the district land revenue office to verify originals, settle payment outside the platform, and register the deed.',
    },
  ],
  owner: [
    {
      step: '01',
      title: 'Plot the real boundary',
      body: 'Outline your parcel on the map or enter exact measurements in Ropani–Aana–Paisa–Daam or Bigha–Kattha–Dhur.',
    },
    {
      step: '02',
      title: 'Upload four records privately',
      body: 'Attach Lalpurja, Citizenship ID, Cadastral Naksha, and the latest tax receipt into non-public storage with no public URLs.',
    },
    {
      step: '03',
      title: 'Clear automated & admin checks',
      body: 'SHA-256 deed hashing blocks duplicates, polygon checks prevent overlaps, and a named admin signs off on the review.',
    },
    {
      step: '04',
      title: 'Field verified buyer inquiries',
      body: 'Respond only to signed-in buyers inside your protected inbox until you agree to meet at Malpot for official transfer.',
    },
  ],
} as const;

export function RoleWorkflowTabs() {
  const [role, setRole] = useState<'buyer' | 'owner'>('buyer');
  const steps = ROLE_FLOWS[role];

  return (
    <div>
      <div className="inline-flex border border-[#0e2418]/25 dark:border-[#f5f0e6]/25 rounded-sm p-0.5 mb-10">
        <button
          type="button"
          onClick={() => setRole('buyer')}
          className={`px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-colors rounded-sm ${
            role === 'buyer'
              ? 'bg-[#0e2418] text-[#f4efe4] dark:bg-[#f5f0e6] dark:text-[#08130e]'
              : 'text-[#0e2418]/75 dark:text-[#d5cec0] hover:text-[#0e2418] dark:hover:text-[#f5f0e6]'
          }`}
        >
          For Buyers
        </button>
        <button
          type="button"
          onClick={() => setRole('owner')}
          className={`px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-colors rounded-sm ${
            role === 'owner'
              ? 'bg-[#0e2418] text-[#f4efe4] dark:bg-[#f5f0e6] dark:text-[#08130e]'
              : 'text-[#0e2418]/75 dark:text-[#d5cec0] hover:text-[#0e2418] dark:hover:text-[#f5f0e6]'
          }`}
        >
          For Owners
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-9">
        {steps.map((item) => (
          <div
            key={item.step}
            className="border-t-2 border-[#0e2418] dark:border-[#e6b35a] pt-4"
          >
            <p className="font-mono text-xs font-bold text-[#a83228] dark:text-[#e6b35a] tabular-nums">
              STEP {item.step}
            </p>
            <h3 className="mt-3 text-lg font-bold tracking-tight text-[#0e2418] dark:text-[#f5f0e6]">
              {item.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#0e2418]/80 dark:text-[#d5cec0]">
              {item.body}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

const SQFT_PER_ROPANI = 5476;
const SQFT_PER_BIGHA = 72900;
const SQFT_PER_SQM = 10.7639104;

export function QuickUnitConverter() {
  const [unit, setUnit] = useState<'ropani' | 'bigha' | 'sqft' | 'sqm'>('ropani');
  const [rawValue, setRawValue] = useState('1');

  const val = Math.max(0, Number.parseFloat(rawValue) || 0);
  const totalSqft =
    unit === 'ropani'
      ? val * SQFT_PER_ROPANI
      : unit === 'bigha'
        ? val * SQFT_PER_BIGHA
        : unit === 'sqm'
          ? val * SQFT_PER_SQM
          : val;

  const ropani = totalSqft / SQFT_PER_ROPANI;
  const aana = totalSqft / (SQFT_PER_ROPANI / 16);
  const bigha = totalSqft / SQFT_PER_BIGHA;
  const kattha = totalSqft / (SQFT_PER_BIGHA / 20);
  const sqm = totalSqft / SQFT_PER_SQM;

  return (
    <div className="border border-[#0e2418]/25 dark:border-[#f2ede2]/20 bg-[#faf7f0] dark:bg-[#0d1d16] rounded-sm p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#0e2418]/15 dark:border-[#f2ede2]/15">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#a83228] dark:text-[#d49a45]">
          Live Area Conversion
        </span>
        <Link
          href="/converter"
          className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e2418] dark:text-[#f2ede2] hover:text-[#a83228] dark:hover:text-[#d49a45] transition-colors"
        >
          Full converter
          <ArrowRight size={12} />
        </Link>
      </div>

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <input
          type="number"
          min="0"
          step="any"
          value={rawValue}
          onChange={(e) => setRawValue(e.target.value)}
          aria-label="Land area value"
          className="sm:col-span-7 rounded-sm border border-[#0e2418]/30 dark:border-[#f2ede2]/25 bg-white dark:bg-[#08130e] px-3.5 py-2.5 font-mono text-base font-bold text-[#0e2418] dark:text-[#f2ede2] focus:outline-none focus:border-[#a83228] dark:focus:border-[#d49a45]"
        />
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value as typeof unit)}
          aria-label="Input unit"
          className="sm:col-span-5 rounded-sm border border-[#0e2418]/30 dark:border-[#f2ede2]/25 bg-white dark:bg-[#08130e] px-3 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#0e2418] dark:text-[#f2ede2] focus:outline-none focus:border-[#a83228] dark:focus:border-[#d49a45]"
        >
          <option value="ropani">Ropani (Hill)</option>
          <option value="bigha">Bigha (Terai)</option>
          <option value="sqft">Sq. Feet</option>
          <option value="sqm">Sq. Meters</option>
        </select>
      </div>

      <dl className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-4 pt-5 border-t border-[#0e2418]/15 dark:border-[#f5f0e6]/15">
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b5ad9c]">
            Ropani
          </dt>
          <dd className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0e2418] dark:text-[#f5f0e6]">
            {ropani.toFixed(3)}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b5ad9c]">
            Aana
          </dt>
          <dd className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0e2418] dark:text-[#f5f0e6]">
            {aana.toFixed(2)}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b5ad9c]">
            Bigha
          </dt>
          <dd className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0e2418] dark:text-[#f5f0e6]">
            {bigha.toFixed(4)}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b5ad9c]">
            Kattha
          </dt>
          <dd className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0e2418] dark:text-[#f5f0e6]">
            {kattha.toFixed(2)}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b5ad9c]">
            Sq. Feet
          </dt>
          <dd className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0e2418] dark:text-[#f5f0e6]">
            {Math.round(totalSqft).toLocaleString()}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/60 dark:text-[#b5ad9c]">
            Sq. Meters
          </dt>
          <dd className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0e2418] dark:text-[#f5f0e6]">
            {sqm.toFixed(1)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

const FAQS = [
  {
    q: 'Does KittaVerified hold escrow or transfer ownership online?',
    a: 'No. KittaVerified is a pre-transfer verification and discovery platform only. Payment, original deed inspection, and legal title transfer happen in person at official Malpot and Napi offices.',
  },
  {
    q: 'Can random visitors download my Lalpurja or Citizenship scan?',
    a: 'No. Uploaded documents go directly into private, non-public storage buckets with no public URLs. Buyers only see verified pass/fail checkmarks and parcel metadata.',
  },
  {
    q: 'Why do I need an account just to browse parcels on the map?',
    a: 'Account-gating prevents anonymous scraping of Nepal land listings, shields sensitive parcel identifiers, and keeps buyer–owner inquiries logged inside a traceable inbox.',
  },
  {
    q: 'How do you stop duplicate or fake listings of the same land?',
    a: 'Every Lalpurja upload is hashed with SHA-256 to catch identical deeds, boundary polygons are checked for overlaps against existing listings, and a named admin signs off before going live.',
  },
  {
    q: 'Why is the 3D Kathmandu Valley scene on its own page?',
    a: 'Keeping the main landing page pure 2D makes it load instantly on any phone or connection. The interactive WebGL valley demo loads on demand at /valley whenever you want to explore it.',
  },
] as const;

export function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="border-t border-[#0e2418] dark:border-[#f2ede2]/30">
      {FAQS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="border-b border-[#0e2418]/20 dark:border-[#f2ede2]/15"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 py-5 text-left"
            >
              <span className="text-base sm:text-lg font-bold tracking-tight text-[#0e2418] dark:text-[#f2ede2]">
                {item.q}
              </span>
              <ChevronDown
                size={18}
                className={`shrink-0 text-[#a83228] dark:text-[#d49a45] transition-transform duration-200 ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {isOpen && (
              <p className="pb-5 max-w-3xl text-sm sm:text-[15px] leading-relaxed text-[#0e2418]/80 dark:text-[#d5cec0]">
                {item.a}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
