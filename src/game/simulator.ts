import { pathToFileURL } from 'node:url';
import { computeTacticalPath } from './collisions';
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
  startEnemyPhase,
  upgradeBaseFacility,
  useInventoryItem,
} from './engine';
import type { BattleState, BattleUnit, CampaignState, MissionConfig, UnitClass } from './types';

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

export interface MissionSimulationStats {
  missionId: string;
  missionIndex: number;
  title: string;
  isTankOnly: boolean;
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
  totalBattles: number;
  totalErrors: number;
  totalIncomplete: number;
  totalStuck: number;
  durationMs: number;
  missions: MissionSimulationStats[];
}

/**
 * Builds an honest, cheat-free campaign progression matching natural player advancement
 * up to chapter `missionIndex` (earning standard mission rewards, upgrading armory/barracks,
 * promoting squad evenly, and equipping unlocked weapons).
 */
export function buildRealisticCampaignForMission(missionIndex: number): CampaignState {
  let camp = createInitialCampaignState();
  // Standalone Schwarzwald mission uses fresh-to-early-mid squad (Rank 3) without cheats
  const effectiveChaptersCleared =
    missionIndex === SCHWARZWALD_MISSION_INDEX ? 3 : Math.max(0, Math.min(MISSIONS.length - 1, missionIndex));

  if (effectiveChaptersCleared <= 0) {
    return camp;
  }

  // Grant realistic accumulated rewards from prior chapters (rank A average, 1 side obj)
  let totalExp = 0;
  let totalDct = 0;
  let totalAet = 0;
  for (let i = 0; i < effectiveChaptersCleared; i++) {
    const m = MISSIONS[i];
    totalExp += Math.round(m.rewardExp * 1.15);
    totalDct += Math.round(m.rewardDct * 1.15);
    totalAet += Math.round(m.rewardAet * 1.1);
  }

  camp = {
    ...camp,
    base: {
      ...camp.base,
      exp: camp.base.exp + totalExp,
      dct: camp.base.dct + totalDct,
      aet: camp.base.aet + totalAet,
    },
  };

  // Upgrade Armory & HQ facilities naturally as resources allow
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
  }

  // Promote squad evenly up to natural rank cap for this chapter (Rank 1..11)
  const targetRank = Math.min(11, 1 + Math.floor(effectiveChaptersCleared * 0.9));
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

function chooseMovementGoal(state: BattleState, unit: BattleUnit): { x: number; y: number } | null {
  const enemyCamp = state.camps.find((c) => c.owner === 'imperial');
  const aliveEnemies = state.units.filter((u) => u.faction === 'imperial' && u.alive);
  const boss = aliveEnemies.find((e) => e.isBoss);

  // Engineer moves toward damaged allied tank
  if (unit.unitClass === 'engineer' && unit.secondaryAmmo > 0) {
    const hurtTank = state.units.find(
      (u) => u.faction === 'ardenna' && u.alive && u.isTank && u.hp < u.maxHp * 0.6,
    );
    if (hurtTank && distPts(unit, hurtTank) > 120) {
      return { x: hurtTank.x, y: hurtTank.y };
    }
  }

  // Victory by capture_camp: scouts & shocktroopers push enemy base aggressively once nearby enemies thin
  if (
    state.victoryType === 'capture_camp' &&
    enemyCamp &&
    !unit.isTank &&
    (unit.unitClass === 'scout' || unit.unitClass === 'commander' || aliveEnemies.length <= 3)
  ) {
    const enemiesNearCamp = aliveEnemies.filter((e) => distPts(e, enemyCamp) <= 135);
    if (enemiesNearCamp.length === 0 || unit.unitClass === 'scout') {
      return { x: enemyCamp.x, y: enemyCamp.y };
    }
  }

  // Boss-kill missions: tanks & lancers push toward boss once escorts thin or if tank-only escort
  if (state.victoryType === 'defeat_boss' && boss) {
    if (
      (!state.isTankOnly && (unit.isTank || unit.unitClass === 'lancer')) ||
      aliveEnemies.length <= 3
    ) {
      return { x: boss.x, y: boss.y };
    }
  }

  // Otherwise advance toward nearest priority enemy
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
    const chosen = scored[0]?.enemy;
    if (chosen) return { x: chosen.x, y: chosen.y };
  }

  if (enemyCamp) return { x: enemyCamp.x, y: enemyCamp.y };
  return null;
}

function advanceUnitAlongGoal(
  initialState: BattleState,
  unitId: string,
  goal: { x: number; y: number },
  stopDistance: number,
  maxSteps: number,
  isCampGoal = false,
): { state: BattleState; apSpent: number; stuck: boolean } {
  let state = initialState;
  const startUnit = state.units.find((u) => u.id === unitId);
  if (!startUnit || !startUnit.alive) return { state, apSpent: 0, stuck: false };

  const startAp = startUnit.ap;
  const pathResult = computeTacticalPath(startUnit, goal.x, goal.y, state, {
    maxExpansions: 640,
    cellSize: startUnit.isTank ? 48 : 40,
  });
  let waypoints = pathResult.waypoints.length > 1 ? pathResult.waypoints.slice(1) : [{ x: goal.x, y: goal.y }];
  let wpIdx = 0;
  let consecutiveNoMove = 0;
  let totalMoved = 0;

  for (let step = 0; step < maxSteps; step++) {
    const cur = state.units.find((u) => u.id === unitId && u.alive);
    if (!cur || cur.ap <= 6 || state.outcome !== 'ongoing') break;

    if (distPts(cur, goal) <= stopDistance) {
      // Only stop early if we're capturing a camp OR actually have a valid LOS shot!
      if (isCampGoal || chooseBestTarget(state, cur) !== null) break;
    }
    // If already able to capture enemy camp, stop and capture!
    if (canUnitCaptureCamp(state, unitId)) break;

    // Advance waypoint pointer
    while (wpIdx < waypoints.length - 1 && distPts(cur, waypoints[wpIdx]) < 26) {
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
      if (consecutiveNoMove >= 3) {
        // Try perpendicular dodge once before declaring stuck
        const perpX = -dy / dist;
        const perpY = dx / dist;
        const dodge = moveUnitStep(state, unitId, perpX, perpY, 0.14, false);
        state = dodge.state;
        const afterDodge = state.units.find((u) => u.id === unitId);
        if (!afterDodge || Math.hypot(afterDodge.x - after.x, afterDodge.y - after.y) < 0.75) {
          break;
        }
        consecutiveNoMove = 0;
      }
    } else {
      consecutiveNoMove = 0;
    }
  }

  const endUnit = state.units.find((u) => u.id === unitId);
  const apSpent = Math.max(0, startAp - (endUnit?.ap ?? 0));
  const stuck = totalMoved < 2 && distPts(startUnit, goal) > stopDistance + 24 && startAp > 25;
  return { state, apSpent, stuck };
}

function runPlayerTurn(
  initialState: BattleState,
  campaign: CampaignState,
  rng: () => number,
  counters: {
    stuckCount: number;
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

    // Score each candidate unit to pick the strongest tactical activation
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

    // 2) Move toward goal unless already holding a high-value shot or camp capture
    const preShot = chooseBestTarget(state, active);
    const shouldMove =
      !canUnitCaptureCamp(state, active.id) &&
      (!preShot ||
        preShot.score < 80 ||
        (state.victoryType === 'capture_camp' && active.unitClass === 'scout'));

    if (shouldMove) {
      const goal = chooseMovementGoal(state, active);
      if (goal) {
        const isCampGoal =
          state.victoryType === 'capture_camp' &&
          state.camps.some((c) => c.owner === 'imperial' && distPts(c, goal) < 20);
        const desiredStop = isCampGoal
          ? 22
          : active.characterId === 'edelweiss' && state.isTankOnly
            ? Math.max(255, active.range * 0.78)
            : Math.max(95, active.range * 0.68);
        const moveRes = advanceUnitAlongGoal(state, active.id, goal, desiredStop, 18, isCampGoal);
        state = moveRes.state;
        counters.apSpent += moveRes.apSpent;
        if (moveRes.stuck) counters.stuckCount += 1;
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
): MissionSimulationStats {
  const campaign = buildRealisticCampaignForMission(missionIndex);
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
    const rng = createSeededRng((missionIndex + 1) * 10007 + run * 7919 + 42);
    try {
      let state = createBattleState(mission, campaign, { rng });
      const initialPlayerCount = state.units.filter((u) => u.faction === 'ardenna').length;
      totalPlayerUnits += initialPlayerCount;

      while (state.outcome === 'ongoing' && state.turn <= maxTurns) {
        if (state.phase === 'player_command') {
          state = runPlayerTurn(state, campaign, rng, counters);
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

export function runAllMissionSimulations(runsPerMission = 100, maxTurns = 22): FullSimulationReport {
  const t0 = Date.now();
  const entries: Array<{ mission: MissionConfig; idx: number }> = [
    ...MISSIONS.map((mission, idx) => ({ mission, idx })),
    { mission: SCHWARZWALD_TANK_MISSION, idx: SCHWARZWALD_MISSION_INDEX },
  ];

  const missions = entries.map(({ mission, idx }) =>
    simulateMissionBatch(mission, idx, runsPerMission, maxTurns),
  );

  return {
    runsPerMission,
    totalBattles: missions.reduce((acc, m) => acc + m.runs, 0),
    totalErrors: missions.reduce((acc, m) => acc + m.errorCount, 0),
    totalIncomplete: missions.reduce((acc, m) => acc + m.incomplete, 0),
    totalStuck: missions.reduce((acc, m) => acc + m.stuckCount, 0),
    durationMs: Date.now() - t0,
    missions,
  };
}

// CLI entry point: `npx tsx src/game/simulator.ts [runsPerMission] [startMissionIdx] [endMissionIdx]`
const isCliEntry =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCliEntry) {
  const runsArg = Number.parseInt(process.argv[2] ?? '100', 10);
  const runs = Number.isFinite(runsArg) && runsArg > 0 ? runsArg : 100;
  const startArg = process.argv[3] !== undefined ? Number.parseInt(process.argv[3], 10) : 0;
  const endArg = process.argv[4] !== undefined ? Number.parseInt(process.argv[4], 10) : 13;
  const entries: Array<{ mission: MissionConfig; idx: number }> = [
    ...MISSIONS.map((mission, idx) => ({ mission, idx })),
    { mission: SCHWARZWALD_TANK_MISSION, idx: SCHWARZWALD_MISSION_INDEX },
  ].slice(Math.max(0, startArg), Math.min(13, endArg));
  const t0 = Date.now();
  const missions = entries.map(({ mission, idx }) => simulateMissionBatch(mission, idx, runs, 22));
  const report: FullSimulationReport = {
    runsPerMission: runs,
    totalBattles: missions.reduce((acc, m) => acc + m.runs, 0),
    totalErrors: missions.reduce((acc, m) => acc + m.errorCount, 0),
    totalIncomplete: missions.reduce((acc, m) => acc + m.incomplete, 0),
    totalStuck: missions.reduce((acc, m) => acc + m.stuckCount, 0),
    durationMs: Date.now() - t0,
    missions,
  };
  console.log(JSON.stringify(report, null, 2));
}
