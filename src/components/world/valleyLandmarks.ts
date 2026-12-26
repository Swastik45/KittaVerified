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
): LandmarkBuildResult & { balconyY: number; interiorSpawn: { x: number; z: number } } {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);

  const plazaSz = 12.6;
  const plazaH = 0.72;
  const innerR = 4.2;
  const coreR = 1.05;
  const shaftH = 12.8;
  const balconyLocalY = plazaH + shaftH;

  // Deep grounded plaza skirt + walkable square stone plaza
  const skirt = new THREE.Mesh(
    track(new THREE.BoxGeometry(plazaSz + 0.4, 3.6, plazaSz + 0.4)),
    mats.stoneMat
  );
  skirt.position.y = -1.8;
  group.add(skirt);

  const plaza = new THREE.Mesh(
    track(new THREE.BoxGeometry(plazaSz, plazaH, plazaSz)),
    mats.stoneMat
  );
  plaza.position.y = plazaH * 0.5;
  plaza.receiveShadow = plaza.castShadow = true;
  group.add(plaza);

  // 4 grounded wide front steps facing south (+Z)
  const dhStepBase = -1.8;
  for (let i = 0; i < 4; i++) {
    const top = (i + 1) * (plazaH / 4);
    const h = top - dhStepBase;
    const st = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, h, 0.48)), mats.stoneMat);
    st.position.set(0, dhStepBase + h * 0.5, plazaSz * 0.5 + (3 - i) * 0.44 + 0.22);
    st.castShadow = st.receiveShadow = true;
    group.add(st);
  }

  // Central solid stone pillar supporting the spiral staircase
  const core = new THREE.Mesh(
    track(new THREE.CylinderGeometry(coreR, coreR * 1.06, shaftH + 1.0, 18)),
    mats.stoneMat
  );
  core.position.y = plazaH + shaftH * 0.5;
  core.castShadow = core.receiveShadow = true;
  group.add(core);

  // Hollow double-sided outer tower walls built from 12 panels with open south entry + daylight windows
  const outerMat = mats.whitewashMat.clone();
  outerMat.side = THREE.DoubleSide;
  track(outerMat);

  const wallSegCount = 12;
  const wallT = 0.28;
  const boxes: BoxCollider[] = [];
  const lowerH = 3.4;
  const upperH = shaftH - lowerH;

  for (let i = 0; i < wallSegCount; i++) {
    const ang = (i / wallSegCount) * Math.PI * 2;
    const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
    const wx = Math.sin(ang) * (innerR + 0.2);
    const wz = Math.cos(ang) * (innerR + 0.2);
    const segW = (2 * Math.PI * (innerR + 0.2)) / wallSegCount + 0.2;

    // Leave very wide open south entrance (+Z) on ground floor so entering stairs is effortless
    if (Math.abs(normAng) >= 0.56) {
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

    // Upper tower wall panels with natural daylight window openings on every 3rd panel
    const hasWindow = i % 3 === 0;
    if (hasWindow) {
      const midY = plazaH + lowerH + upperH * 0.5;
      const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(segW, 2.2, wallT)), outerMat);
      topBar.position.set(wx, plazaH + shaftH - 1.1, wz);
      topBar.rotation.y = ang;
      const botBar = new THREE.Mesh(track(new THREE.BoxGeometry(segW, 3.2, wallT)), outerMat);
      botBar.position.set(wx, plazaH + lowerH + 1.6, wz);
      botBar.rotation.y = ang;
      group.add(topBar, botBar);
      // Thin golden window sill framing
      const sill = new THREE.Mesh(track(new THREE.BoxGeometry(segW * 0.72, 0.16, 0.42)), mats.goldMat);
      sill.position.set(wx, midY - 1.45, wz);
      sill.rotation.y = ang;
      group.add(sill);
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

  // Gold horizontal cornice bands wrapping the white exterior
  for (const [by, br] of [
    [plazaH + lowerH, innerR + 0.42],
    [plazaH + 8.0, innerR + 0.36],
    [balconyLocalY - 0.12, innerR + 0.45],
  ]) {
    const band = new THREE.Mesh(
      track(new THREE.CylinderGeometry(br, br, 0.28, 24, 1, true)),
      mats.goldMat
    );
    band.position.y = by;
    group.add(band);
  }

  // Clear "STAIRS UP ↑" sign above south entrance doorway
  const upTex = makeStairSignTexture('STAIRS UP ↑', track);
  const upSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2.2, 0.68)),
    track(new THREE.MeshBasicMaterial({ map: upTex, side: THREE.DoubleSide }))
  );
  upSign.position.set(0, plazaH + lowerH + 0.15, innerR + 0.42);
  group.add(upSign);

  // Real walkable spiral staircase: 2 full turns, 20 smooth WalkableRamp segments, 40 solid stone treads
  const totalTurns = 2;
  const segments = 20;
  const startAngle = 0.42; // starts right inside the open south doorway
  const endAngle = startAngle + Math.PI * 2 * totalTurns;
  const stairInner = coreR + 0.06;
  const stairOuter = innerR - 0.06;
  const stairW = stairOuter - stairInner;
  const midR = (stairInner + stairOuter) * 0.5;
  const ramps: WalkableRamp[] = [];
  const stairLampMat = track(new THREE.MeshBasicMaterial({ color: 0xffdc85 }));
  const stairLampGeo = track(new THREE.SphereGeometry(0.14, 8, 8));
  const railPostGeo = track(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6));

  for (let i = 0; i < segments; i++) {
    const a0 = startAngle + (i / segments) * Math.PI * 2 * totalTurns;
    const a1 = startAngle + ((i + 1) / segments) * Math.PI * 2 * totalTurns;
    const aMid = (a0 + a1) * 0.5;
    const y0 = plazaH + (i / segments) * shaftH;
    const y1 = plazaH + ((i + 1) / segments) * shaftH;
    const arcLen = ((Math.PI * 2 * totalTurns) / segments) * midR;
    // rotY = aMid - PI/2 aligns local +Z to -tangent (lowY) and local -Z to +tangent (highY)
    const rampRotY = aMid - Math.PI * 0.5;

    for (let s = 0; s < 2; s++) {
      const sa = THREE.MathUtils.lerp(a0, a1, (s + 0.5) / 2);
      const sy = THREE.MathUtils.lerp(y0, y1, (s + 0.5) / 2);
      const tread = new THREE.Mesh(
        track(new THREE.BoxGeometry(stairW, 0.26, arcLen * 0.62)),
        mats.stoneMat
      );
      tread.position.set(Math.sin(sa) * midR, sy - 0.13, Math.cos(sa) * midR);
      tread.rotation.y = sa - Math.PI * 0.5;
      tread.castShadow = tread.receiveShadow = true;
      group.add(tread);
    }

    // Inner golden handrail post & warm stairwell lamp
    const post = new THREE.Mesh(railPostGeo, mats.goldMat);
    post.position.set(Math.sin(aMid) * (coreR + 0.2), (y0 + y1) * 0.5 + 0.45, Math.cos(aMid) * (coreR + 0.2));
    group.add(post);

    if (i % 3 === 0) {
      const lamp = new THREE.Mesh(stairLampGeo, stairLampMat);
      lamp.position.set(Math.sin(aMid) * (coreR + 0.35), (y0 + y1) * 0.5 + 1.25, Math.cos(aMid) * (coreR + 0.35));
      group.add(lamp);
    }

    ramps.push({
      x: worldX + Math.sin(aMid) * midR,
      z: worldZ + Math.cos(aMid) * midR,
      halfW: stairW * 0.62,
      halfLen: arcLen * 0.65,
      rotY: rampRotY,
      lowY: baseY + y0,
      highY: baseY + y1,
    });
  }

  // Hollow balcony viewing deck built from 3 SOLID slabs + 1 TRUE OPEN south-center stairwell hatch.
  // Single source of truth: the exact same 3 slab definitions build BOTH the visual floor and the physics platforms!
  const balconyR = 5.1;
  const balconySlabSpecs = [
    // North balcony slab
    { lx: 0, lz: -3.05, halfW: 4.5, halfD: 1.95 },
    // West balcony slab
    { lx: -3.05, lz: 0.2, halfW: 1.95, halfD: 4.0 },
    // East balcony slab (leaves south-center stairwell hatch physically & visually open!)
    { lx: 3.05, lz: 0.2, halfW: 1.95, halfD: 4.0 },
  ];
  const slabThick = 0.28;
  for (const s of balconySlabSpecs) {
    const slabMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(s.halfW * 2, slabThick, s.halfD * 2)),
      mats.stoneMat
    );
    slabMesh.position.set(s.lx, balconyLocalY - slabThick * 0.5, s.lz);
    slabMesh.castShadow = slabMesh.receiveShadow = true;
    group.add(slabMesh);
  }

  const outerApron = new THREE.Mesh(
    track(new THREE.CylinderGeometry(balconyR, innerR + 0.45, 0.54, 28, 1, true)),
    mats.stoneMat
  );
  outerApron.position.y = balconyLocalY - 0.27;
  group.add(outerApron);

  // Golden upper panoramic railing
  const rail = new THREE.Mesh(
    track(new THREE.TorusGeometry(balconyR - 0.15, 0.095, 8, 32)),
    mats.goldMat
  );
  rail.rotation.x = Math.PI * 0.5;
  rail.position.y = balconyLocalY + 0.98;
  group.add(rail);

  // Clear "STAIRS DOWN ↓" sign right beside the open south-center hatch on top balcony
  const downTex = makeStairSignTexture('STAIRS DOWN ↓', track);
  const downSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2.0, 0.62)),
    track(new THREE.MeshBasicMaterial({ map: downTex, side: THREE.DoubleSide }))
  );
  downSign.position.set(0, balconyLocalY + 1.25, 1.35);
  downSign.rotation.y = 0;
  group.add(downSign);

  // Central gilded dome & spire rising above the core pillar
  const dome = new THREE.Mesh(
    track(new THREE.SphereGeometry(1.65, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    mats.whitewashMat
  );
  dome.position.y = balconyLocalY + 0.2;
  group.add(dome);

  const finial = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 1.9, 12)), mats.goldMat);
  finial.position.y = balconyLocalY + 2.6;
  group.add(finial);

  // Ground plaza is solid; elevated balcony slabs use allowUnder: true so they NEVER block the spiral stairs below!
  const platforms: WalkablePlatform[] = [
    { x: worldX, z: worldZ, halfW: plazaSz * 0.5, halfD: plazaSz * 0.5, rotY: 0, topY: baseY + plazaH },
    ...balconySlabSpecs.map((s) => ({
      x: worldX + s.lx,
      z: worldZ + s.lz,
      halfW: s.halfW,
      halfD: s.halfD,
      rotY: 0,
      topY: baseY + balconyLocalY,
      allowUnder: true,
    })),
  ];

  // Ground plaza front entrance ramp
  ramps.push({
    x: worldX,
    z: worldZ + plazaSz * 0.5 + 0.88,
    halfW: 2.1,
    halfLen: 0.95,
    rotY: 0,
    lowY: baseY,
    highY: baseY + plazaH,
  });

  return {
    group,
    boxes,
    platforms,
    ramps,
    bridgeDecks: [],
    balconyY: baseY + balconyLocalY,
    interiorSpawn: { x: worldX, z: worldZ + 2.2 },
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
