/**
 * Centralized Gameplay Balance Parameters — Single Source of Truth.
 *
 * All core combat, movement, elevation, cover, AP/CP, morale, fatigue,
 * progression, and economy constants live here so engine logic, combat preview,
 * AI evaluation, and tests share identical numbers with zero drift.
 */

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

  // ── Movement, AP & CP ────────────────────────────────────────────────────
  movement: {
    apCostPerPixel: 0.42,
    infantrySpeedPxPerSec: 165,
    tankSpeedPxPerSec: 112,
    infantryRadiusPx: 14,
    tankRadiusPx: 28,
    tankTurnApPerSec: 3.2,
    uphillApMultiplier: 1.18,
    downhillApMultiplier: 0.94,
    proneSpeedMultiplier: 0.42,
    crouchSpeedMultiplier: 0.68,
    woundedSpeedMultiplier: 0.86,
    criticalWoundSpeedMultiplier: 0.68,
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
    maxStepElevationDelta: 0.38,
    unitVerticalSeparationTiers: 0.72,
    mapEdgeMarginPx: 16,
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
    interceptionDamageScale: 0.48,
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
