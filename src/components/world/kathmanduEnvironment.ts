import * as THREE from 'three';

/**
 * 3-layer atmospheric mountain bowl wrapping Kathmandu Valley:
 *  1) Near emerald-slate Shivapuri / Nagarjun foothills
 *  2) Mid blue-grey Mahabharat ridge (atmospheric depth!)
 *  3) Far serrated snowy Langtang / Ganesh Himal massif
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

  const makeRidgeRibbon = (
    width: number,
    height: number,
    z: number,
    seed: number,
    mat: THREE.Material,
    jaggedness: number,
    segs: number
  ) => {
    const positions = new Float32Array((segs + 1) * 6);
    const uvs = new Float32Array((segs + 1) * 4);
    const indices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const x = (u - 0.5) * width;
      const env = Math.sin(u * Math.PI);
      const n1 = Math.abs(Math.sin(u * Math.PI * 5.0 + seed)) * 0.52;
      const n2 = Math.abs(Math.sin(u * Math.PI * 12.1 + seed * 1.9)) * 0.28;
      const n3 = Math.abs(Math.cos(u * Math.PI * 25.3 + seed * 2.7)) * jaggedness;
      const crestY = (0.24 + n1 + n2 + n3) * height * (0.42 + 0.58 * env);

      const b = i * 6;
      positions[b] = x;
      positions[b + 1] = crestY;
      positions[b + 2] = z + Math.sin(u * 13 + seed) * 5.5;
      positions[b + 3] = x;
      positions[b + 4] = -14;
      positions[b + 5] = z + 18;

      const uv = i * 4;
      uvs[uv] = u * 5.5;
      uvs[uv + 1] = 1;
      uvs[uv + 2] = u * 5.5;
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
    geo.computeVertexNormals();
    mats.disposables.push(geo);
    return new THREE.Mesh(geo, mat);
  };

  // Far high-detail snowy Himalayan massif
  group.add(
    makeRidgeRibbon(opts.width * 1.6, 64 * opts.heightScale, opts.zBase - 22, 1.3, mats.peakSnowMat, 0.24, 144)
  );
  // Mid atmospheric blue-grey Mahabharat range
  group.add(
    makeRidgeRibbon(opts.width * 1.4, 40 * opts.heightScale, opts.zBase - 4, 2.9, mats.peakMidMat, 0.16, 112)
  );
  // Near forested Shivapuri / Nagarjun green hills
  group.add(
    makeRidgeRibbon(opts.width * 1.25, 25 * opts.heightScale, opts.zBase + 14, 4.4, mats.foothillMat, 0.12, 96)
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
