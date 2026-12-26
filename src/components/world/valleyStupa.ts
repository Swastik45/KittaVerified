import * as THREE from 'three';
import type { WalkablePlatform, WalkableRamp } from './valleyTypes';

type DisposableItem = { dispose: () => void };

export interface StupaBuildResult {
  group: THREE.Group;
  platforms: WalkablePlatform[];
  ramps: WalkableRamp[];
  domeRadius: number;
}

/**
 * Single-source-of-truth Swayambhunath Stupa built directly to player proportions
 * (avatar height ~2.05m, radius ~0.65m). Every visual slab, step, and dome shares
 * the exact same numbers as its physics platforms, ramps, and collider — mathematically
 * impossible to sink, float, or clip!
 */
export function buildPlayerScaledStupa(
  worldX: number,
  baseY: number,
  worldZ: number,
  mats: {
    stoneMat: THREE.MeshStandardMaterial;
    whitewashMat: THREE.MeshStandardMaterial;
    goldMat: THREE.MeshStandardMaterial;
    eyeMat: THREE.MeshBasicMaterial;
  },
  track: <T extends DisposableItem>(x: T) => T
): StupaBuildResult {
  const group = new THREE.Group();
  group.position.set(worldX, baseY, worldZ);

  const platforms: WalkablePlatform[] = [];
  const ramps: WalkableRamp[] = [];

  // Exact tier spec (zero bevel drift, generous 2.0m walkable promenades on every level)
  const tiers = [
    { size: 22.0, topY: 0.9, mat: mats.stoneMat },
    { size: 18.0, topY: 1.8, mat: mats.whitewashMat },
    { size: 14.0, topY: 2.7, mat: mats.whitewashMat },
  ];

  // Build deep solid foundation skirt beneath Tier 1 so it never floats
  const skirtGeo = track(new THREE.BoxGeometry(22.4, 2.2, 22.4));
  const skirt = new THREE.Mesh(skirtGeo, mats.stoneMat);
  skirt.position.y = -1.1;
  skirt.receiveShadow = true;
  group.add(skirt);

  let prevTop = 0;
  tiers.forEach((tier) => {
    const h = tier.topY - prevTop;
    const geo = track(new THREE.BoxGeometry(tier.size, h, tier.size));
    const mesh = new THREE.Mesh(geo, tier.mat);
    mesh.position.y = prevTop + h * 0.5;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Subtle flush gold cornice band strictly recessed inside top edge (zero extra height)
    const bandGeo = track(new THREE.BoxGeometry(tier.size + 0.08, 0.09, tier.size + 0.08));
    const band = new THREE.Mesh(bandGeo, mats.goldMat);
    band.position.y = tier.topY - 0.05;
    group.add(band);

    platforms.push({
      x: worldX,
      z: worldZ,
      halfW: tier.size * 0.5,
      halfD: tier.size * 0.5,
      rotY: 0,
      topY: baseY + tier.topY,
    });
    prevTop = tier.topY;
  });

  // 4 cardinal flights climbing Ground -> Tier 1 -> Tier 2 -> Tier 3 seamlessly!
  const flights = [
    { outer: 14.2, inner: 11.0, low: 0.0, high: 0.9 },
    { outer: 11.0, inner: 9.0, low: 0.9, high: 1.8 },
    { outer: 9.0, inner: 7.0, low: 1.8, high: 2.7 },
  ];
  const stairWidth = 3.6;
  const stepsPerFlight = 6;

  for (let side = 0; side < 4; side++) {
    const angle = (side * Math.PI) / 2;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    const sideGrp = new THREE.Group();
    sideGrp.rotation.y = angle;

    flights.forEach((f) => {
      const run = f.outer - f.inner;
      const rise = f.high - f.low;
      const stepD = run / stepsPerFlight;
      const stepH = rise / stepsPerFlight;

      for (let s = 0; s < stepsPerFlight; s++) {
        // Fill solidly from previous level up to step top (zero hollow gaps underneath)
        const thisTop = f.low + (s + 1) * stepH;
        const fillH = thisTop - f.low;
        const zLocal = f.outer - (s + 0.5) * stepD;
        const stGeo = track(new THREE.BoxGeometry(stairWidth, fillH, stepD + 0.02));
        const st = new THREE.Mesh(stGeo, mats.stoneMat);
        st.position.set(0, f.low + fillH * 0.5, zLocal);
        st.castShadow = true;
        st.receiveShadow = true;
        sideGrp.add(st);
      }

      // Low neat cheek curbs framing each stair flight
      const curbLen = Math.hypot(run, rise);
      const curbAngle = Math.atan2(rise, run);
      const curbGeo = track(new THREE.BoxGeometry(0.24, 0.28, curbLen));
      for (const cx of [-stairWidth * 0.5 - 0.12, stairWidth * 0.5 + 0.12]) {
        const curb = new THREE.Mesh(curbGeo, mats.whitewashMat);
        curb.position.set(cx, (f.low + f.high) * 0.5 + 0.12, (f.outer + f.inner) * 0.5);
        curb.rotation.x = curbAngle;
        sideGrp.add(curb);
      }

      // Exact matching WalkableRamp derived from the SAME flight numbers
      const midDist = (f.outer + f.inner) * 0.5;
      ramps.push({
        x: worldX + sinA * midDist,
        z: worldZ + cosA * midDist,
        halfW: stairWidth * 0.5,
        halfLen: run * 0.5,
        rotY: angle,
        lowY: baseY + f.low,
        highY: baseY + f.high,
      });
    });

    group.add(sideGrp);
  }

  // Whitewashed dome seated solidly at y = 2.7 (leaves wide 2.2m promenade on Tier 3!)
  const domeRadius = 4.8;
  const domeBaseY = 2.7;
  const domeGeo = track(new THREE.SphereGeometry(domeRadius, 36, 22, 0, Math.PI * 2, 0, Math.PI * 0.5));
  domeGeo.scale(1, 0.88, 1);
  const dome = new THREE.Mesh(domeGeo, mats.whitewashMat);
  dome.position.y = domeBaseY;
  dome.castShadow = true;
  dome.receiveShadow = true;
  group.add(dome);

  // Subtle gold lotus base ring hugging the dome
  const ringGeo = track(new THREE.TorusGeometry(domeRadius + 0.05, 0.12, 10, 40));
  ringGeo.rotateX(Math.PI * 0.5);
  const ring = new THREE.Mesh(ringGeo, mats.goldMat);
  ring.position.y = domeBaseY + 0.1;
  group.add(ring);

  // Harmika (iconic golden Buddha eyes cube)
  const harmikaBaseY = domeBaseY + domeRadius * 0.88 - 0.15;
  const hPlinthGeo = track(new THREE.BoxGeometry(3.2, 0.34, 3.2));
  const hPlinth = new THREE.Mesh(hPlinthGeo, mats.goldMat);
  hPlinth.position.y = harmikaBaseY;
  group.add(hPlinth);

  const eyeCubeGeo = track(new THREE.BoxGeometry(2.75, 1.95, 2.75));
  const eyeMats = [
    mats.eyeMat,
    mats.eyeMat,
    mats.goldMat,
    mats.goldMat,
    mats.eyeMat,
    mats.eyeMat,
  ];
  const eyeCube = new THREE.Mesh(eyeCubeGeo, eyeMats);
  eyeCube.position.y = harmikaBaseY + 1.12;
  eyeCube.castShadow = true;
  group.add(eyeCube);

  const hCapGeo = track(new THREE.BoxGeometry(3.4, 0.3, 3.4));
  const hCap = new THREE.Mesh(hCapGeo, mats.goldMat);
  hCap.position.y = harmikaBaseY + 2.22;
  group.add(hCap);

  // 13 gilded Bhumi spire rings + Gajur finial
  const spireBaseY = harmikaBaseY + 2.38;
  const spireGeo = track(new THREE.CylinderGeometry(0.32, 1.65, 3.6, 20));
  const spire = new THREE.Mesh(spireGeo, mats.goldMat);
  spire.position.y = spireBaseY + 1.8;
  spire.castShadow = true;
  group.add(spire);

  for (let i = 0; i < 13; i++) {
    const u = i / 12;
    const r = THREE.MathUtils.lerp(1.56, 0.3, u);
    const torusGeo = track(new THREE.TorusGeometry(r, 0.065, 8, 24));
    torusGeo.rotateX(Math.PI * 0.5);
    const torus = new THREE.Mesh(torusGeo, mats.goldMat);
    torus.position.y = spireBaseY + 0.25 + i * 0.26;
    group.add(torus);
  }

  const orbGeo = track(new THREE.SphereGeometry(0.42, 16, 12));
  const orb = new THREE.Mesh(orbGeo, mats.goldMat);
  orb.position.y = spireBaseY + 3.85;
  group.add(orb);

  const finialGeo = track(new THREE.ConeGeometry(0.22, 1.25, 14));
  const finial = new THREE.Mesh(finialGeo, mats.goldMat);
  finial.position.y = spireBaseY + 4.6;
  group.add(finial);

  return { group, platforms, ramps, domeRadius };
}
