import * as THREE from 'three';
import type { BridgeDeck, CorridorSample, RoundBalcony, SpiralStair, WalkablePlatform, WalkableRamp } from './valleyTypes';

export const VALLEY_ROAD_OFFSET = 0;
export const VALLEY_ROAD_WIDTH = 5.6;
export const VALLEY_RIVER_OFFSET = -10.4;
export const VALLEY_RIVER_WIDTH = 6.2;

export const VALLEY_WORLD_BOUNDS = {
  minX: -300,
  maxX: 300,
  minZ: -440,
  maxZ: 240,
};

export const VALLEY_UP = new THREE.Vector3(0, 1, 0);

export function cellHash(cx: number, cz: number): number {
  const v = Math.sin(cx * 127.1 + cz * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

interface FlatPad {
  x: number;
  z: number;
  innerR: number;
  outerR: number;
  y: number;
}

const terrainFlatPads: FlatPad[] = [];

export function clearTerrainFlatPads() {
  terrainFlatPads.length = 0;
}

/**
 * Flattens the valley heightfield smoothly inside [innerR, outerR] around a major monument
 * (just like Swayambhunath's plateau) so zero uphill grass clips walls and zero stairs float!
 */
export function registerTerrainFlatPad(x: number, z: number, innerR: number, outerR: number) {
  const y = terrainHeight(x, z);
  terrainFlatPads.push({ x, z, innerR, outerR, y });
}

/**
 * Huge continuous heightfield for the Kathmandu Valley floor, rolling foothills,
 * 360° perimeter mountain rim, and the elevated Swayambhunath Stupa plateau.
 */
export function terrainHeight(x: number, z: number): number {
  const north = THREE.MathUtils.smoothstep(-z, 35, 185);
  const southRim = THREE.MathUtils.smoothstep(z, 125, 290) * 16.0;
  const rolling = Math.sin(x * 0.032) * 1.15 + Math.cos(z * 0.028 + x * 0.016) * 0.85;
  const sideBowl = THREE.MathUtils.smoothstep(Math.abs(x), 72, 290) * 20.0;
  const hills = north * (Math.sin(x * 0.022 + 1.4) * 1.4 + 4.2);
  const ridge = Math.pow(north, 1.9) * (6.2 + Math.cos(x * 0.035) * 1.2);
  let h = rolling * 0.7 + hills + ridge + sideBowl + southRim - 0.35;

  // Keep the natural rolling valley hills everywhere; individual flat pads handle buildings directly!
  const corridorBlend = (1 - THREE.MathUtils.smoothstep(Math.abs(x), 14, 34)) * (1 - north * 0.85);
  const terraceH = hills + ridge * 0.45 + 0.25;
  h = h * (1 - corridorBlend * 0.55) + terraceH * (corridorBlend * 0.55);

  // Climbable Himalayan ridge pass (z: -215 -> -335) and hidden trans-Himalayan valley beyond (-335 -> -460)
  const himalRise = THREE.MathUtils.smoothstep(-z, 215, 315);
  const himalDrop = THREE.MathUtils.smoothstep(-z, 335, 430);
  const passSaddle = 1 - Math.exp(-(x * x) / 3800) * 0.38; // walkable central pass dipping between peaks
  const alpinePeaks =
    (Math.sin(x * 0.028 + 0.4) * 7.5 + Math.cos(x * 0.052 - z * 0.018) * 4.5) *
    THREE.MathUtils.clamp(Math.abs(x) / 95, 0.2, 1.2);
  h += (himalRise * (1 - himalDrop * 0.78)) * (26.0 * passSaddle + Math.max(0, alpinePeaks));

  const stupaDist = Math.hypot(x * 0.78, z + 176);
  const plateauBlend = 1 - THREE.MathUtils.smoothstep(stupaDist, 16, 40);
  h = h * (1 - plateauBlend) + 10.6 * plateauBlend;

  // Monument flat pads (e.g., Dharahara courtyard)
  for (let i = 0; i < terrainFlatPads.length; i++) {
    const pad = terrainFlatPads[i];
    const d = Math.hypot(x - pad.x, z - pad.z);
    if (d < pad.outerR) {
      const blend = 1 - THREE.MathUtils.smoothstep(d, pad.innerR, pad.outerR);
      h = h * (1 - blend) + pad.y * blend;
    }
  }
  return h;
}

/**
 * Samples center + 4 footprint corners so hillside buildings seat cleanly
 * above the highest ground bump inside their footprint (paired with a stone skirt).
 */
export function sampleBuildingGroundY(x: number, z: number, halfW: number, halfD: number): number {
  const c = terrainHeight(x, z);
  const nw = terrainHeight(x - halfW, z - halfD);
  const ne = terrainHeight(x + halfW, z - halfD);
  const sw = terrainHeight(x - halfW, z + halfD);
  const se = terrainHeight(x + halfW, z + halfD);
  return Math.max(c, nw, ne, sw, se) - 0.02;
}

/**
 * Full-length heritage valley road & river corridor running continuously
 * from the far southern border (z=+175) past Swayambhunath to the northern pass (z=-248).
 */
export function createValleyCurve(): THREE.CatmullRomCurve3 {
  const rawPts: [number, number][] = [
    [-8, 175],
    [4, 128],
    [-4, 82],
    [0, 36],
    [7, 0],
    [-8, -36],
    [5, -72],
    [-6, -108],
    [3, -140],
    [0, -168],
    [-5, -206],
    [2, -248],
  ];
  return new THREE.CatmullRomCurve3(
    rawPts.map(([x, z], idx) => {
      const clearance = idx >= 9 ? 3.8 : 2.9;
      return new THREE.Vector3(x, terrainHeight(x, z) + clearance, z);
    })
  );
}

export function sampleCorridor(curve: THREE.CatmullRomCurve3, steps = 180): CorridorSample[] {
  const samples: CorridorSample[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const right = new THREE.Vector3().crossVectors(tangent, VALLEY_UP).normalize();
    samples.push({
      x: pt.x,
      z: pt.z,
      tx: tangent.x,
      tz: tangent.z,
      rx: right.x,
      rz: right.z,
    });
  }
  return samples;
}

export function isNearCorridor(
  samples: CorridorSample[],
  x: number,
  z: number,
  offset: number,
  minDist: number
): boolean {
  const minSq = minDist * minDist;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const cx = s.x + s.rx * offset;
    const cz = s.z + s.rz * offset;
    const dx = cx - x;
    const dz = cz - z;
    if (dx * dx + dz * dz < minSq) return true;
  }
  return false;
}

/**
 * Checks whether (x, z) lies inside the Bagmati river water surface.
 */
export function isInRiverWater(samples: CorridorSample[], x: number, z: number): boolean {
  return isNearCorridor(samples, x, z, VALLEY_RIVER_OFFSET, VALLEY_RIVER_WIDTH * 0.48);
}

/**
 * Computes exact walkable height on any suspension bridge deck (local X spans the river).
 * Matches buildSuspensionBridge: y = 0.55 - sin(t * PI) * 0.22 (+ 0.06 slat half-height),
 * plus smooth approach ramps at both ends so walking onto/off the bridge never snags.
 */
export function sampleBridgeDeckHeight(
  bridges: BridgeDeck[],
  x: number,
  z: number,
  groundY?: number
): { y: number; bridge: BridgeDeck; lx: number; lz: number; onSpan: boolean } | null {
  for (let i = 0; i < bridges.length; i++) {
    const b = bridges[i];
    const dx = x - b.x;
    const dz = z - b.z;
    const cosR = Math.cos(b.rotY);
    const sinR = Math.sin(b.rotY);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    const rampLen = 2.1;

    if (Math.abs(lx) <= b.halfLen + rampLen && Math.abs(lz) <= b.halfWidth + 0.55) {
      if (Math.abs(lx) <= b.halfLen) {
        const t = THREE.MathUtils.clamp((lx + b.halfLen) / (b.halfLen * 2), 0, 1);
        const y = b.baseY + 0.61 - Math.sin(t * Math.PI) * b.sagDepth;
        return { y, bridge: b, lx, lz, onSpan: true };
      }
      // Smooth entry/exit approach ramp blending bank groundY to bridge deck end
      const endDist = Math.abs(lx) - b.halfLen;
      const u = THREE.MathUtils.clamp(1 - endDist / rampLen, 0, 1);
      const bankY = groundY ?? b.baseY;
      const deckEndY = b.baseY + 0.61;
      const y = THREE.MathUtils.lerp(bankY, deckEndY, u * u * (3 - 2 * u));
      return { y, bridge: b, lx, lz, onSpan: false };
    }
  }
  return null;
}

/**
 * Computes highest climbable surface (monument terraces + staircases + bridges + terrain)
 * that the player's feet can stand on using realistic step-up clearance.
 */
export function sampleWalkableSurface(
  terrainY: number,
  playerY: number,
  x: number,
  z: number,
  bridges: BridgeDeck[],
  platforms: WalkablePlatform[],
  ramps: WalkableRamp[],
  stepUp = 0.85,
  spiralStair?: SpiralStair,
  roundBalcony?: RoundBalcony
): {
  y: number;
  onBridge: boolean;
  onMonument: boolean;
  activeBridge: { bridge: BridgeDeck; lx: number; lz: number; onSpan: boolean } | null;
} {
  let bestY = terrainY;
  let onBridge = false;
  let onMonument = false;
  let activeBridge: { bridge: BridgeDeck; lx: number; lz: number; onSpan: boolean } | null = null;

  const br = sampleBridgeDeckHeight(bridges, x, z, terrainY);
  if (br && br.y >= bestY && br.y <= playerY + stepUp + 0.75) {
    bestY = br.y;
    onBridge = true;
    activeBridge = br;
  }

  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    const dx = x - r.x;
    const dz = z - r.z;
    const cosR = Math.cos(r.rotY);
    const sinR = Math.sin(r.rotY);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    if (Math.abs(lx) <= r.halfW && Math.abs(lz) <= r.halfLen + 0.6) {
      const u = THREE.MathUtils.clamp((r.halfLen - lz) / (r.halfLen * 2), 0, 1);
      const ry = THREE.MathUtils.lerp(r.lowY, r.highY, u);
      if (ry > bestY && ry <= playerY + stepUp + 0.9) {
        bestY = ry;
        onMonument = true;
      }
    }
  }

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const cosR = Math.cos(p.rotY);
    const sinR = Math.sin(p.rotY);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    if (Math.abs(lx) <= p.halfW && Math.abs(lz) <= p.halfD) {
      // Hard climb limit: players must use stairs or jump to reach tall terraces
      if (p.topY > bestY && p.topY <= playerY + Math.min(stepUp, 0.58)) {
        bestY = p.topY;
        onMonument = true;
      }
    }
  }

  // Analytic continuous spiral staircase (zero gaps, zero rectangle seams, smooth UP & DOWN)
  if (spiralStair) {
    const dx = x - spiralStair.x;
    const dz = z - spiralStair.z;
    const d = Math.hypot(dx, dz);
    if (d >= spiralStair.innerR - 0.15 && d <= spiralStair.outerR + 0.25) {
      const TWO_PI = Math.PI * 2;
      const rawAng = Math.atan2(dx, dz);
      const relAng = ((rawAng - spiralStair.startAngle) % TWO_PI + TWO_PI) % TWO_PI;
      const maxAng = spiralStair.totalTurns * TWO_PI;
      for (let k = 0; k <= spiralStair.totalTurns; k++) {
        const a = k * TWO_PI + relAng;
        if (a >= -0.05 && a <= maxAng + 0.05) {
          const u = THREE.MathUtils.clamp(a / maxAng, 0, 1);
          const sy = THREE.MathUtils.lerp(spiralStair.baseY, spiralStair.topY, u);
          if (sy > bestY && sy <= playerY + stepUp + 0.45) {
            bestY = sy;
            onMonument = true;
          }
        }
      }
    }
  }

  // Analytic circular balcony deck with exact stairwell hatch cutout
  if (roundBalcony) {
    const dx = x - roundBalcony.x;
    const dz = z - roundBalcony.z;
    const d = Math.hypot(dx, dz);
    let inHatch =
      dx > roundBalcony.hatchMinX &&
      dx < roundBalcony.hatchMaxX &&
      dz > roundBalcony.hatchMinZ &&
      dz < roundBalcony.hatchMaxZ;
    if (
      roundBalcony.hatchInnerR !== undefined &&
      roundBalcony.hatchOuterR !== undefined &&
      roundBalcony.hatchMinAng !== undefined &&
      roundBalcony.hatchMaxAng !== undefined
    ) {
      const ang = Math.atan2(dx, dz);
      inHatch =
        d > roundBalcony.hatchInnerR &&
        d < roundBalcony.hatchOuterR &&
        ang > roundBalcony.hatchMinAng &&
        ang < roundBalcony.hatchMaxAng;
    }
    if (d <= roundBalcony.outerR && !inHatch) {
      if (roundBalcony.topY > bestY && roundBalcony.topY <= playerY + Math.min(stepUp, 0.72)) {
        bestY = roundBalcony.topY;
        onMonument = true;
      }
    }
  }

  return { y: bestY + 0.02, onBridge, onMonument, activeBridge };
}

/**
 * Huge terrain mesh (560m × 620m) covering all playable borders and distant hillsides.
 */
export function buildValleyGroundMesh(
  grassMap: THREE.Texture,
  grassNormal: THREE.Texture,
  isCoarsePointer: boolean,
  track: <T extends { dispose: () => void }>(item: T) => T
): THREE.Mesh {
  const MEADOW_DEEP = new THREE.Color(0x2f7a28);
  const MEADOW_MID = new THREE.Color(0x4a9e33);
  const MEADOW_LIGHT = new THREE.Color(0x63b83c);
  const MUSTARD_GOLD = new THREE.Color(0xd6b84c);
  const HILL_EARTH = new THREE.Color(0x888169);
  const ALPINE_ROCK = new THREE.Color(0x6c737a);
  const ALPINE_SNOW = new THREE.Color(0xeef5fc);

  const groundGeo = track(
    new THREE.PlaneGeometry(880, 980, 156, 172)
  );
  const groundPos = groundGeo.attributes.position;
  const colors = new Float32Array(groundPos.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < groundPos.count; i++) {
    const x = groundPos.getX(i);
    const y = groundPos.getY(i);
    const worldZ = -y - 110;
    const h = terrainHeight(x, worldZ);
    groundPos.setZ(i, h);

    const n1 = 0.5 + 0.5 * Math.sin(x * 0.04 + worldZ * 0.03);
    const n2 = 0.5 + 0.5 * Math.cos(x * 0.075 - worldZ * 0.06);
    tmpColor.copy(MEADOW_DEEP).lerp(MEADOW_MID, n1).lerp(MEADOW_LIGHT, n2 * 0.48);

    const fieldNoise = Math.sin(x * 0.08 + 1.1) * Math.cos(worldZ * 0.065 - 0.6);
    const mustardMask =
      THREE.MathUtils.smoothstep(fieldNoise, 0.56, 0.88) *
      THREE.MathUtils.smoothstep(Math.abs(x), 20, 40) *
      (1 - THREE.MathUtils.smoothstep(h, 5.0, 10.5));
    if (mustardMask > 0.001) {
      tmpColor.lerp(MUSTARD_GOLD, mustardMask * 0.45);
    }

    const upperBlend = THREE.MathUtils.smoothstep(h, 12.5, 22.0);
    tmpColor.lerp(HILL_EARTH, upperBlend * 0.36);

    // Real alpine rock & snowline on the climbable Himalayan ridge pass (clearly snow-dusted at pass summit!)
    const rockBlend = THREE.MathUtils.smoothstep(h, 16.0, 24.0);
    tmpColor.lerp(ALPINE_ROCK, rockBlend * 0.85);
    const snowBlend = THREE.MathUtils.smoothstep(h, 22.0, 31.0);
    tmpColor.lerp(ALPINE_SNOW, snowBlend * 0.94);

    const jitter = 0.96 + cellHash(i, 7) * 0.08;
    colors[i * 3] = tmpColor.r * jitter;
    colors[i * 3 + 1] = tmpColor.g * jitter;
    colors[i * 3 + 2] = tmpColor.b * jitter;
  }

  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();

  const groundMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: grassMap,
      normalMap: grassNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.94,
      metalness: 0.0,
    })
  );

  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -110);
  ground.receiveShadow = true;
  return ground;
}

/**
 * Builds a terrain-conforming ribbon mesh extending cleanly from border to border.
 */
export function buildCorridorRibbon(
  curve: THREE.CatmullRomCurve3,
  offsetSide: number,
  width: number,
  yLift: number,
  material: THREE.Material,
  track: <T extends { dispose: () => void }>(item: T) => T,
  uvRepeatLen = 72
): THREE.Mesh {
  const segs = 320;
  const positions = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const right = new THREE.Vector3().crossVectors(tangent, VALLEY_UP).normalize();

    const cxp = pt.x + right.x * offsetSide;
    const czp = pt.z + right.z * offsetSide;
    const lx = cxp - right.x * width * 0.5;
    const lz = czp - right.z * width * 0.5;
    const rx = cxp + right.x * width * 0.5;
    const rz = czp + right.z * width * 0.5;

    const ch = terrainHeight(cxp, czp);
    const lh = Math.max(terrainHeight(lx, lz), ch - 0.2);
    const rh = Math.max(terrainHeight(rx, rz), ch - 0.2);

    const b = i * 6;
    positions[b] = lx;
    positions[b + 1] = lh + yLift;
    positions[b + 2] = lz;
    positions[b + 3] = rx;
    positions[b + 4] = rh + yLift;
    positions[b + 5] = rz;

    const uv = i * 4;
    uvs[uv] = t * uvRepeatLen;
    uvs[uv + 1] = 0;
    uvs[uv + 2] = t * uvRepeatLen;
    uvs[uv + 3] = 1;

    if (i < segs) {
      const c = i * 2;
      indices.push(c, c + 1, c + 2, c + 1, c + 3, c + 2);
    }
  }

  const geo = track(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}
