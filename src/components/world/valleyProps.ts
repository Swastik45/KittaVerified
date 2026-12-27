import * as THREE from 'three';
import type { BoxCollider } from './valleyTypes';
import type { LandmarkMats } from './valleyLandmarks';

type DisposableItem = { dispose: () => void };

export interface PropBuildResult {
  group: THREE.Group;
  boxes: BoxCollider[];
}

/**
 * Traditional Nepali Dhunge Dhara (Stone Water Spout / Hiti):
 * - Brick-rimmed shallow basin with shimmering turquoise water
 * - Carved stone back wall & golden Makara-style water spout with flowing stream
 */
export function buildStoneHiti(
  worldX: number,
  baseY: number,
  worldZ: number,
  rotY: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T
): PropBuildResult {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.rotation.y = rotY;

  const skirt = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 1.6, 3.6)), mats.stoneMat);
  skirt.position.y = -0.8;
  group.add(skirt);

  // Brick basin rim
  const rim = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.36, 3.4)), mats.brickMat);
  rim.position.y = 0.18;
  rim.receiveShadow = true;
  group.add(rim);

  // Shimmering turquoise water pool
  const waterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38a3b8,
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.86,
    })
  );
  const pool = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.14, 2.5)), waterMat);
  pool.position.y = 0.34;
  group.add(pool);

  // Carved stone back niche & golden Makara spout
  const wall = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 1.85, 0.45)), mats.stoneMat);
  wall.position.set(0, 1.05, -1.45);
  wall.castShadow = true;
  group.add(wall);

  const spout = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.26, 0.88)), mats.goldMat);
  spout.position.set(0, 1.08, -0.95);
  const stream = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.05, 0.08, 0.76, 8)),
    track(new THREE.MeshBasicMaterial({ color: 0x9de6f5, transparent: true, opacity: 0.78 }))
  );
  stream.position.set(0, 0.68, -0.56);
  group.add(spout, stream);

  return {
    group,
    boxes: [{ x: worldX, z: worldZ, halfW: 2.1, halfD: 1.7, rotY }],
  };
}

/**
 * Sacred Buddhist Mani Wall with 6 golden prayer wheels under a carved tile canopy.
 */
export function buildManiPrayerWheelWall(
  worldX: number,
  baseY: number,
  worldZ: number,
  rotY: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T
): PropBuildResult {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.rotation.y = rotY;

  const base = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 1.8, 1.15)), mats.stoneMat);
  base.position.y = -0.35;
  base.castShadow = base.receiveShadow = true;
  group.add(base);

  const back = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 1.9, 0.24)), mats.brickMat);
  back.position.set(0, 1.45, -0.22);
  group.add(back);

  const wheelGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 12));
  const rimGeo = track(new THREE.TorusGeometry(0.24, 0.03, 6, 12));
  for (let i = 0; i < 6; i++) {
    const wx = -2.0 + i * 0.8;
    const wheel = new THREE.Mesh(wheelGeo, mats.goldMat);
    wheel.position.set(wx, 1.25, 0.12);
    const rim = new THREE.Mesh(rimGeo, mats.darkWoodMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.set(wx, 1.25, 0.12);
    group.add(wheel, rim);
  }

  // Sloped Jhingati tile canopy
  const roof = new THREE.Mesh(track(new THREE.BoxGeometry(5.9, 0.16, 1.55)), mats.roofTileMat);
  roof.position.set(0, 2.52, 0.02);
  roof.rotation.x = 0.18;
  roof.castShadow = true;
  group.add(roof);

  return {
    group,
    boxes: [{ x: worldX, z: worldZ, halfW: 2.8, halfD: 0.65, rotY }],
  };
}

/**
 * Ornate Newari Heritage Archway Gate spanning the valley road toward Swayambhunath & Dharahara.
 */
export function buildHeritageToranaGate(
  worldX: number,
  baseY: number,
  worldZ: number,
  rotY: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T
): PropBuildResult {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.rotation.y = rotY;

  const span = 7.4;
  const h = 5.4;
  for (const sx of [-span * 0.5, span * 0.5]) {
    const foot = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 2.0, 1.15)), mats.stoneMat);
    foot.position.set(sx, -0.35, 0);
    const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.82, h, 0.82)), mats.brickMat);
    pillar.position.set(sx, h * 0.5, 0);
    pillar.castShadow = true;
    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.28, 1.1)), mats.goldMat);
    cap.position.set(sx, h + 0.14, 0);
    group.add(foot, pillar, cap);
  }

  const lintel = new THREE.Mesh(track(new THREE.BoxGeometry(span + 1.4, 0.68, 0.92)), mats.darkWoodMat);
  lintel.position.set(0, h + 0.55, 0);
  const arch = new THREE.Mesh(
    track(new THREE.TorusGeometry(span * 0.42, 0.16, 10, 28, Math.PI)),
    mats.goldMat
  );
  arch.position.set(0, h - 0.1, 0.42);
  const roof = new THREE.Mesh(track(new THREE.BoxGeometry(span + 2.4, 0.24, 1.85)), mats.roofTileMat);
  roof.position.set(0, h + 1.15, 0);
  roof.castShadow = true;
  const gajur = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 1.15, 10)), mats.goldMat);
  gajur.position.set(0, h + 1.85, 0);
  group.add(lintel, arch, roof, gajur);

  // Open center road! Only register the two outer pillars as colliders
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return {
    group,
    boxes: [-span * 0.5, span * 0.5].map((lx) => ({
      x: worldX + lx * c,
      z: worldZ - lx * s,
      halfW: 0.62,
      halfD: 0.62,
      rotY,
    })),
  };
}

/**
 * Charming roadside Nepali Chiya Pasal (Tea Stall) with timber counter, brass kettle & lantern.
 */
export function buildChiyaStall(
  worldX: number,
  baseY: number,
  worldZ: number,
  rotY: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T
): PropBuildResult {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.rotation.y = rotY;

  const base = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 1.5, 3.0)), mats.stoneMat);
  base.position.y = -0.6;
  group.add(base);

  // Timber counter & posts
  const counter = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.96, 0.85)), mats.darkWoodMat);
  counter.position.set(0, 0.62, 0.55);
  counter.castShadow = true;
  group.add(counter);

  const postGeo = track(new THREE.CylinderGeometry(0.08, 0.09, 2.75, 8));
  for (const px of [-1.75, 1.75]) {
    for (const pz of [-1.15, 1.15]) {
      const p = new THREE.Mesh(postGeo, mats.darkWoodMat);
      p.position.set(px, 1.5, pz);
      group.add(p);
    }
  }

  // Brass tea kettle & glowing lantern
  const kettle = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 10, 8)), mats.goldMat);
  kettle.position.set(-0.65, 1.32, 0.55);
  const cups = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.06, 0.14, 8)), mats.whitewashMat);
  cups.position.set(0.35, 1.18, 0.55);
  const lamp = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.14, 8, 8)),
    track(new THREE.MeshBasicMaterial({ color: 0xffd166 }))
  );
  lamp.position.set(0, 2.55, 0.55);
  group.add(kettle, cups, lamp);

  // Crimson & gold sloped awning roof
  const awning = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.2, 0.14, 2.95)),
    track(new THREE.MeshStandardMaterial({ color: 0x9b2226, roughness: 0.78 }))
  );
  awning.position.set(0, 2.95, 0.05);
  awning.rotation.x = 0.22;
  awning.castShadow = true;
  group.add(awning);

  return {
    group,
    boxes: [{ x: worldX, z: worldZ, halfW: 2.0, halfD: 1.45, rotY }],
  };
}

/**
 * Sacred Himalayan Buddhist Chorten (small stupa shrine) used to line mountain passes
 * and heritage city courtyards.
 */
export function buildBuddhistChorten(
  worldX: number,
  baseY: number,
  worldZ: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T,
  scale = 1.0
): PropBuildResult {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.scale.setScalar(scale);

  const plinth1 = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.9, 2.8)), mats.stoneMat);
  plinth1.position.y = 0.05;
  plinth1.castShadow = plinth1.receiveShadow = true;
  const plinth2 = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.6, 2.1)), mats.whitewashMat);
  plinth2.position.y = 0.78;
  plinth2.castShadow = plinth2.receiveShadow = true;
  const dome = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.92, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    mats.whitewashMat
  );
  dome.position.y = 1.08;
  dome.castShadow = true;
  const harmika = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.42, 0.68)), mats.goldMat);
  harmika.position.y = 2.05;
  const spire = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 1.35, 10)), mats.goldMat);
  spire.position.y = 2.88;
  spire.castShadow = true;
  const baseOrb = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 10, 8)), mats.goldMat);
  baseOrb.position.y = 3.62;

  group.add(plinth1, plinth2, dome, harmika, spire, baseOrb);
  return {
    group,
    boxes: [{ x: worldX, z: worldZ, halfW: 1.45 * scale, halfD: 1.45 * scale, rotY: 0 }],
  };
}

/**
 * Multi-story Kathmandu urban building (3–5 floors) with shop awning, lit window rows,
 * concrete parapet roof, and rooftop water tank so the city districts feel truly urban
 * rather than small village cottages.
 */
export function buildKathmanduCityBuilding(
  worldX: number,
  baseY: number,
  worldZ: number,
  rotY: number,
  width: number,
  depth: number,
  floors: number,
  wallMat: THREE.MeshStandardMaterial,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T,
  awningColor = 0x9b2226
): PropBuildResult {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.rotation.y = rotY;

  const floorH = 2.75;
  const totalH = floors * floorH;

  // Deep grounded foundation skirt (zero slope gaps)
  const skirt = new THREE.Mesh(
    track(new THREE.BoxGeometry(width + 0.3, 2.6, depth + 0.3)),
    mats.stoneMat
  );
  skirt.position.y = -1.3;
  group.add(skirt);

  // Main multi-story building mass
  const body = new THREE.Mesh(track(new THREE.BoxGeometry(width, totalH, depth)), wallMat);
  body.position.y = totalH * 0.5;
  body.castShadow = body.receiveShadow = true;
  group.add(body);

  // Horizontal concrete slab ledges between floors
  const ledgeGeo = track(new THREE.BoxGeometry(width + 0.28, 0.16, depth + 0.28));
  for (let f = 1; f <= floors; f++) {
    const ledge = new THREE.Mesh(ledgeGeo, mats.stoneMat);
    ledge.position.y = f * floorH;
    group.add(ledge);
  }

  // Rooftop parapet wall + iconic Kathmandu rooftop water tank
  const parapetH = 0.72;
  const pF = new THREE.Mesh(track(new THREE.BoxGeometry(width + 0.2, parapetH, 0.24)), mats.stoneMat);
  pF.position.set(0, totalH + parapetH * 0.5, depth * 0.5);
  const pB = pF.clone();
  pB.position.z = -depth * 0.5;
  const pL = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, parapetH, depth + 0.2)), mats.stoneMat);
  pL.position.set(-width * 0.5, totalH + parapetH * 0.5, 0);
  const pR = pL.clone();
  pR.position.x = width * 0.5;
  group.add(pF, pB, pL, pR);

  const tankMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 }));
  const tank = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 0.65, 1.35, 12)), tankMat);
  tank.position.set(width * 0.22, totalH + 0.72, -depth * 0.18);
  tank.castShadow = true;
  group.add(tank);

  // Ground-floor Kathmandu shop shutter + colored fabric awning
  const awning = new THREE.Mesh(
    track(new THREE.BoxGeometry(width * 0.86, 0.14, 1.35)),
    track(new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.82 }))
  );
  awning.position.set(0, 2.35, depth * 0.5 + 0.58);
  awning.rotation.x = 0.25;
  awning.castShadow = true;
  group.add(awning);

  // Warm recessed window rows on front & back facades
  const winMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x26323f,
      roughness: 0.22,
      metalness: 0.35,
      emissive: new THREE.Color(0x523915),
      emissiveIntensity: 0.18,
    })
  );
  const winGeo = track(new THREE.BoxGeometry(1.15, 1.15, 0.1));
  const cols = Math.max(2, Math.floor((width - 1.4) / 2.2));
  for (let f = 1; f < floors; f++) {
    const wy = f * floorH + floorH * 0.52;
    for (let c = 0; c < cols; c++) {
      const wx = ((c + 0.5) / cols - 0.5) * (width - 1.2);
      const wf = new THREE.Mesh(winGeo, winMat);
      wf.position.set(wx, wy, depth * 0.5 + 0.02);
      const wb = new THREE.Mesh(winGeo, winMat);
      wb.position.set(wx, wy, -depth * 0.5 - 0.02);
      group.add(wf, wb);
    }
  }

  return {
    group,
    boxes: [{ x: worldX, z: worldZ, halfW: width * 0.5 + 0.2, halfD: depth * 0.5 + 0.2, rotY }],
  };
}
