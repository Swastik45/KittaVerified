'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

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
    scene.fog = new THREE.FogExp2(0x738e6c, 0.0044);

    // Portrait phones have a narrow horizontal FOV at 55° vertical, which makes
    // near objects (horses, trees, riverbank) loom huge over the text. Widen the
    // vertical FOV on portrait aspect ratios so the landscape keeps breathing room.
    const computeBaseFov = () => {
      const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
      return aspect < 0.8 ? 70 : 55;
    };
    let baseFov = computeBaseFov();
    const camera = new THREE.PerspectiveCamera(baseFov, window.innerWidth / window.innerHeight, 0.15, 480);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isCoarsePointer,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isCoarsePointer ? 1.15 : 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.shadowMap.enabled = !isCoarsePointer;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    // ---------------------------------------------------------------
    // Procedural textures
    // ---------------------------------------------------------------
    function makeSkyTexture() {
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 512;
      const ctx = c.getContext('2d')!;
      const g = ctx.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0.0, '#0a1b2b');
      g.addColorStop(0.28, '#284c5c');
      g.addColorStop(0.56, '#648563');
      g.addColorStop(0.79, '#c7a66e');
      g.addColorStop(1.0, '#e3ca97');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 4, 512);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      disposables.push(tex);
      return tex;
    }
    scene.background = makeSkyTexture();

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

    // Real grass photo texture (bundled asset) — multiplied over vertex
    // colours, so fields keep their tint but gain photographic grain.
    const grassPhoto = new THREE.TextureLoader().load('/textures/grasslight-big.jpg');
    grassPhoto.colorSpace = THREE.SRGBColorSpace;
    grassPhoto.wrapS = grassPhoto.wrapT = THREE.RepeatWrapping;
    grassPhoto.repeat.set(42, 42);
    grassPhoto.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), isCoarsePointer ? 2 : 8);
    disposables.push(grassPhoto);
    const canopyTex = grassPhoto.clone();
    canopyTex.repeat.set(3, 3);
    canopyTex.needsUpdate = true;
    disposables.push(canopyTex);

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
      c.width = 256;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      const bg = ctx.createLinearGradient(0, 0, 0, 64);
      bg.addColorStop(0.0, '#2f6c88');
      bg.addColorStop(0.5, '#3e84a3');
      bg.addColorStop(1.0, '#2b617b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 64);
      for (let i = 0; i < 160; i++) {
        const rx = Math.random() * 256;
        const ry = Math.random() * 64;
        const rw = 10 + Math.random() * 34;
        const rh = 1 + Math.random() * 1.8;
        ctx.globalAlpha = 0.08 + Math.random() * 0.24;
        ctx.fillStyle = Math.random() > 0.38 ? '#e6f7fc' : '#265870';
        ctx.fillRect(rx, ry, rw, rh);
      }
      // Subtle sunlit sparkle flecks along the current
      for (let i = 0; i < 45; i++) {
        ctx.globalAlpha = 0.16 + Math.random() * 0.32;
        ctx.fillStyle = '#fff3d1';
        ctx.fillRect(Math.random() * 256, Math.random() * 64, 3 + Math.random() * 9, 1);
      }
      ctx.globalAlpha = 1;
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
    const hemi = new THREE.HemisphereLight(0xf1f5d8, 0x436337, 1.8);
    scene.add(hemi);
    scene.add(new THREE.AmbientLight(0xdcebc6, 0.42));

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
    sunSprite.position.set(-28, 44, -225);
    sunSprite.scale.set(145, 145, 1);
    const sunCore = new THREE.Sprite(sunCoreMat);
    sunCore.position.set(-28, 44, -225);
    sunCore.scale.set(42, 42, 1);
    scene.add(sunSprite, sunCore);

    // ---------------------------------------------------------------
    // Terrain: Terai -> terraced hills -> snow ridge
    // ---------------------------------------------------------------
    const terrainHeight = (x: number, z: number) => {
      const north = THREE.MathUtils.smoothstep(-z, 25, 175);
      const rolling = Math.sin(x * 0.05) * 1.0 + Math.cos(z * 0.045 + x * 0.02) * 0.8;
      const hills = north * (Math.sin(x * 0.03 + 1.7) * 3.0 + Math.cos(z * 0.025) * 2.4 + 4.8);
      const ridge = Math.pow(north, 2.8) * (10.5 + Math.sin(x * 0.075) * 2.8 + Math.cos(z * 0.055) * 2.2);
      let h = rolling * 0.65 + hills + ridge - 0.5;
      const terraceBlend =
        THREE.MathUtils.smoothstep(-z, 35, 75) * (1 - THREE.MathUtils.smoothstep(-z, 105, 140));
      const stepped = Math.round(h / 0.85) * 0.85;
      h = h * (1 - terraceBlend * 0.72) + stepped * (terraceBlend * 0.72);
      return h;
    };

    const FIELD_PALETTE = [
      new THREE.Color(0x88c96c),
      new THREE.Color(0xa9d97f),
      new THREE.Color(0xdbc884),
      new THREE.Color(0x76b85e),
      new THREE.Color(0xc2bb74),
      new THREE.Color(0x97cf78),
    ];
    const ROCK = new THREE.Color(0x8d8172);
    const SNOW = new THREE.Color(0xede8dc);

    function cellHash(cx: number, cz: number): number {
      const s = Math.sin(cx * 127.1 + cz * 311.7) * 43758.5453;
      return s - Math.floor(s);
    }

    // Lower tessellation on phones — cuts terrain vertex/fragment cost while
    // keeping the terraced silhouette (terrain is flat-shaded anyway).
    const groundGeo = new THREE.PlaneGeometry(
      320,
      420,
      isCoarsePointer ? 84 : 112,
      isCoarsePointer ? 104 : 140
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

      const cx = Math.floor((x + 200) / 9);
      const cz = Math.floor((worldZ + 220) / 9);
      const field = FIELD_PALETTE[Math.floor(cellHash(cx, cz) * FIELD_PALETTE.length)];
      tmpColor.copy(field);

      const terraceBand = Math.floor(h / 0.85);
      if (h > 2 && h < 11) {
        tmpColor.offsetHSL(0, 0, terraceBand % 2 === 0 ? 0.04 : -0.04);
      }

      if (h >= 2.2 && h < 6) tmpColor.lerp(ROCK, (h - 2.2) / 3.8);
      else if (h >= 6 && h < 13) tmpColor.copy(ROCK).lerp(SNOW, Math.max(0, (h - 9) / 4));
      else if (h >= 13) tmpColor.copy(SNOW);

      const jitter = 0.94 + cellHash(i, 7) * 0.16;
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
      flatShading: true,
      roughness: 0.95,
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
      [0, 30],
      [6, -10],
      [-7, -44],
      [4, -78],
      [-2, -112],
      [0, -142],
    ];
    const curve = new THREE.CatmullRomCurve3(
      rawPts.map(([x, z], idx) => {
        const clearance = idx === rawPts.length - 1 ? 10.5 : 7.8;
        return new THREE.Vector3(x, terrainHeight(x, z) + clearance, z);
      })
    );

    const upVec = new THREE.Vector3(0, 1, 0);

    // Sample river & road centerlines for collision/exclusion checks
    const RIVER_OFFSET = -8.5;
    const RIVER_WIDTH = 3.2;
    const ROAD_OFFSET = 11;
    const ROAD_WIDTH = 1.7;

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

    const isNearCorridor = (x: number, z: number, pts: { x: number; z: number }[], minDist: number) =>
      pts.some((p) => Math.hypot(p.x - x, p.z - z) < minDist);

    function buildRibbon(offsetSide: number, width: number, yLift: number, material: THREE.Material) {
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
        const lx = cxp - right.x * width * 0.5;
        const lz = czp - right.z * width * 0.5;
        const rx = cxp + right.x * width * 0.5;
        const rz = czp + right.z * width * 0.5;

        const ch = terrainHeight(cxp, czp);
        const lh = Math.max(terrainHeight(lx, lz), ch - 0.35);
        const rh = Math.max(terrainHeight(rx, rz), ch - 0.35);

        const b = i * 6;
        positions[b] = lx;
        positions[b + 1] = lh + yLift;
        positions[b + 2] = lz;
        positions[b + 3] = rx;
        positions[b + 4] = rh + yLift;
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

    const riverMat = new THREE.MeshStandardMaterial({
      map: riverTex,
      roughness: 0.18,
      metalness: 0.22,
      emissive: new THREE.Color(0x164156),
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const riverShimmerMat = new THREE.MeshBasicMaterial({
      map: riverShimmerTex,
      color: 0xe6f6ff,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    disposables.push(riverMat, riverShimmerMat);
    scene.add(buildRibbon(RIVER_OFFSET, RIVER_WIDTH, 0.22, riverMat));
    scene.add(buildRibbon(RIVER_OFFSET, RIVER_WIDTH * 0.9, 0.26, riverShimmerMat));

    const roadTex = makeNoiseTexture('#34363a', '#4c4f55', '#232529', 2200);
    roadTex.repeat.set(1, 1);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    disposables.push(roadMat);
    scene.add(buildRibbon(ROAD_OFFSET, ROAD_WIDTH, 0.18, roadMat));

    // ---------------------------------------------------------------
    // Terrain-conforming parcel quads + pins + soft beams
    // ---------------------------------------------------------------
    type ParcelFx = {
      px: number;
      pz: number;
      fill: THREE.MeshBasicMaterial;
      edge: THREE.LineBasicMaterial;
      pin?: THREE.Group;
      pinBaseY: number;
      beam?: THREE.MeshBasicMaterial;
      pinPhase: number;
      segment: number;
    };
    const parcels: ParcelFx[] = [];
    const parcelCenters: { x: number; z: number; r: number }[] = [];

    function buildTerrainQuad(w: number, d: number, cx: number, cz: number, yaw: number) {
      const geo = new THREE.PlaneGeometry(w, d, 4, 4);
      geo.rotateX(-Math.PI / 2);
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const lz = pos.getZ(i);
        const wx = cx + lx * cos - lz * sin;
        const wz = cz + lx * sin + lz * cos;
        pos.setXYZ(i, wx, terrainHeight(wx, wz) + 0.26, wz);
      }
      geo.computeVertexNormals();
      return geo;
    }

    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const pt = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const right = new THREE.Vector3().crossVectors(tangent, upVec).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const offset = 12 + cellHash(i, 3) * 6; // Keep clear of river/road
      const px = pt.x + right.x * offset * side + (cellHash(i, 5) - 0.5) * 2.5;
      const pz = pt.z + right.z * offset * side + (cellHash(i, 9) - 0.5) * 2.5;
      const py = terrainHeight(px, pz);
      if (py > 24.0) continue;
      if (isNearCorridor(px, pz, riverPts, RIVER_WIDTH * 0.9)) continue;

      const w = 5.5 + cellHash(i, 11) * 4.5;
      const d = 4.2 + cellHash(i, 13) * 3.5;
      const yaw = Math.atan2(tangent.x, tangent.z) + (cellHash(i, 17) - 0.5) * 0.4;
      parcelCenters.push({ x: px, z: pz, r: Math.max(w, d) * 0.8 });

      const fillGeo = buildTerrainQuad(w, d, px, pz, yaw);
      const edgeGeo = new THREE.EdgesGeometry(fillGeo);
      disposables.push(fillGeo, edgeGeo);

      const fillMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: 0x7df0c0,
        transparent: true,
        opacity: 0.42,
      });
      disposables.push(fillMat, edgeMat);

      scene.add(new THREE.Mesh(fillGeo, fillMat));
      scene.add(new THREE.LineSegments(edgeGeo, edgeMat));

      let pin: THREE.Group | undefined;
      let beam: THREE.MeshBasicMaterial | undefined;
      const pinBaseY = py + 1.15;

      if (i % 2 === 0) {
        pin = new THREE.Group();
        const headGeo = new THREE.SphereGeometry(0.26, 12, 10);
        const tipGeo = new THREE.ConeGeometry(0.24, 0.72, 10);
        const beamGeo = new THREE.CylinderGeometry(0.14, 0.34, 4.5, 10, 1, true);
        disposables.push(headGeo, tipGeo, beamGeo);

        const pinMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
        beam = new THREE.MeshBasicMaterial({
          color: 0x6ee7b7,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        disposables.push(pinMat, beam);

        const head = new THREE.Mesh(headGeo, pinMat);
        const tip = new THREE.Mesh(tipGeo, pinMat);
        tip.rotation.x = Math.PI;
        tip.position.y = -0.44;
        const beamMesh = new THREE.Mesh(beamGeo, beam);
        beamMesh.position.y = 2.0;

        pin.add(head, tip, beamMesh);
        pin.position.set(px, pinBaseY, pz);
        scene.add(pin);
      }

      parcels.push({
        px,
        pz,
        fill: fillMat,
        edge: edgeMat,
        pin,
        pinBaseY,
        beam,
        pinPhase: i * 1.3,
        segment: t,
      });
    }

    // Closing overlook cluster so the final scroll stop frames verified parcels
    // across the ridge vista instead of an empty end-of-flight horizon.
    const closingSpecs: [number, number, number, number, number][] = [
      [-11, -150, 7.5, 5.2, 0.14],
      [2, -158, 9.0, 6.0, -0.08],
      [14, -148, 6.8, 4.8, 0.2],
    ];
    closingSpecs.forEach(([px, pz, w, d, yaw], idx) => {
      const py = terrainHeight(px, pz);
      parcelCenters.push({ x: px, z: pz, r: Math.max(w, d) * 0.8 });

      const fillGeo = buildTerrainQuad(w, d, px, pz, yaw);
      const edgeGeo = new THREE.EdgesGeometry(fillGeo);
      const headGeo = new THREE.SphereGeometry(0.28, 12, 10);
      const tipGeo = new THREE.ConeGeometry(0.25, 0.76, 10);
      const beamGeo = new THREE.CylinderGeometry(0.16, 0.4, 5.2, 10, 1, true);
      disposables.push(fillGeo, edgeGeo, headGeo, tipGeo, beamGeo);

      const fillMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: 0x7df0c0,
        transparent: true,
        opacity: 0.52,
      });
      const pinMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      const beam = new THREE.MeshBasicMaterial({
        color: 0x6ee7b7,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      disposables.push(fillMat, edgeMat, pinMat, beam);

      scene.add(new THREE.Mesh(fillGeo, fillMat));
      scene.add(new THREE.LineSegments(edgeGeo, edgeMat));

      const pin = new THREE.Group();
      const head = new THREE.Mesh(headGeo, pinMat);
      const tip = new THREE.Mesh(tipGeo, pinMat);
      tip.rotation.x = Math.PI;
      tip.position.y = -0.46;
      const beamMesh = new THREE.Mesh(beamGeo, beam);
      beamMesh.position.y = 2.3;
      pin.add(head, tip, beamMesh);
      const pinBaseY = py + 1.25;
      pin.position.set(px, pinBaseY, pz);
      scene.add(pin);

      parcels.push({
        px,
        pz,
        fill: fillMat,
        edge: edgeMat,
        pin,
        pinBaseY,
        beam,
        pinPhase: 20 + idx * 1.4,
        segment: 0.94,
      });
    });

    // ---------------------------------------------------------------
    // Trees — rounded low-poly canopies, shorter trunks, corridor-safe
    // ---------------------------------------------------------------
    {
      const COUNT = isCoarsePointer ? 300 : 400;
      const trunkGeo = new THREE.CylinderGeometry(0.07, 0.13, 1.15, 6);
      const canopyGeo = new THREE.IcosahedronGeometry(0.85, 1);
      disposables.push(trunkGeo, canopyGeo);

      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5a3d, roughness: 1 });
      const canopyMat = new THREE.MeshStandardMaterial({ map: canopyTex, roughness: 0.92, flatShading: true });
      disposables.push(trunkMat, canopyMat);

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, COUNT);
      const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, COUNT);
      trunks.castShadow = true;
      trunks.receiveShadow = true;
      canopies.castShadow = true;
      canopies.receiveShadow = true;

      const dummy = new THREE.Object3D();
      const treeColor = new THREE.Color();
      const teraiGreen = new THREE.Color(0x6eb856);
      const hillOlive = new THREE.Color(0x4b8c4c);
      const alpinePine = new THREE.Color(0x36694c);
      const snowTint = new THREE.Color(0xc5d1c7);

      let placed = 0;
      let guard = 0;
      while (placed < COUNT && guard++ < COUNT * 40) {
        const t = Math.random();
        const pt = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t);
        const right = new THREE.Vector3().crossVectors(tangent, upVec).normalize();
        const side = Math.random() > 0.5 ? 1 : -1;
        const spread = 8 + Math.pow(Math.random(), 1.35) * 38;
        const x = pt.x + right.x * spread * side + (Math.random() - 0.5) * 6;
        const z = pt.z + right.z * spread * side + (Math.random() - 0.5) * 6;
        const h = terrainHeight(x, z);

        if (h > 11.8) continue;
        if (isNearCorridor(x, z, riverPts, RIVER_WIDTH * 0.85)) continue;
        if (isNearCorridor(x, z, roadPts, ROAD_WIDTH * 1.15)) continue;
        if (parcelCenters.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) continue;

        const elevFactor = THREE.MathUtils.clamp(h / 11.8, 0, 1);
        const s = (0.8 + Math.random() * 1.1) * (1 - elevFactor * 0.22);

        // Sink trunk slightly into terrain so slopes never leave floating bases
        dummy.position.set(x, h + 0.35 * s, z);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        trunks.setMatrixAt(placed, dummy.matrix);

        dummy.position.set(x, h + 1.35 * s, z);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        dummy.scale.set(s * 1.05, s * (0.82 + Math.random() * 0.2), s * 1.05);
        dummy.updateMatrix();
        canopies.setMatrixAt(placed, dummy.matrix);

        if (elevFactor < 0.4) {
          treeColor.copy(teraiGreen).lerp(hillOlive, elevFactor / 0.4);
        } else if (elevFactor < 0.8) {
          treeColor.copy(hillOlive).lerp(alpinePine, (elevFactor - 0.4) / 0.4);
        } else {
          treeColor.copy(alpinePine).lerp(snowTint, (elevFactor - 0.8) / 0.2);
        }
        treeColor.multiplyScalar(0.9 + cellHash(placed, 91) * 0.2);
        canopies.setColorAt(placed, treeColor);

        placed++;
      }

      trunks.count = placed;
      canopies.count = placed;
      trunks.instanceMatrix.needsUpdate = true;
      canopies.instanceMatrix.needsUpdate = true;
      if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
      scene.add(trunks, canopies);
    }

    // ---------------------------------------------------------------
    // Village houses — strictly outside river, road & parcels
    // ---------------------------------------------------------------
    {
      const HOUSE_COUNT = 60;
      const baseGeo = new THREE.BoxGeometry(1, 0.95, 0.85);
      const roofGeo = new THREE.ConeGeometry(0.85, 0.55, 4);
      disposables.push(baseGeo, roofGeo);

      const baseMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
      const roofMat = new THREE.MeshStandardMaterial({
        color: 0x9a5b43,
        roughness: 0.95,
        flatShading: true,
      });
      disposables.push(baseMat, roofMat);

      const bases = new THREE.InstancedMesh(baseGeo, baseMat, HOUSE_COUNT);
      const roofs = new THREE.InstancedMesh(roofGeo, roofMat, HOUSE_COUNT);
      bases.castShadow = true;
      bases.receiveShadow = true;
      roofs.castShadow = true;

      const dummy = new THREE.Object3D();
      const houseColor = new THREE.Color();
      const palette = [0xe8e0cc, 0xd8c9a8, 0xcbb59a, 0xf0e9d8];

      let placed = 0;
      let guard = 0;
      while (placed < HOUSE_COUNT && guard++ < HOUSE_COUNT * 20) {
        const cluster = placed % 6;
        const ct = 0.06 + cluster * 0.14 + Math.random() * 0.07;
        const pt = curve.getPointAt(Math.min(ct, 0.9));
        const tangent = curve.getTangentAt(Math.min(ct, 0.9));
        const right = new THREE.Vector3().crossVectors(tangent, upVec).normalize();
        const side = cluster % 2 === 0 ? 1 : -1;
        const cxp = pt.x + right.x * (12 + Math.random() * 8) * side;
        const czp = pt.z + right.z * (12 + Math.random() * 8) * side;
        const hx = cxp + (Math.random() - 0.5) * 7;
        const hz = czp + (Math.random() - 0.5) * 7;
        const hy = terrainHeight(hx, hz);

        if (hy > 10.2) continue;
        if (isNearCorridor(hx, hz, riverPts, RIVER_WIDTH * 1.15)) continue;
        if (isNearCorridor(hx, hz, roadPts, ROAD_WIDTH * 1.45)) continue;
        if (parcelCenters.some((p) => Math.hypot(p.x - hx, p.z - hz) < p.r * 0.9)) continue;

        const s = 0.78 + Math.random() * 0.55;
        const yaw = Math.random() * Math.PI;

        dummy.position.set(hx, hy + 0.16 * s, hz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        bases.setMatrixAt(placed, dummy.matrix);
        bases.setColorAt(placed, houseColor.setHex(palette[Math.floor(Math.random() * palette.length)]));

        dummy.position.set(hx, hy + 0.88 * s, hz);
        dummy.rotation.set(0, yaw + Math.PI / 4, 0);
        dummy.updateMatrix();
        roofs.setMatrixAt(placed, dummy.matrix);
        placed++;
      }

      bases.count = placed;
      roofs.count = placed;
      bases.instanceMatrix.needsUpdate = true;
      roofs.instanceMatrix.needsUpdate = true;
      if (bases.instanceColor) bases.instanceColor.needsUpdate = true;
      scene.add(bases, roofs);
    }

    // Single bundled GLB horse galloping naturally along the full valley road
    type Runner = {
      model: THREE.Object3D;
      mixer: THREE.AnimationMixer | null;
      t: number;
      dir: number;
      speed: number;
      minT: number;
      maxT: number;
      yaw: number;
    };
    const runners: Runner[] = [];
    {
      const loader = new GLTFLoader();
      const spots = [{ t: 0.18, scale: 0.012, speed: 0.036 }];
      for (const spot of spots) {
        loader.load(
          '/models/Horse.glb',
          (gltf) => {
            const model = gltf.scene;
            model.scale.setScalar(spot.scale);
            model.traverse((part) => {
              const mesh = part as THREE.Mesh;
              mesh.castShadow = true;
            });
            let mixer: THREE.AnimationMixer | null = null;
            if (gltf.animations.length > 0) {
              mixer = new THREE.AnimationMixer(model);
              const action = mixer.clipAction(gltf.animations[0]);
              action.timeScale = 1.15;
              action.play();
            }
            scene.add(model);
            runners.push({
              model,
              mixer,
              t: spot.t,
              dir: 1,
              speed: spot.speed,
              minT: 0.06,
              maxT: 0.88,
              yaw: 0,
            });
          },
          undefined,
          () => undefined
        );
      }
    }

    // ---------------------------------------------------------------
    // Clouds
    // ---------------------------------------------------------------
    const clouds: THREE.Sprite[] = [];
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.45 + cellHash(i, 53) * 0.25,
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
      clouds.push(sprite);
      scene.add(sprite);
    }

    // ---------------------------------------------------------------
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
      const defs = [
        { url: '/models/Parrot.glb', t: 0.16, scale: 0.03 },
        { url: '/models/Flamingo.glb', t: 0.4, scale: 0.032 },
        { url: '/models/Stork.glb', t: 0.6, scale: 0.034 },
        { url: '/models/Parrot.glb', t: 0.8, scale: 0.027 },
      ];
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
    const MOTES = 340;
    const moteBase = new Float32Array(MOTES * 3);
    const motePhase = new Float32Array(MOTES);
    // Skipped entirely on phones — they were the most fragment-heavy filler
    // and are barely visible on a small screen.
    let motesObj: THREE.Points | undefined;
    if (!isCoarsePointer) {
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
      currentScroll = THREE.MathUtils.damp(currentScroll, target, isAmbient ? 1.4 : 5.5, delta);
      const p = Math.min(currentScroll, 0.94);

      curve.getPointAt(p, camPos);
      curve.getPointAt(Math.min(p + 0.045, 1), lookPos);
      curve.getTangentAt(p, tangent);
      const bob = Math.sin(t * 0.55) * 0.25 * motion;

      const floorY = terrainHeight(camPos.x, camPos.z) + 5.2;
      const desiredY = Math.max(camPos.y + mouseY * 0.55 * motion + bob, floorY);

      camera.position.set(camPos.x + mouseX * 0.9 * motion, desiredY, camPos.z);
      camera.lookAt(lookPos.x, Math.max(lookPos.y - 1.4, terrainHeight(lookPos.x, lookPos.z) + 1.2), lookPos.z);
      camera.rotation.z += -tangent.x * 0.11 * motion;

      for (const parcel of parcels) {
        const d = p - parcel.segment;
        const glow = Math.exp(-(d * d) / (2 * 0.055 * 0.055));
        const camDist = Math.hypot(camera.position.x - parcel.px, camera.position.z - parcel.pz);
        const nearFade = THREE.MathUtils.smoothstep(camDist, 6, 18);

        parcel.fill.opacity = (0.14 + glow * 0.42) * nearFade;
        parcel.edge.opacity = (0.3 + glow * 0.55) * nearFade;
        if (parcel.beam) parcel.beam.opacity = glow * 0.24 * nearFade;
        if (parcel.pin) {
          parcel.pin.position.y = parcel.pinBaseY + Math.sin(t * 1.8 + parcel.pinPhase) * 0.16 * motion;
          const s = Math.min(1 + glow * 0.22 + Math.sin(t * 2 + parcel.pinPhase) * 0.03 * motion, 1.25);
          parcel.pin.scale.setScalar(s);
        }
      }

      riverTex.offset.x = (riverTex.offset.x - delta * 0.048 * motion) % 1;
      riverShimmerTex.offset.x = (riverShimmerTex.offset.x - delta * 0.082 * motion) % 1;
      riverShimmerTex.offset.y = Math.sin(t * 0.65) * 0.06 * motion;
      riverShimmerMat.opacity = 0.16 + Math.sin(t * 1.15) * 0.06 * motion;

      // Visible peaceful sunlit breathing + gentle halo drift
      const sunPulse = Math.sin(t * 0.55) * motion;
      sun.intensity = 2.65 + sunPulse * 0.35;
      sunSpriteMat.opacity = 0.78 + sunPulse * 0.16;
      sunSprite.scale.setScalar(142 + sunPulse * 14);
      sunCore.scale.setScalar(40 + sunPulse * 5);

      for (const cloud of clouds) {
        cloud.position.x += delta * 0.55 * motion;
        if (cloud.position.x > 120) cloud.position.x = -120;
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

      // Single horse gallops smoothly along the full road with natural pace and turns
      for (const runner of runners) {
        runner.t += runner.dir * runner.speed * delta * motion;
        if (runner.t > runner.maxT) {
          runner.t = runner.maxT;
          runner.dir = -1;
        } else if (runner.t < runner.minT) {
          runner.t = runner.minT;
          runner.dir = 1;
        }
        curve.getPointAt(runner.t, runnerPt);
        curve.getTangentAt(runner.t, runnerTan);
        runnerRight.crossVectors(runnerTan, worldUp).normalize();
        const hx = runnerPt.x + runnerRight.x * ROAD_OFFSET;
        const hz = runnerPt.z + runnerRight.z * ROAD_OFFSET;
        runner.model.position.set(hx, terrainHeight(hx, hz) + 0.22, hz);
        const targetYaw = Math.atan2(runnerTan.x * runner.dir, runnerTan.z * runner.dir);
        const diff = Math.atan2(Math.sin(targetYaw - runner.yaw), Math.cos(targetYaw - runner.yaw));
        runner.yaw += diff * Math.min(1, delta * 5.0);
        runner.model.rotation.y = runner.yaw;
        runner.mixer?.update(delta * motion * 2.2);
      }

      if (motesObj && !isCoarsePointer) {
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
    };
    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(resizeRaf);
      bodyObserver.disconnect();
      window.removeEventListener('resize', onResize);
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