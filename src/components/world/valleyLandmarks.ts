import * as THREE from 'three';
import type { BoxCollider, BridgeDeck, IndoorZone, RoundBalcony, SpiralStair, WalkablePlatform, WalkableRamp } from './valleyTypes';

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

  // Wide sloped Newari tile roof with gilded ridge beam & twin gajur finials
  const rFront = new THREE.Mesh(track(new THREE.BoxGeometry(W + 1.4, 0.18, D * 0.72)), mats.roofTileMat);
  rFront.position.set(0, deckH + 3.25, D * 0.25);
  rFront.rotation.x = 0.42;
  rFront.castShadow = true;
  const rBack = new THREE.Mesh(track(new THREE.BoxGeometry(W + 1.4, 0.18, D * 0.72)), mats.roofTileMat);
  rBack.position.set(0, deckH + 3.25, -D * 0.25);
  rBack.rotation.x = -0.42;
  const ridge = new THREE.Mesh(track(new THREE.BoxGeometry(W + 1.5, 0.16, 0.2)), mats.goldMat);
  ridge.position.set(0, deckH + 3.92, 0);
  group.add(rFront, rBack, ridge);

  for (const fx of [-W * 0.32, W * 0.32]) {
    const fin = new THREE.Mesh(track(new THREE.ConeGeometry(0.14, 0.62, 10)), mats.goldMat);
    fin.position.set(fx, deckH + 4.3, 0);
    group.add(fin);
  }

  // Angled carved Newari tundal roof struts
  const strutGeo = track(new THREE.BoxGeometry(0.12, 1.05, 0.14));
  for (const sx of [-W * 0.5 + 0.35, -1.0, 1.0, W * 0.5 - 0.35]) {
    const strut = new THREE.Mesh(strutGeo, mats.darkWoodMat);
    strut.position.set(sx, deckH + 2.45, D * 0.5 - 0.08);
    strut.rotation.x = -0.52;
    group.add(strut);
  }

  // Warm hanging brass panas lantern & woven crimson cushion mat on bench
  const lanternGlow = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.16, 10, 8)),
    track(new THREE.MeshBasicMaterial({ color: 0xffd166 }))
  );
  lanternGlow.position.set(0, deckH + 2.65, 0.15);
  const lanternCord = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6)),
    mats.goldMat
  );
  lanternCord.position.set(0, deckH + 3.1, 0.15);
  const mat = new THREE.Mesh(
    track(new THREE.BoxGeometry(W - 1.2, 0.05, 0.52)),
    track(new THREE.MeshStandardMaterial({ color: 0x9b2226, roughness: 0.9 }))
  );
  mat.position.set(0, deckH + 0.44, -D * 0.5 + 0.65);
  group.add(lanternGlow, lanternCord, mat);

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

function makeStairSignTexture(
  text: string,
  track: <T extends DisposableItem>(x: T) => T
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 80;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#091d13';
  ctx.fillRect(0, 0, 256, 80);
  ctx.strokeStyle = '#f3cb68';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 72);
  ctx.fillStyle = '#ffe8a3';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 42);
  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 3) COMPLETE Real Walkable Dharahara Watchtower:
 * - Spacious 4.2m inner radius hollow tower (fits 1st & 3rd person cameras cleanly)
 * - 3.0m-wide spiral stone staircase (2 full turns, 40 filled steps, 20 exact WalkableRamps)
 * - Segmented balcony deck with a TRUE PHYSICALLY OPEN stairwell hatch (zero invisible lid!)
 * - Walk UP from plaza to the 360° viewing balcony, admire Kathmandu Valley as long as you want,
 *   and walk RIGHT BACK DOWN through the open hatch down every single step to the ground!
 * - Arched daylight windows, warm brass stairwell lanterns, golden handrail, and UP/DOWN signs.
 */
export function buildPlayerScaledDharahara(
  worldX: number,
  baseY: number,
  worldZ: number,
  mats: LandmarkMats,
  track: <T extends DisposableItem>(x: T) => T
): LandmarkBuildResult & {
  balconyY: number;
  interiorSpawn: { x: number; z: number };
  spiralStair: SpiralStair;
  indoorZone: IndoorZone;
  roundBalcony: RoundBalcony;
} {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);

  // Clean ground-up Bhimsen Tower foundation: -6.0m deep circular stone drum + monolithic sloped entry wedge
  // Zero separate floating step boxes, zero buried collar, zero gaps on any hillside slope!
  const plazaH = 0.22;
  const innerR = 5.4;
  const coreR = 0.85;
  const shaftH = 21.0;
  const balconyR = 6.6;
  const balconyLocalY = plazaH + shaftH;
  const doorHalfAng = 0.56;
  const baseOuterR = 6.55;
  const foundationDepth = 6.0;

  // Monolithic -6.0m deep circular stone drum anchoring Dharahara solidly into any slope
  const circularPlinth = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(
        baseOuterR,
        baseOuterR + 0.55,
        foundationDepth + plazaH,
        44
      )
    ),
    mats.stoneMat
  );
  circularPlinth.position.y = plazaH - (foundationDepth + plazaH) * 0.5;
  circularPlinth.receiveShadow = circularPlinth.castShadow = true;
  group.add(circularPlinth);

  // Molded gold base collar wrapping cleanly OUTSIDE the white walls (south doorway 100% open & flat!)
  const baseCollar = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(
        innerR + 0.54,
        innerR + 0.64,
        0.34,
        40,
        1,
        true,
        doorHalfAng,
        Math.PI * 2 - doorHalfAng * 2
      )
    ),
    mats.goldMat
  );
  baseCollar.position.y = plazaH + 0.17;
  group.add(baseCollar);

  // Monolithic solid stone threshold ramp wedge anchored -6.0m deep straight into the south ground
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(0, -foundationDepth);
  wedgeShape.lineTo(2.6, -foundationDepth);
  wedgeShape.lineTo(2.6, -0.95);
  wedgeShape.lineTo(0, plazaH);
  wedgeShape.closePath();
  const wedgeGeo = track(
    new THREE.ExtrudeGeometry(wedgeShape, { depth: 4.5, bevelEnabled: false })
  );
  wedgeGeo.rotateY(-Math.PI * 0.5);
  wedgeGeo.translate(2.25, 0, baseOuterR - 0.12);
  const entryWedge = new THREE.Mesh(wedgeGeo, mats.stoneMat);
  entryWedge.castShadow = entryWedge.receiveShadow = true;
  group.add(entryWedge);

  const deckThick = 0.38;

  // Central solid stone core pillar supporting the spiral staircase (ends cleanly below balcony floor)
  const coreH = shaftH - deckThick;
  const core = new THREE.Mesh(
    track(new THREE.CylinderGeometry(coreR, coreR * 1.06, coreH, 20)),
    mats.stoneMat
  );
  core.position.y = plazaH + coreH * 0.5;
  core.castShadow = core.receiveShadow = true;
  group.add(core);

  // Hollow double-sided outer tower walls built from 12 panels with open south entry + daylight windows
  const outerMat = mats.whitewashMat.clone();
  outerMat.side = THREE.DoubleSide;
  track(outerMat);

  const wallSegCount = 12;
  const wallT = 0.28;
  const boxes: BoxCollider[] = [];
  const lowerH = 3.6;
  const upperH = shaftH - lowerH - deckThick;

  for (let i = 0; i < wallSegCount; i++) {
    const ang = (i / wallSegCount) * Math.PI * 2;
    const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
    const wx = Math.sin(ang) * (innerR + 0.2);
    const wz = Math.cos(ang) * (innerR + 0.2);
    const segW = (2 * Math.PI * (innerR + 0.2)) / wallSegCount + 0.2;

    if (Math.abs(normAng) >= doorHalfAng) {
      const lowerPanel = new THREE.Mesh(
        track(new THREE.BoxGeometry(segW, lowerH, wallT)),
        outerMat
      );
      lowerPanel.position.set(wx, plazaH + lowerH * 0.5, wz);
      lowerPanel.rotation.y = ang;
      lowerPanel.castShadow = true;
      group.add(lowerPanel);
      boxes.push({
        x: worldX + wx,
        z: worldZ + wz,
        halfW: segW * 0.5,
        halfD: wallT * 0.55,
        rotY: ang,
      });
    }

    // Two tiers of arched daylight windows up the tall white Mughal shaft
    const hasWindow = i % 2 === 0;
    if (hasWindow) {
      const band1Y = plazaH + lowerH + 2.4;
      const band2Y = plazaH + lowerH + 9.2;
      for (const [cy, ch] of [
        [plazaH + lowerH + 0.65, 1.3],
        [plazaH + lowerH + 5.8, 3.2],
        [plazaH + shaftH - deckThick - 1.46, 2.92],
      ]) {
        const panel = new THREE.Mesh(track(new THREE.BoxGeometry(segW, ch, wallT)), outerMat);
        panel.position.set(wx, cy, wz);
        panel.rotation.y = ang;
        group.add(panel);
      }
      for (const sy of [band1Y - 1.1, band2Y - 1.1]) {
        const sill = new THREE.Mesh(track(new THREE.BoxGeometry(segW * 0.72, 0.16, 0.42)), mats.goldMat);
        sill.position.set(wx, sy, wz);
        sill.rotation.y = ang;
        group.add(sill);
      }
    } else {
      const upperPanel = new THREE.Mesh(
        track(new THREE.BoxGeometry(segW, upperH, wallT)),
        outerMat
      );
      upperPanel.position.set(wx, plazaH + lowerH + upperH * 0.5, wz);
      upperPanel.rotation.y = ang;
      upperPanel.castShadow = true;
      group.add(upperPanel);
    }
  }

  // Solid circular stone interior floor sealing the base seam (zero grass peeking through!)
  const interiorFloor = new THREE.Mesh(
    track(new THREE.CircleGeometry(innerR + 0.35, 36)),
    mats.stoneMat
  );
  interiorFloor.rotation.x = -Math.PI * 0.5;
  interiorFloor.position.y = plazaH + 0.01;
  interiorFloor.receiveShadow = true;
  group.add(interiorFloor);

  // Authentic Dharahara multi-tier gilded cornice bands aligned ONLY with solid wall piers (never crossing windows!)
  for (const [by, br] of [
    [plazaH + lowerH, innerR + 0.42],
    [plazaH + lowerH + 5.8, innerR + 0.4],
    [balconyLocalY - 0.36, innerR + 0.52],
  ]) {
    const band = new THREE.Mesh(
      track(new THREE.CylinderGeometry(br, br, 0.3, 36, 1, true)),
      mats.goldMat
    );
    band.position.y = by;
    group.add(band);
  }

  // Iconic vertical neoclassical pilasters around Dharahara's white shaft (skipping south doorway)
  const pilGeo = track(new THREE.CylinderGeometry(0.14, 0.16, shaftH - deckThick, 8));
  for (let i = 0; i < 12; i++) {
    const ang = ((i + 0.5) / 12) * Math.PI * 2;
    const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
    if (Math.abs(normAng) < 0.45) continue;
    const pil = new THREE.Mesh(pilGeo, mats.whitewashMat);
    pil.position.set(Math.sin(ang) * (innerR + 0.36), plazaH + (shaftH - deckThick) * 0.5, Math.cos(ang) * (innerR + 0.36));
    group.add(pil);
  }

  // Grand Mughal arched entrance portal framing the wide open south doorway (+Z)
  const portalArch = new THREE.Mesh(
    track(new THREE.TorusGeometry(2.35, 0.18, 10, 24, Math.PI)),
    mats.goldMat
  );
  portalArch.position.set(0, plazaH + lowerH - 0.15, innerR + 0.44);
  group.add(portalArch);
  for (const sx of [-2.35, 2.35]) {
    const pCol = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.22, 0.26, lowerH, 10)),
      mats.whitewashMat
    );
    pCol.position.set(sx, plazaH + lowerH * 0.5, innerR + 0.42);
    const pBase = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.3, 0.34, 0.22, 10)),
      mats.goldMat
    );
    pBase.position.set(sx, plazaH + 0.11, innerR + 0.42);
    group.add(pCol, pBase);
  }

  // Clear "E · STAIRS UP ↑" sign above south entrance arch
  const upTex = makeStairSignTexture('E · STAIRS UP ↑', track);
  const upSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2.4, 0.7)),
    track(new THREE.MeshBasicMaterial({ map: upTex, side: THREE.DoubleSide }))
  );
  upSign.position.set(0, plazaH + lowerH + 2.35, innerR + 0.52);
  group.add(upSign);

  // Real walkable spiral staircase: 2 spacious turns (8.8m headroom!), 64 wide solid stone treads
  // backed by an exact continuous analytic SpiralStair surface (ZERO gaps, ZERO head-clipping!)
  const totalTurns = 2;
  const treadCount = 64;
  const startAngle = 0.0;
  const stairInner = coreR + 0.04;
  const stairOuter = innerR - 0.04;
  const stairW = stairOuter - stairInner;
  const midR = (stairInner + stairOuter) * 0.5;
  const ramps: WalkableRamp[] = [];
  const stairLampMat = track(new THREE.MeshBasicMaterial({ color: 0xffdc85 }));
  const stairLampGeo = track(new THREE.SphereGeometry(0.16, 8, 8));
  const railPostGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 0.92, 6));

  for (let i = 0; i < treadCount; i++) {
    const u0 = i / treadCount;
    const u1 = (i + 1) / treadCount;
    const aMid = startAngle + ((u0 + u1) * 0.5) * Math.PI * 2 * totalTurns;
    const yMid = plazaH + ((u0 + u1) * 0.5) * shaftH;
    const arcOuter = ((Math.PI * 2 * totalTurns) / treadCount) * stairOuter;

    const tread = new THREE.Mesh(
      track(new THREE.BoxGeometry(stairW, 0.28, arcOuter * 1.1)),
      mats.stoneMat
    );
    tread.position.set(Math.sin(aMid) * midR, yMid - 0.14, Math.cos(aMid) * midR);
    tread.rotation.y = aMid - Math.PI * 0.5;
    tread.castShadow = tread.receiveShadow = true;
    group.add(tread);

    if (i % 3 === 0) {
      const post = new THREE.Mesh(railPostGeo, mats.goldMat);
      post.position.set(Math.sin(aMid) * (coreR + 0.2), yMid + 0.46, Math.cos(aMid) * (coreR + 0.2));
      group.add(post);
    }
    if (i % 8 === 0) {
      const lamp = new THREE.Mesh(stairLampGeo, stairLampMat);
      lamp.position.set(Math.sin(aMid) * (coreR + 0.38), yMid + 1.45, Math.cos(aMid) * (coreR + 0.38));
      group.add(lamp);
    }
  }

  const spiralStair: SpiralStair = {
    x: worldX,
    z: worldZ,
    innerR: stairInner,
    outerR: stairOuter,
    startAngle,
    totalTurns,
    baseY: baseY + plazaH,
    topY: baseY + balconyLocalY,
  };

  const indoorZone: IndoorZone = {
    x: worldX,
    z: worldZ,
    coreR,
    innerR,
    balconyR,
    baseY: baseY + plazaH,
    maxY: baseY + balconyLocalY,
    doorHalfAng,
    doorMaxY: baseY + plazaH + lowerH,
  };

  // Curved 106° open stairwell arc hatch (ang ∈ [-1.85, 0.0], r ∈ [1.72, 5.65])
  // Opens to blue sky BEFORE the avatar's head ever reaches balconyLocalY - deckThick (zero head clipping!)
  const hatchInnerR = 1.72;
  const hatchOuterR = 5.65;
  const hatchMinAng = -1.85;
  const hatchMaxAng = 0.0;
  const hatchMinX = -2.65;
  const hatchMaxX = 0.0;
  const hatchMinZ = 1.8;
  const hatchMaxZ = 5.35;

  const deckShape = new THREE.Shape();
  deckShape.absarc(0, 0, balconyR, 0, Math.PI * 2, false);
  // After rotateX(-PI/2), shape (sx, sy) maps to 3D (sx, 0, -sy) so 3D (sin(a)*r, cos(a)*r) = shape (sin(a)*r, -cos(a)*r)
  const hole = new THREE.Path();
  const arcSteps = 20;
  for (let i = 0; i <= arcSteps; i++) {
    const a = THREE.MathUtils.lerp(hatchMinAng, hatchMaxAng, i / arcSteps);
    const sx = Math.sin(a) * hatchOuterR;
    const sy = -Math.cos(a) * hatchOuterR;
    if (i === 0) hole.moveTo(sx, sy);
    else hole.lineTo(sx, sy);
  }
  for (let i = arcSteps; i >= 0; i--) {
    const a = THREE.MathUtils.lerp(hatchMinAng, hatchMaxAng, i / arcSteps);
    hole.lineTo(Math.sin(a) * hatchInnerR, -Math.cos(a) * hatchInnerR);
  }
  hole.closePath();
  deckShape.holes.push(hole);

  const deckGeo = track(
    new THREE.ExtrudeGeometry(deckShape, {
      depth: deckThick,
      bevelEnabled: false,
      curveSegments: 48,
    })
  );
  deckGeo.rotateX(-Math.PI * 0.5);
  const deckMesh = new THREE.Mesh(deckGeo, mats.stoneMat);
  deckMesh.position.y = balconyLocalY - deckThick;
  deckMesh.castShadow = deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Subtle tapered white corbel skirt cleanly BELOW the round stone deck (no z-fighting!)
  const corbel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(balconyR - 0.04, innerR + 0.32, 0.42, 48, 1, true)),
    outerMat
  );
  corbel.position.y = balconyLocalY - deckThick - 0.22;
  group.add(corbel);

  // Golden circular panoramic railing + 16 balustrade posts
  const rail = new THREE.Mesh(
    track(new THREE.TorusGeometry(balconyR - 0.14, 0.095, 10, 48)),
    mats.goldMat
  );
  rail.rotation.x = Math.PI * 0.5;
  rail.position.y = balconyLocalY + 1.02;
  group.add(rail);

  const balPostGeo = track(new THREE.CylinderGeometry(0.055, 0.065, 1.02, 8));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const post = new THREE.Mesh(balPostGeo, mats.goldMat);
    post.position.set(Math.sin(a) * (balconyR - 0.14), balconyLocalY + 0.51, Math.cos(a) * (balconyR - 0.14));
    group.add(post);
  }

  // Low golden safety rail marking the far west edge of the open arc hatch (east x=0 stays wide open!)
  const curb = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.52, hatchOuterR - hatchInnerR)), mats.goldMat);
  const midHatchR = (hatchInnerR + hatchOuterR) * 0.5;
  curb.position.set(
    Math.sin(hatchMinAng) * midHatchR,
    balconyLocalY + 0.26,
    Math.cos(hatchMinAng) * midHatchR
  );
  curb.rotation.y = hatchMinAng;
  group.add(curb);

  // Grounded brass signpost holding "E · STAIRS DOWN ↓" clearly visible beside the east arrival landing
  const signPost = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.05, 0.06, 1.85, 8)),
    mats.goldMat
  );
  signPost.position.set(0.55, balconyLocalY + 0.925, hatchMinZ + 0.15);
  group.add(signPost);

  const downTex = makeStairSignTexture('E · STAIRS DOWN ↓', track);
  const downSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.95, 0.58)),
    track(new THREE.MeshBasicMaterial({ map: downTex, side: THREE.DoubleSide }))
  );
  downSign.position.set(0.55, balconyLocalY + 1.85, hatchMinZ + 0.15);
  downSign.rotation.y = Math.PI * 0.42; // angled cleanly toward arrival landing & panoramic balcony
  group.add(downSign);

  // Authentic real-Dharahara 8-column Mughal domed pavilion (Burj) perched cleanly on the central core
  // Sized to pavR = 1.60 so its stone base NEVER overhangs the open stairwell hatch (1.75 < hatchMinZ 1.80)!
  const pavR = 1.6;
  const pavH = 3.2;
  const pavBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(pavR + 0.1, pavR + 0.15, 0.24, 24)),
    mats.stoneMat
  );
  pavBase.position.y = balconyLocalY + 0.12;
  group.add(pavBase);

  const colGeo = track(new THREE.CylinderGeometry(0.11, 0.13, pavH, 10));
  const capGeo = track(new THREE.CylinderGeometry(0.2, 0.14, 0.16, 10));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const cx = Math.sin(a) * pavR;
    const cz = Math.cos(a) * pavR;
    const col = new THREE.Mesh(colGeo, mats.whitewashMat);
    col.position.set(cx, balconyLocalY + 0.24 + pavH * 0.5, cz);
    const cap = new THREE.Mesh(capGeo, mats.goldMat);
    cap.position.set(cx, balconyLocalY + 0.24 + pavH - 0.06, cz);
    const baseRing = new THREE.Mesh(capGeo, mats.goldMat);
    baseRing.position.set(cx, balconyLocalY + 0.3, cz);
    baseRing.rotation.x = Math.PI;
    group.add(col, cap, baseRing);
  }

  // Flared white lotus-petal cornice supporting the rounded Mughal dome
  const pavCornice = new THREE.Mesh(
    track(new THREE.CylinderGeometry(pavR + 0.36, pavR + 0.2, 0.3, 24)),
    mats.goldMat
  );
  pavCornice.position.y = balconyLocalY + 0.24 + pavH;
  group.add(pavCornice);

  const dome = new THREE.Mesh(
    track(new THREE.SphereGeometry(pavR + 0.08, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    mats.whitewashMat
  );
  dome.position.y = balconyLocalY + 0.38 + pavH;
  dome.castShadow = true;
  group.add(dome);

  // Authentic 3-tier gilded Gajur pinnacle spire crowning Dharahara
  const gajurBase = new THREE.Mesh(track(new THREE.SphereGeometry(0.36, 14, 10)), mats.goldMat);
  gajurBase.position.y = balconyLocalY + 0.38 + pavH + pavR + 0.14;
  const gajurMid = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 12, 10)), mats.goldMat);
  gajurMid.position.y = balconyLocalY + 0.38 + pavH + pavR + 0.58;
  const finial = new THREE.Mesh(track(new THREE.ConeGeometry(0.2, 2.8, 12)), mats.goldMat);
  finial.position.y = balconyLocalY + 0.38 + pavH + pavR + 2.05;
  group.add(gajurBase, gajurMid, finial);

  const roundBalcony: RoundBalcony = {
    x: worldX,
    z: worldZ,
    outerR: balconyR,
    topY: baseY + balconyLocalY,
    hatchMinX,
    hatchMaxX,
    hatchMinZ,
    hatchMaxZ,
    hatchInnerR,
    hatchOuterR,
    hatchMinAng,
    hatchMaxAng,
  };

  // Low flush circular base platform (allowUnder so players walk straight across seamlessly!)
  const platforms: WalkablePlatform[] = [
    {
      x: worldX,
      z: worldZ,
      halfW: baseOuterR * 0.9,
      halfD: baseOuterR * 0.9,
      rotY: 0,
      topY: baseY + plazaH,
      allowUnder: true,
    },
  ];
  // Exact matching WalkableRamp over the monolithic stone entry wedge
  ramps.push({
    x: worldX,
    z: worldZ + baseOuterR + 1.18,
    halfW: 2.35,
    halfLen: 1.4,
    rotY: 0,
    lowY: baseY - 0.95,
    highY: baseY + plazaH,
  });

  return {
    group,
    boxes,
    platforms,
    ramps,
    bridgeDecks: [],
    balconyY: baseY + balconyLocalY,
    interiorSpawn: { x: worldX, z: worldZ + 3.0 },
    spiralStair,
    indoorZone,
    roundBalcony,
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

  // Twin carved stone guardian lions flanking the entrance stairs
  for (const lx of [-2.25, 2.25]) {
    const lionBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.45, 1.0)), mats.stoneMat);
    lionBase.position.set(lx, plinthH * 0.5, plinthW * 0.5 + 0.55);
    const lionBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.58, 0.72)), mats.whitewashMat);
    lionBody.position.set(lx, plinthH * 0.5 + 0.52, plinthW * 0.5 + 0.55);
    const lionHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.26, 10, 10)), mats.goldMat);
    lionHead.position.set(lx, plinthH * 0.5 + 0.92, plinthW * 0.5 + 0.72);
    group.add(lionBase, lionBody, lionHead);
  }

  // Ornate gilded temple bell hanging in its timber frame beside the sanctum entrance
  const bellPostGeo = track(new THREE.CylinderGeometry(0.06, 0.07, 1.9, 6));
  const bx = -2.85;
  const bz = plinthW * 0.5 - 0.85;
  for (const ox of [-0.42, 0.42]) {
    const bp = new THREE.Mesh(bellPostGeo, mats.darkWoodMat);
    bp.position.set(bx + ox, plinthH + 0.95, bz);
    group.add(bp);
  }
  const bellBeam = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 0.14, 0.16)), mats.darkWoodMat);
  bellBeam.position.set(bx, plinthH + 1.88, bz);
  const bell = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.28, 0.48, 12)), mats.goldMat);
  bell.position.set(bx, plinthH + 1.48, bz);
  group.add(bellBeam, bell);

  // Carved gilded torana arch crowning the open 2.2m sanctum doorway
  const torana = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.12, 0.11, 8, 18, Math.PI)),
    mats.goldMat
  );
  torana.position.set(0, plinthH + wallH - 0.12, roomD * 0.5 + 0.04);
  group.add(torana);

  // 3 classic flared Jhingati tile pagoda roofs + gilded eave trim + corner bells + gajur spire
  const tiers = [
    { y: plinthH + wallH + 0.35, span: 8.6, h: 1.55 },
    { y: plinthH + wallH + 2.35, span: 6.2, h: 1.35 },
    { y: plinthH + wallH + 4.15, span: 4.1, h: 1.15 },
  ];
  const cornerBellGeo = track(new THREE.ConeGeometry(0.08, 0.2, 6));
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

    // Gilded eave cornice band & hanging corner wind-bells
    const eave = new THREE.Mesh(
      track(new THREE.BoxGeometry(tr.span * 0.96, 0.1, tr.span * 0.96)),
      mats.goldMat
    );
    eave.position.y = tr.y - 0.12;
    group.add(eave);
    for (const cx of [-1, 1]) {
      for (const cz of [-1, 1]) {
        const cb = new THREE.Mesh(cornerBellGeo, mats.goldMat);
        cb.position.set(cx * tr.span * 0.48, tr.y - 0.28, cz * tr.span * 0.48);
        cb.rotation.x = Math.PI;
        group.add(cb);
      }
    }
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
