import * as THREE from 'three';

type DisposableItem = { dispose: () => void };

export interface SkyStopKey {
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
}

interface PrecomputedStop extends SkyStopKey {
  fogC: THREE.Color;
  hemiSkyC: THREE.Color;
  hemiGroundC: THREE.Color;
  ambC: THREE.Color;
  sunC: THREE.Color;
  moonC: THREE.Color;
  cloudC: THREE.Color;
  riverEmissiveC: THREE.Color;
  shimmerC: THREE.Color;
  stopCs: THREE.Color[];
}

const TOD_KEYS: SkyStopKey[] = [
  {
    t: 0.0,
    stops: ['#3d8fdd', '#7bbcf0', '#c2e3fa', '#e5f3fc', '#fff9ea'],
    fog: '#cde4f5',
    fogDensity: 0.0024,
    hemiSky: '#d9eeff',
    hemiGround: '#4c7a32',
    hemiInt: 1.55,
    amb: '#e6f0de',
    ambInt: 0.34,
    sunCol: '#fff3d1',
    sunInt: 3.1,
    moonCol: '#b8d4e8',
    moonInt: 0.35,
    cloud: '#ffffff',
    cloudOp: 0.72,
    riverEmissive: '#288ab8',
    shimmer: '#ffffff',
    exposure: 1.08,
  },
  {
    t: 0.22,
    stops: ['#1b72c8', '#479be0', '#89c4ea', '#f2dfb8', '#ffe8b0'],
    fog: '#d9ceb2',
    fogDensity: 0.0026,
    hemiSky: '#d7ecff',
    hemiGround: '#6f7c3c',
    hemiInt: 1.38,
    amb: '#f2e8d2',
    ambInt: 0.3,
    sunCol: '#ffe6b0',
    sunInt: 3.25,
    moonCol: '#a5c2db',
    moonInt: 0.28,
    cloud: '#fff8ea',
    cloudOp: 0.7,
    riverEmissive: '#2d7fa8',
    shimmer: '#fff4d4',
    exposure: 1.06,
  },
  {
    t: 0.42,
    stops: ['#225696', '#5680b8', '#e8a26a', '#f5c07d', '#ffe3a8'],
    fog: '#d9a97c',
    fogDensity: 0.0031,
    hemiSky: '#ffd9b0',
    hemiGround: '#594f2f',
    hemiInt: 1.15,
    amb: '#f5dfc0',
    ambInt: 0.26,
    sunCol: '#ffc878',
    sunInt: 3.45,
    moonCol: '#8fa9c9',
    moonInt: 0.35,
    cloud: '#ffe0b8',
    cloudOp: 0.68,
    riverEmissive: '#8f5d42',
    shimmer: '#ffe0a8',
    exposure: 1.05,
  },
  {
    t: 0.6,
    stops: ['#1e2758', '#4f3a72', '#b85c60', '#e88a5a', '#f9c27a'],
    fog: '#704b5e',
    fogDensity: 0.0035,
    hemiSky: '#d98c7c',
    hemiGround: '#2f2933',
    hemiInt: 0.92,
    amb: '#9c788a',
    ambInt: 0.24,
    sunCol: '#ff8a52',
    sunInt: 2.45,
    moonCol: '#8fb4e0',
    moonInt: 0.55,
    cloud: '#f2a488',
    cloudOp: 0.58,
    riverEmissive: '#4d3659',
    shimmer: '#ffbe82',
    exposure: 1.04,
  },
  {
    t: 0.78,
    stops: ['#0b1330', '#1c2952', '#35406b', '#694e66', '#9e6a6a'],
    fog: '#242c47',
    fogDensity: 0.0039,
    hemiSky: '#6982b8',
    hemiGround: '#1a2030',
    hemiInt: 0.74,
    amb: '#485a82',
    ambInt: 0.22,
    sunCol: '#b87a7a',
    sunInt: 0.55,
    moonCol: '#a8c8f5',
    moonInt: 1.05,
    cloud: '#5f6b94',
    cloudOp: 0.42,
    riverEmissive: '#1d2d4f',
    shimmer: '#a8c8f5',
    exposure: 1.06,
  },
  {
    t: 1.0,
    stops: ['#04091a', '#0a142e', '#132245', '#1d3057', '#263a66'],
    fog: '#0f1b33',
    fogDensity: 0.0041,
    hemiSky: '#5878ad',
    hemiGround: '#101824',
    hemiInt: 0.68,
    amb: '#2b3e66',
    ambInt: 0.22,
    sunCol: '#445577',
    sunInt: 0.1,
    moonCol: '#bfd8ff',
    moonInt: 1.45,
    cloud: '#384c75',
    cloudOp: 0.3,
    riverEmissive: '#102140',
    shimmer: '#bfd8ff',
    exposure: 1.12,
  },
];

function makeRadialGlowTexture(inner: string, outer: string, track: <T extends DisposableItem>(x: T) => T) {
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

/**
 * Generates a lightweight procedural sky-hemisphere PMREM environment map so PBR materials
 * (metal roofs, brass finials, stone, water, foliage) receive realistic sky/ground reflections.
 */
function buildProceduralEnvMap(
  renderer: THREE.WebGLRenderer,
  track: <T extends DisposableItem>(x: T) => T
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(20, 24, 16);
  const pos = skyGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const zenith = new THREE.Color('#5da6ec');
  const horizon = new THREE.Color('#e8f2fb');
  const ground = new THREE.Color('#4a6635');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = pos.getY(i) / 20;
    if (ny >= 0) {
      tmp.copy(horizon).lerp(zenith, Math.pow(ny, 0.65));
    } else {
      tmp.copy(horizon).lerp(ground, Math.min(1, Math.pow(-ny, 0.55)));
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Soft warm solar lobe for natural specular glint on brass & roofs
  const sunLobeGeo = new THREE.SphereGeometry(2.2, 12, 10);
  const sunLobeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 4.0, 3.2) });
  const sunLobe = new THREE.Mesh(sunLobeGeo, sunLobeMat);
  sunLobe.position.set(10, 12, 4);
  envScene.add(sunLobe);

  const rt = pmrem.fromScene(envScene, 0.04);
  skyGeo.dispose();
  skyMat.dispose();
  sunLobeGeo.dispose();
  sunLobeMat.dispose();
  pmrem.dispose();

  track(rt);
  return rt.texture;
}

export interface ValleyEnvironmentRig {
  fog: THREE.FogExp2;
  update: (
    tod: number,
    t: number,
    delta: number,
    motion: number,
    focusX: number,
    focusY: number,
    focusZ: number
  ) => {
    nightFactor: number;
    alpenglow: number;
    riverEmissive: THREE.Color;
    shimmer: THREE.Color;
  };
}

export function createValleyEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isCoarsePointer: boolean,
  track: <T extends DisposableItem>(x: T) => T
): ValleyEnvironmentRig {
  // Real PMREM environment map for PBR reflections & ambient bounce
  scene.environment = buildProceduralEnvMap(renderer, track);
  scene.environmentIntensity = 0.65;

  // Atmospheric distance fog tuned for depth without muddying near landmarks
  const fog = new THREE.FogExp2(0xcde4f5, 0.0024);
  scene.fog = fog;

  // Dynamic sky backdrop canvas
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 1;
  skyCanvas.height = 64;
  const skyCtx = skyCanvas.getContext('2d')!;
  const skyTex = track(new THREE.CanvasTexture(skyCanvas));
  skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;

  const todPre: PrecomputedStop[] = TOD_KEYS.map((k) => ({
    ...k,
    fogC: new THREE.Color(k.fog),
    hemiSkyC: new THREE.Color(k.hemiSky),
    hemiGroundC: new THREE.Color(k.hemiGround),
    ambC: new THREE.Color(k.amb),
    sunC: new THREE.Color(k.sunCol),
    moonC: new THREE.Color(k.moonCol),
    cloudC: new THREE.Color(k.cloud),
    riverEmissiveC: new THREE.Color(k.riverEmissive),
    shimmerC: new THREE.Color(k.shimmer),
    stopCs: k.stops.map((s) => new THREE.Color(s)),
  }));

  const tmpColorA = new THREE.Color();
  const tmpColorB = new THREE.Color();
  const riverEmissiveOut = new THREE.Color();
  const shimmerOut = new THREE.Color();
  const sunsetHaloColor = new THREE.Color(0xff9c4a);

  const paintSkyGradient = (kA: PrecomputedStop, kB: PrecomputedStop, u: number) => {
    const grad = skyCtx.createLinearGradient(0, 0, 0, skyCanvas.height);
    const stopPos = [0, 0.28, 0.54, 0.78, 1];
    for (let i = 0; i < 5; i++) {
      tmpColorA.copy(kA.stopCs[i]).lerp(kB.stopCs[i], u);
      grad.addColorStop(stopPos[i], `#${tmpColorA.getHexString()}`);
    }
    skyCtx.fillStyle = grad;
    skyCtx.fillRect(0, 0, 1, skyCanvas.height);
    skyTex.needsUpdate = true;
  };

  // Lighting rig
  const hemi = new THREE.HemisphereLight(0xd9eeff, 0x4c7a32, 1.55);
  scene.add(hemi);

  const ambientLight = new THREE.AmbientLight(0xe6f0de, 0.34);
  scene.add(ambientLight);

  const sun = new THREE.DirectionalLight(0xfff3d1, 3.1);
  sun.position.set(58, 62, 18);
  sun.castShadow = !isCoarsePointer;
  if (!isCoarsePointer) {
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 220;
    const d = 58;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
  }
  scene.add(sun);
  scene.add(sun.target);

  const bounce = new THREE.DirectionalLight(0xb8d4e8, 0.35);
  bounce.position.set(-48, 26, -120);
  scene.add(bounce);

  // Sun, moon & stars
  const sunGlowTex = makeRadialGlowTexture('rgba(255,250,224,0.95)', 'rgba(255,214,132,0.42)', track);
  const sunCoreTex = makeRadialGlowTexture('rgba(255,255,244,1)', 'rgba(255,235,175,0.6)', track);
  const sunSpriteMat = track(
    new THREE.SpriteMaterial({
      map: sunGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  const sunCoreMat = track(
    new THREE.SpriteMaterial({
      map: sunCoreTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  const sunSprite = new THREE.Sprite(sunSpriteMat);
  const sunCore = new THREE.Sprite(sunCoreMat);
  sunSprite.scale.set(112, 112, 1);
  sunCore.scale.set(26, 26, 1);
  scene.add(sunSprite, sunCore);

  const moonGlowTex = makeRadialGlowTexture('rgba(218,236,255,0.9)', 'rgba(130,175,235,0.28)', track);
  const moonCoreTex = makeRadialGlowTexture('rgba(248,252,255,1)', 'rgba(205,226,255,0.65)', track);
  const moonSpriteMat = track(
    new THREE.SpriteMaterial({
      map: moonGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0,
    })
  );
  const moonCoreMat = track(
    new THREE.SpriteMaterial({
      map: moonCoreTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0,
    })
  );
  const moonSprite = new THREE.Sprite(moonSpriteMat);
  const moonCore = new THREE.Sprite(moonCoreMat);
  moonSprite.scale.set(104, 104, 1);
  moonCore.scale.set(18, 18, 1);
  scene.add(moonSprite, moonCore);

  // Soft drifting Himalayan cloud sprites
  const cloudTex = makeRadialGlowTexture('rgba(255,255,255,0.85)', 'rgba(255,255,255,0.26)', track);
  const clouds: { sprite: THREE.Sprite; mat: THREE.SpriteMaterial; baseOp: number; speed: number }[] = [];
  const cloudCount = isCoarsePointer ? 10 : 18;
  for (let i = 0; i < cloudCount; i++) {
    const baseOp = 0.45 + (i % 4) * 0.1;
    const mat = track(
      new THREE.SpriteMaterial({
        map: cloudTex,
        transparent: true,
        depthWrite: false,
        fog: false,
        opacity: baseOp,
      })
    );
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(
      -170 + (i / cloudCount) * 340 + ((i * 37) % 24) - 12,
      44 + (i % 5) * 9,
      -260 - (i % 4) * 24
    );
    sprite.scale.set(52 + (i % 4) * 18, 16 + (i % 3) * 5, 1);
    scene.add(sprite);
    clouds.push({ sprite, mat, baseOp, speed: 0.45 + (i % 4) * 0.18 });
  }

  // Stars
  const STAR_COUNT = isCoarsePointer ? 340 : 680;
  const starPositions = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 560;
    starPositions[i * 3 + 1] = 28 + Math.random() * 140;
    starPositions[i * 3 + 2] = -320 - Math.random() * 65;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = track(
    new THREE.PointsMaterial({
      color: 0xf2f7ff,
      size: isCoarsePointer ? 2.0 : 2.4,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
      sizeAttenuation: false,
    })
  );
  scene.add(new THREE.Points(starGeo, starMat));

  // Initial paint
  let lastSkyTod = -1;
  paintSkyGradient(todPre[0], todPre[1], 0.1);

  return {
    fog,
    update(tod, t, delta, motion, focusX, focusY, focusZ) {
      const clampedTod = THREE.MathUtils.clamp(tod, 0, 1);
      let kA = todPre[0];
      let kB = todPre[todPre.length - 1];
      let kU = 0;
      for (let i = 0; i < todPre.length - 1; i++) {
        if (clampedTod >= todPre[i].t && clampedTod <= todPre[i + 1].t) {
          kA = todPre[i];
          kB = todPre[i + 1];
          kU = (clampedTod - kA.t) / Math.max(kB.t - kA.t, 0.0001);
          break;
        }
      }

      if (Math.abs(clampedTod - lastSkyTod) > (isCoarsePointer ? 0.03 : 0.01)) {
        lastSkyTod = clampedTod;
        paintSkyGradient(kA, kB, kU);
      }

      fog.color.copy(kA.fogC).lerp(kB.fogC, kU);
      fog.density = THREE.MathUtils.lerp(kA.fogDensity, kB.fogDensity, kU);

      const nightFactor = THREE.MathUtils.smoothstep(clampedTod, 0.52, 0.94);
      const sunVis = 1 - THREE.MathUtils.smoothstep(clampedTod, 0.54, 0.82);
      const moonVis = THREE.MathUtils.smoothstep(clampedTod, 0.56, 0.9);
      const sunPulse = Math.sin(t * 0.55) * motion;

      hemi.color.copy(kA.hemiSkyC).lerp(kB.hemiSkyC, kU);
      hemi.groundColor.copy(kA.hemiGroundC).lerp(kB.hemiGroundC, kU);
      hemi.intensity = THREE.MathUtils.lerp(kA.hemiInt, kB.hemiInt, kU);

      ambientLight.color.copy(kA.ambC).lerp(kB.ambC, kU);
      ambientLight.intensity = THREE.MathUtils.lerp(kA.ambInt, kB.ambInt, kU);
      renderer.toneMappingExposure = THREE.MathUtils.lerp(kA.exposure, kB.exposure, kU);
      scene.environmentIntensity = THREE.MathUtils.lerp(0.72, 0.28, nightFactor);

      // Texel-snap directional shadow frustum to eliminate shadow swimming/shimmering while walking
      const sunArcT = THREE.MathUtils.clamp(clampedTod / 0.72, 0, 1);
      const sunY = THREE.MathUtils.lerp(76, 20, sunArcT);
      const sunX = THREE.MathUtils.lerp(58, 22, sunArcT);
      sun.color.copy(kA.sunC).lerp(kB.sunC, kU);
      sun.intensity = Math.max(0, THREE.MathUtils.lerp(kA.sunInt, kB.sunInt, kU));
      const snap = 2.0; // coarse world-space snap locks shadow edges rock-steady
      const sfX = Math.round(focusX / snap) * snap;
      const sfY = Math.round(focusY / snap) * snap;
      const sfZ = Math.round(focusZ / snap) * snap;
      sun.position.set(sfX + sunX * 0.85, sfY + Math.max(sunY * 0.75, 14), sfZ + 28);
      sun.target.position.set(sfX, sfY, sfZ);
      sun.target.updateMatrixWorld();

      sunSprite.position.set(sunX, sunY, -388);
      sunCore.position.set(sunX, sunY, -388);
      sunSpriteMat.opacity = Math.min(1, (0.58 + sunPulse * 0.06) * sunVis);
      sunCoreMat.opacity = 0.84 * sunVis;
      sunSprite.scale.setScalar(112 + sunPulse * 6);
      sunCore.scale.setScalar(26 + sunPulse * 1.5);
      tmpColorA.setHex(0xffffff).lerp(sunsetHaloColor, THREE.MathUtils.smoothstep(clampedTod, 0.2, 0.62));
      sunSpriteMat.color.copy(tmpColorA);

      const moonArc = THREE.MathUtils.smoothstep(clampedTod, 0.48, 1.0);
      const moonX = THREE.MathUtils.lerp(-58, -28, moonArc);
      const moonY = THREE.MathUtils.lerp(36, 102, moonArc);
      moonSprite.position.set(moonX, moonY, -384);
      moonCore.position.set(moonX, moonY, -384);
      moonSpriteMat.opacity = (0.72 + Math.sin(t * 0.4) * 0.08 * motion) * moonVis;
      moonCoreMat.opacity = 0.95 * moonVis;

      bounce.color.copy(kA.moonC).lerp(kB.moonC, kU);
      bounce.intensity = THREE.MathUtils.lerp(kA.moonInt, kB.moonInt, kU);
      starMat.opacity = Math.min(1, nightFactor * (0.94 + Math.sin(t * 1.35) * 0.08 * motion));

      tmpColorB.copy(kA.cloudC).lerp(kB.cloudC, kU);
      const baseCloudOp = THREE.MathUtils.lerp(kA.cloudOp, kB.cloudOp, kU);
      for (const cloud of clouds) {
        cloud.mat.color.copy(tmpColorB);
        cloud.mat.opacity = baseCloudOp * cloud.baseOp;
        cloud.sprite.position.x += delta * cloud.speed * motion;
        if (cloud.sprite.position.x > 190) cloud.sprite.position.x = -190;
      }

      riverEmissiveOut.copy(kA.riverEmissiveC).lerp(kB.riverEmissiveC, kU);
      shimmerOut.copy(kA.shimmerC).lerp(kB.shimmerC, kU);
      const alpenglow = Math.max(0, 1 - Math.abs(clampedTod - 0.52) / 0.24);
      return { nightFactor, alpenglow, riverEmissive: riverEmissiveOut, shimmer: shimmerOut };
    },
  };
}
