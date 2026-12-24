'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { ParcelPlot } from '@/types/parcel';

interface ParcelPreviewMapClientProps {
  plot: ParcelPlot;
  nearbyPlots: ParcelPlot[];
}

export default function ParcelPreviewMapClient({
  plot,
  nearbyPlots,
}: ParcelPreviewMapClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const [tileType, setTileType] = useState<'SATELLITE' | 'STREET'>('SATELLITE');

  useEffect(() => {
    let alive = true;

    async function init() {
      if (typeof window === 'undefined' || !containerRef.current) return;

      if (!document.getElementById('leaflet-css')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }

      const L = (await import('leaflet')).default;
      if (!alive || !containerRef.current) return;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const map = L.map(containerRef.current, {
        center: [plot.latitude, plot.longitude],
        zoom: 16,
        zoomControl: true,
        attributionControl: false,
      });
      mapRef.current = map;

      const tiles =
        tileType === 'SATELLITE'
          ? L.tileLayer(
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
              { maxZoom: 19 }
            )
          : L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 });
      tiles.addTo(map);

      // Show nearby existing parcels faintly so admin can check borders & overlaps
      for (const other of nearbyPlots) {
        if (other.id === plot.id || !other.boundaryGeoJson) continue;
        try {
          const geo =
            typeof other.boundaryGeoJson === 'string'
              ? JSON.parse(other.boundaryGeoJson)
              : other.boundaryGeoJson;
          L.geoJSON(geo, {
            style: {
              color: '#fbbf24',
              weight: 1.5,
              dashArray: '4 4',
              fillColor: '#fbbf24',
              fillOpacity: 0.12,
            },
          })
            .bindTooltip(`Existing: ${other.title}`, { sticky: true })
            .addTo(map);
        } catch {
          // ignore malformed stored geometry
        }
      }

      // Focus polygon (pending submission) in bright emerald
      let fitted = false;
      if (plot.boundaryGeoJson) {
        try {
          const geo =
            typeof plot.boundaryGeoJson === 'string'
              ? JSON.parse(plot.boundaryGeoJson)
              : plot.boundaryGeoJson;
          const layer = L.geoJSON(geo, {
            style: {
              color: '#34d399',
              weight: 3,
              fillColor: '#10b981',
              fillOpacity: 0.25,
            },
          }).addTo(map);
          const bounds = layer.getBounds();
          if (bounds.isValid()) {
            map.fitBounds(bounds, { padding: [32, 32], maxZoom: 18 });
            fitted = true;
          }
        } catch {
          // ignore invalid geo
        }
      }

      if (!fitted) {
        L.circleMarker([plot.latitude, plot.longitude], {
          radius: 7,
          color: '#060a08',
          weight: 2,
          fillColor: '#34d399',
          fillOpacity: 1,
        }).addTo(map);
      }
    }

    init();

    return () => {
      alive = false;
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch {
          // ignore double-remove
        }
        mapRef.current = null;
      }
    };
  }, [plot, nearbyPlots, tileType]);

  return (
    <div className="border border-white/[0.12] bg-[#080b0a] overflow-hidden">
      <div className="px-3 py-2 border-b border-white/[0.1] flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.14em]">
        <div className="flex items-center gap-3 text-neutral-400">
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <span className="w-2 h-2 bg-emerald-400 inline-block" />
            Submitted plot
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300/90">
            <span className="w-2 h-2 border border-amber-300 inline-block" />
            Adjacent parcels
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTileType('SATELLITE')}
            className={`border-b ${
              tileType === 'SATELLITE'
                ? 'text-white border-emerald-400'
                : 'text-neutral-500 border-transparent hover:text-neutral-200'
            }`}
          >
            Satellite
          </button>
          <button
            type="button"
            onClick={() => setTileType('STREET')}
            className={`border-b ${
              tileType === 'STREET'
                ? 'text-white border-emerald-400'
                : 'text-neutral-500 border-transparent hover:text-neutral-200'
            }`}
          >
            Street
          </button>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${plot.latitude},${plot.longitude}`}
            target="_blank"
            rel="noreferrer"
            className="text-emerald-300 hover:text-white inline-flex items-center gap-1"
          >
            Maps <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>
      </div>
      <div ref={containerRef} className="w-full h-[260px] z-10" />
    </div>
  );
}
