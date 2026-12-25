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
import { buildValleySignboard, VALLEY_SIGNBOARDS } from '@/components/world/kathmanduSignboard';
import { buildChautara, buildDharaharaTower, buildMiniChaitya, buildNepalFieldPlot, buildNewariPati, buildPrayerFlagPole, createCulturalPropMats } from '@/components/world/kathmanduCulturalProps';

/**
 * LandWorld — scroll-driven aerial flight over a stylised Nepal landscape.
 * Fixes river/road house clipping, giant close-up pins, harsh beams,
 * end-of-scroll floating, and uses elevation-based rounded low-poly trees.
 */
export default function LandWorld({ ambient = false }: { ambient?: boolean } = {}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const ambientRef = useRef(ambient);
  ambientRef.current = ambient;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const disposables: { dispose: () => void }[] = [];

    // ---------------------------------------------------------------
    // Scene, camera, renderer
    // ---------------------------------------------------------------
    const scene = new THREE.Scene();
    scene.fog = null;

    // Portrait phones have a narrow horizontal FOV at 55° vertical, which makes
    // near objects (horses, trees, riverbank) loom huge over the text. Widen the
    // vertical FOV on portrait aspect ratios so the landscape keeps breathing room.
    const computeBaseFov = () => {
      const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
      // Responsive portrait widening so narrow phones see the full valley, signboards & Himalayas
      return aspect < 0.85 ? Math.min(78, 55 + (0.85 - aspect) * 56) : 55;
    };
    let baseFov = computeBaseFov();
    const camera = new THREE.PerspectiveCamera(baseFov, window.innerWidth / window.innerHeight, 0.2, 540);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isCoarsePointer ? 1.65 : 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.shadowMap.enabled = !isCoarsePointer;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.opacity = '1';
    renderer.domElement.style.transition = 'opacity 140ms ease-out';
    mount.appendChild(renderer.domElement);

    // ---------------------------------------------------------------
    // Procedural textures (dynamic sky gradient for scroll day → night)
    // ---------------------------------------------------------------
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 1;
    skyCanvas.height = 48;
    const skyCtx = skyCanvas.getContext('2d')!;
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    disposables.push(skyTex);
    scene.background = skyTex;

    type SkyStopKey = {
      t: number;
      stops: [string, string, string, string, string];
      fog: string;
      fogDensity: number;
      hemiSky: string;
      hemiGround: string;
      hemiInt: number;
      amb: string;
      ambInt: number;
      sunCol: string;
      sunInt: number;
      moonCol: string;
      moonInt: number;
      cloud: string;
      cloudOp: number;
      riverEmissive: string;
      shimmer: string;
      exposure: number;
    };

    const TOD_KEYS: SkyStopKey[] = [
      {
        t: 0.0, // Airy crisp sunlit Himalayan valley day (matches target look)
        stops: ['#4e9ce2', '#89c4f2', '#c7e6fa', '#e8f5fc', '#fff9ea'],
        fog: '#d8ebf8',
        fogDensity: 0.0,
        hemiSky: '#ffffff',
        hemiGround: '#5c8c38',
        hemiInt: 2.35,
        amb: '#eef6e4',
        ambInt: 0.62,
        sunCol: '#fff4d4',
        sunInt: 3.9,
        moonCol: '#b8d4e8',
        moonInt: 0.6,
        cloud: '#ffffff',
        cloudOp: 0.72,
        riverEmissive: '#38a3d1',
        shimmer: '#ffffff',
        exposure: 1.32,
      },
      {
        t: 0.22, // Warm blue sky transitioning to sunlit gold horizon
        stops: ['#1b72c8', '#479be0', '#89c4ea', '#f2dfb8', '#ffe8b0'],
        fog: '#d8cfb2',
        fogDensity: 0.0,
        hemiSky: '#fff2cf',
        hemiGround: '#436b32',
        hemiInt: 1.82,
        amb: '#ebe0bc',
        ambInt: 0.45,
        sunCol: '#ffe29e',
        sunInt: 3.2,
        moonCol: '#9ec4d0',
        moonInt: 0.65,
        cloud: '#fff4da',
        cloudOp: 0.55,
        riverEmissive: '#22617d',
        shimmer: '#fff0c8',
        exposure: 1.24,
      },
      {
        t: 0.4, // Golden hour: blue zenith melting into glowing amber-gold
        stops: ['#2a4f8a', '#7a6fa0', '#e09a64', '#f7be6d', '#ffe199'],
        fog: '#c9a074',
        fogDensity: 0.0,
        hemiSky: '#ffd99e',
        hemiGround: '#4c4f2c',
        hemiInt: 1.5,
        amb: '#ebd0a0',
        ambInt: 0.4,
        sunCol: '#ffbe66',
        sunInt: 2.75,
        moonCol: '#8da2c4',
        moonInt: 0.62,
        cloud: '#ffdda8',
        cloudOp: 0.54,
        riverEmissive: '#2e455c',
        shimmer: '#ffd99e',
        exposure: 1.2,
      },
      {
        t: 0.56, // Deep crimson-amber sunset (Himalayan alpenglow)
        stops: ['#1d2445', '#5c3a62', '#c25e46', '#f08a48', '#ffc670'],
        fog: '#aa7355',
        fogDensity: 0.0,
        hemiSky: '#ffc086',
        hemiGround: '#42362a',
        hemiInt: 1.18,
        amb: '#dfad84',
        ambInt: 0.35,
        sunCol: '#ff964a',
        sunInt: 2.15,
        moonCol: '#7c8db8',
        moonInt: 0.65,
        cloud: '#ffc494',
        cloudOp: 0.5,
        riverEmissive: '#3e2d40',
        shimmer: '#ffc894',
        exposure: 1.14,
      },
      {
        t: 0.74, // Deep indigo dusk / twilight
        stops: ['#0b142d', '#1e2d54', '#4c3b68', '#8a565a', '#c47a5e'],
        fog: '#353454',
        fogDensity: 0.0,
        hemiSky: '#8698c9',
        hemiGround: '#262d3e',
        hemiInt: 0.94,
        amb: '#7a88b5',
        ambInt: 0.38,
        sunCol: '#f28252',
        sunInt: 0.55,
        moonCol: '#a6c7f5',
        moonInt: 1.15,
        cloud: '#9c8aa6',
        cloudOp: 0.34,
        riverEmissive: '#1b3150',
        shimmer: '#d2c8e8',
        exposure: 1.09,
      },
      {
        t: 0.88, // Starry moonlit night
        stops: ['#050b1d', '#0c1a36', '#162c4d', '#223e5e', '#2d4d6b'],
        fog: '#142640',
        fogDensity: 0.0,
        hemiSky: '#7ca3d9',
        hemiGround: '#1e2c3d',
        hemiInt: 0.86,
        amb: '#587cab',
        ambInt: 0.42,
        sunCol: '#455b7f',
        sunInt: 0.0,
        moonCol: '#cbe0ff',
        moonInt: 1.55,
        cloud: '#3e5675',
        cloudOp: 0.24,
        riverEmissive: '#0f2b48',
        shimmer: '#cbe2ff',
        exposure: 1.08,
      },
      {
        t: 1.0, // Deep velvet starry midnight
        stops: ['#020510', '#060f24', '#0c1c38', '#142a4c', '#1e3a5e'],
        fog: '#0d1a2e',
        fogDensity: 0.0,
        hemiSky: '#6e96cf',
        hemiGround: '#162230',
        hemiInt: 0.78,
        amb: '#486a99',
        ambInt: 0.38,
        sunCol: '#384c6c',
        sunInt: 0.0,
        moonCol: '#d6e6ff',
        moonInt: 1.72,
        cloud: '#2e435e',
        cloudOp: 0.18,
        riverEmissive: '#0a2038',
        shimmer: '#d8eaff',
        exposure: 1.06,
      },
    ];

    const todPre = TOD_KEYS.map((k) => ({
      ...k,
      stopsC: k.stops.map((h) => new THREE.Color(h)),
      fogC: new THREE.Color(k.fog),
      hemiSkyC: new THREE.Color(k.hemiSky),
      hemiGroundC: new THREE.Color(k.hemiGround),
      ambC: new THREE.Color(k.amb),
      sunC: new THREE.Color(k.sunCol),
      moonC: new THREE.Color(k.moonCol),
      cloudC: new THREE.Color(k.cloud),
      riverEmissiveC: new THREE.Color(k.riverEmissive),
      shimmerC: new THREE.Color(k.shimmer),
    }));

    const tmpSkyStop = new THREE.Color();
    const paintSkyGradient = (a: (typeof todPre)[number], b: (typeof todPre)[number], u: number) => {
      const g = skyCtx.createLinearGradient(0, 0, 0, 48);
      const offsets = [0.0, 0.28, 0.56, 0.8, 1.0];
      for (let i = 0; i < 5; i++) {
        tmpSkyStop.copy(a.stopsC[i]).lerp(b.stopsC[i], u);
        g.addColorStop(offsets[i], '#' + tmpSkyStop.getHexString());
      }
      skyCtx.fillStyle = g;
      skyCtx.fillRect(0, 0, 1, 48);
      skyTex.needsUpdate = true;
    };
    paintSkyGradient(todPre[0], todPre[0], 0);

    function makeNoiseTexture(base: string, fleckA: string, fleckB: string, count: number) {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < count; i++) {
        ctx.globalAlpha = 0.05 + Math.random() * 0.14;
        ctx.fillStyle = Math.random() > 0.5 ? fleckA : fleckB;
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.5, 1 + Math.random() * 2.5);
      }
      ctx.globalAlpha = 0.05;
      ctx.fillStyle = '#000000';
      for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 256, 1);
      ctx.globalAlpha = 1;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
      disposables.push(tex);
      return tex;
    }
    const groundGrain = makeNoiseTexture('#ffffff', '#8a8a7a', '#cfcfc0', 2400);
    groundGrain.repeat.set(48, 48);

    // Real CC0 ambientCG Grass004 photographic color + normal map (optimized 512px JPGs)
    const grassLoader = new THREE.TextureLoader();
    const grassPhoto = grassLoader.load('/textures/grass-color.jpg');
    const grassNormal = grassLoader.load('/textures/grass-normal.jpg');
    grassPhoto.colorSpace = THREE.SRGBColorSpace;
    for (const tex of [grassPhoto, grassNormal]) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(42, 56);
      tex.anisotropy = 8;
      tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), isCoarsePointer ? 4 : 8);
    }
    disposables.push(grassPhoto, grassNormal);
    const canopyTex = grassPhoto;

    function makeGlowTexture(inner: string, outer: string) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, inner);
      g.addColorStop(0.4, outer);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      disposables.push(tex);
      return tex;
    }
    const sunGlowTex = makeGlowTexture('rgba(255,236,190,1)', 'rgba(255,190,110,0.35)');

    const cloudTex = (() => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      for (let i = 0; i < 28; i++) {
        const x = 32 + Math.random() * 192;
        const y = 42 + Math.random() * 44;
        const r = 16 + Math.random() * 30;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,250,238,0.46)');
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
    })();

    function makeWaterTexture() {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      // Natural deeper channel center grading to shallower turquoise edges
      const bg = ctx.createLinearGradient(0, 0, 0, 128);
      bg.addColorStop(0.0, '#4f8c96');
      bg.addColorStop(0.18, '#2d708e');
      bg.addColorStop(0.5, '#1f5a78');
      bg.addColorStop(0.82, '#2d708e');
      bg.addColorStop(1.0, '#4f8c96');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 128);

      // Soft curved ripple bands (no harsh rectangles)
      for (let i = 0; i < 65; i++) {
        const y = 8 + Math.random() * 112;
        const x = Math.random() * 512;
        const w = 32 + Math.random() * 76;
        ctx.strokeStyle = Math.random() > 0.35 ? 'rgba(218,244,252,0.22)' : 'rgba(18,52,70,0.28)';
        ctx.lineWidth = 1.2 + Math.random() * 2.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + w * 0.5, y + (Math.random() - 0.5) * 9, x + w, y);
        ctx.stroke();
      }
      // Delicate sunlit water glints
      for (let i = 0; i < 38; i++) {
        const gx = Math.random() * 512;
        const gy = 18 + Math.random() * 92;
        const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 5 + Math.random() * 8);
        g.addColorStop(0, 'rgba(255,244,210,0.42)');
        g.addColorStop(1, 'rgba(255,244,210,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 10 + Math.random() * 14, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      disposables.push(tex);
      return tex;
    }
    const riverTex = makeWaterTexture();
    const riverShimmerTex = riverTex.clone();
    riverShimmerTex.needsUpdate = true;
    riverShimmerTex.wrapS = riverShimmerTex.wrapT = THREE.RepeatWrapping;
    disposables.push(riverShimmerTex);

    // ---------------------------------------------------------------
    // Lighting
    // ---------------------------------------------------------------
    const hemi = new THREE.HemisphereLight(0xf4f7de, 0x436337, 1.85);
    scene.add(hemi);
    const ambientLight = new THREE.AmbientLight(0xdcebc6, 0.44);
    scene.add(ambientLight);

    const sun = new THREE.DirectionalLight(0xffdca8, 2.9);
    sun.position.set(-42, 32, 12);
    sun.castShadow = !isCoarsePointer;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 260;
    sun.shadow.camera.left = -85;
    sun.shadow.camera.right = 85;
    sun.shadow.camera.top = 85;
    sun.shadow.camera.bottom = -85;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.05;
    scene.add(sun);

    const bounce = new THREE.DirectionalLight(0x9ec4d0, 0.85);
    bounce.position.set(26, 14, -32);
    scene.add(bounce);

    const sunSpriteMat = new THREE.SpriteMaterial({
      map: sunGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0.88,
    });
    const sunCoreMat = new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(255,250,232,1)', 'rgba(255,214,140,0.65)'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0.96,
    });
    disposables.push(sunSpriteMat, sunCoreMat);
    const sunSprite = new THREE.Sprite(sunSpriteMat);
    sunSprite.position.set(58, 76, -296);
    sunSprite.scale.set(108, 108, 1);
    sunSprite.renderOrder = 2;
    const sunCore = new THREE.Sprite(sunCoreMat);
    sunCore.position.set(58, 76, -296);
    sunCore.scale.set(24, 24, 1);
    sunCore.renderOrder = 3;
    scene.add(sunSprite, sunCore);

    // Moon halo & core (rises smoothly as scroll enters dusk → night)
    const moonGlowTex = makeGlowTexture('rgba(220,235,255,0.9)', 'rgba(130,170,235,0.28)');
    const moonCoreTex = makeGlowTexture('rgba(248,252,255,1)', 'rgba(210,228,255,0.55)');
    const moonSpriteMat = new THREE.SpriteMaterial({
      map: moonGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0,
    });
    const moonCoreMat = new THREE.SpriteMaterial({
      map: moonCoreTex,
      transparent: true,
      depthWrite: false,
      fog: false,
      opacity: 0,
    });
    disposables.push(moonSpriteMat, moonCoreMat);
    const moonSprite = new THREE.Sprite(moonSpriteMat);
    moonSprite.position.set(38, 16, -294);
    moonSprite.scale.set(104, 104, 1);
    const moonCore = new THREE.Sprite(moonCoreMat);
    moonCore.position.set(38, 16, -294);
    moonCore.scale.set(18, 18, 1);
    scene.add(moonSprite, moonCore);

    // Star field fading in smoothly through dusk → night
    const STAR_COUNT = isCoarsePointer ? 360 : 680;
    const starPositions = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 520;
      starPositions[i * 3 + 1] = 26 + Math.random() * 132;
      starPositions[i * 3 + 2] = -312 - Math.random() * 58;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf2f7ff,
      size: isCoarsePointer ? 2.1 : 2.5,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
      sizeAttenuation: false,
    });
    disposables.push(starGeo, starMat);
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // ---------------------------------------------------------------
    // Terrain: Smooth Kathmandu Valley bowl + gentle flat-topped Swayambhu hill plateau
    // Zero jagged Math.round cliffs so buildings, temples, and stupa sit flat & grounded.
    const terrainHeight = (x: number, z: number) => {
      const north = THREE.MathUtils.smoothstep(-z, 30, 175);
      // Gentle rolling valley floor (low slope across villages & roads)
      const rolling = Math.sin(x * 0.036) * 1.15 + Math.cos(z * 0.032 + x * 0.018) * 0.85;
      // Soft valley bowl rising smoothly on distant left/right edges
      const sideBowl = THREE.MathUtils.smoothstep(Math.abs(x), 28, 120) * 9.0;
      // Smooth gradual ascent to the northern overlook hill (no steep cliff)
      const hills = north * (Math.sin(x * 0.022 + 1.4) * 1.4 + 4.2);
      const ridge = Math.pow(north, 1.9) * (6.2 + Math.cos(x * 0.035) * 1.2);
      let h = rolling * 0.72 + hills + ridge + sideBowl - 0.35;

      // Gently flatten the Swayambhunath hilltop sanctuary plateau around (0, -176)
      const stupaDist = Math.hypot(x * 0.78, z + 176);
      const plateauBlend = 1 - THREE.MathUtils.smoothstep(stupaDist, 14, 38);
      h = h * (1 - plateauBlend) + 10.6 * plateauBlend;
      return h;
    };

    const MEADOW_DEEP = new THREE.Color(0x327d29);
    const MEADOW_MID = new THREE.Color(0x4a9e33);
    const MEADOW_LIGHT = new THREE.Color(0x63b83c);
    const MUSTARD_GOLD = new THREE.Color(0xd6b84c);
    const HILL_EARTH = new THREE.Color(0x888169);

    function cellHash(cx: number, cz: number): number {
      const v = Math.sin(cx * 127.1 + cz * 311.7) * 43758.5453;
      return v - Math.floor(v);
    }

    // Smooth, higher-res valley mesh (fewer jagged triangles beneath buildings)
    const groundGeo = new THREE.PlaneGeometry(
      320,
      420,
      isCoarsePointer ? 72 : 96,
      isCoarsePointer ? 88 : 120
    );
    const groundPos = groundGeo.attributes.position;
    const colors = new Float32Array(groundPos.count * 3);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < groundPos.count; i++) {
      const x = groundPos.getX(i);
      const y = groundPos.getY(i);
      // World Z of this vertex: plane local (x, y) rotated -90° about X
      // gives z = -y, then mesh offset -85. Heights must be sampled in
      // world coordinates or every placed asset floats/sinks by the offset.
      const worldZ = -y - 85;
      const h = terrainHeight(x, worldZ);
      groundPos.setZ(i, h);

      // Continuous organic green meadow blend (no blocky 9x9 checkerboard or premature rock/snow)
      const n1 = 0.5 + 0.5 * Math.sin(x * 0.045 + worldZ * 0.032);
      const n2 = 0.5 + 0.5 * Math.cos(x * 0.08 - worldZ * 0.065);
      tmpColor.copy(MEADOW_DEEP).lerp(MEADOW_MID, n1).lerp(MEADOW_LIGHT, n2 * 0.48);

      // Subtle warm golden Tori mustard patches only on flat open valley sides
      const fieldNoise = Math.sin(x * 0.09 + 1.1) * Math.cos(worldZ * 0.07 - 0.6);
      const mustardMask =
        THREE.MathUtils.smoothstep(fieldNoise, 0.58, 0.88) *
        THREE.MathUtils.smoothstep(Math.abs(x), 18, 34) *
        (1 - THREE.MathUtils.smoothstep(h, 4.5, 9.0));
      if (mustardMask > 0.001) {
        tmpColor.lerp(MUSTARD_GOLD, mustardMask * 0.45);
      }

      // Very gentle earthy tone on outer upper slopes (snow belongs strictly on himalayas.glb)
      const upperBlend = THREE.MathUtils.smoothstep(h, 11.5, 19.0);
      tmpColor.lerp(HILL_EARTH, upperBlend * 0.32);

      const jitter = 0.96 + cellHash(i, 7) * 0.08;
      colors[i * 3] = tmpColor.r * jitter;
      colors[i * 3 + 1] = tmpColor.g * jitter;
      colors[i * 3 + 2] = tmpColor.b * jitter;
    }

    groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    groundGeo.computeVertexNormals();
    disposables.push(groundGeo);

    const groundMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: grassPhoto,
      normalMap: grassNormal,
      normalScale: new THREE.Vector2(0.52, 0.52),
      flatShading: false,
      roughness: 0.95,
      metalness: 0.0,
    });
    disposables.push(groundMat);

    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, -85);
    ground.receiveShadow = true;
    scene.add(ground);

    // ---------------------------------------------------------------
    // Flight path
    // ---------------------------------------------------------------
    const rawPts: [number, number][] = [
      [0, 36],
      [7, 0],
      [-8, -36],
      [5, -72],
      [-6, -108],
      [3, -140],
      [0, -168],
    ];
    const curve = new THREE.CatmullRomCurve3(
      rawPts.map(([x, z], idx) => {
        const clearance = idx === rawPts.length - 1 ? 3.8 : 2.9;
        return new THREE.Vector3(x, terrainHeight(x, z) + clearance, z);
      })
    );

    const upVec = new THREE.Vector3(0, 1, 0);

    // Sample road (walking centerline) & adjacent river centerlines + collision registry
    const ROAD_OFFSET = 0;
    const ROAD_WIDTH = 5.4;
    const RIVER_OFFSET = -9.8;
    const RIVER_WIDTH = 5.6;

    const riverPts: { x: number; z: number }[] = [];
    const roadPts: { x: number; z: number }[] = [];
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const pt = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tangent, upVec).normalize();
      riverPts.push({ x: pt.x + right.x * RIVER_OFFSET, z: pt.z + right.z * RIVER_OFFSET });
      roadPts.push({ x: pt.x + right.x * ROAD_OFFSET, z: pt.z + right.z * ROAD_OFFSET });
    }

    const worldObstacles: { x: number; z: number; r: number }[] = [];
    const registerObstacle = (x: number, z: number, r: number) => {
      worldObstacles.push({ x, z, r });
    };
    const hitsObstacle = (x: number, z: number, r = 0.8) =>
      worldObstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r);

    const isNearCorridor = (x: number, z: number, pts: { x: number; z: number }[], minDist: number) =>
      pts.some((p) => Math.hypot(p.x - x, p.z - z) < minDist);

    function buildRibbon(offsetSide: number, width: number, yLift: number, material: THREE.Material, taperEnd = false) {
      const segs = 220;
      const positions = new Float32Array((segs + 1) * 2 * 3);
      const uvs = new Float32Array((segs + 1) * 2 * 2);
      const indices: number[] = [];

      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const pt = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t);
        const right = new THREE.Vector3().crossVectors(tangent, upVec).normalize();

        const cxp = pt.x + right.x * offsetSide;
        const czp = pt.z + right.z * offsetSide;
        const wNow = taperEnd ? width * (1 - THREE.MathUtils.smoothstep(t, 0.88, 0.995)) : width;
        const sinkEnd = taperEnd ? THREE.MathUtils.smoothstep(t, 0.9, 1.0) * 0.65 : 0;
        const lx = cxp - right.x * wNow * 0.5;
        const lz = czp - right.z * wNow * 0.5;
        const rx = cxp + right.x * wNow * 0.5;
        const rz = czp + right.z * wNow * 0.5;

        const ch = terrainHeight(cxp, czp);
        const lh = Math.max(terrainHeight(lx, lz), ch - 0.35);
        const rh = Math.max(terrainHeight(rx, rz), ch - 0.35);

        const b = i * 6;
        positions[b] = lx;
        positions[b + 1] = lh + yLift - sinkEnd;
        positions[b + 2] = lz;
        positions[b + 3] = rx;
        positions[b + 4] = rh + yLift - sinkEnd;
        positions[b + 5] = rz;

        const uv = i * 4;
        uvs[uv] = t * 40;
        uvs[uv + 1] = 0;
        uvs[uv + 2] = t * 40;
        uvs[uv + 3] = 1;

        if (i < segs) {
          const c = i * 2;
          indices.push(c, c + 1, c + 2, c + 1, c + 3, c + 2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      disposables.push(geo);

      const mesh = new THREE.Mesh(geo, material);
      mesh.receiveShadow = true;
      return mesh;
    }

    // Soft pebble/sand riverbank underneath the wider river for natural edge blending
    const bankTex = makeNoiseTexture('#7e7869', '#9a927f', '#5f5b4f', 2600);
    const bankMat = new THREE.MeshStandardMaterial({
      map: bankTex,
      roughness: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    disposables.push(bankMat);
    scene.add(buildRibbon(RIVER_OFFSET, RIVER_WIDTH + 3.6, 0.13, bankMat, true));

    // Vivid animated turquoise river with wavy caustic ribbons & whitewater foam edges
    const makeWaterCausticTex = (bright: boolean) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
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
      } else {
        ctx.clearRect(0, 0, 256, 256);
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
        if (x + len > 256) {
          ctx.beginPath();
          ctx.moveTo(x - 256, y);
          ctx.quadraticCurveTo(x - 256 + len * 0.5, y + Math.sin(i * 1.3) * 9, x - 256 + len, y);
          ctx.stroke();
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      disposables.push(tex);
      return tex;
    };
    const riverFlowTex = makeWaterCausticTex(false);
    const riverFoamTex = makeWaterCausticTex(true);
    const riverMat = new THREE.MeshStandardMaterial({
      map: riverFlowTex,
      color: 0x7ae0ff,
      roughness: 0.14,
      metalness: 0.2,
      emissive: new THREE.Color(0x2890c4),
      emissiveIntensity: 0.38,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const riverShimmerMat = new THREE.MeshBasicMaterial({
      map: riverFoamTex,
      color: 0xeefbff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    disposables.push(riverMat, riverShimmerMat);
    scene.add(buildRibbon(RIVER_OFFSET, RIVER_WIDTH, 0.22, riverMat, true));
    scene.add(buildRibbon(RIVER_OFFSET, RIVER_WIDTH * 0.86, 0.27, riverShimmerMat, true));

    const makeRoadTexture = () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      // Weathered charcoal-slate asphalt base
      ctx.fillStyle = '#3d4147';
      ctx.fillRect(0, 0, 256, 256);
      // Subtle aggregate asphalt speckle
      for (let i = 0; i < 3600; i++) {
        const px = Math.random() * 256;
        const py = Math.random() * 256;
        ctx.fillStyle = Math.random() > 0.5 ? '#525760' : '#2b2e33';
        ctx.globalAlpha = 0.35 + Math.random() * 0.35;
        ctx.fillRect(px, py, 2, 2);
      }
      ctx.globalAlpha = 1;
      // Wide feathered earthen dirt-to-gravel shoulders blending softly into meadow grass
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
      // Slightly weathered white edge shoulder lines set cleanly inside the asphalt
      ctx.fillStyle = 'rgba(242,240,232,0.82)';
      ctx.fillRect(0, 36, 256, 6);
      ctx.fillRect(0, 214, 256, 6);
      // Dashed golden-yellow center lane stripe (U runs along road length)
      ctx.fillStyle = 'rgba(244,200,72,0.92)';
      ctx.fillRect(28, 123, 132, 10);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      disposables.push(tex);
      return tex;
    };
    const roadTex = makeRoadTexture();
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.92,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    disposables.push(roadMat);
    scene.add(buildRibbon(ROAD_OFFSET, ROAD_WIDTH, 0.18, roadMat));

    // Open valley & overlook sightline clearings (no floating pins/quads/arrows)
    const parcelCenters: { x: number; z: number; r: number }[] = [
      { x: 0, z: -166, r: 9.5 },
      { x: -12, z: -154, r: 7.5 },
      { x: 12, z: -154, r: 7.5 },
      { x: 0, z: -182, r: 8.5 },
    ];

    // ---------------------------------------------------------------
    // Cohesive GLB-only environment (CC0 Quaternius models)
    // Auto-scaled & grounded via Box3; spacing-checked against overlaps.
    // ---------------------------------------------------------------
    {
      type GlbPlacement = { x: number; z: number; targetHeight: number; yaw: number; sink?: number };
      type SampleOpts = {
        avoidParcels?: boolean;
        nearRiver?: boolean;
        minSpacing?: number;
        maxHeight?: number;
        sink?: number;
      };
      const envLoader = new GLTFLoader();
      const placedHouses: { x: number; z: number }[] = [];
      const placedTrees: { x: number; z: number }[] = [];
      var glbLoadTimers: ReturnType<typeof setTimeout>[] = [];
      let glbQueueDelay = 0;

      // Bright warm-amber lantern glow (crisp core + soft wide halo) & real ground-spill point lights
      const lanternCoreTex = makeGlowTexture('rgba(255,250,225,1)', 'rgba(255,205,112,0.82)');
      const lanternHaloTex = makeGlowTexture('rgba(255,190,92,0.68)', 'rgba(255,120,36,0.16)');
      type NightLantern = {
        coreMat: THREE.SpriteMaterial;
        haloMat: THREE.SpriteMaterial;
        phase: number;
        baseScale: number;
        halo: THREE.Sprite;
        core: THREE.Sprite;
      };
      var nightLanterns: NightLantern[] = [];
      var villageLights: { light: THREE.PointLight; phase: number; maxInt: number }[] = [];

      const addNightLantern = (x: number, y: number, z: number, baseScale = 3.8, phase = 0) => {
        const haloMat = new THREE.SpriteMaterial({
          map: lanternHaloTex,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
          opacity: 0,
        });
        const coreMat = new THREE.SpriteMaterial({
          map: lanternCoreTex,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
          opacity: 0,
        });
        disposables.push(haloMat, coreMat);
        const halo = new THREE.Sprite(haloMat);
        halo.position.set(x, y, z);
        halo.scale.setScalar(baseScale * 1.9);
        const core = new THREE.Sprite(coreMat);
        core.position.set(x, y, z);
        core.scale.setScalar(baseScale * 0.58);
        scene.add(halo, core);
        nightLanterns.push({ coreMat, haloMat, phase, baseScale, halo, core });
      };

      const addVillageLight = (x: number, y: number, z: number, maxInt = 28, distance = 42, phase = 0) => {
        const scaleInt = isCoarsePointer ? maxInt * 0.85 : maxInt;
        const ptLight = new THREE.PointLight(0xffb860, 0, distance, 1.45);
        ptLight.position.set(x, y, z);
        scene.add(ptLight);
        villageLights.push({ light: ptLight, phase, maxInt: scaleInt });
      };

      const placeGlbGroup = (url: string, positions: GlbPlacement[]) => {
        const delay = glbQueueDelay;
        glbQueueDelay += 55;
        glbLoadTimers.push(
          setTimeout(() => {
            envLoader.load(
          url,
          (gltf) => {
            const template = gltf.scene;
            const rawBox = new THREE.Box3().setFromObject(template);
            const rawSize = new THREE.Vector3();
            rawBox.getSize(rawSize);
            const rawHeight = Math.max(rawSize.y, 0.001);
            const rawMinY = rawBox.min.y;

            template.traverse((part) => {
              const mesh = part as THREE.Mesh;
              if (mesh.isMesh) {
                mesh.castShadow = !isCoarsePointer;
                mesh.receiveShadow = true;
                const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
                if (mat && 'roughness' in mat) {
                  mat.roughness = Math.min(Math.max(mat.roughness, 0.65), 0.96);
                }
              }
            });

            for (const p of positions) {
              const instance = template.clone(true);
              const scale = p.targetHeight / rawHeight;
              instance.scale.setScalar(scale);
              instance.rotation.y = p.yaw;
              const y = terrainHeight(p.x, p.z) - rawMinY * scale - (p.sink ?? 0.1);
              instance.position.set(p.x, y, p.z);
              scene.add(instance);
            }
          },
              undefined,
              () => undefined
            );
          }, delay)
        );
      };

      const sampleAlongValley = (
        count: number,
        minOffset: number,
        maxOffset: number,
        heightMin: number,
        heightMax: number,
        seed: number,
        opts: SampleOpts = {}
      ): GlbPlacement[] => {
        const list: GlbPlacement[] = [];
        let guard = 0;
        while (list.length < count && guard++ < count * 28) {
          const i: number = list.length + guard;
          let x;
          let z;
          let yaw;
          if (opts.nearRiver) {
            const rp = riverPts[Math.floor(cellHash(i, seed) * riverPts.length)];
            const angle = cellHash(i, seed + 3) * Math.PI * 2;
            const dist = RIVER_WIDTH * 0.48 + cellHash(i, seed + 7) * 2.4;
            x = rp.x + Math.cos(angle) * dist;
            z = rp.z + Math.sin(angle) * dist;
            yaw = angle;
          } else {
            const t = 0.04 + cellHash(i, seed) * 0.95;
            const pt = curve.getPointAt(t);
            const tan = curve.getTangentAt(t);
            const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
            const side = cellHash(i, seed + 2) > 0.5 ? 1 : -1;
            const offset = minOffset + cellHash(i, seed + 5) * (maxOffset - minOffset);
            x = pt.x + right.x * offset * side;
            z = pt.z + right.z * offset * side;
            yaw = Math.atan2(tan.x, tan.z) + (cellHash(i, seed + 11) - 0.5) * 0.65;
          }

          if (!opts.nearRiver) {
            if (isNearCorridor(x, z, riverPts, RIVER_WIDTH * 0.98)) continue;
            if (isNearCorridor(x, z, roadPts, ROAD_WIDTH * 1.15)) continue;
            if (hitsObstacle(x, z, opts.minSpacing ? 1.8 : 0.9)) continue;
          }
          if (opts.avoidParcels && parcelCenters.some((pc) => Math.hypot(pc.x - x, pc.z - z) < pc.r * 0.96)) {
            continue;
          }
          if (opts.minSpacing) {
            const groupPool = opts.maxHeight === 11 ? placedHouses : placedTrees;
            const minGap = opts.minSpacing;
            if (groupPool.some((p) => Math.hypot(p.x - x, p.z - z) < minGap)) continue;
            if (placedHouses.some((h) => Math.hypot(h.x - x, h.z - z) < 5.5)) continue;
          }
          const h = terrainHeight(x, z);
          if (!opts.nearRiver && h > (opts.maxHeight ?? 14)) continue;

          if (opts.minSpacing) {
            (opts.maxHeight === 11 ? placedHouses : placedTrees).push({ x, z });
          }
          list.push({
            x,
            z,
            targetHeight: heightMin + cellHash(i, seed + 17) * (heightMax - heightMin),
            yaw,
            sink: opts.sink ?? (opts.nearRiver ? 0.16 : 0.12),
          });
        }
        return list;
      };

      // -----------------------------------------------------------
      // Zone 1: Riverbank shoreline rocks, benches facing water & gazebos
      // -----------------------------------------------------------
      const riverRocks1 = sampleAlongValley(isCoarsePointer ? 14 : 18, 0, 0, 0.75, 1.65, 251, { nearRiver: true });
      const riverRocks2 = sampleAlongValley(isCoarsePointer ? 14 : 18, 0, 0, 0.65, 1.45, 263, { nearRiver: true });
      placeGlbGroup('/models/Rock_1.glb', riverRocks1);
      placeGlbGroup('/models/Rock_2.glb', riverRocks2);

      const riverBenches: GlbPlacement[] = [];
      const riverGazebos: GlbPlacement[] = [];
      const benchTs = isCoarsePointer ? [0.14, 0.36, 0.6, 0.82] : [0.1, 0.22, 0.36, 0.5, 0.64, 0.78, 0.88];
      for (const bt of benchTs) {
        const pt = curve.getPointAt(bt);
        const tan = curve.getTangentAt(bt);
        const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
        const benchOff = RIVER_OFFSET + RIVER_WIDTH * 0.5 + 1.55;
        const bx = pt.x + right.x * benchOff;
        const bz = pt.z + right.z * benchOff;
        // Keep bench cleanly off the road edge
        if (isNearCorridor(bx, bz, roadPts, ROAD_WIDTH * 0.65)) continue;
        // Face toward the river
        const yaw = Math.atan2(-right.x, -right.z);
        riverBenches.push({ x: bx, z: bz, targetHeight: 1.0, yaw, sink: 0.06 });
        registerObstacle(bx, bz, 1.5);
      }
      // Kathmandu Valley shared architectural materials & Himalayan range
      var ktmMats = createKathmanduMaterials();
      disposables.push(...ktmMats.disposables);

      const himalayas = buildHimalayanRange(ktmMats, { zBase: -248, width: 220, heightScale: 1.05 });
      
      scene.add(himalayas);

      // Load sculpted TripoSR Himalayan massif (swaps in seamlessly behind the valley)
      var tripoHouseFallbacks: THREE.Object3D[] = [];
      var tripoHousePlacements: TripoGlbPlacement[] = [];
      var tripoPagodaFallbacks: THREE.Object3D[] = [];
      var tripoPagodaPlacements: TripoGlbPlacement[] = [];
      var tripoHimalayaMats: THREE.MeshStandardMaterial[] = [];
      // Game-style loading screen progress reporter (tracks all 4 hero GLBs + safety timer)
      let heroAssetsDone = 0;
      const HERO_TOTAL = 4;
      let worldReadySent = false;
      const reportHeroAsset = (label: string) => {
        heroAssetsDone = Math.min(HERO_TOTAL, heroAssetsDone + 1);
        const progress = Math.round((heroAssetsDone / HERO_TOTAL) * 100);
        window.dispatchEvent(new CustomEvent('kitta:world-progress', { detail: { progress, label } }));
        if (heroAssetsDone >= HERO_TOTAL && !worldReadySent) {
          worldReadySent = true;
          setTimeout(() => window.dispatchEvent(new CustomEvent('kitta:world-ready')), 220);
        }
      };
      glbLoadTimers.push(
        setTimeout(() => {
          if (!worldReadySent) {
            worldReadySent = true;
            window.dispatchEvent(new CustomEvent('kitta:world-progress', { detail: { progress: 100, label: 'Entering valley...' } }));
            window.dispatchEvent(new CustomEvent('kitta:world-ready'));
          }
        }, 5500)
      );

      glbLoadTimers.push(
        setTimeout(() => {
          loadAndSwapTripoGlb(
            envLoader,
            scene,
            '/models/himalayas.glb?v=7',
              [
                { x: -138, y: -6, z: -258, targetHeight: 48, scaleX: 1.65, scaleZ: 1.0, yaw: 0.14, sink: 11.0 },
                { x: 0, y: -2, z: -268, targetHeight: 54, scaleX: 2.15, scaleZ: 1.05, yaw: 0, sink: 12.0 },
                { x: 140, y: -6, z: -256, targetHeight: 52, scaleX: 1.7, scaleZ: 1.0, yaw: -0.14, sink: 11.0 },
              ],
              [himalayas],
              {
                normalMap: ktmMats.peakSnowMat.normalMap ?? undefined,
                normalScale: 1.65,
                uvScale: 3.2,
                colorTint: 0xffffff,
                saturation: 1.0,
                roughness: 0.78,
                emissive: 0x3b4e68,
                emissiveIntensity: 0.22,
                onMaterials: (m) => { tripoHimalayaMats = m; },
              onLoaded: () => reportHeroAsset('Raising Himalayas...'),
              }
            );
          }, 0)
      );

      // Jholunge Pul suspension bridges with prayer flags spanning the valley river
      for (const bt of isCoarsePointer ? [0.34] : [0.24, 0.56]) {
        const pt = curve.getPointAt(bt);
        const tan = curve.getTangentAt(bt);
        const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
        const bx = pt.x + right.x * RIVER_OFFSET;
        const bz = pt.z + right.z * RIVER_OFFSET;
        const bridge = buildSuspensionBridge(ktmMats, RIVER_WIDTH + 4.2, 3.6);
        const bankL = terrainHeight(bx - right.x * (RIVER_WIDTH * 0.6), bz - right.z * (RIVER_WIDTH * 0.6));
        const bankR = terrainHeight(bx + right.x * (RIVER_WIDTH * 0.6), bz + right.z * (RIVER_WIDTH * 0.6));
        bridge.position.set(bx, Math.max(terrainHeight(bx, bz), bankL, bankR) + 0.15, bz);
        bridge.rotation.y = -Math.atan2(right.z, right.x);
        scene.add(bridge);
        addNightLantern(bx, terrainHeight(bx, bz) + 3.4, bz, 4.0, bt * 9);
      }
      placeGlbGroup('/models/Bench_1.glb', riverBenches);

      // -----------------------------------------------------------
      // Zone 2: Three cohesive Nepali hamlets (houses + fences + carts + hay + crops)
      // -----------------------------------------------------------
      const hamlets = [
        { t: 0.14, side: 1, houseOffset: 18 },   // Lower valley hamlet right of road (Morning)
        { t: 0.36, side: -1, houseOffset: 25 },  // Mid-valley river hamlet left across river (Golden Hour)
        { t: 0.58, side: 1, houseOffset: 19 },   // Terraced hillside hamlet right of road (Sunset)
        { t: 0.80, side: -1, houseOffset: 25 },  // Upper foothill hamlet left across river (Dusk)
      ];
      const h1: GlbPlacement[] = [];
      const h2: GlbPlacement[] = [];
      const h3: GlbPlacement[] = [];
      const fences: GlbPlacement[] = [];
      const hays: GlbPlacement[] = [];
      const carts: GlbPlacement[] = [];
      const wheats: GlbPlacement[] = [];
      const corns: GlbPlacement[] = [];

      hamlets.forEach((hamlet, hIdx) => {
        const pt = curve.getPointAt(hamlet.t);
        const tan = curve.getTangentAt(hamlet.t);
        const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
        const baseYaw = Math.atan2(tan.x, tan.z);
        const cx = pt.x + right.x * hamlet.houseOffset * hamlet.side;
        const cz = pt.z + right.z * hamlet.houseOffset * hamlet.side;

        // Arrange 3–4 houses in a calm natural arc around each hamlet center
        const offsets = [
          { dx: 0, dz: 0, type: hIdx % 3 },
          { dx: -11, dz: 8, type: (hIdx + 1) % 3 },
          { dx: 12, dz: -7, type: (hIdx + 2) % 3 },
        ];
        if (!isCoarsePointer) offsets.push({ dx: 6, dz: 13, type: hIdx % 3 });

        for (const o of offsets) {
          const hx = cx + o.dx;
          const hz = cz + o.dz;
          if (isNearCorridor(hx, hz, riverPts, RIVER_WIDTH * 1.05)) continue;
          if (isNearCorridor(hx, hz, roadPts, ROAD_WIDTH * 1.35)) continue;
          if (parcelCenters.some((pc) => Math.hypot(pc.x - hx, pc.z - hz) < pc.r * 0.95)) continue;
          if (hitsObstacle(hx, hz, 4.2)) continue;

          placedHouses.push({ x: hx, z: hz });
          registerObstacle(hx, hz, 4.4);
          const placement: GlbPlacement = {
            x: hx,
            z: hz,
            targetHeight: 3.4 + (o.type === 1 ? 0.5 : 0),
            yaw: baseYaw + (o.dx * 0.03),
            sink: 0.22,
          };
          if (o.type === 0) h1.push(placement);
          else if (o.type === 1) h2.push(placement);
          else h3.push(placement);

          // Warm homestead lantern glowing at dusk & night
          addNightLantern(hx, terrainHeight(hx, hz) + 2.15, hz, 3.8, hIdx * 2.1 + o.dx * 0.3);

          // Yard fence, hay bale & parked cart belonging to the homestead
          fences.push({ x: hx - right.x * 3.8 * hamlet.side, z: hz - right.z * 3.8 * hamlet.side, targetHeight: 1.25, yaw: baseYaw, sink: 0.1 });
          hays.push({ x: hx + right.x * 3.4 * hamlet.side, z: hz + 2.4, targetHeight: 1.15, yaw: baseYaw + 0.4, sink: 0.08 });
        }

        // Soft warm ambient spill from this hamlet's lanterns onto nearby roofs, trees & terrain
        addVillageLight(cx, terrainHeight(cx, cz) + 4.8, cz, 32, 46, hIdx * 1.9);

        // One parked cart near each hamlet's road-facing edge
        carts.push({ x: cx - right.x * 5.8 * hamlet.side, z: cz + 4.2, targetHeight: 1.7, yaw: baseYaw + 0.35, sink: 0.08 });

        // Neat wheat & corn farm rows right beside each hamlet
        const farmRows = isCoarsePointer ? 3 : 5;
        for (let r = 0; r < farmRows; r++) {
          for (let c = 0; c < 2; c++) {
            const fx = cx - right.x * (7.5 + c * 3.2) * hamlet.side + (r - (farmRows - 1) / 2) * 3.0;
            const fz = cz + (r - (farmRows - 1) / 2) * 2.2 - 5.5;
            if (isNearCorridor(fx, fz, riverPts, RIVER_WIDTH * 1.0)) continue;
            if (isNearCorridor(fx, fz, roadPts, ROAD_WIDTH * 1.25)) continue;
            if (hitsObstacle(fx, fz, 1.5)) continue;
            if ((r + hIdx) % 2 === 0) {
              wheats.push({ x: fx, z: fz, targetHeight: 1.25, yaw: baseYaw, sink: 0.06 });
            } else {
              corns.push({ x: fx, z: fz, targetHeight: 1.55, yaw: baseYaw, sink: 0.06 });
            }
          }
        }
      });

      // Authentic Kathmandu Valley Newari brick, ochre plaster & flat-roof houses
      [...h1.map((p) => ({ ...p, v: 0 })), ...h2.map((p) => ({ ...p, v: 1 })), ...h3.map((p) => ({ ...p, v: 2 }))].forEach((hp) => {
        const house = buildKathmanduHouse(ktmMats, hp.v, hp.targetHeight / 3.2);
        const hy = terrainHeight(hp.x, hp.z);
        house.position.set(hp.x, hy - 0.16, hp.z);
        house.rotation.y = hp.yaw;
        scene.add(house);
        tripoHouseFallbacks.push(house);
        tripoHousePlacements.push({ x: hp.x, y: hy, z: hp.z, targetHeight: hp.targetHeight * 1.15, yaw: hp.yaw, sink: 0.22 });
      });
      // Two-tier Newari Pagoda temple anchors in the lower & mid-valley courtyards
      hamlets.slice(0, 2).forEach((hamlet, idx) => {
        const pt = curve.getPointAt(hamlet.t);
        const tan = curve.getTangentAt(hamlet.t);
        const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
        const tx = pt.x + right.x * (hamlet.houseOffset + 12) * hamlet.side;
        const tz = pt.z + right.z * (hamlet.houseOffset + 12) * hamlet.side - 6;
        const pagoda = buildPagodaTemple(ktmMats, 1.05);
        const py = terrainHeight(tx, tz);
        const pYaw = Math.atan2(tan.x, tan.z);
        pagoda.position.set(tx, py - 0.18, tz);
        registerObstacle(tx, tz, 5.4);
        pagoda.rotation.y = pYaw;
        scene.add(pagoda);
        tripoPagodaFallbacks.push(pagoda);
        tripoPagodaPlacements.push({ x: tx, y: py, z: tz, targetHeight: 7.4, yaw: pYaw, sink: 0.22 });
        addNightLantern(tx, terrainHeight(tx, tz) + 3.2, tz, 4.6, 8 + idx * 2.5);
      });
      placeGlbGroup('/models/Fence.glb', fences);

      

      // -----------------------------------------------------------
      // Zone 3: Elevation-banded outer forest & ridge outcrops
      // -----------------------------------------------------------
      const treePerType = isCoarsePointer ? 20 : 30;
      const bushCount = isCoarsePointer ? 28 : 40;

      placeGlbGroup('/models/CommonTree_1.glb', sampleAlongValley(treePerType, 10, 48, 4.5, 6.6, 223, { avoidParcels: true, minSpacing: 6.0, maxHeight: 11.5 }));
      placeGlbGroup('/models/BirchTree_1.glb', sampleAlongValley(treePerType, 22, 48, 4.3, 6.2, 229, { avoidParcels: true, minSpacing: 6.0, maxHeight: 12.0 }));
      placeGlbGroup('/models/PineTree_1.glb', sampleAlongValley(treePerType, 24, 60, 5.4, 8.2, 233, { avoidParcels: true, minSpacing: 6.0, maxHeight: 26.0 }));
      placeGlbGroup('/models/Bush_1.glb', sampleAlongValley(bushCount, 7, 36, 0.9, 1.5, 241, { maxHeight: 22.0 }));
      placeGlbGroup('/models/Rock_3.glb', sampleAlongValley(isCoarsePointer ? 8 : 16, 24, 54, 1.0, 2.3, 271, { avoidParcels: true, maxHeight: 26.0 }));

      // -----------------------------------------------------------
      // Zone 4: Ending Ridge Overlook Sanctuary (camera ends at z ≈ -152 looking toward -170..-225)
      // Directly placed in world coordinates so the closing night vista is ALWAYS rich & framed.
      // -----------------------------------------------------------
      const endHouses1: GlbPlacement[] = [
        { x: -21, z: -170, targetHeight: 3.7, yaw: 0.48, sink: 0.2 },
        { x: 24, z: -186, targetHeight: 3.6, yaw: -0.62, sink: 0.2 },
      ];
      const endHouses2: GlbPlacement[] = [
        { x: 21, z: -168, targetHeight: 4.1, yaw: -0.45, sink: 0.22 },
        { x: -28, z: -192, targetHeight: 4.0, yaw: 0.55, sink: 0.22 },
      ];
      const endHouses3: GlbPlacement[] = [
        { x: -16, z: -198, targetHeight: 3.8, yaw: 0.22, sink: 0.2 },
        { x: 14, z: -206, targetHeight: 3.7, yaw: -0.3, sink: 0.2 },
      ];
      [...endHouses1, ...endHouses2, ...endHouses3].forEach((h, idx) => {
        addNightLantern(h.x, terrainHeight(h.x, h.z) + 2.25, h.z, 4.4, 30 + idx * 1.7);
      });
      // Ending Ridge Sanctuary: authentic Swayambhunath-style hilltop Stupa + KTM flank homes
      [
        ...endHouses1.map((p) => ({ ...p, v: 0 })),
        ...endHouses2.map((p) => ({ ...p, v: 1 })),
        ...endHouses3.map((p) => ({ ...p, v: 2 })),
      ].forEach((hp) => {
        const house = buildKathmanduHouse(ktmMats, hp.v, hp.targetHeight / 3.1);
        const hy = terrainHeight(hp.x, hp.z);
        house.position.set(hp.x, hy - 0.18, hp.z);
        house.rotation.y = hp.yaw;
        scene.add(house);
        tripoHouseFallbacks.push(house);
        tripoHousePlacements.push({ x: hp.x, y: hy, z: hp.z, targetHeight: hp.targetHeight * 1.18, yaw: hp.yaw, sink: 0.24 });
      });

      const stupa = buildStupa(ktmMats, 1.42);
      const stupaZ = -176;
      const stupaY = terrainHeight(0, stupaZ);
      stupa.position.set(0, stupaY, stupaZ);
      stupa.rotation.y = 0; // Buddha eyes face directly toward the approaching camera
      scene.add(stupa);
      registerObstacle(0, stupaZ, 8.2);
      addNightLantern(0, stupaY + 13.6, stupaZ, 3.8, 42);

      // Flanking Newari pagoda shrine at the overlook
      const endPagoda = buildPagodaTemple(ktmMats, 0.95);
      const endPY = terrainHeight(14.5, -170);
      endPagoda.position.set(14.5, endPY - 0.18, -170);
      endPagoda.rotation.y = -0.32;
      scene.add(endPagoda);
      registerObstacle(14.5, -170, 5.2);
      tripoPagodaFallbacks.push(endPagoda);
      tripoPagodaPlacements.push({ x: 14.5, y: endPY, z: -170, targetHeight: 7.0, yaw: -0.32, sink: 0.22 });

      // Swap ALL 3 freshly regenerated, permanently upright & flat-bottomed TripoSR hero GLBs
      glbLoadTimers.push(
        setTimeout(() => {
          loadAndSwapTripoGlb(
            envLoader,
            scene,
            '/models/stupa.glb?v=6',
              [{ x: 0, y: stupaY, z: stupaZ, targetHeight: 13.8, yaw: 0, sink: 0.08 }],
              [stupa],
              {
                bumpMap: ktmMats.stoneMat.bumpMap ?? undefined,
                bumpScale: 0.024,
                uvScale: 3.4,
                roughness: 0.88,
                metalness: 0.06,
                foundationSkirt: true,
                foundationColor: 0x6e6458,
                foundationDepth: 0.28,
                castShadow: !isCoarsePointer,
                onLoaded: () => reportHeroAsset('Placing Swayambhunath Stupa...'),
              }
            );
          }, 0)
      );
        glbLoadTimers.push(
          setTimeout(() => {
            loadAndSwapTripoGlb(
              envLoader,
              scene,
              '/models/newari_pagoda.glb?v=6',
              tripoPagodaPlacements.map((pl) => ({ ...pl, sink: 0.08 })),
              tripoPagodaFallbacks,
              {
                bumpMap: ktmMats.roofTileMat.bumpMap ?? undefined,
                bumpScale: 0.032,
                uvScale: 4.0,
                roughness: 0.9,
                foundationSkirt: true,
                foundationColor: 0x5d5247,
                foundationDepth: 0.36,
                castShadow: !isCoarsePointer,
                onLoaded: () => reportHeroAsset('Carving Newari Pagodas...'),
              }
            );
          }, 0)
      );
        glbLoadTimers.push(
          setTimeout(() => {
            loadAndSwapTripoGlb(
              envLoader,
              scene,
              '/models/newari_house.glb?v=6',
              tripoHousePlacements.map((pl) => ({ ...pl, sink: 0.06 })),
              tripoHouseFallbacks,
              {
                bumpMap: ktmMats.brickMat.bumpMap ?? undefined,
                bumpScale: 0.036,
                uvScale: 3.8,
                roughness: 0.91,
                foundationSkirt: true,
                foundationColor: 0x544a40,
                foundationDepth: 0.42,
                castShadow: !isCoarsePointer,
                onLoaded: () => reportHeroAsset('Opening valley trail...'),
              }
            );
          }, 0)
      );

      // Iconic extra Nepal cultural landmarks: Dharahara tower, Newari Patis, Darchog flag poles & Chaitya path
      const culturalMats = createCulturalPropMats(ktmMats);
      disposables.push(...culturalMats.disposables);

      // Dharahara rising cleanly on the left ridge across the river
      const dhPt = curve.getPointAt(0.84);
      const dhTan = curve.getTangentAt(0.84);
      const dhRight = new THREE.Vector3().crossVectors(dhTan, upVec).normalize();
      const dhX = dhPt.x - dhRight.x * 23;
      const dhZ = dhPt.z - dhRight.z * 23;
      const dharahara = buildDharaharaTower(culturalMats, 17.5);
      dharahara.position.set(dhX, terrainHeight(dhX, dhZ) - 0.15, dhZ);
      scene.add(dharahara);
      addNightLantern(dhX, terrainHeight(dhX, dhZ) + 17.2, dhZ, 3.2, 14.5);
      registerObstacle(dhX, dhZ, 4.2);

      // Newari Pati resting pavilions right beside the road on the right meadow
      for (const patiSpec of [
        { t: 0.31, side: 1, off: 9.0 },
        { t: 0.65, side: 1, off: 9.2 },
      ]) {
        const pt = curve.getPointAt(patiSpec.t);
        const tan = curve.getTangentAt(patiSpec.t);
        const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
        const px = pt.x + right.x * patiSpec.off * patiSpec.side;
        const pz = pt.z + right.z * patiSpec.off * patiSpec.side;
        if (isNearCorridor(px, pz, riverPts, RIVER_WIDTH * 0.9)) continue;
        const pati = buildNewariPati(culturalMats, 1.15);
        pati.position.set(px, terrainHeight(px, pz) - 0.12, pz);
        pati.rotation.y = Math.atan2(-right.x * patiSpec.side, -right.z * patiSpec.side);
        scene.add(pati);
        registerObstacle(px, pz, 3.6);
      }

      // Darchog prayer flag poles flanking the Stupa approach road
      for (const [fx, fz] of [
        [-8.0, -171],
        [8.0, -171],
        [-10.5, -181],
        [10.5, -181],
      ]) {
        const pole = buildPrayerFlagPole(culturalMats, 7.6);
        pole.position.set(fx, terrainHeight(fx, fz) - 0.1, fz);
        pole.rotation.y = fx < 0 ? 0.3 : -0.3;
        scene.add(pole);
        registerObstacle(fx, fz, 1.1);
      }

      // Symmetrical mini Chaityas lining the final sacred road approach to the Stupa
      for (const ct of [0.85, 0.89, 0.93]) {
        const pt = curve.getPointAt(ct);
        const tan = curve.getTangentAt(ct);
        const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
        for (const side of [-1, 1]) {
          const cx = pt.x + right.x * 4.8 * side;
          const cz = pt.z + right.z * 4.8 * side;
          if (isNearCorridor(cx, cz, riverPts, RIVER_WIDTH * 0.8)) continue;
          const ch = buildMiniChaitya(culturalMats, 1.0);
          ch.position.set(cx, terrainHeight(cx, cz) - 0.08, cz);
          scene.add(ch);
          registerObstacle(cx, cz, 1.25);
        }
      }

      // Iconic Nepali Chautaras (Peepal/Banyan resting platforms) & golden Tori mustard / paddy field plots
      const peepalMat = new THREE.MeshStandardMaterial({ color: 0x3f7d32, roughness: 0.92, flatShading: true });
      const mustardMat = new THREE.MeshStandardMaterial({ color: 0xe2bc32, roughness: 0.9, flatShading: false });
      const paddyMat = new THREE.MeshStandardMaterial({ color: 0x5fb03a, roughness: 0.9, flatShading: false });
      const bundMat = new THREE.MeshStandardMaterial({ color: 0x6e5d44, roughness: 0.96 });
      disposables.push(peepalMat, mustardMat, paddyMat, bundMat);

      for (const chSpec of [
        { t: 0.19, side: 1, off: 9.8 },
        { t: 0.50, side: -1, off: 20.0 },
        { t: 0.75, side: 1, off: 10.2 },
      ]) {
        const pt = curve.getPointAt(chSpec.t);
        const tan = curve.getTangentAt(chSpec.t);
        const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
        const cx = pt.x + right.x * chSpec.off * chSpec.side;
        const cz = pt.z + right.z * chSpec.off * chSpec.side;
        const chautara = buildChautara(culturalMats, peepalMat);
        chautara.position.set(cx, terrainHeight(cx, cz) - 0.12, cz);
        chautara.rotation.y = Math.atan2(tan.x, tan.z);
        scene.add(chautara);
        registerObstacle(cx, cz, 3.6);
      }

      // Lush terraced mustard (Tori) & rice paddy plots alongside the road & across the river
      const plotSpecs = [
        { t: 0.24, side: 1, off: 15.5, w: 9.5, d: 7.2, golden: true },
        { t: 0.28, side: 1, off: 23.0, w: 8.5, d: 6.4, golden: false },
        { t: 0.42, side: -1, off: 23.5, w: 10.0, d: 7.0, golden: true },
        { t: 0.53, side: 1, off: 15.5, w: 10.5, d: 7.6, golden: true },
        { t: 0.61, side: 1, off: 24.0, w: 9.0, d: 6.6, golden: false },
        { t: 0.72, side: -1, off: 23.5, w: 10.0, d: 7.0, golden: false },
      ];
      for (const pd of plotSpecs) {
        const pt = curve.getPointAt(pd.t);
        const tan = curve.getTangentAt(pd.t);
        const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
        const px = pt.x + right.x * pd.off * pd.side;
        const pz = pt.z + right.z * pd.off * pd.side;
        if (isNearCorridor(px, pz, riverPts, RIVER_WIDTH * 1.15)) continue;
        if (isNearCorridor(px, pz, roadPts, ROAD_WIDTH * 1.35)) continue;
        const plot = buildNepalFieldPlot(pd.w, pd.d, pd.golden ? mustardMat : paddyMat, bundMat);
        plot.position.set(px, terrainHeight(px, pz) + 0.04, pz);
        plot.rotation.y = Math.atan2(tan.x, tan.z);
        scene.add(plot);
      }

      // Diegetic 3D Nepali trailhead signboards along the valley flight path (steps 02–05)
      var signboardMats: THREE.MeshBasicMaterial[] = [];
      var signboardHitMeshes: THREE.Object3D[] = [];
      // All 6 green-wood signboards positioned directly ahead of each camera chapter stop
      // camT matches page.tsx section centers (0, 0.2, 0.4, 0.6, 0.8, 0.94) so clicking any
      // bottom-dock link glides the camera straight to that readable poster!
      const boardStops = [
        { camT: 0.0, boardT: 0.068, side: 1, off: 4.5 },   // 01 Scope (right roadside, road & river open!)
        { camT: 0.2, boardT: 0.270, side: -1, off: 4.1 },  // 02 Privacy (left riverside shoulder)
        { camT: 0.4, boardT: 0.470, side: 1, off: 4.5 },   // 03 Rules (right roadside)
        { camT: 0.6, boardT: 0.670, side: -1, off: 4.1 },  // 04 Review (left riverside shoulder)
        { camT: 0.8, boardT: 0.865, side: 1, off: 4.5 },   // 05 Guide (right roadside)
        { camT: 0.91, boardT: 0.962, side: -1, off: 4.6 }, // 06 Malpot (left roadside, clear of Stupa!)
      ];
      const boardScale = isCoarsePointer ? 0.56 : 0.66;
      boardStops.forEach((bs, idx) => {
        const def = VALLEY_SIGNBOARDS[idx];
        if (!def) return;
        const pt = curve.getPointAt(bs.boardT);
        const tan = curve.getTangentAt(bs.boardT);
        const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
        // Keep signboards strictly off the paved road even on narrow mobile viewports
        const offDist = isCoarsePointer ? Math.max(bs.off * 0.84, ROAD_WIDTH * 0.5 + 0.85) : bs.off;
        const sx = pt.x + right.x * offDist * bs.side;
        const sz = pt.z + right.z * offDist * bs.side;
        const sy = terrainHeight(sx, sz);
        const bScale = idx === 5 ? boardScale * 0.92 : boardScale;
        const sb = buildValleySignboard(def, {
          woodMat: ktmMats.darkWoodMat,
          roofMat: ktmMats.roofTileMat,
          stoneMat: ktmMats.stoneMat,
        }, bScale, idx);
        // Planted firmly beside the road shoulder (zero floating, never blocks road)
        sb.group.position.set(sx, sy - 0.22, sz);
        // Angle slightly toward the oncoming walker on the road so face reads front-on while standing sideways
        const camStop = curve.getPointAt(bs.camT);
        sb.group.lookAt(camStop.x + right.x * 0.55 * bs.side, sy + 2.35, camStop.z + right.z * 0.55 * bs.side);
        scene.add(sb.group);
        registerObstacle(sx, sz, 2.0);
        signboardMats.push(sb.faceMat);
        signboardHitMeshes.push(...sb.hitMeshes);
        disposables.push(sb.faceMat, sb.texture);
        addNightLantern(sx, sy + bScale * 8.4, sz, 1.15, 22 + idx * 3);
      });

      addVillageLight(-12, terrainHeight(-12, -166) + 5.2, -166, 38, 52, 12.4);
      addVillageLight(14, terrainHeight(14, -172) + 5.2, -172, 38, 52, 15.1);
      addVillageLight(0, terrainHeight(0, -172) + 8.5, -172, 48, 66, 18.2);

      placeGlbGroup('/models/Bench_1.glb', [
        { x: -6.5, z: -160, targetHeight: 1.0, yaw: 0.12, sink: 0.06 },
        { x: 7.5, z: -164, targetHeight: 1.0, yaw: -0.18, sink: 0.06 },
      ]);
      placeGlbGroup('/models/Fence.glb', [
        { x: -17.5, z: -169, targetHeight: 1.25, yaw: 0.45, sink: 0.1 },
        { x: 17.5, z: -167, targetHeight: 1.25, yaw: -0.42, sink: 0.1 },
      ]);

      // Dense ridge treeline, bushes & boulders framing both sides and the far horizon
      const endPines: GlbPlacement[] = [];
      const endBirches: GlbPlacement[] = [];
      const endBushes: GlbPlacement[] = [];
      const endRocks: GlbPlacement[] = [];
      const endTreeTotal = isCoarsePointer ? 32 : 44;
      for (let i = 0; i < endTreeTotal; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const farBand = i >= endTreeTotal * 0.62;
        const tx = farBand
          ? (cellHash(i, 311) - 0.5) * 96
          : side * (16 + cellHash(i, 313) * 34);
        const tz = farBand
          ? -194 - cellHash(i, 317) * 30
          : -152 - cellHash(i, 319) * 52;
        if (parcelCenters.some((pc) => Math.hypot(pc.x - tx, pc.z - tz) < pc.r * 0.95)) continue;
        const placement: GlbPlacement = {
          x: tx,
          z: tz,
          targetHeight: 5.2 + cellHash(i, 323) * 3.8,
          yaw: cellHash(i, 329) * Math.PI * 2,
          sink: 0.14,
        };
        if (i % 3 === 0) endBirches.push(placement);
        else endPines.push(placement);
      }
      const endBushTotal = isCoarsePointer ? 22 : 28;
      for (let i = 0; i < endBushTotal; i++) {
        const bx = (cellHash(i, 331) - 0.5) * 68;
        const bz = -152 - cellHash(i, 337) * 62;
        if (parcelCenters.some((pc) => Math.hypot(pc.x - bx, pc.z - bz) < pc.r * 0.72)) continue;
        endBushes.push({ x: bx, z: bz, targetHeight: 1.0 + cellHash(i, 347) * 0.7, yaw: cellHash(i, 349) * 6.28, sink: 0.08 });
      }
      for (let i = 0; i < (isCoarsePointer ? 10 : 18); i++) {
        const rx = (cellHash(i, 353) - 0.5) * 76;
        const rz = -154 - cellHash(i, 359) * 66;
        if (parcelCenters.some((pc) => Math.hypot(pc.x - rx, pc.z - rz) < pc.r * 0.85)) continue;
        endRocks.push({ x: rx, z: rz, targetHeight: 1.1 + cellHash(i, 367) * 1.8, yaw: cellHash(i, 373) * 6.28, sink: 0.18 });
      }
      placeGlbGroup('/models/PineTree_1.glb', endPines);
      placeGlbGroup('/models/BirchTree_1.glb', endBirches);
      placeGlbGroup('/models/Bush_1.glb', endBushes);
      placeGlbGroup('/models/Rock_3.glb', endRocks);

      // Subtle distant valley lanterns right below the moon for deep night horizon atmosphere
      const distantGlows: [number, number][] = [
        [-34, -210],
        [-10, -218],
        [4, -220],
        [26, -214],
        [38, -206],
      ];
      distantGlows.forEach(([dx, dz], idx) => {
        addNightLantern(dx, terrainHeight(dx, dz) + 2.0, dz, 5.2, 50 + idx * 1.9);
      });
    }
    // ---------------------------------------------------------------
    // Clouds
    // ---------------------------------------------------------------
    const clouds: { sprite: THREE.Sprite; mat: THREE.SpriteMaterial; baseOp: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const baseOp = 0.72 + cellHash(i, 53) * 0.28;
      const mat = new THREE.SpriteMaterial({
        map: cloudTex,
        color: 0xfff8ea,
        transparent: true,
        opacity: 0.56 * baseOp,
        depthWrite: false,
      });
      disposables.push(mat);
      const sprite = new THREE.Sprite(mat);
      const t = i / 12;
      const pt = curve.getPointAt(t);
      sprite.position.set(
        pt.x + (cellHash(i, 59) - 0.5) * 90,
        36 + cellHash(i, 61) * 18,
        pt.z - 25 - cellHash(i, 67) * 40
      );
      const w = 36 + cellHash(i, 71) * 44;
      sprite.scale.set(w, w * 0.42, 1);
      clouds.push({ sprite, mat, baseOp });
      scene.add(sprite);
    }

    // ---------------------------------------------------------------
    // Soaring Himalayan Valley birds (articulated flapping wings, zero tropical GLBs)
    type SoarBird = {
      group: THREE.Group;
      wingL: THREE.Mesh;
      wingR: THREE.Mesh;
      center: THREE.Vector3;
      radiusX: number;
      radiusZ: number;
      speed: number;
      phase: number;
      flapSpeed: number;
      baseY: number;
    };
    const soarBirds: SoarBird[] = [];
    {
      const bodyGeo = new THREE.ConeGeometry(0.12, 0.72, 5);
      bodyGeo.rotateX(Math.PI / 2);
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0.12);
      wingShape.quadraticCurveTo(0.45, 0.24, 0.98, 0.04);
      wingShape.lineTo(0.68, -0.14);
      wingShape.quadraticCurveTo(0.28, -0.12, 0, -0.14);
      wingShape.closePath();
      const wingGeoR = new THREE.ShapeGeometry(wingShape);
      wingGeoR.rotateX(-Math.PI / 2);
      const wingGeoL = wingGeoR.clone();
      wingGeoL.scale(-1, 1, 1);
      const birdMat = new THREE.MeshStandardMaterial({
        color: 0x262b33,
        roughness: 0.78,
        metalness: 0.05,
        side: THREE.DoubleSide,
      });
      disposables.push(bodyGeo, wingGeoR, wingGeoL, birdMat);

      const flockDefs = [
        // Lower river soaring flock (visible right on landing Hero!)
        { t: 0.12, offX: -8, yAdd: 11, rx: 14, rz: 10, count: 4, scale: 1.15 },
        // Mid-valley crossing flock
        { t: 0.36, offX: 6, yAdd: 14, rx: 18, rz: 12, count: 4, scale: 1.0 },
        // Upper valley / Swayambhunath Stupa circling eagles
        { t: 0.78, offX: 0, yAdd: 16, rx: 19, rz: 14, count: isCoarsePointer ? 3 : 6, scale: 1.3 },
      ];
      flockDefs.forEach((f, fi) => {
        const pt = curve.getPointAt(f.t);
        for (let bi = 0; bi < f.count; bi++) {
          const group = new THREE.Group();
          const body = new THREE.Mesh(bodyGeo, birdMat);
          const wingL = new THREE.Mesh(wingGeoL, birdMat);
          const wingR = new THREE.Mesh(wingGeoR, birdMat);
          group.add(body, wingL, wingR);
          const sc = f.scale * (0.85 + cellHash(fi * 10 + bi, 91) * 0.32);
          group.scale.setScalar(sc);
          const cy = terrainHeight(pt.x + f.offX, pt.z) + f.yAdd + cellHash(fi * 10 + bi, 97) * 5.5;
          scene.add(group);
          soarBirds.push({
            group,
            wingL,
            wingR,
            center: new THREE.Vector3(pt.x + f.offX + (bi - f.count * 0.5) * 2.2, cy, pt.z - bi * 1.4),
            radiusX: f.rx + cellHash(fi * 10 + bi, 83) * 6,
            radiusZ: f.rz + cellHash(fi * 10 + bi, 85) * 5,
            speed: 0.28 + cellHash(fi * 10 + bi, 89) * 0.16,
            phase: fi * 2.1 + bi * 0.95,
            flapSpeed: 3.4 + cellHash(fi * 10 + bi, 93) * 1.4,
            baseY: cy,
          });
        }
      });
    }

    // Birds — real bundled GLB models flying their own wing animations
    // ---------------------------------------------------------------
    type GlbBird = {
      model: THREE.Object3D;
      mixer: THREE.AnimationMixer | null;
      center: THREE.Vector3;
      radius: number;
      speed: number;
      phase: number;
      baseY: number;
    };
    const glbBirds: GlbBird[] = [];
    {
      const loader = new GLTFLoader();
      // Tropical bird GLBs removed for authentic Kathmandu Valley aesthetic
      const defs: { url: string; t: number; scale: number }[] = [];
      defs.forEach((def, i) => {
        const pt = curve.getPointAt(def.t);
        const side = i % 2 === 0 ? -1 : 1;
        const center = new THREE.Vector3(pt.x + side * (14 + cellHash(i, 73) * 8), 0, pt.z);
        center.y = terrainHeight(center.x, center.z) + 14.5 + cellHash(i, 79) * 4;
        loader.load(
          def.url,
          (gltf) => {
            const model = gltf.scene;
            model.scale.setScalar(def.scale);
            let mixer: THREE.AnimationMixer | null = null;
            if (gltf.animations.length > 0) {
              mixer = new THREE.AnimationMixer(model);
              mixer.clipAction(gltf.animations[0]).play();
            }
            scene.add(model);
            glbBirds.push({
              model,
              mixer,
              center,
              radius: 5 + cellHash(i, 83) * 6,
              speed: 0.3 + cellHash(i, 89) * 0.25,
              phase: i * 1.4,
              baseY: center.y,
            });
          },
          undefined,
          () => undefined
        );
      });
    }

    // ---------------------------------------------------------------
    // Dust / pollen motes
    // ---------------------------------------------------------------
    const MOTES = isCoarsePointer ? 110 : 340;
    const moteBase = new Float32Array(MOTES * 3);
    const motePhase = new Float32Array(MOTES);
    let motesObj: THREE.Points | undefined;
    let moteMatRef: THREE.PointsMaterial | undefined;
    const pollenColor = new THREE.Color(0xffe9bb);
    const fireflyColor = new THREE.Color(0x9fffa8);
    if (MOTES > 0) {
      const positions = new Float32Array(MOTES * 3);
      for (let i = 0; i < MOTES; i++) {
        const pt = curve.getPointAt(Math.random() * 0.92);
        const x = pt.x + (Math.random() - 0.5) * 34;
        const z = pt.z + (Math.random() - 0.5) * 28;
        const y = terrainHeight(x, z) + 0.8 + Math.random() * 3.5;
        moteBase[i * 3] = x;
        moteBase[i * 3 + 1] = y;
        moteBase[i * 3 + 2] = z;
        motePhase[i] = Math.random() * Math.PI * 2;
        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const moteMat = new THREE.PointsMaterial({
        color: 0xffe9bb,
        size: 0.13,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      });
      disposables.push(moteGeo, moteMat);
      moteMatRef = moteMat;
      motesObj = new THREE.Points(moteGeo, moteMat);
      scene.add(motesObj);
    }

    // ---------------------------------------------------------------
    // Camera flight + animation
    // ---------------------------------------------------------------
    let mouseX = 0;
    let mouseY = 0;

    // Re-query landing sections dynamically so persistent mounts stay accurate
    // across client navigations (e.g. /login -> / or hydration timing).
    let maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    let anchors: number[] = [];

    const refreshScrollMetrics = () => {
      const worldSections = Array.from(document.querySelectorAll<HTMLElement>('[data-world-section]'));
      maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      anchors = worldSections.map((el) => {
        const rect = el.getBoundingClientRect();
        const centeredY = rect.top + window.scrollY + rect.height / 2 - window.innerHeight / 2;
        return Math.min(Math.max(centeredY, 0), maxScroll);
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

    const onMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    let resizeRaf = 0;
    let lastW = window.innerWidth;
    let lastH = window.innerHeight;
    const onResize = () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        refreshScrollMetrics();
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (w === lastW && h === lastH) return;
        lastW = w;
        lastH = h;
        camera.aspect = w / h;
        baseFov = computeBaseFov();
        camera.fov = baseFov;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
    };

    window.addEventListener('resize', onResize);

    // Interactive 3D signboard raycaster (click/tap opens full slide modal on '/')
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const isBlockedTarget = (t: EventTarget | null) =>
      t instanceof Element && Boolean(t.closest('a, button, header, nav, [data-signboard-modal]'));
    const onWorldClick = (ev: MouseEvent) => {
      if (ambientRef.current || signboardHitMeshes.length === 0 || isBlockedTarget(ev.target)) return;
      pointerNdc.x = (ev.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointerNdc.y = -(ev.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(signboardHitMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.signboardIndex;
        if (typeof idx === 'number') {
          window.dispatchEvent(new CustomEvent('kitta:open-signboard', { detail: { index: idx } }));
        }
      }
    };
    const onWorldHover = (ev: PointerEvent) => {
      if (isCoarsePointer || ambientRef.current || signboardHitMeshes.length === 0) return;
      if (isBlockedTarget(ev.target)) {
        document.body.style.cursor = '';
        return;
      }
      pointerNdc.x = (ev.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointerNdc.y = -(ev.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(signboardHitMeshes, false);
      document.body.style.cursor = hits.length > 0 ? 'pointer' : '';
    };
    window.addEventListener('click', onWorldClick);
    window.addEventListener('pointermove', onWorldHover, { passive: true });
    window.addEventListener('orientationchange', onResize);
    window.addEventListener('mousemove', onMouseMove);

    // Content height can change without a window resize (fonts, stats, mobile
    // browser chrome) — keep the scroll mapping in sync.
    const bodyObserver = new ResizeObserver(() => refreshScrollMetrics());
    bodyObserver.observe(document.body);

    // Pause rendering entirely while the tab is hidden (battery + mobile thermals)
    let pageHidden = document.hidden;
    const onVisibilityChange = () => {
      pageHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Reusable vectors — avoid per-frame allocations (GC churn on mobile)
    const camPos = new THREE.Vector3();
    const lookPos = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const runnerPt = new THREE.Vector3();
    const runnerTan = new THREE.Vector3();
    const runnerRight = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const camRight = new THREE.Vector3();
    const curveLen = curve.getLength();
    let walkAmt = 0;

    // Fog removed per user request for crystal-clear valley & Himalayan visibility
    const tmpColorA = new THREE.Color();
    const tmpColorB = new THREE.Color();
    const sunsetHaloColor = new THREE.Color(0xff9c4a);
    let lastSkyTod = -1;
    let firstFramePainted = false;
    let frame = 0;
    let lastTime = performance.now();
    let wasAmbient = ambientRef.current;


    const animate = (time: number) => {
      frame = requestAnimationFrame(animate);
      if (pageHidden) {
        lastTime = time;
        return;
      }
      const delta = Math.min((time - lastTime) * 0.001, 0.05);
      lastTime = time;
      const t = time * 0.001;
      const motion = reducedMotion ? 0 : 1;

      const isAmbient = ambientRef.current;
      if (isAmbient !== wasAmbient) {
        wasAmbient = isAmbient;
        if (!isAmbient) {
          refreshScrollMetrics();
        }
      }
      if (!isAmbient && anchors.length < 2) {
        refreshScrollMetrics();
      }
      const target = isAmbient
        ? (Math.sin(t * 0.025) * 0.5 + 0.5) * 0.58 + 0.06
        : progressAt(window.scrollY);
      // Frame-rate independent damping — same feel at 60/90/120 Hz or 30 fps mobile
      const nextScroll = THREE.MathUtils.damp(currentScroll, target, isAmbient ? 0.85 : 1.55, delta);
      // Cap forward pace so fast wheel flicks feel like a calm walk, never a sprint
      const maxStep = delta * (isAmbient ? 0.04 : 0.13);
      currentScroll += THREE.MathUtils.clamp(nextScroll - currentScroll, -maxStep, maxStep);
      const p = Math.min(currentScroll, 0.915);

      curve.getPointAt(p, camPos);
      curve.getPointAt(Math.min(p + 0.055, 1), lookPos);
      curve.getTangentAt(p, tangent);

      // Grounded first-person walk: scroll-coupled footstep bob & shoulder sway that settle when paused
      // Real arc-length walking kinematics: every scroll step advances exact meters along the road
      const walkSpeed = Math.abs(target - currentScroll);
      const targetWalkAmt = THREE.MathUtils.clamp(walkSpeed * 26, 0, 1) * motion;
      walkAmt = THREE.MathUtils.damp(walkAmt, targetWalkAmt, 7.5, delta);

      const distWalked = p * curveLen;
      // Gimbal-smooth walk feel: gentle, slow rise with zero sharp cusps, sway, or horizon shake
      const stridePhase = distWalked * (Math.PI / 4.2);
      const idleBreath = Math.sin(t * 0.9) * 0.012 * motion * (1 - walkAmt);
      const stepBob = Math.sin(stridePhase) * 0.022 * walkAmt + idleBreath;

      // Keep walker boots rock-steady on the road centerline
      camRight.crossVectors(tangent, worldUp).normalize();
      let wx = camPos.x;
      let wz = camPos.z;
      for (let oi = 0; oi < worldObstacles.length; oi++) {
        const obs = worldObstacles[oi];
        const dx = wx - obs.x;
        const dz = wz - obs.z;
        const d = Math.hypot(dx, dz);
        const minClear = obs.r + 0.9;
        if (d > 0.0001 && d < minClear) {
          const push = minClear - d;
          wx += (dx / d) * push;
          wz += (dz / d) * push;
        }
      }

      const eyeHeight = isCoarsePointer ? 2.45 : 2.75;
      const endBlend = THREE.MathUtils.smoothstep(p, 0.84, 0.94);
      const desiredY = terrainHeight(wx, wz) + eyeHeight + endBlend * 1.15 + stepBob;
      camera.position.set(wx, desiredY, wz);

      // First-person look-ahead along road + gentle mouse head-turn (level horizon)
      const lookX = lookPos.x + camRight.x * (mouseX * 1.35 * motion) - endBlend * 0.9;
      const lookZ = lookPos.z + camRight.z * (mouseX * 1.35 * motion);
      const lookY = terrainHeight(lookPos.x, lookPos.z) + 2.45 + endBlend * 0.85 + mouseY * 0.45 * motion;
      camera.lookAt(lookX, lookY, lookZ);

      // Continuous scroll-driven time-of-day: Day → Golden Hour → Dusk → Starry Night
      // Ambient pages drift gently around warm golden hour ↔ early dusk for cohesive readability.
      const tod = isAmbient
        ? 0.26 + (Math.sin(t * 0.06) * 0.5 + 0.5) * 0.28
        : THREE.MathUtils.clamp(currentScroll, 0, 1);

      let kA = todPre[0];
      let kB = todPre[todPre.length - 1];
      let kU = 0;
      for (let i = 0; i < todPre.length - 1; i++) {
        if (tod >= todPre[i].t && tod <= todPre[i + 1].t) {
          kA = todPre[i];
          kB = todPre[i + 1];
          kU = (tod - kA.t) / Math.max(kB.t - kA.t, 0.0001);
          break;
        }
      }

      if (Math.abs(tod - lastSkyTod) > 0.025) {
        lastSkyTod = tod;
        paintSkyGradient(kA, kB, kU);
      }

      const nightFactor = THREE.MathUtils.smoothstep(tod, 0.52, 0.94);
      const sunVis = 1 - THREE.MathUtils.smoothstep(tod, 0.54, 0.82);
      const moonVis = THREE.MathUtils.smoothstep(tod, 0.56, 0.9);
      const sunPulse = Math.sin(t * 0.55) * motion;

      // Global lights (scene fog disabled)

      hemi.color.copy(kA.hemiSkyC).lerp(kB.hemiSkyC, kU);
      hemi.groundColor.copy(kA.hemiGroundC).lerp(kB.hemiGroundC, kU);
      hemi.intensity = THREE.MathUtils.lerp(kA.hemiInt, kB.hemiInt, kU);

      ambientLight.color.copy(kA.ambC).lerp(kB.ambC, kU);
      ambientLight.intensity = THREE.MathUtils.lerp(kA.ambInt, kB.ambInt, kU);

      renderer.toneMappingExposure = THREE.MathUtils.lerp(kA.exposure, kB.exposure, kU);

      // Sun arc descending gracefully into the right-center Himalayan saddle as you scroll
      // Stays high & unobstructed in upper-right sky during Day/Morning, kisses the crest at Sunset.
      const sunArcT = THREE.MathUtils.clamp(tod / 0.72, 0, 1);
      const sunY = THREE.MathUtils.lerp(76, 20, sunArcT);
      const sunX = THREE.MathUtils.lerp(58, 22, sunArcT);
      sun.color.copy(kA.sunC).lerp(kB.sunC, kU);
      sun.intensity = Math.max(0, THREE.MathUtils.lerp(kA.sunInt, kB.sunInt, kU) + sunPulse * 0.22 * sunVis);
      sun.position.set(sunX * 1.15, Math.max(sunY * 0.65, 6), 14);

      sunSprite.position.set(sunX, sunY, -298);
      sunCore.position.set(sunX, sunY, -298);
      sunSpriteMat.opacity = Math.min(1, (0.58 + sunPulse * 0.06) * sunVis);
      sunCoreMat.opacity = 0.84 * sunVis;
      sunSprite.scale.setScalar(108 + sunPulse * 8);
      sunCore.scale.setScalar(24 + sunPulse * 2);
      // Warm amber tint on sun halo during sunset
      tmpColorA.setHex(0xffffff).lerp(sunsetHaloColor, THREE.MathUtils.smoothstep(tod, 0.2, 0.62));
      sunSpriteMat.color.copy(tmpColorA);

      // Moon arc rising opposite the sun + silver directional rim light
      const moonArc = THREE.MathUtils.smoothstep(tod, 0.48, 1.0);
      const moonX = THREE.MathUtils.lerp(-58, -28, moonArc);
      const moonY = THREE.MathUtils.lerp(36, 102, moonArc);
      moonSprite.position.set(moonX, moonY, -294);
      moonCore.position.set(moonX, moonY, -294);
      moonSpriteMat.opacity = (0.72 + Math.sin(t * 0.4) * 0.08 * motion) * moonVis;
      moonCoreMat.opacity = 0.95 * moonVis;

      bounce.color.copy(kA.moonC).lerp(kB.moonC, kU);
      bounce.intensity = THREE.MathUtils.lerp(kA.moonInt, kB.moonInt, kU);

      // Twinkling stars appear cleanly at dusk & night
      starMat.opacity = Math.min(1, nightFactor * (0.94 + Math.sin(t * 1.35) * 0.08 * motion));

      // Kathmandu Valley night windows, golden stupa sheen, Himalayan sunset alpenglow & flag breeze
      const alpenglow = Math.max(0, 1 - Math.abs(tod - 0.52) / 0.24);
      ktmMats.updateNight(nightFactor, alpenglow, t, motion);
      for (const sm of signboardMats) {
        sm.color.setRGB(1 - nightFactor * 0.14, 1 - nightFactor * 0.18, 1 - nightFactor * 0.24);
      }
      for (const hm of tripoHimalayaMats) {
        hm.emissive.copy(ktmMats.peakSnowMat.emissive);
        hm.emissiveIntensity = 0.18 + alpenglow * 0.45 + nightFactor * 0.32;
      }

      // Bright, warm hamlet & shrine lanterns softly ignite from golden hour → starry night
      const lanternFactor = THREE.MathUtils.smoothstep(tod, 0.36, 0.78);
      for (const l of nightLanterns) {
        const flicker = 0.9 + Math.sin(t * 2.2 + l.phase) * 0.1 * motion;
        l.haloMat.opacity = lanternFactor * 0.88 * flicker;
        l.coreMat.opacity = lanternFactor * 0.98 * flicker;
        l.halo.scale.setScalar(l.baseScale * 1.9 * (0.94 + flicker * 0.14));
        l.core.scale.setScalar(l.baseScale * 0.58 * (0.96 + flicker * 0.08));
      }
      for (const vl of villageLights) {
        const flicker = 0.92 + Math.sin(t * 1.9 + vl.phase) * 0.08 * motion;
        vl.light.intensity = lanternFactor * vl.maxInt * flicker;
      }

      riverFlowTex.offset.x = (riverFlowTex.offset.x - delta * 0.11 * motion) % 1;
      riverFoamTex.offset.x = (riverFoamTex.offset.x - delta * 0.18 * motion) % 1;
      riverFoamTex.offset.y = Math.sin(t * 0.9) * 0.04 * motion;
      riverMat.emissive.copy(kA.riverEmissiveC).lerp(kB.riverEmissiveC, kU);
      riverShimmerMat.color.copy(kA.shimmerC).lerp(kB.shimmerC, kU);
      riverShimmerMat.opacity = 0.38 + Math.sin(t * 1.8) * 0.08 * motion + nightFactor * 0.04;

      tmpColorB.copy(kA.cloudC).lerp(kB.cloudC, kU);
      const baseCloudOp = THREE.MathUtils.lerp(kA.cloudOp, kB.cloudOp, kU);
      for (const cloud of clouds) {
        cloud.mat.color.copy(tmpColorB);
        cloud.mat.opacity = baseCloudOp * cloud.baseOp;
        cloud.sprite.position.x += delta * 0.55 * motion;
        if (cloud.sprite.position.x > 120) cloud.sprite.position.x = -120;
      }

      if (moteMatRef) {
        moteMatRef.color.copy(pollenColor).lerp(fireflyColor, nightFactor);
        moteMatRef.opacity = THREE.MathUtils.lerp(0.42, 0.72, nightFactor);
        moteMatRef.size = THREE.MathUtils.lerp(0.13, 0.2, nightFactor);
      }

      // Soaring Himalayan Valley birds: elliptical flight, banking & gentle wing beats
      const birdVis = 1 - THREE.MathUtils.smoothstep(tod, 0.58, 0.82);
      for (const sb of soarBirds) {
        sb.group.visible = birdVis > 0.02;
        if (!sb.group.visible) continue;
        const ang = t * sb.speed * motion + sb.phase;
        const nx = sb.center.x + Math.cos(ang) * sb.radiusX;
        const nz = sb.center.z + Math.sin(ang) * sb.radiusZ;
        const ny = sb.baseY + Math.sin(ang * 2.0 + sb.phase) * 1.1;
        sb.group.position.set(nx, ny, nz);
        const dx = -Math.sin(ang) * sb.radiusX;
        const dz = Math.cos(ang) * sb.radiusZ;
        sb.group.rotation.y = Math.atan2(dx, dz);
        sb.group.rotation.z = -0.18 * Math.sin(ang * 0.5 + sb.phase);
        // Glide periodically between bursts of wing flaps for natural eagle-like motion
        const glide = 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.65 + sb.phase));
        const flap = Math.sin(t * sb.flapSpeed + sb.phase * 2.1) * 0.58 * glide;
        sb.wingL.rotation.z = -flap;
        sb.wingR.rotation.z = flap;
      }

      // Real GLB birds: circle their centres, face travel direction,
      // wings driven by their own embedded flight animations
      for (const bird of glbBirds) {
        const a = t * bird.speed * motion + bird.phase;
        const nx = bird.center.x + Math.cos(a) * bird.radius;
        const nz = bird.center.z + Math.sin(a) * bird.radius;
        const prevX = bird.model.position.x;
        const prevZ = bird.model.position.z;
        bird.model.position.set(
          nx,
          bird.baseY + Math.sin(t * 0.9 + bird.phase) * 0.5 * motion,
          nz
        );
        if (prevX !== 0 || prevZ !== 0) {
          bird.model.rotation.y = Math.atan2(nx - prevX, nz - prevZ);
        }
        bird.mixer?.update(delta * motion);
      }

      if (motesObj) {
        const posAttr = motesObj.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < MOTES; i++) {
          posAttr.setXYZ(
            i,
            moteBase[i * 3] + Math.sin(t * 0.4 + motePhase[i]) * 0.55 * motion,
            moteBase[i * 3 + 1] + Math.sin(t * 0.3 + motePhase[i] * 1.7) * 0.4 * motion,
            moteBase[i * 3 + 2]
          );
        }
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
      if (!firstFramePainted) {
        firstFramePainted = true;
        renderer.domElement.style.opacity = '1';
        window.dispatchEvent(new CustomEvent('kitta:first-frame'));
        // Capture a pure-3D snapshot once hero GLBs are rendered for 0ms instant paint on refresh
        glbLoadTimers.push(
          setTimeout(() => {
            try {
              renderer.render(scene, camera);
              const snap = renderer.domElement.toDataURL('image/jpeg', 0.55);
              if (snap.length < 260_000) {
                window.sessionStorage.setItem('kitta:valley-snapshot', snap);
              }
            } catch {
              // Ignore storage quota or tainted-canvas errors
            }
          }, 1200)
        );
      }
    };
    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
      glbLoadTimers.forEach((id) => clearTimeout(id));
      cancelAnimationFrame(resizeRaf);
      bodyObserver.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('click', onWorldClick);
      window.removeEventListener('pointermove', onWorldHover);
      document.body.style.cursor = '';
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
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