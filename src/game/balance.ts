/**
 * Centralized Gameplay Balance Parameters — Single Source of Truth.
 *
 * All core combat, movement, elevation, cover, AP/CP, morale, fatigue,
 * progression, and economy constants live here so engine logic, combat preview,
 * AI evaluation, and tests share identical numbers with zero drift.
 */

import type { DifficultyId } from './types';

export interface DifficultyPreset {
  id: DifficultyId;
  enemyDamageMult: number;
  enemyAccuracyBonus: number;
  enemyHpMult: number;
  enemyDefenseBonus: number;
  enemyCpBonus: number;
  playerCpBonus: number;
  interceptionDamageMult: number;
  rewardMult: number;
  aiFocusFireWeight: number;
}

export const DIFFICULTY_PRESETS: Record<DifficultyId, DifficultyPreset> = {
  story: {
    id: 'story',
    enemyDamageMult: 0.78,
    enemyAccuracyBonus: -6,
    enemyHpMult: 0.88,
    enemyDefenseBonus: -2,
    enemyCpBonus: -1,
    playerCpBonus: 1,
    interceptionDamageMult: 0.7,
    rewardMult: 1.2,
    aiFocusFireWeight: 0.65,
  },
  normal: {
    id: 'normal',
    enemyDamageMult: 1.0,
    enemyAccuracyBonus: 0,
    enemyHpMult: 1.0,
    enemyDefenseBonus: 0,
    enemyCpBonus: 0,
    playerCpBonus: 0,
    interceptionDamageMult: 1.0,
    rewardMult: 1.0,
    aiFocusFireWeight: 1.0,
  },
  hard: {
    id: 'hard',
    enemyDamageMult: 1.18,
    enemyAccuracyBonus: 5,
    enemyHpMult: 1.12,
    enemyDefenseBonus: 3,
    enemyCpBonus: 1,
    playerCpBonus: 0,
    interceptionDamageMult: 1.2,
    rewardMult: 1.1,
    aiFocusFireWeight: 1.35,
  },
  expert: {
    id: 'expert',
    enemyDamageMult: 1.34,
    enemyAccuracyBonus: 9,
    enemyHpMult: 1.22,
    enemyDefenseBonus: 5,
    enemyCpBonus: 2,
    playerCpBonus: 0,
    interceptionDamageMult: 1.38,
    rewardMult: 1.25,
    aiFocusFireWeight: 1.65,
  },
};

export function getDifficultyPreset(difficulty?: DifficultyId): DifficultyPreset {
  if (difficulty && difficulty in DIFFICULTY_PRESETS) {
    return DIFFICULTY_PRESETS[difficulty];
  }
  return DIFFICULTY_PRESETS.normal;
}

export const BALANCE = {
  // ── Progression & Rank Scaling ───────────────────────────────────────────
  progression: {
    maxRank: 20,
    rank1BaseAp: 70,
    apPerRank: 10,
    rank1BaseAccuracy: 50,
    accuracyPerRank: 2,
    hpPerRankInfantry: 14,
    hpPerRankTank: 28,
    defensePerRankInfantry: 2,
    defensePerRankTank: 3,
    evasionPerRankInfantry: 1.5,
    baseLevelUpExpCost: 180,
    levelUpExpStep: 90,
    trainingLevel2Discount: 0.85,
  },

  // ── Movement, AP & CP (Single Source of Truth for preview, engine & AI) ──
  movement: {
    apCostPerPixel: 0.42,
    infantrySpeedPxPerSec: 172,
    tankSpeedPxPerSec: 96,
    infantryRadiusPx: 14,
    tankRadiusPx: 28,
    tankTurnSpeedRadPerSec: 1.95,
    /** FPS-independent in-place tank pivot AP cost per radian turned (3.2 AP/s / 1.95 rad/s). */
    tankTurnApPerRadian: 1.64,
    tankTurnApPerSec: 3.2,
    /** Fixed spatial sub-step (world px) used by calculateMovementCost for FPS-independent integration. */
    costSegmentStepPx: 4,
    /** Minimum terrain elevation-tier change per world pixel to trigger slope AP modifier (FPS-independent). */
    slopeGradeThreshold: 0.0022,
    uphillApMultiplier: 1.28,
    downhillApMultiplier: 0.85,
    tankCraterApMultiplier: 1.45,
    surfaceApMultipliers: {
      normal: 1.0,
      bridge: 1.0,
      grass: 1.04,
      trench: 1.08,
      indoor: 1.0,
      platform: 1.0,
    } as const,
    proneSpeedMultiplier: 0.38,
    crouchSpeedMultiplier: 0.68,
    woundedSpeedMultiplier: 0.9,
    criticalWoundSpeedMultiplier: 0.78,
    fatigueApScale: [1.0, 0.72, 0.52] as const,
    tankCpCostNormal: 2,
    tankCpCostArmoredOnly: 1,
    infantryCpCost: 1,
    tankMaxMoveRatioPerTurn: 1.0,
    tankMaxMoveFloorAp: 70,
    campHoldTurnsForVictory: 2,
  },

  // ── Collider Footprints (aligned with 3D model geometry at BATTLE_SCALE=0.08) ──
  colliders: {
    infantryRadiusPx: 14,
    lightVehicle: { halfLength: 25, halfWidth: 15, radius: 22 },
    mediumVehicle: { halfLength: 28, halfWidth: 17, radius: 25 },
    heavyVehicle: { halfLength: 35, halfWidth: 21, radius: 31 },
    sweepStepPx: 6,
    /** Maximum angular increment (rad, ~11.25 deg) when checking swept OBB rotation clearance. */
    rotationSweepStepRad: Math.PI / 16,
    maxStepElevationDelta: 0.38,
    unitVerticalSeparationTiers: 0.72,
    mapEdgeMarginPx: 16,
    /** Max vertical elevation-tier tolerance between a unit and a camp's natural surface. */
    campSurfaceElevationTolerance: 0.55,
  },

  // ── Elevation Combat Modifiers ───────────────────────────────────────────
  elevation: {
    accuracyPerTier: 9,
    maxAccuracyBonus: 24,
    maxAccuracyPenalty: -18,
    damagePerTier: 0.14,
    maxDamageBonus: 0.42,
    maxDamagePenalty: -0.24,
    rangeBonusByTier: [0, 75, 115, 155] as const,
    sniperLowGroundRangePenaltyPerTier: 28,
  },

  // ── Combat Formula, Cover, Stances & Multiplier Caps ─────────────────────
  combat: {
    hitChanceMin: 12,
    hitChanceMax: 99,
    /** Caps total stacked offensive multipliers to prevent runaway 4x-6x one-shots while keeping radiator crits impactful. */
    maxTotalOffenseMultiplier: 2.65,
    radiatorCritMultiplier: 2.15,
    baseFlankMultiplier: 1.35,
    /** Deterministic damage variance bounds shown in preview and used in execution. */
    damageVarianceMin: 0.94,
    damageVarianceMax: 1.06,
    cover: {
      crouchingArmorBonus: 18,
      crouchingEvasionBonus: 16,
      standingCoverArmorBonus: 10,
      standingCoverEvasionBonus: 9,
      proneArmorBonus: 14,
      proneEvasionBonus: 18,
      indoorArmorBonus: 20,
      indoorEvasionBonus: 18,
      craterTankArmorBonus: 22,
      craterTankDamageReduction: 0.76,
    },
    stanceAccuracyBonus: {
      standing: 0,
      crouching: 7,
      prone: 14,
    },
    morale: {
      lowThreshold: 35,
      highThreshold: 75,
      maxDamagePenaltyPct: 18,
      highMoraleAttackBonus: 0.08,
    },
    secondaryRange: {
      tankShell: 430,
      engineerRepair: 110,
      grenadeOrSpecial: 155,
    },
    areaBlastRadiusPx: 115,
    interceptionCooldownSec: 0.46,
    interceptionDamageScale: 0.52,
  },

  // ── Campaign Chapter Tactical Readiness Scaling (Normal baseline) ────────
  /**
   * Scales Imperial veteran fire discipline, armor doctrine, and interception
   * across campaign chapters 1..12 so every chapter tier stays tactically tense
   * without unfair one-shot tank wipes or mindless HP sponges.
   */
  chapterScaling: {
    /** Index 0..11 corresponds to Chapters 1..12. */
    enemyVsInfantryByChapter: [1.44, 1.32, 1.78, 1.86, 1.98, 1.62, 1.64, 1.72, 1.78, 1.49, 2.06, 1.92] as const,
    enemyVsArmorByChapter: [1.18, 1.15, 1.42, 1.48, 1.56, 1.3, 1.3, 1.36, 1.42, 1.04, 1.66, 1.5] as const,
    enemyAccuracyBonusByChapter: [7, 7, 13, 14, 16, 15, 16, 17, 19, 14, 23, 22] as const,
    enemyDefenseBonusByChapter: [5, 4, 10, 11, 13, 10, 11, 13, 16, 11, 21, 20] as const,
    enemyHpScaleByChapter: [1.18, 1.14, 1.46, 1.52, 1.6, 1.38, 1.42, 1.48, 1.58, 1.34, 1.88, 1.74] as const,
    /** Caps excessive late-game player CP advantage so missions take tactical turns rather than 3-turn blitzes. */
    lateChapterPlayerCpCap: 7,
  },

  // ── Economy & Anti-Farming Curve ─────────────────────────────────────────
  economy: {
    rankMultipliers: {
      S: 1.4,
      A: 1.2,
      B: 1.0,
      C: 0.85,
      F: 0.25,
    } as const,
    /** Replaying an already-completed mission yields 40% skirmish payout so players cannot infinitely farm early chapters, yet can still recover from bad purchases. */
    replayRewardMultiplier: 0.4,
    defeatRecoveryMinDct: 90,
    defeatRecoveryMinExp: 70,
    refineryLevelMultipliers: [1.0, 1.0, 1.25, 1.5] as const,
  },
} as const;

export type BalanceConfig = typeof BALANCE;
