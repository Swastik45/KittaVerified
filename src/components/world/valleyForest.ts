import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { fetchCachedAssetBuffer } from '@/lib/assetCache';
import type { CorridorSample, WorldObstacle } from './valleyTypes';
import { applyWindSway } from './windSway';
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

interface NormalizedPart {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  isFoliage: boolean;
}

function normalizeModelParts(root: THREE.Object3D, isRock = false): NormalizedPart[] {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const invH = 1 / Math.max(size.y, 0.001);
  const offset = new THREE.Vector3(-center.x, -box.min.y, -center.z);

  const parts: NormalizedPart[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = (mesh.geometry as THREE.BufferGeometry).clone();
    geo.applyMatrix4(mesh.matrixWorld);
    geo.translate(offset.x, offset.y, offset.z);
    geo.scale(invH, invH, invH);
    geo.computeVertexNormals();

    const srcMat = (
      Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
    ) as THREE.MeshStandardMaterial;
    const mat = srcMat.clone();
    const name = (mat.name || '').toLowerCase();
    const isFoliage =
      !isRock &&
      (name.includes('green') ||
        name.includes('leaf') ||
        name.includes('leaves') ||
        name.includes('foliage'));

    // Override default exported metallicFactor (0.4) & low roughness (0.41) for natural matte shading
    mat.metalness = 0.0;
    mat.roughness = isRock ? 0.92 : isFoliage ? 0.86 : 0.92;
    mat.envMapIntensity = 0.25;

    if (isFoliage) {
      // Brighten slightly from dark linear export so foliage reads lush green in Kathmandu sunlight
      mat.color.multiplyScalar(1.35);
      applyWindSway(mat, 0.036, 1.05);
    } else if (!isRock) {
      if (name.includes('wood')) mat.color.multiplyScalar(1.25);
      // Subtle matched trunk bend keeps canopy seamlessly anchored while swaying in the breeze
      applyWindSway(mat, 0.012, 1.05);
    }
    mat.needsUpdate = true;
    parts.push({ geometry: geo, material: mat, isFoliage });
  });

  return parts;
}

/**
 * Renders the lush Kathmandu Valley forest using GPU-instanced GLB models from `/public/models/`:
 * - `PineTree_1.glb` (Himalayan conifers across rolling slopes)
 * - `CommonTree_1.glb` & `BirchTree_1.glb` (broadleaf valley trees)
 * - `Bush_1.glb` (lush undergrowth & roadside greenery)
 * - `Rock_1.glb`, `Rock_2.glb`, `Rock_3.glb` (weathered valley boulders)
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
  const forestGroup = new THREE.Group();
  forestGroup.name = 'ValleyModelsForest';
  scene.add(forestGroup);

  let disposed = false;
  track({
    dispose: () => {
      disposed = true;
      scene.remove(forestGroup);
    },
  });

  const hitsObstacle = (x: number, z: number, r: number) => {
    for (let i = 0; i < reservedSpots.length; i++) {
      const s = reservedSpots[i];
      if (Math.hypot(s.x - x, s.z - z) < s.r + r + 1.1) return true;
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
    sink = 0.14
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

      if (isNearCorridor(samples, x, z, VALLEY_ROAD_OFFSET, VALLEY_ROAD_WIDTH * 1.15)) continue;
      if (isNearCorridor(samples, x, z, VALLEY_RIVER_OFFSET, VALLEY_RIVER_WIDTH * 0.96)) continue;
      if (Math.hypot(x * 0.85, z + 176) < 16.5) continue;

      const y = terrainHeight(x, z);
      if (y > maxH) continue;
      if (hitsObstacle(x, z, minSpacing * 0.45)) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < minSpacing)) continue;

      const scale = minScale + rand() * (maxScale - minScale);
      const l = 0.88 + rand() * 0.28;
      const tint = new THREE.Color(l * (0.94 + rand() * 0.1), l * (1.0 + rand() * 0.08), l * 0.92);

      placed.push({ x, z });
      out.push({
        x,
        y: y - sink,
        z,
        scale,
        yaw: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.05,
        tint,
      });

      if (registerCollision) {
        obstacles.push({ x, z, r: Math.max(0.55, scale * 0.1) });
      }
    }
    return out;
  };

  // Wide-spread Himalayan forest covering the entire expanded map ([-280..280, -420..220])
  const sampleWide = (
    count: number,
    minScale: number,
    maxScale: number,
    minSpacing: number,
    maxH: number,
    registerCollision: boolean,
    sink = 0.18
  ): Placement[] => {
    const out: Placement[] = [];
    const placed: { x: number; z: number }[] = [];
    let attempts = 0;
    const maxAttempts = count * 12;
    while (out.length < count && attempts < maxAttempts) {
      attempts++;
      const x = -275 + rand() * 550;
      const z = -425 + rand() * 645;
      if (isNearCorridor(samples, x, z, VALLEY_ROAD_OFFSET, VALLEY_ROAD_WIDTH * 1.18)) continue;
      if (isNearCorridor(samples, x, z, VALLEY_RIVER_OFFSET, VALLEY_RIVER_WIDTH * 0.98)) continue;
      if (Math.hypot(x * 0.85, z + 176) < 16.5) continue;
      const y = terrainHeight(x, z);
      if (y > maxH) continue;
      if (hitsObstacle(x, z, minSpacing * 0.48)) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < minSpacing)) continue;
      const scale = minScale + rand() * (maxScale - minScale);
      const l = 0.88 + rand() * 0.28;
      const tint = new THREE.Color(l * (0.94 + rand() * 0.1), l * (1.0 + rand() * 0.08), l * 0.92);
      placed.push({ x, z });
      out.push({ x, y: y - sink, z, scale, yaw: rand() * Math.PI * 2, tilt: (rand() - 0.5) * 0.05, tint });
      if (registerCollision) obstacles.push({ x, z, r: Math.max(0.55, scale * 0.1) });
    }
    return out;
  };

  // Blend corridor framing + whole-map wilderness coverage across hills, ridges & far villages
  const pinePlaces = [
    ...sampleZone(130, 12, 130, 6.2, 12.2, 5.2, 36.0, true, 0.22),
    ...sampleWide(140, 6.8, 13.0, 7.5, 30.0, true, 0.24),
  ];
  const commonPlaces = [
    ...sampleZone(85, 9, 110, 5.5, 10.2, 5.4, 27.0, true, 0.2),
    ...sampleWide(95, 5.8, 10.8, 8.0, 24.0, true, 0.22),
  ];
  const birchPlaces = [
    ...sampleZone(55, 10, 110, 5.8, 10.8, 5.6, 29.0, true, 0.2),
    ...sampleWide(60, 6.0, 11.2, 8.5, 25.0, true, 0.22),
  ];
  const bushPlaces = [
    ...sampleZone(140, 5.4, 98, 1.0, 2.35, 2.6, 29.0, false, 0.08),
    ...sampleWide(120, 1.1, 2.4, 5.5, 26.0, false, 0.08),
  ];
  const rock1Places = sampleWide(52, 0.9, 2.3, 6.0, 38.0, false, 0.1);
  const rock2Places = sampleWide(52, 0.9, 2.2, 6.0, 38.0, false, 0.1);
  const rock3Places = sampleWide(48, 0.9, 2.4, 6.0, 38.0, false, 0.1);

  const gltfLoader = new GLTFLoader();
  const spawnGlb = (url: string, placements: Placement[], castShadow: boolean, isRock = false) => {
    if (placements.length === 0) return;

    fetchCachedAssetBuffer(url)
      .then((buf) => {
        if (disposed) return;
        gltfLoader.parse(
          buf,
          '',
          (gltf: GLTF) => {
            if (disposed) return;
            const parts = normalizeModelParts(gltf.scene, isRock);
            for (const part of parts) {
              track(part.geometry);
              track(part.material);

              const mesh = new THREE.InstancedMesh(part.geometry, part.material, placements.length);
              mesh.castShadow = castShadow;
              mesh.receiveShadow = true;

              placements.forEach((p, i) => {
                dummy.position.set(p.x, p.y, p.z);
                dummy.rotation.set(p.tilt, p.yaw, -p.tilt * 0.5);
                dummy.scale.setScalar(p.scale);
                dummy.updateMatrix();
                mesh.setMatrixAt(i, dummy.matrix);
                if (part.isFoliage || isRock) {
                  mesh.setColorAt(i, p.tint);
                }
              });
              mesh.instanceMatrix.needsUpdate = true;
              if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
              mesh.computeBoundingSphere();
              forestGroup.add(mesh);
            }
          },
          (err) => {
            console.warn('[valleyForest] Failed to parse GLB:', url, err);
          }
        );
      })
      .catch((err) => {
        console.warn('[valleyForest] Failed to fetch GLB:', url, err);
      });
  };

  spawnGlb('/models/PineTree_1.glb', pinePlaces, true);
  spawnGlb('/models/CommonTree_1.glb', commonPlaces, true);
  spawnGlb('/models/BirchTree_1.glb', birchPlaces, true);
  spawnGlb('/models/Bush_1.glb', bushPlaces, false);
  spawnGlb('/models/Rock_1.glb', rock1Places, true, true);
  spawnGlb('/models/Rock_2.glb', rock2Places, true, true);
  spawnGlb('/models/Rock_3.glb', rock3Places, true, true);
}
