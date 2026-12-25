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

export function createKathmanduMaterials(): KathmanduMaterials {
  const disposables: { dispose: () => void }[] = [];

  const brickPair = makeBrickTexturePair();
  const tilePair = makeRoofTileTexturePair();
  const stonePair = makeStoneTexturePair();
  const snowPair = makeMountainTexturePair('snow');
  const midPair = makeMountainTexturePair('mid');
  const foothillPair = makeMountainTexturePair('foothill');
  const flagTex = makePrayerFlagTexture();
  const eyeTex = makeBuddhaEyesTexture();
  const windowTex = makeWindowTexture();

  disposables.push(
    brickPair.map, brickPair.bumpMap,
    tilePair.map, tilePair.bumpMap,
    stonePair.map, stonePair.bumpMap,
    snowPair.map, snowPair.bumpMap,
    midPair.map, midPair.bumpMap,
    foothillPair.map, foothillPair.bumpMap,
    flagTex, eyeTex, windowTex
  );

  const brickMat = new THREE.MeshStandardMaterial({
    map: brickPair.map,
    bumpMap: brickPair.bumpMap,
    bumpScale: 0.08,
    roughness: 0.9,
  });
  const ochreMat = new THREE.MeshStandardMaterial({
    color: 0xc99457,
    roughness: 0.93,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xd9cbb6,
    roughness: 0.93,
  });
  const roofTileMat = new THREE.MeshStandardMaterial({
    map: tilePair.map,
    bumpMap: tilePair.bumpMap,
    bumpScale: 0.09,
    roughness: 0.86,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x352218,
    roughness: 0.84,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stonePair.map,
    bumpMap: stonePair.bumpMap,
    bumpScale: 0.1,
    roughness: 0.95,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf2c14e,
    metalness: 0.64,
    roughness: 0.26,
    emissive: new THREE.Color(0x52390b),
    emissiveIntensity: 0.25,
  });
  const whitewashMat = new THREE.MeshStandardMaterial({
    color: 0xf0ece2,
    roughness: 0.94,
    emissive: new THREE.Color(0x1f2b3a),
    emissiveIntensity: 0.06,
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
  // Load real CC0 ambientCG Rock030 photographic rock texture + normal map for mountains
  const texLoader = new THREE.TextureLoader();
  const mtnColor = texLoader.load('/textures/mountain-color.jpg');
  const mtnNormal = texLoader.load('/textures/mountain-normal.jpg');
  mtnColor.colorSpace = THREE.SRGBColorSpace;
  for (const t of [mtnColor, mtnNormal]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 2);
  }
  disposables.push(mtnColor, mtnNormal);

  const peakSnowMat = new THREE.MeshStandardMaterial({
    map: mtnColor,
    normalMap: mtnNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    color: 0xf4f2ee,
    roughness: 0.86,
    emissive: new THREE.Color(0x2c384b),
    emissiveIntensity: 0.14,
  });
  const peakMidMat = new THREE.MeshStandardMaterial({
    map: mtnColor,
    normalMap: mtnNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    color: 0x6f818d,
    roughness: 0.92,
  });
  const foothillMat = new THREE.MeshStandardMaterial({
    map: foothillPair.map,
    normalMap: mtnNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    color: 0x5c7d62,
    roughness: 0.95,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x5c646b,
    roughness: 0.52,
    metalness: 0.48,
  });
  const tankMat = new THREE.MeshStandardMaterial({
    color: 0x1e2226,
    roughness: 0.45,
    metalness: 0.15,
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
    windowMat.color.copy(winDay).lerp(winNight, Math.min(1, nightFactor * 1.15));
    goldMat.emissiveIntensity = 0.22 + nightFactor * 0.58;
    whitewashMat.emissiveIntensity = 0.04 + nightFactor * 0.24;

    tmpColor.copy(snowDay).lerp(snowAlpen, sunsetAlpenglow).lerp(snowNight, nightFactor * 0.9);
    peakSnowMat.emissive.copy(tmpColor);
    peakSnowMat.emissiveIntensity = 0.1 + sunsetAlpenglow * 0.58 + nightFactor * 0.34;

    flagTex.offset.x = Math.sin(t * 0.8) * 0.015 * motion;
  };

  return {
    brickMat, ochreMat, creamMat, roofTileMat, darkWoodMat, stoneMat,
    goldMat, whitewashMat, windowMat, flagMat, eyeMat,
    peakSnowMat, peakMidMat, foothillMat, steelMat, tankMat,
    disposables, updateNight,
  };
}
