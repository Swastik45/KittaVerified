/**
 * Nepal district name normalisation for server-side geo checks.
 *
 * Nominatim returns district (`county`) names either in English ("Parsa",
 * "Parsa District") or in Devanagari ("पर्सा जिल्ला") depending on the
 * accept-language hint and server data. Declared districts are usually typed
 * in English, so comparing raw lowercase ASCII produced false mismatches like
 * "पर्सा जिल्ला" vs "Parsa". This module canonicalises both sides to a single
 * lowercase Latin key and returns null when a name cannot be mapped (unknown
 * Devanagari), so callers can skip the hard check instead of rejecting a
 * legitimate plot.
 */

const DEVANAGARI_RE = /[\u0900-\u097F]/;

/** All 77 Nepal districts: Devanagari (spaces/punctuation removed) → canonical Latin key. */
const DEVANAGARI_DISTRICTS: Record<string, string> = {
  // Koshi
  ताप्लेजुङ: 'taplejung',
  संखुवासभा: 'sankhuwasabha',
  सोलुखुम्बु: 'solukhumbu',
  ओखलढुङ्गा: 'okhaldhunga',
  खोटाङ: 'khotang',
  भोजपुर: 'bhojpur',
  धनकुटा: 'dhankuta',
  तेह्रथुम: 'terhathum',
  पाँचथर: 'panchthar',
  पान्चथर: 'panchthar',
  इलाम: 'ilam',
  झापा: 'jhapa',
  मोरङ: 'morang',
  सुनसरी: 'sunsari',
  उदयपुर: 'udayapur',
  // Madhesh
  सप्तरी: 'saptari',
  सिरहा: 'siraha',
  धनुषा: 'dhanusha',
  महोत्तरी: 'mahottari',
  सर्लाही: 'sarlahi',
  रौतहट: 'rautahat',
  बारा: 'bara',
  पर्सा: 'parsa',
  // Bagmati
  सिन्धुली: 'sindhuli',
  रामेछाप: 'ramechhap',
  दोलखा: 'dolakha',
  सिन्धुपाल्चोक: 'sindhupalchok',
  सिन्धुपालचोक: 'sindhupalchok',
  काभ्रेपलाञ्चोक: 'kavrepalanchok',
  काभ्रेपलान्चोक: 'kavrepalanchok',
  ललितपुर: 'lalitpur',
  भक्तपुर: 'bhaktapur',
  काठमाडौं: 'kathmandu',
  काठमाडौँ: 'kathmandu',
  काठमाण्डौ: 'kathmandu',
  काठमाण्डौं: 'kathmandu',
  नुवाकोट: 'nuwakot',
  रसुवा: 'rasuwa',
  धादिङ: 'dhading',
  मकवानपुर: 'makwanpur',
  चितवन: 'chitwan',
  // Gandaki
  गोरखा: 'gorkha',
  लमजुङ: 'lamjung',
  तनहुँ: 'tanahun',
  स्याङ्जा: 'syangja',
  कास्की: 'kaski',
  म्याग्दी: 'myagdi',
  पर्वत: 'parbat',
  बागलुङ: 'baglung',
  मुस्ताङ: 'mustang',
  मनाङ: 'manang',
  नवलपुर: 'nawalpur',
  // Lumbini
  कपिलवस्तु: 'kapilvastu',
  परासी: 'parasi',
  रुपन्देही: 'rupandehi',
  अर्घाखाँची: 'arghakhanchi',
  गुल्मी: 'gulmi',
  पाल्पा: 'palpa',
  दाङ: 'dang',
  प्युठान: 'pyuthan',
  रोल्पा: 'rolpa',
  पूर्वीरुकुम: 'rukum east',
  रुकुमपूर्व: 'rukum east',
  बाँके: 'banke',
  बर्दिया: 'bardiya',
  // Karnali
  पश्चिमरुकुम: 'rukum west',
  रुकुमपश्चिम: 'rukum west',
  सल्यान: 'salyan',
  सुर्खेत: 'surkhet',
  दैलेख: 'dailekh',
  जाजरकोट: 'jajarkot',
  डोल्पा: 'dolpa',
  जुम्ला: 'jumla',
  कालिकोट: 'kalikot',
  मुगु: 'mugu',
  हुम्ला: 'humla',
  // Sudurpashchim
  बाजुरा: 'bajura',
  बझाङ: 'bajhang',
  डोटी: 'doti',
  अछाम: 'achham',
  कैलाली: 'kailali',
  कञ्चनपुर: 'kanchanpur',
  डडेल्धुरा: 'dadeldhura',
  बैतडी: 'baitadi',
  दार्चुला: 'darchula',
};

/** Common English spelling variants → canonical Latin key. */
const LATIN_ALIASES: Record<string, string> = {
  dhanusa: 'dhanusha',
  makawanpur: 'makwanpur',
  kapilbastu: 'kapilvastu',
  chitawan: 'chitwan',
  bardia: 'bardiya',
  tanahu: 'tanahun',
  tehrathum: 'terhathum',
  katmandu: 'kathmandu',
  kavre: 'kavrepalanchok',
  kabhrepalanchok: 'kavrepalanchok',
  kabrepalanchok: 'kavrepalanchok',
  sindhupalchowk: 'sindhupalchok',
  'dang deukhuri': 'dang',
  'dang deokhuri': 'dang',
  'purwa rukum': 'rukum east',
  'eastern rukum': 'rukum east',
  'paschima rukum': 'rukum west',
  'western rukum': 'rukum west',
  'nawalparasi east': 'nawalpur',
  'nawalparasi west': 'parasi',
};

function stripDevanagariDistrictSuffix(value: string): string {
  return value
    .normalize('NFC')
    .replace(/[।॥,.;:()[\]{}\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s*(?:जिल्ला|ज़िल्ला)$/u, '')
    .replace(/\s+/g, '');
}

function normalizeLatinDistrict(value: string): string {
  const cleaned = value
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\b(?:district|jilla|zila)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return LATIN_ALIASES[cleaned] ?? cleaned;
}

/**
 * Canonical lowercase Latin key for a district name in English or Nepali
 * Devanagari. Returns null for empty input or Devanagari names not in the
 * known district table (so callers can skip the comparison).
 */
export function canonicalDistrict(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const raw = value.normalize('NFC').trim();
  if (!raw) return null;

  if (DEVANAGARI_RE.test(raw)) {
    const key = stripDevanagariDistrictSuffix(raw);
    return DEVANAGARI_DISTRICTS[key] ?? null;
  }

  const latin = normalizeLatinDistrict(raw);
  return latin || null;
}

/**
 * Compare a detected district (from reverse geocoding) with the declared one.
 * Returns true/false when both sides are comparable, or null when either side
 * cannot be mapped (unknown script/spelling) — callers should not reject then.
 */
export function districtsMatch(detected: unknown, declared: unknown): boolean | null {
  const a = canonicalDistrict(detected);
  const b = canonicalDistrict(declared);
  if (!a || !b) return null;
  return a === b;
}
