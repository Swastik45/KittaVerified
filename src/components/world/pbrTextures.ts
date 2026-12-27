import * as THREE from 'three';

/**
 * CC0 photo-scanned PBR texture sets (ambientCG 1K JPG: color + OpenGL normal + roughness)
 * served as static files from /public/textures/pbr/<set>/.
 *
 * Replaces the old runtime-painted canvas patterns: real albedo, normal and roughness maps
 * give brick, roof tile, stone, timber and grass believable light response with zero
 * startup paint cost.
 */
export type PbrSetName = 'brick' | 'rooftile' | 'stone' | 'wood' | 'grass' | 'asphalt' | 'gravel';

export interface PbrSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  dispose: () => void;
}

export interface PbrSetOptions {
  repeatX?: number;
  repeatY?: number;
  anisotropy?: number;
}

const PBR_BASE = '/textures/pbr';
const loader = new THREE.TextureLoader();

export function loadPbrSet(
  name: PbrSetName,
  { repeatX = 1, repeatY = 1, anisotropy = 4 }: PbrSetOptions = {}
): PbrSet {
  const make = (file: string, isColor: boolean): THREE.Texture => {
    const url = `${PBR_BASE}/${name}/${file}`;
    const tex = loader.load(
      url,
      () => {
        tex.needsUpdate = true;
      },
      undefined,
      () => {
        console.warn(`[pbrTextures] Failed to load ${url}`);
      }
    );
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = anisotropy;
    return tex;
  };

  const map = make('color.jpg', true);
  const normalMap = make('normal.jpg', false);
  const roughnessMap = make('roughness.jpg', false);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}
