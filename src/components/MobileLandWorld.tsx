'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  buildHimalayanRange,
  buildKathmanduHouse,
  buildPagodaTemple,
  buildStupa,
  buildSuspensionBridge,
  createKathmanduMaterials,
  makeKathmanduGroundTexture,
} from '@/components/world/kathmanduAssets';
import { loadAndSwapTripoGlb, type TripoGlbPlacement } from '@/components/world/kathmanduGlbLoader';
import { buildChautara, buildDharaharaTower, buildMiniChaitya, buildNepalFieldPlot, buildNewariPati, buildPrayerFlagPole, createCulturalPropMats } from '@/components/world/kathmanduCulturalProps';

/**
 * MobileLandWorld — dedicated, sleek 3D Day → Night Nepal valley crafted
 * exclusively for phones & small viewports (< 768px).
 *
 * Uses a curated lightweight GLB quartet (House_1, PineTree_1, CommonTree_1,
 * Rock_1 — cached immutable) plus rippled river shimmer, drifting clouds,
 * twinkling stars, fireflies, and bright two-layer warm night lanterns.
 * Skips desktop shadow maps, PointLight loops, birds, and extra prop GLBs
 * so phones stay crisp, rich, and smooth with zero presence of desktop LandWorld.
 */
export default function MobileLandWorld({ ambient = false }: { ambient?: boolean } = {}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const ambientRef = useRef(ambient);
  ambientRef.current = ambient;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const disposables: { dispose: () => void }[] = [];

    // ---------------------------------------------------------------
    // Renderer & camera (sharp, cool-running mobile configuration)
    // ---------------------------------------------------------------
    const scene = new THREE.Scene();
    scene.fog = null;

    const camera = new THREE.PerspectiveCamera(
      56,
      window.innerWidth / Math.max(window.innerHeight, 1),
      1.0,
      360
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.opacity = '0';
    renderer.domElement.style.transition = 'opacity 450ms ease-out';
    mount.appendChild(renderer.domElement);

    // ---------------------------------------------------------------
    // Dynamic 5-stop Sky Gradient (Day → Morning → Sunset → Dusk → Night)
    // ---------------------------------------------------------------
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 1;
    skyCanvas.height = 32;
    const skyCtx = skyCanvas.getContext('2d')!;
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    disposables.push(skyTex);
    scene.background = skyTex;

    type TodKey = {
      t: number;
      stops: [string, string, string, string, string];
      fog: string;
      hemiSky: string;
      hemiGround: string;
      hemiInt: number;
      ambCol: string;
      ambInt: number;
      sunCol: string;
      sunInt: number;
      cloudCol: string;
      cloudOp: number;
      riverEmissive: string;
      shimmerCol: string;
      exposure: number;
    };

    const KEYS: TodKey[] = [
      {
        t: 0.0,
        stops: ['#1565c0', '#2e8ae0', '#6cb8f0', '#b3e0fa', '#fff4d6'],
        fog: '#a7c6df',
        hemiSky: '#fff6dc',
        hemiGround: '#2f6a28',
        hemiInt: 1.9,
        ambCol: '#d4e6c2',
        ambInt: 0.48,
        sunCol: '#fff0c8',
        sunInt: 2.85,
        cloudCol: '#ffffff',
        cloudOp: 0.56,
        riverEmissive: '#1e6e8f',
        shimmerCol: '#fff8e2',
        exposure: 1.24,
      },
      {
        t: 0.22,
        stops: ['#1b72c8', '#479be0', '#89c4ea', '#f2dfb8', '#ffe8b0'],
        fog: '#d8cfb2',
        hemiSky: '#fff2cf',
        hemiGround: '#436b32',
        hemiInt: 1.75,
        ambCol: '#ebe0bc',
        ambInt: 0.45,
        sunCol: '#ffe29e',
        sunInt: 2.6,
        cloudCol: '#fff4da',
        cloudOp: 0.55,
        riverEmissive: '#22617d',
        shimmerCol: '#fff0c8',
        exposure: 1.21,
      },
      {
        t: 0.4,
        stops: ['#2a4f8a', '#7a6fa0', '#e09a64', '#f7be6d', '#ffe199'],
        fog: '#c9a074',
        hemiSky: '#ffd99e',
        hemiGround: '#4c4f2c',
        hemiInt: 1.45,
        ambCol: '#ebd0a0',
        ambInt: 0.4,
        sunCol: '#ffbe66',
        sunInt: 2.25,
        cloudCol: '#ffdda8',
        cloudOp: 0.52,
        riverEmissive: '#2e455c',
        shimmerCol: '#ffd99e',
        exposure: 1.17,
      },
      {
        t: 0.56,
        stops: ['#1d2445', '#5c3a62', '#c25e46', '#f08a48', '#ffc670'],
        fog: '#aa7355',
        hemiSky: '#ffc086',
        hemiGround: '#42362a',
        hemiInt: 1.15,
        ambCol: '#dfad84',
        ambInt: 0.35,
        sunCol: '#ff964a',
        sunInt: 1.75,
        cloudCol: '#ffc494',
        cloudOp: 0.48,
        riverEmissive: '#3e2d40',
        shimmerCol: '#ffc894',
        exposure: 1.12,
      },
      {
        t: 0.74,
        stops: ['#0b142d', '#1e2d54', '#4c3b68', '#8a565a', '#c47a5e'],
        fog: '#353454',
        hemiSky: '#8698c9',
        hemiGround: '#262d3e',
        hemiInt: 0.94,
        ambCol: '#7a88b5',
        ambInt: 0.38,
        sunCol: '#f28252',
        sunInt: 0.55,
        cloudCol: '#9c8aa6',
        cloudOp: 0.34,
        riverEmissive: '#1b3150',
        shimmerCol: '#d2c8e8',
        exposure: 1.09,
      },
      {
        t: 0.88,
        stops: ['#050b1d', '#0c1a36', '#162c4d', '#223e5e', '#2d4d6b'],
        fog: '#142640',
        hemiSky: '#7ca3d9',
        hemiGround: '#1e2c3d',
        hemiInt: 0.88,
        ambCol: '#587cab',
        ambInt: 0.42,
        sunCol: '#cbe0ff',
        sunInt: 1.3,
        cloudCol: '#3e5675',
        cloudOp: 0.24,
        riverEmissive: '#0f2b48',
        shimmerCol: '#cbe2ff',
        exposure: 1.09,
      },
      {
        t: 1.0,
        stops: ['#020510', '#060f24', '#0c1c38', '#142a4c', '#1e3a5e'],
        fog: '#0d1a2e',
        hemiSky: '#6e96cf',
        hemiGround: '#162230',
        hemiInt: 0.8,
        ambCol: '#486a99',
        ambInt: 0.4,
        sunCol: '#d6e6ff',
        sunInt: 1.48,
        cloudCol: '#2e435e',
        cloudOp: 0.18,
        riverEmissive: '#0a2038',
        shimmerCol: '#d8eaff',
        exposure: 1.08,
      },
    ];

    const pre = KEYS.map((k) => ({
      ...k,
      stopsC: k.stops.map((c) => new THREE.Color(c)),
      fogC: new THREE.Color(k.fog),
      hemiSkyC: new THREE.Color(k.hemiSky),
      hemiGroundC: new THREE.Color(k.hemiGround),
      ambC: new THREE.Color(k.ambCol),
      sunC: new THREE.Color(k.sunCol),
      cloudC: new THREE.Color(k.cloudCol),
      riverEmissiveC: new THREE.Color(k.riverEmissive),
      shimmerC: new THREE.Color(k.shimmerCol),
    }));

    const tmpSky = new THREE.Color();
    const paintSky = (a: (typeof pre)[number], b: (typeof pre)[number], u: number) => {
      const g = skyCtx.createLinearGradient(0, 0, 0, 32);
      const offsets = [0, 0.28, 0.56, 0.8, 1];
      for (let i = 0; i < 5; i++) {
        tmpSky.copy(a.stopsC[i]).lerp(b.stopsC[i], u);
        g.addColorStop(offsets[i], '#' + tmpSky.getHexString());
      }
      skyCtx.fillStyle = g;
      skyCtx.fillRect(0, 0, 1, 32);
      skyTex.needsUpdate = true;
    };
    paintSky(pre[0], pre[0], 0);

    // ---------------------------------------------------------------
    // Cohesive Lighting (hemi + ambient + single directional key)
    // ---------------------------------------------------------------
    const hemi = new THREE.HemisphereLight(0xf5f8e0, 0x3e5e33, 1.7);
    scene.add(hemi);
    const ambLight = new THREE.AmbientLight(0xdcebc6, 0.45);
    scene.add(ambLight);
    const keyLight = new THREE.DirectionalLight(0xffebc2, 2.35);
    keyLight.position.set(-20, 30, 14);
    scene.add(keyLight);

    // ---------------------------------------------------------------
    // Procedural glow, cloud & river ripple textures (tiny & fast)
    // ---------------------------------------------------------------
    const makeGlow = (inner: string, mid: string) => {
      const c = document.createElement('canvas');
      c.width = c.height = 96;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
      g.addColorStop(0, inner);
      g.addColorStop(0.42, mid);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 96, 96);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      disposables.push(tex);
      return tex;
    };

    const makeCloudTex = () => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      for (let i = 0; i < 16; i++) {
        const x = 18 + Math.random() * 92;
        const y = 22 + Math.random() * 20;
        const r = 10 + Math.random() * 16;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,250,238,0.52)');
        g.addColorStop(1, 'rgba(255,250,238,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      disposables.push(tex);
      return tex;
    };

    const makeWaterTex = () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      const bg = ctx.createLinearGradient(0, 0, 0, 64);
      bg.addColorStop(0, '#558e98');
      bg.addColorStop(0.22, '#2d708e');
      bg.addColorStop(0.5, '#1e5876');
      bg.addColorStop(0.78, '#2d708e');
      bg.addColorStop(1, '#558e98');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 64);
      for (let i = 0; i < 34; i++) {
        const y = 5 + Math.random() * 54;
        const x = Math.random() * 256;
        const w = 18 + Math.random() * 44;
        ctx.strokeStyle = Math.random() > 0.35 ? 'rgba(220,244,252,0.28)' : 'rgba(16,48,66,0.28)';
        ctx.lineWidth = 1 + Math.random() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + w * 0.5, y + (Math.random() - 0.5) * 6, x + w, y);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      disposables.push(tex);
      return tex;
    };

    // Sun, Moon & Twinkling Stars
    const sunHaloMat = new THREE.SpriteMaterial({
      map: makeGlow('rgba(255,244,205,1)', 'rgba(255,190,104,0.42)'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const sunCoreMat = new THREE.SpriteMaterial({
      map: makeGlow('rgba(255,252,238,1)', 'rgba(255,220,152,0.7)'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const moonHaloMat = new THREE.SpriteMaterial({
      map: makeGlow('rgba(220,236,255,0.9)', 'rgba(130,170,235,0.3)'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0,
    });
    const moonCoreMat = new THREE.SpriteMaterial({
      map: makeGlow('rgba(248,252,255,1)', 'rgba(210,228,255,0.58)'),
      transparent: true,
      depthWrite: false,
      fog: false,
      opacity: 0,
    });
    disposables.push(sunHaloMat, sunCoreMat, moonHaloMat, moonCoreMat);
    const sunHalo = new THREE.Sprite(sunHaloMat);
    const sunCore = new THREE.Sprite(sunCoreMat);
    sunHalo.scale.set(82, 82, 1);
    sunCore.scale.set(22, 22, 1);
    const moonHalo = new THREE.Sprite(moonHaloMat);
    const moonCore = new THREE.Sprite(moonCoreMat);
    moonHalo.scale.set(52, 52, 1);
    moonCore.scale.set(12, 12, 1);
    scene.add(sunHalo, sunCore, moonHalo, moonCore);

    const STAR_COUNT = 360;
    const starPos = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 230;
      starPos[i * 3 + 1] = 14 + Math.random() * 78;
      starPos[i * 3 + 2] = -215 - Math.random() * 40;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf2f7ff,
      size: 2.3,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
      sizeAttenuation: false,
    });
    disposables.push(starGeo, starMat);
    scene.add(new THREE.Points(starGeo, starMat));

    // Soft drifting clouds
    const cloudTex = makeCloudTex();
    const clouds: { sprite: THREE.Sprite; mat: THREE.SpriteMaterial; baseOp: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const baseOp = 0.72 + (i % 3) * 0.12;
      const mat = new THREE.SpriteMaterial({
        map: cloudTex,
        color: 0xfff8ea,
        transparent: true,
        opacity: 0.54 * baseOp,
        depthWrite: false,
      });
      disposables.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(-45 + i * 19, 24 + (i % 2) * 8, -50 - i * 18);
      const w = 24 + (i % 3) * 8;
      sprite.scale.set(w, w * 0.46, 1);
      clouds.push({ sprite, mat, baseOp });
      scene.add(sprite);
    }

    // ---------------------------------------------------------------
    // Stylized terraced Nepal valley terrain (compact 48×60 mesh)
    // ---------------------------------------------------------------
    const hash = (a: number, b: number) => {
      const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const terrainHeight = (x: number, z: number) => {
      const north = THREE.MathUtils.smoothstep(-z, 18, 128);
      const valley = THREE.MathUtils.smoothstep(Math.abs(x), 18, 62) * 3.8;
      const rolling = Math.sin(x * 0.065 + 0.3) * 0.5 + Math.cos(z * 0.055) * 0.45;
      const ridge = Math.pow(north, 1.85) * (8.4 + Math.cos(x * 0.08) * 1.4);
      let h = rolling * 0.6 + valley + ridge - 0.5;
      // Gently flatten Swayambhunath hilltop sanctuary plateau around (0, -110)
      const stupaDist = Math.hypot(x * 0.82, z + 110);
      const plateau = 1 - THREE.MathUtils.smoothstep(stupaDist, 10, 26);
      h = h * (1 - plateau) + 7.2 * plateau;
      return h;
    };

    const gGeo = new THREE.PlaneGeometry(126, 196, 48, 60);
    const pos = gGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const mDeep = new THREE.Color(0x327d29);
    const mMid = new THREE.Color(0x4a9e33);
    const mLight = new THREE.Color(0x63b83c);
    const mGold = new THREE.Color(0xd6b84c);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const wz = -y - 68;
      const h = terrainHeight(x, wz);
      pos.setZ(i, h);

      const n1 = 0.5 + 0.5 * Math.sin(x * 0.06 + wz * 0.045);
      const n2 = 0.5 + 0.5 * Math.cos(x * 0.095 - wz * 0.07);
      tmp.copy(mDeep).lerp(mMid, n1).lerp(mLight, n2 * 0.45);
      const mustard =
        THREE.MathUtils.smoothstep(Math.sin(x * 0.11) * Math.cos(wz * 0.08), 0.62, 0.9) *
        THREE.MathUtils.smoothstep(Math.abs(x), 12, 24);
      if (mustard > 0.001) tmp.lerp(mGold, mustard * 0.38);

      const jitter = 0.95 + hash(i, 9) * 0.1;
      cols[i * 3] = tmp.r * jitter;
      cols[i * 3 + 1] = tmp.g * jitter;
      cols[i * 3 + 2] = tmp.b * jitter;
    }
    gGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    gGeo.computeVertexNormals();
    const mobileTexLoader = new THREE.TextureLoader();
    const mobileGroundTex = mobileTexLoader.load('/textures/grass-color.jpg');
    const mobileGroundNorm = mobileTexLoader.load('/textures/grass-normal.jpg');
    mobileGroundTex.colorSpace = THREE.SRGBColorSpace;
    for (const tex of [mobileGroundTex, mobileGroundNorm]) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(20, 20);
    }
    disposables.push(mobileGroundTex, mobileGroundNorm);
    const gMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: mobileGroundTex,
      normalMap: mobileGroundNorm,
      normalScale: new THREE.Vector2(0.65, 0.65),
      flatShading: false,
      roughness: 0.94,
    });
    disposables.push(gGeo, gMat);
    const ground = new THREE.Mesh(gGeo, gMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, -68);
    scene.add(ground);

    // ---------------------------------------------------------------
    // Pebble riverbank + animated rippled river ribbon
    // ---------------------------------------------------------------
    const riverCenterX = (z: number) => Math.sin(z * 0.055) * 2.6 - 5.2;
    const buildRiverRibbon = (halfWidth: number, yLift: number, mat: THREE.Material) => {
      const segs = 48;
      const rPos = new Float32Array((segs + 1) * 6);
      const rUv = new Float32Array((segs + 1) * 4);
      const rIdx: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const z = 18 - f * 106;
        const cx = riverCenterX(z);
        const cy = terrainHeight(cx, z);
        const ly = Math.max(terrainHeight(cx - halfWidth, z), cy) + yLift;
        const ry = Math.max(terrainHeight(cx + halfWidth, z), cy) + yLift;
        const b = i * 6;
        rPos[b] = cx - halfWidth;
        rPos[b + 1] = ly;
        rPos[b + 2] = z;
        rPos[b + 3] = cx + halfWidth;
        rPos[b + 4] = ry;
        rPos[b + 5] = z;
        const uv = i * 4;
        rUv[uv] = f * 16;
        rUv[uv + 1] = 0;
        rUv[uv + 2] = f * 16;
        rUv[uv + 3] = 1;
        if (i < segs) {
          const k = i * 2;
          rIdx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(rUv, 2));
      geo.setIndex(rIdx);
      geo.computeVertexNormals();
      disposables.push(geo);
      return new THREE.Mesh(geo, mat);
    };

    // Single opaque, glitch-free river ribbon (zero stacked transparency / z-fighting)
    const riverTex = makeWaterTex();
    const riverMat = new THREE.MeshStandardMaterial({
      map: riverTex,
      roughness: 0.24,
      metalness: 0.16,
      emissive: new THREE.Color(0x1d5670),
      emissiveIntensity: 0.34,
    });
    disposables.push(riverMat);
    scene.add(buildRiverRibbon(2.45, 0.38, riverMat));

    // ---------------------------------------------------------------
    // Crisp single-layer warm night lanterns (low overdraw, zero glittering)
    // ---------------------------------------------------------------
    const lanternTex = makeGlow('rgba(255,248,220,1)', 'rgba(255,172,68,0.48)');
    const lanterns: {
      mat: THREE.SpriteMaterial;
      sprite: THREE.Sprite;
      phase: number;
    }[] = [];
    const addLantern = (x: number, y: number, z: number, base = 3.0, phase = 0) => {
      const mat = new THREE.SpriteMaterial({
        map: lanternTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        opacity: 0,
      });
      disposables.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(base);
      scene.add(sprite);
      lanterns.push({ mat, sprite, phase });
    };

    // ---------------------------------------------------------------
    // Curated lightweight GLB quartet (real models, zero box/cone placeholders!)
    // ---------------------------------------------------------------
    type Placement = { x: number; z: number; h: number; yaw: number; sink?: number };
    const loader = new GLTFLoader();
    const placeGlbs = (url: string, items: Placement[]) => {
      loader.load(
        url,
        (gltf) => {
          const tpl = gltf.scene;
          const box = new THREE.Box3().setFromObject(tpl);
          const size = new THREE.Vector3();
          box.getSize(size);
          const rawH = Math.max(size.y, 0.001);
          const minY = box.min.y;
          for (const p of items) {
            const inst = tpl.clone(true);
            const s = p.h / rawH;
            inst.scale.setScalar(s);
            inst.rotation.y = p.yaw;
            inst.position.set(p.x, terrainHeight(p.x, p.z) - minY * s - (p.sink ?? 0.12), p.z);
            scene.add(inst);
          }
        },
        undefined,
        () => undefined
      );
    };

    // Real Nepali houses across 4 clusters including a lush ending ridge sanctuary
    const housePlacements: Placement[] = [
      // Lower valley hamlet (right bank, clear of river)
      { x: 9.5, z: -10, h: 3.4, yaw: -0.35, sink: 0.08 },
      { x: 16.5, z: -22, h: 3.3, yaw: -0.55, sink: 0.08 },
      // Left bank terrace hamlet (well west of river)
      { x: -16.5, z: -26, h: 3.5, yaw: 0.4, sink: 0.08 },
      { x: -17.5, z: -42, h: 3.3, yaw: 0.52, sink: 0.08 },
      // Mid-valley right cluster (framing open pagoda courtyard at x=11.5, z=-56)
      { x: 14.5, z: -72, h: 3.4, yaw: -0.42, sink: 0.08 },
      { x: -16.0, z: -72, h: 3.5, yaw: 0.38, sink: 0.08 },
      // Ending ridge sanctuary homes framing Swayambhunath Stupa (0, -110) with generous clearance
      { x: -14.5, z: -100, h: 3.7, yaw: 0.36, sink: 0.08 },
      { x: 14.5, z: -100, h: 3.6, yaw: -0.42, sink: 0.08 },
      { x: -18.5, z: -116, h: 3.8, yaw: 0.25, sink: 0.08 },
      { x: 18.0, z: -116, h: 3.6, yaw: -0.28, sink: 0.08 },
    ];
    // Stagger GLB parses across frames so mobile main thread never blocks
    const glbTimers: ReturnType<typeof setTimeout>[] = [];
    const scheduleGlbs = (delay: number, url: string, items: Placement[]) => {
      glbTimers.push(setTimeout(() => placeGlbs(url, items), delay));
    };

    const ktmMats = createKathmanduMaterials();
    disposables.push(...ktmMats.disposables);

    // Jagged northern Himalayan range peeking over the Kathmandu valley bowl
    const himalayas = buildHimalayanRange(ktmMats, { zBase: -158, width: 150, heightScale: 0.72 });
    scene.add(himalayas);

    // Jholunge Pul suspension footbridge spanning the valley river
    const bridgeZ = -44;
    const bridgeX = riverCenterX(bridgeZ);
    const bridge = buildSuspensionBridge(ktmMats, 7.8, 3.1);
    const bL = terrainHeight(bridgeX - 3.6, bridgeZ);
    const bR = terrainHeight(bridgeX + 3.6, bridgeZ);
    bridge.position.set(bridgeX, Math.max(terrainHeight(bridgeX, bridgeZ), bL, bR) + 0.12, bridgeZ);
    scene.add(bridge);

    // Authentic Kathmandu Valley houses (procedural fallback swapped cleanly to sculpted newari_house.glb)
    const mobileHouseFallbacks: THREE.Object3D[] = [];
    const mobileHousePlacements: TripoGlbPlacement[] = [];
    housePlacements.forEach((h, i) => {
      const house = buildKathmanduHouse(ktmMats, i % 3, h.h / 3.4);
      const hy = terrainHeight(h.x, h.z);
      house.position.set(h.x, hy - 0.14, h.z);
      house.rotation.y = h.yaw;
      scene.add(house);
      mobileHouseFallbacks.push(house);
      mobileHousePlacements.push({ x: h.x, y: hy, z: h.z, targetHeight: h.h * 1.15, yaw: h.yaw, sink: 0.08 });
      addLantern(h.x, hy + 2.1, h.z, 2.9, i * 1.4);
    });

    // Mid-valley Newari Pagoda temple (swaps cleanly to sculpted newari_pagoda.glb)
    const pagoda = buildPagodaTemple(ktmMats, 0.88);
    const pagY = terrainHeight(11.5, -56);
    pagoda.position.set(11.5, pagY - 0.16, -56);
    pagoda.rotation.y = -0.35;
    scene.add(pagoda);

    // Ending ridge centerpiece: Swayambhunath-style hilltop Stupa (swaps cleanly to stupa.glb)
    const stupa = buildStupa(ktmMats, 1.16);
    const stupaZ = -110;
    const stupaY = terrainHeight(0, stupaZ);
    stupa.position.set(0, stupaY, stupaZ);
    stupa.rotation.y = 0; // Buddha eyes face straight toward the mobile camera
    scene.add(stupa);
    addLantern(0, stupaY + 10.6, stupaZ, 4.6, 20);

    // Extra authentic Nepal cultural landmarks on mobile (zero network cost!)
    const culturalMats = createCulturalPropMats(ktmMats);
    disposables.push(...culturalMats.disposables);

    const dharahara = buildDharaharaTower(culturalMats, 12.8);
    dharahara.position.set(-14.5, terrainHeight(-14.5, -88) - 0.14, -88);
    scene.add(dharahara);
    addLantern(-14.5, terrainHeight(-14.5, -88) + 12.6, -88, 2.8, 13.2);

    const peepalMat = new THREE.MeshStandardMaterial({ color: 0x3f7d32, roughness: 0.92, flatShading: true });
    const mustardMat = new THREE.MeshStandardMaterial({ color: 0xe2bc32, roughness: 0.9 });
    const paddyMat = new THREE.MeshStandardMaterial({ color: 0x5fb03a, roughness: 0.9 });
    const bundMat = new THREE.MeshStandardMaterial({ color: 0x6e5d44, roughness: 0.96 });
    disposables.push(peepalMat, mustardMat, paddyMat, bundMat);

    const chautara = buildChautara(culturalMats, peepalMat);
    chautara.position.set(11.5, terrainHeight(11.5, -24) - 0.1, -24);
    chautara.rotation.y = -0.2;
    scene.add(chautara);

    for (const pd of [
      { x: -12.5, z: -56, w: 6.8, d: 5.2, yaw: 0.18, golden: true },
      { x: 14.5, z: -84, w: 7.2, d: 5.4, yaw: -0.15, golden: false },
    ]) {
      const plot = buildNepalFieldPlot(pd.w, pd.d, pd.golden ? mustardMat : paddyMat, bundMat);
      plot.position.set(pd.x, terrainHeight(pd.x, pd.z) + 0.04, pd.z);
      plot.rotation.y = pd.yaw;
      scene.add(plot);
    }

    const pati = buildNewariPati(culturalMats, 0.95);
    pati.position.set(8.5, terrainHeight(8.5, -34) - 0.1, -34);
    pati.rotation.y = -0.38;
    scene.add(pati);

    for (const [fx, fz] of [
      [-7.2, -108],
      [7.2, -108],
    ]) {
      const pole = buildPrayerFlagPole(culturalMats, 6.2);
      pole.position.set(fx, terrainHeight(fx, fz) - 0.08, fz);
      pole.rotation.y = fx < 0 ? 0.25 : -0.25;
      scene.add(pole);
    }

    for (const cz of [-92, -100]) {
      for (const cx of [-5.5, 5.5]) {
        const ch = buildMiniChaitya(culturalMats, 0.85);
        ch.position.set(cx, terrainHeight(cx, cz) - 0.06, cz);
        scene.add(ch);
      }
    }

    // Stagger all 4 sculpted TripoSR hero GLBs on mobile (castShadow: false for silky smooth 60fps!)
    let mobileHimalayaMats: THREE.MeshStandardMaterial[] = [];
    glbTimers.push(
      setTimeout(() => {
        loadAndSwapTripoGlb(
          loader,
          scene,
          '/models/himalayas.glb?v=6',
          [{ x: 0, y: -2, z: -182, targetHeight: 42, scaleX: 2.1, scaleZ: 1.0, yaw: 0, sink: 8.5 }],
          [himalayas],
          {
            normalMap: ktmMats.peakSnowMat.normalMap ?? undefined,
            normalScale: 0.85,
            uvScale: 3.0,
            colorTint: 0xffffff,
            saturation: 1.0,
            roughness: 0.78,
            emissive: 0x3b4e68,
            emissiveIntensity: 0.22,
            onMaterials: (m) => { mobileHimalayaMats = m; },
          }
        );
      }, 60),
      setTimeout(() => {
        loadAndSwapTripoGlb(
          loader,
          scene,
          '/models/stupa.glb?v=5',
          [{ x: 0, y: stupaY, z: stupaZ, targetHeight: 10.8, yaw: 0, sink: 0.08 }],
          [stupa],
          {
            bumpMap: ktmMats.stoneMat.bumpMap ?? undefined,
            bumpScale: 0.04,
            uvScale: 3.4,
            roughness: 0.78,
            metalness: 0.14,
            foundationSkirt: true,
            foundationColor: 0x6e6458,
            foundationDepth: 0.28,
          }
        );
      }, 120),
      setTimeout(() => {
        loadAndSwapTripoGlb(
          loader,
          scene,
          '/models/newari_pagoda.glb?v=5',
          [{ x: 11.5, y: pagY, z: -56, targetHeight: 6.2, yaw: -0.35, sink: 0.08 }],
          [pagoda],
          {
            bumpMap: ktmMats.roofTileMat.bumpMap ?? undefined,
            bumpScale: 0.055,
            uvScale: 4.0,
            roughness: 0.8,
            foundationSkirt: true,
            foundationColor: 0x5d5247,
            foundationDepth: 0.36,
          }
        );
      }, 180),
      setTimeout(() => {
        loadAndSwapTripoGlb(
          loader,
          scene,
          '/models/newari_house.glb?v=5',
          mobileHousePlacements,
          mobileHouseFallbacks,
          {
            bumpMap: ktmMats.brickMat.bumpMap ?? undefined,
            bumpScale: 0.065,
            uvScale: 3.8,
            roughness: 0.84,
            foundationSkirt: true,
            foundationColor: 0x544a40,
            foundationDepth: 0.4,
          }
        );
      }, 240)
    );

    // Real stylized pines & leafy trees flanking the valley and framing the horizon
    const pines: Placement[] = [];
    const commons: Placement[] = [];
    const rocks: Placement[] = [];
    for (let i = 0; i < 34; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const farBand = i >= 24;
      const x = farBand ? (hash(i, 17) - 0.5) * 58 : side * (8.5 + hash(i, 3) * 24);
      const z = farBand ? -108 - hash(i, 19) * 26 : 8 - hash(i, 7) * 114;
      if (Math.abs(x - riverCenterX(z)) < 6.0) continue;
      if (Math.hypot(x - 11.5, z + 56) < 7.5) continue;
      if (Math.hypot(x, z + 110) < 9.5) continue;
      if (housePlacements.some((hp) => Math.hypot(hp.x - x, hp.z - z) < 4.6)) continue;
      const item: Placement = { x, z, h: 4.5 + hash(i, 11) * 2.8, yaw: hash(i, 13) * 6.28, sink: 0.14 };
      if (i % 3 === 0) commons.push(item);
      else pines.push(item);
    }
    for (let i = 0; i < 16; i++) {
      const z = 10 - i * 7.6;
      const side = i % 2 === 0 ? -1 : 1;
      const x = riverCenterX(z) + side * (2.6 + hash(i, 23) * 1.4);
      rocks.push({ x, z, h: 0.65 + hash(i, 29) * 0.85, yaw: hash(i, 31) * 6.28, sink: 0.16 });
    }
    scheduleGlbs(90, '/models/PineTree_1.glb', pines);
    scheduleGlbs(180, '/models/CommonTree_1.glb', commons);
    scheduleGlbs(270, '/models/Rock_1.glb', rocks);

    // Subtle pollen → firefly motes (zero per-frame GPU buffer uploads)
    const MOTE_COUNT = 38;
    const mPos = new Float32Array(MOTE_COUNT * 3);
    for (let i = 0; i < MOTE_COUNT; i++) {
      const x = (Math.random() - 0.5) * 32;
      const z = 8 - Math.random() * 116;
      const y = terrainHeight(x, z) + 1.4 + Math.random() * 3.8;
      mPos[i * 3] = x;
      mPos[i * 3 + 1] = y;
      mPos[i * 3 + 2] = z;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    const mMat = new THREE.PointsMaterial({
      color: 0xffe9bb,
      size: 0.24,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(mGeo, mMat);
    const motesGroup = new THREE.Points(mGeo, mMat);
    scene.add(motesGroup);

    const pollenCol = new THREE.Color(0xffe9bb);
    const fireflyCol = new THREE.Color(0x9fffa8);

    // ---------------------------------------------------------------
    // Scroll anchoring across the 6 landing scenes
    // ---------------------------------------------------------------
    let maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    let anchors: number[] = [];
    const refreshScrollMetrics = () => {
      const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-world-section]'));
      maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      anchors = sections.map((el) => {
        const rect = el.getBoundingClientRect();
        return Math.min(Math.max(rect.top + window.scrollY + rect.height / 2 - window.innerHeight / 2, 0), maxScroll);
      });
    };
    refreshScrollMetrics();

    const progressAt = (y: number) => {
      if (anchors.length >= 2) {
        const last = anchors.length - 1;
        if (y <= anchors[0]) return 0;
        if (y >= anchors[last]) return 1;
        for (let i = 0; i < last; i++) {
          if (y <= anchors[i + 1]) {
            const span = Math.max(anchors[i + 1] - anchors[i], 1);
            return (i + (y - anchors[i]) / span) / last;
          }
        }
      }
      return Math.min(Math.max(y / maxScroll, 0), 1);
    };

    let currentScroll = progressAt(window.scrollY);
    let lastSky = -1;
    let firstFrame = false;
    let pageHidden = document.hidden;
    const onVis = () => {
      pageHidden = document.hidden;
    };
    const onResize = () => {
      refreshScrollMetrics();
      camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    document.addEventListener('visibilitychange', onVis);
    const bodyObserver = new ResizeObserver(refreshScrollMetrics);
    bodyObserver.observe(document.body);

    let raf = 0;
    let lastTime = performance.now();
    let wasAmbient = ambientRef.current;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      if (pageHidden) {
        lastTime = now;
        return;
      }
      const delta = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      const t = now * 0.001;
      const motion = reducedMotion ? 0 : 1;
      const isAmbient = ambientRef.current;
      if (isAmbient !== wasAmbient) {
        wasAmbient = isAmbient;
        if (!isAmbient) refreshScrollMetrics();
      }
      if (!isAmbient && anchors.length < 2) refreshScrollMetrics();

      const target = isAmbient
        ? 0.25 + (Math.sin(t * 0.06) * 0.5 + 0.5) * 0.35
        : progressAt(window.scrollY);
      currentScroll = THREE.MathUtils.damp(currentScroll, target, isAmbient ? 1.4 : 6.0, delta);

      const z = THREE.MathUtils.lerp(18, -76, currentScroll);
      const x = Math.sin(currentScroll * Math.PI * 1.4) * 3.4;
      const y = terrainHeight(x, z) + 8.0 + Math.sin(t * 0.5) * 0.22 * motion;
      camera.position.set(x, y, z);
      camera.lookAt(Math.sin(currentScroll * 2) * 1.5, terrainHeight(0, z - 28) + 2.8, z - 30);

      // Smooth Day → Morning → Sunset → Dusk → Starry Night transition
      const tod = isAmbient
        ? 0.28 + (Math.sin(t * 0.06) * 0.5 + 0.5) * 0.32
        : THREE.MathUtils.clamp(currentScroll, 0, 1);

      let kA = pre[0];
      let kB = pre[pre.length - 1];
      let kU = 0;
      for (let i = 0; i < pre.length - 1; i++) {
        if (tod >= pre[i].t && tod <= pre[i + 1].t) {
          kA = pre[i];
          kB = pre[i + 1];
          kU = (tod - kA.t) / Math.max(kB.t - kA.t, 0.0001);
          break;
        }
      }
      if (Math.abs(tod - lastSky) > 0.03) {
        lastSky = tod;
        paintSky(kA, kB, kU);
      }

      // Scene fog disabled for crisp mobile valley & Himalayan visibility
      hemi.color.copy(kA.hemiSkyC).lerp(kB.hemiSkyC, kU);
      hemi.groundColor.copy(kA.hemiGroundC).lerp(kB.hemiGroundC, kU);
      hemi.intensity = THREE.MathUtils.lerp(kA.hemiInt, kB.hemiInt, kU);
      ambLight.color.copy(kA.ambC).lerp(kB.ambC, kU);
      ambLight.intensity = THREE.MathUtils.lerp(kA.ambInt, kB.ambInt, kU);
      keyLight.color.copy(kA.sunC).lerp(kB.sunC, kU);
      keyLight.intensity = THREE.MathUtils.lerp(kA.sunInt, kB.sunInt, kU);
      renderer.toneMappingExposure = THREE.MathUtils.lerp(kA.exposure, kB.exposure, kU);

      riverTex.offset.x = (riverTex.offset.x - delta * 0.048 * motion) % 1;
      riverMat.emissive.copy(kA.riverEmissiveC).lerp(kB.riverEmissiveC, kU);

      const cOp = THREE.MathUtils.lerp(kA.cloudOp, kB.cloudOp, kU);
      for (const cl of clouds) {
        cl.mat.color.copy(kA.cloudC).lerp(kB.cloudC, kU);
        cl.mat.opacity = cOp * cl.baseOp;
        cl.sprite.position.x += delta * 0.45 * motion;
        if (cl.sprite.position.x > 65) cl.sprite.position.x = -65;
      }

      const sunVis = 1 - THREE.MathUtils.smoothstep(tod, 0.44, 0.64);
      const moonVis = THREE.MathUtils.smoothstep(tod, 0.62, 0.9);
      const nightFactor = THREE.MathUtils.smoothstep(tod, 0.58, 0.92);

      const sx = THREE.MathUtils.lerp(-20, -4, THREE.MathUtils.clamp(tod / 0.68, 0, 1));
      const sy = THREE.MathUtils.lerp(46, -6, THREE.MathUtils.clamp(tod / 0.68, 0, 1));
      sunHalo.visible = sunVis > 0.01;
      sunCore.visible = sunVis > 0.01;
      sunHalo.position.set(sx, sy, -205);
      sunCore.position.set(sx, sy, -205);
      sunHaloMat.opacity = sunVis * 0.86;
      sunCoreMat.opacity = sunVis * 0.96;

      const moonArc = THREE.MathUtils.smoothstep(tod, 0.58, 1.0);
      const mx = THREE.MathUtils.lerp(28, 16, moonArc);
      const my = THREE.MathUtils.lerp(16, 46, moonArc);
      moonHalo.visible = moonVis > 0.01;
      moonCore.visible = moonVis > 0.01;
      moonHalo.position.set(mx, my, -202);
      moonCore.position.set(mx, my, -202);
      moonHaloMat.opacity = moonVis * 0.78;
      moonCoreMat.opacity = moonVis * 0.96;

      starMat.opacity = nightFactor * 0.86;

      const alpenglow = Math.max(0, 1 - Math.abs(tod - 0.54) / 0.24);
      ktmMats.updateNight(nightFactor, alpenglow, t, motion);
      for (const hm of mobileHimalayaMats) {
        hm.emissive.copy(ktmMats.peakSnowMat.emissive);
        hm.emissiveIntensity = 0.18 + alpenglow * 0.45 + nightFactor * 0.32;
      }

      const lanternFactor = THREE.MathUtils.smoothstep(tod, 0.42, 0.8);
      const lanternOn = lanternFactor > 0.01;
      for (const l of lanterns) {
        l.sprite.visible = lanternOn;
        if (lanternOn) {
          const flicker = 0.93 + Math.sin(t * 1.4 + l.phase) * 0.07 * motion;
          l.mat.opacity = lanternFactor * 0.92 * flicker;
        }
      }

      mMat.color.copy(pollenCol).lerp(fireflyCol, nightFactor);
      mMat.opacity = THREE.MathUtils.lerp(0.38, 0.72, nightFactor);
      motesGroup.position.x = Math.sin(t * 0.3) * 0.5 * motion;
      motesGroup.position.y = Math.sin(t * 0.4) * 0.35 * motion;

      renderer.render(scene, camera);
      if (!firstFrame) {
        firstFrame = true;
        renderer.domElement.style.opacity = '1';
      }
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      glbTimers.forEach((id) => clearTimeout(id));
      bodyObserver.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('visibilitychange', onVis);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !disposables.includes(mesh.geometry)) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) {
          mat.forEach((m) => {
            if (!disposables.includes(m)) m.dispose();
          });
        } else if (mat && !disposables.includes(mat)) {
          mat.dispose();
        }
      });
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mountRef} className="h-full w-full" aria-hidden="true" />;
}
