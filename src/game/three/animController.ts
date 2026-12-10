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
  leftWheelAngle: number;
  rightWheelAngle: number;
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
    leftWheelAngle: 0,
    rightWheelAngle: 0,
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
}

const CLASS_POSTURES: Record<UnitClass, ClassPosture> = {
  commander: { torsoForward: 0.03, stanceWidth: 0.0, armRaise: 0.04, breathRate: 2.0, runStrideLen: 1.45 },
  scout: { torsoForward: 0.09, stanceWidth: 0.02, armRaise: -0.02, breathRate: 2.35, runStrideLen: 1.55 },
  lancer: { torsoForward: 0.06, stanceWidth: 0.04, armRaise: 0.08, breathRate: 1.65, runStrideLen: 1.32 },
  sniper: { torsoForward: 0.05, stanceWidth: 0.01, armRaise: 0.06, breathRate: 1.55, runStrideLen: 1.42 },
  engineer: { torsoForward: 0.08, stanceWidth: 0.02, armRaise: 0.02, breathRate: 2.1, runStrideLen: 1.4 },
  tank: { torsoForward: 0, stanceWidth: 0, armRaise: 0, breathRate: 1.0, runStrideLen: 1.0 },
};

/**
 * Updates a 3D soldier rig with full 21-state FSM, distance-driven zero-slide strides,
 * articulated knee/elbow bends, damped transitions (0.14–0.22s), smooth heading slew,
 * and terrain slope adaptation. Allocates ZERO objects per frame.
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
  }

  // Compute frame-rate independent velocity & angular slew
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

  // Smooth yaw slew (zero sudden 180-degree visual flips!)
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
    // Schedule brief reload settle right after firing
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

  // Idle micro-variation scheduler (head scan / weight shift every 4–9s)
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

  // Distance-driven stride phase — ZERO foot sliding!
  if (frameDist > 0.0005 && unit.alive) {
    rt.stridePhase += (frameDist / posture.runStrideLen) * Math.PI * 2;
  }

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

  // Evaluate local ground slope along facing direction for natural foot/torso adaptation
  const fx = Math.cos(unit.facing);
  const fz = Math.sin(unit.facing);
  const probeStep = 0.65;
  const yFront = ctx.sampleSurfaceY(wx + fx * probeStep, wz + fz * probeStep);
  const yBack = ctx.sampleSurfaceY(wx - fx * probeStep, wz - fz * probeStep);
  const slopePitch = THREE.MathUtils.clamp(Math.atan2(yFront - yBack, probeStep * 2), -0.28, 0.28);

  // Target joint angles (damped smoothly into rig for 0.14-0.22s transitions)
  const t = ctx.elapsed + rt.seed * 17.3;
  const breath = Math.sin(t * posture.breathRate) * 0.022;
  const moveIntensity = THREE.MathUtils.clamp(rt.smoothedSpeed / 3.8, 0, 1);

  let bodyY = 0;
  let bodyRotZ = 0;
  let bodyRotX = 0;
  let upperPitchZ = -posture.torsoForward - slopePitch * 0.35;
  let upperYawY = 0;
  let upperRollX = 0;
  let upperY = 0.78 + breath;
  let headYaw = 0;
  let headPitchZ = 0;
  let lLegZ = 0;
  let rLegZ = 0;
  let lKneeZ = 0;
  let rKneeZ = 0;
  let lArmZ = 0;
  let rArmZ = 0;
  let lArmY = 0;
  let rArmY = 0;
  let lElbowZ = 0;
  let rElbowZ = 0;
  let weaponOffsetX = 0;
  let weaponPitchZ = 0;

  if (nextState === 'KnockedOut') {
    bodyY = 0.24;
    bodyRotZ = -Math.PI / 2;
    bodyRotX = 0.14;
    lLegZ = 0.18;
    rLegZ = -0.22;
    lArmZ = 0.35;
    rArmZ = -0.4;
  } else if (unit.stance === 'prone' && rt.smoothedSpeed < 0.25) {
    bodyY = 0.22;
    bodyRotZ = -Math.PI / 2 + 0.14;
    headPitchZ = 0.52;
    lLegZ = -0.06;
    rLegZ = 0.06;
    lArmZ = 0.32;
    rArmZ = 0.32;
  } else {
    // Base locomotion stride (Walk / Run / StartMoving / StopMoving)
    const isMoving =
      nextState === 'Walk' ||
      nextState === 'Run' ||
      nextState === 'StartMoving' ||
      nextState === 'StopMoving';

    if (isMoving) {
      const sAmp = nextState === 'Run' ? 0.68 : nextState === 'StartMoving' ? 0.42 : 0.5;
      const swing = Math.sin(rt.stridePhase) * sAmp * Math.max(0.22, moveIntensity);
      const lift = Math.abs(Math.cos(rt.stridePhase)) * 0.09 * Math.max(0.25, moveIntensity);
      lLegZ = swing;
      rLegZ = -swing;
      // Realistic trailing knee bend (flexes when leg lifts backward/forward)
      lKneeZ = -Math.max(0, -Math.cos(rt.stridePhase)) * 0.58 * Math.max(0.25, moveIntensity);
      rKneeZ = -Math.max(0, Math.cos(rt.stridePhase)) * 0.58 * Math.max(0.25, moveIntensity);
      bodyY = lift;
      upperPitchZ -= (nextState === 'Run' ? 0.18 : 0.09) * moveIntensity;
      upperYawY = -swing * 0.22;
      upperRollX = Math.sin(rt.stridePhase) * 0.045 * moveIntensity;
      lArmZ = -swing * 0.38;
      rArmZ = swing * 0.28;
      lElbowZ = 0.16;
      rElbowZ = 0.18;
      if (nextState === 'StopMoving') {
        upperPitchZ += 0.07; // slight braking lean back
      }
    } else if (nextState === 'TurnLeft' || nextState === 'TurnRight') {
      const dir = nextState === 'TurnLeft' ? 1 : -1;
      const pivotStep = Math.sin(t * 11) * 0.18;
      lLegZ = pivotStep * dir;
      rLegZ = -pivotStep * dir;
      lKneeZ = -Math.abs(pivotStep) * 0.35;
      rKneeZ = -Math.abs(pivotStep) * 0.35;
      upperYawY = dir * 0.22;
      headYaw = dir * 0.28;
    } else if (nextState === 'Crouch' || nextState === 'TakeCover') {
      bodyY = -0.26;
      lLegZ = 0.44;
      rLegZ = -0.34;
      lKneeZ = -0.78;
      rKneeZ = -0.68;
      upperPitchZ = -0.18;
      headPitchZ = 0.12;
      lArmZ = 0.08;
      rArmZ = 0.08;
    } else if (nextState === 'LeaveCover') {
      bodyY = -0.08;
      lLegZ = 0.16;
      rLegZ = -0.12;
      lKneeZ = -0.25;
      rKneeZ = -0.2;
      upperPitchZ = -0.08;
    } else if (nextState === 'Aim') {
      upperYawY = 0.22;
      upperPitchZ = -0.07;
      headYaw = -0.16;
      headPitchZ = -0.05;
      lLegZ = 0.14;
      rLegZ = -0.16;
      lKneeZ = -0.14;
      rKneeZ = -0.12;
      rArmZ = 0.18 + posture.armRaise;
      lArmZ = 0.22 + posture.armRaise;
      lElbowZ = 0.28;
      rElbowZ = 0.22;
      weaponOffsetX = 0.08;
    } else if (nextState === 'Attack') {
      const kick = Math.min(1, unit.recoilTimer / 0.18);
      upperYawY = 0.2;
      upperPitchZ = 0.12 * kick - 0.05;
      rArmZ = 0.28 * kick + 0.12;
      lArmZ = 0.22 * kick + 0.12;
      weaponOffsetX = -0.16 * kick;
      weaponPitchZ = 0.14 * kick;
      lLegZ = 0.12;
      rLegZ = -0.18;
    } else if (nextState === 'Reload') {
      const p = Math.sin(rt.stateTimer * Math.PI * 3.5);
      upperPitchZ = -0.14;
      headPitchZ = -0.18;
      lArmZ = -0.22 + p * 0.14;
      lArmY = -0.28;
      lElbowZ = 0.42;
      rArmZ = -0.08;
      weaponPitchZ = -0.22;
    } else if (nextState === 'HitReaction') {
      const flinch = Math.min(1, unit.hitFlashTimer / 0.25);
      upperPitchZ = 0.28 * flinch;
      upperRollX = (rt.seed > 0.5 ? 1 : -1) * 0.18 * flinch;
      headPitchZ = 0.22 * flinch;
      lArmZ = -0.25 * flinch;
      rArmZ = -0.2 * flinch;
    } else if (nextState === 'Heal') {
      const pulse = Math.sin(rt.stateTimer * 7) * 0.08;
      bodyY = -0.12;
      upperPitchZ = -0.16;
      lArmZ = 0.26 + pulse;
      rArmZ = 0.26 - pulse;
      lElbowZ = 0.35;
      rElbowZ = 0.35;
    } else if (nextState === 'Climb') {
      const cPhase = rt.stateTimer * 10;
      lLegZ = Math.sin(cPhase) * 0.55;
      rLegZ = -Math.sin(cPhase) * 0.55;
      lKneeZ = -0.55;
      rKneeZ = -0.55;
      lArmZ = 0.75 + Math.cos(cPhase) * 0.35;
      rArmZ = 0.75 - Math.cos(cPhase) * 0.35;
      upperPitchZ = -0.22;
    } else if (nextState === 'Victory') {
      const cheer = Math.abs(Math.sin(t * 4.5));
      bodyY = cheer * 0.1;
      upperPitchZ = 0.06;
      lArmZ = 0.92 + cheer * 0.18;
      rArmZ = 0.45;
      headPitchZ = 0.12;
    } else if (nextState === 'Defeat') {
      bodyY = -0.18;
      lLegZ = 0.28;
      rLegZ = -0.26;
      lKneeZ = -0.52;
      rKneeZ = -0.48;
      upperPitchZ = -0.24;
      headPitchZ = -0.26;
      lArmZ = -0.28;
      rArmZ = -0.28;
    } else if (nextState === 'Injured') {
      const gasp = Math.sin(t * 3.4) * 0.035;
      bodyY = -0.07;
      upperPitchZ = -0.17 + gasp;
      upperRollX = 0.09;
      headPitchZ = -0.12;
      lArmZ = -0.18;
      lElbowZ = 0.35;
      lLegZ = 0.1;
      rLegZ = -0.08;
      lKneeZ = -0.16;
    } else if (nextState === 'IdleVariation') {
      const look = Math.sin((1.65 - rt.idleVarActive) * Math.PI * 1.15);
      headYaw = look * 0.42;
      upperYawY = look * 0.12;
      upperRollX = look * 0.035;
      rArmZ = posture.armRaise + 0.05 * Math.abs(look);
    } else {
      // Idle: calm breathing + subtle tactical readiness
      headYaw = Math.sin(t * 0.75) * 0.08;
      upperRollX = Math.sin(t * 0.9) * 0.018;
      rArmZ = posture.armRaise;
      lArmZ = posture.armRaise * 0.6;
    }
  }

  // Critically damped blend (lambda = 12–16 => ~0.15–0.22s smooth transitions!)
  const lambda = nextState === 'Attack' || nextState === 'HitReaction' ? 24 : 13;

  if (rig.bodyGroup) {
    rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, bodyY, lambda, dt);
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
    rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, lLegZ, lambda, dt);
  }
  if (rig.rightLeg) {
    rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, rLegZ, lambda, dt);
  }
  if (rig.leftKnee) {
    rig.leftKnee.rotation.z = THREE.MathUtils.damp(rig.leftKnee.rotation.z, lKneeZ, lambda, dt);
  }
  if (rig.rightKnee) {
    rig.rightKnee.rotation.z = THREE.MathUtils.damp(rig.rightKnee.rotation.z, rKneeZ, lambda, dt);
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
    const breeze = Math.sin(t * (3.2 + moveIntensity * 4.5)) * (0.14 + moveIntensity * 0.2);
    const trail = 0.16 + moveIntensity * 0.45;
    rig.scarfTail.rotation.z = THREE.MathUtils.damp(rig.scarfTail.rotation.z, trail + breeze, 10, dt);
  }

  return nextState;
}

/**
 * Updates a 3D armored tank rig with:
 * - 4-corner terrain height sampling for realistic slope pitch & roll
 * - Inertia-damped acceleration squat & steering roll
 * - Distance-driven wheel rotation & differential track UV scrolling (stops completely at v=0!)
 * - Independent turret slew, cannon recoil kick, hit rock, and progressive damage smoke
 * Zero allocations per frame.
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

  // Signed forward travel along tank heading (+X local = cos(facing), +Z = sin(facing))
  const fwdX = Math.cos(unit.facing);
  const fwdZ = Math.sin(unit.facing);
  const signedDist = dx * fwdX + dz * fwdZ;
  const absDist = Math.hypot(dx, dz);
  const instSpeed = signedDist / dt;

  const prevSpeed = rt.smoothedSpeed;
  rt.smoothedSpeed = THREE.MathUtils.damp(rt.smoothedSpeed, instSpeed, 11, dt);
  const instAccel = (rt.smoothedSpeed - prevSpeed) / dt;
  rt.smoothedAccel = THREE.MathUtils.damp(rt.smoothedAccel, instAccel, 9, dt);

  // Smooth hull heading slew (prevents abrupt snapping)
  const prevYaw = rt.visualYaw;
  rt.visualYaw = dampAngle(rt.visualYaw, rawTargetYaw, unit.alive ? 11 : 3, dt);
  const deltaYaw = wrapAngle(rt.visualYaw - prevYaw);
  rt.smoothedAngVel = THREE.MathUtils.damp(rt.smoothedAngVel, deltaYaw / dt, 10, dt);
  mesh.rotation.y = rt.visualYaw;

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

  // Clamp max tilt so extreme cliff borders never flip the tank
  const terrainPitch = THREE.MathUtils.clamp(Math.atan2(frontAvg - rearAvg, halfLen * 2), -0.32, 0.32);
  const terrainRoll = THREE.MathUtils.clamp(Math.atan2(rightAvg - leftAvg, halfWid * 2), -0.26, 0.26);

  // Smoothly align root tank pitch/roll to terrain slope
  rt.hullPitch = THREE.MathUtils.damp(rt.hullPitch, terrainPitch, 10, dt);
  rt.hullRoll = THREE.MathUtils.damp(rt.hullRoll, terrainRoll, 10, dt);
  mesh.rotation.z = rt.hullPitch;
  mesh.rotation.x = rt.hullRoll;

  // Differential Left & Right Track Travel (strictly 0 when stationary!)
  const trackHalfSpan = 1.1 * s;
  const leftLinearDelta = signedDist + deltaYaw * trackHalfSpan;
  const rightLinearDelta = signedDist - deltaYaw * trackHalfSpan;
  const wheelRadius = 0.28 * s;

  if (Math.abs(leftLinearDelta) > 0.0002) {
    rt.leftWheelAngle -= leftLinearDelta / wheelRadius;
    rt.leftTrackU = (rt.leftTrackU + leftLinearDelta * 0.55) % 1;
  }
  if (Math.abs(rightLinearDelta) > 0.0002) {
    rt.rightWheelAngle -= rightLinearDelta / wheelRadius;
    rt.rightTrackU = (rt.rightTrackU + rightLinearDelta * 0.55) % 1;
  }

  if (rig.leftWheels && rig.rightWheels) {
    for (let i = 0; i < rig.leftWheels.length; i++) {
      rig.leftWheels[i].rotation.z = rt.leftWheelAngle;
    }
    for (let i = 0; i < rig.rightWheels.length; i++) {
      rig.rightWheels[i].rotation.z = rt.rightWheelAngle;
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
  const isMoving = absDist > 0.004 || Math.abs(deltaYaw) > 0.003;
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
 * (breathing, head scan, scarf breeze, turret sweep, subtle engine idle).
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
    rig.upperBody.position.y = 0.78 + breath;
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
    rig.scarfTail.rotation.z = 0.2 + Math.sin(t * 3.1) * 0.16;
  }
}
