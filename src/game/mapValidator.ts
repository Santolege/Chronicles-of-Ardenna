import {
  computeTacticalPath,
  getUnitFootprint,
  obstacleToAabb,
  validateUnitPlacement,
} from './collisions';
import { getBuildingDoorway, getContinuousTerrainLevelAt, isPointOnBridge, isPointInChasm } from './elevation';
import type { BattleState, BattleUnit, MapObstacle, MissionConfig } from './types';

export type MapValidationSeverity = 'error' | 'warning';

export interface MapValidationIssue {
  severity: MapValidationSeverity;
  code:
    | 'OUT_OF_BOUNDS'
    | 'OBSTACLE_OVERLAP'
    | 'DOORWAY_BLOCKED'
    | 'SPAWN_INVALID'
    | 'SPAWN_TRAPPED'
    | 'CAMP_BLOCKED'
    | 'SECRET_BLOCKED'
    | 'OBJECTIVE_UNREACHABLE_INFANTRY'
    | 'OBJECTIVE_UNREACHABLE_TANK'
    | 'BRIDGE_DISCONNECTED'
    | 'RAMP_DISCONNECTED'
    | 'MINE_ON_SPAWN';
  message: string;
  objectIds?: string[];
  x?: number;
  y?: number;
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
    tankTurnMoveRemaining: 100,
    tankMaxMovePerTurn: 100,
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

      // Intentional architecture: corner gatehouse tower meeting city wall (small corner overlap)
      const isCornerTowerWall =
        ((a.kind === 'tower' && b.kind === 'wall') || (a.kind === 'wall' && b.kind === 'tower')) &&
        area < 1200;
      if (isCornerTowerWall) continue;

      // Intentional multi-tier stacked plateaus (e.g. L2 over L1, L3 over L2)
      if (a.kind === 'plateau' && b.kind === 'plateau') continue;

      // Intentional bridge spanning water or chasm
      if (
        (a.kind === 'bridge' && (b.kind === 'water' || b.kind === 'chasm')) ||
        (b.kind === 'bridge' && (a.kind === 'water' || a.kind === 'chasm'))
      ) {
        continue;
      }

      // Check solid-on-solid overlap
      if (isSolidStructure(a) && isSolidStructure(b)) {
        // Two walls forming an L-corner (small joint <= 900 px^2) is acceptable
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

      // Solid structure blocking a ramp or bridge surface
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

  // 3. Enterable building doorway checks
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
  for (const obs of mission.obstacles) {
    if (obs.kind === 'building' && obs.enterable) {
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
      }
    }
  }

  // 4. Every unit spawn validity & escape-from-spawn check (with actual infantry circle / tank OBB!)
  for (const unit of state.units) {
    const check = validateUnitPlacement(unit, unit.x, unit.y, unit.facing, state, {
      allowTankCrush: false,
    });
    if (!check.valid) {
      errors.push({
        severity: 'error',
        code: 'SPAWN_INVALID',
        message: `Unit "${unit.id}" (${unit.isTank ? 'tank OBB' : 'infantry'}) spawn at (${unit.x}, ${unit.y}) invalid: ${check.reason} (${check.blockerId ?? check.blockerCategory ?? 'unknown'}).`,
        objectIds: [unit.id, ...(check.blockerId ? [check.blockerId] : [])],
        x: unit.x,
        y: unit.y,
      });
    } else {
      // Verify unit can move at least 26px in at least one direction from spawn (not boxed in)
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
          message: `Unit "${unit.id}" at (${unit.x}, ${unit.y}) cannot exit its spawn position in any direction.`,
          objectIds: [unit.id],
          x: unit.x,
          y: unit.y,
        });
      }
    }
  }

  // 5. Camp & Secret placement checks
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
    }
  }

  for (const secret of mission.secrets) {
    // Check if secret sits intentionally on top of a climbable watchtower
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
      // Verify the ladder base outside the tower is accessible
      const ladderX =
        hostTower.ladderSide === 'west'
          ? hostTower.x - 24
          : hostTower.ladderSide === 'east'
            ? hostTower.x + hostTower.w + 24
            : hostTower.x + hostTower.w * 0.5;
      const ladderY =
        hostTower.ladderSide === 'north'
          ? hostTower.y - 24
          : hostTower.ladderSide === 'south'
            ? hostTower.y + hostTower.h + 24
            : hostTower.y + hostTower.h * 0.5;
      const ladderCheck = validateUnitPlacement(dummyInfantry, ladderX, ladderY, 0, state, {
        ignoreUnits: true,
      });
      if (!ladderCheck.valid) {
        errors.push({
          severity: 'error',
          code: 'SECRET_BLOCKED',
          message: `Tower secret "${secret.id}" ladder base at (${Math.round(ladderX)}, ${Math.round(ladderY)}) is blocked (${ladderCheck.reason}).`,
          objectIds: [secret.id, hostTower.id],
          x: ladderX,
          y: ladderY,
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
    }
  }

  // 6. Mine-on-spawn check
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

  // 7. Reachability checks from player spawns to objectives (infantry AND tank!)
  const objectiveTarget =
    mission.camps.find((c) => c.isObjective) ??
    mission.enemies.find((e) => e.isBoss) ??
    mission.enemies[0];

  if (objectiveTarget) {
    const infantryPlayer = state.units.find((u) => u.faction === 'ardenna' && !u.isTank);
    const tankPlayer = state.units.find((u) => u.faction === 'ardenna' && u.isTank);

    if (infantryPlayer) {
      const path = computeTacticalPath(infantryPlayer, objectiveTarget.x, objectiveTarget.y, state, {
        ignoreUnits: true,
        cellSize: 32,
        maxExpansions: 4500,
      });
      if (!path.reachable) {
        errors.push({
          severity: 'error',
          code: 'OBJECTIVE_UNREACHABLE_INFANTRY',
          message: `Infantry "${infantryPlayer.id}" cannot pathfind to objective at (${objectiveTarget.x}, ${objectiveTarget.y}) — blocked by ${path.blockedReason ?? 'geometry'}.`,
          objectIds: [infantryPlayer.id],
          x: objectiveTarget.x,
          y: objectiveTarget.y,
        });
      }
    }

    if (tankPlayer) {
      const path = computeTacticalPath(tankPlayer, objectiveTarget.x, objectiveTarget.y, state, {
        ignoreUnits: true,
        cellSize: 34,
        maxExpansions: 4500,
        allowTankCrush: true,
      });
      if (!path.reachable) {
        const severity: MapValidationSeverity = mission.isTankOnly ? 'error' : 'warning';
        (severity === 'error' ? errors : warnings).push({
          severity,
          code: 'OBJECTIVE_UNREACHABLE_TANK',
          message: `Tank "${tankPlayer.id}" cannot drive all the way to objective at (${objectiveTarget.x}, ${objectiveTarget.y}) — ${path.blockedReason ?? 'narrow passage'}.`,
          objectIds: [tankPlayer.id],
          x: objectiveTarget.x,
          y: objectiveTarget.y,
        });
      }
    }
  }

  // 8. Check bridge widths for tank maps
  for (const obs of mission.obstacles) {
    if (obs.kind === 'bridge') {
      const rect = obstacleToAabb(obs);
      const minSpan = Math.min(rect.maxX - rect.minX, rect.maxY - rect.minY);
      if (mission.isTankOnly && minSpan < 54) {
        warnings.push({
          severity: 'warning',
          code: 'BRIDGE_DISCONNECTED',
          message: `Bridge "${obs.id}" narrowest span (${minSpan}px) is tight for heavy tanks.`,
          objectIds: [obs.id],
          x: obs.x,
          y: obs.y,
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
    enterableBuildingCount: mission.obstacles.filter((o) => o.kind === 'building' && o.enterable).length,
    chasmCount: mission.obstacles.filter((o) => o.kind === 'chasm').length,
    bridgeCount: mission.obstacles.filter((o) => o.kind === 'bridge').length,
    rampCount: mission.obstacles.filter((o) => o.kind === 'ramp').length,
    playerSpawnCount: mission.playerSpawns.length,
    enemySpawnCount: mission.enemies.length,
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
