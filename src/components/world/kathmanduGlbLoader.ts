import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { fetchCachedAssetBuffer } from '@/lib/assetCache';

export interface TripoGlbPlacement {
  x: number;
  y: number;
  z: number;
  targetHeight: number;
  scaleX?: number;
  scaleZ?: number;
  yaw?: number;
  sink?: number;
}

/**
 * Generates clean box-projected UVs onto a mesh that lacks TEXCOORD_0
 * so real PBR color/normal/bump textures wrap cleanly with zero stretching.
 */
function ensureBoxUVs(geo: THREE.BufferGeometry, uvScale = 2.5) {
  if (geo.getAttribute('uv')) return;
  const pos = geo.getAttribute('position');
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const norm = geo.getAttribute('normal');
  const uvs = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = z * uvScale;
    } else if (nx >= ny && nx >= nz) {
      uvs[i * 2] = z * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    } else {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

export interface TripoGlbOptions {
  roughness?: number;
  metalness?: number;
  castShadow?: boolean;
  emissive?: number;
  emissiveIntensity?: number;
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  normalScale?: number;
  bumpMap?: THREE.Texture;
  bumpScale?: number;
  uvScale?: number;
  colorTint?: number;
  saturation?: number;
  foundationSkirt?: boolean;
  foundationColor?: number;
  foundationDepth?: number;
  onMaterials?: (mats: THREE.MeshStandardMaterial[]) => void;
  onLoaded?: () => void;
}

/**
 * Loads a pre-leveled, upright TripoSR GLB (exported via slice_and_level.py with
 * bottom clipped flat at y=0 and height normalized to 1.0), applies box-projected
 * UVs + PBR normal/bump textures, and cleanly swaps out any procedural fallback.
 */
export function loadAndSwapTripoGlb(
  loader: GLTFLoader,
  scene: THREE.Scene,
  url: string,
  placements: TripoGlbPlacement[],
  fallbackGroups: THREE.Object3D[],
  opts: TripoGlbOptions = {}
) {
  const onParsed = (gltf: GLTF) => {
      const root = gltf.scene;
      const mats: THREE.MeshStandardMaterial[] = [];

      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const geo = mesh.geometry as THREE.BufferGeometry;
        const colorAttr = geo.getAttribute('color');
        const hasColors = Boolean(colorAttr);

        if (!geo.getAttribute('normal')) {
          geo.computeVertexNormals();
        }
        ensureBoxUVs(geo, opts.uvScale ?? 3.0);

        // TripoSR exports COLOR_0 as sRGB Uint8 (often normalized 0..1 by GLTFLoader, left linear by spec).
        // Convert sRGB -> linear into a fresh Float32 color attribute so assets aren't washed out / white,
        // and avoid writing floats back into a Uint8Array (which truncates to 0).
        if (colorAttr) {
          const rgb = new Float32Array(colorAttr.count * 3);
          const tmpC = new THREE.Color();
          const satBoost = opts.saturation ?? 1.45;
          const isFloat = colorAttr.array instanceof Float32Array;
          for (let i = 0; i < colorAttr.count; i++) {
            let r = colorAttr.getX(i);
            let g = colorAttr.getY(i);
            let b = colorAttr.getZ(i);
            if (!isFloat && (r > 1 || g > 1 || b > 1)) {
              r /= 255;
              g /= 255;
              b /= 255;
            }
            tmpC.setRGB(r, g, b, THREE.SRGBColorSpace);
            const luma = tmpC.r * 0.2126 + tmpC.g * 0.7152 + tmpC.b * 0.0722;
            rgb[i * 3] = THREE.MathUtils.clamp(luma + (tmpC.r - luma) * satBoost, 0, 1);
            rgb[i * 3 + 1] = THREE.MathUtils.clamp(luma + (tmpC.g - luma) * satBoost, 0, 1);
            rgb[i * 3 + 2] = THREE.MathUtils.clamp(luma + (tmpC.b - luma) * satBoost, 0, 1);
          }
          geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
        }

        const mat = new THREE.MeshStandardMaterial({
          vertexColors: hasColors,
          color: opts.colorTint ?? 0xffffff,
          map: opts.map ?? null,
          normalMap: opts.normalMap ?? null,
          normalScale: new THREE.Vector2(opts.normalScale ?? 0.75, opts.normalScale ?? 0.75),
          bumpMap: opts.bumpMap ?? null,
          bumpScale: opts.bumpScale ?? 0.06,
          roughness: opts.roughness ?? 0.85,
          metalness: opts.metalness ?? 0.04,
          emissive: new THREE.Color(opts.emissive ?? 0x000000),
          emissiveIntensity: opts.emissiveIntensity ?? 0,
        });
        mesh.material = mat;
        mesh.castShadow = opts.castShadow ?? false;
        mesh.receiveShadow = true;
        mats.push(mat);
      });

      // Meshes are already upright, centered (X=0, Z=0), bottom flat at y=0, height=1.0
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const rawH = Math.max(size.y, 0.001);
      const normalized = new THREE.Group();
      normalized.add(root);
      root.position.set(-center.x, -box.min.y, -center.z);

      // Shared stone terrace foundation skirt so buildings on slopes never float or sink halfway underground
      let skirtProto: THREE.Mesh | null = null;
      if (opts.foundationSkirt) {
        const skirtH = opts.foundationDepth ?? 0.32;
        const skirtGeo = new THREE.BoxGeometry(size.x * 0.86, skirtH, size.z * 0.86);
        const skirtMat = new THREE.MeshStandardMaterial({
          color: opts.foundationColor ?? 0x5c534a,
          roughness: 0.94,
          metalness: 0.02,
          bumpMap: opts.bumpMap ?? null,
          bumpScale: 0.03,
        });
        skirtProto = new THREE.Mesh(skirtGeo, skirtMat);
        skirtProto.position.set(0, -skirtH * 0.5 + 0.02, 0);
        skirtProto.receiveShadow = true;
      }

      for (const p of placements) {
        const inst = normalized.clone(true);
        if (skirtProto) {
          inst.add(skirtProto.clone());
        }
        const s = p.targetHeight / rawH;
        inst.scale.set(s * (p.scaleX ?? 1), s, s * (p.scaleZ ?? 1));
        inst.rotation.y = p.yaw ?? 0;
        inst.position.set(p.x, p.y - (p.sink ?? 0.08), p.z);
        scene.add(inst);
      }

      for (const fb of fallbackGroups) {
        fb.visible = false;
      }

      opts.onMaterials?.(mats);
      opts.onLoaded?.();
  };

  fetchCachedAssetBuffer(url)
    .then((buf) => {
      loader.parse(buf, '', onParsed, (err) => {
        console.warn('[kathmanduGlbLoader] Failed to parse GLB:', url, err);
        opts.onLoaded?.();
      });
    })
    .catch((err) => {
      console.warn('[kathmanduGlbLoader] Failed to load GLB:', url, err);
      opts.onLoaded?.();
    });
}
