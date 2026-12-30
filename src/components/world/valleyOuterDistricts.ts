import * as THREE from 'three';
import type {
  BoxCollider,
  ValleyWaypoint,
  WalkablePlatform,
  WalkableRamp,
} from './valleyTypes';
import type { HouseDoorHandle, LandmarkMats } from './valleyLandmarks';
import {
  buildBazaarMarketCanopy,
  buildDurbarCourtyardPillar,
  buildEnterableCityBuilding,
  type EnterableBuildingOptions,
} from './valleyCity';
import { buildBuddhistChorten, buildManiPrayerWheelWall } from './valleyProps';
import { sampleBuildingGroundY, terrainHeight } from './valleyTerrain';

type DisposableItem = { dispose: () => void };

export interface OuterDistrictsConfig {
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

export interface OuterDistrictsResult {
  extraRoadPaths: { x: number; z: number }[][];
  waypoints: ValleyWaypoint[];
}

interface BuildingSpec {
  x: number;
  z: number;
  rotY: number;
  w: number;
  d: number;
  floors: number;
  mat: number;
  awn: number;
}

/**
 * Builds a flat stone courtyard plaza that seats cleanly above rolling terrain
 * with a deep foundation skirt so edges never float on hillsides.
 */
function buildCourtyardPlaza(
  cx: number,
  cz: number,
  width: number,
  depth: number,
  stoneMat: THREE.MeshStandardMaterial,
  track: <T extends DisposableItem>(x: T) => T
): THREE.Mesh {
  const topY = sampleBuildingGroundY(cx, cz, width * 0.45, depth * 0.45) + 0.06;
  const height = 2.6;
  const mesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(width, height, depth)),
    stoneMat
  );
  mesh.position.set(cx, topY - height * 0.5, cz);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Populates the outer Kathmandu Valley expanses (Deep West Kirtipur, Deep East Sanctuary,
 * South Valley Gateway, and North Himalayan Crest Outpost) and links every district with
 * a cohesive Valley Ring Road network so the map feels lived-in, unique, and connected.
 */
export function buildValleyOuterDistricts(cfg: OuterDistrictsConfig): OuterDistrictsResult {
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

  const placeBuildings = (
    list: BuildingSpec[],
    styleOffset: number,
    lanternPhaseBase: number
  ) => {
    list.forEach((b, i) => {
      reserveSpot(b.x, b.z, Math.max(b.w, b.d) * 0.65 + 2.4);
      const by = sampleBuildingGroundY(b.x, b.z, b.w * 0.5, b.d * 0.5);
      const built = buildEnterableCityBuilding(b.x, by, b.z, b.rotY, landmarkMats, track, {
        width: b.w,
        depth: b.d,
        floors: b.floors,
        wallMat: wallVariants[b.mat % wallVariants.length],
        awningColor: awnings[b.awn % awnings.length],
        shopStyle: styles[(i + styleOffset) % styles.length],
        hasSolarPanel: i % 2 === 0,
        hasBalcony: b.floors >= 2,
      });
      addStreamed(built.group, b.x, b.z);
      boxColliders.push(...built.boxes);
      walkablePlatforms.push(...built.platforms);
      walkableRamps.push(...built.ramps);
      houseDoors.push(...built.doors);
      addNightLantern(b.x, by + 3.4, b.z, 4.0, lanternPhaseBase + i * 1.7);
    });
  };

  // ── 1. Kirtipur Hilltop Town (Deep West: x -148, z 24) ────────────────────
  reserveSpot(-148, 24, 14);
  addStreamed(buildCourtyardPlaza(-148, 24, 24, 24, stoneMat, track), -148, 24);

  const kirtipurBuildings: BuildingSpec[] = [
    { x: -166, z: 24, rotY: Math.PI * 0.5, w: 9.8, d: 6.4, floors: 4, mat: 0, awn: 0 },
    { x: -166, z: 4, rotY: Math.PI * 0.5, w: 9.2, d: 6.2, floors: 3, mat: 2, awn: 3 },
    { x: -148, z: 4, rotY: 0, w: 10.4, d: 6.4, floors: 4, mat: 1, awn: 0 },
    { x: -130, z: 40, rotY: Math.PI, w: 9.6, d: 6.2, floors: 3, mat: 0, awn: 1 },
    { x: -148, z: 44, rotY: Math.PI, w: 10.0, d: 6.4, floors: 4, mat: 3, awn: 2 },
    { x: -130, z: 8, rotY: -Math.PI * 0.5, w: 8.8, d: 6.0, floors: 3, mat: 2, awn: 4 },
  ];
  placeBuildings(kirtipurBuildings, 0, 320);

  // Kirtipur central Buddhist Chorten & corner pillars
  const kpChorten = buildBuddhistChorten(
    -148,
    sampleBuildingGroundY(-148, 24, 2.2, 2.2),
    24,
    landmarkMats,
    track
  );
  addStreamed(kpChorten.group, -148, 24);
  boxColliders.push(...kpChorten.boxes);
  addNightLantern(-148, terrainHeight(-148, 24) + 5.2, 24, 3.0, 340);

  const kpPillars: [number, number][] = [
    [-139, 15],
    [-157, 15],
    [-139, 33],
    [-157, 33],
  ];
  kpPillars.forEach(([px, pz], idx) => {
    reserveSpot(px, pz, 1.8);
    const p = buildDurbarCourtyardPillar(px, sampleBuildingGroundY(px, pz, 0.9, 0.9), pz, landmarkMats, track);
    addStreamed(p.group, px, pz);
    boxColliders.push(...p.boxes);
    addNightLantern(px, terrainHeight(px, pz) + 5.6, pz, 2.2, 345 + idx * 1.1);
  });

  const kpStalls: [number, number, number, number][] = [
    [-156, 24, Math.PI * 0.5, 0x9b2226],
    [-148, 15, 0, 0xb45309],
    [-148, 33, Math.PI, 0x1d4e89],
  ];
  kpStalls.forEach(([sx, sz, sRot, col]) => {
    reserveSpot(sx, sz, 2.6);
    const m = buildBazaarMarketCanopy(sx, sampleBuildingGroundY(sx, sz, 2.0, 1.2), sz, sRot, col, landmarkMats, track);
    addStreamed(m.group, sx, sz);
    boxColliders.push(...m.boxes);
  });

  // ── 2. East Ridge Sanctuary & Hamlet (Deep East: x 160, z -18) ────────────
  reserveSpot(160, -18, 14);
  addStreamed(buildCourtyardPlaza(160, -18, 24, 24, stoneMat, track), 160, -18);

  const eastSanctuaryBuildings: BuildingSpec[] = [
    { x: 178, z: -18, rotY: -Math.PI * 0.5, w: 9.6, d: 6.4, floors: 3, mat: 1, awn: 2 },
    { x: 178, z: -38, rotY: -Math.PI * 0.5, w: 9.0, d: 6.2, floors: 4, mat: 3, awn: 3 },
    { x: 160, z: -40, rotY: 0, w: 10.6, d: 6.4, floors: 3, mat: 0, awn: 5 },
    { x: 160, z: 4, rotY: Math.PI, w: 10.0, d: 6.2, floors: 4, mat: 2, awn: 1 },
    { x: 142, z: -36, rotY: Math.PI * 0.5, w: 8.8, d: 6.0, floors: 3, mat: 3, awn: 0 },
  ];
  placeBuildings(eastSanctuaryBuildings, 2, 360);

  const esChorten = buildBuddhistChorten(
    160,
    sampleBuildingGroundY(160, -18, 2.2, 2.2),
    -18,
    landmarkMats,
    track
  );
  addStreamed(esChorten.group, 160, -18);
  boxColliders.push(...esChorten.boxes);
  addNightLantern(160, terrainHeight(160, -18) + 5.2, -18, 3.0, 380);

  const esMani = buildManiPrayerWheelWall(
    151,
    sampleBuildingGroundY(151, -10, 3.0, 1.0),
    -10,
    Math.PI * 0.25,
    landmarkMats,
    track
  );
  addStreamed(esMani.group, 151, -10);
  boxColliders.push(...esMani.boxes);

  const esStalls: [number, number, number, number][] = [
    [168, -18, -Math.PI * 0.5, 0x2d6a4f],
    [160, -28, 0, 0x0f766e],
    [160, -8, Math.PI, 0x6b21a8],
  ];
  esStalls.forEach(([sx, sz, sRot, col]) => {
    reserveSpot(sx, sz, 2.6);
    const m = buildBazaarMarketCanopy(sx, sampleBuildingGroundY(sx, sz, 2.0, 1.2), sz, sRot, col, landmarkMats, track);
    addStreamed(m.group, sx, sz);
    boxColliders.push(...m.boxes);
  });

  // ── 3. South Valley Gateway & Ring Bazaar (South: x 0..56, z 118..154) ────
  reserveSpot(26, 134, 15);
  addStreamed(buildCourtyardPlaza(26, 134, 26, 20, stoneMat, track), 26, 134);

  const southGatewayBuildings: BuildingSpec[] = [
    { x: 26, z: 152, rotY: Math.PI, w: 10.6, d: 6.4, floors: 4, mat: 0, awn: 0 },
    { x: 46, z: 150, rotY: Math.PI, w: 9.4, d: 6.2, floors: 3, mat: 2, awn: 3 },
    { x: 46, z: 118, rotY: 0, w: 9.8, d: 6.2, floors: 3, mat: 1, awn: 2 },
    { x: 26, z: 116, rotY: 0, w: 10.2, d: 6.4, floors: 4, mat: 3, awn: 1 },
    { x: -34, z: 122, rotY: 0.2, w: 9.6, d: 6.2, floors: 3, mat: 0, awn: 5 },
    { x: -56, z: 96, rotY: Math.PI * 0.5, w: 9.2, d: 6.0, floors: 3, mat: 2, awn: 4 },
  ];
  placeBuildings(southGatewayBuildings, 3, 400);

  const sgPillars: [number, number][] = [
    [15, 126],
    [37, 126],
    [15, 142],
    [37, 142],
  ];
  sgPillars.forEach(([px, pz], idx) => {
    reserveSpot(px, pz, 1.8);
    const p = buildDurbarCourtyardPillar(px, sampleBuildingGroundY(px, pz, 0.9, 0.9), pz, landmarkMats, track);
    addStreamed(p.group, px, pz);
    boxColliders.push(...p.boxes);
    addNightLantern(px, terrainHeight(px, pz) + 5.6, pz, 2.2, 420 + idx * 1.2);
  });

  const sgStalls: [number, number, number, number][] = [
    [22, 134, Math.PI, 0xb45309],
    [30, 134, 0, 0x9b2226],
    [18, 124, 0, 0x2d6a4f],
    [34, 144, Math.PI, 0x1d4e89],
  ];
  sgStalls.forEach(([sx, sz, sRot, col]) => {
    reserveSpot(sx, sz, 2.6);
    const m = buildBazaarMarketCanopy(sx, sampleBuildingGroundY(sx, sz, 2.0, 1.2), sz, sRot, col, landmarkMats, track);
    addStreamed(m.group, sx, sz);
    boxColliders.push(...m.boxes);
  });

  // ── 4. Himalayan Crest Outpost (Far North: x ±58, z -226) ─────────────────
  const highlandBuildings: BuildingSpec[] = [
    { x: -58, z: -226, rotY: 0.4, w: 9.2, d: 6.2, floors: 3, mat: 1, awn: 1 },
    { x: -72, z: -214, rotY: Math.PI * 0.45, w: 8.8, d: 6.0, floors: 2, mat: 3, awn: 0 },
    { x: 58, z: -226, rotY: -0.4, w: 9.4, d: 6.2, floors: 3, mat: 1, awn: 5 },
    { x: 74, z: -214, rotY: -Math.PI * 0.45, w: 8.8, d: 6.0, floors: 2, mat: 0, awn: 3 },
  ];
  placeBuildings(highlandBuildings, 4, 450);

  for (const [cx, cz] of [
    [-46, -220],
    [46, -220],
  ]) {
    reserveSpot(cx, cz, 2.8);
    const ch = buildBuddhistChorten(cx, sampleBuildingGroundY(cx, cz, 2.0, 2.0), cz, landmarkMats, track);
    addStreamed(ch.group, cx, cz);
    boxColliders.push(...ch.boxes);
    addNightLantern(cx, terrainHeight(cx, cz) + 5.0, cz, 2.8, 470 + cx * 0.05);
  }

  // ── 5. Cohesive Valley Ring Road Network ───────────────────────────────────
  const makeTerrainCurve = (pts: [number, number][]) =>
    new THREE.CatmullRomCurve3(
      pts.map(([px, pz]) => new THREE.Vector3(px, terrainHeight(px, pz) + 0.14, pz))
    );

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

  // West South Ring: South highway -> West loop -> Sundhara Dharahara
  const westSouthRing = makeTerrainCurve([
    [4, 128],
    [-26, 128],
    [-56, 114],
    [-70, 78],
    [-74, 46],
    [-64, 24],
    [-52, 6],
  ]);

  // East South Ring: South Gateway -> East Valley -> East Boulevard
  const eastSouthRing = makeTerrainCurve([
    [4, 128],
    [26, 134],
    [56, 122],
    [78, 86],
    [88, 52],
    [94, 18],
    [88, 6],
  ]);

  // Kirtipur Ridge Avenue: extends existing Kirtipur trail to Deep West Square
  const kirtipurAve = makeTerrainCurve([
    [-92, 8],
    [-114, 14],
    [-132, 22],
    [-148, 24],
  ]);

  // East Sanctuary Loop: East Boulevard -> East Sanctuary -> Bhaktapur North Terrace
  const eastSanctuaryLoop = makeTerrainCurve([
    [98, -4],
    [126, -12],
    [160, -18],
    [154, -56],
    [136, -84],
    [122, -98],
  ]);

  // Highland Pass Crest Road: connects main north pass east & west to alpine lodges
  const highlandCrestRoad = makeTerrainCurve([
    [-64, -220],
    [-34, -214],
    [-5, -206],
    [28, -214],
    [64, -220],
  ]);

  const roadDefs: [THREE.CatmullRomCurve3, number, number][] = [
    [westSouthRing, 4.0, 44],
    [eastSouthRing, 4.2, 46],
    [kirtipurAve, 3.8, 24],
    [eastSanctuaryLoop, 4.0, 38],
    [highlandCrestRoad, 3.6, 36],
  ];

  const extraRoadPaths: { x: number; z: number }[][] = [];
  for (const [curve, width, segs] of roadDefs) {
    buildStoneRibbon(curve, width, segs);
    const out: { x: number; z: number }[] = [];
    for (let i = 0; i <= segs; i++) {
      const p = curve.getPointAt(i / segs);
      out.push({ x: p.x, z: p.z });
      reserveSpot(p.x, p.z, 3.6);
    }
    extraRoadPaths.push(out);
  }

  // Clear spawn camera sightlines
  reserveSpot(-128, 24, 6.5);
  reserveSpot(142, -18, 6.5);
  reserveSpot(8, 134, 6.5);
  reserveSpot(-38, -218, 6.5);

  const waypoints: ValleyWaypoint[] = [];
  addWaypoint(
    'kirtipur-town',
    'Kirtipur Hilltop Town',
    'WEST RIDGE TOWN',
    'An elevated crimson-brick Newari hilltop square with a central chorten, Durbar courtyard pillars, market stalls, and 6 enterable townhouses.',
    -148,
    24,
    -128,
    24,
    '#f97316'
  );
  addWaypoint(
    'east-sanctuary',
    'East Ridge Sanctuary',
    'EAST HAMLET',
    'A tranquil eastern courtyard linked by the valley loop road, featuring a sacred chorten, mani prayer-wheel wall, bazaar stalls, and guesthouses.',
    160,
    -18,
    142,
    -18,
    '#10b981'
  );
  addWaypoint(
    'south-gateway',
    'South Valley Gateway',
    'RING ROAD PLAZA',
    'The bustling southern gateway where the West and East Valley Ring Roads meet, framed by multi-story inns, carved pillars, and street markets.',
    26,
    134,
    8,
    134,
    '#eab308'
  );
  addWaypoint(
    'highland-outpost',
    'Himalayan Crest Outpost',
    'NORTHERN PASS',
    'High-altitude twin lodges and sacred chortens flanking the mountain crest pass with glowing alpine lanterns at dusk and night.',
    -58,
    -226,
    -38,
    -218,
    '#60a5fa'
  );

  return { extraRoadPaths, waypoints };
}
