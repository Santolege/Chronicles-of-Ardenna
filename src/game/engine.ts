import { BALANCE, getDifficultyPreset } from './balance';
import { MAP_GEOMETRY_VERSION } from './worldScale';
import {
  calculateMovementCost,
  canUnitRotateToFacing,
  computeTacticalPath,
  footprintIntersectsAabb,
  getFootprintSamplePoints,
  getUnitFootprint,
  obstacleToAabb,
  resolveUnitOverlaps,
  unitFootprintsOverlap,
  validateUnitPlacement,
} from './collisions';
import {
  BASE_FACILITIES,
  CHARACTER_SKINS,
  COMMANDER_ORDERS,
  DEFAULT_TANK_CUSTOMIZATION,
  INITIAL_ROSTER,
  MISSIONS,
  REGION_WEATHER_POOLS,
  TANK_EMBLEMS,
  TANK_PARTS,
  TANK_SKINS,
  WEAPONS,
  getCharacterSkinById,
  getMissionByIndex,
  getTankPartById,
  getWeaponById,
  getWeatherSpec,
} from './data';
import {
  TERRAIN_LEVEL_METERS,
  findEnterableBuildingAt,
  getAltitudeCombatModifiers,
  getBuildingDoorway,
  getContinuousTerrainLevelAt,
  getDefaultBaseAltitudeM,
  getTerrainElevationTierAt,
  getUnitElevationMeters,
  isBlockedByElevationCliff,
  isPointInChasm,
  isPointInDoorwayCorridor,
  isPointOnBridge,
  isSightBlockedByHigherTerrain,
} from './elevation';
import { pickBattleShout } from './shouts';
import type {
  BaseFacilityId,
  BasePolicyId,
  BattleCrater,
  BattleEffectEvent,
  BattleMine,
  BattleSecret,
  BattleSideObjective,
  BattleState,
  BattleTacticalCounters,
  BattleUnit,
  BloodDecal,
  CampaignState,
  CampPoint,
  CharacterSkinId,
  CheatConfig,
  CheatFlagKey,
  CombatPreview,
  DifficultyId,
  DismemberedLimb,
  EnemyTacticalPosture,
  Faction,
  InventoryItemId,
  MapObstacle,
  MissionConfig,
  MissionResultSnapshot,
  SeveredLimbEvent,
  TankCustomization,
  TankEmblemId,
  TankPartId,
  TankSkinId,
  UnitInventory,
  UnitStance,
  WeaponMode,
  WeatherId,
  WeatherSpec,
  WoodDebrisEvent,
  WoundLevel,
} from './types';

export const BASE_CAPTURE_TURNS_REQUIRED = BALANCE.movement.campHoldTurnsForVictory;
export const MAX_CHARACTER_LEVEL = BALANCE.progression.maxRank;
export const BASE_STARTING_AP = BALANCE.progression.rank1BaseAp;
export const AP_PER_LEVEL = BALANCE.progression.apPerRank;
export const BASE_STARTING_ACCURACY = BALANCE.progression.rank1BaseAccuracy;
export const ACCURACY_PER_LEVEL = BALANCE.progression.accuracyPerRank;
export const AP_COST_PER_PIXEL = BALANCE.movement.apCostPerPixel;

export const UNIT_RADIUS = 17;
export const TANK_RADIUS = BALANCE.movement.tankRadiusPx;
export const GRENADE_RADIUS = 88;
export const GRENADE_RANGE = 230;
export const REPAIR_RANGE = 115;

export const DEFAULT_CHEATS: CheatConfig = {
  enabled: false,
  godMode: false,
  infiniteAp: false,
  infiniteCp: false,
  perfectAccuracy: false,
  oneHitKill: false,
};

export function normalizeCheats(cheats?: Partial<CheatConfig>): CheatConfig {
  return {
    enabled: Boolean(cheats?.enabled),
    godMode: Boolean(cheats?.godMode),
    infiniteAp: Boolean(cheats?.infiniteAp),
    infiniteCp: Boolean(cheats?.infiniteCp),
    perfectAccuracy: Boolean(cheats?.perfectAccuracy),
    oneHitKill: Boolean(cheats?.oneHitKill),
  };
}

export function isCheatActive(
  cheats: CheatConfig | undefined,
  flag: CheatFlagKey,
): boolean {
  return Boolean(cheats?.enabled && cheats[flag]);
}

export function createInitialCampaignState(): CampaignState {
  return {
    highestUnlockedMission: 0,
    completedMissions: [],
    roster: INITIAL_ROSTER.map((c) => ({
      ...c,
      skinId: c.isTank ? undefined : (c.skinId ?? 'squad7_blue'),
      backstory: [...c.backstory],
      bonds: c.bonds.map((b) => ({ ...b })),
      potentials: c.potentials.map((p) => ({ ...p })),
    })),
    base: {
      facilities: {
        armory: 1,
        training: 1,
        intel: 1,
        refinery: 1,
      },
      activePolicy: 'rations',
      unlockedWeapons: WEAPONS.filter((w) => w.tier === 1).map((w) => w.id),
      dct: 480,
      aet: 60,
      exp: 360,
      morale: 78,
      politicalInfluence: 52,
    },
    decisionsLog: [],
    playedStories: [],
    totalVictories: 0,
    bestRanks: {},
    tankCustomization: {
      skinId: DEFAULT_TANK_CUSTOMIZATION.skinId,
      emblemId: DEFAULT_TANK_CUSTOMIZATION.emblemId,
      parts: { ...DEFAULT_TANK_CUSTOMIZATION.parts },
      unlockedParts: [...DEFAULT_TANK_CUSTOMIZATION.unlockedParts],
    },
    unlockedTrophies: [],
    discoveredSecrets: [],
    cheats: { ...DEFAULT_CHEATS },
    difficulty: 'normal',
  };
}

export function setCampaignDifficulty(
  campaign: CampaignState,
  difficulty: DifficultyId,
): CampaignState {
  return {
    ...campaign,
    difficulty,
  };
}

export function normalizeCampaignCustomization(campaign: CampaignState): CampaignState {
  const tc = campaign.tankCustomization;
  const safeTankCustomization: TankCustomization = {
    skinId: tc?.skinId ?? DEFAULT_TANK_CUSTOMIZATION.skinId,
    emblemId: tc?.emblemId ?? DEFAULT_TANK_CUSTOMIZATION.emblemId,
    parts: {
      front: tc?.parts?.front ?? 'front_standard',
      skirts: tc?.parts?.skirts ?? 'skirts_standard',
      turret: tc?.parts?.turret ?? 'turret_standard',
    },
    unlockedParts: Array.from(
      new Set<TankPartId>([
        'front_standard',
        'skirts_standard',
        'turret_standard',
        ...(tc?.unlockedParts ?? []),
      ]),
    ),
  };

  return {
    ...campaign,
    difficulty: campaign.difficulty ?? 'normal',
    tankCustomization: safeTankCustomization,
    unlockedTrophies: Array.isArray(campaign.unlockedTrophies) ? campaign.unlockedTrophies : [],
    discoveredSecrets: Array.isArray(campaign.discoveredSecrets) ? campaign.discoveredSecrets : [],
    cheats: normalizeCheats(campaign.cheats),
    roster: campaign.roster.map((c) => {
      const clampedLevel = Math.max(1, Math.min(MAX_CHARACTER_LEVEL, c.level || 1));
      const expectedAp = BASE_STARTING_AP + (clampedLevel - 1) * AP_PER_LEVEL;
      const expectedAcc = Math.min(99, BASE_STARTING_ACCURACY + (clampedLevel - 1) * ACCURACY_PER_LEVEL);
      const syncedAp = c.baseAp > expectedAp || c.baseAp < BASE_STARTING_AP ? expectedAp : c.baseAp;
      const syncedAcc =
        c.baseAccuracy > expectedAcc || c.baseAccuracy < BASE_STARTING_ACCURACY
          ? expectedAcc
          : c.baseAccuracy;
      return {
        ...c,
        level: clampedLevel,
        baseAp: syncedAp,
        baseAccuracy: syncedAcc,
        skinId: c.isTank ? undefined : (c.skinId ?? 'squad7_blue'),
      };
    }),
  };
}

export function rollMissionWeather(
  theme: MissionConfig['theme'],
  rng: () => number = Math.random,
  overrideWeatherId?: WeatherId,
): WeatherSpec {
  if (overrideWeatherId) return getWeatherSpec(overrideWeatherId);
  const pool = REGION_WEATHER_POOLS[theme] ?? ['clear_day'];
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return getWeatherSpec(pool[idx]);
}

export function isStoryCosmeticUnlocked(
  campaign: CampaignState,
  requiredCompletedMissions: number,
): boolean {
  return campaign.completedMissions.length >= requiredCompletedMissions;
}

export interface TankCustomBonuses {
  hpBonus: number;
  defenseBonus: number;
  apBonus: number;
  accuracyBonus: number;
  rangeBonus: number;
  vsArmorBonus: number;
  vsInfantryBonus: number;
  extraAmmo: number;
}

export function getTankCustomBonuses(tc?: TankCustomization): TankCustomBonuses {
  const parts = tc?.parts ?? DEFAULT_TANK_CUSTOMIZATION.parts;
  const equipped = [
    getTankPartById(parts.front),
    getTankPartById(parts.skirts),
    getTankPartById(parts.turret),
  ];
  return equipped.reduce<TankCustomBonuses>(
    (acc, p) => ({
      hpBonus: acc.hpBonus + (p.hpBonus ?? 0),
      defenseBonus: acc.defenseBonus + (p.defenseBonus ?? 0),
      apBonus: acc.apBonus + (p.apBonus ?? 0),
      accuracyBonus: acc.accuracyBonus + (p.accuracyBonus ?? 0),
      rangeBonus: acc.rangeBonus + (p.rangeBonus ?? 0),
      vsArmorBonus: acc.vsArmorBonus + (p.vsArmorBonus ?? 0),
      vsInfantryBonus: acc.vsInfantryBonus + (p.vsInfantryBonus ?? 0),
      extraAmmo: acc.extraAmmo + (p.extraAmmo ?? 0),
    }),
    {
      hpBonus: 0,
      defenseBonus: 0,
      apBonus: 0,
      accuracyBonus: 0,
      rangeBonus: 0,
      vsArmorBonus: 0,
      vsInfantryBonus: 0,
      extraAmmo: 0,
    },
  );
}

export function equipTankSkin(
  campaign: CampaignState,
  skinId: TankSkinId,
): { ok: boolean; campaign: CampaignState; reason?: string } {
  const safe = normalizeCampaignCustomization(campaign);
  const spec = TANK_SKINS.find((s) => s.id === skinId);
  if (!spec) return { ok: false, campaign: safe, reason: 'Скин танка не найден' };
  if (!isStoryCosmeticUnlocked(safe, spec.requiredCompletedMissions)) {
    return { ok: false, campaign: safe, reason: spec.unlockLabel };
  }
  return {
    ok: true,
    campaign: {
      ...safe,
      tankCustomization: {
        ...safe.tankCustomization,
        skinId,
      },
    },
  };
}

export function equipTankEmblem(
  campaign: CampaignState,
  emblemId: TankEmblemId,
): { ok: boolean; campaign: CampaignState; reason?: string } {
  const safe = normalizeCampaignCustomization(campaign);
  const spec = TANK_EMBLEMS.find((e) => e.id === emblemId);
  if (!spec) return { ok: false, campaign: safe, reason: 'Эмблема не найдена' };
  if (!isStoryCosmeticUnlocked(safe, spec.requiredCompletedMissions)) {
    return { ok: false, campaign: safe, reason: spec.unlockLabel };
  }
  return {
    ok: true,
    campaign: {
      ...safe,
      tankCustomization: {
        ...safe.tankCustomization,
        emblemId,
      },
    },
  };
}

export function purchaseOrEquipTankPart(
  campaign: CampaignState,
  partId: TankPartId,
): { ok: boolean; campaign: CampaignState; reason?: string } {
  const safe = normalizeCampaignCustomization(campaign);
  const part = TANK_PARTS.find((p) => p.id === partId);
  if (!part) return { ok: false, campaign: safe, reason: 'Запчасть не найдена' };

  const alreadyUnlocked = safe.tankCustomization.unlockedParts.includes(partId);
  let nextDct = safe.base.dct;
  let nextAet = safe.base.aet;
  let nextUnlocked = safe.tankCustomization.unlockedParts;

  if (!alreadyUnlocked) {
    if (nextDct < part.costDct || nextAet < part.costAet) {
      return {
        ok: false,
        campaign: safe,
        reason: `Нужно ${part.costDct} DCT и ${part.costAet} AET`,
      };
    }
    nextDct -= part.costDct;
    nextAet -= part.costAet;
    nextUnlocked = [...nextUnlocked, partId];
  }

  return {
    ok: true,
    campaign: {
      ...safe,
      base: {
        ...safe.base,
        dct: nextDct,
        aet: nextAet,
      },
      tankCustomization: {
        ...safe.tankCustomization,
        parts: {
          ...safe.tankCustomization.parts,
          [part.slot]: partId,
        },
        unlockedParts: nextUnlocked,
      },
    },
  };
}

export function equipCharacterSkin(
  campaign: CampaignState,
  characterId: string,
  skinId: CharacterSkinId,
): { ok: boolean; campaign: CampaignState; reason?: string } {
  const safe = normalizeCampaignCustomization(campaign);
  const char = safe.roster.find((c) => c.id === characterId);
  if (!char || char.isTank) return { ok: false, campaign: safe, reason: 'Боец не найден' };
  const spec = CHARACTER_SKINS.find((s) => s.id === skinId);
  if (!spec) return { ok: false, campaign: safe, reason: 'Скин бойца не найден' };
  if (!isStoryCosmeticUnlocked(safe, spec.requiredCompletedMissions)) {
    return { ok: false, campaign: safe, reason: spec.unlockLabel };
  }
  return {
    ok: true,
    campaign: {
      ...safe,
      roster: safe.roster.map((c) => (c.id === characterId ? { ...c, skinId } : c)),
    },
  };
}

export function getLevelUpCost(currentLevel: number, trainingLevel: number): number {
  const base = 140 + (currentLevel - 1) * 55;
  const discount = trainingLevel >= 2 ? 0.85 : 1;
  return Math.round(base * discount);
}

export function levelUpCharacter(
  campaign: CampaignState,
  characterId: string,
): { ok: boolean; campaign: CampaignState; reason?: string } {
  const idx = campaign.roster.findIndex((c) => c.id === characterId);
  if (idx === -1) return { ok: false, campaign, reason: 'Боец не найден' };
  const char = campaign.roster[idx];
  if (char.level >= MAX_CHARACTER_LEVEL) {
    return { ok: false, campaign, reason: `Достигнут максимальный ранг (${MAX_CHARACTER_LEVEL})` };
  }

  const cost = getLevelUpCost(char.level, campaign.base.facilities.training);
  if (campaign.base.exp < cost) {
    return { ok: false, campaign, reason: `Недостаточно опыта (нужно ${cost} EXP)` };
  }

  const nextRoster = campaign.roster.map((c, i) =>
    i === idx
      ? {
          ...c,
          level: c.level + 1,
          baseHp: Math.round(c.baseHp + (c.isTank ? 36 : 12)),
          baseDefense: c.baseDefense + (c.isTank ? 2 : 1),
          baseAccuracy: Math.min(99, c.baseAccuracy + ACCURACY_PER_LEVEL),
          baseAp: c.baseAp + AP_PER_LEVEL,
        }
      : c,
  );

  return {
    ok: true,
    campaign: {
      ...campaign,
      roster: nextRoster,
      base: {
        ...campaign.base,
        exp: campaign.base.exp - cost,
      },
    },
  };
}

export function upgradeBaseFacility(
  campaign: CampaignState,
  facilityId: BaseFacilityId,
): { ok: boolean; campaign: CampaignState; reason?: string } {
  const spec = BASE_FACILITIES.find((f) => f.id === facilityId);
  if (!spec) return { ok: false, campaign, reason: 'Объект не найден' };
  const currentLevel = campaign.base.facilities[facilityId];
  if (currentLevel >= 3) return { ok: false, campaign, reason: 'Максимальный уровень (3)' };

  const cost = spec.upgradeCosts[currentLevel - 1];
  if (campaign.base.dct < cost.dct || campaign.base.aet < cost.aet) {
    return {
      ok: false,
      campaign,
      reason: `Нужно ${cost.dct} DCT и ${cost.aet} AET`,
    };
  }

  return {
    ok: true,
    campaign: {
      ...campaign,
      base: {
        ...campaign.base,
        dct: campaign.base.dct - cost.dct,
        aet: campaign.base.aet - cost.aet,
        facilities: {
          ...campaign.base.facilities,
          [facilityId]: currentLevel + 1,
        },
      },
    },
  };
}

export function setBasePolicy(campaign: CampaignState, policyId: BasePolicyId): CampaignState {
  return {
    ...campaign,
    base: {
      ...campaign.base,
      activePolicy: policyId,
    },
  };
}

export function purchaseOrEquipWeapon(
  campaign: CampaignState,
  characterId: string,
  weaponId: string,
): { ok: boolean; campaign: CampaignState; reason?: string } {
  const weapon = WEAPONS.find((w) => w.id === weaponId);
  const char = campaign.roster.find((c) => c.id === characterId);
  if (!weapon || !char) return { ok: false, campaign, reason: 'Оружие или боец не найдены' };
  if (weapon.unitClass !== char.unitClass) {
    return { ok: false, campaign, reason: 'Несовместимый класс вооружения' };
  }
  if (campaign.base.facilities.armory < weapon.requiredArmoryLevel) {
    return {
      ok: false,
      campaign,
      reason: `Требуется Арсенал ур. ${weapon.requiredArmoryLevel}`,
    };
  }

  const alreadyUnlocked = campaign.base.unlockedWeapons.includes(weaponId);
  let nextDct = campaign.base.dct;
  let nextAet = campaign.base.aet;
  let nextUnlocked = campaign.base.unlockedWeapons;

  if (!alreadyUnlocked) {
    if (nextDct < weapon.costDct || nextAet < weapon.costAet) {
      return {
        ok: false,
        campaign,
        reason: `Нужно ${weapon.costDct} DCT и ${weapon.costAet} AET`,
      };
    }
    nextDct -= weapon.costDct;
    nextAet -= weapon.costAet;
    nextUnlocked = [...nextUnlocked, weaponId];
  }

  return {
    ok: true,
    campaign: {
      ...campaign,
      roster: campaign.roster.map((c) =>
        c.id === characterId ? { ...c, equippedWeaponId: weaponId } : c,
      ),
      base: {
        ...campaign.base,
        dct: nextDct,
        aet: nextAet,
        unlockedWeapons: nextUnlocked,
      },
    },
  };
}

export function getDistance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function getUnitRadius(unit: BattleUnit): number {
  return unit.isTank ? TANK_RADIUS : UNIT_RADIUS;
}

function pointInRect(x: number, y: number, r: MapObstacle, pad = 0): boolean {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: MapObstacle,
): boolean {
  // Sample along segment for fast, reliable line-of-sight blocking check
  const steps = Math.max(8, Math.ceil(getDistance(x1, y1, x2, y2) / 14));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    if (pointInRect(px, py, r, 0)) {
      return true;
    }
  }
  return false;
}

export function hasLineOfSight(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  obstacles: MapObstacle[],
  ignoreObstacleIds?: ReadonlySet<string>,
  attackerElevation?: number,
  targetElevation?: number,
): boolean {
  for (const obs of obstacles) {
    if (!obs.blocksSight || obs.destroyed) continue;
    if (ignoreObstacleIds && ignoreObstacleIds.has(obs.id)) continue;
    if (segmentIntersectsRect(ax, ay, bx, by, obs)) {
      return false;
    }
  }
  if (
    typeof attackerElevation === 'number' &&
    typeof targetElevation === 'number' &&
    isSightBlockedByHigherTerrain(ax, ay, attackerElevation, bx, by, targetElevation, obstacles)
  ) {
    return false;
  }
  return true;
}

export function getLadderBasePoint(obs: MapObstacle): { x: number; y: number } {
  const side = obs.ladderSide ?? 'south';
  if (side === 'north') return { x: obs.x + obs.w / 2, y: obs.y - 24 };
  if (side === 'west') return { x: obs.x - 24, y: obs.y + obs.h / 2 };
  if (side === 'east') return { x: obs.x + obs.w + 24, y: obs.y + obs.h / 2 };
  return { x: obs.x + obs.w / 2, y: obs.y + obs.h + 24 };
}

export function isUnitInCrater(unit: BattleUnit, craters: BattleCrater[] = []): boolean {
  if (unit.platformId || unit.insideBuildingId) return false;
  for (const cr of craters) {
    if (getDistance(unit.x, unit.y, cr.x, cr.y) <= cr.radius + (unit.isTank ? 8 : 4)) {
      return true;
    }
  }
  return false;
}

export function getMoraleSurvivabilityBonus(morale: number): {
  damageMult: number;
  reductionPct: number;
  armorBonus: number;
  evasionBonus: number;
} {
  const safe = Math.max(10, Math.min(100, morale));
  const aboveBase = Math.max(0, safe - 50);
  const reductionPct = Math.round((aboveBase / 50) * 32); // up to 32% incoming damage reduction at 100 morale
  const armorBonus = Math.round((aboveBase / 50) * 16);
  const evasionBonus = Math.round((aboveBase / 50) * 12);
  return {
    damageMult: 1 - reductionPct / 100,
    reductionPct,
    armorBonus,
    evasionBonus,
  };
}

function updateFactionMoraleOnKills(
  current: { ardenna: number; imperial: number } | undefined,
  ardennaKillsDelta: number,
  imperialKillsDelta: number,
): { ardenna: number; imperial: number } {
  const base = current ?? { ardenna: 50, imperial: 50 };
  let ardenna = base.ardenna + ardennaKillsDelta * 12 - imperialKillsDelta * 6;
  let imperial = base.imperial + imperialKillsDelta * 12 - ardennaKillsDelta * 6;
  ardenna = Math.max(15, Math.min(100, ardenna));
  imperial = Math.max(15, Math.min(100, imperial));
  return { ardenna, imperial };
}

export function isUnitInCover(
  unit: BattleUnit,
  obstacles: MapObstacle[],
  craters: BattleCrater[] = [],
): boolean {
  if (unit.isTank) return false;
  if (unit.insideBuildingId) return true; // Fortified interior building walls & firing windows!
  if (unit.platformId) return true; // 2nd-floor watchtower parapet railing grants built-in cover
  if (unit.elevation > 0 && getTerrainElevationTierAt(unit.x, unit.y, obstacles) === 0) return true;
  if (isUnitInCrater(unit, craters)) return true; // Barrel explosion crater shelters infantry!
  for (const obs of obstacles) {
    if (!obs.grantsCover || obs.destroyed || obs.kind === 'tower' || obs.kind === 'plateau' || obs.kind === 'ramp') continue;
    // Inside grass/trench or hugging sandbag/wall/building/crate/fence within 30px
    const pad = obs.blocksMovement ? 30 : 4;
    if (pointInRect(unit.x, unit.y, obs, pad)) {
      return true;
    }
  }
  return false;
}

export function isFlankingAttack(attacker: BattleUnit, target: BattleUnit): boolean {
  const angleFromTargetToAttacker = Math.atan2(attacker.y - target.y, attacker.x - target.x);
  const diff = Math.abs(normalizeAngle(angleFromTargetToAttacker - target.facing));
  // Front cone is ~100 deg; outside 95 deg (1.65 rad) counts as flank/rear
  return diff > 1.65;
}

export function isHittingTankRadiator(attacker: BattleUnit, target: BattleUnit): boolean {
  if (!target.isTank) return false;
  const angleFromTargetToAttacker = Math.atan2(attacker.y - target.y, attacker.x - target.x);
  const diff = Math.abs(normalizeAngle(angleFromTargetToAttacker - target.facing));
  // Rear 90-degree arc exposes glowing blue Aetherite radiator!
  return diff > 2.25;
}

export function createBattleState(
  mission: MissionConfig,
  rawCampaign: CampaignState,
  options?: { weatherOverride?: WeatherId; rng?: () => number; difficultyOverride?: DifficultyId },
): BattleState {
  const campaign = normalizeCampaignCustomization(rawCampaign);
  const difficulty: DifficultyId = options?.difficultyOverride ?? campaign.difficulty ?? 'normal';
  const diffPreset = getDifficultyPreset(difficulty);
  const { facilities, activePolicy } = campaign.base;
  const tankCustomization = campaign.tankCustomization;
  const tankBonuses = getTankCustomBonuses(tankCustomization);
  const weather = rollMissionWeather(mission.theme, options?.rng ?? Math.random, options?.weatherOverride);

  const hpMult =
    1 +
    (facilities.intel >= 3 ? 0.25 : facilities.intel >= 2 ? 0.15 : 0) +
    (activePolicy === 'rations' ? 0.2 : 0);
  const dmgMult =
    1 +
    (facilities.armory >= 3 ? 0.12 : 0) +
    (activePolicy === 'munitions' ? 0.15 : 0);
  const accBonus =
    (facilities.training >= 3 ? 10 : 0) +
    (activePolicy === 'counterintel' ? 12 : 0);
  const evaBonus = activePolicy === 'counterintel' ? 10 : 0;
  const extraSecondary =
    (facilities.refinery >= 2 ? 1 : 0) + (activePolicy === 'munitions' ? 1 : 0);

  const obstacles: MapObstacle[] = mission.obstacles.map((o) => ({ ...o, destroyed: false }));

  const playerUnits: BattleUnit[] = mission.playerSpawns.map((spawn) => {
    if (spawn.tankSpec) {
      const spec = spawn.tankSpec;
      const applyCustom = Boolean(spec.useCustomEdelweiss);
      const maxHp =
        Math.round(spec.hp * (1 + (facilities.armory - 1) * 0.1)) +
        (applyCustom ? tankBonuses.hpBonus : 0);
      const maxAp =
        spec.ap +
        (facilities.refinery >= 3 ? 20 : 0) +
        (applyCustom ? tankBonuses.apBonus : 0);
      const secMax =
        (spec.secondaryMaxAmmo ?? 3) +
        extraSecondary +
        (applyCustom ? tankBonuses.extraAmmo : 0);
      const bonusRepairs = facilities.refinery >= 2 ? 1 : 0;

      return {
        id: `p_${spec.id}`,
        characterId: spec.useCustomEdelweiss ? 'edelweiss' : spec.id,
        name: spec.name,
        rank: spec.rank,
        faction: 'ardenna' as const,
        unitClass: 'tank' as const,
        portrait: spec.portrait,
        x: spawn.x,
        y: spawn.y,
        facing: spawn.facing,
        hp: maxHp,
        maxHp,
        ap: maxAp,
        maxAp,
        defense: spec.defense + (applyCustom ? tankBonuses.defenseBonus : 0),
        accuracy: Math.min(
          99,
          spec.accuracy + accBonus + (applyCustom ? tankBonuses.accuracyBonus : 0),
        ),
        evasion: 0,
        vsInfantry: Math.round(
          (spec.vsInfantry + (applyCustom ? tankBonuses.vsInfantryBonus : 0)) * dmgMult,
        ),
        vsArmor: Math.round(
          (spec.vsArmor + (applyCustom ? tankBonuses.vsArmorBonus : 0)) * dmgMult,
        ),
        shots: 1,
        range: spec.range + (applyCustom ? tankBonuses.rangeBonus : 0),
        secondaryLabel: spec.secondaryLabel ?? 'Фугасный снаряд',
        secondaryAmmo: secMax,
        secondaryMaxAmmo: secMax,
        isTank: true,
        isBoss: false,
        alive: true,
        koTimer: 0,
        inCover: false,
        actedCountThisTurn: 0,
        hasFiredThisAction: false,
        attackBuff: 0,
        defenseBuff: 0,
        activePotentialName: null,
        hitFlashTimer: 0,
        recoilTimer: 0,
        walkCycle: 0,
        elevation: getTerrainElevationTierAt(spawn.x, spawn.y, obstacles),
        platformId: null,
        insideBuildingId: null,
        buildingFloor: 0,
        stance: 'standing' as const,
        inventory: { medkit: 1 + bonusRepairs, ammo_pack: 2, mine: 0, sandbag_kit: 0 },
        woundLevel: 'none' as const,
        bleeding: false,
        severedLimbs: [],
      };
    }

    const profile = campaign.roster.find((c) => c.id === spawn.characterId) ?? campaign.roster[0];
    const weapon = getWeaponById(profile.equippedWeaponId);
    const isTank = Boolean(profile.isTank);
    const maxHp =
      Math.round(profile.baseHp * (isTank ? 1 + (facilities.armory - 1) * 0.12 : hpMult)) +
      (isTank ? tankBonuses.hpBonus : 0);
    const maxAp =
      profile.baseAp +
      (isTank && facilities.refinery >= 3 ? 25 : 0) +
      (isTank ? tankBonuses.apBonus : 0);
    const secMax =
      profile.secondaryMaxAmmo + extraSecondary + (isTank ? tankBonuses.extraAmmo : 0);

    const unit: BattleUnit = {
      id: `p_${profile.id}`,
      characterId: profile.id,
      name: profile.name,
      rank: profile.rank,
      faction: 'ardenna',
      unitClass: profile.unitClass,
      portrait: profile.portrait,
      x: spawn.x,
      y: spawn.y,
      facing: spawn.facing,
      hp: maxHp,
      maxHp,
      ap: maxAp,
      maxAp,
      defense: profile.baseDefense + (isTank ? tankBonuses.defenseBonus : 0),
      accuracy: Math.min(
        99,
        profile.baseAccuracy +
          (weapon.tier - 1) * 2 +
          accBonus +
          (isTank ? tankBonuses.accuracyBonus : 0),
      ),
      evasion: profile.baseEvasion + (isTank ? 0 : evaBonus),
      vsInfantry: Math.round((weapon.vsInfantry + (isTank ? tankBonuses.vsInfantryBonus : 0)) * dmgMult),
      vsArmor: Math.round((weapon.vsArmor + (isTank ? tankBonuses.vsArmorBonus : 0)) * dmgMult),
      shots: weapon.shots,
      range: weapon.range + (isTank ? tankBonuses.rangeBonus : 0),
      secondaryLabel: profile.secondaryLabel,
      secondaryAmmo: secMax,
      secondaryMaxAmmo: secMax,
      isTank,
      isBoss: false,
      alive: true,
      koTimer: 0,
      inCover: false,
      actedCountThisTurn: 0,
      hasFiredThisAction: false,
      attackBuff: 0,
      defenseBuff: 0,
      activePotentialName: null,
      hitFlashTimer: 0,
      recoilTimer: 0,
      walkCycle: 0,
      elevation: getTerrainElevationTierAt(spawn.x, spawn.y, obstacles),
      platformId: null,
      insideBuildingId: isTank ? null : (findEnterableBuildingAt(spawn.x, spawn.y, obstacles)?.id ?? null),
      buildingFloor: 0,
      stance: 'standing',
      inventory: ((): UnitInventory => {
        const bonus = facilities.refinery >= 2 ? 1 : 0;
        if (isTank) {
          return { medkit: 1 + bonus, ammo_pack: 2, mine: 0, sandbag_kit: 0 };
        }
        if (profile.unitClass === 'engineer') {
          return { medkit: 2 + bonus, ammo_pack: 2, mine: 2, sandbag_kit: 3 };
        }
        if (profile.unitClass === 'scout') {
          return { medkit: 2, ammo_pack: 1 + bonus, mine: 2, sandbag_kit: 2 };
        }
        return { medkit: 2, ammo_pack: 1 + bonus, mine: 1, sandbag_kit: 2 };
      })(),
      woundLevel: 'none',
      bleeding: false,
      severedLimbs: [],
      skinId: isTank ? undefined : (profile.skinId ?? 'squad7_blue'),
    };
    unit.inCover = isUnitInCover(unit, obstacles, []);
    return unit;
  });

  const isMainChapter = !mission.isSpecialMission && mission.index >= 0 && mission.index < 12;
  const chIdx = isMainChapter ? Math.max(0, Math.min(11, mission.index)) : 0;
  const chVsInf = isMainChapter ? BALANCE.chapterScaling.enemyVsInfantryByChapter[chIdx] : 1.0;
  const chVsArm = isMainChapter ? BALANCE.chapterScaling.enemyVsArmorByChapter[chIdx] : 1.0;
  const chAcc = isMainChapter ? BALANCE.chapterScaling.enemyAccuracyBonusByChapter[chIdx] : 0;
  const chDef = isMainChapter ? BALANCE.chapterScaling.enemyDefenseBonusByChapter[chIdx] : 0;
  const chHp = isMainChapter ? BALANCE.chapterScaling.enemyHpScaleByChapter[chIdx] : 1.0;

  const enemyUnits: BattleUnit[] = mission.enemies.map((e) => {
    const scaledHp = Math.max(40, Math.round(e.hp * chHp * diffPreset.enemyHpMult));
    const scaledDef = Math.max(0, Math.round(e.defense + chDef + diffPreset.enemyDefenseBonus));
    const scaledAcc = Math.max(35, Math.min(98, Math.round(e.accuracy + chAcc + diffPreset.enemyAccuracyBonus)));
    const scaledVsInf = Math.max(8, Math.round(e.vsInfantry * chVsInf * diffPreset.enemyDamageMult));
    const scaledVsArm = Math.max(8, Math.round(e.vsArmor * chVsArm * diffPreset.enemyDamageMult));
    const unit: BattleUnit = {
      id: e.id,
      name: e.name,
      rank: e.rank,
      age: e.age,
      origin: e.origin,
      bio: e.bio,
      faction: 'imperial',
      unitClass: e.unitClass,
      archetype: e.archetype,
      x: e.x,
      y: e.y,
      facing: e.facing,
      hp: scaledHp,
      maxHp: scaledHp,
      ap: e.ap,
      maxAp: e.ap,
      defense: scaledDef,
      accuracy: scaledAcc,
      evasion: e.isTank ? 0 : e.archetype === 'valkyria' ? 18 : 12,
      vsInfantry: scaledVsInf,
      vsArmor: scaledVsArm,
      shots: e.shots,
      range: e.range,
      secondaryLabel: e.isTank
        ? 'Фугасный снаряд'
        : e.isValkyriaBeam
          ? 'Луч Валькирии'
          : (e.antiTankGrenades ?? 0) > 0
            ? 'Противотанковая граната'
            : 'Граната',
      secondaryAmmo: (e.antiTankGrenades ?? 0) > 0 ? (e.antiTankGrenades ?? 2) : 2,
      secondaryMaxAmmo: (e.antiTankGrenades ?? 0) > 0 ? (e.antiTankGrenades ?? 2) : 2,
      isTank: Boolean(e.isTank),
      isBoss: Boolean(e.isBoss),
      isValkyriaBeam: Boolean(e.isValkyriaBeam),
      antiTankGrenades: e.antiTankGrenades ?? 0,
      alive: true,
      koTimer: 0,
      inCover: false,
      actedCountThisTurn: 0,
      hasFiredThisAction: false,
      attackBuff: 0,
      defenseBuff: 0,
      activePotentialName: null,
      hitFlashTimer: 0,
      recoilTimer: 0,
      walkCycle: 0,
      elevation: getTerrainElevationTierAt(e.x, e.y, obstacles),
      platformId: null,
      insideBuildingId: e.isTank ? null : (findEnterableBuildingAt(e.x, e.y, obstacles)?.id ?? null),
      buildingFloor: 0,
      stance: 'standing',
      inventory: {
        medkit: e.isTank ? 1 : e.archetype === 'shocktrooper' || e.archetype === 'scout' ? 2 : 1,
        ammo_pack: 1,
        mine: 0,
        sandbag_kit: 0,
      },
      woundLevel: 'none',
      bleeding: false,
      severedLimbs: [],
    };
    unit.inCover = isUnitInCover(unit, obstacles, []);
    return unit;
  });

  const rawMaxCp =
    mission.baseCp +
    (facilities.intel >= 3 ? 2 : facilities.intel >= 2 ? 1 : 0) +
    (activePolicy === 'counterintel' ? 1 : 0) +
    diffPreset.playerCpBonus;
  const maxCp =
    difficulty === 'story'
      ? Math.max(3, rawMaxCp)
      : Math.max(3, Math.min(BALANCE.chapterScaling.lateChapterPlayerCpCap, rawMaxCp));
  const initialEnemyCp = Math.max(
    2,
    (mission.isTankOnly ? 5 : Math.min(8, 3 + Math.floor((mission.index + 1) / 2))) +
      diffPreset.enemyCpBonus,
  );

  const sideObjectives: BattleSideObjective[] = (mission.sideObjectives ?? []).map((so) => ({
    ...so,
    progress: 0,
    completed: so.kind === 'no_casualties' ? true : false,
  }));

  const secrets: BattleSecret[] = (mission.secrets ?? []).map((s) => ({
    ...s,
    discovered: false,
  }));

  const tacticalCounters: BattleTacticalCounters = {
    highGroundHits: 0,
    obstaclesDestroyed: 0,
    weakpointHits: 0,
    flankOrSniperKills: 0,
    dismemberments: 0,
    bleedHeals: 0,
    secretsFound: 0,
    baseCapturedVictory: false,
  };

  const initialBattle: BattleState = {
    missionId: mission.id,
    missionIndex: mission.index,
    missionTitle: mission.title,
    chapterCode: mission.chapterCode,
    location: mission.location,
    regionLabel: mission.regionLabel,
    objectiveText: mission.objectiveText,
    defeatText: mission.defeatText,
    winConditions: [...mission.winConditions],
    loseConditions: [...mission.loseConditions],
    victoryType: mission.victoryType,
    theme: mission.theme,
    baseAltitudeM: mission.baseAltitudeM ?? getDefaultBaseAltitudeM(mission.theme),
    weather,
    sideObjectives,
    secrets,
    tacticalCounters,
    width: mission.width,
    height: mission.height,
    turn: 1,
    phase: 'player_command',
    cp: maxCp,
    maxCp,
    enemyCp: initialEnemyCp,
    difficulty,
    selectedUnitId: null,
    targetUnitId: null,
    weaponMode: 'primary',
    units: [...playerUnits, ...enemyUnits],
    obstacles,
    camps: mission.camps.map((c) => ({
      ...c,
      initialOwner: c.initialOwner ?? c.owner,
      captureFaction: null,
      captureTurns: 0,
    })),
    mines: (mission.initialMines ?? []).map((m, idx) => ({
      id: `init_mine_${idx}`,
      x: m.x,
      y: m.y,
      ownerFaction: m.faction,
      damage: 145,
      radius: 42,
      triggered: false,
    })),
    craters: [],
    woodDebrisEvents: [],
    tankTurnMoveRemaining: playerUnits.find((u) => u.isTank)?.maxAp ?? BASE_STARTING_AP,
    tankMaxMovePerTurn: playerUnits.find((u) => u.isTank)?.maxAp ?? BASE_STARTING_AP,
    tankTurnMoveByUnit: Object.fromEntries(
      playerUnits.filter((u) => u.isTank).map((u) => [u.id, u.maxAp]),
    ),
    isTankOnly: Boolean(mission.isTankOnly),
    isSpecialMission: Boolean(mission.isSpecialMission),
    tacticalMapImage: mission.tacticalMapImage,
    morale: { ardenna: 50, imperial: 50 },
    ardennaKills: 0,
    imperialKills: 0,
    logs: [
      {
        id: 1,
        turn: 1,
        text: `Операция «${mission.title}» (${weather.name}). ${mission.objectiveText}.`,
        tone: 'objective',
      },
    ],
    effects: [],
    nextEventId: 2,
    outcome: 'ongoing',
    enemiesDefeated: 0,
    totalEnemies: enemyUnits.length,
    damageTaken: 0,
    interceptionCooldown: 0,
    aiThinkingTimer: 0,
    aiActiveEnemyId: null,
    enemyPosture: 'balanced',
    enemyPostureNote: 'Стандартное построение обороны',
    activeShout: null,
    hasTriggeredShoutYet: false,
    bloodDecals: [],
    severedLimbs: [],
    tankCustomization,
    cheats: normalizeCheats(campaign.cheats),
    lastMoveBlockReason: null,
    mapGeometryVersion: mission.mapGeometryVersion ?? MAP_GEOMETRY_VERSION,
    roads: mission.roads ? mission.roads.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p })) })) : [],
    districts: mission.districts ? mission.districts.map((d) => ({ ...d })) : [],
    tacticalArrows: mission.tacticalArrows
      ? mission.tacticalArrows.map((a) => ({ ...a, points: a.points.map((p) => ({ ...p })) }))
      : [],
  };
  resolveUnitOverlaps(initialBattle);
  return initialBattle;
}

/**
 * Checks if `unitId` (Ardenna) stepped near an undiscovered secret on the same floor.
 * Immediately grants tactical & campaign bonuses and emits golden discovery VFX.
 */
export function checkAndDiscoverSecrets(state: BattleState, unitId: string): BattleState {
  const unit = state.units.find((u) => u.id === unitId && u.alive && u.faction === 'ardenna');
  if (!unit || !state.secrets || state.secrets.length === 0) return state;

  let changed = false;
  let nextEventId = state.nextEventId;
  let cpBonus = 0;
  let healAllSquad = false;
  let updatedUnit = { ...unit, inventory: { ...unit.inventory } };
  const extraEffects: BattleEffectEvent[] = [];
  const extraLogs: BattleState['logs'] = [];
  let newlyFoundCount = 0;

  const nextSecrets = state.secrets.map((sec) => {
    if (sec.discovered) return sec;
    if (sec.elevation !== unit.elevation) return sec;
    if (getDistance(unit.x, unit.y, sec.x, sec.y) > 50) return sec;

    changed = true;
    newlyFoundCount++;

    if (sec.kind === 'aether_cache') {
      updatedUnit.ap = Math.min(updatedUnit.maxAp, updatedUnit.ap + 140);
      updatedUnit.secondaryAmmo = Math.min(updatedUnit.secondaryMaxAmmo + 1, updatedUnit.secondaryAmmo + 1);
    } else if (sec.kind === 'intel_dossier') {
      cpBonus += 1;
    } else if (sec.kind === 'prototype_crate') {
      updatedUnit.inventory.medkit += 1;
      updatedUnit.secondaryAmmo = Math.min(updatedUnit.secondaryMaxAmmo + 1, updatedUnit.secondaryAmmo + 1);
      updatedUnit.attackBuff = Math.min(0.65, updatedUnit.attackBuff + 0.2);
    } else if (sec.kind === 'ancient_relic') {
      cpBonus += 1;
      healAllSquad = true;
    }

    extraEffects.push({
      id: nextEventId++,
      kind: 'secret',
      fromX: sec.x,
      fromY: sec.y,
      toX: sec.x,
      toY: sec.y - 36,
      color: '#F5C953',
      label: `СЕКРЕТ: ${sec.title}!`,
      timestamp: Date.now(),
    });
    extraLogs.unshift({
      id: nextEventId++,
      turn: state.turn,
      text: `${unit.name} обнаружил секрет «${sec.title}»! (${sec.tacticalBonusText})`,
      tone: 'potential',
    });

    return { ...sec, discovered: true, discoveredBy: unit.name };
  });

  if (!changed) return state;

  const nextUnits = state.units.map((u) => {
    let cur = u.id === updatedUnit.id ? updatedUnit : u;
    if (healAllSquad && cur.faction === 'ardenna' && cur.alive) {
      cur = {
        ...cur,
        hp: Math.min(cur.maxHp, cur.hp + Math.round(cur.maxHp * 0.25)),
        bleeding: false,
      };
    }
    return cur;
  });

  return {
    ...state,
    cp: Math.min(state.maxCp + 2, state.cp + cpBonus),
    units: nextUnits,
    secrets: nextSecrets,
    tacticalCounters: {
      ...state.tacticalCounters,
      secretsFound: (state.tacticalCounters?.secretsFound ?? 0) + newlyFoundCount,
    },
    effects: [...state.effects, ...extraEffects].slice(-24),
    logs: [...extraLogs, ...state.logs].slice(0, 30),
    nextEventId,
  };
}

export function syncBattleSideObjectives(state: BattleState): BattleState {
  if (!state.sideObjectives || state.sideObjectives.length === 0) return state;
  const c = state.tacticalCounters;
  const anyArdennaDown = state.units.some((u) => u.faction === 'ardenna' && !u.alive);
  let changed = false;
  let nextEventId = state.nextEventId;
  const extraLogs: BattleState['logs'] = [];

  const nextSide = state.sideObjectives.map((so) => {
    let progress = so.progress;
    let completed = so.completed;

    if (so.kind === 'high_ground_shot') {
      progress = c.highGroundHits;
      completed = progress >= so.targetCount;
    } else if (so.kind === 'destroy_obstacles') {
      progress = c.obstaclesDestroyed;
      completed = progress >= so.targetCount;
    } else if (so.kind === 'defeat_count') {
      progress = state.enemiesDefeated;
      completed = progress >= so.targetCount;
    } else if (so.kind === 'weakpoint_hit') {
      progress = c.weakpointHits;
      completed = progress >= so.targetCount;
    } else if (so.kind === 'flank_or_sniper_kill') {
      progress = c.flankOrSniperKills;
      completed = progress >= so.targetCount;
    } else if (so.kind === 'no_casualties') {
      progress = anyArdennaDown ? 0 : 1;
      completed = !anyArdennaDown;
    } else if (so.kind === 'par_turns') {
      progress = state.turn;
      completed = state.turn <= so.targetCount;
    }

    if (completed && !so.completed && so.kind !== 'no_casualties' && so.kind !== 'par_turns') {
      extraLogs.unshift({
        id: nextEventId++,
        turn: state.turn,
        text: `Доп. задание выполнено: «${so.title}» (+${so.rewardDct} DCT, +${so.rewardExp} EXP)!`,
        tone: 'objective',
      });
    }
    if (progress !== so.progress || completed !== so.completed) {
      changed = true;
      return { ...so, progress, completed };
    }
    return so;
  });

  if (!changed) return state;
  return {
    ...state,
    sideObjectives: nextSide,
    logs: [...extraLogs, ...state.logs].slice(0, 30),
    nextEventId,
  };
}

const LIMB_LABELS: Record<DismemberedLimb, string> = {
  leftArm: 'левой руки',
  rightArm: 'правой руки',
  leftLeg: 'левой ноги',
  rightLeg: 'правой ноги',
  head: 'головы',
};

function getUnitCoatHexForTrauma(unit: BattleUnit): number {
  if (unit.faction === 'imperial') return 0x3b2c32;
  return getCharacterSkinById(unit.skinId).coatHex;
}

interface TraumaContext {
  bloodDecals: BloodDecal[];
  severedLimbs: SeveredLimbEvent[];
  effects: BattleEffectEvent[];
  logs: BattleState['logs'];
  turn: number;
  nextId: () => number;
  rng?: () => number;
}

function applyInfantryTrauma(
  unit: BattleUnit,
  damage: number,
  nextHp: number,
  opts: { isExplosive?: boolean; isHighCaliber?: boolean; isCrit?: boolean },
  ctx: TraumaContext,
): { woundLevel: WoundLevel; bleeding: boolean; severedLimbs: DismemberedLimb[] } {
  if (unit.isTank || damage <= 0) {
    return {
      woundLevel: unit.woundLevel,
      bleeding: unit.bleeding,
      severedLimbs: unit.severedLimbs,
    };
  }

  const died = nextHp <= 0;
  const hpRatio = nextHp / Math.max(1, unit.maxHp);
  const dmgRatio = damage / Math.max(1, unit.maxHp);
  const rng = ctx.rng ?? Math.random;

  let woundLevel: WoundLevel = unit.woundLevel;
  let bleeding = unit.bleeding;

  if (died || hpRatio <= 0.45 || dmgRatio >= 0.42) {
    woundLevel = 'critical';
    bleeding = !died;
  } else if (hpRatio <= 0.8 || dmgRatio >= 0.16) {
    woundLevel = woundLevel === 'critical' ? 'critical' : 'wounded';
    bleeding = true;
  }

  // Always drop a ground blood splatter when infantry takes real damage
  const baseRadius = died ? 24 : opts.isExplosive ? 22 : woundLevel === 'critical' ? 18 : 12;
  ctx.bloodDecals.push({
    id: ctx.nextId(),
    x: unit.x + (rng() - 0.5) * 14,
    y: unit.y + (rng() - 0.5) * 14,
    elevation: unit.elevation,
    radius: Math.round(baseRadius + dmgRatio * 10),
    intensity: died || woundLevel === 'critical' ? 1 : 0.72,
  });

  ctx.effects.push({
    id: ctx.nextId(),
    kind: 'blood',
    fromX: unit.x,
    fromY: unit.y,
    toX: unit.x,
    toY: unit.y,
    color: '#A8131A',
    damage,
    isCrit: woundLevel === 'critical',
    label: died ? undefined : woundLevel === 'critical' ? 'ТЯЖ. РАНА · КРОВЬ!' : undefined,
    timestamp: Date.now(),
  });

  // Limb dismemberment occurs STRICTLY from explosive trauma (grenades, shells, rockets, mines, exploding barrels)!
  const severeTrauma =
    Boolean(opts.isExplosive) && (dmgRatio >= 0.34 || hpRatio <= 0.42 || died);

  let severedLimbs = [...unit.severedLimbs];
  if (severeTrauma) {
    const canDecapitate = died && Boolean(opts.isExplosive) && dmgRatio >= 0.62;
    const pool: DismemberedLimb[] = canDecapitate
      ? ['head', 'rightArm', 'leftArm', 'leftLeg', 'rightLeg']
      : ['rightArm', 'leftArm', 'leftLeg', 'rightLeg'];
    const available = pool.filter((l) => !severedLimbs.includes(l));
    if (available.length > 0) {
      const chosen =
        canDecapitate && !severedLimbs.includes('head') && rng() < 0.42
          ? 'head'
          : available[Math.floor(rng() * available.length) % available.length];
      severedLimbs = [...severedLimbs, chosen];
      ctx.severedLimbs.push({
        id: ctx.nextId(),
        x: unit.x,
        y: unit.y,
        elevation: unit.elevation,
        limb: chosen,
        faction: unit.faction,
        coatHex: getUnitCoatHexForTrauma(unit),
        timestamp: Date.now(),
      });
      // Extra arterial blood pool under dismembered unit
      ctx.bloodDecals.push({
        id: ctx.nextId(),
        x: unit.x + (rng() - 0.5) * 18,
        y: unit.y + (rng() - 0.5) * 18,
        elevation: unit.elevation,
        radius: 28,
        intensity: 1,
      });
      ctx.effects.push({
        id: ctx.nextId(),
        kind: 'dismember',
        fromX: unit.x,
        fromY: unit.y,
        toX: unit.x,
        toY: unit.y,
        color: '#8F0C12',
        isCrit: true,
        label: chosen === 'head' ? 'КРИТ. РАЗРЫВ!' : `ОТРЫВ: ${LIMB_LABELS[chosen].toUpperCase()}!`,
        timestamp: Date.now(),
      });
      ctx.logs.unshift({
        id: ctx.nextId(),
        turn: ctx.turn,
        text: `${unit.name} получил тяжёлое ранение с отрывом ${LIMB_LABELS[chosen]}!`,
        tone: unit.faction === 'imperial' ? 'player' : 'enemy',
      });
    }
  }

  return { woundLevel, bleeding, severedLimbs };
}

function applyBleedingTick(state: BattleState, faction: 'ardenna' | 'imperial'): BattleState {
  if (faction === 'ardenna' && isCheatActive(state.cheats, 'godMode')) {
    return state;
  }
  let nextEventId = state.nextEventId;
  const nextBloodDecals = [...state.bloodDecals];
  const nextEffects = [...state.effects];
  const nextLogs = [...state.logs];
  let anyBled = false;

  const nextUnits = state.units.map((u) => {
    if (!u.alive || u.isTank || u.faction !== faction || !u.bleeding) return u;
    anyBled = true;
    const bleedDmg = Math.max(8, Math.round(u.maxHp * (u.woundLevel === 'critical' ? 0.1 : 0.07)));
    const nextHp = Math.max(1, u.hp - bleedDmg);
    nextBloodDecals.push({
      id: nextEventId++,
      x: u.x,
      y: u.y,
      elevation: u.elevation,
      radius: 13,
      intensity: 0.78,
    });
    nextEffects.push({
      id: nextEventId++,
      kind: 'blood',
      fromX: u.x,
      fromY: u.y,
      toX: u.x,
      toY: u.y,
      color: '#9E141B',
      damage: bleedDmg,
      label: `КРОВОТЕЧЕНИЕ -${bleedDmg}`,
      timestamp: Date.now(),
    });
    nextLogs.unshift({
      id: nextEventId++,
      turn: state.turn,
      text: `${u.name} теряет кровь (-${bleedDmg} HP) — требуется аптечка!`,
      tone: faction === 'ardenna' ? 'enemy' : 'info',
    });
    return {
      ...u,
      hp: nextHp,
      woundLevel: nextHp / u.maxHp <= 0.45 ? ('critical' as WoundLevel) : u.woundLevel,
    };
  });

  if (!anyBled) return state;
  return {
    ...state,
    units: nextUnits,
    bloodDecals: nextBloodDecals.slice(-60),
    effects: nextEffects.slice(-24),
    logs: nextLogs.slice(0, 30),
    nextEventId,
  };
}

export function getUnitCpCost(unit: BattleUnit, isTankOnly?: boolean): number {
  if (isTankOnly) return 1;
  return unit.isTank ? 2 : 1;
}

export function selectUnitForAction(
  state: BattleState,
  unitId: string,
  campaign?: CampaignState,
): BattleState {
  if (state.phase !== 'player_command' || state.outcome !== 'ongoing') return state;
  const unit = state.units.find((u) => u.id === unitId && u.faction === 'ardenna' && u.alive);
  if (!unit) return state;

  const cost = isCheatActive(state.cheats, 'infiniteCp') ? 0 : getUnitCpCost(unit, state.isTankOnly);
  if (state.cp < cost) return state;

  // Diminishing AP if same unit acts repeatedly in one turn (authentic Valkyria rule)
  const infiniteApOn = isCheatActive(state.cheats, 'infiniteAp');
  const fatigueMult = infiniteApOn ? 1 : unit.actedCountThisTurn === 0 ? 1 : unit.actedCountThisTurn === 1 ? 0.72 : 0.5;
  let refreshedAp = Math.round(unit.maxAp * fatigueMult);
  let triggeredPotential: string | null = null;
  let potAtk = 0;
  let potDef = 0;

  // Check character potentials
  if (campaign && unit.characterId) {
    const profile = campaign.roster.find((c) => c.id === unit.characterId);
    if (profile) {
      const unlocked = profile.potentials.filter((p) => p.unlockLevel <= profile.level);
      for (const pot of unlocked) {
        let triggers = false;
        if (pot.id === 'pot_viktor_1') {
          triggers = state.units.some(
            (other) =>
              other.id !== unit.id &&
              other.faction === 'ardenna' &&
              other.alive &&
              getDistance(unit.x, unit.y, other.x, other.y) <= 185,
          );
        } else if (pot.id === 'pot_alisa_1') {
          triggers = true;
        } else if (pot.id === 'pot_alisa_3') {
          triggers = unit.hp / unit.maxHp < 0.65;
        } else if (pot.id === 'pot_roland_1') {
          triggers = state.units.some((e) => e.faction === 'imperial' && e.alive && e.isTank);
        } else if (pot.id === 'pot_elena_1') {
          triggers = true;
        } else if (pot.id === 'pot_martha_1') {
          triggers = true;
        } else if (pot.id === 'pot_tank_2') {
          triggers = unit.hp / unit.maxHp >= 0.7;
        }
        if (triggers) {
          triggeredPotential = pot.name;
          if (pot.apBonus) refreshedAp += pot.apBonus;
          if (pot.atkBonus) potAtk = Math.max(potAtk, pot.atkBonus);
          if (pot.defBonus) potDef = Math.max(potDef, pot.defBonus);
          break;
        }
      }
    }
  }

  let nextEventId = state.nextEventId;
  const nextLogs = [...state.logs];
  const nextEffects = [...state.effects];

  if (triggeredPotential) {
    nextLogs.unshift({
      id: nextEventId++,
      turn: state.turn,
      text: `${unit.name}: активирован потенциал «${triggeredPotential}»!`,
      tone: 'potential',
    });
    nextEffects.push({
      id: nextEventId++,
      kind: 'potential',
      fromX: unit.x,
      fromY: unit.y,
      toX: unit.x,
      toY: unit.y - 34,
      color: '#D4A14A',
      label: `Потенциал: ${triggeredPotential}`,
      timestamp: Date.now(),
    });
  }

  // Enforce hard per-turn driving distance cap for each player tank even across multiple CP activations!
  let selectedTankBudget = state.tankTurnMoveRemaining;
  if (unit.isTank && unit.faction === 'ardenna' && !infiniteApOn) {
    const turnBudget =
      state.tankTurnMoveByUnit?.[unit.id] ?? state.tankTurnMoveRemaining ?? unit.maxAp;
    selectedTankBudget = Math.max(0, Math.round(turnBudget));
    refreshedAp = Math.min(refreshedAp, selectedTankBudget);
  }

  return {
    ...state,
    phase: 'player_action',
    cp: state.cp - cost,
    tankTurnMoveRemaining: unit.isTank ? selectedTankBudget : state.tankTurnMoveRemaining,
    selectedUnitId: unit.id,
    targetUnitId: null,
    weaponMode: 'primary',
    logs: nextLogs.slice(0, 30),
    effects: nextEffects.slice(-20),
    nextEventId,
    units: state.units.map((u) =>
      u.id === unit.id
        ? {
            ...u,
            ap: refreshedAp,
            actedCountThisTurn: u.actedCountThisTurn + 1,
            hasFiredThisAction: false,
            activePotentialName: triggeredPotential,
            attackBuff: Math.max(u.attackBuff, potAtk),
            defenseBuff: Math.max(u.defenseBuff, potDef),
          }
        : u,
    ),
  };
}

export function returnToCommandMode(state: BattleState): BattleState {
  if (state.phase !== 'player_action' && state.phase !== 'player_target') return state;
  return {
    ...state,
    phase: 'player_command',
    selectedUnitId: null,
    targetUnitId: null,
    weaponMode: 'primary',
  };
}

export function moveUnitStep(
  state: BattleState,
  unitId: string,
  dirX: number,
  dirY: number,
  dt: number,
  triggerInterception = true,
  speedScale = 1,
): { state: BattleState; movedDistance: number; interceptedBy?: string } {
  const safeTotalDt = Math.max(0, dt);
  if (safeTotalDt <= 0) return { state, movedDistance: 0 };

  // Frame-rate independence (15–144 FPS): sub-step large frame deltas so tank turning arcs,
  // wall sliding, mine triggers, and AP spending are identical at 15 FPS and 144 FPS.
  if (safeTotalDt > 0.025) {
    const substeps = Math.min(64, Math.ceil(safeTotalDt / 0.025));
    const subDt = safeTotalDt / substeps;
    let curState = state;
    let totalMoved = 0;
    let firstInterceptor: string | undefined;
    for (let i = 0; i < substeps; i++) {
      const res = moveUnitStep(curState, unitId, dirX, dirY, subDt, triggerInterception, speedScale);
      curState = res.state;
      totalMoved += res.movedDistance;
      if (res.interceptedBy && !firstInterceptor) {
        firstInterceptor = res.interceptedBy;
      }
      const afterUnit = curState.units.find((u) => u.id === unitId);
      if (!afterUnit || !afterUnit.alive || afterUnit.ap <= 0) {
        break;
      }
    }
    return { state: curState, movedDistance: totalMoved, interceptedBy: firstInterceptor };
  }

  const unit = state.units.find((u) => u.id === unitId && u.alive);
  if (!unit || unit.ap <= 0) return { state, movedDistance: 0 };

  const mag = Math.hypot(dirX, dirY);
  if (mag < 0.001) return { state, movedDistance: 0 };

  const nx = dirX / mag;
  const ny = dirY / mag;
  const desiredFacing = Math.atan2(ny, nx);

  // Heavy tanks steer smoothly rather than snapping facing instantaneously
  let nextFacing = desiredFacing;
  let moveDirX = nx;
  let moveDirY = ny;
  let turnSpeedMult = 1;

  let tankReverseGear = false;
  let tankAngleDiff = 0;
  let tankAppliedTurn = 0;

  if (unit.isTank) {
    const fwdDot = nx * Math.cos(unit.facing) + ny * Math.sin(unit.facing);
    const maxTurn = BALANCE.movement.tankTurnSpeedRadPerSec * safeTotalDt;
    if (fwdDot < -0.55) {
      // Engage authentic tank reverse gear: translate backward along hull with gentle steering
      // instead of attempting a 180-degree spin into adjacent walls or cliff corners.
      tankReverseGear = true;
      const rearFacing = normalizeAngle(unit.facing + Math.PI);
      const revDiff = normalizeAngle(desiredFacing - rearFacing);
      tankAngleDiff = revDiff;
      tankAppliedTurn = Math.max(-maxTurn * 0.65, Math.min(maxTurn * 0.65, revDiff));
      nextFacing = normalizeAngle(unit.facing + tankAppliedTurn);
      turnSpeedMult = 0.78;
      moveDirX = -Math.cos(nextFacing);
      moveDirY = -Math.sin(nextFacing);
    } else {
      const angleDiff = normalizeAngle(desiredFacing - unit.facing);
      tankAngleDiff = angleDiff;
      const appliedTurn = Math.max(-maxTurn, Math.min(maxTurn, angleDiff));
      tankAppliedTurn = appliedTurn;
      nextFacing = normalizeAngle(unit.facing + appliedTurn);

      // Move along the smoothly steered hull heading when turning gently,
      // slowing smoothly during tight pivots so movement never jerks sideways
      const align = Math.cos(Math.min(Math.PI, Math.abs(angleDiff)));
      turnSpeedMult = 0.32 + 0.68 * Math.max(0, (align + 1) * 0.5);
      moveDirX = Math.cos(nextFacing);
      moveDirY = Math.sin(nextFacing);
    }
  }

  const maxSpeedScale = unit.isTank ? 1 : 1.18;
  const clampedScale = Math.max(0.15, Math.min(maxSpeedScale, speedScale));
  const stanceSpeedMult =
    unit.isTank
      ? 1
      : unit.stance === 'prone'
        ? BALANCE.movement.proneSpeedMultiplier
        : unit.stance === 'crouching'
          ? BALANCE.movement.crouchSpeedMultiplier
          : 1;
  const hasLegSevered =
    !unit.isTank &&
    (unit.severedLimbs.includes('leftLeg') || unit.severedLimbs.includes('rightLeg'));
  const woundSpeedMult =
    unit.isTank
      ? 1
      : hasLegSevered
        ? 0.62
        : unit.woundLevel === 'critical'
          ? BALANCE.movement.criticalWoundSpeedMultiplier
          : unit.woundLevel === 'wounded'
            ? BALANCE.movement.woundedSpeedMultiplier
            : 1;
  const weatherSpeedMult = unit.isTank ? 1 : (state.weather?.apSpeedMultiplier ?? 1);
  const tankInCrater = unit.isTank && isUnitInCrater(unit, state.craters ?? []);
  const craterSpeedMult = tankInCrater ? 0.48 : 1;
  const unitInfiniteAp = unit.faction === 'ardenna' && isCheatActive(state.cheats, 'infiniteAp');
  const unitGodMode = unit.faction === 'ardenna' && isCheatActive(state.cheats, 'godMode');
  const effectiveUnitAp = unitInfiniteAp ? Math.max(unit.ap, unit.maxAp, 90) : unit.ap;
  const tankBudgetCap =
    unit.isTank && unit.faction === 'ardenna' && !unitInfiniteAp
      ? Math.max(
          0,
          state.tankTurnMoveByUnit?.[unit.id] ?? state.tankTurnMoveRemaining ?? effectiveUnitAp,
        )
      : effectiveUnitAp;
  const availableBudgetAp = Math.min(effectiveUnitAp, tankBudgetCap);
  const availableDist = availableBudgetAp / AP_COST_PER_PIXEL;
  if (availableDist <= 0.05) return { state, movedDistance: 0 };

  const baseSpeed =
    (unit.isTank ? BALANCE.movement.tankSpeedPxPerSec : BALANCE.movement.infantrySpeedPxPerSec) *
    stanceSpeedMult *
    woundSpeedMult *
    weatherSpeedMult *
    craterSpeedMult;
  const stepDist = Math.min(availableDist, baseSpeed * turnSpeedMult * clampedScale * dt);

  const radius = getUnitRadius(unit);
  let targetX = Math.max(radius + 10, Math.min(state.width - radius - 10, unit.x + moveDirX * stepDist));
  let targetY = Math.max(radius + 10, Math.min(state.height - radius - 10, unit.y + moveDirY * stepDist));

  const nextObstacles = state.obstacles.map((o) => ({ ...o }));
  let nextUnits = state.units.map((u) => ({ ...u }));
  let nextMines = state.mines.map((m) => ({ ...m }));
  const nextCraters = [...(state.craters ?? [])];
  const nextWoodDebris = [...(state.woodDebrisEvents ?? [])];
  const nextBloodDecals = [...state.bloodDecals];
  const nextSeveredLimbs = [...state.severedLimbs];
  const extraEffects: BattleEffectEvent[] = [];
  const extraLogs: BattleState['logs'] = [];
  let nextEventId = state.nextEventId;
  let extraEnemiesDefeated = 0;
  let extraImperialKills = 0;
  let extraDamageTaken = 0;

  let nextInsideBuildingId: string | null = unit.insideBuildingId ?? null;
  let nextBuildingFloor: number = unit.buildingFloor ?? 0;
  let nextElevation: number = unit.elevation;

  // 1. Elevated watchtower movement stays cleanly on the platform deck
  if (unit.platformId && !nextInsideBuildingId) {
    const plat = nextObstacles.find((o) => o.id === unit.platformId && !o.destroyed);
    if (plat) {
      targetX = Math.max(plat.x + 12, Math.min(plat.x + plat.w - 12, targetX));
      targetY = Math.max(plat.y + 12, Math.min(plat.y + plat.h - 12, targetY));
    }
  } else if (nextInsideBuildingId) {
    // 2. Movement INSIDE an enterable building (confined by interior walls; Floor 1 can walk out through doorway!)
    const bld = nextObstacles.find((o) => o.id === nextInsideBuildingId && !o.destroyed);
    if (bld) {
      const margin = 13;
      const inDoorCorridor =
        nextBuildingFloor === 0 && isPointInDoorwayCorridor(targetX, targetY, bld, 10);
      if (inDoorCorridor) {
        // Walking cleanly out through the open doorway!
        const outsideNow = !pointInRect(targetX, targetY, bld, -4);
        if (outsideNow) {
          nextInsideBuildingId = null;
          nextBuildingFloor = 0;
          nextElevation = getTerrainElevationTierAt(targetX, targetY, nextObstacles);
          extraLogs.unshift({
            id: nextEventId++,
            turn: state.turn,
            text: `${unit.name} вышел из здания «${bld.label ?? 'строение'}».`,
            tone: unit.faction === 'ardenna' ? 'player' : 'enemy',
          });
        }
      } else {
        targetX = Math.max(bld.x + margin, Math.min(bld.x + bld.w - margin, targetX));
        targetY = Math.max(bld.y + margin, Math.min(bld.y + bld.h - margin, targetY));
      }
      // Prevent overlapping another unit on the exact same floor inside the room
      for (let i = 0; i < nextUnits.length; i++) {
        const other = nextUnits[i];
        if (
          other.id === unit.id ||
          !other.alive ||
          other.insideBuildingId !== nextInsideBuildingId ||
          (other.buildingFloor ?? 0) !== nextBuildingFloor
        ) {
          continue;
        }
        const minSep = radius + getUnitRadius(other) - 4;
        if (getDistance(targetX, targetY, other.x, other.y) < minSep) {
          return { state, movedDistance: 0 };
        }
      }
    } else {
      nextInsideBuildingId = null;
      nextBuildingFloor = 0;
    }
  } else {
    const unitFp = getUnitFootprint(unit);
    let lastBlockReason: string | null = null;

    // Unified pose check using exact infantry circle / tank OBB (SAT), continuous elevation & doorway corridor!
    const poseCollidesAt = (
      fromX: number,
      fromY: number,
      px: number,
      py: number,
      poseFacing: number,
      applyCrush: boolean,
    ): boolean => {
      // Map edge clearance for full unit footprint
      const edgeMargin = BALANCE.colliders.mapEdgeMarginPx;
      const halfSpanX =
        unitFp.shape === 'obb'
          ? unitFp.halfLength * Math.abs(Math.cos(poseFacing)) +
            unitFp.halfWidth * Math.abs(Math.sin(poseFacing))
          : unitFp.radius;
      const halfSpanY =
        unitFp.shape === 'obb'
          ? unitFp.halfLength * Math.abs(Math.sin(poseFacing)) +
            unitFp.halfWidth * Math.abs(Math.cos(poseFacing))
          : unitFp.radius;
      if (
        px - halfSpanX < edgeMargin ||
        px + halfSpanX > state.width - edgeMargin ||
        py - halfSpanY < edgeMargin ||
        py + halfSpanY > state.height - edgeMargin
      ) {
        lastBlockReason = 'blocked_bounds';
        return true;
      }

      // Sheer cliff faces between elevation tiers block movement unless transitioning via a ramp!
      if (isBlockedByElevationCliff(fromX, fromY, px, py, nextObstacles)) {
        lastBlockReason = 'blocked_cliff';
        return true;
      }

      const targetTerrain = getContinuousTerrainLevelAt(px, py, nextObstacles);
      const onBridge = isPointOnBridge(px, py, nextObstacles, 2);

      // For tanks, prevent hull corners from hanging over sheer cliffs (> 0.72 tier drop)
      if (unit.isTank && !onBridge && !targetTerrain.onRamp) {
        const c = Math.cos(poseFacing);
        const s = Math.sin(poseFacing);
        const hl = unitFp.halfLength * 0.55;
        const hw = unitFp.halfWidth * 0.55;
        const corners = [
          [px + c * hl - s * hw, py + s * hl + c * hw],
          [px + c * hl + s * hw, py + s * hl - c * hw],
          [px - c * hl - s * hw, py - s * hl + c * hw],
          [px - c * hl + s * hw, py - s * hl - c * hw],
        ];
        for (const [cx, cy] of corners) {
          if (isPointOnBridge(cx, cy, nextObstacles, 2)) continue;
          const ct = getContinuousTerrainLevelAt(cx, cy, nextObstacles);
          if (Math.abs(ct.level - targetTerrain.level) > 0.72 && !ct.onRamp) {
            lastBlockReason = 'blocked_cliff';
            return true;
          }
        }
      }

      // Check chasm & water support points using the EXACT same sampling as validateUnitPlacement
      // (eliminates infantry rotating-square drift at chasm/bridge edges and matches A* 1:1!)
      const supportPts = getFootprintSamplePoints(
        unitFp,
        px,
        py,
        poseFacing,
        unit.isTank ? 0.62 : 0.55,
      );
      for (const pt of supportPts) {
        if (!isPointOnBridge(pt.x, pt.y, nextObstacles, 3) && isPointInChasm(pt.x, pt.y, nextObstacles, -2)) {
          lastBlockReason = 'blocked_chasm';
          return true;
        }
      }

      for (const obs of nextObstacles) {
        if (!obs.blocksMovement || obs.destroyed) continue;
        // Chasms are already checked above with full per-corner bridge awareness!
        if (obs.kind === 'chasm') {
          continue;
        }
        // Bridges & stone viaducts carry units safely across rivers even during approach!
        if (obs.kind === 'water') {
          const waterRect = obstacleToAabb(obs, 0);
          const anyUnsupportedInWater = supportPts.some(
            (pt) =>
              !isPointOnBridge(pt.x, pt.y, nextObstacles, 3) &&
              pt.x >= waterRect.minX &&
              pt.x <= waterRect.maxX &&
              pt.y >= waterRect.minY &&
              pt.y <= waterRect.maxY,
          );
          if (!anyUnsupportedInWater) {
            continue;
          }
          lastBlockReason = 'blocked_water';
          return true;
        }
        // Respect elevation tier of low cover/destructibles on other terraces
        const isLowProp =
          obs.kind === 'sandbag' ||
          obs.kind === 'crate' ||
          obs.kind === 'barrel' ||
          obs.kind === 'fence';
        if (isLowProp && Math.abs((obs.elevationLevel ?? 0) - targetTerrain.level) >= 0.85) {
          continue;
        }
        // Infantry can walk straight into an enterable building through its open doorway!
        if (!unit.isTank && obs.kind === 'building' && obs.enterable) {
          if (isPointInDoorwayCorridor(px, py, obs, 10)) {
            continue;
          }
        }

        const trim = obs.kind === 'sandbag' || obs.kind === 'fence' ? 2 : 0;
        const rect = obstacleToAabb(obs, trim);
        if (footprintIntersectsAabb(unitFp, px, py, poseFacing, rect)) {
          if (unit.isTank && (obs.destructibleByTank || obs.isWooden)) {
            if (applyCrush) {
              obs.destroyed = true;
              obs.hp = 0;
              const cx = obs.x + obs.w / 2;
              const cy = obs.y + obs.h / 2;
              if (obs.explosive) {
                nextCraters.push({
                  id: `crater_${nextEventId++}`,
                  x: cx,
                  y: cy,
                  radius: 46,
                });
                extraEffects.push({
                  id: nextEventId++,
                  kind: 'explosion',
                  fromX: px,
                  fromY: py,
                  toX: cx,
                  toY: cy,
                  color: '#FF7733',
                  label: 'ВЗРЫВ БОЧКИ · ВОРОНКА!',
                  timestamp: Date.now(),
                });
                extraLogs.unshift({
                  id: nextEventId++,
                  turn: state.turn,
                  text: `${unit.name} раздавил «${obs.label ?? 'бочки'}» — взрыв оставил глубокую воронку!`,
                  tone: 'info',
                });
              } else if (obs.isWooden || obs.kind === 'crate' || obs.kind === 'fence') {
                nextWoodDebris.push({
                  id: nextEventId++,
                  x: cx,
                  y: cy,
                  w: obs.w,
                  h: obs.h,
                  dirX: moveDirX,
                  dirY: moveDirY,
                  kind: obs.kind,
                  timestamp: Date.now(),
                });
                extraEffects.push({
                  id: nextEventId++,
                  kind: 'wood_smash',
                  fromX: px,
                  fromY: py,
                  toX: cx,
                  toY: cy,
                  color: '#D4A564',
                  label: `ТАРАН: ${(obs.label ?? 'ПОСТРОЙКА').toUpperCase()} В ЩЕПКИ!`,
                  timestamp: Date.now(),
                });
                extraLogs.unshift({
                  id: nextEventId++,
                  turn: state.turn,
                  text: `${unit.name} протаранил деревянную постройку «${obs.label ?? 'укрепление'}», разнеся её в щепки!`,
                  tone: unit.faction === 'ardenna' ? 'player' : 'enemy',
                });
              } else {
                extraEffects.push({
                  id: nextEventId++,
                  kind: 'shot',
                  fromX: px,
                  fromY: py,
                  toX: cx,
                  toY: cy,
                  color: '#C8B088',
                  label: 'СМЯТО ТАНКОМ',
                  timestamp: Date.now(),
                });
              }
            }
            continue;
          }
          lastBlockReason =
            obs.kind === 'building' || obs.kind === 'tower'
              ? 'blocked_building'
              : obs.kind === 'wall'
                ? 'blocked_wall'
                : 'blocked_obstacle';
          return true;
        }
      }

      // Unit-to-unit overlap using exact circle/OBB footprints & continuous elevation separation!
      for (let i = 0; i < nextUnits.length; i++) {
        const other = nextUnits[i];
        if (other.id === unit.id || !other.alive || other.insideBuildingId) continue;
        const otherElev = other.platformId
          ? other.elevation
          : getContinuousTerrainLevelAt(other.x, other.y, nextObstacles).level;
        if (Math.abs(otherElev - targetTerrain.level) >= BALANCE.colliders.unitVerticalSeparationTiers) {
          continue;
        }
        const otherFp = getUnitFootprint(other);
        if (unitFootprintsOverlap(unitFp, px, py, poseFacing, otherFp, other.x, other.y, other.facing)) {
          if (unit.isTank && !other.isTank && other.faction !== unit.faction) {
            if (applyCrush) {
              const crushDmg = Math.max(other.hp, 260);
              const trauma = applyInfantryTrauma(
                other,
                crushDmg,
                0,
                { isExplosive: false, isCrit: true },
                {
                  bloodDecals: nextBloodDecals,
                  severedLimbs: nextSeveredLimbs,
                  effects: extraEffects,
                  logs: extraLogs,
                  turn: state.turn,
                  nextId: () => nextEventId++,
                },
              );
              nextUnits[i] = {
                ...other,
                hp: 0,
                alive: false,
                koTimer: 1,
                hitFlashTimer: 0.4,
                woundLevel: trauma.woundLevel,
                bleeding: false,
                severedLimbs: trauma.severedLimbs,
              };
              if (other.faction === 'imperial') extraEnemiesDefeated++;
              else {
                extraImperialKills++;
                extraDamageTaken += crushDmg;
              }
              extraEffects.push({
                id: nextEventId++,
                kind: 'crush',
                fromX: px,
                fromY: py,
                toX: other.x,
                toY: other.y,
                color: '#B81B22',
                damage: crushDmg,
                isCrit: true,
                label: `РАЗДАВЛЕН ТАНКОМ! -${crushDmg}`,
                timestamp: Date.now(),
              });
              extraEffects.push({
                id: nextEventId++,
                kind: 'ko',
                fromX: other.x,
                fromY: other.y,
                toX: other.x,
                toY: other.y,
                color: other.faction === 'imperial' ? '#C43832' : '#2C5C8A',
                label: 'ВЫВЕДЕН ИЗ СТРОЯ',
                timestamp: Date.now(),
              });
              extraLogs.unshift({
                id: nextEventId++,
                turn: state.turn,
                text: `${unit.name} раздавил гусеницами ${other.name}!`,
                tone: unit.faction === 'ardenna' ? 'player' : 'enemy',
              });
            }
            continue;
          }
          lastBlockReason = 'blocked_unit';
          return true;
        }
      }
      return false;
    };

    // Full sub-stepped swept-segment check (prevents tunneling thin walls, corner cutting, & OBB rotation clips!)
    const sweepTo = (
      sx: number,
      sy: number,
      ex: number,
      ey: number,
      sFacing: number,
      eFacing: number,
      applyCrush: boolean,
    ): { x: number; y: number; completed: boolean } => {
      const segDist = Math.hypot(ex - sx, ey - sy);
      const fDiff = normalizeAngle(eFacing - sFacing);
      const spatialSteps = Math.ceil(segDist / BALANCE.colliders.sweepStepPx);
      const angularSteps = unit.isTank
        ? Math.ceil(Math.abs(fDiff) / BALANCE.colliders.rotationSweepStepRad)
        : 1;
      const subSteps = Math.max(1, spatialSteps, angularSteps);
      let curX = sx;
      let curY = sy;
      for (let step = 1; step <= subSteps; step++) {
        const t = step / subSteps;
        const nx = sx + (ex - sx) * t;
        const ny = sy + (ey - sy) * t;
        const nf = normalizeAngle(sFacing + fDiff * t);
        if (poseCollidesAt(curX, curY, nx, ny, nf, applyCrush)) {
          return { x: curX, y: curY, completed: false };
        }
        curX = nx;
        curY = ny;
      }
      return { x: curX, y: curY, completed: true };
    };

    const primarySweep = sweepTo(unit.x, unit.y, targetX, targetY, unit.facing, nextFacing, true);
    if (primarySweep.completed) {
      targetX = primarySweep.x;
      targetY = primarySweep.y;
    } else {
      // Smooth tangential sliding (axis-aligned, keep-facing hull escape for tanks near walls, + ±30° / ±55° glide)
      const baseAngle = Math.atan2(targetY - unit.y, targetX - unit.x);
      const remDist = Math.max(
        0,
        Math.hypot(targetX - unit.x, targetY - unit.y) -
          Math.hypot(primarySweep.x - unit.x, primarySweep.y - unit.y),
      );
      const candidates: { tx: number; ty: number; tf: number }[] = [
        { tx: targetX, ty: primarySweep.y, tf: nextFacing },
        { tx: primarySweep.x, ty: targetY, tf: nextFacing },
      ];
      if (unit.isTank) {
        // Keep current hull heading to glide clear of adjacent walls/cliffs before rotating
        const fwdDot = nx * Math.cos(unit.facing) + ny * Math.sin(unit.facing);
        const primarySign = tankReverseGear || fwdDot < -0.25 ? -1 : 1;
        const hullCos = Math.cos(unit.facing);
        const hullSin = Math.sin(unit.facing);
        const pullDist = Math.max(stepDist, Math.min(availableDist, baseSpeed * 0.72 * clampedScale * dt));
        // 1) Straight hull-locked slide along intended forward/reverse direction
        candidates.unshift({
          tx: primarySweep.x + hullCos * pullDist * primarySign,
          ty: primarySweep.y + hullSin * pullDist * primarySign,
          tf: unit.facing,
        });
        // 2) Gentle half-turn arc (reduces OBB corner swing near tight walls/cliffs)
        if (Math.abs(tankAppliedTurn) > 0.01) {
          const halfFacing = normalizeAngle(unit.facing + tankAppliedTurn * 0.45);
          const dirSign = tankReverseGear ? -1 : 1;
          candidates.push({
            tx: primarySweep.x + Math.cos(halfFacing) * stepDist * dirSign,
            ty: primarySweep.y + Math.sin(halfFacing) * stepDist * dirSign,
            tf: halfFacing,
          });
        }
        // 3) Axis-aligned hull-locked slides
        candidates.push({
          tx: targetX,
          ty: primarySweep.y,
          tf: unit.facing,
        });
        candidates.push({
          tx: primarySweep.x,
          ty: targetY,
          tf: unit.facing,
        });
        // 4) Opposite hull-locked relief pullout when blocked while trying to turn away from a corner
        if (Math.abs(tankAngleDiff) > 0.32 || tankReverseGear) {
          candidates.push({
            tx: primarySweep.x - hullCos * pullDist * primarySign,
            ty: primarySweep.y - hullSin * pullDist * primarySign,
            tf: unit.facing,
          });
        }
      }
      for (const deg of [30, -30, 55, -55]) {
        const a = baseAngle + (deg * Math.PI) / 180;
        const len = remDist * Math.cos((deg * Math.PI) / 180);
        if (len > 0.5) {
          candidates.push({
            tx: primarySweep.x + Math.cos(a) * len,
            ty: primarySweep.y + Math.sin(a) * len,
            tf: unit.isTank ? nextFacing : a,
          });
          if (unit.isTank) {
            candidates.push({
              tx: primarySweep.x + Math.cos(a) * len,
              ty: primarySweep.y + Math.sin(a) * len,
              tf: unit.facing,
            });
          }
        }
      }
      let bestX = primarySweep.x;
      let bestY = primarySweep.y;
      let bestFacing = nextFacing;
      let bestDist = Math.hypot(primarySweep.x - unit.x, primarySweep.y - unit.y);
      for (const c of candidates) {
        const test = sweepTo(primarySweep.x, primarySweep.y, c.tx, c.ty, unit.facing, c.tf, false);
        const totalD = Math.hypot(test.x - unit.x, test.y - unit.y);
        if (totalD > bestDist + 0.35) {
          const applied = sweepTo(primarySweep.x, primarySweep.y, test.x, test.y, unit.facing, c.tf, true);
          bestX = applied.x;
          bestY = applied.y;
          bestFacing = c.tf;
          bestDist = Math.hypot(bestX - unit.x, bestY - unit.y);
        }
      }
      targetX = bestX;
      targetY = bestY;
      nextFacing = bestFacing;

      if (bestDist < 0.05) {
        // Check in-place tank hull rotation with full swept OBB clearance!
        const appliedTurn = normalizeAngle(nextFacing - unit.facing);
        if (unit.isTank && Math.abs(appliedTurn) > 0.001) {
          const rotCheck = canUnitRotateToFacing(unit, nextFacing, state);
          if (rotCheck.valid) {
            const pivotCost = calculateMovementCost({
              unit,
              waypoints: [],
              obstacles: nextObstacles,
              craters: nextCraters,
              infiniteAp: unitInfiniteAp,
              tankTurnBudgetRemaining: tankBudgetCap,
              inPlaceTurnRadians: appliedTurn,
            });
            const turnDrain = pivotCost.totalApCost;
            const prevUnitTankBudget =
              state.tankTurnMoveByUnit?.[unit.id] ?? state.tankTurnMoveRemaining ?? unit.maxAp;
            const nextTankRemaining =
              unit.faction === 'ardenna' && !unitInfiniteAp
                ? Math.max(0, prevUnitTankBudget - turnDrain)
                : state.tankTurnMoveRemaining;
            const nextTankByUnit =
              unit.faction === 'ardenna' && !unitInfiniteAp
                ? { ...(state.tankTurnMoveByUnit ?? {}), [unit.id]: nextTankRemaining }
                : state.tankTurnMoveByUnit;
            return {
              state: {
                ...state,
                lastMoveBlockReason: null,
                tankTurnMoveRemaining: nextTankRemaining,
                tankTurnMoveByUnit: nextTankByUnit,
                units: state.units.map((u) =>
                  u.id === unit.id
                    ? {
                        ...u,
                        facing: nextFacing,
                        ap: unitInfiniteAp
                          ? Math.max(u.ap, u.maxAp)
                          : Math.max(0, u.ap - turnDrain),
                      }
                    : u,
                ),
              },
              movedDistance: 0,
            };
          }
          lastBlockReason = 'blocked_rotation';
        }
        return {
          state:
            state.lastMoveBlockReason === lastBlockReason
              ? state
              : { ...state, lastMoveBlockReason: lastBlockReason },
          movedDistance: 0,
        };
      }
    }
  }

  const movedDistance = getDistance(unit.x, unit.y, targetX, targetY);
  if (movedDistance < 0.05) return { state, movedDistance: 0 };

  // Detect seamless walk-in through an enterable building doorway or ramp elevation change!
  if (!unit.isTank && !unit.platformId && !nextInsideBuildingId) {
    const walkedInto = findEnterableBuildingAt(targetX, targetY, nextObstacles, -2);
    if (walkedInto) {
      nextInsideBuildingId = walkedInto.id;
      nextBuildingFloor = 0;
      const bldBaseLvl =
        walkedInto.elevationLevel ??
        Math.round(
          getContinuousTerrainLevelAt(
            walkedInto.x + walkedInto.w / 2,
            walkedInto.y + walkedInto.h / 2,
            nextObstacles,
          ).level,
        );
      nextElevation = bldBaseLvl;
      extraEffects.push({
        id: nextEventId++,
        kind: 'potential',
        fromX: targetX,
        fromY: targetY,
        toX: targetX,
        toY: targetY,
        color: '#E5BE66',
        label: 'В ЗДАНИИ · 1-Й ЭТ.',
        timestamp: Date.now(),
      });
      extraLogs.unshift({
        id: nextEventId++,
        turn: state.turn,
        text: `${unit.name} вошёл в здание «${walkedInto.label ?? 'строение'}» — усиленное укрытие и стрельба из окон!`,
        tone: unit.faction === 'ardenna' ? 'player' : 'enemy',
      });
    } else {
      nextElevation = getTerrainElevationTierAt(targetX, targetY, nextObstacles);
    }
  } else if (unit.isTank && !unit.platformId) {
    nextElevation = getTerrainElevationTierAt(targetX, targetY, nextObstacles);
  }

  // Unified FPS-independent movement AP cost (exact parity with computeTacticalPath & TacticalScene3D!)
  let moveCost = calculateMovementCost({
    unit: { ...unit, insideBuildingId: nextInsideBuildingId },
    waypoints: [
      { x: unit.x, y: unit.y },
      { x: targetX, y: targetY },
    ],
    obstacles: nextObstacles,
    craters: nextCraters,
    infiniteAp: unitInfiniteAp,
    tankTurnBudgetRemaining: tankBudgetCap,
    mapWidth: state.width,
    mapHeight: state.height,
  });
  let finalMovedDistance = movedDistance;
  if (
    !unitInfiniteAp &&
    moveCost.totalApCost > availableBudgetAp + 0.05 &&
    moveCost.affordableDistancePx < movedDistance - 0.05
  ) {
    const ratio = Math.max(0, Math.min(1, moveCost.affordableDistancePx / Math.max(1e-5, movedDistance)));
    targetX = unit.x + (targetX - unit.x) * ratio;
    targetY = unit.y + (targetY - unit.y) * ratio;
    finalMovedDistance = getDistance(unit.x, unit.y, targetX, targetY);
    if (finalMovedDistance < 0.05) return { state, movedDistance: 0 };
    moveCost = calculateMovementCost({
      unit: { ...unit, insideBuildingId: nextInsideBuildingId },
      waypoints: [
        { x: unit.x, y: unit.y },
        { x: targetX, y: targetY },
      ],
      obstacles: nextObstacles,
      craters: nextCraters,
      infiniteAp: unitInfiniteAp,
      tankTurnBudgetRemaining: tankBudgetCap,
      mapWidth: state.width,
      mapHeight: state.height,
    });
  }

  const apDrain = unitInfiniteAp ? 0 : moveCost.totalApCost;
  let updatedUnit: BattleUnit = {
    ...unit,
    x: targetX,
    y: targetY,
    facing: nextFacing,
    elevation: nextElevation,
    insideBuildingId: nextInsideBuildingId,
    buildingFloor: nextBuildingFloor,
    ap: unitInfiniteAp ? Math.max(unit.ap, unit.maxAp) : Math.max(0, unit.ap - apDrain),
    walkCycle: unit.walkCycle + finalMovedDistance * (unit.isTank ? 0.09 : 0.14),
  };
  updatedUnit.inCover = isUnitInCover(updatedUnit, nextObstacles, nextCraters);

  // Check active ground landmines on the unit's current terrain surface!
  if (!updatedUnit.platformId && !updatedUnit.insideBuildingId) {
    const unitTerrainLvl = getContinuousTerrainLevelAt(updatedUnit.x, updatedUnit.y, nextObstacles).level;
    for (const mine of nextMines) {
      if (mine.triggered || mine.ownerFaction === updatedUnit.faction) continue;
      const mineTerrainLvl = getContinuousTerrainLevelAt(mine.x, mine.y, nextObstacles).level;
      if (Math.abs(unitTerrainLvl - mineTerrainLvl) > 0.65) continue;
      if (getDistance(updatedUnit.x, updatedUnit.y, mine.x, mine.y) <= mine.radius) {
        mine.triggered = true;
        const mineDmg = unitGodMode
          ? 0
          : updatedUnit.isTank
            ? Math.round(mine.damage * 1.45)
            : mine.damage;
        const nextHp = Math.max(0, updatedUnit.hp - mineDmg);
        const died = nextHp <= 0;
        const trauma =
          mineDmg > 0
            ? applyInfantryTrauma(
                updatedUnit,
                mineDmg,
                nextHp,
                { isExplosive: true, isCrit: true },
                {
                  bloodDecals: nextBloodDecals,
                  severedLimbs: nextSeveredLimbs,
                  effects: extraEffects,
                  logs: extraLogs,
                  turn: state.turn,
                  nextId: () => nextEventId++,
                },
              )
            : {
                woundLevel: updatedUnit.woundLevel,
                bleeding: updatedUnit.bleeding,
                severedLimbs: updatedUnit.severedLimbs,
              };
        updatedUnit = {
          ...updatedUnit,
          hp: nextHp,
          alive: !died,
          koTimer: died ? 1 : 0,
          hitFlashTimer: 0.35,
          ap: Math.max(0, updatedUnit.ap - 25),
          woundLevel: trauma.woundLevel,
          bleeding: trauma.bleeding,
          severedLimbs: trauma.severedLimbs,
        };
        if (died && updatedUnit.faction === 'imperial') extraEnemiesDefeated++;
        if (died && updatedUnit.faction === 'ardenna') extraImperialKills++;
        if (updatedUnit.faction === 'ardenna') extraDamageTaken += mineDmg;

        extraEffects.push({
          id: nextEventId++,
          kind: 'explosion',
          fromX: mine.x,
          fromY: mine.y,
          toX: mine.x,
          toY: mine.y,
          color: '#FF7030',
          damage: mineDmg,
          isCrit: true,
          label: `МИНА! -${mineDmg}`,
          timestamp: Date.now(),
        });
        if (died) {
          extraEffects.push({
            id: nextEventId++,
            kind: 'ko',
            fromX: updatedUnit.x,
            fromY: updatedUnit.y,
            toX: updatedUnit.x,
            toY: updatedUnit.y,
            color: updatedUnit.faction === 'imperial' ? '#C43832' : '#2C5C8A',
            label: 'ВЫВЕДЕН ИЗ СТРОЯ',
            timestamp: Date.now(),
          });
        }
        extraLogs.unshift({
          id: nextEventId++,
          turn: state.turn,
          text: `${updatedUnit.name} подорвался на мине (-${mineDmg} HP)${died ? ' и выведен из строя!' : '!'}`,
          tone: updatedUnit.faction === 'imperial' ? 'player' : 'enemy',
        });
      }
    }
    nextMines = nextMines.filter((m) => !m.triggered);
  }

  nextUnits = nextUnits.map((u) =>
    u.id === unit.id ? updatedUnit : { ...u, inCover: isUnitInCover(u, nextObstacles, nextCraters) },
  );
  const syncedCamps = syncCampOccupancy(state.camps, nextUnits, nextObstacles);
  const prevUnitTankBudget =
    state.tankTurnMoveByUnit?.[unit.id] ?? state.tankTurnMoveRemaining ?? unit.maxAp;
  const nextTankTurnRemaining =
    unit.isTank && unit.faction === 'ardenna' && !unitInfiniteAp
      ? Math.max(0, prevUnitTankBudget - apDrain)
      : state.tankTurnMoveRemaining;
  const nextTankTurnMoveByUnit =
    unit.isTank && unit.faction === 'ardenna' && !unitInfiniteAp
      ? { ...(state.tankTurnMoveByUnit ?? {}), [unit.id]: nextTankTurnRemaining }
      : state.tankTurnMoveByUnit;
  const nextMorale = updateFactionMoraleOnKills(
    state.morale,
    extraEnemiesDefeated,
    extraImperialKills,
  );

  let nextState: BattleState = evaluateBattleOutcome({
    ...state,
    obstacles: nextObstacles,
    camps: syncedCamps,
    mines: nextMines,
    craters: nextCraters,
    woodDebrisEvents: nextWoodDebris.slice(-16),
    tankTurnMoveRemaining: nextTankTurnRemaining,
    tankTurnMoveByUnit: nextTankTurnMoveByUnit,
    morale: nextMorale,
    ardennaKills: (state.ardennaKills ?? 0) + extraEnemiesDefeated,
    imperialKills: (state.imperialKills ?? 0) + extraImperialKills,
    bloodDecals: nextBloodDecals.slice(-60),
    severedLimbs: nextSeveredLimbs.slice(-24),
    interceptionCooldown: Math.max(0, state.interceptionCooldown - dt),
    units: nextUnits,
    effects: [...state.effects, ...extraEffects].slice(-24),
    logs: [...extraLogs, ...state.logs].slice(0, 30),
    nextEventId,
    enemiesDefeated: state.enemiesDefeated + extraEnemiesDefeated,
    damageTaken: state.damageTaken + extraDamageTaken,
  });

  if (!updatedUnit.alive) {
    return { state: nextState, movedDistance: finalMovedDistance };
  }

  let interceptedBy: string | undefined;

  // Valkyria-style real-time Interception Fire when moving inside enemy sight cone!
  if (
    triggerInterception &&
    unit.faction === 'ardenna' &&
    nextState.interceptionCooldown <= 0 &&
    finalMovedDistance > 0.5
  ) {
    const interceptors = nextState.units.filter(
      (e) =>
        e.faction === 'imperial' &&
        e.alive &&
        e.unitClass !== 'sniper' &&
        e.unitClass !== 'lancer' &&
        getDistance(e.x, e.y, updatedUnit.x, updatedUnit.y) <= Math.min(245, e.range * 0.85) &&
        hasLineOfSight(
          e.x,
          e.y,
          updatedUnit.x,
          updatedUnit.y,
          nextObstacles,
          e.insideBuildingId || updatedUnit.insideBuildingId
            ? new Set([e.insideBuildingId, updatedUnit.insideBuildingId].filter(Boolean) as string[])
            : undefined,
        ),
    );

    if (interceptors.length > 0) {
      const shooter = interceptors[0];
      const angleToMover = Math.atan2(updatedUnit.y - shooter.y, updatedUnit.x - shooter.x);
      const angleDiff = Math.abs(normalizeAngle(angleToMover - shooter.facing));
      if (angleDiff <= 1.25) {
        const diffPreset = getDifficultyPreset(nextState.difficulty);
        const rawDmg = updatedUnit.isTank
          ? Math.max(4, Math.round(shooter.vsArmor * 0.35))
          : Math.max(6, Math.round(shooter.vsInfantry * 0.55));
        const coverMult = updatedUnit.inCover ? 0.45 : 1;
        const stanceMult =
          updatedUnit.isTank
            ? 1
            : updatedUnit.stance === 'prone'
              ? 0.58
              : updatedUnit.stance === 'crouching'
                ? 0.78
                : 1;
        const defMult = Math.max(0.35, 1 - (updatedUnit.defense / 120 + updatedUnit.defenseBuff * 0.5));
        const dmg = unitGodMode
          ? 0
          : Math.max(3, Math.round(rawDmg * coverMult * stanceMult * defMult * diffPreset.interceptionDamageMult));

        const nextHp = Math.max(0, updatedUnit.hp - dmg);
        const died = nextHp <= 0;
        interceptedBy = shooter.id;

        let interceptEventId = nextState.nextEventId;
        const interceptBlood = [...nextState.bloodDecals];
        const interceptSevered = [...nextState.severedLimbs];
        const effects: BattleEffectEvent[] = [
          ...nextState.effects,
          {
            id: interceptEventId++,
            kind: 'shot',
            fromX: shooter.x,
            fromY: shooter.y,
            toX: updatedUnit.x,
            toY: updatedUnit.y,
            color: '#E04F44',
            damage: dmg,
            label: unitGodMode ? 'НЕУЯЗВИМОСТЬ (0)' : `Перехват -${dmg}`,
            timestamp: Date.now(),
          },
        ];

        const logs = [...nextState.logs];
        const interceptTrauma =
          dmg > 0
            ? applyInfantryTrauma(
                updatedUnit,
                dmg,
                nextHp,
                { isHighCaliber: shooter.isTank },
                {
                  bloodDecals: interceptBlood,
                  severedLimbs: interceptSevered,
                  effects,
                  logs,
                  turn: nextState.turn,
                  nextId: () => interceptEventId++,
                },
              )
            : {
                woundLevel: updatedUnit.woundLevel,
                bleeding: updatedUnit.bleeding,
                severedLimbs: updatedUnit.severedLimbs,
              };
        if (died) {
          logs.unshift({
            id: interceptEventId++,
            turn: nextState.turn,
            text: `${updatedUnit.name} выведен из строя огнём на перехват (${shooter.name})!`,
            tone: 'enemy',
          });
        }

        updatedUnit = {
          ...updatedUnit,
          hp: nextHp,
          alive: !died,
          koTimer: died ? 1 : 0,
          hitFlashTimer: 0.25,
          woundLevel: interceptTrauma.woundLevel,
          bleeding: interceptTrauma.bleeding,
          severedLimbs: interceptTrauma.severedLimbs,
        };

        const shooterAimFacing = resolveSafeAimFacing(shooter, angleToMover, nextState);
        nextState = {
          ...nextState,
          interceptionCooldown: 0.72,
          damageTaken: nextState.damageTaken + dmg,
          nextEventId: interceptEventId,
          bloodDecals: interceptBlood.slice(-60),
          severedLimbs: interceptSevered.slice(-24),
          effects: effects.slice(-24),
          logs: logs.slice(0, 30),
          units: nextState.units.map((u) =>
            u.id === updatedUnit.id
              ? updatedUnit
              : u.id === shooter.id
                ? { ...u, facing: shooterAimFacing, recoilTimer: 0.16 }
                : u,
          ),
        };

        if (died) {
          nextState = evaluateBattleOutcome({
            ...nextState,
            phase: 'player_command',
            selectedUnitId: null,
          });
        }
      }
    }
  }

  if (updatedUnit.faction === 'ardenna' && updatedUnit.alive) {
    nextState = checkAndDiscoverSecrets(nextState, updatedUnit.id);
  }
  if (nextState.lastMoveBlockReason) {
    nextState = { ...nextState, lastMoveBlockReason: null };
  }

  return { state: nextState, movedDistance: finalMovedDistance, interceptedBy };
}

export function computeCombatPreview(
  attacker: BattleUnit,
  target: BattleUnit,
  weaponMode: WeaponMode,
  state: BattleState,
): CombatPreview {
  const distance = getDistance(attacker.x, attacker.y, target.x, target.y);

  // Engineer secondary: Repair tank / Heal ally
  if (weaponMode === 'secondary' && attacker.unitClass === 'engineer') {
    const validAlly = target.faction === attacker.faction && target.id !== attacker.id && target.alive;
    const inRange = distance <= REPAIR_RANGE && validAlly && attacker.secondaryAmmo > 0;
    const amount = target.isTank ? Math.round(target.maxHp * 0.42) : Math.round(target.maxHp * 0.55);
    return {
      attackerId: attacker.id,
      targetId: target.id,
      weaponMode,
      distance,
      inRange,
      hasLos: true,
      hitChance: 100,
      expectedDamage: amount,
      isCriticalWeakpoint: false,
      isFlanking: false,
      hasHighGround: false,
      attackerStance: attacker.stance,
      targetStance: target.stance,
      targetInCover: false,
      coverArmorBonus: 0,
      coverEvasionBonus: 0,
      tankInCrater: false,
      moraleDamageReductionPct: 0,
      willTriggerCounter: false,
      isRepairOrHeal: true,
      isAreaBlast: false,
      weaponName: attacker.secondaryLabel,
    };
  }

  const isGrenade =
    weaponMode === 'secondary' &&
    (attacker.unitClass === 'commander' ||
      attacker.unitClass === 'scout' ||
      (attacker.antiTankGrenades ?? 0) > 0);
  const isAntiTankGrenade =
    isGrenade && target.isTank && (attacker.antiTankGrenades ?? 0) > 0;
  const isValkyriaBeam = Boolean(attacker.isValkyriaBeam);
  const isHeMortar = weaponMode === 'secondary' && attacker.isTank;
  const isPowerShot = weaponMode === 'secondary' && (attacker.unitClass === 'lancer' || attacker.unitClass === 'sniper');
  const isAreaBlast = isGrenade || isHeMortar;

  const elevationDiff = attacker.elevation - target.elevation;
  const altitudeMods = getAltitudeCombatModifiers(elevationDiff);
  const hasHighGround = altitudeMods.hasHighGround;
  const hasLowGroundPenalty = altitudeMods.hasLowGroundPenalty;
  const attackerElevM = getUnitElevationMeters(attacker, state.obstacles);
  const targetElevM = getUnitElevationMeters(target, state.obstacles);
  const altitudeDeltaMeters =
    Math.round(
      (attackerElevM - targetElevM !== 0
        ? attackerElevM - targetElevM
        : elevationDiff * TERRAIN_LEVEL_METERS) * 10,
    ) / 10;
  const tankInCrater = attacker.isTank && isUnitInCrater(attacker, state.craters ?? []);

  const weather = state.weather;
  const weatherRangeMult = isGrenade ? 1 : (weather?.rangeMultiplier ?? 1);
  const craterRangeMult = tankInCrater ? 0.72 : 1;
  const elevationRangeBonus = isGrenade ? 0 : altitudeMods.rangeMod;
  const effectiveRange = Math.max(
    110,
    Math.round((isGrenade ? GRENADE_RANGE : attacker.range) * weatherRangeMult * craterRangeMult) +
      elevationRangeBonus,
  );
  const hasAmmo = weaponMode === 'primary' || attacker.secondaryAmmo > 0;

  // Units inside an enterable building shoot cleanly out through its windows & can be returned fire at through windows!
  const ignoreLosIds = new Set<string>();
  if (attacker.insideBuildingId) ignoreLosIds.add(attacker.insideBuildingId);
  if (target.insideBuildingId) ignoreLosIds.add(target.insideBuildingId);
  const hasLos = isGrenade
    ? true
    : hasLineOfSight(
        attacker.x,
        attacker.y,
        target.x,
        target.y,
        state.obstacles,
        ignoreLosIds.size > 0 ? ignoreLosIds : undefined,
        attacker.elevation,
        target.elevation,
      );
  const inRange = distance <= effectiveRange && hasAmmo && target.faction !== attacker.faction && target.alive;

  // Obstacle & crater cover grants +18 Armor / +20 Evasion; fortified building interior grants +26 Armor / +24 Evasion!
  const targetInsideBuilding = Boolean(target.insideBuildingId) && !target.isTank;
  const targetInCover = isUnitInCover(target, state.obstacles, state.craters ?? []) && !isAreaBlast;
  const coverArmorBonus = targetInCover ? (targetInsideBuilding ? 26 : 18) : 0;
  const coverEvasionBonus = targetInCover ? (targetInsideBuilding ? 24 : 20) : 0;

  // Morale survivability bonus scales with faction kills (applies identically to Ardenna & Imperial!)
  const targetMorale =
    target.faction === 'ardenna' ? (state.morale?.ardenna ?? 50) : (state.morale?.imperial ?? 50);
  const moraleBonus = getMoraleSurvivabilityBonus(targetMorale);

  const isFlanking = !target.isTank && isFlankingAttack(attacker, target);
  const isCriticalWeakpoint = isHittingTankRadiator(attacker, target);

  // Hit chance calculation: base 50% at Rank 1 (+2%/rank) on open ground, modified by cover, stance, elevation, crater & weather!
  const distFactor = Math.max(0, (distance - effectiveRange * 0.65) / Math.max(1, effectiveRange)) * 22;
  const attackerStanceAcc =
    attacker.isTank ? 0 : attacker.stance === 'prone' ? 18 : attacker.stance === 'crouching' ? 8 : 0;
  const targetStanceEva =
    target.isTank ? 0 : target.stance === 'prone' ? 22 : target.stance === 'crouching' ? 12 : 0;
  const elevationAcc = altitudeMods.accuracyMod;
  const craterAccPenalty = tankInCrater ? -22 : 0;
  const woundAccPenalty =
    attacker.isTank ? 0 : attacker.woundLevel === 'critical' ? -12 : attacker.woundLevel === 'wounded' ? -4 : 0;
  const weatherAccDelta =
    (weather?.accuracyDelta ?? 0) +
    (attacker.unitClass === 'sniper' || isGrenade ? (weather?.sniperPenalty ?? 0) : 0);
  const rawTargetBaseEvasion = attacker.faction === 'ardenna' ? 0 : target.evasion;

  let hitChance = isAreaBlast
    ? Math.max(76, 96 + Math.round(weatherAccDelta * 0.5) + (tankInCrater ? -18 : 0))
    : Math.round(
        attacker.accuracy +
          attackerStanceAcc +
          elevationAcc +
          craterAccPenalty +
          woundAccPenalty +
          weatherAccDelta -
          distFactor -
          (rawTargetBaseEvasion + targetStanceEva + coverEvasionBonus + moraleBonus.evasionBonus) * 0.48 +
          (isFlanking ? 12 : 0) +
          (isCriticalWeakpoint ? 14 : 0),
      );
  hitChance = Math.max(20, Math.min(99, hitChance));
  if (attacker.faction === 'ardenna' && isCheatActive(state.cheats, 'perfectAccuracy')) {
    hitChance = 100;
  }

  // Damage calculation (rebalanced: AT grenades, lancers & Valkyria beams shred tank armor!)
  let rawDamage: number;
  if (isAntiTankGrenade) {
    rawDamage = 195;
  } else if (isGrenade) {
    rawDamage = target.isTank ? 72 : 108;
  } else if (isHeMortar) {
    rawDamage = target.isTank ? Math.round(attacker.vsArmor * 0.55) : Math.round(attacker.vsInfantry * 1.38);
  } else if (isPowerShot) {
    rawDamage = target.isTank
      ? Math.round(attacker.vsArmor * 1.38)
      : Math.round(attacker.vsInfantry * 1.35);
  } else {
    const perShot = target.isTank ? attacker.vsArmor : attacker.vsInfantry;
    rawDamage = perShot * attacker.shots;
  }

  // Armor mitigation vs Infantry defense + Cover Armor Bonus + Stance + High Ground + Weather + Morale!
  let mitigation: number;
  if (target.isTank) {
    if (isCriticalWeakpoint) {
      mitigation = isValkyriaBeam ? 1.85 : 2.15; // Massive glowing blue Aetherite Radiator weakpoint!
    } else if (isValkyriaBeam) {
      mitigation = 1.15; // Valkyria Aether beam cuts straight through frontal tank armor!
    } else if (isAntiTankGrenade) {
      mitigation = 1.02; // Shaped-charge anti-tank grenade punches hard through armor!
    } else if (attacker.unitClass === 'lancer') {
      mitigation = Math.max(0.86, 1.06 - target.defense / 280); // Heavy AT rocket-lance threat!
    } else if (attacker.isTank) {
      mitigation = Math.max(0.62, 1 - target.defense / 220);
    } else {
      mitigation = 0.22; // Small arms glance off heavy frontal tank armor
    }
  } else {
    const effectiveDefense = target.defense + coverArmorBonus + moraleBonus.armorBonus;
    const defenseFactor = Math.max(0.32, 1 - (effectiveDefense / 155 + target.defenseBuff * 0.5));
    const coverBase = targetInCover ? (attacker.unitClass === 'sniper' ? 0.8 : 0.68) : 1;
    const coverFactor = targetInCover
      ? Math.max(0.45, coverBase - (weather?.coverBonusDelta ?? 0))
      : 1;
    const stanceDefFactor =
      target.stance === 'prone' ? 0.58 : target.stance === 'crouching' ? 0.78 : 1;
    const flankFactor = isFlanking ? 1.35 + (weather?.flankBonusDelta ?? 0) : 1;
    const openWindCrit = !targetInCover && (weather?.critBonus ?? 0) > 0 ? 1 + (weather?.critBonus ?? 0) : 1;
    mitigation = defenseFactor * coverFactor * stanceDefFactor * flankFactor * openWindCrit;
  }

  const altitudeDmgMult = altitudeMods.damageMult;
  const rawBuffMult = (1 + attacker.attackBuff) * altitudeDmgMult;
  // Cap total stacked offensive multiplier (mitigation * buffs * morale) to prevent runaway 5x one-shots
  const totalOffenseMult = Math.min(
    BALANCE.combat.maxTotalOffenseMultiplier,
    mitigation * rawBuffMult * moraleBonus.damageMult,
  );
  let expectedDamage = Math.max(8, Math.round(rawDamage * totalOffenseMult));
  let minDamage = Math.max(6, Math.round(expectedDamage * BALANCE.combat.damageVarianceMin));
  let maxDamage = Math.max(minDamage, Math.round(expectedDamage * BALANCE.combat.damageVarianceMax));

  if (attacker.faction === 'ardenna' && isCheatActive(state.cheats, 'oneHitKill')) {
    expectedDamage = 9999;
    minDamage = 9999;
    maxDamage = 9999;
  }
  if (target.faction === 'ardenna' && isCheatActive(state.cheats, 'godMode')) {
    expectedDamage = 0;
    minDamage = 0;
    maxDamage = 0;
  }

  // Build transparent tactical modifier breakdown for BattleHUD (exact parity with combat formula)
  const modifiers: { key: string; label: string; value: string; positive?: boolean }[] = [];
  if (isCriticalWeakpoint) {
    modifiers.push({ key: 'radiator', label: 'Радиатор', value: '×2.15', positive: true });
  }
  if (isFlanking && !target.isTank) {
    modifiers.push({ key: 'flank', label: 'Фланг', value: `+${Math.round((0.35 + (weather?.flankBonusDelta ?? 0)) * 100)}%`, positive: true });
  }
  if (altitudeMods.damageModPct !== 0) {
    modifiers.push({
      key: 'elevation',
      label: altitudeMods.damageModPct > 0 ? 'Высота' : 'Низина',
      value: `${altitudeMods.damageModPct > 0 ? '+' : ''}${altitudeMods.damageModPct}%`,
      positive: altitudeMods.damageModPct > 0,
    });
  }
  if (targetInCover && !target.isTank) {
    modifiers.push({ key: 'cover', label: 'Укрытие цели', value: `-${coverArmorBonus} БР`, positive: false });
  }
  if (targetInsideBuilding) {
    modifiers.push({ key: 'building', label: 'В здании', value: '-20% урон', positive: false });
  }
  if (tankInCrater) {
    modifiers.push({ key: 'crater', label: 'Танк в воронке', value: '-24% урон', positive: false });
  }
  if (attacker.attackBuff > 0.01) {
    modifiers.push({ key: 'buff', label: 'Усиление', value: `+${Math.round(attacker.attackBuff * 100)}%`, positive: true });
  }
  if (moraleBonus.reductionPct > 0) {
    modifiers.push({ key: 'morale', label: 'Боевой дух', value: `-${moraleBonus.reductionPct}%`, positive: false });
  }

  const willTriggerCounter =
    !isAreaBlast &&
    !isValkyriaBeam &&
    attacker.unitClass !== 'sniper' &&
    target.unitClass !== 'sniper' &&
    target.unitClass !== 'lancer' &&
    distance <= target.range * 0.9 &&
    hasLos &&
    target.hp > expectedDamage;

  return {
    attackerId: attacker.id,
    targetId: target.id,
    weaponMode,
    distance,
    inRange,
    hasLos,
    hitChance,
    expectedDamage,
    minDamage,
    maxDamage,
    modifiers,
    isCriticalWeakpoint,
    isFlanking,
    hasHighGround,
    hasLowGroundPenalty,
    elevationDiff,
    attackerElevation: attacker.elevation,
    targetElevation: target.elevation,
    altitudeDeltaMeters,
    elevationDamageModPct: altitudeMods.damageModPct,
    elevationAccuracyMod: altitudeMods.accuracyMod,
    elevationRangeMod: elevationRangeBonus,
    targetInsideBuilding,
    attackerStance: attacker.stance,
    targetStance: target.stance,
    targetInCover,
    coverArmorBonus,
    coverEvasionBonus,
    tankInCrater,
    moraleDamageReductionPct: moraleBonus.reductionPct,
    isValkyriaBeam,
    isAntiTankGrenade,
    willTriggerCounter,
    isRepairOrHeal: false,
    isAreaBlast,
    weaponName: isAntiTankGrenade
      ? 'Противотанковая граната'
      : isValkyriaBeam
        ? 'Лучевое оружие Валькирий'
        : weaponMode === 'secondary'
          ? attacker.secondaryLabel
          : 'Основное оружие',
  };
}

/**
 * Safely resolves hull facing when aiming/firing.
 * Infantry (circular footprint) pivot freely to face their target;
 * Tanks have rotating turrets and must NEVER snap their rectangular OBB hull
 * into adjacent buildings, walls, or sheer cliff ledges when firing.
 */
function resolveSafeAimFacing(
  unit: BattleUnit,
  desiredAngle: number,
  state: Pick<BattleState, 'width' | 'height' | 'obstacles' | 'units'>,
): number {
  if (!unit.isTank) return desiredAngle;
  const check = canUnitRotateToFacing(unit, desiredAngle, state);
  return check.valid ? desiredAngle : unit.facing;
}

export function executeAttack(
  state: BattleState,
  attackerId: string,
  targetId: string,
  weaponMode: WeaponMode,
  rng: () => number = Math.random,
): { state: BattleState; preview: CombatPreview | null; damageDealt: number; killed: boolean } {
  const attacker = state.units.find((u) => u.id === attackerId && u.alive);
  const target = state.units.find((u) => u.id === targetId && u.alive);
  if (!attacker || !target) return { state, preview: null, damageDealt: 0, killed: false };

  const preview = computeCombatPreview(attacker, target, weaponMode, state);
  if (!preview.inRange || !preview.hasLos) {
    return { state, preview, damageDealt: 0, killed: false };
  }

  let nextEventId = state.nextEventId;
  const nextLogs = [...state.logs];
  const nextEffects = [...state.effects];
  const aimAngle = Math.atan2(target.y - attacker.y, target.x - attacker.x);

  // Handle Engineer Heal / Repair
  if (preview.isRepairOrHeal) {
    const healAmount = preview.expectedDamage;
    const updatedUnits = state.units.map((u) => {
      if (u.id === attacker.id) {
        return {
          ...u,
          facing: aimAngle,
          secondaryAmmo: Math.max(0, u.secondaryAmmo - 1),
          hasFiredThisAction: true,
        };
      }
      if (u.id === target.id) {
        const nextHp = Math.min(u.maxHp, u.hp + healAmount);
        return {
          ...u,
          hp: nextHp,
          secondaryAmmo: u.secondaryMaxAmmo,
          bleeding: false,
          woundLevel: nextHp / u.maxHp > 0.75 ? ('none' as WoundLevel) : ('wounded' as WoundLevel),
        };
      }
      return u;
    });

    nextEffects.push({
      id: nextEventId++,
      kind: 'heal',
      fromX: attacker.x,
      fromY: attacker.y,
      toX: target.x,
      toY: target.y,
      color: '#4F9E67',
      damage: healAmount,
      label: `+${healAmount} HP · БК`,
      timestamp: Date.now(),
    });
    nextLogs.unshift({
      id: nextEventId++,
      turn: state.turn,
      text: `${attacker.name} восстановил ${target.name} (+${healAmount} HP и боекомплект).`,
      tone: 'player',
    });

    const supportShout = pickBattleShout(
      attacker,
      {
        isCritOrKill: false,
        isSupport: true,
        isFirstShotOfBattle: !state.hasTriggeredShoutYet && attacker.faction === 'ardenna',
        eventId: nextEventId++,
      },
      rng,
    );

    const nextPhase = attacker.faction === 'ardenna' ? 'player_action' : state.phase;
    return {
      state: {
        ...state,
        phase: nextPhase,
        targetUnitId: null,
        weaponMode: 'primary',
        units: updatedUnits,
        logs: nextLogs.slice(0, 30),
        effects: nextEffects.slice(-20),
        nextEventId,
        activeShout: supportShout ?? state.activeShout,
        hasTriggeredShoutYet: state.hasTriggeredShoutYet || Boolean(supportShout),
      },
      preview,
      damageDealt: healAmount,
      killed: false,
    };
  }

  // Offensive attack resolution
  const hitRoll = rng() * 100;
  const hitLanded = preview.hitChance >= 100 ? true : hitRoll <= preview.hitChance;
  // Exact variance parity with CombatPreview minDamage..maxDamage!
  const varianceSpan = BALANCE.combat.damageVarianceMax - BALANCE.combat.damageVarianceMin;
  const variance = BALANCE.combat.damageVarianceMin + rng() * varianceSpan;
  const targetGodMode = target.faction === 'ardenna' && isCheatActive(state.cheats, 'godMode');
  const attackerOneHitKill = attacker.faction === 'ardenna' && isCheatActive(state.cheats, 'oneHitKill');
  const actualDamage = targetGodMode
    ? 0
    : hitLanded
      ? attackerOneHitKill
        ? 9999
        : Math.max(6, Math.round(preview.expectedDamage * variance))
      : attacker.shots > 1
        ? Math.max(4, Math.round(preview.expectedDamage * 0.35))
        : 0;

  let enemiesDefeatedDelta = 0;
  let imperialKillsDelta = 0;
  let playerDamageTakenDelta = 0;
  let primaryKilled = false;

  // Destructible environment damage from blasts, heavy shells, and gunfire crossing/hugging cover!
  const updatedObstacles = state.obstacles.map((o) => ({ ...o }));
  const nextCraters = [...(state.craters ?? [])];
  const detonatedBarrels: MapObstacle[] = [];
  const objFireDamage = preview.isAreaBlast
    ? 120
    : attacker.isTank || attacker.unitClass === 'lancer'
      ? 100
      : Math.max(40, Math.round(actualDamage * 0.65));

  for (const obs of updatedObstacles) {
    if (obs.destroyed || (!obs.destructibleByFire && !obs.destructibleByTank)) continue;
    const cx = obs.x + obs.w / 2;
    const cy = obs.y + obs.h / 2;
    const distToTarget = getDistance(target.x, target.y, cx, cy);
    const inBlast = preview.isAreaBlast && distToTarget <= GRENADE_RADIUS + 26;
    const nearTargetOrLine =
      obs.destructibleByFire &&
      (distToTarget <= 46 || segmentIntersectsRect(attacker.x, attacker.y, target.x, target.y, obs));
    if (inBlast || nearTargetOrLine) {
      const nextHp = (obs.hp ?? 60) - objFireDamage;
      obs.hp = Math.max(0, nextHp);
      if (obs.hp <= 0) {
        obs.destroyed = true;
        if (obs.explosive) {
          detonatedBarrels.push(obs);
        } else {
          nextEffects.push({
            id: nextEventId++,
            kind: 'shot',
            fromX: cx,
            fromY: cy,
            toX: cx,
            toY: cy,
            color: '#C8B088',
            label: 'УКРЫТИЕ РАЗРУШЕНО',
            timestamp: Date.now(),
          });
        }
      }
    }
  }

  const nextBloodDecals = [...state.bloodDecals];
  const nextSeveredLimbs = [...state.severedLimbs];
  const traumaCtx: TraumaContext = {
    bloodDecals: nextBloodDecals,
    severedLimbs: nextSeveredLimbs,
    effects: nextEffects,
    logs: nextLogs,
    turn: state.turn,
    nextId: () => nextEventId++,
    rng,
  };
  const isHighCaliberShot =
    attacker.isTank ||
    attacker.unitClass === 'sniper' ||
    attacker.unitClass === 'lancer' ||
    weaponMode === 'secondary';
  const isExplosiveAttack =
    preview.isAreaBlast ||
    Boolean(preview.isAntiTankGrenade) ||
    attacker.isTank ||
    (attacker.unitClass === 'lancer' && !attacker.isValkyriaBeam);

  const attackerAimFacing = resolveSafeAimFacing(attacker, aimAngle, state);

  let updatedUnits = state.units.map((u) => {
    if (u.id === attacker.id) {
      return {
        ...u,
        facing: attackerAimFacing,
        secondaryAmmo: weaponMode === 'secondary' ? Math.max(0, u.secondaryAmmo - 1) : u.secondaryAmmo,
        antiTankGrenades:
          preview.isAntiTankGrenade && (u.antiTankGrenades ?? 0) > 0
            ? (u.antiTankGrenades ?? 1) - 1
            : u.antiTankGrenades,
        hasFiredThisAction: true,
        recoilTimer: 0.22,
      };
    }

    const isPrimaryTarget = u.id === target.id;
    const isSplashTarget =
      preview.isAreaBlast &&
      !isPrimaryTarget &&
      u.alive &&
      u.faction !== attacker.faction &&
      getDistance(u.x, u.y, target.x, target.y) <= GRENADE_RADIUS;

    if (!isPrimaryTarget && !isSplashTarget) return u;

    const rawTargetDmg = isPrimaryTarget ? actualDamage : Math.round(actualDamage * 0.65);
    const dmg = u.faction === 'ardenna' && isCheatActive(state.cheats, 'godMode') ? 0 : rawTargetDmg;
    if (dmg <= 0) return u;

    const nextHp = Math.max(0, u.hp - dmg);
    const died = nextHp <= 0;
    if (isPrimaryTarget && died) primaryKilled = true;
    if (died && u.faction === 'imperial') enemiesDefeatedDelta++;
    if (died && u.faction === 'ardenna') imperialKillsDelta++;
    if (u.faction === 'ardenna') playerDamageTakenDelta += dmg;

    const trauma = applyInfantryTrauma(
      u,
      dmg,
      nextHp,
      {
        isExplosive: isExplosiveAttack,
        isHighCaliber: isHighCaliberShot,
        isCrit: preview.isFlanking || preview.isCriticalWeakpoint,
      },
      traumaCtx,
    );

    if (died) {
      nextEffects.push({
        id: nextEventId++,
        kind: 'ko',
        fromX: u.x,
        fromY: u.y,
        toX: u.x,
        toY: u.y,
        color: u.faction === 'imperial' ? '#C43832' : '#2C5C8A',
        label: 'ВЫВЕДЕН ИЗ СТРОЯ',
        timestamp: Date.now(),
      });
    }

    return {
      ...u,
      hp: nextHp,
      alive: !died,
      koTimer: died ? 1 : 0,
      hitFlashTimer: 0.28,
      inCover: isUnitInCover(u, updatedObstacles, nextCraters),
      woundLevel: trauma.woundLevel,
      bleeding: trauma.bleeding,
      severedLimbs: trauma.severedLimbs,
    };
  });

  // Resolve explosive fuel/aetherite barrel chain detonations triggered by the shot -> spawn tactical craters!
  for (const barrel of detonatedBarrels) {
    const bx = barrel.x + barrel.w / 2;
    const by = barrel.y + barrel.h / 2;
    nextCraters.push({
      id: `crater_${nextEventId++}`,
      x: bx,
      y: by,
      radius: 46,
    });
    nextEffects.push({
      id: nextEventId++,
      kind: 'explosion',
      fromX: bx,
      fromY: by,
      toX: bx,
      toY: by,
      color: '#FF6B2B',
      damage: 95,
      isCrit: true,
      label: 'ВЗРЫВ БОЧКИ · ВОРОНКА! -95',
      timestamp: Date.now(),
    });
    nextLogs.unshift({
      id: nextEventId++,
      turn: state.turn,
      text: `${barrel.label ?? 'Бочка с топливом'} сдетонировала, оставив воронку для укрытия пехоты!`,
      tone: 'player',
    });
    updatedUnits = updatedUnits.map((u) => {
      if (!u.alive) return u;
      if (getDistance(u.x, u.y, bx, by) > 115) {
        return { ...u, inCover: isUnitInCover(u, updatedObstacles, nextCraters) };
      }
      const blastDmg =
        u.faction === 'ardenna' && isCheatActive(state.cheats, 'godMode')
          ? 0
          : u.isTank
            ? 125
            : 95;
      if (blastDmg <= 0) {
        return { ...u, inCover: isUnitInCover(u, updatedObstacles, nextCraters) };
      }
      const nextHp = Math.max(0, u.hp - blastDmg);
      const died = nextHp <= 0;
      if (died && u.faction === 'imperial') enemiesDefeatedDelta++;
      if (died && u.faction === 'ardenna') imperialKillsDelta++;
      if (u.faction === 'ardenna') playerDamageTakenDelta += blastDmg;
      const trauma = applyInfantryTrauma(
        u,
        blastDmg,
        nextHp,
        { isExplosive: true, isCrit: true },
        traumaCtx,
      );
      if (died) {
        nextEffects.push({
          id: nextEventId++,
          kind: 'ko',
          fromX: u.x,
          fromY: u.y,
          toX: u.x,
          toY: u.y,
          color: u.faction === 'imperial' ? '#C43832' : '#2C5C8A',
          label: 'ВЫВЕДЕН ИЗ СТРОЯ',
          timestamp: Date.now(),
        });
      }
      return {
        ...u,
        hp: nextHp,
        alive: !died,
        koTimer: died ? 1 : 0,
        hitFlashTimer: 0.35,
        inCover: isUnitInCover(u, updatedObstacles, nextCraters),
        woundLevel: trauma.woundLevel,
        bleeding: trauma.bleeding,
        severedLimbs: trauma.severedLimbs,
      };
    });
  }

  const labelParts: string[] = [];
  if (actualDamage === 0) {
    labelParts.push('ПРОМАХ');
  } else {
    if (preview.isValkyriaBeam) labelParts.push(`ЛУЧ ВАЛЬКИРИИ! -${actualDamage}`);
    else if (preview.isAntiTankGrenade) labelParts.push(`ПТ-ГРАНАТА! -${actualDamage}`);
    else if (preview.isCriticalWeakpoint) labelParts.push(`РАДИАТОР! -${actualDamage}`);
    else if (preview.isFlanking) labelParts.push(`ФЛАНГ! -${actualDamage}`);
    else labelParts.push(`-${actualDamage}`);
  }

  nextEffects.push({
    id: nextEventId++,
    kind: preview.isValkyriaBeam
      ? 'valkyria_beam'
      : preview.isAreaBlast || attacker.isTank || attacker.unitClass === 'lancer'
        ? 'explosion'
        : 'shot',
    fromX: attacker.x,
    fromY: attacker.y,
    toX: target.x,
    toY: target.y,
    color: preview.isValkyriaBeam
      ? '#6CE5FF'
      : attacker.faction === 'ardenna'
        ? '#E9B959'
        : '#E04F44',
    damage: actualDamage,
    isCrit: preview.isCriticalWeakpoint || preview.isFlanking || Boolean(preview.isValkyriaBeam),
    label: labelParts.join(' '),
    timestamp: Date.now(),
  });

  nextLogs.unshift({
    id: nextEventId++,
    turn: state.turn,
    text:
      actualDamage > 0
        ? `${attacker.name} поражает ${target.name} (${labelParts.join(' ')})${primaryKilled ? ' — цель уничтожена!' : '.'}`
        : `${attacker.name} промахнулся по ${target.name}.`,
    tone: attacker.faction === 'ardenna' ? 'player' : 'enemy',
  });

  // Counter-fire if defender survived and can counter
  const survivingTarget = updatedUnits.find((u) => u.id === target.id);
  if (preview.willTriggerCounter && survivingTarget && survivingTarget.alive) {
    const counterRaw = attacker.isTank
      ? Math.max(5, Math.round(survivingTarget.vsArmor * 0.45))
      : Math.max(8, Math.round(survivingTarget.vsInfantry * 0.65));
    const attackerMorale =
      attacker.faction === 'ardenna' ? (state.morale?.ardenna ?? 50) : (state.morale?.imperial ?? 50);
    const attackerMoraleBonus = getMoraleSurvivabilityBonus(attackerMorale);
    const counterDmg =
      attacker.faction === 'ardenna' && isCheatActive(state.cheats, 'godMode')
        ? 0
        : Math.max(
            4,
            Math.round(
              counterRaw *
                (attacker.inCover ? 0.55 : 1) *
                Math.max(0.35, 1 - (attacker.defense + (attacker.inCover ? 18 : 0)) / 155) *
                attackerMoraleBonus.damageMult,
            ),
          );
    const counterAngle = Math.atan2(attacker.y - survivingTarget.y, attacker.x - survivingTarget.x);
    const safeCounterFacing = resolveSafeAimFacing(survivingTarget, counterAngle, {
      width: state.width,
      height: state.height,
      obstacles: updatedObstacles,
      units: updatedUnits,
    });

    updatedUnits = updatedUnits.map((u) => {
      if (u.id === survivingTarget.id) {
        return { ...u, facing: safeCounterFacing, recoilTimer: 0.16 };
      }
      if (u.id === attacker.id) {
        if (counterDmg <= 0) return u;
        const nextHp = Math.max(0, u.hp - counterDmg);
        const died = nextHp <= 0;
        if (u.faction === 'ardenna') playerDamageTakenDelta += counterDmg;
        if (died && u.faction === 'imperial') enemiesDefeatedDelta++;
        if (died && u.faction === 'ardenna') imperialKillsDelta++;
        const counterTrauma = applyInfantryTrauma(
          u,
          counterDmg,
          nextHp,
          { isExplosive: survivingTarget.isTank, isHighCaliber: survivingTarget.isTank },
          traumaCtx,
        );
        return {
          ...u,
          hp: nextHp,
          alive: !died,
          koTimer: died ? 1 : 0,
          hitFlashTimer: 0.25,
          woundLevel: counterTrauma.woundLevel,
          bleeding: counterTrauma.bleeding,
          severedLimbs: counterTrauma.severedLimbs,
        };
      }
      return u;
    });

    nextEffects.push({
      id: nextEventId++,
      kind: 'shot',
      fromX: survivingTarget.x,
      fromY: survivingTarget.y,
      toX: attacker.x,
      toY: attacker.y,
      color: '#D9574A',
      damage: counterDmg,
      label: `Ответ -${counterDmg}`,
      timestamp: Date.now(),
    });
  }

  const attackerAfter = updatedUnits.find((u) => u.id === attacker.id);
  const nextPhase =
    attacker.faction === 'ardenna'
      ? attackerAfter?.alive
        ? 'player_action'
        : 'player_command'
      : state.phase;

  const battleShout = pickBattleShout(
    attacker,
    {
      isCritOrKill: preview.isCriticalWeakpoint || preview.isFlanking || primaryKilled,
      isFirstShotOfBattle: !state.hasTriggeredShoutYet && attacker.faction === 'ardenna',
      eventId: nextEventId++,
    },
    rng,
  );

  const prevCounters = state.tacticalCounters ?? {
    highGroundHits: 0,
    obstaclesDestroyed: 0,
    weakpointHits: 0,
    flankOrSniperKills: 0,
    dismemberments: 0,
    bleedHeals: 0,
    secretsFound: 0,
    baseCapturedVictory: false,
  };
  const newDismembers = Math.max(0, nextSeveredLimbs.length - state.severedLimbs.length);
  const newDestroyedObs =
    updatedObstacles.filter((o) => o.destroyed).length -
    state.obstacles.filter((o) => o.destroyed).length;
  const isPlayerHit = attacker.faction === 'ardenna' && actualDamage > 0;
  const nextCounters: BattleTacticalCounters = {
    ...prevCounters,
    highGroundHits: prevCounters.highGroundHits + (isPlayerHit && preview.hasHighGround ? 1 : 0),
    weakpointHits: prevCounters.weakpointHits + (isPlayerHit && preview.isCriticalWeakpoint ? 1 : 0),
    obstaclesDestroyed:
      prevCounters.obstaclesDestroyed + (attacker.faction === 'ardenna' ? Math.max(0, newDestroyedObs) : 0),
    flankOrSniperKills:
      prevCounters.flankOrSniperKills +
      (attacker.faction === 'ardenna' &&
      primaryKilled &&
      (preview.isFlanking || target.unitClass === 'sniper')
        ? 1
        : 0),
    dismemberments:
      prevCounters.dismemberments + (attacker.faction === 'ardenna' ? newDismembers : 0),
  };

  const nextMorale = updateFactionMoraleOnKills(
    state.morale,
    enemiesDefeatedDelta,
    imperialKillsDelta,
  );

  const nextState = evaluateBattleOutcome({
    ...state,
    phase: nextPhase,
    selectedUnitId: attackerAfter?.alive ? state.selectedUnitId : null,
    targetUnitId: null,
    weaponMode: 'primary',
    units: updatedUnits,
    obstacles: updatedObstacles,
    craters: nextCraters,
    morale: nextMorale,
    ardennaKills: (state.ardennaKills ?? 0) + enemiesDefeatedDelta,
    imperialKills: (state.imperialKills ?? 0) + imperialKillsDelta,
    camps: syncCampOccupancy(state.camps, updatedUnits, updatedObstacles),
    bloodDecals: nextBloodDecals.slice(-60),
    severedLimbs: nextSeveredLimbs.slice(-24),
    tacticalCounters: nextCounters,
    logs: nextLogs.slice(0, 30),
    effects: nextEffects.slice(-24),
    nextEventId,
    enemiesDefeated: state.enemiesDefeated + enemiesDefeatedDelta,
    damageTaken: state.damageTaken + playerDamageTakenDelta,
    activeShout: battleShout ?? state.activeShout,
    hasTriggeredShoutYet: state.hasTriggeredShoutYet || Boolean(battleShout),
  });

  return { state: nextState, preview, damageDealt: actualDamage, killed: primaryKilled };
}

/**
 * Direct attack against a destructible battlefield prop (explosive barrel, wooden crate, barricade, sandbags).
 * Allows tactical players to detonate red fuel barrels next to enemies or blast away enemy cover!
 */
export function attackObstacle(
  state: BattleState,
  attackerId: string,
  obstacleId: string,
  weaponMode: WeaponMode = 'primary',
  rng: () => number = Math.random,
): { state: BattleState; destroyed: boolean; exploded: boolean } {
  const attacker = state.units.find((u) => u.id === attackerId && u.alive && !u.hasFiredThisAction);
  const targetObs = state.obstacles.find(
    (o) => o.id === obstacleId && !o.destroyed && (o.destructibleByFire || o.destructibleByTank),
  );
  if (!attacker || !targetObs) return { state, destroyed: false, exploded: false };

  const ox = targetObs.x + targetObs.w / 2;
  const oy = targetObs.y + targetObs.h / 2;
  const dist = getDistance(attacker.x, attacker.y, ox, oy);
  const maxRange = attacker.range + (attacker.elevation > 0 ? 75 : 0);
  if (dist > maxRange) return { state, destroyed: false, exploded: false };

  let nextEventId = state.nextEventId;
  const nextLogs = [...state.logs];
  const nextEffects = [...state.effects];
  const aimAngle = Math.atan2(oy - attacker.y, ox - attacker.x);
  const dmg = attacker.isTank || attacker.unitClass === 'lancer' ? 120 : 65;

  const updatedObstacles = state.obstacles.map((o) => ({ ...o }));
  const hitObs = updatedObstacles.find((o) => o.id === obstacleId)!;
  hitObs.hp = Math.max(0, (hitObs.hp ?? 50) - dmg);
  const destroyed = hitObs.hp <= 0;
  if (destroyed) hitObs.destroyed = true;
  const exploded = destroyed && Boolean(hitObs.explosive);

  nextEffects.push({
    id: nextEventId++,
    kind: exploded || attacker.isTank ? 'explosion' : 'shot',
    fromX: attacker.x,
    fromY: attacker.y,
    toX: ox,
    toY: oy,
    color: exploded ? '#FF6B2B' : '#E9B959',
    damage: exploded ? 95 : dmg,
    isCrit: exploded,
    label: exploded ? 'ДЕТОНАЦИЯ БОЧКИ!' : destroyed ? 'РАЗРУШЕНО!' : `-${dmg}`,
    timestamp: Date.now(),
  });

  let enemiesDefeatedDelta = 0;
  let imperialKillsDelta = 0;
  let playerDamageTakenDelta = 0;
  const nextCraters = [...(state.craters ?? [])];

  const obstacleAimFacing = resolveSafeAimFacing(attacker, aimAngle, {
    width: state.width,
    height: state.height,
    obstacles: updatedObstacles,
    units: state.units,
  });

  let updatedUnits = state.units.map((u) => {
    if (u.id === attacker.id) {
      return {
        ...u,
        facing: obstacleAimFacing,
        secondaryAmmo: weaponMode === 'secondary' ? Math.max(0, u.secondaryAmmo - 1) : u.secondaryAmmo,
        hasFiredThisAction: true,
        recoilTimer: 0.22,
      };
    }
    return u;
  });

  const nextBloodDecals = [...state.bloodDecals];
  const nextSeveredLimbs = [...state.severedLimbs];

  if (exploded) {
    // Barrel explosion leaves a persistent tactical crater!
    nextCraters.push({
      id: `crater_${nextEventId++}`,
      x: ox,
      y: oy,
      radius: 46,
    });
    // Chain-destroy nearby destructibles & blast every unit in 115 radius!
    for (const other of updatedObstacles) {
      if (other.destroyed || other.id === hitObs.id || !other.destructibleByFire) continue;
      if (getDistance(ox, oy, other.x + other.w / 2, other.y + other.h / 2) <= 105) {
        other.destroyed = true;
        other.hp = 0;
      }
    }
    updatedUnits = updatedUnits.map((u) => {
      if (!u.alive) return u;
      if (getDistance(u.x, u.y, ox, oy) > 115) {
        return { ...u, inCover: isUnitInCover(u, updatedObstacles, nextCraters) };
      }
      const blastDmg =
        u.faction === 'ardenna' && isCheatActive(state.cheats, 'godMode')
          ? 0
          : u.isTank
            ? 125
            : 95;
      if (blastDmg <= 0) {
        return { ...u, inCover: isUnitInCover(u, updatedObstacles, nextCraters) };
      }
      const nextHp = Math.max(0, u.hp - blastDmg);
      const died = nextHp <= 0;
      if (died && u.faction === 'imperial') enemiesDefeatedDelta++;
      if (died && u.faction === 'ardenna') imperialKillsDelta++;
      if (u.faction === 'ardenna') playerDamageTakenDelta += blastDmg;
      const trauma = applyInfantryTrauma(
        u,
        blastDmg,
        nextHp,
        { isExplosive: true, isCrit: true },
        {
          bloodDecals: nextBloodDecals,
          severedLimbs: nextSeveredLimbs,
          effects: nextEffects,
          logs: nextLogs,
          turn: state.turn,
          nextId: () => nextEventId++,
          rng,
        },
      );
      if (died) {
        nextEffects.push({
          id: nextEventId++,
          kind: 'ko',
          fromX: u.x,
          fromY: u.y,
          toX: u.x,
          toY: u.y,
          color: u.faction === 'imperial' ? '#C43832' : '#2C5C8A',
          label: 'ВЫВЕДЕН ИЗ СТРОЯ',
          timestamp: Date.now(),
        });
      }
      return {
        ...u,
        hp: nextHp,
        alive: !died,
        koTimer: died ? 1 : 0,
        hitFlashTimer: 0.35,
        inCover: isUnitInCover(u, updatedObstacles, nextCraters),
        woundLevel: trauma.woundLevel,
        bleeding: trauma.bleeding,
        severedLimbs: trauma.severedLimbs,
      };
    });
    nextLogs.unshift({
      id: nextEventId++,
      turn: state.turn,
      text: `${attacker.name} взорвал «${hitObs.label ?? 'бочки с этеритом'}» — взрыв оставил воронку (укрытие для пехоты, помеха для танков)!`,
      tone: 'player',
    });
  } else {
    updatedUnits = updatedUnits.map((u) => ({
      ...u,
      inCover: isUnitInCover(u, updatedObstacles, nextCraters),
    }));
    nextLogs.unshift({
      id: nextEventId++,
      turn: state.turn,
      text: destroyed
        ? `${attacker.name} разнёс «${hitObs.label ?? 'укрытие'}» в щепки!`
        : `${attacker.name} повредил «${hitObs.label ?? 'укрытие'}».`,
      tone: 'player',
    });
  }

  const shout = pickBattleShout(
    attacker,
    {
      isCritOrKill: exploded || enemiesDefeatedDelta > 0,
      isFirstShotOfBattle: !state.hasTriggeredShoutYet && attacker.faction === 'ardenna',
      eventId: nextEventId++,
    },
    rng,
  );

  const prevObsCounters = state.tacticalCounters ?? {
    highGroundHits: 0,
    obstaclesDestroyed: 0,
    weakpointHits: 0,
    flankOrSniperKills: 0,
    dismemberments: 0,
    bleedHeals: 0,
    secretsFound: 0,
    baseCapturedVictory: false,
  };
  const newObsDismembers = Math.max(0, nextSeveredLimbs.length - state.severedLimbs.length);
  const nextMorale = updateFactionMoraleOnKills(
    state.morale,
    enemiesDefeatedDelta,
    imperialKillsDelta,
  );

  const nextState = evaluateBattleOutcome({
    ...state,
    phase: attacker.faction === 'ardenna' ? 'player_action' : state.phase,
    targetUnitId: null,
    weaponMode: 'primary',
    units: updatedUnits,
    obstacles: updatedObstacles,
    craters: nextCraters,
    morale: nextMorale,
    ardennaKills: (state.ardennaKills ?? 0) + enemiesDefeatedDelta,
    imperialKills: (state.imperialKills ?? 0) + imperialKillsDelta,
    camps: syncCampOccupancy(state.camps, updatedUnits, updatedObstacles),
    bloodDecals: nextBloodDecals.slice(-60),
    severedLimbs: nextSeveredLimbs.slice(-24),
    tacticalCounters: {
      ...prevObsCounters,
      obstaclesDestroyed:
        prevObsCounters.obstaclesDestroyed + (destroyed && attacker.faction === 'ardenna' ? 1 : 0),
      dismemberments:
        prevObsCounters.dismemberments + (attacker.faction === 'ardenna' ? newObsDismembers : 0),
    },
    logs: nextLogs.slice(0, 30),
    effects: nextEffects.slice(-24),
    nextEventId,
    enemiesDefeated: state.enemiesDefeated + enemiesDefeatedDelta,
    damageTaken: state.damageTaken + playerDamageTakenDelta,
    activeShout: shout ?? state.activeShout,
    hasTriggeredShoutYet: state.hasTriggeredShoutYet || Boolean(shout),
  });

  return { state: nextState, destroyed, exploded };
}

/**
 * Checks whether player infantry can build field sandbag cover directly in front of them.
 */
export function canBuildCover(state: BattleState, unitId: string): boolean {
  const unit = state.units.find((u) => u.id === unitId && u.alive && !u.isTank);
  const freeAp = unit?.faction === 'ardenna' && isCheatActive(state.cheats, 'infiniteAp');
  if (!unit || unit.platformId || unit.insideBuildingId || (!freeAp && unit.ap < 25)) return false;
  if ((unit.inventory.sandbag_kit ?? 0) <= 0) return false;
  return true;
}

/**
 * Builds a destructible sandbag barricade directly in front of the player's soldier,
 * immediately providing cover (Armor + Evasion bonus) and syncing dynamically to 3D!
 */
export function buildCover(
  state: BattleState,
  unitId: string,
): { state: BattleState; ok: boolean; obstacleId?: string } {
  if (!canBuildCover(state, unitId)) return { state, ok: false };
  const unit = state.units.find((u) => u.id === unitId && u.alive && !u.isTank)!;

  const cos = Math.cos(unit.facing);
  const sin = Math.sin(unit.facing);
  const horizontalFacing = Math.abs(cos) >= Math.abs(sin);
  const w = horizontalFacing ? 22 : 62;
  const h = horizontalFacing ? 62 : 22;
  const cx = Math.max(42, Math.min(state.width - 42, unit.x + cos * 38));
  const cy = Math.max(42, Math.min(state.height - 42, unit.y + sin * 38));
  const x = Math.round(cx - w / 2);
  const y = Math.round(cy - h / 2);

  // Prevent building inside water, mountain chasms, or solid buildings
  const blocked = state.obstacles.some(
    (obs) =>
      !obs.destroyed &&
      (obs.kind === 'water' || obs.kind === 'chasm' || obs.kind === 'building' || obs.kind === 'tower') &&
      x < obs.x + obs.w &&
      x + w > obs.x &&
      y < obs.y + obs.h &&
      y + h > obs.y,
  );
  if (blocked) return { state, ok: false };

  let nextEventId = state.nextEventId;
  const obsId = `built_sb_${nextEventId++}`;
  const newBarricade: MapObstacle = {
    id: obsId,
    kind: 'sandbag',
    x,
    y,
    w,
    h,
    blocksMovement: true,
    blocksSight: false,
    grantsCover: true,
    destructibleByTank: true,
    destructibleByFire: true,
    hp: 95,
    maxHp: 95,
    destroyed: false,
    elevationLevel: getTerrainElevationTierAt(cx, cy, state.obstacles),
    label: 'Полевое укрытие',
  };

  const freeAp = unit.faction === 'ardenna' && isCheatActive(state.cheats, 'infiniteAp');
  const nextObstacles = [...state.obstacles, newBarricade];
  const nextUnits = state.units.map((u) => {
    if (u.id === unit.id) {
      const updated = {
        ...u,
        ap: freeAp ? u.ap : Math.max(0, u.ap - 25),
        stance: 'crouching' as UnitStance,
        inventory: {
          ...u.inventory,
          sandbag_kit: Math.max(0, (u.inventory.sandbag_kit ?? 1) - 1),
        },
      };
      return { ...updated, inCover: isUnitInCover(updated, nextObstacles, state.craters ?? []) };
    }
    return { ...u, inCover: isUnitInCover(u, nextObstacles, state.craters ?? []) };
  });

  return {
    ok: true,
    obstacleId: obsId,
    state: {
      ...state,
      obstacles: nextObstacles,
      units: nextUnits,
      effects: [
        ...state.effects,
        {
          id: nextEventId++,
          kind: 'build_cover' as const,
          fromX: unit.x,
          fromY: unit.y,
          toX: cx,
          toY: cy,
          color: '#DFB86B',
          label: 'УКРЫТИЕ ПОСТРОЕНО (+БРОНЯ / +УКЛОН)',
          timestamp: Date.now(),
        },
      ].slice(-24),
      logs: [
        {
          id: nextEventId++,
          turn: state.turn,
          text: `${unit.name} возвёл полевое укрытие из мешков с песком (+18 брони и +20 уклонения за укрытием)!`,
          tone: 'player' as const,
        },
        ...state.logs,
      ].slice(0, 30),
      nextEventId,
    },
  };
}

export interface BuildingInteractionInfo {
  building: MapObstacle;
  action: 'enter' | 'exit' | 'floor_up' | 'floor_down';
  canExit?: boolean;
  apCost: number;
  label: string;
}

export function getBuildingInteraction(
  state: BattleState,
  unitId: string,
): BuildingInteractionInfo | null {
  const unit = state.units.find((u) => u.id === unitId && u.alive && !u.isTank);
  if (!unit || unit.platformId) return null;
  const freeAp = unit.faction === 'ardenna' && isCheatActive(state.cheats, 'infiniteAp');

  // Inside an enterable building -> go up/down interior stairs or exit through doorway
  if (unit.insideBuildingId) {
    const bld = state.obstacles.find((o) => o.id === unit.insideBuildingId && !o.destroyed);
    if (!bld) return null;
    const floor = unit.buildingFloor ?? 0;
    const totalFloors = bld.floors ?? 1;
    if (floor === 0 && totalFloors >= 2) {
      const cost = freeAp ? 0 : 15;
      if (freeAp || unit.ap >= 15) {
        return {
          building: bld,
          action: 'floor_up',
          canExit: freeAp || unit.ap >= 10,
          apCost: cost,
          label: 'На 2-й эт. здания [F]',
        };
      }
      if (freeAp || unit.ap >= 10) {
        return {
          building: bld,
          action: 'exit',
          canExit: true,
          apCost: freeAp ? 0 : 10,
          label: 'Выйти из здания [F]',
        };
      }
      return null;
    }
    if (floor >= 1) {
      if (!freeAp && unit.ap < 10) return null;
      return {
        building: bld,
        action: 'floor_down',
        canExit: false,
        apCost: freeAp ? 0 : 10,
        label: 'На 1-й эт. здания [F]',
      };
    }
    if (!freeAp && unit.ap < 10) return null;
    return {
      building: bld,
      action: 'exit',
      canExit: true,
      apCost: freeAp ? 0 : 10,
      label: 'Выйти из здания [F]',
    };
  }

  // Outdoors -> check proximity to any enterable building doorway
  if (!freeAp && unit.ap < 10) return null;
  let best: MapObstacle | null = null;
  let bestDist = Infinity;
  for (const obs of state.obstacles) {
    if (obs.kind !== 'building' || !obs.enterable || obs.destroyed) continue;
    const door = getBuildingDoorway(obs);
    const dDoor = Math.min(
      getDistance(unit.x, unit.y, door.outsideX, door.outsideY),
      getDistance(unit.x, unit.y, door.doorX, door.doorY),
    );
    if (dDoor <= 74 || pointInRect(unit.x, unit.y, obs, 34)) {
      if (dDoor < bestDist) {
        bestDist = dDoor;
        best = obs;
      }
    }
  }
  if (!best) return null;
  return {
    building: best,
    action: 'enter',
    apCost: freeAp ? 0 : 10,
    label: 'Войти в здание [F]',
  };
}

export function interactWithBuilding(
  state: BattleState,
  unitId: string,
  forcedAction?: 'enter' | 'exit' | 'floor_up' | 'floor_down',
): BattleState {
  const unit = state.units.find((u) => u.id === unitId && u.alive && !u.isTank);
  if (!unit || unit.platformId) return state;

  const info = getBuildingInteraction(state, unitId);
  if (!info) return state;

  const action = forcedAction ?? info.action;
  const bld = info.building;
  const freeAp = unit.faction === 'ardenna' && isCheatActive(state.cheats, 'infiniteAp');
  const apCost = freeAp ? 0 : action === 'floor_up' ? 15 : 10;
  if (!freeAp && unit.ap < apCost) return state;

  const door = getBuildingDoorway(bld);
  const bldBaseLvl =
    bld.elevationLevel ??
    Math.round(
      getContinuousTerrainLevelAt(bld.x + bld.w / 2, bld.y + bld.h / 2, state.obstacles).level,
    );

  let destX = unit.x;
  let destY = unit.y;
  let nextInsideBuildingId: string | null = unit.insideBuildingId ?? null;
  let nextFloor = unit.buildingFloor ?? 0;
  let nextElevation = unit.elevation;
  let calloutLabel = '';
  let logText = '';

  if (action === 'enter') {
    destX = bld.x + bld.w / 2;
    destY = bld.y + bld.h / 2;
    nextInsideBuildingId = bld.id;
    nextFloor = 0;
    nextElevation = bldBaseLvl;
    calloutLabel = 'В ЗДАНИИ · 1-Й ЭТ.';
    logText = `${unit.name} вошёл в здание «${bld.label ?? 'строение'}» (+26 броня / +24 уклон · стрельба из окон).`;
  } else if (action === 'exit') {
    destX = door.outsideX;
    destY = door.outsideY;
    nextInsideBuildingId = null;
    nextFloor = 0;
    nextElevation = getTerrainElevationTierAt(destX, destY, state.obstacles);
    calloutLabel = 'ВЫХОД НА УЛИЦУ';
    logText = `${unit.name} вышел из здания «${bld.label ?? 'строение'}».`;
  } else if (action === 'floor_up') {
    if ((bld.floors ?? 1) < 2) return state;
    destX = Math.max(bld.x + 16, Math.min(bld.x + bld.w - 16, unit.x));
    destY = Math.max(bld.y + 16, Math.min(bld.y + bld.h - 16, unit.y));
    nextInsideBuildingId = bld.id;
    nextFloor = 1;
    nextElevation = bldBaseLvl + 1;
    calloutLabel = '2-Й ЭТАЖ ЗДАНИЯ · ВЫСОТА!';
    logText = `${unit.name} поднялся по внутренней лестнице на 2-й этаж здания «${bld.label ?? 'строение'}» — укрытие и преимущество высоты!`;
  } else {
    // floor_down
    nextInsideBuildingId = bld.id;
    nextFloor = 0;
    nextElevation = bldBaseLvl;
    calloutLabel = '1-Й ЭТАЖ ЗДАНИЯ';
    logText = `${unit.name} спустился на 1-й этаж здания «${bld.label ?? 'строение'}».`;
  }

  let nextEventId = state.nextEventId;
  const updatedUnits = state.units.map((u) => {
    if (u.id !== unit.id) return u;
    const candidate: BattleUnit = {
      ...u,
      x: destX,
      y: destY,
      elevation: nextElevation,
      insideBuildingId: nextInsideBuildingId,
      buildingFloor: nextFloor,
      stance: 'standing' as UnitStance,
      ap: Math.max(0, u.ap - apCost),
    };
    return {
      ...candidate,
      inCover: isUnitInCover(candidate, state.obstacles, state.craters ?? []),
    };
  });

  const nextState: BattleState = {
    ...state,
    units: updatedUnits,
    camps: syncCampOccupancy(state.camps, updatedUnits, state.obstacles),
    effects: [
      ...state.effects,
      {
        id: nextEventId++,
        kind: 'potential' as const,
        fromX: destX,
        fromY: destY,
        toX: destX,
        toY: destY,
        color: '#E5BE66',
        label: calloutLabel,
        timestamp: Date.now(),
      },
    ].slice(-20),
    logs: [
      {
        id: nextEventId++,
        turn: state.turn,
        text: logText,
        tone: unit.faction === 'ardenna' ? ('player' as const) : ('enemy' as const),
      },
      ...state.logs,
    ].slice(0, 30),
    nextEventId,
  };
  return unit.faction === 'ardenna' ? checkAndDiscoverSecrets(nextState, unit.id) : nextState;
}

export function getClimbableLadder(
  state: BattleState,
  unitId: string,
): { platform: MapObstacle; action: 'up' | 'down' } | null {
  const unit = state.units.find((u) => u.id === unitId && u.alive && !u.isTank);
  if (!unit || unit.insideBuildingId) return null;
  const freeAp = unit.faction === 'ardenna' && isCheatActive(state.cheats, 'infiniteAp');

  if (unit.platformId) {
    const plat = state.obstacles.find((o) => o.id === unit.platformId && !o.destroyed);
    if (plat && (freeAp || unit.ap >= 15)) {
      return { platform: plat, action: 'down' };
    }
    return null;
  }

  if (!freeAp && unit.ap < 20) return null;
  for (const obs of state.obstacles) {
    if (obs.kind !== 'tower' || obs.destroyed) continue;
    const base = getLadderBasePoint(obs);
    if (getDistance(unit.x, unit.y, base.x, base.y) <= 68 || pointInRect(unit.x, unit.y, obs, 44)) {
      return { platform: obs, action: 'up' };
    }
  }
  return null;
}

export function climbLadder(state: BattleState, unitId: string): BattleState {
  const info = getClimbableLadder(state, unitId);
  const unit = state.units.find((u) => u.id === unitId && u.alive && !u.isTank);
  if (!unit) return state;
  if (!info) {
    // Seamless [F] shortcut: if not at a watchtower, interact with nearby/occupied enterable building!
    return interactWithBuilding(state, unitId);
  }
  if (info.action === 'up') {
    const bldInfo = getBuildingInteraction(state, unitId);
    if (bldInfo && bldInfo.action === 'enter') {
      const ladderBase = getLadderBasePoint(info.platform);
      const door = getBuildingDoorway(bldInfo.building);
      const dTower = getDistance(unit.x, unit.y, ladderBase.x, ladderBase.y);
      const dDoor = Math.min(
        getDistance(unit.x, unit.y, door.outsideX, door.outsideY),
        getDistance(unit.x, unit.y, door.doorX, door.doorY),
      );
      if (dDoor <= dTower) {
        return interactWithBuilding(state, unitId, 'enter');
      }
    }
  }

  let nextEventId = state.nextEventId;
  const { platform, action } = info;
  const base = getLadderBasePoint(platform);
  const destX = action === 'up' ? platform.x + platform.w / 2 : base.x;
  const destY = action === 'up' ? platform.y + platform.h / 2 : base.y;
  const freeAp = unit.faction === 'ardenna' && isCheatActive(state.cheats, 'infiniteAp');
  const apCost = freeAp ? 0 : action === 'up' ? 20 : 15;
  const baseTier =
    platform.elevationLevel ??
    getTerrainElevationTierAt(platform.x + platform.w / 2, platform.y + platform.h / 2, state.obstacles);
  const destElevation =
    action === 'up' ? baseTier + 1 : getTerrainElevationTierAt(destX, destY, state.obstacles);

  const updatedUnits = state.units.map((u) =>
    u.id === unit.id
      ? {
          ...u,
          x: destX,
          y: destY,
          elevation: destElevation,
          platformId: action === 'up' ? platform.id : null,
          stance: 'standing' as UnitStance,
          ap: Math.max(0, u.ap - apCost),
          inCover:
            action === 'up'
              ? true
              : isUnitInCover(
                  { ...u, x: destX, y: destY, elevation: destElevation, platformId: null },
                  state.obstacles,
                  state.craters ?? [],
                ),
        }
      : u,
  );

  const climbedState: BattleState = {
    ...state,
    units: updatedUnits,
    camps: syncCampOccupancy(state.camps, updatedUnits, state.obstacles),
    effects: [
      ...state.effects,
      {
        id: nextEventId++,
        kind: 'potential' as const,
        fromX: destX,
        fromY: destY,
        toX: destX,
        toY: destY,
        color: '#E5BE66',
        label: action === 'up' ? '2-Й ЭТАЖ · ВЫСОТА!' : 'СПУСК С ВЫШКИ',
        timestamp: Date.now(),
      },
    ].slice(-20),
    logs: [
      {
        id: nextEventId++,
        turn: state.turn,
        text:
          action === 'up'
            ? `${unit.name} поднялся по лестнице на 2-й этаж (${platform.label ?? 'вышка'}) — получено преимущество по высоте!`
            : `${unit.name} спустился по лестнице на землю.`,
        tone: 'player' as const,
      },
      ...state.logs,
    ].slice(0, 30),
    nextEventId,
  };
  return unit.faction === 'ardenna' ? checkAndDiscoverSecrets(climbedState, unit.id) : climbedState;
}

export function setUnitStance(
  state: BattleState,
  unitId: string,
  stance: UnitStance,
): BattleState {
  const unit = state.units.find((u) => u.id === unitId && u.alive && !u.isTank);
  if (!unit || unit.stance === stance) return state;

  let nextEventId = state.nextEventId;
  const label =
    stance === 'prone'
      ? 'ЛЁЖА (+42% защиты · +18% точн.)'
      : stance === 'crouching'
        ? 'ПРИСЕВ (+22% защиты · +8% точн.)'
        : 'СТОЯ (полная скорость)';

  return {
    ...state,
    units: state.units.map((u) => (u.id === unit.id ? { ...u, stance } : u)),
    effects: [
      ...state.effects,
      {
        id: nextEventId++,
        kind: 'order' as const,
        fromX: unit.x,
        fromY: unit.y,
        toX: unit.x,
        toY: unit.y,
        color: '#7BD490',
        label,
        timestamp: Date.now(),
      },
    ].slice(-20),
    logs: [
      {
        id: nextEventId++,
        turn: state.turn,
        text: `${unit.name} сменил стойку: ${label}.`,
        tone: 'info' as const,
      },
      ...state.logs,
    ].slice(0, 30),
    nextEventId,
  };
}

export function useInventoryItem(
  state: BattleState,
  unitId: string,
  itemId: InventoryItemId,
): { state: BattleState; ok: boolean } {
  const unit = state.units.find((u) => u.id === unitId && u.alive);
  if (!unit || unit.inventory[itemId] <= 0) return { state, ok: false };

  let nextEventId = state.nextEventId;
  const freeAp = unit.faction === 'ardenna' && isCheatActive(state.cheats, 'infiniteAp');

  if (itemId === 'medkit') {
    const needsTreatment = unit.hp < unit.maxHp || unit.bleeding || unit.woundLevel !== 'none';
    if (!needsTreatment || (!freeAp && unit.ap < 15)) return { state, ok: false };
    const heal = Math.max(unit.isTank ? 180 : 85, Math.round(unit.maxHp * 0.45));
    const nextHp = Math.min(unit.maxHp, unit.hp + heal);
    const actualHeal = nextHp - unit.hp;
    const curedBleed = unit.bleeding;
    const nextWound: WoundLevel =
      unit.isTank || nextHp / unit.maxHp > 0.72 ? 'none' : 'wounded';
    return {
      ok: true,
      state: {
        ...state,
        units: state.units.map((u) =>
          u.id === unit.id
            ? {
                ...u,
                hp: nextHp,
                ap: freeAp ? u.ap : Math.max(0, u.ap - 15),
                bleeding: false,
                woundLevel: nextWound,
                inventory: { ...u.inventory, medkit: u.inventory.medkit - 1 },
              }
            : u,
        ),
        effects: [
          ...state.effects,
          {
            id: nextEventId++,
            kind: 'heal' as const,
            fromX: unit.x,
            fromY: unit.y,
            toX: unit.x,
            toY: unit.y,
            color: '#5CC980',
            damage: actualHeal,
            label: curedBleed
              ? `ПЕРЕВЯЗКА +${actualHeal} HP`
              : `${unit.isTank ? 'Ремкомплект' : 'Аптечка'} +${actualHeal} HP`,
            timestamp: Date.now(),
          },
        ].slice(-24),
        logs: [
          {
            id: nextEventId++,
            turn: state.turn,
            text: `${unit.name} использовал ${unit.isTank ? 'полевой ремкомплект' : 'аптечку'} (+${actualHeal} HP${curedBleed ? ', кровотечение остановлено' : ''}).`,
            tone: 'player' as const,
          },
          ...state.logs,
        ].slice(0, 30),
        nextEventId,
      },
    };
  }

  if (itemId === 'ammo_pack') {
    if (!freeAp && unit.ap < 15) return { state, ok: false };
    const nextAmmo = Math.max(unit.secondaryMaxAmmo, unit.secondaryAmmo + 1);
    return {
      ok: true,
      state: {
        ...state,
        units: state.units.map((u) =>
          u.id === unit.id
            ? {
                ...u,
                ap: freeAp ? u.ap : Math.max(0, u.ap - 15),
                secondaryAmmo: nextAmmo,
                attackBuff: Math.max(u.attackBuff, 0.18),
                inventory: { ...u.inventory, ammo_pack: u.inventory.ammo_pack - 1 },
              }
            : u,
        ),
        effects: [
          ...state.effects,
          {
            id: nextEventId++,
            kind: 'order' as const,
            fromX: unit.x,
            fromY: unit.y,
            toX: unit.x,
            toY: unit.y,
            color: '#F2C864',
            label: 'ДОП. ПАТРОНЫ · +18% УРОНА',
            timestamp: Date.now(),
          },
        ].slice(-20),
        logs: [
          {
            id: nextEventId++,
            turn: state.turn,
            text: `${unit.name} зарядил дополнительные патроны (боекомплект пополнен, +18% к урону).`,
            tone: 'player' as const,
          },
          ...state.logs,
        ].slice(0, 30),
        nextEventId,
      },
    };
  }

  // itemId === 'mine' (allowed on any natural terrain elevation, disallowed on towers or indoors)
  if (unit.isTank || unit.platformId || unit.insideBuildingId || (!freeAp && unit.ap < 25)) {
    return { state, ok: false };
  }
  const mx = Math.max(28, Math.min(state.width - 28, unit.x + Math.cos(unit.facing) * 34));
  const my = Math.max(28, Math.min(state.height - 28, unit.y + Math.sin(unit.facing) * 34));
  const newMine: BattleMine = {
    id: `mine_${nextEventId++}`,
    x: mx,
    y: my,
    ownerFaction: unit.faction,
    damage: 120,
    radius: 44,
    triggered: false,
  };
  return {
    ok: true,
    state: {
      ...state,
      mines: [...state.mines, newMine],
      units: state.units.map((u) =>
        u.id === unit.id
          ? {
              ...u,
              ap: freeAp ? u.ap : Math.max(0, u.ap - 25),
              inventory: { ...u.inventory, mine: u.inventory.mine - 1 },
            }
          : u,
      ),
      effects: [
        ...state.effects,
        {
          id: nextEventId++,
          kind: 'order' as const,
          fromX: mx,
          fromY: my,
          toX: mx,
          toY: my,
          color: '#E85A4F',
          label: 'МИНА УСТАНОВЛЕНА',
          timestamp: Date.now(),
        },
      ].slice(-20),
      logs: [
        {
          id: nextEventId++,
          turn: state.turn,
          text: `${unit.name} установил противопехотную/противотанковую мину на секторе!`,
          tone: 'player' as const,
        },
        ...state.logs,
      ].slice(0, 30),
      nextEventId,
    },
  };
}

/**
 * Unified validation checking whether `unit` stands on the valid control-point surface of `camp`.
 * Respects natural terrain elevation (plains, plateaus, hills at level 0..3), rejects units on
 * watchtower platforms or upper building floors, and rejects units on cliffs above/below the camp.
 */
export function isUnitOnCampSurface(
  unit: BattleUnit,
  camp: CampPoint,
  obstacles: MapObstacle[] = [],
): boolean {
  if (!unit.alive) return false;
  // Watchtower platforms cannot capture or contest a ground/plateau camp below them
  if (unit.platformId) return false;

  const campTerrain = getContinuousTerrainLevelAt(camp.x, camp.y, obstacles);
  const campExpectedTier = Math.round(campTerrain.level);

  if (unit.insideBuildingId) {
    const bld = obstacles.find((o) => o.id === unit.insideBuildingId && !o.destroyed);
    if (bld) {
      // Only ground floor (floor 0) of a building that actually encloses the camp center counts
      if ((unit.buildingFloor ?? 0) !== 0) return false;
      if (!pointInRect(camp.x, camp.y, bld, 0)) return false;
    } else if ((unit.buildingFloor ?? 0) !== 0) {
      return false;
    }
  }

  const tol = BALANCE.colliders.campSurfaceElevationTolerance;
  const unitTerrain = getContinuousTerrainLevelAt(unit.x, unit.y, obstacles);
  if (Math.abs(unitTerrain.level - campTerrain.level) > tol) return false;
  if (Math.abs(unit.elevation - campExpectedTier) > tol) return false;
  return true;
}

/**
 * Live occupancy check: marks a base as being captured (`captureFaction`) when an opposing
 * unit stands on its valid camp surface inside its perimeter uncontested, or resets capture
 * progress if cleared/contested.
 */
export function syncCampOccupancy(
  camps: CampPoint[],
  units: BattleUnit[],
  obstacles: MapObstacle[] = [],
): CampPoint[] {
  return camps.map((camp) => {
    const opposingFaction = camp.owner === 'ardenna' ? 'imperial' : 'ardenna';
    const hasOpposing = units.some(
      (u) =>
        u.faction === opposingFaction &&
        isUnitOnCampSurface(u, camp, obstacles) &&
        getDistance(u.x, u.y, camp.x, camp.y) <= camp.radius + 16,
    );
    const hasDefender = units.some(
      (u) =>
        u.faction === camp.owner &&
        isUnitOnCampSurface(u, camp, obstacles) &&
        getDistance(u.x, u.y, camp.x, camp.y) <= camp.radius + 26,
    );

    if (hasOpposing && !hasDefender) {
      return {
        ...camp,
        captureFaction: opposingFaction,
        captureTurns: camp.captureFaction === opposingFaction ? (camp.captureTurns ?? 0) : 0,
      };
    }
    return {
      ...camp,
      captureFaction: null,
      captureTurns: 0,
    };
  });
}

/**
 * Advances 2-turn base capture countdown for `holdingFaction` at the end of their turn.
 * Holding the enemy/player base uncontested for 2 turns flips its owner and triggers auto-victory/defeat!
 */
export function advanceBaseCaptureProgress(
  state: BattleState,
  holdingFaction: 'ardenna' | 'imperial',
): BattleState {
  if (state.outcome !== 'ongoing') return state;

  let nextEventId = state.nextEventId;
  const nextEffects = [...state.effects];
  const nextLogs = [...state.logs];
  const synced = syncCampOccupancy(state.camps, state.units, state.obstacles);

  const nextCamps = synced.map((camp) => {
    if (camp.owner === holdingFaction) return camp;
    if (camp.captureFaction !== holdingFaction) {
      return { ...camp, captureFaction: null, captureTurns: 0 };
    }

    const nextTurns = (camp.captureTurns ?? 0) + 1;
    if (nextTurns >= BASE_CAPTURE_TURNS_REQUIRED) {
      nextEffects.push({
        id: nextEventId++,
        kind: 'capture',
        fromX: camp.x,
        fromY: camp.y,
        toX: camp.x,
        toY: camp.y - 45,
        color: holdingFaction === 'ardenna' ? '#2A629A' : '#B52B27',
        label: `БАЗА ЗАХВАЧЕНА (2/2): ${camp.name}`,
        timestamp: Date.now(),
      });
      nextLogs.unshift({
        id: nextEventId++,
        turn: state.turn,
        text:
          holdingFaction === 'ardenna'
            ? `База «${camp.name}» удержана 2 хода и полностью захвачена 7-м отрядом — победа!`
            : `Империя удержала базу «${camp.name}» 2 хода и захватила наш штаб!`,
        tone: holdingFaction === 'ardenna' ? 'objective' : 'enemy',
      });
      return {
        ...camp,
        owner: holdingFaction,
        captureFaction: holdingFaction,
        captureTurns: BASE_CAPTURE_TURNS_REQUIRED,
      };
    }

    nextEffects.push({
      id: nextEventId++,
      kind: 'capture',
      fromX: camp.x,
      fromY: camp.y,
      toX: camp.x,
      toY: camp.y - 36,
      color: holdingFaction === 'ardenna' ? '#E5BE66' : '#E0574F',
      label: `УДЕРЖАНИЕ БАЗЫ ${nextTurns}/${BASE_CAPTURE_TURNS_REQUIRED}`,
      timestamp: Date.now(),
    });
    nextLogs.unshift({
      id: nextEventId++,
      turn: state.turn,
      text:
        holdingFaction === 'ardenna'
          ? `7-й отряд удерживает базу «${camp.name}» (${nextTurns}/${BASE_CAPTURE_TURNS_REQUIRED} хода до автопобеды)!`
          : `ВНИМАНИЕ! Империя удерживает нашу базу «${camp.name}» (${nextTurns}/${BASE_CAPTURE_TURNS_REQUIRED} хода до поражения)!`,
      tone: holdingFaction === 'ardenna' ? 'objective' : 'enemy',
    });
    return {
      ...camp,
      captureFaction: holdingFaction,
      captureTurns: nextTurns,
    };
  });

  return evaluateBattleOutcome({
    ...state,
    camps: nextCamps,
    effects: nextEffects.slice(-20),
    logs: nextLogs.slice(0, 30),
    nextEventId,
  });
}

export function canUnitCaptureCamp(state: BattleState, unitId: string): string | null {
  const unit = state.units.find((u) => u.id === unitId && u.alive);
  if (!unit) return null;

  for (const camp of state.camps) {
    if (camp.owner === unit.faction) continue;
    if (!isUnitOnCampSurface(unit, camp, state.obstacles)) continue;
    if (getDistance(unit.x, unit.y, camp.x, camp.y) <= camp.radius + 16) {
      // Base cannot have living opposing defenders on the camp surface inside radius
      const contested = state.units.some(
        (other) =>
          other.faction !== unit.faction &&
          isUnitOnCampSurface(other, camp, state.obstacles) &&
          getDistance(other.x, other.y, camp.x, camp.y) <= camp.radius + 26,
      );
      if (!contested) return camp.id;
    }
  }
  return null;
}

/**
 * Fortifies unit foothold on an enemy base (grants defensive cover & crouching stance while holding for 2 turns).
 */
export function captureCamp(state: BattleState, unitId: string): BattleState {
  const campId = canUnitCaptureCamp(state, unitId);
  const unit = state.units.find((u) => u.id === unitId && u.alive);
  if (!campId || !unit) return state;

  let nextEventId = state.nextEventId;
  const camp = state.camps.find((c) => c.id === campId)!;
  const currentTurns = camp.captureFaction === unit.faction ? (camp.captureTurns ?? 0) : 0;

  const nextCamps = state.camps.map((c) =>
    c.id === campId
      ? { ...c, captureFaction: unit.faction, captureTurns: currentTurns }
      : c,
  );
  const nextUnits = state.units.map((u) =>
    u.id === unit.id
      ? {
          ...u,
          defenseBuff: Math.min(0.45, u.defenseBuff + 0.2),
          stance: u.isTank ? u.stance : ('crouching' as UnitStance),
          inCover: true,
        }
      : u,
  );
  const nextEffects: BattleEffectEvent[] = [
    ...state.effects,
    {
      id: nextEventId++,
      kind: 'capture',
      fromX: camp.x,
      fromY: camp.y,
      toX: camp.x,
      toY: camp.y - 45,
      color: unit.faction === 'ardenna' ? '#2A629A' : '#B52B27',
      label: `УКРЕПЛЕНИЕ НА БАЗЕ (${currentTurns}/${BASE_CAPTURE_TURNS_REQUIRED} ХОДА)`,
      timestamp: Date.now(),
    },
  ];
  const nextLogs = [
    {
      id: nextEventId++,
      turn: state.turn,
      text: `${unit.name} занял круговую оборону на базе «${camp.name}» (+20% защиты · удержание ${currentTurns}/${BASE_CAPTURE_TURNS_REQUIRED} хода).`,
      tone: 'objective' as const,
    },
    ...state.logs,
  ].slice(0, 30);

  return evaluateBattleOutcome({
    ...state,
    units: nextUnits,
    camps: nextCamps,
    effects: nextEffects.slice(-20),
    logs: nextLogs,
    nextEventId,
  });
}

export function applyCommanderOrder(
  state: BattleState,
  orderId: string,
  trainingLevel: number,
): BattleState {
  if (state.phase !== 'player_command' || state.outcome !== 'ongoing') return state;
  const order = COMMANDER_ORDERS.find((o) => o.id === orderId);
  const effectiveCpCost = isCheatActive(state.cheats, 'infiniteCp') ? 0 : (order?.cpCost ?? 0);
  if (!order || trainingLevel < order.requiredTrainingLevel || state.cp < effectiveCpCost) {
    return state;
  }

  let nextEventId = state.nextEventId;
  const nextUnits = state.units.map((u) => {
    if (u.faction !== 'ardenna' || !u.alive) return u;
    if (order.effect === 'defense_all') {
      return { ...u, defenseBuff: Math.min(0.45, u.defenseBuff + 0.25) };
    }
    if (order.effect === 'attack_all') {
      return { ...u, attackBuff: Math.min(0.45, u.attackBuff + 0.28) };
    }
    if (order.effect === 'repair_tank') {
      const pct = u.isTank ? 0.4 : 0.3;
      const nextHp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * pct));
      return {
        ...u,
        hp: nextHp,
        bleeding: false,
        woundLevel: u.isTank || nextHp / u.maxHp > 0.72 ? ('none' as WoundLevel) : ('wounded' as WoundLevel),
      };
    }
    if (order.effect === 'rally_ap') {
      return { ...u, ap: Math.min(u.maxAp + 40, u.ap + 40) };
    }
    return u;
  });

  const leader = nextUnits.find((u) => u.faction === 'ardenna' && u.alive);
  const nextEffects: BattleEffectEvent[] = [
    ...state.effects,
    {
      id: nextEventId++,
      kind: 'order',
      fromX: leader?.x ?? state.width / 2,
      fromY: leader?.y ?? state.height / 2,
      toX: leader?.x ?? state.width / 2,
      toY: (leader?.y ?? state.height / 2) - 44,
      color: '#D4A14A',
      label: `ПРИКАЗ: ${order.name}`,
      timestamp: Date.now(),
    },
  ];

  return {
    ...state,
    cp: state.cp - effectiveCpCost,
    units: nextUnits,
    effects: nextEffects.slice(-20),
    logs: [
      {
        id: nextEventId++,
        turn: state.turn,
        text: `Командирский приказ «${order.name}» исполнен (-${effectiveCpCost} CP).`,
        tone: 'potential' as const,
      },
      ...state.logs,
    ].slice(0, 30),
    nextEventId,
  };
}

export function evaluateBattleOutcome(rawState: BattleState): BattleState {
  const state = syncBattleSideObjectives(rawState);
  if (state.outcome !== 'ongoing') return state;

  const edelweiss = state.units.find((u) => u.characterId === 'edelweiss');
  const alivePlayers = state.units.filter((u) => u.faction === 'ardenna' && u.alive);
  const aliveEnemies = state.units.filter((u) => u.faction === 'imperial' && u.alive);

  // Automatic Defeat if Imperial troops held & captured the Player's Base for 2 consecutive turns!
  const playerBase = state.camps.find((c) => (c.initialOwner ?? (c.isObjective ? 'imperial' : 'ardenna')) === 'ardenna');
  if (playerBase && playerBase.owner === 'imperial') {
    return {
      ...state,
      outcome: 'defeat',
      defeatReason: `Империя захватила и удержала нашу базу (${playerBase.name}) 2 хода подряд.`,
    };
  }

  // Automatic Victory on ANY map if Ardenna held & captured the Enemy's Base for 2 consecutive turns!
  const enemyBase = state.camps.find((c) => (c.initialOwner ?? (c.isObjective ? 'imperial' : 'ardenna')) === 'imperial');
  if (enemyBase && enemyBase.owner === 'ardenna') {
    return {
      ...state,
      outcome: 'victory',
      tacticalCounters: {
        ...state.tacticalCounters,
        baseCapturedVictory: true,
      },
    };
  }

  // Unit elimination / boss defeat checks
  if (edelweiss && !edelweiss.alive) {
    return {
      ...state,
      outcome: 'defeat',
      defeatReason: 'Танк «Эдельвейс-IV» уничтожен.',
    };
  }
  if (alivePlayers.length === 0) {
    return {
      ...state,
      outcome: 'defeat',
      defeatReason: 'Весь 7-й отряд выведен из строя.',
    };
  }

  if (state.victoryType === 'capture_camp') {
    if (aliveEnemies.length === 0) {
      return { ...state, outcome: 'victory' };
    }
  } else if (state.victoryType === 'defeat_boss') {
    const boss = state.units.find((u) => u.isBoss);
    if ((boss && !boss.alive) || aliveEnemies.length === 0) {
      return { ...state, outcome: 'victory' };
    }
  }

  return state;
}

export interface TacticalAnalysis {
  posture: EnemyTacticalPosture;
  note: string;
  playerHighGround: boolean;
  playerTankRush: boolean;
  enemyBaseThreatened: boolean;
  playerBaseOpen: boolean;
  primaryThreatId: string | null;
}

/**
 * Adaptive Imperial HQ tactical analyzer: inspects player actions (high ground, tank push,
 * base assault, wounded comrades, exposed player base) and shifts enemy squad doctrine!
 */
export function analyzePlayerTactics(state: BattleState): TacticalAnalysis {
  const players = state.units.filter((u) => u.faction === 'ardenna' && u.alive);
  const enemies = state.units.filter((u) => u.faction === 'imperial' && u.alive);

  const enemyBase = state.camps.find((c) => (c.initialOwner ?? 'imperial') === 'imperial');
  const playerBase = state.camps.find((c) => (c.initialOwner ?? 'ardenna') === 'ardenna');

  const baseIntruder = enemyBase
    ? players.find((p) => getDistance(p.x, p.y, enemyBase.x, enemyBase.y) <= enemyBase.radius + 175)
    : undefined;
  const enemyBaseThreatened = Boolean(
    enemyBase && ((enemyBase.captureTurns ?? 0) > 0 || enemyBase.captureFaction === 'ardenna' || baseIntruder),
  );

  const highGroundPlayer = players.find((p) => p.elevation > 0);
  const playerHighGround = Boolean(highGroundPlayer);

  const playerTank = players.find((p) => p.isTank);
  const playerTankRush = Boolean(
    playerTank &&
      (playerTank.x > state.width * 0.44 ||
        enemies.some((e) => getDistance(e.x, e.y, playerTank.x, playerTank.y) < 260)),
  );

  const woundedEnemies = enemies.filter((e) => e.hp / e.maxHp < 0.55);

  const defendersNearPlayerBase = playerBase
    ? players.filter((p) => getDistance(p.x, p.y, playerBase.x, playerBase.y) <= 230).length
    : 2;
  const playerBaseOpen = Boolean(playerBase && defendersNearPlayerBase <= 1);

  if (enemyBaseThreatened) {
    return {
      posture: 'defend_base',
      note: 'Оборона штаба — выбить Арденну с нашей базы!',
      playerHighGround,
      playerTankRush,
      enemyBaseThreatened,
      playerBaseOpen,
      primaryThreatId: baseIntruder?.id ?? players[0]?.id ?? null,
    };
  }
  if (woundedEnemies.length >= 2) {
    return {
      posture: 'regroup',
      note: 'Перегруппировка — прикрыть и перевязать раненых!',
      playerHighGround,
      playerTankRush,
      enemyBaseThreatened,
      playerBaseOpen,
      primaryThreatId: players[0]?.id ?? null,
    };
  }
  if (playerHighGround) {
    return {
      posture: 'high_ground_counter',
      note: 'Контрснайперский манёвр — в укрытия и занять высоту!',
      playerHighGround,
      playerTankRush,
      enemyBaseThreatened,
      playerBaseOpen,
      primaryThreatId: highGroundPlayer?.id ?? null,
    };
  }
  if (playerTankRush) {
    return {
      posture: 'anti_armor',
      note: 'Противотанковый заслон — сосредоточить огонь по бронетехнике!',
      playerHighGround,
      playerTankRush,
      enemyBaseThreatened,
      playerBaseOpen,
      primaryThreatId: playerTank?.id ?? null,
    };
  }
  if (playerBaseOpen) {
    return {
      posture: 'base_assault',
      note: 'Прорыв к тылу — захватить и удержать базу Арденны!',
      playerHighGround,
      playerTankRush,
      enemyBaseThreatened,
      playerBaseOpen,
      primaryThreatId: players[0]?.id ?? null,
    };
  }

  return {
    posture: 'balanced',
    note: 'Тактическое прикрытие и скоординированный огонь',
    playerHighGround,
    playerTankRush,
    enemyBaseThreatened,
    playerBaseOpen,
    primaryThreatId: players[0]?.id ?? null,
  };
}

export function startEnemyPhase(state: BattleState): BattleState {
  if (state.outcome !== 'ongoing') return state;

  // First, advance player's 2-turn base hold countdown at end of Player Phase!
  const afterPlayerHold = advanceBaseCaptureProgress(state, 'ardenna');
  if (afterPlayerHold.outcome !== 'ongoing') return afterPlayerHold;

  // Apply bleeding tick to wounded imperial soldiers at start of Enemy Phase
  const afterBleed = applyBleedingTick(afterPlayerHold, 'imperial');

  const enemies = afterBleed.units.filter((u) => u.faction === 'imperial' && u.alive);
  if (enemies.length === 0) return evaluateBattleOutcome(afterBleed);

  const analysis = analyzePlayerTactics(afterBleed);
  const diffPreset = getDifficultyPreset(afterBleed.difficulty);
  const baseEnemyCp = afterBleed.isTankOnly
    ? 4
    : Math.min(8, 3 + Math.floor((afterBleed.missionIndex + 1) / 2));
  let nextEventId = afterBleed.nextEventId;
  return {
    ...afterBleed,
    phase: 'enemy_turn',
    selectedUnitId: null,
    targetUnitId: null,
    enemyCp: Math.min(enemies.length, Math.max(2, baseEnemyCp + diffPreset.enemyCpBonus)),
    aiThinkingTimer: 0.45,
    aiActiveEnemyId: null,
    enemyPosture: analysis.posture,
    enemyPostureNote: analysis.note,
    units: afterBleed.units.map((u) =>
      u.faction === 'imperial'
        ? { ...u, ap: u.maxAp, actedCountThisTurn: 0, hasFiredThisAction: false }
        : u,
    ),
    logs: [
      {
        id: nextEventId++,
        turn: afterBleed.turn,
        text: `Ход ${afterBleed.turn}: Фаза Империи · Тактика: ${analysis.note}`,
        tone: 'enemy' as const,
      },
      ...afterBleed.logs,
    ].slice(0, 30),
    nextEventId,
  };
}

export function startNextPlayerTurn(state: BattleState): BattleState {
  if (state.outcome !== 'ongoing') return state;

  // First, advance Empire's 2-turn base hold countdown at end of Enemy Phase!
  const afterEnemyHold = advanceBaseCaptureProgress(state, 'imperial');
  if (afterEnemyHold.outcome !== 'ongoing') return afterEnemyHold;

  // Apply bleeding tick to wounded Ardenna soldiers at start of Player Turn
  const afterBleed = applyBleedingTick(afterEnemyHold, 'ardenna');

  const nextTurn = afterBleed.turn + 1;
  let nextEventId = afterBleed.nextEventId;

  // Passive camp regeneration for units near friendly base
  const friendlyCamps = afterBleed.camps.filter((c) => c.owner === 'ardenna');

  return {
    ...afterBleed,
    turn: nextTurn,
    phase: 'player_command',
    cp: afterBleed.maxCp,
    tankTurnMoveRemaining: afterBleed.tankMaxMovePerTurn ?? 235,
    tankTurnMoveByUnit: Object.fromEntries(
      afterBleed.units
        .filter((u) => u.faction === 'ardenna' && u.isTank)
        .map((u) => [u.id, u.maxAp]),
    ),
    selectedUnitId: null,
    targetUnitId: null,
    aiActiveEnemyId: null,
    units: afterBleed.units.map((u) => {
      if (u.faction !== 'ardenna' || !u.alive) return u;
      const nearCamp = friendlyCamps.some((c) => getDistance(u.x, u.y, c.x, c.y) <= c.radius + 70);
      const regen = nearCamp ? Math.round(u.maxHp * 0.12) : 0;
      const nextHp = Math.min(u.maxHp, u.hp + regen);
      return {
        ...u,
        hp: nextHp,
        bleeding: nearCamp ? false : u.bleeding,
        woundLevel: nearCamp && nextHp / u.maxHp > 0.72 ? ('none' as WoundLevel) : u.woundLevel,
        ap: u.maxAp,
        actedCountThisTurn: 0,
        hasFiredThisAction: false,
        attackBuff: 0,
        defenseBuff: 0,
        activePotentialName: null,
      };
    }),
    logs: [
      {
        id: nextEventId++,
        turn: nextTurn,
        text: `Ход ${nextTurn}: Фаза 7-го отряда Арденны. Очки приказов восстановлены (${afterBleed.maxCp} CP).`,
        tone: 'info' as const,
      },
      ...afterBleed.logs,
    ].slice(0, 30),
    nextEventId,
  };
}

export type EnemyActionKind =
  | 'attack'
  | 'self_heal'
  | 'heal_ally'
  | 'cover_ally'
  | 'shoot_barrel'
  | 'climb_tower'
  | 'hold_base';

export interface EnemyDecision {
  enemyId: string;
  actionKind: EnemyActionKind;
  moveTo: { x: number; y: number } | null;
  attackTargetId: string | null;
  allyTargetId?: string | null;
  barrelObstacleId?: string | null;
  desiredStance: UnitStance;
  shouldClimb?: boolean;
}

function findNearestCoverSpot(
  unit: BattleUnit,
  threat: BattleUnit,
  state: BattleState,
  maxDist = 220,
): { x: number; y: number } | null {
  let best: { x: number; y: number; score: number } | null = null;
  for (const obs of state.obstacles) {
    if (obs.destroyed || !obs.grantsCover || obs.kind === 'tower') continue;
    const cx = obs.x + obs.w / 2;
    const cy = obs.y + obs.h / 2;
    const dToUnit = getDistance(unit.x, unit.y, cx, cy);
    if (dToUnit > maxDist) continue;
    // Stand on the safe side of cover opposite the player threat and validate with unified collisions!
    const awayAngle = Math.atan2(cy - threat.y, cx - threat.x);
    const spotX = Math.max(36, Math.min(state.width - 36, cx + Math.cos(awayAngle) * (obs.w * 0.5 + 22)));
    const spotY = Math.max(36, Math.min(state.height - 36, cy + Math.sin(awayAngle) * (obs.h * 0.5 + 22)));
    const check = validateUnitPlacement(unit, spotX, spotY, awayAngle, state, { allowTankCrush: false });
    if (!check.valid) continue;
    const score = dToUnit - getDistance(spotX, spotY, threat.x, threat.y) * 0.2;
    if (!best || score < best.score) {
      best = { x: spotX, y: spotY, score };
    }
  }
  return best ? { x: best.x, y: best.y } : null;
}

function avoidKnownMines(
  from: BattleUnit,
  dest: { x: number; y: number },
  state: BattleState,
): { x: number; y: number } {
  for (const mine of state.mines) {
    if (mine.triggered || mine.ownerFaction === from.faction) continue;
    const midX = (from.x + dest.x) * 0.5;
    const midY = (from.y + dest.y) * 0.5;
    const nearMine =
      getDistance(dest.x, dest.y, mine.x, mine.y) < mine.radius + 26 ||
      getDistance(midX, midY, mine.x, mine.y) < mine.radius + 16;
    if (nearMine) {
      const ang = Math.atan2(dest.y - from.y, dest.x - from.x);
      for (const side of [1, -1]) {
        const perp = ang + (Math.PI / 2) * side;
        const candX = Math.max(36, Math.min(state.width - 36, dest.x + Math.cos(perp) * 68));
        const candY = Math.max(36, Math.min(state.height - 36, dest.y + Math.sin(perp) * 68));
        if (validateUnitPlacement(from, candX, candY, ang, state, { allowTankCrush: from.isTank }).valid) {
          return { x: candX, y: candY };
        }
      }
    }
  }
  return dest;
}

/**
 * Adaptive & Cooperative Enemy AI Decision Engine:
 * 1. Holds captured player base (2-turn win!) or rushes to defend threatened Imperial base.
 * 2. Self-heals with field medkit & ducks into cover/crouch/prone when wounded.
 * 3. Helps wounded comrades: moves to heal injured allies (+38% HP) or grants covering defense (+22%) & focus-fires their attacker!
 * 4. Opportunistically detonates red explosive barrels next to player units.
 * 5. Climbs 2nd-floor towers to counter player high ground or gain sniper elevation.
 * 6. Adapts targeting & defensive stances (crouch/prone) to player tank pushes, snipers, and flanking.
 */
export function computeEnemyDecision(state: BattleState): EnemyDecision | null {
  const candidates = state.units
    .filter((u) => u.faction === 'imperial' && u.alive && u.actedCountThisTurn === 0)
    .sort((a, b) => {
      // Prioritize critically wounded units or base defenders/holders first, then bosses
      const aUrgent = a.hp / a.maxHp < 0.48 && a.inventory.medkit > 0 ? 2 : a.isBoss ? 1 : 0;
      const bUrgent = b.hp / b.maxHp < 0.48 && b.inventory.medkit > 0 ? 2 : b.isBoss ? 1 : 0;
      return bUrgent - aUrgent;
    });

  const players = state.units.filter((u) => u.faction === 'ardenna' && u.alive);
  if (candidates.length === 0 || players.length === 0) return null;

  const analysis = analyzePlayerTactics(state);
  const enemy = candidates[0];
  const allies = state.units.filter(
    (u) => u.faction === 'imperial' && u.alive && u.id !== enemy.id,
  );
  const playerBase = state.camps.find((c) => (c.initialOwner ?? 'ardenna') === 'ardenna');
  const enemyBase = state.camps.find((c) => (c.initialOwner ?? 'imperial') === 'imperial');

  // Nearest player threat helper
  const nearestPlayer = [...players].sort(
    (a, b) => getDistance(enemy.x, enemy.y, a.x, a.y) - getDistance(enemy.x, enemy.y, b.x, b.y),
  )[0];

  // 1. ALREADY HOLDING PLAYER BASE -> Stay planted, hunker down (prone/crouch), heal if needed, and shoot defensively!
  if (
    playerBase &&
    isUnitOnCampSurface(enemy, playerBase, state.obstacles) &&
    getDistance(enemy.x, enemy.y, playerBase.x, playerBase.y) <= playerBase.radius + 8
  ) {
    return {
      enemyId: enemy.id,
      actionKind: enemy.hp / enemy.maxHp < 0.6 && enemy.inventory.medkit > 0 ? 'self_heal' : 'hold_base',
      moveTo: null,
      attackTargetId: nearestPlayer.id,
      desiredStance: enemy.isTank ? 'standing' : enemy.hp / enemy.maxHp < 0.65 ? 'prone' : 'crouching',
    };
  }

  // 2. SELF-HEAL & RETREAT TO COVER when badly wounded!
  if (enemy.hp / enemy.maxHp < 0.5 && enemy.inventory.medkit > 0) {
    const coverSpot = !enemy.isTank ? findNearestCoverSpot(enemy, nearestPlayer, state, 210) : null;
    const retreatDest = coverSpot
      ? avoidKnownMines(enemy, coverSpot, state)
      : enemyBase && getDistance(enemy.x, enemy.y, enemyBase.x, enemyBase.y) > 90
        ? avoidKnownMines(enemy, { x: enemyBase.x, y: enemyBase.y }, state)
        : null;
    return {
      enemyId: enemy.id,
      actionKind: 'self_heal',
      moveTo: retreatDest,
      attackTargetId: nearestPlayer.id,
      desiredStance: enemy.isTank ? 'standing' : 'prone',
    };
  }

  // 3. BUDDY HEALING: Help a critically wounded comrade within reach!
  if (!enemy.isTank && enemy.inventory.medkit > 0 && allies.length > 0) {
    const woundedAlly = allies
      .filter(
        (a) =>
          a.hp / a.maxHp < 0.58 &&
          a.elevation === enemy.elevation &&
          getDistance(enemy.x, enemy.y, a.x, a.y) <= Math.min(280, enemy.ap + 70),
      )
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (woundedAlly) {
      const distToAlly = getDistance(enemy.x, enemy.y, woundedAlly.x, woundedAlly.y);
      const moveTo =
        distToAlly > 68
          ? avoidKnownMines(enemy, { x: woundedAlly.x, y: woundedAlly.y }, state)
          : null;
      return {
        enemyId: enemy.id,
        actionKind: 'heal_ally',
        moveTo,
        allyTargetId: woundedAlly.id,
        attackTargetId: nearestPlayer.id,
        desiredStance: 'crouching',
      };
    }
  }

  // 4. SQUAD COVERING SUPPORT: Rally & shield a wounded or heavily pressed comrade even without medkit!
  if (!enemy.isTank && allies.length > 0 && enemy.hp / enemy.maxHp >= 0.55) {
    const pressedAlly = allies.find(
      (a) =>
        a.hp / a.maxHp < 0.62 &&
        a.defenseBuff < 0.2 &&
        getDistance(enemy.x, enemy.y, a.x, a.y) <= 210,
    );
    if (pressedAlly) {
      const threatToAlly = [...players].sort(
        (a, b) =>
          getDistance(pressedAlly.x, pressedAlly.y, a.x, a.y) -
          getDistance(pressedAlly.x, pressedAlly.y, b.x, b.y),
      )[0];
      return {
        enemyId: enemy.id,
        actionKind: 'cover_ally',
        moveTo:
          getDistance(enemy.x, enemy.y, pressedAlly.x, pressedAlly.y) > 95
            ? avoidKnownMines(enemy, { x: pressedAlly.x, y: pressedAlly.y }, state)
            : null,
        allyTargetId: pressedAlly.id,
        attackTargetId: threatToAlly?.id ?? nearestPlayer.id,
        desiredStance: 'crouching',
      };
    }
  }

  // 5. OPPORTUNISTIC EXPLOSIVE BARREL SHOT: Detonate a red fuel barrel standing right next to a player!
  const explosiveBarrel = state.obstacles.find((obs) => {
    if (obs.destroyed || !obs.explosive) return false;
    const bx = obs.x + obs.w / 2;
    const by = obs.y + obs.h / 2;
    const dist = getDistance(enemy.x, enemy.y, bx, by);
    if (dist > enemy.range + (enemy.elevation > 0 ? 75 : 0)) return false;
    const hitsPlayer = players.some((p) => getDistance(p.x, p.y, bx, by) <= 110);
    const hitsFriendly = state.units.some(
      (a) => a.faction === 'imperial' && a.alive && getDistance(a.x, a.y, bx, by) <= 115,
    );
    return hitsPlayer && !hitsFriendly;
  });
  if (explosiveBarrel) {
    return {
      enemyId: enemy.id,
      actionKind: 'shoot_barrel',
      moveTo: null,
      attackTargetId: null,
      barrelObstacleId: explosiveBarrel.id,
      desiredStance: enemy.isTank ? 'standing' : 'crouching',
    };
  }

  // 6. HIGH-GROUND ADAPTATION: Snipers/Scouts near an empty 2nd-floor tower climb up!
  if (
    !enemy.isTank &&
    !enemy.platformId &&
    !enemy.insideBuildingId &&
    (enemy.archetype === 'sniper' || analysis.playerHighGround)
  ) {
    const tower = state.obstacles.find((o) => {
      if (o.kind !== 'tower' || o.destroyed) return false;
      const occupied = state.units.some((u) => u.alive && u.platformId === o.id);
      if (occupied) return false;
      const base = getLadderBasePoint(o);
      return getDistance(enemy.x, enemy.y, base.x, base.y) <= Math.min(200, enemy.ap - 25);
    });
    if (tower) {
      const base = getLadderBasePoint(tower);
      return {
        enemyId: enemy.id,
        actionKind: 'climb_tower',
        moveTo: getDistance(enemy.x, enemy.y, base.x, base.y) > 48 ? base : null,
        attackTargetId:
          players.find((p) => p.elevation > 0)?.id ?? nearestPlayer.id,
        desiredStance: enemy.archetype === 'sniper' ? 'prone' : 'crouching',
        shouldClimb: true,
      };
    }
  }

  // 7. ADAPTIVE TARGET SELECTION & BASE DEFENSE / ASSAULT MOVEMENT (weighted by difficulty focus-fire doctrine)
  const diffPreset = getDifficultyPreset(state.difficulty);
  let preferredTarget = nearestPlayer;

  if (analysis.enemyBaseThreatened && analysis.primaryThreatId) {
    preferredTarget = players.find((p) => p.id === analysis.primaryThreatId) ?? nearestPlayer;
  } else if (
    enemy.archetype === 'lancer' ||
    enemy.archetype === 'valkyria' ||
    (analysis.playerTankRush && (enemy.isTank || (enemy.antiTankGrenades ?? 0) > 0))
  ) {
    const tank = players.find((p) => p.isTank);
    if (tank) preferredTarget = tank;
  } else if (enemy.archetype === 'sniper') {
    const elevated = players.find((p) => p.elevation > 0);
    const infantry = players.filter((p) => !p.isTank).sort((a, b) => a.hp - b.hp);
    preferredTarget = elevated ?? infantry[0] ?? nearestPlayer;
  } else if (enemy.archetype === 'scout') {
    const exposed = players
      .filter((p) => !p.isTank && !p.inCover)
      .sort((a, b) => getDistance(enemy.x, enemy.y, a.x, a.y) - getDistance(enemy.x, enemy.y, b.x, b.y));
    preferredTarget = exposed[0] ?? nearestPlayer;
  } else if (diffPreset.aiFocusFireWeight >= 1.0) {
    // Coordinated focus fire: prioritize wounded or exposed reachable targets
    const scored = players
      .map((p) => {
        const d = getDistance(enemy.x, enemy.y, p.x, p.y);
        const woundedBonus = (1 - p.hp / Math.max(1, p.maxHp)) * 180 * diffPreset.aiFocusFireWeight;
        const exposedBonus = !p.inCover && !p.isTank ? 55 * diffPreset.aiFocusFireWeight : 0;
        const armorMismatch = !enemy.isTank && p.isTank && (enemy.antiTankGrenades ?? 0) <= 0 ? -160 : 0;
        return { p, score: -d + woundedBonus + exposedBonus + armorMismatch };
      })
      .sort((a, b) => b.score - a.score);
    if (scored[0]) preferredTarget = scored[0].p;
  }

  // Emergency rush back to defend threatened Imperial base!
  if (
    analysis.enemyBaseThreatened &&
    enemyBase &&
    getDistance(enemy.x, enemy.y, enemyBase.x, enemyBase.y) > enemyBase.radius + 45
  ) {
    return {
      enemyId: enemy.id,
      actionKind: 'attack',
      moveTo: avoidKnownMines(enemy, { x: enemyBase.x, y: enemyBase.y }, state),
      attackTargetId: preferredTarget.id,
      desiredStance: enemy.isTank ? 'standing' : 'crouching',
    };
  }

  // Opportunistic rush onto weakly guarded Player Base to start 2-turn capture!
  if (
    analysis.playerBaseOpen &&
    playerBase &&
    !enemy.isTank &&
    (enemy.archetype === 'scout' || enemy.archetype === 'shocktrooper') &&
    getDistance(enemy.x, enemy.y, playerBase.x, playerBase.y) <= enemy.ap + 210
  ) {
    return {
      enemyId: enemy.id,
      actionKind: 'hold_base',
      moveTo: avoidKnownMines(enemy, { x: playerBase.x, y: playerBase.y }, state),
      attackTargetId: preferredTarget.id,
      desiredStance: 'crouching',
    };
  }

  const dist = getDistance(enemy.x, enemy.y, preferredTarget.x, preferredTarget.y);
  const los = hasLineOfSight(
    enemy.x,
    enemy.y,
    preferredTarget.x,
    preferredTarget.y,
    state.obstacles,
    enemy.insideBuildingId || preferredTarget.insideBuildingId
      ? new Set([enemy.insideBuildingId, preferredTarget.insideBuildingId].filter(Boolean) as string[])
      : undefined,
  );

  // Snipers hold position & go prone if already in LOS
  if (enemy.archetype === 'sniper' && dist <= enemy.range * 0.95 && los) {
    return {
      enemyId: enemy.id,
      actionKind: 'attack',
      moveTo: null,
      attackTargetId: preferredTarget.id,
      desiredStance: 'prone',
    };
  }

  // Seek nearby tactical cover when adapting to player high ground or tank rush!
  if (!enemy.isTank && !enemy.inCover && (analysis.playerHighGround || analysis.playerTankRush)) {
    const coverSpot = findNearestCoverSpot(enemy, preferredTarget, state, 170);
    if (coverSpot) {
      return {
        enemyId: enemy.id,
        actionKind: 'attack',
        moveTo: avoidKnownMines(enemy, coverSpot, state),
        attackTargetId: preferredTarget.id,
        desiredStance: 'crouching',
      };
    }
  }

  const desiredDist =
    enemy.archetype === 'sniper'
      ? enemy.range * 0.78
      : enemy.archetype === 'boss_tank'
        ? 290
        : enemy.archetype === 'lancer'
          ? 210
          : 155;

  let moveTo: { x: number; y: number } | null = null;
  if (dist > desiredDist || !los) {
    const angle = Math.atan2(preferredTarget.y - enemy.y, preferredTarget.x - enemy.x);
    const flankOffset =
      enemy.archetype === 'scout' ? 0.38 : enemy.archetype === 'lancer' ? -0.35 : 0;
    const travel = Math.min(enemy.ap * 0.72, Math.max(90, dist - desiredDist + 40));
    const rawDest = {
      x: Math.max(40, Math.min(state.width - 40, enemy.x + Math.cos(angle + flankOffset) * travel)),
      y: Math.max(40, Math.min(state.height - 40, enemy.y + Math.sin(angle + flankOffset) * travel)),
    };
    moveTo = avoidKnownMines(enemy, rawDest, state);
  }

  const desiredStance: UnitStance = enemy.isTank
    ? 'standing'
    : enemy.archetype === 'sniper' || enemy.elevation > 0
      ? 'prone'
      : analysis.playerHighGround || enemy.hp / enemy.maxHp < 0.75
        ? 'crouching'
        : 'standing';

  return {
    enemyId: enemy.id,
    actionKind: 'attack',
    moveTo,
    attackTargetId: preferredTarget.id,
    desiredStance,
  };
}

export function executeEnemyActionStep(
  state: BattleState,
  rng: () => number = Math.random,
): BattleState {
  if (state.phase !== 'enemy_turn' || state.outcome !== 'ongoing') return state;
  if (state.enemyCp <= 0) {
    return startNextPlayerTurn(state);
  }

  const decision = computeEnemyDecision(state);
  if (!decision) {
    return startNextPlayerTurn(state);
  }

  let cur = state;
  const enemyStart = cur.units.find((u) => u.id === decision.enemyId);
  if (!enemyStart || !enemyStart.alive) {
    return startNextPlayerTurn(cur);
  }

  // Stand up briefly if needing to move far, then assume desired defensive stance after moving
  if (decision.moveTo && !enemyStart.isTank && enemyStart.stance !== 'standing') {
    cur = {
      ...cur,
      units: cur.units.map((u) => (u.id === enemyStart.id ? { ...u, stance: 'standing' } : u)),
    };
  }

  // Perform A* waypoint-guided movement with stuck detection & clean fallback (never stalls against walls/chasms!)
  if (decision.moveTo) {
    const minApReserve =
      decision.actionKind === 'self_heal'
        ? 30
        : decision.actionKind === 'climb_tower'
          ? 34
          : 10;
    const startEnemy = cur.units.find((u) => u.id === decision.enemyId);
    const pathRes = startEnemy
      ? computeTacticalPath(startEnemy, decision.moveTo.x, decision.moveTo.y, cur, {
          cellSize: startEnemy.isTank ? 36 : 30,
          maxExpansions: 1400,
          allowTankCrush: startEnemy.isTank,
        })
      : null;
    let waypoints =
      pathRes && pathRes.waypoints.length > 1
        ? pathRes.waypoints.slice(1)
        : [decision.moveTo];

    let wpIdx = 0;
    let stuckTicks = 0;
    let replans = 0;
    const maxSteps = 18;
    for (let i = 0; i < maxSteps && wpIdx < waypoints.length; i++) {
      const e = cur.units.find((u) => u.id === decision.enemyId);
      if (!e || !e.alive || e.ap <= minApReserve) break;
      const wp = waypoints[wpIdx];
      const dx = wp.x - e.x;
      const dy = wp.y - e.y;
      const wpDist = Math.hypot(dx, dy);
      if (wpDist < 18) {
        wpIdx += 1;
        continue;
      }
      const res = moveUnitStep(cur, decision.enemyId, dx, dy, 0.14, false);
      cur = res.state;
      if (cur.outcome !== 'ongoing') return cur;
      if (res.movedDistance < 1.2) {
        stuckTicks += 1;
        if (stuckTicks >= 2) {
          // Attempt corner-clearance maneuver (true reverse/forward 3-point pullout for tanks, lateral sidestep for infantry)
          const cf = Math.cos(e.facing);
          const sf = Math.sin(e.facing);
          const escapeDirs: Array<[number, number]> = e.isTank
            ? [
                [-cf, -sf],
                [cf, sf],
                [-dy / wpDist, dx / wpDist],
                [dy / wpDist, -dx / wpDist],
              ]
            : [
                [-dy / wpDist, dx / wpDist],
                [dy / wpDist, -dx / wpDist],
              ];
          let freed = false;
          for (const [ex, ey] of escapeDirs) {
            const esc = moveUnitStep(cur, decision.enemyId, ex, ey, 0.14, false);
            if (esc.movedDistance >= 1.2) {
              cur = esc.state;
              if (e.isTank) {
                const esc2 = moveUnitStep(cur, decision.enemyId, ex, ey, 0.14, false);
                if (esc2.movedDistance >= 1.0) cur = esc2.state;
              }
              freed = true;
              break;
            }
          }
          if (cur.outcome !== 'ongoing') return cur;
          if (freed && replans < 1) {
            replans += 1;
            const eFreed = cur.units.find((u) => u.id === decision.enemyId && u.alive);
            if (eFreed) {
              const replanned = computeTacticalPath(eFreed, decision.moveTo.x, decision.moveTo.y, cur, {
                cellSize: eFreed.isTank ? 36 : 30,
                maxExpansions: 1400,
                allowTankCrush: eFreed.isTank,
              });
              if (replanned.waypoints.length > 1) {
                waypoints = replanned.waypoints.slice(1);
                wpIdx = 0;
                stuckTicks = 0;
                continue;
              }
            }
          }
          wpIdx += 1;
          stuckTicks = 0;
        }
      } else {
        stuckTicks = 0;
      }
    }
  }

  let enemyNow = cur.units.find((u) => u.id === decision.enemyId);

  // Execute specialized cooperative / adaptive action!
  if (enemyNow && enemyNow.alive) {
    if (decision.actionKind === 'climb_tower' && decision.shouldClimb) {
      if (getClimbableLadder(cur, enemyNow.id)?.action === 'up') {
        cur = climbLadder(cur, enemyNow.id);
        enemyNow = cur.units.find((u) => u.id === decision.enemyId);
      }
    } else if (decision.actionKind === 'self_heal') {
      const healed = useInventoryItem(cur, enemyNow.id, 'medkit');
      if (healed.ok) {
        cur = healed.state;
        enemyNow = cur.units.find((u) => u.id === decision.enemyId);
      }
    } else if (decision.actionKind === 'heal_ally' && decision.allyTargetId) {
      const ally = cur.units.find((u) => u.id === decision.allyTargetId && u.alive);
      if (ally && enemyNow.inventory.medkit > 0 && getDistance(enemyNow.x, enemyNow.y, ally.x, ally.y) <= 135) {
        const healAmt = Math.max(70, Math.round(ally.maxHp * 0.38));
        const nextHp = Math.min(ally.maxHp, ally.hp + healAmt);
        const actualHeal = nextHp - ally.hp;
        let nextEventId = cur.nextEventId;
        cur = {
          ...cur,
          units: cur.units.map((u) => {
            if (u.id === ally.id) {
              return {
                ...u,
                hp: nextHp,
                bleeding: false,
                woundLevel: nextHp / u.maxHp > 0.72 ? ('none' as WoundLevel) : ('wounded' as WoundLevel),
                defenseBuff: Math.min(0.45, u.defenseBuff + 0.2),
              };
            }
            if (u.id === enemyNow!.id) {
              return {
                ...u,
                hasFiredThisAction: true,
                inventory: { ...u.inventory, medkit: Math.max(0, u.inventory.medkit - 1) },
              };
            }
            return u;
          }),
          effects: [
            ...cur.effects,
            {
              id: nextEventId++,
              kind: 'heal' as const,
              fromX: enemyNow.x,
              fromY: enemyNow.y,
              toX: ally.x,
              toY: ally.y,
              color: '#5CC980',
              damage: actualHeal,
              label: `ПОМОЩЬ СОЮЗНИКУ +${actualHeal} HP`,
              timestamp: Date.now(),
            },
          ].slice(-20),
          logs: [
            {
              id: nextEventId++,
              turn: cur.turn,
              text: `${enemyNow.name} перевязал раненого товарища (${ally.name}, +${actualHeal} HP) и прикрыл его позицию!`,
              tone: 'enemy' as const,
            },
            ...cur.logs,
          ].slice(0, 30),
          nextEventId,
        };
        enemyNow = cur.units.find((u) => u.id === decision.enemyId);
      }
    } else if (decision.actionKind === 'cover_ally' && decision.allyTargetId) {
      const ally = cur.units.find((u) => u.id === decision.allyTargetId && u.alive);
      if (ally) {
        let nextEventId = cur.nextEventId;
        cur = {
          ...cur,
          units: cur.units.map((u) =>
            u.id === ally.id || u.id === enemyNow!.id
              ? { ...u, defenseBuff: Math.min(0.45, u.defenseBuff + 0.22) }
              : u,
          ),
          effects: [
            ...cur.effects,
            {
              id: nextEventId++,
              kind: 'order' as const,
              fromX: enemyNow.x,
              fromY: enemyNow.y,
              toX: ally.x,
              toY: ally.y,
              color: '#E8A852',
              label: 'ПРИКРЫТИЕ ТОВАРИЩА +22% ЗАЩ.',
              timestamp: Date.now(),
            },
          ].slice(-20),
          logs: [
            {
              id: nextEventId++,
              turn: cur.turn,
              text: `${enemyNow.name} прикрыл товарища (${ally.name}) плотным строем (+22% к защите)!`,
              tone: 'enemy' as const,
            },
            ...cur.logs,
          ].slice(0, 30),
          nextEventId,
        };
        enemyNow = cur.units.find((u) => u.id === decision.enemyId);
      }
    } else if (decision.actionKind === 'shoot_barrel' && decision.barrelObstacleId) {
      const shot = attackObstacle(cur, enemyNow.id, decision.barrelObstacleId, 'primary', rng);
      cur = shot.state;
      enemyNow = cur.units.find((u) => u.id === decision.enemyId);
      if (cur.outcome !== 'ongoing') return cur;
    }
  }

  // Fortify foothold if standing on Player Base (starts/holds 2-turn base capture!)
  if (enemyNow && enemyNow.alive) {
    const capturable = canUnitCaptureCamp(cur, enemyNow.id);
    if (capturable) {
      cur = captureCamp(cur, enemyNow.id);
      if (cur.outcome !== 'ongoing') return cur;
      enemyNow = cur.units.find((u) => u.id === decision.enemyId);
    }
  }

  // Attempt offensive / covering attack if unit hasn't spent its shot yet (using Anti-Tank Grenade vs tanks!)
  if (enemyNow && enemyNow.alive && !enemyNow.hasFiredThisAction && decision.attackTargetId) {
    const target = cur.units.find((u) => u.id === decision.attackTargetId && u.alive);
    if (target) {
      const preferAtGrenade: WeaponMode =
        target.isTank &&
        (enemyNow.antiTankGrenades ?? 0) > 0 &&
        enemyNow.secondaryAmmo > 0 &&
        getDistance(enemyNow.x, enemyNow.y, target.x, target.y) <= GRENADE_RANGE
          ? 'secondary'
          : 'primary';
      const preview = computeCombatPreview(enemyNow, target, preferAtGrenade, cur);
      if (preview.inRange && preview.hasLos) {
        const res = executeAttack(cur, enemyNow.id, target.id, preferAtGrenade, rng);
        cur = res.state;
      } else {
        const alt = cur.units.find(
          (p) =>
            p.faction === 'ardenna' &&
            p.alive &&
            computeCombatPreview(enemyNow!, p, 'primary', cur).inRange &&
            computeCombatPreview(enemyNow!, p, 'primary', cur).hasLos,
        );
        if (alt) {
          const altMode: WeaponMode =
            alt.isTank &&
            (enemyNow.antiTankGrenades ?? 0) > 0 &&
            enemyNow.secondaryAmmo > 0 &&
            getDistance(enemyNow.x, enemyNow.y, alt.x, alt.y) <= GRENADE_RANGE
              ? 'secondary'
              : 'primary';
          const res = executeAttack(cur, enemyNow.id, alt.id, altMode, rng);
          cur = res.state;
        }
      }
    }
  }

  // Apply adaptive defensive stance (crouch / prone) at the end of enemy's action!
  const enemyEnd = cur.units.find((u) => u.id === decision.enemyId && u.alive);
  if (enemyEnd && !enemyEnd.isTank && decision.desiredStance !== enemyEnd.stance) {
    cur = {
      ...cur,
      units: cur.units.map((u) =>
        u.id === enemyEnd.id ? { ...u, stance: decision.desiredStance } : u,
      ),
    };
  }

  cur = {
    ...cur,
    camps: syncCampOccupancy(cur.camps, cur.units, cur.obstacles),
    enemyCp: cur.enemyCp - 1,
    aiActiveEnemyId: decision.enemyId,
    aiThinkingTimer: 0.62,
    units: cur.units.map((u) =>
      u.id === decision.enemyId ? { ...u, actedCountThisTurn: u.actedCountThisTurn + 1 } : u,
    ),
  };

  if (cur.outcome !== 'ongoing') return cur;

  const remaining = cur.units.filter(
    (u) => u.faction === 'imperial' && u.alive && u.actedCountThisTurn === 0,
  );
  if (cur.enemyCp <= 0 || remaining.length === 0) {
    return startNextPlayerTurn(cur);
  }
  return cur;
}

/**
 * Automated AI-vs-AI commander step used by the Title Screen Idle Demo Mode.
 * Drives both Ardenna (player squad) and Imperial forces cinematically across turns!
 */
export function executeDemoBattleStep(
  state: BattleState,
  campaign?: CampaignState,
  rng: () => number = Math.random,
): BattleState {
  if (state.outcome !== 'ongoing') return state;

  if (state.phase === 'enemy_turn') {
    return executeEnemyActionStep(state, rng);
  }

  // Ardenna AI turn: choose an active or next un-acted friendly unit
  let cur = state;
  const activeFaction: Faction = 'ardenna';
  const enemies = cur.units.filter((u) => u.faction === 'imperial' && u.alive);
  if (enemies.length === 0) return evaluateBattleOutcome(cur);

  if (cur.phase === 'player_command') {
    const candidates = cur.units
      .filter(
        (u) =>
          u.faction === activeFaction &&
          u.alive &&
          u.actedCountThisTurn === 0 &&
          cur.cp >= getUnitCpCost(u, cur.isTankOnly),
      )
      .sort((a, b) => (b.isTank ? 1 : 0) - (a.isTank ? 1 : 0));

    if (candidates.length === 0) {
      return startEnemyPhase(cur);
    }
    cur = selectUnitForAction(cur, candidates[0].id, campaign);
  }

  const unit = cur.units.find((u) => u.id === cur.selectedUnitId && u.alive);
  if (!unit) {
    return startEnemyPhase(cur);
  }

  // Pick priority target (boss or nearest enemy) OR objective camp if close & clear
  const objCamp = cur.camps.find((c) => c.isObjective && c.owner !== 'ardenna');
  const bossEnemy = enemies.find((e) => e.isBoss);
  const target =
    (cur.victoryType === 'defeat_boss' && bossEnemy && getDistance(unit.x, unit.y, bossEnemy.x, bossEnemy.y) < 520
      ? bossEnemy
      : [...enemies].sort(
          (a, b) => getDistance(unit.x, unit.y, a.x, a.y) - getDistance(unit.x, unit.y, b.x, b.y),
        )[0]);

  const moveGoal =
    cur.victoryType === 'capture_camp' && objCamp && (!target || getDistance(unit.x, unit.y, objCamp.x, objCamp.y) < 420)
      ? { x: objCamp.x, y: objCamp.y }
      : { x: target.x, y: target.y };

  // Follow unified A* path around walls/chasms/cliffs with stuck protection!
  const desiredRange = unit.unitClass === 'sniper' ? unit.range * 0.78 : unit.isTank ? 185 : 195;
  const pathRes = computeTacticalPath(unit, moveGoal.x, moveGoal.y, cur, {
    cellSize: unit.isTank ? 36 : 30,
    maxExpansions: 1600,
    allowTankCrush: unit.isTank,
  });
  let waypoints = pathRes.waypoints.length > 1 ? pathRes.waypoints.slice(1) : [moveGoal];
  let wpIdx = 0;
  let stuckTicks = 0;
  let replans = 0;

  for (let i = 0; i < 18 && wpIdx < waypoints.length; i++) {
    const uNow = cur.units.find((u) => u.id === unit.id);
    if (!uNow || !uNow.alive || uNow.ap <= 18) break;
    // Stop early if already inside objective camp!
    if (objCamp && getDistance(uNow.x, uNow.y, objCamp.x, objCamp.y) <= objCamp.radius - 10) {
      break;
    }
    const dist = getDistance(uNow.x, uNow.y, target.x, target.y);
    const hasLos = hasLineOfSight(
      uNow.x,
      uNow.y,
      target.x,
      target.y,
      cur.obstacles,
      uNow.insideBuildingId || target.insideBuildingId
        ? new Set([uNow.insideBuildingId, target.insideBuildingId].filter(Boolean) as string[])
        : undefined,
    );
    if (cur.victoryType !== 'capture_camp' && dist <= desiredRange && hasLos) break;

    const wp = waypoints[wpIdx];
    const dx = wp.x - uNow.x;
    const dy = wp.y - uNow.y;
    const wpDist = Math.hypot(dx, dy);
    if (wpDist < 18) {
      wpIdx += 1;
      continue;
    }
    const res = moveUnitStep(cur, uNow.id, dx, dy, 0.14, true);
    cur = res.state;
    if (cur.outcome !== 'ongoing') return cur;
    if (res.movedDistance < 1.2) {
      stuckTicks += 1;
      if (stuckTicks >= 2) {
        const cf = Math.cos(uNow.facing);
        const sf = Math.sin(uNow.facing);
        const escapeDirs: Array<[number, number]> = uNow.isTank
          ? [
              [-cf, -sf],
              [cf, sf],
              [-dy / wpDist, dx / wpDist],
              [dy / wpDist, -dx / wpDist],
            ]
          : [
              [-dy / wpDist, dx / wpDist],
              [dy / wpDist, -dx / wpDist],
            ];
        let freed = false;
        for (const [ex, ey] of escapeDirs) {
          const esc = moveUnitStep(cur, uNow.id, ex, ey, 0.14, true);
          if (esc.movedDistance >= 1.2) {
            cur = esc.state;
            freed = true;
            break;
          }
        }
        if (cur.outcome !== 'ongoing') return cur;
        if (freed && replans < 1) {
          replans += 1;
          const uFreed = cur.units.find((u) => u.id === unit.id && u.alive);
          if (uFreed) {
            const replanned = computeTacticalPath(uFreed, moveGoal.x, moveGoal.y, cur, {
              cellSize: uFreed.isTank ? 36 : 30,
              maxExpansions: 1600,
              allowTankCrush: uFreed.isTank,
            });
            if (replanned.waypoints.length > 1) {
              waypoints = replanned.waypoints.slice(1);
              wpIdx = 0;
              stuckTicks = 0;
              continue;
            }
          }
        }
        wpIdx += 1;
        stuckTicks = 0;
      }
    } else {
      stuckTicks = 0;
    }
  }

  // Capture objective camp if standing inside it!
  const uCap = cur.units.find((u) => u.id === unit.id && u.alive);
  if (uCap && canUnitCaptureCamp(cur, uCap.id)) {
    cur = captureCamp(cur, uCap.id);
    if (cur.outcome !== 'ongoing') return cur;
  }

  // Fire at best visible enemy in range (prioritizing boss/killable targets)
  const uReady = cur.units.find((u) => u.id === unit.id && u.alive);
  if (uReady && !uReady.hasFiredThisAction) {
    const aliveEnemies = cur.units.filter((u) => u.faction === 'imperial' && u.alive);
    const shootable = aliveEnemies
      .map((e) => ({ enemy: e, preview: computeCombatPreview(uReady, e, 'primary', cur) }))
      .filter((x) => x.preview.inRange && x.preview.hasLos)
      .sort((a, b) => {
        const aKill = a.preview.expectedDamage >= a.enemy.hp ? 200 : 0;
        const bKill = b.preview.expectedDamage >= b.enemy.hp ? 200 : 0;
        const aBoss = a.enemy.isBoss ? 80 : 0;
        const bBoss = b.enemy.isBoss ? 80 : 0;
        return bKill + bBoss + b.preview.expectedDamage - (aKill + aBoss + a.preview.expectedDamage);
      })[0]?.enemy;
    if (shootable) {
      const useSec: WeaponMode =
        uReady.secondaryAmmo > 0 &&
        (uReady.isTank || uReady.unitClass === 'commander' || uReady.unitClass === 'scout') &&
        computeCombatPreview(uReady, shootable, 'secondary', cur).inRange &&
        rng() < 0.35
          ? 'secondary'
          : 'primary';
      const fired = executeAttack(cur, uReady.id, shootable.id, useSec, rng);
      cur = fired.state;
    } else if (!uReady.isTank && canBuildCover(cur, uReady.id) && rng() < 0.35) {
      cur = buildCover(cur, uReady.id).state;
    }
  }

  if (cur.outcome !== 'ongoing') return cur;
  cur = returnToCommandMode(cur);

  // If no CP or no un-acted Ardenna units remain, pass turn to Empire
  const canActMore = cur.units.some(
    (u) =>
      u.faction === 'ardenna' &&
      u.alive &&
      u.actedCountThisTurn === 0 &&
      cur.cp >= getUnitCpCost(u, cur.isTankOnly),
  );
  if (!canActMore) {
    return startEnemyPhase(cur);
  }
  return cur;
}

export function calculateMissionResult(
  rawState: BattleState,
  campaign: CampaignState,
): MissionResultSnapshot {
  const state = syncBattleSideObjectives(rawState);
  const mission = getMissionByIndex(state.missionIndex);
  const alreadyFoundSecrets = new Set(campaign.discoveredSecrets ?? []);
  const alreadyRewardedSideObjs = new Set(campaign.completedSideObjectives ?? []);

  // Prevent infinite farming: secrets already claimed in campaign history do not pay duplicate rewards
  const discoveredSecrets = (state.secrets ?? []).filter((s) => s.discovered);
  const newlyFoundSecrets = discoveredSecrets.filter((s) => !alreadyFoundSecrets.has(s.id));
  const secretDct = newlyFoundSecrets.reduce((sum, s) => sum + s.rewardDct, 0);
  const secretAet = newlyFoundSecrets.reduce((sum, s) => sum + s.rewardAet, 0);
  const secretExp = newlyFoundSecrets.reduce((sum, s) => sum + s.rewardExp, 0);

  if (state.outcome !== 'victory') {
    return {
      outcome: 'defeat',
      missionIndex: state.missionIndex,
      missionTitle: mission.title,
      turns: state.turn,
      parTurns: mission.parTurns,
      rank: 'F',
      enemiesDefeated: state.enemiesDefeated,
      totalEnemies: state.totalEnemies,
      damageTaken: state.damageTaken,
      rewardDct: Math.max(BALANCE.economy.defeatRecoveryMinDct, Math.round(mission.rewardDct * 0.2)) + secretDct,
      rewardAet: Math.round(mission.rewardAet * 0.2) + secretAet,
      rewardExp: Math.max(BALANCE.economy.defeatRecoveryMinExp, Math.round(mission.rewardExp * 0.35)) + secretExp,
      defeatReason: state.defeatReason,
      completedSideObjectives: [],
      secretsFoundCount: discoveredSecrets.length,
      weatherId: state.weather?.id ?? 'clear_day',
      baseCapturedVictory: false,
    };
  }

  let rank: 'S' | 'A' | 'B' | 'C' = 'C';
  if (state.turn <= mission.parTurns) rank = 'S';
  else if (state.turn <= mission.parTurns + 2) rank = 'A';
  else if (state.turn <= mission.parTurns + 4) rank = 'B';

  // Side objectives pay one-time bonus on first completion (prevents infinite replay farming)
  const completedSideObjectives = (state.sideObjectives ?? []).filter((so) => so.completed);
  const newlyCompletedSideObjectives = completedSideObjectives.filter(
    (so) => !alreadyRewardedSideObjs.has(so.id),
  );
  const sideDct = newlyCompletedSideObjectives.reduce((sum, s) => sum + s.rewardDct, 0);
  const sideAet = newlyCompletedSideObjectives.reduce((sum, s) => sum + s.rewardAet, 0);
  const sideExp = newlyCompletedSideObjectives.reduce((sum, s) => sum + s.rewardExp, 0);

  const isReplay =
    campaign.completedMissions.includes(state.missionIndex) ||
    Boolean(campaign.bestRanks[state.missionIndex]);
  const replayMult = isReplay ? BALANCE.economy.replayRewardMultiplier : 1.0;

  const diffPreset = getDifficultyPreset(state.difficulty ?? campaign.difficulty);
  const diffRewardMult = diffPreset.rewardMult;
  const rankMult = rank === 'S' ? 1.35 : rank === 'A' ? 1.15 : rank === 'B' ? 1.0 : 0.85;
  const refineryMult =
    campaign.base.facilities.refinery >= 3
      ? 1.5
      : campaign.base.facilities.refinery >= 2
        ? 1.25
        : 1.0;

  return {
    outcome: 'victory',
    missionIndex: state.missionIndex,
    missionTitle: mission.title,
    turns: state.turn,
    parTurns: mission.parTurns,
    rank,
    enemiesDefeated: state.enemiesDefeated,
    totalEnemies: state.totalEnemies,
    damageTaken: state.damageTaken,
    rewardDct:
      Math.round(mission.rewardDct * rankMult * refineryMult * replayMult * diffRewardMult) +
      sideDct +
      secretDct,
    rewardAet:
      Math.round(mission.rewardAet * rankMult * refineryMult * replayMult * diffRewardMult) +
      sideAet +
      secretAet,
    rewardExp: Math.round(mission.rewardExp * rankMult * replayMult * diffRewardMult) + sideExp + secretExp,
    completedSideObjectives,
    secretsFoundCount: discoveredSecrets.length,
    weatherId: state.weather?.id ?? 'clear_day',
    baseCapturedVictory: Boolean(state.tacticalCounters?.baseCapturedVictory),
  };
}

export function applyMissionResultToCampaign(
  rawCampaign: CampaignState,
  result: MissionResultSnapshot,
  discoveredSecretIds: string[] = [],
): CampaignState {
  const campaign = normalizeCampaignCustomization(rawCampaign);
  const rankScore: Record<'S' | 'A' | 'B' | 'C', number> = { S: 4, A: 3, B: 2, C: 1 };
  const prevBest = campaign.bestRanks[result.missionIndex];
  const nextBestRanks = { ...campaign.bestRanks };

  if (result.outcome === 'victory' && result.rank !== 'F') {
    if (!prevBest || rankScore[result.rank] > rankScore[prevBest]) {
      nextBestRanks[result.missionIndex] = result.rank;
    }
  }

  const isMainCampaignMission =
    result.missionIndex >= 0 && result.missionIndex < MISSIONS.length;

  const nextCompleted =
    isMainCampaignMission &&
    result.outcome === 'victory' &&
    !campaign.completedMissions.includes(result.missionIndex)
      ? [...campaign.completedMissions, result.missionIndex]
      : campaign.completedMissions;

  const nextHighest =
    isMainCampaignMission && result.outcome === 'victory'
      ? Math.min(MISSIONS.length - 1, Math.max(campaign.highestUnlockedMission, result.missionIndex + 1))
      : campaign.highestUnlockedMission;

  const nextSecrets = Array.from(
    new Set([...(campaign.discoveredSecrets ?? []), ...discoveredSecretIds]),
  );

  const nextCompletedSideObjectives = Array.from(
    new Set([
      ...(campaign.completedSideObjectives ?? []),
      ...(result.completedSideObjectives ?? []).map((so) => so.id),
    ]),
  );

  return {
    ...campaign,
    highestUnlockedMission: nextHighest,
    completedMissions: nextCompleted,
    discoveredSecrets: nextSecrets,
    completedSideObjectives: nextCompletedSideObjectives,
    totalVictories: campaign.totalVictories + (result.outcome === 'victory' ? 1 : 0),
    bestRanks: nextBestRanks,
    base: {
      ...campaign.base,
      dct: campaign.base.dct + result.rewardDct,
      aet: campaign.base.aet + result.rewardAet,
      exp: campaign.base.exp + result.rewardExp,
      morale: Math.max(
        20,
        Math.min(100, campaign.base.morale + (result.outcome === 'victory' ? 6 : -5)),
      ),
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// CHEAT SYSTEM — Pure Campaign & Battle Modifiers + Classic Code Parser
// ═══════════════════════════════════════════════════════════════════════════════

export function setCheatsEnabled(campaign: CampaignState, enabled: boolean): CampaignState {
  const current = normalizeCheats(campaign.cheats);
  return {
    ...campaign,
    cheats: {
      ...current,
      enabled,
    },
  };
}

export function toggleCheatFlag(campaign: CampaignState, flag: CheatFlagKey): CampaignState {
  const current = normalizeCheats(campaign.cheats);
  const nextVal = !current[flag];
  return {
    ...campaign,
    cheats: {
      ...current,
      // Auto-enable master switch when the user turns on any cheat flag
      enabled: nextVal ? true : current.enabled,
      [flag]: nextVal,
    },
  };
}

export function applyCheatResources(campaign: CampaignState): CampaignState {
  return {
    ...campaign,
    cheats: {
      ...normalizeCheats(campaign.cheats),
      enabled: true,
    },
    base: {
      ...campaign.base,
      dct: campaign.base.dct + 10000,
      aet: campaign.base.aet + 500,
      exp: campaign.base.exp + 5000,
    },
  };
}

export function applyCheatUnlockAll(campaign: CampaignState): CampaignState {
  const normalized = normalizeCampaignCustomization(campaign);
  const allMissionIndices = MISSIONS.map((m) => m.index);
  const allWeaponIds = WEAPONS.map((w) => w.id);
  const allTankPartIds = TANK_PARTS.map((p) => p.id);
  return {
    ...normalized,
    highestUnlockedMission: MISSIONS.length - 1,
    completedMissions: Array.from(new Set([...normalized.completedMissions, ...allMissionIndices])),
    base: {
      ...normalized.base,
      unlockedWeapons: Array.from(new Set([...normalized.base.unlockedWeapons, ...allWeaponIds])),
    },
    tankCustomization: {
      ...normalized.tankCustomization,
      unlockedParts: Array.from(
        new Set<TankPartId>([...normalized.tankCustomization.unlockedParts, ...allTankPartIds]),
      ),
    },
    cheats: {
      ...normalizeCheats(normalized.cheats),
      enabled: true,
    },
  };
}

export function applyCheatMaxSquadRank(campaign: CampaignState): CampaignState {
  const normalized = normalizeCampaignCustomization(campaign);
  const nextRoster = normalized.roster.map((c) => {
    const levelsToGain = Math.max(0, MAX_CHARACTER_LEVEL - c.level);
    if (levelsToGain === 0) return c;
    return {
      ...c,
      level: MAX_CHARACTER_LEVEL,
      baseHp: Math.round(c.baseHp + levelsToGain * (c.isTank ? 36 : 12)),
      baseDefense: c.baseDefense + levelsToGain * (c.isTank ? 2 : 1),
      baseAccuracy: Math.min(99, BASE_STARTING_ACCURACY + (MAX_CHARACTER_LEVEL - 1) * ACCURACY_PER_LEVEL),
      baseAp: BASE_STARTING_AP + (MAX_CHARACTER_LEVEL - 1) * AP_PER_LEVEL,
    };
  });

  return {
    ...normalized,
    roster: nextRoster,
    cheats: {
      ...normalizeCheats(normalized.cheats),
      enabled: true,
    },
  };
}

export function syncBattleCheats(state: BattleState, cheats?: CheatConfig): BattleState {
  const nextCheats = normalizeCheats(cheats);
  const infAp = isCheatActive(nextCheats, 'infiniteAp');
  const infCp = isCheatActive(nextCheats, 'infiniteCp');

  return {
    ...state,
    cheats: nextCheats,
    cp: infCp ? Math.max(state.cp, state.maxCp) : state.cp,
    tankTurnMoveRemaining: infAp
      ? Math.max(state.tankTurnMoveRemaining, state.tankMaxMovePerTurn)
      : state.tankTurnMoveRemaining,
    tankTurnMoveByUnit: infAp
      ? Object.fromEntries(
          state.units
            .filter((u) => u.faction === 'ardenna' && u.isTank)
            .map((u) => [u.id, Math.max(state.tankTurnMoveByUnit?.[u.id] ?? 0, u.maxAp)]),
        )
      : state.tankTurnMoveByUnit,
    units: infAp
      ? state.units.map((u) =>
          u.faction === 'ardenna' && u.alive ? { ...u, ap: Math.max(u.ap, u.maxAp) } : u,
        )
      : state.units,
  };
}

export function applyBattleCheatRefill(state: BattleState): BattleState {
  if (state.outcome !== 'ongoing') return state;
  let nextEventId = state.nextEventId;
  const nextUnits = state.units.map((u) => {
    if (u.faction !== 'ardenna' || !u.alive) return u;
    return {
      ...u,
      hp: u.maxHp,
      ap: u.maxAp,
      bleeding: false,
      woundLevel: 'none' as WoundLevel,
      severedLimbs: [],
      hasFiredThisAction: false,
      secondaryAmmo: u.secondaryMaxAmmo,
      inventory: {
        medkit: Math.max(u.inventory.medkit, 3),
        ammo_pack: Math.max(u.inventory.ammo_pack, 2),
        mine: u.isTank ? 0 : Math.max(u.inventory.mine, 2),
        sandbag_kit: u.isTank ? 0 : Math.max(u.inventory.sandbag_kit ?? 0, 3),
      },
    };
  });

  return {
    ...state,
    cp: state.maxCp,
    tankTurnMoveRemaining: state.tankMaxMovePerTurn,
    tankTurnMoveByUnit: Object.fromEntries(
      nextUnits.filter((u) => u.faction === 'ardenna' && u.isTank).map((u) => [u.id, u.maxAp]),
    ),
    units: nextUnits,
    logs: [
      {
        id: nextEventId++,
        turn: state.turn,
        text: '[ЧИТ] Боеспособность 7-го отряда, AP, CP и боекомплект полностью восстановлены.',
        tone: 'potential' as const,
      },
      ...state.logs,
    ].slice(0, 30),
    nextEventId,
  };
}

export function applyBattleCheatInstantVictory(state: BattleState): BattleState {
  if (state.outcome !== 'ongoing') return state;
  let nextEventId = state.nextEventId;
  const nextCamps = state.camps.map((c) =>
    c.isObjective
      ? {
          ...c,
          owner: 'ardenna' as Faction,
          captureFaction: 'ardenna' as Faction,
          captureTurns: BASE_CAPTURE_TURNS_REQUIRED,
        }
      : c,
  );
  const nextUnits =
    state.victoryType === 'defeat_boss'
      ? state.units.map((u) =>
          u.faction === 'imperial' && u.isBoss ? { ...u, hp: 0, alive: false, koTimer: 1 } : u,
        )
      : state.units;
  const bossKills =
    state.victoryType === 'defeat_boss'
      ? state.units.filter((u) => u.faction === 'imperial' && u.isBoss && u.alive).length
      : 0;

  return {
    ...state,
    outcome: 'victory',
    phase: 'player_command',
    selectedUnitId: null,
    targetUnitId: null,
    camps: nextCamps,
    units: nextUnits,
    enemiesDefeated: state.enemiesDefeated + bossKills,
    tacticalCounters: {
      ...state.tacticalCounters,
      baseCapturedVictory: state.victoryType === 'capture_camp' ? true : state.tacticalCounters.baseCapturedVictory,
    },
    logs: [
      {
        id: nextEventId++,
        turn: state.turn,
        text: '[ЧИТ] Объявлена мгновенная победа в операции!',
        tone: 'objective' as const,
      },
      ...state.logs,
    ].slice(0, 30),
    nextEventId,
  };
}

export type CheatCodeAction =
  | 'godMode'
  | 'infiniteAp'
  | 'infiniteCp'
  | 'perfectAccuracy'
  | 'oneHitKill'
  | 'resources'
  | 'unlockAll'
  | 'maxRank'
  | 'refill'
  | 'victory'
  | 'enableAll';

export function parseCheatCode(raw: string): CheatCodeAction | null {
  const code = raw.trim().toUpperCase().replace(/[\s_-]+/g, '');
  if (!code) return null;
  if (code === 'GODMODE' || code === 'IDDQD' || code === 'IMMORTAL' || code === 'БОГ') return 'godMode';
  if (code === 'FULLAP' || code === 'INFAP' || code === 'AP' || code === 'БЕГ') return 'infiniteAp';
  if (code === 'FULLCP' || code === 'INFCP' || code === 'CP' || code === 'ПРИКАЗ') return 'infiniteCp';
  if (code === 'AIMBOT' || code === 'SNIPER' || code === 'ACCURACY' || code === 'МЕТКОСТЬ') return 'perfectAccuracy';
  if (code === 'ONEHIT' || code === 'ONESHOT' || code === 'OHK' || code === 'ВАНШОТ') return 'oneHitKill';
  if (code === 'GOLD' || code === 'MONEY' || code === 'DCT' || code === 'HESOYAM' || code === 'КАЗНА') return 'resources';
  if (code === 'UNLOCKALL' || code === 'ALLCHAPTERS' || code === 'SKINS' || code === 'ОТКРЫТЬ') return 'unlockAll';
  if (code === 'MAXRANK' || code === 'LEVEL20' || code === 'VETERAN' || code === 'РАНГ20') return 'maxRank';
  if (code === 'REFILL' || code === 'HEAL' || code === 'FULLHP' || code === 'ЛЕЧЕНИЕ') return 'refill';
  if (code === 'VICTORY' || code === 'WIN' || code === 'ПОБЕДА') return 'victory';
  if (code === 'ARDENNA' || code === 'ALLCHEATS' || code === 'VALKYRIA' || code === 'АРДЕННА') return 'enableAll';
  return null;
}

