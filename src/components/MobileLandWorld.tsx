'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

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
    const fog = new THREE.FogExp2(0x8fa88c, 0.0062);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(
      56,
      window.innerWidth / Math.max(window.innerHeight, 1),
      1.0,
      260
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
        stops: ['#1a4f78', '#3c7ba6', '#7ba494', '#d8bc84', '#f2e0b4'],
        fog: '#8fa88c',
        hemiSky: '#f5f8e0',
        hemiGround: '#3e5e33',
        hemiInt: 1.7,
        ambCol: '#dcebc6',
        ambInt: 0.45,
        sunCol: '#ffebc2',
        sunInt: 2.35,
        cloudCol: '#fff8ea',
        cloudOp: 0.56,
        riverEmissive: '#1d5670',
        shimmerCol: '#eef9ff',
        exposure: 1.18,
      },
      {
        t: 0.28,
        stops: ['#1c426b', '#41698f', '#899a86', '#dfb87c', '#f7dfb0'],
        fog: '#a3a782',
        hemiSky: '#fff0cc',
        hemiGround: '#4a5d34',
        hemiInt: 1.5,
        ambCol: '#e6deb8',
        ambInt: 0.42,
        sunCol: '#ffd899',
        sunInt: 2.1,
        cloudCol: '#ffeed2',
        cloudOp: 0.52,
        riverEmissive: '#234a5d',
        shimmerCol: '#fff0c8',
        exposure: 1.14,
      },
      {
        t: 0.54,
        stops: ['#1b2847', '#4f4668', '#b5674e', '#ec8f52', '#ffc578'],
        fog: '#a87054',
        hemiSky: '#ffc48a',
        hemiGround: '#453b2b',
        hemiInt: 1.15,
        ambCol: '#dfad84',
        ambInt: 0.36,
        sunCol: '#ff964f',
        sunInt: 1.65,
        cloudCol: '#ffc194',
        cloudOp: 0.48,
        riverEmissive: '#3c2e40',
        shimmerCol: '#ffc894',
        exposure: 1.1,
      },
      {
        t: 0.78,
        stops: ['#0d1630', '#233156', '#564166', '#9e625e', '#d68968'],
        fog: '#3d3b5c',
        hemiSky: '#8c9bcc',
        hemiGround: '#293040',
        hemiInt: 0.96,
        ambCol: '#848db8',
        ambInt: 0.4,
        sunCol: '#f28252',
        sunInt: 0.65,
        cloudCol: '#a890a8',
        cloudOp: 0.34,
        riverEmissive: '#1d3454',
        shimmerCol: '#d2c8e8',
        exposure: 1.09,
      },
      {
        t: 1.0,
        stops: ['#060c1b', '#0d1b34', '#182f4e', '#244261', '#315370'],
        fog: '#192c46',
        hemiSky: '#7ea6db',
        hemiGround: '#223142',
        hemiInt: 0.98,
        ambCol: '#5f82b3',
        ambInt: 0.48,
        sunCol: '#c6dcff',
        sunInt: 1.35,
        cloudCol: '#4a6382',
        cloudOp: 0.25,
        riverEmissive: '#11304f',
        shimmerCol: '#cbe2ff',
        exposure: 1.12,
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

    const STAR_COUNT = 220;
    const starPos = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 230;
      starPos[i * 3 + 1] = 14 + Math.random() * 78;
      starPos[i * 3 + 2] = -155 - Math.random() * 60;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xeaf2ff,
      size: 2.0,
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
      const north = THREE.MathUtils.smoothstep(-z, 18, 130);
      const valley = Math.min(Math.abs(x) * 0.065, 3.2);
      const rolling = Math.sin(x * 0.09 + 0.3) * 0.8 + Math.cos(z * 0.075) * 0.7;
      const ridge = Math.pow(north, 2.3) * (13.5 + Math.sin(x * 0.11) * 3.4 + Math.cos(z * 0.085) * 1.8);
      let h = rolling * 0.6 + valley + ridge - 1.0;
      // Smooth continuous rolling terraces (no discontinuous Math.round triangle snapping)
      const terraceBlend =
        THREE.MathUtils.smoothstep(-z, 26, 62) * (1 - THREE.MathUtils.smoothstep(-z, 92, 118));
      const gentleStep = h + Math.sin(h * 3.4) * 0.16;
      h = h * (1 - terraceBlend * 0.5) + gentleStep * (terraceBlend * 0.5);
      return h;
    };

    const gGeo = new THREE.PlaneGeometry(126, 196, 48, 60);
    const pos = gGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const fieldPalette = [
      new THREE.Color(0x3f8f45),
      new THREE.Color(0x4ea34b),
      new THREE.Color(0x5eb252),
      new THREE.Color(0x357d3d),
      new THREE.Color(0x6bba56),
    ];
    const cRock = new THREE.Color(0x7c7468);
    const cSnow = new THREE.Color(0xede8dc);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const wz = -y - 68;
      const h = terrainHeight(x, wz);
      pos.setZ(i, h);

      const cx = Math.floor((x + 120) / 8);
      const cz = Math.floor((wz + 180) / 8);
      tmp.copy(fieldPalette[Math.floor(hash(cx, cz) * fieldPalette.length)]);
      if (h > 6.2 && h < 10.5) tmp.lerp(cRock, (h - 6.2) / 4.3);
      else if (h >= 10.5 && h < 14.2) tmp.copy(cRock).lerp(cSnow, Math.max(0, (h - 11.4) / 2.8));
      else if (h >= 14.2) tmp.copy(cSnow);

      const jitter = 0.93 + hash(i, 9) * 0.14;
      cols[i * 3] = tmp.r * jitter;
      cols[i * 3 + 1] = tmp.g * jitter;
      cols[i * 3 + 2] = tmp.b * jitter;
    }
    gGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    gGeo.computeVertexNormals();
    const gMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: false,
      roughness: 0.96,
    });
    disposables.push(gGeo, gMat);
    const ground = new THREE.Mesh(gGeo, gMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, -68);
    scene.add(ground);

    // ---------------------------------------------------------------
    // Pebble riverbank + animated rippled river ribbon
    // ---------------------------------------------------------------
    const riverCenterX = (z: number) => Math.sin(z * 0.062) * 4.4 - 3.2;
    const buildRiverRibbon = (halfWidth: number, yLift: number, mat: THREE.Material) => {
      const segs = 48;
      const rPos = new Float32Array((segs + 1) * 6);
      const rUv = new Float32Array((segs + 1) * 4);
      const rIdx: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const z = 18 - f * 116;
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
      { x: 8.5, z: -8, h: 3.4, yaw: -0.4, sink: 0.18 },
      { x: 14.0, z: -18, h: 3.2, yaw: -0.65, sink: 0.18 },
      { x: -11.5, z: -28, h: 3.5, yaw: 0.45, sink: 0.18 },
      { x: -15.5, z: -40, h: 3.2, yaw: 0.62, sink: 0.18 },
      { x: 10.5, z: -50, h: 3.5, yaw: -0.5, sink: 0.18 },
      { x: 15.5, z: -62, h: 3.3, yaw: -0.35, sink: 0.18 },
      { x: -11.0, z: -76, h: 3.4, yaw: 0.4, sink: 0.18 },
      // Ending ridge vista hamlet (ensures closing night scene is always rich & alive)
      { x: -10.5, z: -98, h: 3.7, yaw: 0.36, sink: 0.2 },
      { x: 9.8, z: -100, h: 3.6, yaw: -0.42, sink: 0.2 },
      { x: -15.5, z: -112, h: 3.8, yaw: 0.28, sink: 0.2 },
      { x: 14.0, z: -116, h: 3.5, yaw: -0.3, sink: 0.2 },
      { x: 0.5, z: -120, h: 3.6, yaw: 0.08, sink: 0.2 },
    ];
    // Stagger GLB parses across frames so mobile main thread never blocks
    const glbTimers: ReturnType<typeof setTimeout>[] = [];
    const scheduleGlbs = (delay: number, url: string, items: Placement[]) => {
      glbTimers.push(setTimeout(() => placeGlbs(url, items), delay));
    };

    housePlacements.forEach((h, i) => {
      addLantern(h.x, terrainHeight(h.x, h.z) + 2.1, h.z, 3.3, i * 1.4);
    });
    scheduleGlbs(0, '/models/House_1.glb', housePlacements);

    // Real stylized pines & leafy trees flanking the valley and framing the horizon
    const pines: Placement[] = [];
    const commons: Placement[] = [];
    const rocks: Placement[] = [];
    for (let i = 0; i < 34; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const farBand = i >= 24;
      const x = farBand ? (hash(i, 17) - 0.5) * 58 : side * (8.5 + hash(i, 3) * 24);
      const z = farBand ? -108 - hash(i, 19) * 26 : 8 - hash(i, 7) * 114;
      if (Math.abs(x - riverCenterX(z)) < 4.5) continue;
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

      fog.color.copy(kA.fogC).lerp(kB.fogC, kU);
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

      const sx = THREE.MathUtils.lerp(-16, -4, THREE.MathUtils.clamp(tod / 0.68, 0, 1));
      const sy = THREE.MathUtils.lerp(36, -5, THREE.MathUtils.clamp(tod / 0.68, 0, 1));
      sunHalo.visible = sunVis > 0.01;
      sunCore.visible = sunVis > 0.01;
      sunHalo.position.set(sx, sy, -172);
      sunCore.position.set(sx, sy, -172);
      sunHaloMat.opacity = sunVis * 0.86;
      sunCoreMat.opacity = sunVis * 0.96;

      const moonArc = THREE.MathUtils.smoothstep(tod, 0.58, 1.0);
      const mx = THREE.MathUtils.lerp(24, 14, moonArc);
      const my = THREE.MathUtils.lerp(4, 34, moonArc);
      moonHalo.visible = moonVis > 0.01;
      moonCore.visible = moonVis > 0.01;
      moonHalo.position.set(mx, my, -168);
      moonCore.position.set(mx, my, -168);
      moonHaloMat.opacity = moonVis * 0.78;
      moonCoreMat.opacity = moonVis * 0.96;

      starMat.opacity = nightFactor * 0.86;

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
