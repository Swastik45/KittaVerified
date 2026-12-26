import * as THREE from 'three';
import type {
  BoxCollider,
  IndoorZone,
  RoundBalcony,
  SpiralStair,
  WalkablePlatform,
  WalkableRamp,
} from './valleyTypes';
import type { LandmarkBuildResult, LandmarkMats } from './valleyLandmarks';
import { terrainHeight } from './valleyTerrain';

type DisposableItem = { dispose: () => void };

function makeSignTexture(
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
 * Clean ground-up Kathmandu Dharahara (Bhimsen Tower) monument.
 * Single source of truth for visuals, analytic spiral stairs, circular balcony,
 * hollow doorway containment, and 8-column Mughal domed pavilion.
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

  // Unified architectural dimensions
  const plazaH = 0.2;
  const baseOuterR = 6.55;
  const innerR = 5.4;
  const coreR = 0.85;
  const shaftH = 20.0; // 2 turns -> 10.0m vertical headroom per turn!
  const deckThick = 0.38;
  const balconyR = 6.6;
  const balconyLocalY = plazaH + shaftH;
  const doorHalfAng = 0.56;
  const lowerH = 3.6;
  const upperH = shaftH - lowerH - deckThick;
  const foundationDepth = 6.0;

  // ── 1. Monolithic Ground Foundation & Entry Apron ───────────────────────────
  const foundation = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(baseOuterR, baseOuterR + 0.55, foundationDepth + plazaH, 44)
    ),
    mats.stoneMat
  );
  foundation.position.y = plazaH - (foundationDepth + plazaH) * 0.5;
  foundation.receiveShadow = foundation.castShadow = true;
  group.add(foundation);

  // Solid interior circular floor sealing the base seam (zero grass peeking inside)
  const interiorFloor = new THREE.Mesh(
    track(new THREE.CircleGeometry(innerR + 0.35, 36)),
    mats.stoneMat
  );
  interiorFloor.rotation.x = -Math.PI * 0.5;
  interiorFloor.position.y = plazaH + 0.01;
  interiorFloor.receiveShadow = true;
  group.add(interiorFloor);

  // Open-front gilded base collar wrapping cleanly outside the solid walls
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

  // Sleek stone approach path computed from the EXACT terrain height at the foot of the doorway
  // (connects the doorway threshold smoothly into the grass — zero chunky stump, zero floating!)
  const rampLen = 4.2;
  const footZ = worldZ + baseOuterR + rampLen - 0.2;
  const footGroundLocalY = terrainHeight(worldX, footZ) - baseY;
  const rampDrop = Math.max(0.2, plazaH - (footGroundLocalY - 0.06));
  const rampHyp = Math.hypot(rampLen, rampDrop);
  const rampSlabThick = 0.22;
  const rampAngle = Math.atan2(rampDrop, rampLen);
  const rampBlock = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.2, rampSlabThick, rampHyp)),
    mats.stoneMat
  );
  rampBlock.position.set(
    0,
    plazaH - rampDrop * 0.5 - Math.cos(rampAngle) * rampSlabThick * 0.5,
    baseOuterR + rampLen * 0.5 - 0.2
  );
  rampBlock.rotation.x = rampAngle;
  rampBlock.castShadow = rampBlock.receiveShadow = true;
  group.add(rampBlock);

  // ── 2. Central Core Pillar ──────────────────────────────────────────────────
  const coreH = shaftH - deckThick;
  const core = new THREE.Mesh(
    track(new THREE.CylinderGeometry(coreR, coreR * 1.06, coreH, 20)),
    mats.stoneMat
  );
  core.position.y = plazaH + coreH * 0.5;
  core.castShadow = core.receiveShadow = true;
  group.add(core);

  // ── 3. Hollow Outer Mughal Shaft & Daylight Windows ─────────────────────────
  const outerMat = mats.whitewashMat.clone();
  outerMat.side = THREE.DoubleSide;
  track(outerMat);

  const wallSegCount = 12;
  const wallT = 0.28;
  const boxes: BoxCollider[] = [];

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

    if (i % 2 === 0) {
      const band1Y = plazaH + lowerH + 2.4;
      const band2Y = plazaH + lowerH + 9.2;
      const topH = Math.max(1.2, shaftH - deckThick - lowerH - 11.4);
      for (const [cy, ch] of [
        [plazaH + lowerH + 0.65, 1.3],
        [plazaH + lowerH + 5.8, 3.2],
        [plazaH + shaftH - deckThick - topH * 0.5, topH],
      ]) {
        const panel = new THREE.Mesh(track(new THREE.BoxGeometry(segW, ch, wallT)), outerMat);
        panel.position.set(wx, cy, wz);
        panel.rotation.y = ang;
        group.add(panel);
      }
      for (const sy of [band1Y - 1.1, band2Y - 1.1]) {
        const sill = new THREE.Mesh(
          track(new THREE.BoxGeometry(segW * 0.72, 0.16, 0.42)),
          mats.goldMat
        );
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

  // Horizontal gilded cornice rings aligned strictly with solid piers
  for (const [by, br] of [
    [plazaH + lowerH, innerR + 0.42],
    [plazaH + lowerH + 5.8, innerR + 0.4],
    [balconyLocalY - deckThick, innerR + 0.52],
  ]) {
    const band = new THREE.Mesh(
      track(new THREE.CylinderGeometry(br, br, 0.3, 36, 1, true)),
      mats.goldMat
    );
    band.position.y = by;
    group.add(band);
  }

  // 12 fluted vertical pilasters framing the neoclassical white shaft
  const pilGeo = track(new THREE.CylinderGeometry(0.14, 0.16, shaftH - deckThick, 8));
  for (let i = 0; i < 12; i++) {
    const ang = ((i + 0.5) / 12) * Math.PI * 2;
    const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
    if (Math.abs(normAng) < 0.45) continue;
    const pil = new THREE.Mesh(pilGeo, mats.whitewashMat);
    pil.position.set(
      Math.sin(ang) * (innerR + 0.36),
      plazaH + (shaftH - deckThick) * 0.5,
      Math.cos(ang) * (innerR + 0.36)
    );
    group.add(pil);
  }

  // ── 4. Grand Mughal Arched Entrance Portal ──────────────────────────────────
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

  const upTex = makeSignTexture('E · STAIRS UP ↑', track);
  const upSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2.4, 0.7)),
    track(new THREE.MeshBasicMaterial({ map: upTex, side: THREE.DoubleSide }))
  );
  upSign.position.set(0, plazaH + lowerH + 2.35, innerR + 0.52);
  group.add(upSign);

  // ── 5. Spacious 2-Turn Spiral Staircase (10.0m Headroom) ───────────────────
  const totalTurns = 2;
  const treadCount = 64;
  const startAngle = 0.0;
  const stairInner = coreR + 0.04;
  const stairOuter = innerR - 0.04;
  const stairW = stairOuter - stairInner;
  const midR = (stairInner + stairOuter) * 0.5;
  const stairLampMat = track(new THREE.MeshBasicMaterial({ color: 0xffdc85 }));
  const stairLampGeo = track(new THREE.SphereGeometry(0.16, 8, 8));
  const railPostGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 0.92, 6));

  for (let i = 0; i < treadCount; i++) {
    const u = (i + 0.5) / treadCount;
    const aMid = startAngle + u * Math.PI * 2 * totalTurns;
    const yMid = plazaH + u * shaftH;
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
      post.position.set(
        Math.sin(aMid) * (coreR + 0.2),
        yMid + 0.46,
        Math.cos(aMid) * (coreR + 0.2)
      );
      group.add(post);
    }
    if (i % 8 === 0) {
      const lamp = new THREE.Mesh(stairLampGeo, stairLampMat);
      lamp.position.set(
        Math.sin(aMid) * (coreR + 0.38),
        yMid + 1.45,
        Math.cos(aMid) * (coreR + 0.38)
      );
      group.add(lamp);
    }
  }

  // ── 6. Circular 360° Balcony Deck with 106° Open Arc Hatch ──────────────────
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

  // Tapered white corbel cleanly below deck underside (zero z-fighting)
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
    post.position.set(
      Math.sin(a) * (balconyR - 0.14),
      balconyLocalY + 0.51,
      Math.cos(a) * (balconyR - 0.14)
    );
    group.add(post);
  }

  // Far-west hatch safety rail
  const midHatchR = (hatchInnerR + hatchOuterR) * 0.5;
  const curb = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.1, 0.52, hatchOuterR - hatchInnerR)),
    mats.goldMat
  );
  curb.position.set(
    Math.sin(hatchMinAng) * midHatchR,
    balconyLocalY + 0.26,
    Math.cos(hatchMinAng) * midHatchR
  );
  curb.rotation.y = hatchMinAng;
  group.add(curb);

  // Grounded brass signpost angled toward east arrival landing
  const signPost = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.05, 0.06, 1.85, 8)),
    mats.goldMat
  );
  signPost.position.set(0.55, balconyLocalY + 0.925, hatchMinZ + 0.15);
  group.add(signPost);

  const downTex = makeSignTexture('E · STAIRS DOWN ↓', track);
  const downSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.95, 0.58)),
    track(new THREE.MeshBasicMaterial({ map: downTex, side: THREE.DoubleSide }))
  );
  downSign.position.set(0.55, balconyLocalY + 1.85, hatchMinZ + 0.15);
  downSign.rotation.y = Math.PI * 0.42;
  group.add(downSign);

  // ── 7. 8-Column Mughal Domed Pavilion (Burj) & 3-Tier Gajur Spire ───────────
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

  const gajurBase = new THREE.Mesh(track(new THREE.SphereGeometry(0.36, 14, 10)), mats.goldMat);
  gajurBase.position.y = balconyLocalY + 0.38 + pavH + pavR + 0.14;
  const gajurMid = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 12, 10)), mats.goldMat);
  gajurMid.position.y = balconyLocalY + 0.38 + pavH + pavR + 0.58;
  const finial = new THREE.Mesh(track(new THREE.ConeGeometry(0.2, 2.8, 12)), mats.goldMat);
  finial.position.y = balconyLocalY + 0.38 + pavH + pavR + 2.05;
  group.add(gajurBase, gajurMid, finial);

  // ── 8. Exact Physics Contracts ──────────────────────────────────────────────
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

  const ramps: WalkableRamp[] = [
    {
      x: worldX,
      z: worldZ + baseOuterR + rampLen * 0.5 - 0.2,
      halfW: 2.2,
      halfLen: rampLen * 0.54,
      rotY: 0,
      lowY: baseY + plazaH - rampDrop,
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
    interiorSpawn: { x: worldX, z: worldZ + 3.0 },
    spiralStair,
    indoorZone,
    roundBalcony,
  };
}
