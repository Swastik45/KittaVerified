'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, MapPin } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import PlotBoundaryDrawer, { BoundaryChange } from '@/components/map/PlotBoundaryDrawer';
import Toast from '@/components/ui/Toast';
import { isOwnerRole, useSession } from '@/hooks/useSession';
import { formatBigha, formatRopani, polygonPerimeterMeters } from '@/lib/landUnits';
import { districtsMatch } from '@/lib/district';
import type { LandDocumentKey } from '@/types/parcel';

type LandDocumentUpload = { fileKey: string | null; fileName: string; uploading: boolean };
type LandDocumentUploads = Record<LandDocumentKey, LandDocumentUpload>;

const EMPTY_DOCUMENTS: LandDocumentUploads = {
  lalpurja: { fileKey: null, fileName: '', uploading: false },
  citizenship: { fileKey: null, fileName: '', uploading: false },
  naksa: { fileKey: null, fileName: '', uploading: false },
  taxReceipt: { fileKey: null, fileName: '', uploading: false },
};

const DOCUMENT_FIELDS: readonly [LandDocumentKey, string][] = [
  ['lalpurja', 'Lalpurja / land title'],
  ['citizenship', 'Owner citizenship document'],
  ['naksa', 'Napi map / parcel map'],
  ['taxReceipt', 'Land tax receipt'],
];

const inputClass =
  'w-full rounded-sm bg-white dark:bg-[#08130e] border border-[#0e2418]/25 dark:border-[#f5f0e6]/25 px-3 py-2.5 text-sm text-[#0e2418] dark:text-[#f5f0e6] placeholder:text-[#0e2418]/45 dark:placeholder:text-[#b8b09f] focus:border-[#a83228] dark:focus:border-[#e6b35a] focus:outline-none transition-colors';

const labelClass = 'block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#0e2418]/75 dark:text-[#d5cec0] mb-1.5';

export default function ListParcelPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useSession();

  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [areaHectares, setAreaHectares] = useState('');
  const [landUse, setLandUse] = useState('');
  const [price, setPrice] = useState('');
  const [district, setDistrict] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [wardNo, setWardNo] = useState('');
  const [kittaNo, setKittaNo] = useState('');
  const [sheetNo, setSheetNo] = useState('');
  const [ownerCitizenshipNo, setOwnerCitizenshipNo] = useState('');
  const [documents, setDocuments] = useState<LandDocumentUploads>(EMPTY_DOCUMENTS);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [boundaryGeoJson, setBoundaryGeoJson] = useState<GeoJSON.Polygon | null>(null);
  const [measuredAreaHa, setMeasuredAreaHa] = useState<number | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    lat: number;
    lng: number;
    nonce: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [districtCheck, setDistrictCheck] = useState<
    | { state: 'idle' }
    | { state: 'checking' }
    | { state: 'match'; detected: string }
    | { state: 'mismatch'; detected: string }
    | { state: 'unknown' }
  >({ state: 'idle' });

  useEffect(() => {
    if (authLoading || !user) return;
    if (!isOwnerRole(user.role)) {
      router.replace('/dashboard');
    }
  }, [authLoading, user, router]);

  const handleBoundaryChange = (value: BoundaryChange) => {
    setBoundaryGeoJson(value.geoJson);
    setMeasuredAreaHa(value.measuredAreaHectares);
    if (value.centroid) {
      setLatitude(value.centroid.lat.toFixed(6));
      setLongitude(value.centroid.lng.toFixed(6));
    }
    if (value.measuredAreaHectares != null && !areaHectares.trim()) {
      setAreaHectares(String(value.measuredAreaHectares));
    }
  };

  const handleGpsFix = (coords: { lat: number; lng: number }) => {
    setLatitude(coords.lat.toFixed(6));
    setLongitude(coords.lng.toFixed(6));
  };

  const handleGpsPlace = (place: { shortLabel: string; regionHint?: string | null }) => {
    if (!locationName.trim()) {
      setLocationName(place.shortLabel);
    }
  };

  const handleLocateDeclaredArea = async () => {
    if (!district.trim() || !municipality.trim()) {
      setMessage({
        type: 'error',
        text: 'Enter district and municipality first so the map can centre on your declared area.',
      });
      return;
    }
    setLocating(true);
    setMessage(null);
    try {
      const q = encodeURIComponent(`${municipality.trim()}, ${district.trim()}, Nepal`);
      const res = await fetch(`/api/geo/search?q=${q}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not locate declared area.');
      const first = data.results?.[0];
      if (!first) {
        throw new Error('Declared area not found. Check district and municipality spelling.');
      }
      setFocusRequest({ lat: first.lat, lng: first.lng, nonce: Date.now() });
      if (!locationName.trim()) setLocationName(first.label);
      setMessage({
        type: 'success',
        text: `Map centred on ${first.label}. Trace your parcel boundary below.`,
      });
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Could not locate declared area.' });
    } finally {
      setLocating(false);
    }
  };

  const handleDocumentPick = async (
    documentType: LandDocumentKey,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setDocuments((cur) => ({
      ...cur,
      [documentType]: { fileKey: null, fileName: file.name, uploading: true },
    }));
    setUploadingDoc(true);
    setMessage(null);
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('documentType', documentType);
      const res = await fetch('/api/uploads/land-title', { method: 'POST', body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setDocuments((cur) => ({
        ...cur,
        [documentType]: {
          fileKey: data.fileKey,
          fileName: data.fileName || file.name,
          uploading: false,
        },
      }));
    } catch (err: any) {
      setDocuments((cur) => ({
        ...cur,
        [documentType]: { fileKey: null, fileName: '', uploading: false },
      }));
      setMessage({ type: 'error', text: err?.message || 'Document upload failed.' });
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSubmitPlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);

    if (!boundaryGeoJson) {
      setMessage({ type: 'error', text: 'Draw the parcel boundary on the map first (Step 02).' });
      setSubmitting(false);
      return;
    }
    if (Object.values(documents).some((doc) => !doc.fileKey || doc.uploading)) {
      setMessage({
        type: 'error',
        text: 'Upload all four required land verification documents first.',
      });
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          locationName,
          latitude,
          longitude,
          areaHectares: areaHectares || measuredAreaHa,
          landUse,
          price: price === '' ? null : Number(price),
          boundaryGeoJson,
          landVerification: {
            district,
            municipality,
            wardNo,
            kittaNo,
            sheetNo,
            ownerCitizenshipNo,
            lalpurjaFileKey: documents.lalpurja.fileKey,
            citizenshipFileKey: documents.citizenship.fileKey,
            naksaFileKey: documents.naksa.fileKey,
            taxReceiptFileKey: documents.taxReceipt.fileKey,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit parcel.');

      setMessage({
        type: 'success',
        text: `${data.message} Track verification status on your overview.`,
      });
      setTitle('');
      setDescription('');
      setLocationName('');
      setLatitude('');
      setLongitude('');
      setAreaHectares('');
      setLandUse('');
      setPrice('');
      setDistrict('');
      setMunicipality('');
      setWardNo('');
      setKittaNo('');
      setSheetNo('');
      setOwnerCitizenshipNo('');
      setDocuments(EMPTY_DOCUMENTS);
      setBoundaryGeoJson(null);
      setMeasuredAreaHa(null);
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Parcel submission failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!boundaryGeoJson || !latitude || !longitude || !district.trim()) {
      setDistrictCheck({ state: 'idle' });
      return;
    }
    let cancelled = false;
    setDistrictCheck({ state: 'checking' });
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geo/reverse?lat=${latitude}&lng=${longitude}`);
        if (!res.ok) {
          if (!cancelled) setDistrictCheck({ state: 'unknown' });
          return;
        }
        const data = await res.json();
        const detected = String(data.district || '').trim();
        if (!detected) {
          if (!cancelled) setDistrictCheck({ state: 'unknown' });
          return;
        }
        if (cancelled) return;
        setDistrictCheck(
          districtsMatch(detected, district.trim())
            ? { state: 'match', detected }
            : { state: 'mismatch', detected }
        );
      } catch {
        if (!cancelled) setDistrictCheck({ state: 'unknown' });
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [boundaryGeoJson, latitude, longitude, district]);

  const uploadedCount = Object.values(documents).filter((d) => d.fileKey).length;
  const deedAreaHa = Number(areaHectares) > 0 ? Number(areaHectares) : null;
  const activeAreaHa = measuredAreaHa ?? deedAreaHa;
  const areaDiffPct =
    deedAreaHa != null && measuredAreaHa != null
      ? Math.round(((measuredAreaHa - deedAreaHa) / deedAreaHa) * 100)
      : null;
  const perimeterM = polygonPerimeterMeters(boundaryGeoJson);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4efe4] dark:bg-[#08130e] text-[#0e2418] dark:text-[#f5f0e6] font-sans relative overflow-x-clip transition-colors duration-200">
      <div className="relative z-10 flex flex-col flex-1">
      <AppHeader user={user} backHref="/dashboard" backLabel="Overview" subtitle="New filing" />

      <main className="max-w-5xl w-full mx-auto px-5 sm:px-8 py-10 sm:py-14 flex-1 space-y-12">
        <section className="space-y-3 bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm p-6 sm:p-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#a83228] dark:text-[#e6b35a]">
            [ NEW PARCEL FILING ]
          </p>
          <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.05] tracking-tight">
            Start with your lalpurja.
          </h1>
          <p className="text-sm text-[#0e2418]/75 dark:text-[#d5cec0] max-w-xl leading-relaxed">
            Upload the four registry documents first, then trace the boundary inside your declared district.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/65 dark:text-[#b8b09f]">
            <span className="text-[#a83228] dark:text-[#e6b35a]">Uploaded</span>
            <span>→</span>
            <span>Under review</span>
            <span>→</span>
            <span>Verified / Rejected with reason</span>
          </div>
        </section>

        <Toast message={message} onDismiss={() => setMessage(null)} />

        <form onSubmit={handleSubmitPlot} className="space-y-14">
          {/* Step 01 */}
          <section className="bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm p-6 sm:p-8 space-y-8">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] text-[#a83228] dark:text-[#e6b35a] tracking-[0.2em]">01</span>
                <h2 className="text-2xl font-bold tracking-tight text-[#0e2418] dark:text-[#f5f0e6] mt-1">
                  Parcel record &amp; documents
                </h2>
              </div>
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#0e2418]/75 dark:text-[#d5cec0]">
                {uploadedCount} / 4 files uploaded
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              <div className="sm:col-span-2">
                <label className={labelClass}>Parcel title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Lower terrace, riverside field"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={`${labelClass} text-[#a83228] dark:text-[#e6b35a]`}>District *</label>
                <input
                  required
                  maxLength={100}
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="e.g. Rupandehi"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={`${labelClass} text-[#a83228] dark:text-[#e6b35a]`}>Municipality *</label>
                <input
                  required
                  maxLength={100}
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                  placeholder="e.g. Siyari"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={`${labelClass} text-[#a83228] dark:text-[#e6b35a]`}>Ward number *</label>
                <input
                  required
                  inputMode="numeric"
                  pattern="[1-9][0-9]{0,2}"
                  maxLength={3}
                  value={wardNo}
                  onChange={(e) => setWardNo(e.target.value)}
                  placeholder="e.g. 6"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={`${labelClass} text-[#a83228] dark:text-[#e6b35a]`}>Kitta number *</label>
                <input
                  required
                  maxLength={64}
                  value={kittaNo}
                  onChange={(e) => setKittaNo(e.target.value)}
                  placeholder="e.g. 142 (or 142/ka)"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>Sheet number</label>
                <input
                  maxLength={64}
                  value={sheetNo}
                  onChange={(e) => setSheetNo(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={`${labelClass} text-[#a83228] dark:text-[#e6b35a]`}>Owner citizenship no. *</label>
                <input
                  required
                  maxLength={64}
                  autoComplete="off"
                  value={ownerCitizenshipNo}
                  onChange={(e) => setOwnerCitizenshipNo(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>Location label *</label>
                <input
                  type="text"
                  required
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="Siyari-06, Rupandehi"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  Area (ha) *{' '}
                  {measuredAreaHa != null && (
                    <span className="text-[#a83228] dark:text-[#e6b35a]">· measured</span>
                  )}
                </label>
                <input
                  type="number"
                  required
                  step="0.01"
                  value={areaHectares}
                  onChange={(e) => setAreaHectares(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>Land use</label>
                <input
                  type="text"
                  value={landUse}
                  onChange={(e) => setLandUse(e.target.value)}
                  placeholder="Agricultural, residential"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Asking price (NPR, optional)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="Blank = on request"
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div className="sm:col-span-2 pt-4">
                <div className={`${labelClass} mb-2`}>
                  Required documents · private vault · max 8 MB each
                </div>
                <p className="text-[11px] text-[#0e2418]/65 dark:text-[#b8b09f] leading-relaxed mb-3">
                  Stored privately in an encrypted bucket — only you and assigned admins can open them via 60-second signed links. You may add a subtle <strong className="text-neutral-200">&ldquo;For KittaVerified verification only&rdquo;</strong> watermark and redact unrelated family IDs before uploading.
                </p>
                <div className="border-t border-white/[0.1]">
                  {DOCUMENT_FIELDS.map(([docType, label], idx) => (
                    <div
                      key={docType}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 border-b border-white/[0.1]"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <span className="font-mono text-[10px] text-[#0e2418]/55 dark:text-[#b8b09f]">
                          0{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#0e2418] dark:text-[#f5f0e6]">{label} *</div>
                          <div className="font-mono text-[11px] text-[#0e2418]/65 dark:text-[#b8b09f] truncate mt-0.5">
                            {documents[docType].uploading
                              ? 'Uploading…'
                              : documents[docType].fileKey
                                ? documents[docType].fileName
                                : 'PDF, JPG, PNG, or WEBP'}
                          </div>
                        </div>
                      </div>
                      <label className="inline-flex items-center justify-center px-4 py-2 border border-white/[0.2] hover:border-emerald-400 font-mono text-[10px] uppercase tracking-[0.16em] text-[#0e2418] dark:text-[#f5f0e6] hover:text-[#a83228] dark:text-[#e6b35a] cursor-pointer transition-colors shrink-0">
                        <input
                          type="file"
                          accept="application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp"
                          className="hidden"
                          disabled={uploadingDoc}
                          onChange={(e) => handleDocumentPick(docType, e)}
                        />
                        {documents[docType].fileKey ? 'Replace' : 'Upload file'}
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>Notes (optional)</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={inputClass}
                />
              </div>

              <input type="hidden" value={latitude} readOnly />
              <input type="hidden" value={longitude} readOnly />
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleLocateDeclaredArea}
                disabled={locating}
                className="inline-flex items-center gap-2 rounded-sm bg-[#0e2418] dark:bg-[#f5f0e6] text-[#f4efe4] dark:text-[#08130e] font-bold px-5 py-2.5 text-xs uppercase tracking-[0.12em] hover:bg-[#193d29] dark:hover:bg-[#e6b35a] transition-colors disabled:opacity-40"
              >
                <MapPin className="w-3.5 h-3.5" />
                {locating ? 'Locating…' : 'Centre map on declared area'}
              </button>
              <span className="font-mono text-[11px] text-[#0e2418]/55 dark:text-[#b8b09f]">
                Server rejects boundaries outside the declared district.
              </span>
            </div>
          </section>

          {/* Step 02 */}
          <section className="bg-[#faf7f0] dark:bg-[#0d1d16] border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 rounded-sm p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] text-[#a83228] dark:text-[#e6b35a] tracking-[0.2em]">02</span>
                <h2 className="text-2xl font-bold tracking-tight text-[#0e2418] dark:text-[#f5f0e6] mt-1">
                  Trace parcel boundary
                </h2>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                {districtCheck.state === 'checking' && (
                  <span className="text-amber-800 dark:text-amber-300">Checking district…</span>
                )}
                {districtCheck.state === 'match' && (
                  <span className="text-[#a83228] dark:text-[#e6b35a]">✓ District match: {districtCheck.detected}</span>
                )}
                {districtCheck.state === 'mismatch' && (
                  <span className="text-[#a83228] dark:text-red-300">
                    ✕ Drawn in {districtCheck.detected} (declared {district.trim()})
                  </span>
                )}
                {(districtCheck.state === 'idle' || districtCheck.state === 'unknown') && (
                  <span className="text-[#0e2418]/75 dark:text-[#d5cec0]">
                    {district.trim()
                      ? `Declared district: ${district.trim()}`
                      : 'Enter district in Step 01 first'}
                  </span>
                )}
              </span>
            </div>

            <div className="border border-[#0e2418]/20 dark:border-[#f5f0e6]/15 bg-[#f4efe4] dark:bg-[#08130e] rounded-sm p-3 sm:p-4">
              <PlotBoundaryDrawer
                onBoundaryChange={handleBoundaryChange}
                onGpsFix={handleGpsFix}
                onGpsPlace={handleGpsPlace}
                focusRequest={focusRequest}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#0e2418]/15 dark:border-[#f5f0e6]/15 pt-4 font-mono text-[11px]">
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/65 dark:text-[#b8b09f]">Centroid</span>
                <strong className="text-[#0e2418] dark:text-[#f5f0e6]">
                  {latitude && longitude ? `${Number(latitude).toFixed(4)}°, ${Number(longitude).toFixed(4)}°` : '—'}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/65 dark:text-[#b8b09f]">Area / Perimeter</span>
                <strong className="text-[#a83228] dark:text-[#e6b35a]">
                  {activeAreaHa != null ? `${activeAreaHa} ha` : 'draw first'}
                  {perimeterM != null ? ` · ${perimeterM.toLocaleString()} m` : ''}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/65 dark:text-[#b8b09f]">Hill (approx.)</span>
                <strong className="text-[#0e2418] dark:text-[#f5f0e6]">
                  {activeAreaHa != null ? formatRopani(activeAreaHa) : '—'}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.14em] text-[#0e2418]/65 dark:text-[#b8b09f]">Terai (approx.)</span>
                <strong className="text-[#0e2418] dark:text-[#f5f0e6]">
                  {activeAreaHa != null ? formatBigha(activeAreaHa) : '—'}
                </strong>
              </div>
            </div>
            <p className="text-[11px] text-[#0e2418]/65 dark:text-[#b8b09f]">
              {areaDiffPct != null && (
                <span
                  className={`mr-2 font-mono ${
                    Math.abs(areaDiffPct) > 25
                      ? 'text-red-300'
                      : Math.abs(areaDiffPct) > 15
                        ? 'text-amber-300'
                        : 'text-[#a83228] dark:text-[#e6b35a]'
                  }`}
                >
                  Deed vs map variance: {areaDiffPct > 0 ? '+' : ''}
                  {areaDiffPct}% (max ±25%).
                </span>
              )}
              Server enforces district match, no duplicate lalpurja scan, and no overlap with existing parcels on submit.
            </p>
          </section>

          <div className="border-t border-[#0e2418]/20 dark:border-[#f5f0e6]/15 pt-8 flex flex-wrap items-center gap-6">
            <button
              type="submit"
              disabled={submitting || !boundaryGeoJson || !latitude || !longitude}
              className="inline-flex items-center gap-2 rounded-sm bg-[#0e2418] dark:bg-[#e6b35a] text-[#f4efe4] dark:text-[#08130e] font-bold px-7 py-3.5 text-xs uppercase tracking-[0.14em] hover:bg-[#193d29] dark:hover:bg-[#f5f0e6] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <span>{submitting ? 'Submitting…' : 'Submit for verification'}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
            {!boundaryGeoJson && (
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#a83228] dark:text-[#e6b35a]">
                Trace the boundary in Step 02 before submitting.
              </p>
            )}
          </div>
        </form>
      </main>
      </div>
    </div>
  );
}
