'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { PlantationPlot } from '@/components/InteractiveMap';
import PlotBoundaryDrawer, { BoundaryChange } from '@/components/PlotBoundaryDrawer';

type LandDocumentType = 'lalpurja' | 'citizenship' | 'naksa' | 'taxReceipt';
type LandDocumentUpload = { fileKey: string | null; fileName: string; uploading: boolean };
type LandDocumentUploads = Record<LandDocumentType, LandDocumentUpload>;

const EMPTY_DOCUMENTS: LandDocumentUploads = {
  lalpurja: { fileKey: null, fileName: '', uploading: false },
  citizenship: { fileKey: null, fileName: '', uploading: false },
  naksa: { fileKey: null, fileName: '', uploading: false },
  taxReceipt: { fileKey: null, fileName: '', uploading: false },
};

export default function FarmerPage() {
  const router = useRouter();
  const [plantations, setPlantations] = useState<PlantationPlot[]>([]);
  const [listReady, setListReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [areaHectares, setAreaHectares] = useState('');
  const [treeSpecies, setTreeSpecies] = useState('');
  const [treeCount, setTreeCount] = useState('');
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

  const fetchMyPlantations = async () => {
    try {
      const userRes = await fetch('/api/auth/me');
      const userData = await userRes.json();

      if (!userRes.ok || !userData.authenticated) {
        router.replace('/login');
        return;
      }

      const role = userData.user?.role;
      if (role !== 'FARMER' && role !== 'USER') {
        router.replace('/dashboard');
        return;
      }

      const res = await fetch(`/api/plantations?farmerId=${userData.user.id}`);
      const data = await res.json();
      const plots = data.plantations || [];
      setPlantations(plots);
      try {
        sessionStorage.setItem(`cc_farmer_plots_${userData.user.id}`, JSON.stringify(plots));
      } catch {
        // ignore
      }
    } catch (err) {
      console.error('Failed to load farmer plantations:', err);
    } finally {
      setListReady(true);
    }
  };

  useEffect(() => {
    try {
      const keys = Object.keys(sessionStorage).filter((k) => k.startsWith('cc_farmer_plots_'));
      if (keys[0]) {
        const cached = JSON.parse(sessionStorage.getItem(keys[0]) || '[]');
        if (Array.isArray(cached) && cached.length > 0) {
          setPlantations(cached);
          setListReady(true);
        }
      }
    } catch {
      // ignore
    }
    fetchMyPlantations();
  }, [router]);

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
    // Suggest typed location from live GPS place (user can edit)
    if (!locationName.trim()) {
      setLocationName(place.shortLabel);
    }
  };

  const handleDocumentPick = async (
    documentType: LandDocumentType,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setDocuments((current) => ({
      ...current,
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
      setDocuments((current) => ({
        ...current,
        [documentType]: { fileKey: data.fileKey, fileName: data.fileName || file.name, uploading: false },
      }));
    } catch (err: any) {
      setDocuments((current) => ({
        ...current,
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
      setMessage({ type: 'error', text: 'Draw the plot boundary on the map first.' });
      setSubmitting(false);
      return;
    }
    if (Object.values(documents).some((document) => !document.fileKey || document.uploading)) {
      setMessage({ type: 'error', text: 'Upload all four required land verification documents first.' });
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch('/api/plantations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          locationName,
          latitude,
          longitude,
          areaHectares: areaHectares || measuredAreaHa,
          treeSpecies,
          treeCount,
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
      if (!res.ok) throw new Error(data.error || 'Failed to submit plantation plot.');

      const ndviNote = data.ndvi
        ? ` NDVI ${data.ndvi.plantationNdviScore}.`
        : data.ndviError
          ? ` (${data.ndviError})`
          : '';

      setMessage({ type: 'success', text: `${data.message}${ndviNote}` });
      setTitle('');
      setDescription('');
      setLocationName('');
      setLatitude('');
      setLongitude('');
      setAreaHectares('');
      setTreeSpecies('');
      setTreeCount('');
      setDistrict('');
      setMunicipality('');
      setWardNo('');
      setKittaNo('');
      setSheetNo('');
      setOwnerCitizenshipNo('');
      setDocuments(EMPTY_DOCUMENTS);
      setBoundaryGeoJson(null);
      setMeasuredAreaHa(null);
      fetchMyPlantations();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Plot submission failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="portal-world-root portal-dashboard-root min-h-screen flex flex-col relative font-sans">
      <header className="portal-header sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-3 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/dashboard" className="btn-download py-2 text-xs font-bold shrink-0">
              <ArrowLeft className="w-4 h-4" />
              <span>My dashboard</span>
            </Link>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="portal-brand-mark shrink-0" />
              <div className="min-w-0">
                <div className="portal-brand-name text-base sm:text-lg truncate">
                  Carbon<span>Credit</span>
                </div>
                <p className="portal-kicker mb-0 truncate" style={{ marginBottom: 0 }}>
                  Farmer · Nepal plot
                </p>
              </div>
            </div>
          </div>
          <div className="text-xs sm:text-sm font-bold shrink-0">
            <span className="font-mono text-base" style={{ color: '#ffab86' }}>
              {plantations.length}
            </span>{' '}
            <span className="opacity-60">plots</span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 py-6 sm:px-6 sm:py-10 flex-1 space-y-10 sm:space-y-12">
        {message && (
          <div
            className={`portal-alert p-4 border-l-2 text-sm flex items-start justify-between gap-4 ${
              message.type === 'success'
                ? 'border-emerald-400/70 text-emerald-300'
                : 'border-red-400/70 text-red-300'
            }`}
          >
            <span className="font-semibold leading-relaxed">{message.text}</span>
            <button type="button" onClick={() => setMessage(null)} className="font-bold shrink-0 opacity-70 hover:opacity-100">
              ✕
            </button>
          </div>
        )}

        <section className="portal-welcome">
          <p className="portal-kicker">Register plantation</p>
          <h1 className="font-extrabold">Mark your land on the map</h1>
          <p className="portal-welcome-sub font-medium mt-3">
            Use GPS to center on your field, then draw the boundary. Nepal plots only — large map so corners are easy to tap.
          </p>
        </section>

        <form onSubmit={handleSubmitPlot} className="space-y-10">
          <section className="space-y-4">
            <div className="portal-section-head">
              <p className="portal-kicker mb-1">Step 1</p>
              <h2 className="text-xl sm:text-2xl font-extrabold">Draw boundary</h2>
            </div>

            <div className="clamphook-card p-3 sm:p-4">
              <PlotBoundaryDrawer
                onBoundaryChange={handleBoundaryChange}
                onGpsFix={handleGpsFix}
                onGpsPlace={handleGpsPlace}
              />
              <div className="mt-3 flex flex-wrap gap-4 text-sm font-mono opacity-80">
                <span>
                  Lat <strong>{latitude || '—'}</strong>
                </span>
                <span>
                  Lng <strong>{longitude || '—'}</strong>
                </span>
                {longitude && parseFloat(longitude) < 84.5 && parseFloat(longitude) > 80 && (
                  <span className="text-amber-400 font-sans font-semibold">
                    Western Nepal (Lumbini/Terai), not Kathmandu Valley (~85.3°E).
                  </span>
                )}
                {longitude && parseFloat(longitude) >= 85.0 && parseFloat(longitude) <= 85.6 && (
                  <span className="text-emerald-400 font-sans font-semibold">
                    Coordinates look like Kathmandu Valley.
                  </span>
                )}
                <span>
                  Area{' '}
                  <strong className="text-emerald-400">
                    {measuredAreaHa != null ? `${measuredAreaHa} ha` : 'draw first'}
                  </strong>
                </span>
                <span>
                  Boundary{' '}
                  <strong className={boundaryGeoJson ? 'text-emerald-400' : 'text-amber-400'}>
                    {boundaryGeoJson ? 'ready' : 'required'}
                  </strong>
                </span>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <div className="portal-section-head">
              <p className="portal-kicker mb-1">Step 2</p>
              <h2 className="text-xl sm:text-2xl font-extrabold">Plot details &amp; Lalpurja</h2>
            </div>

            <div className="clamphook-card p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold mb-1.5 opacity-70">Plot title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Lower terrace reforestation"
                    className="w-full input-field text-sm py-3"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1.5 text-emerald-400">District *</label>
                  <input required maxLength={100} value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full input-field text-sm py-3" />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5 text-emerald-400">Municipality / rural municipality *</label>
                  <input required maxLength={100} value={municipality} onChange={(e) => setMunicipality(e.target.value)} className="w-full input-field text-sm py-3" />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5 text-emerald-400">Ward number *</label>
                  <input required inputMode="numeric" pattern="[1-9][0-9]{0,2}" maxLength={3} value={wardNo} onChange={(e) => setWardNo(e.target.value)} className="w-full input-field font-mono text-sm py-3" />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5 text-emerald-400">Kitta number *</label>
                  <input required maxLength={64} value={kittaNo} onChange={(e) => setKittaNo(e.target.value)} className="w-full input-field font-mono text-sm py-3" />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5 opacity-70">Sheet number</label>
                  <input maxLength={64} value={sheetNo} onChange={(e) => setSheetNo(e.target.value)} className="w-full input-field font-mono text-sm py-3" />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5 text-emerald-400">Owner citizenship number *</label>
                  <input required maxLength={64} autoComplete="off" value={ownerCitizenshipNo} onChange={(e) => setOwnerCitizenshipNo(e.target.value)} className="w-full input-field font-mono text-sm py-3" />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1.5 opacity-70">Location name</label>
                  <input
                    type="text"
                    required
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder="e.g. Kavre, Nepal"
                    className="w-full input-field text-sm py-3"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1.5 opacity-70">
                    Area (ha)
                    {measuredAreaHa != null && (
                      <span className="text-emerald-400 font-normal ml-1">from map · editable</span>
                    )}
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={areaHectares}
                    onChange={(e) => setAreaHectares(e.target.value)}
                    className="w-full input-field font-mono text-sm py-3"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1.5 opacity-70">Tree species</label>
                  <input
                    type="text"
                    required
                    value={treeSpecies}
                    onChange={(e) => setTreeSpecies(e.target.value)}
                    placeholder="e.g. Bamboo, Sal, Mixed"
                    className="w-full input-field text-sm py-3"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1.5 opacity-70">Tree count (optional)</label>
                  <input
                    type="number"
                    value={treeCount}
                    onChange={(e) => setTreeCount(e.target.value)}
                    className="w-full input-field font-mono text-sm py-3"
                  />
                </div>

                <div className="sm:col-span-2 space-y-3">
                  <div>
                    <label className="block text-sm font-semibold mb-1.5 opacity-70">Required land verification documents</label>
                    <p className="text-xs opacity-55 leading-relaxed">Files are stored privately. Only you and authorized administrators can open them.</p>
                  </div>
                  {([
                    ['lalpurja', 'Lalpurja / land title'],
                    ['citizenship', 'Owner citizenship document'],
                    ['naksa', 'Napi map / parcel map'],
                    ['taxReceipt', 'Land tax receipt'],
                  ] as const).map(([documentType, label]) => (
                    <div key={documentType} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-white/10">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">{label} *</div>
                        <div className="text-xs opacity-60 truncate">
                          {documents[documentType].uploading
                            ? 'Uploading…'
                            : documents[documentType].fileKey
                              ? documents[documentType].fileName
                              : 'PDF, JPG, PNG, or WEBP · max 8 MB'}
                        </div>
                      </div>
                      <label className="inline-flex items-center justify-center px-4 py-2 btn-enroll text-xs font-bold cursor-pointer shrink-0">
                        <input
                          type="file"
                          accept="application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp"
                          className="hidden"
                          disabled={uploadingDoc}
                          onChange={(e) => handleDocumentPick(documentType, e)}
                        />
                        {documents[documentType].fileKey ? 'Replace file' : 'Choose file'}
                      </label>
                    </div>
                  ))}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold mb-1.5 opacity-70">Notes (optional)</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full input-field text-sm py-3"
                  />
                </div>

                <input type="hidden" value={latitude} readOnly />
                <input type="hidden" value={longitude} readOnly />
              </div>

              <button
                type="submit"
                disabled={submitting || !boundaryGeoJson || !latitude || !longitude}
                className="w-full sm:w-auto btn-enroll px-8 py-4 text-sm font-bold justify-center disabled:opacity-50"
              >
                {submitting ? 'Submitting…' : 'Submit for NDVI verification'}
              </button>
              {!boundaryGeoJson && (
                <p className="text-sm text-amber-400 font-medium">
                  Draw the boundary in Step 1 before submitting.
                </p>
              )}
            </div>
          </section>
        </form>

        <section className="space-y-4">
          <div className="portal-section-head">
            <h2 className="text-lg sm:text-xl font-extrabold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              Your registered plots
            </h2>
          </div>

          {plantations.length === 0 ? (
            listReady ? (
              <p className="text-sm opacity-60 font-medium">
                None yet. Complete the steps above to add your first plot.
              </p>
            ) : null
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {plantations.map((plot) => (
                <div key={plot.id} className="clamphook-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-bold text-base">{plot.title}</h3>
                    <span className="portal-status-line">
                      Status <strong>{plot.status}</strong>
                    </span>
                  </div>
                  <p className="text-xs font-mono text-emerald-400">
                    {plot.landParcelId || 'No parcel ID'}
                  </p>
                  <p className="text-xs text-neutral-400">
                    Land verification: <span className="font-semibold text-white">{plot.landVerification?.status || 'Not submitted'}</span>
                  </p>
                  <div className="grid grid-cols-2 gap-3 text-sm pt-2 border-t border-white/10">
                    <div>
                      <div className="text-xs opacity-50">Location</div>
                      <div className="font-semibold">{plot.locationName}</div>
                    </div>
                    <div>
                      <div className="text-xs opacity-50">Area</div>
                      <div className="font-semibold">{plot.measuredAreaHectares ?? plot.areaHectares} ha</div>
                    </div>
                    <div>
                      <div className="text-xs opacity-50">NDVI</div>
                      <div className="font-semibold">
                        {plot.ndviScore > 0 ? plot.ndviScore.toFixed(3) : 'Pending'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs opacity-50">Credits remaining</div>
                      <div className="font-semibold text-emerald-400">
                        {plot.creditsRemaining} tCO₂e
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
