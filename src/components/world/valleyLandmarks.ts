import * as THREE from 'three';
import type { BoxCollider, BridgeDeck, WalkablePlatform, WalkableRamp } from './valleyTypes';

type DisposableItem = { dispose: () => void };

export interface HouseDoorHandle {
  hinge: THREE.Group;
  doorX: number;
  doorZ: number;
  openAngle: number;
}

export interface LandmarkBuildResult {
  group: THREE.Group;
  boxes: BoxCollider[];
  platforms: WalkablePlatform[];
  ramps: WalkableRamp[];
  bridgeDecks: BridgeDeck[];
  doors?: HouseDoorHandle[];
}

export interface LandmarkMats {
  brickMat: THREE.MeshStandardMaterial;
  whitewashMat: THREE.MeshStandardMaterial;
  roofTileMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  flagMats: THREE.MeshStandardMaterial[];
}

/**
 * Helper: transforms a local box center (lx, lz) by group's world position & rotation.y
 */
function localToWorld(
  ox: number,
  oz: number,
  rotY: number,
  lx: number,
  lz: number
): { x: number; z: number } {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  return {
    x: ox + lx * cosR + lz * sinR,
    z: oz - lx * sinR + lz * cosR,
  };
}

/**
 * 1) Walkable open-doorway Newari Brick House:
 * - Raised stone porch + front steps
 * - 3 solid brick walls + front wall with real 2.0m doorway you can walk INSIDE
 * - Interior wooden bench/table + sloped Jhingati tile gable roof
 */
export function buildPlayerScaledHouse(
  worldX: number,
  baseY: number,
  worldZ: number,
  rotY: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T,
  scale = 1.0
): LandmarkBuildResult {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.rotation.y = rotY;
  group.scale.setScalar(scale);

  const W = 6.2;
  const D = 4.8;
  const plinthH = 0.42;
  const wallH = 3.1;
  const t = 0.28; // wall thickness

  // Deep foundation skirt so hillside corners never float
  const skirt = new THREE.Mesh(track(new THREE.BoxGeometry(W + 0.2, 2.0, D + 0.2)), mats.stoneMat);
  skirt.position.y = -1.0;
  group.add(skirt);

  // Solid porch/floor plinth
  const floor = new THREE.Mesh(track(new THREE.BoxGeometry(W, plinthH, D)), mats.stoneMat);
  floor.position.y = plinthH * 0.5;
  floor.receiveShadow = true;
  floor.castShadow = true;
  group.add(floor);

  // Front entrance steps facing +Z — extend 1.6m down into ground so they NEVER float above air
  const stepBase = -1.6;
  const stepAH = 0.22 - stepBase;
  const stepA = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, stepAH, 0.52)), mats.stoneMat);
  stepA.position.set(0, stepBase + stepAH * 0.5, D * 0.5 + 0.58);
  stepA.castShadow = stepA.receiveShadow = true;
  group.add(stepA);
  const stepBH = 0.42 - stepBase;
  const stepB = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, stepBH, 0.48)), mats.stoneMat);
  stepB.position.set(0, stepBase + stepBH * 0.5, D * 0.5 + 0.16);
  stepB.castShadow = stepB.receiveShadow = true;
  group.add(stepB);

  const wallY = plinthH + wallH * 0.5;
  // Back wall
  const backW = new THREE.Mesh(track(new THREE.BoxGeometry(W, wallH, t)), mats.brickMat);
  backW.position.set(0, wallY, -D * 0.5 + t * 0.5);
  backW.castShadow = backW.receiveShadow = true;
  group.add(backW);

  // Left & Right walls
  const sideGeo = track(new THREE.BoxGeometry(t, wallH, D));
  const leftW = new THREE.Mesh(sideGeo, mats.brickMat);
  leftW.position.set(-W * 0.5 + t * 0.5, wallY, 0);
  leftW.castShadow = leftW.receiveShadow = true;
  const rightW = new THREE.Mesh(sideGeo, mats.brickMat);
  rightW.position.set(W * 0.5 - t * 0.5, wallY, 0);
  rightW.castShadow = rightW.receiveShadow = true;
  group.add(leftW, rightW);

  // Front wall split with a real open 2.2m doorway you can walk inside!
  const doorW = 2.2;
  const segW = (W - doorW) * 0.5;
  const fSegGeo = track(new THREE.BoxGeometry(segW, wallH, t));
  const fL = new THREE.Mesh(fSegGeo, mats.brickMat);
  fL.position.set(-(doorW * 0.5 + segW * 0.5), wallY, D * 0.5 - t * 0.5);
  fL.castShadow = true;
  const fR = new THREE.Mesh(fSegGeo, mats.brickMat);
  fR.position.set(doorW * 0.5 + segW * 0.5, wallY, D * 0.5 - t * 0.5);
  fR.castShadow = true;
  group.add(fL, fR);

  // Carved dark timber doorway lintel & header wall
  const header = new THREE.Mesh(track(new THREE.BoxGeometry(doorW + 0.16, 0.72, t + 0.04)), mats.darkWoodMat);
  header.position.set(0, plinthH + wallH - 0.36, D * 0.5 - t * 0.5);
  group.add(header);

  // Real hinged swinging wooden Nepali door with brass ring handle
  const doorHinge = new THREE.Group();
  doorHinge.position.set(-doorW * 0.5, plinthH, D * 0.5 - t * 0.5);
  const doorLeafH = wallH - 0.72;
  const doorLeaf = new THREE.Mesh(
    track(new THREE.BoxGeometry(doorW - 0.08, doorLeafH, 0.1)),
    mats.darkWoodMat
  );
  doorLeaf.position.set(doorW * 0.5, doorLeafH * 0.5, 0);
  doorLeaf.castShadow = true;
  const handleRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.08, 0.02, 8, 12)),
    mats.goldMat
  );
  handleRing.position.set(doorW - 0.28, doorLeafH * 0.45, 0.08);
  doorHinge.add(doorLeaf, handleRing);
  group.add(doorHinge);

  const doorWorld = localToWorld(worldX, worldZ, rotY, 0, D * 0.5 * scale);
  const doors: HouseDoorHandle[] = [
    { hinge: doorHinge, doorX: doorWorld.x, doorZ: doorWorld.z, openAngle: 0 },
  ];

  // Interior wooden bench & small tea table
  const bench = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.45, 0.55)), mats.darkWoodMat);
  bench.position.set(0, plinthH + 0.225, -D * 0.5 + 0.9);
  group.add(bench);
  const table = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.58, 0.72)), mats.darkWoodMat);
  table.position.set(1.6, plinthH + 0.29, 0.2);
  group.add(table);

  // Interior warm glowing lantern so walking inside feels cozy day & night
  const lampOrb = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.16, 10, 8)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xffd57a,
      })
    )
  );
  lampOrb.position.set(0, plinthH + wallH - 0.5, 0);
  group.add(lampOrb);

  // Sloped Jhingati tile gable roof
  const roofY = plinthH + wallH + 0.1;
  const slopeGeo = track(new THREE.BoxGeometry(W + 1.2, 0.2, D * 0.68));
  const rFront = new THREE.Mesh(slopeGeo, mats.roofTileMat);
  rFront.position.set(0, roofY + 0.72, D * 0.24);
  rFront.rotation.x = 0.46;
  rFront.castShadow = true;
  const rBack = new THREE.Mesh(slopeGeo, mats.roofTileMat);
  rBack.position.set(0, roofY + 0.72, -D * 0.24);
  rBack.rotation.x = -0.46;
  rBack.castShadow = true;
  const ridge = new THREE.Mesh(track(new THREE.BoxGeometry(W + 1.28, 0.24, 0.28)), mats.darkWoodMat);
  ridge.position.set(0, roofY + 1.48, 0);
  group.add(rFront, rBack, ridge);

  // Exact physics derived from the SAME scaled constants
  const boxes: BoxCollider[] = [];
  const addBox = (lx: number, lz: number, hw: number, hd: number) => {
    const wp = localToWorld(worldX, worldZ, rotY, lx * scale, lz * scale);
    boxes.push({ x: wp.x, z: wp.z, halfW: hw * scale, halfD: hd * scale, rotY });
  };
  addBox(0, -D * 0.5 + t * 0.5, W * 0.5, t * 0.55); // back
  addBox(-W * 0.5 + t * 0.5, 0, t * 0.55, D * 0.5); // left
  addBox(W * 0.5 - t * 0.5, 0, t * 0.55, D * 0.5); // right
  addBox(-(doorW * 0.5 + segW * 0.5), D * 0.5 - t * 0.5, segW * 0.5, t * 0.55); // front L
  addBox(doorW * 0.5 + segW * 0.5, D * 0.5 - t * 0.5, segW * 0.5, t * 0.55); // front R

  const platforms: WalkablePlatform[] = [
    {
      x: worldX,
      z: worldZ,
      halfW: W * 0.5 * scale,
      halfD: D * 0.5 * scale,
      rotY,
      topY: baseY + plinthH * scale,
    },
  ];

  const stairWorld = localToWorld(worldX, worldZ, rotY, 0, (D * 0.5 + 0.45) * scale);
  const ramps: WalkableRamp[] = [
    {
      x: stairWorld.x,
      z: stairWorld.z,
      halfW: 1.2 * scale,
      halfLen: 0.65 * scale,
      rotY,
      lowY: baseY,
      highY: baseY + plinthH * scale,
    },
  ];

  return { group, boxes, platforms, ramps, bridgeDecks: [], doors };
}

/**
 * 2) Open-air Newari Pati (community rest pavilion):
 * - Walk right inside from front or sides, rest on timber seats beneath carved tile roof
 */
export function buildPlayerScaledPati(
  worldX: number,
  baseY: number,
  worldZ: number,
  rotY: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T
): LandmarkBuildResult {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.rotation.y = rotY;

  const W = 6.4;
  const D = 4.2;
  const deckH = 0.5;

  const skirt = new THREE.Mesh(track(new THREE.BoxGeometry(W + 0.2, 2.0, D + 0.2)), mats.stoneMat);
  skirt.position.y = -1.0;
  group.add(skirt);

  // Grounded front step landing along the entire Pati front (+Z) so nothing floats
  const patiStepBase = -1.6;
  const patiStepH = 0.26 - patiStepBase;
  const patiStep = new THREE.Mesh(
    track(new THREE.BoxGeometry(W - 0.4, patiStepH, 0.55)),
    mats.stoneMat
  );
  patiStep.position.set(0, patiStepBase + patiStepH * 0.5, D * 0.5 + 0.28);
  patiStep.receiveShadow = true;
  group.add(patiStep);

  const deck = new THREE.Mesh(track(new THREE.BoxGeometry(W, deckH, D)), mats.brickMat);
  deck.position.y = deckH * 0.5;
  deck.receiveShadow = true;
  deck.castShadow = true;
  group.add(deck);

  // Back brick wall + interior resting bench
  const backW = new THREE.Mesh(track(new THREE.BoxGeometry(W, 2.8, 0.28)), mats.brickMat);
  backW.position.set(0, deckH + 1.4, -D * 0.5 + 0.14);
  backW.castShadow = true;
  group.add(backW);

  const seat = new THREE.Mesh(track(new THREE.BoxGeometry(W - 0.8, 0.42, 0.62)), mats.darkWoodMat);
  seat.position.set(0, deckH + 0.21, -D * 0.5 + 0.65);
  group.add(seat);

  // 4 carved front/side timber pillars
  const colGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 10));
  for (const cx of [-W * 0.5 + 0.35, -1.0, 1.0, W * 0.5 - 0.35]) {
    const col = new THREE.Mesh(colGeo, mats.darkWoodMat);
    col.position.set(cx, deckH + 1.4, D * 0.5 - 0.32);
    col.castShadow = true;
    group.add(col);
  }

  // Wide sloped Newari tile roof
  const rFront = new THREE.Mesh(track(new THREE.BoxGeometry(W + 1.4, 0.18, D * 0.72)), mats.roofTileMat);
  rFront.position.set(0, deckH + 3.25, D * 0.25);
  rFront.rotation.x = 0.42;
  rFront.castShadow = true;
  const rBack = new THREE.Mesh(track(new THREE.BoxGeometry(W + 1.4, 0.18, D * 0.72)), mats.roofTileMat);
  rBack.position.set(0, deckH + 3.25, -D * 0.25);
  rBack.rotation.x = -0.42;
  group.add(rFront, rBack);

  const backWorld = localToWorld(worldX, worldZ, rotY, 0, -D * 0.5 + 0.14);
  const boxes: BoxCollider[] = [
    { x: backWorld.x, z: backWorld.z, halfW: W * 0.5, halfD: 0.2, rotY },
  ];
  const platforms: WalkablePlatform[] = [
    { x: worldX, z: worldZ, halfW: W * 0.5, halfD: D * 0.5, rotY, topY: baseY + deckH },
  ];
  const ramps: WalkableRamp[] = [
    {
      ...localToWorld(worldX, worldZ, rotY, 0, D * 0.5 + 0.4),
      halfW: W * 0.42,
      halfLen: 0.65,
      rotY,
      lowY: baseY,
      highY: baseY + deckH,
    },
  ];
  return { group, boxes, platforms, ramps, bridgeDecks: [] };
}

/**
 * 3) Interactive climbable Dharahara Watchtower:
 * - Grounded square stone plaza with 4 wide front steps
 * - Real arched open southern doorway + hollow ground-floor chamber
 * - Upper walkable 360° viewing balcony (accessible via waypoint / E key) overlooking the entire valley!
 */
export function buildPlayerScaledDharahara(
  worldX: number,
  baseY: number,
  worldZ: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T
): LandmarkBuildResult & { balconyY: number; interiorSpawn: { x: number; z: number } } {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);

  const plazaSz = 10.4;
  const plazaH = 0.72;

  const skirt = new THREE.Mesh(track(new THREE.BoxGeometry(plazaSz + 0.4, 3.6, plazaSz + 0.4)), mats.stoneMat);
  skirt.position.y = -1.8;
  group.add(skirt);

  const plaza = new THREE.Mesh(track(new THREE.BoxGeometry(plazaSz, plazaH, plazaSz)), mats.stoneMat);
  plaza.position.y = plazaH * 0.5;
  plaza.receiveShadow = plaza.castShadow = true;
  group.add(plaza);

  // Clean wide front steps facing south (+Z) — grounded 1.8m down so zero floating
  const dhStepBase = -1.8;
  for (let i = 0; i < 4; i++) {
    const top = (i + 1) * (plazaH / 4);
    const h = top - dhStepBase;
    const st = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, h, 0.46)), mats.stoneMat);
    st.position.set(0, dhStepBase + h * 0.5, plazaSz * 0.5 + (3 - i) * 0.42 + 0.21);
    st.castShadow = st.receiveShadow = true;
    group.add(st);
  }

  // Hollow octagonal ground-floor entry chamber with open south doorway (z = +2.35)
  const roomR = 2.6;
  const roomH = 3.6;
  const wallT = 0.34;
  // Back wall (north)
  const bWall = new THREE.Mesh(track(new THREE.BoxGeometry(roomR * 2, roomH, wallT)), mats.whitewashMat);
  bWall.position.set(0, plazaH + roomH * 0.5, -roomR + wallT * 0.5);
  bWall.castShadow = true;
  group.add(bWall);
  // Left & right walls
  const sGeo = track(new THREE.BoxGeometry(wallT, roomH, roomR * 2));
  const lWall = new THREE.Mesh(sGeo, mats.whitewashMat);
  lWall.position.set(-roomR + wallT * 0.5, plazaH + roomH * 0.5, 0);
  const rWall = new THREE.Mesh(sGeo, mats.whitewashMat);
  rWall.position.set(roomR - wallT * 0.5, plazaH + roomH * 0.5, 0);
  group.add(lWall, rWall);
  // Front wall split around wide 2.2m open doorway (dark interior floor clearly visible!)
  const doorW = 2.2;
  const segW = (roomR * 2 - doorW) * 0.5;
  const fGeo = track(new THREE.BoxGeometry(segW, roomH, wallT));
  const fL = new THREE.Mesh(fGeo, mats.whitewashMat);
  fL.position.set(-(doorW * 0.5 + segW * 0.5), plazaH + roomH * 0.5, roomR - wallT * 0.5);
  const fR = new THREE.Mesh(fGeo, mats.whitewashMat);
  fR.position.set(doorW * 0.5 + segW * 0.5, plazaH + roomH * 0.5, roomR - wallT * 0.5);
  const lintel = new THREE.Mesh(track(new THREE.BoxGeometry(doorW + 0.24, 0.72, wallT + 0.1)), mats.goldMat);
  lintel.position.set(0, plazaH + roomH - 0.36, roomR - wallT * 0.5);
  // Subtle dark interior backdrop inside the open doorway so depth reads unmistakably
  const darkMat = track(new THREE.MeshBasicMaterial({ color: 0x161412 }));
  const innerShade = new THREE.Mesh(track(new THREE.PlaneGeometry(doorW - 0.1, roomH - 0.72)), darkMat);
  innerShade.position.set(0, plazaH + (roomH - 0.72) * 0.5, roomR - wallT - 1.2);
  group.add(fL, fR, lintel, innerShade);

  // Upper tapered whitewashed shaft rising above the entry chamber
  const shaftStart = plazaH + roomH;
  const shaftH = 12.2;
  const shaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.55, 2.55, shaftH, 22)),
    mats.whitewashMat
  );
  shaft.position.y = shaftStart + shaftH * 0.5;
  shaft.castShadow = shaft.receiveShadow = true;
  group.add(shaft);

  // Gold horizontal cornice bands
  for (const [by, br] of [
    [shaftStart, 2.72],
    [shaftStart + 4.4, 2.3],
    [shaftStart + 8.8, 1.98],
  ]) {
    const band = new THREE.Mesh(track(new THREE.CylinderGeometry(br, br, 0.3, 22)), mats.goldMat);
    band.position.y = by;
    group.add(band);
  }

  // Wide walkable 360° upper viewing balcony deck (6.4m diameter!)
  const balconyLocalY = shaftStart + shaftH;
  const balconyDeck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(3.3, 2.1, 0.55, 24)),
    mats.whitewashMat
  );
  balconyDeck.position.y = balconyLocalY - 0.25;
  balconyDeck.receiveShadow = balconyDeck.castShadow = true;
  group.add(balconyDeck);

  // Golden upper railing around viewing balcony
  const rail = new THREE.Mesh(
    track(new THREE.TorusGeometry(3.15, 0.09, 8, 28)),
    mats.goldMat
  );
  rail.rotation.x = Math.PI * 0.5;
  rail.position.y = balconyLocalY + 0.92;
  group.add(rail);

  const dome = new THREE.Mesh(
    track(new THREE.SphereGeometry(1.45, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    mats.whitewashMat
  );
  dome.position.y = balconyLocalY + 0.02;
  group.add(dome);

  const finial = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 1.85, 12)), mats.goldMat);
  finial.position.y = balconyLocalY + 2.25;
  group.add(finial);

  // Ground-floor hollow chamber walls (leave doorway wide open!)
  const boxes: BoxCollider[] = [
    { x: worldX, z: worldZ - roomR + wallT * 0.5, halfW: roomR, halfD: wallT * 0.55, rotY: 0 },
    { x: worldX - roomR + wallT * 0.5, z: worldZ, halfW: wallT * 0.55, halfD: roomR, rotY: 0 },
    { x: worldX + roomR - wallT * 0.5, z: worldZ, halfW: wallT * 0.55, halfD: roomR, rotY: 0 },
    { x: worldX - (doorW * 0.5 + segW * 0.5), z: worldZ + roomR - wallT * 0.5, halfW: segW * 0.5, halfD: wallT * 0.55, rotY: 0 },
    { x: worldX + (doorW * 0.5 + segW * 0.5), z: worldZ + roomR - wallT * 0.5, halfW: segW * 0.5, halfD: wallT * 0.55, rotY: 0 },
  ];

  const platforms: WalkablePlatform[] = [
    { x: worldX, z: worldZ, halfW: plazaSz * 0.5, halfD: plazaSz * 0.5, rotY: 0, topY: baseY + plazaH },
    // Upper 360° viewing balcony platform
    { x: worldX, z: worldZ, halfW: 3.15, halfD: 3.15, rotY: 0, topY: baseY + balconyLocalY },
  ];
  const ramps: WalkableRamp[] = [
    {
      x: worldX,
      z: worldZ + plazaSz * 0.5 + 0.85,
      halfW: 1.8,
      halfLen: 0.9,
      rotY: 0,
      lowY: baseY,
      highY: baseY + plazaH,
    },
  ];
  return {
    group,
    boxes,
    platforms,
    ramps,
    bridgeDecks: [],
    balconyY: baseY + balconyLocalY,
    interiorSpawn: { x: worldX, z: worldZ + 0.4 },
  };
}

/**
 * 5) Interactive Pagoda Temple with working stairs, open sanctum doorway & golden Murti:
 * - Stepped stone/brick plinth with grounded front staircase (-1.6m deep)
 * - 3 solid outer walls + open 2.2m front doorway to walk INSIDE
 * - Sacred golden Murti (idol) on a lotus pedestal + warm glowing diya oil lamps
 * - 3 classic flared Jhingati tile pagoda roofs + gilded gajur pinnacle
 */
export function buildPlayerScaledPagoda(
  worldX: number,
  baseY: number,
  worldZ: number,
  rotY: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T,
  scale = 1.0
): LandmarkBuildResult {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.rotation.y = rotY;
  group.scale.setScalar(scale);

  const plinthW = 9.0;
  const plinthH = 0.72;
  const roomW = 5.4;
  const roomD = 5.0;
  const wallH = 3.0;
  const t = 0.3;

  // Deep stone foundation skirt
  const skirt = new THREE.Mesh(
    track(new THREE.BoxGeometry(plinthW + 0.3, 2.4, plinthW + 0.3)),
    mats.stoneMat
  );
  skirt.position.y = -1.2;
  group.add(skirt);

  // Main walkable stone plinth
  const plinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(plinthW, plinthH, plinthW)),
    mats.stoneMat
  );
  plinth.position.y = plinthH * 0.5;
  plinth.receiveShadow = plinth.castShadow = true;
  group.add(plinth);

  // Grounded front staircase (+Z) extending -1.6m into ground so zero floating
  const sBase = -1.6;
  for (let i = 0; i < 4; i++) {
    const top = (i + 1) * (plinthH / 4);
    const h = top - sBase;
    const st = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, h, 0.48)), mats.stoneMat);
    st.position.set(0, sBase + h * 0.5, plinthW * 0.5 + (3 - i) * 0.44 + 0.22);
    st.castShadow = st.receiveShadow = true;
    group.add(st);
  }

  // Hollow sacred inner sanctum walls
  const wy = plinthH + wallH * 0.5;
  const backW = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, wallH, t)), mats.brickMat);
  backW.position.set(0, wy, -roomD * 0.5 + t * 0.5);
  backW.castShadow = true;
  group.add(backW);

  const sideGeo = track(new THREE.BoxGeometry(t, wallH, roomD));
  const lWall = new THREE.Mesh(sideGeo, mats.brickMat);
  lWall.position.set(-roomW * 0.5 + t * 0.5, wy, 0);
  const rWall = new THREE.Mesh(sideGeo, mats.brickMat);
  rWall.position.set(roomW * 0.5 - t * 0.5, wy, 0);
  group.add(lWall, rWall);

  // Open 2.2m front doorway with gilded torana lintel
  const doorW = 2.2;
  const segW = (roomW - doorW) * 0.5;
  const fGeo = track(new THREE.BoxGeometry(segW, wallH, t));
  const fL = new THREE.Mesh(fGeo, mats.brickMat);
  fL.position.set(-(doorW * 0.5 + segW * 0.5), wy, roomD * 0.5 - t * 0.5);
  const fR = new THREE.Mesh(fGeo, mats.brickMat);
  fR.position.set(doorW * 0.5 + segW * 0.5, wy, roomD * 0.5 - t * 0.5);
  const lintel = new THREE.Mesh(
    track(new THREE.BoxGeometry(doorW + 0.35, 0.52, t + 0.12)),
    mats.goldMat
  );
  lintel.position.set(0, plinthH + wallH - 0.26, roomD * 0.5 - t * 0.5);
  group.add(fL, fR, lintel);

  // Sacred golden Murti (idol) seated on a lotus pedestal inside the sanctum
  const ped = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.92, 0.55, 16)), mats.stoneMat);
  ped.position.set(0, plinthH + 0.275, -0.85);
  group.add(ped);

  const lotus = new THREE.Mesh(track(new THREE.TorusGeometry(0.68, 0.1, 8, 18)), mats.goldMat);
  lotus.rotation.x = Math.PI * 0.5;
  lotus.position.set(0, plinthH + 0.58, -0.85);
  group.add(lotus);

  const idolBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.32, 0.48, 0.9, 14)),
    mats.goldMat
  );
  idolBody.position.set(0, plinthH + 1.05, -0.85);
  group.add(idolBody);

  const idolHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.26, 14, 12)), mats.goldMat);
  idolHead.position.set(0, plinthH + 1.66, -0.85);
  group.add(idolHead);

  const halo = new THREE.Mesh(track(new THREE.TorusGeometry(0.46, 0.045, 8, 22)), mats.goldMat);
  halo.position.set(0, plinthH + 1.66, -1.06);
  group.add(halo);

  // Glowing diya oil lamps flanking the Murti
  const flameMat = track(new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  for (const dx of [-0.95, 0.95]) {
    const flame = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 8, 8)), flameMat);
    flame.position.set(dx, plinthH + 0.65, -0.35);
    group.add(flame);
  }

  // 3 classic flared Jhingati tile pagoda roofs + gilded gajur spire
  const tiers = [
    { y: plinthH + wallH + 0.35, span: 8.6, h: 1.55 },
    { y: plinthH + wallH + 2.35, span: 6.2, h: 1.35 },
    { y: plinthH + wallH + 4.15, span: 4.1, h: 1.15 },
  ];
  tiers.forEach((tr, i) => {
    if (i > 0) {
      const core = new THREE.Mesh(
        track(new THREE.BoxGeometry(tr.span * 0.52, 1.35, tr.span * 0.52)),
        mats.brickMat
      );
      core.position.y = tr.y - 0.65;
      group.add(core);
    }
    const roofGeo = track(new THREE.ConeGeometry(tr.span * 0.72, tr.h, 4));
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, mats.roofTileMat);
    roof.position.y = tr.y + tr.h * 0.45;
    roof.castShadow = true;
    group.add(roof);
  });

  const gajur = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.26, 1.5, 12)),
    mats.goldMat
  );
  gajur.position.y = plinthH + wallH + 5.95;
  group.add(gajur);

  // Exact colliders derived from SAME constants (solid outer walls, open front doorway!)
  const boxes: BoxCollider[] = [];
  const addBox = (lx: number, lz: number, hw: number, hd: number) => {
    const wp = localToWorld(worldX, worldZ, rotY, lx * scale, lz * scale);
    boxes.push({ x: wp.x, z: wp.z, halfW: hw * scale, halfD: hd * scale, rotY });
  };
  addBox(0, -roomD * 0.5 + t * 0.5, roomW * 0.5, t * 0.55);
  addBox(-roomW * 0.5 + t * 0.5, 0, t * 0.55, roomD * 0.5);
  addBox(roomW * 0.5 - t * 0.5, 0, t * 0.55, roomD * 0.5);
  addBox(-(doorW * 0.5 + segW * 0.5), roomD * 0.5 - t * 0.5, segW * 0.5, t * 0.55);
  addBox(doorW * 0.5 + segW * 0.5, roomD * 0.5 - t * 0.5, segW * 0.5, t * 0.55);
  addBox(0, -0.85, 0.85, 0.85); // solid Murti pedestal

  const platforms: WalkablePlatform[] = [
    {
      x: worldX,
      z: worldZ,
      halfW: plinthW * 0.5 * scale,
      halfD: plinthW * 0.5 * scale,
      rotY,
      topY: baseY + plinthH * scale,
    },
  ];
  const stairWorld = localToWorld(worldX, worldZ, rotY, 0, (plinthW * 0.5 + 0.88) * scale);
  const ramps: WalkableRamp[] = [
    {
      x: stairWorld.x,
      z: stairWorld.z,
      halfW: 1.65 * scale,
      halfLen: 0.95 * scale,
      rotY,
      lowY: baseY,
      highY: baseY + plinthH * scale,
    },
  ];
  return { group, boxes, platforms, ramps, bridgeDecks: [] };
}

/**
 * 4) Wide player-scaled Suspension Bridge:
 * - Local +X spans bank-to-bank cleanly
 * - Wide 2.1m wooden deck with exact matching BridgeDeck catenary physics
 * - Steel portal towers, hanging cables, Tibetan prayer flags, deep stone piers
 */
export function buildPlayerScaledBridge(
  worldX: number,
  baseY: number,
  worldZ: number,
  rotY: number,
  span: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T
): LandmarkBuildResult {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);
  group.rotation.y = rotY;

  const half = span * 0.5;
  const deckW = 2.1;
  const towerH = 3.5;
  const sag = 0.22;

  // Deep stone abutment piers + steel portal towers
  const pierGeo = track(new THREE.BoxGeometry(1.6, 3.2, deckW + 0.9));
  const towerGeo = track(new THREE.BoxGeometry(0.28, towerH, 0.28));
  const crossGeo = track(new THREE.BoxGeometry(0.26, 0.26, deckW + 0.45));
  for (const sx of [-half, half]) {
    const pier = new THREE.Mesh(pierGeo, mats.stoneMat);
    pier.position.set(sx, -1.0, 0);
    pier.receiveShadow = true;
    group.add(pier);
    for (const sz of [-deckW * 0.5 - 0.1, deckW * 0.5 + 0.1]) {
      const tw = new THREE.Mesh(towerGeo, mats.steelMat);
      tw.position.set(sx, towerH * 0.5, sz);
      tw.castShadow = true;
      group.add(tw);
    }
    const cross = new THREE.Mesh(crossGeo, mats.steelMat);
    cross.position.set(sx, towerH - 0.16, 0);
    group.add(cross);
  }

  // Exact wooden-slat catenary deck
  const slats = Math.max(16, Math.floor(span * 2.5));
  const slatGeo = track(new THREE.BoxGeometry(span / slats + 0.04, 0.12, deckW));
  for (let i = 0; i <= slats; i++) {
    const t = i / slats;
    const lx = THREE.MathUtils.lerp(-half, half, t);
    const ly = 0.55 - Math.sin(t * Math.PI) * sag;
    const slat = new THREE.Mesh(slatGeo, mats.darkWoodMat);
    slat.position.set(lx, ly, 0);
    slat.receiveShadow = true;
    group.add(slat);
  }

  // Handrails + steel catenary cables + colorful prayer flags
  const railGeo = track(new THREE.BoxGeometry(span, 0.07, 0.07));
  for (const sz of [-deckW * 0.5 + 0.05, deckW * 0.5 - 0.05]) {
    const rail = new THREE.Mesh(railGeo, mats.steelMat);
    rail.position.set(0, 1.25, sz);
    group.add(rail);
  }
  const flagGeo = track(new THREE.PlaneGeometry(0.42, 0.34));
  for (let i = 1; i < 12; i++) {
    const u = i / 12;
    const lx = THREE.MathUtils.lerp(-half, half, u);
    const ly = towerH - 0.35 - Math.sin(u * Math.PI) * 1.1;
    for (const sz of [-deckW * 0.5 - 0.1, deckW * 0.5 + 0.1]) {
      const fMat = mats.flagMats[i % mats.flagMats.length];
      const flag = new THREE.Mesh(flagGeo, fMat);
      flag.position.set(lx, ly, sz);
      group.add(flag);
    }
  }

  const bridgeDecks: BridgeDeck[] = [
    {
      x: worldX,
      z: worldZ,
      halfLen: half,
      halfWidth: deckW * 0.46,
      rotY,
      baseY,
      sagDepth: sag,
    },
  ];
  return { group, boxes: [], platforms: [], ramps: [], bridgeDecks };
}
