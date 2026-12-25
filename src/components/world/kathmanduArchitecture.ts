import * as THREE from 'three';
import { buildPrayerFlagString } from './kathmanduEnvironment';

interface ArchMaterials {
  brickMat: THREE.MeshStandardMaterial;
  ochreMat: THREE.MeshStandardMaterial;
  creamMat: THREE.MeshStandardMaterial;
  roofTileMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  whitewashMat: THREE.MeshStandardMaterial;
  windowMat: THREE.MeshBasicMaterial;
  flagMat: THREE.MeshBasicMaterial;
  eyeMat: THREE.MeshBasicMaterial;
  steelMat: THREE.MeshStandardMaterial;
  tankMat: THREE.MeshStandardMaterial;
  disposables: { dispose: () => void }[];
}

/** Swayambhunath / Boudhanath-inspired hilltop Stupa with prayer wheels, Darchor flag poles & deep foundation. */
export function buildStupa(mats: ArchMaterials, scale = 1): THREE.Group {
  const g = new THREE.Group();

  const skirtGeo = new THREE.BoxGeometry(10.2, 2.6, 10.2);
  const b1 = new THREE.BoxGeometry(9.0, 0.9, 9.0);
  const b2 = new THREE.BoxGeometry(7.0, 0.85, 7.0);
  const b3 = new THREE.BoxGeometry(5.4, 0.75, 5.4);
  const corniceGeo = new THREE.BoxGeometry(9.2, 0.16, 9.2);
  const domeGeo = new THREE.SphereGeometry(2.85, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const ringGeo = new THREE.CylinderGeometry(3.05, 3.15, 0.32, 20);
  const harmikaGeo = new THREE.BoxGeometry(1.6, 1.4, 1.6);
  const spireGeo = new THREE.ConeGeometry(0.7, 3.15, 10);
  const umbrellaGeo = new THREE.CylinderGeometry(0.48, 0.58, 0.16, 12);
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.08, 4.4, 6);
  const cornerPoleGeo = new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6);
  const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.42, 8);
  mats.disposables.push(
    skirtGeo, b1, b2, b3, corniceGeo, domeGeo, ringGeo,
    harmikaGeo, spireGeo, umbrellaGeo, poleGeo, cornerPoleGeo, wheelGeo
  );

  const skirt = new THREE.Mesh(skirtGeo, mats.stoneMat);
  skirt.position.y = -1.3;
  const m1 = new THREE.Mesh(b1, mats.whitewashMat);
  m1.position.y = 0.45;
  const c1 = new THREE.Mesh(corniceGeo, mats.goldMat);
  c1.position.y = 0.92;
  const m2 = new THREE.Mesh(b2, mats.whitewashMat);
  m2.position.y = 1.32;
  const m3 = new THREE.Mesh(b3, mats.whitewashMat);
  m3.position.y = 2.08;
  const baseRing = new THREE.Mesh(ringGeo, mats.goldMat);
  baseRing.position.y = 2.42;
  const dome = new THREE.Mesh(domeGeo, mats.whitewashMat);
  dome.position.y = 2.2;

  const harmikaMats = [
    mats.eyeMat, mats.eyeMat, mats.goldMat, mats.goldMat, mats.eyeMat, mats.eyeMat,
  ];
  const harmika = new THREE.Mesh(harmikaGeo, harmikaMats);
  harmika.position.y = 5.55;
  const spire = new THREE.Mesh(spireGeo, mats.goldMat);
  spire.position.y = 7.75;
  const umbrella = new THREE.Mesh(umbrellaGeo, mats.goldMat);
  umbrella.position.y = 9.42;
  const tipPole = new THREE.Mesh(poleGeo, mats.goldMat);
  tipPole.position.y = 7.7;

  g.add(skirt, m1, c1, m2, m3, baseRing, dome, harmika, spire, umbrella, tipPole);

  // Subtle row of gilded prayer wheels around the circumambulation plinth
  for (let i = -3; i <= 3; i += 2) {
    const fW = new THREE.Mesh(wheelGeo, mats.goldMat);
    fW.position.set(i * 0.95, 0.52, 4.62);
    const bW = new THREE.Mesh(wheelGeo, mats.goldMat);
    bW.position.set(i * 0.95, 0.52, -4.62);
    g.add(fW, bW);
  }

  // 4 radiating Lungta prayer flag cables anchored to corner wooden poles
  const top = new THREE.Vector3(0, 9.05, 0);
  const corners = [
    new THREE.Vector3(-4.35, 2.2, -4.35),
    new THREE.Vector3(4.35, 2.2, -4.35),
    new THREE.Vector3(-4.35, 2.2, 4.35),
    new THREE.Vector3(4.35, 2.2, 4.35),
  ];
  corners.forEach((c) => {
    const pMesh = new THREE.Mesh(cornerPoleGeo, mats.darkWoodMat);
    pMesh.position.set(c.x, 1.35, c.z);
    g.add(pMesh);
    g.add(buildPrayerFlagString(mats, top, c, 0.95, 0.5));
  });

  g.scale.setScalar(scale);
  return g;
}

/** Two-tier Newari Pagoda temple with carved struts (Tundal), stone skirt & golden gajur. */
export function buildPagodaTemple(mats: ArchMaterials, scale = 1): THREE.Group {
  const g = new THREE.Group();

  const skirtGeo = new THREE.BoxGeometry(6.6, 2.2, 6.6);
  const plinth1 = new THREE.BoxGeometry(5.9, 0.65, 5.9);
  const plinth2 = new THREE.BoxGeometry(4.7, 0.6, 4.7);
  const core1 = new THREE.BoxGeometry(3.2, 2.25, 3.2);
  const roof1 = new THREE.ConeGeometry(3.95, 1.45, 4);
  const core2 = new THREE.BoxGeometry(2.15, 1.55, 2.15);
  const roof2 = new THREE.ConeGeometry(2.8, 1.35, 4);
  const gajur = new THREE.ConeGeometry(0.24, 1.3, 8);
  const strutGeo = new THREE.BoxGeometry(0.12, 0.85, 0.12);
  const doorGeo = new THREE.PlaneGeometry(0.95, 1.35);
  mats.disposables.push(skirtGeo, plinth1, plinth2, core1, roof1, core2, roof2, gajur, strutGeo, doorGeo);

  const skirt = new THREE.Mesh(skirtGeo, mats.stoneMat);
  skirt.position.y = -1.1;
  const p1 = new THREE.Mesh(plinth1, mats.brickMat);
  p1.position.y = 0.32;
  const p2 = new THREE.Mesh(plinth2, mats.stoneMat);
  p2.position.y = 0.92;
  const c1 = new THREE.Mesh(core1, mats.brickMat);
  c1.position.y = 2.32;
  const r1 = new THREE.Mesh(roof1, mats.roofTileMat);
  r1.position.y = 3.82;
  r1.rotation.y = Math.PI / 4;
  const c2 = new THREE.Mesh(core2, mats.darkWoodMat);
  c2.position.y = 4.82;
  const r2 = new THREE.Mesh(roof2, mats.roofTileMat);
  r2.position.y = 6.02;
  r2.rotation.y = Math.PI / 4;
  const tip = new THREE.Mesh(gajur, mats.goldMat);
  tip.position.y = 7.18;

  // Angled carved wooden Tundal roof struts supporting lower eaves
  for (const sx of [-1.2, 1.2]) {
    for (const sz of [-1.72, 1.72]) {
      const strut = new THREE.Mesh(strutGeo, mats.darkWoodMat);
      strut.position.set(sx, 2.95, sz);
      strut.rotation.x = sz > 0 ? 0.55 : -0.55;
      g.add(strut);
    }
  }

  // Warm shrine doorway glow framed in carved wood
  const door = new THREE.Mesh(doorGeo, mats.windowMat);
  door.position.set(0, 1.9, 1.63);

  g.add(skirt, p1, p2, c1, r1, c2, r2, tip, door);
  g.scale.setScalar(scale);
  return g;
}

/** Authentic Kathmandu Valley house (0 = Newari brick, 1 = ochre plaster, 2 = flat-roof terrace w/ rooftop tank). */
export function buildKathmanduHouse(mats: ArchMaterials, variant: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const v = variant % 3;

  const w = v === 2 ? 3.3 : 2.95;
  const d = v === 2 ? 2.7 : 2.45;
  const h = v === 0 ? 3.25 : v === 1 ? 2.65 : 3.55;

  const skirtGeo = new THREE.BoxGeometry(w + 0.14, 1.85, d + 0.14);
  const bodyGeo = new THREE.BoxGeometry(w, h, d);
  const winGeo = new THREE.PlaneGeometry(0.5, 0.58);
  const frameGeo = new THREE.BoxGeometry(0.62, 0.72, 0.06);
  const bandGeo = new THREE.BoxGeometry(w + 0.16, 0.13, d + 0.16);
  mats.disposables.push(skirtGeo, bodyGeo, winGeo, frameGeo, bandGeo);

  const skirt = new THREE.Mesh(skirtGeo, mats.stoneMat);
  skirt.position.y = -0.92;
  const wallMat = v === 0 ? mats.brickMat : v === 1 ? mats.ochreMat : mats.creamMat;
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = h * 0.5;
  g.add(skirt, body);

  if (v === 2) {
    // Modern Kathmandu flat-roof terrace home with parapet, stair cover & black rooftop water tank
    const parapetGeo = new THREE.BoxGeometry(w + 0.18, 0.36, d + 0.18);
    const stairGeo = new THREE.BoxGeometry(1.15, 1.0, 1.15);
    const tankGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.58, 10);
    mats.disposables.push(parapetGeo, stairGeo, tankGeo);
    const parapet = new THREE.Mesh(parapetGeo, mats.brickMat);
    parapet.position.y = h + 0.18;
    const stair = new THREE.Mesh(stairGeo, mats.ochreMat);
    stair.position.set(w * 0.22, h + 0.58, -d * 0.2);
    const tank = new THREE.Mesh(tankGeo, mats.tankMat);
    tank.position.set(-w * 0.24, h + 0.62, -d * 0.18);
    g.add(parapet, stair, tank);
  } else {
    // Classic sloped Nepali Jhingati tile roof with carved wooden floor belt & deep eaves
    const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.82, 1.4, 4);
    const midBand = new THREE.Mesh(bandGeo, mats.darkWoodMat);
    midBand.position.y = h * 0.52;
    const topBand = new THREE.Mesh(bandGeo, mats.darkWoodMat);
    topBand.position.y = h - 0.04;
    mats.disposables.push(roofGeo);
    const roof = new THREE.Mesh(roofGeo, mats.roofTileMat);
    roof.position.y = h + 0.68;
    roof.rotation.y = Math.PI / 4;
    g.add(midBand, topBand, roof);
  }

  // Carved wood window frames + glowing amber muntin windows on front & back
  const floors = h >= 3.2 ? 2 : 1;
  for (let fl = 0; fl < floors; fl++) {
    const wy = 1.02 + fl * 1.25;
    for (const wx of [-w * 0.26, w * 0.26]) {
      const ff = new THREE.Mesh(frameGeo, mats.darkWoodMat);
      ff.position.set(wx, wy, d * 0.5 + 0.01);
      const wf = new THREE.Mesh(winGeo, mats.windowMat);
      wf.position.set(wx, wy, d * 0.5 + 0.05);

      const fb = new THREE.Mesh(frameGeo, mats.darkWoodMat);
      fb.position.set(wx, wy, -(d * 0.5 + 0.01));
      const wb = new THREE.Mesh(winGeo, mats.windowMat);
      wb.position.set(wx, wy, -(d * 0.5 + 0.05));
      wb.rotation.y = Math.PI;
      g.add(ff, wf, fb, wb);
    }
  }

  g.scale.setScalar(scale);
  return g;
}

/** Iconic Nepal Jholunge Pul (suspension footbridge) with stone abutments, vertical hangers & flags. */
export function buildSuspensionBridge(
  mats: ArchMaterials,
  span = 8.4,
  height = 3.2
): THREE.Group {
  const g = new THREE.Group();
  const half = span * 0.5;

  const pierGeo = new THREE.BoxGeometry(1.3, 2.8, 2.25);
  const towerGeo = new THREE.BoxGeometry(0.32, height, 0.32);
  const crossGeo = new THREE.BoxGeometry(0.28, 0.28, 1.9);
  const deckGeo = new THREE.BoxGeometry(span, 0.18, 1.38);
  const hangerGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 4);
  mats.disposables.push(pierGeo, towerGeo, crossGeo, deckGeo, hangerGeo);

  for (const sx of [-half, half]) {
    const pier = new THREE.Mesh(pierGeo, mats.stoneMat);
    pier.position.set(sx, -0.75, 0);
    g.add(pier);
    for (const sz of [-0.78, 0.78]) {
      const post = new THREE.Mesh(towerGeo, mats.steelMat);
      post.position.set(sx, height * 0.5, sz);
      g.add(post);
    }
    const bar = new THREE.Mesh(crossGeo, mats.steelMat);
    bar.position.set(sx, height - 0.18, 0);
    g.add(bar);
  }

  const deck = new THREE.Mesh(deckGeo, mats.darkWoodMat);
  deck.position.y = 0.55;
  g.add(deck);

  // Vertical suspender cables linking catenary cable to wooden deck
  const cableSteps = 7;
  for (let i = 1; i < cableSteps; i++) {
    const u = i / cableSteps;
    const x = THREE.MathUtils.lerp(-half, half, u);
    const topY = height - 0.15 - Math.sin(u * Math.PI) * 1.15;
    const len = Math.max(0.4, topY - 0.55);
    for (const sz of [-0.72, 0.72]) {
      const hMesh = new THREE.Mesh(hangerGeo, mats.steelMat);
      hMesh.scale.set(1, len, 1);
      hMesh.position.set(x, 0.55 + len * 0.5, sz);
      g.add(hMesh);
    }
  }

  g.add(
    buildPrayerFlagString(
      mats,
      new THREE.Vector3(-half, height - 0.15, 0.78),
      new THREE.Vector3(half, height - 0.15, 0.78),
      1.15,
      0.52
    )
  );
  g.add(
    buildPrayerFlagString(
      mats,
      new THREE.Vector3(-half, height - 0.15, -0.78),
      new THREE.Vector3(half, height - 0.15, -0.78),
      1.15,
      0.52
    )
  );

  return g;
}
