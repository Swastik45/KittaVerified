import * as THREE from 'three';

export interface CulturalPropMats {
  whitewashMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  roofTileMat: THREE.MeshStandardMaterial;
  brickMat: THREE.MeshStandardMaterial;
  flagMats: THREE.MeshStandardMaterial[];
  disposables: { dispose: () => void }[];
}

function trackGeo<T extends THREE.BufferGeometry>(
  geo: T,
  disposables: { dispose: () => void }[]
): T {
  disposables.push(geo);
  return geo;
}

function makeFlaredHipRoofGeo(
  radius: number,
  height: number,
  flare = 0.2,
  scaleX = 1,
  scaleZ = 1
): THREE.BufferGeometry {
  const steps = 5;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = Math.max(0.05, radius * Math.pow(t, 1 - flare));
    const y = height * (1 - t * t * 0.82 - t * 0.18);
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, 4);
  geo.rotateY(Math.PI / 4);
  geo.scale(scaleX, 1, scaleZ);
  geo.computeVertexNormals();
  return geo;
}

export function createCulturalPropMats(base: {
  whitewashMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  roofTileMat: THREE.MeshStandardMaterial;
  brickMat: THREE.MeshStandardMaterial;
  disposables?: { dispose: () => void }[];
}): CulturalPropMats {
  const flagColors = [0x2662b8, 0xf5f5f0, 0xc83a32, 0x2f8a48, 0xe8b92e];
  const flagMats = flagColors.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.84,
        side: THREE.DoubleSide,
      })
  );
  const disposables: { dispose: () => void }[] = [...flagMats];
  return {
    whitewashMat: base.whitewashMat,
    goldMat: base.goldMat,
    stoneMat: base.stoneMat,
    woodMat: base.darkWoodMat,
    roofTileMat: base.roofTileMat,
    brickMat: base.brickMat,
    flagMats,
    disposables,
  };
}

/**
 * Tall vertical Darchog prayer flag pole — iconic around Swayambhunath, Boudha & hill passes.
 */
export function buildPrayerFlagPole(mats: CulturalPropMats, height = 7.2): THREE.Group {
  const g = new THREE.Group();
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.088, height, 8), mats.disposables);
  const tipGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.36, 8), mats.disposables);
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.11, 0.1, 8), mats.disposables);
  const baseGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.38, 0.36, 10), mats.disposables);

  const pole = new THREE.Mesh(poleGeo, mats.woodMat);
  pole.position.y = height * 0.5;
  g.add(pole);

  const collar = new THREE.Mesh(collarGeo, mats.goldMat);
  collar.position.y = height - 0.04;
  g.add(collar);

  const tip = new THREE.Mesh(tipGeo, mats.goldMat);
  tip.position.y = height + 0.18;
  g.add(tip);

  // Vertical cascading prayer flag banner (5 traditional colors: blue, white, red, green, yellow)
  const flagCount = 5;
  const bandH = (height * 0.62) / flagCount;
  const flagGeo = trackGeo(new THREE.PlaneGeometry(0.56, bandH * 0.9), mats.disposables);
  for (let i = 0; i < flagCount; i++) {
    const fm = mats.flagMats[i % mats.flagMats.length];
    const flag = new THREE.Mesh(flagGeo, fm);
    flag.position.set(0.33, height * 0.9 - i * bandH - bandH * 0.5, 0);
    g.add(flag);
  }

  // Stone collar base so it anchors cleanly into hillside ground
  const base = new THREE.Mesh(baseGeo, mats.stoneMat);
  base.position.y = 0.06;
  g.add(base);
  return g;
}

/**
 * Small whitewashed stone Chaitya / mini-stupa shrine lining Kathmandu pilgrimage trails.
 */
export function buildMiniChaitya(mats: CulturalPropMats, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  const base1Geo = trackGeo(new THREE.BoxGeometry(1.12, 0.34, 1.12), mats.disposables);
  const base2Geo = trackGeo(new THREE.BoxGeometry(0.84, 0.28, 0.84), mats.disposables);
  const domeGeo = trackGeo(
    new THREE.SphereGeometry(0.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    mats.disposables
  );
  const lotusGeo = trackGeo(new THREE.TorusGeometry(0.37, 0.04, 6, 16), mats.disposables);
  const harmikaGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.2, 0.28), mats.disposables);
  const spireGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.54, 10), mats.disposables);

  const base1 = new THREE.Mesh(base1Geo, mats.stoneMat);
  base1.position.y = 0.08;
  g.add(base1);

  const base2 = new THREE.Mesh(base2Geo, mats.whitewashMat);
  base2.position.y = 0.38;
  g.add(base2);

  const dome = new THREE.Mesh(domeGeo, mats.whitewashMat);
  dome.position.y = 0.52;
  g.add(dome);

  const lotus = new THREE.Mesh(lotusGeo, mats.goldMat);
  lotus.rotation.x = Math.PI / 2;
  lotus.position.y = 0.82;
  g.add(lotus);

  const harmika = new THREE.Mesh(harmikaGeo, mats.goldMat);
  harmika.position.y = 0.96;
  g.add(harmika);

  const spire = new THREE.Mesh(spireGeo, mats.goldMat);
  spire.position.y = 1.32;
  g.add(spire);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Traditional Newari Pati (pillared open resting pavilion) beside trails & courtyards.
 */
export function buildNewariPati(mats: CulturalPropMats, scale = 1.0): THREE.Group {
  const g = new THREE.Group();

  const plinthGeo = trackGeo(new THREE.BoxGeometry(3.45, 0.54, 2.25), mats.disposables);
  const backGeo = trackGeo(new THREE.BoxGeometry(3.12, 1.75, 0.24), mats.disposables);
  const beamGeo = trackGeo(new THREE.BoxGeometry(3.26, 0.14, 1.82), mats.disposables);
  const pGeo = trackGeo(new THREE.BoxGeometry(0.18, 1.75, 0.18), mats.disposables);
  const benchGeo = trackGeo(new THREE.BoxGeometry(2.92, 0.12, 0.48), mats.disposables);
  const roofGeo = trackGeo(makeFlaredHipRoofGeo(2.58, 1.08, 0.2, 1.24, 0.88), mats.disposables);
  const capGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.15, 0.28, 8), mats.disposables);

  const plinth = new THREE.Mesh(plinthGeo, mats.brickMat);
  plinth.position.y = 0.12;
  g.add(plinth);

  const back = new THREE.Mesh(backGeo, mats.brickMat);
  back.position.set(0, 1.32, -0.84);
  g.add(back);

  for (const px of [-1.36, -0.45, 0.45, 1.36]) {
    const col = new THREE.Mesh(pGeo, mats.woodMat);
    col.position.set(px, 1.32, 0.78);
    g.add(col);
  }

  // Carved timber knee-braces supporting the front beam + hanging brass oil lamps
  const braceGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.48, 0.11), mats.disposables);
  const lampGeo = trackGeo(new THREE.ConeGeometry(0.1, 0.18, 8), mats.disposables);
  for (const bx of [-1.36, -0.45, 0.45, 1.36]) {
    const brace = new THREE.Mesh(braceGeo, mats.woodMat);
    brace.position.set(bx, 1.98, 0.92);
    brace.rotation.x = 0.52;
    g.add(brace);
  }
  for (const lx of [-0.9, 0.9]) {
    const lamp = new THREE.Mesh(lampGeo, mats.goldMat);
    lamp.position.set(lx, 2.02, 1.02);
    lamp.rotation.x = Math.PI;
    g.add(lamp);
  }

  // Stone threshold step in front of the Pati
  const stepGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.22, 0.45), mats.disposables);
  const step = new THREE.Mesh(stepGeo, mats.stoneMat);
  step.position.set(0, 0.04, 1.28);
  g.add(step);

  const beam = new THREE.Mesh(beamGeo, mats.woodMat);
  beam.position.set(0, 2.22, -0.02);
  g.add(beam);

  const bench = new THREE.Mesh(benchGeo, mats.woodMat);
  bench.position.set(0, 0.62, 0.48);
  g.add(bench);

  const roof = new THREE.Mesh(roofGeo, mats.roofTileMat);
  roof.position.y = 2.24;
  roof.castShadow = true;
  g.add(roof);

  const cap = new THREE.Mesh(capGeo, mats.goldMat);
  cap.position.y = 3.36;
  g.add(cap);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Iconic Dharahara-style slender white Kathmandu watchtower landmark.
 */
export function buildDharaharaTower(mats: CulturalPropMats, height = 16.5): THREE.Group {
  const g = new THREE.Group();
  const plinthGeo = trackGeo(new THREE.CylinderGeometry(1.92, 2.34, 1.15, 14), mats.disposables);
  const shaftH = height * 0.8;
  const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.88, 1.48, shaftH, 16), mats.disposables);
  const balGeo = trackGeo(new THREE.CylinderGeometry(1.42, 1.18, 0.36, 16), mats.disposables);
  const railGeo = trackGeo(
    new THREE.CylinderGeometry(1.38, 1.38, 0.48, 16, 1, true),
    mats.disposables
  );
  const domeGeo = trackGeo(
    new THREE.SphereGeometry(0.82, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    mats.disposables
  );
  const spireGeo = trackGeo(new THREE.ConeGeometry(0.16, 1.55, 10), mats.disposables);

  const plinth = new THREE.Mesh(plinthGeo, mats.stoneMat);
  plinth.position.y = 0.25;
  g.add(plinth);

  const plinth2Geo = trackGeo(new THREE.CylinderGeometry(1.62, 1.9, 0.55, 12), mats.disposables);
  const plinth2 = new THREE.Mesh(plinth2Geo, mats.brickMat);
  plinth2.position.y = 0.72;
  g.add(plinth2);

  // Dark carved entrance doorway at base
  const doorGeo = trackGeo(new THREE.BoxGeometry(0.62, 1.1, 0.18), mats.disposables);
  const door = new THREE.Mesh(doorGeo, mats.woodMat);
  door.position.set(0, 1.35, 1.44);
  g.add(door);

  const shaft = new THREE.Mesh(shaftGeo, mats.whitewashMat);
  shaft.position.y = 0.85 + shaftH * 0.5;
  shaft.castShadow = true;
  g.add(shaft);

  // Narrow vertical spiral-stair windows up the tower shaft
  const slitGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.46, 0.12), mats.disposables);
  for (let i = 0; i < 6; i++) {
    const frac = 0.14 + i * 0.12;
    const ang = i * 0.95;
    const r = 1.48 - (1.48 - 0.88) * frac - 0.02;
    const slit = new THREE.Mesh(slitGeo, mats.woodMat);
    slit.position.set(Math.sin(ang) * r, 0.85 + shaftH * frac, Math.cos(ang) * r);
    slit.rotation.y = ang;
    g.add(slit);
  }

  for (const frac of [0.22, 0.48, 0.72]) {
    const r = 1.48 - (1.48 - 0.88) * frac + 0.14;
    const ringGeo = trackGeo(new THREE.CylinderGeometry(r, r, 0.22, 16), mats.disposables);
    const ring = new THREE.Mesh(ringGeo, mats.goldMat);
    ring.position.y = 0.85 + shaftH * frac;
    g.add(ring);
  }

  const balY = 0.85 + shaftH;
  const bal = new THREE.Mesh(balGeo, mats.whitewashMat);
  bal.position.y = balY;
  g.add(bal);

  const rail = new THREE.Mesh(railGeo, mats.goldMat);
  rail.position.y = balY + 0.4;
  g.add(rail);

  const dome = new THREE.Mesh(domeGeo, mats.whitewashMat);
  dome.position.y = balY + 0.82;
  g.add(dome);

  const spire = new THREE.Mesh(spireGeo, mats.goldMat);
  spire.position.y = balY + 2.12;
  g.add(spire);

  return g;
}

/**
 * Iconic Nepali Chautara — two-tier square stone resting platform with a shady Peepal/Banyan tree.
 */
export function buildChautara(mats: CulturalPropMats, treeMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base1Geo = trackGeo(new THREE.BoxGeometry(4.25, 0.54, 4.25), mats.disposables);
  const base2Geo = trackGeo(new THREE.BoxGeometry(3.05, 0.46, 3.05), mats.disposables);
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.38, 2.8, 8), mats.disposables);
  const c1Geo = trackGeo(new THREE.DodecahedronGeometry(1.85, 1), mats.disposables);
  const c2Geo = trackGeo(new THREE.DodecahedronGeometry(1.25, 1), mats.disposables);
  const c3Geo = trackGeo(new THREE.DodecahedronGeometry(1.15, 1), mats.disposables);

  const base1 = new THREE.Mesh(base1Geo, mats.stoneMat);
  base1.position.y = 0.14;
  base1.receiveShadow = true;
  g.add(base1);

  const base2 = new THREE.Mesh(base2Geo, mats.stoneMat);
  base2.position.y = 0.64;
  base2.receiveShadow = true;
  g.add(base2);

  // Small gilded stone offering shrine (mini-diya) tucked beside the Peepal trunk
  const diyaGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.26, 0.28, 8), mats.disposables);
  const diyaTopGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.24, 8), mats.disposables);
  const diya = new THREE.Mesh(diyaGeo, mats.brickMat);
  diya.position.set(1.15, 1.0, 1.15);
  const diyaTop = new THREE.Mesh(diyaTopGeo, mats.goldMat);
  diyaTop.position.set(1.15, 1.24, 1.15);
  g.add(diya, diyaTop);

  const trunk = new THREE.Mesh(trunkGeo, mats.woodMat);
  trunk.position.y = 2.1;
  trunk.castShadow = true;
  g.add(trunk);

  const c1 = new THREE.Mesh(c1Geo, treeMat);
  c1.position.set(0, 3.75, 0);
  c1.scale.set(1.25, 0.78, 1.15);
  c1.castShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(c2Geo, treeMat);
  c2.position.set(0.85, 4.25, 0.55);
  c2.scale.set(1.1, 0.72, 1.0);
  g.add(c2);

  const c3 = new THREE.Mesh(c3Geo, treeMat);
  c3.position.set(-0.8, 4.05, -0.5);
  c3.scale.set(1.05, 0.74, 1.0);
  g.add(c3);

  return g;
}

/**
 * Raised golden Tori (mustard) or lush paddy terrace plot bordered by low earthen bunds.
 */
export function buildNepalFieldPlot(
  width: number,
  depth: number,
  cropMat: THREE.Material,
  bundMat: THREE.Material,
  disposables?: { dispose: () => void }[]
): THREE.Group {
  const g = new THREE.Group();
  const track = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposables?.push(geo);
    return geo;
  };

  const crop = new THREE.Mesh(track(new THREE.BoxGeometry(width, 0.16, depth)), cropMat);
  crop.position.y = 0.08;
  crop.receiveShadow = true;
  g.add(crop);

  const bh = 0.24;
  const bt = 0.26;
  for (const [bx, bz, bw, bd] of [
    [0, depth * 0.5, width + bt, bt],
    [0, -depth * 0.5, width + bt, bt],
    [width * 0.5, 0, bt, depth],
    [-width * 0.5, 0, bt, depth],
  ]) {
    const bund = new THREE.Mesh(track(new THREE.BoxGeometry(bw, bh, bd)), bundMat);
    bund.position.set(bx, bh * 0.5, bz);
    bund.receiveShadow = true;
    g.add(bund);
  }
  return g;
}

/**
 * Ceremonial Kathmandu Valley brick-and-wood entrance archway (Torana Gate) spanning the road
 * at the sacred approach to the Swayambhunath Stupa (desktop enhancement).
 */
export function buildNepalToranaGate(mats: CulturalPropMats, roadWidth = 5.4): THREE.Group {
  const g = new THREE.Group();
  const halfSpan = roadWidth * 0.5 + 1.15;

  const baseGeo = trackGeo(new THREE.BoxGeometry(1.55, 0.85, 1.55), mats.disposables);
  const pillarGeo = trackGeo(new THREE.BoxGeometry(1.12, 4.9, 1.12), mats.disposables);
  const capGeo = trackGeo(new THREE.BoxGeometry(1.38, 0.28, 1.38), mats.disposables);
  const beamGeo = trackGeo(new THREE.BoxGeometry(halfSpan * 2 + 1.6, 0.58, 1.28), mats.disposables);
  const upperBeamGeo = trackGeo(new THREE.BoxGeometry(halfSpan * 2 + 2.4, 0.22, 1.5), mats.disposables);
  const roofGeo = trackGeo(makeFlaredHipRoofGeo(halfSpan + 1.2, 1.45, 0.18, 1.28, 0.42), mats.disposables);
  const gajurGeo = trackGeo(new THREE.ConeGeometry(0.24, 1.05, 8), mats.disposables);
  const orbGeo = trackGeo(new THREE.SphereGeometry(0.16, 10, 8), mats.disposables);
  const lanternGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.34, 8), mats.disposables);

  for (const sx of [-halfSpan, halfSpan]) {
    const base = new THREE.Mesh(baseGeo, mats.stoneMat);
    base.position.set(sx, 0.32, 0);
    base.receiveShadow = true;
    const pillar = new THREE.Mesh(pillarGeo, mats.brickMat);
    pillar.position.set(sx, 3.1, 0);
    pillar.castShadow = true;
    const cap = new THREE.Mesh(capGeo, mats.woodMat);
    cap.position.set(sx, 5.62, 0);
    g.add(base, pillar, cap);

    // Hanging gilded temple lantern on each inner face
    const lantern = new THREE.Mesh(lanternGeo, mats.goldMat);
    lantern.position.set(sx * 0.72, 5.18, 0);
    lantern.rotation.x = Math.PI;
    g.add(lantern);
  }

  const beam = new THREE.Mesh(beamGeo, mats.woodMat);
  beam.position.set(0, 5.95, 0);
  beam.castShadow = true;
  const upperBeam = new THREE.Mesh(upperBeamGeo, mats.goldMat);
  upperBeam.position.set(0, 6.32, 0);
  const roof = new THREE.Mesh(roofGeo, mats.roofTileMat);
  roof.position.set(0, 6.4, 0);
  roof.castShadow = true;
  const gajur = new THREE.Mesh(gajurGeo, mats.goldMat);
  gajur.position.set(0, 8.22, 0);
  const orb = new THREE.Mesh(orbGeo, mats.goldMat);
  orb.position.set(0, 7.82, 0);

  g.add(beam, upperBeam, roof, orb, gajur);

  // Subtle 5-color fluttering prayer flags underneath the lintel beam
  const flagCount = 5;
  const span = halfSpan * 1.32;
  const flagGeo = trackGeo(new THREE.PlaneGeometry(0.46, 0.34), mats.disposables);
  for (let i = 0; i < flagCount; i++) {
    const fm = mats.flagMats[i % mats.flagMats.length];
    const flag = new THREE.Mesh(flagGeo, fm);
    const fx = -span * 0.5 + (i / (flagCount - 1)) * span;
    flag.position.set(fx, 5.42, 0);
    g.add(flag);
  }

  return g;
}