import type { BattleUnit, MapObstacle, MissionTheme } from './types';

/** Vertical meters per terrain elevation tier (Level 0 = 0m, Level 1 = 2.8m, Level 2 = 5.6m, Level 3 = 8.4m). */
export const TERRAIN_LEVEL_METERS = 2.8;

/** Vertical meters between Floor 1 and Floor 2 inside an enterable building or watchtower. */
/** Vertical 3D height of one interior building story / climbable tower floor (1.73 H = 3.8m). */
export const INTERIOR_FLOOR_METERS = 3.8;

/** Depth (meters below valley floor) of deep mountain chasms / gorges in 3D space. */
export const CHASM_DEPTH_METERS = 14.5;

/** Half-width (in 2D tactical px) of an enterable building's doorway opening. */
export const DOORWAY_HALF_WIDTH_PX = 24;

export interface DoorwayInfo {
  side: 'north' | 'south' | 'east' | 'west';
  /** Point right outside the doorway threshold (safe exterior landing spot). */
  outsideX: number;
  outsideY: number;
  /** Point right inside the doorway threshold (safe interior landing spot). */
  insideX: number;
  insideY: number;
  /** Center of the doorway opening on the building wall. */
  doorX: number;
  doorY: number;
}

export interface UnitAltitudeInfo {
  /** Discrete tactical elevation tier (0 = valley floor, 1..3+ = higher ridges/peaks/floors). */
  tier: number;
  /** Continuous height in meters above the sector's valley floor (e.g. 0, 2.8, 5.6, 8.4). */
  relativeMeters: number;
  /** Real altitude above sea level (н.у.м.) in meters. */
  absoluteMeters: number;
  /** Concise Russian tactical altitude label. */
  zoneLabel: string;
}

export interface AltitudeCombatModifiers {
  hasHighGround: boolean;
  hasLowGroundPenalty: boolean;
  damageMult: number;
  damageModPct: number;
  accuracyMod: number;
  rangeMod: number;
}

export function getDefaultBaseAltitudeM(theme: MissionTheme): number {
  switch (theme) {
    case 'sky_airship':
      return 2400;
    case 'alpine_snow':
      return 1840;
    case 'iron_bastion':
      return 1180;
    case 'aether_ruins':
      return 940;
    case 'verden_night':
      return 560;
    case 'valley_bridge':
      return 480;
    case 'eisengrad_capital':
      return 390;
    case 'foundry_dusk':
      return 340;
    case 'brul_city':
      return 290;
    case 'osthaven_urban':
      return 165;
    case 'harbor_coast':
      return 14;
    case 'naval_dreadnought':
      return 8;
    default:
      return 320;
  }
}

export function isPointInObstacle(x: number, y: number, r: MapObstacle, pad = 0): boolean {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

/**
 * Returns true if (x, y) is safely supported by a spanning bridge / viaduct over a chasm or river.
 */
export function isPointOnBridge(
  x: number,
  y: number,
  obstacles: readonly MapObstacle[],
  pad = 2,
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.kind !== 'bridge' || obs.destroyed) continue;
    if (isPointInObstacle(x, y, obs, pad)) return true;
  }
  return false;
}

/**
 * Returns true if (x, y) falls inside an open mountain chasm/abyss (and NOT on a spanning bridge).
 */
export function isPointInChasm(
  x: number,
  y: number,
  obstacles: readonly MapObstacle[],
  pad = 0,
): boolean {
  if (isPointOnBridge(x, y, obstacles, 2)) return false;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.kind !== 'chasm' || obs.destroyed) continue;
    if (isPointInObstacle(x, y, obs, pad)) return true;
  }
  return false;
}

/**
 * Computes the exterior/interior doorway anchor coordinates for an enterable building.
 */
export function getBuildingDoorway(obs: MapObstacle): DoorwayInfo {
  const side = obs.doorSide ?? 'south';
  const cx = obs.x + obs.w / 2;
  const cy = obs.y + obs.h / 2;
  const inset = Math.min(24, Math.min(obs.w, obs.h) * 0.28);
  const outset = 24;

  if (side === 'north') {
    return {
      side,
      doorX: cx,
      doorY: obs.y,
      outsideX: cx,
      outsideY: obs.y - outset,
      insideX: cx,
      insideY: obs.y + inset,
    };
  }
  if (side === 'west') {
    return {
      side,
      doorX: obs.x,
      doorY: cy,
      outsideX: obs.x - outset,
      outsideY: cy,
      insideX: obs.x + inset,
      insideY: cy,
    };
  }
  if (side === 'east') {
    return {
      side,
      doorX: obs.x + obs.w,
      doorY: cy,
      outsideX: obs.x + obs.w + outset,
      outsideY: cy,
      insideX: obs.x + obs.w - inset,
      insideY: cy,
    };
  }
  return {
    side: 'south',
    doorX: cx,
    doorY: obs.y + obs.h,
    outsideX: cx,
    outsideY: obs.y + obs.h + outset,
    insideX: cx,
    insideY: obs.y + obs.h - inset,
  };
}

/**
 * Returns true if (x, y) lies cleanly inside the doorway pass-through corridor of an enterable building.
 */
export function isPointInDoorwayCorridor(
  x: number,
  y: number,
  obs: MapObstacle,
  extraWidth = 6,
): boolean {
  if (!obs.enterable || obs.destroyed) return false;
  const door = getBuildingDoorway(obs);
  const halfW = Math.min(DOORWAY_HALF_WIDTH_PX + extraWidth, Math.min(obs.w, obs.h) * 0.42);
  const depth = 30;
  if (door.side === 'north' || door.side === 'south') {
    return Math.abs(x - door.doorX) <= halfW && Math.abs(y - door.doorY) <= depth;
  }
  return Math.abs(y - door.doorY) <= halfW && Math.abs(x - door.doorX) <= depth;
}

/**
 * Evaluates continuous terrain elevation level (0, 0..1, 1, 1..2, 2, 2..3, 3) from map plateaus & ramps at 2D (x, y).
 * Ramps take priority over overlapping plateaus so transitions between tiers are always silky-smooth.
 */
export function getContinuousTerrainLevelAt(
  x: number,
  y: number,
  obstacles: readonly MapObstacle[],
): { level: number; onRamp: boolean; plateauId: string | null } {
  // 1. Check ramps first for smooth sloped transitions between levels
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.kind !== 'ramp' || obs.destroyed) continue;
    if (!isPointInObstacle(x, y, obs, 2)) continue;
    const from = obs.rampFrom ?? 0;
    const to = obs.rampTo ?? 1;
    const dir = obs.rampDir ?? 'east';
    let t = 0;
    if (dir === 'east') {
      t = (x - obs.x) / Math.max(1, obs.w);
    } else if (dir === 'west') {
      t = 1 - (x - obs.x) / Math.max(1, obs.w);
    } else if (dir === 'south') {
      t = (y - obs.y) / Math.max(1, obs.h);
    } else {
      t = 1 - (y - obs.y) / Math.max(1, obs.h);
    }
    const clamped = Math.max(0, Math.min(1, t));
    return {
      level: from + (to - from) * clamped,
      onRamp: true,
      plateauId: obs.id,
    };
  }

  // 2. Check plateaus (highest tier wins if nested terraces exist, e.g., Level 3 peak atop Level 2 atop Level 1)
  let highestLevel = 0;
  let highestId: string | null = null;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.kind !== 'plateau' || obs.destroyed) continue;
    if (!isPointInObstacle(x, y, obs, 0)) continue;
    const lvl = obs.elevationLevel ?? 1;
    if (lvl > highestLevel) {
      highestLevel = lvl;
      highestId = obs.id;
    }
  }

  return { level: highestLevel, onRamp: false, plateauId: highestId };
}

/**
 * Discrete tactical elevation tier (0, 1, 2, 3) for ground movement / combat calculations.
 */
export function getTerrainElevationTierAt(
  x: number,
  y: number,
  obstacles: readonly MapObstacle[],
): number {
  return Math.round(getContinuousTerrainLevelAt(x, y, obstacles).level);
}

/**
 * Returns true if stepping from (fromX, fromY) to (toX, toY) crosses a sheer cliff drop/wall
 * between different plateau elevation tiers without using a ramp.
 */
export function isBlockedByElevationCliff(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  obstacles: readonly MapObstacle[],
): boolean {
  const fromSample = getContinuousTerrainLevelAt(fromX, fromY, obstacles);
  const toSample = getContinuousTerrainLevelAt(toX, toY, obstacles);

  // Moving along or stepping onto/off a ramp is always smooth when height gap is small (<= 0.58 tier)
  const delta = Math.abs(toSample.level - fromSample.level);
  if (delta <= 0.58) return false;
  return true;
}

/**
 * Returns true when an intermediate mountain plateau stands strictly taller than BOTH
 * endpoints (aLevel & bLevel), physically occluding direct line-of-sight across the ridge.
 * Units standing ON or ABOVE the plateau see cleanly over it and can be returned fire at.
 */
export function isSightBlockedByHigherTerrain(
  ax: number,
  ay: number,
  aLevel: number,
  bx: number,
  by: number,
  bLevel: number,
  obstacles: readonly MapObstacle[],
): boolean {
  const highPlateaus = obstacles.filter(
    (o) => o.kind === 'plateau' && !o.destroyed && (o.elevationLevel ?? 1) >= Math.max(aLevel, bLevel) + 0.85,
  );
  if (highPlateaus.length === 0) return false;

  const dist = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(8, Math.ceil(dist / 16));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = ax + (bx - ax) * t;
    const py = ay + (by - ay) * t;
    const sightLineLevel = aLevel + (bLevel - aLevel) * t;
    for (let j = 0; j < highPlateaus.length; j++) {
      const p = highPlateaus[j];
      if ((p.elevationLevel ?? 1) >= sightLineLevel + 0.85 && isPointInObstacle(px, py, p, 0)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Bidirectional tactical altitude modifiers (High Ground dominance vs Low Ground uphill penalty).
 */
export function getAltitudeCombatModifiers(elevationDiff: number): AltitudeCombatModifiers {
  if (elevationDiff >= 3) {
    return {
      hasHighGround: true,
      hasLowGroundPenalty: false,
      damageMult: 1.42,
      damageModPct: 42,
      accuracyMod: 24,
      rangeMod: 155,
    };
  }
  if (elevationDiff >= 2) {
    return {
      hasHighGround: true,
      hasLowGroundPenalty: false,
      damageMult: 1.32,
      damageModPct: 32,
      accuracyMod: 20,
      rangeMod: 115,
    };
  }
  if (elevationDiff >= 1) {
    return {
      hasHighGround: true,
      hasLowGroundPenalty: false,
      damageMult: 1.2,
      damageModPct: 20,
      accuracyMod: 15,
      rangeMod: 75,
    };
  }
  if (elevationDiff <= -2) {
    return {
      hasHighGround: false,
      hasLowGroundPenalty: true,
      damageMult: 0.82,
      damageModPct: -18,
      accuracyMod: -18,
      rangeMod: -75,
    };
  }
  if (elevationDiff <= -1) {
    return {
      hasHighGround: false,
      hasLowGroundPenalty: true,
      damageMult: 0.9,
      damageModPct: -10,
      accuracyMod: -10,
      rangeMod: -40,
    };
  }
  return {
    hasHighGround: false,
    hasLowGroundPenalty: false,
    damageMult: 1,
    damageModPct: 0,
    accuracyMod: 0,
    rangeMod: 0,
  };
}

/**
 * Computes the continuous 3D Y elevation offset (in meters above groundHeightAt) for a BattleUnit,
 * accounting for plateaus, ramps, watchtowers, and multi-story enterable buildings.
 */
export function getUnitElevationMeters(
  unit: Pick<BattleUnit, 'x' | 'y' | 'elevation' | 'platformId' | 'insideBuildingId' | 'buildingFloor'>,
  obstacles: readonly MapObstacle[],
): number {
  if (unit.insideBuildingId) {
    const bld = obstacles.find((o) => o.id === unit.insideBuildingId && !o.destroyed);
    const baseLevel = bld
      ? bld.elevationLevel ?? getContinuousTerrainLevelAt(bld.x + bld.w / 2, bld.y + bld.h / 2, obstacles).level
      : 0;
    const floorIdx = unit.buildingFloor ?? 0;
    return baseLevel * TERRAIN_LEVEL_METERS + 0.14 + floorIdx * INTERIOR_FLOOR_METERS;
  }

  if (unit.platformId) {
    const plat = obstacles.find((o) => o.id === unit.platformId && !o.destroyed);
    if (plat && plat.kind === 'tower') {
      const baseLevel =
        plat.elevationLevel ??
        getContinuousTerrainLevelAt(plat.x + plat.w / 2, plat.y + plat.h / 2, obstacles).level;
      return baseLevel * TERRAIN_LEVEL_METERS + INTERIOR_FLOOR_METERS;
    }
  }

  const terrain = getContinuousTerrainLevelAt(unit.x, unit.y, obstacles);
  return terrain.level * TERRAIN_LEVEL_METERS;
}

/**
 * Computes full explicit Altitude («Высота») telemetry for any unit in meters & tactical tiers.
 */
export function getUnitAltitudeInfo(
  unit: Pick<BattleUnit, 'x' | 'y' | 'elevation' | 'platformId' | 'insideBuildingId' | 'buildingFloor'>,
  obstacles: readonly MapObstacle[],
  baseAltitudeM = 320,
): UnitAltitudeInfo {
  const relativeMeters = Math.round(getUnitElevationMeters(unit, obstacles) * 10) / 10;
  const tier = Math.max(0, unit.elevation);
  const absoluteMeters = Math.round(baseAltitudeM + relativeMeters);
  let zoneLabel = 'Низина (Ур. 0)';
  if (unit.insideBuildingId) {
    zoneLabel = (unit.buildingFloor ?? 0) >= 1 ? 'Здание · 2-й этаж' : 'Здание · 1-й этаж';
  } else if (unit.platformId) {
    zoneLabel = 'Наблюд. вышка';
  } else if (tier >= 3) {
    zoneLabel = 'Горный пик (Ур. 3)';
  } else if (tier === 2) {
    zoneLabel = 'Высота (Ур. 2)';
  } else if (tier === 1) {
    zoneLabel = 'Терраса (Ур. 1)';
  }
  return {
    tier,
    relativeMeters,
    absoluteMeters,
    zoneLabel,
  };
}

/**
 * Finds an enterable building whose interior bounds contain (x, y).
 */
export function findEnterableBuildingAt(
  x: number,
  y: number,
  obstacles: readonly MapObstacle[],
  pad = 0,
): MapObstacle | null {
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.kind !== 'building' || !obs.enterable || obs.destroyed) continue;
    if (isPointInObstacle(x, y, obs, pad)) return obs;
  }
  return null;
}
