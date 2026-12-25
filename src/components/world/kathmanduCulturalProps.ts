import * as THREE from 'three';

export interface CulturalPropMats {
  whitewashMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  roofTileMat: THREE.MeshStandardMaterial;
  brickMat: THREE.MeshStandardMaterial;
  flagMats: THREE.MeshStandardMaterial[];
  disposables: THREE.Material[];
}

export function createCulturalPropMats(base: {
  whitewashMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  roofTileMat: THREE.MeshStandardMaterial;
  brickMat: THREE.MeshStandardMaterial;
}): CulturalPropMats {
  const flagColors = [0x2662b8, 0xf5f5f0, 0xc83a32, 0x2f8a48, 0xe8b92e];
  const flagMats = flagColors.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.85,
        side: THREE.DoubleSide,
      })
  );
  return {
    whitewashMat: base.whitewashMat,
    goldMat: base.goldMat,
    stoneMat: base.stoneMat,
    woodMat: base.darkWoodMat,
    roofTileMat: base.roofTileMat,
    brickMat: base.brickMat,
    flagMats,
    disposables: flagMats,
  };
}

/**
 * Tall vertical Darchog prayer flag pole — iconic around Swayambhunath, Boudha & hill passes.
 */
export function buildPrayerFlagPole(mats: CulturalPropMats, height = 7.2): THREE.Group {
  const g = new THREE.Group();
  const poleGeo = new THREE.CylinderGeometry(0.055, 0.085, height, 6);
  const pole = new THREE.Mesh(poleGeo, mats.woodMat);
  pole.position.y = height * 0.5;
  pole.castShadow = false;
  g.add(pole);

  // Small gilded finial tip
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.35, 6), mats.goldMat);
  tip.position.y = height + 0.16;
  g.add(tip);

  // Vertical cascading prayer flag banner (5 traditional colors: blue, white, red, green, yellow)
  const flagCount = 5;
  const bandH = (height * 0.62) / flagCount;
  const flagGeo = new THREE.PlaneGeometry(0.55, bandH * 0.9);
  for (let i = 0; i < flagCount; i++) {
    const fm = mats.flagMats[i % mats.flagMats.length];
    const flag = new THREE.Mesh(flagGeo, fm);
    flag.position.set(0.32, height * 0.9 - i * bandH - bandH * 0.5, 0);
    g.add(flag);
  }

  // Stone collar base so it anchors cleanly into hillside ground
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.35, 8), mats.stoneMat);
  base.position.y = 0.08;
  g.add(base);
  return g;
}

/**
 * Small whitewashed stone Chaitya / mini-stupa shrine lining Kathmandu pilgrimage trails.
 */
export function buildMiniChaitya(mats: CulturalPropMats, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  const base1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, 1.1), mats.stoneMat);
  base1.position.y = 0.12;
  g.add(base1);

  const base2 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.28, 0.84), mats.whitewashMat);
  base2.position.y = 0.4;
  g.add(base2);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
    mats.whitewashMat
  );
  dome.position.y = 0.54;
  g.add(dome);

  const harmika = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.26), mats.goldMat);
  harmika.position.y = 0.95;
  g.add(harmika);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 8), mats.goldMat);
  spire.position.y = 1.28;
  g.add(spire);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Traditional Newari Pati (pillared open resting pavilion) beside trails & courtyards.
 */
export function buildNewariPati(mats: CulturalPropMats, scale = 1.0): THREE.Group {
  const g = new THREE.Group();

  // Raised brick plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.52, 2.2), mats.brickMat);
  plinth.position.y = 0.18;
  g.add(plinth);

  // Back wall
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.75, 0.24), mats.brickMat);
  back.position.set(0, 1.32, -0.82);
  g.add(back);

  // Front carved timber pillars
  const pGeo = new THREE.BoxGeometry(0.18, 1.75, 0.18);
  for (const px of [-1.35, -0.45, 0.45, 1.35]) {
    const col = new THREE.Mesh(pGeo, mats.woodMat);
    col.position.set(px, 1.32, 0.78);
    g.add(col);
  }

  // Timber front bench
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 0.46), mats.woodMat);
  bench.position.set(0, 0.62, 0.46);
  g.add(bench);

  // Overhanging pitched Jhingati clay tile roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.05, 4), mats.roofTileMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.25, 1.0, 0.88);
  roof.position.y = 2.66;
  g.add(roof);

  // Small gilded roof ridge cap
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.26, 6), mats.goldMat);
  cap.position.y = 3.2;
  g.add(cap);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Iconic Dharahara-style slender white Kathmandu watchtower landmark.
 */
export function buildDharaharaTower(mats: CulturalPropMats, height = 16.5): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, 1.1, 12), mats.stoneMat);
  plinth.position.y = 0.4;
  g.add(plinth);

  const shaftH = height * 0.8;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.48, shaftH, 14), mats.whitewashMat);
  shaft.position.y = 0.9 + shaftH * 0.5;
  g.add(shaft);

  // Decorative cornice rings
  for (const frac of [0.22, 0.48, 0.72]) {
    const r = 1.48 - (1.48 - 0.88) * frac + 0.14;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.22, 14), mats.goldMat);
    ring.position.y = 0.9 + shaftH * frac;
    g.add(ring);
  }

  // Iconic upper observation balcony
  const balY = 0.9 + shaftH;
  const bal = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.18, 0.36, 14), mats.whitewashMat);
  bal.position.y = balY;
  g.add(bal);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 0.48, 12, 1, true), mats.goldMat);
  rail.position.y = balY + 0.4;
  g.add(rail);

  // Domed top & slender brass finial
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.82, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.whitewashMat);
  dome.position.y = balY + 0.85;
  g.add(dome);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.5, 8), mats.goldMat);
  spire.position.y = balY + 2.15;
  g.add(spire);

  return g;
}

/**
 * Iconic Nepali Chautara — two-tier square stone resting platform with a shady Peepal/Banyan tree.
 */
export function buildChautara(mats: CulturalPropMats, treeMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.52, 4.2), mats.stoneMat);
  base1.position.y = 0.2;
  g.add(base1);

  const base2 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.44, 3.0), mats.stoneMat);
  base2.position.y = 0.68;
  g.add(base2);

  // Trunk & lush layered canopy
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 2.8, 7), mats.woodMat);
  trunk.position.y = 2.1;
  g.add(trunk);

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 0), treeMat);
  c1.position.set(0, 3.75, 0);
  c1.scale.set(1.25, 0.78, 1.15);
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), treeMat);
  c2.position.set(0.85, 4.25, 0.55);
  c2.scale.set(1.1, 0.72, 1.0);
  g.add(c2);

  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), treeMat);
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
  bundMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const crop = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, depth), cropMat);
  crop.position.y = 0.08;
  crop.receiveShadow = true;
  g.add(crop);

  const bh = 0.22;
  const bt = 0.24;
  for (const [bx, bz, bw, bd] of [
    [0, depth * 0.5, width + bt, bt],
    [0, -depth * 0.5, width + bt, bt],
    [width * 0.5, 0, bt, depth],
    [-width * 0.5, 0, bt, depth],
  ]) {
    const bund = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bundMat);
    bund.position.set(bx, bh * 0.5, bz);
    bund.receiveShadow = true;
    g.add(bund);
  }
  return g;
}
