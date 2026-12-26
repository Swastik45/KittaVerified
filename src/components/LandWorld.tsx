'use client';

import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import {
  buildHimalayanRange,
  buildKathmanduHouse,
  buildPagodaTemple,
  buildStupa,
  buildSuspensionBridge,
  createKathmanduMaterials,
} from '@/components/world/kathmanduAssets';
import {
  buildChautara,
  buildDharaharaTower,
  buildMiniChaitya,
  buildNepalFieldPlot,
  buildNepalToranaGate,
  buildNewariPati,
  buildPrayerFlagPole,
  createCulturalPropMats,
} from '@/components/world/kathmanduCulturalProps';
import {
  VALLEY_RIVER_OFFSET,
  VALLEY_RIVER_WIDTH,
  VALLEY_ROAD_OFFSET,
  VALLEY_ROAD_WIDTH,
  VALLEY_UP,
  buildCorridorRibbon,
  buildValleyGroundMesh,
  clearTerrainFlatPads,
  createValleyCurve,
  isNearCorridor,
  registerTerrainFlatPad,
  sampleBuildingGroundY,
  sampleCorridor,
  terrainHeight,
} from '@/components/world/valleyTerrain';
import { createValleyEnvironment } from '@/components/world/valleyEnvironment';
import { buildInstancedForest } from '@/components/world/valleyForest';
import { createPlayerController } from '@/components/world/valleyPlayerController';
import { ValleyChunkStreamer } from '@/components/world/valleyChunks';
import { ValleyAudioEngine } from '@/components/world/valleyAudio';
import { buildPlayerScaledStupa } from '@/components/world/valleyStupa';
import {
  buildChiyaStall,
  buildHeritageToranaGate,
  buildManiPrayerWheelWall,
  buildStoneHiti,
} from '@/components/world/valleyProps';
import {
  buildPlayerScaledBridge,
  buildPlayerScaledDharahara,
  buildPlayerScaledHouse,
  buildPlayerScaledPagoda,
  buildPlayerScaledPati,
  type HouseDoorHandle,
} from '@/components/world/valleyLandmarks';
import type {
  BoxCollider,
  BridgeDeck,
  CameraMode,
  ValleyTelemetry,
  ValleyWaypoint,
  ValleyWorldHandle,
  WalkablePlatform,
  WalkableRamp,
  WorldObstacle,
} from '@/components/world/valleyTypes';

type DisposableItem = { dispose: () => void };

export interface LandWorldInitData {
  waypoints: ValleyWaypoint[];
  roadPath: { x: number; z: number }[];
  riverPath: { x: number; z: number }[];
}

interface LandWorldProps {
  active?: boolean;
  worldRef?: MutableRefObject<ValleyWorldHandle | null>;
  onInit?: (data: LandWorldInitData) => void;
  onTelemetry?: (tel: ValleyTelemetry) => void;
  onInspectWaypoint?: (wp: ValleyWaypoint | null) => void;
  onCameraModeChange?: (mode: CameraMode) => void;
}

function makeGlowTexture(
  inner: string,
  outer: string,
  track: <T extends DisposableItem>(x: T) => T
) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.4, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNoiseTexture(
  base: string,
  fleckA: string,
  fleckB: string,
  count: number,
  anisotropy: number,
  track: <T extends DisposableItem>(x: T) => T
) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = 0.05 + Math.random() * 0.14;
    ctx.fillStyle = Math.random() > 0.5 ? fleckA : fleckB;
    ctx.fillRect(
      Math.random() * 256,
      Math.random() * 256,
      1 + Math.random() * 2.5,
      1 + Math.random() * 2.5
    );
  }
  ctx.globalAlpha = 1;
  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function makeRichGrassTexture(
  anisotropy: number,
  track: <T extends DisposableItem>(x: T) => T
) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4c9433';
  ctx.fillRect(0, 0, 512, 512);

  // Organic soft moss & meadow patches
  for (let i = 0; i < 48; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const r = 24 + Math.random() * 52;
    const grad = ctx.createRadialGradient(px, py, 2, px, py, r);
    const col = i % 3 === 0 ? 'rgba(104,174,62,0.22)' : i % 3 === 1 ? 'rgba(46,102,32,0.2)' : 'rgba(116,108,68,0.14)';
    grad.addColorStop(0, col);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blade strokes
  const bladeColors = ['#66b843', '#3b7d26', '#7ac74e', '#2f6a1e', '#88c95a'];
  for (let i = 0; i < 3600; i++) {
    const bx = Math.random() * 512;
    const by = Math.random() * 512;
    const len = 5 + Math.random() * 9;
    const lean = (Math.random() - 0.5) * 4;
    ctx.strokeStyle = bladeColors[i % bladeColors.length];
    ctx.globalAlpha = 0.28 + Math.random() * 0.35;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + lean, by - len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 38);
  tex.anisotropy = anisotropy;
  return tex;
}

function makeNormalFromHeight(
  anisotropy: number,
  track: <T extends DisposableItem>(x: T) => T
) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(256, 256);
  // Smooth organic wave field instead of harsh random pixel static
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2;
      const v = (y / 256) * Math.PI * 2;
      const nx = Math.cos(u * 6) * Math.sin(v * 5) * 18 + Math.cos(u * 13 + v * 9) * 10;
      const ny = Math.sin(u * 5) * Math.cos(v * 6) * 18 + Math.sin(u * 11 - v * 13) * 10;
      const idx = (y * 256 + x) * 4;
      img.data[idx] = Math.max(0, Math.min(255, 128 + nx));
      img.data[idx + 1] = Math.max(0, Math.min(255, 128 + ny));
      img.data[idx + 2] = 242;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = track(new THREE.CanvasTexture(c));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 38);
  tex.anisotropy = anisotropy;
  return tex;
}

function makeRoadTexture(
  anisotropy: number,
  track: <T extends DisposableItem>(x: T) => T
) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3d4147';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#525760' : '#2b2e33';
    ctx.globalAlpha = 0.38 + Math.random() * 0.32;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  ctx.globalAlpha = 1;
  const shTop = ctx.createLinearGradient(0, 0, 0, 32);
  shTop.addColorStop(0, '#4f6b36');
  shTop.addColorStop(0.45, '#7a6c54');
  shTop.addColorStop(1, '#58534a');
  ctx.fillStyle = shTop;
  ctx.fillRect(0, 0, 256, 32);
  const shBot = ctx.createLinearGradient(0, 224, 0, 256);
  shBot.addColorStop(0, '#58534a');
  shBot.addColorStop(0.55, '#7a6c54');
  shBot.addColorStop(1, '#4f6b36');
  ctx.fillStyle = shBot;
  ctx.fillRect(0, 224, 256, 32);
  ctx.fillStyle = 'rgba(242,240,232,0.82)';
  ctx.fillRect(0, 36, 256, 6);
  ctx.fillRect(0, 214, 256, 6);
  ctx.fillStyle = 'rgba(244,200,72,0.92)';
  ctx.fillRect(28, 123, 132, 10);
  const tex = track(new THREE.CanvasTexture(c));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function makeWaterCausticTex(
  bright: boolean,
  anisotropy: number,
  track: <T extends DisposableItem>(x: T) => T
) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  if (!bright) {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#c4f2ff');
    g.addColorStop(0.11, '#31a8dc');
    g.addColorStop(0.5, '#1c86be');
    g.addColorStop(0.89, '#31a8dc');
    g.addColorStop(1, '#c4f2ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  const n = bright ? 40 : 28;
  for (let i = 0; i < n; i++) {
    const y = (i / n) * 256;
    const len = 38 + (i % 5) * 20;
    const x = (i * 53) % 256;
    ctx.strokeStyle = bright ? 'rgba(255,255,255,0.72)' : 'rgba(195,245,255,0.38)';
    ctx.lineWidth = bright ? 2.6 : 4.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y + Math.sin(i * 1.3) * 9, x + len, y);
    ctx.stroke();
  }
  const tex = track(new THREE.CanvasTexture(c));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export default function LandWorld({
  active = true,
  worldRef,
  onInit,
  onTelemetry,
  onInspectWaypoint,
  onCameraModeChange,
}: LandWorldProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const worldRefProp = useRef(worldRef);
  worldRefProp.current = worldRef;
  const onInitRef = useRef(onInit);
  onInitRef.current = onInit;
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;
  const onInspectRef = useRef(onInspectWaypoint);
  onInspectRef.current = onInspectWaypoint;
  const onModeRef = useRef(onCameraModeChange);
  onModeRef.current = onCameraModeChange;

  const todTargetRef = useRef(0.06);
  const autoTimeRef = useRef(true);
  const handleRef = useRef<ValleyWorldHandle | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const emitProgress = (progress: number) => {
      window.dispatchEvent(new CustomEvent('kitta:world-progress', { detail: { progress } }));
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const disposables = new Set<DisposableItem>();
    const track = <T extends DisposableItem>(item: T): T => {
      disposables.add(item);
      return item;
    };

    emitProgress(12);

    // ---------------------------------------------------------------
    // Scene, camera & physically based renderer (ACES + PCFSoft shadows)
    // ---------------------------------------------------------------
    const scene = new THREE.Scene();
    const initW = mount.clientWidth || window.innerWidth;
    const initH = mount.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(60, initW / Math.max(initH, 1), 0.2, 860);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isCoarsePointer,
      powerPreference: isCoarsePointer ? 'default' : 'high-performance',
    });
    const maxAniso = isCoarsePointer ? 1 : Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isCoarsePointer ? 1.0 : 2.0));
    renderer.setSize(initW, initH, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isCoarsePointer;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    mount.appendChild(renderer.domElement);

    const envRig = createValleyEnvironment(scene, renderer, isCoarsePointer, track);
    const chunks = new ValleyChunkStreamer(52, isCoarsePointer ? 175 : 235);
    const addStreamed = (obj: THREE.Object3D, x = obj.position.x, z = obj.position.z) => {
      scene.add(obj);
      chunks.add(obj, x, z);
    };
    emitProgress(26);

    // ---------------------------------------------------------------
    // Huge border-to-border terrain, road & Bagmati river
    // ---------------------------------------------------------------
    // Flatten terrain pads STRICTLY underneath each major asset & roadside structure
    // (keeping rolling natural Kathmandu hills everywhere else!)
    clearTerrainFlatPads();
    const curve = createValleyCurve();
    const registerRoadPad = (tVal: number, side: number, off: number, innerR: number, outerR: number) => {
      const pt = curve.getPointAt(tVal);
      const tan = curve.getTangentAt(tVal);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      registerTerrainFlatPad(pt.x + right.x * off * side, pt.z + right.z * off * side, innerR, outerR);
    };
    // Dharahara Tower (tight pad stops well short of the Bagmati river bank at 13.1m away!)
    registerRoadPad(0.76, -1, 23.5, 7.6, 11.5);
    // Sanctuary Pagoda
    registerTerrainFlatPad(19.5, -172, 7.2, 13.5);
    // Newari Heritage Torana Gate
    registerRoadPad(0.41, 1, 0, 5.5, 10.5);
    // Patis
    registerRoadPad(0.47, 1, 9.2, 4.8, 9.5);
    registerRoadPad(0.65, 1, 9.2, 4.8, 9.5);
    // Stone Hitis
    registerRoadPad(0.34, 1, 7.8, 3.6, 7.5);
    registerRoadPad(0.58, 1, 7.8, 3.6, 7.5);
    // Mani Prayer Wheel Walls
    registerRoadPad(0.69, 1, 6.8, 3.8, 7.8);
    registerRoadPad(0.77, 1, 6.8, 3.8, 7.8);
    // Chiya Stalls
    registerRoadPad(0.27, 1, 8.2, 3.4, 7.2);
    registerRoadPad(0.52, 1, 8.2, 3.4, 7.2);

    const grassTex = makeRichGrassTexture(maxAniso, track);
    const grassNormal = makeNormalFromHeight(maxAniso, track);
    const ground = buildValleyGroundMesh(grassTex, grassNormal, isCoarsePointer, track);
    scene.add(ground);

    const samples = sampleCorridor(curve, 180);
    const worldObstacles: WorldObstacle[] = [];
    const boxColliders: BoxCollider[] = [];
    const bridgeDecks: BridgeDeck[] = [];
    const walkablePlatforms: WalkablePlatform[] = [];
    const walkableRamps: WalkableRamp[] = [];
    const houseDoors: HouseDoorHandle[] = [];
    const registerObstacle = (x: number, z: number, r: number) => {
      worldObstacles.push({ x, z, r });
    };
    const registerBox = (x: number, z: number, halfW: number, halfD: number, rotY = 0) => {
      boxColliders.push({ x, z, halfW, halfD, rotY });
    };

    // Spatial placement registry guarantees zero asset-on-asset overlap
    const placedSpots: { x: number; z: number; r: number }[] = [];
    const canPlaceSpot = (x: number, z: number, r: number): boolean => {
      for (let i = 0; i < placedSpots.length; i++) {
        const s = placedSpots[i];
        if (Math.hypot(s.x - x, s.z - z) < s.r + r) return false;
      }
      return true;
    };
    const reserveSpot = (x: number, z: number, r: number) => {
      placedSpots.push({ x, z, r });
    };

    const roadTex = makeRoadTexture(maxAniso, track);
    const roadMat = track(
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88, metalness: 0.04 })
    );
    scene.add(
      buildCorridorRibbon(curve, VALLEY_ROAD_OFFSET, VALLEY_ROAD_WIDTH, 0.16, roadMat, track, 78)
    );

    const bankTex = makeNoiseTexture('#7e7869', '#9a927f', '#5f5b4f', 700, maxAniso, track);
    const bankMat = track(new THREE.MeshStandardMaterial({ map: bankTex, roughness: 0.96 }));
    scene.add(
      buildCorridorRibbon(
        curve,
        VALLEY_RIVER_OFFSET,
        VALLEY_RIVER_WIDTH + 2.0,
        0.04,
        bankMat,
        track,
        78
      )
    );

    const riverFlowTex = makeWaterCausticTex(false, maxAniso, track);
    const riverFoamTex = makeWaterCausticTex(true, maxAniso, track);
    const riverMat = track(
      new THREE.MeshStandardMaterial({
        map: riverFlowTex,
        emissive: new THREE.Color('#288ab8'),
        emissiveIntensity: 0.28,
        roughness: 0.18,
        metalness: 0.35,
      })
    );
    const riverShimmerMat = track(
      new THREE.MeshBasicMaterial({
        map: riverFoamTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    scene.add(
      buildCorridorRibbon(curve, VALLEY_RIVER_OFFSET, VALLEY_RIVER_WIDTH, 0.24, riverMat, track, 78)
    );
    scene.add(
      buildCorridorRibbon(
        curve,
        VALLEY_RIVER_OFFSET,
        VALLEY_RIVER_WIDTH * 0.92,
        0.28,
        riverShimmerMat,
        track,
        78
      )
    );
    emitProgress(44);

    // ---------------------------------------------------------------
    // Himalayan range & heritage materials
    // ---------------------------------------------------------------
    const ktmMats = createKathmanduMaterials();
    const culturalMats = createCulturalPropMats(ktmMats);
    const landmarkMats = {
      brickMat: ktmMats.brickMat,
      whitewashMat: ktmMats.whitewashMat,
      roofTileMat: ktmMats.roofTileMat,
      darkWoodMat: ktmMats.darkWoodMat,
      stoneMat: ktmMats.stoneMat,
      goldMat: ktmMats.goldMat,
      steelMat: ktmMats.steelMat,
      flagMats: culturalMats.flagMats,
    };

    // Push decorative alpine mountain walls cleanly behind the playable foothill border
    // so players climb solid terrain slopes instead of ever walking inside hollow peak meshes.
    const himalayas = buildHimalayanRange(
      {
        peakSnowMat: ktmMats.peakSnowMat,
        peakMidMat: ktmMats.peakMidMat,
        foothillMat: ktmMats.foothillMat,
        disposables: ktmMats.disposables,
      },
      { zBase: -295, width: 560, heightScale: 1.12 }
    );
    scene.add(himalayas);

    // Southern foothill ridge backdrop cleanly beyond the southern playable border
    const southRidge = buildHimalayanRange(
      {
        peakSnowMat: ktmMats.peakMidMat,
        peakMidMat: ktmMats.foothillMat,
        foothillMat: ktmMats.foothillMat,
        disposables: ktmMats.disposables,
      },
      { zBase: -280, width: 520, heightScale: 0.7 }
    );
    southRidge.rotation.y = Math.PI;
    scene.add(southRidge);

    // Night lantern sprites
    const lanternCoreTex = makeGlowTexture('rgba(255,244,204,1)', 'rgba(255,190,82,0.55)', track);
    const lanternHaloTex = makeGlowTexture('rgba(255,198,108,0.55)', 'rgba(255,136,42,0.18)', track);
    const nightLanterns: {
      coreMat: THREE.SpriteMaterial;
      haloMat: THREE.SpriteMaterial;
      halo: THREE.Sprite;
      core: THREE.Sprite;
      baseScale: number;
      phase: number;
    }[] = [];
    const addNightLantern = (x: number, y: number, z: number, scale: number, phase: number) => {
      const coreMat = track(
        new THREE.SpriteMaterial({
          map: lanternCoreTex,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          opacity: 0,
        })
      );
      const haloMat = track(
        new THREE.SpriteMaterial({
          map: lanternHaloTex,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          opacity: 0,
        })
      );
      const halo = new THREE.Sprite(haloMat);
      const core = new THREE.Sprite(coreMat);
      halo.position.set(x, y, z);
      core.position.set(x, y, z);
      addStreamed(halo, x, z);
      addStreamed(core, x, z);
      nightLanterns.push({ coreMat, haloMat, halo, core, baseScale: scale, phase });
    };

    emitProgress(60);

    // ---------------------------------------------------------------
    // Waypoints & full border-to-border heritage village
    // ---------------------------------------------------------------
    const waypoints: ValleyWaypoint[] = [];
    const addWaypoint = (
      id: string,
      label: string,
      kicker: string,
      description: string,
      x: number,
      z: number,
      spawnX: number,
      spawnZ: number,
      accent = '#f3cb68'
    ) => {
      waypoints.push({
        id,
        label,
        kicker,
        description,
        x,
        z,
        spawnX,
        spawnZ,
        lookX: x,
        lookZ: z,
        accent,
      });
    };

    // Rebuilt wide player-scaled Suspension Bridges spanning Bagmati river bank-to-bank
    for (const bt of [0.16, 0.44, 0.68]) {
      const pt = curve.getPointAt(bt);
      const tan = curve.getTangentAt(bt);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      const bx = pt.x + right.x * VALLEY_RIVER_OFFSET;
      const bz = pt.z + right.z * VALLEY_RIVER_OFFSET;
      const bridgeSpan = VALLEY_RIVER_WIDTH + 3.6;
      const bridgeRotY = Math.atan2(-right.z, right.x);
      const bankA = terrainHeight(bx - right.x * bridgeSpan * 0.5, bz - right.z * bridgeSpan * 0.5);
      const bankB = terrainHeight(bx + right.x * bridgeSpan * 0.5, bz + right.z * bridgeSpan * 0.5);
      const bridgeBaseY = Math.max(bankA, bankB, terrainHeight(bx, bz)) - 0.1;
      const built = buildPlayerScaledBridge(bx, bridgeBaseY, bz, bridgeRotY, bridgeSpan, landmarkMats, track);
      addStreamed(built.group, bx, bz);
      bridgeDecks.push(...built.bridgeDecks);
      addWaypoint(
        bt < 0.25 ? 'south-bridge' : bt < 0.55 ? 'jholunge' : 'bagmati-bridge',
        bt < 0.25
          ? 'Southern Crossing'
          : bt < 0.55
            ? 'Jholunge Pul Bridge'
            : 'Bagmati Suspension',
        'RIVER CROSSING',
        'A traditional suspension footbridge arching across the flowing Bagmati river corridor.',
        bx,
        bz,
        // Spawn on the riverside road edge facing west across the bridge so 3rd-person
        // camera sits cleanly on the road with zero signboard clipping.
        pt.x - right.x * 2.2,
        pt.z - right.z * 2.2,
        '#67e8f9'
      );
    }

    // Helper: solid stone foundation skirt underneath hillside buildings so NO corner ever floats
    const addFoundationSkirt = (parent: THREE.Object3D, w: number, d: number, depth = 2.2) => {
      const geo = track(new THREE.BoxGeometry(w, depth, d));
      const skirt = new THREE.Mesh(geo, ktmMats.stoneMat);
      skirt.position.set(0, -depth * 0.5 + 0.08, 0);
      skirt.receiveShadow = true;
      parent.add(skirt);
    };

    // ---------------------------------------------------------------
    // Layer 1: Reserve major anchor monuments FIRST (zero overlap!)
    // ---------------------------------------------------------------
    reserveSpot(0, -176, 16.5); // Swayambhunath Stupa plateau
    const dhPtPre = curve.getPointAt(0.76);
    const dhTanPre = curve.getTangentAt(0.76);
    const dhRightPre = new THREE.Vector3().crossVectors(dhTanPre, VALLEY_UP).normalize();
    const dhXPre = dhPtPre.x - dhRightPre.x * 23.5;
    const dhZPre = dhPtPre.z - dhRightPre.z * 23.5;
    reserveSpot(dhXPre, dhZPre, 9.5); // Dharahara Tower clear plaza
    reserveSpot(19.5, -172, 7.5); // Sanctuary Pagoda

    // Traditional Newari houses spaced cleanly along both sides (never overlap Dharahara/temples/patis/river)
    [
      { t: 0.1, side: 1, off: 14.5, v: 0, s: 1.15 },
      { t: 0.14, side: -1, off: 22.0, v: 1, s: 1.18 },
      { t: 0.17, side: 1, off: 15.8, v: 2, s: 1.14 },
      { t: 0.275, side: 1, off: 16.0, v: 0, s: 1.2 },
      { t: 0.315, side: 1, off: 16.5, v: 1, s: 1.18 },
      { t: 0.415, side: 1, off: 17.5, v: 2, s: 1.15 },
      { t: 0.485, side: 1, off: 18.5, v: 0, s: 1.14 },
      { t: 0.56, side: -1, off: 22.0, v: 1, s: 1.2 },
      { t: 0.61, side: 1, off: 18.0, v: 2, s: 1.22 },
      { t: 0.695, side: 1, off: 18.2, v: 0, s: 1.14 },
      { t: 0.89, side: 1, off: 15.8, v: 2, s: 1.16 },
      { t: 0.92, side: -1, off: 22.5, v: 0, s: 1.14 },
    ].forEach((hp, i) => {
      const pt = curve.getPointAt(hp.t);
      const tan = curve.getTangentAt(hp.t);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      const hx = pt.x + right.x * hp.off * hp.side;
      const hz = pt.z + right.z * hp.off * hp.side;
      if (isNearCorridor(samples, hx, hz, VALLEY_RIVER_OFFSET, VALLEY_RIVER_WIDTH * 0.95)) return;
      if (!canPlaceSpot(hx, hz, 4.6 * hp.s)) return;
      reserveSpot(hx, hz, 4.6 * hp.s);
      const houseRotY = Math.atan2(-right.x * hp.side, -right.z * hp.side);
      const hy = sampleBuildingGroundY(hx, hz, 3.1 * hp.s, 2.4 * hp.s);
      const built = buildPlayerScaledHouse(hx, hy, hz, houseRotY, landmarkMats, track, hp.s * 0.96);
      addStreamed(built.group, hx, hz);
      boxColliders.push(...built.boxes);
      walkablePlatforms.push(...built.platforms);
      walkableRamps.push(...built.ramps);
      if (built.doors) houseDoors.push(...built.doors);
      addNightLantern(hx, hy + 2.4, hz, 4.0, 2 + i * 1.4);
    });

    // Pagoda temples rebuilt with working stairs, open sanctum doorway & golden Murti inside
    [
      { t: 0.22, side: 1, off: 13.0, label: 'South Valley Temple', id: 'south-pagoda' },
      { t: 0.37, side: 1, off: 12.6, label: 'Newari Pagoda', id: 'newari-pagoda' },
      { t: 0.525, side: 1, off: 12.8, label: 'Mid-Valley Pagoda', id: 'mid-pagoda' },
    ].forEach((tp, idx) => {
      const pt = curve.getPointAt(tp.t);
      const tan = curve.getTangentAt(tp.t);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      const tx = pt.x + right.x * tp.off * tp.side;
      const tz = pt.z + right.z * tp.off * tp.side;
      if (!canPlaceSpot(tx, tz, 6.2)) return;
      reserveSpot(tx, tz, 6.2);
      const ty = terrainHeight(tx, tz) - 0.1;
      const pagRotY = Math.atan2(-right.x * tp.side, -right.z * tp.side);
      const pagBuilt = buildPlayerScaledPagoda(tx, ty, tz, pagRotY, landmarkMats, track, 1.0);
      addStreamed(pagBuilt.group, tx, tz);
      boxColliders.push(...pagBuilt.boxes);
      walkablePlatforms.push(...pagBuilt.platforms);
      walkableRamps.push(...pagBuilt.ramps);
      addNightLantern(tx, ty + 3.2, tz, 4.6, 8 + idx * 2.5);
      addWaypoint(
        tp.id,
        tp.label,
        'HERITAGE TEMPLE',
        'Climb the stone steps and enter the open sanctum doorway to view the golden Murti and diya lamps.',
        tx,
        tz,
        pt.x,
        pt.z,
        '#fcd34d'
      );
    });

    // Swayambhunath Stupa — single-source-of-truth player-scaled rebuild
    // Every visual tier, step & dome shares the exact same numbers as its physics!
    const stupaZ = -176;
    const stupaY = terrainHeight(0, stupaZ);
    const stupaBuilt = buildPlayerScaledStupa(
      0,
      stupaY,
      stupaZ,
      {
        stoneMat: ktmMats.stoneMat,
        whitewashMat: ktmMats.whitewashMat,
        goldMat: ktmMats.goldMat,
        eyeMat: ktmMats.eyeMat,
      },
      track
    );
    scene.add(stupaBuilt.group);
    walkablePlatforms.push(...stupaBuilt.platforms);
    walkableRamps.push(...stupaBuilt.ramps);
    registerObstacle(0, stupaZ, stupaBuilt.domeRadius + 0.15);

    addNightLantern(0, stupaY + 14.2, stupaZ, 3.8, 42);
    addWaypoint(
      'swayambhunath',
      'Swayambhunath Stupa',
      'SANCTUARY SUMMIT',
      'Climb all 3 grand stone staircases from the ground right up onto the wide dome promenade overlooking Kathmandu Valley.',
      0,
      stupaZ,
      0,
      -156,
      '#ffe8a3'
    );

    // Sanctuary Pagoda with open Murti sanctum (clear of Swayambhunath plateau reserve)
    const endPagY = terrainHeight(19.5, -172) - 0.1;
    const endPagBuilt = buildPlayerScaledPagoda(19.5, endPagY, -172, -0.32, landmarkMats, track, 0.96);
    addStreamed(endPagBuilt.group, 19.5, -172);
    boxColliders.push(...endPagBuilt.boxes);
    walkablePlatforms.push(...endPagBuilt.platforms);
    walkableRamps.push(...endPagBuilt.ramps);

    // Seat Dharahara at the HIGHEST terrain point around its 6.6m perimeter so zero grass ever
    // covers the circular stone plinth or gold collar (the 3.8m foundation anchors the downhill side!)
    const dhPt = dhPtPre;
    const dhX = dhXPre;
    const dhZ = dhZPre;
    let dhMaxGround = terrainHeight(dhX, dhZ);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      dhMaxGround = Math.max(dhMaxGround, terrainHeight(dhX + Math.sin(a) * 6.6, dhZ + Math.cos(a) * 6.6));
    }
    const dhY = dhMaxGround + 0.08;
    const dhBuilt = buildPlayerScaledDharahara(dhX, dhY, dhZ, landmarkMats, track);
    scene.add(dhBuilt.group);
    boxColliders.push(...dhBuilt.boxes);
    walkablePlatforms.push(...dhBuilt.platforms);
    walkableRamps.push(...dhBuilt.ramps);
    // Register Dharahara's solid central stone core column so you naturally spiral up/down around it
    registerObstacle(dhX, dhZ, 0.98);
    addNightLantern(dhX, dhBuilt.balconyY + 3.2, dhZ, 3.2, 14.5);
    addWaypoint(
      'dharahara',
      'Dharahara Tower',
      'VALLEY LANDMARK',
      'Walk through the open south doorway and climb the real spiral stone staircase up to the 360° balcony.',
      dhX,
      dhZ,
      dhX,
      dhZ + 11.0,
      '#fbbf24'
    );
    addWaypoint(
      'dharahara-balcony',
      'Dharahara Balcony View',
      'SKYLINE OVERLOOK',
      'Stand atop Dharahara’s 360° viewing deck overlooking Swayambhunath Stupa and the Himalayas. Walk to the south hatch to descend!',
      dhX,
      dhZ - 4.0,
      dhX,
      dhZ - 4.0,
      '#fde047'
    );

    // Authentic Kathmandu Valley streetlife & heritage props (zero overlap via reserveSpot)
    // 1) Ornate Newari Torana Archway spanning the valley road approaching Dharahara
    {
      const gPt = curve.getPointAt(0.41);
      const gTan = curve.getTangentAt(0.41);
      const gRot = Math.atan2(gTan.x, gTan.z);
      const gate = buildHeritageToranaGate(gPt.x, terrainHeight(gPt.x, gPt.z), gPt.z, gRot, landmarkMats, track);
      addStreamed(gate.group, gPt.x, gPt.z);
      boxColliders.push(...gate.boxes);
    }
    // 2) Traditional Dhunge Dhara (Stone Hiti water spout) on the roadside
    for (const ht of [0.34, 0.58]) {
      const pt = curve.getPointAt(ht);
      const tan = curve.getTangentAt(ht);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      const hx = pt.x + right.x * 7.8;
      const hz = pt.z + right.z * 7.8;
      if (canPlaceSpot(hx, hz, 3.2)) {
        reserveSpot(hx, hz, 3.2);
        const hRot = Math.atan2(-right.x, -right.z);
        const hiti = buildStoneHiti(hx, terrainHeight(hx, hz) - 0.05, hz, hRot, landmarkMats, track);
        addStreamed(hiti.group, hx, hz);
        boxColliders.push(...hiti.boxes);
      }
    }
    // 3) Sacred Buddhist Mani Prayer Wheel Walls leading toward Swayambhunath
    for (const mt of [0.69, 0.77]) {
      const pt = curve.getPointAt(mt);
      const tan = curve.getTangentAt(mt);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      const mx = pt.x + right.x * 6.8;
      const mz = pt.z + right.z * 6.8;
      if (canPlaceSpot(mx, mz, 3.4)) {
        reserveSpot(mx, mz, 3.4);
        const mRot = Math.atan2(-right.x, -right.z);
        const mani = buildManiPrayerWheelWall(mx, terrainHeight(mx, mz) - 0.05, mz, mRot, landmarkMats, track);
        addStreamed(mani.group, mx, mz);
        boxColliders.push(...mani.boxes);
      }
    }
    // 4) Roadside Nepali Chiya Pasal (Tea Stalls)
    for (const ct of [0.27, 0.52]) {
      const pt = curve.getPointAt(ct);
      const tan = curve.getTangentAt(ct);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      const cx = pt.x + right.x * 8.2;
      const cz = pt.z + right.z * 8.2;
      if (canPlaceSpot(cx, cz, 3.0)) {
        reserveSpot(cx, cz, 3.0);
        const cRot = Math.atan2(-right.x, -right.z);
        const stall = buildChiyaStall(cx, terrainHeight(cx, cz) - 0.05, cz, cRot, landmarkMats, track);
        addStreamed(stall.group, cx, cz);
        boxColliders.push(...stall.boxes);
      }
    }

    // Patis & Chautaras
    for (const ps of [
      { t: 0.47, side: 1, off: 9.2, id: 'newari-pati', label: 'Newari Pati' },
      { t: 0.65, side: 1, off: 9.2, id: 'hillside-pati', label: 'Hillside Pati' },
    ]) {
      const pt = curve.getPointAt(ps.t);
      const tan = curve.getTangentAt(ps.t);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      const px = pt.x + right.x * ps.off * ps.side;
      const pz = pt.z + right.z * ps.off * ps.side;
      if (!canPlaceSpot(px, pz, 4.4)) continue;
      reserveSpot(px, pz, 4.4);
      const patiRotY = Math.atan2(-right.x * ps.side, -right.z * ps.side);
      const py = sampleBuildingGroundY(px, pz, 3.2, 2.2);
      const patiBuilt = buildPlayerScaledPati(px, py, pz, patiRotY, landmarkMats, track);
      addStreamed(patiBuilt.group, px, pz);
      boxColliders.push(...patiBuilt.boxes);
      walkablePlatforms.push(...patiBuilt.platforms);
      walkableRamps.push(...patiBuilt.ramps);
      addWaypoint(
        ps.id,
        ps.label,
        'REST PAVILION',
        'Traditional brick-and-timber community rest house along the heritage trail.',
        px,
        pz,
        pt.x,
        pt.z,
        '#6ee7b7'
      );
    }

    const peepalMat = track(
      new THREE.MeshStandardMaterial({ color: 0x3f7d32, roughness: 0.92, flatShading: true })
    );
    const mustardMat = track(new THREE.MeshStandardMaterial({ color: 0xe2bc32, roughness: 0.9 }));
    const paddyMat = track(new THREE.MeshStandardMaterial({ color: 0x5fb03a, roughness: 0.9 }));
    const bundMat = track(new THREE.MeshStandardMaterial({ color: 0x6e5d44, roughness: 0.96 }));

    for (const cs of [
      { t: 0.15, side: 1, off: 10.2 },
      { t: 0.42, side: 1, off: 9.8 },
      { t: 0.59, side: -1, off: 20.4, wp: true },
      { t: 0.72, side: 1, off: 10.4 },
    ]) {
      const pt = curve.getPointAt(cs.t);
      const tan = curve.getTangentAt(cs.t);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      const cx = pt.x + right.x * cs.off * cs.side;
      const cz = pt.z + right.z * cs.off * cs.side;
      if (!canPlaceSpot(cx, cz, 4.2)) continue;
      reserveSpot(cx, cz, 4.2);
      const chRotY = Math.atan2(tan.x, tan.z);
      const cy = sampleBuildingGroundY(cx, cz, 2.8, 2.8);
      const chautara = buildChautara(culturalMats, peepalMat);
      addFoundationSkirt(chautara, 5.2, 5.2, 2.0);
      chautara.position.set(cx, cy, cz);
      chautara.rotation.y = chRotY;
      addStreamed(chautara, cx, cz);
      registerBox(cx, cz, 3.15, 3.15, chRotY);
      if (cs.wp) {
        addWaypoint(
          'chautara',
          'Village Chautara',
          'GATHERING SHADE',
          'Stone resting platform beneath a sacred peepal tree along the mid-valley path.',
          cx,
          cz,
          pt.x,
          pt.z,
          '#86efac'
        );
      }
    }

    // Mustard & paddy terraces from south to north
    for (const pd of [
      { t: 0.12, side: 1, off: 18.0, w: 11.0, d: 8.0, golden: true },
      { t: 0.25, side: -1, off: 23.0, w: 10.5, d: 7.4, golden: false },
      { t: 0.45, side: 1, off: 16.5, w: 9.8, d: 7.2, golden: true },
      { t: 0.54, side: -1, off: 24.0, w: 10.5, d: 7.4, golden: true },
      { t: 0.62, side: 1, off: 16.2, w: 10.5, d: 7.6, golden: true },
      { t: 0.71, side: -1, off: 23.8, w: 10.0, d: 7.0, golden: false },
      { t: 0.9, side: 1, off: 20.0, w: 10.0, d: 7.2, golden: false },
    ]) {
      const pt = curve.getPointAt(pd.t);
      const tan = curve.getTangentAt(pd.t);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      const px = pt.x + right.x * pd.off * pd.side;
      const pz = pt.z + right.z * pd.off * pd.side;
      if (isNearCorridor(samples, px, pz, VALLEY_RIVER_OFFSET, VALLEY_RIVER_WIDTH * 1.15)) continue;
      if (isNearCorridor(samples, px, pz, VALLEY_ROAD_OFFSET, VALLEY_ROAD_WIDTH * 1.35)) continue;
      if (!canPlaceSpot(px, pz, Math.max(pd.w, pd.d) * 0.58)) continue;
      reserveSpot(px, pz, Math.max(pd.w, pd.d) * 0.58);
      const plot = buildNepalFieldPlot(
        pd.w,
        pd.d,
        pd.golden ? mustardMat : paddyMat,
        bundMat,
        culturalMats.disposables
      );
      plot.position.set(px, terrainHeight(px, pz) + 0.04, pz);
      plot.rotation.y = Math.atan2(tan.x, tan.z);
      addStreamed(plot, px, pz);
    }

    // Ceremonial Torana gates at South Trailhead Border, Sanctuary Approach, and North Pass
    for (const gateT of [0.08, 0.79, 0.95]) {
      const gpt = curve.getPointAt(gateT);
      const gtan = curve.getTangentAt(gateT);
      const gright = new THREE.Vector3().crossVectors(gtan, VALLEY_UP).normalize();
      const gy = terrainHeight(gpt.x, gpt.z);
      const gate = buildNepalToranaGate(culturalMats, VALLEY_ROAD_WIDTH);
      gate.position.set(gpt.x, gy - 0.1, gpt.z);
      gate.rotation.y = Math.atan2(gtan.x, gtan.z);
      addStreamed(gate, gpt.x, gpt.z);
      const pSpan = VALLEY_ROAD_WIDTH * 0.5 + 1.15;
      registerObstacle(gpt.x - gright.x * pSpan, gpt.z - gright.z * pSpan, 0.95);
      registerObstacle(gpt.x + gright.x * pSpan, gpt.z + gright.z * pSpan, 0.95);
      addNightLantern(gpt.x - gright.x * pSpan * 0.72, gy + 5.05, gpt.z - gright.z * pSpan * 0.72, 2.2, 61 + gateT * 10);
      addNightLantern(gpt.x + gright.x * pSpan * 0.72, gy + 5.05, gpt.z + gright.z * pSpan * 0.72, 2.2, 62 + gateT * 10);
    }

    // Prayer flags & Chaityas around the stupa sanctuary
    for (const [fx, fz] of [
      [-8.0, -171],
      [8.0, -171],
      [-10.5, -181],
      [10.5, -181],
    ]) {
      const pole = buildPrayerFlagPole(culturalMats, 7.6);
      pole.position.set(fx, terrainHeight(fx, fz) - 0.1, fz);
      pole.rotation.y = fx < 0 ? 0.3 : -0.3;
      addStreamed(pole, fx, fz);
      registerObstacle(fx, fz, 1.1);
    }

    for (const ct of [0.77, 0.81, 0.85]) {
      const pt = curve.getPointAt(ct);
      const tan = curve.getTangentAt(ct);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      for (const side of [-1, 1]) {
        const cx = pt.x + right.x * 4.8 * side;
        const cz = pt.z + right.z * 4.8 * side;
        if (isNearCorridor(samples, cx, cz, VALLEY_RIVER_OFFSET, VALLEY_RIVER_WIDTH * 0.8)) continue;
        const ch = buildMiniChaitya(culturalMats, 1.0);
        ch.position.set(cx, terrainHeight(cx, cz) - 0.08, cz);
        addStreamed(ch, cx, cz);
        registerObstacle(cx, cz, 1.25);
      }
    }

    // Roadside diya lamp posts strictly on LEFT (riverside) shoulder from border to border
    const lampPostGeo = track(new THREE.CylinderGeometry(0.06, 0.09, 2.9, 6));
    const lampBaseGeo = track(new THREE.BoxGeometry(0.32, 0.34, 0.32));
    const lampCapGeo = track(new THREE.ConeGeometry(0.24, 0.28, 6));
    for (let lt = 0.06; lt <= 0.94; lt += 0.065) {
      const lpt = curve.getPointAt(lt);
      const ltan = curve.getTangentAt(lt);
      const lright = new THREE.Vector3().crossVectors(ltan, VALLEY_UP).normalize();
      const lx = lpt.x - lright.x * (VALLEY_ROAD_WIDTH * 0.5 + 1.05);
      const lz = lpt.z - lright.z * (VALLEY_ROAD_WIDTH * 0.5 + 1.05);
      if (isNearCorridor(samples, lx, lz, VALLEY_RIVER_OFFSET, VALLEY_RIVER_WIDTH * 0.58)) continue;
      const ly = terrainHeight(lx, lz);
      const lGrp = new THREE.Group();
      const lBase = new THREE.Mesh(lampBaseGeo, ktmMats.stoneMat);
      lBase.position.y = 0.12;
      const lPole = new THREE.Mesh(lampPostGeo, ktmMats.darkWoodMat);
      lPole.position.y = 1.55;
      const lCap = new THREE.Mesh(lampCapGeo, ktmMats.goldMat);
      lCap.position.y = 3.06;
      lGrp.add(lBase, lPole, lCap);
      lGrp.position.set(lx, ly - 0.06, lz);
      addStreamed(lGrp, lx, lz);
      registerObstacle(lx, lz, 0.55);
      addNightLantern(lx, ly + 2.86, lz, 1.55, 80 + lt * 12);
    }

    // Unobstructed right-shoulder landmark signboards
    const addLandmarkPlaque = (
      label: string,
      x: number,
      z: number,
      faceX: number,
      faceZ: number,
      scale = 1.0
    ) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 112;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#06180f';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = '#f0ca69';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 37px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, c.width / 2, c.height / 2 + 1);
      const tex = track(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      const faceMat = track(
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false })
      );
      const boardGeo = track(new THREE.BoxGeometry(3.8 * scale, 0.84 * scale, 0.1 * scale));
      const postGeo = track(new THREE.CylinderGeometry(0.06 * scale, 0.075 * scale, 2.0 * scale, 8));
      const grp = new THREE.Group();
      const post = new THREE.Mesh(postGeo, ktmMats.darkWoodMat);
      post.position.y = 1.0 * scale;
      grp.add(post);
      const plate = new THREE.Mesh(boardGeo, faceMat);
      plate.position.y = 2.05 * scale;
      grp.add(plate);
      const sy = terrainHeight(x, z);
      grp.position.set(x, sy - 0.12, z);
      grp.lookAt(faceX, sy + 2.05 * scale, faceZ);
      addStreamed(grp, x, z);
      registerObstacle(x, z, 0.8);
    };

    for (const pd of [
      { t: 0.16, off: 5.0, label: 'Southern Crossing' },
      { t: 0.22, off: 5.0, label: 'South Valley Temple' },
      { t: 0.36, off: 4.9, label: 'Newari Pagoda' },
      { t: 0.44, off: 4.9, label: 'Jholunge Pul Bridge' },
      { t: 0.47, off: 4.9, label: 'Newari Pati' },
      { t: 0.51, off: 4.9, label: 'Mid-Valley Pagoda' },
      { t: 0.59, off: 4.9, label: 'Village Chautara' },
      { t: 0.65, off: 4.9, label: 'Hillside Pati' },
      { t: 0.68, off: 4.9, label: 'Bagmati Suspension' },
      { t: 0.76, off: 5.0, label: 'Dharahara Tower' },
      { t: 0.83, off: 5.1, label: 'Swayambhunath Stupa', scale: 1.06 },
    ]) {
      const pt = curve.getPointAt(pd.t);
      const tan = curve.getTangentAt(pd.t);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      const px = pt.x + right.x * pd.off;
      const pz = pt.z + right.z * pd.off;
      const facePt = curve.getPointAt(Math.max(0, pd.t - 0.05));
      addLandmarkPlaque(pd.label, px, pz, facePt.x, facePt.z, pd.scale ?? 0.94);
    }

    // ---------------------------------------------------------------
    // Interactive Collectible Heritage Tokens (12 glowing prayer rings)
    // ---------------------------------------------------------------
    const tokenGeo = track(new THREE.TorusGeometry(0.45, 0.11, 10, 20));
    const tokenMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffdf7a,
        emissive: 0xf5b82e,
        emissiveIntensity: 1.1,
        metalness: 0.7,
        roughness: 0.2,
      })
    );
    const tokens: { mesh: THREE.Mesh; x: number; z: number; baseY: number; collected: boolean; phase: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const t = 0.09 + (i / 11) * 0.8;
      const pt = curve.getPointAt(t);
      const sideOff = i % 3 === 0 ? 0 : i % 3 === 1 ? 4.2 : -4.2;
      const tan = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tan, VALLEY_UP).normalize();
      const tx = pt.x + right.x * sideOff;
      const tz = pt.z + right.z * sideOff;
      const baseY = terrainHeight(tx, tz) + 1.55;
      const mesh = new THREE.Mesh(tokenGeo, tokenMat);
      mesh.position.set(tx, baseY, tz);
      scene.add(mesh);
      tokens.push({ mesh, x: tx, z: tz, baseY, collected: false, phase: i * 0.8 });
    }
    let tokensCollected = 0;

    // Floating beacon diamonds above interactive waypoints
    const beaconGeo = track(new THREE.OctahedronGeometry(0.44, 0));
    const beacons: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
    waypoints.forEach((wp, i) => {
      const bMat = track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(wp.accent),
          emissive: new THREE.Color(wp.accent),
          emissiveIntensity: 0.85,
          roughness: 0.25,
          metalness: 0.4,
        })
      );
      const mesh = new THREE.Mesh(beaconGeo, bMat);
      const baseY = terrainHeight(wp.x, wp.z) + (wp.id === 'swayambhunath' ? 16.5 : 8.2);
      mesh.position.set(wp.x, baseY, wp.z);
      scene.add(mesh);
      beacons.push({ mesh, baseY, phase: i * 1.1 });
    });

    // Soaring Himalayan birds
    const birdGeo = track(new THREE.PlaneGeometry(1.1, 0.34));
    const birdMat = track(
      new THREE.MeshBasicMaterial({ color: 0x1b2026, side: THREE.DoubleSide })
    );
    const birds: {
      group: THREE.Group;
      wl: THREE.Mesh;
      wr: THREE.Mesh;
      cx: number;
      cz: number;
      rx: number;
      rz: number;
      y: number;
      speed: number;
      phase: number;
    }[] = [];
    for (let i = 0; i < (isCoarsePointer ? 6 : 12); i++) {
      const g = new THREE.Group();
      const wl = new THREE.Mesh(birdGeo, birdMat);
      wl.position.x = -0.5;
      const wr = new THREE.Mesh(birdGeo, birdMat);
      wr.position.x = 0.5;
      g.add(wl, wr);
      scene.add(g);
      birds.push({
        group: g,
        wl,
        wr,
        cx: ((i % 3) - 1) * 32,
        cz: -140 + i * 24,
        rx: 18 + (i % 4) * 6,
        rz: 16 + (i % 3) * 8,
        y: 26 + (i % 4) * 6,
        speed: 0.22 + (i % 3) * 0.08,
        phase: i * 1.3,
      });
    }

    emitProgress(78);

    // GPU-instanced Himalayan forest across the huge basin (respects every reserved building spot!)
    buildInstancedForest(scene, curve, samples, worldObstacles, placedSpots, isCoarsePointer, track);
    emitProgress(92);

    const roadPath = samples.filter((_, i) => i % 2 === 0).map((s) => ({ x: s.x, z: s.z }));
    const riverPath = samples
      .filter((_, i) => i % 2 === 0)
      .map((s) => ({
        x: s.x + s.rx * VALLEY_RIVER_OFFSET,
        z: s.z + s.rz * VALLEY_RIVER_OFFSET,
      }));
    onInitRef.current?.({ waypoints, roadPath, riverPath });

    // Procedural Web Audio soundscape (bansuri music, birds, river, footsteps, jump, chimes)
    const audio = new ValleyAudioEngine();
    const unlockAudio = () => audio.start();
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });

    // Open-world FPS / 3rd-person player controller
    const player = createPlayerController(
      scene,
      camera,
      renderer.domElement,
      worldObstacles,
      boxColliders,
      bridgeDecks,
      walkablePlatforms,
      walkableRamps,
      samples,
      waypoints,
      reducedMotion,
      track,
      (wp) => onInspectRef.current?.(wp),
      (mode) => onModeRef.current?.(mode),
      () => audio.playJump(),
      dhBuilt.indoorZone,
      dhBuilt.spiralStair,
      dhBuilt.roundBalcony
    );

    const worldHandle: ValleyWorldHandle = {
      teleportTo: (wp) => player.teleportTo(wp.spawnX, wp.spawnZ, wp.lookX, wp.lookZ),
      setCameraMode: (mode) => player.setCameraMode(mode),
      setTimeOfDay: (tod) => {
        autoTimeRef.current = false;
        todTargetRef.current = THREE.MathUtils.clamp(tod, 0, 1);
      },
      setAutoTime: (auto) => {
        autoTimeRef.current = auto;
      },
      requestPointerLock: () => player.requestPointerLock(),
      resetSpawn: () => player.resetSpawn(),
      setTouchInput: (input) => player.setTouchInput(input),
      triggerJump: () => player.triggerJump(),
      inspectNearby: () => player.inspectNearby(),
      setMuted: (muted) => {
        audio.start();
        audio.setMuted(muted);
      },
    };
    handleRef.current = worldHandle;
    if (worldRefProp.current) {
      worldRefProp.current.current = worldHandle;
    }

    const onResize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);

    // ---------------------------------------------------------------
    // Main render loop with auto day/night, chunk culling & FPS counter
    // ---------------------------------------------------------------
    let disposed = false;
    let rafId = 0;
    let lastTime = performance.now();
    let currentTod = todTargetRef.current;
    let telemetryAccum = 0;
    let fpsFrames = 0;
    let fpsTimer = 0;
    let currentFps = 60;
    let chunkStats = { visible: 0, total: 0 };
    let readyFired = false;

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      if (!activeRef.current || document.hidden) {
        lastTime = now;
        return;
      }

      const delta = Math.min((now - lastTime) * 0.001, 0.033);
      lastTime = now;
      const t = now * 0.001;
      const motion = reducedMotion ? 0 : 1;

      fpsFrames++;
      fpsTimer += delta;
      if (fpsTimer >= 0.45) {
        currentFps = Math.round(fpsFrames / fpsTimer);
        fpsFrames = 0;
        fpsTimer = 0;
      }

      const { speed, grounded, isSwimming, onBridge, elevationM } = player.update(delta, t, motion);

      // Smoothly swing wooden Nepali house doors open when player approaches
      for (let i = 0; i < houseDoors.length; i++) {
        const d = houseDoors[i];
        const near = Math.hypot(d.doorX - player.position.x, d.doorZ - player.position.z) < 4.0;
        const targetAngle = near ? -1.48 : 0;
        d.openAngle = THREE.MathUtils.damp(d.openAngle, targetAngle, 6.5, delta);
        d.hinge.rotation.y = d.openAngle;
      }

      // Automatic smooth day/night cycle (~90s full cycle)
      if (autoTimeRef.current) {
        todTargetRef.current = (todTargetRef.current + delta * 0.0115) % 1;
        currentTod = todTargetRef.current;
      } else {
        currentTod = THREE.MathUtils.damp(currentTod, todTargetRef.current, 4.0, delta);
      }

      const envOut = envRig.update(
        currentTod,
        t,
        delta,
        motion,
        player.position.x,
        player.position.y,
        player.position.z
      );
      ktmMats.updateNight(envOut.nightFactor, envOut.alpenglow, t, motion);

      // "Render as you see" chunk visibility streaming
      chunkStats = chunks.update(camera, player.position.x, player.position.z);

      // Lantern flicker
      const lanternFactor = THREE.MathUtils.smoothstep(currentTod, 0.36, 0.78);
      for (const l of nightLanterns) {
        if (!l.halo.visible) continue;
        const flicker = 0.9 + Math.sin(t * 2.2 + l.phase) * 0.1 * motion;
        l.haloMat.opacity = lanternFactor * 0.88 * flicker;
        l.coreMat.opacity = lanternFactor * 0.98 * flicker;
        l.halo.scale.setScalar(l.baseScale * 1.9 * (0.94 + flicker * 0.14));
        l.core.scale.setScalar(l.baseScale * 0.58 * (0.96 + flicker * 0.08));
      }

      // Flowing Bagmati river
      riverFlowTex.offset.x = (riverFlowTex.offset.x - delta * 0.11 * motion) % 1;
      riverFoamTex.offset.x = (riverFoamTex.offset.x - delta * 0.18 * motion) % 1;
      riverMat.emissive.copy(envOut.riverEmissive);
      riverShimmerMat.color.copy(envOut.shimmer);

      // Dynamic procedural audio (music, daytime birds, Bagmati river proximity, footsteps, landing)
      const nearRiver = isNearCorridor(
        samples,
        player.position.x,
        player.position.z,
        VALLEY_RIVER_OFFSET,
        18
      )
        ? 1
        : isNearCorridor(samples, player.position.x, player.position.z, VALLEY_RIVER_OFFSET, 34)
          ? 0.45
          : 0.08;
      audio.update(delta, speed, grounded, isSwimming, onBridge, nearRiver, envOut.nightFactor);

      // Collectible Heritage Tokens
      for (const tk of tokens) {
        if (tk.collected) continue;
        tk.mesh.position.y = tk.baseY + Math.sin(t * 2.6 + tk.phase) * 0.25 * motion;
        tk.mesh.rotation.y += delta * 2.2 * motion;
        if (Math.hypot(tk.x - player.position.x, tk.z - player.position.z) < 2.6) {
          tk.collected = true;
          tk.mesh.visible = false;
          tokensCollected++;
          audio.playTokenChime();
        }
      }

      // Floating waypoint beacons
      for (const b of beacons) {
        b.mesh.position.y = b.baseY + Math.sin(t * 2.1 + b.phase) * 0.45 * motion;
        b.mesh.rotation.y += delta * 1.4 * motion;
      }

      // Daytime soaring birds
      const birdVis = envOut.nightFactor < 0.55;
      for (const b of birds) {
        b.group.visible = birdVis;
        if (!birdVis) continue;
        const ang = t * b.speed + b.phase;
        b.group.position.set(
          b.cx + Math.cos(ang) * b.rx,
          b.y + Math.sin(ang * 2) * 1.2,
          b.cz + Math.sin(ang) * b.rz
        );
        b.group.rotation.y = Math.atan2(-Math.sin(ang) * b.rx, Math.cos(ang) * b.rz);
        const flap = Math.sin(t * 6.5 + b.phase) * 0.45;
        b.wl.rotation.z = -flap;
        b.wr.rotation.z = flap;
      }

      renderer.render(scene, camera);

      if (!readyFired) {
        readyFired = true;
        emitProgress(100);
        window.dispatchEvent(new CustomEvent('kitta:world-ready'));
      }

      telemetryAccum += delta;
      if (telemetryAccum >= 0.16) {
        telemetryAccum = 0;
        let nearby: ValleyWaypoint | null = null;
        let bestD = 14.0;
        for (const wp of waypoints) {
          const d = Math.hypot(wp.x - player.position.x, wp.z - player.position.z);
          if (d < bestD) {
            bestD = d;
            nearby = wp;
          }
        }
        const rawDeg = ((-player.getYaw() * 180) / Math.PI) % 360;
        onTelemetryRef.current?.({
          x: player.position.x,
          y: player.position.y,
          z: player.position.z,
          yaw: player.getYaw(),
          speed,
          fps: currentFps,
          tod: currentTod,
          autoTime: autoTimeRef.current,
          visibleChunks: chunkStats.visible,
          totalChunks: chunkStats.total,
          tokensCollected,
          tokensTotal: tokens.length,
          pointerLocked: player.isPointerLocked(),
          cameraMode: player.getCameraMode(),
          isSwimming,
          onBridge,
          elevationM,
          nearbyWaypoint: nearby,
          headingDeg: (rawDeg + 360) % 360,
        });
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      handleRef.current = null;
      if (worldRefProp.current) {
        worldRefProp.current.current = null;
      }
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      audio.dispose();
      player.dispose();
      ktmMats.disposables.forEach((d) => disposables.add(d));
      culturalMats.disposables.forEach((d) => disposables.add(d));
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mountRef} className="absolute inset-0 h-full w-full cursor-crosshair" />;
}
