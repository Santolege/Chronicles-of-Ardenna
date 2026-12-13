import * as THREE from 'three';
import type { BattleUnit, UnitClass } from '../types';
import type { UnitRigUserData } from './models';
import { BATTLE_SCALE, facingToRotationY } from './webgl';

/**
 * Complete 21-state procedural character animation state machine.
 */
export type CharacterAnimState =
  | 'Idle'
  | 'IdleVariation'
  | 'Walk'
  | 'Run'
  | 'StartMoving'
  | 'StopMoving'
  | 'TurnLeft'
  | 'TurnRight'
  | 'Crouch'
  | 'TakeCover'
  | 'LeaveCover'
  | 'Aim'
  | 'Attack'
  | 'Reload'
  | 'HitReaction'
  | 'Injured'
  | 'Heal'
  | 'Climb'
  | 'Victory'
  | 'Defeat'
  | 'KnockedOut';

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
  const safeY = Math.min(-0.14, targetDeltaYFromHip);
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
  const ankleZ = Math.max(-0.62, Math.min(0.62, footSlopePitch - shinGlobal));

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

  // Differential track travel: +deltaYaw turns counter-clockwise (+Y), so right track moves forward more on left turn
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

export interface UnitAnimRuntime {
  initialized: boolean;
  prevX: number;
  prevZ: number;
  prevElevation: number;
  prevHp: number;
  prevSecondaryAmmo: number;
  prevInCover: boolean;
  prevStance: BattleUnit['stance'];
  visualYaw: number;
  targetYaw: number;
  turretLocalYaw: number;
  smoothedSpeed: number;
  prevSpeed: number;
  smoothedAccel: number;
  smoothedAngVel: number;
  stridePhase: number;
  // Stance-foot world locking state (prevents foot sliding during ground contact)
  leftFootPlanted: boolean;
  rightFootPlanted: boolean;
  leftFootLockX: number;
  leftFootLockZ: number;
  rightFootLockX: number;
  rightFootLockZ: number;
  smoothedPelvisOffset: number;
  // Tank differential wheel/sprocket/track accumulators
  leftWheelAngle: number;
  rightWheelAngle: number;
  leftSprocketAngle: number;
  rightSprocketAngle: number;
  leftTrackU: number;
  rightTrackU: number;
  hullPitch: number;
  hullRoll: number;
  hitRock: number;
  state: CharacterAnimState;
  stateTimer: number;
  idleVarCooldown: number;
  idleVarActive: number;
  startMoveTimer: number;
  stopMoveTimer: number;
  coverTransTimer: number;
  coverTransType: 'none' | 'take' | 'leave';
  reloadTimer: number;
  healTimer: number;
  climbTimer: number;
  blinkTimer: number;
  blinkDuration: number;
  saccadeTimer: number;
  eyeLookY: number;
  eyeLookZ: number;
  talkTimer: number;
  seed: number;
  smokePhase: number;
}

export interface UnitAnimContext {
  dt: number;
  elapsed: number;
  isSelected: boolean;
  isTargetMode: boolean;
  battleOutcome: 'ongoing' | 'victory' | 'defeat';
  sampleSurfaceY: (wx: number, wz: number) => number;
  aimWorldTarget?: { x: number; z: number } | null;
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
    visualYaw: 0,
    targetYaw: 0,
    turretLocalYaw: 0,
    smoothedSpeed: 0,
    prevSpeed: 0,
    smoothedAccel: 0,
    smoothedAngVel: 0,
    stridePhase: seed * Math.PI * 2,
    leftFootPlanted: false,
    rightFootPlanted: false,
    leftFootLockX: 0,
    leftFootLockZ: 0,
    rightFootLockX: 0,
    rightFootLockZ: 0,
    smoothedPelvisOffset: 0,
    leftWheelAngle: 0,
    rightWheelAngle: 0,
    leftSprocketAngle: 0,
    rightSprocketAngle: 0,
    leftTrackU: 0,
    rightTrackU: 0,
    hullPitch: 0,
    hullRoll: 0,
    hitRock: 0,
    state: 'Idle',
    stateTimer: 0,
    idleVarCooldown: 3.5 + seed * 5.0,
    idleVarActive: 0,
    startMoveTimer: 0,
    stopMoveTimer: 0,
    coverTransTimer: 0,
    coverTransType: 'none',
    reloadTimer: 0,
    healTimer: 0,
    climbTimer: 0,
    blinkTimer: 2.2 + seed * 3.1,
    blinkDuration: 0,
    saccadeTimer: 1.4 + seed * 2.3,
    eyeLookY: 0,
    eyeLookZ: 0,
    talkTimer: 0,
    seed,
    smokePhase: seed * 6.28,
  };
}

interface ClassPosture {
  torsoForward: number;
  stanceWidth: number;
  armRaise: number;
  breathRate: number;
  runStrideLen: number;
  stepHalfLen: number;
  swingLift: number;
  bobAmp: number;
  crouchDepth: number;
}

/**
 * Distinct per-class biomechanical gait & posture profiles:
 * - scout: brisk, agile long stride with energetic foot lift
 * - lancer: heavy armored cadence, shorter grounded stride, deeper stance compression
 * - sniper: composed low-bob stealth stride with steady weapon poise
 * - commander: authoritative upright march with crisp stride balance
 * - engineer: nimble quick-step cadence with pack-balanced forward lean
 */
export const CLASS_POSTURES: Record<UnitClass, ClassPosture> = {
  commander: {
    torsoForward: 0.025,
    stanceWidth: 0.0,
    armRaise: 0.045,
    breathRate: 2.0,
    runStrideLen: 1.46,
    stepHalfLen: 0.29,
    swingLift: 0.14,
    bobAmp: 0.055,
    crouchDepth: 0.24,
  },
  scout: {
    torsoForward: 0.11,
    stanceWidth: 0.015,
    armRaise: -0.02,
    breathRate: 2.45,
    runStrideLen: 1.62,
    stepHalfLen: 0.34,
    swingLift: 0.18,
    bobAmp: 0.075,
    crouchDepth: 0.26,
  },
  lancer: {
    torsoForward: 0.06,
    stanceWidth: 0.045,
    armRaise: 0.09,
    breathRate: 1.55,
    runStrideLen: 1.24,
    stepHalfLen: 0.24,
    swingLift: 0.11,
    bobAmp: 0.045,
    crouchDepth: 0.22,
  },
  sniper: {
    torsoForward: 0.05,
    stanceWidth: 0.01,
    armRaise: 0.06,
    breathRate: 1.45,
    runStrideLen: 1.44,
    stepHalfLen: 0.28,
    swingLift: 0.12,
    bobAmp: 0.036,
    crouchDepth: 0.28,
  },
  engineer: {
    torsoForward: 0.09,
    stanceWidth: 0.02,
    armRaise: 0.02,
    breathRate: 2.15,
    runStrideLen: 1.34,
    stepHalfLen: 0.27,
    swingLift: 0.145,
    bobAmp: 0.06,
    crouchDepth: 0.25,
  },
  tank: {
    torsoForward: 0,
    stanceWidth: 0,
    armRaise: 0,
    breathRate: 1.0,
    runStrideLen: 1.0,
    stepHalfLen: 0,
    swingLift: 0,
    bobAmp: 0,
    crouchDepth: 0,
  },
};

/**
 * Updates a 3D soldier rig with:
 * - Full 21-state procedural FSM with smooth damped transitions
 * - Independent left/right foot terrain height sampling via ctx.sampleSurfaceY
 * - Analytical 2-bone leg IK (hip + knee + slope-matched ankle)
 * - World-space stance foot locking (zero foot sliding during contact)
 * - Automatic pelvis lowering on uneven terrain/slopes (zero floating downhill foot)
 * - Uphill, downhill, and stair/ladder climb gaits
 * - Class-differentiated strides and postures
 * Allocates ZERO heap objects in the hot path except tiny returned IK structs.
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
  const dt = Math.min(0.05, Math.max(0.001, ctx.dt));
  const rawTargetYaw = facingToRotationY(unit.facing);

  if (!rt.initialized) {
    rt.initialized = true;
    rt.prevX = wx;
    rt.prevZ = wz;
    rt.prevElevation = unit.elevation;
    rt.prevHp = unit.hp;
    rt.prevSecondaryAmmo = unit.secondaryAmmo;
    rt.prevInCover = unit.inCover;
    rt.prevStance = unit.stance;
    rt.visualYaw = rawTargetYaw;
    rt.targetYaw = rawTargetYaw;
    rt.leftFootLockX = wx;
    rt.leftFootLockZ = wz;
    rt.rightFootLockX = wx;
    rt.rightFootLockZ = wz;
  }

  // Frame-rate independent displacement, velocity & angular slew
  const dx = wx - rt.prevX;
  const dz = wz - rt.prevZ;
  const frameDist = Math.hypot(dx, dz);
  const instSpeed = frameDist / dt;
  rt.prevX = wx;
  rt.prevZ = wz;

  const prevSmoothed = rt.smoothedSpeed;
  rt.smoothedSpeed = THREE.MathUtils.damp(rt.smoothedSpeed, instSpeed, 14, dt);
  rt.smoothedAccel = THREE.MathUtils.damp(
    rt.smoothedAccel,
    (rt.smoothedSpeed - prevSmoothed) / dt,
    10,
    dt,
  );

  // Smooth yaw slew (zero sudden visual snapping)
  const yawDiff = wrapAngle(rawTargetYaw - rt.visualYaw);
  const turnSpeed = unit.alive ? (rt.smoothedSpeed > 0.35 ? 14 : 10) : 4;
  rt.visualYaw = dampAngle(rt.visualYaw, rawTargetYaw, turnSpeed, dt);
  rt.smoothedAngVel = THREE.MathUtils.damp(rt.smoothedAngVel, yawDiff / Math.max(0.05, dt), 12, dt);
  mesh.rotation.y = rt.visualYaw;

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
  if (unit.inCover !== rt.prevInCover) {
    rt.coverTransTimer = 0.24;
    rt.coverTransType = unit.inCover ? 'take' : 'leave';
  }
  if (prevSmoothed < 0.25 && rt.smoothedSpeed >= 0.45) {
    rt.startMoveTimer = 0.18;
  } else if (prevSmoothed >= 0.55 && rt.smoothedSpeed < 0.22) {
    rt.stopMoveTimer = 0.2;
  }
  if (unit.recoilTimer > 0.08 && rt.reloadTimer <= 0) {
    rt.reloadTimer = 0.36;
  }

  rt.prevHp = unit.hp;
  rt.prevSecondaryAmmo = unit.secondaryAmmo;
  rt.prevElevation = unit.elevation;
  rt.prevInCover = unit.inCover;
  rt.prevStance = unit.stance;

  rt.healTimer = Math.max(0, rt.healTimer - dt);
  rt.reloadTimer = Math.max(0, rt.reloadTimer - dt);
  rt.climbTimer = Math.max(0, rt.climbTimer - dt);
  rt.coverTransTimer = Math.max(0, rt.coverTransTimer - dt);
  rt.startMoveTimer = Math.max(0, rt.startMoveTimer - dt);
  rt.stopMoveTimer = Math.max(0, rt.stopMoveTimer - dt);

  // Idle micro-variation scheduler (head scan / weight shift every 4.5–9s)
  if (rt.smoothedSpeed < 0.15 && unit.alive && ctx.battleOutcome === 'ongoing') {
    rt.idleVarCooldown -= dt;
    if (rt.idleVarCooldown <= 0 && rt.idleVarActive <= 0) {
      rt.idleVarActive = 1.65;
      rt.idleVarCooldown = 4.5 + rt.seed * 4.5;
    }
  } else {
    rt.idleVarActive = 0;
  }
  if (rt.idleVarActive > 0) rt.idleVarActive = Math.max(0, rt.idleVarActive - dt);

  const isInjured = unit.alive && (unit.hp / Math.max(1, unit.maxHp) < 0.38 || unit.bleeding);
  const posture = CLASS_POSTURES[unit.unitClass] ?? CLASS_POSTURES.scout;

  // Determine active FSM state (priority order across all 21 states)
  let nextState: CharacterAnimState = 'Idle';
  if (!unit.alive) {
    nextState = 'KnockedOut';
  } else if (ctx.battleOutcome === 'victory' && unit.faction === 'ardenna') {
    nextState = 'Victory';
  } else if (ctx.battleOutcome === 'defeat' && unit.faction === 'ardenna') {
    nextState = 'Defeat';
  } else if (unit.hitFlashTimer > 0.02) {
    nextState = 'HitReaction';
  } else if (unit.recoilTimer > 0.02) {
    nextState = 'Attack';
  } else if (rt.healTimer > 0.02) {
    nextState = 'Heal';
  } else if (rt.climbTimer > 0.02) {
    nextState = 'Climb';
  } else if (rt.reloadTimer > 0.02 && rt.smoothedSpeed < 0.25) {
    nextState = 'Reload';
  } else if (rt.smoothedSpeed > 2.6) {
    nextState = 'Run';
  } else if (rt.startMoveTimer > 0.01 && rt.smoothedSpeed > 0.25) {
    nextState = 'StartMoving';
  } else if (rt.smoothedSpeed > 0.28) {
    nextState = 'Walk';
  } else if (rt.stopMoveTimer > 0.01) {
    nextState = 'StopMoving';
  } else if (Math.abs(yawDiff) > 0.14) {
    nextState = yawDiff > 0 ? 'TurnLeft' : 'TurnRight';
  } else if (rt.coverTransTimer > 0.01) {
    nextState = rt.coverTransType === 'take' ? 'TakeCover' : 'LeaveCover';
  } else if (ctx.isSelected && ctx.isTargetMode) {
    nextState = 'Aim';
  } else if (unit.stance === 'crouching' || unit.stance === 'prone' || unit.inCover) {
    nextState = 'Crouch';
  } else if (isInjured) {
    nextState = 'Injured';
  } else if (rt.idleVarActive > 0) {
    nextState = 'IdleVariation';
  } else {
    nextState = 'Idle';
  }

  if (nextState !== rt.state) {
    rt.state = nextState;
    rt.stateTimer = 0;
  } else {
    rt.stateTimer += dt;
  }

  // Forward (+X local) and Left (+Z local) world basis vectors aligned with visualYaw
  // Note: facingToRotationY(facing) = -facing, so local +X maps to (cos(-yaw), sin(-yaw))
  const fwdAngle = -rt.visualYaw;
  const fwdX = Math.cos(fwdAngle);
  const fwdZ = Math.sin(fwdAngle);
  const leftX = -fwdZ;
  const leftZ = fwdX;

  // Sample ground height at center, ahead, behind for slope & grade classification
  const centerGroundY = ctx.sampleSurfaceY(wx, wz);
  const probeStep = 0.55;
  const yFront = ctx.sampleSurfaceY(wx + fwdX * probeStep, wz + fwdZ * probeStep);
  const yBack = ctx.sampleSurfaceY(wx - fwdX * probeStep, wz - fwdZ * probeStep);
  const slopePitch = THREE.MathUtils.clamp(Math.atan2(yFront - yBack, probeStep * 2), -0.42, 0.42);
  const isUphill = slopePitch > 0.06;
  const isDownhill = slopePitch < -0.06;

  // Distance-driven stride phase (slightly shorter stride uphill for realistic cadence!)
  const slopeStrideFactor = isUphill ? 0.86 : isDownhill ? 0.92 : 1.0;
  if (frameDist > 0.0004 && unit.alive) {
    rt.stridePhase += (frameDist / (posture.runStrideLen * slopeStrideFactor)) * Math.PI * 2;
  }

  const t = ctx.elapsed + rt.seed * 17.3;
  const breath = Math.sin(t * posture.breathRate) * 0.022;
  const moveIntensity = THREE.MathUtils.clamp(rt.smoothedSpeed / 3.8, 0, 1);

  const isMoving =
    nextState === 'Walk' ||
    nextState === 'Run' ||
    nextState === 'StartMoving' ||
    nextState === 'StopMoving';

  // Default pose targets
  let bodyY = 0;
  let bodyRotZ = 0;
  let bodyRotX = 0;
  let upperPitchZ = -posture.torsoForward - slopePitch * (isUphill ? 0.65 : isDownhill ? 0.45 : 0.35);
  let upperYawY = 0;
  let upperRollX = 0;
  let upperY = SOLDIER_LEG_METRICS.hipHeight + breath;
  let headYaw = 0;
  let headPitchZ = 0;
  let lLegZ = 0;
  let rLegZ = 0;
  let lKneeZ = 0;
  let rKneeZ = 0;
  let lAnkleZ = 0;
  let rAnkleZ = 0;
  let lArmZ = 0;
  let rArmZ = 0;
  let lArmY = 0;
  let rArmY = 0;
  let lElbowZ = 0;
  let rElbowZ = 0;
  let weaponOffsetX = 0;
  let weaponPitchZ = 0;

  // Whether procedural 2-bone leg IK + independent L/R foot height sampling should drive the legs
  const useLegIK =
    nextState !== 'KnockedOut' && !(unit.stance === 'prone' && rt.smoothedSpeed < 0.25);

  if (!useLegIK) {
    rt.leftFootPlanted = false;
    rt.rightFootPlanted = false;
    if (nextState === 'KnockedOut') {
      bodyY = 0.24;
      bodyRotZ = -Math.PI / 2;
      bodyRotX = 0.14;
      lLegZ = 0.18;
      rLegZ = -0.22;
      lKneeZ = -0.22;
      rKneeZ = -0.18;
      lAnkleZ = -0.2;
      rAnkleZ = -0.2;
      lArmZ = 0.35;
      rArmZ = -0.4;
    } else {
      // Prone firing stance
      bodyY = 0.22;
      bodyRotZ = -Math.PI / 2 + 0.14;
      headPitchZ = 0.52;
      lLegZ = -0.06;
      rLegZ = 0.06;
      lKneeZ = -0.12;
      rKneeZ = -0.12;
      lArmZ = 0.32;
      rArmZ = 0.32;
    }
  } else {
    // Desired local sagittal foot X & lift Y for Left and Right legs before terrain IK
    const hipW = SOLDIER_LEG_METRICS.hipHalfWidthZ + posture.stanceWidth;
    let lFootLocalX = 0.02;
    let rFootLocalX = -0.02;
    let lFootLiftY = 0;
    let rFootLiftY = 0;
    let lAnkleBias = 0;
    let rAnkleBias = 0;
    let crouchOffset = 0;

    if (isMoving) {
      const strideScale =
        nextState === 'Run'
          ? 1.18
          : nextState === 'StartMoving'
            ? 0.72
            : nextState === 'StopMoving'
              ? 0.55
              : 0.92;
      const halfStep = posture.stepHalfLen * strideScale * slopeStrideFactor * Math.max(0.32, moveIntensity);
      const liftPeak =
        (posture.swingLift + (isUphill ? Math.abs(slopePitch) * 0.36 : 0)) *
        (nextState === 'Run' ? 1.25 : 0.95) *
        Math.max(0.3, moveIntensity);

      // Left leg phase = stridePhase, Right leg phase = stridePhase + PI
      // sin(phi) sweeps forward/back; cos(phi) > 0 => swing phase (foot lifted), cos(phi) <= 0 => stance phase (foot planted)
      const phiL = rt.stridePhase;
      const phiR = rt.stridePhase + Math.PI;
      const swingSinL = Math.sin(phiL);
      const swingCosL = Math.cos(phiL);
      const swingSinR = Math.sin(phiR);
      const swingCosR = Math.cos(phiR);

      // Left Foot: World-space stance lock when planted, parabolic lift when swinging
      if (swingCosL <= 0) {
        if (!rt.leftFootPlanted) {
          rt.leftFootPlanted = true;
          rt.leftFootLockX = wx + fwdX * (swingSinL * halfStep) + leftX * hipW;
          rt.leftFootLockZ = wz + fwdZ * (swingSinL * halfStep) + leftZ * hipW;
        }
        const relL = (rt.leftFootLockX - wx) * fwdX + (rt.leftFootLockZ - wz) * fwdZ;
        lFootLocalX = THREE.MathUtils.clamp(relL, -halfStep * 1.15, halfStep * 1.15);
        lFootLiftY = 0;
        // Subtle toe-off plantarflexion at end of stance
        lAnkleBias = swingSinL < -0.5 ? (swingSinL + 0.5) * 0.25 : 0;
      } else {
        rt.leftFootPlanted = false;
        lFootLocalX = swingSinL * halfStep;
        lFootLiftY = Math.pow(swingCosL, 0.85) * liftPeak;
        // Dorsiflex toe slightly on swing & heel-strike (especially downhill!)
        lAnkleBias = 0.14 * swingCosL + (isDownhill ? 0.1 : 0);
      }

      // Right Foot: World-space stance lock when planted, parabolic lift when swinging
      if (swingCosR <= 0) {
        if (!rt.rightFootPlanted) {
          rt.rightFootPlanted = true;
          rt.rightFootLockX = wx + fwdX * (swingSinR * halfStep) - leftX * hipW;
          rt.rightFootLockZ = wz + fwdZ * (swingSinR * halfStep) - leftZ * hipW;
        }
        const relR = (rt.rightFootLockX - wx) * fwdX + (rt.rightFootLockZ - wz) * fwdZ;
        rFootLocalX = THREE.MathUtils.clamp(relR, -halfStep * 1.15, halfStep * 1.15);
        rFootLiftY = 0;
        rAnkleBias = swingSinR < -0.5 ? (swingSinR + 0.5) * 0.25 : 0;
      } else {
        rt.rightFootPlanted = false;
        rFootLocalX = swingSinR * halfStep;
        rFootLiftY = Math.pow(swingCosR, 0.85) * liftPeak;
        rAnkleBias = 0.14 * swingCosR + (isDownhill ? 0.1 : 0);
      }

      // Dynamic double-frequency pelvis bob (lowest at mid-stride, highest at passing phase)
      const doubleBob = Math.abs(Math.cos(rt.stridePhase)) * posture.bobAmp * Math.max(0.25, moveIntensity);
      bodyY = doubleBob - (isDownhill ? 0.04 : 0) - (nextState === 'Run' ? 0.035 : 0.015);
      upperPitchZ -= (nextState === 'Run' ? 0.16 : 0.08) * moveIntensity;
      upperYawY = -swingSinL * (unit.unitClass === 'lancer' ? 0.14 : 0.22) * moveIntensity;
      upperRollX = swingSinL * (unit.unitClass === 'lancer' ? 0.06 : 0.04) * moveIntensity;
      lArmZ = -swingSinL * (unit.unitClass === 'lancer' ? 0.2 : 0.34) * moveIntensity;
      rArmZ = swingSinL * (unit.unitClass === 'lancer' ? 0.16 : 0.26) * moveIntensity;
      lElbowZ = 0.18;
      rElbowZ = 0.2;
      if (nextState === 'StopMoving') {
        upperPitchZ += 0.08;
        crouchOffset = -0.05;
      }
    } else {
      rt.leftFootPlanted = false;
      rt.rightFootPlanted = false;

      if (nextState === 'TurnLeft' || nextState === 'TurnRight') {
        const dir = nextState === 'TurnLeft' ? 1 : -1;
        const pStep = Math.sin(t * 10.5);
        lFootLocalX = pStep * 0.1 * dir;
        rFootLocalX = -pStep * 0.1 * dir;
        lFootLiftY = Math.max(0, Math.cos(t * 10.5)) * 0.06;
        rFootLiftY = Math.max(0, -Math.cos(t * 10.5)) * 0.06;
        upperYawY = dir * 0.22;
        headYaw = dir * 0.28;
      } else if (nextState === 'Crouch' || nextState === 'TakeCover') {
        crouchOffset = -posture.crouchDepth;
        lFootLocalX = 0.16;
        rFootLocalX = -0.15;
        upperPitchZ = -0.18;
        headPitchZ = 0.12;
        lArmZ = 0.08;
        rArmZ = 0.08;
      } else if (nextState === 'LeaveCover') {
        crouchOffset = -posture.crouchDepth * 0.35;
        lFootLocalX = 0.09;
        rFootLocalX = -0.08;
        upperPitchZ = -0.08;
      } else if (nextState === 'Aim') {
        crouchOffset = -0.06;
        lFootLocalX = 0.14;
        rFootLocalX = -0.14;
        upperYawY = 0.22;
        upperPitchZ = -0.07;
        headYaw = -0.16;
        headPitchZ = -0.05;
        rArmZ = 0.18 + posture.armRaise;
        lArmZ = 0.22 + posture.armRaise;
        lElbowZ = 0.28;
        rElbowZ = 0.22;
        weaponOffsetX = 0.08;
      } else if (nextState === 'Attack') {
        const kick = Math.min(1, unit.recoilTimer / 0.18);
        crouchOffset = -0.07;
        lFootLocalX = 0.15;
        rFootLocalX = -0.16;
        upperYawY = 0.2;
        upperPitchZ = 0.12 * kick - 0.05;
        rArmZ = 0.28 * kick + 0.12;
        lArmZ = 0.22 * kick + 0.12;
        weaponOffsetX = -0.16 * kick;
        weaponPitchZ = 0.14 * kick;
      } else if (nextState === 'Reload') {
        const p = Math.sin(rt.stateTimer * Math.PI * 3.5);
        crouchOffset = -0.04;
        lFootLocalX = 0.08;
        rFootLocalX = -0.08;
        upperPitchZ = -0.14;
        headPitchZ = -0.18;
        lArmZ = -0.22 + p * 0.14;
        lArmY = -0.28;
        lElbowZ = 0.42;
        rArmZ = -0.08;
        weaponPitchZ = -0.22;
      } else if (nextState === 'HitReaction') {
        const flinch = Math.min(1, unit.hitFlashTimer / 0.25);
        crouchOffset = -0.06 * flinch;
        lFootLocalX = 0.09;
        rFootLocalX = -0.11;
        upperPitchZ = 0.28 * flinch;
        upperRollX = (rt.seed > 0.5 ? 1 : -1) * 0.18 * flinch;
        headPitchZ = 0.22 * flinch;
        lArmZ = -0.25 * flinch;
        rArmZ = -0.2 * flinch;
      } else if (nextState === 'Heal') {
        const pulse = Math.sin(rt.stateTimer * 7) * 0.08;
        crouchOffset = -0.14;
        lFootLocalX = 0.11;
        rFootLocalX = -0.1;
        upperPitchZ = -0.16;
        lArmZ = 0.26 + pulse;
        rArmZ = 0.26 - pulse;
        lElbowZ = 0.35;
        rElbowZ = 0.35;
      } else if (nextState === 'Climb') {
        // Dedicated stair / watchtower ladder climbing gait with alternating high-knee footholds
        const cPhase = rt.stateTimer * 9.5;
        const stepL = Math.max(0, Math.sin(cPhase));
        const stepR = Math.max(0, -Math.sin(cPhase));
        crouchOffset = -0.08;
        lFootLocalX = 0.1 + stepL * 0.14;
        rFootLocalX = 0.1 + stepR * 0.14;
        lFootLiftY = stepL * 0.28;
        rFootLiftY = stepR * 0.28;
        lAnkleBias = 0.2 * stepL;
        rAnkleBias = 0.2 * stepR;
        lArmZ = 0.78 + Math.cos(cPhase) * 0.36;
        rArmZ = 0.78 - Math.cos(cPhase) * 0.36;
        lElbowZ = 0.34;
        rElbowZ = 0.34;
        upperPitchZ = -0.24;
      } else if (nextState === 'Victory') {
        const cheer = Math.abs(Math.sin(t * 4.5));
        bodyY = cheer * 0.08;
        lFootLocalX = 0.08;
        rFootLocalX = -0.08;
        upperPitchZ = 0.06;
        lArmZ = 0.92 + cheer * 0.18;
        rArmZ = 0.45;
        headPitchZ = 0.12;
      } else if (nextState === 'Defeat') {
        crouchOffset = -0.2;
        lFootLocalX = 0.12;
        rFootLocalX = -0.14;
        upperPitchZ = -0.24;
        headPitchZ = -0.26;
        lArmZ = -0.28;
        rArmZ = -0.28;
      } else if (nextState === 'Injured') {
        const gasp = Math.sin(t * 3.4) * 0.035;
        crouchOffset = -0.09;
        lFootLocalX = 0.08;
        rFootLocalX = -0.06;
        upperPitchZ = -0.17 + gasp;
        upperRollX = 0.09;
        headPitchZ = -0.12;
        lArmZ = -0.18;
        lElbowZ = 0.35;
      } else if (nextState === 'IdleVariation') {
        const look = Math.sin((1.65 - rt.idleVarActive) * Math.PI * 1.15);
        lFootLocalX = 0.06;
        rFootLocalX = -0.05;
        headYaw = look * 0.42;
        upperYawY = look * 0.12;
        upperRollX = look * 0.035;
        rArmZ = posture.armRaise + 0.05 * Math.abs(look);
      } else {
        // Idle: calm tactical readiness with grounded split stance
        lFootLocalX = 0.05;
        rFootLocalX = -0.05;
        headYaw = Math.sin(t * 0.75) * 0.08;
        upperRollX = Math.sin(t * 0.9) * 0.018;
        rArmZ = posture.armRaise;
        lArmZ = posture.armRaise * 0.6;
      }
    }

    // Independent Left & Right Foot World-Space Terrain Height Sampling (ZERO floating or sinking!)
    // Skip terrain slope sampling when standing on flat interior floor or watchtower platform
    const onFlatDeck = Boolean(unit.insideBuildingId || unit.platformId);
    let leftGroundRelY = 0;
    let rightGroundRelY = 0;
    let leftFootSlope = 0;
    let rightFootSlope = 0;

    if (!onFlatDeck) {
      const lfWx = wx + fwdX * lFootLocalX + leftX * hipW;
      const lfWz = wz + fwdZ * lFootLocalX + leftZ * hipW;
      const rfWx = wx + fwdX * rFootLocalX - leftX * hipW;
      const rfWz = wz + fwdZ * rFootLocalX - leftZ * hipW;

      const lfY = ctx.sampleSurfaceY(lfWx, lfWz);
      const rfY = ctx.sampleSurfaceY(rfWx, rfWz);
      leftGroundRelY = THREE.MathUtils.clamp(lfY - centerGroundY, -0.34, 0.34);
      rightGroundRelY = THREE.MathUtils.clamp(rfY - centerGroundY, -0.34, 0.34);

      // Local toe-to-heel slope under each foot for realistic ankle pitch alignment
      const footProbe = 0.18;
      const lfToe = ctx.sampleSurfaceY(lfWx + fwdX * footProbe, lfWz + fwdZ * footProbe);
      const lfHeel = ctx.sampleSurfaceY(lfWx - fwdX * footProbe, lfWz - fwdZ * footProbe);
      leftFootSlope = THREE.MathUtils.clamp(Math.atan2(lfToe - lfHeel, footProbe * 2), -0.45, 0.45);

      const rfToe = ctx.sampleSurfaceY(rfWx + fwdX * footProbe, rfWz + fwdZ * footProbe);
      const rfHeel = ctx.sampleSurfaceY(rfWx - fwdX * footProbe, rfWz - fwdZ * footProbe);
      rightFootSlope = THREE.MathUtils.clamp(Math.atan2(rfToe - rfHeel, footProbe * 2), -0.45, 0.45);
    }

    // Lower pelvis to keep the lower foot grounded without over-stretching the leg
    const minGroundRel = Math.min(leftGroundRelY, rightGroundRelY);
    const targetPelvisAdjust = THREE.MathUtils.clamp(minGroundRel, -0.26, 0.08);
    rt.smoothedPelvisOffset = THREE.MathUtils.damp(rt.smoothedPelvisOffset, targetPelvisAdjust, 16, dt);

    bodyY = bodyY + crouchOffset + rt.smoothedPelvisOffset;
    const effectiveHipY = SOLDIER_LEG_METRICS.hipHeight + bodyY;

    // Target ankle Y relative to hip pivot:
    // footSoleY = groundRelY + footLiftY -> ankleY = footSoleY + ankleToSole
    const lTargetAnkleRelY = leftGroundRelY + lFootLiftY + SOLDIER_LEG_METRICS.ankleToSole - effectiveHipY;
    const rTargetAnkleRelY = rightGroundRelY + rFootLiftY + SOLDIER_LEG_METRICS.ankleToSole - effectiveHipY;

    const ikL = solveTwoBoneLegIK(
      lFootLocalX,
      lTargetAnkleRelY,
      SOLDIER_LEG_METRICS.thighLength,
      SOLDIER_LEG_METRICS.shinLength,
      leftFootSlope + lAnkleBias,
    );
    const ikR = solveTwoBoneLegIK(
      rFootLocalX,
      rTargetAnkleRelY,
      SOLDIER_LEG_METRICS.thighLength,
      SOLDIER_LEG_METRICS.shinLength,
      rightFootSlope + rAnkleBias,
    );

    lLegZ = ikL.hipZ;
    lKneeZ = ikL.kneeZ;
    lAnkleZ = ikL.ankleZ;
    rLegZ = ikR.hipZ;
    rKneeZ = ikR.kneeZ;
    rAnkleZ = ikR.ankleZ;
  }

  // Critically damped blend (smooth state transitions ~0.12–0.20s, fast IK tracking during locomotion)
  const lambda =
    nextState === 'Attack' || nextState === 'HitReaction'
      ? 24
      : isMoving || nextState === 'Climb'
        ? 18
        : 13;
  const legLambda = isMoving || nextState === 'Climb' ? 24 : 15;

  if (rig.bodyGroup) {
    rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, bodyY, legLambda, dt);
    rig.bodyGroup.rotation.z = THREE.MathUtils.damp(rig.bodyGroup.rotation.z, bodyRotZ, lambda, dt);
    rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, bodyRotX, lambda, dt);
  }
  if (rig.upperBody) {
    rig.upperBody.position.y = THREE.MathUtils.damp(rig.upperBody.position.y, upperY, lambda, dt);
    rig.upperBody.rotation.z = THREE.MathUtils.damp(rig.upperBody.rotation.z, upperPitchZ, lambda, dt);
    rig.upperBody.rotation.y = THREE.MathUtils.damp(rig.upperBody.rotation.y, upperYawY, lambda, dt);
    rig.upperBody.rotation.x = THREE.MathUtils.damp(rig.upperBody.rotation.x, upperRollX, lambda, dt);
  }
  if (rig.headGroup) {
    rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, headYaw, lambda, dt);
    rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, headPitchZ, lambda, dt);
  }
  if (rig.leftLeg) {
    rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, lLegZ, legLambda, dt);
  }
  if (rig.rightLeg) {
    rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, rLegZ, legLambda, dt);
  }
  if (rig.leftKnee) {
    rig.leftKnee.rotation.z = THREE.MathUtils.damp(rig.leftKnee.rotation.z, lKneeZ, legLambda, dt);
  }
  if (rig.rightKnee) {
    rig.rightKnee.rotation.z = THREE.MathUtils.damp(rig.rightKnee.rotation.z, rKneeZ, legLambda, dt);
  }
  if (rig.leftAnkle) {
    rig.leftAnkle.rotation.z = THREE.MathUtils.damp(rig.leftAnkle.rotation.z, lAnkleZ, legLambda, dt);
  }
  if (rig.rightAnkle) {
    rig.rightAnkle.rotation.z = THREE.MathUtils.damp(rig.rightAnkle.rotation.z, rAnkleZ, legLambda, dt);
  }
  if (rig.leftArm) {
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, lArmZ, lambda, dt);
    rig.leftArm.rotation.y = THREE.MathUtils.damp(rig.leftArm.rotation.y, lArmY, lambda, dt);
  }
  if (rig.rightArm) {
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, rArmZ, lambda, dt);
    rig.rightArm.rotation.y = THREE.MathUtils.damp(rig.rightArm.rotation.y, rArmY, lambda, dt);
  }
  if (rig.leftElbow) {
    rig.leftElbow.rotation.z = THREE.MathUtils.damp(rig.leftElbow.rotation.z, lElbowZ, lambda, dt);
  }
  if (rig.rightElbow) {
    rig.rightElbow.rotation.z = THREE.MathUtils.damp(rig.rightElbow.rotation.z, rElbowZ, lambda, dt);
  }
  if (rig.weaponGroup) {
    rig.weaponGroup.position.x = THREE.MathUtils.damp(rig.weaponGroup.position.x, weaponOffsetX, 20, dt);
    rig.weaponGroup.rotation.z = THREE.MathUtils.damp(rig.weaponGroup.rotation.z, weaponPitchZ, 18, dt);
  }
  if (rig.scarfTail) {
    const breeze = Math.sin(t * (3.2 + moveIntensity * 4.5)) * (0.12 + moveIntensity * 0.18);
    const trail = 0.14 + moveIntensity * 0.42 + THREE.MathUtils.clamp(rt.smoothedAccel * 0.02, -0.1, 0.18);
    rig.scarfTail.rotation.z = THREE.MathUtils.damp(rig.scarfTail.rotation.z, trail + breeze, 10, dt);
    rig.scarfTail.rotation.x = THREE.MathUtils.damp(rig.scarfTail.rotation.x, THREE.MathUtils.clamp(rt.smoothedAngVel * 0.04, -0.25, 0.25), 9, dt);
  }

  // Secondary motion: flared split coat tail sways with stride, acceleration & breeze (zero leg clipping!)
  if (rig.coatTailGroup) {
    const coatTrail = moveIntensity * 0.22 + Math.abs(Math.sin(rt.stridePhase)) * moveIntensity * 0.08;
    const coatSway = Math.sin(t * 2.4) * 0.025 + THREE.MathUtils.clamp(rt.smoothedAngVel * 0.035, -0.18, 0.18);
    rig.coatTailGroup.rotation.z = THREE.MathUtils.damp(rig.coatTailGroup.rotation.z, coatTrail, 11, dt);
    rig.coatTailGroup.rotation.x = THREE.MathUtils.damp(rig.coatTailGroup.rotation.x, coatSway, 10, dt);
  }

  // Secondary motion: layered 3D hair strands, ponytails & ribbons react to velocity, stops, turns & wind
  if (rig.hairSwingGroups && rig.hairSwingGroups.length > 0) {
    const windZ = Math.sin(t * (2.8 + moveIntensity * 3.8)) * (0.045 + moveIntensity * 0.1);
    const inertiaZ = moveIntensity * 0.26 + THREE.MathUtils.clamp(rt.smoothedAccel * 0.025, -0.12, 0.16);
    const turnSwayX = THREE.MathUtils.clamp(rt.smoothedAngVel * 0.05, -0.26, 0.26);
    for (let i = 0; i < rig.hairSwingGroups.length; i++) {
      const hg = rig.hairSwingGroups[i];
      const phaseOff = Math.sin(t * (3.1 + i * 0.6) + i * 1.4) * (0.035 + moveIntensity * 0.06);
      hg.rotation.z = THREE.MathUtils.damp(hg.rotation.z, inertiaZ + windZ + phaseOff, 11, dt);
      hg.rotation.x = THREE.MathUtils.damp(hg.rotation.x, turnSwayX + phaseOff * 0.5, 10, dt);
    }
  }

  // Facial animation: natural blinking, subtle eye saccades, expressive brows & combat/dialogue lip-sync
  rt.blinkTimer -= dt;
  if (rt.blinkTimer <= 0) {
    rt.blinkDuration = 0.14;
    rt.blinkTimer = 2.8 + ((rt.seed * 7.3 + t * 0.37) % 1) * 3.4;
  }
  if (rt.blinkDuration > 0) {
    rt.blinkDuration = Math.max(0, rt.blinkDuration - dt);
  }
  const blinkAmt = !unit.alive
    ? 1.0
    : nextState === 'HitReaction'
      ? 0.92
      : rt.blinkDuration > 0
        ? Math.sin((rt.blinkDuration / 0.14) * Math.PI)
        : nextState === 'Injured'
          ? 0.35
          : 0.05;
  if (rig.eyelidLeft) rig.eyelidLeft.scale.y = THREE.MathUtils.damp(rig.eyelidLeft.scale.y, blinkAmt, 28, dt);
  if (rig.eyelidRight) rig.eyelidRight.scale.y = THREE.MathUtils.damp(rig.eyelidRight.scale.y, blinkAmt, 28, dt);

  rt.saccadeTimer -= dt;
  if (rt.saccadeTimer <= 0) {
    rt.saccadeTimer = 1.6 + ((rt.seed * 5.1 + t * 0.29) % 1) * 2.6;
    const lookRand = Math.sin(t * 4.7 + rt.seed * 31);
    rt.eyeLookZ = nextState === 'Aim' || nextState === 'Attack' ? 0 : lookRand * 0.0045;
    rt.eyeLookY = nextState === 'Aim' ? 0.001 : Math.cos(t * 3.1 + rt.seed * 19) * 0.0025;
  }
  if (rig.eyeLeft && rig.eyeRight) {
    rig.eyeLeft.position.z = THREE.MathUtils.damp(rig.eyeLeft.position.z, 0.045 + rt.eyeLookZ, 18, dt);
    rig.eyeRight.position.z = THREE.MathUtils.damp(rig.eyeRight.position.z, -0.045 + rt.eyeLookZ, 18, dt);
  }

  // Expressive eyebrows & subtle lip-sync when issuing action/attack/victory
  const browFurrow =
    nextState === 'Aim' || nextState === 'Attack'
      ? 0.24
      : nextState === 'HitReaction' || nextState === 'Injured'
        ? -0.22
        : nextState === 'Victory'
          ? -0.14
          : 0.04;
  if (rig.browLeft) rig.browLeft.rotation.x = THREE.MathUtils.damp(rig.browLeft.rotation.x, browFurrow, 14, dt);
  if (rig.browRight) rig.browRight.rotation.x = THREE.MathUtils.damp(rig.browRight.rotation.x, -browFurrow, 14, dt);

  if (nextState === 'Attack' || nextState === 'Victory' || nextState === 'Heal') {
    rt.talkTimer = Math.max(rt.talkTimer, 0.45);
  } else {
    rt.talkTimer = Math.max(0, rt.talkTimer - dt);
  }
  if (rig.mouthMesh) {
    const mouthOpen =
      nextState === 'HitReaction'
        ? 2.2
        : rt.talkTimer > 0
          ? 1.0 + Math.abs(Math.sin(t * 14)) * 1.4
          : 1.0;
    rig.mouthMesh.scale.y = THREE.MathUtils.damp(rig.mouthMesh.scale.y, mouthOpen, 20, dt);
  }

  return nextState;
}

/**
 * Updates a 3D armored tank rig with:
 * - 4-corner terrain height sampling for realistic slope pitch & roll
 * - Inertia-damped acceleration squat & steering roll
 * - Exact physical no-slip wheel/sprocket rotation & track UV scrolling (STRICTLY 0 when stationary!)
 * - Independent turret slew, cannon recoil kick, hit rock, and progressive damage smoke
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
  const dt = Math.min(0.05, Math.max(0.001, ctx.dt));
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
  const instAccel = (rt.smoothedSpeed - prevSpeed) / dt;
  rt.smoothedAccel = THREE.MathUtils.damp(rt.smoothedAccel, instAccel, 9, dt);

  // Hit rock impulse when taking damage
  if (unit.hp < rt.prevHp) {
    rt.hitRock = Math.min(0.18, 0.08 + ((rt.prevHp - unit.hp) / Math.max(1, unit.maxHp)) * 0.24);
  }
  rt.prevHp = unit.hp;
  rt.hitRock = THREE.MathUtils.damp(rt.hitRock, 0, 7.5, dt);

  // 4-Corner Terrain Slope Pitch & Roll Sampling (matches actual hull dimensions)
  const s = unit.isBoss ? 1.38 : 1.06;
  const halfLen = 1.75 * s;
  const halfWid = 1.08 * s;
  const rightX = -fwdZ;
  const rightZ = fwdX;

  const yFL = ctx.sampleSurfaceY(wx + fwdX * halfLen + rightX * halfWid, wz + fwdZ * halfLen + rightZ * halfWid);
  const yFR = ctx.sampleSurfaceY(wx + fwdX * halfLen - rightX * halfWid, wz + fwdZ * halfLen - rightZ * halfWid);
  const yRL = ctx.sampleSurfaceY(wx - fwdX * halfLen + rightX * halfWid, wz - fwdZ * halfLen + rightZ * halfWid);
  const yRR = ctx.sampleSurfaceY(wx - fwdX * halfLen - rightX * halfWid, wz - fwdZ * halfLen - rightZ * halfWid);

  const frontAvg = (yFL + yFR) * 0.5;
  const rearAvg = (yRL + yRR) * 0.5;
  const leftAvg = (yFL + yRL) * 0.5;
  const rightAvg = (yFR + yRR) * 0.5;

  const terrainPitch = THREE.MathUtils.clamp(Math.atan2(frontAvg - rearAvg, halfLen * 2), -0.32, 0.32);
  const terrainRoll = THREE.MathUtils.clamp(Math.atan2(rightAvg - leftAvg, halfWid * 2), -0.26, 0.26);

  rt.hullPitch = THREE.MathUtils.damp(rt.hullPitch, terrainPitch, 10, dt);
  rt.hullRoll = THREE.MathUtils.damp(rt.hullRoll, terrainRoll, 10, dt);
  mesh.rotation.z = rt.hullPitch;
  mesh.rotation.x = rt.hullRoll;

  // Exact No-Slip Differential Left & Right Track/Wheel Travel (STRICTLY 0 when stationary!)
  // Matches models.ts geometry: trackMid length = 3.55 * s, repeat.x = 5 => 0.71 * s per UV tile;
  // road wheel radius = 0.26 * s; sprocket drum radius = 0.32 * s; track half-span = 1.1 * s.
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

  if (rig.leftWheels && rig.rightWheels) {
    // First 2 entries on each side are front/rear sprockets (radius 0.32*s); remaining 5 are road wheels (radius 0.26*s)
    for (let i = 0; i < rig.leftWheels.length; i++) {
      rig.leftWheels[i].rotation.z = i < 2 ? rt.leftSprocketAngle : rt.leftWheelAngle;
    }
    for (let i = 0; i < rig.rightWheels.length; i++) {
      rig.rightWheels[i].rotation.z = i < 2 ? rt.rightSprocketAngle : rt.rightWheelAngle;
    }
  } else if (rig.wheels) {
    const avgAngle = (rt.leftWheelAngle + rt.rightWheelAngle) * 0.5;
    for (let i = 0; i < rig.wheels.length; i++) {
      rig.wheels[i].rotation.z = avgAngle;
    }
  }

  if (rig.leftTrackTex) {
    rig.leftTrackTex.offset.x = rt.leftTrackU;
  }
  if (rig.rightTrackTex) {
    rig.rightTrackTex.offset.x = rt.rightTrackU;
  }

  // Suspended chassis inertia: acceleration squat, braking nose-dive, steering lean, recoil & hit sway
  const isMoving = step.moved;
  const speedMag = Math.abs(rt.smoothedSpeed);
  if (rig.chassisGroup) {
    const accelPitch = THREE.MathUtils.clamp(-rt.smoothedAccel * 0.009, -0.065, 0.065);
    const recoilPitch = unit.recoilTimer > 0 ? Math.sin((unit.recoilTimer / 0.22) * Math.PI) * 0.085 : 0;
    const hitSway = rt.hitRock * Math.sin(ctx.elapsed * 28);
    const rumbleY = unit.alive
      ? Math.sin(ctx.elapsed * (isMoving ? 34 : 18) + rt.seed * 12) * (isMoving ? 0.022 : 0.007)
      : -0.08;
    const turnRoll = THREE.MathUtils.clamp(rt.smoothedAngVel * 0.04, -0.07, 0.07);

    rig.chassisGroup.position.y = THREE.MathUtils.damp(rig.chassisGroup.position.y, rumbleY, 16, dt);
    rig.chassisGroup.rotation.z = THREE.MathUtils.damp(
      rig.chassisGroup.rotation.z,
      accelPitch + recoilPitch + hitSway * 0.6,
      14,
      dt,
    );
    rig.chassisGroup.rotation.x = THREE.MathUtils.damp(
      rig.chassisGroup.rotation.x,
      turnRoll + hitSway,
      12,
      dt,
    );
  }

  // Independent Turret Slew & Cannon Recoil Kick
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

    const recoilKick = unit.recoilTimer > 0 ? Math.min(1, unit.recoilTimer / 0.2) * 0.42 : 0;
    rig.turretGroup.position.x = THREE.MathUtils.damp(
      rig.turretGroup.position.x,
      -0.08 * s - recoilKick,
      20,
      dt,
    );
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
    if (rig.radiatorMesh) {
      const mat = rig.radiatorMesh.material as THREE.MeshStandardMaterial;
      if (mat && 'emissiveIntensity' in mat) {
        mat.emissiveIntensity = 1.25 + Math.sin(t * 2.8) * 0.35;
      }
    }
    return;
  }

  const posture = CLASS_POSTURES[unitClass] ?? CLASS_POSTURES.commander;
  const breath = Math.sin(t * posture.breathRate) * 0.022;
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
    rig.scarfTail.rotation.z = 0.18 + Math.sin(t * 3.1) * 0.14;
  }
  if (rig.coatTailGroup) {
    rig.coatTailGroup.rotation.z = 0.05 + Math.sin(t * 2.2) * 0.04;
  }
  if (rig.hairSwingGroups) {
    for (let i = 0; i < rig.hairSwingGroups.length; i++) {
      rig.hairSwingGroups[i].rotation.z = 0.05 + Math.sin(t * 2.6 + i * 1.2) * 0.055;
    }
  }
  // Natural showcase blinking every ~3.8s
  const blinkPhase = (t + seed * 3.7) % 3.9;
  const blinkScale = blinkPhase < 0.14 ? Math.sin((blinkPhase / 0.14) * Math.PI) : 0.05;
  if (rig.eyelidLeft) rig.eyelidLeft.scale.y = blinkScale;
  if (rig.eyelidRight) rig.eyelidRight.scale.y = blinkScale;
}
