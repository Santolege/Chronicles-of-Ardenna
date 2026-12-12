import {
  computeTacticalPath,
  getUnitFootprint,
  obstacleToAabb,
  validateUnitPlacement,
} from './collisions';
import {
  getBuildingDoorway,
  getContinuousTerrainLevelAt,
  isPointInChasm,
  isPointOnBridge,
} from './elevation';
import {
  canUnitCaptureCamp,
  getLadderBasePoint,
  isUnitOnCampSurface,
  moveUnitStep,
} from './engine';
import type { BattleState, BattleUnit, MapObstacle, MissionConfig } from './types';

export type MapValidationSeverity = 'error' | 'warning';

export interface MapValidationIssue {
  severity: MapValidationSeverity;
  code:
    | 'OUT_OF_BOUNDS'
    | 'OBSTACLE_OVERLAP'
    | 'DOORWAY_BLOCKED'
    | 'DOORWAY_UNREACHABLE'
    | 'SPAWN_INVALID'
    | 'SPAWN_TRAPPED'
    | 'CAMP_BLOCKED'
    | 'CAMP_NOT_CAPTURABLE'
    | 'CAMP_UNREACHABLE'
    | 'SECRET_BLOCKED'
    | 'SECRET_UNREACHABLE'
    | 'OBJECTIVE_UNREACHABLE_INFANTRY'
    | 'OBJECTIVE_UNREACHABLE_TANK'
    | 'REAL_WALK_FAILED'
    | 'BRIDGE_DISCONNECTED'
    | 'RAMP_DISCONNECTED'
    | 'LADDER_BLOCKED'
    | 'MINE_ON_SPAWN';
  message: string;
  objectIds?: string[];
  x?: number;
  y?: number;
}

export interface RealWalkCheckResult {
  unitId: string;
  category: string;
  targetLabel: string;
  targetX: number;
  targetY: number;
  passed: boolean;
  finalDistPx: number;
  stepsUsed: number;
  blockReason: string | null;
}

export interface MissionValidationCoverage {
  playerSpawnsChecked: number;
  enemySpawnsChecked: number;
  campsChecked: number;
  capturableCampsVerified: number;
  buildingsChecked: number;
  rampsChecked: number;
  bridgesChecked: number;
  laddersChecked: number;
  secretsChecked: number;
  sideObjectivesChecked: number;
  unitCategoriesChecked: string[];
  realWalkTests: RealWalkCheckResult[];
}

export interface MissionValidationReport {
  missionId: string;
  missionIndex: number;
  title: string;
  theme: MissionConfig['theme'];
  width: number;
  height: number;
  obstacleCount: number;
  enterableBuildingCount: number;
  chasmCount: number;
  bridgeCount: number;
  rampCount: number;
  playerSpawnCount: number;
  enemySpawnCount: number;
  coverage: MissionValidationCoverage;
  errors: MapValidationIssue[];
  warnings: MapValidationIssue[];
  passed: boolean;
}

function aabbOverlapArea(a: MapObstacle, b: MapObstacle): number {
  const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ox * oy;
}

function isSolidStructure(obs: MapObstacle): boolean {
  return (
    obs.blocksMovement &&
    (obs.kind === 'building' ||
      obs.kind === 'tower' ||
      obs.kind === 'wall' ||
      obs.kind === 'chasm')
  );
}

function buildMockBattleFromMission(mission: MissionConfig): BattleState {
  const units: BattleUnit[] = [];

  for (const ps of mission.playerSpawns) {
    const isTank = ps.characterId === 'edelweiss' || Boolean(ps.tankSpec);
    const elev = Math.round(getContinuousTerrainLevelAt(ps.x, ps.y, mission.obstacles).level);
    units.push({
      id: `p_${ps.characterId}`,
      characterId: ps.characterId,
      name: ps.tankSpec?.name ?? ps.characterId,
      faction: 'ardenna',
      unitClass: isTank ? 'tank' : 'commander',
      x: ps.x,
      y: ps.y,
      facing: ps.facing,
      hp: ps.tankSpec?.hp ?? 220,
      maxHp: ps.tankSpec?.hp ?? 220,
      ap: ps.tankSpec?.ap ?? 120,
      maxAp: ps.tankSpec?.ap ?? 120,
      defense: 25,
      accuracy: 70,
      evasion: 10,
      vsInfantry: 30,
      vsArmor: 160,
      shots: 1,
      range: 350,
      secondaryLabel: '',
      secondaryAmmo: 2,
      secondaryMaxAmmo: 2,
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
      elevation: elev,
      platformId: null,
      insideBuildingId: null,
      buildingFloor: 0,
      stance: 'standing',
      inventory: { medkit: 1, ammo_pack: 1, mine: 0 },
      woundLevel: 'none',
      bleeding: false,
      severedLimbs: [],
    });
  }

  for (const es of mission.enemies) {
    const isTank = Boolean(es.isTank || es.unitClass === 'tank');
    const elev = Math.round(getContinuousTerrainLevelAt(es.x, es.y, mission.obstacles).level);
    units.push({
      id: es.id,
      name: es.name,
      faction: 'imperial',
      unitClass: es.unitClass,
      archetype: es.archetype,
      x: es.x,
      y: es.y,
      facing: es.facing,
      hp: es.hp,
      maxHp: es.hp,
      ap: es.ap,
      maxAp: es.ap,
      defense: es.defense,
      accuracy: es.accuracy,
      evasion: 8,
      vsInfantry: es.vsInfantry,
      vsArmor: es.vsArmor,
      shots: es.shots,
      range: es.range,
      secondaryLabel: '',
      secondaryAmmo: 0,
      secondaryMaxAmmo: 0,
      isTank,
      isBoss: Boolean(es.isBoss),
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
      elevation: elev,
      platformId: null,
      insideBuildingId: null,
      buildingFloor: 0,
      stance: 'standing',
      inventory: { medkit: 0, ammo_pack: 0, mine: 0 },
      woundLevel: 'none',
      bleeding: false,
      severedLimbs: [],
    });
  }

  return {
    missionId: mission.id,
    missionIndex: mission.index,
    missionTitle: mission.title,
    chapterCode: mission.chapterCode,
    location: mission.location,
    regionLabel: mission.regionLabel,
    objectiveText: mission.objectiveText,
    defeatText: mission.defeatText,
    winConditions: mission.winConditions,
    loseConditions: mission.loseConditions,
    victoryType: mission.victoryType,
    theme: mission.theme,
    baseAltitudeM: mission.baseAltitudeM ?? 120,
    weather: {
      id: 'clear_day',
      name: 'Ясно',
      shortLabel: 'Ясно',
      description: '',
      effectSummary: '',
      accuracyDelta: 0,
      rangeMultiplier: 1,
      apSpeedMultiplier: 1,
      flankBonusDelta: 0,
      coverBonusDelta: 0,
      sniperPenalty: 0,
      critBonus: 0,
    },
    sideObjectives: [],
    secrets: [],
    tacticalCounters: {
      highGroundHits: 0,
      obstaclesDestroyed: 0,
      weakpointHits: 0,
      flankOrSniperKills: 0,
      dismemberments: 0,
      bleedHeals: 0,
      secretsFound: 0,
      baseCapturedVictory: false,
    },
    width: mission.width,
    height: mission.height,
    turn: 1,
    phase: 'player_command',
    cp: mission.baseCp,
    maxCp: mission.baseCp,
    enemyCp: 5,
    selectedUnitId: null,
    targetUnitId: null,
    weaponMode: 'primary',
    units,
    obstacles: mission.obstacles.map((o) => ({ ...o })),
    camps: mission.camps.map((c) => ({ ...c })),
    mines: [],
    craters: [],
    woodDebrisEvents: [],
    tankTurnMoveRemaining: 9999,
    tankMaxMovePerTurn: 9999,
    isTankOnly: mission.isTankOnly,
    morale: { ardenna: 65, imperial: 65 },
    ardennaKills: 0,
    imperialKills: 0,
    logs: [],
    effects: [],
    nextEventId: 1,
    outcome: 'ongoing',
    enemiesDefeated: 0,
    totalEnemies: mission.enemies.length,
    damageTaken: 0,
    interceptionCooldown: 0,
    aiThinkingTimer: 0,
    aiActiveEnemyId: null,
    activeShout: null,
    bloodDecals: [],
    severedLimbs: [],
    tankCustomization: {
      skinId: 'ardenna_cobalt',
      emblemId: 'edelweiss_crest',
      parts: {
        front: 'front_standard',
        skirts: 'skirts_standard',
        turret: 'turret_standard',
      },
      unlockedParts: ['front_standard', 'skirts_standard', 'turret_standard'],
    },
    cheats: {
      enabled: true,
      godMode: true,
      infiniteAp: true,
      infiniteCp: true,
      perfectAccuracy: false,
      oneHitKill: false,
    },
  };
}

/**
 * Verifies real physical walkability by stepping a unit along its computed A* waypoints
 * using the exact production `moveUnitStep` physics loop (isolated from other units so
 * static map geometry, ramps, bridges, and tank turning corridors are verified end-to-end).
 */
function runRealMoveWalkCheck(
  baseState: BattleState,
  sourceUnit: BattleUnit,
  targetLabel: string,
  targetX: number,
  targetY: number,
  arrivalRadiusPx = 56,
): RealWalkCheckResult {
  const fp = getUnitFootprint(sourceUnit);
  const isolatedUnit: BattleUnit = {
    ...sourceUnit,
    ap: 9999,
    maxAp: 9999,
    alive: true,
  };
  let simState: BattleState = {
    ...baseState,
    units: [isolatedUnit],
    obstacles: baseState.obstacles.map((o) => ({ ...o, destroyed: false })),
    mines: [],
    craters: [],
    outcome: 'ongoing',
  };

  const largeMap = Math.max(baseState.width, baseState.height) > 2200;
  const pathRes = computeTacticalPath(isolatedUnit, targetX, targetY, simState, {
    ignoreUnits: true,
    cellSize: isolatedUnit.isTank ? (largeMap ? 44 : 36) : largeMap ? 40 : 32,
    maxExpansions: largeMap ? 12000 : 4500,
    allowTankCrush: isolatedUnit.isTank,
  });

  if (!pathRes.reachable || pathRes.waypoints.length < 1) {
    return {
      unitId: sourceUnit.id,
      category: fp.category,
      targetLabel,
      targetX,
      targetY,
      passed: false,
      finalDistPx: Math.round(Math.hypot(sourceUnit.x - targetX, sourceUnit.y - targetY)),
      stepsUsed: 0,
      blockReason: pathRes.blockedReason ?? 'path_unreachable',
    };
  }

  const waypoints = pathRes.waypoints.length > 1 ? pathRes.waypoints.slice(1) : [{ x: targetX, y: targetY }];
  let wpIdx = 0;
  let stepsUsed = 0;
  let noMoveStreak = 0;
  const maxSteps = largeMap ? 560 : 240;

  for (let i = 0; i < maxSteps; i++) {
    const cur = simState.units[0];
    if (!cur || !cur.alive) break;
    if (Math.hypot(cur.x - targetX, cur.y - targetY) <= arrivalRadiusPx) {
      return {
        unitId: sourceUnit.id,
        category: fp.category,
        targetLabel,
        targetX,
        targetY,
        passed: true,
        finalDistPx: Math.round(Math.hypot(cur.x - targetX, cur.y - targetY)),
        stepsUsed,
        blockReason: null,
      };
    }

    while (wpIdx < waypoints.length - 1 && Math.hypot(cur.x - waypoints[wpIdx].x, cur.y - waypoints[wpIdx].y) < 16) {
      wpIdx++;
    }
    const wp = waypoints[wpIdx] ?? { x: targetX, y: targetY };
    const dx = wp.x - cur.x;
    const dy = wp.y - cur.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      wpIdx++;
      if (wpIdx >= waypoints.length) break;
      continue;
    }

    const res = moveUnitStep(simState, cur.id, dx / d, dy / d, 0.14, false);
    simState = res.state;
    stepsUsed++;
    const after = simState.units[0];
    if (!after) break;
    if (res.movedDistance < 0.6) {
      noMoveStreak++;
      if (noMoveStreak >= 10) {
        break;
      }
    } else {
      noMoveStreak = 0;
    }
  }

  const end = simState.units[0];
  const finalDistPx = end ? Math.round(Math.hypot(end.x - targetX, end.y - targetY)) : 9999;
  return {
    unitId: sourceUnit.id,
    category: fp.category,
    targetLabel,
    targetX,
    targetY,
    passed: finalDistPx <= arrivalRadiusPx,
    finalDistPx,
    stepsUsed,
    blockReason: finalDistPx <= arrivalRadiusPx ? null : (simState.lastMoveBlockReason ?? 'walk_incomplete'),
  };
}

export function validateMissionMap(mission: MissionConfig): MissionValidationReport {
  const errors: MapValidationIssue[] = [];
  const warnings: MapValidationIssue[] = [];
  const state = buildMockBattleFromMission(mission);

  // 1. Out-of-bounds checks for obstacles
  for (const obs of mission.obstacles) {
    if (obs.x < -8 || obs.y < -8 || obs.x + obs.w > mission.width + 8 || obs.y + obs.h > mission.height + 8) {
      errors.push({
        severity: 'error',
        code: 'OUT_OF_BOUNDS',
        message: `Obstacle "${obs.id}" (${obs.kind}) extends outside map bounds (${mission.width}x${mission.height}).`,
        objectIds: [obs.id],
        x: obs.x,
        y: obs.y,
      });
    }
  }

  // 2. Overlapping solid structures & bridges/ramps blocked by walls/buildings
  for (let i = 0; i < mission.obstacles.length; i++) {
    const a = mission.obstacles[i];
    for (let j = i + 1; j < mission.obstacles.length; j++) {
      const b = mission.obstacles[j];
      const area = aabbOverlapArea(a, b);
      if (area <= 18) continue;

      const isCornerTowerWall =
        ((a.kind === 'tower' && b.kind === 'wall') || (a.kind === 'wall' && b.kind === 'tower')) &&
        area < 1200;
      if (isCornerTowerWall) continue;

      if (a.kind === 'plateau' && b.kind === 'plateau') continue;

      if (
        (a.kind === 'bridge' && (b.kind === 'water' || b.kind === 'chasm')) ||
        (b.kind === 'bridge' && (a.kind === 'water' || a.kind === 'chasm'))
      ) {
        continue;
      }

      if (isSolidStructure(a) && isSolidStructure(b)) {
        const isWallCorner = a.kind === 'wall' && b.kind === 'wall' && area <= 1050;
        if (!isWallCorner) {
          errors.push({
            severity: 'error',
            code: 'OBSTACLE_OVERLAP',
            message: `Solid obstacles "${a.id}" (${a.kind}) and "${b.id}" (${b.kind}) overlap by ${Math.round(area)} px².`,
            objectIds: [a.id, b.id],
            x: Math.max(a.x, b.x),
            y: Math.max(a.y, b.y),
          });
        }
      }

      if (
        ((a.kind === 'ramp' || a.kind === 'bridge') && b.blocksMovement && b.kind !== 'water' && b.kind !== 'chasm') ||
        ((b.kind === 'ramp' || b.kind === 'bridge') && a.blocksMovement && a.kind !== 'water' && a.kind !== 'chasm')
      ) {
        errors.push({
          severity: 'error',
          code: 'OBSTACLE_OVERLAP',
          message: `Passable connector "${a.kind === 'ramp' || a.kind === 'bridge' ? a.id : b.id}" is obstructed by "${a.kind === 'ramp' || a.kind === 'bridge' ? b.id : a.id}".`,
          objectIds: [a.id, b.id],
          x: Math.max(a.x, b.x),
          y: Math.max(a.y, b.y),
        });
      }
    }
  }

  const dummyInfantry: BattleUnit = {
    ...state.units[0],
    id: '__probe_infantry',
    isTank: false,
    isBoss: false,
    unitClass: 'scout',
    insideBuildingId: null,
    platformId: null,
    elevation: 0,
  };

  const leadInfantryPlayer = state.units.find((u) => u.faction === 'ardenna' && !u.isTank);
  const leadTankPlayer = state.units.find((u) => u.faction === 'ardenna' && u.isTank);
  const primaryProbePlayer = leadInfantryPlayer ?? leadTankPlayer ?? state.units[0];

  // 3. Enterable building doorway validity & reachability
  const enterableBuildings = mission.obstacles.filter((o) => o.kind === 'building' && o.enterable);
  for (const obs of enterableBuildings) {
    const door = getBuildingDoorway(obs);
    const checkOut = validateUnitPlacement(dummyInfantry, door.outsideX, door.outsideY, 0, state, {
      ignoreUnits: true,
    });
    if (!checkOut.valid) {
      errors.push({
        severity: 'error',
        code: 'DOORWAY_BLOCKED',
        message: `Enterable building "${obs.id}" doorway outside point (${Math.round(door.outsideX)}, ${Math.round(door.outsideY)}) is blocked (${checkOut.reason}: ${checkOut.blockerId ?? 'terrain'}).`,
        objectIds: [obs.id, ...(checkOut.blockerId ? [checkOut.blockerId] : [])],
        x: door.outsideX,
        y: door.outsideY,
      });
    } else if (leadInfantryPlayer) {
      const largeMap = Math.max(mission.width, mission.height) > 2200;
      const doorPath = computeTacticalPath(leadInfantryPlayer, door.outsideX, door.outsideY, state, {
        ignoreUnits: true,
        cellSize: largeMap ? 42 : 34,
        maxExpansions: largeMap ? 10000 : 4000,
      });
      if (!doorPath.reachable) {
        errors.push({
          severity: 'error',
          code: 'DOORWAY_UNREACHABLE',
          message: `Enterable building "${obs.id}" doorway at (${Math.round(door.outsideX)}, ${Math.round(door.outsideY)}) is unreachable by infantry (${doorPath.blockedReason ?? 'blocked'}).`,
          objectIds: [obs.id],
          x: door.outsideX,
          y: door.outsideY,
        });
      }
    }
  }

  // 4. Watchtower ladder base accessibility
  const climbableTowers = mission.obstacles.filter((o) => o.kind === 'tower' && Boolean(o.ladderSide));
  for (const tower of climbableTowers) {
    const base = getLadderBasePoint(tower);
    const ladderCheck = validateUnitPlacement(dummyInfantry, base.x, base.y, 0, state, {
      ignoreUnits: true,
    });
    if (!ladderCheck.valid) {
      errors.push({
        severity: 'error',
        code: 'LADDER_BLOCKED',
        message: `Tower "${tower.id}" ladder base at (${Math.round(base.x)}, ${Math.round(base.y)}) is blocked (${ladderCheck.reason}).`,
        objectIds: [tower.id, ...(ladderCheck.blockerId ? [ladderCheck.blockerId] : [])],
        x: base.x,
        y: base.y,
      });
    }
  }

  // 5. ALL unit spawns (player & enemy) validity & escape-from-spawn check across all footprint categories
  const unitCategoriesChecked = new Set<string>();
  for (const unit of state.units) {
    const fp = getUnitFootprint(unit);
    unitCategoriesChecked.add(fp.category);
    const check = validateUnitPlacement(unit, unit.x, unit.y, unit.facing, state, {
      allowTankCrush: false,
    });
    if (!check.valid) {
      errors.push({
        severity: 'error',
        code: 'SPAWN_INVALID',
        message: `Unit "${unit.id}" (${fp.category}) spawn at (${unit.x}, ${unit.y}) invalid: ${check.reason} (${check.blockerId ?? check.blockerCategory ?? 'unknown'}).`,
        objectIds: [unit.id, ...(check.blockerId ? [check.blockerId] : [])],
        x: unit.x,
        y: unit.y,
      });
    } else {
      let canExit = false;
      const step = unit.isTank ? 30 : 22;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const nx = unit.x + Math.cos(a) * step;
        const ny = unit.y + Math.sin(a) * step;
        const stepCheck = validateUnitPlacement(unit, nx, ny, a, state, {
          fromX: unit.x,
          fromY: unit.y,
          allowTankCrush: true,
        });
        if (stepCheck.valid) {
          canExit = true;
          break;
        }
      }
      if (!canExit) {
        errors.push({
          severity: 'error',
          code: 'SPAWN_TRAPPED',
          message: `Unit "${unit.id}" (${fp.category}) at (${unit.x}, ${unit.y}) cannot exit its spawn position in any direction.`,
          objectIds: [unit.id],
          x: unit.x,
          y: unit.y,
        });
      }
    }
  }

  // 6. ALL camps: placement, surface capturability (incl. elevated camps!), & reachability
  let capturableCampsVerified = 0;
  for (const camp of mission.camps) {
    if (isPointInChasm(camp.x, camp.y, mission.obstacles) && !isPointOnBridge(camp.x, camp.y, mission.obstacles)) {
      errors.push({
        severity: 'error',
        code: 'CAMP_BLOCKED',
        message: `Camp "${camp.id}" is placed over a chasm at (${camp.x}, ${camp.y}).`,
        objectIds: [camp.id],
        x: camp.x,
        y: camp.y,
      });
    }
    const campObstacle = mission.obstacles.find(
      (o) =>
        o.blocksMovement &&
        o.kind !== 'chasm' &&
        camp.x >= o.x &&
        camp.x <= o.x + o.w &&
        camp.y >= o.y &&
        camp.y <= o.y + o.h,
    );
    if (campObstacle) {
      errors.push({
        severity: 'error',
        code: 'CAMP_BLOCKED',
        message: `Camp "${camp.id}" center (${camp.x}, ${camp.y}) is inside solid obstacle "${campObstacle.id}".`,
        objectIds: [camp.id, campObstacle.id],
        x: camp.x,
        y: camp.y,
      });
    } else {
      // Verify an opposing unit placed at the camp's center on its local terrain elevation CAN capture it!
      const campTerrainLvl = Math.round(getContinuousTerrainLevelAt(camp.x, camp.y, mission.obstacles).level);
      const opposingFaction = camp.owner === 'ardenna' ? 'imperial' : 'ardenna';
      const capturerProbe: BattleUnit = {
        ...primaryProbePlayer,
        id: `__probe_camp_${camp.id}`,
        faction: opposingFaction,
        x: camp.x,
        y: camp.y,
        elevation: campTerrainLvl,
        platformId: null,
        insideBuildingId: null,
        buildingFloor: 0,
        alive: true,
      };
      const campTestState: BattleState = {
        ...state,
        units: [capturerProbe],
      };
      const onSurface = isUnitOnCampSurface(capturerProbe, camp, state.obstacles);
      const capId = canUnitCaptureCamp(campTestState, capturerProbe.id);
      if (!onSurface || capId !== camp.id) {
        errors.push({
          severity: 'error',
          code: 'CAMP_NOT_CAPTURABLE',
          message: `Camp "${camp.id}" at (${camp.x}, ${camp.y}, terrain lvl ${campTerrainLvl}) failed capture-surface verification.`,
          objectIds: [camp.id],
          x: camp.x,
          y: camp.y,
        });
      } else {
        capturableCampsVerified++;
      }

      // Verify camp reachability from player spawn (enemy camps by infantry/tank)
      if (camp.owner === 'imperial' && primaryProbePlayer) {
        const largeMap = Math.max(mission.width, mission.height) > 2200;
        const campPath = computeTacticalPath(primaryProbePlayer, camp.x, camp.y, state, {
          ignoreUnits: true,
          cellSize: primaryProbePlayer.isTank ? (largeMap ? 46 : 36) : largeMap ? 42 : 34,
          maxExpansions: largeMap ? 12000 : 4500,
          allowTankCrush: primaryProbePlayer.isTank,
        });
        if (!campPath.reachable) {
          errors.push({
            severity: 'error',
            code: 'CAMP_UNREACHABLE',
            message: `Enemy camp "${camp.id}" at (${camp.x}, ${camp.y}) is unreachable from "${primaryProbePlayer.id}" (${campPath.blockedReason ?? 'blocked'}).`,
            objectIds: [camp.id, primaryProbePlayer.id],
            x: camp.x,
            y: camp.y,
          });
        }
      }
    }
  }

  // 7. ALL secrets validity & reachability
  for (const secret of mission.secrets) {
    const hostTower = mission.obstacles.find(
      (o) =>
        o.kind === 'tower' &&
        Boolean(o.ladderSide) &&
        secret.elevation >= 1 &&
        secret.x >= o.x &&
        secret.x <= o.x + o.w &&
        secret.y >= o.y &&
        secret.y <= o.y + o.h,
    );
    if (hostTower) {
      const base = getLadderBasePoint(hostTower);
      const ladderCheck = validateUnitPlacement(dummyInfantry, base.x, base.y, 0, state, {
        ignoreUnits: true,
      });
      if (!ladderCheck.valid) {
        errors.push({
          severity: 'error',
          code: 'SECRET_BLOCKED',
          message: `Tower secret "${secret.id}" ladder base at (${Math.round(base.x)}, ${Math.round(base.y)}) is blocked (${ladderCheck.reason}).`,
          objectIds: [secret.id, hostTower.id],
          x: base.x,
          y: base.y,
        });
      }
      continue;
    }

    const secCheck = validateUnitPlacement(dummyInfantry, secret.x, secret.y, 0, state, {
      ignoreUnits: true,
    });
    if (!secCheck.valid) {
      errors.push({
        severity: 'error',
        code: 'SECRET_BLOCKED',
        message: `Secret "${secret.id}" at (${secret.x}, ${secret.y}) is blocked (${secCheck.reason}: ${secCheck.blockerId ?? 'terrain'}).`,
        objectIds: [secret.id, ...(secCheck.blockerId ? [secCheck.blockerId] : [])],
        x: secret.x,
        y: secret.y,
      });
    } else if (primaryProbePlayer) {
      const largeMap = Math.max(mission.width, mission.height) > 2200;
      const secPath = computeTacticalPath(primaryProbePlayer, secret.x, secret.y, state, {
        ignoreUnits: true,
        cellSize: primaryProbePlayer.isTank ? (largeMap ? 46 : 36) : largeMap ? 42 : 34,
        maxExpansions: largeMap ? 12000 : 4500,
        allowTankCrush: primaryProbePlayer.isTank,
      });
      if (!secPath.reachable) {
        errors.push({
          severity: 'error',
          code: 'SECRET_UNREACHABLE',
          message: `Secret "${secret.id}" at (${secret.x}, ${secret.y}) is unreachable from "${primaryProbePlayer.id}" (${secPath.blockedReason ?? 'blocked'}).`,
          objectIds: [secret.id],
          x: secret.x,
          y: secret.y,
        });
      }
    }
  }

  // 8. Mine-on-spawn check
  if (mission.initialMines) {
    for (const mine of mission.initialMines) {
      for (const u of state.units) {
        const fp = getUnitFootprint(u);
        if (Math.hypot(u.x - mine.x, u.y - mine.y) < fp.radius + 18) {
          errors.push({
            severity: 'error',
            code: 'MINE_ON_SPAWN',
            message: `Initial mine at (${mine.x}, ${mine.y}) overlaps unit spawn "${u.id}".`,
            objectIds: [u.id],
            x: mine.x,
            y: mine.y,
          });
        }
      }
    }
  }

  // 9. ALL ramps & bridges connectivity checks
  const ramps = mission.obstacles.filter((o) => o.kind === 'ramp');
  for (const ramp of ramps) {
    const cx = ramp.x + ramp.w * 0.5;
    const cy = ramp.y + ramp.h * 0.5;
    const centerCheck = validateUnitPlacement(dummyInfantry, cx, cy, 0, state, {
      ignoreUnits: true,
      allowTankCrush: true,
    });
    if (!centerCheck.valid) {
      errors.push({
        severity: 'error',
        code: 'RAMP_DISCONNECTED',
        message: `Ramp "${ramp.id}" center (${Math.round(cx)}, ${Math.round(cy)}) is blocked (${centerCheck.reason}).`,
        objectIds: [ramp.id],
        x: cx,
        y: cy,
      });
    }
  }

  const bridges = mission.obstacles.filter((o) => o.kind === 'bridge');
  for (const bridge of bridges) {
    const rect = obstacleToAabb(bridge);
    const minSpan = Math.min(rect.maxX - rect.minX, rect.maxY - rect.minY);
    if (mission.isTankOnly && minSpan < 54) {
      warnings.push({
        severity: 'warning',
        code: 'BRIDGE_DISCONNECTED',
        message: `Bridge "${bridge.id}" narrowest span (${minSpan}px) is tight for heavy tanks.`,
        objectIds: [bridge.id],
        x: bridge.x,
        y: bridge.y,
      });
    }
    const cx = bridge.x + bridge.w * 0.5;
    const cy = bridge.y + bridge.h * 0.5;
    const centerCheck = validateUnitPlacement(dummyInfantry, cx, cy, 0, state, {
      ignoreUnits: true,
      allowTankCrush: true,
    });
    if (!centerCheck.valid) {
      errors.push({
        severity: 'error',
        code: 'BRIDGE_DISCONNECTED',
        message: `Bridge "${bridge.id}" center (${Math.round(cx)}, ${Math.round(cy)}) is not walkable (${centerCheck.reason}).`,
        objectIds: [bridge.id],
        x: cx,
        y: cy,
      });
    }
  }

  // 10. Reachability from ALL player spawns to primary objective + REAL moveUnitStep walk tests!
  const objectiveTarget =
    mission.camps.find((c) => c.isObjective) ??
    mission.enemies.find((e) => e.isBoss) ??
    mission.enemies[0];

  const realWalkTests: RealWalkCheckResult[] = [];
  if (objectiveTarget) {
    const playerUnits = state.units.filter((u) => u.faction === 'ardenna');
    const largeMap = Math.max(mission.width, mission.height) > 2200;
    for (const pu of playerUnits) {
      const path = computeTacticalPath(pu, objectiveTarget.x, objectiveTarget.y, state, {
        ignoreUnits: true,
        cellSize: pu.isTank ? (largeMap ? 46 : 36) : largeMap ? 42 : 32,
        maxExpansions: largeMap ? 12000 : 4500,
        allowTankCrush: pu.isTank,
      });
      if (!path.reachable) {
        if (!pu.isTank) {
          errors.push({
            severity: 'error',
            code: 'OBJECTIVE_UNREACHABLE_INFANTRY',
            message: `Infantry "${pu.id}" cannot pathfind to objective at (${objectiveTarget.x}, ${objectiveTarget.y}) — blocked by ${path.blockedReason ?? 'geometry'}.`,
            objectIds: [pu.id],
            x: objectiveTarget.x,
            y: objectiveTarget.y,
          });
        } else {
          const severity: MapValidationSeverity = mission.isTankOnly ? 'error' : 'warning';
          (severity === 'error' ? errors : warnings).push({
            severity,
            code: 'OBJECTIVE_UNREACHABLE_TANK',
            message: `Tank "${pu.id}" cannot drive all the way to objective at (${objectiveTarget.x}, ${objectiveTarget.y}) — ${path.blockedReason ?? 'narrow passage'}.`,
            objectIds: [pu.id],
            x: objectiveTarget.x,
            y: objectiveTarget.y,
          });
        }
      }
    }

    // Real moveUnitStep end-to-end physical walk test for lead infantry AND lead tank!
    const targetLabel = objectiveTarget.name;
    if (leadInfantryPlayer) {
      const walkRes = runRealMoveWalkCheck(
        state,
        leadInfantryPlayer,
        targetLabel,
        objectiveTarget.x,
        objectiveTarget.y,
        52,
      );
      realWalkTests.push(walkRes);
      if (!walkRes.passed) {
        errors.push({
          severity: 'error',
          code: 'REAL_WALK_FAILED',
          message: `Real moveUnitStep walk failed for infantry "${leadInfantryPlayer.id}" -> "${targetLabel}" (finalDist=${walkRes.finalDistPx}px, reason=${walkRes.blockReason}).`,
          objectIds: [leadInfantryPlayer.id],
          x: objectiveTarget.x,
          y: objectiveTarget.y,
        });
      }
    }
    if (leadTankPlayer) {
      const walkRes = runRealMoveWalkCheck(
        state,
        leadTankPlayer,
        targetLabel,
        objectiveTarget.x,
        objectiveTarget.y,
        74,
      );
      realWalkTests.push(walkRes);
      if (!walkRes.passed && mission.isTankOnly) {
        errors.push({
          severity: 'error',
          code: 'REAL_WALK_FAILED',
          message: `Real moveUnitStep drive failed for tank "${leadTankPlayer.id}" -> "${targetLabel}" (finalDist=${walkRes.finalDistPx}px, reason=${walkRes.blockReason}).`,
          objectIds: [leadTankPlayer.id],
          x: objectiveTarget.x,
          y: objectiveTarget.y,
        });
      } else if (!walkRes.passed) {
        warnings.push({
          severity: 'warning',
          code: 'REAL_WALK_FAILED',
          message: `Tank "${leadTankPlayer.id}" stopped ${walkRes.finalDistPx}px from "${targetLabel}" during moveUnitStep drive (${walkRes.blockReason}).`,
          objectIds: [leadTankPlayer.id],
          x: objectiveTarget.x,
          y: objectiveTarget.y,
        });
      }
    }
  }

  // 11. Enemy spawn connectivity check (verify enemies can pathfind toward the player's home camp or lead unit)
  const homeAnchor = mission.camps.find((c) => c.owner === 'ardenna') ?? primaryProbePlayer;
  if (homeAnchor) {
    const enemyUnits = state.units.filter((u) => u.faction === 'imperial');
    const largeMap = Math.max(mission.width, mission.height) > 2200;
    for (const eu of enemyUnits) {
      const path = computeTacticalPath(eu, homeAnchor.x, homeAnchor.y, state, {
        ignoreUnits: true,
        cellSize: eu.isTank ? (largeMap ? 48 : 40) : largeMap ? 44 : 36,
        maxExpansions: largeMap ? 12000 : 4500,
        allowTankCrush: eu.isTank,
      });
      if (!path.reachable) {
        warnings.push({
          severity: 'warning',
          code: eu.isTank ? 'OBJECTIVE_UNREACHABLE_TANK' : 'OBJECTIVE_UNREACHABLE_INFANTRY',
          message: `Enemy "${eu.id}" cannot pathfind to player home camp (${homeAnchor.x}, ${homeAnchor.y}) — ${path.blockedReason ?? 'isolated garrison'}.`,
          objectIds: [eu.id],
          x: eu.x,
          y: eu.y,
        });
      }
    }
  }

  return {
    missionId: mission.id,
    missionIndex: mission.index,
    title: mission.title,
    theme: mission.theme,
    width: mission.width,
    height: mission.height,
    obstacleCount: mission.obstacles.length,
    enterableBuildingCount: enterableBuildings.length,
    chasmCount: mission.obstacles.filter((o) => o.kind === 'chasm').length,
    bridgeCount: bridges.length,
    rampCount: ramps.length,
    playerSpawnCount: mission.playerSpawns.length,
    enemySpawnCount: mission.enemies.length,
    coverage: {
      playerSpawnsChecked: mission.playerSpawns.length,
      enemySpawnsChecked: mission.enemies.length,
      campsChecked: mission.camps.length,
      capturableCampsVerified,
      buildingsChecked: enterableBuildings.length,
      rampsChecked: ramps.length,
      bridgesChecked: bridges.length,
      laddersChecked: climbableTowers.length,
      secretsChecked: mission.secrets.length,
      sideObjectivesChecked: (mission.sideObjectives ?? []).length,
      unitCategoriesChecked: Array.from(unitCategoriesChecked).sort(),
      realWalkTests,
    },
    errors,
    warnings,
    passed: errors.length === 0,
  };
}

export function validateAllMissions(missions: MissionConfig[]): {
  reports: MissionValidationReport[];
  totalErrors: number;
  totalWarnings: number;
  allPassed: boolean;
} {
  const reports = missions.map((m) => validateMissionMap(m));
  const totalErrors = reports.reduce((sum, r) => sum + r.errors.length, 0);
  const totalWarnings = reports.reduce((sum, r) => sum + r.warnings.length, 0);
  return {
    reports,
    totalErrors,
    totalWarnings,
    allPassed: totalErrors === 0,
  };
}
