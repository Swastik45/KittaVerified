import * as THREE from 'three';

/**
 * High-resolution procedural PBR texture generators (color + bump maps)
 * for authentic Kathmandu Valley architecture, terrain, and Himalayan peaks.
 * Zero external network dependencies — instant paint, crisp sunlight/moonlight relief.
 */

export interface TexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Weathered Ma Appa / Dachi Appa Newari terracotta brick (albedo + mortar bump). */
export function makeBrickTexturePair(): TexturePair {
  const rand = seededRand(101);
  const size = 256;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cMap.height = cBump.width = cBump.height = size;
  const m = cMap.getContext('2d')!;
  const b = cBump.getContext('2d')!;

  m.fillStyle = '#472d23';
  m.fillRect(0, 0, size, size);
  b.fillStyle = '#262626'; // recessed mortar
  b.fillRect(0, 0, size, size);

  const tones = ['#963c2b', '#a84733', '#803224', '#b4533c', '#8e3929', '#c06246'];
  const bh = 16;
  const bw = 32;
  for (let row = 0; row < size / bh; row++) {
    const off = row % 2 === 0 ? 0 : -bw / 2;
    for (let x = off; x < size; x += bw) {
      const tone = tones[Math.floor(rand() * tones.length)];
      m.fillStyle = tone;
      m.fillRect(x + 1, row * bh + 1, bw - 2, bh - 2);
      // subtle mineral speckle
      for (let s = 0; s < 6; s++) {
        m.fillStyle = rand() > 0.5 ? 'rgba(255,220,185,0.09)' : 'rgba(30,14,10,0.16)';
        m.fillRect(x + 2 + rand() * (bw - 5), row * bh + 2 + rand() * (bh - 5), 2 + rand() * 3, 2);
      }
      // top bevel highlight
      m.fillStyle = 'rgba(255,210,175,0.1)';
      m.fillRect(x + 1, row * bh + 1, bw - 2, 2);

      const elev = 185 + Math.floor(rand() * 55);
      b.fillStyle = `rgb(${elev},${elev},${elev})`;
      b.fillRect(x + 1, row * bh + 1, bw - 2, bh - 2);
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  const bumpMap = new THREE.CanvasTexture(cBump);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bumpMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.5, 1.5);
  }
  return { map, bumpMap };
}

/** Nepali Jhingati dark clay roof tile courses (albedo + overlapping ridge bump). */
export function makeRoofTileTexturePair(): TexturePair {
  const rand = seededRand(202);
  const size = 256;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cMap.height = cBump.width = cBump.height = size;
  const m = cMap.getContext('2d')!;
  const b = cBump.getContext('2d')!;

  m.fillStyle = '#33221b';
  m.fillRect(0, 0, size, size);
  b.fillStyle = '#1f1f1f';
  b.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 14;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : cw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const y = r * rh;
      const shade = ['#5c3b2e', '#4c3025', '#6b4535', '#422920'][Math.floor(rand() * 4)];
      m.fillStyle = shade;
      m.fillRect(x + 1, y + 1, cw - 2, rh - 2);
      // lichen/moss fleck typical of Kathmandu monsoon roofs
      if (rand() > 0.72) {
        m.fillStyle = 'rgba(72,96,54,0.22)';
        m.fillRect(x + 2, y + rh - 5, cw - 4, 3);
      }
      // overlap shadow
      m.fillStyle = 'rgba(0,0,0,0.34)';
      m.fillRect(x, y + rh - 2.5, cw, 2.5);

      const g = b.createLinearGradient(0, y, 0, y + rh);
      g.addColorStop(0, '#969696');
      g.addColorStop(0.8, '#e8e8e8');
      g.addColorStop(1, '#202020');
      b.fillStyle = g;
      b.fillRect(x + 1, y + 1, cw - 2, rh - 1);
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  const bumpMap = new THREE.CanvasTexture(cBump);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bumpMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.2, 2.2);
  }
  return { map, bumpMap };
}

/** Carved weathered grey granite stone (plinths, foundations, bridge piers, chautara). */
export function makeStoneTexturePair(): TexturePair {
  const rand = seededRand(303);
  const size = 256;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cMap.height = cBump.width = cBump.height = size;
  const m = cMap.getContext('2d')!;
  const b = cBump.getContext('2d')!;

  m.fillStyle = '#5c5851';
  m.fillRect(0, 0, size, size);
  b.fillStyle = '#383838';
  b.fillRect(0, 0, size, size);

  const rows = 8;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    let x = -Math.floor(rand() * 24);
    while (x < size) {
      const bw = 34 + Math.floor(rand() * 34);
      const base = 104 + Math.floor(rand() * 44);
      m.fillStyle = `rgb(${base + 4},${base},${base - 6})`;
      m.fillRect(x + 2, r * rh + 2, bw - 3, rh - 3);
      for (let s = 0; s < 14; s++) {
        m.fillStyle = rand() > 0.5 ? 'rgba(255,250,240,0.08)' : 'rgba(20,20,20,0.14)';
        m.fillRect(x + 3 + rand() * (bw - 6), r * rh + 3 + rand() * (rh - 6), 3, 2);
      }
      const elev = 165 + Math.floor(rand() * 65);
      b.fillStyle = `rgb(${elev},${elev},${elev})`;
      b.fillRect(x + 2, r * rh + 2, bw - 3, rh - 3);
      x += bw;
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  const bumpMap = new THREE.CanvasTexture(cBump);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bumpMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1.5);
  }
  return { map, bumpMap };
}

/** Rich organic Kathmandu Valley ground (terraced paddy contour lines, grass blades, soil). */
export function makeKathmanduGroundTexture(): THREE.CanvasTexture {
  const rand = seededRand(404);
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#dfe5d3';
  ctx.fillRect(0, 0, size, size);

  // Soft mottled field patches
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 28 + rand() * 76;
    const ry = 20 + rand() * 58;
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    const tint = rand() > 0.45 ? 'rgba(66,102,48,0.16)' : 'rgba(138,124,78,0.14)';
    g.addColorStop(0, tint);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle stepped terrace contour seams
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(42,68,36,0.15)' : 'rgba(255,250,224,0.09)';
    ctx.fillRect(0, y, size, 2.5);
  }

  // Fine organic grass blades & loam grain
  for (let i = 0; i < 8500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const t = rand();
    ctx.fillStyle =
      t < 0.38
        ? 'rgba(46,78,34,0.2)'
        : t < 0.72
          ? 'rgba(116,144,78,0.16)'
          : 'rgba(118,92,58,0.14)';
    ctx.fillRect(x, y, 1 + rand() * 2.5, 1 + rand() * 3.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

/** High-detail craggy Himalayan cliff & snowfield texture pair. */
export function makeMountainTexturePair(variant: 'snow' | 'mid' | 'foothill'): TexturePair {
  const rand = seededRand(variant === 'snow' ? 505 : variant === 'mid' ? 606 : 707);
  const size = 512;
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cMap.height = cBump.width = cBump.height = size;
  const m = cMap.getContext('2d')!;
  const b = cBump.getContext('2d')!;

  const grad = m.createLinearGradient(0, 0, 0, size);
  if (variant === 'snow') {
    grad.addColorStop(0.0, '#faf8f4');
    grad.addColorStop(0.28, '#e8e5df');
    grad.addColorStop(0.46, '#9da7b4');
    grad.addColorStop(0.68, '#556070');
    grad.addColorStop(1.0, '#363f4c');
  } else if (variant === 'mid') {
    grad.addColorStop(0.0, '#6a7c8a');
    grad.addColorStop(0.5, '#4c6066');
    grad.addColorStop(1.0, '#36464a');
  } else {
    grad.addColorStop(0.0, '#4f6d58');
    grad.addColorStop(0.5, '#3a5742');
    grad.addColorStop(1.0, '#28402e');
  }
  m.fillStyle = grad;
  m.fillRect(0, 0, size, size);

  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);

  // Sculpted diagonal ridge spurs, snow chutes & cliff faces
  for (let i = 0; i < 180; i++) {
    const sx = rand() * size;
    const sy = rand() * size * 0.92;
    const len = 30 + rand() * 110;
    const drift = (rand() - 0.5) * 68;
    const dark = variant === 'snow' ? sy < 190 && rand() > 0.35 : rand() > 0.45;
    m.strokeStyle = dark
      ? `rgba(42,54,72,${0.12 + rand() * 0.24})`
      : `rgba(255,250,244,${variant === 'snow' ? 0.2 + rand() * 0.25 : 0.08})`;
    m.lineWidth = 1.5 + rand() * 5.5;
    m.beginPath();
    m.moveTo(sx, sy);
    m.lineTo(sx + drift, sy + len);
    m.stroke();

    b.strokeStyle = dark ? 'rgba(30,30,30,0.35)' : 'rgba(235,235,235,0.35)';
    b.lineWidth = m.lineWidth;
    b.beginPath();
    b.moveTo(sx, sy);
    b.lineTo(sx + drift, sy + len);
    b.stroke();
  }

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    m.fillStyle = rand() > 0.5 ? 'rgba(20,28,38,0.1)' : 'rgba(248,248,252,0.09)';
    m.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 2);
  }

  const map = new THREE.CanvasTexture(cMap);
  const bumpMap = new THREE.CanvasTexture(cBump);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bumpMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
  }
  return { map, bumpMap };
}

/** Authentic 5-color Tibetan/Nepali Lungta prayer flags with subtle woodblock print lines. */
export function makePrayerFlagTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 36;
  const ctx = c.getContext('2d')!;
  const colors = ['#3568a8', '#ebe6d8', '#b83c32', '#3a8450', '#dfb03b'];
  const count = 10;
  const seg = c.width / count;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[i % 5];
    ctx.fillRect(i * seg + 1, 3, seg - 4, 27);
    ctx.fillStyle = '#2a221a';
    ctx.fillRect(i * seg, 0, seg, 3);
    ctx.fillStyle = 'rgba(18,14,10,0.25)';
    ctx.fillRect(i * seg + 4, 10, seg - 10, 2);
    ctx.fillRect(i * seg + 4, 15, seg - 10, 2);
    ctx.fillRect(i * seg + 4, 20, seg - 12, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Swayambhunath / Boudhanath gilded Harmika Buddha Eyes. */
export function makeBuddhaEyesTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5b646';
  ctx.fillRect(0, 0, 192, 192);
  ctx.fillStyle = '#992820';
  ctx.fillRect(0, 0, 192, 20);
  ctx.fillRect(0, 172, 192, 20);
  // Third eye
  ctx.fillStyle = '#b5241e';
  ctx.beginPath();
  ctx.arc(96, 56, 9, 0, Math.PI * 2);
  ctx.fill();
  // Calm meditative eyes
  ctx.fillStyle = '#f8f5ef';
  ctx.strokeStyle = '#1b1a1c';
  ctx.lineWidth = 6;
  for (const cx of [54, 138]) {
    ctx.beginPath();
    ctx.ellipse(cx, 92, 27, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a2c46';
    ctx.beginPath();
    ctx.arc(cx, 92, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8f5ef';
  }
  // Nepali numeral "1" unity nose
  ctx.strokeStyle = '#1b1a1c';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(96, 118, 9, Math.PI * 0.1, Math.PI * 1.4, true);
  ctx.lineTo(96, 146);
  ctx.quadraticCurveTo(96, 162, 112, 152);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Carved wooden Nepali window pane with cross muntins (lights up warm amber at night). */
export function makeWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4ead8';
  ctx.fillRect(0, 0, 64, 64);
  // Subtle dark carved wooden mullions
  ctx.fillStyle = '#2d1c13';
  ctx.fillRect(0, 0, 64, 6);
  ctx.fillRect(0, 58, 64, 6);
  ctx.fillRect(0, 0, 6, 64);
  ctx.fillRect(58, 0, 6, 64);
  ctx.fillRect(29, 0, 6, 64);
  ctx.fillRect(0, 29, 64, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
