'use client';

import dynamic from 'next/dynamic';
import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { ParcelPlot } from '@/types/parcel';

const ParcelMapClient = dynamic(() => import('./ParcelMapClient'), {
  ssr: false,
  loading: () => (
    <div className="w-full min-h-[420px] sm:min-h-[480px] border border-white/[0.12] bg-[#080b0a] p-12 text-center text-neutral-400 text-xs flex items-center justify-center gap-3">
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
