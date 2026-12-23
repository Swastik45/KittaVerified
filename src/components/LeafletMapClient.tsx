'use client';

import React, { useEffect, useRef, useState } from 'react';
import { PlantationPlot } from './InteractiveMap';
import { evaluatePlantationScamRisk, AntiScamResult } from '@/lib/antiScam';
import { ShieldCheck, AlertTriangle, Layers, MapPin, ExternalLink, CheckCircle2, XCircle } from 'lucide-react';

interface LeafletMapClientProps {
  plantations: PlantationPlot[];
  onSelectPlot?: (plot: PlantationPlot) => void;
}

export default function LeafletMapClient({ plantations, onSelectPlot }: LeafletMapClientProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  const [mapTileType, setMapTileType] = useState<'SATELLITE' | 'STREET'>('SATELLITE');
  const [activePlot, setActivePlot] = useState<PlantationPlot | null>(plantations[0] || null);
  const [selectedScamAudit, setSelectedScamAudit] = useState<AntiScamResult | null>(null);

  // Initialize Leaflet Map dynamically on Client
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

      const defaultLat = plantations[0]?.latitude || 27.7172;
      const defaultLng = plantations[0]?.longitude || 85.3240;

      map = L.map(mapContainerRef.current, {
        center: [defaultLat, defaultLng],
        zoom: 7,
        zoomControl: true,
      });

      if (!isSubscribed) {
        map.remove();
        return;
      }

      mapInstanceRef.current = map;

      const stillAlive = () =>
        isSubscribed && mapInstanceRef.current === map && map.getPane('markerPane');

      const satelliteTiles = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri World Imagery',
          maxZoom: 18,
        }
      );

      const streetTiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19,
      });

      if (mapTileType === 'SATELLITE') {
        satelliteTiles.addTo(map);
      } else {
        streetTiles.addTo(map);
      }

      markersRef.current = [];

      // Add markers sync first (no await) so map teardown mid-loop can't break Leaflet panes
      const plotLayers: { plot: PlantationPlot; marker: any; polygonLayer: any }[] = [];

      for (const plot of plantations) {
        if (!stillAlive()) return;

        let markerColor = '#3b69fc';
        if (plot.status === 'PENDING') markerColor = '#f59e0b';
        if (plot.status === 'REJECTED') markerColor = '#ef4444';

        const customIcon = L.divIcon({
          className: 'custom-leaflet-marker',
          html: `
            <div style="
              background-color: ${markerColor};
              width: 24px;
              height: 24px;
              border-radius: 50%;
              border: 3px solid #000000;
              box-shadow: 0 0 12px ${markerColor};
              display: flex;
              align-items: center;
              justify-content: center;
              cursor: pointer;
            ">
              <div style="width: 8px; height: 8px; background: #ffffff; border-radius: 50%;"></div>
            </div>
          `,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });

        const marker = L.marker([plot.latitude, plot.longitude], { icon: customIcon });
        marker.addTo(map);
        markersRef.current.push(marker);

        let polygonLayer: any = null;
        if (plot.boundaryGeoJson) {
          try {
            const geo =
              typeof plot.boundaryGeoJson === 'string'
                ? JSON.parse(plot.boundaryGeoJson)
                : plot.boundaryGeoJson;
            polygonLayer = L.geoJSON(geo, {
              style: {
                color: markerColor,
                weight: 2,
                fillColor: markerColor,
                fillOpacity: 0.25,
              },
            });
            polygonLayer.addTo(map);
            markersRef.current.push(polygonLayer);
          } catch {
            // ignore invalid stored GeoJSON
          }
        }

        marker.bindPopup(
          `<div style="font-family: Mulish, sans-serif; color: #000000; width: 220px; padding: 4px;">
            <div style="font-weight: 900; font-size: 14px; margin-bottom: 4px;">${plot.title}</div>
            <div style="font-size: 11px; font-weight: 800;">Claimed: <strong>${plot.locationName}</strong></div>
            <div style="font-size: 10px; margin-top: 6px; opacity: 0.7;">Auditing geography…</div>
          </div>`
        );

        marker.on('click', () => {
          setActivePlot(plot);
          if (onSelectPlot) onSelectPlot(plot);
        });
        polygonLayer?.on('click', () => {
          setActivePlot(plot);
          if (onSelectPlot) onSelectPlot(plot);
        });

        plotLayers.push({ plot, marker, polygonLayer });
      }

      // Enrich with anti-scam colors/popups after markers exist
      for (const { plot, marker, polygonLayer } of plotLayers) {
        if (!stillAlive()) return;

        try {
          const scamResult = await evaluatePlantationScamRisk({
            latitude: plot.latitude,
            longitude: plot.longitude,
            areaHectares: plot.areaHectares,
            title: plot.title,
            locationName: plot.locationName,
          });

          if (!stillAlive()) return;

          let markerColor = '#3b69fc';
          if (scamResult.isSuspicious) markerColor = '#ef4444';
          else if (plot.status === 'PENDING') markerColor = '#f59e0b';

          const customIcon = L.divIcon({
            className: 'custom-leaflet-marker',
            html: `
              <div style="
                background-color: ${markerColor};
                width: 24px;
                height: 24px;
                border-radius: 50%;
                border: 3px solid #000000;
                box-shadow: 0 0 12px ${markerColor};
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
              ">
                <div style="width: 8px; height: 8px; background: #ffffff; border-radius: 50%;"></div>
              </div>
            `,
            iconSize: [24, 24],
            iconAnchor: [12, 12],
          });

          marker.setIcon(customIcon);
          if (polygonLayer?.setStyle) {
            polygonLayer.setStyle({
              color: markerColor,
              fillColor: markerColor,
              weight: 2,
              fillOpacity: 0.25,
            });
          }

          marker.bindPopup(`
            <div style="font-family: Mulish, sans-serif; color: #000000; width: 220px; padding: 4px;">
              <div style="font-weight: 900; font-size: 14px; margin-bottom: 4px;">${plot.title}</div>
              <div style="font-size: 11px; font-weight: 800; margin-bottom: 4px;">Claimed: <strong>${plot.locationName}</strong></div>
              <div style="font-size: 10px; font-weight: 900; margin-bottom: 8px;">Plot GPS: ${scamResult.actualAddress || 'Resolving...'}</div>
              <div style="font-size: 10px; font-weight: 900; padding: 6px 10px; border-radius: 6px; color: white; background: ${
                scamResult.isSuspicious ? '#ef4444' : '#3b69fc'
              }">
                ${scamResult.isSuspicious ? '⚠️ LOCATION MISMATCH / SCAM' : '🟢 GEOGRAPHY VERIFIED MATCH'}
              </div>
            </div>
          `);

          marker.off('click');
          marker.on('click', () => {
            setActivePlot(plot);
            setSelectedScamAudit(scamResult);
            if (onSelectPlot) onSelectPlot(plot);
          });
          polygonLayer?.off('click');
          polygonLayer?.on('click', () => {
            setActivePlot(plot);
            setSelectedScamAudit(scamResult);
            if (onSelectPlot) onSelectPlot(plot);
          });
        } catch {
          // keep default marker if audit fails
        }
      }
    }

    initLeaflet();

    return () => {
      isSubscribed = false;
      markersRef.current = [];
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {
          // ignore double-remove
        }
        mapInstanceRef.current = null;
      }
    };
  }, [plantations, mapTileType, onSelectPlot]);

  // Compute Scam Audit for Active Plot
  useEffect(() => {
    async function auditActive() {
      if (activePlot) {
        const audit = await evaluatePlantationScamRisk({
          latitude: activePlot.latitude,
          longitude: activePlot.longitude,
          areaHectares: activePlot.areaHectares,
          title: activePlot.title,
          locationName: activePlot.locationName,
        });
        setSelectedScamAudit(audit);
      }
    }
    auditActive();
  }, [activePlot]);

  return (
    <div className="w-full clamphook-card rounded-3xl p-6 border border-slate-400 dark:border-gray-800 space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-300 dark:border-gray-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#3b69fc] flex items-center justify-center text-white shadow-md">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-black dark:text-white text-base">Nepal plot map (Esri imagery)</h3>
            <p className="text-xs text-black dark:text-slate-200 font-extrabold">
              GPS boundaries · reverse-geocode audit · Sentinel-2 NDVI measured separately
            </p>
          </div>
        </div>

        {/* Tile Layer Switcher */}
        <div className="flex items-center bg-gray-200 dark:bg-[#07122a] p-1.5 rounded-xl border border-slate-400 dark:border-gray-800 text-xs font-black">
          <button
            onClick={() => setMapTileType('SATELLITE')}
            className={`px-3.5 py-1.5 rounded-lg font-black transition-all ${
              mapTileType === 'SATELLITE'
                ? 'bg-[#3b69fc] text-white shadow-md'
                : 'text-black dark:text-white hover:text-[#3b69fc]'
            }`}
          >
            🛰️ Esri Satellite Imagery
          </button>
          <button
            onClick={() => setMapTileType('STREET')}
            className={`px-3.5 py-1.5 rounded-lg font-black transition-all ${
              mapTileType === 'STREET'
                ? 'bg-[#3b69fc] text-white shadow-md'
                : 'text-black dark:text-white hover:text-[#3b69fc]'
            }`}
          >
            🗺️ OpenStreetMap Vector
          </button>
        </div>
      </div>

      {/* Map + Anti-Scam Sidebar Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-[460px]">
        {/* Leaflet Map Canvas Container */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-400 dark:border-gray-800 overflow-hidden relative min-h-[440px] z-10">
          <div ref={mapContainerRef} className="w-full h-full min-h-[440px] z-10" />

          <div className="absolute bottom-3 left-3 z-20 bg-white/95 dark:bg-[#07122a]/95 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-400 dark:border-gray-800 text-[11px] text-black dark:text-white font-mono font-black shadow-md">
            🛰️ Tile Source: {mapTileType === 'SATELLITE' ? 'Esri World Imagery (ArcGIS)' : 'OpenStreetMap Standard'}
          </div>
        </div>

        {/* Selected Plot Anti-Scam & Satellite Inspector Sidebar */}
        <div className="clamphook-card p-6 flex flex-col justify-between space-y-4">
          {activePlot ? (
              <div className="space-y-4 text-xs font-semibold">
              <div className="border-b border-white/10 pb-3 space-y-2">
                <span className="font-extrabold text-sm tracking-tight block">{activePlot.title}</span>
                <div
                  className={`portal-signal ${
                    selectedScamAudit?.isSuspicious ? 'portal-signal--block' : 'portal-signal--clear'
                  }`}
                  style={{ marginBottom: 0 }}
                >
                  <span className="portal-signal-kicker">Geographic audit</span>
                  <span className="portal-signal-title">
                    {selectedScamAudit?.isSuspicious ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    {selectedScamAudit?.isSuspicious ? 'Location mismatch' : 'Geography verified'}
                  </span>
                  <span className="portal-signal-meta">
                    {selectedScamAudit?.scamRiskScore ?? 0}% risk · Plot #{activePlot.id.slice(-6)}
                  </span>
                </div>
              </div>

              {/* Reverse Geocoding Match Card */}
              <div
                className={`portal-signal ${
                  selectedScamAudit?.isSuspicious ? 'portal-signal--block' : 'portal-signal--clear'
                }`}
              >
                <span className="portal-signal-kicker">Claim vs GPS</span>
                <div className="space-y-2 text-[11px] pt-0.5">
                  <div>
                    <span className="opacity-55 block text-[10px] font-bold uppercase tracking-wider mb-0.5">
                      Farmer claimed
                    </span>
                    <strong className="font-bold">{activePlot.locationName}</strong>
                  </div>
                  <div>
                    <span className="opacity-55 block text-[10px] font-bold uppercase tracking-wider mb-0.5">
                      Saved GPS resolves to
                    </span>
                    <strong className="font-bold">
                      {selectedScamAudit?.actualAddress || 'Resolving reverse geocoding...'}
                    </strong>
                  </div>
                  <p className="portal-signal-note pt-1">
                    If you are in Lalitpur now but this says Lumbini, this plot was registered with western Nepal
                    coordinates ({activePlot.longitude.toFixed(2)}°E). Register a new plot with GPS/polygon in Lalitpur.
                  </p>
                </div>

                {selectedScamAudit?.flags && selectedScamAudit.flags.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1">
                    {selectedScamAudit.flags.map((flag: string, idx: number) => (
                      <div key={idx} className="portal-signal-note font-mono">
                        · {flag}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Plot Technical Details */}
              <div className="space-y-2 font-mono text-black dark:text-white">
                <div className="flex justify-between py-1 border-b border-slate-300 dark:border-gray-800">
                  <span className="text-black dark:text-slate-400 font-sans font-black">GPS Coordinates:</span>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${activePlot.latitude},${activePlot.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#3b69fc] font-black hover:underline flex items-center gap-1"
                  >
                    <span>{activePlot.latitude.toFixed(4)}°, {activePlot.longitude.toFixed(4)}°</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="flex justify-between py-1 border-b border-slate-300 dark:border-gray-800">
                  <span className="text-black dark:text-slate-400 font-sans font-black">Plot Area:</span>
                  <span className="font-black text-black dark:text-white">{activePlot.areaHectares} Hectares</span>
                </div>

                <div className="flex justify-between py-1 border-b border-slate-300 dark:border-gray-800">
                  <span className="text-black dark:text-slate-400 font-sans font-black">Land Use:</span>
                  <span className="text-[#3b69fc] font-sans font-black">{activePlot.landUse || '—'}</span>
                </div>

                <div className="flex justify-between py-1 border-b border-slate-300 dark:border-gray-800">
                  <span className="text-black dark:text-slate-400 font-sans font-black">Asking Price:</span>
                  <span className="text-black dark:text-white font-black">
                    {activePlot.price != null ? `Rs ${activePlot.price.toLocaleString()} NPR` : 'On request'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center text-black dark:text-white text-xs font-black">
              Select a marker on the map to run an instant reverse-geocoding match audit.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
