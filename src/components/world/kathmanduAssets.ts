import * as THREE from 'three';
import {
  makeBrickTexturePair,
  makeBuddhaEyesTexture,
  makeKathmanduGroundTexture,
  makeMountainTexturePair,
  makePrayerFlagTexture,
  makeRoofTileTexturePair,
  makeStoneTexturePair,
  makeWindowTexture,
} from './kathmanduTextures';
import { buildHimalayanRange, buildPrayerFlagString } from './kathmanduEnvironment';
import {
  buildKathmanduHouse,
  buildPagodaTemple,
  buildStupa,
  buildSuspensionBridge,
} from './kathmanduArchitecture';

export {
  buildHimalayanRange,
  buildKathmanduHouse,
  buildPagodaTemple,
  buildPrayerFlagString,
  buildStupa,
  buildSuspensionBridge,
  makeKathmanduGroundTexture,
};

export interface KathmanduMaterials {
  brickMat: THREE.MeshStandardMaterial;
  ochreMat: THREE.MeshStandardMaterial;
  creamMat: THREE.MeshStandardMaterial;
  roofTileMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  whitewashMat: THREE.MeshStandardMaterial;
  windowMat: THREE.MeshBasicMaterial;
  flagMat: THREE.MeshBasicMaterial;
  eyeMat: THREE.MeshBasicMaterial;
  peakSnowMat: THREE.MeshStandardMaterial;
  peakMidMat: THREE.MeshStandardMaterial;
  foothillMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  tankMat: THREE.MeshStandardMaterial;
  disposables: { dispose: () => void }[];
  updateNight: (nightFactor: number, sunsetAlpenglow: number, t: number, motion: number) => void;
}

function loadOptionalTexture(
  loader: THREE.TextureLoader,
  url: string,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  disposables: { dispose: () => void }[]
): THREE.Texture | null {
  let disposed = false;
  const tex = loader.load(
    url,
    (loaded) => {
      if (disposed) {
        loaded.dispose();
        return;
      }
      loaded.needsUpdate = true;
    },
    undefined,
    () => {
      // Keep procedural/vertex-colored fallbacks intact if optional asset is absent
    }
  );
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  disposables.push({
    dispose: () => {
      disposed = true;
      tex.dispose();
    },
  });
  return tex;
}

export function createKathmanduMaterials(): KathmanduMaterials {
  const disposables: { dispose: () => void }[] = [];

  const brickPair = makeBrickTexturePair();
  const tilePair = makeRoofTileTexturePair();
  const stonePair = makeStoneTexturePair();
  const foothillPair = makeMountainTexturePair('foothill');
  const flagTex = makePrayerFlagTexture();
  const eyeTex = makeBuddhaEyesTexture();
  const windowTex = makeWindowTexture();

  disposables.push(
    brickPair.map, brickPair.bumpMap,
    tilePair.map, tilePair.bumpMap,
    stonePair.map, stonePair.bumpMap,
    foothillPair.map, foothillPair.bumpMap,
    flagTex, eyeTex, windowTex
  );

  const brickMat = new THREE.MeshStandardMaterial({
    map: brickPair.map,
    bumpMap: brickPair.bumpMap,
    bumpScale: 0.09,
    roughness: 0.89,
  });
  const ochreMat = new THREE.MeshStandardMaterial({
    color: 0xc99457,
    roughness: 0.92,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xd9cbb6,
    roughness: 0.92,
  });
  const roofTileMat = new THREE.MeshStandardMaterial({
    map: tilePair.map,
    bumpMap: tilePair.bumpMap,
    bumpScale: 0.1,
    roughness: 0.84,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x321f15,
    roughness: 0.82,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stonePair.map,
    bumpMap: stonePair.bumpMap,
    bumpScale: 0.11,
    roughness: 0.94,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c553,
    metalness: 0.68,
    roughness: 0.24,
    emissive: new THREE.Color(0x52390b),
    emissiveIntensity: 0.22,
  });
  const whitewashMat = new THREE.MeshStandardMaterial({
    color: 0xf2eee4,
    roughness: 0.92,
    emissive: new THREE.Color(0x1f2b3a),
    emissiveIntensity: 0.05,
  });
  const windowMat = new THREE.MeshBasicMaterial({
    map: windowTex,
    color: 0x4b4038,
  });
  const flagMat = new THREE.MeshBasicMaterial({
    map: flagTex,
    side: THREE.DoubleSide,
    transparent: true,
    alphaTest: 0.1,
  });
  const eyeMat = new THREE.MeshBasicMaterial({
    map: eyeTex,
  });

  // Optional photographic rock normal map for secondary detail without clashing with vertex colors
  const texLoader = new THREE.TextureLoader();
  const mtnNormal = loadOptionalTexture(
    texLoader,
    '/textures/mountain-normal.jpg',
    8,
    3,
    false,
    disposables
  );

  const peakSnowMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: mtnNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.84,
    metalness: 0.03,
    flatShading: true,
    emissive: new THREE.Color(0x283446),
    emissiveIntensity: 0.08,
  });
  const peakMidMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: mtnNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.91,
    metalness: 0.02,
    flatShading: true,
  });
  const foothillMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: foothillPair.map,
    bumpMap: foothillPair.bumpMap,
    bumpScale: 0.08,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x5c646b,
    roughness: 0.5,
    metalness: 0.52,
  });
  const tankMat = new THREE.MeshStandardMaterial({
    color: 0x1c2024,
    roughness: 0.42,
    metalness: 0.18,
  });

  disposables.push(
    brickMat, ochreMat, creamMat, roofTileMat, darkWoodMat, stoneMat,
    goldMat, whitewashMat, windowMat, flagMat, eyeMat,
    peakSnowMat, peakMidMat, foothillMat, steelMat, tankMat
  );

  const winDay = new THREE.Color(0x4b4038);
  const winNight = new THREE.Color(0xffc970);
  const snowDay = new THREE.Color(0x283446);
  const snowAlpen = new THREE.Color(0xff8e6e);
  const snowNight = new THREE.Color(0x4f719c);
  const tmpColor = new THREE.Color();

  const updateNight = (nightFactor: number, sunsetAlpenglow: number, t: number, motion: number) => {
    const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
    const alpen = THREE.MathUtils.clamp(sunsetAlpenglow, 0, 1);

    windowMat.color.copy(winDay).lerp(winNight, Math.min(1, nf * 1.15));
    goldMat.emissiveIntensity = 0.2 + nf * 0.55;
    whitewashMat.emissiveIntensity = 0.04 + nf * 0.22;

    // Keep emissive subtle enough that slope-based snow & ridge facets stay readable
    tmpColor.copy(snowDay).lerp(snowAlpen, alpen).lerp(snowNight, nf * 0.85);
    peakSnowMat.emissive.copy(tmpColor);
    peakSnowMat.emissiveIntensity = 0.06 + alpen * 0.34 + nf * 0.24;

    flagTex.offset.x = Math.sin(t * 0.8) * 0.015 * motion;
  };

  return {
    brickMat, ochreMat, creamMat, roofTileMat, darkWoodMat, stoneMat,
    goldMat, whitewashMat, windowMat, flagMat, eyeMat,
    peakSnowMat, peakMidMat, foothillMat, steelMat, tankMat,
    disposables, updateNight,
  };
}