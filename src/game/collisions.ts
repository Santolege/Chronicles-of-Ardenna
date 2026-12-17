import { BALANCE } from './balance';
import { getContinuousTerrainLevelAt, isPointOnBridge, isPointInChasm } from './elevation';
import { getMapMovementApScale } from './worldScale';
import type { BattleCrater, BattleState, BattleUnit, MapObstacle, ObstacleKind } from './types';

export type ColliderCategory =
  | 'infantry'
  | 'light_vehicle'
  | 'medium_vehicle'
  | 'heavy_vehicle'
  | 'building'
  | 'wall'
  | 'rock'
  | 'tree'
  | 'bridge'
  | 'fence'
  | 'sandbag'
  | 'destructible'
  | 'water'
  | 'chasm'
  | 'map_bounds'
  | 'prop';

export type CollisionBlockReason =
  | 'blocked_bounds'
  | 'blocked_building'
  | 'blocked_wall'
  | 'blocked_water'
  | 'blocked_chasm'
  | 'blocked_cliff'
  | 'blocked_obstacle'
  | 'blocked_unit'
  | 'blocked_interior'
  | 'blocked_rotation'
  | 'insufficient_ap';

export interface UnitFootprint {
  shape: 'circle' | 'obb';
  category: 'infantry' | 'light_vehicle' | 'medium_vehicle' | 'heavy_vehicle';
  radius: number;
  halfLength: number;
  halfWidth: number;
}

export interface AabbRect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface Obb2D {
  cx: number;
  cy: number;
  halfLength: number;
  halfWidth: number;
  angle: number;
}

export interface CollisionCheckResult {
  valid: boolean;
  reason: CollisionBlockReason | null;
  blockerId?: string;
  blockerCategory?: ColliderCategory;
  blockerLabel?: string;
  crushableObstacleIds: string[];
  targetElevation: number;
}

export interface SweptMoveResult {
  x: number;
  y: number;
  movedDistance: number;
  blocked: boolean;
  slid: boolean;
  reason: CollisionBlockReason | null;
  blockerId?: string;
  blockerCategory?: ColliderCategory;
  blockerLabel?: string;
  crushableObstacleIds: string[];
  finalElevation: number;
}

export interface NearestValidResult {
  x: number;
  y: number;
  wasAdjusted: boolean;
  reason: CollisionBlockReason | null;
  blockerCategory?: ColliderCategory;
  blockerLabel?: string;
}

export interface MovementCostBreakdown {
  totalDistancePx: number;
  totalApCost: number;
  baseApCost: number;
  slopeApDelta: number;
  craterApDelta: number;
  surfaceApDelta: number;
  turnApCost: number;
  withinApBudget: boolean;
  withinTankTurnBudget: boolean;
  affordableDistancePx: number;
  segmentCount: number;
}

export interface TacticalPathResult {
  reachable: boolean;
  waypoints: { x: number; y: number }[];
  totalDistancePx: number;
  estimatedApCost: number;
  withinCurrentAp: boolean;
  withinTankTurnBudget: boolean;
  costBreakdown: MovementCostBreakdown;
  blockedReason: CollisionBlockReason | null;
  blockerCategory?: ColliderCategory;
  blockerLabel?: string;
  nearestReachable: { x: number; y: number } | null;
}

export interface DebugColliderPrimitive {
  id: string;
  kind: 'aabb' | 'obb' | 'circle';
  category: ColliderCategory;
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  elevation: number;
  passable: boolean;
  label?: string;
}

// ── Category Mapping ─────────────────────────────────────────────────────────

export function getObstacleColliderCategory(obs: MapObstacle): ColliderCategory {
  if (obs.kind === 'building' || obs.kind === 'tower') return 'building';
  if (obs.kind === 'wall') return 'wall';
  if (obs.kind === 'bridge') return 'bridge';
  if (obs.kind === 'fence') return 'fence';
  if (obs.kind === 'sandbag') return 'sandbag';
  if (obs.kind === 'crate' || obs.kind === 'barrel') return 'destructible';
  if (obs.kind === 'water') return 'water';
  if (obs.kind === 'chasm') return 'chasm';
  if (obs.kind === 'plateau' || obs.kind === 'ramp') return 'rock';
  if (obs.kind === 'rail' || obs.kind === 'grass' || obs.kind === 'trench') return 'prop';
  return 'prop';
}

export function getUnitFootprint(
  unit: Pick<BattleUnit, 'isTank' | 'isBoss' | 'archetype' | 'maxHp' | 'id'>,
): UnitFootprint {
  if (!unit.isTank) {
    const r = BALANCE.colliders.infantryRadiusPx;
    return {
      shape: 'circle',
      category: 'infantry',
      radius: r,
      halfLength: r,
      halfWidth: r,
    };
  }
  if (unit.isBoss || unit.archetype === 'boss_tank' || unit.maxHp >= 650) {
    return {
      shape: 'obb',
      category: 'heavy_vehicle',
      ...BALANCE.colliders.heavyVehicle,
    };
  }
  if (
    unit.id.includes('scout') ||
    unit.id.includes('lancelot') ||
    (unit.archetype === 'armored_car' && unit.maxHp <= 395)
  ) {
    return {
      shape: 'obb',
      category: 'light_vehicle',
      ...BALANCE.colliders.lightVehicle,
    };
  }
  return {
    shape: 'obb',
    category: 'medium_vehicle',
    ...BALANCE.colliders.mediumVehicle,
  };
}

export function obstacleToAabb(obs: MapObstacle, shrink = 0): AabbRect {
  return {
    minX: obs.x + shrink,
    maxX: obs.x + obs.w - shrink,
    minY: obs.y + shrink,
    maxY: obs.y + obs.h - shrink,
  };
}

// ── 2D Exact Primitive Intersection (Circle, AABB, OBB via SAT) ──────────────

export function circleIntersectsAabb(cx: number, cy: number, r: number, rect: AabbRect): boolean {
  const nearestX = Math.max(rect.minX, Math.min(cx, rect.maxX));
  const nearestY = Math.max(rect.minY, Math.min(cy, rect.maxY));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < r * r;
}

function projectBoxOntoAxis(
  cx: number,
  cy: number,
  ux: number,
  uy: number,
  vx: number,
  vy: number,
  halfU: number,
  halfV: number,
  ax: number,
  ay: number,
): [number, number] {
  const center = cx * ax + cy * ay;
  const extent =
    Math.abs(ux * ax + uy * ay) * halfU + Math.abs(vx * ax + vy * ay) * halfV;
  return [center - extent, center + extent];
}

export function obbIntersectsObb(a: Obb2D, b: Obb2D): boolean {
  const ca = Math.cos(a.angle);
  const sa = Math.sin(a.angle);
  const cb = Math.cos(b.angle);
  const sb = Math.sin(b.angle);

  // Quick bounding-circle rejection
  const maxRa = Math.hypot(a.halfLength, a.halfWidth);
  const maxRb = Math.hypot(b.halfLength, b.halfWidth);
  const dx = a.cx - b.cx;
  const dy = a.cy - b.cy;
  if (dx * dx + dy * dy >= (maxRa + maxRb) * (maxRa + maxRb)) return false;

  const axes: [number, number][] = [
    [ca, sa],
    [-sa, ca],
    [cb, sb],
    [-sb, cb],
  ];

  for (const [ax, ay] of axes) {
    const [aMin, aMax] = projectBoxOntoAxis(
      a.cx,
      a.cy,
      ca,
      sa,
      -sa,
      ca,
      a.halfLength,
      a.halfWidth,
      ax,
      ay,
    );
    const [bMin, bMax] = projectBoxOntoAxis(
      b.cx,
      b.cy,
      cb,
      sb,
      -sb,
      cb,
      b.halfLength,
      b.halfWidth,
      ax,
      ay,
    );
    if (aMax <= bMin || bMax <= aMin) return false;
  }
  return true;
}

export function obbIntersectsAabb(obb: Obb2D, rect: AabbRect): boolean {
  const rectObb: Obb2D = {
    cx: (rect.minX + rect.maxX) * 0.5,
    cy: (rect.minY + rect.maxY) * 0.5,
    halfLength: (rect.maxX - rect.minX) * 0.5,
    halfWidth: (rect.maxY - rect.minY) * 0.5,
    angle: 0,
  };
  return obbIntersectsObb(obb, rectObb);
}

export function circleIntersectsObb(cx: number, cy: number, r: number, obb: Obb2D): boolean {
  const dx = cx - obb.cx;
  const dy = cy - obb.cy;
  const c = Math.cos(-obb.angle);
  const s = Math.sin(-obb.angle);
  const localX = dx * c - dy * s;
  const localY = dx * s + dy * c;
  const clampedX = Math.max(-obb.halfLength, Math.min(obb.halfLength, localX));
  const clampedY = Math.max(-obb.halfWidth, Math.min(obb.halfWidth, localY));
  const rx = localX - clampedX;
  const ry = localY - clampedY;
  return rx * rx + ry * ry < r * r;
}

export function footprintIntersectsAabb(
  fp: UnitFootprint,
  x: number,
  y: number,
  facing: number,
  rect: AabbRect,
): boolean {
  if (fp.shape === 'circle') {
    return circleIntersectsAabb(x, y, fp.radius, rect);
  }
  return obbIntersectsAabb(
    { cx: x, cy: y, halfLength: fp.halfLength, halfWidth: fp.halfWidth, angle: facing },
    rect,
  );
}

export function unitFootprintsOverlap(
  fpA: UnitFootprint,
  ax: number,
  ay: number,
  aFacing: number,
  fpB: UnitFootprint,
  bx: number,
  by: number,
  bFacing: number,
  extraGap = 0,
): boolean {
  if (fpA.shape === 'circle' && fpB.shape === 'circle') {
    const r = fpA.radius + fpB.radius + extraGap;
    return (ax - bx) * (ax - bx) + (ay - by) * (ay - by) < r * r;
  }
  if (fpA.shape === 'obb' && fpB.shape === 'obb') {
    return obbIntersectsObb(
      {
        cx: ax,
        cy: ay,
        halfLength: fpA.halfLength + extraGap * 0.5,
        halfWidth: fpA.halfWidth + extraGap * 0.5,
        angle: aFacing,
      },
      {
        cx: bx,
        cy: by,
        halfLength: fpB.halfLength + extraGap * 0.5,
        halfWidth: fpB.halfWidth + extraGap * 0.5,
        angle: bFacing,
      },
    );
  }
  if (fpA.shape === 'circle') {
    return circleIntersectsObb(ax, ay, fpA.radius + extraGap, {
      cx: bx,
      cy: by,
      halfLength: fpB.halfLength,
      halfWidth: fpB.halfWidth,
      angle: bFacing,
    });
  }
  return circleIntersectsObb(bx, by, fpB.radius + extraGap, {
    cx: ax,
    cy: ay,
    halfLength: fpA.halfLength,
    halfWidth: fpA.halfWidth,
    angle: aFacing,
  });
}

/** Sample key hull support points (center + 4 corners for vehicles, center + 4 cardinal edges for infantry) */
export function getFootprintSamplePoints(
  fp: UnitFootprint,
  x: number,
  y: number,
  facing: number,
  inset = 0.72,
): { x: number; y: number }[] {
  if (fp.shape === 'circle') {
    const r = fp.radius * inset;
    return [
      { x, y },
      { x: x + r, y },
      { x: x - r, y },
      { x, y: y + r },
      { x, y: y - r },
    ];
  }
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const hl = fp.halfLength * inset;
  const hw = fp.halfWidth * inset;
  return [
    { x, y },
    { x: x + c * hl - s * hw, y: y + s * hl + c * hw },
    { x: x + c * hl + s * hw, y: y + s * hl - c * hw },
    { x: x - c * hl - s * hw, y: y - s * hl + c * hw },
    { x: x - c * hl + s * hw, y: y - s * hl - c * hw },
  ];
}

function getFootprintWorldBounds(
  fp: UnitFootprint,
  x: number,
  y: number,
  facing: number,
): AabbRect {
  if (fp.shape === 'circle') {
    return {
      minX: x - fp.radius,
      maxX: x + fp.radius,
      minY: y - fp.radius,
      maxY: y + fp.radius,
    };
  }
  const c = Math.abs(Math.cos(facing));
  const s = Math.abs(Math.sin(facing));
  const ex = fp.halfLength * c + fp.halfWidth * s;
  const ey = fp.halfLength * s + fp.halfWidth * c;
  return {
    minX: x - ex,
    maxX: x + ex,
    minY: y - ey,
    maxY: y + ey,
  };
}

function reasonForObstacleKind(kind: ObstacleKind): CollisionBlockReason {
  if (kind === 'building' || kind === 'tower') return 'blocked_building';
  if (kind === 'wall') return 'blocked_wall';
  if (kind === 'water') return 'blocked_water';
  if (kind === 'chasm') return 'blocked_chasm';
  return 'blocked_obstacle';
}

// ── Authoritative Unified Placement Validation ───────────────────────────────

export interface PlacementCheckOptions {
  fromX?: number;
  fromY?: number;
  fromElevation?: number;
  allowTankCrush?: boolean;
  ignoreUnits?: boolean;
  ignoreUnitIds?: Set<string>;
}

export function validateUnitPlacement(
  unit: Pick<
    BattleUnit,
    | 'id'
    | 'isTank'
    | 'isBoss'
    | 'archetype'
    | 'maxHp'
    | 'elevation'
    | 'platformId'
    | 'insideBuildingId'
    | 'buildingFloor'
  >,
  x: number,
  y: number,
  facing: number,
  state: Pick<BattleState, 'width' | 'height' | 'obstacles' | 'units'>,
  options: PlacementCheckOptions = {},
): CollisionCheckResult {
  const fp = getUnitFootprint(unit);
  const bounds = getFootprintWorldBounds(fp, x, y, facing);
  const margin = BALANCE.colliders.mapEdgeMarginPx;
  const crushableObstacleIds: string[] = [];

  // 1. Map bounds check (full OBB/circle footprint)
  if (
    bounds.minX < margin ||
    bounds.maxX > state.width - margin ||
    bounds.minY < margin ||
    bounds.maxY > state.height - margin
  ) {
    return {
      valid: false,
      reason: 'blocked_bounds',
      blockerCategory: 'map_bounds',
      crushableObstacleIds,
      targetElevation: unit.elevation,
    };
  }

  // 2. Interior building containment (infantry inside enterable buildings)
  if (unit.insideBuildingId) {
    const bldg = state.obstacles.find((o) => o.id === unit.insideBuildingId && !o.destroyed);
    if (!bldg) {
      return {
        valid: false,
        reason: 'blocked_interior',
        blockerCategory: 'building',
        crushableObstacleIds,
        targetElevation: unit.elevation,
      };
    }
    const wallPad = Math.max(10, fp.radius * 0.72);
    if (
      x < bldg.x + wallPad ||
      x > bldg.x + bldg.w - wallPad ||
      y < bldg.y + wallPad ||
      y > bldg.y + bldg.h - wallPad
    ) {
      return {
        valid: false,
        reason: 'blocked_interior',
        blockerId: bldg.id,
        blockerCategory: 'building',
        blockerLabel: bldg.label,
        crushableObstacleIds,
        targetElevation: unit.elevation,
      };
    }
    // Check unit-unit overlap inside same building & floor
    if (!options.ignoreUnits) {
      for (const other of state.units) {
        if (!other.alive || other.id === unit.id) continue;
        if (options.ignoreUnitIds?.has(other.id)) continue;
        if (other.insideBuildingId !== unit.insideBuildingId) continue;
        if ((other.buildingFloor ?? 0) !== (unit.buildingFloor ?? 0)) continue;
        const otherFp = getUnitFootprint(other);
        if (unitFootprintsOverlap(fp, x, y, facing, otherFp, other.x, other.y, other.facing)) {
          return {
            valid: false,
            reason: 'blocked_unit',
            blockerId: other.id,
            blockerCategory: otherFp.category,
            blockerLabel: other.name,
            crushableObstacleIds,
            targetElevation: unit.elevation,
          };
        }
      }
    }
    return {
      valid: true,
      reason: null,
      crushableObstacleIds,
      targetElevation: unit.elevation,
    };
  }

  // 3. Elevated watchtower platform constraint
  if (unit.platformId) {
    const plat = state.obstacles.find((o) => o.id === unit.platformId && !o.destroyed);
    if (plat) {
      const pad = 6;
      if (
        x < plat.x + pad ||
        x > plat.x + plat.w - pad ||
        y < plat.y + pad ||
        y > plat.y + plat.h - pad
      ) {
        return {
          valid: false,
          reason: 'blocked_building',
          blockerId: plat.id,
          blockerCategory: 'building',
          blockerLabel: plat.label,
          crushableObstacleIds,
          targetElevation: unit.elevation,
        };
      }
      return {
        valid: true,
        reason: null,
        crushableObstacleIds,
        targetElevation: unit.elevation,
      };
    }
  }

  // 4. Bridge & Chasm check across footprint support points
  const onBridgeCenter = isPointOnBridge(x, y, state.obstacles);
  const supportPoints = getFootprintSamplePoints(fp, x, y, facing, unit.isTank ? 0.62 : 0.55);
  for (const pt of supportPoints) {
    const ptBridge = isPointOnBridge(pt.x, pt.y, state.obstacles);
    if (!ptBridge && isPointInChasm(pt.x, pt.y, state.obstacles)) {
      const chasmObs = state.obstacles.find(
        (o) =>
          o.kind === 'chasm' &&
          !o.destroyed &&
          pt.x >= o.x &&
          pt.x <= o.x + o.w &&
          pt.y >= o.y &&
          pt.y <= o.y + o.h,
      );
      return {
        valid: false,
        reason: 'blocked_chasm',
        blockerId: chasmObs?.id,
        blockerCategory: 'chasm',
        blockerLabel: chasmObs?.label,
        crushableObstacleIds,
        targetElevation: unit.elevation,
      };
    }
  }

  // 5. Continuous terrain elevation & cliff check
  const terrainAtTarget = getContinuousTerrainLevelAt(x, y, state.obstacles);
  const targetElev = terrainAtTarget.level;

  if (options.fromX !== undefined && options.fromY !== undefined) {
    const fromElev =
      options.fromElevation !== undefined
        ? options.fromElevation
        : getContinuousTerrainLevelAt(options.fromX, options.fromY, state.obstacles).level;
    const elevDelta = Math.abs(targetElev - fromElev);
    if (elevDelta > BALANCE.colliders.maxStepElevationDelta && !terrainAtTarget.onRamp && !onBridgeCenter) {
      return {
        valid: false,
        reason: 'blocked_cliff',
        blockerCategory: 'rock',
        crushableObstacleIds,
        targetElevation: fromElev,
      };
    }
  }

  // For vehicles, ensure none of the hull corners hang over a sheer cliff ledge (> 0.65 tier drop)
  if (unit.isTank && !onBridgeCenter) {
    const hullCorners = getFootprintSamplePoints(fp, x, y, facing, 0.55);
    for (let i = 1; i < hullCorners.length; i++) {
      const cp = hullCorners[i];
      if (isPointOnBridge(cp.x, cp.y, state.obstacles)) continue;
      const cornerTerrain = getContinuousTerrainLevelAt(cp.x, cp.y, state.obstacles);
      if (
        Math.abs(cornerTerrain.level - targetElev) > 0.72 &&
        !cornerTerrain.onRamp &&
        !terrainAtTarget.onRamp
      ) {
        return {
          valid: false,
          reason: 'blocked_cliff',
          blockerCategory: 'rock',
          crushableObstacleIds,
          targetElevation: targetElev,
        };
      }
    }
  }

  // 6. Solid obstacle collision check
  const allowTankCrush = options.allowTankCrush ?? false;
  for (const obs of state.obstacles) {
    if (obs.destroyed) continue;
    if (obs.kind === 'plateau' || obs.kind === 'ramp' || obs.kind === 'bridge' || obs.kind === 'grass' || obs.kind === 'trench' || obs.kind === 'rail') {
      continue;
    }
    if (obs.kind === 'chasm') continue; // already checked with bridge awareness above
    if (!obs.blocksMovement) continue;
    if (obs.kind === 'water' && onBridgeCenter) continue;

    // Respect obstacle elevation tier for low obstacles (sandbags/crates/barrels/fences) on different terraces
    const obsElev = obs.elevationLevel ?? 0;
    const isLowObstacle =
      obs.kind === 'sandbag' ||
      obs.kind === 'crate' ||
      obs.kind === 'barrel' ||
      obs.kind === 'fence';
    if (isLowObstacle && Math.abs(obsElev - targetElev) >= 0.85) {
      continue;
    }

    // Slight inward visual trim only for soft sandbags/crates (0px for buildings/walls/water!)
    const trim = obs.kind === 'sandbag' || obs.kind === 'fence' ? 2 : 0;
    const rect = obstacleToAabb(obs, trim);

    if (footprintIntersectsAabb(fp, x, y, facing, rect)) {
      if (unit.isTank && allowTankCrush && obs.destructibleByTank) {
        crushableObstacleIds.push(obs.id);
        continue;
      }
      // If water overlaps a bridge at edges, allow passage if every support point over water is on a bridge
      if (obs.kind === 'water') {
        const unsupportedWater = supportPoints.some(
          (pt) =>
            !isPointOnBridge(pt.x, pt.y, state.obstacles) &&
            pt.x >= rect.minX &&
            pt.x <= rect.maxX &&
            pt.y >= rect.minY &&
            pt.y <= rect.maxY,
        );
        if (!unsupportedWater) {
          continue;
        }
      }
      return {
        valid: false,
        reason: reasonForObstacleKind(obs.kind),
        blockerId: obs.id,
        blockerCategory: getObstacleColliderCategory(obs),
        blockerLabel: obs.label,
        crushableObstacleIds,
        targetElevation: targetElev,
      };
    }
  }

  // 7. Unit-to-unit overlap check using continuous elevation separation
  if (!options.ignoreUnits) {
    for (const other of state.units) {
      if (!other.alive || other.id === unit.id) continue;
      if (options.ignoreUnitIds?.has(other.id)) continue;
      if (other.insideBuildingId) continue;

      const otherElev = other.platformId
        ? other.elevation
        : getContinuousTerrainLevelAt(other.x, other.y, state.obstacles).level;
      if (Math.abs(otherElev - targetElev) >= BALANCE.colliders.unitVerticalSeparationTiers) {
        continue;
      }

      const otherFp = getUnitFootprint(other);
      if (unitFootprintsOverlap(fp, x, y, facing, otherFp, other.x, other.y, other.facing)) {
        return {
          valid: false,
          reason: 'blocked_unit',
          blockerId: other.id,
          blockerCategory: otherFp.category,
          blockerLabel: other.name,
          crushableObstacleIds,
          targetElevation: targetElev,
        };
      }
    }
  }

  return {
    valid: true,
    reason: null,
    crushableObstacleIds,
    targetElevation: targetElev,
  };
}

// ── Unified FPS-Independent Movement Cost Calculation ────────────────────────

function shortestAngleDelta(from: number, to: number): number {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function isPointInAnyCrater(
  x: number,
  y: number,
  isTank: boolean,
  craters: BattleCrater[] | undefined,
): boolean {
  if (!craters || craters.length === 0) return false;
  const pad = isTank ? 8 : 4;
  for (let i = 0; i < craters.length; i++) {
    const cr = craters[i];
    if (Math.hypot(x - cr.x, y - cr.y) <= cr.radius + pad) return true;
  }
  return false;
}

function sampleSurfaceApMultiplier(
  x: number,
  y: number,
  unit: Pick<BattleUnit, 'isTank' | 'platformId' | 'insideBuildingId'>,
  obstacles: MapObstacle[],
): number {
  if (unit.platformId) return BALANCE.movement.surfaceApMultipliers.platform;
  if (unit.insideBuildingId) return BALANCE.movement.surfaceApMultipliers.indoor;
  if (isPointOnBridge(x, y, obstacles)) return BALANCE.movement.surfaceApMultipliers.bridge;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.destroyed) continue;
    if (o.kind !== 'trench' && o.kind !== 'grass') continue;
    if (x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h) {
      if (o.kind === 'trench') return BALANCE.movement.surfaceApMultipliers.trench;
      if (o.kind === 'grass') return BALANCE.movement.surfaceApMultipliers.grass;
    }
  }
  return BALANCE.movement.surfaceApMultipliers.normal;
}

export interface CalculateMovementCostParams {
  unit: Pick<
    BattleUnit,
    'id' | 'x' | 'y' | 'facing' | 'ap' | 'maxAp' | 'isTank' | 'faction' | 'platformId' | 'insideBuildingId'
  >;
  waypoints: ReadonlyArray<{ x: number; y: number }>;
  obstacles: MapObstacle[];
  craters?: BattleCrater[];
  infiniteAp?: boolean;
  tankTurnBudgetRemaining?: number;
  /** Optional explicit in-place rotation radians (e.g. stationary tank hull pivot). */
  inPlaceTurnRadians?: number;
  /** Optional battlefield dimensions for Stage 3 large-map AP calibration. */
  mapWidth?: number;
  mapHeight?: number;
}

/**
 * Single authoritative, FPS-independent movement AP cost calculator shared by:
 * - Tactical route preview (`computeTacticalPath` & `TacticalScene3D`)
 * - Actual unit movement (`moveUnitStep` in `engine.ts`)
 * - Enemy AI & automated tactical simulators
 *
 * Integrates every polyline segment with a fixed spatial step (`costSegmentStepPx`)
 * so 30, 60, 120, and 144 FPS produce identical AP expenditure (< 0.2 AP delta).
 */
export function calculateMovementCost(params: CalculateMovementCostParams): MovementCostBreakdown {
  const { unit, waypoints, obstacles, craters, infiniteAp = false, inPlaceTurnRadians = 0 } = params;
  const maxStep = BALANCE.movement.costSegmentStepPx;
  const mapApScale =
    params.mapWidth && params.mapHeight
      ? getMapMovementApScale(params.mapWidth, params.mapHeight)
      : 1.0;
  const apPerPx = BALANCE.movement.apCostPerPixel * mapApScale;
  const gradeThreshold = BALANCE.movement.slopeGradeThreshold;

  const availAp = infiniteAp ? Number.POSITIVE_INFINITY : Math.max(0, unit.ap);
  const tankBudget =
    unit.isTank && unit.faction === 'ardenna' && !infiniteAp
      ? Math.max(0, params.tankTurnBudgetRemaining ?? unit.ap)
      : Number.POSITIVE_INFINITY;
  const effectiveBudget = Math.min(availAp, tankBudget);

  let totalDistancePx = 0;
  let baseApCost = 0;
  let totalApCost = 0;
  let slopeApDelta = 0;
  let craterApDelta = 0;
  let surfaceApDelta = 0;
  let affordableDistancePx = 0;
  let segmentCount = 0;
  let budgetExhausted = false;

  const turnApCost =
    !infiniteAp && unit.isTank && Math.abs(inPlaceTurnRadians) > 1e-4
      ? Math.abs(inPlaceTurnRadians) * BALANCE.movement.tankTurnApPerRadian
      : 0;
  totalApCost += turnApCost;

  for (let i = 1; i < waypoints.length; i++) {
    const a = waypoints[i - 1];
    const b = waypoints[i];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen < 1e-5) continue;

    const subSteps = Math.max(1, Math.ceil(segLen / maxStep));
    const subLen = segLen / subSteps;

    for (let s = 0; s < subSteps; s++) {
      const t0 = s / subSteps;
      const t1 = (s + 1) / subSteps;
      const x0 = a.x + (b.x - a.x) * t0;
      const y0 = a.y + (b.y - a.y) * t0;
      const x1 = a.x + (b.x - a.x) * t1;
      const y1 = a.y + (b.y - a.y) * t1;
      const mx = (x0 + x1) * 0.5;
      const my = (y0 + y1) * 0.5;

      const baseSub = subLen * apPerPx;
      let slopeMult = 1;
      if (!unit.platformId && !unit.insideBuildingId) {
        const lvl0 = getContinuousTerrainLevelAt(x0, y0, obstacles).level;
        const lvl1 = getContinuousTerrainLevelAt(x1, y1, obstacles).level;
        const grade = (lvl1 - lvl0) / subLen;
        if (grade > gradeThreshold) slopeMult = BALANCE.movement.uphillApMultiplier;
        else if (grade < -gradeThreshold) slopeMult = BALANCE.movement.downhillApMultiplier;
      }

      const inCrater =
        unit.isTank && !unit.platformId && !unit.insideBuildingId && isPointInAnyCrater(mx, my, true, craters);
      const craterMult = inCrater ? BALANCE.movement.tankCraterApMultiplier : 1;
      const surfaceMult = sampleSurfaceApMultiplier(mx, my, unit, obstacles);

      const stepCost = infiniteAp ? 0 : baseSub * slopeMult * craterMult * surfaceMult;

      totalDistancePx += subLen;
      baseApCost += infiniteAp ? 0 : baseSub;
      if (!infiniteAp) {
        slopeApDelta += baseSub * (slopeMult - 1);
        craterApDelta += baseSub * slopeMult * (craterMult - 1);
        surfaceApDelta += baseSub * slopeMult * craterMult * (surfaceMult - 1);
      }

      if (!budgetExhausted) {
        if (totalApCost + stepCost <= effectiveBudget + 1e-6) {
          affordableDistancePx += subLen;
        } else {
          const remBudget = Math.max(0, effectiveBudget - totalApCost);
          const ratio = stepCost > 1e-6 ? Math.min(1, remBudget / stepCost) : 0;
          affordableDistancePx += subLen * ratio;
          budgetExhausted = true;
        }
      }

      totalApCost += stepCost;
      segmentCount += 1;
    }
  }

  return {
    totalDistancePx,
    totalApCost,
    baseApCost,
    slopeApDelta,
    craterApDelta,
    surfaceApDelta,
    turnApCost,
    withinApBudget: infiniteAp || totalApCost <= availAp + 0.05,
    withinTankTurnBudget: infiniteAp || totalApCost <= tankBudget + 0.05,
    affordableDistancePx: infiniteAp ? totalDistancePx : affordableDistancePx,
    segmentCount,
  };
}

// ── In-Place & Swept Vehicle Rotation Clearance ──────────────────────────────

/**
 * Verifies that rotating a vehicle's oriented bounding box from `fromFacing` to `toFacing`
 * at `(x, y)` clears all obstacles and units across EVERY intermediate angle.
 */
export function validateUnitRotationSweep(
  unit: BattleUnit,
  x: number,
  y: number,
  fromFacing: number,
  toFacing: number,
  state: Pick<BattleState, 'width' | 'height' | 'obstacles' | 'units'>,
  options: {
    ignoreUnits?: boolean;
    ignoreUnitIds?: Set<string>;
    allowTankCrush?: boolean;
  } = {},
): CollisionCheckResult {
  if (!unit.isTank) {
    return {
      valid: true,
      reason: null,
      crushableObstacleIds: [],
      targetElevation: unit.elevation,
    };
  }
  const diff = shortestAngleDelta(fromFacing, toFacing);
  const absDiff = Math.abs(diff);
  const steps = Math.max(1, Math.ceil(absDiff / BALANCE.colliders.rotationSweepStepRad));
  const crushableSet = new Set<string>();
  let lastElev = unit.elevation;

  for (let i = 1; i <= steps; i++) {
    const angle = fromFacing + diff * (i / steps);
    const check = validateUnitPlacement(unit, x, y, angle, state, {
      fromX: x,
      fromY: y,
      ignoreUnits: options.ignoreUnits,
      ignoreUnitIds: options.ignoreUnitIds,
      allowTankCrush: options.allowTankCrush ?? true,
    });
    if (!check.valid) {
      return {
        ...check,
        reason: 'blocked_rotation',
      };
    }
    for (const id of check.crushableObstacleIds) crushableSet.add(id);
    lastElev = check.targetElevation;
  }

  return {
    valid: true,
    reason: null,
    crushableObstacleIds: Array.from(crushableSet),
    targetElevation: lastElev,
  };
}

export function canUnitRotateToFacing(
  unit: BattleUnit,
  newFacing: number,
  state: Pick<BattleState, 'width' | 'height' | 'obstacles' | 'units'>,
): CollisionCheckResult {
  return validateUnitRotationSweep(unit, unit.x, unit.y, unit.facing, newFacing, state, {
    allowTankCrush: true,
  });
}

// ── Swept-Path Movement with Anti-Tunneling & Smooth Tangential Sliding ─────

function interpolateAngle(a: number, b: number, t: number): number {
  return a + shortestAngleDelta(a, b) * t;
}

function sweepSegmentDirect(
  unit: BattleUnit,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  startFacing: number,
  endFacing: number,
  state: Pick<BattleState, 'width' | 'height' | 'obstacles' | 'units'>,
  allowTankCrush: boolean,
  options: { ignoreUnits?: boolean; ignoreUnitIds?: Set<string> } = {},
): {
  x: number;
  y: number;
  completed: boolean;
  lastFail: CollisionCheckResult | null;
  crushableIds: Set<string>;
  finalElevation: number;
} {
  const dist = Math.hypot(endX - startX, endY - startY);
  const angleDelta = unit.isTank ? Math.abs(shortestAngleDelta(startFacing, endFacing)) : 0;
  const distSteps = Math.ceil(dist / BALANCE.colliders.sweepStepPx);
  const angleSteps = unit.isTank
    ? Math.ceil(angleDelta / BALANCE.colliders.rotationSweepStepRad)
    : 1;
  const steps = Math.max(1, distSteps, angleSteps);
  let curX = startX;
  let curY = startY;
  let curElev = unit.insideBuildingId || unit.platformId
    ? unit.elevation
    : getContinuousTerrainLevelAt(startX, startY, state.obstacles).level;
  const crushableIds = new Set<string>();

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const nx = startX + (endX - startX) * t;
    const ny = startY + (endY - startY) * t;
    const nFacing = interpolateAngle(startFacing, endFacing, t);

    const check = validateUnitPlacement(unit, nx, ny, nFacing, state, {
      fromX: curX,
      fromY: curY,
      fromElevation: curElev,
      ignoreUnits: options.ignoreUnits,
      ignoreUnitIds: options.ignoreUnitIds,
      allowTankCrush,
    });
    if (!check.valid) {
      return {
        x: curX,
        y: curY,
        completed: false,
        lastFail: check,
        crushableIds,
        finalElevation: curElev,
      };
    }
    for (const id of check.crushableObstacleIds) crushableIds.add(id);
    curX = nx;
    curY = ny;
    curElev = check.targetElevation;
  }

  return {
    x: curX,
    y: curY,
    completed: true,
    lastFail: null,
    crushableIds,
    finalElevation: curElev,
  };
}

export function sweepUnitMovement(
  unit: BattleUnit,
  targetX: number,
  targetY: number,
  targetFacing: number,
  state: Pick<BattleState, 'width' | 'height' | 'obstacles' | 'units'>,
  allowTankCrush = true,
): SweptMoveResult {
  const startX = unit.x;
  const startY = unit.y;
  const dx = targetX - startX;
  const dy = targetY - startY;
  const requestedDist = Math.hypot(dx, dy);

  if (requestedDist < 0.001) {
    return {
      x: startX,
      y: startY,
      movedDistance: 0,
      blocked: false,
      slid: false,
      reason: null,
      crushableObstacleIds: [],
      finalElevation: unit.elevation,
    };
  }

  // 1. Primary swept check along requested vector
  const direct = sweepSegmentDirect(
    unit,
    startX,
    startY,
    targetX,
    targetY,
    unit.facing,
    targetFacing,
    state,
    allowTankCrush,
  );

  if (direct.completed) {
    return {
      x: direct.x,
      y: direct.y,
      movedDistance: Math.hypot(direct.x - startX, direct.y - startY),
      blocked: false,
      slid: false,
      reason: null,
      crushableObstacleIds: Array.from(direct.crushableIds),
      finalElevation: direct.finalElevation,
    };
  }

  // 2. Smooth obstacle sliding: try cardinal projections and angled tangential glides
  const baseAngle = Math.atan2(dy, dx);
  const remDist = Math.max(0, requestedDist - Math.hypot(direct.x - startX, direct.y - startY));
  const slideCandidates: { tx: number; ty: number; tf: number }[] = [
    { tx: direct.x + (targetX - direct.x), ty: direct.y, tf: targetFacing },
    { tx: direct.x, ty: direct.y + (targetY - direct.y), tf: targetFacing },
  ];

  // Add ±30° and ±60° tangential slide vectors for diagonal / curved obstacles
  for (const offsetDeg of [30, -30, 55, -55]) {
    const a = baseAngle + (offsetDeg * Math.PI) / 180;
    const len = remDist * Math.cos((offsetDeg * Math.PI) / 180);
    if (len > 0.5) {
      slideCandidates.push({
        tx: direct.x + Math.cos(a) * len,
        ty: direct.y + Math.sin(a) * len,
        tf: unit.isTank ? interpolateAngle(unit.facing, a, 0.35) : a,
      });
    }
  }

  let bestX = direct.x;
  let bestY = direct.y;
  let bestElev = direct.finalElevation;
  let bestDist = Math.hypot(direct.x - startX, direct.y - startY);
  let slid = false;
  const bestCrush = new Set(direct.crushableIds);

  for (const cand of slideCandidates) {
    const seg = sweepSegmentDirect(
      unit,
      direct.x,
      direct.y,
      cand.tx,
      cand.ty,
      unit.facing,
      cand.tf,
      state,
      allowTankCrush,
    );
    const totalMoved = Math.hypot(seg.x - startX, seg.y - startY);
    if (totalMoved > bestDist + 0.35) {
      bestDist = totalMoved;
      bestX = seg.x;
      bestY = seg.y;
      bestElev = seg.finalElevation;
      slid = true;
      bestCrush.clear();
      for (const id of direct.crushableIds) bestCrush.add(id);
      for (const id of seg.crushableIds) bestCrush.add(id);
    }
  }

  return {
    x: bestX,
    y: bestY,
    movedDistance: bestDist,
    blocked: bestDist < requestedDist * 0.25,
    slid,
    reason: direct.lastFail?.reason ?? null,
    blockerId: direct.lastFail?.blockerId,
    blockerCategory: direct.lastFail?.blockerCategory,
    blockerLabel: direct.lastFail?.blockerLabel,
    crushableObstacleIds: Array.from(bestCrush),
    finalElevation: bestElev,
  };
}

// ── Nearest Valid Destination Finder ─────────────────────────────────────────

export function findNearestValidDestination(
  unit: BattleUnit,
  desiredX: number,
  desiredY: number,
  state: Pick<BattleState, 'width' | 'height' | 'obstacles' | 'units'>,
  maxSearchRadius = 220,
): NearestValidResult {
  const desiredFacing =
    Math.hypot(desiredX - unit.x, desiredY - unit.y) > 4
      ? Math.atan2(desiredY - unit.y, desiredX - unit.x)
      : unit.facing;

  const direct = validateUnitPlacement(unit, desiredX, desiredY, desiredFacing, state, {
    allowTankCrush: true,
  });
  if (direct.valid) {
    return { x: desiredX, y: desiredY, wasAdjusted: false, reason: null };
  }

  // 1. Short local backtrack near desired point (never collapses back onto unit's own origin behind a wall)
  const dx = unit.x - desiredX;
  const dy = unit.y - desiredY;
  const dist = Math.hypot(dx, dy);
  const maxBacktrackDist = Math.min(maxSearchRadius * 0.55, Math.max(0, dist - 28));
  if (maxBacktrackDist > 10 && dist > 12) {
    const steps = Math.min(14, Math.ceil(maxBacktrackDist / 12));
    for (let i = 1; i <= steps; i++) {
      const dStep = (maxBacktrackDist * i) / steps;
      const cx = desiredX + (dx / dist) * dStep;
      const cy = desiredY + (dy / dist) * dStep;
      const check = validateUnitPlacement(unit, cx, cy, desiredFacing, state, {
        allowTankCrush: true,
      });
      if (check.valid) {
        return {
          x: cx,
          y: cy,
          wasAdjusted: true,
          reason: direct.reason,
          blockerCategory: direct.blockerCategory,
          blockerLabel: direct.blockerLabel,
        };
      }
    }
  }

  // 2. Concentric ring search around desired point (finds nearest valid stand-off around buildings/units)
  for (let r = 16; r <= maxSearchRadius; r += 16) {
    const samples = Math.max(12, Math.round((Math.PI * 2 * r) / 20));
    let bestPt: { x: number; y: number; score: number } | null = null;
    for (let i = 0; i < samples; i++) {
      const a = (i / samples) * Math.PI * 2;
      const cx = desiredX + Math.cos(a) * r;
      const cy = desiredY + Math.sin(a) * r;
      const check = validateUnitPlacement(unit, cx, cy, desiredFacing, state, {
        allowTankCrush: true,
      });
      if (check.valid) {
        const distToUnit = Math.hypot(cx - unit.x, cy - unit.y);
        if (!bestPt || distToUnit < bestPt.score) {
          bestPt = { x: cx, y: cy, score: distToUnit };
        }
      }
    }
    if (bestPt) {
      return {
        x: bestPt.x,
        y: bestPt.y,
        wasAdjusted: true,
        reason: direct.reason,
        blockerCategory: direct.blockerCategory,
        blockerLabel: direct.blockerLabel,
      };
    }
  }

  return {
    x: unit.x,
    y: unit.y,
    wasAdjusted: true,
    reason: direct.reason,
    blockerCategory: direct.blockerCategory,
    blockerLabel: direct.blockerLabel,
  };
}

// ── Post-Load & Spawn Overlap Sanitizer ──────────────────────────────────────

export function resolveUnitOverlaps(state: BattleState): number {
  let fixedCount = 0;
  for (const unit of state.units) {
    if (!unit.alive) continue;
    const check = validateUnitPlacement(unit, unit.x, unit.y, unit.facing, state, {
      allowTankCrush: false,
    });
    if (!check.valid) {
      const safe = findNearestValidDestination(unit, unit.x, unit.y, state, 180);
      if (Math.hypot(safe.x - unit.x, safe.y - unit.y) > 0.5) {
        unit.x = safe.x;
        unit.y = safe.y;
        if (!unit.insideBuildingId && !unit.platformId) {
          unit.elevation = Math.round(
            getContinuousTerrainLevelAt(unit.x, unit.y, state.obstacles).level,
          );
        }
        fixedCount += 1;
      }
    }
  }
  return fixedCount;
}

// ── Unified Grid A* Tactical Pathfinder (Shared by Route Preview & AI) ───────

const DIRS_8: readonly [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

export function computeTacticalPath(
  unit: BattleUnit,
  goalX: number,
  goalY: number,
  state: Pick<BattleState, 'width' | 'height' | 'obstacles' | 'units'> &
    Partial<Pick<BattleState, 'craters' | 'cheats' | 'tankTurnMoveRemaining' | 'tankTurnMoveByUnit'>>,
  options: {
    cellSize?: number;
    maxExpansions?: number;
    ignoreUnits?: boolean;
    ignoreUnitIds?: Set<string>;
    allowTankCrush?: boolean;
  } = {},
): TacticalPathResult {
  const isLargeMap = state.width > 2000 || state.height > 2000;
  const cellSize = options.cellSize ?? (unit.isTank ? (isLargeMap ? 44 : 32) : (isLargeMap ? 36 : 26));
  const maxExpansions = options.maxExpansions ?? (isLargeMap ? 6500 : 2200);
  const allowTankCrush = options.allowTankCrush ?? true;
  const sweepOpts = { ignoreUnits: options.ignoreUnits, ignoreUnitIds: options.ignoreUnitIds };
  const infiniteAp = Boolean(
    unit.faction === 'ardenna' && state.cheats?.enabled && state.cheats?.infiniteAp,
  );
  const tankBudgetRemaining =
    unit.isTank && unit.faction === 'ardenna'
      ? (state.tankTurnMoveByUnit?.[unit.id] ?? state.tankTurnMoveRemaining ?? unit.ap)
      : undefined;

  const evalCost = (wps: ReadonlyArray<{ x: number; y: number }>) =>
    calculateMovementCost({
      unit,
      waypoints: wps,
      obstacles: state.obstacles,
      craters: state.craters,
      infiniteAp,
      tankTurnBudgetRemaining: tankBudgetRemaining,
      mapWidth: state.width,
      mapHeight: state.height,
    });

  const cols = Math.max(4, Math.ceil(state.width / cellSize));
  const rows = Math.max(4, Math.ceil(state.height / cellSize));
  const toCol = (x: number) => Math.max(0, Math.min(cols - 1, Math.floor(x / cellSize)));
  const toRow = (y: number) => Math.max(0, Math.min(rows - 1, Math.floor(y / cellSize)));
  const cellCenter = (c: number, r: number) => ({
    x: Math.min(state.width - 20, Math.max(20, (c + 0.5) * cellSize)),
    y: Math.min(state.height - 20, Math.max(20, (r + 0.5) * cellSize)),
  });

  // Check if direct goal is blocked and record exact reason
  const goalFacing = Math.atan2(goalY - unit.y, goalX - unit.x);
  const goalCheck = validateUnitPlacement(unit, goalX, goalY, goalFacing, state, {
    ignoreUnits: options.ignoreUnits,
    ignoreUnitIds: options.ignoreUnitIds,
    allowTankCrush,
  });

  let effectiveGoalX = goalX;
  let effectiveGoalY = goalY;
  let blockedReason: CollisionBlockReason | null = goalCheck.valid ? null : goalCheck.reason;
  let blockerCategory = goalCheck.blockerCategory;
  let blockerLabel = goalCheck.blockerLabel;

  if (!goalCheck.valid) {
    const nearest = findNearestValidDestination(unit, goalX, goalY, state, 200);
    effectiveGoalX = nearest.x;
    effectiveGoalY = nearest.y;
  }

  // Fast path: if already at effective goal, return immediately
  const directDist = Math.hypot(effectiveGoalX - unit.x, effectiveGoalY - unit.y);
  if (directDist <= 8) {
    const costBreakdown = evalCost([{ x: unit.x, y: unit.y }]);
    return {
      reachable: goalCheck.valid,
      waypoints: [{ x: unit.x, y: unit.y }],
      totalDistancePx: 0,
      estimatedApCost: 0,
      withinCurrentAp: true,
      withinTankTurnBudget: true,
      costBreakdown,
      blockedReason,
      blockerCategory,
      blockerLabel,
      nearestReachable: { x: unit.x, y: unit.y },
    };
  }

  const directHeading = Math.atan2(effectiveGoalY - unit.y, effectiveGoalX - unit.x);
  const directTurnOk =
    !unit.isTank ||
    validateUnitRotationSweep(unit, unit.x, unit.y, unit.facing, directHeading, state, {
      ...sweepOpts,
      allowTankCrush,
    }).valid;
  const directSweep = directTurnOk
    ? sweepSegmentDirect(
        unit,
        unit.x,
        unit.y,
        effectiveGoalX,
        effectiveGoalY,
        unit.facing,
        directHeading,
        state,
        allowTankCrush,
        sweepOpts,
      )
    : { completed: false };
  if (directSweep.completed) {
    const wps = [
      { x: unit.x, y: unit.y },
      { x: effectiveGoalX, y: effectiveGoalY },
    ];
    const costBreakdown = evalCost(wps);
    return {
      reachable: goalCheck.valid,
      waypoints: wps,
      totalDistancePx: costBreakdown.totalDistancePx,
      estimatedApCost: costBreakdown.totalApCost,
      withinCurrentAp: costBreakdown.withinApBudget,
      withinTankTurnBudget: costBreakdown.withinTankTurnBudget,
      costBreakdown,
      blockedReason,
      blockerCategory,
      blockerLabel,
      nearestReachable: { x: effectiveGoalX, y: effectiveGoalY },
    };
  }

  // Grid A* Search with cached cell validity, exact swept edge checks, and tank rotation clearance
  const startC = toCol(unit.x);
  const startR = toRow(unit.y);
  const goalC = toCol(effectiveGoalX);
  const goalR = toRow(effectiveGoalY);
  const startKey = startR * cols + startC;
  const goalKey = goalR * cols + goalC;

  const totalCells = cols * rows;
  const gScore = new Float32Array(totalCells);
  gScore.fill(Infinity);
  const cameFrom = new Int32Array(totalCells);
  cameFrom.fill(-1);
  const cellHeading = new Float32Array(totalCells);
  cellHeading.fill(unit.facing);
  const closed = new Uint8Array(totalCells);
  const cellValidCache = new Int8Array(unit.isTank ? totalCells * 8 : totalCells); // 0 = unknown, 1 = valid, -1 = invalid
  const cellElevCache = new Float32Array(totalCells);
  const cellElevKnown = new Uint8Array(totalCells);

  const dirBucket = (facing: number): number => {
    const norm = ((facing % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return Math.round((norm / (Math.PI * 2)) * 8) & 7;
  };

  const checkCellValid = (c: number, r: number, facingHint: number): boolean => {
    const key = r * cols + c;
    if (key === startKey) {
      cellElevCache[key] = getContinuousTerrainLevelAt(unit.x, unit.y, state.obstacles).level;
      cellElevKnown[key] = 1;
      return true;
    }
    const cacheIdx = unit.isTank ? key * 8 + dirBucket(facingHint) : key;
    const cached = cellValidCache[cacheIdx];
    if (cached !== 0) return cached === 1;
    const pt = cellCenter(c, r);
    const res = validateUnitPlacement(unit, pt.x, pt.y, facingHint, state, {
      ignoreUnits: options.ignoreUnits,
      ignoreUnitIds: options.ignoreUnitIds,
      allowTankCrush,
    });
    cellValidCache[cacheIdx] = res.valid ? 1 : -1;
    cellElevCache[key] = res.targetElevation;
    cellElevKnown[key] = 1;
    return res.valid;
  };

  // Min-heap for open set
  const openKeys: number[] = [startKey];
  const openF: number[] = [Math.hypot(goalC - startC, goalR - startR)];
  gScore[startKey] = 0;
  cellElevCache[startKey] = getContinuousTerrainLevelAt(unit.x, unit.y, state.obstacles).level;
  cellElevKnown[startKey] = 1;

  const pushHeap = (key: number, f: number) => {
    openKeys.push(key);
    openF.push(f);
    let idx = openKeys.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (openF[parent] <= openF[idx]) break;
      const tk = openKeys[parent];
      openKeys[parent] = openKeys[idx];
      openKeys[idx] = tk;
      const tf = openF[parent];
      openF[parent] = openF[idx];
      openF[idx] = tf;
      idx = parent;
    }
  };

  const popHeap = (): number => {
    const top = openKeys[0];
    const lastK = openKeys.pop()!;
    const lastF = openF.pop()!;
    if (openKeys.length > 0) {
      openKeys[0] = lastK;
      openF[0] = lastF;
      let idx = 0;
      const len = openKeys.length;
      while (true) {
        const l = idx * 2 + 1;
        const r = idx * 2 + 2;
        let smallest = idx;
        if (l < len && openF[l] < openF[smallest]) smallest = l;
        if (r < len && openF[r] < openF[smallest]) smallest = r;
        if (smallest === idx) break;
        const tk = openKeys[idx];
        openKeys[idx] = openKeys[smallest];
        openKeys[smallest] = tk;
        const tf = openF[idx];
        openF[idx] = openF[smallest];
        openF[smallest] = tf;
        idx = smallest;
      }
    }
    return top;
  };

  let expansions = 0;
  let reachedGoal = false;
  let closestKey = startKey;
  let closestDistSq = (goalC - startC) ** 2 + (goalR - startR) ** 2;

  while (openKeys.length > 0 && expansions < maxExpansions) {
    const curKey = popHeap();
    if (closed[curKey]) continue;
    closed[curKey] = 1;
    expansions += 1;

    const curC = curKey % cols;
    const curR = Math.floor(curKey / cols);
    const dSq = (goalC - curC) ** 2 + (goalR - curR) ** 2;
    if (dSq < closestDistSq) {
      closestDistSq = dSq;
      closestKey = curKey;
    }
    if (curKey === goalKey || dSq <= 1) {
      closestKey = curKey;
      reachedGoal = true;
      break;
    }

    const curPt = curKey === startKey ? { x: unit.x, y: unit.y } : cellCenter(curC, curR);
    const curElev = cellElevCache[curKey];
    const curHeading = cellHeading[curKey];

    for (const [dc, dr, stepCost] of DIRS_8) {
      const nc = curC + dc;
      const nr = curR + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nKey = nr * cols + nc;
      if (closed[nKey]) continue;

      const nextPt = cellCenter(nc, nr);
      const stepFacing = Math.atan2(nextPt.y - curPt.y, nextPt.x - curPt.x);
      if (!checkCellValid(nc, nr, stepFacing)) continue;

      // Prevent diagonal corner cutting across blocked orthogonal neighbors
      if (dc !== 0 && dr !== 0) {
        if (!checkCellValid(curC + dc, curR, stepFacing) || !checkCellValid(curC, curR + dr, stepFacing)) {
          continue;
        }
      }

      const nextElev = cellElevCache[nKey];
      const elevDelta = Math.abs(nextElev - curElev);
      const turnDelta = unit.isTank ? Math.abs(shortestAngleDelta(curHeading, stepFacing)) : 0;
      let edgeHeading = stepFacing;

      // Exact cliff / tank-turn / midpoint edge verification matching moveUnitStep
      if (curKey === startKey || elevDelta > 0.14) {
        // Full swept verification on starting step (tank walls) & elevation transitions (cliffs/ramps)
        const edgeSweep = sweepSegmentDirect(
          unit,
          curPt.x,
          curPt.y,
          nextPt.x,
          nextPt.y,
          curHeading,
          stepFacing,
          state,
          allowTankCrush,
          sweepOpts,
        );
        if (!edgeSweep.completed) {
          // If a tank parked parallel to a wall cannot pivot into the neighbor center yet,
          // check whether sliding cleanly along its current hull heading clears the wall first.
          if (unit.isTank && curKey === startKey) {
            const parallelSweep = sweepSegmentDirect(
              unit,
              curPt.x,
              curPt.y,
              nextPt.x,
              nextPt.y,
              curHeading,
              curHeading,
              state,
              allowTankCrush,
              sweepOpts,
            );
            if (!parallelSweep.completed) continue;
            edgeHeading = curHeading;
          } else {
            continue;
          }
        }
      } else {
        // Flat ground interior edge: check midpoint (+ intermediate OBB heading if tank turns)
        const midX = (curPt.x + nextPt.x) * 0.5;
        const midY = (curPt.y + nextPt.y) * 0.5;
        const midFacing = unit.isTank
          ? curHeading + shortestAngleDelta(curHeading, stepFacing) * 0.5
          : stepFacing;
        const midCheck = validateUnitPlacement(unit, midX, midY, midFacing, state, {
          ignoreUnits: options.ignoreUnits,
          ignoreUnitIds: options.ignoreUnitIds,
          allowTankCrush,
          fromX: curPt.x,
          fromY: curPt.y,
          fromElevation: curElev,
        });
        if (!midCheck.valid) continue;
        if (unit.isTank && turnDelta > 0.65) {
          const rotCheck = validateUnitRotationSweep(unit, curPt.x, curPt.y, curHeading, stepFacing, state, {
            ignoreUnits: options.ignoreUnits,
            ignoreUnitIds: options.ignoreUnitIds,
            allowTankCrush,
          });
          if (!rotCheck.valid) continue;
        }
      }

      const uphillPenalty =
        nextElev > curElev + 0.04
          ? BALANCE.movement.uphillApMultiplier
          : nextElev < curElev - 0.04
            ? BALANCE.movement.downhillApMultiplier
            : 1;
      const turnPenalty = unit.isTank ? 1 + turnDelta * 0.14 : 1;
      // Soft clearance preference for tanks: penalize cells hugging a wall/cliff corner
      // where the tank OBB cannot rotate 90°, keeping paths centered along roads & ramps
      // while still allowing narrow passages when they are the only valid route.
      let clearancePenalty = 1;
      if (unit.isTank && nKey !== goalKey) {
        const orthoClear = checkCellValid(nc, nr, edgeHeading + Math.PI * 0.5);
        if (!orthoClear) {
          clearancePenalty = 1.45;
        }
      }
      const tentativeG = gScore[curKey] + stepCost * uphillPenalty * turnPenalty * clearancePenalty;
      if (tentativeG < gScore[nKey]) {
        cameFrom[nKey] = curKey;
        cellHeading[nKey] = edgeHeading;
        gScore[nKey] = tentativeG;
        const h = Math.hypot(goalC - nc, goalR - nr);
        pushHeap(nKey, tentativeG + h * 1.05);
      }
    }
  }

  // Reconstruct raw path
  const rawPts: { x: number; y: number }[] = [];
  let trace = closestKey;
  while (trace !== -1 && trace !== startKey) {
    const tc = trace % cols;
    const tr = Math.floor(trace / cols);
    rawPts.push(cellCenter(tc, tr));
    trace = cameFrom[trace];
  }
  rawPts.push({ x: unit.x, y: unit.y });
  rawPts.reverse();

  if (reachedGoal && goalCheck.valid) {
    const prevPt = rawPts[rawPts.length - 2] ?? { x: unit.x, y: unit.y };
    const finalSeg = sweepSegmentDirect(
      unit,
      prevPt.x,
      prevPt.y,
      effectiveGoalX,
      effectiveGoalY,
      Math.atan2(effectiveGoalY - prevPt.y, effectiveGoalX - prevPt.x),
      Math.atan2(effectiveGoalY - prevPt.y, effectiveGoalX - prevPt.x),
      state,
      allowTankCrush,
      sweepOpts,
    );
    if (finalSeg.completed) {
      rawPts[rawPts.length - 1] = { x: effectiveGoalX, y: effectiveGoalY };
    }
  }

  // Swept string-pulling smoothing preserving tank OBB turn clearance
  const smoothed: { x: number; y: number }[] = [rawPts[0]];
  let anchorIdx = 0;
  let anchorHeading = unit.facing;
  while (anchorIdx < rawPts.length - 1) {
    let furthest = anchorIdx + 1;
    const maxLookahead = Math.min(rawPts.length - 1, anchorIdx + 6);
    for (let j = maxLookahead; j > anchorIdx + 1; j--) {
      const a = rawPts[anchorIdx];
      const b = rawPts[j];
      const segHeading = Math.atan2(b.y - a.y, b.x - a.x);
      const seg = sweepSegmentDirect(
        unit,
        a.x,
        a.y,
        b.x,
        b.y,
        anchorHeading,
        segHeading,
        state,
        allowTankCrush,
        sweepOpts,
      );
      if (seg.completed) {
        // For tanks, ensure string-pulling doesn't cut directly into a tight wall/cliff corner
        // where rotating toward the subsequent waypoint would fail.
        if (unit.isTank && j < rawPts.length - 1) {
          const nextAfter = rawPts[j + 1];
          const nextSegHeading = Math.atan2(nextAfter.y - b.y, nextAfter.x - b.x);
          const nextTurnDelta = Math.abs(shortestAngleDelta(segHeading, nextSegHeading));
          if (nextTurnDelta > 0.35) {
            const turnClear = validateUnitRotationSweep(unit, b.x, b.y, segHeading, nextSegHeading, state, {
              ignoreUnits: options.ignoreUnits,
              ignoreUnitIds: options.ignoreUnitIds,
              allowTankCrush,
            });
            if (!turnClear.valid) continue;
          }
        }
        furthest = j;
        break;
      }
    }
    const prevAnchor = rawPts[anchorIdx];
    const nextAnchor = rawPts[furthest];
    if (Math.hypot(nextAnchor.x - prevAnchor.x, nextAnchor.y - prevAnchor.y) > 1e-3) {
      anchorHeading = Math.atan2(nextAnchor.y - prevAnchor.y, nextAnchor.x - prevAnchor.x);
    }
    smoothed.push(nextAnchor);
    anchorIdx = furthest;
  }

  const costBreakdown = evalCost(smoothed);
  const finalReachable = reachedGoal && goalCheck.valid;
  if (!finalReachable && !blockedReason) {
    blockedReason = 'blocked_obstacle';
  }

  return {
    reachable: finalReachable,
    waypoints: smoothed,
    totalDistancePx: costBreakdown.totalDistancePx,
    estimatedApCost: costBreakdown.totalApCost,
    withinCurrentAp: costBreakdown.withinApBudget,
    withinTankTurnBudget: costBreakdown.withinTankTurnBudget,
    costBreakdown,
    blockedReason,
    blockerCategory,
    blockerLabel,
    nearestReachable: smoothed[smoothed.length - 1] ?? { x: unit.x, y: unit.y },
  };
}

// ── Debug Collider Primitives for Optional 3D Debug Visualization ────────────

export function getDebugCollisionPrimitives(
  state: Pick<BattleState, 'obstacles' | 'units'>,
): DebugColliderPrimitive[] {
  const out: DebugColliderPrimitive[] = [];

  for (const obs of state.obstacles) {
    if (obs.destroyed) continue;
    const category = getObstacleColliderCategory(obs);
    out.push({
      id: obs.id,
      kind: 'aabb',
      category,
      x: obs.x + obs.w * 0.5,
      y: obs.y + obs.h * 0.5,
      w: obs.w,
      h: obs.h,
      angle: 0,
      elevation: obs.elevationLevel ?? 0,
      passable: !obs.blocksMovement && obs.kind !== 'chasm',
      label: obs.label ?? obs.id,
    });
  }

  for (const unit of state.units) {
    if (!unit.alive) continue;
    const fp = getUnitFootprint(unit);
    out.push({
      id: unit.id,
      kind: fp.shape === 'obb' ? 'obb' : 'circle',
      category: fp.category,
      x: unit.x,
      y: unit.y,
      w: fp.halfLength * 2,
      h: fp.halfWidth * 2,
      angle: unit.facing,
      elevation: unit.elevation,
      passable: false,
      label: unit.name,
    });
  }

  return out;
}
