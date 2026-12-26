import * as THREE from 'three';
import type { CorridorSample, WorldObstacle } from './valleyTypes';
import {
  VALLEY_RIVER_OFFSET,
  VALLEY_RIVER_WIDTH,
  VALLEY_ROAD_OFFSET,
  VALLEY_ROAD_WIDTH,
  isNearCorridor,
  terrainHeight,
} from './valleyTerrain';

type DisposableItem = { dispose: () => void };

function seeded(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface Placement {
  x: number;
  y: number;
  z: number;
  scale: number;
  yaw: number;
  tilt: number;
  tint: THREE.Color;
}

/**
 * Renders an open-world Himalayan forest using GPU-instanced meshes (InstancedMesh):
 * - Layered conifers (Himalayan pine / deodar) on mid/high slopes
 * - Broadleaf valley trees near meadows & villages
 * - Low shrubs & weathered valley boulders
 * Uses only a handful of draw calls for 350+ instanced assets with real shadow casting.
 */
export function buildInstancedForest(
  scene: THREE.Scene,
  curve: THREE.CatmullRomCurve3,
  samples: CorridorSample[],
  obstacles: WorldObstacle[],
  reservedSpots: { x: number; z: number; r: number }[],
  isCoarsePointer: boolean,
  track: <T extends DisposableItem>(x: T) => T
): void {
  const rand = seeded(4099);
  const dummy = new THREE.Object3D();

  const hitsObstacle = (x: number, z: number, r: number) => {
    for (let i = 0; i < reservedSpots.length; i++) {
      const s = reservedSpots[i];
      if (Math.hypot(s.x - x, s.z - z) < s.r + r + 1.2) return true;
    }
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (Math.hypot(o.x - x, o.z - z) < o.r + r) return true;
    }
    return false;
  };

  const sampleZone = (
    count: number,
    minOff: number,
    maxOff: number,
    minScale: number,
    maxScale: number,
    minSpacing: number,
    maxH: number,
    registerCollision: boolean,
    palette: number[]
  ): Placement[] => {
    const out: Placement[] = [];
    const placed: { x: number; z: number }[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    let attempts = 0;
    const maxAttempts = count * 14;

    while (out.length < count && attempts < maxAttempts) {
      attempts++;
      const t = 0.02 + rand() * 0.96;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const side = rand() > 0.48 ? 1 : -1;
      const off = minOff + rand() * (maxOff - minOff);
      const x = pt.x + right.x * off * side + (rand() - 0.5) * 6;
      const z = pt.z + right.z * off * side + (rand() - 0.5) * 6;

      // Keep road, river, and Swayambhunath plateau clear
      if (isNearCorridor(samples, x, z, VALLEY_ROAD_OFFSET, VALLEY_ROAD_WIDTH * 1.15)) continue;
      if (isNearCorridor(samples, x, z, VALLEY_RIVER_OFFSET, VALLEY_RIVER_WIDTH * 0.95)) continue;
      if (Math.hypot(x * 0.85, z + 176) < 16.5) continue;

      const y = terrainHeight(x, z);
      if (y > maxH) continue;
      if (hitsObstacle(x, z, minSpacing * 0.55)) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < minSpacing)) continue;

      const scale = minScale + rand() * (maxScale - minScale);
      const hex = palette[Math.floor(rand() * palette.length)];
      const tint = new THREE.Color(hex);
      tint.offsetHSL((rand() - 0.5) * 0.03, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.06);

      placed.push({ x, z });
      out.push({
        x,
        y: y - 0.14,
        z,
        scale,
        yaw: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.06,
        tint,
      });

      if (registerCollision) {
        obstacles.push({ x, z, r: Math.max(0.7, scale * 0.45) });
      }
    }
    return out;
  };

  // Shared materials
  const trunkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.96, metalness: 0.0 })
  );
  const pineLeafMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.0 })
  );
  const broadLeafMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.0, flatShading: true })
  );
  const bushMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true })
  );
  const rockMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.04, flatShading: true })
  );

  // 1) Himalayan layered deodar pines (4 fuller overlapping tiers + sunlit gradient)
  const pineCount = isCoarsePointer ? 110 : 240;
  const pines = sampleZone(
    pineCount,
    18,
    145,
    0.9,
    1.68,
    5.6,
    34.0,
    true,
    [0x21572d, 0x2a6635, 0x1b4a26, 0x31703b, 0x265e32]
  );
  if (pines.length > 0) {
    const pTrunkGeo = track(new THREE.CylinderGeometry(0.16, 0.36, 3.4, 7));
    pTrunkGeo.translate(0, 1.7, 0);
    const tier1Geo = track(new THREE.ConeGeometry(2.25, 2.7, 8));
    tier1Geo.translate(0, 2.9, 0);
    const tier2Geo = track(new THREE.ConeGeometry(1.85, 2.6, 8));
    tier2Geo.translate(0, 4.4, 0);
    const tier3Geo = track(new THREE.ConeGeometry(1.38, 2.3, 7));
    tier3Geo.translate(0, 5.8, 0);
    const tier4Geo = track(new THREE.ConeGeometry(0.86, 1.9, 7));
    tier4Geo.translate(0, 7.0, 0);

    const pTrunks = new THREE.InstancedMesh(pTrunkGeo, trunkMat, pines.length);
    const pT1 = new THREE.InstancedMesh(tier1Geo, pineLeafMat, pines.length);
    const pT2 = new THREE.InstancedMesh(tier2Geo, pineLeafMat, pines.length);
    const pT3 = new THREE.InstancedMesh(tier3Geo, pineLeafMat, pines.length);
    const pT4 = new THREE.InstancedMesh(tier4Geo, pineLeafMat, pines.length);
    pTrunks.castShadow = !isCoarsePointer;
    pT1.castShadow = pT2.castShadow = pT3.castShadow = pT4.castShadow = !isCoarsePointer;
    pT1.receiveShadow = pT2.receiveShadow = pT3.receiveShadow = true;

    pines.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.tilt, p.yaw, -p.tilt * 0.5);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(i, dummy.matrix);
      pT1.setMatrixAt(i, dummy.matrix);
      pT2.setMatrixAt(i, dummy.matrix);
      pT3.setMatrixAt(i, dummy.matrix);
      pT4.setMatrixAt(i, dummy.matrix);
      pT1.setColorAt(i, p.tint.clone().offsetHSL(0, 0, -0.04));
      pT2.setColorAt(i, p.tint);
      pT3.setColorAt(i, p.tint.clone().offsetHSL(0.01, 0.02, 0.04));
      pT4.setColorAt(i, p.tint.clone().offsetHSL(0.02, 0.04, 0.09));
    });
    scene.add(pTrunks, pT1, pT2, pT3, pT4);
  }

  // 2) Broadleaf valley trees (3 overlapping smooth rounded lobes for lush canopies)
  const broadCount = isCoarsePointer ? 80 : 170;
  const broads = sampleZone(
    broadCount,
    11,
    115,
    0.85,
    1.46,
    5.8,
    21.0,
    true,
    [0x3f822b, 0x529934, 0x357025, 0x62a638, 0x4b8f30]
  );
  if (broads.length > 0) {
    const bTrunkGeo = track(new THREE.CylinderGeometry(0.15, 0.34, 2.5, 7));
    bTrunkGeo.translate(0, 1.25, 0);
    const crownA = track(new THREE.IcosahedronGeometry(1.72, 1));
    crownA.scale(1.12, 0.88, 1.04);
    crownA.translate(0, 3.45, 0);
    const crownB = track(new THREE.IcosahedronGeometry(1.22, 1));
    crownB.translate(0.92, 2.95, 0.52);
    const crownC = track(new THREE.IcosahedronGeometry(1.14, 1));
    crownC.translate(-0.82, 3.05, -0.42);

    const bTrunks = new THREE.InstancedMesh(bTrunkGeo, trunkMat, broads.length);
    const bCA = new THREE.InstancedMesh(crownA, broadLeafMat, broads.length);
    const bCB = new THREE.InstancedMesh(crownB, broadLeafMat, broads.length);
    const bCC = new THREE.InstancedMesh(crownC, broadLeafMat, broads.length);
    bTrunks.castShadow = !isCoarsePointer;
    bCA.castShadow = bCB.castShadow = bCC.castShadow = !isCoarsePointer;
    bCA.receiveShadow = bCB.receiveShadow = bCC.receiveShadow = true;

    broads.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.tilt, p.yaw, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      bTrunks.setMatrixAt(i, dummy.matrix);
      bCA.setMatrixAt(i, dummy.matrix);
      bCB.setMatrixAt(i, dummy.matrix);
      bCC.setMatrixAt(i, dummy.matrix);
      bCA.setColorAt(i, p.tint.clone().offsetHSL(0.01, 0.02, 0.04));
      bCB.setColorAt(i, p.tint);
      bCC.setColorAt(i, p.tint.clone().offsetHSL(-0.01, 0, -0.04));
    });
    scene.add(bTrunks, bCA, bCB, bCC);
  }

  // 3) Shrubs & low undergrowth
  const bushCount = isCoarsePointer ? 95 : 220;
  const bushes = sampleZone(
    bushCount,
    6.5,
    92,
    0.58,
    1.22,
    2.6,
    24.0,
    false,
    [0x3f7a2d, 0x4e8f34, 0x5c9c3a]
  );
  if (bushes.length > 0) {
    const bGeo = track(new THREE.DodecahedronGeometry(0.72, 0));
    bGeo.scale(1.25, 0.72, 1.15);
    bGeo.translate(0, 0.36, 0);
    const bMesh = new THREE.InstancedMesh(bGeo, bushMat, bushes.length);
    bMesh.receiveShadow = true;
    bushes.forEach((p, i) => {
      dummy.position.set(p.x, p.y + 0.04, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(p.scale * 1.1, p.scale * 0.85, p.scale);
      dummy.updateMatrix();
      bMesh.setMatrixAt(i, dummy.matrix);
      bMesh.setColorAt(i, p.tint);
    });
    scene.add(bMesh);
  }

  // 4) Weathered Himalayan boulders
  const rockCount = isCoarsePointer ? 40 : 90;
  const rocks = sampleZone(
    rockCount,
    12,
    125,
    0.65,
    1.75,
    4.4,
    28.0,
    false,
    [0x7d7a72, 0x8f8a80, 0x6b6862, 0x999286]
  );
  if (rocks.length > 0) {
    const rGeo = track(new THREE.DodecahedronGeometry(0.85, 0));
    rGeo.scale(1.3, 0.72, 1.0);
    rGeo.translate(0, 0.32, 0);
    const rMesh = new THREE.InstancedMesh(rGeo, rockMat, rocks.length);
    rMesh.castShadow = !isCoarsePointer;
    rMesh.receiveShadow = true;
    rocks.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.05, p.z);
      dummy.rotation.set(p.tilt * 3, p.yaw, p.tilt * 2);
      dummy.scale.set(p.scale, p.scale * 0.82, p.scale * 1.12);
      dummy.updateMatrix();
      rMesh.setMatrixAt(i, dummy.matrix);
      rMesh.setColorAt(i, p.tint);
    });
    scene.add(rMesh);
  }
}
