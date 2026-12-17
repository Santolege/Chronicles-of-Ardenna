import { pathToFileURL } from 'node:url';
import { computeTacticalPath, findNearestValidDestination, validateUnitPlacement } from './collisions';
import { MISSIONS, SCHWARZWALD_MISSION_INDEX, SCHWARZWALD_TANK_MISSION, WEAPONS } from './data';
import {
  canUnitCaptureCamp,
  captureCamp,
  computeCombatPreview,
  createBattleState,
  createInitialCampaignState,
  executeAttack,
  executeEnemyActionStep,
  getUnitCpCost,
  levelUpCharacter,
  moveUnitStep,
  purchaseOrEquipWeapon,
  returnToCommandMode,
  selectUnitForAction,
  setCampaignDifficulty,
  startEnemyPhase,
  upgradeBaseFacility,
  useInventoryItem,
} from './engine';
import type {
  BattleState,
  BattleUnit,
  CampaignState,
  DifficultyId,
  MissionConfig,
  UnitClass,
} from './types';

function distPts(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type PlayerProfileId = 'minimal' | 'average' | 'experienced' | 'maxed' | 'no_side_ops';

export type StuckClassification = 'real_stuck' | 'nav_error' | 'bot_decision' | 'valid_stop';

export interface StuckDiagnosticEvent {
  missionId: string;
  seed: number;
  turn: number;
  unitId: string;
  unitIsTank: boolean;
  startPos: { x: number; y: number };
  goalPos: { x: number; y: number };
  waypointsCount: number;
  pathReachable: boolean;
  pathBlockedReason: string | null;
  distanceMoved: number;
  apRemaining: number;
  tankTurnBudgetRemaining: number | null;
  lastBlockReason: string | null;
  retries: number;
  classification: StuckClassification;
}

export interface MissionSimulationStats {
  missionId: string;
  missionIndex: number;
  title: string;
  isTankOnly: boolean;
  difficulty: DifficultyId;
  profile: PlayerProfileId;
  runs: number;
  squadAvgRank: number;
  wins: number;
  losses: number;
  incomplete: number;
  winRatePct: number;
  avgTurns: number;
  minTurns: number;
  maxTurns: number;
  avgSurvivors: number;
  avgPlayerUnitsTotal: number;
  avgEnemyDefeatedPct: number;
  stuckCount: number;
  stuckBreakdown: Record<StuckClassification, number>;
  stuckReasonCounts: Record<string, number>;
  stuckSamples: StuckDiagnosticEvent[];
  errorCount: number;
  totalCpSpent: number;
  avgCpPerTurn: number;
  totalApSpent: number;
  victoryByBaseCapture: number;
  victoryByBossOrElim: number;
  classKills: Record<UnitClass, number>;
  classDamage: Record<UnitClass, number>;
}

export interface FullSimulationReport {
  runsPerMission: number;
  difficulty: DifficultyId;
  profile: PlayerProfileId;
  seedOffset: number;
  totalBattles: number;
  totalErrors: number;
  totalIncomplete: number;
  totalStuck: number;
  stuckBreakdown: Record<StuckClassification, number>;
  durationMs: number;
  missions: MissionSimulationStats[];
}

export interface SimulationOptions {
  difficulty?: DifficultyId;
  profile?: PlayerProfileId;
  seedOffset?: number;
  maxStuckSamplesPerMission?: number;
}

/**
 * Builds an honest, cheat-free campaign progression matching natural player advancement
 * up to chapter `missionIndex` under a chosen progression profile.
 */
export function buildRealisticCampaignForMission(
  missionIndex: number,
  profile: PlayerProfileId = 'average',
  difficulty: DifficultyId = 'normal',
): CampaignState {
  let camp = setCampaignDifficulty(createInitialCampaignState(), difficulty);
  const effectiveChaptersCleared =
    missionIndex === SCHWARZWALD_MISSION_INDEX
      ? 3
      : Math.max(0, Math.min(MISSIONS.length - 1, missionIndex));

  if (effectiveChaptersCleared <= 0 && profile !== 'maxed') {
    return camp;
  }

  const rewardScale =
    profile === 'minimal'
      ? 0.65
      : profile === 'no_side_ops'
        ? 0.85
        : profile === 'average'
          ? 1.12
          : profile === 'experienced'
            ? 1.35
            : 2.2;

  let totalExp = 0;
  let totalDct = 0;
  let totalAet = 0;
  for (let i = 0; i < effectiveChaptersCleared; i++) {
    const m = MISSIONS[i];
    totalExp += Math.round(m.rewardExp * rewardScale);
    totalDct += Math.round(m.rewardDct * rewardScale);
    totalAet += Math.round(m.rewardAet * rewardScale);
  }
  if (profile === 'maxed') {
    totalExp += 9000;
    totalDct += 9000;
    totalAet += 1200;
  }

  camp = {
    ...camp,
    base: {
      ...camp.base,
      exp: camp.base.exp + totalExp,
      dct: camp.base.dct + totalDct,
      aet: camp.base.aet + totalAet,
      activePolicy:
        profile === 'experienced' || profile === 'maxed'
          ? effectiveChaptersCleared >= 4
            ? 'munitions'
            : 'rations'
          : 'rations',
    },
  };

  // Upgrade Armory & HQ facilities naturally according to player profile
  if (profile === 'maxed') {
    for (const fac of ['armory', 'intel', 'training', 'refinery'] as const) {
      for (let k = 0; k < 2; k++) {
        const up = upgradeBaseFacility(camp, fac);
        if (up.ok) camp = up.campaign;
      }
    }
  } else if (profile === 'minimal') {
    if (effectiveChaptersCleared >= 5) {
      const up1 = upgradeBaseFacility(camp, 'armory');
      if (up1.ok) camp = up1.campaign;
    }
  } else if (profile === 'no_side_ops') {
    if (effectiveChaptersCleared >= 3) {
      const up1 = upgradeBaseFacility(camp, 'armory');
      if (up1.ok) camp = up1.campaign;
    }
    if (effectiveChaptersCleared >= 7) {
      const upIntel = upgradeBaseFacility(camp, 'intel');
      if (upIntel.ok) camp = upIntel.campaign;
      const up2 = upgradeBaseFacility(camp, 'armory');
      if (up2.ok) camp = up2.campaign;
    }
  } else {
    // average & experienced
    if (effectiveChaptersCleared >= 2) {
      const up1 = upgradeBaseFacility(camp, 'armory');
      if (up1.ok) camp = up1.campaign;
      const upIntel = upgradeBaseFacility(camp, 'intel');
      if (upIntel.ok) camp = upIntel.campaign;
    }
    if (effectiveChaptersCleared >= 5) {
      const up2 = upgradeBaseFacility(camp, 'armory');
      if (up2.ok) camp = up2.campaign;
      const upTr = upgradeBaseFacility(camp, 'training');
      if (upTr.ok) camp = upTr.campaign;
    }
    if (effectiveChaptersCleared >= 8) {
      const up3 = upgradeBaseFacility(camp, 'refinery');
      if (up3.ok) camp = up3.campaign;
      if (profile === 'experienced') {
        const upIntel2 = upgradeBaseFacility(camp, 'intel');
        if (upIntel2.ok) camp = upIntel2.campaign;
      }
    }
  }

  // Promote squad evenly up to natural rank cap for this profile & chapter
  const rankSlope =
    profile === 'minimal'
      ? 0.45
      : profile === 'no_side_ops'
        ? 0.72
        : profile === 'average'
          ? 0.9
          : profile === 'experienced'
            ? 1.15
            : 1.5;
  const maxRankCap =
    profile === 'minimal'
      ? 6
      : profile === 'no_side_ops'
        ? 9
        : profile === 'average'
          ? 11
          : profile === 'experienced'
            ? 14
            : 17;
  const targetRank =
    profile === 'maxed'
      ? Math.min(maxRankCap, Math.max(6, 4 + Math.floor(effectiveChaptersCleared * rankSlope)))
      : Math.min(maxRankCap, 1 + Math.floor(effectiveChaptersCleared * rankSlope));

  for (let r = 2; r <= targetRank; r++) {
    for (const member of camp.roster) {
      if (member.level < r) {
        const res = levelUpCharacter(camp, member.id);
        if (res.ok) camp = res.campaign;
      }
    }
  }

  // Equip highest unlocked weapon tier affordable for each squad member
  const armoryLvl = camp.base.facilities.armory;
  for (const member of camp.roster) {
    const bestWeapon = WEAPONS.filter(
      (w) => w.unitClass === member.unitClass && w.requiredArmoryLevel <= armoryLvl,
    ).sort((a, b) => b.tier - a.tier)[0];
    if (bestWeapon && bestWeapon.id !== member.equippedWeaponId) {
      const res = purchaseOrEquipWeapon(camp, member.id, bestWeapon.id);
      if (res.ok) camp = res.campaign;
    }
  }

  return camp;
}

function chooseBestTarget(
  state: BattleState,
  unit: BattleUnit,
): { target: BattleUnit; mode: 'primary' | 'secondary'; score: number } | null {
  const enemies = state.units.filter((u) => u.faction === 'imperial' && u.alive);
  if (enemies.length === 0) return null;

  // Engineer repair priority when allied tank is badly damaged and nearby
  if (unit.unitClass === 'engineer' && unit.secondaryAmmo > 0) {
    const hurtTank = state.units
      .filter((u) => u.faction === 'ardenna' && u.alive && u.isTank && u.hp < u.maxHp * 0.62)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurtTank) {
      const repairPreview = computeCombatPreview(unit, hurtTank, 'secondary', state);
      if (repairPreview.inRange && repairPreview.hasLos) {
        return { target: hurtTank, mode: 'secondary', score: 240 };
      }
    }
  }

  let best: { target: BattleUnit; mode: 'primary' | 'secondary'; score: number } | null = null;
  const modes: ('primary' | 'secondary')[] =
    unit.secondaryAmmo > 0 && unit.unitClass !== 'engineer' ? ['primary', 'secondary'] : ['primary'];

  for (const mode of modes) {
    for (const enemy of enemies) {
      const preview = computeCombatPreview(unit, enemy, mode, state);
      if (!preview.inRange || !preview.hasLos) continue;
      const expectedEffDmg = preview.expectedDamage * (preview.hitChance / 100);
      if (expectedEffDmg < 4) continue;
      let score = expectedEffDmg;
      if (preview.expectedDamage >= enemy.hp && preview.hitChance >= 55) score += 95;
      if (enemy.isBoss) score += state.victoryType === 'defeat_boss' ? 110 : 45;
      if (preview.isCriticalWeakpoint) score += 55;
      if (preview.hasHighGround) score += 20;
      if (unit.unitClass === 'lancer' && enemy.isTank) score += 50;
      if (enemy.isTank && !unit.isTank && unit.unitClass !== 'lancer' && mode === 'primary') {
        score *= 0.45;
      }
      if (!best || score > best.score) {
        best = { target: enemy, mode, score };
      }
    }
  }
  return best;
}

interface FailedGoalMemory {
  x: number;
  y: number;
  turn: number;
  fromX: number;
  fromY: number;
}

function isGoalRecentlyFailed(
  unit: BattleUnit,
  goal: { x: number; y: number },
  turn: number,
  failedGoalsByUnit: Map<string, FailedGoalMemory[]>,
): boolean {
  const entries = failedGoalsByUnit.get(unit.id);
  if (!entries || entries.length === 0) return false;
  return entries.some(
    (e) =>
      turn - e.turn <= 3 &&
      distPts(e, goal) < 120 &&
      Math.hypot(unit.x - e.fromX, unit.y - e.fromY) < 90,
  );
}

function resolveReachableGoal(
  state: BattleState,
  unit: BattleUnit,
  rawGoal: { x: number; y: number },
  isCamp: boolean,
): { x: number; y: number; path: ReturnType<typeof computeTacticalPath> } | null {
  let targetPt = { x: rawGoal.x, y: rawGoal.y };
  const directCheck = validateUnitPlacement(unit, targetPt.x, targetPt.y, unit.facing, state, {
    allowTankCrush: unit.isTank,
    ignoreUnits: true,
  });
  if (!directCheck.valid) {
    const searchRadius = isCamp ? 90 : unit.isTank ? 360 : 180;
    const nearest = findNearestValidDestination(unit, targetPt.x, targetPt.y, state, searchRadius);
    if (nearest) {
      targetPt = nearest;
    } else if (!isCamp) {
      return null;
    }
  }
  const goalDist = distPts(unit, targetPt);
  const adaptiveCell = unit.isTank ? 44 : 38;
  const path = computeTacticalPath(unit, targetPt.x, targetPt.y, state, {
    maxExpansions: 3600,
    cellSize: adaptiveCell,
    allowTankCrush: unit.isTank,
  });
  if (path.reachable && path.waypoints.length > 1) {
    return { x: targetPt.x, y: targetPt.y, path };
  }
  // If goal is very far across a complex map, try validated staging waypoints along the corridor
  if (goalDist > 750) {
    for (const frac of [0.5, 0.35, 0.65]) {
      const midX = unit.x + (targetPt.x - unit.x) * frac;
      const midY = unit.y + (targetPt.y - unit.y) * frac;
      const midValid = findNearestValidDestination(unit, midX, midY, state, 260);
      if (midValid && distPts(unit, midValid) > 120) {
        const midPath = computeTacticalPath(unit, midValid.x, midValid.y, state, {
          maxExpansions: 2400,
          cellSize: adaptiveCell,
          allowTankCrush: unit.isTank,
        });
        if (midPath.reachable && midPath.waypoints.length > 1) {
          return { x: midValid.x, y: midValid.y, path: midPath };
        }
      }
    }
  }
  // If enemy sits inside an infantry-only alley or tight pocket, sample approach positions
  // around the goal at weapon-range distance along the 3 closest street vectors
  if (!isCamp && unit.isTank) {
    const approachRadius = Math.min(250, Math.max(130, unit.range * 0.45));
    const baseAngle = Math.atan2(unit.y - rawGoal.y, unit.x - rawGoal.x);
    const angles = [baseAngle, baseAngle + Math.PI * 0.5, baseAngle - Math.PI * 0.5];
    for (const ang of angles) {
      const cx = Math.max(60, Math.min(state.width - 60, rawGoal.x + Math.cos(ang) * approachRadius));
      const cy = Math.max(60, Math.min(state.height - 60, rawGoal.y + Math.sin(ang) * approachRadius));
      const valid = findNearestValidDestination(unit, cx, cy, state, 140);
      if (!valid) continue;
      const altPath = computeTacticalPath(unit, valid.x, valid.y, state, {
        maxExpansions: 2200,
        cellSize: 46,
        allowTankCrush: true,
      });
      if (altPath.reachable && altPath.waypoints.length > 1) {
        return { x: valid.x, y: valid.y, path: altPath };
      }
    }
  }
  return null;
}

function chooseMovementGoal(
  state: BattleState,
  unit: BattleUnit,
  failedGoalsByUnit: Map<string, FailedGoalMemory[]>,
): { x: number; y: number; isCamp: boolean; path: ReturnType<typeof computeTacticalPath> } | null {
  const enemyCamp = state.camps.find((c) => c.owner === 'imperial');
  const aliveEnemies = state.units.filter((u) => u.faction === 'imperial' && u.alive);
  const boss = aliveEnemies.find((e) => e.isBoss);
  const candidates: Array<{ x: number; y: number; isCamp: boolean }> = [];

  // Engineer moves toward damaged allied tank
  if (unit.unitClass === 'engineer' && unit.secondaryAmmo > 0) {
    const hurtTank = state.units.find(
      (u) => u.faction === 'ardenna' && u.alive && u.isTank && u.hp < u.maxHp * 0.6,
    );
    if (hurtTank && distPts(unit, hurtTank) > 120) {
      candidates.push({ x: hurtTank.x, y: hurtTank.y, isCamp: false });
    }
  }

  // Victory by capture_camp: scouts, shocktroopers, and late-turn / surviving units push enemy base aggressively
  if (state.victoryType === 'capture_camp' && enemyCamp) {
    const aliveAllies = state.units.filter((u) => u.faction === 'ardenna' && u.alive);
    const enemiesNearCamp = aliveEnemies.filter((e) => distPts(e, enemyCamp) <= 135);
    const latePush = state.turn >= 8 || aliveAllies.length <= 2 || aliveEnemies.length <= 3;
    if (
      (!unit.isTank &&
        (unit.unitClass === 'scout' ||
          unit.unitClass === 'commander' ||
          latePush) &&
        (enemiesNearCamp.length === 0 || unit.unitClass === 'scout' || latePush)) ||
      (unit.isTank && (enemiesNearCamp.length === 0 || aliveAllies.length <= 2 || state.turn >= 10))
    ) {
      candidates.push({ x: enemyCamp.x, y: enemyCamp.y, isCamp: true });
    }
  }

  // Boss-kill missions: tanks & lancers push toward boss once escorts thin or if tank-only escort
  if (state.victoryType === 'defeat_boss' && boss) {
    if (
      (!state.isTankOnly && (unit.isTank || unit.unitClass === 'lancer')) ||
      aliveEnemies.length <= 3
    ) {
      candidates.push({ x: boss.x, y: boss.y, isCamp: false });
    }
  }

  // Ranked enemy targets
  if (aliveEnemies.length > 0) {
    const scored = aliveEnemies
      .map((e) => {
        const dist = distPts(unit, e);
        let priority = -dist;
        if (unit.unitClass === 'lancer' && e.isTank) priority += 220;
        if (unit.isTank && e.isTank) priority += 120;
        if (e.hp < e.maxHp * 0.45) priority += 110;
        if (e.isBoss) priority += state.isTankOnly && aliveEnemies.length > 3 ? 60 : 90;
        return { enemy: e, priority };
      })
      .sort((a, b) => b.priority - a.priority);
    for (const s of scored) {
      candidates.push({ x: s.enemy.x, y: s.enemy.y, isCamp: false });
    }
  }

  if (enemyCamp) {
    candidates.push({ x: enemyCamp.x, y: enemyCamp.y, isCamp: true });
  }

  let tested = 0;
  for (const cand of candidates) {
    if (tested >= 4) break;
    if (isGoalRecentlyFailed(unit, cand, state.turn, failedGoalsByUnit)) continue;
    tested++;
    const resolved = resolveReachableGoal(state, unit, cand, cand.isCamp);
    if (resolved && !isGoalRecentlyFailed(unit, resolved, state.turn, failedGoalsByUnit)) {
      return { x: resolved.x, y: resolved.y, isCamp: cand.isCamp, path: resolved.path };
    }
  }
  return null;
}

function classifyStuckEvent(params: {
  unit: BattleUnit;
  tankTurnBudgetRemaining: number | null;
  pathReachable: boolean;
  pathBlockedReason: string | null;
  lastBlockReason: string | null;
  waypointsCount: number;
}): StuckClassification {
  const { unit, tankTurnBudgetRemaining, pathReachable, pathBlockedReason, lastBlockReason, waypointsCount } = params;
  if (unit.isTank && tankTurnBudgetRemaining !== null && tankTurnBudgetRemaining <= 2) {
    return 'valid_stop';
  }
  if (!pathReachable && (pathBlockedReason === 'blocked_unit' || lastBlockReason === 'blocked_unit')) {
    return 'bot_decision';
  }
  if (!pathReachable || waypointsCount <= 1) {
    return 'nav_error';
  }
  return 'real_stuck';
}

function advanceUnitAlongGoal(
  initialState: BattleState,
  unitId: string,
  goal: { x: number; y: number },
  stopDistance: number,
  maxSteps: number,
  isCampGoal = false,
  seed = 0,
  precomputedPath?: ReturnType<typeof computeTacticalPath>,
): { state: BattleState; apSpent: number; stuck: boolean; diagnostic: StuckDiagnosticEvent | null } {
  let state = initialState;
  const startUnit = state.units.find((u) => u.id === unitId);
  if (!startUnit || !startUnit.alive) {
    return { state, apSpent: 0, stuck: false, diagnostic: null };
  }

  const startAp = startUnit.ap;
  const startTankBudget =
    startUnit.isTank && startUnit.faction === 'ardenna'
      ? (state.tankTurnMoveByUnit?.[startUnit.id] ?? state.tankTurnMoveRemaining ?? startUnit.ap)
      : null;

  const pathResult =
    precomputedPath ??
    computeTacticalPath(startUnit, goal.x, goal.y, state, {
      maxExpansions: 3600,
      cellSize: startUnit.isTank ? 40 : 34,
      allowTankCrush: startUnit.isTank,
    });
  let waypoints =
    pathResult.waypoints.length > 1 ? pathResult.waypoints.slice(1) : [{ x: goal.x, y: goal.y }];
  let wpIdx = 0;
  let consecutiveNoMove = 0;
  let totalMoved = 0;
  let retries = 0;
  let replans = 0;

  for (let step = 0; step < maxSteps; step++) {
    const cur = state.units.find((u) => u.id === unitId && u.alive);
    if (!cur || cur.ap <= 6 || state.outcome !== 'ongoing') break;

    if (distPts(cur, goal) <= stopDistance) {
      if (isCampGoal || chooseBestTarget(state, cur) !== null) break;
    }
    if (canUnitCaptureCamp(state, unitId)) break;

    while (wpIdx < waypoints.length - 1 && distPts(cur, waypoints[wpIdx]) < 18) {
      wpIdx++;
    }
    const targetPt = waypoints[wpIdx] ?? goal;
    const dx = targetPt.x - cur.x;
    const dy = targetPt.y - cur.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      wpIdx++;
      if (wpIdx >= waypoints.length) break;
      continue;
    }

    const beforeX = cur.x;
    const beforeY = cur.y;
    const res = moveUnitStep(state, unitId, dx / dist, dy / dist, 0.14, false);
    state = res.state;
    const after = state.units.find((u) => u.id === unitId);
    if (!after || !after.alive) break;
    const moved = Math.hypot(after.x - beforeX, after.y - beforeY);
    totalMoved += moved;
    if (moved < 0.75) {
      consecutiveNoMove++;
      if (consecutiveNoMove >= 2) {
        retries++;
        const perpCandidates: Array<[number, number]> = [
          [-dy / dist, dx / dist],
          [dy / dist, -dx / dist],
        ];
        if (after.isTank) {
          const cf = Math.cos(after.facing);
          const sf = Math.sin(after.facing);
          // True reverse gear & forward hull-aligned 3-point turn pullout from tight corners/cliffs
          perpCandidates.unshift(
            [-cf, -sf],
            [cf, sf],
            [-Math.cos(after.facing + 0.35), -Math.sin(after.facing + 0.35)],
            [-Math.cos(after.facing - 0.35), -Math.sin(after.facing - 0.35)],
            [Math.cos(after.facing + 0.45), Math.sin(after.facing + 0.45)],
            [Math.cos(after.facing - 0.45), Math.sin(after.facing - 0.45)],
          );
        }
        let escaped = false;
        for (const [ex, ey] of perpCandidates) {
          const dodge = moveUnitStep(state, unitId, ex, ey, 0.14, false);
          const afterDodge = dodge.state.units.find((u) => u.id === unitId);
          const d1 = afterDodge ? Math.hypot(afterDodge.x - after.x, afterDodge.y - after.y) : 0;
          if (afterDodge && d1 >= 0.75) {
            state = dodge.state;
            totalMoved += d1;
            // For tanks performing a 3-point turn pullout, complete 2 additional pullout ticks
            // to gain full OBB rotational clearance before turning back toward the goal
            if (afterDodge.isTank) {
              for (let pull = 0; pull < 2; pull++) {
                const uPull = state.units.find((u) => u.id === unitId && u.alive);
                if (!uPull || uPull.ap <= 10) break;
                const d2Res = moveUnitStep(state, unitId, ex, ey, 0.14, false);
                if (d2Res.movedDistance < 0.75) break;
                state = d2Res.state;
                totalMoved += d2Res.movedDistance;
              }
            }
            // Replan cleanly from the newly cleared position
            if (replans < 2) {
              const uFree = state.units.find((u) => u.id === unitId && u.alive);
              if (uFree) {
                const fresh = computeTacticalPath(uFree, goal.x, goal.y, state, {
                  maxExpansions: 2800,
                  cellSize: uFree.isTank ? 40 : 34,
                  allowTankCrush: uFree.isTank,
                });
                if (fresh.waypoints.length > 1) {
                  waypoints = fresh.waypoints.slice(1);
                  wpIdx = 0;
                  replans++;
                }
              }
            }
            consecutiveNoMove = 0;
            escaped = true;
            break;
          }
        }
        if (!escaped) break;
      }
    } else {
      consecutiveNoMove = 0;
    }
  }

  const endUnit = state.units.find((u) => u.id === unitId);
  const apSpent = Math.max(0, startAp - (endUnit?.ap ?? 0));
  const stuck = totalMoved < 2 && distPts(startUnit, goal) > stopDistance + 24 && startAp > 25;
  const diagnostic: StuckDiagnosticEvent | null = stuck
    ? {
        missionId: state.missionId,
        seed,
        turn: state.turn,
        unitId: startUnit.id,
        unitIsTank: startUnit.isTank,
        startPos: { x: Math.round(startUnit.x), y: Math.round(startUnit.y) },
        goalPos: { x: Math.round(goal.x), y: Math.round(goal.y) },
        waypointsCount: pathResult.waypoints.length,
        pathReachable: pathResult.reachable,
        pathBlockedReason: pathResult.blockedReason,
        distanceMoved: Math.round(totalMoved * 100) / 100,
        apRemaining: Math.round((endUnit?.ap ?? 0) * 10) / 10,
        tankTurnBudgetRemaining: startTankBudget !== null ? Math.round(startTankBudget * 10) / 10 : null,
        lastBlockReason: state.lastMoveBlockReason ?? null,
        retries,
        classification: classifyStuckEvent({
          unit: startUnit,
          tankTurnBudgetRemaining: startTankBudget,
          pathReachable: pathResult.reachable,
          pathBlockedReason: pathResult.blockedReason,
          lastBlockReason: state.lastMoveBlockReason ?? null,
          waypointsCount: pathResult.waypoints.length,
        }),
      }
    : null;

  return { state, apSpent, stuck, diagnostic };
}

function runPlayerTurn(
  initialState: BattleState,
  campaign: CampaignState,
  rng: () => number,
  seed: number,
  failedGoalsByUnit: Map<string, FailedGoalMemory[]>,
  counters: {
    stuckCount: number;
    stuckBreakdown: Record<StuckClassification, number>;
    stuckReasonCounts: Record<string, number>;
    stuckSamples: StuckDiagnosticEvent[];
    maxStuckSamples: number;
    cpSpent: number;
    apSpent: number;
    classKills: Record<UnitClass, number>;
    classDamage: Record<UnitClass, number>;
  },
): BattleState {
  let state = initialState;
  const maxActivations = 12;

  for (let act = 0; act < maxActivations; act++) {
    if (state.outcome !== 'ongoing' || state.phase !== 'player_command') break;

    const candidates = state.units.filter(
      (u) => u.faction === 'ardenna' && u.alive && state.cp >= getUnitCpCost(u, state.isTankOnly),
    );
    if (candidates.length === 0) break;

    const scored = candidates
      .map((u) => {
        let score = 100 - u.actedCountThisTurn * 48;
        if (canUnitCaptureCamp(state, u.id)) score += 260;
        const shot = chooseBestTarget(state, u);
        if (shot) score += 70 + Math.min(120, shot.score * 0.4);
        if (u.isTank) {
          const tankRem = state.tankTurnMoveByUnit?.[u.id] ?? state.tankTurnMoveRemaining;
          if (tankRem < 15 && !shot) score -= 90;
          else score += 35;
        }
        if (u.hp < u.maxHp * 0.4 && u.inventory.medkit > 0) score += 45;
        // O(1) penalty for units that recently failed pathing from this spot with no shot available
        const recentFails = (failedGoalsByUnit.get(u.id) ?? []).filter(
          (e) => state.turn - e.turn <= 2 && Math.hypot(u.x - e.fromX, u.y - e.fromY) < 60,
        ).length;
        if (!shot && !canUnitCaptureCamp(state, u.id) && recentFails > 0) {
          score -= 85 * recentFails;
        }
        return { unit: u, score };
      })
      .sort((a, b) => b.score - a.score);

    const chosen = scored[0];
    if (!chosen || chosen.score < -30) break;

    const cpBefore = state.cp;
    state = selectUnitForAction(state, chosen.unit.id, campaign);
    if (state.phase !== 'player_action' || state.selectedUnitId !== chosen.unit.id) break;
    counters.cpSpent += Math.max(0, cpBefore - state.cp);

    let active = state.units.find((u) => u.id === chosen.unit.id && u.alive);
    if (!active) {
      state = returnToCommandMode(state);
      continue;
    }

    // 1) Self-heal if badly wounded or bleeding
    if (
      active.inventory.medkit > 0 &&
      active.ap >= 15 &&
      (active.hp < active.maxHp * 0.55 || active.bleeding)
    ) {
      const healRes = useInventoryItem(state, active.id, 'medkit');
      if (healRes.ok) {
        state = healRes.state;
        counters.apSpent += 15;
      }
    }

    active = state.units.find((u) => u.id === chosen.unit.id && u.alive);
    if (!active || state.outcome !== 'ongoing') {
      state = returnToCommandMode(state);
      continue;
    }

    // 2) Move toward goal unless already holding a high-value shot or camp capture or tank turn budget spent
    const preShot = chooseBestTarget(state, active);
    const activeTankRem = active.isTank
      ? (state.tankTurnMoveByUnit?.[active.id] ?? state.tankTurnMoveRemaining ?? active.ap)
      : active.ap;
    const shouldMove =
      activeTankRem >= 8 &&
      !canUnitCaptureCamp(state, active.id) &&
      (!preShot ||
        preShot.score < 80 ||
        (state.victoryType === 'capture_camp' &&
          (active.unitClass === 'scout' || (state.turn >= 7 && preShot.score < 185))));

    if (shouldMove) {
      const goal = chooseMovementGoal(state, active, failedGoalsByUnit);
      if (goal) {
        const isCampGoal = goal.isCamp;
        const desiredStop = isCampGoal
          ? 22
          : active.characterId === 'edelweiss' && state.isTankOnly
            ? Math.max(255, active.range * 0.78)
            : Math.max(95, active.range * 0.68);
        const startX = active.x;
        const startY = active.y;
        const moveRes = advanceUnitAlongGoal(state, active.id, goal, desiredStop, 26, isCampGoal, seed, goal.path);
        state = moveRes.state;
        counters.apSpent += moveRes.apSpent;
        if (moveRes.stuck) {
          const list = failedGoalsByUnit.get(active.id) ?? [];
          list.push({ x: goal.x, y: goal.y, turn: state.turn, fromX: startX, fromY: startY });
          failedGoalsByUnit.set(active.id, list);
          counters.stuckCount += 1;
          if (moveRes.diagnostic) {
            counters.stuckBreakdown[moveRes.diagnostic.classification] += 1;
            const reasonKey =
              moveRes.diagnostic.lastBlockReason ??
              moveRes.diagnostic.pathBlockedReason ??
              'unknown';
            counters.stuckReasonCounts[reasonKey] =
              (counters.stuckReasonCounts[reasonKey] ?? 0) + 1;
            if (counters.stuckSamples.length < counters.maxStuckSamples) {
              counters.stuckSamples.push(moveRes.diagnostic);
            }
          }
        }
      }
    }

    active = state.units.find((u) => u.id === chosen.unit.id && u.alive);
    if (!active || state.outcome !== 'ongoing') {
      state = returnToCommandMode(state);
      continue;
    }

    // 3) Capture camp if in range
    if (canUnitCaptureCamp(state, active.id)) {
      state = captureCamp(state, active.id);
      if (state.outcome !== 'ongoing') break;
    }

    // 4) Fire at best available target
    active = state.units.find((u) => u.id === chosen.unit.id && u.alive);
    if (active && !active.hasFiredThisAction && state.outcome === 'ongoing') {
      const bestShot = chooseBestTarget(state, active);
      if (bestShot) {
        const atk = executeAttack(state, active.id, bestShot.target.id, bestShot.mode, rng);
        state = atk.state;
        if (atk.damageDealt > 0 && bestShot.target.faction === 'imperial') {
          counters.classDamage[active.unitClass] += atk.damageDealt;
        }
        if (atk.killed && bestShot.target.faction === 'imperial') {
          counters.classKills[active.unitClass] += 1;
        }
      }
    }

    if (state.outcome !== 'ongoing') break;
    state = returnToCommandMode(state);
  }

  return state;
}

export function simulateMissionBatch(
  mission: MissionConfig,
  missionIndex: number,
  runs = 100,
  maxTurns = 22,
  options: SimulationOptions = {},
): MissionSimulationStats {
  const difficulty: DifficultyId = options.difficulty ?? 'normal';
  const profile: PlayerProfileId = options.profile ?? 'average';
  const seedOffset = options.seedOffset ?? 0;
  const maxStuckSamples = options.maxStuckSamplesPerMission ?? 12;

  const campaign = buildRealisticCampaignForMission(missionIndex, profile, difficulty);
  const squadAvgRank =
    Math.round(
      (campaign.roster.reduce((sum, r) => sum + r.level, 0) / Math.max(1, campaign.roster.length)) * 10,
    ) / 10;

  let wins = 0;
  let losses = 0;
  let incomplete = 0;
  let totalTurns = 0;
  let minTurns = Infinity;
  let maxTurnsSeen = 0;
  let totalSurvivors = 0;
  let totalPlayerUnits = 0;
  let totalEnemyDefeatedPct = 0;
  let victoryByBaseCapture = 0;
  let victoryByBossOrElim = 0;
  let errorCount = 0;

  const counters = {
    stuckCount: 0,
    stuckBreakdown: {
      real_stuck: 0,
      nav_error: 0,
      bot_decision: 0,
      valid_stop: 0,
    } as Record<StuckClassification, number>,
    stuckReasonCounts: {} as Record<string, number>,
    stuckSamples: [] as StuckDiagnosticEvent[],
    maxStuckSamples,
    cpSpent: 0,
    apSpent: 0,
    classKills: {
      commander: 0,
      scout: 0,
      lancer: 0,
      sniper: 0,
      engineer: 0,
      tank: 0,
    } as Record<UnitClass, number>,
    classDamage: {
      commander: 0,
      scout: 0,
      lancer: 0,
      sniper: 0,
      engineer: 0,
      tank: 0,
    } as Record<UnitClass, number>,
  };

  for (let run = 0; run < runs; run++) {
    const seed = (missionIndex + 1) * 10007 + (run + seedOffset) * 7919 + 42;
    const rng = createSeededRng(seed);
    try {
      let state = createBattleState(mission, campaign, { rng, difficultyOverride: difficulty });
      const failedGoalsByUnit = new Map<string, FailedGoalMemory[]>();
      const initialPlayerCount = state.units.filter((u) => u.faction === 'ardenna').length;
      totalPlayerUnits += initialPlayerCount;

      while (state.outcome === 'ongoing' && state.turn <= maxTurns) {
        if (state.phase === 'player_command') {
          state = runPlayerTurn(state, campaign, rng, seed, failedGoalsByUnit, counters);
          if (state.outcome !== 'ongoing') break;
          state = startEnemyPhase(state);
        } else if (state.phase === 'enemy_turn') {
          let enemySteps = 0;
          while (state.phase === 'enemy_turn' && state.outcome === 'ongoing' && enemySteps < 40) {
            state = executeEnemyActionStep(state, rng);
            enemySteps++;
          }
          if (enemySteps >= 40 && state.phase === 'enemy_turn') {
            errorCount++;
            break;
          }
        } else {
          state = returnToCommandMode(state);
        }
      }

      if (state.outcome === 'victory') {
        wins++;
        if (state.tacticalCounters.baseCapturedVictory) victoryByBaseCapture++;
        else victoryByBossOrElim++;
      } else if (state.outcome === 'defeat') {
        losses++;
      } else {
        incomplete++;
      }

      totalTurns += state.turn;
      if (state.turn < minTurns) minTurns = state.turn;
      if (state.turn > maxTurnsSeen) maxTurnsSeen = state.turn;
      totalSurvivors += state.units.filter((u) => u.faction === 'ardenna' && u.alive).length;
      totalEnemyDefeatedPct +=
        state.totalEnemies > 0 ? (state.enemiesDefeated / state.totalEnemies) * 100 : 100;
    } catch {
      errorCount++;
      incomplete++;
    }
  }

  return {
    missionId: mission.id,
    missionIndex,
    title: mission.title,
    isTankOnly: Boolean(mission.isTankOnly),
    difficulty,
    profile,
    runs,
    squadAvgRank,
    wins,
    losses,
    incomplete,
    winRatePct: Math.round((wins / Math.max(1, runs)) * 1000) / 10,
    avgTurns: Math.round((totalTurns / Math.max(1, runs)) * 10) / 10,
    minTurns: Number.isFinite(minTurns) ? minTurns : 0,
    maxTurns: maxTurnsSeen,
    avgSurvivors: Math.round((totalSurvivors / Math.max(1, runs)) * 100) / 100,
    avgPlayerUnitsTotal: Math.round((totalPlayerUnits / Math.max(1, runs)) * 100) / 100,
    avgEnemyDefeatedPct: Math.round((totalEnemyDefeatedPct / Math.max(1, runs)) * 10) / 10,
    stuckCount: counters.stuckCount,
    stuckBreakdown: counters.stuckBreakdown,
    stuckReasonCounts: counters.stuckReasonCounts,
    stuckSamples: counters.stuckSamples,
    errorCount,
    totalCpSpent: counters.cpSpent,
    avgCpPerTurn: Math.round((counters.cpSpent / Math.max(1, totalTurns)) * 100) / 100,
    totalApSpent: Math.round(counters.apSpent),
    victoryByBaseCapture,
    victoryByBossOrElim,
    classKills: counters.classKills,
    classDamage: counters.classDamage,
  };
}

export function runAllMissionSimulations(
  runsPerMission = 100,
  maxTurns = 22,
  options: SimulationOptions = {},
): FullSimulationReport {
  const t0 = Date.now();
  const difficulty: DifficultyId = options.difficulty ?? 'normal';
  const profile: PlayerProfileId = options.profile ?? 'average';
  const seedOffset = options.seedOffset ?? 0;
  const entries: Array<{ mission: MissionConfig; idx: number }> = [
    ...MISSIONS.map((mission, idx) => ({ mission, idx })),
    { mission: SCHWARZWALD_TANK_MISSION, idx: SCHWARZWALD_MISSION_INDEX },
  ];

  const missions = entries.map(({ mission, idx }) =>
    simulateMissionBatch(mission, idx, runsPerMission, maxTurns, options),
  );

  const stuckBreakdown: Record<StuckClassification, number> = {
    real_stuck: 0,
    nav_error: 0,
    bot_decision: 0,
    valid_stop: 0,
  };
  for (const m of missions) {
    stuckBreakdown.real_stuck += m.stuckBreakdown.real_stuck;
    stuckBreakdown.nav_error += m.stuckBreakdown.nav_error;
    stuckBreakdown.bot_decision += m.stuckBreakdown.bot_decision;
    stuckBreakdown.valid_stop += m.stuckBreakdown.valid_stop;
  }

  return {
    runsPerMission,
    difficulty,
    profile,
    seedOffset,
    totalBattles: missions.reduce((acc, m) => acc + m.runs, 0),
    totalErrors: missions.reduce((acc, m) => acc + m.errorCount, 0),
    totalIncomplete: missions.reduce((acc, m) => acc + m.incomplete, 0),
    totalStuck: missions.reduce((acc, m) => acc + m.stuckCount, 0),
    stuckBreakdown,
    durationMs: Date.now() - t0,
    missions,
  };
}

// CLI entry point:
// `npx tsx src/game/simulator.ts [runsPerMission] [startMissionIdx] [endMissionIdx] [difficulty] [profile] [seedOffset]`
const isCliEntry =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCliEntry) {
  const runsArg = Number.parseInt(process.argv[2] ?? '100', 10);
  const runs = Number.isFinite(runsArg) && runsArg > 0 ? runsArg : 100;
  const startArg = process.argv[3] !== undefined ? Number.parseInt(process.argv[3], 10) : 0;
  const endArg = process.argv[4] !== undefined ? Number.parseInt(process.argv[4], 10) : 13;
  const difficulty = (process.argv[5] as DifficultyId | undefined) ?? 'normal';
  const profile = (process.argv[6] as PlayerProfileId | undefined) ?? 'average';
  const seedOffset = process.argv[7] !== undefined ? Number.parseInt(process.argv[7], 10) : 0;

  const entries: Array<{ mission: MissionConfig; idx: number }> = [
    ...MISSIONS.map((mission, idx) => ({ mission, idx })),
    { mission: SCHWARZWALD_TANK_MISSION, idx: SCHWARZWALD_MISSION_INDEX },
  ].slice(Math.max(0, startArg), Math.min(13, endArg));
  const t0 = Date.now();
  const missions = entries.map(({ mission, idx }) =>
    simulateMissionBatch(mission, idx, runs, 22, { difficulty, profile, seedOffset }),
  );
  const stuckBreakdown: Record<StuckClassification, number> = {
    real_stuck: 0,
    nav_error: 0,
    bot_decision: 0,
    valid_stop: 0,
  };
  for (const m of missions) {
    stuckBreakdown.real_stuck += m.stuckBreakdown.real_stuck;
    stuckBreakdown.nav_error += m.stuckBreakdown.nav_error;
    stuckBreakdown.bot_decision += m.stuckBreakdown.bot_decision;
    stuckBreakdown.valid_stop += m.stuckBreakdown.valid_stop;
  }
  const report: FullSimulationReport = {
    runsPerMission: runs,
    difficulty,
    profile,
    seedOffset,
    totalBattles: missions.reduce((acc, m) => acc + m.runs, 0),
    totalErrors: missions.reduce((acc, m) => acc + m.errorCount, 0),
    totalIncomplete: missions.reduce((acc, m) => acc + m.incomplete, 0),
    totalStuck: missions.reduce((acc, m) => acc + m.stuckCount, 0),
    stuckBreakdown,
    durationMs: Date.now() - t0,
    missions,
  };
  console.log(JSON.stringify(report, null, 2));
}
