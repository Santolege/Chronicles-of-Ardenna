import * as THREE from 'three';
import type { BattleUnit, UnitClass } from '../types';
import type { UnitRigUserData } from './models';
import { computeFixedSubsteps } from './perfMetrics';
import { BATTLE_SCALE, facingToRotationY } from './webgl';

/**
 * Complete Stage 5.3 Procedural Animation State Machine:
 * All 23 canonical locomotion/posture/mood states + combat/tactical states.
 */
export type CharacterAnimState =
  | 'Idle'
  | 'RelaxedIdle'
  | 'AlertIdle'
  | 'Walk'
  | 'Run'
  | 'Sprint'
  | 'StartMovement'
  | 'StopMovement'
  | 'TurnInPlace'
  | 'WalkBackward'
  | 'StrafeLeft'
  | 'StrafeRight'
  | 'Crouch'
  | 'CrouchWalk'
  | 'Prone'
  | 'Crawl'
  | 'TakeCover'
  | 'LeaveCover'
  | 'Interaction'
  | 'Hurt'
  | 'Exhausted'
  | 'Victory'
  | 'Defeat'
  // Tactical combat & traversal states preserved for full gameplay integration
  | 'Aim'
  | 'Attack'
  | 'Reload'
  | 'Heal'
  | 'Climb'
  | 'KnockedOut';

export const ALL_STAGE53_ANIM_STATES: readonly CharacterAnimState[] = [
  'Idle',
  'RelaxedIdle',
  'AlertIdle',
  'Walk',
  'Run',
  'Sprint',
  'StartMovement',
  'StopMovement',
  'TurnInPlace',
  'WalkBackward',
  'StrafeLeft',
  'StrafeRight',
  'Crouch',
  'CrouchWalk',
  'Prone',
  'Crawl',
  'TakeCover',
  'LeaveCover',
  'Interaction',
  'Hurt',
  'Exhausted',
  'Victory',
  'Defeat',
] as const;

export type FacialExpressionId =
  | 'auto'
  | 'neutral'
  | 'determined'
  | 'shout'
  | 'wince'
  | 'injured'
  | 'happy'
  | 'blink';

/**
 * Anatomical leg segment lengths matching buildRemasteredSoldierModel() (7.1-head adult anime proportions, H = 2.20 m):
 * Hip pivot y = 1.06, Knee offset = -0.48, Ankle offset = -0.46, Boot sole below ankle = -0.12.
 */
export const SOLDIER_LEG_METRICS = {
  hipHeight: 1.06,
  thighLength: 0.48,
  shinLength: 0.46,
  ankleToSole: 0.12,
  hipHalfWidthZ: 0.125,
} as const;

export interface TwoBoneLegIKResult {
  hipZ: number;
  kneeZ: number;
  ankleZ: number;
  clampedDistance: number;
  solvedAnkleX: number;
  solvedAnkleY: number;
}

/**
 * Analytical 2-bone leg IK solver in the soldier's sagittal plane (+X forward, +Y up).
 * - Positive hipZ swings thigh forward (+X).
 * - Negative kneeZ bends lower leg backward (-X, anatomically valid forward-only knee).
 * - ankleZ levels the boot sole with the local terrain pitch (footSlopePitch).
 */
export function solveTwoBoneLegIK(
  targetForwardX: number,
  targetDeltaYFromHip: number,
  thighLen: number = SOLDIER_LEG_METRICS.thighLength,
  shinLen: number = SOLDIER_LEG_METRICS.shinLength,
  footSlopePitch: number = 0,
): TwoBoneLegIKResult {
  const maxReach = thighLen + shinLen - 0.004;
  const minReach = Math.abs(thighLen - shinLen) + 0.03;

  // Keep target strictly below hip plane (cannot bend leg up through torso)
  const safeY = Math.min(-0.12, targetDeltaYFromHip);
  const rawDist = Math.hypot(targetForwardX, safeY);
  const d = Math.max(minReach, Math.min(maxReach, rawDist));

  // Scale target onto reachable disk if overextended or compressed
  const scale = rawDist > 1e-6 ? d / rawDist : 1;
  const tx = targetForwardX * scale;
  const ty = safeY * scale;

  // Law of cosines: interior knee angle gamma -> bend beta = pi - gamma >= 0
  const cosGamma = Math.max(
    -1,
    Math.min(1, (thighLen * thighLen + shinLen * shinLen - d * d) / (2 * thighLen * shinLen)),
  );
  const beta = Math.PI - Math.acos(cosGamma);
  const kneeZ = -beta; // Always <= 0 (no backward knee hyperextension)

  // Ray angle from straight down (0, -1) toward (+tx, ty)
  const alphaTarget = Math.atan2(tx, -ty);

  // Law of cosines: offset angle between thigh and hip->ankle ray
  const cosDelta = Math.max(
    -1,
    Math.min(1, (thighLen * thighLen + d * d - shinLen * shinLen) / (2 * thighLen * d)),
  );
  const delta = Math.acos(cosDelta);
  const hipZ = alphaTarget + delta;

  // Forward kinematics check (exact ankle position relative to hip)
  const shinGlobal = hipZ + kneeZ;
  const solvedAnkleX = thighLen * Math.sin(hipZ) + shinLen * Math.sin(shinGlobal);
  const solvedAnkleY = -thighLen * Math.cos(hipZ) - shinLen * Math.cos(shinGlobal);

  // Match boot sole pitch to terrain slope while clamping anatomical ankle limits
  const ankleZ = Math.max(-0.65, Math.min(0.65, footSlopePitch - shinGlobal));

  return {
    hipZ,
    kneeZ,
    ankleZ,
    clampedDistance: d,
    solvedAnkleX,
    solvedAnkleY,
  };
}

export interface TankTrackWheelStep {
  leftRoadWheelDelta: number;
  rightRoadWheelDelta: number;
  leftSprocketDelta: number;
  rightSprocketDelta: number;
  leftTrackUDelta: number;
  rightTrackUDelta: number;
  leftLinearDist: number;
  rightLinearDist: number;
  moved: boolean;
}

/**
 * Computes exact physical no-slip wheel rotation & track UV scroll from actual hull displacement
 * and hull yaw delta. Returns strictly ZERO deltas when the tank is stationary.
 */
export function computeTankTrackWheelStep(
  signedForwardDist: number,
  deltaYaw: number,
  trackHalfSpan: number,
  roadWheelRadius: number,
  sprocketRadius: number,
  trackRepeatWorldLen: number,
): TankTrackWheelStep {
  const linearEps = 0.0004;
  const yawEps = 0.0003;
  const effDist = Math.abs(signedForwardDist) < linearEps ? 0 : signedForwardDist;
  const effYaw = Math.abs(deltaYaw) < yawEps ? 0 : deltaYaw;

  if (effDist === 0 && effYaw === 0) {
    return {
      leftRoadWheelDelta: 0,
      rightRoadWheelDelta: 0,
      leftSprocketDelta: 0,
      rightSprocketDelta: 0,
      leftTrackUDelta: 0,
      rightTrackUDelta: 0,
      leftLinearDist: 0,
      rightLinearDist: 0,
      moved: false,
    };
  }

  // Differential track travel: +deltaYaw turns counter-clockwise (+Y)
  const leftLinearDist = effDist + effYaw * trackHalfSpan;
  const rightLinearDist = effDist - effYaw * trackHalfSpan;

  const safeRoadR = Math.max(0.05, roadWheelRadius);
  const safeSprocketR = Math.max(0.05, sprocketRadius);
  const safeTrackLen = Math.max(0.1, trackRepeatWorldLen);

  return {
    leftRoadWheelDelta: -leftLinearDist / safeRoadR,
    rightRoadWheelDelta: -rightLinearDist / safeRoadR,
    leftSprocketDelta: -leftLinearDist / safeSprocketR,
    rightSprocketDelta: -rightLinearDist / safeSprocketR,
    leftTrackUDelta: leftLinearDist / safeTrackLen,
    rightTrackUDelta: rightLinearDist / safeTrackLen,
    leftLinearDist,
    rightLinearDist,
    moved: Math.abs(leftLinearDist) > 1e-6 || Math.abs(rightLinearDist) > 1e-6,
  };
}

/**
 * Complete pre-allocated pose snapshot for zero-GC crossfade animation blending.
 */
export interface PoseSnapshot {
  bodyY: number;
  bodyZ: number; // lateral pelvis weight shift
  bodyRotZ: number; // forward/back pelvis pitch
  bodyRotX: number; // lateral hip drop / bank
  pelvisYaw: number; // hip counter-rotation in Y
  upperY: number;
  upperPitchZ: number;
  upperYawY: number; // contra-lateral shoulder twist
  upperRollX: number;
  headYaw: number;
  headPitchZ: number;
  headRollX: number;
  lLegZ: number;
  lLegX: number;
  rLegZ: number;
  rLegX: number;
  lKneeZ: number;
  rKneeZ: number;
  lAnkleZ: number;
  rAnkleZ: number;
  lArmZ: number;
  rArmZ: number;
  lArmY: number;
  rArmY: number;
  lElbowZ: number;
  rElbowZ: number;
  weaponOffsetX: number;
  weaponPitchZ: number;
}

function createZeroPose(): PoseSnapshot {
  return {
    bodyY: 0,
    bodyZ: 0,
    bodyRotZ: 0,
    bodyRotX: 0,
    pelvisYaw: 0,
    upperY: SOLDIER_LEG_METRICS.hipHeight,
    upperPitchZ: 0,
    upperYawY: 0,
    upperRollX: 0,
    headYaw: 0,
    headPitchZ: 0,
    headRollX: 0,
    lLegZ: 0,
    lLegX: 0,
    rLegZ: 0,
    rLegX: 0,
    lKneeZ: 0,
    rKneeZ: 0,
    lAnkleZ: 0,
    rAnkleZ: 0,
    lArmZ: 0,
    rArmZ: 0,
    lArmY: 0,
    rArmY: 0,
    lElbowZ: 0,
    rElbowZ: 0,
    weaponOffsetX: 0,
    weaponPitchZ: 0,
  };
}

function copyPose(dst: PoseSnapshot, src: PoseSnapshot): void {
  dst.bodyY = src.bodyY;
  dst.bodyZ = src.bodyZ;
  dst.bodyRotZ = src.bodyRotZ;
  dst.bodyRotX = src.bodyRotX;
  dst.pelvisYaw = src.pelvisYaw;
  dst.upperY = src.upperY;
  dst.upperPitchZ = src.upperPitchZ;
  dst.upperYawY = src.upperYawY;
  dst.upperRollX = src.upperRollX;
  dst.headYaw = src.headYaw;
  dst.headPitchZ = src.headPitchZ;
  dst.headRollX = src.headRollX;
  dst.lLegZ = src.lLegZ;
  dst.lLegX = src.lLegX;
  dst.rLegZ = src.rLegZ;
  dst.rLegX = src.rLegX;
  dst.lKneeZ = src.lKneeZ;
  dst.rKneeZ = src.rKneeZ;
  dst.lAnkleZ = src.lAnkleZ;
  dst.rAnkleZ = src.rAnkleZ;
  dst.lArmZ = src.lArmZ;
  dst.rArmZ = src.rArmZ;
  dst.lArmY = src.lArmY;
  dst.rArmY = src.rArmY;
  dst.lElbowZ = src.lElbowZ;
  dst.rElbowZ = src.rElbowZ;
  dst.weaponOffsetX = src.weaponOffsetX;
  dst.weaponPitchZ = src.weaponPitchZ;
}

function blendPose(out: PoseSnapshot, a: PoseSnapshot, b: PoseSnapshot, w: number): void {
  const t = w <= 0 ? 0 : w >= 1 ? 1 : w * w * (3 - 2 * w); // cubic smoothstep
  const inv = 1 - t;
  out.bodyY = a.bodyY * inv + b.bodyY * t;
  out.bodyZ = a.bodyZ * inv + b.bodyZ * t;
  out.bodyRotZ = a.bodyRotZ * inv + b.bodyRotZ * t;
  out.bodyRotX = a.bodyRotX * inv + b.bodyRotX * t;
  out.pelvisYaw = a.pelvisYaw * inv + b.pelvisYaw * t;
  out.upperY = a.upperY * inv + b.upperY * t;
  out.upperPitchZ = a.upperPitchZ * inv + b.upperPitchZ * t;
  out.upperYawY = a.upperYawY * inv + b.upperYawY * t;
  out.upperRollX = a.upperRollX * inv + b.upperRollX * t;
  out.headYaw = a.headYaw * inv + b.headYaw * t;
  out.headPitchZ = a.headPitchZ * inv + b.headPitchZ * t;
  out.headRollX = a.headRollX * inv + b.headRollX * t;
  out.lLegZ = a.lLegZ * inv + b.lLegZ * t;
  out.lLegX = a.lLegX * inv + b.lLegX * t;
  out.rLegZ = a.rLegZ * inv + b.rLegZ * t;
  out.rLegX = a.rLegX * inv + b.rLegX * t;
  out.lKneeZ = a.lKneeZ * inv + b.lKneeZ * t;
  out.rKneeZ = a.rKneeZ * inv + b.rKneeZ * t;
  out.lAnkleZ = a.lAnkleZ * inv + b.lAnkleZ * t;
  out.rAnkleZ = a.rAnkleZ * inv + b.rAnkleZ * t;
  out.lArmZ = a.lArmZ * inv + b.lArmZ * t;
  out.rArmZ = a.rArmZ * inv + b.rArmZ * t;
  out.lArmY = a.lArmY * inv + b.lArmY * t;
  out.rArmY = a.rArmY * inv + b.rArmY * t;
  out.lElbowZ = a.lElbowZ * inv + b.lElbowZ * t;
  out.rElbowZ = a.rElbowZ * inv + b.rElbowZ * t;
  out.weaponOffsetX = a.weaponOffsetX * inv + b.weaponOffsetX * t;
  out.weaponPitchZ = a.weaponPitchZ * inv + b.weaponPitchZ * t;
}

/**
 * Transition-specific crossfade durations (seconds) for silky-smooth FSM blending.
 */
export function getTransitionBlendDuration(from: CharacterAnimState, to: CharacterAnimState): number {
  if (from === to) return 0.08;
  if (to === 'Hurt' || to === 'Attack') return 0.07;
  if (to === 'KnockedOut') return 0.24;
  if (to === 'Prone' || to === 'Crawl' || from === 'Prone' || from === 'Crawl') return 0.30;
  if (
    to === 'StartMovement' ||
    to === 'StopMovement' ||
    to === 'Walk' ||
    to === 'Run' ||
    to === 'Sprint' ||
    to === 'WalkBackward' ||
    to === 'StrafeLeft' ||
    to === 'StrafeRight' ||
    to === 'TurnInPlace'
  ) {
    return 0.14;
  }
  if (
    to === 'Crouch' ||
    to === 'CrouchWalk' ||
    to === 'TakeCover' ||
    to === 'LeaveCover' ||
    to === 'Interaction'
  ) {
    return 0.22;
  }
  return 0.32; // Idle / RelaxedIdle / AlertIdle / Exhausted / Victory / Defeat
}

/**
 * Sub-stepped 2nd-order spring-damper integration (dtSub <= 1/120s) for guaranteed
 * numerical stability and identical physical trajectory across 15, 30, 60, 120, and 144 FPS.
 */
export function integrateSpring(
  pos: number,
  vel: number,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
  minPos: number,
  maxPos: number,
): [number, number] {
  const sched = computeFixedSubsteps(dt, 1 / 120, 0.125);
  let p = pos;
  let v = vel;
  const h = sched.substepDt;
  for (let i = 0; i < sched.substeps; i++) {
    const acc = (target - p) * stiffness - v * damping;
    v += acc * h;
    p += v * h;
    if (p < minPos) {
      p = minPos;
      if (v < 0) v *= -0.2;
    } else if (p > maxPos) {
      p = maxPos;
      if (v > 0) v *= -0.2;
    }
  }
  return [p, v];
}

export interface UnitAnimRuntime {
  initialized: boolean;
  prevX: number;
  prevZ: number;
  prevElevation: number;
  prevHp: number;
  prevSecondaryAmmo: number;
  prevInCover: boolean;
  prevStance: BattleUnit['stance'];
  prevInsideBuildingId: string | null;
  visualYaw: number;
  targetYaw: number;
  turretLocalYaw: number;
  smoothedSpeed: number;
  smoothedFwdSpeed: number;
  smoothedRightSpeed: number;
  prevSpeed: number;
  smoothedAccel: number;
  smoothedAngVel: number;
  stridePhase: number;
  // 2D world-space stance-foot locking (eliminates longitudinal & lateral foot sliding!)
  leftFootPlanted: boolean;
  rightFootPlanted: boolean;
  leftFootLockX: number;
  leftFootLockZ: number;
  leftFootLockY: number;
  rightFootLockX: number;
  rightFootLockZ: number;
  rightFootLockY: number;
  smoothedPelvisOffset: number;
  // Tank differential wheel/sprocket/track accumulators & 2nd-order suspension physics
  leftWheelAngle: number;
  rightWheelAngle: number;
  leftSprocketAngle: number;
  rightSprocketAngle: number;
  leftTrackU: number;
  rightTrackU: number;
  hullPitch: number;
  hullRoll: number;
  suspHeave: number;
  suspHeaveVel: number;
  suspPitch: number;
  suspPitchVel: number;
  suspRoll: number;
  suspRollVel: number;
  antennaPitch: number;
  antennaPitchVel: number;
  antennaRoll: number;
  antennaRollVel: number;
  leftBogieOffsets: number[];
  rightBogieOffsets: number[];
  hitRock: number;
  // Animation State Machine + Cross-Fade Pose Blending
  state: CharacterAnimState;
  prevState: CharacterAnimState;
  stateTimer: number;
  blendAlpha: number;
  blendDuration: number;
  fromPose: PoseSnapshot;
  targetPose: PoseSnapshot;
  blendedPose: PoseSnapshot;
  currentPose: PoseSnapshot;
  // Discrete event & ambient mood timers
  idleCalmTimer: number;
  idleVarCooldown: number;
  idleVarActive: number;
  startMoveTimer: number;
  stopMoveTimer: number;
  coverTransTimer: number;
  coverTransType: 'none' | 'take' | 'leave';
  interactionTimer: number;
  reloadTimer: number;
  healTimer: number;
  climbTimer: number;
  turnDirSign: number;
  // Facial animation timers
  blinkTimer: number;
  blinkDuration: number;
  saccadeTimer: number;
  eyeLookY: number;
  eyeLookZ: number;
  talkTimer: number;
  // Second-order damped spring physics for hair strands, ponytails, scarves & coat tails
  hairSpringZ: number;
  hairVelZ: number;
  hairSpringX: number;
  hairVelX: number;
  clothSpringZ: number;
  clothVelZ: number;
  clothSpringX: number;
  clothVelX: number;
  forcedExpression?: FacialExpressionId;
  forcedState?: CharacterAnimState | null;
  seed: number;
  smokePhase: number;
  // Diagnostics exposed for unit verification (no allocations)
  lastLeftSoleWorldY: number;
  lastRightSoleWorldY: number;
  lastLeftGroundWorldY: number;
  lastRightGroundWorldY: number;
  lastEffectiveStrideLen: number;
}

export interface UnitAnimContext {
  dt: number;
  elapsed: number;
  isSelected: boolean;
  isTargetMode: boolean;
  battleOutcome: 'ongoing' | 'victory' | 'defeat';
  sampleSurfaceY: (wx: number, wz: number) => number;
  aimWorldTarget?: { x: number; z: number } | null;
  isSprinting?: boolean;
  isInteracting?: boolean;
  nearbyEnemyThreat?: boolean;
}

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = wrapAngle(target - current);
  return wrapAngle(current + diff * (1 - Math.exp(-lambda * dt)));
}

export function createUnitAnimRuntime(unitId: string): UnitAnimRuntime {
  const seed = hashSeed(unitId);
  return {
    initialized: false,
    prevX: 0,
    prevZ: 0,
    prevElevation: 0,
    prevHp: 100,
    prevSecondaryAmmo: 0,
    prevInCover: false,
    prevStance: 'standing',
    prevInsideBuildingId: null,
    visualYaw: 0,
    targetYaw: 0,
    turretLocalYaw: 0,
    smoothedSpeed: 0,
    smoothedFwdSpeed: 0,
    smoothedRightSpeed: 0,
    prevSpeed: 0,
    smoothedAccel: 0,
    smoothedAngVel: 0,
    stridePhase: seed * Math.PI * 2,
    leftFootPlanted: false,
    rightFootPlanted: false,
    leftFootLockX: 0,
    leftFootLockZ: 0,
    leftFootLockY: 0,
    rightFootLockX: 0,
    rightFootLockZ: 0,
    rightFootLockY: 0,
    smoothedPelvisOffset: 0,
    leftWheelAngle: 0,
    rightWheelAngle: 0,
    leftSprocketAngle: 0,
    rightSprocketAngle: 0,
    leftTrackU: 0,
    rightTrackU: 0,
    hullPitch: 0,
    hullRoll: 0,
    suspHeave: 0,
    suspHeaveVel: 0,
    suspPitch: 0,
    suspPitchVel: 0,
    suspRoll: 0,
    suspRollVel: 0,
    antennaPitch: 0,
    antennaPitchVel: 0,
    antennaRoll: 0,
    antennaRollVel: 0,
    leftBogieOffsets: [0, 0, 0, 0, 0],
    rightBogieOffsets: [0, 0, 0, 0, 0],
    hitRock: 0,
    state: 'Idle',
    prevState: 'Idle',
    stateTimer: 0,
    blendAlpha: 1,
    blendDuration: 0.16,
    fromPose: createZeroPose(),
    targetPose: createZeroPose(),
    blendedPose: createZeroPose(),
    currentPose: createZeroPose(),
    idleCalmTimer: 0,
    idleVarCooldown: 3.5 + seed * 5.0,
    idleVarActive: 0,
    startMoveTimer: 0,
    stopMoveTimer: 0,
    coverTransTimer: 0,
    coverTransType: 'none',
    interactionTimer: 0,
    reloadTimer: 0,
    healTimer: 0,
    climbTimer: 0,
    turnDirSign: 1,
    blinkTimer: 2.2 + seed * 3.1,
    blinkDuration: 0,
    saccadeTimer: 1.4 + seed * 2.3,
    eyeLookY: 0,
    eyeLookZ: 0,
    talkTimer: 0,
    hairSpringZ: 0,
    hairVelZ: 0,
    hairSpringX: 0,
    hairVelX: 0,
    clothSpringZ: 0,
    clothVelZ: 0,
    clothSpringX: 0,
    clothVelX: 0,
    forcedExpression: 'auto',
    forcedState: null,
    seed,
    smokePhase: seed * 6.28,
    lastLeftSoleWorldY: 0,
    lastRightSoleWorldY: 0,
    lastLeftGroundWorldY: 0,
    lastRightGroundWorldY: 0,
    lastEffectiveStrideLen: 1.4,
  };
}

export interface ClassPosture {
  torsoForward: number;
  stanceWidth: number;
  armRaise: number;
  breathRate: number;
  breathDepth: number;
  walkStrideLen: number;
  runStrideLen: number;
  sprintStrideLen: number;
  crouchStrideLen: number;
  strafeStrideLen: number;
  crawlStrideLen: number;
  stepHalfLen: number;
  swingLift: number;
  bobAmp: number;
  pelvisShiftAmp: number;
  pelvisYawAmp: number;
  shoulderTwistAmp: number;
  armSwingAmp: number;
  crouchDepth: number;
  headSteady: number; // 0 = lively head motion, 1 = aristocratic/sniper stability
}

/**
 * Distinct per-class biomechanical gait & posture baselines.
 */
export const CLASS_POSTURES: Record<UnitClass, ClassPosture> = {
  commander: {
    torsoForward: 0.03,
    stanceWidth: 0.008,
    armRaise: 0.05,
    breathRate: 1.95,
    breathDepth: 0.022,
    walkStrideLen: 1.18,
    runStrideLen: 1.46,
    sprintStrideLen: 1.72,
    crouchStrideLen: 0.92,
    strafeStrideLen: 0.88,
    crawlStrideLen: 0.72,
    stepHalfLen: 0.29,
    swingLift: 0.145,
    bobAmp: 0.052,
    pelvisShiftAmp: 0.036,
    pelvisYawAmp: 0.09,
    shoulderTwistAmp: 0.20,
    armSwingAmp: 0.30,
    crouchDepth: 0.25,
    headSteady: 0.55,
  },
  scout: {
    torsoForward: 0.105,
    stanceWidth: 0.014,
    armRaise: -0.015,
    breathRate: 2.45,
    breathDepth: 0.024,
    walkStrideLen: 1.24,
    runStrideLen: 1.58,
    sprintStrideLen: 1.88,
    crouchStrideLen: 0.98,
    strafeStrideLen: 0.94,
    crawlStrideLen: 0.78,
    stepHalfLen: 0.34,
    swingLift: 0.185,
    bobAmp: 0.072,
    pelvisShiftAmp: 0.038,
    pelvisYawAmp: 0.115,
    shoulderTwistAmp: 0.25,
    armSwingAmp: 0.36,
    crouchDepth: 0.27,
    headSteady: 0.25,
  },
  lancer: {
    torsoForward: 0.065,
    stanceWidth: 0.048,
    armRaise: 0.09,
    breathRate: 1.55,
    breathDepth: 0.028,
    walkStrideLen: 1.02,
    runStrideLen: 1.24,
    sprintStrideLen: 1.48,
    crouchStrideLen: 0.80,
    strafeStrideLen: 0.78,
    crawlStrideLen: 0.64,
    stepHalfLen: 0.25,
    swingLift: 0.115,
    bobAmp: 0.044,
    pelvisShiftAmp: 0.056,
    pelvisYawAmp: 0.075,
    shoulderTwistAmp: 0.15,
    armSwingAmp: 0.20,
    crouchDepth: 0.23,
    headSteady: 0.45,
  },
  sniper: {
    torsoForward: 0.045,
    stanceWidth: 0.006,
    armRaise: 0.06,
    breathRate: 1.42,
    breathDepth: 0.018,
    walkStrideLen: 1.16,
    runStrideLen: 1.42,
    sprintStrideLen: 1.66,
    crouchStrideLen: 0.90,
    strafeStrideLen: 0.86,
    crawlStrideLen: 0.74,
    stepHalfLen: 0.28,
    swingLift: 0.125,
    bobAmp: 0.034,
    pelvisShiftAmp: 0.030,
    pelvisYawAmp: 0.085,
    shoulderTwistAmp: 0.16,
    armSwingAmp: 0.22,
    crouchDepth: 0.29,
    headSteady: 0.82,
  },
  engineer: {
    torsoForward: 0.09,
    stanceWidth: 0.02,
    armRaise: 0.02,
    breathRate: 2.15,
    breathDepth: 0.023,
    walkStrideLen: 1.10,
    runStrideLen: 1.36,
    sprintStrideLen: 1.62,
    crouchStrideLen: 0.88,
    strafeStrideLen: 0.86,
    crawlStrideLen: 0.72,
    stepHalfLen: 0.27,
    swingLift: 0.15,
    bobAmp: 0.058,
    pelvisShiftAmp: 0.042,
    pelvisYawAmp: 0.095,
    shoulderTwistAmp: 0.22,
    armSwingAmp: 0.31,
    crouchDepth: 0.26,
    headSteady: 0.35,
  },
  tank: {
    torsoForward: 0,
    stanceWidth: 0,
    armRaise: 0,
    breathRate: 1.0,
    breathDepth: 0,
    walkStrideLen: 1.0,
    runStrideLen: 1.0,
    sprintStrideLen: 1.0,
    crouchStrideLen: 1.0,
    strafeStrideLen: 1.0,
    crawlStrideLen: 1.0,
    stepHalfLen: 0,
    swingLift: 0,
    bobAmp: 0,
    pelvisShiftAmp: 0,
    pelvisYawAmp: 0,
    shoulderTwistAmp: 0,
    armSwingAmp: 0,
    crouchDepth: 0,
    headSteady: 1,
  },
};

/**
 * Individual signature gaits for the named protagonists and antagonists of Ardenna.
 */
export const CHARACTER_GAIT_PROFILES: Record<string, Partial<ClassPosture>> = {
  // Viktor Arden: Authoritative, upright officer cadence with measured discipline
  viktor: {
    torsoForward: 0.022,
    stanceWidth: 0.012,
    armRaise: 0.055,
    breathRate: 1.88,
    walkStrideLen: 1.22,
    runStrideLen: 1.50,
    sprintStrideLen: 1.78,
    swingLift: 0.148,
    bobAmp: 0.048,
    pelvisShiftAmp: 0.036,
    pelvisYawAmp: 0.092,
    shoulderTwistAmp: 0.21,
    armSwingAmp: 0.30,
    headSteady: 0.68,
  },
  // Alisa Moreau: Energetic, elastic scout stride with buoyant lift & lively ponytail bounce
  alisa: {
    torsoForward: 0.118,
    stanceWidth: 0.008,
    armRaise: -0.02,
    breathRate: 2.55,
    walkStrideLen: 1.26,
    runStrideLen: 1.64,
    sprintStrideLen: 1.94,
    swingLift: 0.198,
    bobAmp: 0.078,
    pelvisShiftAmp: 0.044,
    pelvisYawAmp: 0.132,
    shoulderTwistAmp: 0.27,
    armSwingAmp: 0.39,
    headSteady: 0.20,
  },
  // Roland Kraus: Heavy armored lancer — wide planted stance, powerful weight transfer, low bounce
  roland: {
    torsoForward: 0.072,
    stanceWidth: 0.056,
    armRaise: 0.095,
    breathRate: 1.48,
    breathDepth: 0.030,
    walkStrideLen: 1.00,
    runStrideLen: 1.22,
    sprintStrideLen: 1.46,
    swingLift: 0.108,
    bobAmp: 0.040,
    pelvisShiftAmp: 0.064,
    pelvisYawAmp: 0.072,
    shoulderTwistAmp: 0.14,
    armSwingAmp: 0.18,
    headSteady: 0.50,
  },
  // Elena von Stein: Noble composed sniper — gliding low-bob stride, rock-steady head & rifle
  elena: {
    torsoForward: 0.038,
    stanceWidth: 0.002,
    armRaise: 0.065,
    breathRate: 1.36,
    breathDepth: 0.017,
    walkStrideLen: 1.18,
    runStrideLen: 1.44,
    sprintStrideLen: 1.68,
    swingLift: 0.128,
    bobAmp: 0.028,
    pelvisShiftAmp: 0.028,
    pelvisYawAmp: 0.088,
    shoulderTwistAmp: 0.15,
    armSwingAmp: 0.21,
    headSteady: 0.88,
  },
  // Martha Keller: Nimble brisk engineer — quick compact steps, inquisitive active head & pack balance
  martha: {
    torsoForward: 0.098,
    stanceWidth: 0.018,
    armRaise: 0.025,
    breathRate: 2.24,
    walkStrideLen: 1.08,
    runStrideLen: 1.34,
    sprintStrideLen: 1.60,
    swingLift: 0.156,
    bobAmp: 0.062,
    pelvisShiftAmp: 0.042,
    pelvisYawAmp: 0.102,
    shoulderTwistAmp: 0.23,
    armSwingAmp: 0.33,
    headSteady: 0.30,
  },
  // General Maximilian von Falken: Imperious military parade-grade march, tall rigid spine
  falken: {
    torsoForward: 0.008,
    stanceWidth: 0.016,
    armRaise: 0.04,
    breathRate: 1.62,
    breathDepth: 0.020,
    walkStrideLen: 1.28,
    runStrideLen: 1.52,
    sprintStrideLen: 1.76,
    swingLift: 0.132,
    bobAmp: 0.032,
    pelvisShiftAmp: 0.030,
    pelvisYawAmp: 0.070,
    shoulderTwistAmp: 0.14,
    armSwingAmp: 0.20,
    headSteady: 0.86,
  },
  // Valkyria: Ethereal regal glide — ultra-smooth low-bob stride with serene poise
  valkyria: {
    torsoForward: 0.015,
    stanceWidth: 0.004,
    armRaise: 0.075,
    breathRate: 1.50,
    breathDepth: 0.019,
    walkStrideLen: 1.32,
    runStrideLen: 1.60,
    sprintStrideLen: 1.88,
    swingLift: 0.115,
    bobAmp: 0.020,
    pelvisShiftAmp: 0.022,
    pelvisYawAmp: 0.065,
    shoulderTwistAmp: 0.13,
    armSwingAmp: 0.19,
    headSteady: 0.92,
  },
};

export function resolveCharacterGaitProfile(
  unitClass: UnitClass,
  characterId?: string,
  isValkyria?: boolean,
): ClassPosture {
  const base = CLASS_POSTURES[unitClass] ?? CLASS_POSTURES.scout;
  const key = isValkyria
    ? 'valkyria'
    : characterId && CHARACTER_GAIT_PROFILES[characterId]
      ? characterId
      : characterId?.includes('falken') || characterId?.includes('boss')
        ? 'falken'
        : null;
  if (!key) return base;
  return { ...base, ...CHARACTER_GAIT_PROFILES[key] };
}

/**
 * Updates a 3D soldier rig with Stage 5.3 Full Animation System:
 * - Complete 23+ state FSM with explicit smoothstep cross-fade pose blending
 * - Individual character gaits (Viktor, Alisa, Roland, Elena, Martha, Falken, Valkyria)
 * - Biomechanical pelvis/spine articulation, lateral weight shift, contra-lateral shoulders,
 *   multi-harmonic breathing, look-at head turns & accel/stop inertia
 * - Exact heightScale-calibrated 2-bone Foot IK with 2D stance locking (zero foot sliding),
 *   3-point heel/mid/toe grounding, stair/step riser clearance, and reach-clamped pelvis drop
 * - Sub-stepped 2nd-order hair & cloth spring physics (100% identical across 15–144 FPS)
 */
export function updateSoldierAnimation(
  mesh: THREE.Group,
  rig: UnitRigUserData,
  unit: BattleUnit,
  rt: UnitAnimRuntime,
  wx: number,
  wz: number,
  ctx: UnitAnimContext,
): CharacterAnimState {
  // Never truncate 15 FPS (66.7ms) frames! Sub-step safely inside [0.0005, 0.125]s
  const frameSchedule = computeFixedSubsteps(ctx.dt, 0.025, 0.125);
  const dt = frameSchedule.frameDeltaTime;
  const rawTargetYaw = facingToRotationY(unit.facing);
  const hScale = rig.heightScale ?? 1.0;

  if (!rt.initialized) {
    rt.initialized = true;
    rt.prevX = wx;
    rt.prevZ = wz;
    rt.prevElevation = unit.elevation;
    rt.prevHp = unit.hp;
    rt.prevSecondaryAmmo = unit.secondaryAmmo;
    rt.prevInCover = unit.inCover;
    rt.prevStance = unit.stance;
    rt.prevInsideBuildingId = unit.insideBuildingId ?? null;
    rt.visualYaw = rawTargetYaw;
    rt.targetYaw = rawTargetYaw;
    const initY = ctx.sampleSurfaceY(wx, wz);
    rt.leftFootLockX = wx;
    rt.leftFootLockZ = wz;
    rt.leftFootLockY = initY;
    rt.rightFootLockX = wx;
    rt.rightFootLockZ = wz;
    rt.rightFootLockY = initY;
    rt.lastLeftGroundWorldY = initY;
    rt.lastRightGroundWorldY = initY;
    rt.lastLeftSoleWorldY = initY;
    rt.lastRightSoleWorldY = initY;
  }

  // Frame-rate independent displacement, velocity & local directional decomposition
  const dx = wx - rt.prevX;
  const dz = wz - rt.prevZ;
  const frameDist = Math.hypot(dx, dz);
  const instSpeed = frameDist / dt;
  rt.prevX = wx;
  rt.prevZ = wz;

  const prevSmoothed = rt.smoothedSpeed;
  rt.smoothedSpeed = THREE.MathUtils.damp(rt.smoothedSpeed, instSpeed, 14, dt);
  const rawAccel = (rt.smoothedSpeed - prevSmoothed) / dt;
  rt.smoothedAccel = THREE.MathUtils.damp(rt.smoothedAccel, THREE.MathUtils.clamp(rawAccel, -24, 24), 10, dt);

  // Smooth yaw slew (zero sudden visual snapping)
  const yawDiff = wrapAngle(rawTargetYaw - rt.visualYaw);
  const turnSpeed = unit.alive ? (rt.smoothedSpeed > 0.35 ? 14 : 10.5) : 4;
  rt.visualYaw = dampAngle(rt.visualYaw, rawTargetYaw, turnSpeed, dt);
  rt.smoothedAngVel = THREE.MathUtils.damp(
    rt.smoothedAngVel,
    THREE.MathUtils.clamp(yawDiff / Math.max(0.05, dt), -12, 12),
    12,
    dt,
  );
  mesh.rotation.y = rt.visualYaw;

  // Forward (+X local) and Left (+Z local) world basis vectors aligned with visualYaw
  const fwdAngle = -rt.visualYaw;
  const fwdX = Math.cos(fwdAngle);
  const fwdZ = Math.sin(fwdAngle);
  const leftX = -fwdZ;
  const leftZ = fwdX;

  // Project velocity onto local forward & lateral axes to distinguish WalkBackward / StrafeLeft / StrafeRight
  const instFwdSpeed = (dx * fwdX + dz * fwdZ) / dt;
  const instRightSpeed = -(dx * leftX + dz * leftZ) / dt; // +right, -left
  rt.smoothedFwdSpeed = THREE.MathUtils.damp(rt.smoothedFwdSpeed, instFwdSpeed, 14, dt);
  rt.smoothedRightSpeed = THREE.MathUtils.damp(rt.smoothedRightSpeed, instRightSpeed, 14, dt);

  // Detect discrete gameplay events for transient states
  if (unit.hp > rt.prevHp + 2 && unit.alive) {
    rt.healTimer = 0.65;
  }
  if (unit.secondaryAmmo < rt.prevSecondaryAmmo && unit.recoilTimer <= 0.02) {
    rt.reloadTimer = 0.55;
  }
  if (Math.abs(unit.elevation - rt.prevElevation) >= 0.75 && !unit.insideBuildingId) {
    rt.climbTimer = 0.55;
  }
  if ((unit.insideBuildingId ?? null) !== rt.prevInsideBuildingId || ctx.isInteracting) {
    rt.interactionTimer = Math.max(rt.interactionTimer, 0.55);
  }
  if (unit.inCover !== rt.prevInCover) {
    rt.coverTransTimer = 0.28;
    rt.coverTransType = unit.inCover ? 'take' : 'leave';
  }
  if (prevSmoothed < 0.25 && rt.smoothedSpeed >= 0.42 && unit.stance === 'standing') {
    rt.startMoveTimer = 0.20;
  } else if (prevSmoothed >= 0.55 && rt.smoothedSpeed < 0.22 && unit.stance === 'standing') {
    rt.stopMoveTimer = 0.22;
  }
  if (unit.recoilTimer > 0.08 && rt.reloadTimer <= 0) {
    rt.reloadTimer = 0.36;
  }
  if (Math.abs(yawDiff) > 0.10) {
    rt.turnDirSign = yawDiff > 0 ? 1 : -1;
  }

  rt.prevHp = unit.hp;
  rt.prevSecondaryAmmo = unit.secondaryAmmo;
  rt.prevElevation = unit.elevation;
  rt.prevInCover = unit.inCover;
  rt.prevStance = unit.stance;
  rt.prevInsideBuildingId = unit.insideBuildingId ?? null;

  rt.healTimer = Math.max(0, rt.healTimer - dt);
  rt.reloadTimer = Math.max(0, rt.reloadTimer - dt);
  rt.climbTimer = Math.max(0, rt.climbTimer - dt);
  rt.coverTransTimer = Math.max(0, rt.coverTransTimer - dt);
  rt.interactionTimer = Math.max(0, rt.interactionTimer - dt);
  rt.startMoveTimer = Math.max(0, rt.startMoveTimer - dt);
  rt.stopMoveTimer = Math.max(0, rt.stopMoveTimer - dt);

  // Calm/relaxed idle accumulator when stationary and out of immediate danger
  const isStationary = rt.smoothedSpeed < 0.16 && Math.abs(yawDiff) < 0.10;
  if (isStationary && unit.alive && ctx.battleOutcome === 'ongoing' && !ctx.isSelected && !ctx.nearbyEnemyThreat) {
    rt.idleCalmTimer = Math.min(12, rt.idleCalmTimer + dt);
  } else {
    rt.idleCalmTimer = Math.max(0, rt.idleCalmTimer - dt * 2.5);
  }

  // Idle micro-variation scheduler (head scan / weight shift every 4.5–9s)
  if (rt.smoothedSpeed < 0.15 && unit.alive && ctx.battleOutcome === 'ongoing') {
    rt.idleVarCooldown -= dt;
    if (rt.idleVarCooldown <= 0 && rt.idleVarActive <= 0) {
      rt.idleVarActive = 1.85;
      rt.idleVarCooldown = 4.5 + rt.seed * 4.5;
    }
  } else {
    rt.idleVarActive = 0;
  }
  if (rt.idleVarActive > 0) rt.idleVarActive = Math.max(0, rt.idleVarActive - dt);

  const hpRatio = unit.hp / Math.max(1, unit.maxHp);
  const apRatio = unit.ap / Math.max(1, unit.maxAp);
  const isExhausted =
    unit.alive &&
    (hpRatio < 0.34 || unit.bleeding || (unit.actedCountThisTurn > 0 && apRatio <= 0.12 && rt.smoothedSpeed < 0.2));
  const posture = resolveCharacterGaitProfile(unit.unitClass, unit.characterId, unit.isValkyriaBeam);

  // Determine active FSM state (complete priority order across all 23+ states)
  let nextState: CharacterAnimState = 'Idle';
  if (rt.forcedState) {
    nextState = rt.forcedState;
  } else if (!unit.alive) {
    nextState = 'KnockedOut';
  } else if (ctx.battleOutcome === 'victory' && unit.faction === 'ardenna') {
    nextState = 'Victory';
  } else if (ctx.battleOutcome === 'defeat' && unit.faction === 'ardenna') {
    nextState = 'Defeat';
  } else if (unit.hitFlashTimer > 0.02) {
    nextState = 'Hurt';
  } else if (unit.recoilTimer > 0.02) {
    nextState = 'Attack';
  } else if (rt.healTimer > 0.02) {
    nextState = 'Heal';
  } else if (rt.climbTimer > 0.02) {
    nextState = 'Climb';
  } else if (rt.interactionTimer > 0.02) {
    nextState = 'Interaction';
  } else if (rt.reloadTimer > 0.02 && rt.smoothedSpeed < 0.25) {
    nextState = 'Reload';
  } else if (unit.stance === 'prone') {
    nextState = rt.smoothedSpeed > 0.14 ? 'Crawl' : 'Prone';
  } else if (unit.stance === 'crouching') {
    nextState = rt.smoothedSpeed > 0.20 ? 'CrouchWalk' : 'Crouch';
  } else if (rt.smoothedSpeed > 0.24) {
    const absFwd = Math.abs(rt.smoothedFwdSpeed);
    const absRight = Math.abs(rt.smoothedRightSpeed);
    if (rt.smoothedFwdSpeed < -0.24 && absFwd >= absRight * 0.8) {
      nextState = 'WalkBackward';
    } else if (absRight > absFwd * 1.15 && absRight > 0.24) {
      nextState = rt.smoothedRightSpeed > 0 ? 'StrafeRight' : 'StrafeLeft';
    } else if (ctx.isSprinting || rt.smoothedSpeed > 4.25) {
      nextState = 'Sprint';
    } else if (rt.smoothedSpeed > 2.35) {
      nextState = 'Run';
    } else if (rt.startMoveTimer > 0.01 && rt.smoothedSpeed < 2.2) {
      nextState = 'StartMovement';
    } else {
      nextState = 'Walk';
    }
  } else if (rt.stopMoveTimer > 0.01) {
    nextState = 'StopMovement';
  } else if (Math.abs(yawDiff) > 0.13) {
    nextState = 'TurnInPlace';
  } else if (rt.coverTransTimer > 0.01) {
    nextState = rt.coverTransType === 'take' ? 'TakeCover' : 'LeaveCover';
  } else if (ctx.isSelected && ctx.isTargetMode) {
    nextState = 'Aim';
  } else if (unit.inCover) {
    nextState = 'Crouch';
  } else if (isExhausted) {
    nextState = 'Exhausted';
  } else if (ctx.isSelected || ctx.nearbyEnemyThreat) {
    nextState = 'AlertIdle';
  } else if (rt.idleCalmTimer > 2.4 || rt.idleVarActive > 0) {
    nextState = 'RelaxedIdle';
  } else {
    nextState = 'Idle';
  }

  // Cross-fade transition trigger: snapshot current rendered pose as `fromPose`
  if (nextState !== rt.state) {
    rt.prevState = rt.state;
    rt.state = nextState;
    rt.stateTimer = 0;
    rt.blendDuration = getTransitionBlendDuration(rt.prevState, nextState);
    rt.blendAlpha = 0;
    copyPose(rt.fromPose, rt.currentPose);
  } else {
    rt.stateTimer += dt;
    if (rt.blendAlpha < 1) {
      rt.blendAlpha = Math.min(1, rt.blendAlpha + dt / Math.max(0.04, rt.blendDuration));
    }
  }

  // Sample ground height at center, ahead, behind for slope & stair-step classification
  const centerGroundY = ctx.sampleSurfaceY(wx, wz);
  const probeStep = 0.52;
  const yFront = ctx.sampleSurfaceY(wx + fwdX * probeStep, wz + fwdZ * probeStep);
  const yBack = ctx.sampleSurfaceY(wx - fwdX * probeStep, wz - fwdZ * probeStep);
  const yLeft = ctx.sampleSurfaceY(wx + leftX * 0.42, wz + leftZ * 0.42);
  const yRight = ctx.sampleSurfaceY(wx - leftX * 0.42, wz - leftZ * 0.42);
  const slopePitch = THREE.MathUtils.clamp(Math.atan2(yFront - yBack, probeStep * 2), -0.46, 0.46);
  const slopeRoll = THREE.MathUtils.clamp(Math.atan2(yLeft - yRight, 0.84), -0.32, 0.32);
  const isUphill = slopePitch > 0.06;
  const isDownhill = slopePitch < -0.06;
  // Detect discrete stair risers / step edges ahead or underfoot
  const localStepDelta = Math.max(Math.abs(yFront - centerGroundY), Math.abs(centerGroundY - yBack));
  const isSteppingStairs = localStepDelta > 0.14 && Math.abs(slopePitch) > 0.10;

  // Exact speed- & gait-synchronized stride length (scales with hScale so short/tall heroes never skate!)
  const slopeStrideFactor = isUphill ? 0.85 : isDownhill ? 0.92 : 1.0;
  let baseStrideLen = posture.runStrideLen;
  if (nextState === 'Sprint') {
    baseStrideLen = posture.sprintStrideLen;
  } else if (nextState === 'Walk' || nextState === 'StartMovement' || nextState === 'StopMovement') {
    baseStrideLen = posture.walkStrideLen;
  } else if (nextState === 'WalkBackward') {
    baseStrideLen = posture.walkStrideLen * 0.84;
  } else if (nextState === 'StrafeLeft' || nextState === 'StrafeRight') {
    baseStrideLen = posture.strafeStrideLen;
  } else if (nextState === 'CrouchWalk') {
    baseStrideLen = posture.crouchStrideLen;
  } else if (nextState === 'Crawl') {
    baseStrideLen = posture.crawlStrideLen;
  }
  const effectiveStrideLen = Math.max(0.55, baseStrideLen * slopeStrideFactor * hScale);
  rt.lastEffectiveStrideLen = effectiveStrideLen;

  // Distance-driven stride phase (exact 2*PI radians per full left+right gait cycle!)
  const isLocomotionState =
    nextState === 'Walk' ||
    nextState === 'Run' ||
    nextState === 'Sprint' ||
    nextState === 'StartMovement' ||
    nextState === 'StopMovement' ||
    nextState === 'WalkBackward' ||
    nextState === 'StrafeLeft' ||
    nextState === 'StrafeRight' ||
    nextState === 'CrouchWalk' ||
    nextState === 'Crawl';

  if (frameDist > 0.0003 && unit.alive) {
    const dirSign = nextState === 'WalkBackward' ? -1 : 1;
    rt.stridePhase += dirSign * (frameDist / effectiveStrideLen) * Math.PI * 2;
  } else if (rt.forcedState && isLocomotionState && unit.alive) {
    // Allow studio preview of forced locomotion states even if world X is stationary
    const previewSpeed =
      nextState === 'Sprint'
        ? 4.8
        : nextState === 'Run'
          ? 3.3
          : nextState === 'Crawl'
            ? 0.9
            : nextState === 'CrouchWalk'
              ? 1.35
              : 1.75;
    const dirSign = nextState === 'WalkBackward' ? -1 : 1;
    rt.stridePhase += dirSign * ((previewSpeed * dt) / effectiveStrideLen) * Math.PI * 2;
  }

  const t = ctx.elapsed + rt.seed * 17.3;
  // Multi-harmonic organic breathing (slow deep in RelaxedIdle, sharp in AlertIdle/Sprint, heavy panting in Exhausted)
  const breathSpeedMul =
    nextState === 'Exhausted'
      ? 1.75
      : nextState === 'Sprint'
        ? 1.65
        : nextState === 'AlertIdle' || nextState === 'Hurt'
          ? 1.30
          : nextState === 'RelaxedIdle' || nextState === 'Prone'
            ? 0.72
            : 1.0;
  const breathAmpMul =
    nextState === 'Exhausted'
      ? 2.15
      : nextState === 'RelaxedIdle'
        ? 1.25
        : nextState === 'Prone'
          ? 0.65
          : 1.0;
  const bPhase = t * posture.breathRate * breathSpeedMul;
  const breath = (Math.sin(bPhase) + 0.22 * Math.sin(bPhase * 2 - 0.5)) * posture.breathDepth * breathAmpMul;

  const moveIntensity = rt.forcedState && isLocomotionState
    ? nextState === 'Sprint'
      ? 1.0
      : nextState === 'Run'
        ? 0.85
        : nextState === 'Crawl'
          ? 0.55
          : 0.65
    : THREE.MathUtils.clamp(rt.smoothedSpeed / 3.8, 0, 1);

  const isStandingMoving =
    nextState === 'Walk' ||
    nextState === 'Run' ||
    nextState === 'Sprint' ||
    nextState === 'StartMovement' ||
    nextState === 'StopMovement' ||
    nextState === 'WalkBackward' ||
    nextState === 'StrafeLeft' ||
    nextState === 'StrafeRight' ||
    nextState === 'CrouchWalk';

  // Target pose computation (zero heap allocation — writes directly into rt.targetPose)
  const p = rt.targetPose;
  p.bodyY = 0;
  p.bodyZ = 0;
  p.bodyRotZ = 0;
  p.bodyRotX = 0;
  p.pelvisYaw = 0;
  p.upperY = SOLDIER_LEG_METRICS.hipHeight + breath;
  p.upperPitchZ = -posture.torsoForward - slopePitch * (isUphill ? 0.58 : isDownhill ? 0.42 : 0.30);
  p.upperYawY = 0;
  p.upperRollX = -slopeRoll * 0.22;
  p.headYaw = 0;
  p.headPitchZ = 0;
  p.headRollX = 0;
  p.lLegZ = 0;
  p.lLegX = 0;
  p.rLegZ = 0;
  p.rLegX = 0;
  p.lKneeZ = 0;
  p.rKneeZ = 0;
  p.lAnkleZ = 0;
  p.rAnkleZ = 0;
  p.lArmZ = 0;
  p.rArmZ = 0;
  p.lArmY = 0;
  p.rArmY = 0;
  p.lElbowZ = 0.08;
  p.rElbowZ = 0.08;
  p.weaponOffsetX = 0;
  p.weaponPitchZ = 0;

  // Acceleration & braking inertia (lean forward on accel, brace back on decel)
  const accelLean = THREE.MathUtils.clamp(-rt.smoothedAccel * 0.016, -0.14, 0.14);
  const turnBank = THREE.MathUtils.clamp(rt.smoothedAngVel * 0.025, -0.12, 0.12);

  // Whether analytical 2-bone Foot IK drives the legs
  const useLegIK = nextState !== 'KnockedOut' && nextState !== 'Prone' && nextState !== 'Crawl';

  if (!useLegIK) {
    rt.leftFootPlanted = false;
    rt.rightFootPlanted = false;
    if (nextState === 'KnockedOut') {
      p.bodyY = 0.22 * hScale;
      p.bodyRotZ = -Math.PI / 2;
      p.bodyRotX = 0.14;
      p.lLegZ = 0.18;
      p.rLegZ = -0.22;
      p.lKneeZ = -0.22;
      p.rKneeZ = -0.18;
      p.lAnkleZ = -0.20;
      p.rAnkleZ = -0.20;
      p.lArmZ = 0.35;
      p.rArmZ = -0.40;
    } else if (nextState === 'Crawl') {
      // Low tactical belly crawl with alternating elbow-pull & knee-push phase!
      const cSin = Math.sin(rt.stridePhase);
      const cCos = Math.cos(rt.stridePhase);
      p.bodyY = (0.21 + Math.abs(cSin) * 0.028) * hScale;
      p.bodyZ = cSin * 0.042;
      p.bodyRotZ = -Math.PI / 2 + 0.16 - slopePitch * 0.7;
      p.bodyRotX = cSin * 0.11;
      p.pelvisYaw = -cSin * 0.10;
      p.upperYawY = cSin * 0.16;
      p.upperPitchZ = 0.08;
      p.headPitchZ = 0.62;
      p.headYaw = -cSin * 0.12;
      p.lLegZ = 0.14 + Math.max(0, cSin) * 0.42;
      p.rLegZ = 0.14 + Math.max(0, -cSin) * 0.42;
      p.lLegX = 0.16 + Math.max(0, cSin) * 0.24;
      p.rLegX = -0.16 - Math.max(0, -cSin) * 0.24;
      p.lKneeZ = -0.18 - Math.max(0, cSin) * 0.85;
      p.rKneeZ = -0.18 - Math.max(0, -cSin) * 0.85;
      p.lAnkleZ = -0.22;
      p.rAnkleZ = -0.22;
      p.lArmZ = 0.48 - cCos * 0.34;
      p.rArmZ = 0.48 + cCos * 0.34;
      p.lElbowZ = 0.62 + Math.max(0, -cCos) * 0.28;
      p.rElbowZ = 0.62 + Math.max(0, cCos) * 0.28;
      p.weaponOffsetX = 0.06;
    } else {
      // Prone firing stance: low chest-supported posture, steady sniper breathing
      p.bodyY = (0.21 + breath * 0.25) * hScale;
      p.bodyRotZ = -Math.PI / 2 + 0.15 - slopePitch * 0.7;
      p.upperPitchZ = 0.06 + breath * 0.4;
      p.headPitchZ = 0.56;
      p.lLegZ = -0.05;
      p.rLegZ = 0.05;
      p.lLegX = 0.14;
      p.rLegX = -0.14;
      p.lKneeZ = -0.14;
      p.rKneeZ = -0.14;
      p.lAnkleZ = -0.35;
      p.rAnkleZ = -0.35;
      p.lArmZ = 0.36;
      p.rArmZ = 0.36;
      p.lElbowZ = 0.52;
      p.rElbowZ = 0.48;
      p.weaponOffsetX = 0.06;
    }
    rt.lastLeftSoleWorldY = centerGroundY;
    rt.lastRightSoleWorldY = centerGroundY;
    rt.lastLeftGroundWorldY = centerGroundY;
    rt.lastRightGroundWorldY = centerGroundY;
  } else {
    // World-space target foot offsets relative to actor center before 3-point terrain IK
    const hipWWorld = (SOLDIER_LEG_METRICS.hipHalfWidthZ + posture.stanceWidth) * hScale;
    let lFootWorldX = 0.04 * hScale;
    let rFootWorldX = -0.04 * hScale;
    let lFootWorldZ = hipWWorld;
    let rFootWorldZ = -hipWWorld;
    let lFootLiftY = 0;
    let rFootLiftY = 0;
    let lAnkleBias = 0;
    let rAnkleBias = 0;
    let crouchOffset = 0;

    if (isStandingMoving) {
      const isStrafe = nextState === 'StrafeLeft' || nextState === 'StrafeRight';
      const isBackward = nextState === 'WalkBackward';
      const isCrouchWalk = nextState === 'CrouchWalk';
      const isSprint = nextState === 'Sprint';

      // Exact geometric synchronization: during 180 deg stance, body travels effectiveStrideLen / 2,
      // so halfStep = effectiveStrideLen / 4 ensures ZERO foot slide!
      const maxReachStep = (isCrouchWalk ? 0.30 : isSprint ? 0.44 : 0.39) * hScale;
      const halfStep = Math.min(maxReachStep, effectiveStrideLen * 0.25);

      const stairLiftBoost = isSteppingStairs ? Math.min(0.16, localStepDelta * 0.65) : 0;
      const gaitLiftMul = isSprint
        ? 1.38
        : nextState === 'Run'
          ? 1.18
          : isCrouchWalk
            ? 0.72
            : isStrafe
              ? 0.78
              : nextState === 'StartMovement'
                ? 0.85
                : nextState === 'StopMovement'
                  ? 0.60
                  : 0.90;
      const liftPeak =
        (posture.swingLift * hScale + (isUphill ? Math.abs(slopePitch) * 0.34 : 0) + stairLiftBoost) *
        gaitLiftMul *
        Math.max(0.35, moveIntensity);

      const phiL = rt.stridePhase;
      const phiR = rt.stridePhase + Math.PI;
      const swingSinL = Math.sin(phiL);
      const swingCosL = Math.cos(phiL);
      const swingSinR = Math.sin(phiR);
      const swingCosR = Math.cos(phiR);

      // Travel direction in local (X=fwd, Z=left) plane for 2D foot placement
      const stepAxisX = isStrafe ? 0 : 1;
      const stepAxisZ = nextState === 'StrafeLeft' ? 1 : nextState === 'StrafeRight' ? -1 : 0;

      // Left Foot: 2D World-space stance lock when planted (cos <= 0), smooth parabolic lift when swinging
      if (swingCosL <= 0) {
        if (!rt.leftFootPlanted) {
          rt.leftFootPlanted = true;
          const touchX = swingSinL * halfStep * stepAxisX;
          const touchZ = hipWWorld + swingSinL * halfStep * stepAxisZ;
          rt.leftFootLockX = wx + fwdX * touchX + leftX * touchZ;
          rt.leftFootLockZ = wz + fwdZ * touchX + leftZ * touchZ;
          rt.leftFootLockY = ctx.sampleSurfaceY(rt.leftFootLockX, rt.leftFootLockZ);
        }
        const relX = (rt.leftFootLockX - wx) * fwdX + (rt.leftFootLockZ - wz) * fwdZ;
        const relZ = (rt.leftFootLockX - wx) * leftX + (rt.leftFootLockZ - wz) * leftZ;
        lFootWorldX = THREE.MathUtils.clamp(relX, -halfStep * 1.18, halfStep * 1.18);
        lFootWorldZ = THREE.MathUtils.clamp(relZ, hipWWorld - 0.16 * hScale, hipWWorld + 0.24 * hScale);
        lFootLiftY = 0;
        // Natural push-off plantarflexion at late stance
        lAnkleBias = !isBackward && swingSinL < -0.45 ? (swingSinL + 0.45) * 0.28 : 0;
      } else {
        rt.leftFootPlanted = false;
        lFootWorldX = swingSinL * halfStep * stepAxisX;
        lFootWorldZ = hipWWorld + swingSinL * halfStep * stepAxisZ;
        lFootLiftY = Math.pow(swingCosL, 0.82) * liftPeak;
        lAnkleBias = 0.16 * swingCosL + (isDownhill ? 0.12 : 0);
      }

      // Right Foot: 2D World-space stance lock when planted, parabolic lift when swinging
      if (swingCosR <= 0) {
        if (!rt.rightFootPlanted) {
          rt.rightFootPlanted = true;
          const touchX = swingSinR * halfStep * stepAxisX;
          const touchZ = -hipWWorld + swingSinR * halfStep * stepAxisZ;
          rt.rightFootLockX = wx + fwdX * touchX + leftX * touchZ;
          rt.rightFootLockZ = wz + fwdZ * touchX + leftZ * touchZ;
          rt.rightFootLockY = ctx.sampleSurfaceY(rt.rightFootLockX, rt.rightFootLockZ);
        }
        const relX = (rt.rightFootLockX - wx) * fwdX + (rt.rightFootLockZ - wz) * fwdZ;
        const relZ = (rt.rightFootLockX - wx) * leftX + (rt.rightFootLockZ - wz) * leftZ;
        rFootWorldX = THREE.MathUtils.clamp(relX, -halfStep * 1.18, halfStep * 1.18);
        rFootWorldZ = THREE.MathUtils.clamp(relZ, -hipWWorld - 0.24 * hScale, -hipWWorld + 0.16 * hScale);
        rFootLiftY = 0;
        rAnkleBias = !isBackward && swingSinR < -0.45 ? (swingSinR + 0.45) * 0.28 : 0;
      } else {
        rt.rightFootPlanted = false;
        rFootWorldX = swingSinR * halfStep * stepAxisX;
        rFootWorldZ = -hipWWorld + swingSinR * halfStep * stepAxisZ;
        rFootLiftY = Math.pow(swingCosR, 0.82) * liftPeak;
        rAnkleBias = 0.16 * swingCosR + (isDownhill ? 0.12 : 0);
      }

      // Natural Weight Transfer (pelvis shifts over planted stance foot + Trendelenburg hip tilt!)
      // When swingCosL <= 0, left foot is supporting -> shift pelvis toward +Z (left)
      const weightToLeft = THREE.MathUtils.clamp(-swingCosL, -1, 1);
      p.bodyZ = weightToLeft * posture.pelvisShiftAmp * Math.max(0.35, moveIntensity);
      p.bodyRotX = weightToLeft * 0.048 * Math.max(0.35, moveIntensity) + turnBank * 0.5;
      p.pelvisYaw = swingSinL * posture.pelvisYawAmp * Math.max(0.35, moveIntensity);

      // Dynamic double-frequency pelvis bob (lowest at double-support/impact, highest at passing phase)
      const bobScale = isSprint ? 1.28 : isCrouchWalk ? 0.55 : isStrafe ? 0.65 : 1.0;
      const doubleBob = Math.abs(Math.cos(rt.stridePhase)) * posture.bobAmp * bobScale * Math.max(0.28, moveIntensity);
      p.bodyY = (doubleBob - (isDownhill ? 0.04 : 0) - (isSprint ? 0.055 : nextState === 'Run' ? 0.032 : 0.014)) * hScale;

      if (isCrouchWalk) {
        crouchOffset = -posture.crouchDepth * 0.92 * hScale;
        p.upperPitchZ -= 0.20;
        p.headPitchZ = 0.16;
      } else if (isSprint) {
        p.upperPitchZ -= 0.26 * moveIntensity;
        p.headPitchZ = 0.14;
      } else if (nextState === 'Run') {
        p.upperPitchZ -= 0.15 * moveIntensity;
        p.headPitchZ = 0.07;
      } else if (nextState === 'StartMovement') {
        p.upperPitchZ -= 0.18;
        crouchOffset = -0.045 * hScale;
      } else if (nextState === 'StopMovement') {
        p.upperPitchZ += 0.10;
        crouchOffset = -0.065 * hScale;
      } else if (isBackward) {
        p.upperPitchZ += 0.07;
        p.headYaw = Math.sin(t * 1.4) * 0.18;
      } else if (isStrafe) {
        const sDir = nextState === 'StrafeLeft' ? 1 : -1;
        p.bodyRotX += sDir * 0.075;
        p.upperRollX += sDir * 0.065;
        p.upperYawY = -sDir * 0.14;
        p.headYaw = sDir * 0.16;
      } else {
        p.upperPitchZ -= 0.06 * moveIntensity;
      }

      // Add inertial acceleration/deceleration pitch + contra-lateral torso/shoulder counter-twist!
      p.upperPitchZ += accelLean;
      p.upperYawY += -swingSinL * posture.shoulderTwistAmp * (isSprint ? 1.25 : 1.0) * moveIntensity;
      p.upperRollX += -weightToLeft * 0.042 * moveIntensity + turnBank * 0.45;

      // Counter-phase arm swing with natural elbow flex
      const armMul = isSprint ? 1.38 : isCrouchWalk ? 0.65 : isStrafe ? 0.55 : 1.0;
      p.lArmZ = -swingSinL * posture.armSwingAmp * armMul * moveIntensity + (isCrouchWalk ? 0.10 : 0);
      p.rArmZ = swingSinL * posture.armSwingAmp * 0.82 * armMul * moveIntensity + (isCrouchWalk ? 0.10 : 0);
      p.lArmY = -swingSinL * 0.08 * moveIntensity;
      p.rArmY = swingSinL * 0.08 * moveIntensity;
      p.lElbowZ = isSprint ? 0.42 : isCrouchWalk ? 0.30 : 0.20;
      p.rElbowZ = isSprint ? 0.38 : isCrouchWalk ? 0.28 : 0.22;

      // Head leads turns smoothly while remaining steady according to hero profile
      const steadyInv = 1 - posture.headSteady * 0.65;
      p.headYaw += THREE.MathUtils.clamp(yawDiff * 0.55, -0.38, 0.38) - p.upperYawY * posture.headSteady * 0.45;
      p.headRollX = -p.upperRollX * 0.45 * steadyInv;
    } else {
      rt.leftFootPlanted = false;
      rt.rightFootPlanted = false;

      if (nextState === 'TurnInPlace') {
        const dir = rt.turnDirSign;
        const pStep = Math.sin(t * 10.5);
        const lift = Math.cos(t * 10.5);
        lFootWorldX = pStep * 0.11 * dir * hScale;
        rFootWorldX = -pStep * 0.11 * dir * hScale;
        lFootLiftY = Math.max(0, lift) * 0.075 * hScale;
        rFootLiftY = Math.max(0, -lift) * 0.075 * hScale;
        p.bodyZ = (lift > 0 ? -0.032 : 0.032) * hScale;
        p.pelvisYaw = dir * 0.10;
        p.upperYawY = dir * 0.24;
        p.headYaw = dir * 0.36;
        p.lArmZ = posture.armRaise * 0.6;
        p.rArmZ = posture.armRaise;
      } else if (nextState === 'Crouch' || nextState === 'TakeCover') {
        crouchOffset = -posture.crouchDepth * hScale;
        lFootWorldX = 0.17 * hScale;
        rFootWorldX = -0.16 * hScale;
        p.bodyZ = 0.022 * hScale;
        p.upperPitchZ = -0.20;
        p.upperYawY = 0.12;
        p.headPitchZ = 0.14;
        p.headYaw = -0.08 + Math.sin(t * 0.9) * 0.08;
        p.lArmZ = 0.10;
        p.rArmZ = 0.10;
        p.lElbowZ = 0.28;
        p.rElbowZ = 0.26;
      } else if (nextState === 'LeaveCover') {
        const rise = THREE.MathUtils.clamp(rt.stateTimer / 0.24, 0, 1);
        crouchOffset = -posture.crouchDepth * (1 - rise) * 0.65 * hScale;
        lFootWorldX = 0.10 * hScale;
        rFootWorldX = -0.09 * hScale;
        p.upperPitchZ = -0.10 * (1 - rise);
        p.headPitchZ = 0.05;
      } else if (nextState === 'Interaction') {
        // Reaching / operating door, sandbag fortification, field kit, or camp objective
        const reach = Math.sin(Math.min(Math.PI, rt.stateTimer * 5.6));
        crouchOffset = -0.10 * reach * hScale;
        lFootWorldX = 0.13 * hScale;
        rFootWorldX = -0.10 * hScale;
        p.bodyZ = 0.025 * reach;
        p.upperPitchZ = -0.22 * reach - 0.04;
        p.upperYawY = -0.16 * reach;
        p.headPitchZ = -0.14 * reach;
        p.lArmZ = 0.52 * reach + 0.12;
        p.rArmZ = 0.38 * reach + 0.08;
        p.lArmY = -0.18 * reach;
        p.lElbowZ = 0.42;
        p.rElbowZ = 0.36;
      } else if (nextState === 'Aim') {
        crouchOffset = -0.065 * hScale;
        lFootWorldX = 0.15 * hScale;
        rFootWorldX = -0.15 * hScale;
        p.bodyZ = -0.02 * hScale;
        p.upperYawY = 0.24;
        p.upperPitchZ = -0.07;
        p.headYaw = -0.18;
        p.headPitchZ = -0.05;
        p.rArmZ = 0.18 + posture.armRaise;
        p.lArmZ = 0.22 + posture.armRaise;
        p.lElbowZ = 0.30;
        p.rElbowZ = 0.24;
        p.weaponOffsetX = 0.08;
      } else if (nextState === 'Attack') {
        const kick = Math.min(1, Math.max(0.25, unit.recoilTimer / 0.18));
        crouchOffset = -0.075 * hScale;
        lFootWorldX = 0.16 * hScale;
        rFootWorldX = -0.17 * hScale;
        p.upperYawY = 0.22;
        p.upperPitchZ = 0.13 * kick - 0.05;
        p.rArmZ = 0.28 * kick + 0.12;
        p.lArmZ = 0.22 * kick + 0.12;
        p.weaponOffsetX = -0.16 * kick;
        p.weaponPitchZ = 0.15 * kick;
      } else if (nextState === 'Reload') {
        const magPulse = Math.sin(rt.stateTimer * Math.PI * 3.5);
        crouchOffset = -0.04 * hScale;
        lFootWorldX = 0.08 * hScale;
        rFootWorldX = -0.08 * hScale;
        p.upperPitchZ = -0.14;
        p.headPitchZ = -0.18;
        p.lArmZ = -0.22 + magPulse * 0.14;
        p.lArmY = -0.28;
        p.lElbowZ = 0.44;
        p.rArmZ = -0.08;
        p.weaponPitchZ = -0.22;
      } else if (nextState === 'Hurt') {
        const flinch = Math.min(1, Math.max(0.45, unit.hitFlashTimer / 0.28));
        const sideSign = rt.seed > 0.5 ? 1 : -1;
        crouchOffset = -0.09 * flinch * hScale;
        lFootWorldX = 0.10 * hScale;
        rFootWorldX = -0.14 * hScale;
        p.bodyZ = -sideSign * 0.04 * flinch;
        p.bodyRotZ = 0.09 * flinch;
        p.upperPitchZ = 0.32 * flinch;
        p.upperRollX = sideSign * 0.20 * flinch;
        p.headPitchZ = 0.24 * flinch;
        p.headRollX = -sideSign * 0.14 * flinch;
        p.lArmZ = -0.28 * flinch;
        p.rArmZ = -0.22 * flinch;
        p.lElbowZ = 0.36;
        p.rElbowZ = 0.32;
      } else if (nextState === 'Exhausted') {
        // Heavy panting fatigue: stooped shoulders, lowered weapon guard, weight shift, bowed head
        const pant = Math.sin(bPhase);
        crouchOffset = (-0.135 - Math.abs(pant) * 0.028) * hScale;
        lFootWorldX = 0.11 * hScale;
        rFootWorldX = -0.09 * hScale;
        p.bodyZ = Math.sin(t * 0.85) * 0.036 * hScale;
        p.upperPitchZ = -0.32 + pant * 0.065;
        p.upperRollX = 0.085 + Math.sin(t * 0.85) * 0.038;
        p.headPitchZ = -0.28 + pant * 0.045;
        p.headYaw = Math.sin(t * 0.65) * 0.08;
        p.lArmZ = -0.34;
        p.rArmZ = -0.28;
        p.lElbowZ = 0.24;
        p.rElbowZ = 0.22;
        p.weaponPitchZ = -0.24;
      } else if (nextState === 'Heal') {
        const pulse = Math.sin(rt.stateTimer * 7) * 0.08;
        crouchOffset = -0.14 * hScale;
        lFootWorldX = 0.11 * hScale;
        rFootWorldX = -0.10 * hScale;
        p.upperPitchZ = -0.16;
        p.lArmZ = 0.26 + pulse;
        p.rArmZ = 0.26 - pulse;
        p.lElbowZ = 0.35;
        p.rElbowZ = 0.35;
      } else if (nextState === 'Climb') {
        const cPhase = rt.stateTimer * 9.5;
        const stepL = Math.max(0, Math.sin(cPhase));
        const stepR = Math.max(0, -Math.sin(cPhase));
        crouchOffset = -0.08 * hScale;
        lFootWorldX = (0.10 + stepL * 0.14) * hScale;
        rFootWorldX = (0.10 + stepR * 0.14) * hScale;
        lFootLiftY = stepL * 0.28 * hScale;
        rFootLiftY = stepR * 0.28 * hScale;
        lAnkleBias = 0.22 * stepL;
        rAnkleBias = 0.22 * stepR;
        p.bodyZ = Math.sin(cPhase) * 0.04 * hScale;
        p.lArmZ = 0.78 + Math.cos(cPhase) * 0.36;
        p.rArmZ = 0.78 - Math.cos(cPhase) * 0.36;
        p.lElbowZ = 0.34;
        p.rElbowZ = 0.34;
        p.upperPitchZ = -0.24;
      } else if (nextState === 'Victory') {
        const cheer = Math.abs(Math.sin(t * 4.5));
        p.bodyY = cheer * 0.08 * hScale;
        lFootWorldX = 0.09 * hScale;
        rFootWorldX = -0.09 * hScale;
        p.bodyZ = Math.sin(t * 2.25) * 0.028 * hScale;
        p.upperPitchZ = 0.07;
        p.lArmZ = 0.96 + cheer * 0.18;
        p.rArmZ = 0.45;
        p.lElbowZ = 0.22;
        p.headPitchZ = 0.14;
      } else if (nextState === 'Defeat') {
        crouchOffset = -0.22 * hScale;
        lFootWorldX = 0.12 * hScale;
        rFootWorldX = -0.14 * hScale;
        p.bodyZ = -0.025 * hScale;
        p.upperPitchZ = -0.28;
        p.headPitchZ = -0.30;
        p.lArmZ = -0.30;
        p.rArmZ = -0.30;
      } else if (nextState === 'AlertIdle') {
        // Combat-ready vigilant stance: athletic knee flex, raised weapon, active battlefield scan
        const scan = Math.sin(t * 1.45) * 0.24 + Math.sin(t * 0.55) * 0.10;
        crouchOffset = -0.045 * hScale;
        lFootWorldX = 0.11 * hScale;
        rFootWorldX = -0.11 * hScale;
        p.bodyZ = Math.sin(t * 1.1) * 0.020 * hScale;
        p.upperPitchZ = -posture.torsoForward - 0.045;
        p.upperYawY = 0.14 + scan * 0.22;
        p.headYaw = scan;
        p.headPitchZ = -0.02;
        p.rArmZ = posture.armRaise + 0.10;
        p.lArmZ = posture.armRaise + 0.12;
        p.lElbowZ = 0.22;
        p.rElbowZ = 0.20;
      } else if (nextState === 'RelaxedIdle') {
        // Calm out-of-combat weight shift onto one hip, relaxed low-ready arms, slow gaze look-around
        const shift = Math.sin(t * 0.52);
        const look = Math.sin(t * 0.72) * 0.36;
        lFootWorldX = 0.06 * hScale;
        rFootWorldX = -0.04 * hScale;
        p.bodyZ = shift * 0.038 * hScale;
        p.bodyRotX = shift * 0.042;
        p.upperPitchZ = -posture.torsoForward * 0.55;
        p.upperYawY = look * 0.24;
        p.upperRollX = -shift * 0.038;
        p.headYaw = look;
        p.headRollX = shift * 0.04;
        p.rArmZ = posture.armRaise - 0.06;
        p.lArmZ = posture.armRaise * 0.4 - 0.05;
      } else {
        // Idle: poised tactical readiness with subtle weight shift & breathing
        const shift = Math.sin(t * 0.8);
        lFootWorldX = 0.06 * hScale;
        rFootWorldX = -0.06 * hScale;
        p.bodyZ = shift * 0.022 * hScale;
        p.bodyRotX = shift * 0.020;
        p.headYaw = Math.sin(t * 0.78) * 0.14;
        p.upperYawY = Math.sin(t * 0.78) * 0.04;
        p.upperRollX = -shift * 0.018;
        p.rArmZ = posture.armRaise;
        p.lArmZ = posture.armRaise * 0.6;
      }
    }

    // Look-at head tracking toward aim target when aiming or selected
    if (ctx.aimWorldTarget && unit.alive) {
      const targetWorldYaw = -Math.atan2(ctx.aimWorldTarget.z - wz, ctx.aimWorldTarget.x - wx);
      const relYaw = wrapAngle(targetWorldYaw - rt.visualYaw);
      p.headYaw = THREE.MathUtils.clamp(relYaw, -0.65, 0.65);
    }

    // 3-Point Boot Grounding (Heel + Midsole + Toe) for Independent L/R Foot IK!
    // Eliminates ground penetration on ramps/stairs & floating feet on steep slopes.
    const onFlatDeck = Boolean(unit.insideBuildingId || unit.platformId);
    let leftGroundRelY = 0;
    let rightGroundRelY = 0;
    let leftFootSlope = 0;
    let rightFootSlope = 0;

    if (!onFlatDeck) {
      const lfWx = wx + fwdX * lFootWorldX + leftX * lFootWorldZ;
      const lfWz = wz + fwdZ * lFootWorldX + leftZ * lFootWorldZ;
      const rfWx = wx + fwdX * rFootWorldX + leftX * rFootWorldZ;
      const rfWz = wz + fwdZ * rFootWorldX + leftZ * rFootWorldZ;

      const heelOff = 0.11 * hScale;
      const toeOff = 0.14 * hScale;

      const lfCenter = ctx.sampleSurfaceY(lfWx, lfWz);
      const lfToe = ctx.sampleSurfaceY(lfWx + fwdX * toeOff, lfWz + fwdZ * toeOff);
      const lfHeel = ctx.sampleSurfaceY(lfWx - fwdX * heelOff, lfWz - fwdZ * heelOff);
      // Raise sole slightly to clear convex stair/ramp crests (zero penetration!)
      const lfSupportY = Math.max(lfCenter, (lfToe + lfHeel) * 0.5);
      leftGroundRelY = THREE.MathUtils.clamp(lfSupportY - centerGroundY, -0.45, 0.45);
      leftFootSlope = THREE.MathUtils.clamp(Math.atan2(lfToe - lfHeel, heelOff + toeOff), -0.48, 0.48);

      const rfCenter = ctx.sampleSurfaceY(rfWx, rfWz);
      const rfToe = ctx.sampleSurfaceY(rfWx + fwdX * toeOff, rfWz + fwdZ * toeOff);
      const rfHeel = ctx.sampleSurfaceY(rfWx - fwdX * heelOff, rfWz - fwdZ * heelOff);
      const rfSupportY = Math.max(rfCenter, (rfToe + rfHeel) * 0.5);
      rightGroundRelY = THREE.MathUtils.clamp(rfSupportY - centerGroundY, -0.45, 0.45);
      rightFootSlope = THREE.MathUtils.clamp(Math.atan2(rfToe - rfHeel, heelOff + toeOff), -0.48, 0.48);

      rt.lastLeftGroundWorldY = lfSupportY;
      rt.lastRightGroundWorldY = rfSupportY;
    } else {
      rt.lastLeftGroundWorldY = centerGroundY;
      rt.lastRightGroundWorldY = centerGroundY;
    }

    // Exact analytical reach-clamped pelvis drop (keeps downhill/striding foot planted with ZERO hover!)
    const maxLegReachWorld = (SOLDIER_LEG_METRICS.thighLength + SOLDIER_LEG_METRICS.shinLength - 0.012) * hScale;
    const baseHipWorldY = SOLDIER_LEG_METRICS.hipHeight * hScale + p.bodyY + crouchOffset;
    const ankleToSoleWorld = SOLDIER_LEG_METRICS.ankleToSole * hScale;

    const reqDropForFoot = (footX: number, footZ: number, hipBaseZ: number, groundRel: number, lift: number): number => {
      const horiz = Math.hypot(footX, footZ - hipBaseZ);
      const maxVert = Math.sqrt(Math.max(0.04, maxLegReachWorld * maxLegReachWorld - horiz * horiz));
      const targetAnkleWorldY = groundRel + lift + ankleToSoleWorld;
      const maxAllowedHipY = targetAnkleWorldY + maxVert;
      return Math.min(0, maxAllowedHipY - baseHipWorldY);
    };

    const reqDropL = reqDropForFoot(lFootWorldX, lFootWorldZ, hipWWorld, leftGroundRelY, lFootLiftY);
    const reqDropR = reqDropForFoot(rFootWorldX, rFootWorldZ, -hipWWorld, rightGroundRelY, rFootLiftY);
    const minGroundRel = Math.min(leftGroundRelY, rightGroundRelY);
    const targetPelvisAdjust = THREE.MathUtils.clamp(Math.min(minGroundRel, reqDropL, reqDropR), -0.38 * hScale, 0.08 * hScale);
    rt.smoothedPelvisOffset = THREE.MathUtils.damp(rt.smoothedPelvisOffset, targetPelvisAdjust, 20, dt);

    p.bodyY = p.bodyY + crouchOffset + rt.smoothedPelvisOffset;
    const effectiveHipWorldY = SOLDIER_LEG_METRICS.hipHeight * hScale + p.bodyY;

    // Convert world foot targets to bodyGroup local space (divided by hScale!) for millimeter-accurate IK!
    const lTargetAnkleLocalY =
      (leftGroundRelY + lFootLiftY + ankleToSoleWorld - effectiveHipWorldY) / hScale;
    const rTargetAnkleLocalY =
      (rightGroundRelY + rFootLiftY + ankleToSoleWorld - effectiveHipWorldY) / hScale;

    const ikL = solveTwoBoneLegIK(
      lFootWorldX / hScale,
      lTargetAnkleLocalY,
      SOLDIER_LEG_METRICS.thighLength,
      SOLDIER_LEG_METRICS.shinLength,
      leftFootSlope + lAnkleBias,
    );
    const ikR = solveTwoBoneLegIK(
      rFootWorldX / hScale,
      rTargetAnkleLocalY,
      SOLDIER_LEG_METRICS.thighLength,
      SOLDIER_LEG_METRICS.shinLength,
      rightFootSlope + rAnkleBias,
    );

    p.lLegZ = ikL.hipZ;
    p.lKneeZ = ikL.kneeZ;
    p.lAnkleZ = ikL.ankleZ;
    p.rLegZ = ikR.hipZ;
    p.rKneeZ = ikR.kneeZ;
    p.rAnkleZ = ikR.ankleZ;

    // Lateral hip abduction/adduction for StrafeLeft / StrafeRight / wide stance
    const legLenWorld = (SOLDIER_LEG_METRICS.thighLength + SOLDIER_LEG_METRICS.shinLength) * hScale;
    p.lLegX = THREE.MathUtils.clamp(-(lFootWorldZ - hipWWorld) / legLenWorld, -0.34, 0.34);
    p.rLegX = THREE.MathUtils.clamp(-(rFootWorldZ + hipWWorld) / legLenWorld, -0.34, 0.34);

    // Record exact FK-solved world sole heights for diagnostic & unit-test verification
    rt.lastLeftSoleWorldY = centerGroundY + effectiveHipWorldY + ikL.solvedAnkleY * hScale - ankleToSoleWorld;
    rt.lastRightSoleWorldY = centerGroundY + effectiveHipWorldY + ikR.solvedAnkleY * hScale - ankleToSoleWorld;
  }

  // 1) Explicit Cross-Fade Pose Blending (fromPose -> targetPose over blendDuration)
  blendPose(rt.blendedPose, rt.fromPose, rt.targetPose, rt.blendAlpha);

  // 2) Frame-rate independent exponential damping from currentPose -> blendedPose
  const bodyLambda =
    nextState === 'Attack' || nextState === 'Hurt'
      ? 28
      : isStandingMoving || nextState === 'Climb' || nextState === 'Crawl'
        ? 22
        : 15;
  const legLambda = isStandingMoving || nextState === 'Climb' || nextState === 'Crawl' ? 28 : 18;

  const cur = rt.currentPose;
  const bld = rt.blendedPose;
  cur.bodyY = THREE.MathUtils.damp(cur.bodyY, bld.bodyY, legLambda, dt);
  cur.bodyZ = THREE.MathUtils.damp(cur.bodyZ, bld.bodyZ, bodyLambda, dt);
  cur.bodyRotZ = THREE.MathUtils.damp(cur.bodyRotZ, bld.bodyRotZ, bodyLambda, dt);
  cur.bodyRotX = THREE.MathUtils.damp(cur.bodyRotX, bld.bodyRotX, bodyLambda, dt);
  cur.pelvisYaw = THREE.MathUtils.damp(cur.pelvisYaw, bld.pelvisYaw, bodyLambda, dt);
  cur.upperY = THREE.MathUtils.damp(cur.upperY, bld.upperY, bodyLambda, dt);
  cur.upperPitchZ = THREE.MathUtils.damp(cur.upperPitchZ, bld.upperPitchZ, bodyLambda, dt);
  cur.upperYawY = THREE.MathUtils.damp(cur.upperYawY, bld.upperYawY, bodyLambda, dt);
  cur.upperRollX = THREE.MathUtils.damp(cur.upperRollX, bld.upperRollX, bodyLambda, dt);
  cur.headYaw = THREE.MathUtils.damp(cur.headYaw, bld.headYaw, bodyLambda, dt);
  cur.headPitchZ = THREE.MathUtils.damp(cur.headPitchZ, bld.headPitchZ, bodyLambda, dt);
  cur.headRollX = THREE.MathUtils.damp(cur.headRollX, bld.headRollX, bodyLambda, dt);
  cur.lLegZ = THREE.MathUtils.damp(cur.lLegZ, bld.lLegZ, legLambda, dt);
  cur.lLegX = THREE.MathUtils.damp(cur.lLegX, bld.lLegX, legLambda, dt);
  cur.rLegZ = THREE.MathUtils.damp(cur.rLegZ, bld.rLegZ, legLambda, dt);
  cur.rLegX = THREE.MathUtils.damp(cur.rLegX, bld.rLegX, legLambda, dt);
  cur.lKneeZ = THREE.MathUtils.damp(cur.lKneeZ, bld.lKneeZ, legLambda, dt);
  cur.rKneeZ = THREE.MathUtils.damp(cur.rKneeZ, bld.rKneeZ, legLambda, dt);
  cur.lAnkleZ = THREE.MathUtils.damp(cur.lAnkleZ, bld.lAnkleZ, legLambda, dt);
  cur.rAnkleZ = THREE.MathUtils.damp(cur.rAnkleZ, bld.rAnkleZ, legLambda, dt);
  cur.lArmZ = THREE.MathUtils.damp(cur.lArmZ, bld.lArmZ, bodyLambda, dt);
  cur.rArmZ = THREE.MathUtils.damp(cur.rArmZ, bld.rArmZ, bodyLambda, dt);
  cur.lArmY = THREE.MathUtils.damp(cur.lArmY, bld.lArmY, bodyLambda, dt);
  cur.rArmY = THREE.MathUtils.damp(cur.rArmY, bld.rArmY, bodyLambda, dt);
  cur.lElbowZ = THREE.MathUtils.damp(cur.lElbowZ, bld.lElbowZ, bodyLambda, dt);
  cur.rElbowZ = THREE.MathUtils.damp(cur.rElbowZ, bld.rElbowZ, bodyLambda, dt);
  cur.weaponOffsetX = THREE.MathUtils.damp(cur.weaponOffsetX, bld.weaponOffsetX, 22, dt);
  cur.weaponPitchZ = THREE.MathUtils.damp(cur.weaponPitchZ, bld.weaponPitchZ, 20, dt);

  // Apply blended transforms to 3D rig
  if (rig.bodyGroup) {
    rig.bodyGroup.position.y = cur.bodyY;
    rig.bodyGroup.position.z = cur.bodyZ;
    rig.bodyGroup.rotation.y = cur.pelvisYaw;
    rig.bodyGroup.rotation.z = cur.bodyRotZ;
    rig.bodyGroup.rotation.x = cur.bodyRotX;
  }
  if (rig.upperBody) {
    rig.upperBody.position.y = cur.upperY;
    rig.upperBody.rotation.z = cur.upperPitchZ;
    rig.upperBody.rotation.y = cur.upperYawY;
    rig.upperBody.rotation.x = cur.upperRollX;
  }
  if (rig.headGroup) {
    rig.headGroup.rotation.y = cur.headYaw;
    rig.headGroup.rotation.z = cur.headPitchZ;
    rig.headGroup.rotation.x = cur.headRollX;
  }
  if (rig.leftLeg) {
    rig.leftLeg.rotation.z = cur.lLegZ;
    rig.leftLeg.rotation.x = cur.lLegX;
  }
  if (rig.rightLeg) {
    rig.rightLeg.rotation.z = cur.rLegZ;
    rig.rightLeg.rotation.x = cur.rLegX;
  }
  if (rig.leftKnee) rig.leftKnee.rotation.z = cur.lKneeZ;
  if (rig.rightKnee) rig.rightKnee.rotation.z = cur.rKneeZ;
  if (rig.leftAnkle) rig.leftAnkle.rotation.z = cur.lAnkleZ;
  if (rig.rightAnkle) rig.rightAnkle.rotation.z = cur.rAnkleZ;
  if (rig.leftArm) {
    rig.leftArm.rotation.z = cur.lArmZ;
    rig.leftArm.rotation.y = cur.lArmY;
  }
  if (rig.rightArm) {
    rig.rightArm.rotation.z = cur.rArmZ;
    rig.rightArm.rotation.y = cur.rArmY;
  }
  if (rig.leftElbow) rig.leftElbow.rotation.z = cur.lElbowZ;
  if (rig.rightElbow) rig.rightElbow.rotation.z = cur.rElbowZ;
  if (rig.weaponGroup) {
    rig.weaponGroup.position.x = cur.weaponOffsetX;
    rig.weaponGroup.rotation.z = cur.weaponPitchZ;
  }

  // Sub-stepped 2nd-order damped spring physics for cloth & layered hair (FPS-independent across 15–144 FPS!)
  const strideBounce = Math.abs(Math.sin(rt.stridePhase)) * moveIntensity;
  const sprintBoost = nextState === 'Sprint' ? 0.22 : 0;
  const targetClothZ =
    0.12 +
    moveIntensity * 0.44 +
    sprintBoost +
    THREE.MathUtils.clamp(rt.smoothedAccel * 0.032, -0.18, 0.28) +
    strideBounce * 0.15;
  const targetClothX = THREE.MathUtils.clamp(
    rt.smoothedAngVel * 0.055 + (nextState === 'StrafeLeft' ? -0.18 : nextState === 'StrafeRight' ? 0.18 : 0),
    -0.34,
    0.34,
  );

  [rt.clothSpringZ, rt.clothVelZ] = integrateSpring(
    rt.clothSpringZ,
    rt.clothVelZ,
    targetClothZ,
    62,
    9.5,
    dt,
    -0.35,
    0.98,
  );
  [rt.clothSpringX, rt.clothVelX] = integrateSpring(
    rt.clothSpringX,
    rt.clothVelX,
    targetClothX,
    54,
    8.8,
    dt,
    -0.42,
    0.42,
  );

  const targetHairZ =
    0.04 +
    moveIntensity * 0.30 +
    sprintBoost * 0.72 +
    THREE.MathUtils.clamp(rt.smoothedAccel * 0.036, -0.18, 0.24) +
    strideBounce * 0.13;
  const targetHairX = THREE.MathUtils.clamp(
    rt.smoothedAngVel * 0.062 + (nextState === 'StrafeLeft' ? -0.16 : nextState === 'StrafeRight' ? 0.16 : 0),
    -0.36,
    0.36,
  );

  [rt.hairSpringZ, rt.hairVelZ] = integrateSpring(
    rt.hairSpringZ,
    rt.hairVelZ,
    targetHairZ,
    82,
    10.2,
    dt,
    -0.32,
    0.82,
  );
  [rt.hairSpringX, rt.hairVelX] = integrateSpring(
    rt.hairSpringX,
    rt.hairVelX,
    targetHairX,
    70,
    9.6,
    dt,
    -0.40,
    0.40,
  );

  if (rig.scarfTail) {
    const breeze = Math.sin(t * (3.1 + moveIntensity * 4.4)) * (0.10 + moveIntensity * 0.17);
    rig.scarfTail.rotation.z = rt.clothSpringZ + breeze;
    rig.scarfTail.rotation.x = rt.clothSpringX + Math.cos(t * 2.4) * 0.035;
    if (rig.scarfTailSecondary) {
      const wave2 = Math.sin(t * (3.4 + moveIntensity * 5.0) - 1.15) * (0.14 + moveIntensity * 0.24);
      rig.scarfTailSecondary.rotation.z = rt.clothSpringZ * 0.55 + wave2;
      rig.scarfTailSecondary.rotation.x = rt.clothSpringX * 0.65;
    }
  }

  // Dynamic multi-panel split coat skirt (flares naturally around thighs during Walk/Run/Sprint/Crouch!)
  if (rig.coatTailGroup) {
    const coatTrail = rt.clothSpringZ * 0.38;
    const coatSway = rt.clothSpringX * 0.45 + Math.sin(t * 2.2) * 0.02;
    rig.coatTailGroup.rotation.z = THREE.MathUtils.damp(rig.coatTailGroup.rotation.z, coatTrail, 14, dt);
    rig.coatTailGroup.rotation.x = THREE.MathUtils.damp(rig.coatTailGroup.rotation.x, coatSway, 12, dt);

    if (rig.coatTailLeft) {
      const lFlare = Math.max(0, cur.lLegZ) * 0.28 + Math.abs(cur.lLegX) * 0.45 + moveIntensity * 0.05;
      rig.coatTailLeft.rotation.x = THREE.MathUtils.damp(rig.coatTailLeft.rotation.x, lFlare, 16, dt);
      rig.coatTailLeft.rotation.z = THREE.MathUtils.damp(
        rig.coatTailLeft.rotation.z,
        Math.max(0, -cur.lLegZ) * 0.22,
        16,
        dt,
      );
    }
    if (rig.coatTailRight) {
      const rFlare = -Math.max(0, cur.rLegZ) * 0.28 - Math.abs(cur.rLegX) * 0.45 - moveIntensity * 0.05;
      rig.coatTailRight.rotation.x = THREE.MathUtils.damp(rig.coatTailRight.rotation.x, rFlare, 16, dt);
      rig.coatTailRight.rotation.z = THREE.MathUtils.damp(
        rig.coatTailRight.rotation.z,
        Math.max(0, -cur.rLegZ) * 0.22,
        16,
        dt,
      );
    }
    if (rig.coatTailBack) {
      const bTrail = rt.clothSpringZ * 0.42 + Math.abs(Math.sin(rt.stridePhase)) * moveIntensity * 0.11;
      rig.coatTailBack.rotation.z = THREE.MathUtils.damp(rig.coatTailBack.rotation.z, bTrail, 14, dt);
    }
  }

  // Secondary motion: layered 3D hair strands, ponytails & ribbons with spring inertia & phase wave!
  if (rig.hairSwingGroups && rig.hairSwingGroups.length > 0) {
    const windZ = Math.sin(t * (2.7 + moveIntensity * 3.8)) * (0.04 + moveIntensity * 0.09);
    for (let i = 0; i < rig.hairSwingGroups.length; i++) {
      const hg = rig.hairSwingGroups[i];
      const phaseOff = Math.sin(t * (3.0 + i * 0.65) + i * 1.35) * (0.032 + moveIntensity * 0.055);
      const dampScale = i === 0 ? 1.0 : 0.48;
      hg.rotation.z = (rt.hairSpringZ + windZ + phaseOff) * dampScale;
      hg.rotation.x = (rt.hairSpringX + phaseOff * 0.45) * dampScale;
    }
  }

  // Facial animation: dual-eyelid blink, rotational curved-eye saccades, expressive brows & lips!
  rt.blinkTimer -= dt;
  if (rt.blinkTimer <= 0) {
    rt.blinkDuration = 0.145;
    rt.blinkTimer = 2.6 + ((rt.seed * 7.3 + t * 0.37) % 1) * 3.4;
  }
  if (rt.blinkDuration > 0) {
    rt.blinkDuration = Math.max(0, rt.blinkDuration - dt);
  }

  const expr = rt.forcedExpression && rt.forcedExpression !== 'auto' ? rt.forcedExpression : null;

  let upperLidTarget = 0.06;
  let lowerLidTarget = 0.04;
  let browFurrow = 0.03;
  let browLiftY = 0;
  let mouthScaleY = 1.0;
  let mouthScaleZ = 1.0;

  if (!unit.alive) {
    upperLidTarget = 1.0;
    lowerLidTarget = 0.35;
    browFurrow = -0.08;
  } else if (expr === 'blink') {
    upperLidTarget = 1.0;
    lowerLidTarget = 0.25;
  } else if (expr === 'wince' || (!expr && nextState === 'Hurt')) {
    upperLidTarget = 0.88;
    lowerLidTarget = 0.55;
    browFurrow = -0.24;
    browLiftY = -0.002;
    mouthScaleY = 2.15;
    mouthScaleZ = 0.92;
  } else if (expr === 'shout' || (!expr && nextState === 'Attack')) {
    upperLidTarget = 0.14;
    lowerLidTarget = 0.16;
    browFurrow = 0.28;
    browLiftY = -0.0025;
    mouthScaleY = 2.4 + Math.abs(Math.sin(t * 15)) * 0.7;
    mouthScaleZ = 1.12;
  } else if (expr === 'determined' || (!expr && (nextState === 'Aim' || nextState === 'Sprint' || nextState === 'AlertIdle'))) {
    upperLidTarget = 0.22;
    lowerLidTarget = 0.14;
    browFurrow = 0.22;
    browLiftY = -0.002;
    mouthScaleY = 0.92;
    mouthScaleZ = 0.96;
  } else if (expr === 'injured' || (!expr && (nextState === 'Exhausted' || nextState === 'Defeat'))) {
    upperLidTarget = 0.44;
    lowerLidTarget = 0.20;
    browFurrow = -0.22;
    browLiftY = 0.0015;
    mouthScaleY = 1.32 + Math.abs(Math.sin(bPhase)) * 0.35;
    mouthScaleZ = 0.92;
  } else if (expr === 'happy' || (!expr && nextState === 'Victory')) {
    upperLidTarget = 0.10;
    lowerLidTarget = 0.38;
    browFurrow = -0.14;
    browLiftY = 0.003;
    mouthScaleY = 1.55 + Math.abs(Math.sin(t * 9)) * 0.45;
    mouthScaleZ = 1.18;
  } else if (rt.blinkDuration > 0) {
    const bSin = Math.sin((rt.blinkDuration / 0.145) * Math.PI);
    upperLidTarget = Math.max(0.06, bSin);
    lowerLidTarget = 0.04 + bSin * 0.22;
  }

  if (rig.eyelidLeft) rig.eyelidLeft.scale.y = THREE.MathUtils.damp(rig.eyelidLeft.scale.y, upperLidTarget, 28, dt);
  if (rig.eyelidRight) rig.eyelidRight.scale.y = THREE.MathUtils.damp(rig.eyelidRight.scale.y, upperLidTarget, 28, dt);
  if (rig.lowerLidLeft) rig.lowerLidLeft.scale.y = THREE.MathUtils.damp(rig.lowerLidLeft.scale.y, lowerLidTarget, 24, dt);
  if (rig.lowerLidRight) rig.lowerLidRight.scale.y = THREE.MathUtils.damp(rig.lowerLidRight.scale.y, lowerLidTarget, 24, dt);

  // Smooth rotational saccades for curved eyeballs
  rt.saccadeTimer -= dt;
  if (rt.saccadeTimer <= 0) {
    rt.saccadeTimer = 1.5 + ((rt.seed * 5.1 + t * 0.29) % 1) * 2.5;
    const locked = expr === 'determined' || expr === 'shout' || nextState === 'Aim' || nextState === 'Attack';
    rt.eyeLookZ = locked ? 0 : Math.sin(t * 4.7 + rt.seed * 31) * 0.13;
    rt.eyeLookY = locked ? 0 : Math.cos(t * 3.1 + rt.seed * 19) * 0.065;
  }
  if (rig.eyeLeft && rig.eyeRight) {
    rig.eyeLeft.rotation.y = THREE.MathUtils.damp(rig.eyeLeft.rotation.y, rt.eyeLookZ, 18, dt);
    rig.eyeRight.rotation.y = THREE.MathUtils.damp(rig.eyeRight.rotation.y, rt.eyeLookZ, 18, dt);
    rig.eyeLeft.rotation.z = THREE.MathUtils.damp(rig.eyeLeft.rotation.z, rt.eyeLookY, 18, dt);
    rig.eyeRight.rotation.z = THREE.MathUtils.damp(rig.eyeRight.rotation.z, rt.eyeLookY, 18, dt);
  }

  if (rig.browLeft) {
    rig.browLeft.rotation.x = THREE.MathUtils.damp(rig.browLeft.rotation.x, -browFurrow, 15, dt);
    const baseY = rig.browLeft.userData.baseY ?? (rig.browLeft.userData.baseY = rig.browLeft.position.y);
    rig.browLeft.position.y = THREE.MathUtils.damp(rig.browLeft.position.y, baseY + browLiftY, 15, dt);
  }
  if (rig.browRight) {
    rig.browRight.rotation.x = THREE.MathUtils.damp(rig.browRight.rotation.x, browFurrow, 15, dt);
    const baseY = rig.browRight.userData.baseY ?? (rig.browRight.userData.baseY = rig.browRight.position.y);
    rig.browRight.position.y = THREE.MathUtils.damp(rig.browRight.position.y, baseY + browLiftY, 15, dt);
  }

  if (nextState === 'Attack' || nextState === 'Victory' || nextState === 'Heal') {
    rt.talkTimer = Math.max(rt.talkTimer, 0.45);
  } else {
    rt.talkTimer = Math.max(0, rt.talkTimer - dt);
  }
  if (rig.mouthMesh) {
    const finalMouthY =
      expr || nextState === 'Hurt' || nextState === 'Attack' || nextState === 'Victory' || nextState === 'Exhausted'
        ? mouthScaleY
        : rt.talkTimer > 0
          ? 1.0 + Math.abs(Math.sin(t * 14)) * 1.3
          : mouthScaleY;
    rig.mouthMesh.scale.y = THREE.MathUtils.damp(rig.mouthMesh.scale.y, finalMouthY, 20, dt);
    rig.mouthMesh.scale.z = THREE.MathUtils.damp(rig.mouthMesh.scale.z, mouthScaleZ, 18, dt);
  }

  return nextState;
}

/**
 * Updates a 3D armored tank rig with Stage 5.3 Physics-Driven Suspension & Track Kinematics:
 * - 4-corner terrain plane pitch & roll alignment
 * - Individual 10-wheel torsion-bar bogie terrain sampling & suspension arm articulation
 * - Sub-stepped 2nd-order spring-damper hull suspension (heave, accel squat, brake dive, turn roll, recoil rock)
 * - Exact physical no-slip wheel/sprocket rotation & track UV scrolling (STRICTLY 0 when stationary!)
 * - Independent turret slew, hydro-pneumatic cannon barrel recoil slide, spring whip antenna & progressive damage smoke
 */
export function updateTankAnimation(
  mesh: THREE.Group,
  rig: UnitRigUserData,
  unit: BattleUnit,
  rt: UnitAnimRuntime,
  wx: number,
  wz: number,
  ctx: UnitAnimContext,
): { linearSpeed: number; isMoving: boolean } {
  const frameSchedule = computeFixedSubsteps(ctx.dt, 0.025, 0.125);
  const dt = frameSchedule.frameDeltaTime;
  const rawTargetYaw = facingToRotationY(unit.facing);

  if (!rt.initialized) {
    rt.initialized = true;
    rt.prevX = wx;
    rt.prevZ = wz;
    rt.prevHp = unit.hp;
    rt.visualYaw = rawTargetYaw;
    rt.targetYaw = rawTargetYaw;
  }

  const dx = wx - rt.prevX;
  const dz = wz - rt.prevZ;
  rt.prevX = wx;
  rt.prevZ = wz;

  // Smooth hull heading slew (snap cleanly once within 0.0005 rad so parked tanks stop turning completely!)
  const prevYaw = rt.visualYaw;
  const yawGap = wrapAngle(rawTargetYaw - rt.visualYaw);
  if (Math.abs(yawGap) < 0.0005) {
    rt.visualYaw = rawTargetYaw;
  } else {
    rt.visualYaw = dampAngle(rt.visualYaw, rawTargetYaw, unit.alive ? 11 : 3, dt);
  }
  const deltaYaw = wrapAngle(rt.visualYaw - prevYaw);
  rt.smoothedAngVel = THREE.MathUtils.damp(rt.smoothedAngVel, deltaYaw / dt, 10, dt);
  mesh.rotation.y = rt.visualYaw;

  // Signed forward travel along visual hull heading (+X local = cos(-visualYaw), +Z = sin(-visualYaw))
  const hullAngle = -rt.visualYaw;
  const fwdX = Math.cos(hullAngle);
  const fwdZ = Math.sin(hullAngle);
  const signedDist = dx * fwdX + dz * fwdZ;
  const instSpeed = signedDist / dt;

  const prevSpeed = rt.smoothedSpeed;
  rt.smoothedSpeed = THREE.MathUtils.damp(rt.smoothedSpeed, instSpeed, 11, dt);
  const instAccel = THREE.MathUtils.clamp((rt.smoothedSpeed - prevSpeed) / dt, -28, 28);
  rt.smoothedAccel = THREE.MathUtils.damp(rt.smoothedAccel, instAccel, 9, dt);

  // Hit rock impulse when taking damage
  if (unit.hp < rt.prevHp) {
    const hitMag = Math.min(0.22, 0.09 + ((rt.prevHp - unit.hp) / Math.max(1, unit.maxHp)) * 0.28);
    rt.hitRock = hitMag;
    rt.suspRollVel += (rt.seed > 0.5 ? 1 : -1) * hitMag * 4.5;
    rt.suspPitchVel += hitMag * 2.5;
  }
  rt.prevHp = unit.hp;
  rt.hitRock = THREE.MathUtils.damp(rt.hitRock, 0, 7.5, dt);

  // 4-Corner Terrain Slope Pitch & Roll Sampling (matches actual hull dimensions)
  const s = unit.isBoss ? 1.38 : 1.06;
  const halfLen = 1.75 * s;
  const halfWid = 1.08 * s;
  const leftX = -fwdZ;
  const leftZ = fwdX;

  const centerY = ctx.sampleSurfaceY(wx, wz);
  const yFL = ctx.sampleSurfaceY(wx + fwdX * halfLen + leftX * halfWid, wz + fwdZ * halfLen + leftZ * halfWid);
  const yFR = ctx.sampleSurfaceY(wx + fwdX * halfLen - leftX * halfWid, wz + fwdZ * halfLen - leftZ * halfWid);
  const yRL = ctx.sampleSurfaceY(wx - fwdX * halfLen + leftX * halfWid, wz - fwdZ * halfLen + leftZ * halfWid);
  const yRR = ctx.sampleSurfaceY(wx - fwdX * halfLen - leftX * halfWid, wz - fwdZ * halfLen - leftZ * halfWid);

  const frontAvg = (yFL + yFR) * 0.5;
  const rearAvg = (yRL + yRR) * 0.5;
  const leftAvg = (yFL + yRL) * 0.5;
  const rightAvg = (yFR + yRR) * 0.5;

  const terrainPitch = THREE.MathUtils.clamp(Math.atan2(frontAvg - rearAvg, halfLen * 2), -0.34, 0.34);
  const terrainRoll = THREE.MathUtils.clamp(Math.atan2(rightAvg - leftAvg, halfWid * 2), -0.28, 0.28);

  rt.hullPitch = THREE.MathUtils.damp(rt.hullPitch, terrainPitch, 10, dt);
  rt.hullRoll = THREE.MathUtils.damp(rt.hullRoll, terrainRoll, 10, dt);
  mesh.rotation.z = rt.hullPitch;
  mesh.rotation.x = rt.hullRoll;

  // Exact No-Slip Differential Left & Right Track/Wheel Travel (STRICTLY 0 when stationary!)
  const step = computeTankTrackWheelStep(
    signedDist,
    deltaYaw,
    1.1 * s,
    0.26 * s,
    0.32 * s,
    (3.55 * s) / 5,
  );

  if (step.moved) {
    rt.leftWheelAngle += step.leftRoadWheelDelta;
    rt.rightWheelAngle += step.rightRoadWheelDelta;
    rt.leftSprocketAngle += step.leftSprocketDelta;
    rt.rightSprocketAngle += step.rightSprocketDelta;
    rt.leftTrackU = ((rt.leftTrackU + step.leftTrackUDelta) % 1 + 1) % 1;
    rt.rightTrackU = ((rt.rightTrackU + step.rightTrackUDelta) % 1 + 1) % 1;
  }

  // Individual 10-Wheel Torsion-Bar Bogie Suspension Articulation!
  let leftBogieSum = 0;
  let rightBogieSum = 0;
  let bogieBumpEnergy = 0;
  const sinPitch = Math.sin(rt.hullPitch);
  const sinRoll = Math.sin(rt.hullRoll);

  const updateSideWheels = (
    sideWheels: THREE.Object3D[] | undefined,
    sideArms: THREE.Object3D[] | undefined,
    bogieCache: number[],
    sprocketAngle: number,
    roadAngle: number,
    isLeft: boolean,
  ): number => {
    if (!sideWheels) return 0;
    let avgOffset = 0;
    let roadCount = 0;
    for (let i = 0; i < sideWheels.length; i++) {
      const w = sideWheels[i];
      w.rotation.z = i < 2 ? sprocketAngle : roadAngle;
      if (i >= 2) {
        const roadIdx = i - 2;
        const bx = (w.userData.baseX as number | undefined) ?? w.position.x;
        const by = (w.userData.baseY as number | undefined) ?? w.position.y;
        const bz = (w.userData.baseZ as number | undefined) ?? w.position.z;
        // World coordinates of this individual road wheel
        const wWorldX = wx + fwdX * bx + leftX * bz;
        const wWorldZ = wz + fwdZ * bx + leftZ * bz;
        const wheelGroundY = ctx.sampleSurfaceY(wWorldX, wWorldZ);
        // Expected height of hull plane directly above this bogie
        const planeY = centerY + bx * sinPitch - bz * sinRoll;
        const rawOffset = THREE.MathUtils.clamp(wheelGroundY - planeY, -0.14 * s, 0.16 * s);
        const prevOff = bogieCache[roadIdx] ?? 0;
        const nextOff = THREE.MathUtils.damp(prevOff, rawOffset, 22, dt);
        bogieCache[roadIdx] = nextOff;
        w.position.y = by + nextOff;
        avgOffset += nextOff;
        roadCount += 1;
        bogieBumpEnergy += Math.abs(nextOff - prevOff);

        // Articulate visible torsion-bar swing arm matching road wheel travel
        const arm = sideArms?.[roadIdx];
        if (arm) {
          const baseRot = (arm.userData.baseRotZ as number | undefined) ?? 0.38;
          arm.rotation.z = baseRot - nextOff * (2.6 / s);
        }
      }
    }
    return roadCount > 0 ? avgOffset / roadCount : 0;
  };

  if (rig.leftWheels && rig.rightWheels) {
    leftBogieSum = updateSideWheels(
      rig.leftWheels,
      rig.leftSuspensionArms,
      rt.leftBogieOffsets,
      rt.leftSprocketAngle,
      rt.leftWheelAngle,
      true,
    );
    rightBogieSum = updateSideWheels(
      rig.rightWheels,
      rig.rightSuspensionArms,
      rt.rightBogieOffsets,
      rt.rightSprocketAngle,
      rt.rightWheelAngle,
      false,
    );
  } else if (rig.wheels) {
    const avgAngle = (rt.leftWheelAngle + rt.rightWheelAngle) * 0.5;
    for (let i = 0; i < rig.wheels.length; i++) {
      rig.wheels[i].rotation.z = avgAngle;
    }
  }

  // Subtle vertical track flex following mean bogie suspension displacement
  if (rig.leftTrackMesh) {
    const baseY = (rig.leftTrackMesh.userData.baseY as number | undefined) ?? rig.leftTrackMesh.position.y;
    rig.leftTrackMesh.position.y = baseY + leftBogieSum * 0.35;
  }
  if (rig.rightTrackMesh) {
    const baseY = (rig.rightTrackMesh.userData.baseY as number | undefined) ?? rig.rightTrackMesh.position.y;
    rig.rightTrackMesh.position.y = baseY + rightBogieSum * 0.35;
  }

  if (rig.leftTrackTex) rig.leftTrackTex.offset.x = rt.leftTrackU;
  if (rig.rightTrackTex) rig.rightTrackTex.offset.x = rt.rightTrackU;

  // Sub-stepped 2nd-Order Spring-Damper Hull Suspension (heave, pitch, roll — FPS-independent!)
  const isMoving = step.moved;
  const speedMag = Math.abs(rt.smoothedSpeed);
  const bogieMeanY = (leftBogieSum + rightBogieSum) * 0.5;
  const recoilWave = unit.recoilTimer > 0 ? Math.sin((unit.recoilTimer / 0.22) * Math.PI) : 0;

  const targetHeave = unit.alive
    ? bogieMeanY * 0.45 +
      Math.sin(ctx.elapsed * (isMoving ? 32 : 17) + rt.seed * 12) * (isMoving ? 0.018 : 0.006) -
      Math.min(0.06, bogieBumpEnergy * 0.2)
    : -0.09;
  const targetSuspPitch =
    THREE.MathUtils.clamp(-rt.smoothedAccel * 0.011, -0.08, 0.08) + recoilWave * 0.095;
  const targetSuspRoll =
    THREE.MathUtils.clamp(rt.smoothedAngVel * 0.048, -0.085, 0.085) +
    THREE.MathUtils.clamp((rightBogieSum - leftBogieSum) * 0.28, -0.06, 0.06);

  [rt.suspHeave, rt.suspHeaveVel] = integrateSpring(
    rt.suspHeave,
    rt.suspHeaveVel,
    targetHeave,
    68,
    10.5,
    dt,
    -0.16 * s,
    0.16 * s,
  );
  [rt.suspPitch, rt.suspPitchVel] = integrateSpring(
    rt.suspPitch,
    rt.suspPitchVel,
    targetSuspPitch,
    56,
    9.2,
    dt,
    -0.16,
    0.16,
  );
  [rt.suspRoll, rt.suspRollVel] = integrateSpring(
    rt.suspRoll,
    rt.suspRollVel,
    targetSuspRoll,
    52,
    8.8,
    dt,
    -0.16,
    0.16,
  );

  if (rig.chassisGroup) {
    const hitSway = rt.hitRock * Math.sin(ctx.elapsed * 26);
    rig.chassisGroup.position.y = rt.suspHeave;
    rig.chassisGroup.rotation.z = rt.suspPitch + hitSway * 0.5;
    rig.chassisGroup.rotation.x = rt.suspRoll + hitSway;
  }

  // Spring-damped radio whip antenna & fluttering pennant
  if (rig.antennaGroup) {
    const targetAntPitch = THREE.MathUtils.clamp(
      rt.smoothedSpeed * 0.055 + rt.smoothedAccel * 0.045 + recoilWave * 0.28,
      -0.45,
      0.55,
    );
    const targetAntRoll = THREE.MathUtils.clamp(-rt.smoothedAngVel * 0.14, -0.42, 0.42);
    [rt.antennaPitch, rt.antennaPitchVel] = integrateSpring(
      rt.antennaPitch,
      rt.antennaPitchVel,
      targetAntPitch,
      46,
      5.2,
      dt,
      -0.62,
      0.62,
    );
    [rt.antennaRoll, rt.antennaRollVel] = integrateSpring(
      rt.antennaRoll,
      rt.antennaRollVel,
      targetAntRoll,
      42,
      5.0,
      dt,
      -0.55,
      0.55,
    );
    rig.antennaGroup.rotation.z = rt.antennaPitch + Math.sin(ctx.elapsed * 4.2 + rt.seed * 8) * 0.025;
    rig.antennaGroup.rotation.x = rt.antennaRoll;
    if (rig.tankFlagMesh) {
      rig.tankFlagMesh.rotation.y = Math.sin(ctx.elapsed * (4.5 + speedMag * 1.4)) * (0.18 + Math.min(0.28, speedMag * 0.08));
    }
  }

  // Independent Turret Slew & Hydro-Pneumatic Cannon Barrel Recoil Slide
  if (rig.turretGroup) {
    let desiredLocalTurret = 0;
    if (ctx.aimWorldTarget && unit.alive) {
      const targetWorldYaw = -Math.atan2(ctx.aimWorldTarget.z - wz, ctx.aimWorldTarget.x - wx);
      desiredLocalTurret = wrapAngle(targetWorldYaw - rt.visualYaw);
    } else if (unit.alive && !isMoving) {
      desiredLocalTurret = Math.sin(ctx.elapsed * 0.55 + rt.seed * 10) * 0.09;
    }
    rt.turretLocalYaw = dampAngle(rt.turretLocalYaw, desiredLocalTurret, ctx.aimWorldTarget ? 7.5 : 3.5, dt);
    rig.turretGroup.rotation.y = rt.turretLocalYaw;

    const recoilKick = unit.recoilTimer > 0 ? Math.min(1, unit.recoilTimer / 0.2) * 0.44 * s : 0;
    if (rig.cannonBarrelGroup) {
      rig.cannonBarrelGroup.position.x = THREE.MathUtils.damp(
        rig.cannonBarrelGroup.position.x,
        -recoilKick,
        24,
        dt,
      );
      rig.turretGroup.position.x = THREE.MathUtils.damp(
        rig.turretGroup.position.x,
        0.14 * s - recoilKick * 0.12,
        20,
        dt,
      );
    } else {
      rig.turretGroup.position.x = THREE.MathUtils.damp(
        rig.turretGroup.position.x,
        -0.08 * s - recoilKick,
        20,
        dt,
      );
    }
  }

  // Progressive Damage Smoke Puffs when HP < 55% or Destroyed
  if (rig.damageSmokeGroup) {
    const hpRatio = unit.hp / Math.max(1, unit.maxHp);
    const shouldSmoke = !unit.alive || hpRatio < 0.55;
    rig.damageSmokeGroup.visible = shouldSmoke;
    if (shouldSmoke) {
      const severity = !unit.alive ? 1.0 : THREE.MathUtils.clamp((0.55 - hpRatio) / 0.55, 0.25, 0.95);
      rt.smokePhase += dt * (1.2 + severity * 1.1);
      const children = rig.damageSmokeGroup.children;
      for (let i = 0; i < children.length; i++) {
        const puff = children[i] as THREE.Mesh;
        const p = (rt.smokePhase + i / Math.max(1, children.length)) % 1;
        puff.position.set(
          -0.25 * p + Math.sin(rt.smokePhase * 2.1 + i) * 0.16,
          0.2 + p * (1.8 + severity * 1.4),
          Math.cos(rt.smokePhase * 1.7 + i * 2) * 0.18,
        );
        const sc = (0.45 + p * 1.35) * (0.65 + severity * 0.55);
        puff.scale.setScalar(sc);
        const mat = puff.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(p * Math.PI) * (0.28 + severity * 0.42);
      }
    }
  }

  return { linearSpeed: speedMag / BATTLE_SCALE, isMoving };
}

/**
 * Lightweight showcase idle animation for TitleDiorama3D & HubDiorama3D
 * (breathing, head scan, scarf breeze, turret sweep, subtle engine idle — ZERO wheel spin!).
 */
export function animateShowcaseUnit(
  mesh: THREE.Group,
  elapsed: number,
  seed: number,
  unitClass: UnitClass = 'commander',
): void {
  const rig = mesh.userData as UnitRigUserData | undefined;
  if (!rig) return;
  const t = elapsed + seed * 11.7;

  if (rig.isTank) {
    if (rig.chassisGroup) {
      rig.chassisGroup.position.y = Math.sin(t * 16) * 0.008;
      rig.chassisGroup.rotation.z = Math.sin(t * 0.8) * 0.008;
    }
    if (rig.turretGroup) {
      rig.turretGroup.rotation.y = Math.sin(t * 0.42) * 0.18;
    }
    if (rig.antennaGroup) {
      rig.antennaGroup.rotation.z = Math.sin(t * 2.8) * 0.04;
      if (rig.tankFlagMesh) {
        rig.tankFlagMesh.rotation.y = Math.sin(t * 4.5) * 0.22;
      }
    }
    if (rig.radiatorMesh) {
      const mat = rig.radiatorMesh.material as THREE.MeshStandardMaterial;
      if (mat && 'emissiveIntensity' in mat) {
        mat.emissiveIntensity = 1.25 + Math.sin(t * 2.8) * 0.35;
      }
    }
    return;
  }

  const posture = CLASS_POSTURES[unitClass] ?? CLASS_POSTURES.commander;
  const breath = Math.sin(t * posture.breathRate) * posture.breathDepth;
  if (rig.bodyGroup) {
    rig.bodyGroup.position.z = Math.sin(t * 0.72) * 0.022;
  }
  if (rig.upperBody) {
    rig.upperBody.position.y = SOLDIER_LEG_METRICS.hipHeight + breath;
    rig.upperBody.rotation.z = -posture.torsoForward;
    rig.upperBody.rotation.x = Math.sin(t * 0.85) * 0.018;
  }
  if (rig.headGroup) {
    rig.headGroup.rotation.y = Math.sin(t * 0.65) * 0.22;
    rig.headGroup.rotation.z = Math.sin(t * 0.45) * 0.04;
  }
  if (rig.rightArm) {
    rig.rightArm.rotation.z = posture.armRaise + Math.sin(t * 1.4) * 0.025;
  }
  if (rig.leftArm) {
    rig.leftArm.rotation.z = posture.armRaise * 0.6 - Math.sin(t * 1.4) * 0.02;
  }
  if (rig.scarfTail) {
    rig.scarfTail.rotation.z = 0.16 + Math.sin(t * 3.0) * 0.12;
    if (rig.scarfTailSecondary) {
      rig.scarfTailSecondary.rotation.z = 0.12 + Math.sin(t * 3.3 - 1.0) * 0.16;
    }
  }
  if (rig.coatTailGroup) {
    rig.coatTailGroup.rotation.z = 0.05 + Math.sin(t * 2.2) * 0.04;
  }
  if (rig.hairSwingGroups) {
    for (let i = 0; i < rig.hairSwingGroups.length; i++) {
      const damp = i === 0 ? 1.0 : 0.45;
      rig.hairSwingGroups[i].rotation.z = (0.05 + Math.sin(t * 2.6 + i * 1.2) * 0.055) * damp;
    }
  }
  // Natural showcase blinking & gentle eye glance
  const blinkPhase = (t + seed * 3.7) % 3.9;
  const blinkScale = blinkPhase < 0.14 ? Math.sin((blinkPhase / 0.14) * Math.PI) : 0.06;
  if (rig.eyelidLeft) rig.eyelidLeft.scale.y = blinkScale;
  if (rig.eyelidRight) rig.eyelidRight.scale.y = blinkScale;
  if (rig.lowerLidLeft) rig.lowerLidLeft.scale.y = 0.04 + (blinkScale - 0.06) * 0.2;
  if (rig.lowerLidRight) rig.lowerLidRight.scale.y = 0.04 + (blinkScale - 0.06) * 0.2;
  if (rig.eyeLeft && rig.eyeRight) {
    const look = Math.sin(t * 0.72) * 0.08;
    rig.eyeLeft.rotation.y = look;
    rig.eyeRight.rotation.y = look;
  }
}
