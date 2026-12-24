import { writeFileSync } from 'node:fs';

const query = `
[out:json][timeout:60];
area["ISO3166-1"="NP"][admin_level=2]->.a;
rel(area.a)["boundary"="administrative"]["admin_level"="6"];
out tags center;
`;

const endpoints = [
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];
let data = null;
for (const ep of endpoints) {
  for (let attempt = 0; attempt < 2 && !data; attempt++) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'KittaVerified/1.0 (district-data-probe)' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(120000),
      });
      console.log(ep, 'attempt', attempt, 'status', res.status);
      if (!res.ok) { await new Promise((r) => setTimeout(r, 2500)); continue; }
      data = await res.json();
    } catch (e) {
      console.log(ep, 'ERR', e.message);
    }
  }
  if (data) break;
}
if (!data) throw new Error('All Overpass endpoints failed');
console.log('relations', data.elements.length);

const rows = data.elements.map((e) => ({
  osmId: e.id,
  center: e.center,
  tags: Object.fromEntries(Object.entries(e.tags || {}).filter(([k]) => /^(name|alt_name|old_name|official_name|ref|int_name)/.test(k))),
}));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [];
for (const r of rows) {
  const lat = r.center?.lat;
  const lon = r.center?.lon;
  let county = null;
  let stateDistrict = null;
  let state = null;
  let error = null;
  if (lat != null && lon != null) {
    try {
      const u = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=10&accept-language=en&addressdetails=1`;
      const rr = await fetch(u, { headers: { 'User-Agent': 'KittaVerified/1.0 (district-data-probe)', 'accept-language': 'en' }, signal: AbortSignal.timeout(15000) });
      if (rr.ok) {
        const j = await rr.json();
        county = j.address?.county || null;
        stateDistrict = j.address?.state_district || null;
        state = j.address?.state || null;
      } else {
        error = 'HTTP ' + rr.status;
      }
    } catch (e) {
      error = e.message;
    }
  }
  out.push({ ...r, reverse: { county, stateDistrict, state, error } });
  await wait(1100);
}

writeFileSync('C:/Users/Swastik/AppData/Local/Temp/opencode/nepal-districts-raw.json', JSON.stringify(out, null, 2));

for (const r of out.sort((a, b) => String(a.tags['name:en']).localeCompare(String(b.tags['name:en'])))) {
  console.log(
    JSON.stringify({
      osmId: r.osmId,
      en: r.tags['name:en'],
      ne: r.tags['name:ne'],
      name: r.tags.name,
      altEn: r.tags['alt_name:en'],
      altNe: r.tags['alt_name:ne'],
      alt: r.tags.alt_name,
      old: r.tags.old_name,
      revCounty: r.reverse.county,
      revDistrict: r.reverse.stateDistrict,
      revErr: r.reverse.error,
    })
  );
}
