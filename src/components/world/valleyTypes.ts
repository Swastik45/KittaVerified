export type CameraMode = 'third' | 'first';

export type TimeOfDayId = 'day' | 'morning' | 'golden' | 'sunset' | 'dusk' | 'night';

export interface TimeOfDayPreset {
  id: TimeOfDayId;
  label: string;
  tod: number; // 0..1 along the sky/lighting curve
}

export const TIME_OF_DAY_PRESETS: TimeOfDayPreset[] = [
  { id: 'day', label: 'DAY', tod: 0.04 },
  { id: 'morning', label: 'MORNING', tod: 0.2 },
  { id: 'golden', label: 'GOLDEN', tod: 0.4 },
  { id: 'sunset', label: 'SUNSET', tod: 0.56 },
  { id: 'dusk', label: 'DUSK', tod: 0.74 },
  { id: 'night', label: 'NIGHT', tod: 0.94 },
];

export function todIdFromValue(tod: number): TimeOfDayId {
  const t = ((tod % 1) + 1) % 1;
  if (t < 0.12) return 'day';
  if (t < 0.3) return 'morning';
  if (t < 0.48) return 'golden';
  if (t < 0.65) return 'sunset';
  if (t < 0.84) return 'dusk';
  return 'night';
}

export interface ValleyWaypoint {
  id: string;
  label: string;
  kicker: string;
  description: string;
  x: number;
  z: number;
  spawnX: number;
  spawnZ: number;
  lookX: number;
  lookZ: number;
  accent: string;
}

export interface WorldObstacle {
  x: number;
  z: number;
  r: number;
}

/**
 * Oriented 2D box collider for temples, Swayambhunath Stupa plinth,
 * houses, Patis, and towers so walls feel crisp & accurate.
 */
export interface BoxCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotY: number;
}

/**
 * Walkable elevated bridge deck surface matching buildSuspensionBridge's
 * exact local-X span & catenary sag curve.
 */
export interface BridgeDeck {
  x: number;
  z: number;
  halfLen: number; // along local X (span * 0.5)
  halfWidth: number; // along local Z (~0.75m inside railings)
  rotY: number; // atan2(-right.z, right.x) so local +X crosses the river
  baseY: number;
  sagDepth: number; // matches buildSuspensionBridge (0.22)
}

/**
 * Walkable stepped monument terrace / plinth (Swayambhunath Stupa tiers,
 * Pagoda bases, Pati decks) with optional climbable ramp direction.
 */
export interface WalkablePlatform {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotY: number;
  topY: number;
  /** True for elevated floor/balcony slabs with walkable space underneath (e.g. Dharahara stairwell). */
  allowUnder?: boolean;
}

export interface WalkableRamp {
  x: number;
  z: number;
  halfW: number; // perpendicular width
  halfLen: number; // length along ramp axis (local Z)
  rotY: number;
  lowY: number; // height at local +halfLen
  highY: number; // height at local -halfLen
}

/**
 * Analytic continuous spiral staircase surface (zero seams, zero drop-through gaps).
 */
export interface SpiralStair {
  x: number;
  z: number;
  innerR: number;
  outerR: number;
  startAngle: number;
  totalTurns: number;
  baseY: number;
  topY: number;
}

/**
 * Hollow cylindrical tower zone used for continuous core/wall containment
 * and wall-safe indoor 3rd-person camera clamping (e.g. Dharahara).
 */
export interface IndoorZone {
  x: number;
  z: number;
  coreR: number;
  innerR: number;
  balconyR: number;
  baseY: number;
  maxY: number;
  /** Half-angle (radians) of the ground-floor doorway centered on +Z (south). */
  doorHalfAng: number;
  doorMaxY: number;
}

/**
 * Exact circular balcony deck with a rectangular stairwell hatch cutout
 * (matches Three.js ExtrudeGeometry deck 1:1 — zero poking square corners!).
 */
export interface RoundBalcony {
  x: number;
  z: number;
  outerR: number;
  topY: number;
  hatchMinX: number;
  hatchMaxX: number;
  hatchMinZ: number;
  hatchMaxZ: number;
  /** Optional radial-arc hatch for zero-head-clip spiral exit (matches ExtrudeGeometry 1:1). */
  hatchInnerR?: number;
  hatchOuterR?: number;
  hatchMinAng?: number;
  hatchMaxAng?: number;
}

export interface CorridorSample {
  x: number;
  z: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
}

export interface TouchInputState {
  moveX: number; // -1..1 (right positive)
  moveY: number; // -1..1 (forward positive)
  sprinting: boolean;
  jumpRequested: boolean;
}

export interface ValleyTelemetry {
  x: number;
  y: number;
  z: number;
  yaw: number; // radians, 0 faces -Z
  speed: number;
  fps: number;
  tod: number;
  autoTime: boolean;
  visibleChunks: number;
  totalChunks: number;
  tokensCollected: number;
  tokensTotal: number;
  pointerLocked: boolean;
  cameraMode: CameraMode;
  isSwimming: boolean;
  onBridge: boolean;
  elevationM: number;
  nearbyWaypoint: ValleyWaypoint | null;
  headingDeg: number; // 0..360 (0 = North / -Z)
}

export interface ValleyWorldHandle {
  teleportTo: (waypoint: ValleyWaypoint) => void;
  setCameraMode: (mode: CameraMode) => void;
  setTimeOfDay: (tod: number) => void;
  setAutoTime: (auto: boolean) => void;
  requestPointerLock: () => void;
  resetSpawn: () => void;
  setTouchInput: (input: Partial<TouchInputState>) => void;
  triggerJump: () => void;
  inspectNearby: () => void;
  setMuted: (muted: boolean) => void;
}
