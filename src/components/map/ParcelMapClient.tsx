'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, MapPin, ShieldCheck, Clock, XCircle } from 'lucide-react';
import type { ParcelPlot } from '@/types/parcel';

interface ParcelMapClientProps {
  listings: ParcelPlot[];
  onSelectPlot?: (plot: ParcelPlot) => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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
  const leafletRef = useRef<any>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const overlayGroupRef = useRef<any>(null);
  const onSelectPlotRef = useRef(onSelectPlot);
  onSelectPlotRef.current = onSelectPlot;
  const lastFitKeyRef = useRef<string>('');

  const [mapReady, setMapReady] = useState(false);
  const [mapTileType, setMapTileType] = useState<'SATELLITE' | 'STREET'>('SATELLITE');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'VERIFIED' | 'PENDING'>('ALL');
  const [activePlot, setActivePlot] = useState<ParcelPlot | null>(listings[0] || null);

  const visibleListings = useMemo(
    () =>
      listings.filter((plot) => {
        if (statusFilter === 'ALL') return true;
        return plot.status === statusFilter;
      }),
    [listings, statusFilter]
  );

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

  // 1. Initialize Leaflet ONCE — never destroy/rebuild on filter, data load, or marker click
  useEffect(() => {
    let alive = true;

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
      if (!alive || !mapContainerRef.current) return;

      leafletRef.current = L;

      const map = L.map(mapContainerRef.current, {
        center: [27.7172, 85.324],
        zoom: 7,
        zoomControl: true,
        fadeAnimation: true,
      });

      mapInstanceRef.current = map;
      overlayGroupRef.current = L.layerGroup().addTo(map);
      setMapReady(true);
    }

    initLeaflet();

    return () => {
      alive = false;
      tileLayerRef.current = null;
      overlayGroupRef.current = null;
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {
          // ignore double-remove
        }
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // 2. Swap only the tile layer when toggling Satellite / Street (zero map rebuild)
  useEffect(() => {
    if (!mapReady || !leafletRef.current || !mapInstanceRef.current) return;
    const L = leafletRef.current;
    const map = mapInstanceRef.current;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    const layer =
      mapTileType === 'SATELLITE'
        ? L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            { attribution: 'Tiles &copy; Esri World Imagery', maxZoom: 18 }
          )
        : L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap',
            maxZoom: 19,
          });

    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [mapReady, mapTileType]);

  // 3. Redraw markers & polygons inside the existing LayerGroup (zero white flash)
  useEffect(() => {
    if (!mapReady || !leafletRef.current || !mapInstanceRef.current || !overlayGroupRef.current) return;
    const L = leafletRef.current;
    const map = mapInstanceRef.current;
    const group = overlayGroupRef.current;

    group.clearLayers();
    const boundsPoints: [number, number][] = [];

    for (const plot of visibleListings) {
      const color = getStatusColor(plot.status);
      const isSelected = activePlot?.id === plot.id;

      const icon = L.divIcon({
        className: 'kv-leaflet-marker',
        html: `
          <div style="
            background-color: ${color};
            width: ${isSelected ? 22 : 14}px;
            height: ${isSelected ? 22 : 14}px;
            border-radius: 50%;
            border: 2px solid #080b0a;
            box-shadow: 0 0 ${isSelected ? 16 : 8}px ${color};
            cursor: pointer;
          "></div>
        `,
        iconSize: isSelected ? [22, 22] : [14, 14],
        iconAnchor: isSelected ? [11, 11] : [7, 7],
      });

      const marker = L.marker([plot.latitude, plot.longitude], { icon }).addTo(group);
      boundsPoints.push([plot.latitude, plot.longitude]);

      marker.bindPopup(`
        <div style="font-family: system-ui, sans-serif; color: #111827; min-width: 180px;">
          <div style="font-weight: 700; font-size: 13px; margin-bottom: 2px;">${escapeHtml(plot.title)}</div>
          <div style="font-size: 11px; color: #4b5563;">${escapeHtml(plot.locationName)}</div>
          <div style="font-size: 11px; margin-top: 6px; font-weight: 600;">
            ${escapeHtml(String(plot.measuredAreaHectares ?? plot.areaHectares))} ha · ${escapeHtml(getStatusLabel(plot))}
          </div>
        </div>
      `);

      marker.on('click', () => {
        setActivePlot(plot);
        onSelectPlotRef.current?.(plot);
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
          }).addTo(group);
          polygon.on('click', () => {
            setActivePlot(plot);
            onSelectPlotRef.current?.(plot);
          });
        } catch {
          // ignore invalid stored GeoJSON
        }
      }
    }

    const fitKey = `${statusFilter}:${visibleListings.map((p) => p.id).join(',')}`;
    if (boundsPoints.length > 0 && fitKey !== lastFitKeyRef.current) {
      lastFitKeyRef.current = fitKey;
      if (boundsPoints.length > 1) {
        map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 14, animate: false });
      } else {
        map.setView(boundsPoints[0], 11, { animate: false });
      }
    }
  }, [mapReady, visibleListings, activePlot?.id, statusFilter]);

  return (
    <div className="w-full border border-white/[0.12] bg-[#080b0a]">
      {/* Toolbar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.1] flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-neutral-300">
            {visibleListings.length} parcel{visibleListings.length === 1 ? '' : 's'} plotted
          </span>
          <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-500">
            · owner-declared boundaries
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.14em]">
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
                className={`pb-0.5 transition-colors border-b ${
                  statusFilter === key
                    ? 'text-white border-emerald-400'
                    : 'text-neutral-500 border-transparent hover:text-neutral-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="pl-4 border-l border-white/[0.12] flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.14em]">
            <button
              type="button"
              onClick={() => setMapTileType('SATELLITE')}
              className={`pb-0.5 transition-colors border-b ${
                mapTileType === 'SATELLITE'
                  ? 'text-white border-emerald-400'
                  : 'text-neutral-500 border-transparent hover:text-neutral-200'
              }`}
            >
              Satellite
            </button>
            <button
              type="button"
              onClick={() => setMapTileType('STREET')}
              className={`pb-0.5 transition-colors border-b ${
                mapTileType === 'STREET'
                  ? 'text-white border-emerald-400'
                  : 'text-neutral-500 border-transparent hover:text-neutral-200'
              }`}
            >
              Street
            </button>
          </div>
        </div>
      </div>

      {/* Map + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3">
        <div
          className="lg:col-span-2 relative min-h-[420px] sm:min-h-[480px] border-b lg:border-b-0 lg:border-r border-white/[0.1]"
          style={{ backgroundColor: '#0b110f' }}
        >
          <div
            ref={mapContainerRef}
            className="w-full h-full min-h-[420px] sm:min-h-[480px] z-10"
            style={{ backgroundColor: '#0b110f' }}
          />
          <div className="absolute bottom-3 left-3 z-20 border border-white/[0.15] bg-[#080b0a]/90 backdrop-blur px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-300">
            {mapTileType === 'SATELLITE' ? 'Esri World Imagery' : 'OpenStreetMap'}
          </div>
        </div>

        <aside className="p-5 sm:p-6 flex flex-col justify-between bg-[#0a0e0d]">
          {activePlot ? (
            <div className="space-y-6">
              <div className="space-y-2 border-b border-white/[0.1] pb-5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] ${
                      activePlot.status === 'VERIFIED'
                        ? 'text-emerald-300'
                        : activePlot.status === 'REJECTED'
                          ? 'text-red-300'
                          : 'text-amber-300'
                    }`}
                  >
                    {activePlot.status === 'VERIFIED' ? (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    ) : activePlot.status === 'REJECTED' ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    {getStatusLabel(activePlot)}
                  </span>
                  <span className="font-mono text-[10px] text-neutral-500">
                    #{activePlot.id.slice(-6)}
                  </span>
                </div>
                <h4 className="text-xl font-bold text-white tracking-tight">{activePlot.title}</h4>
                <p className="text-xs text-neutral-400">{activePlot.locationName}</p>
              </div>

              <dl className="space-y-3 text-xs">
                <div className="flex justify-between gap-3 pb-2.5 border-b border-white/[0.08]">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                    Area
                  </dt>
                  <dd className="font-mono text-white tabular-nums">
                    {activePlot.measuredAreaHectares ?? activePlot.areaHectares} ha
                  </dd>
                </div>
                <div className="flex justify-between gap-3 pb-2.5 border-b border-white/[0.08]">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                    Land use
                  </dt>
                  <dd className="text-neutral-200">{activePlot.landUse || '—'}</dd>
                </div>
                <div className="flex justify-between gap-3 pb-2.5 border-b border-white/[0.08]">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                    Asking price
                  </dt>
                  <dd className="font-mono font-bold text-emerald-300 tabular-nums">
                    {activePlot.price != null ? `Rs ${activePlot.price.toLocaleString()}` : 'On request'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 pb-2.5 border-b border-white/[0.08]">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                    Documents
                  </dt>
                  <dd className="font-mono uppercase text-[11px] text-neutral-200">
                    {activePlot.landVerification?.status || 'Not submitted'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 pb-2.5 border-b border-white/[0.08]">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                    Coordinates
                  </dt>
                  <dd>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${activePlot.latitude},${activePlot.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-emerald-300 hover:text-white transition-colors tabular-nums"
                    >
                      {activePlot.latitude.toFixed(4)}°, {activePlot.longitude.toFixed(4)}°
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </dd>
                </div>
              </dl>

              {activePlot.owner && (
                <div className="border-l-2 border-emerald-400/60 pl-3.5 py-1 text-xs">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-500">
                    Owner
                  </div>
                  <div className="font-semibold text-white mt-0.5">{activePlot.owner.name}</div>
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
              <MapPin className="w-5 h-5 text-neutral-600" />
              <p>No parcels match the current filter.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
