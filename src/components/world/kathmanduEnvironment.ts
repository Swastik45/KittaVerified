import * as THREE from 'three';

// Deterministic 2D value noise + Ridged Multifractal (fBm) for razor-sharp alpine ridges
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function ridgedFbm(x: number, y: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < octaves; i++) {
    let n = 1.0 - Math.abs(noise2D(x * freq, y * freq) * 2.0 - 1.0);
    n = n * n * weight; // Sharpen peaks into knife-edge arêtes
    weight = Math.min(1, Math.max(0.2, n * 1.8));
    sum += n * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

/**
 * True sculpted 3D Himalayan mountain range wrapping Kathmandu Valley:
 * - Continuous ridged-multifractal alpine amphitheater (Langtang / Ganesh Himal)
 * - Slope-based snowline (snow holds on ridges/ledges, shears off steep granite cliffs)
 * - Mid blue-slate Mahabharat range + forested Shivapuri foothills grounding the horizon
 */
export function buildHimalayanRange(
  mats: {
    peakSnowMat: THREE.MeshStandardMaterial;
    peakMidMat: THREE.MeshStandardMaterial;
    foothillMat: THREE.MeshStandardMaterial;
    disposables: { dispose: () => void }[];
  },
  opts: { zBase: number; width: number; heightScale: number }
): THREE.Group {
  const group = new THREE.Group();
  const hs = opts.heightScale;

  // Builds a single continuous, curved alpine mountain range ribbon
  const makeRangeLayer = (cfg: {
    zOffset: number;
    arcDepth: number;
    spanX: number;
    depthZ: number;
    segsX: number;
    segsZ: number;
    maxH: number;
    noiseScale: number;
    seed: number;
    saddleCenter: boolean; // Dips slightly in center to frame the Stupa
    isSnow: boolean;
    mat: THREE.MeshStandardMaterial;
  }) => {
    const geo = new THREE.PlaneGeometry(cfg.spanX, cfg.depthZ, cfg.segsX, cfg.segsZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const zLocal = pos.getZ(i); // -depthZ/2 (back) to +depthZ/2 (front)
      const u = x / (cfg.spanX * 0.5); // -1 .. 1
      const v = (zLocal + cfg.depthZ * 0.5) / cfg.depthZ; // 0 (back) .. 1 (front)

      // Smooth front-to-back cross-section profile (steep spine, sweeping apron toward valley)
      const ridgeEnv = Math.sin(v * Math.PI);
      const profile = Math.pow(Math.max(0, ridgeEnv), 0.72);

      // Gentle amphitheater curve wrapping the Kathmandu Valley
      const curveZ = cfg.zOffset + u * u * cfg.arcDepth;

      // Iconic massif shaping: tall flanking massifs with a dramatic central saddle
      let massif = 1.0 - Math.pow(Math.abs(u), 2.4) * 0.45;
      if (cfg.saddleCenter) {
        const centerDip = Math.exp(-(u * u) * 7.0) * 0.34;
        const westGiant = Math.exp(-Math.pow(u + 0.52, 2) * 14.0) * 0.42;
        const eastGiant = Math.exp(-Math.pow(u - 0.46, 2) * 12.0) * 0.52;
        massif = massif - centerDip + westGiant + eastGiant;
      }

      // Ridged multifractal spine + fine gully detail
      const rNoise = ridgedFbm(
        x * cfg.noiseScale + cfg.seed,
        zLocal * cfg.noiseScale * 1.35 + cfg.seed * 0.7,
        5
      );
      const detail = (noise2D(x * cfg.noiseScale * 3.8, zLocal * cfg.noiseScale * 3.8) - 0.5) * 0.14;

      const h = -10 + cfg.maxH * profile * massif * (0.28 + rNoise * 0.92 + detail);
      pos.setXYZ(i, x, h, zLocal + curveZ);
    }

    // Recompute normals on the non-indexed mesh so facets catch real directional light cleanly
    const nonIndexed = geo.toNonIndexed();
    nonIndexed.computeVertexNormals();
    geo.dispose();

    const nPos = nonIndexed.attributes.position as THREE.BufferAttribute;
    const nNorm = nonIndexed.attributes.normal as THREE.BufferAttribute;
    const colors = new Float32Array(nPos.count * 3);

    const snowBright = new THREE.Color(0xf4f8ff);
    const snowShadow = new THREE.Color(0x8ea9c7);
    const granite = new THREE.Color(0x3a4859);
    const midSlate = new THREE.Color(0x475e78);
    const forest = new THREE.Color(0x3c584a);
    const tmp = new THREE.Color();

    for (let i = 0; i < nPos.count; i++) {
      const y = nPos.getY(i);
      const ny = nNorm.getY(i); // 1 = flat, 0 = vertical cliff
      const hNorm = THREE.MathUtils.clamp((y + 6) / Math.max(cfg.maxH, 1), 0, 1);

      if (cfg.isSnow) {
        // Real alpine physics: snow sticks to ledges/upper faces and shears off vertical cliffs
        const snowMask = THREE.MathUtils.smoothstep(
          hNorm * 0.72 + ny * 0.55,
          0.56,
          0.74
        );
        // Subtle blue-glacial tint in lower shadow pockets
        tmp.copy(granite).lerp(snowShadow, THREE.MathUtils.smoothstep(hNorm, 0.25, 0.55));
        tmp.lerp(snowBright, snowMask);
      } else if (cfg.maxH > 38 * hs) {
        // Mid Mahabharat blue-slate ridge
        tmp.copy(forest).lerp(midSlate, THREE.MathUtils.smoothstep(hNorm, 0.15, 0.72));
      } else {
        // Forested Shivapuri foothills
        tmp.copy(forest).lerp(granite, THREE.MathUtils.smoothstep(ny, 0.85, 0.45) * 0.35);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    mats.disposables.push(nonIndexed);
    return new THREE.Mesh(nonIndexed, cfg.mat);
  };

  const snowMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.03,
    flatShading: true,
  });
  const midMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.01,
    flatShading: true,
  });
  const footMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true,
  });
  mats.disposables.push(snowMat, midMat, footMat);

  // 1. Distant Hero Himalayan Snow Wall (Langtang / Ganesh Himal)
  group.add(
    makeRangeLayer({
      zOffset: opts.zBase - 78,
      arcDepth: 55,
      spanX: Math.max(opts.width, 640),
      depthZ: 130,
      segsX: 110,
      segsZ: 28,
      maxH: 135 * hs,
      noiseScale: 0.014,
      seed: 12.7,
      saddleCenter: true,
      isSnow: true,
      mat: snowMat,
    })
  );

  // 2. Mid Blue-Slate Mahabharat Range (creates atmospheric layering)
  group.add(
    makeRangeLayer({
      zOffset: opts.zBase - 18,
      arcDepth: 36,
      spanX: Math.max(opts.width, 560),
      depthZ: 88,
      segsX: 84,
      segsZ: 20,
      maxH: 52 * hs,
      noiseScale: 0.018,
      seed: 41.3,
      saddleCenter: false,
      isSnow: false,
      mat: midMat,
    })
  );

  // 3. Fore Forested Shivapuri Foothills grounding the valley
  group.add(
    makeRangeLayer({
      zOffset: opts.zBase + 18,
      arcDepth: 22,
      spanX: Math.max(opts.width, 500),
      depthZ: 64,
      segsX: 64,
      segsZ: 16,
      maxH: 26 * hs,
      noiseScale: 0.022,
      seed: 88.9,
      saddleCenter: false,
      isSnow: false,
      mat: footMat,
    })
  );

  return group;
}

/** String of 5-color fluttering Nepali prayer flags (Lungta) between two 3D points. */
export function buildPrayerFlagString(
  mats: { flagMat: THREE.MeshBasicMaterial; disposables: { dispose: () => void }[] },
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag = 1.6,
  height = 0.65
): THREE.Mesh {
  const segs = 12;
  const positions = new Float32Array((segs + 1) * 6);
  const uvs = new Float32Array((segs + 1) * 4);
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = THREE.MathUtils.lerp(start.x, end.x, u);
    const z = THREE.MathUtils.lerp(start.z, end.z, u);
    const yTop = THREE.MathUtils.lerp(start.y, end.y, u) - Math.sin(u * Math.PI) * sag;
    const b = i * 6;
    positions[b] = x;
    positions[b + 1] = yTop;
    positions[b + 2] = z;
    positions[b + 3] = x;
    positions[b + 4] = yTop - height;
    positions[b + 5] = z;
    const uv = i * 4;
    uvs[uv] = u * 2.2;
    uvs[uv + 1] = 1;
    uvs[uv + 2] = u * 2.2;
    uvs[uv + 3] = 0;
    if (i < segs) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  mats.disposables.push(geo);
  return new THREE.Mesh(geo, mats.flagMat);
}