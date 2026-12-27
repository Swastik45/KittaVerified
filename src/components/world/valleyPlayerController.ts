import * as THREE from 'three';
import type {
  BoxCollider,
  BridgeDeck,
  CameraMode,
  CorridorSample,
  IndoorZone,
  RoundBalcony,
  SpiralStair,
  TouchInputState,
  ValleyWaypoint,
  WalkablePlatform,
  WalkableRamp,
  WorldObstacle,
} from './valleyTypes';
import {
  VALLEY_WORLD_BOUNDS,
  isInRiverWater,
  isNearCorridor,
  sampleBridgeDeckHeight,
  sampleWalkableSurface,
  terrainHeight,
} from './valleyTerrain';

type DisposableItem = { dispose: () => void };

function makeDhakaTopiTexture(track: <T extends DisposableItem>(x: T) => T): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  // Classic Nepali Palpali Dhaka weave: deep crimson, black & white crisp diamonds
  ctx.fillStyle = '#18181c';
  ctx.fillRect(0, 0, 128, 64);

  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(x + 8, 8);
    ctx.lineTo(x + 15, 32);
    ctx.lineTo(x + 8, 56);
    ctx.lineTo(x + 1, 32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(x + 8, 17);
    ctx.lineTo(x + 12, 32);
    ctx.lineTo(x + 8, 47);
    ctx.lineTo(x + 4, 32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#166534';
    ctx.fillRect(x + 6, 28, 4, 8);
  }
  ctx.fillStyle = '#111214';
  ctx.fillRect(0, 0, 128, 6);
  ctx.fillRect(0, 58, 128, 6);
  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function buildExplorerAvatar(track: <T extends DisposableItem>(x: T) => T): {
  root: THREE.Group;
  body: THREE.Group;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
} {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Authentic Nepali Daura-Suruwal + Black Coat + Palpali Dhaka Topi (zero coplanar z-fighting)
  const dauraMat = track(new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.85 }));
  const coatMat = track(new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.8 }));
  const lapelMat = track(new THREE.MeshStandardMaterial({ color: 0x13161b, roughness: 0.78 }));
  const suruwalMat = track(new THREE.MeshStandardMaterial({ color: 0xefefe9, roughness: 0.88 }));
  const shoeMat = track(new THREE.MeshStandardMaterial({ color: 0x151518, roughness: 0.72 }));
  const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a882, roughness: 0.68 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x1c1816, roughness: 0.9 }));
  const eyeWhiteMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const pupilMat = track(new THREE.MeshBasicMaterial({ color: 0x141418 }));
  const mouthMat = track(new THREE.MeshBasicMaterial({ color: 0x7c3e32 }));
  const topiTex = makeDhakaTopiTexture(track);
  const topiMat = track(new THREE.MeshStandardMaterial({ map: topiTex, roughness: 0.78 }));
  const topiTopMat = track(new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.86 }));

  // 1) Crisp white tapered Suruwal legs + black leather shoes
  const legGeo = track(new THREE.CylinderGeometry(0.105, 0.088, 0.68, 12));
  legGeo.translate(0, -0.34, 0);
  const shoeGeo = track(new THREE.BoxGeometry(0.19, 0.1, 0.28));
  shoeGeo.translate(0, -0.71, -0.045);

  const legL = new THREE.Mesh(legGeo, suruwalMat);
  legL.position.set(-0.125, 0.785, 0);
  legL.castShadow = true;
  legL.add(new THREE.Mesh(shoeGeo, shoeMat));

  const legR = new THREE.Mesh(legGeo, suruwalMat);
  legR.position.set(0.125, 0.785, 0);
  legR.castShadow = true;
  legR.add(new THREE.Mesh(shoeGeo, shoeMat));

  // 2) Crisp white Daura lower hem (cleanly below coat, no Z overlap)
  const dauraHemGeo = track(new THREE.BoxGeometry(0.48, 0.24, 0.26));
  const dauraHem = new THREE.Mesh(dauraHemGeo, dauraMat);
  dauraHem.position.set(0, 0.84, 0);
  dauraHem.castShadow = true;

  // 3) Inner white Daura chest core (sits strictly inside the black Nepali coat)
  const torsoGeo = track(new THREE.BoxGeometry(0.44, 0.5, 0.23));
  const torso = new THREE.Mesh(torsoGeo, dauraMat);
  torso.position.set(0, 1.21, 0);
  torso.castShadow = true;

  // 4) Tailored charcoal-black Nepali coat panels (distinct Y/Z offsets = zero neck/chest flicker)
  const coatBackGeo = track(new THREE.BoxGeometry(0.52, 0.52, 0.09));
  const coatBack = new THREE.Mesh(coatBackGeo, coatMat);
  coatBack.position.set(0, 1.21, 0.115);
  coatBack.castShadow = true;

  const coatSideGeo = track(new THREE.BoxGeometry(0.155, 0.52, 0.28));
  const coatL = new THREE.Mesh(coatSideGeo, coatMat);
  coatL.position.set(-0.19, 1.21, -0.01);
  coatL.castShadow = true;
  const coatR = new THREE.Mesh(coatSideGeo, coatMat);
  coatR.position.set(0.19, 1.21, -0.01);
  coatR.castShadow = true;

  // Subtle folded coat lapels framing the white Daura V-neck
  const lapelGeo = track(new THREE.BoxGeometry(0.065, 0.24, 0.025));
  const lapelL = new THREE.Mesh(lapelGeo, lapelMat);
  lapelL.position.set(-0.085, 1.35, -0.158);
  lapelL.rotation.z = -0.22;
  const lapelR = new THREE.Mesh(lapelGeo, lapelMat);
  lapelR.position.set(0.085, 1.35, -0.158);
  lapelR.rotation.z = 0.22;

  // Daura stand collar around base of neck (cleanly above coat)
  const collarGeo = track(new THREE.CylinderGeometry(0.115, 0.13, 0.055, 14));
  const collar = new THREE.Mesh(collarGeo, dauraMat);
  collar.position.set(0, 1.495, 0);

  // 5) Rounded shoulder caps + fuller black Nepali coat arms + white Daura cuffs + sculpted hands
  const armGeo = track(new THREE.CylinderGeometry(0.095, 0.08, 0.48, 12));
  armGeo.translate(0, -0.24, 0);
  const shoulderGeo = track(new THREE.SphereGeometry(0.1, 10, 8));
  const cuffGeo = track(new THREE.CylinderGeometry(0.081, 0.081, 0.045, 12));
  cuffGeo.translate(0, -0.49, 0);
  const handGeo = track(new THREE.SphereGeometry(0.066, 10, 8));
  handGeo.translate(0, -0.55, 0);

  const armL = new THREE.Mesh(armGeo, coatMat);
  armL.position.set(-0.295, 1.42, 0);
  armL.castShadow = true;
  armL.add(new THREE.Mesh(shoulderGeo, coatMat));
  armL.add(new THREE.Mesh(cuffGeo, dauraMat));
  armL.add(new THREE.Mesh(handGeo, skinMat));

  const armR = new THREE.Mesh(armGeo, coatMat);
  armR.position.set(0.295, 1.42, 0);
  armR.castShadow = true;
  armR.add(new THREE.Mesh(shoulderGeo, coatMat));
  armR.add(new THREE.Mesh(cuffGeo, dauraMat));
  armR.add(new THREE.Mesh(handGeo, skinMat));

  // 6) Clean neck connecting collar to head
  const neckGeo = track(new THREE.CylinderGeometry(0.082, 0.09, 0.14, 12));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 1.56, 0);

  // 7) Head + ears + hair + full facial features (facing forward -Z)
  const headGeo = track(new THREE.SphereGeometry(0.205, 18, 16));
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 1.74, 0);
  head.castShadow = true;

  const earGeo = track(new THREE.SphereGeometry(0.042, 8, 8));
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.2, 1.73, 0.01);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.2, 1.73, 0.01);

  const hairGeo = track(new THREE.SphereGeometry(0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56));
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, 1.76, 0.025);
  hair.rotation.x = 0.25;

  // Eyes (white sclera + dark pupil) + eyebrows
  const scleraGeo = track(new THREE.SphereGeometry(0.03, 10, 8));
  const pupilGeo = track(new THREE.SphereGeometry(0.016, 8, 8));
  const browGeo = track(new THREE.BoxGeometry(0.068, 0.015, 0.02));
  for (const ex of [-0.072, 0.072]) {
    const sclera = new THREE.Mesh(scleraGeo, eyeWhiteMat);
    sclera.position.set(ex, 1.76, -0.185);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(ex, 1.76, -0.208);
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(ex, 1.812, -0.182);
    body.add(sclera, pupil, brow);
  }

  // Sculpted nose + subtle warm smile
  const noseGeo = track(new THREE.ConeGeometry(0.024, 0.065, 8));
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.rotation.x = -Math.PI * 0.5;
  nose.position.set(0, 1.715, -0.218);

  const mouthGeo = track(new THREE.BoxGeometry(0.075, 0.014, 0.015));
  const mouth = new THREE.Mesh(mouthGeo, mouthMat);
  mouth.position.set(0, 1.662, -0.192);

  // 8) Rounded oval Nepali Palpali Dhaka Topi seated cleanly above the hair (zero block corners)
  const topiCrownGeo = track(new THREE.CylinderGeometry(0.178, 0.195, 0.19, 24, 1, true));
  topiCrownGeo.scale(0.92, 1, 1.12);
  const topiCapGeo = track(new THREE.CircleGeometry(0.178, 24));
  topiCapGeo.scale(0.92, 1.12, 1);
  topiCapGeo.rotateX(-Math.PI * 0.5);
  const topiRimGeo = track(new THREE.TorusGeometry(0.192, 0.014, 8, 28));
  topiRimGeo.scale(0.92, 1.12, 1);
  topiRimGeo.rotateX(Math.PI * 0.5);

  const topiGroup = new THREE.Group();
  const topiSide = new THREE.Mesh(topiCrownGeo, topiMat);
  topiSide.castShadow = true;
  const topiTop = new THREE.Mesh(topiCapGeo, topiTopMat);
  topiTop.position.y = 0.095;
  const topiRim = new THREE.Mesh(topiRimGeo, topiTopMat);
  topiRim.position.y = -0.092;
  topiGroup.add(topiSide, topiTop, topiRim);
  topiGroup.position.set(0, 1.955, 0.015);
  topiGroup.rotation.x = 0.2; // classic higher front slope angling back

  body.add(
    legL,
    legR,
    dauraHem,
    torso,
    coatBack,
    coatL,
    coatR,
    lapelL,
    lapelR,
    collar,
    armL,
    armR,
    neck,
    head,
    earL,
    earR,
    hair,
    nose,
    mouth,
    topiGroup
  );
  return { root, body, legL, legR, armL, armR };
}

/**
 * Resolves circle-vs-oriented-box collision in the collider's local space.
 * Gives crisp, solid walls on temples, Swayambhunath Stupa plinth, Patis, and houses.
 */
function resolveBoxCollider(
  x: number,
  z: number,
  radius: number,
  b: BoxCollider
): { x: number; z: number } {
  const dx = x - b.x;
  const dz = z - b.z;
  const cosR = Math.cos(b.rotY);
  const sinR = Math.sin(b.rotY);
  // Inverse of Three.js rotation.y: world -> local
  const lx = dx * cosR - dz * sinR;
  const lz = dx * sinR + dz * cosR;

  const clampedX = Math.max(-b.halfW, Math.min(b.halfW, lx));
  const clampedZ = Math.max(-b.halfD, Math.min(b.halfD, lz));
  const diffX = lx - clampedX;
  const diffZ = lz - clampedZ;
  const distSq = diffX * diffX + diffZ * diffZ;

  if (distSq >= radius * radius) return { x, z };

  let pushLX = 0;
  let pushLZ = 0;
  if (distSq > 0.00001) {
    const dist = Math.sqrt(distSq);
    const pen = radius - dist;
    pushLX = (diffX / dist) * pen;
    pushLZ = (diffZ / dist) * pen;
  } else {
    const overlapX = b.halfW + radius - Math.abs(lx);
    const overlapZ = b.halfD + radius - Math.abs(lz);
    if (overlapX < overlapZ) {
      pushLX = lx >= 0 ? overlapX : -overlapX;
    } else {
      pushLZ = lz >= 0 ? overlapZ : -overlapZ;
    }
  }

  // Forward Three.js rotation.y: local -> world
  return {
    x: x + pushLX * cosR + pushLZ * sinR,
    z: z - pushLX * sinR + pushLZ * cosR,
  };
}

export interface PlayerController {
  position: THREE.Vector3;
  getYaw: () => number;
  getCameraMode: () => CameraMode;
  setCameraMode: (mode: CameraMode) => void;
  setTouchInput: (input: Partial<TouchInputState>) => void;
  triggerJump: () => void;
  inspectNearby: () => void;
  isPointerLocked: () => boolean;
  requestPointerLock: () => void;
  teleportTo: (x: number, z: number, lookX?: number, lookZ?: number) => void;
  resetSpawn: () => void;
  update: (
    delta: number,
    t: number,
    motion: number
  ) => { speed: number; grounded: boolean; isSwimming: boolean; onBridge: boolean; elevationM: number };
  dispose: () => void;
}

export function createPlayerController(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  domElement: HTMLElement,
  obstacles: WorldObstacle[],
  boxColliders: BoxCollider[],
  bridges: BridgeDeck[],
  platforms: WalkablePlatform[],
  ramps: WalkableRamp[],
  corridorSamples: CorridorSample[],
  waypoints: ValleyWaypoint[],
  reducedMotion: boolean,
  track: <T extends DisposableItem>(x: T) => T,
  onInspectWaypoint?: (wp: ValleyWaypoint | null) => void,
  onModeToggle?: (mode: CameraMode) => void,
  onJump?: () => void,
  indoorZone?: IndoorZone,
  spiralStair?: SpiralStair,
  roundBalcony?: RoundBalcony
): PlayerController {
  const spawnX = 0;
  const spawnZ = 34;
  const position = new THREE.Vector3(spawnX, terrainHeight(spawnX, spawnZ), spawnZ);

  const baseFov = 60;
  let currentFov = baseFov;
  let yaw = 0;
  let pitch = -0.1;
  let verticalVel = 0;
  let grounded = true;
  let coyoteTimer = 0;
  let jumpsUsed = 0;
  let isSwimming = false;
  let onBridge = false;
  let cameraMode: CameraMode = 'third';
  let stridePhase = 0;
  let speed = 0;
  let pointerLocked = false;
  let dragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;

  let lookTouchId: number | null = null;
  let lastTouchX = 0;
  let lastTouchY = 0;
  // Real physical guided spiral climb inside Dharahara (press E at entrance or balcony; cancel with WASD)
  let autoClimbDir: 1 | -1 | 0 = 0;
  let autoClimbU = 0;
  let autoClimbGrace = 0;
  let autoClimbCooldown = 0;

  const tryToggleTowerClimb = (): boolean => {
    if (!indoorZone || !spiralStair) return false;
    const d = Math.hypot(position.x - indoorZone.x, position.z - indoorZone.z);
    // Near ground floor entrance or inside bottom of tower -> walk UP
    if (d < indoorZone.innerR + 5.5 && position.y < indoorZone.baseY + 2.8) {
      autoClimbDir = 1;
      autoClimbU = 0;
      autoClimbGrace = 0.35;
      return true;
    }
    // On top panoramic balcony -> walk DOWN
    if (d < indoorZone.balconyR + 1.8 && position.y >= indoorZone.maxY - 1.5) {
      autoClimbDir = -1;
      autoClimbU = 1;
      autoClimbGrace = 0.35;
      return true;
    }
    // Mid-stairwell -> continue climbing UP
    if (d < indoorZone.innerR + 0.5 && position.y < indoorZone.maxY - 0.5) {
      autoClimbDir = 1;
      autoClimbU = THREE.MathUtils.clamp(
        (position.y - spiralStair.baseY) / Math.max(0.01, spiralStair.topY - spiralStair.baseY),
        0,
        1
      );
      autoClimbGrace = 0.35;
      return true;
    }
    return false;
  };

  const touchInput: TouchInputState = {
    moveX: 0,
    moveY: 0,
    sprinting: false,
    jumpRequested: false,
  };

  const keys = new Set<string>();
  const avatar = buildExplorerAvatar(track);
  avatar.root.position.copy(position);
  scene.add(avatar.root);

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const moveDir = new THREE.Vector3();
  const camTargetPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const smoothPivot = new THREE.Vector3(position.x, position.y + 1.65, position.z);
  let smoothCamDist = 6.8;
  let smoothCamHeight = 1.45;

  const updatePointerState = () => {
    pointerLocked = document.pointerLockElement === domElement;
  };

  const findNearestWaypoint = (): ValleyWaypoint | null => {
    let best: ValleyWaypoint | null = null;
    let bestD = 14.0;
    for (const wp of waypoints) {
      const d = Math.hypot(wp.x - position.x, wp.z - position.z);
      if (d < bestD) {
        bestD = d;
        best = wp;
      }
    }
    return best;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    keys.add(code);

    if (code === 'KeyV') {
      cameraMode = cameraMode === 'third' ? 'first' : 'third';
      avatar.root.visible = cameraMode === 'third';
      onModeToggle?.(cameraMode);
    }
    if (code === 'KeyE') {
      if (autoClimbDir !== 0) {
        return; // Keep climb animation locked until arrival at top balcony or ground plaza
      }
      if (!tryToggleTowerClimb()) {
        const near = findNearestWaypoint();
        if (near) onInspectWaypoint?.(near);
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  const onMouseDown = (e: MouseEvent) => {
    if (e.button !== 0) return;
    dragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  };

  const onMouseUp = () => {
    dragging = false;
  };

  const onMouseMove = (e: MouseEvent) => {
    if (pointerLocked) {
      yaw -= e.movementX * 0.0024;
      pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0022, -0.85, 0.65);
    } else if (dragging) {
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      yaw -= dx * 0.0044;
      pitch = THREE.MathUtils.clamp(pitch - dy * 0.0038, -0.85, 0.65);
    }
  };

  const onTouchStart = (e: TouchEvent) => {
    if (lookTouchId !== null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      lookTouchId = t.identifier;
      lastTouchX = t.clientX;
      lastTouchY = t.clientY;
      break;
    }
  };

  const onTouchMove = (e: TouchEvent) => {
    if (lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId) {
        const dx = t.clientX - lastTouchX;
        const dy = t.clientY - lastTouchY;
        lastTouchX = t.clientX;
        lastTouchY = t.clientY;
        yaw -= dx * 0.0062;
        pitch = THREE.MathUtils.clamp(pitch - dy * 0.0052, -0.85, 0.65);
        break;
      }
    }
  };

  const onTouchEnd = (e: TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId) {
        lookTouchId = null;
        break;
      }
    }
  };

  const onWheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaY) < 4) return;
    pitch = THREE.MathUtils.clamp(pitch + e.deltaY * 0.0005, -0.85, 0.65);
  };

  const onBlur = () => {
    keys.clear();
    dragging = false;
    lookTouchId = null;
    touchInput.moveX = 0;
    touchInput.moveY = 0;
    touchInput.sprinting = false;
  };

  const onDblClick = () => {
    if (domElement.requestPointerLock && document.pointerLockElement !== domElement) {
      try {
        domElement.requestPointerLock();
      } catch {
        // Ignore embedded frame blocks
      }
    }
  };

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  domElement.addEventListener('mousedown', onMouseDown);
  domElement.addEventListener('dblclick', onDblClick);
  domElement.addEventListener('touchstart', onTouchStart, { passive: true });
  domElement.addEventListener('touchmove', onTouchMove, { passive: true });
  domElement.addEventListener('touchend', onTouchEnd, { passive: true });
  domElement.addEventListener('touchcancel', onTouchEnd, { passive: true });
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  domElement.addEventListener('wheel', onWheel, { passive: true });
  document.addEventListener('pointerlockchange', updatePointerState);

  const teleportTo = (x: number, z: number, lookX?: number, lookZ?: number) => {
    const cx = THREE.MathUtils.clamp(x, VALLEY_WORLD_BOUNDS.minX, VALLEY_WORLD_BOUNDS.maxX);
    const cz = THREE.MathUtils.clamp(z, VALLEY_WORLD_BOUNDS.minZ, VALLEY_WORLD_BOUNDS.maxZ);
    const br = sampleBridgeDeckHeight(bridges, cx, cz);
    let targetY = br ? br.y : terrainHeight(cx, cz);
    // If teleporting onto an elevated balcony deck (e.g., Dharahara Balcony View), land right on it!
    if (roundBalcony) {
      const rdx = cx - roundBalcony.x;
      const rdz = cz - roundBalcony.z;
      const rd = Math.hypot(rdx, rdz);
      const inHatch =
        rdx > roundBalcony.hatchMinX &&
        rdx < roundBalcony.hatchMaxX &&
        rdz > roundBalcony.hatchMinZ &&
        rdz < roundBalcony.hatchMaxZ;
      if (rd <= roundBalcony.outerR && !inHatch && roundBalcony.topY > targetY) {
        targetY = roundBalcony.topY + 0.02;
      }
    }
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      const dx = cx - p.x;
      const dz = cz - p.z;
      const cosR = Math.cos(p.rotY);
      const sinR = Math.sin(p.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      if (Math.abs(lx) <= p.halfW && Math.abs(lz) <= p.halfD && p.topY > targetY) {
        targetY = p.topY;
      }
    }
    position.set(cx, targetY, cz);
    verticalVel = 0;
    grounded = true;
    coyoteTimer = 0.14;
    jumpsUsed = 0;
    isSwimming = false;
    onBridge = br !== null;
    speed = 0;
    if (lookX !== undefined && lookZ !== undefined) {
      yaw = Math.atan2(-(lookX - cx), -(lookZ - cz));
      pitch = -0.1;
    }
    avatar.root.position.copy(position);
    avatar.root.rotation.y = yaw;
    avatar.body.rotation.x = 0;
    smoothPivot.set(position.x, position.y + 1.65, position.z);
    if (cameraMode === 'first') {
      camera.position.set(position.x, position.y + 1.88, position.z);
      const cosP = Math.cos(pitch);
      camera.lookAt(
        camera.position.x - Math.sin(yaw) * cosP * 10,
        camera.position.y + Math.sin(pitch) * 10,
        camera.position.z - Math.cos(yaw) * cosP * 10
      );
    } else {
      const dist = 6.8;
      const idealX = smoothPivot.x + Math.sin(yaw) * Math.cos(pitch) * dist;
      const idealZ = smoothPivot.z + Math.cos(yaw) * Math.cos(pitch) * dist;
      const idealY = Math.max(terrainHeight(idealX, idealZ) + 1.35, smoothPivot.y + 1.55);
      camera.position.set(idealX, idealY, idealZ);
      camera.lookAt(smoothPivot);
    }
  };

  return {
    position,
    getYaw: () => yaw,
    getCameraMode: () => cameraMode,
    setCameraMode: (mode: CameraMode) => {
      cameraMode = mode;
      avatar.root.visible = mode === 'third';
    },
    setTouchInput: (input) => {
      if (input.moveX !== undefined) touchInput.moveX = THREE.MathUtils.clamp(input.moveX, -1, 1);
      if (input.moveY !== undefined) touchInput.moveY = THREE.MathUtils.clamp(input.moveY, -1, 1);
      if (input.sprinting !== undefined) touchInput.sprinting = input.sprinting;
      if (input.jumpRequested !== undefined) touchInput.jumpRequested = input.jumpRequested;
    },
    triggerJump: () => {
      touchInput.jumpRequested = true;
    },
    inspectNearby: () => {
      if (!tryToggleTowerClimb()) {
        const near = findNearestWaypoint();
        if (near) onInspectWaypoint?.(near);
      }
    },
    isPointerLocked: () => pointerLocked,
    requestPointerLock: () => {
      if (domElement.requestPointerLock) {
        try {
          domElement.requestPointerLock();
        } catch {
          // Ignore embedded frame blocks
        }
      }
    },
    teleportTo,
    resetSpawn: () => teleportTo(spawnX, spawnZ, 0, -20),
    update(delta, t, motion) {
      const kbForward =
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
        (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const kbStrafe =
        (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);

      const forwardInput = Math.abs(touchInput.moveY) > 0.05 ? touchInput.moveY : kbForward;
      const strafeInput = Math.abs(touchInput.moveX) > 0.05 ? touchInput.moveX : kbStrafe;
      const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchInput.sprinting;

      forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));

      moveDir.set(0, 0, 0);
      moveDir.addScaledVector(forward, forwardInput);
      moveDir.addScaledVector(right, strafeInput);
      const inputMag = Math.min(1, moveDir.length());
      const moving = inputMag > 0.02;
      if (moving) moveDir.normalize();

      if (autoClimbCooldown > 0) autoClimbCooldown -= delta;

      // Auto-trigger smooth animated spiral climb UP (ground doorway) OR DOWN (top balcony hatch)
      // on BOTH PC & mobile — zero manual stairwell wrestling!
      if (autoClimbDir === 0 && autoClimbCooldown <= 0 && moving && spiralStair && indoorZone) {
        const dx = position.x - indoorZone.x;
        const dz = position.z - indoorZone.z;
        const enterDist = Math.hypot(dx, dz);
        if (
          position.y < indoorZone.baseY + 2.2 &&
          enterDist < indoorZone.innerR - 0.8 &&
          enterDist > indoorZone.coreR + 0.35
        ) {
          autoClimbDir = 1;
          autoClimbU = 0;
          autoClimbGrace = 0.5;
        } else if (
          roundBalcony &&
          position.y >= indoorZone.maxY - 1.2 &&
          roundBalcony.hatchInnerR !== undefined &&
          roundBalcony.hatchOuterR !== undefined &&
          roundBalcony.hatchMinAng !== undefined &&
          roundBalcony.hatchMaxAng !== undefined &&
          enterDist > roundBalcony.hatchInnerR &&
          enterDist < roundBalcony.hatchOuterR &&
          Math.atan2(dx, dz) > roundBalcony.hatchMinAng &&
          Math.atan2(dx, dz) < roundBalcony.hatchMaxAng + 0.08
        ) {
          autoClimbDir = -1;
          autoClimbU = 1;
          autoClimbGrace = 0.5;
        }
      }

      // Guided real-step spiral climb inside Dharahara:
      // Lock all movement/jump keys until the smooth UP/DOWN animation finishes cleanly!
      if (autoClimbDir !== 0 && spiralStair && indoorZone) {
        if (autoClimbGrace > 0) autoClimbGrace -= delta;
        autoClimbU += autoClimbDir * delta * 0.145;
        if (autoClimbDir > 0 && autoClimbU >= 1) {
          autoClimbDir = 0;
          autoClimbCooldown = 2.5;
          // Step cleanly onto the solid east balcony landing facing out across the valley
          position.set(indoorZone.x + 2.0, spiralStair.topY + 0.02, indoorZone.z + 2.8);
          yaw = Math.PI * 0.5;
          pitch = -0.08;
          grounded = true;
          verticalVel = 0;
        } else if (autoClimbDir < 0 && autoClimbU <= 0) {
          autoClimbDir = 0;
          autoClimbCooldown = 3.2;
          // Step cleanly out the wide south entrance onto the stone plaza
          position.set(indoorZone.x, spiralStair.baseY + 0.02, indoorZone.z + indoorZone.innerR + 1.2);
          yaw = Math.PI;
          pitch = -0.06;
          grounded = true;
          verticalVel = 0;
        } else {
          const u = THREE.MathUtils.clamp(autoClimbU, 0, 1);
          const ang = spiralStair.startAngle + u * spiralStair.totalTurns * Math.PI * 2;
          const midR = (spiralStair.innerR + spiralStair.outerR) * 0.5;
          const px = spiralStair.x + Math.sin(ang) * midR;
          const pz = spiralStair.z + Math.cos(ang) * midR;
          const py = THREE.MathUtils.lerp(spiralStair.baseY, spiralStair.topY, u) + 0.02;
          position.set(px, py, pz);
          const tX = Math.cos(ang) * autoClimbDir;
          const tZ = -Math.sin(ang) * autoClimbDir;
          yaw = Math.atan2(-tX, -tZ);
          pitch = autoClimbDir > 0 ? 0.04 : -0.1;
          grounded = true;
          verticalVel = 0;
          touchInput.jumpRequested = false;

          // Animate real walking stride
          const climbPhase = t * 9.8 * motion;
          avatar.root.position.copy(position);
          avatar.root.rotation.y = yaw;
          const legSwing = Math.sin(climbPhase) * 0.48 * motion;
          avatar.legL.rotation.x = legSwing;
          avatar.legR.rotation.x = -legSwing;
          avatar.armL.rotation.x = -legSwing * 0.58;
          avatar.armR.rotation.x = legSwing * 0.58;
          avatar.body.position.y = 0.03 + Math.abs(Math.cos(climbPhase)) * 0.045 * motion;
          avatar.body.rotation.x = 0.08 * motion;

          // Smooth cinematic camera trailing right along the center of the spiral corridor
          smoothPivot.set(px, py + 1.55, pz);
          if (cameraMode === 'first') {
            camera.position.set(px, py + 1.88, pz);
            camera.lookAt(px + tX * 6, py + 1.88 + autoClimbDir * 1.1, pz + tZ * 6);
          } else {
            const camAng = ang - autoClimbDir * 0.48;
            const camR = Math.min(spiralStair.outerR - 0.65, midR + 0.45);
            const camX = spiralStair.x + Math.sin(camAng) * camR;
            const camZ = spiralStair.z + Math.cos(camAng) * camR;
            const camY = py + (autoClimbDir > 0 ? 1.75 : 2.05);
            camera.position.set(camX, camY, camZ);
            camera.lookAt(px + tX * 1.25, py + 1.48, pz + tZ * 1.25);
          }
          const elevationM = Math.round(1350 + Math.max(0, position.y) * 18);
          return { speed: 7.5, grounded: true, isSwimming: false, onBridge: false, elevationM };
        }
      }

      // Check slope grade ahead for realistic Himalayan climbing pace
      const currGround = terrainHeight(position.x, position.z);
      const aheadGround = moving
        ? terrainHeight(position.x + moveDir.x * 1.2, position.z + moveDir.z * 1.2)
        : currGround;
      const slopeGrade = (aheadGround - currGround) / 1.2;
      const climbFactor =
        slopeGrade > 0.25 ? THREE.MathUtils.clamp(1 - (slopeGrade - 0.25) * 0.48, 0.52, 1) : 1.0;

      const baseMax = isSwimming ? (sprinting ? 8.2 : 5.4) : sprinting ? 15.8 : 8.8;
      const targetSpeed = moving ? baseMax * inputMag * climbFactor : 0;
      speed = THREE.MathUtils.damp(speed, targetSpeed, isSwimming ? 7 : 11, delta);

      const targetFov = baseFov + (moving && sprinting && !isSwimming ? 7.0 : 0);
      currentFov = THREE.MathUtils.damp(currentFov, targetFov, 7, delta);
      if (Math.abs(camera.fov - currentFov) > 0.05) {
        camera.fov = currentFov;
        camera.updateProjectionMatrix();
      }

      let nextX = position.x + moveDir.x * speed * delta;
      let nextZ = position.z + moveDir.z * speed * delta;

      nextX = THREE.MathUtils.clamp(nextX, VALLEY_WORLD_BOUNDS.minX, VALLEY_WORLD_BOUNDS.maxX);
      nextZ = THREE.MathUtils.clamp(nextZ, VALLEY_WORLD_BOUNDS.minZ, VALLEY_WORLD_BOUNDS.maxZ);

      const playerRadius = 0.65;
      // 1) Resolve oriented solid box colliders (houses, Patis, Chautaras, Dharahara, inner shrines)
      for (let i = 0; i < boxColliders.length; i++) {
        const res = resolveBoxCollider(nextX, nextZ, playerRadius, boxColliders[i]);
        nextX = res.x;
        nextZ = res.z;
      }
      // 1b) Treat every WalkablePlatform wall as a SOLID box collider whenever the player's
      // feet are BELOW that terrace's climbable top.
      // Only skip the specific lower platform that a staircase ramp is actively climbing onto —
      // NEVER disable upper white stupa Tier 3 / dome walls!
      let activeRampTopY: number | null = null;
      for (let i = 0; i < ramps.length; i++) {
        const r = ramps[i];
        const dx = nextX - r.x;
        const dz = nextZ - r.z;
        const cosR = Math.cos(r.rotY);
        const sinR = Math.sin(r.rotY);
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;
        if (Math.abs(lx) <= r.halfW - 0.1 && Math.abs(lz) <= r.halfLen + 0.3) {
          activeRampTopY = r.highY;
          break;
        }
      }
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        // Elevated slabs with hollow space underneath (e.g. Dharahara balcony over spiral stairs)
        // must NEVER act as floor-to-ceiling invisible walls!
        if (p.allowUnder) continue;
        const isRampTarget =
          activeRampTopY !== null && Math.abs(activeRampTopY - p.topY) < 0.25;
        const isBelowRampTarget =
          activeRampTopY !== null && p.topY <= activeRampTopY + 0.1;
        if (position.y < p.topY - 0.58 && !isRampTarget && !isBelowRampTarget) {
          const res = resolveBoxCollider(nextX, nextZ, playerRadius, p);
          nextX = res.x;
          nextZ = res.z;
        }
      }
      // 2) Resolve circle colliders (trees, lamps, pillars, chaityas)
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        const dx = nextX - obs.x;
        const dz = nextZ - obs.z;
        const d = Math.hypot(dx, dz);
        const minClear = obs.r + playerRadius;
        if (d > 0.0001 && d < minClear) {
          const push = minClear - d;
          nextX += (dx / d) * push;
          nextZ += (dz / d) * push;
        }
      }

      // 3) Continuous radial containment inside Dharahara tower & panoramic balcony railing
      if (indoorZone) {
        const pdx = position.x - indoorZone.x;
        const pdz = position.z - indoorZone.z;
        const prevDist = Math.hypot(pdx, pdz);
        const ndx = nextX - indoorZone.x;
        const ndz = nextZ - indoorZone.z;
        const nextDist = Math.hypot(ndx, ndz);

        if (position.y < indoorZone.maxY - 0.35) {
          // Solid central stone core pillar at all heights
          const minCore = indoorZone.coreR + playerRadius;
          if (nextDist > 0.0001 && nextDist < minCore) {
            nextX = indoorZone.x + (ndx / nextDist) * minCore;
            nextZ = indoorZone.z + (ndz / nextDist) * minCore;
          }
          // Solid outer tower wall (with wide ground-floor south doorway open)
          if (prevDist < indoorZone.innerR) {
            const maxOuter = indoorZone.innerR - 0.58;
            const ang = Math.atan2(ndx, ndz);
            const inDoor =
              position.y < indoorZone.doorMaxY && Math.abs(ang) < indoorZone.doorHalfAng - 0.05;
            if (!inDoor && nextDist > maxOuter && nextDist > 0.0001) {
              nextX = indoorZone.x + (ndx / nextDist) * maxOuter;
              nextZ = indoorZone.z + (ndz / nextDist) * maxOuter;
            }
          }
        } else if (prevDist < indoorZone.balconyR + 0.5) {
          // Keep players safely inside the golden 360° panoramic balcony railing
          const maxRail = indoorZone.balconyR - 0.55;
          if (nextDist > maxRail && nextDist > 0.0001) {
            nextX = indoorZone.x + (ndx / nextDist) * maxRail;
            nextZ = indoorZone.z + (ndz / nextDist) * maxRail;
          }
        }
      }

      // Unified walkable height: road asphalt (+0.16m) + suspension bridges + stupa stairs + analytic Dharahara spiral & round balcony + terraces + terrain
      const rawGroundY = terrainHeight(nextX, nextZ);
      const onPavedRoad = isNearCorridor(
        corridorSamples,
        nextX,
        nextZ,
        0,
        2.9
      );
      const groundY = onPavedRoad ? rawGroundY + 0.165 : rawGroundY;
      const walkable = sampleWalkableSurface(
        groundY,
        position.y,
        nextX,
        nextZ,
        bridges,
        platforms,
        ramps,
        0.95,
        spiralStair,
        roundBalcony
      );
      onBridge = walkable.onBridge;

      // Solid bridge side-railing constraint when walking on a bridge span
      // (lets you cross safely without walking through the steel cables; jump to dive off)
      if (walkable.activeBridge && walkable.activeBridge.onSpan && grounded) {
        const ab = walkable.activeBridge;
        const maxSide = 0.48;
        if (Math.abs(ab.lz) > maxSide) {
          const clampedLZ = THREE.MathUtils.clamp(ab.lz, -maxSide, maxSide);
          const cosR = Math.cos(ab.bridge.rotY);
          const sinR = Math.sin(ab.bridge.rotY);
          nextX = ab.bridge.x + ab.lx * cosR + clampedLZ * sinR;
          nextZ = ab.bridge.z - ab.lx * sinR + clampedLZ * cosR;
        }
      }

      // Water swimming detection (only when NOT standing dry on a bridge deck or monument!)
      const inRiver = !onBridge && !walkable.onMonument && isInRiverWater(corridorSamples, nextX, nextZ);
      isSwimming = inRiver;

      const surfaceY = inRiver ? groundY - 0.55 : walkable.y;
      const wantsJump = keys.has('Space') || touchInput.jumpRequested;
      touchInput.jumpRequested = false;

      if (isSwimming) {
        const waterBob = Math.sin(t * 2.8) * 0.08 * motion;
        if (wantsJump) {
          verticalVel = 8.4;
          grounded = false;
          jumpsUsed = 1;
          coyoteTimer = 0;
          onJump?.();
        }
        position.y = THREE.MathUtils.damp(position.y, surfaceY + waterBob, 9, delta);
        grounded = true;
        coyoteTimer = 0.12;
        jumpsUsed = 0;
      } else {
        if (grounded) {
          coyoteTimer = 0.13;
          jumpsUsed = 0;
        } else {
          coyoteTimer = Math.max(0, coyoteTimer - delta);
        }

        // Responsive jump + coyote time + mid-air double jump
        if (wantsJump && (coyoteTimer > 0 || jumpsUsed < 2)) {
          verticalVel = jumpsUsed === 0 ? 8.3 : 7.6;
          grounded = false;
          coyoteTimer = 0;
          jumpsUsed++;
          onJump?.();
        }

        if (!grounded || position.y > surfaceY + 0.58) {
          grounded = false;
          verticalVel -= 20.5 * delta;
          position.y += verticalVel * delta;
          if (position.y <= surfaceY) {
            position.y = surfaceY;
            verticalVel = 0;
            grounded = true;
            jumpsUsed = 0;
          }
        } else if (surfaceY >= position.y) {
          // Instant upward snap on stairs/ramps/slopes prevents legs slicing inside steps
          position.y = surfaceY;
        } else {
          position.y = THREE.MathUtils.damp(position.y, surfaceY, 26, delta);
        }
      }

      position.x = nextX;
      position.z = nextZ;

      avatar.root.position.copy(position);
      if (moving) {
        const faceYaw = Math.atan2(-moveDir.x, -moveDir.z);
        let diff = faceYaw - avatar.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        avatar.root.rotation.y += diff * Math.min(1, delta * 12);
        stridePhase += delta * (isSwimming ? 7.5 : sprinting ? 14.0 : 9.2) * (reducedMotion ? 0 : 1);
      } else {
        stridePhase = THREE.MathUtils.damp(stridePhase, 0, 6, delta);
      }

      // Swimming posture vs. climbing lean vs. upright walk
      const targetBodyPitch = isSwimming
        ? moving
          ? -1.15
          : -0.65
        : moving && slopeGrade > 0.22
          ? -0.2
          : 0;
      avatar.body.rotation.x = THREE.MathUtils.damp(avatar.body.rotation.x, targetBodyPitch, 10, delta);

      const swing = moving && !reducedMotion ? Math.sin(stridePhase) * (isSwimming ? 0.85 : sprinting ? 0.65 : 0.42) : 0;
      const idleBreath = !moving && !isSwimming ? Math.sin(t * 1.9) * motion : 0;
      const walkBounce = moving && grounded && !isSwimming ? Math.abs(Math.sin(stridePhase)) * 0.045 * motion : 0;
      avatar.body.position.y = walkBounce + idleBreath * 0.012;
      avatar.body.scale.set(1, 1 + idleBreath * 0.012, 1);
      avatar.body.rotation.z = !moving && !isSwimming ? Math.sin(t * 0.95) * 0.008 * motion : 0;
      avatar.legL.rotation.x = swing;
      avatar.legR.rotation.x = -swing;
      avatar.armL.rotation.x = isSwimming ? -swing * 1.1 - 0.5 : moving ? -swing * 0.7 : idleBreath * 0.035;
      avatar.armR.rotation.x = isSwimming ? swing * 1.1 - 0.5 : moving ? swing * 0.7 : -idleBreath * 0.035;
      avatar.armL.rotation.z = !moving && !isSwimming ? 0.02 + Math.sin(t * 1.6) * 0.012 * motion : 0;
      avatar.armR.rotation.z = !moving && !isSwimming ? -0.02 - Math.sin(t * 1.6) * 0.012 * motion : 0;

      const bob =
        cameraMode === 'first' && moving && grounded && !isSwimming && motion > 0
          ? Math.sin(stridePhase * 2) * 0.018
          : 0;

      const pivotLambda = cameraMode === 'first' ? 28 : 16;
      smoothPivot.x = THREE.MathUtils.damp(smoothPivot.x, position.x, pivotLambda, delta);
      smoothPivot.y = THREE.MathUtils.damp(smoothPivot.y, position.y + (isSwimming ? 1.1 : 1.65), 14, delta);
      smoothPivot.z = THREE.MathUtils.damp(smoothPivot.z, position.z, pivotLambda, delta);

      if (cameraMode === 'first') {
        camera.position.set(
          position.x,
          position.y + (isSwimming ? 1.35 : 1.88) + bob,
          position.z
        );
        const cosP = Math.cos(pitch);
        lookTarget.set(
          camera.position.x - Math.sin(yaw) * cosP * 10,
          camera.position.y + Math.sin(pitch) * 10,
          camera.position.z - Math.cos(yaw) * cosP * 10
        );
        camera.lookAt(lookTarget);
      } else {
        // Smart indoor camera: keeps the avatar CENTERED, level eye-line looking FORWARD
        // along the spiral staircase, and strictly inside the open corridor between core and wall!
        const insideTower =
          indoorZone !== undefined &&
          Math.hypot(position.x - indoorZone.x, position.z - indoorZone.z) < indoorZone.innerR + 0.25 &&
          position.y < indoorZone.maxY - 0.35;
        // Gentle spiral-stair tangent camera assist only once clearly aligned with the curve
        // (avoids snapping sideways when entering straight through the south doorway)
        if (insideTower && indoorZone && moving && !dragging && !pointerLocked && Math.abs(forwardInput) > 0.2) {
          const dx = position.x - indoorZone.x;
          const dz = position.z - indoorZone.z;
          const r = Math.hypot(dx, dz);
          if (r > indoorZone.coreR + 0.4 && r < indoorZone.innerR - 0.5) {
            const ang = Math.atan2(dx, dz);
            const tUpX = Math.cos(ang);
            const tUpZ = -Math.sin(ang);
            const fwdX = -Math.sin(yaw);
            const fwdZ = -Math.cos(yaw);
            const dotUp = fwdX * tUpX + fwdZ * tUpZ;
            if (Math.abs(dotUp) > 0.35) {
              const targetYaw =
                dotUp >= 0 ? Math.atan2(-tUpX, -tUpZ) : Math.atan2(tUpX, tUpZ);
              let diff = targetYaw - yaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              if (Math.abs(diff) < 0.95) {
                yaw += diff * Math.min(1, delta * 1.8);
              }
            }
          }
        }
        // Detect if player is inside ANY enterable house, temple sanctum, or city shop platform
        let activePlatform: WalkablePlatform | null = null;
        if (!insideTower) {
          for (let i = 0; i < platforms.length; i++) {
            const p = platforms[i];
            // Only apply snug indoor camera to smaller enclosed interiors (skip wide open stupa terraces)
            if (p.halfW > 6.5 || p.halfD > 6.5) continue;
            const dx = position.x - p.x;
            const dz = position.z - p.z;
            const cosR = Math.cos(-p.rotY);
            const sinR = Math.sin(-p.rotY);
            const lx = dx * cosR - dz * sinR;
            const lz = dx * sinR + dz * cosR;
            if (
              Math.abs(lx) < p.halfW - 0.15 &&
              Math.abs(lz) < p.halfD - 0.15 &&
              Math.abs(position.y - p.topY) < 1.8
            ) {
              activePlatform = p;
              break;
            }
          }
        }
        const insideAnyBuilding = insideTower || activePlatform !== null;

        const targetDist = insideTower ? 2.65 : activePlatform ? 2.45 : 6.8;
        const targetHeight = insideTower
          ? 0.28
          : activePlatform
            ? 0.34
            : 1.45 + Math.max(0, -pitch) * 4.2;
        smoothCamDist = THREE.MathUtils.damp(smoothCamDist, targetDist, 9.5, delta);
        smoothCamHeight = THREE.MathUtils.damp(smoothCamHeight, targetHeight, 9.5, delta);

        const dist = smoothCamDist;
        const camHeight = smoothCamHeight;
        let idealX = smoothPivot.x + Math.sin(yaw) * Math.cos(pitch) * dist;
        let idealZ = smoothPivot.z + Math.cos(yaw) * Math.cos(pitch) * dist;
        if (insideTower && indoorZone) {
          const cdx = idealX - indoorZone.x;
          const cdz = idealZ - indoorZone.z;
          const cd = Math.hypot(cdx, cdz);
          const maxCamR = indoorZone.innerR - 0.85;
          const minCamR = indoorZone.coreR + 0.55;
          if (cd > maxCamR && cd > 0.001) {
            idealX = indoorZone.x + (cdx / cd) * maxCamR;
            idealZ = indoorZone.z + (cdz / cd) * maxCamR;
          } else if (cd < minCamR && cd > 0.001) {
            idealX = indoorZone.x + (cdx / cd) * minCamR;
            idealZ = indoorZone.z + (cdz / cd) * minCamR;
          }
        } else if (activePlatform) {
          // Clamp camera strictly inside the building's oriented walls so walls never block interior view
          const p = activePlatform;
          const dx = idealX - p.x;
          const dz = idealZ - p.z;
          const cosR = Math.cos(-p.rotY);
          const sinR = Math.sin(-p.rotY);
          let lx = dx * cosR - dz * sinR;
          let lz = dx * sinR + dz * cosR;
          const pad = 0.65;
          lx = THREE.MathUtils.clamp(lx, -(p.halfW - pad), p.halfW - pad);
          lz = THREE.MathUtils.clamp(lz, -(p.halfD - pad), p.halfD - pad);
          const fCos = Math.cos(p.rotY);
          const fSin = Math.sin(p.rotY);
          idealX = p.x + lx * fCos - lz * fSin;
          idealZ = p.z + lx * fSin + lz * fCos;
        }
        const idealY = insideAnyBuilding
          ? Math.min(smoothPivot.y + camHeight + (insideTower ? -Math.sin(pitch) * 0.45 : -Math.sin(pitch) * 0.3), position.y + 2.55)
          : Math.max(
              terrainHeight(idealX, idealZ) + 1.35,
              smoothPivot.y + camHeight - Math.sin(pitch) * 1.9
            );
        camTargetPos.set(idealX, idealY, idealZ);
        camera.position.copy(camTargetPos);
        if (insideAnyBuilding) {
          // Aim slightly ahead of the avatar so stairs, counters, shelves & sanctum stay cleanly framed
          lookTarget.set(
            smoothPivot.x - Math.sin(yaw) * 1.25,
            smoothPivot.y + 0.1 + Math.sin(pitch) * 0.75,
            smoothPivot.z - Math.cos(yaw) * 1.25
          );
          camera.lookAt(lookTarget);
        } else {
          camera.lookAt(smoothPivot);
        }
      }

      // Base elevation displayed in Kathmandu Valley scale (1,350m valley floor + terrain climb)
      const elevationM = Math.round(1350 + Math.max(0, position.y) * 18);
      return { speed, grounded, isSwimming, onBridge, elevationM };
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      domElement.removeEventListener('mousedown', onMouseDown);
      domElement.removeEventListener('dblclick', onDblClick);
      domElement.removeEventListener('touchstart', onTouchStart);
      domElement.removeEventListener('touchmove', onTouchMove);
      domElement.removeEventListener('touchend', onTouchEnd);
      domElement.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      domElement.removeEventListener('wheel', onWheel);
      document.removeEventListener('pointerlockchange', updatePointerState);
      scene.remove(avatar.root);
    },
  };
}
