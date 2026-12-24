/**
 * Nepal land unit conversions alongside metric hectares.
 * All figures are rounded estimates for display; legal area is per Malpot/Napi record.
 */

const SQM_PER_HECTARE = 10_000;
const SQM_PER_ROPANI = 508.737;
const SQM_PER_AANA = SQM_PER_ROPANI / 16;
const SQM_PER_PAISA = SQM_PER_AANA / 4;
const SQM_PER_DAAM = SQM_PER_PAISA / 4;

const SQM_PER_BIGHA = 6772.63;
const SQM_PER_KATTHA = SQM_PER_BIGHA / 20;
const SQM_PER_DHUR = SQM_PER_KATTHA / 20;

export function formatRopani(hectares: number): string {
  if (!Number.isFinite(hectares) || hectares <= 0) return '—';
  let rem = hectares * SQM_PER_HECTARE;
  const ropani = Math.floor(rem / SQM_PER_ROPANI);
  rem -= ropani * SQM_PER_ROPANI;
  const aana = Math.floor(rem / SQM_PER_AANA);
  rem -= aana * SQM_PER_AANA;
  const paisa = Math.floor(rem / SQM_PER_PAISA);
  rem -= paisa * SQM_PER_PAISA;
  const daam = Math.round(rem / SQM_PER_DAAM);
  return `${ropani}-${aana}-${paisa}-${Math.min(daam, 3)} R-A-P-D`;
}

export function formatBigha(hectares: number): string {
  if (!Number.isFinite(hectares) || hectares <= 0) return '—';
  let rem = hectares * SQM_PER_HECTARE;
  const bigha = Math.floor(rem / SQM_PER_BIGHA);
  rem -= bigha * SQM_PER_BIGHA;
  const kattha = Math.floor(rem / SQM_PER_KATTHA);
  rem -= kattha * SQM_PER_KATTHA;
  const dhur = Math.round(rem / SQM_PER_DHUR);
  return `${bigha}-${kattha}-${Math.min(dhur, 19)} B-K-D`;
}

export function polygonPerimeterMeters(geoJson: GeoJSON.Polygon | null): number | null {
  const ring = geoJson?.coordinates?.[0];
  if (!ring || ring.length < 3) return null;
  const R = 6_378_137;
  const toRad = (d: number) => (d * Math.PI) / 180;
  let total = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [lng1, lat1] = ring[i];
    const [lng2, lat2] = ring[i + 1];
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    total += 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  return Math.round(total);
}
