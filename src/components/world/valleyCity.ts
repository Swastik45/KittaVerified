import * as THREE from 'three';
import type {
  BoxCollider,
  ValleyWaypoint,
  WalkablePlatform,
  WalkableRamp,
} from './valleyTypes';
import type { HouseDoorHandle, LandmarkMats } from './valleyLandmarks';
import { sampleBuildingGroundY, terrainHeight } from './valleyTerrain';

type DisposableItem = { dispose: () => void };

export interface EnterableBuildingOptions {
  width: number;
  depth: number;
  floors: number;
  wallMat: THREE.MeshStandardMaterial;
  trimMat?: THREE.MeshStandardMaterial;
  awningColor?: number;
  shopStyle?: 'tea' | 'textile' | 'brass' | 'bookstore' | 'grocery';
  hasSolarPanel?: boolean;
  hasBalcony?: boolean;
  doorOpenLeft?: boolean;
}

export interface CityBuildOutput {
  group: THREE.Group;
  boxes: BoxCollider[];
  platforms: WalkablePlatform[];
  ramps: WalkableRamp[];
  doors: HouseDoorHandle[];
}

export interface CityDistrictsResult {
  extraRoadCurves: THREE.CatmullRomCurve3[];
  extraRoadPaths: { x: number; z: number }[][];
  waypoints: ValleyWaypoint[];
}

function localToWorld(
  wx: number,
  wz: number,
  rotY: number,
  lx: number,
  lz: number
): { x: number; z: number } {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return { x: wx + lx * c + lz * s, z: wz - lx * s + lz * c };
}

/**
 * Full walkable, enterable multi-story Kathmandu urban building (2–5 floors).
 * Ground floor is completely hollow with:
 * - Real hinged wooden front door + brass handle (swings open on player approach)
 * - Walkable stone/terrazzo interior floor & deep slope-proof skirt
 * - Shop/reception counter, brass kettle, ceramic vessels & bazaar display shelving
 * - Woven crimson floor rug, low tea table & wooden benches
 * - Hanging warm brass ceiling lantern & interior back stairwell framing
 * - Hollow per-wall colliders so the player can walk right inside every building!
 */
export function buildEnterableCityBuilding(
  worldX: number,
  baseY: number,
  worldZ: number,
  rotY: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T,
  opts: EnterableBuildingOptions
): CityBuildOutput {
  const {
    width,
    depth,
    floors,
    wallMat,
    trimMat = mats.stoneMat,
    awningColor = 0x9b2226,
    shopStyle = 'tea',
    hasSolarPanel = false,
    hasBalcony = true,
  } = opts;

  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.rotation.y = rotY;

  const plinthH = 0.38;
  const floorH = 3.15;
  const upperFloorH = 2.65;
  const totalH = floorH + Math.max(0, floors - 1) * upperFloorH;
  const t = 0.28; // wall thickness

  // 1) Deep grounded stone foundation skirt so hillside corners never float
  const skirt = new THREE.Mesh(
    track(new THREE.BoxGeometry(width + 0.36, 3.2, depth + 0.36)),
    mats.stoneMat
  );
  skirt.position.y = -1.6;
  group.add(skirt);

  // 2) Walkable ground-floor terrazzo plinth
  const floorMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(width, plinthH, depth)),
    mats.stoneMat
  );
  floorMesh.position.y = plinthH * 0.5;
  floorMesh.receiveShadow = floorMesh.castShadow = true;
  group.add(floorMesh);

  // Subtle entrance step at +Z leading cleanly up onto the plinth
  const stepBase = -1.6;
  const stepH = plinthH * 0.55 - stepBase;
  const step = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, stepH, 0.56)), mats.stoneMat);
  step.position.set(0, stepBase + stepH * 0.5, depth * 0.5 + 0.28);
  step.receiveShadow = step.castShadow = true;
  group.add(step);

  // 3) Hollow ground-floor walls with real open 2.4m doorway at +Z
  const doorW = 2.4;
  const segW = (width - doorW) * 0.5;
  const wallY = plinthH + floorH * 0.5;

  const backW = new THREE.Mesh(track(new THREE.BoxGeometry(width, floorH, t)), wallMat);
  backW.position.set(0, wallY, -depth * 0.5 + t * 0.5);
  backW.castShadow = backW.receiveShadow = true;
  group.add(backW);

  const sideGeo = track(new THREE.BoxGeometry(t, floorH, depth));
  const leftW = new THREE.Mesh(sideGeo, wallMat);
  leftW.position.set(-width * 0.5 + t * 0.5, wallY, 0);
  leftW.castShadow = leftW.receiveShadow = true;
  const rightW = new THREE.Mesh(sideGeo, wallMat);
  rightW.position.set(width * 0.5 - t * 0.5, wallY, 0);
  rightW.castShadow = rightW.receiveShadow = true;
  group.add(leftW, rightW);

  const fSegGeo = track(new THREE.BoxGeometry(segW, floorH, t));
  const fL = new THREE.Mesh(fSegGeo, wallMat);
  fL.position.set(-(doorW * 0.5 + segW * 0.5), wallY, depth * 0.5 - t * 0.5);
  fL.castShadow = fL.receiveShadow = true;
  const fR = new THREE.Mesh(fSegGeo, wallMat);
  fR.position.set(doorW * 0.5 + segW * 0.5, wallY, depth * 0.5 - t * 0.5);
  fR.castShadow = fR.receiveShadow = true;
  group.add(fL, fR);

  // Carved timber doorway header & frame lintel
  const headerH = 0.68;
  const header = new THREE.Mesh(
    track(new THREE.BoxGeometry(doorW + 0.24, headerH, t + 0.08)),
    mats.darkWoodMat
  );
  header.position.set(0, plinthH + floorH - headerH * 0.5, depth * 0.5 - t * 0.5);
  group.add(header);

  // Hinged wooden swinging front door with brass ring handle
  const doorHinge = new THREE.Group();
  doorHinge.position.set(-doorW * 0.5, plinthH, depth * 0.5 - t * 0.5);
  const doorLeafH = floorH - headerH;
  const doorLeaf = new THREE.Mesh(
    track(new THREE.BoxGeometry(doorW - 0.1, doorLeafH, 0.1)),
    mats.darkWoodMat
  );
  doorLeaf.position.set(doorW * 0.5, doorLeafH * 0.5, 0);
  doorLeaf.castShadow = true;
  const handleRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.085, 0.02, 8, 12)),
    mats.goldMat
  );
  handleRing.position.set(doorW - 0.3, doorLeafH * 0.45, 0.08);
  doorHinge.add(doorLeaf, handleRing);
  group.add(doorHinge);

  const doorWorld = localToWorld(worldX, worldZ, rotY, 0, depth * 0.5);
  const doors: HouseDoorHandle[] = [
    { hinge: doorHinge, doorX: doorWorld.x, doorZ: doorWorld.z, openAngle: 0 },
  ];

  // Ground-floor shop fabric awning & warm wooden signboard bar
  const awningMat = track(new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.82 }));
  const awning = new THREE.Mesh(
    track(new THREE.BoxGeometry(Math.min(width * 0.92, doorW + 4.4), 0.14, 1.48)),
    awningMat
  );
  awning.position.set(0, plinthH + floorH - 0.25, depth * 0.5 + 0.65);
  awning.rotation.x = 0.24;
  awning.castShadow = true;
  group.add(awning);

  // Ground-floor interior ceiling slab (prevents looking straight up through hollow roof)
  const ceiling = new THREE.Mesh(
    track(new THREE.BoxGeometry(width - 0.1, 0.22, depth - 0.1)),
    mats.darkWoodMat
  );
  ceiling.position.y = plinthH + floorH;
  group.add(ceiling);

  // 4) Rich Walkable Ground-Floor Interior Furnishings
  const rugColors: Record<NonNullable<EnterableBuildingOptions['shopStyle']>, number> = {
    tea: 0x8b2626,
    textile: 0x1d4e89,
    brass: 0x6b2f1a,
    bookstore: 0x2d5a3d,
    grocery: 0x7a4a1e,
  };
  const rug = new THREE.Mesh(
    track(new THREE.BoxGeometry(Math.min(width * 0.58, 4.2), 0.03, Math.min(depth * 0.52, 2.8))),
    track(new THREE.MeshStandardMaterial({ color: rugColors[shopStyle], roughness: 0.95 }))
  );
  rug.position.set(0, plinthH + 0.02, 0.15);
  rug.receiveShadow = true;
  group.add(rug);

  // Shop / reception counter along the back-left side
  const counterW = Math.min(width * 0.42, 3.0);
  const counter = new THREE.Mesh(
    track(new THREE.BoxGeometry(counterW, 0.95, 0.72)),
    mats.darkWoodMat
  );
  counter.position.set(-width * 0.22, plinthH + 0.475, -depth * 0.26);
  counter.castShadow = counter.receiveShadow = true;
  group.add(counter);

  // Countertop brass kettle & ceramic jar / goods
  const kettle = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 10, 8)), mats.goldMat);
  kettle.position.set(-width * 0.22 - 0.55, plinthH + 1.12, -depth * 0.26);
  const jarMat = track(new THREE.MeshStandardMaterial({ color: 0xe9d8c0, roughness: 0.72 }));
  const jarA = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 10)), jarMat);
  jarA.position.set(-width * 0.22 + 0.45, plinthH + 1.12, -depth * 0.26);
  const jarB = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.12, 0.28, 10)), mats.goldMat);
  jarB.position.set(-width * 0.22 + 0.8, plinthH + 1.09, -depth * 0.26);
  group.add(kettle, jarA, jarB);

  // Back wall wooden display shelving stocked with colorful bazaar items
  const shelfW = Math.min(width * 0.46, 3.2);
  const shelfBack = new THREE.Mesh(
    track(new THREE.BoxGeometry(shelfW, 2.25, 0.44)),
    mats.darkWoodMat
  );
  shelfBack.position.set(-width * 0.2, plinthH + 1.125, -depth * 0.5 + 0.46);
  group.add(shelfBack);

  const goodsPalette = [0xf59e0b, 0xc2410c, 0x0284c7, 0x16a34a, 0xd4af37, 0xf8fafc];
  const goodGeo = track(new THREE.BoxGeometry(0.32, 0.28, 0.28));
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const gMat = track(
        new THREE.MeshStandardMaterial({
          color: goodsPalette[(row * 4 + col) % goodsPalette.length],
          roughness: 0.65,
        })
      );
      const item = new THREE.Mesh(goodGeo, gMat);
      item.position.set(
        -width * 0.2 + (col - 1.5) * 0.64,
        plinthH + 0.68 + row * 0.58,
        -depth * 0.5 + 0.62
      );
      group.add(item);
    }
  }

  // Seating corner (low table + wooden bench) on the right interior side
  const table = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.35, 0.56, 0.8)),
    mats.darkWoodMat
  );
  table.position.set(width * 0.24, plinthH + 0.28, 0.25);
  const bench = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.5, 0.42, 0.45)),
    mats.darkWoodMat
  );
  bench.position.set(width * 0.24, plinthH + 0.21, -0.58);
  group.add(table, bench);

  // Interior stairwell silhouette in the back-right corner heading upward
  for (let s = 0; s < 5; s++) {
    const st = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.15, 0.2, 0.34)),
      mats.darkWoodMat
    );
    st.position.set(width * 0.32, plinthH + 0.35 + s * 0.42, -depth * 0.38 + s * 0.24);
    group.add(st);
  }

  // Warm hanging brass ceiling lantern inside the ground floor
  const cord = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6)),
    mats.darkWoodMat
  );
  cord.position.set(0, plinthH + floorH - 0.35, 0);
  const lampOrb = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.2, 12, 10)),
    track(new THREE.MeshBasicMaterial({ color: 0xffe08a }))
  );
  lampOrb.position.set(0, plinthH + floorH - 0.68, 0);
  group.add(cord, lampOrb);

  // 5) Upper Multi-Story Building Mass (2–5 total floors)
  if (floors > 1) {
    const upperH = (floors - 1) * upperFloorH;
    const upperBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(width, upperH, depth)),
      wallMat
    );
    upperBox.position.y = plinthH + floorH + upperH * 0.5;
    upperBox.castShadow = upperBox.receiveShadow = true;
    group.add(upperBox);

    // Concrete horizontal slab ledges separating each story
    const ledgeGeo = track(new THREE.BoxGeometry(width + 0.32, 0.18, depth + 0.32));
    for (let f = 1; f <= floors; f++) {
      const ly = plinthH + floorH + (f - 1) * upperFloorH;
      const ledge = new THREE.Mesh(ledgeGeo, trimMat);
      ledge.position.y = ly;
      group.add(ledge);
    }

    // Optional projecting upper Kathmandu balcony along the front face
    if (hasBalcony) {
      const balY = plinthH + floorH + 0.12;
      const balSlab = new THREE.Mesh(
        track(new THREE.BoxGeometry(width * 0.72, 0.16, 1.05)),
        trimMat
      );
      balSlab.position.set(0, balY, depth * 0.5 + 0.52);
      const balRail = new THREE.Mesh(
        track(new THREE.BoxGeometry(width * 0.72, 0.08, 0.08)),
        mats.darkWoodMat
      );
      balRail.position.set(0, balY + 0.92, depth * 0.5 + 0.98);
      group.add(balSlab, balRail);
      for (const bx of [-width * 0.34, 0, width * 0.34]) {
        const post = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.08, 0.92, 0.08)),
          mats.darkWoodMat
        );
        post.position.set(bx, balY + 0.46, depth * 0.5 + 0.98);
        group.add(post);
      }
    }

    // Warm recessed window rows on front, back, and sides
    const winMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x26323f,
        roughness: 0.22,
        metalness: 0.38,
        emissive: new THREE.Color(0x6b4a1b),
        emissiveIntensity: 0.24,
      })
    );
    const frameGeo = track(new THREE.BoxGeometry(1.32, 1.32, 0.12));
    const paneGeo = track(new THREE.BoxGeometry(1.08, 1.08, 0.14));
    const cols = Math.max(2, Math.floor((width - 1.4) / 2.3));
    for (let f = 1; f < floors; f++) {
      const wy = plinthH + floorH + (f - 1) * upperFloorH + upperFloorH * 0.54;
      for (let c = 0; c < cols; c++) {
        const wx = ((c + 0.5) / cols - 0.5) * (width - 1.4);
        const fFrame = new THREE.Mesh(frameGeo, mats.darkWoodMat);
        fFrame.position.set(wx, wy, depth * 0.5 + 0.01);
        const fPane = new THREE.Mesh(paneGeo, winMat);
        fPane.position.set(wx, wy, depth * 0.5 + 0.03);
        const bFrame = fFrame.clone();
        bFrame.position.z = -depth * 0.5 - 0.01;
        const bPane = fPane.clone();
        bPane.position.z = -depth * 0.5 - 0.03;
        group.add(fFrame, fPane, bFrame, bPane);
      }
    }
  }

  // 6) Rooftop parapet wall + water tank + optional solar panel
  const roofY = plinthH + totalH;
  const parH = 0.72;
  const pF = new THREE.Mesh(track(new THREE.BoxGeometry(width + 0.22, parH, 0.24)), trimMat);
  pF.position.set(0, roofY + parH * 0.5, depth * 0.5);
  const pB = pF.clone();
  pB.position.z = -depth * 0.5;
  const pL = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, parH, depth + 0.22)), trimMat);
  pL.position.set(-width * 0.5, roofY + parH * 0.5, 0);
  const pR = pL.clone();
  pR.position.x = width * 0.5;
  group.add(pF, pB, pL, pR);

  const tankMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 }));
  const tank = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 0.65, 1.38, 12)), tankMat);
  tank.position.set(width * 0.24, roofY + 0.7, -depth * 0.16);
  tank.castShadow = true;
  group.add(tank);

  if (hasSolarPanel) {
    const solar = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.85, 0.08, 1.25)),
      track(new THREE.MeshStandardMaterial({ color: 0x1a365d, roughness: 0.22, metalness: 0.65 }))
    );
    solar.position.set(-width * 0.22, roofY + 0.82, 0.2);
    solar.rotation.x = 0.42;
    group.add(solar);
  }

  // 7) Hollow Wall BoxColliders (back, left, right, front-left, front-right — open doorway!)
  const pushWall = (lx: number, lz: number, hw: number, hd: number) => {
    const wp = localToWorld(worldX, worldZ, rotY, lx, lz);
    boxes.push({ x: wp.x, z: wp.z, halfW: hw, halfD: hd, rotY });
  };
  const boxes: BoxCollider[] = [];
  pushWall(0, -depth * 0.5 + t * 0.5, width * 0.5, t * 0.65);
  pushWall(-width * 0.5 + t * 0.5, 0, t * 0.65, depth * 0.5);
  pushWall(width * 0.5 - t * 0.5, 0, t * 0.65, depth * 0.5);
  pushWall(-(doorW * 0.5 + segW * 0.5), depth * 0.5 - t * 0.5, segW * 0.5, t * 0.65);
  pushWall(doorW * 0.5 + segW * 0.5, depth * 0.5 - t * 0.5, segW * 0.5, t * 0.65);

  const platforms: WalkablePlatform[] = [
    {
      x: worldX,
      z: worldZ,
      halfW: width * 0.5,
      halfD: depth * 0.5,
      rotY,
      topY: baseY + plinthH,
    },
  ];
  const rampCenter = localToWorld(worldX, worldZ, rotY, 0, depth * 0.5 + 0.3);
  const ramps: WalkableRamp[] = [
    {
      x: rampCenter.x,
      z: rampCenter.z,
      halfW: 1.45,
      halfLen: 0.58,
      rotY,
      lowY: baseY - 0.15,
      highY: baseY + plinthH,
    },
  ];

  return { group, boxes, platforms, ramps, doors };
}

/**
 * Ornate Kathmandu Durbar square stone Garuda / brass lantern pillar.
 */
export function buildDurbarCourtyardPillar(
  worldX: number,
  baseY: number,
  worldZ: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T
): { group: THREE.Group; boxes: BoxCollider[] } {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);

  const base = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 1.4, 1.5)), mats.stoneMat);
  base.position.y = 0.0;
  base.castShadow = base.receiveShadow = true;
  const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.36, 4.4, 12)), mats.stoneMat);
  shaft.position.y = 2.6;
  shaft.castShadow = true;
  const cap = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.28, 0.95)), mats.goldMat);
  cap.position.y = 4.92;
  const orb = new THREE.Mesh(track(new THREE.SphereGeometry(0.28, 12, 10)), mats.goldMat);
  orb.position.y = 5.36;
  group.add(base, shaft, cap, orb);

  return {
    group,
    boxes: [{ x: worldX, z: worldZ, halfW: 0.85, halfD: 0.85, rotY: 0 }],
  };
}

/**
 * Walkable open-air Kathmandu street market stall with colored canopy & display counter.
 */
export function buildBazaarMarketCanopy(
  worldX: number,
  baseY: number,
  worldZ: number,
  rotY: number,
  canopyColor: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T
): { group: THREE.Group; boxes: BoxCollider[] } {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.rotation.y = rotY;

  const skirt = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 1.6, 2.4)), mats.stoneMat);
  skirt.position.y = -0.8;
  group.add(skirt);

  const table = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 0.86, 1.2)), mats.darkWoodMat);
  table.position.set(0, 0.43, 0);
  table.castShadow = true;
  group.add(table);

  const postGeo = track(new THREE.CylinderGeometry(0.06, 0.07, 2.65, 8));
  for (const px of [-1.75, 1.75]) {
    for (const pz of [-0.95, 0.95]) {
      const post = new THREE.Mesh(postGeo, mats.darkWoodMat);
      post.position.set(px, 1.32, pz);
      group.add(post);
    }
  }

  const canopy = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.1, 0.14, 2.6)),
    track(new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.84 }))
  );
  canopy.position.set(0, 2.75, 0);
  canopy.rotation.x = 0.16;
  canopy.castShadow = true;
  group.add(canopy);

  // Market baskets on counter
  const basketColors = [0xd97706, 0x16a34a, 0xdc2626, 0xeab308];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.28, 0.22, 0.26, 10)),
      track(new THREE.MeshStandardMaterial({ color: basketColors[i], roughness: 0.8 }))
    );
    b.position.set((i - 1.5) * 0.82, 0.99, 0);
    group.add(b);
  }

  return {
    group,
    boxes: [{ x: worldX, z: worldZ, halfW: 1.9, halfD: 0.75, rotY }],
  };
}

export interface CityLayoutConfig {
  scene: THREE.Scene;
  addStreamed: (obj: THREE.Object3D, x?: number, z?: number) => void;
  landmarkMats: LandmarkMats;
  wallVariants: THREE.MeshStandardMaterial[];
  stoneMat: THREE.MeshStandardMaterial;
  boxColliders: BoxCollider[];
  walkablePlatforms: WalkablePlatform[];
  walkableRamps: WalkableRamp[];
  houseDoors: HouseDoorHandle[];
  reserveSpot: (x: number, z: number, r: number) => void;
  addNightLantern: (x: number, y: number, z: number, scale: number, phase: number) => void;
  addWaypoint: (
    id: string,
    label: string,
    kicker: string,
    description: string,
    x: number,
    z: number,
    spawnX: number,
    spawnZ: number,
    accent: string
  ) => void;
  track: <T extends DisposableItem>(x: T) => T;
}

/**
 * Builds the expanded Kathmandu Urban City Districts around the relocated Sundhara Dharahara
 * city square, New Road commercial strip, and East Patan–Bhaktapur boulevard.
 * Every building is hollow, furnished, enterable, and has a live proximity-swing front door!
 */
export function buildKathmanduCityDistricts(cfg: CityLayoutConfig): CityDistrictsResult {
  const {
    scene,
    addStreamed,
    landmarkMats,
    wallVariants,
    stoneMat,
    boxColliders,
    walkablePlatforms,
    walkableRamps,
    houseDoors,
    reserveSpot,
    addNightLantern,
    addWaypoint,
    track,
  } = cfg;

  const awnings = [0x9b2226, 0x1d4e89, 0x2d6a4f, 0xb45309, 0x6b21a8, 0x0f766e];
  const styles: NonNullable<EnterableBuildingOptions['shopStyle']>[] = [
    'tea',
    'textile',
    'brass',
    'bookstore',
    'grocery',
  ];

  // ── 1. Sundhara / Dharahara Urban City Square (around Dharahara at -52, 6) ──
  const sundharaBuildings: {
    x: number;
    z: number;
    rotY: number;
    w: number;
    d: number;
    floors: number;
    mat: number;
    awn: number;
  }[] = [
    { x: -76, z: 24, rotY: Math.PI * 0.5, w: 9.2, d: 6.4, floors: 4, mat: 0, awn: 0 },
    { x: -76, z: 6, rotY: Math.PI * 0.5, w: 10.0, d: 6.6, floors: 5, mat: 2, awn: 1 },
    { x: -76, z: -14, rotY: Math.PI * 0.5, w: 9.0, d: 6.2, floors: 3, mat: 1, awn: 2 },
    { x: -52, z: -26, rotY: 0, w: 10.8, d: 6.6, floors: 4, mat: 3, awn: 3 },
    { x: -34, z: 28, rotY: -Math.PI * 0.5, w: 8.6, d: 6.0, floors: 3, mat: 1, awn: 4 },
    { x: -52, z: 38, rotY: Math.PI, w: 10.2, d: 6.4, floors: 4, mat: 0, awn: 5 },
  ];

  sundharaBuildings.forEach((b, i) => {
    reserveSpot(b.x, b.z, Math.max(b.w, b.d) * 0.65 + 2.4);
    const by = sampleBuildingGroundY(b.x, b.z, b.w * 0.5, b.d * 0.5);
    const built = buildEnterableCityBuilding(b.x, by, b.z, b.rotY, landmarkMats, track, {
      width: b.w,
      depth: b.d,
      floors: b.floors,
      wallMat: wallVariants[b.mat % wallVariants.length],
      awningColor: awnings[b.awn % awnings.length],
      shopStyle: styles[i % styles.length],
      hasSolarPanel: i % 2 === 0,
      hasBalcony: b.floors >= 3,
    });
    addStreamed(built.group, b.x, b.z);
    boxColliders.push(...built.boxes);
    walkablePlatforms.push(...built.platforms);
    walkableRamps.push(...built.ramps);
    houseDoors.push(...built.doors);
    addNightLantern(b.x, by + 3.4, b.z, 4.2, 230 + i * 2.1);
  });

  // Ornate Durbar courtyard pillars flanking Dharahara urban plaza
  const pillars: [number, number][] = [
    [-38, 16],
    [-38, -4],
    [-64, 16],
    [-64, -4],
  ];
  pillars.forEach(([px, pz], idx) => {
    reserveSpot(px, pz, 1.8);
    const p = buildDurbarCourtyardPillar(px, sampleBuildingGroundY(px, pz, 0.9, 0.9), pz, landmarkMats, track);
    addStreamed(p.group, px, pz);
    boxColliders.push(...p.boxes);
    addNightLantern(px, terrainHeight(px, pz) + 5.6, pz, 2.2, 260 + idx * 1.4);
  });

  // Open-air market stalls lining Sundhara plaza
  const stalls: [number, number, number, number][] = [
    [-44, 24, Math.PI, 0x9b2226],
    [-60, 24, Math.PI, 0x1d4e89],
    [-42, -16, 0, 0x2d6a4f],
    [-60, -16, 0, 0xb45309],
  ];
  stalls.forEach(([sx, sz, sRot, col]) => {
    reserveSpot(sx, sz, 2.8);
    const m = buildBazaarMarketCanopy(sx, sampleBuildingGroundY(sx, sz, 2.0, 1.2), sz, sRot, col, landmarkMats, track);
    addStreamed(m.group, sx, sz);
    boxColliders.push(...m.boxes);
  });

  // ── 2. New Road Commercial City District (west of river, north of Sundhara) ──
  const newRoadBlocks: {
    x: number;
    z: number;
    rotY: number;
    w: number;
    d: number;
    floors: number;
    mat: number;
    awn: number;
  }[] = [
    { x: -64, z: -88, rotY: Math.PI * 0.5, w: 9.5, d: 6.5, floors: 4, mat: 0, awn: 0 },
    { x: -66, z: -108, rotY: Math.PI * 0.5, w: 10.2, d: 6.8, floors: 5, mat: 2, awn: 1 },
    { x: -64, z: -128, rotY: Math.PI * 0.5, w: 9.0, d: 6.2, floors: 3, mat: 1, awn: 2 },
    { x: -88, z: -96, rotY: Math.PI * 0.5, w: 10.5, d: 7.0, floors: 5, mat: 3, awn: 3 },
    { x: -88, z: -120, rotY: Math.PI * 0.5, w: 9.6, d: 6.6, floors: 4, mat: 1, awn: 0 },
    { x: -86, z: -144, rotY: 0, w: 11.0, d: 6.8, floors: 4, mat: 0, awn: 4 },
  ];

  newRoadBlocks.forEach((b, i) => {
    reserveSpot(b.x, b.z, Math.max(b.w, b.d) * 0.65 + 2.4);
    const by = sampleBuildingGroundY(b.x, b.z, b.w * 0.5, b.d * 0.5);
    const built = buildEnterableCityBuilding(b.x, by, b.z, b.rotY, landmarkMats, track, {
      width: b.w,
      depth: b.d,
      floors: b.floors,
      wallMat: wallVariants[b.mat % wallVariants.length],
      awningColor: awnings[b.awn % awnings.length],
      shopStyle: styles[(i + 2) % styles.length],
      hasSolarPanel: i % 2 === 1,
      hasBalcony: true,
    });
    addStreamed(built.group, b.x, b.z);
    boxColliders.push(...built.boxes);
    walkablePlatforms.push(...built.platforms);
    walkableRamps.push(...built.ramps);
    houseDoors.push(...built.doors);
    addNightLantern(b.x, by + 3.4, b.z, 4.2, 275 + i * 1.9);
  });

  // ── 3. East Kathmandu Boulevard (connecting Patan Bazaar out to Bhaktapur) ──
  const eastBoulevardBlocks: {
    x: number;
    z: number;
    rotY: number;
    w: number;
    d: number;
    floors: number;
    mat: number;
    awn: number;
  }[] = [
    { x: 82, z: -48, rotY: -Math.PI * 0.5, w: 9.8, d: 6.6, floors: 4, mat: 1, awn: 1 },
    { x: 86, z: -72, rotY: -Math.PI * 0.5, w: 10.6, d: 7.0, floors: 5, mat: 2, awn: 0 },
    { x: 102, z: -28, rotY: Math.PI, w: 10.0, d: 6.4, floors: 4, mat: 3, awn: 2 },
    { x: 104, z: -4, rotY: -Math.PI * 0.5, w: 9.2, d: 6.4, floors: 3, mat: 0, awn: 3 },
    { x: 104, z: 22, rotY: -Math.PI * 0.5, w: 9.6, d: 6.4, floors: 4, mat: 2, awn: 5 },
    { x: 84, z: 42, rotY: 0, w: 9.8, d: 6.4, floors: 3, mat: 3, awn: 0 },
    // Swayambhunath Base City Terrace (monasteries & urban guesthouses)
    { x: -42, z: -162, rotY: 0.3, w: 8.8, d: 6.0, floors: 3, mat: 3, awn: 0 },
    { x: 46, z: -164, rotY: -0.35, w: 9.4, d: 6.2, floors: 4, mat: 1, awn: 3 },
  ];

  eastBoulevardBlocks.forEach((b, i) => {
    reserveSpot(b.x, b.z, Math.max(b.w, b.d) * 0.65 + 2.4);
    const by = sampleBuildingGroundY(b.x, b.z, b.w * 0.5, b.d * 0.5);
    const built = buildEnterableCityBuilding(b.x, by, b.z, b.rotY, landmarkMats, track, {
      width: b.w,
      depth: b.d,
      floors: b.floors,
      wallMat: wallVariants[b.mat % wallVariants.length],
      awningColor: awnings[b.awn % awnings.length],
      shopStyle: styles[(i + 1) % styles.length],
      hasSolarPanel: i % 3 === 0,
      hasBalcony: true,
    });
    addStreamed(built.group, b.x, b.z);
    boxColliders.push(...built.boxes);
    walkablePlatforms.push(...built.platforms);
    walkableRamps.push(...built.ramps);
    houseDoors.push(...built.doors);
    addNightLantern(b.x, by + 3.4, b.z, 4.2, 295 + i * 2.3);
  });

  // ── 4. Connecting Clean Cobblestone City Avenues (zero overlap with main asphalt!) ──
  const makeTerrainCurve = (pts: [number, number][]) =>
    new THREE.CatmullRomCurve3(
      pts.map(([px, pz]) => new THREE.Vector3(px, terrainHeight(px, pz) + 0.14, pz))
    );

  // Sundhara West Avenue connecting main corridor -> Dharahara plaza -> New Road strip
  const sundharaAve = makeTerrainCurve([
    [-16, 6],
    [-28, 6],
    [-40, 6],
    [-52, 6],
    [-52, -16],
    [-52, -48],
    [-52, -88],
    [-52, -116],
    [-52, -142],
  ]);
  // East Boulevard connecting Patan Bazaar -> East Commercial Strip -> Bhaktapur Terrace
  const eastBoulevard = makeTerrainCurve([
    [52, 6],
    [68, 6],
    [88, 6],
    [94, -22],
    [94, -56],
    [106, -84],
    [122, -98],
  ]);
  // West Kirtipur Ridge Trail
  const kirtipurTrail = makeTerrainCurve([
    [-64, 6],
    [-76, 6],
    [-86, 8],
    [-96, 8],
  ]);

  const buildStoneRibbon = (curve: THREE.CatmullRomCurve3, width: number, segs: number) => {
    const pts = curve.getPoints(segs);
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const tan = curve.getTangent(i / segs);
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const hw = width * 0.5;
      const lx = p.x - right.x * hw;
      const lz = p.z - right.z * hw;
      const rx = p.x + right.x * hw;
      const rz = p.z + right.z * hw;
      verts.push(lx, terrainHeight(lx, lz) + 0.13, lz);
      verts.push(rx, terrainHeight(rx, rz) + 0.13, rz);
      const v = i * 0.35;
      uvs.push(0, v, 1, v);
      if (i < pts.length - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, stoneMat);
    mesh.receiveShadow = true;
    scene.add(mesh);
  };

  buildStoneRibbon(sundharaAve, 4.4, 48);
  buildStoneRibbon(eastBoulevard, 4.2, 42);
  buildStoneRibbon(kirtipurTrail, 3.4, 18);

  const samplePath = (c: THREE.CatmullRomCurve3, n: number) => {
    const out: { x: number; z: number }[] = [];
    for (let i = 0; i <= n; i++) {
      const p = c.getPointAt(i / n);
      out.push({ x: p.x, z: p.z });
      reserveSpot(p.x, p.z, 3.6);
    }
    return out;
  };

  const extraRoadPaths = [
    samplePath(sundharaAve, 32),
    samplePath(eastBoulevard, 28),
    samplePath(kirtipurTrail, 14),
  ];

  // Clear spawn camera sightlines for new urban districts
  reserveSpot(-50, -112, 6.5);
  reserveSpot(-52, 22, 6.5);
  reserveSpot(72, 6, 6.5);

  const waypoints: ValleyWaypoint[] = [];
  addWaypoint(
    'new-road-city',
    'New Road City Skyline',
    'KATHMANDU URBAN',
    'Walk straight through the open front doors of multi-story Kathmandu shops and cafes with full furnished interiors along New Road.',
    -75,
    -116,
    -50,
    -112,
    '#38bdf8'
  );
  addWaypoint(
    'east-boulevard',
    'East City Boulevard',
    'URBAN AVENUES',
    'Stroll the cobblestone boulevard linking Patan Bazaar Square to Bhaktapur East Terrace lined with enterable multi-story townhouses.',
    94,
    -28,
    72,
    6,
    '#a78bfa'
  );

  return {
    extraRoadCurves: [sundharaAve, eastBoulevard, kirtipurTrail],
    extraRoadPaths,
    waypoints,
  };
}
