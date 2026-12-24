'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, FileCheck2, MapPin } from 'lucide-react';
import AppHeader from '@/components/layout/AppHeader';
import PlotBoundaryDrawer, { BoundaryChange } from '@/components/map/PlotBoundaryDrawer';
import { isOwnerRole, useSession } from '@/hooks/useSession';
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
  'w-full rounded-lg bg-[#0c0f0e] border border-white/[0.1] px-3 py-2.5 text-sm text-white placeholder-neutral-500 focus:border-emerald-400/50 focus:outline-none transition';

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
    if (value.measuredAreaHectares != null) {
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
        text: 'Enter district and municipality first so the map can move to your declared parcel area.',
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
        throw new Error(
          'Declared area not found on the map. Check district and municipality spelling.'
        );
      }
      setFocusRequest({ lat: first.lat, lng: first.lng, nonce: Date.now() });
      if (!locationName.trim()) setLocationName(first.label);
      setMessage({
        type: 'success',
        text: `Map centred on ${first.label}. Draw the boundary around your parcel below.`,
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
      setMessage({ type: 'error', text: 'Draw the parcel boundary on the map first (Step 2).' });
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
        text: `${data.message} Track its verification status on your dashboard.`,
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

  return (
    <div className="min-h-screen flex flex-col bg-[#0c0f0e] text-neutral-200 font-sans">
      <AppHeader user={user} backHref="/dashboard" backLabel="Dashboard" subtitle="List parcel" />

      <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 flex-1 space-y-8">
        <section className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-medium text-white tracking-tight">
            List a verified parcel
          </h1>
          <p className="text-sm text-neutral-400">
            Start with details and documents from your lalpurja, then draw the boundary on the map.
            Your submission goes to admin verification before appearing live.
          </p>
        </section>

        {message && (
          <div
            className={`p-4 rounded-xl border text-xs flex items-start justify-between gap-3 ${
              message.type === 'success'
                ? 'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-200'
                : 'border-red-500/20 bg-red-500/[0.08] text-red-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {message.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{message.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setMessage(null)}
              className="text-neutral-400 hover:text-white shrink-0"
            >
              ✕
            </button>
          </div>
        )}

        <form onSubmit={handleSubmitPlot} className="space-y-8">
          {/* Step 1 */}
          <section className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-5 sm:p-6 space-y-5">
            <div className="border-b border-white/[0.06] pb-3 flex items-center gap-2.5">
              <FileCheck2 className="w-4 h-4 text-emerald-400" />
              <div>
                <h2 className="text-base font-semibold text-white">
                  Step 1 — Parcel details &amp; documents
                </h2>
                <p className="text-xs text-neutral-400">
                  Files are stored privately and visible only to you and reviewing admins.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Parcel title *
                </label>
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
                <label className="block text-xs font-medium text-emerald-300 mb-1.5">
                  District *
                </label>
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
                <label className="block text-xs font-medium text-emerald-300 mb-1.5">
                  Municipality / rural municipality *
                </label>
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
                <label className="block text-xs font-medium text-emerald-300 mb-1.5">
                  Ward number *
                </label>
                <input
                  required
                  inputMode="numeric"
                  pattern="[1-9][0-9]{0,2}"
                  maxLength={3}
                  value={wardNo}
                  onChange={(e) => setWardNo(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-emerald-300 mb-1.5">
                  Kitta number *
                </label>
                <input
                  required
                  maxLength={64}
                  value={kittaNo}
                  onChange={(e) => setKittaNo(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Sheet number
                </label>
                <input
                  maxLength={64}
                  value={sheetNo}
                  onChange={(e) => setSheetNo(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-emerald-300 mb-1.5">
                  Owner citizenship number *
                </label>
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
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Location name *
                </label>
                <input
                  type="text"
                  required
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="e.g. Siyari-06, Rupandehi"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Area (ha) *
                  {measuredAreaHa != null && (
                    <span className="text-emerald-400 font-normal ml-1">from map</span>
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
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Land use
                </label>
                <input
                  type="text"
                  value={landUse}
                  onChange={(e) => setLandUse(e.target.value)}
                  placeholder="e.g. Agricultural, residential"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Asking price (NPR, optional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="Blank = price on request"
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div className="sm:col-span-2 space-y-2.5 pt-2">
                <div className="text-xs font-medium text-neutral-300">
                  Required documents (PDF, JPG, PNG, or WEBP · max 8 MB each)
                </div>
                {DOCUMENT_FIELDS.map(([docType, label]) => (
                  <div
                    key={docType}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-white/[0.08] bg-[#0c0f0e]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-white">{label} *</div>
                      <div className="text-xs text-neutral-400 truncate">
                        {documents[docType].uploading
                          ? 'Uploading…'
                          : documents[docType].fileKey
                            ? documents[docType].fileName
                            : 'Not uploaded yet'}
                      </div>
                    </div>
                    <label className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-white cursor-pointer transition shrink-0">
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp"
                        className="hidden"
                        disabled={uploadingDoc}
                        onChange={(e) => handleDocumentPick(docType, e)}
                      />
                      {documents[docType].fileKey ? 'Replace file' : 'Choose file'}
                    </label>
                  </div>
                ))}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Notes (optional)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={inputClass}
                />
              </div>

              <input type="hidden" value={latitude} readOnly />
              <input type="hidden" value={longitude} readOnly />
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleLocateDeclaredArea}
                disabled={locating}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-black text-xs font-semibold hover:bg-neutral-200 transition disabled:opacity-50"
              >
                <MapPin className="w-3.5 h-3.5" />
                {locating ? 'Locating…' : 'Locate declared area on map'}
              </button>
              <span className="text-xs text-neutral-500">
                The boundary in Step 2 must sit inside this declared district.
              </span>
            </div>
          </section>

          {/* Step 2 */}
          <section className="rounded-xl border border-white/[0.08] bg-[#101412]/80 p-5 sm:p-6 space-y-4">
            <div className="border-b border-white/[0.06] pb-3 flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-emerald-400" />
              <div>
                <h2 className="text-base font-semibold text-white">
                  Step 2 — Draw parcel boundary
                </h2>
                <p className="text-xs text-neutral-400">
                  Use the polygon tool to trace your parcel inside the declared area.
                </p>
              </div>
            </div>

            <PlotBoundaryDrawer
              onBoundaryChange={handleBoundaryChange}
              onGpsFix={handleGpsFix}
              onGpsPlace={handleGpsPlace}
              focusRequest={focusRequest}
            />

            <div className="flex flex-wrap gap-4 text-xs font-mono text-neutral-400 pt-1">
              <span>
                Lat <strong className="text-neutral-200">{latitude || '—'}</strong>
              </span>
              <span>
                Lng <strong className="text-neutral-200">{longitude || '—'}</strong>
              </span>
              <span>
                Area{' '}
                <strong className="text-emerald-300">
                  {measuredAreaHa != null ? `${measuredAreaHa} ha` : 'draw first'}
                </strong>
              </span>
              <span>
                Boundary{' '}
                <strong className={boundaryGeoJson ? 'text-emerald-300' : 'text-amber-300'}>
                  {boundaryGeoJson ? 'ready' : 'required'}
                </strong>
              </span>
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={submitting || !boundaryGeoJson || !latitude || !longitude}
              className="px-6 py-3 rounded-lg bg-emerald-500 text-black text-sm font-semibold hover:bg-emerald-400 transition disabled:opacity-40"
            >
              {submitting ? 'Submitting…' : 'Submit parcel for verification'}
            </button>
            {!boundaryGeoJson && (
              <p className="text-xs text-amber-300">
                Locate your declared area and draw the boundary in Step 2 before submitting.
              </p>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}
