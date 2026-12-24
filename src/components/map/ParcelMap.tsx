'use client';

import dynamic from 'next/dynamic';
import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { ParcelPlot } from '@/types/parcel';

const ParcelMapClient = dynamic(() => import('./ParcelMapClient'), {
  ssr: false,
  loading: () => (
    <div className="w-full min-h-[420px] rounded-xl border border-white/[0.08] bg-[#101412]/80 p-12 text-center text-neutral-400 text-xs flex items-center justify-center gap-3">
      <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
      <span>Loading parcel map…</span>
    </div>
  ),
});

interface ParcelMapProps {
  listings: ParcelPlot[];
  onSelectPlot?: (plot: ParcelPlot) => void;
}

export default function ParcelMap({ listings, onSelectPlot }: ParcelMapProps) {
  return <ParcelMapClient listings={listings} onSelectPlot={onSelectPlot} />;
}
