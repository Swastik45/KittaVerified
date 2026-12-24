'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Layers, MapPin, ShieldCheck, Clock, XCircle } from 'lucide-react';
import type { ParcelPlot } from '@/types/parcel';

interface ParcelMapClientProps {
  listings: ParcelPlot[];
  onSelectPlot?: (plot: ParcelPlot) => void;
}

function getStatusColor(status: ParcelPlot['status']): string {
  if (status === 'VERIFIED') return '#34d399';
  if (status === 'REJECTED') return '#f87171';
  return '#fbbf24';
}

function getStatusLabel(plot: ParcelPlot): string {
  if (plot.listingStatus === 'LIVE') return 'Live';
  if (plot.status === 'VERIFIED') return 'Verified';
  if (plot.status === 'REJECTED') return 'Rejected';
  return 'Pending review';
}

export default function ParcelMapClient({ listings, onSelectPlot }: ParcelMapClientProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);

  const [mapTileType, setMapTileType] = useState<'SATELLITE' | 'STREET'>('SATELLITE');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'VERIFIED' | 'PENDING'>('ALL');
  const [activePlot, setActivePlot] = useState<ParcelPlot | null>(listings[0] || null);

  const visibleListings = listings.filter((plot) => {
    if (statusFilter === 'ALL') return true;
    return plot.status === statusFilter;
  });

  useEffect(() => {
    if (visibleListings.length === 0) {
      setActivePlot(null);
      return;
    }
    if (!activePlot || !visibleListings.some((p) => p.id === activePlot.id)) {
      setActivePlot(visibleListings[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, listings]);

  useEffect(() => {
    let isSubscribed = true;
    let map: any = null;

    async function initLeaflet() {
      if (typeof window === 'undefined' || !mapContainerRef.current) return;

      if (!document.getElementById('leaflet-css')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }

      const L = (await import('leaflet')).default;
      if (!isSubscribed || !mapContainerRef.current) return;

      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      const defaultLat = visibleListings[0]?.latitude ?? 27.7172;
      const defaultLng = visibleListings[0]?.longitude ?? 85.324;

      map = L.map(mapContainerRef.current, {
        center: [defaultLat, defaultLng],
        zoom: visibleListings.length > 0 ? 9 : 7,
        zoomControl: true,
      });

      if (!isSubscribed) {
        map.remove();
        return;
      }

      mapInstanceRef.current = map;

      const tileLayer =
        mapTileType === 'SATELLITE'
          ? L.tileLayer(
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
              { attribution: 'Tiles &copy; Esri World Imagery', maxZoom: 18 }
            )
          : L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
              attribution: '&copy; OpenStreetMap',
              maxZoom: 19,
            });

      tileLayer.addTo(map);

      const boundsPoints: [number, number][] = [];

      for (const plot of visibleListings) {
        const color = getStatusColor(plot.status);
        const isSelected = activePlot?.id === plot.id;

        const icon = L.divIcon({
          className: 'kv-leaflet-marker',
          html: `
            <div style="
              background-color: ${color};
              width: ${isSelected ? 22 : 16}px;
              height: ${isSelected ? 22 : 16}px;
              border-radius: 50%;
              border: 2px solid #0b0e0d;
              box-shadow: 0 0 ${isSelected ? 14 : 8}px ${color};
              cursor: pointer;
            "></div>
          `,
          iconSize: isSelected ? [22, 22] : [16, 16],
          iconAnchor: isSelected ? [11, 11] : [8, 8],
        });

        const marker = L.marker([plot.latitude, plot.longitude], { icon }).addTo(map);
        boundsPoints.push([plot.latitude, plot.longitude]);

        marker.bindPopup(`
          <div style="font-family: system-ui, sans-serif; color: #111827; min-width: 180px;">
            <div style="font-weight: 700; font-size: 13px; margin-bottom: 2px;">${plot.title}</div>
            <div style="font-size: 11px; color: #4b5563;">${plot.locationName}</div>
            <div style="font-size: 11px; margin-top: 6px; font-weight: 600;">
              ${plot.measuredAreaHectares ?? plot.areaHectares} ha · ${getStatusLabel(plot)}
            </div>
          </div>
        `);

        marker.on('click', () => {
          setActivePlot(plot);
          onSelectPlot?.(plot);
        });

        if (plot.boundaryGeoJson) {
          try {
            const geo =
              typeof plot.boundaryGeoJson === 'string'
                ? JSON.parse(plot.boundaryGeoJson)
                : plot.boundaryGeoJson;
            const polygon = L.geoJSON(geo, {
              style: {
                color,
                weight: isSelected ? 2.5 : 1.5,
                fillColor: color,
                fillOpacity: isSelected ? 0.3 : 0.16,
              },
            }).addTo(map);
            polygon.on('click', () => {
              setActivePlot(plot);
              onSelectPlot?.(plot);
            });
          } catch {
            // ignore invalid stored GeoJSON
          }
        }
      }

      if (boundsPoints.length > 1) {
        map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 14 });
      }
    }

    initLeaflet();

    return () => {
      isSubscribed = false;
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {
          // ignore double-remove
        }
        mapInstanceRef.current = null;
      }
    };
  }, [visibleListings, mapTileType, activePlot?.id, onSelectPlot]);

  return (
    <div className="w-full rounded-xl border border-white/[0.08] bg-[#101412]/80 overflow-hidden">
      {/* Toolbar */}
      <div className="px-4 py-3 sm:px-5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Layers className="w-4 h-4 text-emerald-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">Parcel map</h3>
            <p className="text-[11px] text-neutral-400">
              {visibleListings.length} parcel{visibleListings.length === 1 ? '' : 's'} shown · boundaries are owner-declared
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-white/[0.08] bg-[#0b0e0d] p-0.5 text-xs">
            {(
              [
                ['ALL', `All (${listings.length})`],
                ['VERIFIED', 'Verified'],
                ['PENDING', 'Pending'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  statusFilter === key
                    ? 'bg-white/[0.1] text-white'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center rounded-lg border border-white/[0.08] bg-[#0b0e0d] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMapTileType('SATELLITE')}
              className={`px-2.5 py-1 rounded-md font-medium transition ${
                mapTileType === 'SATELLITE'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              Satellite
            </button>
            <button
              type="button"
              onClick={() => setMapTileType('STREET')}
              className={`px-2.5 py-1 rounded-md font-medium transition ${
                mapTileType === 'STREET'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              Street
            </button>
          </div>
        </div>
      </div>

      {/* Map + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3">
        <div className="lg:col-span-2 relative min-h-[420px] border-b lg:border-b-0 lg:border-r border-white/[0.08]">
          <div ref={mapContainerRef} className="w-full h-full min-h-[420px] z-10" />
          <div className="absolute bottom-3 left-3 z-20 rounded-md border border-white/[0.12] bg-[#0b0e0d]/90 backdrop-blur px-2.5 py-1 text-[10px] font-mono text-neutral-300">
            {mapTileType === 'SATELLITE' ? 'Esri World Imagery' : 'OpenStreetMap'}
          </div>
        </div>

        <aside className="p-4 sm:p-5 flex flex-col justify-between bg-[#0c0f0e]/60">
          {activePlot ? (
            <div className="space-y-4">
              <div className="space-y-2 border-b border-white/[0.06] pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                      activePlot.status === 'VERIFIED'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : activePlot.status === 'REJECTED'
                          ? 'border-red-500/30 bg-red-500/10 text-red-300'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                    }`}
                  >
                    {activePlot.status === 'VERIFIED' ? (
                      <ShieldCheck className="w-3 h-3" />
                    ) : activePlot.status === 'REJECTED' ? (
                      <XCircle className="w-3 h-3" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                    {getStatusLabel(activePlot)}
                  </span>
                  <span className="font-mono text-[10px] text-neutral-500">
                    #{activePlot.id.slice(-6)}
                  </span>
                </div>
                <h4 className="text-base font-semibold text-white">{activePlot.title}</h4>
                <p className="text-xs text-neutral-400">{activePlot.locationName}</p>
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-3 py-1 border-b border-white/[0.06]">
                  <dt className="text-neutral-500">Area</dt>
                  <dd className="font-mono text-neutral-200">
                    {activePlot.measuredAreaHectares ?? activePlot.areaHectares} ha
                  </dd>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-white/[0.06]">
                  <dt className="text-neutral-500">Land use</dt>
                  <dd className="text-neutral-200">{activePlot.landUse || '—'}</dd>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-white/[0.06]">
                  <dt className="text-neutral-500">Asking price</dt>
                  <dd className="font-mono text-emerald-300">
                    {activePlot.price != null ? `Rs ${activePlot.price.toLocaleString()} NPR` : 'On request'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-white/[0.06]">
                  <dt className="text-neutral-500">Documents</dt>
                  <dd className="text-neutral-200">
                    {activePlot.landVerification?.status || 'Not submitted'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-white/[0.06]">
                  <dt className="text-neutral-500">Coordinates</dt>
                  <dd>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${activePlot.latitude},${activePlot.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-emerald-300 hover:underline"
                    >
                      {activePlot.latitude.toFixed(4)}°, {activePlot.longitude.toFixed(4)}°
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </dd>
                </div>
              </dl>

              {activePlot.owner && (
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-xs">
                  <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-0.5">
                    Owner
                  </div>
                  <div className="font-medium text-white">{activePlot.owner.name}</div>
                  {activePlot.owner.companyName && (
                    <div className="text-neutral-400">{activePlot.owner.companyName}</div>
                  )}
                </div>
              )}

              {activePlot.description && (
                <p className="text-xs text-neutral-400 leading-relaxed">{activePlot.description}</p>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full min-h-[240px] text-center text-xs text-neutral-500 gap-2">
              <MapPin className="w-6 h-6 text-neutral-600" />
              <p>No parcels match the current filter.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
