'use client';

import dynamic from 'next/dynamic';
import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { ParcelPlot } from '@/types/parcel';

const ParcelPreviewMapClient = dynamic(() => import('./ParcelPreviewMapClient'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[260px] border border-white/[0.1] bg-[#080b0a] flex items-center justify-center gap-2 text-xs text-neutral-400">
      <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
      <span>Loading satellite preview…</span>
    </div>
  ),
});

interface ParcelPreviewMapProps {
  plot: ParcelPlot;
  nearbyPlots?: ParcelPlot[];
}

export default function ParcelPreviewMap({ plot, nearbyPlots = [] }: ParcelPreviewMapProps) {
  return <ParcelPreviewMapClient plot={plot} nearbyPlots={nearbyPlots} />;
}
