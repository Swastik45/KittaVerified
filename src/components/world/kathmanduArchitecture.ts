import * as THREE from 'three';

export interface ArchMaterials {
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
  steelMat: THREE.MeshStandardMaterial;
  tankMat: THREE.MeshStandardMaterial;
  disposables: { dispose: () => void }[];
}

export interface KathmanduArchitectureOptions {
  flagSegments?: number;
  proceduralTextures?: boolean;
  anisotropy?: number;
  buildPrayerFlagString?: (
    mats: ArchMaterials,
    start: THREE.Vector3,
    end: THREE.Vector3,
    sag: number,
    spacing: number
  ) => THREE.Object3D;
}

interface AssemblyCtx {
  root: THREE.Group;
  disposables: { dispose: () => void }[];
  geo<T extends THREE.BufferGeometry>(g: T): T;
  mesh(
    g: THREE.BufferGeometry,
    mat: THREE.Material | THREE.Material[],
    opts?: {
      pos?: [number, number, number];
      rot?: [number, number, number];
      scale?: [number, number, number];
      castShadow?: boolean;
      receiveShadow?: boolean;
    }
  ): THREE.Mesh;
}

function createAssemblyCtx(disposables: { dispose: () => void }[]): AssemblyCtx {
  const root = new THREE.Group();
  return {
    root,
    disposables,
    geo(g) {
      disposables.push(g);
      return g;
    },
    mesh(g, mat, opts = {}) {
      const m = new THREE.Mesh(g, mat);
      if (opts.pos) m.position.set(...opts.pos);
      if (opts.rot) m.rotation.set(...opts.rot);
      if (opts.scale) m.scale.set(...opts.scale);
      m.castShadow = opts.castShadow ?? true;
      m.receiveShadow = opts.receiveShadow ?? true;
      root.add(m);
      return m;
    },
  };
}

function makeBrickTextureSet(anisotropy: number, disposables: { dispose: () => void }[]) {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = albedoCanvas.height = 512;
  const aCtx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;

  aCtx.fillStyle = '#58443a';
  aCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, 512, 512);

  const rows = 32;
  const cols = 16;
  const rh = 512 / rows;
  const cw = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const seed = Math.sin(r * 19.3 + c * 7.1) * 0.5 + 0.5;
      const base = 135 + Math.floor(seed * 48);
      aCtx.fillStyle = `rgb(${base + 26}, ${Math.floor(base * 0.52)}, ${Math.floor(base * 0.42)})`;
      aCtx.fillRect(c * cw + offset + 1, r * rh + 1, cw - 2, rh - 2);

      const hSeed = Math.cos(r * 11.7 + c * 23.1) * 0.5 + 0.5;
      const hVal = 150 + Math.floor(hSeed * 80);
      bCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      bCtx.fillRect(c * cw + offset + 1, r * rh + 1, cw - 2, rh - 2);
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bumpMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    t.anisotropy = anisotropy;
    disposables.push(t);
  }
  return { map, bumpMap };
}

function makeTileTextureSet(anisotropy: number, disposables: { dispose: () => void }[]) {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = albedoCanvas.height = 512;
  const aCtx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;

  aCtx.fillStyle = '#291f1d';
  aCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#2b2b2b';
  bCtx.fillRect(0, 0, 512, 512);

  const courses = 18;
  const ribs = 24;
  const courseH = 512 / courses;
  const ribW = 512 / ribs;

  for (let r = 0; r < courses; r++) {
    const y = r * courseH;
    const shift = (r % 2) * (ribW * 0.5);
    for (let i = -1; i <= ribs; i++) {
      const x = i * ribW + shift;
      const grad = aCtx.createLinearGradient(x, y, x + ribW, y);
      grad.addColorStop(0, '#1c1514');
      grad.addColorStop(0.5, '#5b433b');
      grad.addColorStop(1, '#1c1514');
      aCtx.fillStyle = grad;
      aCtx.fillRect(x, y, ribW, courseH - 1);

      bCtx.fillStyle = '#dcdcdc';
      bCtx.fillRect(x + 2, y + 1, ribW - 4, courseH - 3);
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bumpMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 3);
    t.anisotropy = anisotropy;
    disposables.push(t);
  }
  return { map, bumpMap };
}

function makeStoneTexture(anisotropy: number, disposables: { dispose: () => void }[]) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7e796e';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 86 + Math.floor(Math.random() * 78);
    ctx.fillStyle = `rgba(${v},${v - 4},${v - 10},0.28)`;
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function makeBuddhaEyeTexture(disposables: { dispose: () => void }[]) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f5f1e6';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#c89b2b';
  ctx.lineWidth = 22;
  ctx.strokeRect(14, 14, 484, 484);

  const drawEye = (cx: number, cy: number) => {
    ctx.fillStyle = '#1b2029';
    ctx.beginPath();
    ctx.moveTo(cx - 105, cy);
    ctx.quadraticCurveTo(cx, cy - 68, cx + 105, cy);
    ctx.quadraticCurveTo(cx, cy + 56, cx - 105, cy);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#101318';
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.fill();
  };

  drawEye(152, 210);
  drawEye(360, 210);

  ctx.strokeStyle = '#b42b2b';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 200);
  ctx.quadraticCurveTo(232, 270, 256, 355);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function makeFlagRibbonTexture(disposables: { dispose: () => void }[]) {
  const colors = ['#2b6cb0', '#f7fafc', '#c53030', '#2f855a', '#d69e2e'];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const count = 16;
  const w = c.width / count;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(i * w, 0, w - 2, c.height);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  disposables.push(tex);
  return tex;
}

export function createArchMaterials(opts: KathmanduArchitectureOptions = {}): ArchMaterials {
  const disposables: { dispose: () => void }[] = [];
  const aniso = opts.anisotropy ?? 6;
  const useTex = opts.proceduralTextures ?? true;

  const brickMat = new THREE.MeshStandardMaterial({ color: 0x9e4736, roughness: 0.88, metalness: 0.04 });
  const ochreMat = new THREE.MeshStandardMaterial({ color: 0xc98a4b, roughness: 0.9, metalness: 0.03 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.86, metalness: 0.02 });
  const roofTileMat = new THREE.MeshStandardMaterial({
    color: 0x3b2d29,
    roughness: 0.72,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.78, metalness: 0.06 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7d786e, roughness: 0.92, metalness: 0.04 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe5b93c, roughness: 0.24, metalness: 0.92 });
  const whitewashMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.84, metalness: 0.02 });
  const windowMat = new THREE.MeshBasicMaterial({ color: 0xffd28a });
  const eyeTex = useTex ? makeBuddhaEyeTexture(disposables) : null;
  const flagTex = useTex ? makeFlagRibbonTexture(disposables) : null;
  const eyeMat = new THREE.MeshBasicMaterial({ map: eyeTex ?? undefined, color: eyeTex ? 0xffffff : 0xf4f1ea });
  const flagMat = new THREE.MeshBasicMaterial({
    map: flagTex ?? undefined,
    color: flagTex ? 0xffffff : 0xe2b73b,
    side: THREE.DoubleSide,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.42, metalness: 0.82 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x2c4c63, roughness: 0.55, metalness: 0.15 });

  disposables.push(
    brickMat,
    ochreMat,
    creamMat,
    roofTileMat,
    darkWoodMat,
    stoneMat,
    goldMat,
    whitewashMat,
    windowMat,
    eyeMat,
    flagMat,
    steelMat,
    tankMat
  );

  if (useTex) {
    const brickSet = makeBrickTextureSet(aniso, disposables);
    brickMat.map = brickSet.map;
    brickMat.bumpMap = brickSet.bumpMap;
    brickMat.bumpScale = 0.09;

    const tileSet = makeTileTextureSet(aniso, disposables);
    roofTileMat.map = tileSet.map;
    roofTileMat.bumpMap = tileSet.bumpMap;
    roofTileMat.bumpScale = 0.14;

    const stoneTex = makeStoneTexture(aniso, disposables);
    stoneMat.map = stoneTex;
    stoneMat.bumpMap = stoneTex;
    stoneMat.bumpScale = 0.07;
  }

  return {
    brickMat,
    ochreMat,
    creamMat,
    roofTileMat,
    darkWoodMat,
    stoneMat,
    goldMat,
    whitewashMat,
    windowMat,
    flagMat,
    eyeMat,
    steelMat,
    tankMat,
    disposables,
  };
}

function defaultPrayerFlagString(
  mats: ArchMaterials,
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag: number,
  spacing: number
): THREE.Group {
  const grp = new THREE.Group();
  const dist = start.distanceTo(end);
  const count = Math.max(4, Math.min(28, Math.floor(dist / Math.max(spacing, 0.25))));
  const flagGeo = new THREE.PlaneGeometry(0.28, 0.2);
  mats.disposables.push(flagGeo);

  const dir = new THREE.Vector3().subVectors(end, start).normalize();
  const yaw = Math.atan2(dir.x, dir.z);

  for (let i = 1; i < count; i++) {
    const u = i / count;
    const x = THREE.MathUtils.lerp(start.x, end.x, u);
    const y = THREE.MathUtils.lerp(start.y, end.y, u) - Math.sin(u * Math.PI) * sag;
    const z = THREE.MathUtils.lerp(start.z, end.z, u);
    const flag = new THREE.Mesh(flagGeo, mats.flagMat);
    flag.position.set(x, y - 0.12, z);
    flag.rotation.y = yaw;
    grp.add(flag);
  }
  return grp;
}

function roundedSlabGeo(w: number, d: number, h: number, radius: number, bevel = 0.06): THREE.ExtrudeGeometry {
  const hw = Math.max(0.05, w * 0.5 - radius);
  const hd = Math.max(0.05, d * 0.5 - radius);
  const r = Math.max(0.04, radius);
  const s = new THREE.Shape();
  s.moveTo(-hw, -hd - r);
  s.lineTo(hw, -hd - r);
  s.quadraticCurveTo(hw + r, -hd - r, hw + r, -hd);
  s.lineTo(hw + r, hd);
  s.quadraticCurveTo(hw + r, hd + r, hw, hd + r);
  s.lineTo(-hw, hd + r);
  s.quadraticCurveTo(-hw - r, hd + r, -hw - r, hd);
  s.lineTo(-hw - r, -hd);
  s.quadraticCurveTo(-hw - r, -hd - r, -hw, -hd - r);

  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.05, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 5,
  });
  g.rotateX(-Math.PI / 2);
  return g;
}

function stupaDomeGeo(radius: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bell = Math.pow(Math.cos(t * Math.PI * 0.5), 0.72);
    const shoulder = 1 - Math.pow(t, 3.2) * 0.36;
    pts.push(new THREE.Vector2(Math.max(0.08, radius * bell * shoulder), t * height));
  }
  return new THREE.LatheGeometry(pts, 36);
}

function jhingatiRoofGeo(spanX: number, spanZ: number, height: number, kick: number): THREE.BufferGeometry {
  const segU = 24;
  const segV = 10;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const curveDrop = Math.pow(v, 1.48) * height;
    const eaveOut = THREE.MathUtils.lerp(0.12, 1.0, Math.pow(v, 0.84));
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const a = u * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const m = Math.max(Math.abs(ca), Math.abs(sa), 1e-5);
      const sx = ca / m;
      const sz = sa / m;
      const corner = Math.pow(Math.abs(sx * sz), 0.65);

      const x = sx * spanX * 0.5 * eaveOut;
      const z = sz * spanZ * 0.5 * eaveOut;
      const y = height - curveDrop + Math.pow(v, 2.5) * corner * kick;
      pos.push(x, y, z);
      uv.push(u * 4, v * 2.5);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildSteppedRoofShell(
  ctx: AssemblyCtx,
  mats: ArchMaterials,
  spanX: number,
  spanZ: number,
  height: number,
  kick: number,
  courses = 4
): THREE.Group {
  const roofGrp = new THREE.Group();

  const shell = new THREE.Mesh(ctx.geo(jhingatiRoofGeo(spanX, spanZ, height, kick)), mats.roofTileMat);
  shell.castShadow = true;
  shell.receiveShadow = true;
  roofGrp.add(shell);

  // Fascia skirt under the eave so no underside gap shows from eye-level angles
  const skirt = new THREE.Mesh(
    ctx.geo(new THREE.BoxGeometry(spanX * 0.88, 0.16, spanZ * 0.88)),
    mats.darkWoodMat
  );
  skirt.position.set(0, 0.04, 0);
  skirt.receiveShadow = true;
  roofGrp.add(skirt);

  for (let i = 0; i < courses; i++) {
    const t = (i + 1) / (courses + 1);
    const sX = THREE.MathUtils.lerp(spanX * 0.92, spanX * 0.28, t);
    const sZ = THREE.MathUtils.lerp(spanZ * 0.92, spanZ * 0.28, t);
    const y = THREE.MathUtils.lerp(0.08, height * 0.72, t);
    const rim = new THREE.Mesh(ctx.geo(new THREE.BoxGeometry(sX, 0.09, sZ)), mats.roofTileMat);
    rim.position.set(0, y, 0);
    rim.receiveShadow = true;
    roofGrp.add(rim);
  }

  const ridgeLen = Math.max(0.7, Math.abs(spanX - spanZ) * 0.45 + 0.8);
  const ridgeAxisX = spanX >= spanZ;
  const ridge = new THREE.Mesh(ctx.geo(new THREE.CylinderGeometry(0.09, 0.09, ridgeLen, 10)), mats.darkWoodMat);
  ridge.position.set(0, height + 0.02, 0);
  if (ridgeAxisX) ridge.rotation.z = Math.PI / 2;
  else ridge.rotation.x = Math.PI / 2;
  roofGrp.add(ridge);

  ctx.root.add(roofGrp);
  return roofGrp;
}

function buildCatenaryTube(
  ctx: AssemblyCtx,
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag: number,
  radius: number,
  mat: THREE.Material,
  segs = 18
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push(
      new THREE.Vector3(
        THREE.MathUtils.lerp(start.x, end.x, t),
        THREE.MathUtils.lerp(start.y, end.y, t) - Math.sin(t * Math.PI) * sag,
        THREE.MathUtils.lerp(start.z, end.z, t)
      )
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = ctx.geo(new THREE.TubeGeometry(curve, segs, radius, 7, false));
  return ctx.mesh(g, mat, { castShadow: false, receiveShadow: false });
}

function addCarvedNewariWindow(
  ctx: AssemblyCtx,
  mats: ArchMaterials,
  pos: [number, number, number],
  rotY: number,
  w: number,
  h: number,
  bayDepth = 0
) {
  const grp = new THREE.Group();
  grp.position.set(...pos);
  grp.rotation.y = rotY;

  const frameGeo = ctx.geo(new THREE.BoxGeometry(w + 0.22, h + 0.24, 0.14 + bayDepth));
  const frame = new THREE.Mesh(frameGeo, mats.darkWoodMat);
  frame.position.z = bayDepth * 0.5;
  grp.add(frame);

  const paneGeo = ctx.geo(new THREE.PlaneGeometry(w * 0.86, h * 0.84));
  const pane = new THREE.Mesh(paneGeo, mats.windowMat);
  pane.position.z = 0.075 + bayDepth;
  grp.add(pane);

  const vBarGeo = ctx.geo(new THREE.BoxGeometry(0.045, h * 0.88, 0.05));
  for (const xOff of [-w * 0.24, 0, w * 0.24]) {
    const bar = new THREE.Mesh(vBarGeo, mats.darkWoodMat);
    bar.position.set(xOff, 0, 0.085 + bayDepth);
    grp.add(bar);
  }
  const hBarGeo = ctx.geo(new THREE.BoxGeometry(w * 0.9, 0.045, 0.05));
  for (const yOff of [-h * 0.18, h * 0.18]) {
    const bar = new THREE.Mesh(hBarGeo, mats.darkWoodMat);
    bar.position.set(0, yOff, 0.085 + bayDepth);
    grp.add(bar);
  }

  const sill = new THREE.Mesh(ctx.geo(new THREE.BoxGeometry(w + 0.36, 0.08, 0.24 + bayDepth)), mats.darkWoodMat);
  sill.position.set(0, -h * 0.5 - 0.1, 0.08 + bayDepth * 0.5);
  grp.add(sill);

  const hood = new THREE.Mesh(ctx.geo(new THREE.BoxGeometry(w + 0.42, 0.07, 0.28 + bayDepth)), mats.roofTileMat);
  hood.position.set(0, h * 0.5 + 0.16, 0.11 + bayDepth * 0.5);
  hood.rotation.x = 0.28;
  grp.add(hood);

  ctx.root.add(grp);
}

function buildCantileveredBalcony(
  ctx: AssemblyCtx,
  mats: ArchMaterials,
  width: number,
  depth: number,
  height: number,
  withTikijhyaBay: boolean
): THREE.Group {
  const bal = new THREE.Group();

  const bracketGeo = ctx.geo(new THREE.BoxGeometry(0.11, 0.14, depth + 0.18));
  const count = Math.max(2, Math.floor(width / 0.85));
  for (let i = 0; i <= count; i++) {
    const x = THREE.MathUtils.lerp(-width * 0.45, width * 0.45, i / count);
    const bracket = new THREE.Mesh(bracketGeo, mats.darkWoodMat);
    bracket.position.set(x, -0.14, depth * 0.42);
    bracket.rotation.x = -0.48;
    bal.add(bracket);
  }

  const deck = new THREE.Mesh(ctx.geo(new THREE.BoxGeometry(width + 0.16, 0.11, depth)), mats.darkWoodMat);
  deck.position.set(0, 0, depth * 0.5);
  bal.add(deck);

  const rail = new THREE.Mesh(ctx.geo(new THREE.BoxGeometry(width + 0.2, 0.08, 0.1)), mats.darkWoodMat);
  rail.position.set(0, height, depth - 0.04);
  bal.add(rail);

  const postGeo = ctx.geo(new THREE.CylinderGeometry(0.032, 0.032, height, 6));
  const posts = Math.max(4, Math.floor(width / 0.36));
  for (let i = 0; i <= posts; i++) {
    const x = THREE.MathUtils.lerp(-width * 0.48, width * 0.48, i / posts);
    const post = new THREE.Mesh(postGeo, mats.darkWoodMat);
    post.position.set(x, height * 0.5, depth - 0.04);
    bal.add(post);
  }

  if (withTikijhyaBay) {
    const bay = new THREE.Mesh(
      ctx.geo(new THREE.BoxGeometry(width * 0.56, height * 1.15, depth * 0.65)),
      mats.darkWoodMat
    );
    bay.position.set(0, height * 0.58, depth * 0.36);
    bal.add(bay);

    const glass = new THREE.Mesh(
      ctx.geo(new THREE.PlaneGeometry(width * 0.48, height * 0.92)),
      mats.windowMat
    );
    glass.position.set(0, height * 0.6, depth * 0.695);
    bal.add(glass);
  }

  return bal;
}

export function buildStupa(
  mats: ArchMaterials,
  scale = 1,
  options: KathmanduArchitectureOptions = {}
): THREE.Group {
  const ctx = createAssemblyCtx(mats.disposables);
  const flagBuilder = options.buildPrayerFlagString ?? defaultPrayerFlagString;

  const tiers: [number, number, number, THREE.Material][] = [
    [13.4, 0.95, 0.45, mats.stoneMat],
    [11.4, 0.9, 1.35, mats.whitewashMat],
    [9.4, 0.78, 2.2, mats.whitewashMat],
  ];
  for (const [sz, h, y, mat] of tiers) {
    ctx.mesh(ctx.geo(roundedSlabGeo(sz, sz, h, 0.45, 0.08)), mat, { pos: [0, y - h * 0.5, 0] });
    ctx.mesh(ctx.geo(roundedSlabGeo(sz + 0.35, sz + 0.35, 0.14, 0.45, 0.03)), mats.goldMat, {
      pos: [0, y + 0.04, 0],
      castShadow: false,
      receiveShadow: false,
    });
  }

  const stepCount = 9;
  const plinthEdgeZ = 6.55;
  const stepDepth = 0.34;
  // Rise exactly to Tier 2 top (y = 1.49) so every step matches walkable ramp physics 1:1
  const riseY = 1.49;
  const riserH = riseY / stepCount;
  const stepGeo = ctx.geo(new THREE.BoxGeometry(2.9, riserH, stepDepth + 0.08));

  const runZ = stepCount * stepDepth;
  const slopeLen = Math.hypot(runZ, riseY);
  const slopeAngle = Math.atan2(riseY, runZ);
  const cheekGeo = ctx.geo(new THREE.BoxGeometry(0.32, 0.42, slopeLen));

  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.rotation.y = (i * Math.PI) / 2;

    for (let s = 0; s < stepCount; s++) {
      const h = (stepCount - s) * riserH;
      const z = plinthEdgeZ + (s + 0.5) * stepDepth;
      const st = new THREE.Mesh(stepGeo, mats.stoneMat);
      st.position.set(0, h * 0.5, z);
      st.scale.set(1, h / riserH, 1);
      st.castShadow = true;
      st.receiveShadow = true;
      g.add(st);
    }

    for (const sx of [-1.58, 1.58]) {
      const cheek = new THREE.Mesh(cheekGeo, mats.whitewashMat);
      cheek.position.set(sx, riseY * 0.5 + 0.16, plinthEdgeZ + runZ * 0.5);
      cheek.rotation.x = slopeAngle;
      cheek.castShadow = true;
      cheek.receiveShadow = true;
      g.add(cheek);
    }

    ctx.root.add(g);
  }

  ctx.mesh(ctx.geo(stupaDomeGeo(4.55, 3.35)), mats.whitewashMat, { pos: [0, 2.45, 0] });

  const petalGeo = ctx.geo(new THREE.ConeGeometry(0.34, 0.72, 6));
  const petalInst = new THREE.InstancedMesh(petalGeo, mats.goldMat, 48);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 4.55, 2.82, Math.sin(a) * 4.55);
    dummy.rotation.set(Math.sin(a) * 0.35, -a, -Math.cos(a) * 0.35);
    dummy.updateMatrix();
    petalInst.setMatrixAt(i, dummy.matrix);
  }
  petalInst.instanceMatrix.needsUpdate = true;
  ctx.root.add(petalInst);

  ctx.mesh(ctx.geo(roundedSlabGeo(2.75, 2.75, 0.28, 0.12, 0.04)), mats.goldMat, { pos: [0, 5.75, 0] });
  const eyeFaces = [mats.eyeMat, mats.eyeMat, mats.goldMat, mats.goldMat, mats.eyeMat, mats.eyeMat];
  ctx.mesh(ctx.geo(new THREE.BoxGeometry(2.3, 1.65, 2.3)), eyeFaces, { pos: [0, 6.72, 0] });
  ctx.mesh(ctx.geo(roundedSlabGeo(3.05, 3.05, 0.26, 0.14, 0.04)), mats.goldMat, { pos: [0, 7.62, 0] });

  ctx.mesh(ctx.geo(new THREE.CylinderGeometry(0.28, 1.55, 3.1, 24, 1, false)), mats.goldMat, {
    pos: [0, 9.25, 0],
  });
  const discGeo = ctx.geo(new THREE.TorusGeometry(1.0, 0.065, 8, 28));
  for (let i = 0; i < 13; i++) {
    const u = i / 12;
    const sc = THREE.MathUtils.lerp(1.42, 0.26, u);
    ctx.mesh(discGeo, mats.goldMat, {
      pos: [0, 7.95 + i * 0.22, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [sc, sc, 1],
      castShadow: false,
      receiveShadow: false,
    });
  }
  ctx.mesh(ctx.geo(new THREE.SphereGeometry(0.42, 16, 12)), mats.goldMat, { pos: [0, 10.95, 0] });
  ctx.mesh(ctx.geo(new THREE.ConeGeometry(0.22, 1.25, 14)), mats.goldMat, { pos: [0, 11.75, 0] });

  const top = new THREE.Vector3(0, 10.6, 0);
  const poleGeo = ctx.geo(new THREE.CylinderGeometry(0.07, 0.1, 3.1, 8));
  const spacing = options.flagSegments ? Math.max(0.25, 10 / options.flagSegments) : 0.52;
  for (const [cx, cz] of [
    [-5.5, -5.5],
    [5.5, -5.5],
    [-5.5, 5.5],
    [5.5, 5.5],
  ]) {
    ctx.mesh(poleGeo, mats.darkWoodMat, { pos: [cx, 2.0, cz] });
    const anchor = new THREE.Vector3(cx, 3.4, cz);
    buildCatenaryTube(ctx, top, anchor, 1.15, 0.022, mats.steelMat);
    ctx.root.add(flagBuilder(mats, top, anchor, 1.15, spacing));
  }

  ctx.root.scale.setScalar(scale);
  return ctx.root;
}

export function buildPagodaTemple(mats: ArchMaterials, scale = 1): THREE.Group {
  const ctx = createAssemblyCtx(mats.disposables);

  ctx.mesh(ctx.geo(roundedSlabGeo(9.2, 9.2, 0.65, 0.25, 0.06)), mats.stoneMat, { pos: [0, 0.25, 0] });
  ctx.mesh(ctx.geo(roundedSlabGeo(7.8, 7.8, 0.55, 0.2, 0.05)), mats.brickMat, { pos: [0, 0.85, 0] });

  const stepGeo = ctx.geo(new THREE.BoxGeometry(3.0, 0.22, 0.42));
  for (let i = 0; i < 5; i++) {
    // Bottom step (i=0) sits farthest out (z=6.11), climbing inward to the plinth (z=4.75)
    ctx.mesh(stepGeo, mats.stoneMat, { pos: [0, 0.11 + i * 0.22, 6.11 - i * 0.34] });
  }

  ctx.mesh(ctx.geo(roundedSlabGeo(4.8, 4.8, 2.65, 0.12, 0.04)), mats.brickMat, { pos: [0, 1.35, 0] });
  const colGeo = ctx.geo(new THREE.CylinderGeometry(0.11, 0.13, 2.55, 10));
  const colPositions: [number, number][] = [];
  for (const c of [-2.2, -1.1, 0, 1.1, 2.2]) {
    colPositions.push([c, 2.52], [c, -2.52], [2.52, c], [-2.52, c]);
  }
  const colInst = new THREE.InstancedMesh(colGeo, mats.darkWoodMat, colPositions.length);
  const dummy = new THREE.Object3D();
  colPositions.forEach(([x, z], i) => {
    dummy.position.set(x, 2.38, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    colInst.setMatrixAt(i, dummy.matrix);
  });
  colInst.instanceMatrix.needsUpdate = true;
  colInst.castShadow = true;
  ctx.root.add(colInst);

  const tiers: { yWall: number; wallSz: number; hWall: number; roofSpan: number; roofH: number; kick: number }[] = [
    { yWall: 3.6, wallSz: 4.5, hWall: 0.72, roofSpan: 8.6, roofH: 1.55, kick: 0.48 },
    { yWall: 5.15, wallSz: 3.35, hWall: 1.65, roofSpan: 6.4, roofH: 1.32, kick: 0.38 },
    { yWall: 6.75, wallSz: 2.35, hWall: 1.25, roofSpan: 4.35, roofH: 1.08, kick: 0.3 },
  ];

  tiers.forEach((t, idx) => {
    if (idx > 0) {
      ctx.mesh(ctx.geo(roundedSlabGeo(t.wallSz, t.wallSz, t.hWall, 0.08, 0.03)), mats.brickMat, {
        pos: [0, t.yWall, 0],
      });
    }
    const roofY = t.yWall + t.hWall * 0.45;
    const roof = buildSteppedRoofShell(ctx, mats, t.roofSpan, t.roofSpan, t.roofH, t.kick, 4);
    roof.position.set(0, roofY, 0);

    const strutGeo = ctx.geo(new THREE.BoxGeometry(0.14, 1.35, 0.14));
    const strutTransforms: { p: [number, number, number]; r: [number, number, number] }[] = [];
    const half = t.wallSz * 0.5 + 0.06;
    for (const off of [-half * 0.65, 0, half * 0.65]) {
      strutTransforms.push(
        { p: [off, roofY + 0.12, half], r: [0.68, 0, 0] },
        { p: [off, roofY + 0.12, -half], r: [-0.68, 0, 0] },
        { p: [half, roofY + 0.12, off], r: [0, 0, -0.68] },
        { p: [-half, roofY + 0.12, off], r: [0, 0, 0.68] }
      );
    }
    const strutInst = new THREE.InstancedMesh(strutGeo, mats.darkWoodMat, strutTransforms.length);
    strutTransforms.forEach((st, i) => {
      dummy.position.set(...st.p);
      dummy.rotation.set(...st.r);
      dummy.updateMatrix();
      strutInst.setMatrixAt(i, dummy.matrix);
    });
    strutInst.instanceMatrix.needsUpdate = true;
    ctx.root.add(strutInst);
  });

  // Gajur seated directly on top tier ridge
  ctx.mesh(ctx.geo(new THREE.CylinderGeometry(0.45, 0.66, 0.42, 16)), mats.goldMat, { pos: [0, 8.42, 0] });
  ctx.mesh(ctx.geo(new THREE.ConeGeometry(0.28, 1.45, 14)), mats.goldMat, { pos: [0, 9.25, 0] });

  addCarvedNewariWindow(ctx, mats, [0, 2.35, 2.42], 0, 1.25, 1.55, 0.14);
  ctx.root.scale.setScalar(scale);
  return ctx.root;
}

export function buildKathmanduHouse(mats: ArchMaterials, variant: number, scale = 1): THREE.Group {
  const ctx = createAssemblyCtx(mats.disposables);
  const v = variant % 3;

  const w = v === 2 ? 4.4 : 3.85;
  const d = v === 2 ? 3.4 : 3.05;
  const groundH = 1.45;
  const upperH = v === 1 ? 1.55 : 1.95;
  const wallMat = v === 0 ? mats.brickMat : v === 1 ? mats.ochreMat : mats.creamMat;

  ctx.mesh(ctx.geo(new THREE.BoxGeometry(w + 0.48, 0.38, d + 0.48)), mats.stoneMat, {
    pos: [0, 0.19, 0],
  });
  ctx.mesh(ctx.geo(new THREE.BoxGeometry(w - 0.16, groundH, d - 0.16)), wallMat, {
    pos: [0, 0.38 + groundH * 0.5, 0],
  });

  const colGeo = ctx.geo(new THREE.CylinderGeometry(0.085, 0.1, groundH, 8));
  for (const x of [-w * 0.42, -w * 0.16, w * 0.16, w * 0.42]) {
    ctx.mesh(colGeo, mats.darkWoodMat, { pos: [x, 0.38 + groundH * 0.5, d * 0.5 - 0.06] });
  }

  const floorY = 0.38 + groundH;
  ctx.mesh(ctx.geo(new THREE.BoxGeometry(w + 0.24, 0.16, d + 0.24)), mats.darkWoodMat, {
    pos: [0, floorY + 0.08, 0],
  });

  ctx.mesh(ctx.geo(new THREE.BoxGeometry(w, upperH, d)), wallMat, {
    pos: [0, floorY + 0.16 + upperH * 0.5, 0],
  });

  const upperWinY = floorY + 0.16 + upperH * 0.52;
  for (const wx of [-w * 0.28, w * 0.28]) {
    addCarvedNewariWindow(ctx, mats, [wx, upperWinY, d * 0.5 + 0.03], 0, 0.62, 0.82, v === 0 ? 0.16 : 0.06);
    addCarvedNewariWindow(ctx, mats, [wx, upperWinY, -(d * 0.5 + 0.03)], Math.PI, 0.56, 0.72, 0.04);
  }
  addCarvedNewariWindow(ctx, mats, [0, 0.38 + groundH * 0.52, d * 0.5 - 0.04], 0, 0.72, 0.96, 0.05);

  if (v !== 2) {
    const bal = buildCantileveredBalcony(ctx, mats, w * 0.68, 0.56, 0.86, v === 0);
    bal.position.set(0, floorY + 0.16, d * 0.5);
    ctx.root.add(bal);
  }

  const topY = floorY + 0.16 + upperH;
  if (v === 2) {
    const wallT = 0.16;
    const pH = 0.52;
    ctx.mesh(ctx.geo(new THREE.BoxGeometry(w + 0.2, pH, wallT)), mats.brickMat, { pos: [0, topY + pH * 0.5, d * 0.5] });
    ctx.mesh(ctx.geo(new THREE.BoxGeometry(w + 0.2, pH, wallT)), mats.brickMat, { pos: [0, topY + pH * 0.5, -d * 0.5] });
    ctx.mesh(ctx.geo(new THREE.BoxGeometry(wallT, pH, d)), mats.brickMat, { pos: [-w * 0.5, topY + pH * 0.5, 0] });
    ctx.mesh(ctx.geo(new THREE.BoxGeometry(wallT, pH, d)), mats.brickMat, { pos: [w * 0.5, topY + pH * 0.5, 0] });

    ctx.mesh(ctx.geo(new THREE.BoxGeometry(1.35, 1.18, 1.35)), mats.ochreMat, {
      pos: [w * 0.22, topY + 0.59, -d * 0.16],
    });
    ctx.mesh(ctx.geo(new THREE.BoxGeometry(1.48, 0.1, 1.48)), mats.roofTileMat, {
      pos: [w * 0.22, topY + 1.22, -d * 0.16],
    });
    ctx.mesh(ctx.geo(new THREE.CylinderGeometry(0.36, 0.36, 0.72, 16)), mats.tankMat, {
      pos: [-w * 0.25, topY + 0.68, -d * 0.18],
    });
  } else {
    // Wall-plate collar so the roof base locks cleanly onto the upper walls
    ctx.mesh(ctx.geo(new THREE.BoxGeometry(w + 0.16, 0.16, d + 0.16)), mats.darkWoodMat, {
      pos: [0, topY - 0.04, 0],
    });
    const roof = buildSteppedRoofShell(ctx, mats, w * 1.36, d * 1.36, 1.68, v === 0 ? 0.36 : 0.18, 4);
    roof.position.set(0, topY - 0.12, 0);
  }

  ctx.root.scale.setScalar(scale);
  return ctx.root;
}

export function buildChautara(mats: ArchMaterials, canopyMat: THREE.Material, scale = 1): THREE.Group {
  const ctx = createAssemblyCtx(mats.disposables);

  ctx.mesh(ctx.geo(new THREE.CylinderGeometry(3.55, 3.85, 0.42, 8)), mats.stoneMat, { pos: [0, 0.21, 0] });
  ctx.mesh(ctx.geo(new THREE.CylinderGeometry(2.85, 3.1, 0.36, 8)), mats.stoneMat, { pos: [0, 0.6, 0] });

  const benchGeo = ctx.geo(new THREE.BoxGeometry(1.55, 0.24, 0.46));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.mesh(benchGeo, mats.stoneMat, {
      pos: [Math.cos(a) * 2.55, 0.9, Math.sin(a) * 2.55],
      rot: [0, -a + Math.PI / 2, 0],
    });
  }

  const colGeo = ctx.geo(new THREE.CylinderGeometry(0.11, 0.14, 2.6, 10));
  const capGeo = ctx.geo(new THREE.BoxGeometry(0.38, 0.16, 0.38));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const px = Math.cos(a) * 2.15;
    const pz = Math.sin(a) * 2.15;
    ctx.mesh(colGeo, mats.darkWoodMat, { pos: [px, 2.02, pz] });
    ctx.mesh(capGeo, mats.stoneMat, { pos: [px, 3.28, pz] });
  }

  const canopyRoof = buildSteppedRoofShell(ctx, mats, 5.8, 5.8, 1.32, 0.34, 4);
  canopyRoof.position.set(0, 3.3, 0);

  ctx.mesh(ctx.geo(new THREE.CylinderGeometry(0.28, 0.58, 2.5, 10)), mats.darkWoodMat, {
    pos: [0, 4.65, 0],
  });
  const puffSpecs: [number, number, number, number][] = [
    [0, 6.2, 0, 2.15],
    [-1.4, 5.7, 0.7, 1.55],
    [1.45, 5.8, -0.6, 1.6],
    [0.35, 7.0, 0.35, 1.45],
    [-0.5, 6.5, -1.25, 1.35],
  ];
  for (const [cx, cy, cz, r] of puffSpecs) {
    const g = ctx.geo(new THREE.IcosahedronGeometry(r, 2));
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 0.82 + 0.25 * Math.sin(vx * 2.2 + vy * 1.9 + vz * 2.1);
      pos.setXYZ(i, vx * n, vy * n * 0.78, vz * n);
    }
    g.computeVertexNormals();
    ctx.mesh(g, canopyMat, { pos: [cx, cy, cz] });
  }

  ctx.root.scale.setScalar(scale);
  return ctx.root;
}

export function buildSuspensionBridge(
  mats: ArchMaterials,
  span = 8.4,
  height = 3.2,
  options: KathmanduArchitectureOptions = {}
): THREE.Group {
  const ctx = createAssemblyCtx(mats.disposables);
  const flagBuilder = options.buildPrayerFlagString ?? defaultPrayerFlagString;
  const half = span * 0.5;

  const pierGeo = ctx.geo(new THREE.BoxGeometry(1.4, 2.9, 2.35));
  const towerGeo = ctx.geo(new THREE.BoxGeometry(0.32, height, 0.32));
  const crossGeo = ctx.geo(new THREE.BoxGeometry(0.28, 0.28, 1.96));
  const braceGeo = ctx.geo(new THREE.BoxGeometry(0.12, height * 0.9, 0.12));
  const slatGeo = ctx.geo(new THREE.BoxGeometry(0.26, 0.12, 1.42));
  const railGeo = ctx.geo(new THREE.BoxGeometry(span, 0.06, 0.06));
  const hangerGeo = ctx.geo(new THREE.CylinderGeometry(0.024, 0.024, 1, 6));

  for (const sx of [-half, half]) {
    ctx.mesh(pierGeo, mats.stoneMat, { pos: [sx, -0.78, 0], castShadow: false });
    for (const sz of [-0.8, 0.8]) {
      ctx.mesh(towerGeo, mats.steelMat, { pos: [sx, height * 0.5, sz] });
    }
    ctx.mesh(crossGeo, mats.steelMat, { pos: [sx, height - 0.18, 0] });
    ctx.mesh(braceGeo, mats.steelMat, { pos: [sx, height * 0.5, 0], rot: [0.42, 0, 0] });
    ctx.mesh(braceGeo, mats.steelMat, { pos: [sx, height * 0.5, 0], rot: [-0.42, 0, 0] });
  }

  const slatCount = Math.max(8, Math.floor(span * 2.6));
  for (let i = 0; i <= slatCount; i++) {
    const t = i / slatCount;
    const x = THREE.MathUtils.lerp(-half, half, t);
    const y = 0.55 - Math.sin(t * Math.PI) * 0.22;
    ctx.mesh(slatGeo, mats.darkWoodMat, { pos: [x, y, 0], castShadow: false });
  }

  for (const sz of [-0.68, 0.68]) {
    ctx.mesh(railGeo, mats.steelMat, { pos: [0, 1.18, sz], castShadow: false });
  }

  const flagSpacing = options.flagSegments ? Math.max(0.25, span / options.flagSegments) : 0.54;
  for (const sz of [-0.8, 0.8]) {
    const start = new THREE.Vector3(-half, height - 0.15, sz);
    const end = new THREE.Vector3(half, height - 0.15, sz);
    buildCatenaryTube(ctx, start, end, 1.18, 0.048, mats.steelMat);
    ctx.root.add(flagBuilder(mats, start, end, 1.18, flagSpacing));
  }

  const hangers = 9;
  for (let i = 1; i < hangers; i++) {
    const u = i / hangers;
    const x = THREE.MathUtils.lerp(-half, half, u);
    const topY = height - 0.15 - Math.sin(u * Math.PI) * 1.18;
    const deckY = 0.55 - Math.sin(u * Math.PI) * 0.22;
    const len = Math.max(0.35, topY - deckY);
    for (const sz of [-0.74, 0.74]) {
      ctx.mesh(hangerGeo, mats.steelMat, {
        pos: [x, deckY + len * 0.5, sz],
        scale: [1, len, 1],
        castShadow: false,
      });
    }
  }

  return ctx.root;
}