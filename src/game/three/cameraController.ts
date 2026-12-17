/**
 * Cinematic Third-Person Action Camera Controller, Wall Collision Solver,
 * Mission Intro Flyover Choreography & User Camera Settings (Stage 5.11).
 *
 * Calibrated directly so an adult infantry soldier (H = 2.20 m) occupies
 * 45-60% (~51-55% default) of the viewport height with smooth critically-damped
 * spring inertia, natural acceleration/deceleration, adaptive follow distance,
 * instant left/right shoulder switching, 9-ray + analytical AABB anti-clipping,
 * and bespoke ~4.8s skippable intro flyovers for all 13 maps.
 */

import * as THREE from 'three';
import { SOLDIER_HEIGHT_M } from '../worldScale';
import { BATTLE_SCALE, worldToThree } from './webgl';
import type { BattleState, MapObstacle as Obstacle } from '../types';
import type { MapArtId } from './mapLandmarks';

export type ShoulderSide = 1 | -1;

export interface CameraSettings {
  /** Multiplier on default infantry/tank follow distance (0.70..1.45, default 1.0). */
  distanceScale: number;
  /** Offset added to camera height in meters (-0.6..+1.0, default 0.0). */
  heightOffset: number;
  /** Vertical field of view in degrees (40..64, default 48). */
  fov: number;
  /** Mouse/key camera orbit sensitivity multiplier (0.4..2.0, default 1.0). */
  rotationSensitivity: number;
  /** Camera position/target damping speed multiplier (0.5..1.8, default 1.0). */
  followSpeed: number;
  /** Lateral over-the-shoulder offset in meters (-0.75..+0.9, default 0.28). */
  shoulderOffset: number;
  /** Active camera shoulder side: 1 = right shoulder, -1 = left shoulder. */
  shoulderSide: ShoulderSide;
  /** Walking camera bob intensity (0.0..1.5, default 0.40). */
  bobIntensity: number;
  /** Smoothly recenter orbitYaw behind moving unit when user stops dragging. */
  autoReturnBehindUnit: boolean;
  /** Dynamically adapt follow distance based on speed, stance, and tight alleys. */
  adaptiveDistance: boolean;
  /** Play short skippable cinematic camera flyover at the start of every mission. */
  introFlyoverEnabled: boolean;
}

export const DEFAULT_CAMERA_SETTINGS: CameraSettings = {
  distanceScale: 1.0,
  heightOffset: 0.0,
  fov: 48,
  rotationSensitivity: 1.0,
  followSpeed: 1.0,
  shoulderOffset: 0.28,
  shoulderSide: 1,
  bobIntensity: 0.4,
  autoReturnBehindUnit: true,
  adaptiveDistance: true,
  introFlyoverEnabled: true,
};

const CAMERA_SETTINGS_STORAGE_KEY = 'ardenna_camera_settings_v4';
const LEGACY_CAMERA_SETTINGS_STORAGE_KEY = 'ardenna_camera_settings_v3';

export function clampCameraSettings(raw: Partial<CameraSettings> | null | undefined): CameraSettings {
  const s = raw ?? {};
  const clamp = (v: unknown, min: number, max: number, fallback: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    return Math.max(min, Math.min(max, n));
  };
  const shoulderSide: ShoulderSide =
    s.shoulderSide === -1 ? -1 : s.shoulderSide === 1 ? 1 : DEFAULT_CAMERA_SETTINGS.shoulderSide;
  return {
    distanceScale: clamp(s.distanceScale, 0.7, 1.45, DEFAULT_CAMERA_SETTINGS.distanceScale),
    heightOffset: clamp(s.heightOffset, -0.6, 1.0, DEFAULT_CAMERA_SETTINGS.heightOffset),
    fov: clamp(s.fov, 40, 64, DEFAULT_CAMERA_SETTINGS.fov),
    rotationSensitivity: clamp(s.rotationSensitivity, 0.4, 2.0, DEFAULT_CAMERA_SETTINGS.rotationSensitivity),
    followSpeed: clamp(s.followSpeed, 0.5, 1.8, DEFAULT_CAMERA_SETTINGS.followSpeed),
    shoulderOffset: clamp(s.shoulderOffset, -0.75, 0.9, DEFAULT_CAMERA_SETTINGS.shoulderOffset),
    shoulderSide,
    bobIntensity: clamp(s.bobIntensity, 0.0, 1.5, DEFAULT_CAMERA_SETTINGS.bobIntensity),
    autoReturnBehindUnit:
      typeof s.autoReturnBehindUnit === 'boolean'
        ? s.autoReturnBehindUnit
        : DEFAULT_CAMERA_SETTINGS.autoReturnBehindUnit,
    adaptiveDistance:
      typeof s.adaptiveDistance === 'boolean'
        ? s.adaptiveDistance
        : DEFAULT_CAMERA_SETTINGS.adaptiveDistance,
    introFlyoverEnabled:
      typeof s.introFlyoverEnabled === 'boolean'
        ? s.introFlyoverEnabled
        : DEFAULT_CAMERA_SETTINGS.introFlyoverEnabled,
  };
}

export function toggleCameraShoulder(settings: CameraSettings): CameraSettings {
  const nextSide: ShoulderSide = settings.shoulderSide === 1 ? -1 : 1;
  // Ensure noticeable lateral framing when user flips shoulder even if shoulderOffset was 0
  const mag = Math.max(0.24, Math.abs(settings.shoulderOffset));
  return clampCameraSettings({
    ...settings,
    shoulderSide: nextSide,
    shoulderOffset: mag,
  });
}

export function loadCameraSettings(): CameraSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_CAMERA_SETTINGS };
  }
  try {
    const raw =
      window.localStorage.getItem(CAMERA_SETTINGS_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_CAMERA_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CAMERA_SETTINGS };
    return clampCameraSettings(JSON.parse(raw) as Partial<CameraSettings>);
  } catch {
    return { ...DEFAULT_CAMERA_SETTINGS };
  }
}

export function saveCameraSettings(settings: CameraSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      CAMERA_SETTINGS_STORAGE_KEY,
      JSON.stringify(clampCameraSettings(settings)),
    );
  } catch {
    // ignore storage quota failures
  }
}

export interface ThirdPersonProfile {
  baseDist: number;
  baseHeight: number;
  lookAhead: number;
  lookAtHeight: number;
  shoulderScale: number;
  minPullInDist: number;
  yawFollowSpeed: number;
}

/**
 * Computes exact camera geometry profile for infantry, indoor cutaway, or tanks.
 *
 * Math verification for default infantry (`fov = 48°`, `dist = 4.65`, `height = 2.22`,
 * `lookAhead = 7.2`, `lookAtHeight = 1.44`, `H = 2.20`):
 *  - Distance from camera to soldier chest (y = 1.1m): ~4.80 m
 *  - Vertical visible span at soldier: 2 * 4.80 * tan(24°) = 4.27 m
 *  - Soldier height fraction: 2.20 / 4.27 = 51.5% (firmly inside 45-60%!)
 */
export function getThirdPersonProfile(opts: {
  isTank: boolean;
  isBossTank?: boolean;
  isIndoors?: boolean;
  stance?: 'standing' | 'crouching' | 'prone';
}): ThirdPersonProfile {
  if (opts.isTank) {
    const heavy = Boolean(opts.isBossTank);
    return {
      baseDist: heavy ? 10.4 : 8.2,
      baseHeight: heavy ? 4.2 : 3.55,
      lookAhead: 9.5,
      lookAtHeight: heavy ? 2.5 : 2.3,
      shoulderScale: 0.45,
      minPullInDist: 5.0,
      yawFollowSpeed: 3.1,
    };
  }
  if (opts.isIndoors) {
    return {
      baseDist: 7.4,
      baseHeight: 8.6,
      lookAhead: 1.6,
      lookAtHeight: 1.4,
      shoulderScale: 0.15,
      minPullInDist: 3.5,
      yawFollowSpeed: 5.2,
    };
  }
  const stanceDrop = opts.stance === 'prone' ? -0.58 : opts.stance === 'crouching' ? -0.28 : 0;
  return {
    baseDist: 4.65,
    baseHeight: 2.22 + stanceDrop * 0.55,
    lookAhead: 7.2,
    lookAtHeight: 1.44 + stanceDrop * 0.65,
    shoulderScale: 1.0,
    minPullInDist: 1.85,
    yawFollowSpeed: 5.8,
  };
}

export interface ThirdPersonPoseInput {
  unitX: number;
  unitY: number;
  unitZ: number;
  viewAngle: number;
  isTank: boolean;
  isBossTank?: boolean;
  isIndoors?: boolean;
  stance?: 'standing' | 'crouching' | 'prone';
  zoomFactor: number;
  settings: CameraSettings;
  walkCycle?: number;
  isMoving?: boolean;
  /** Signed shoulder offset override in meters (from smoothed rig state). */
  effectiveShoulder?: number;
  /** Additional adaptive distance offset in meters (sprint pullback / alley tuck). */
  adaptiveDistOffset?: number;
  /** Dynamic FOV override (from speed boost / aim zoom). */
  effectiveFov?: number;
  /** Subtle acceleration/deceleration forward lag in meters. */
  inertiaLag?: number;
}

export interface ThirdPersonPoseResult {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  profile: ThirdPersonProfile;
}

export function computeThirdPersonPose(
  input: ThirdPersonPoseInput,
  outPos = new THREE.Vector3(),
  outTarget = new THREE.Vector3(),
): ThirdPersonPoseResult {
  const profile = getThirdPersonProfile({
    isTank: input.isTank,
    isBossTank: input.isBossTank,
    isIndoors: input.isIndoors,
    stance: input.stance,
  });

  const adaptiveOff = input.adaptiveDistOffset ?? 0;
  const lagOff = input.inertiaLag ?? 0;
  const dist = Math.max(
    profile.minPullInDist,
    profile.baseDist * input.settings.distanceScale * input.zoomFactor + adaptiveOff + lagOff,
  );
  const bob =
    !input.isTank && !input.isIndoors && input.isMoving && input.walkCycle !== undefined
      ? Math.sin(input.walkCycle * 2) * 0.052 * input.settings.bobIntensity
      : 0;
  const bobSway =
    !input.isTank && !input.isIndoors && input.isMoving && input.walkCycle !== undefined
      ? Math.cos(input.walkCycle) * 0.028 * input.settings.bobIntensity
      : 0;

  const height =
    input.unitY +
    (profile.baseHeight + input.settings.heightOffset) *
      THREE.MathUtils.lerp(1, input.zoomFactor, 0.65) +
    bob;

  const fwdX = Math.cos(input.viewAngle);
  const fwdZ = Math.sin(input.viewAngle);
  // Right-hand perpendicular vector on XZ plane
  const rightX = -fwdZ;
  const rightZ = fwdX;

  const signedShoulder =
    input.effectiveShoulder !== undefined
      ? input.effectiveShoulder
      : input.settings.shoulderOffset * input.settings.shoulderSide;
  const shoulder = signedShoulder * profile.shoulderScale + bobSway;

  outPos.set(
    input.unitX - fwdX * dist + rightX * shoulder,
    height,
    input.unitZ - fwdZ * dist + rightZ * shoulder,
  );
  outTarget.set(
    input.unitX + fwdX * profile.lookAhead + rightX * (shoulder * 0.62),
    input.unitY + profile.lookAtHeight + bob * 0.35,
    input.unitZ + fwdZ * profile.lookAhead + rightZ * (shoulder * 0.62),
  );

  return {
    position: outPos,
    target: outTarget,
    fov: input.effectiveFov ?? input.settings.fov,
    profile,
  };
}

// ============================================================================
// CRITICALLY-DAMPED SPRING-DAMPER RIG (NATURAL INERTIA, ACCEL & DECEL)
// ============================================================================

export interface CinematicCameraRigState {
  posVel: THREE.Vector3;
  targetVel: THREE.Vector3;
  yawVel: number;
  currentShoulder: number;
  shoulderVel: number;
  adaptiveDistOffset: number;
  adaptiveDistVel: number;
  currentFov: number;
  fovVel: number;
  smoothedSpeedRatio: number;
  inertiaLag: number;
  lastUnitXZ: THREE.Vector2;
  hasLastUnitXZ: boolean;
}

export function createCinematicCameraRigState(
  initialSettings: CameraSettings = DEFAULT_CAMERA_SETTINGS,
): CinematicCameraRigState {
  return {
    posVel: new THREE.Vector3(),
    targetVel: new THREE.Vector3(),
    yawVel: 0,
    currentShoulder: initialSettings.shoulderOffset * initialSettings.shoulderSide,
    shoulderVel: 0,
    adaptiveDistOffset: 0,
    adaptiveDistVel: 0,
    currentFov: initialSettings.fov,
    fovVel: 0,
    smoothedSpeedRatio: 0,
    inertiaLag: 0,
    lastUnitXZ: new THREE.Vector2(),
    hasLastUnitXZ: false,
  };
}

export function resetCinematicCameraRigVelocity(
  rig: CinematicCameraRigState,
  settings: CameraSettings,
  unitX?: number,
  unitZ?: number,
): void {
  rig.posVel.set(0, 0, 0);
  rig.targetVel.set(0, 0, 0);
  rig.yawVel = 0;
  rig.shoulderVel = 0;
  rig.adaptiveDistVel = 0;
  rig.fovVel = 0;
  rig.smoothedSpeedRatio = 0;
  rig.inertiaLag = 0;
  rig.currentShoulder = settings.shoulderOffset * settings.shoulderSide;
  rig.currentFov = settings.fov;
  if (unitX !== undefined && unitZ !== undefined) {
    rig.lastUnitXZ.set(unitX, unitZ);
    rig.hasLastUnitXZ = true;
  } else {
    rig.hasLastUnitXZ = false;
  }
}

/**
 * Critically-damped scalar spring damper (Game Programming Gems 4).
 * Delivers physically grounded acceleration from rest and zero-overshoot deceleration.
 */
export function smoothDampScalar(
  current: number,
  target: number,
  velocity: number,
  smoothTime: number,
  maxSpeed: number,
  dt: number,
): { value: number; velocity: number } {
  const safeDt = Math.max(0.0001, Math.min(0.125, dt));
  const safeSmooth = Math.max(0.001, smoothTime);
  const omega = 2 / safeSmooth;
  const x = omega * safeDt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);

  let change = current - target;
  const originalTo = target;
  const maxChange = maxSpeed * safeSmooth;
  change = Math.max(-maxChange, Math.min(maxChange, change));
  const clampedTarget = current - change;

  const temp = (velocity + omega * change) * safeDt;
  let newVel = (velocity - omega * temp) * exp;
  let output = clampedTarget + (change + temp) * exp;

  // Prevent overshoot on steep steps
  if ((originalTo - current > 0) === (output > originalTo)) {
    output = originalTo;
    newVel = (output - originalTo) / safeDt;
  }
  return { value: output, velocity: newVel };
}

/**
 * Critically-damped Vector3 spring damper (zero heap allocations).
 */
export function smoothDampVec3(
  current: THREE.Vector3,
  target: THREE.Vector3,
  velocity: THREE.Vector3,
  smoothTime: number,
  maxSpeed: number,
  dt: number,
): THREE.Vector3 {
  const rx = smoothDampScalar(current.x, target.x, velocity.x, smoothTime, maxSpeed, dt);
  const ry = smoothDampScalar(current.y, target.y, velocity.y, smoothTime, maxSpeed, dt);
  const rz = smoothDampScalar(current.z, target.z, velocity.z, smoothTime, maxSpeed, dt);
  current.set(rx.value, ry.value, rz.value);
  velocity.set(rx.velocity, ry.velocity, rz.velocity);
  return current;
}

/**
 * Critically-damped angular yaw follower (shortest arc, bounded turn velocity, zero whips).
 */
export function smoothDampAngle(
  current: number,
  target: number,
  velocity: number,
  smoothTime: number,
  maxAngularSpeed: number,
  dt: number,
): { value: number; velocity: number } {
  let delta = target - current;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const res = smoothDampScalar(current, current + delta, velocity, smoothTime, maxAngularSpeed, dt);
  return res;
}

export interface AdaptiveRigStepInput {
  unitX: number;
  unitZ: number;
  isMoving: boolean;
  isSprinting?: boolean;
  isTank: boolean;
  isIndoors: boolean;
  stance: 'standing' | 'crouching' | 'prone';
  wallFraction: number;
  settings: CameraSettings;
  dt: number;
}

/**
 * Updates dynamic shoulder glide, speed-based acceleration lag, adaptive follow
 * distance (sprint pullback / idle tuck / narrow-alley centering), and dynamic FOV.
 */
export function updateCinematicRigDynamics(
  rig: CinematicCameraRigState,
  input: AdaptiveRigStepInput,
): {
  effectiveShoulder: number;
  adaptiveDistOffset: number;
  effectiveFov: number;
  inertiaLag: number;
} {
  const safeDt = Math.max(0.0001, Math.min(0.125, input.dt));

  // Measure actual unit planar speed (m/s) so inertia reflects true acceleration & braking
  let speedMps = 0;
  if (rig.hasLastUnitXZ) {
    const dist = Math.hypot(input.unitX - rig.lastUnitXZ.x, input.unitZ - rig.lastUnitXZ.y);
    // Ignore teleports / unit switches (> 6m in one frame)
    if (dist < 6.0) {
      speedMps = dist / safeDt;
    }
  }
  rig.lastUnitXZ.set(input.unitX, input.unitZ);
  rig.hasLastUnitXZ = true;

  const nominalRunSpeed = input.isTank ? 5.2 : 4.2;
  const rawSpeedRatio = input.isMoving
    ? THREE.MathUtils.clamp(Math.max(0.45, speedMps / nominalRunSpeed), 0, 1.35)
    : THREE.MathUtils.clamp(speedMps / nominalRunSpeed, 0, 1.0);
  const sprintBoost = input.isSprinting && !input.isTank ? 0.25 : 0;
  const targetSpeedRatio = Math.min(1.4, rawSpeedRatio + sprintBoost);

  // Smooth acceleration vs. graceful deceleration
  const speedLambda = targetSpeedRatio > rig.smoothedSpeedRatio ? 5.2 : 3.4;
  const prevSpeedRatio = rig.smoothedSpeedRatio;
  rig.smoothedSpeedRatio = THREE.MathUtils.damp(
    rig.smoothedSpeedRatio,
    targetSpeedRatio,
    speedLambda,
    safeDt,
  );

  // Natural camera acceleration lag (pulls slightly back when accelerating, gently settles on stop)
  const accel = (rig.smoothedSpeedRatio - prevSpeedRatio) / safeDt;
  const targetLag = input.isIndoors
    ? 0
    : THREE.MathUtils.clamp(accel * 0.08 + rig.smoothedSpeedRatio * 0.14, -0.18, 0.36);
  rig.inertiaLag = THREE.MathUtils.damp(rig.inertiaLag, targetLag, 4.8, safeDt);

  // Adaptive distance: widens slightly on sprint/open ground, tucks slightly when crouching/idle
  // Keep within bounds so infantry always stays cleanly inside 45-60% screen height!
  let targetAdaptiveDist = 0;
  if (input.settings.adaptiveDistance && !input.isIndoors) {
    const movePullback = rig.smoothedSpeedRatio * (input.isTank ? 0.65 : 0.34);
    const stanceAdjust =
      input.stance === 'prone' ? -0.22 : input.stance === 'crouching' ? -0.12 : 0;
    const alleyTuck = input.wallFraction < 0.92 ? -(1 - input.wallFraction) * 0.35 : 0;
    targetAdaptiveDist = movePullback + stanceAdjust + alleyTuck;
  }
  const distRes = smoothDampScalar(
    rig.adaptiveDistOffset,
    targetAdaptiveDist,
    rig.adaptiveDistVel,
    0.26,
    6.0,
    safeDt,
  );
  rig.adaptiveDistOffset = distRes.value;
  rig.adaptiveDistVel = distRes.velocity;

  // Smooth shoulder swap + gentle centering in tight alleys so walls never clip/occlude the unit
  const alleyCenterFactor = THREE.MathUtils.smoothstep(input.wallFraction, 0.45, 0.88);
  const targetShoulder =
    input.settings.shoulderOffset * input.settings.shoulderSide * (0.35 + 0.65 * alleyCenterFactor);
  const shRes = smoothDampScalar(
    rig.currentShoulder,
    targetShoulder,
    rig.shoulderVel,
    0.16,
    8.5,
    safeDt,
  );
  rig.currentShoulder = shRes.value;
  rig.shoulderVel = shRes.velocity;

  // Dynamic FOV subtly breathes +0..+2.8° while sprinting/moving fast
  const fovKick =
    input.settings.adaptiveDistance && !input.isIndoors
      ? Math.max(0, rig.smoothedSpeedRatio - 0.35) * (input.isTank ? 2.0 : 2.6)
      : 0;
  const targetFov = THREE.MathUtils.clamp(input.settings.fov + fovKick, 40, 66);
  const fovRes = smoothDampScalar(rig.currentFov, targetFov, rig.fovVel, 0.24, 30, safeDt);
  rig.currentFov = fovRes.value;
  rig.fovVel = fovRes.velocity;

  return {
    effectiveShoulder: rig.currentShoulder,
    adaptiveDistOffset: rig.adaptiveDistOffset,
    effectiveFov: rig.currentFov,
    inertiaLag: rig.inertiaLag,
  };
}

// ============================================================================
// 9-RAY WHISKER + ANALYTICAL OBSTACLE AABB CAMERA COLLISION SOLVER
// ============================================================================

export interface CameraCollisionState {
  currentFraction: number;
  fractionVel?: number;
  occlusionLift?: number;
}

const _ray = new THREE.Raycaster();
const _anchor = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _dirNorm = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _whiskerOrigin = new THREE.Vector3();
const _whiskerDest = new THREE.Vector3();

/**
 * Fast slab ray-AABB intersection in 3D returning entry hit fraction `t in [0, 1]`
 * or `null` if no intersection. Used as an analytical guarantee so cameras never
 * clip inside solid buildings or walls even in batched city sectors.
 */
function intersectSegmentAABB3D(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
): number | null {
  let tMin = 0;
  let tMax = 1;

  const checkAxis = (o: number, d: number, mn: number, mx: number): boolean => {
    if (Math.abs(d) < 1e-6) {
      return o >= mn && o <= mx;
    }
    let t1 = (mn - o) / d;
    let t2 = (mx - o) / d;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    return tMin <= tMax;
  };

  if (!checkAxis(ox, dx, minX, maxX)) return null;
  if (!checkAxis(oy, dy, minY, maxY)) return null;
  if (!checkAxis(oz, dz, minZ, maxZ)) return null;
  // Ignore if origin itself is already inside box (e.g., doorway threshold)
  if (tMin <= 0.001) return null;
  return tMin;
}

function isSolidCameraBlockingObstacle(obs: Obstacle): boolean {
  if (obs.destroyed) return false;
  if (obs.enterable) return false;
  return (
    obs.kind === 'building' ||
    obs.kind === 'wall' ||
    obs.kind === 'tower' ||
    (obs.kind === 'rail' && Boolean(obs.blocksMovement))
  );
}

/**
 * 9-ray spherical whisker + analytical AABB obstacle collision solver.
 * Guarantees the camera never clips inside buildings/walls and never gets blocked
 * behind corners while recovering smoothly with zero snaps or oscillation.
 */
export function resolveCameraWallCollision(
  unitPos: THREE.Vector3,
  desiredCamPos: THREE.Vector3,
  colliders: THREE.Object3D[],
  collisionState: CameraCollisionState,
  dt: number,
  opts: {
    isTank: boolean;
    isIndoors: boolean;
    minDist: number;
    obstacles?: Obstacle[];
    battleWidth?: number;
    battleHeight?: number;
  },
  outPos: THREE.Vector3,
): THREE.Vector3 {
  const safeDt = Math.max(0.0001, Math.min(0.125, dt));
  const hasAnalytical = Boolean(opts.obstacles && opts.battleWidth && opts.battleHeight);

  if (opts.isIndoors || (colliders.length === 0 && !hasAnalytical)) {
    collisionState.currentFraction = THREE.MathUtils.damp(
      collisionState.currentFraction,
      1.0,
      6.0,
      safeDt,
    );
    collisionState.occlusionLift = THREE.MathUtils.damp(
      collisionState.occlusionLift ?? 0,
      0,
      6.0,
      safeDt,
    );
    return outPos.copy(desiredCamPos);
  }

  _anchor.set(unitPos.x, unitPos.y + (opts.isTank ? 2.05 : 1.55), unitPos.z);
  _dir.copy(desiredCamPos).sub(_anchor);
  const fullDist = _dir.length();
  if (fullDist < 0.75) {
    return outPos.copy(desiredCamPos);
  }
  _dirNorm.copy(_dir).divideScalar(fullDist);
  _right.crossVectors(_dirNorm, _up);
  if (_right.lengthSq() < 0.0001) {
    _right.set(1, 0, 0);
  } else {
    _right.normalize();
  }

  // 9-ray spherical volume bundle: center + 4 cardinal + 4 diagonal whiskers
  const whiskerR = opts.isTank ? 0.68 : 0.44;
  const diag = whiskerR * 0.72;
  const offsets: [number, number][] = [
    [0, 0],
    [-whiskerR, 0],
    [whiskerR, 0],
    [0, whiskerR * 0.72],
    [0, -whiskerR * 0.45],
    [-diag, diag * 0.65],
    [diag, diag * 0.65],
    [-diag, -diag * 0.42],
    [diag, -diag * 0.42],
  ];

  const wallPad = opts.isTank ? 0.78 : 0.56;
  // Absolute closest distance to anchor on an active wall hit so camera never clips behind a wall
  // even when the soldier stands tightly backed up against a building facade.
  const hardWallMinDist = opts.isTank ? 1.35 : 0.65;
  let targetFraction = 1.0;

  // 1. Mesh Raycasting sweep (captures custom roof eaves, pillars, arches, fences)
  if (colliders.length > 0) {
    for (let i = 0; i < offsets.length; i++) {
      const [ox, oy] = offsets[i];
      _whiskerOrigin
        .copy(_anchor)
        .addScaledVector(_right, ox * 0.3)
        .addScaledVector(_up, oy * 0.3);
      _whiskerDest
        .copy(desiredCamPos)
        .addScaledVector(_right, ox)
        .addScaledVector(_up, oy);

      const wVec = _whiskerDest.sub(_whiskerOrigin);
      const wLen = wVec.length();
      if (wLen < 0.45) continue;

      _ray.set(_whiskerOrigin, wVec.divideScalar(wLen));
      _ray.far = wLen;
      const hits = _ray.intersectObjects(colliders, true);
      if (hits.length > 0) {
        const safeDist = Math.max(hardWallMinDist, hits[0].distance - wallPad);
        const frac = Math.min(1.0, safeDist / fullDist);
        if (frac < targetFraction) {
          targetFraction = frac;
        }
      }
    }
  }

  // 2. Analytical AABB sweep against solid battle obstacles (100% immune to thin-wall penetration)
  if (hasAnalytical && opts.obstacles && opts.battleWidth && opts.battleHeight) {
    const bw = opts.battleWidth;
    const bh = opts.battleHeight;
    const pad = wallPad;
    const segDx = desiredCamPos.x - _anchor.x;
    const segDy = desiredCamPos.y - _anchor.y;
    const segDz = desiredCamPos.z - _anchor.z;

    for (let i = 0; i < opts.obstacles.length; i++) {
      const obs = opts.obstacles[i];
      if (!isSolidCameraBlockingObstacle(obs)) continue;
      const center = worldToThree(obs.x + obs.w * 0.5, obs.y + obs.h * 0.5, bw, bh);
      const halfW = obs.w * BATTLE_SCALE * 0.5 + pad;
      const halfD = obs.h * BATTLE_SCALE * 0.5 + pad;
      const obsHeight =
        obs.kind === 'building'
          ? 11.5
          : obs.kind === 'tower'
            ? 14.0
            : 3.4;
      const hitT = intersectSegmentAABB3D(
        _anchor.x,
        _anchor.y,
        _anchor.z,
        segDx,
        segDy,
        segDz,
        center.x - halfW,
        center.x + halfW,
        -2.0,
        unitPos.y + obsHeight,
        center.z - halfD,
        center.z + halfD,
      );
      if (hitT !== null) {
        const safeT = Math.max(hardWallMinDist / fullDist, hitT - 0.02);
        if (safeT < targetFraction) {
          targetFraction = safeT;
        }
      }
    }
  }

  const minFrac = Math.min(1.0, hardWallMinDist / fullDist);
  targetFraction = Math.max(minFrac, Math.min(1.0, targetFraction));

  // Asymmetric damping: instant barrier clamp on pull-in guarantees zero single-frame
  // building penetration, while critically-damped spring recovery glides smoothly back out.
  if (targetFraction < collisionState.currentFraction) {
    collisionState.currentFraction = targetFraction;
    collisionState.fractionVel = 0;
  } else {
    const res = smoothDampScalar(
      collisionState.currentFraction,
      targetFraction,
      collisionState.fractionVel ?? 0,
      0.28,
      2.6,
      safeDt,
    );
    collisionState.currentFraction = res.value;
    collisionState.fractionVel = res.velocity;
  }

  // Slight protective vertical lift when pulled in tight so head/shoulders stay unoccluded
  const pullInSeverity = Math.max(0, 1 - collisionState.currentFraction);
  const targetLift = pullInSeverity > 0.22 ? (pullInSeverity - 0.22) * (opts.isTank ? 1.1 : 0.72) : 0;
  collisionState.occlusionLift = THREE.MathUtils.damp(
    collisionState.occlusionLift ?? 0,
    targetLift,
    8.5,
    safeDt,
  );

  outPos.copy(_anchor).addScaledVector(_dirNorm, fullDist * collisionState.currentFraction);
  outPos.y += collisionState.occlusionLift;
  return outPos;
}

// ============================================================================
// MISSION INTRO CINEMATIC CAMERA FLYOVERS (ALL 13 MAPS, SKIPPABLE)
// ============================================================================

export interface MissionIntroFlyover {
  missionId: string;
  mapArtId: MapArtId;
  durationSec: number;
  posCurve: THREE.CatmullRomCurve3;
  targetCurve: THREE.CatmullRomCurve3;
  startFov: number;
  endFov: number;
}

export interface MissionIntroSample {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  progress: number;
  finished: boolean;
}

/**
 * Computes the exact strategic command overview vantage point for a battle,
 * shared between Command Mode and the final keyframe of the Mission Intro Flyover
 * so ending or skipping the flyover transitions with ZERO camera snap.
 */
export function computeCommandOverviewPose(
  battle: BattleState,
  zoomFactor = 1.0,
  orbitYaw = 0,
  outPos = new THREE.Vector3(),
  outTarget = new THREE.Vector3(),
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const arenaW = battle.width * BATTLE_SCALE;
  const arenaHVal = battle.height * BATTLE_SCALE;
  const isVesselBiome =
    battle.theme === 'naval_dreadnought' || battle.theme === 'sky_airship';

  const friendlies = battle.units.filter((u) => u.faction === 'ardenna' && u.alive);
  let cx = -4;
  let cz = 0;
  if (friendlies.length > 0) {
    let sx = 0;
    let sz = 0;
    for (const f of friendlies) {
      const xz = worldToThree(f.x, f.y, battle.width, battle.height);
      sx += xz.x;
      sz += xz.z;
    }
    cx = THREE.MathUtils.clamp((sx / friendlies.length) * 0.45, -arenaW * 0.25, arenaW * 0.25);
    cz = THREE.MathUtils.clamp((sz / friendlies.length) * 0.45, -arenaHVal * 0.25, arenaHVal * 0.25);
  }
  const overviewSpan = Math.max(arenaW, arenaHVal);
  const dist =
    Math.max(50, Math.min(145, overviewSpan * (isVesselBiome ? 0.59 : 0.44))) * zoomFactor;
  const height =
    Math.max(44, Math.min(125, overviewSpan * (isVesselBiome ? 0.34 : 0.38))) * zoomFactor;

  outPos.set(cx + Math.sin(orbitYaw) * dist, height, cz + Math.cos(orbitYaw) * dist);
  outTarget.set(cx, isVesselBiome ? 1.8 : 0.8, cz);
  return { position: outPos, target: outTarget };
}

/**
 * Builds a short (~4.8s), individually choreographed establishing flyover spline
 * showcasing each of the 13 maps' signature landmarks, enemy objective, and squad
 * staging before gliding cleanly into the starting Command Overview vantage.
 */
export function createMissionIntroFlyover(
  battle: BattleState,
  mapArtId: MapArtId,
  sampleGroundY: (x: number, z: number) => number = () => 0,
  baseFov = 48,
): MissionIntroFlyover {
  const arenaW = battle.width * BATTLE_SCALE;
  const arenaH = battle.height * BATTLE_SCALE;
  const halfW = arenaW * 0.5;
  const halfH = arenaH * 0.5;

  // Locate primary enemy objective camp & player staging centroid
  const objCamp =
    battle.camps.find((c) => c.isObjective && c.owner !== 'ardenna') ??
    battle.camps.find((c) => c.owner === 'imperial') ??
    battle.camps[0];
  const objPos = objCamp
    ? worldToThree(objCamp.x, objCamp.y, battle.width, battle.height)
    : { x: halfW * 0.28, z: -halfH * 0.25 };

  const ardennaUnits = battle.units.filter((u) => u.faction === 'ardenna' && u.alive);
  let squadX = -halfW * 0.22;
  let squadZ = halfH * 0.28;
  if (ardennaUnits.length > 0) {
    let sx = 0;
    let sz = 0;
    for (const u of ardennaUnits) {
      const p = worldToThree(u.x, u.y, battle.width, battle.height);
      sx += p.x;
      sz += p.z;
    }
    squadX = sx / ardennaUnits.length;
    squadZ = sz / ardennaUnits.length;
  }

  const endPose = computeCommandOverviewPose(battle, 1.0, 0);

  // Per-map hero establishing opening vantage & signature vista focus
  let p0: [number, number, number];
  let t0: [number, number, number];
  let p1: [number, number, number];
  let t1: [number, number, number];

  switch (mapArtId) {
    case 'eisengrad_capital':
      // Open centered down the grand imperial boulevard facing the Golden Palace Dome & marble canal bridge
      p0 = [0, 19.5, halfH * 0.34];
      t0 = [0, 13.5, -(halfH + 14)];
      p1 = [halfW * 0.22, 23.5, -halfH * 0.06];
      t1 = [objPos.x, 4.5, objPos.z];
      break;
    case 'harbor_coast':
      // Sweep from the striped lighthouse & open ocean waves across the timber piers
      p0 = [-halfW * 0.42, 16.0, -halfH * 0.34];
      t0 = [halfW * 0.12, 4.2, -halfH * 0.12];
      p1 = [halfW * 0.24, 21.5, halfH * 0.16];
      t1 = [objPos.x, 3.2, objPos.z];
      break;
    case 'sky_airship':
      // Dramatic stratospheric sweep between the twin rigid airship gasbags
      p0 = [0, 16.5, halfH * 0.46];
      t0 = [0, 10.5, -halfH * 0.32];
      p1 = [-halfW * 0.26, 22.0, 0];
      t1 = [objPos.x, 4.0, objPos.z];
      break;
    case 'naval_dreadnought':
      // Low heroic sweep along the armored teak flight deck & main artillery turrets
      p0 = [-halfW * 0.36, 12.5, halfH * 0.28];
      t0 = [halfW * 0.22, 6.2, -halfH * 0.26];
      p1 = [halfW * 0.18, 19.5, halfH * 0.18];
      t1 = [objPos.x, 3.8, objPos.z];
      break;
    case 'alpine_snow':
      // Descend from towering snow-capped mountain ridges into the snowy chalet pass
      p0 = [-halfW * 0.34, 24.5, -halfH * 0.22];
      t0 = [halfW * 0.14, 7.5, -halfH * 0.42];
      p1 = [halfW * 0.22, 22.0, halfH * 0.18];
      t1 = [objPos.x, 3.6, objPos.z];
      break;
    case 'aether_ruins':
      // Glide past glowing cyan Aether obelisk spires and ancient colonnades
      p0 = [0, 14.5, halfH * 0.36];
      t0 = [0, 8.8, -halfH * 0.38];
      p1 = [halfW * 0.26, 20.5, -halfH * 0.06];
      t1 = [objPos.x, 4.4, objPos.z];
      break;
    case 'vallen_foundry':
      // Sweep over smoking brick factory halls and glowing foundry furnaces
      p0 = [-halfW * 0.32, 18.5, -halfH * 0.16];
      t0 = [halfW * 0.18, 7.2, -halfH * 0.24];
      p1 = [halfW * 0.24, 22.5, halfH * 0.22];
      t1 = [objPos.x, 3.8, objPos.z];
      break;
    case 'verden_night':
      // Atmospheric moonlight glide above wet cobblestone avenues and warm gas lamps
      p0 = [-halfW * 0.24, 14.5, halfH * 0.32];
      t0 = [halfW * 0.1, 6.0, -halfH * 0.26];
      p1 = [halfW * 0.2, 21.0, halfH * 0.12];
      t1 = [objPos.x, 3.4, objPos.z];
      break;
    case 'schwarzwald_forest':
      // Misty dawn glide over dense Black Forest conifer ridges toward the tank road
      p0 = [-halfW * 0.34, 17.5, halfH * 0.24];
      t0 = [halfW * 0.18, 5.2, -halfH * 0.14];
      p1 = [halfW * 0.14, 23.0, halfH * 0.28];
      t1 = [squadX, 2.8, squadZ];
      break;
    case 'brul_quarters':
      // Sweep along historic Brul market square, tram avenue & festive bunting
      p0 = [-halfW * 0.28, 15.0, halfH * 0.26];
      t0 = [0, 5.5, -halfH * 0.18];
      p1 = [halfW * 0.24, 21.0, halfH * 0.14];
      t1 = [objPos.x, 3.5, objPos.z];
      break;
    case 'osthaven_urban':
      // Sweep over dense Old-Quarter stone arcades & courtyards
      p0 = [halfW * 0.28, 16.5, -halfH * 0.22];
      t0 = [-halfW * 0.1, 5.8, halfH * 0.12];
      p1 = [-halfW * 0.22, 22.0, halfH * 0.22];
      t1 = [objPos.x, 3.5, objPos.z];
      break;
    case 'iron_bastion':
      // Rise past monumental fortress walls, searchlight towers & industrial ramparts
      p0 = [-halfW * 0.32, 18.0, halfH * 0.3];
      t0 = [halfW * 0.16, 9.5, -halfH * 0.28];
      p1 = [halfW * 0.26, 24.0, halfH * 0.14];
      t1 = [objPos.x, 4.5, objPos.z];
      break;
    case 'brul_valley':
    default:
      // Sweeping European valley vista over windmills, river bridge & meadow cottages
      p0 = [-halfW * 0.34, 17.5, -halfH * 0.12];
      t0 = [halfW * 0.15, 5.0, -halfH * 0.08];
      p1 = [halfW * 0.22, 22.0, halfH * 0.22];
      t1 = [objPos.x, 3.2, objPos.z];
      break;
  }

  const liftAboveTerrain = (x: number, y: number, z: number, minClear = 5.5): THREE.Vector3 => {
    const gY = sampleGroundY(x, z);
    return new THREE.Vector3(x, Math.max(y, gY + minClear), z);
  };

  // Mid-to-late waypoint highlights player squad before easing cleanly into Command Overview
  const p2 = liftAboveTerrain(
    THREE.MathUtils.lerp(squadX, endPose.position.x, 0.58),
    THREE.MathUtils.lerp(21.5, endPose.position.y, 0.55),
    THREE.MathUtils.lerp(squadZ + 18, endPose.position.z, 0.62),
    8.0,
  );
  const t2 = new THREE.Vector3(
    THREE.MathUtils.lerp(squadX, endPose.target.x, 0.55),
    2.4,
    THREE.MathUtils.lerp(squadZ, endPose.target.z, 0.55),
  );

  const posCurve = new THREE.CatmullRomCurve3(
    [
      liftAboveTerrain(p0[0], p0[1], p0[2], 7.0),
      liftAboveTerrain(p1[0], p1[1], p1[2], 8.0),
      p2,
      endPose.position.clone(),
    ],
    false,
    'centripetal',
    0.5,
  );

  const targetCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(t0[0], t0[1], t0[2]),
      new THREE.Vector3(t1[0], t1[1], t1[2]),
      t2,
      endPose.target.clone(),
    ],
    false,
    'centripetal',
    0.5,
  );

  return {
    missionId: battle.missionId,
    mapArtId,
    durationSec: 4.8,
    posCurve,
    targetCurve,
    startFov: Math.max(42, baseFov - 4),
    endFov: baseFov,
  };
}

/**
 * Evaluates a MissionIntroFlyover at `elapsedSec` with smooth cubic ease-in-out
 * timing so camera acceleration and final settle feel genuinely cinematic.
 */
export function sampleMissionIntroFlyover(
  flyover: MissionIntroFlyover,
  elapsedSec: number,
  outPos = new THREE.Vector3(),
  outTarget = new THREE.Vector3(),
): MissionIntroSample {
  const rawT = THREE.MathUtils.clamp(elapsedSec / Math.max(0.1, flyover.durationSec), 0, 1);
  // Smootherstep ease-in-out (zero velocity & acceleration at start and finish!)
  const easedT = rawT * rawT * rawT * (rawT * (rawT * 6 - 15) + 10);

  flyover.posCurve.getPoint(easedT, outPos);
  flyover.targetCurve.getPoint(easedT, outTarget);

  return {
    position: outPos,
    target: outTarget,
    fov: THREE.MathUtils.lerp(flyover.startFov, flyover.endFov, easedT),
    progress: rawT,
    finished: rawT >= 1.0,
  };
}

// ============================================================================
// FRAMING MEASUREMENT HELPER (45-60% SCREEN HEIGHT VERIFICATION)
// ============================================================================

export interface FramingMeasurement {
  unitHeightPct: number;
  headTopPct: number;
  feetTopPct: number;
  horizontalCenterPct: number;
  distanceToUnitM: number;
  inViewport: boolean;
}

/**
 * Projects a unit's feet and head through a PerspectiveCamera to measure exact
 * screen-height percentage and head vertical position (% from top of viewport).
 * Used both in automated unit tests and exposed on `window.__ARDENNA_CAM__`
 * for live headless Chromium framing verification.
 */
export function measureUnitScreenFraming(
  camera: THREE.PerspectiveCamera,
  unitWorldPos: THREE.Vector3,
  unitHeightM = SOLDIER_HEIGHT_M,
): FramingMeasurement {
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();

  const feet = new THREE.Vector3(unitWorldPos.x, unitWorldPos.y, unitWorldPos.z).project(camera);
  const head = new THREE.Vector3(
    unitWorldPos.x,
    unitWorldPos.y + unitHeightM,
    unitWorldPos.z,
  ).project(camera);

  // NDC y: +1 is top edge (0%), -1 is bottom edge (100%)
  const headTopPct = (1 - head.y) * 0.5 * 100;
  const feetTopPct = (1 - feet.y) * 0.5 * 100;
  const unitHeightPct = feetTopPct - headTopPct;
  const horizontalCenterPct = (head.x + 1) * 0.5 * 100;
  const distanceToUnitM = camera.position.distanceTo(
    new THREE.Vector3(unitWorldPos.x, unitWorldPos.y + unitHeightM * 0.5, unitWorldPos.z),
  );
  const inViewport =
    head.z > -1 &&
    head.z < 1 &&
    headTopPct >= -5 &&
    feetTopPct <= 115 &&
    horizontalCenterPct >= 10 &&
    horizontalCenterPct <= 90;

  return {
    unitHeightPct: Number(unitHeightPct.toFixed(1)),
    headTopPct: Number(headTopPct.toFixed(1)),
    feetTopPct: Number(feetTopPct.toFixed(1)),
    horizontalCenterPct: Number(horizontalCenterPct.toFixed(1)),
    distanceToUnitM: Number(distanceToUnitM.toFixed(2)),
    inViewport,
  };
}
