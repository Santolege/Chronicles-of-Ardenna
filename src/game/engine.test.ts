import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BASE_FACILITIES,
  BASE_POLICIES,
  CHARACTER_SKINS,
  COMMANDER_ORDERS,
  FACTION_CRESTS,
  GAME_ASSETS,
  INITIAL_ROSTER,
  LORE_ENTRIES,
  MISSIONS,
  REGION_WEATHER_POOLS,
  SCHWARZWALD_MISSION_INDEX,
  SCHWARZWALD_TACTICAL_MAP_IMAGE,
  SCHWARZWALD_TANK_MISSION,
  STORY_SCENES,
  TANK_EMBLEMS,
  TANK_PARTS,
  TANK_SKINS,
  TROPHIES,
  WEAPONS,
  WEATHER_CATALOG,
  getMissionByIndex,
  getStorySceneForMission,
} from './data';
import { normalizeAssetUrl } from './assets';
import { SCHWARZWALD_BRIEFING_SCENE } from './tankMission';
import { UI_DICT, loadSavedLocale, localizeText, parseLocale, t } from './i18n';
import { MANGA_BACKDROPS, getSceneHeaderBackdrop, resolveMangaPanelArt } from './mangaArt';
import {
  ACCURACY_PER_LEVEL,
  AP_PER_LEVEL,
  BASE_CAPTURE_TURNS_REQUIRED,
  BASE_STARTING_ACCURACY,
  BASE_STARTING_AP,
  MAX_CHARACTER_LEVEL,
  advanceBaseCaptureProgress,
  analyzePlayerTactics,
  applyBattleCheatInstantVictory,
  applyBattleCheatRefill,
  applyCheatMaxSquadRank,
  applyCheatResources,
  applyCheatUnlockAll,
  applyCommanderOrder,
  applyMissionResultToCampaign,
  attackObstacle,
  buildCover,
  calculateMissionResult,
  canBuildCover,
  captureCamp,
  checkAndDiscoverSecrets,
  climbLadder,
  computeCombatPreview,
  computeEnemyDecision,
  createBattleState,
  createInitialCampaignState,
  DEFAULT_CHEATS,
  equipCharacterSkin,
  equipTankEmblem,
  equipTankSkin,
  executeAttack,
  executeDemoBattleStep,
  executeEnemyActionStep,
  getBuildingInteraction,
  getClimbableLadder,
  getLadderBasePoint,
  getMoraleSurvivabilityBonus,
  getUnitCpCost,
  hasLineOfSight,
  interactWithBuilding,
  isCheatActive,
  isUnitInCrater,
  levelUpCharacter,
  moveUnitStep,
  parseCheatCode,
  purchaseOrEquipTankPart,
  purchaseOrEquipWeapon,
  rollMissionWeather,
  selectUnitForAction,
  setBasePolicy,
  setCheatsEnabled,
  setUnitStance,
  startEnemyPhase,
  startNextPlayerTurn,
  syncBattleCheats,
  syncBattleSideObjectives,
  toggleCheatFlag,
  upgradeBaseFacility,
  useInventoryItem,
} from './engine';
import {
  CHASM_DEPTH_METERS,
  getAltitudeCombatModifiers,
  getBuildingDoorway,
  getContinuousTerrainLevelAt,
  getTerrainElevationTierAt,
  getUnitAltitudeInfo,
  getUnitElevationMeters,
  INTERIOR_FLOOR_METERS,
  isBlockedByElevationCliff,
  isPointInChasm,
  isSightBlockedByHigherTerrain,
  TERRAIN_LEVEL_METERS,
} from './elevation';
import {
  deleteSaveSlot,
  loadAllSaveSlots,
  migrateSaveSlot,
  SAVE_SLOT_IDS,
  saveGameToSlot,
  unlockTrophiesInCampaign,
} from './saves';
import {
  canUnitCaptureCamp,
  isUnitOnCampSurface,
  setCampaignDifficulty,
  syncCampOccupancy,
} from './engine';
import { BALANCE, DIFFICULTY_PRESETS, getDifficultyPreset } from './balance';
import {
  calculateMovementCost,
  computeTacticalPath,
  findNearestValidDestination,
  getUnitFootprint,
  resolveUnitOverlaps,
  sweepUnitMovement,
  validateUnitPlacement,
  validateUnitRotationSweep,
} from './collisions';
import {
  MAP_GEOMETRY_VERSION,
  SOLDIER_HEIGHT_M,
  WORLD_SCALE,
  getMapMovementApScale,
} from './worldScale';
import {
  DEFAULT_CAMERA_SETTINGS,
  clampCameraSettings,
  computeCommandOverviewPose,
  computeThirdPersonPose,
  createCinematicCameraRigState,
  createMissionIntroFlyover,
  measureUnitScreenFraming,
  resolveCameraWallCollision,
  sampleMissionIntroFlyover,
  smoothDampAngle,
  smoothDampVec3,
  toggleCameraShoulder,
  updateCinematicRigDynamics,
} from './three/cameraController';
import {
  DEFAULT_AUDIO_SETTINGS,
  buildMapSoundEmitters,
  clampAudioSettings,
  computeSpatialAudioGainAndPan,
  detectSurfaceTypeAt,
  type AmbientEmitterKind,
} from './soundscape';
import { STAGE3_MAPS_EN, STAGE3_MAPS_UK } from './locales/stage3MapsData';
import { validateAllMissions } from './mapValidator';
import { simulateMissionBatch } from './simulator';
import { BATTLE_SCALE, disposeObject3D, getGraphicsQualityConfig, worldToThree } from './three/webgl';
import {
  GRAPHICS_PRESETS,
  areGraphicsSettingsEqual,
  clampGraphicsSettings,
  classifyRendererString,
  deriveBaseQualityTier,
  getGraphicsSettingsForPreset,
  resolveGraphicsParams,
} from './three/graphicsSettings';
import { batchStaticObstaclesIntoSectors } from './three/architecture';
import { planBotanicalVegetationForMap } from './three/vegetation';
import { resolveMapArtId } from './three/mapLandmarks';
import {
  CLASS_POSTURES,
  SOLDIER_LEG_METRICS,
  computeTankTrackWheelStep,
  createUnitAnimRuntime,
  solveTwoBoneLegIK,
  updateSoldierAnimation,
  updateTankAnimation,
} from './three/animController';
import * as THREE from 'three';

test('base upgrades validate resources and increment facility level', () => {
  const initial = createInitialCampaignState();
  const up = upgradeBaseFacility(initial, 'armory');
  assert.equal(up.ok, true);
  assert.equal(up.campaign.base.facilities.armory, 2);
  assert.equal(up.campaign.base.dct, initial.base.dct - 400);
  assert.equal(up.campaign.base.aet, initial.base.aet - 45);

  // Attempting to upgrade again without enough funds fails cleanly
  const fail = upgradeBaseFacility(up.campaign, 'armory');
  assert.equal(fail.ok, false);
  assert.equal(fail.campaign.base.facilities.armory, 2);
});

test('character leveling spends EXP and increases stats', () => {
  const initial = createInitialCampaignState();
  const alisaBefore = initial.roster.find((c) => c.id === 'alisa')!;
  const leveled = levelUpCharacter(initial, 'alisa');
  assert.equal(leveled.ok, true);
  const alisaAfter = leveled.campaign.roster.find((c) => c.id === 'alisa')!;
  assert.equal(alisaAfter.level, alisaBefore.level + 1);
  assert.ok(alisaAfter.baseHp > alisaBefore.baseHp);
  assert.ok(leveled.campaign.base.exp < initial.base.exp);
});

test('armory gate prevents purchasing tier 2 weapons before upgrade', () => {
  const initial = createInitialCampaignState();
  const blocked = purchaseOrEquipWeapon(initial, 'alisa', 'rifle_gallian_s');
  assert.equal(blocked.ok, false);

  const rich = {
    ...initial,
    base: { ...initial.base, dct: 2000, aet: 200 },
  };
  const upgraded = upgradeBaseFacility(rich, 'armory');
  assert.equal(upgraded.ok, true);
  const equipped = purchaseOrEquipWeapon(upgraded.campaign, 'alisa', 'rifle_gallian_s');
  assert.equal(equipped.ok, true);
  assert.equal(
    equipped.campaign.roster.find((c) => c.id === 'alisa')?.equippedWeaponId,
    'rifle_gallian_s',
  );
});

test('selectUnitForAction spends CP (1 infantry, 2 tank) and enters player_action', () => {
  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[0], campaign);
  const startCp = battle.cp;

  const afterScout = selectUnitForAction(battle, 'p_alisa', campaign);
  assert.equal(afterScout.phase, 'player_action');
  assert.equal(afterScout.cp, startCp - 1);
  assert.equal(afterScout.selectedUnitId, 'p_alisa');

  const afterTank = selectUnitForAction(battle, 'p_edelweiss', campaign);
  assert.equal(afterTank.cp, startCp - 2);
  assert.equal(afterTank.selectedUnitId, 'p_edelweiss');
});

test('tank radiator weakpoint yields massive critical multiplier over frontal hit', () => {
  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[1], campaign);
  const roland = battle.units.find((u) => u.id === 'p_roland')!;
  const armoredCar = battle.units.find((u) => u.faction === 'imperial' && u.isTank)!;
  assert.ok(armoredCar, 'Mission II must include an Imperial armored vehicle');

  const fwdX = Math.cos(armoredCar.facing);
  const fwdY = Math.sin(armoredCar.facing);

  // Frontal attack (Roland directly in front of the armored vehicle along its facing vector)
  const frontAttacker = { ...roland, x: armoredCar.x + fwdX * 160, y: armoredCar.y + fwdY * 160 };
  const frontPreview = computeCombatPreview(frontAttacker, armoredCar, 'primary', battle);
  assert.equal(frontPreview.isCriticalWeakpoint, false);

  // Rear radiator attack (Roland directly behind the armored vehicle)
  const rearAttacker = { ...roland, x: armoredCar.x - fwdX * 160, y: armoredCar.y - fwdY * 160 };
  const rearPreview = computeCombatPreview(rearAttacker, armoredCar, 'primary', battle);
  assert.equal(rearPreview.isCriticalWeakpoint, true);
  assert.ok(rearPreview.expectedDamage > frontPreview.expectedDamage * 2);
});

test('flanking and cover adjust expected infantry combat damage', () => {
  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[0], campaign);
  const alisa = battle.units.find((u) => u.id === 'p_alisa')!;
  const scoutEnemy = battle.units.find((u) => u.id === 'e1_scout_1')!; // facing PI (west)

  const frontAlisa = { ...alisa, x: scoutEnemy.x - 140, y: scoutEnemy.y };
  const flankAlisa = { ...alisa, x: scoutEnemy.x + 140, y: scoutEnemy.y };
  const pFront = computeCombatPreview(frontAlisa, scoutEnemy, 'primary', battle);
  const pFlank = computeCombatPreview(flankAlisa, scoutEnemy, 'primary', battle);

  assert.equal(pFront.isFlanking, false);
  assert.equal(pFlank.isFlanking, true);
  assert.ok(pFlank.expectedDamage > pFront.expectedDamage);
});

test('movement consumes AP and blocks water obstacles', () => {
  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[0], campaign);
  const action = selectUnitForAction(battle, 'p_alisa', campaign);
  const before = action.units.find((u) => u.id === 'p_alisa')!;

  const moved = moveUnitStep(action, 'p_alisa', 1, 0, 0.25, false);
  const after = moved.state.units.find((u) => u.id === 'p_alisa')!;
  assert.ok(moved.movedDistance > 10);
  assert.ok(after.ap < before.ap);
  assert.ok(after.x > before.x);
});

test('holding enemy base uncontested for 2 turns triggers automatic mission victory', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign);

  // Place Alisa inside enemy base with all enemies far away
  const enemyCamp = battle.camps.find((c) => c.isObjective)!;
  battle = {
    ...battle,
    units: battle.units.map((u) => {
      if (u.id === 'p_alisa') return { ...u, x: enemyCamp.x - 10, y: enemyCamp.y };
      if (u.faction === 'imperial') return { ...u, x: 100, y: 100 };
      return u;
    }),
  };

  // Fortifying on the base does NOT instantaneously win — requires holding for 2 turns
  const fortified = captureCamp(battle, 'p_alisa');
  assert.equal(fortified.outcome, 'ongoing');
  assert.equal(
    fortified.units.find((u) => u.id === 'p_alisa')?.stance,
    'crouching',
  );

  // Turn 1 hold completed -> 1/2 turns
  const afterHold1 = advanceBaseCaptureProgress(fortified, 'ardenna');
  assert.equal(afterHold1.outcome, 'ongoing');
  const campAfter1 = afterHold1.camps.find((c) => c.id === enemyCamp.id)!;
  assert.equal(campAfter1.captureFaction, 'ardenna');
  assert.equal(campAfter1.captureTurns, 1);

  // Turn 2 hold completed -> 2/2 turns -> automatic victory!
  const won = advanceBaseCaptureProgress(afterHold1, 'ardenna');
  assert.equal(won.outcome, 'victory');
  assert.equal(won.camps.find((c) => c.id === enemyCamp.id)?.owner, 'ardenna');
  assert.equal(BASE_CAPTURE_TURNS_REQUIRED, 2);

  const result = calculateMissionResult(won, campaign);
  assert.equal(result.outcome, 'victory');
  assert.equal(result.rank, 'S');
  const nextCampaign = applyMissionResultToCampaign(campaign, result);
  assert.equal(nextCampaign.highestUnlockedMission, 1);
  assert.ok(nextCampaign.base.dct > campaign.base.dct);
});

test('enemy holding player base for 2 turns triggers automatic defeat, and clearing resets counter', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign);
  const playerBase = battle.camps.find((c) => c.owner === 'ardenna')!;

  // Move an imperial scout onto player base and pull Ardenna units away
  battle = {
    ...battle,
    units: battle.units.map((u) => {
      if (u.id === 'e1_scout_1') return { ...u, x: playerBase.x, y: playerBase.y };
      if (u.faction === 'ardenna') return { ...u, x: 850, y: 650 };
      return u;
    }),
  };

  // End of Enemy Turn 1 -> 1/2 turns captured
  const afterEnemyTurn1 = startNextPlayerTurn(battle);
  assert.equal(afterEnemyTurn1.outcome, 'ongoing');
  assert.equal(afterEnemyTurn1.camps.find((c) => c.id === playerBase.id)?.captureTurns, 1);

  // If Ardenna contests the base, progress resets to 0
  const contested = advanceBaseCaptureProgress(
    {
      ...afterEnemyTurn1,
      units: afterEnemyTurn1.units.map((u) =>
        u.id === 'p_viktor' ? { ...u, x: playerBase.x + 8, y: playerBase.y } : u,
      ),
    },
    'imperial',
  );
  assert.equal(contested.camps.find((c) => c.id === playerBase.id)?.captureTurns, 0);
  assert.equal(contested.outcome, 'ongoing');

  // If uncontested for 2nd turn -> automatic defeat!
  const lost = startNextPlayerTurn(afterEnemyTurn1);
  assert.equal(lost.outcome, 'defeat');
  assert.ok(lost.defeatReason?.includes('нашу базу'));
});

test('losing Edelweiss triggers defeat outcome cleanly', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign);
  const lancer = battle.units.find((u) => u.id === 'e1_lancer_1')!;
  const tank = battle.units.find((u) => u.id === 'p_edelweiss')!;

  battle = {
    ...battle,
    units: battle.units.map((u) => {
      if (u.id === tank.id) return { ...u, hp: 10 };
      if (u.id === lancer.id) return { ...u, x: tank.x + 120, y: tank.y };
      return u;
    }),
  };

  const res = executeAttack(battle, lancer.id, tank.id, 'primary', () => 0.1);
  assert.equal(res.state.outcome, 'defeat');
  assert.ok(res.state.defeatReason?.includes('Эдельвейс'));
});

test('enemy AI archetypes target appropriately and advance turn back to player', () => {
  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[0], campaign);
  const enemyTurn = startEnemyPhase(battle);
  assert.equal(enemyTurn.phase, 'enemy_turn');

  const decision = computeEnemyDecision(enemyTurn);
  assert.ok(decision !== null);

  let cur = enemyTurn;
  let guard = 0;
  while (cur.phase === 'enemy_turn' && cur.outcome === 'ongoing' && guard < 12) {
    cur = executeEnemyActionStep(cur, () => 0.4);
    guard++;
  }
  assert.equal(cur.phase, 'player_command');
  assert.equal(cur.turn, 2);
});

test('climbing 2nd-floor ladders grants elevation, parapet cover, and high-ground combat bonuses', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign);
  const tower = battle.obstacles.find((o) => o.kind === 'tower')!;
  assert.ok(tower, 'Mission 1 must include a climbable watchtower');

  const basePt = getLadderBasePoint(tower);
  battle = {
    ...battle,
    units: battle.units.map((u) =>
      u.id === 'p_elena' ? { ...u, x: basePt.x, y: basePt.y } : u,
    ),
  };

  const ladderInfo = getClimbableLadder(battle, 'p_elena');
  assert.equal(ladderInfo?.action, 'up');

  const enemy = battle.units.find((u) => u.id === 'e1_scout_1')!;
  const elenaGround = battle.units.find((u) => u.id === 'p_elena')!;
  const groundPreview = computeCombatPreview(
    { ...elenaGround, x: tower.x + tower.w / 2, y: tower.y + tower.h / 2 },
    enemy,
    'primary',
    battle,
  );

  const climbed = climbLadder(battle, 'p_elena');
  const elenaHigh = climbed.units.find((u) => u.id === 'p_elena')!;
  assert.equal(elenaHigh.elevation, 1);
  assert.equal(elenaHigh.platformId, tower.id);
  assert.equal(elenaHigh.inCover, true);

  const highPreview = computeCombatPreview(elenaHigh, enemy, 'primary', climbed);
  assert.equal(highPreview.hasHighGround, true);
  assert.ok(highPreview.expectedDamage > groundPreview.expectedDamage);
  assert.ok(highPreview.hitChance >= groundPreview.hitChance);

  // Can climb back down cleanly
  assert.equal(getClimbableLadder(climbed, 'p_elena')?.action, 'down');
  const descended = climbLadder(climbed, 'p_elena');
  assert.equal(descended.units.find((u) => u.id === 'p_elena')?.elevation, 0);
});

test('crouch and prone stances reduce incoming damage and boost shooter accuracy', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign);
  const enemy = battle.units.find((u) => u.id === 'e1_scout_1')!;
  const viktor = battle.units.find((u) => u.id === 'p_viktor')!;

  battle = {
    ...battle,
    units: battle.units.map((u) =>
      u.id === viktor.id ? { ...u, x: enemy.x - 180, y: enemy.y, inCover: false } : u,
    ),
  };

  const standingViktor = battle.units.find((u) => u.id === viktor.id)!;
  const dmgStanding = computeCombatPreview(enemy, standingViktor, 'primary', battle).expectedDamage;
  const accStanding = computeCombatPreview(standingViktor, enemy, 'primary', battle).hitChance;

  const crouchedState = setUnitStance(battle, viktor.id, 'crouching');
  const crouchedViktor = crouchedState.units.find((u) => u.id === viktor.id)!;
  const dmgCrouch = computeCombatPreview(enemy, crouchedViktor, 'primary', crouchedState).expectedDamage;
  const accCrouch = computeCombatPreview(crouchedViktor, enemy, 'primary', crouchedState).hitChance;

  const proneState = setUnitStance(crouchedState, viktor.id, 'prone');
  const proneViktor = proneState.units.find((u) => u.id === viktor.id)!;
  const dmgProne = computeCombatPreview(enemy, proneViktor, 'primary', proneState).expectedDamage;
  const accProne = computeCombatPreview(proneViktor, enemy, 'primary', proneState).hitChance;

  assert.ok(dmgCrouch < dmgStanding, 'Crouching must reduce incoming damage');
  assert.ok(dmgProne < dmgCrouch, 'Prone must reduce incoming damage more than crouching');
  assert.ok(accCrouch >= accStanding);
  assert.ok(accProne >= accCrouch);
});

test('inventory items heal (medkit), reload+buff (ammo_pack), and plant live landmines', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign);

  // Wound Alisa and spend her secondary ammo
  battle = {
    ...battle,
    units: battle.units.map((u) =>
      u.id === 'p_alisa' ? { ...u, hp: 60, secondaryAmmo: 0, facing: 0 } : u,
    ),
  };

  // Medkit heals HP and consumes item
  const med = useInventoryItem(battle, 'p_alisa', 'medkit');
  assert.equal(med.ok, true);
  const alisaHealed = med.state.units.find((u) => u.id === 'p_alisa')!;
  assert.ok(alisaHealed.hp > 60);
  assert.equal(alisaHealed.inventory.medkit, battle.units.find((u) => u.id === 'p_alisa')!.inventory.medkit - 1);

  // Ammo pack refills secondary ammo and grants +18% attack buff
  const ammo = useInventoryItem(med.state, 'p_alisa', 'ammo_pack');
  assert.equal(ammo.ok, true);
  const alisaReloaded = ammo.state.units.find((u) => u.id === 'p_alisa')!;
  assert.ok(alisaReloaded.secondaryAmmo >= alisaReloaded.secondaryMaxAmmo);
  assert.ok(alisaReloaded.attackBuff >= 0.18);

  // Mine plants a live ground mine that detonates when an enemy moves onto it
  const mined = useInventoryItem(ammo.state, 'p_alisa', 'mine');
  assert.equal(mined.ok, true);
  assert.equal(mined.state.mines.length, 1);
  const mine = mined.state.mines[0];

  const enemyNearMine: typeof mined.state = {
    ...mined.state,
    units: mined.state.units.map((u) =>
      u.id === 'e1_scout_1' ? { ...u, x: mine.x + 48, y: mine.y } : u,
    ),
  };
  const hpBeforeMine = enemyNearMine.units.find((u) => u.id === 'e1_scout_1')!.hp;
  const stepped = moveUnitStep(enemyNearMine, 'e1_scout_1', -1, 0, 0.12, false);
  const enemyAfterMine = stepped.state.units.find((u) => u.id === 'e1_scout_1')!;
  assert.ok(enemyAfterMine.hp < hpBeforeMine, 'Enemy stepping on landmine must take blast damage');
  assert.equal(stepped.state.mines.length, 0, 'Detonated mine must be consumed');
});

test('shooting explosive barrels detonates them and blasts nearby enemies', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign);
  const barrel = battle.obstacles.find((o) => o.explosive)!;
  assert.ok(barrel, 'Mission 1 must include explosive fuel barrels');

  const bx = barrel.x + barrel.w / 2;
  const by = barrel.y + barrel.h / 2;
  battle = {
    ...battle,
    units: battle.units.map((u) => {
      if (u.id === 'p_viktor') return { ...u, x: bx - 160, y: by };
      if (u.id === 'e1_scout_1') return { ...u, x: bx + 35, y: by };
      return u;
    }),
  };

  const hpBefore = battle.units.find((u) => u.id === 'e1_scout_1')!.hp;
  const shot = attackObstacle(battle, 'p_viktor', barrel.id, 'primary', () => 0.2);
  assert.equal(shot.destroyed, true);
  assert.equal(shot.exploded, true);
  assert.equal(shot.state.obstacles.find((o) => o.id === barrel.id)?.destroyed, true);
  assert.ok(
    shot.state.units.find((u) => u.id === 'e1_scout_1')!.hp < hpBefore,
    'Explosive barrel blast must damage nearby enemies',
  );
});

test('adaptive cooperative Enemy AI adapts posture, self-heals, and assists wounded comrades', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign);

  // 1. Player occupies 2nd floor -> AI shifts to high_ground_counter
  const highGroundState = {
    ...battle,
    units: battle.units.map((u) => (u.id === 'p_elena' ? { ...u, elevation: 1 } : u)),
  };
  assert.equal(analyzePlayerTactics(highGroundState).posture, 'high_ground_counter');

  // 2. Player threatens enemy base -> AI shifts to defend_base
  const enemyBase = battle.camps.find((c) => c.owner === 'imperial')!;
  const baseThreatState = {
    ...battle,
    units: battle.units.map((u) =>
      u.id === 'p_alisa' ? { ...u, x: enemyBase.x - 40, y: enemyBase.y } : u,
    ),
  };
  assert.equal(analyzePlayerTactics(baseThreatState).posture, 'defend_base');

  // 3. Critically wounded enemy self-heals with field medkit and goes prone
  let woundedTurn = startEnemyPhase({
    ...battle,
    units: battle.units.map((u) =>
      u.id === 'e1_scout_1' ? { ...u, hp: Math.round(u.maxHp * 0.35) } : u,
    ),
  });
  const selfHealDecision = computeEnemyDecision(woundedTurn);
  assert.equal(selfHealDecision?.enemyId, 'e1_scout_1');
  assert.equal(selfHealDecision?.actionKind, 'self_heal');
  const hpLow = woundedTurn.units.find((u) => u.id === 'e1_scout_1')!.hp;
  const afterSelfHeal = executeEnemyActionStep(woundedTurn, () => 0.4);
  const healedEnemy = afterSelfHeal.units.find((u) => u.id === 'e1_scout_1')!;
  assert.ok(healedEnemy.hp > hpLow, 'Wounded enemy must heal itself with medkit');
  assert.equal(healedEnemy.stance, 'prone');

  // 4. Healthy enemy moves to heal a nearby wounded comrade who has no medkits left!
  const buddyState = startEnemyPhase({
    ...battle,
    units: battle.units.map((u) => {
      if (u.id === 'e1_scout_1') {
        return {
          ...u,
          hp: Math.round(u.maxHp * 0.42),
          x: 780,
          y: 360,
          inventory: { medkit: 0, ammo_pack: 0, mine: 0 },
          actedCountThisTurn: 1, // already acted, needs comrade help
        };
      }
      if (u.id === 'e1_shock_1') {
        return {
          ...u,
          hp: u.maxHp,
          x: 840,
          y: 360,
          inventory: { medkit: 2, ammo_pack: 1, mine: 0 },
        };
      }
      if (u.faction === 'imperial') {
        return { ...u, actedCountThisTurn: 1 };
      }
      return u;
    }),
  });
  // Preserve actedCountThisTurn on scout & others for this controlled buddy-heal check
  const controlledBuddy = {
    ...buddyState,
    units: buddyState.units.map((u) =>
      u.faction === 'imperial' && u.id !== 'e1_shock_1' ? { ...u, actedCountThisTurn: 1 } : u,
    ),
  };
  const buddyDecision = computeEnemyDecision(controlledBuddy);
  assert.equal(buddyDecision?.enemyId, 'e1_shock_1');
  assert.equal(buddyDecision?.actionKind, 'heal_ally');
  assert.equal(buddyDecision?.allyTargetId, 'e1_scout_1');

  const scoutHpBefore = controlledBuddy.units.find((u) => u.id === 'e1_scout_1')!.hp;
  const afterBuddyHeal = executeEnemyActionStep(controlledBuddy, () => 0.4);
  const scoutAfter = afterBuddyHeal.units.find((u) => u.id === 'e1_scout_1')!;
  assert.ok(scoutAfter.hp > scoutHpBefore, 'Comrade must heal wounded ally HP');
  assert.ok(scoutAfter.defenseBuff >= 0.2, 'Comrade must also grant covering defense buff');
});

test('commander orders and base policies apply combat buffs', () => {
  let campaign = createInitialCampaignState();
  campaign = setBasePolicy(campaign, 'counterintel');
  const battle = createBattleState(MISSIONS[0], campaign);
  // Counterintel policy adds +1 starting CP
  assert.equal(battle.maxCp, MISSIONS[0].baseCp + 1);

  const ordered = applyCommanderOrder(battle, 'order_defense', 1);
  assert.equal(ordered.cp, battle.cp - 1);
  const viktor = ordered.units.find((u) => u.id === 'p_viktor')!;
  assert.ok(viktor.defenseBuff >= 0.25);
});

test('3D coordinate conversions and facing alignment stay exact', async () => {
  const {
    facingToRotationY,
    groundHeightAt,
    projectCameraMoveInput,
    threeToWorld,
    worldToThree,
  } = await import('./three/webgl');

  const pt = worldToThree(840, 290, 1200, 760);
  const back = threeToWorld(pt.x, pt.z, 1200, 760);
  assert.ok(Math.abs(back.x - 840) < 1e-6);
  assert.ok(Math.abs(back.y - 290) < 1e-6);

  // Facing +Y (PI/2) must map local +X to (0, 0, +1) -> rotationY = -PI/2
  const rotY = facingToRotationY(Math.PI / 2);
  const fwdX = Math.cos(rotY);
  const fwdZ = -Math.sin(rotY);
  assert.ok(Math.abs(fwdX) < 1e-6);
  assert.ok(Math.abs(fwdZ - 1) < 1e-6);

  // Camera looking east (+X) -> W moves +X, D moves +Z (+Y in engine)
  const wEast = projectCameraMoveInput(1, 0, 1, 0);
  assert.ok(Math.abs(wEast.dx - 1) < 1e-6 && Math.abs(wEast.dy) < 1e-6);
  const dEast = projectCameraMoveInput(0, 1, 1, 0);
  assert.ok(Math.abs(dEast.dx) < 1e-6 && Math.abs(dEast.dy - 1) < 1e-6);

  // Playable arena interior stays grounded at 0 while outer hills elevate
  assert.equal(groundHeightAt(0, 0, 1200, 760, 'valley_bridge'), 0);
  assert.ok(groundHeightAt(85, 65, 1200, 760, 'valley_bridge') > 0);
});

test('tank movement steers gradually instead of snapping and honors speedScale', () => {
  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[0], campaign);
  const action = selectUnitForAction(battle, 'p_edelweiss', campaign);
  const tankBefore = action.units.find((u) => u.id === 'p_edelweiss')!;
  assert.equal(tankBefore.facing, 0);

  // Request a 90-degree south turn for 0.1s: hull must turn gradually (~0.195 rad), never snap to PI/2
  const turnStep = moveUnitStep(action, 'p_edelweiss', 0, 1, 0.1, false, 1);
  const tankTurned = turnStep.state.units.find((u) => u.id === 'p_edelweiss')!;
  assert.ok(tankTurned.facing > 0.1 && tankTurned.facing < 0.35);

  // Throttle speedScale scales forward distance smoothly
  const slowMove = moveUnitStep(action, 'p_edelweiss', 1, 0, 0.1, false, 0.3);
  const fullMove = moveUnitStep(action, 'p_edelweiss', 1, 0, 0.1, false, 1.0);
  assert.ok(slowMove.movedDistance > 0);
  assert.ok(fullMove.movedDistance > slowMove.movedDistance * 2.5);
});

test('firing attacks occasionally trigger character-specific anime battle shouts and emotions', async () => {
  const { pickBattleShout } = await import('./shouts');
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign);
  const elena = battle.units.find((u) => u.id === 'p_elena')!;
  const enemy = battle.units.find((u) => u.id === 'e1_scout_1')!;

  // Deterministic trigger when roll is below threshold
  const shout = pickBattleShout(
    elena,
    { isCritOrKill: false, eventId: 99 },
    () => 0.2,
  );
  assert.ok(shout !== null);
  assert.equal(shout!.emotion, 'focus');
  assert.equal(shout!.speakerName, elena.name);

  // Returns null when roll exceeds probability (so shouts happen occasionally, not every shot)
  const skipped = pickBattleShout(
    elena,
    { isCritOrKill: false, eventId: 100 },
    () => 0.98,
  );
  assert.equal(skipped, null);

  // Executing a real attack populates battle.activeShout cleanly
  battle = {
    ...battle,
    units: battle.units.map((u) =>
      u.id === elena.id ? { ...u, x: enemy.x - 160, y: enemy.y } : u,
    ),
  };
  const fired = executeAttack(battle, elena.id, enemy.id, 'primary', () => 0.15);
  assert.ok(fired.state.activeShout !== null);
  assert.equal(fired.state.activeShout!.unitId, elena.id);
});

test('tank customization parts deduct resources, equip slots, and boost Edelweiss in battle', () => {
  const initial = createInitialCampaignState();
  const baseBattle = createBattleState(MISSIONS[0], initial);
  const baseTank = baseBattle.units.find((u) => u.id === 'p_edelweiss')!;

  const rich = {
    ...initial,
    base: { ...initial.base, dct: 1800, aet: 200 },
  };
  const boughtDozer = purchaseOrEquipTankPart(rich, 'front_dozer');
  assert.equal(boughtDozer.ok, true);
  assert.equal(boughtDozer.campaign.tankCustomization.parts.front, 'front_dozer');
  assert.ok(boughtDozer.campaign.tankCustomization.unlockedParts.includes('front_dozer'));
  assert.ok(boughtDozer.campaign.base.dct < rich.base.dct);

  const boughtOptics = purchaseOrEquipTankPart(boughtDozer.campaign, 'turret_optics');
  assert.equal(boughtOptics.ok, true);
  assert.equal(boughtOptics.campaign.tankCustomization.parts.turret, 'turret_optics');

  const boostedBattle = createBattleState(MISSIONS[0], boughtOptics.campaign);
  const boostedTank = boostedBattle.units.find((u) => u.id === 'p_edelweiss')!;
  assert.ok(boostedTank.maxHp > baseTank.maxHp, 'Dozer blade must increase Edelweiss max HP');
  assert.ok(boostedTank.defense > baseTank.defense, 'Dozer blade must increase Edelweiss defense');
  assert.ok(boostedTank.accuracy > baseTank.accuracy, 'Optics must increase Edelweiss accuracy');
  assert.equal(boostedBattle.tankCustomization.parts.front, 'front_dozer');
});

test('story-unlocked tank skins, emblems, and character uniform skins enforce mission progression', () => {
  const fresh = createInitialCampaignState();
  // Story-locked cosmetics require completed missions
  assert.equal(equipTankSkin(fresh, 'brul_olive').ok, false);
  assert.equal(equipTankEmblem(fresh, 'squad7_wings').ok, false);
  assert.equal(equipCharacterSkin(fresh, 'alisa', 'brul_ranger').ok, false);

  // Starter emblem can be swapped immediately (0 missions required)
  const lionRes = equipTankEmblem(fresh, 'ardenna_lion');
  assert.equal(lionRes.ok, true);
  assert.equal(lionRes.campaign.tankCustomization.emblemId, 'ardenna_lion');

  // After completing 2 chapters, Tier-1 & Tier-2 story skins unlock
  const progressed = {
    ...lionRes.campaign,
    completedMissions: [0, 1],
  };
  const tankSkinRes = equipTankSkin(progressed, 'vallen_ember');
  assert.equal(tankSkinRes.ok, true);
  assert.equal(tankSkinRes.campaign.tankCustomization.skinId, 'vallen_ember');

  const charSkinRes = equipCharacterSkin(tankSkinRes.campaign, 'alisa', 'vallen_foundry');
  assert.equal(charSkinRes.ok, true);
  assert.equal(
    charSkinRes.campaign.roster.find((c) => c.id === 'alisa')?.skinId,
    'vallen_foundry',
  );

  // Battle state inherits both custom tank skin and character uniform skin
  const battle = createBattleState(MISSIONS[0], charSkinRes.campaign);
  assert.equal(battle.tankCustomization.skinId, 'vallen_ember');
  assert.equal(battle.tankCustomization.emblemId, 'ardenna_lion');
  assert.equal(battle.units.find((u) => u.id === 'p_alisa')?.skinId, 'vallen_foundry');
});

test('infantry trauma creates blood decals, bleeding ticks, dismemberment on severe hits, and medkit treatment', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign);
  const elena = battle.units.find((u) => u.id === 'p_elena')!;
  const scoutEnemy = battle.units.find((u) => u.id === 'e1_scout_1')!;

  // Position Elena right in range of enemy infantry for a heavy high-damage hit
  battle = {
    ...battle,
    units: battle.units.map((u) => {
      if (u.id === elena.id) return { ...u, x: scoutEnemy.x - 160, y: scoutEnemy.y };
      if (u.id === scoutEnemy.id) return { ...u, hp: 180, maxHp: 180 };
      return u;
    }),
  };

  const shot = executeAttack(battle, elena.id, scoutEnemy.id, 'primary', () => 0.05);
  const hitEnemy = shot.state.units.find((u) => u.id === scoutEnemy.id)!;
  assert.ok(shot.state.bloodDecals.length > 0, 'Infantry hit must spawn persistent blood decal');
  assert.notEqual(hitEnemy.woundLevel, 'none', 'Damaged infantry must record wound level');
  assert.equal(hitEnemy.bleeding, true, 'Heavy hit must cause active bleeding');

  // Explosive barrel blast right next to weakened infantry must cause dismemberment
  const barrel = shot.state.obstacles.find((o) => o.explosive && !o.destroyed)!;
  const bx = barrel.x + barrel.w / 2;
  const by = barrel.y + barrel.h / 2;
  const blastSetup = {
    ...shot.state,
    units: shot.state.units.map((u) => {
      if (u.id === 'p_viktor') return { ...u, x: bx - 140, y: by, hasFiredThisAction: false };
      if (u.id === scoutEnemy.id) return { ...u, x: bx + 20, y: by, hp: 70, alive: true };
      return u;
    }),
  };
  const blasted = attackObstacle(blastSetup, 'p_viktor', barrel.id, 'primary', () => 0.1);
  const blastedEnemy = blasted.state.units.find((u) => u.id === scoutEnemy.id)!;
  assert.ok(
    blastedEnemy.severedLimbs.length > 0 && blasted.state.severedLimbs.length > 0,
    'Severe explosive trauma must sever a limb and record a SeveredLimbEvent',
  );
  assert.ok(
    blasted.state.effects.some((e) => e.kind === 'dismember'),
    'Severe dismemberment must emit a dismember VFX event',
  );

  // Bleeding ticks down HP on turn transition, and Medkit stops bleeding & heals wound
  const bleedingAlisa = {
    ...battle,
    units: battle.units.map((u) =>
      u.id === 'p_alisa'
        ? { ...u, hp: 90, woundLevel: 'critical' as const, bleeding: true }
        : u,
    ),
  };
  const afterTurnTick = startNextPlayerTurn(bleedingAlisa);
  const alisaAfterBleed = afterTurnTick.units.find((u) => u.id === 'p_alisa')!;
  assert.ok(alisaAfterBleed.hp < 90, 'Bleeding must drain HP on turn start');
  assert.ok(afterTurnTick.bloodDecals.length > bleedingAlisa.bloodDecals.length);

  const treated = useInventoryItem(afterTurnTick, 'p_alisa', 'medkit');
  assert.equal(treated.ok, true);
  const alisaTreated = treated.state.units.find((u) => u.id === 'p_alisa')!;
  assert.equal(alisaTreated.bleeding, false, 'Medkit must stop active bleeding');
  assert.notEqual(alisaTreated.woundLevel, 'critical', 'Medkit must alleviate critical wound');
});

test('regional weather rolls from geographic pools and modifies accuracy, range, and movement', () => {
  const campaign = createInitialCampaignState();
  // Every mission theme rolls from its regional weather pool
  for (const m of MISSIONS) {
    const rolled = rollMissionWeather(m.theme, () => 0.5);
    assert.ok(REGION_WEATHER_POOLS[m.theme].includes(rolled.id));
    assert.ok(m.winConditions.length >= 2);
    assert.ok(m.loseConditions.length >= 2);
    assert.equal(m.sideObjectives.length, 2);
    assert.equal(m.secrets.length, 2);
  }

  // Compare Clear Day vs Fog combat preview & Snow movement speed
  const clearBattle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const fogBattle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'fog' });
  const snowBattle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'snow' });

  const shooterClear = clearBattle.units.find((u) => u.id === 'p_alisa')!;
  const targetClear = clearBattle.units.find((u) => u.id === 'e1_scout_1')!;
  const positionedClear = {
    ...clearBattle,
    units: clearBattle.units.map((u) =>
      u.id === shooterClear.id ? { ...u, x: targetClear.x - 160, y: targetClear.y } : u,
    ),
  };
  const positionedFog = {
    ...fogBattle,
    units: fogBattle.units.map((u) =>
      u.id === shooterClear.id ? { ...u, x: targetClear.x - 160, y: targetClear.y } : u,
    ),
  };
  const clearPreview = computeCombatPreview(
    positionedClear.units.find((u) => u.id === shooterClear.id)!,
    targetClear,
    'primary',
    positionedClear,
  );
  const fogPreview = computeCombatPreview(
    positionedFog.units.find((u) => u.id === shooterClear.id)!,
    positionedFog.units.find((u) => u.id === targetClear.id)!,
    'primary',
    positionedFog,
  );
  assert.ok(fogPreview.hitChance < clearPreview.hitChance, 'Dense fog must reduce hit chance');

  const clearAct = selectUnitForAction(clearBattle, 'p_alisa', campaign);
  const snowAct = selectUnitForAction(snowBattle, 'p_alisa', campaign);
  const clearStep = moveUnitStep(clearAct, 'p_alisa', 1, 0, 0.25, false);
  const snowStep = moveUnitStep(snowAct, 'p_alisa', 1, 0, 0.25, false);
  assert.ok(snowStep.movedDistance < clearStep.movedDistance, 'Snow must slow movement speed');
});

test('hidden map secrets trigger on approach, grant bonuses, and side objectives pay extra rewards', () => {
  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const secret = battle.secrets[0];
  assert.ok(secret && !secret.discovered);

  // Move Alisa directly onto the secret's coordinates
  const movedOntoSecret = {
    ...battle,
    units: battle.units.map((u) =>
      u.id === 'p_alisa'
        ? { ...u, x: secret.x, y: secret.y, elevation: secret.elevation }
        : u,
    ),
  };
  const discovered = checkAndDiscoverSecrets(movedOntoSecret, 'p_alisa');
  assert.equal(discovered.secrets[0].discovered, true);
  assert.equal(discovered.tacticalCounters.secretsFound, 1);
  assert.ok(discovered.effects.some((e) => e.kind === 'secret'));

  // Sync side objectives (e.g., high ground shot) and verify bonus rewards appear in calculateMissionResult
  const withHighGround = syncBattleSideObjectives({
    ...discovered,
    tacticalCounters: {
      ...discovered.tacticalCounters,
      highGroundHits: 2,
    },
    outcome: 'victory',
  });
  const completedObj = withHighGround.sideObjectives.find((s) => s.completed);
  assert.ok(completedObj, 'Side objective must complete when tactical counter meets targetCount');

  const baselineResult = calculateMissionResult({ ...battle, outcome: 'victory' }, campaign);
  const bonusResult = calculateMissionResult(withHighGround, campaign);
  assert.ok(bonusResult.rewardDct > baselineResult.rewardDct);
  assert.ok(bonusResult.rewardExp > baselineResult.rewardExp);
  assert.equal(bonusResult.secretsFoundCount, 1);
  assert.ok(bonusResult.completedSideObjectives.some((o) => o.id === completedObj!.id));
});

test('5-slot + quicksave manager persists mid-battle state cleanly and trophy unlocks grant idempotent rewards', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
  };

  assert.equal(SAVE_SLOT_IDS.length, 6); // quick + 5 numbered slots
  assert.ok(FACTION_CRESTS.ardenna && FACTION_CRESTS.imperial && FACTION_CRESTS.federation);
  assert.ok(TROPHIES.length >= 12);

  const initial = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[1], initial, { weatherOverride: 'rain' });

  // Save to quick slot and slot_3
  saveGameToSlot(
    'quick',
    { screen: 'playing', campaign: initial, battle },
    mockStorage,
  );
  saveGameToSlot(
    'slot_3',
    { screen: 'hub', campaign: initial, battle: null, customLabel: 'Перед штурмом Валлена' },
    mockStorage,
  );

  const loaded = loadAllSaveSlots(mockStorage);
  assert.ok(loaded.quick !== null);
  assert.equal(loaded.quick?.battle?.weather.id, 'rain');
  assert.equal(loaded.quick?.battle?.missionId, MISSIONS[1].id);
  assert.equal(loaded.slot_3?.label, 'Перед штурмом Валлена');
  assert.equal(loaded.slot_1, null);

  deleteSaveSlot('slot_3', mockStorage);
  assert.equal(loadAllSaveSlots(mockStorage).slot_3, null);

  // Trophy unlock grants DCT/EXP once and is idempotent on repeat calls
  const firstUnlock = unlockTrophiesInCampaign(initial, ['trophy_chronicler', 'trophy_first_secret']);
  assert.equal(firstUnlock.newlyUnlocked.length, 2);
  assert.ok(firstUnlock.campaign.base.dct > initial.base.dct);
  assert.ok(firstUnlock.campaign.base.exp > initial.base.exp);
  assert.equal(firstUnlock.campaign.unlockedTrophies.length, 2);

  const duplicateUnlock = unlockTrophiesInCampaign(firstUnlock.campaign, ['trophy_chronicler']);
  assert.equal(duplicateUnlock.newlyUnlocked.length, 0);
  assert.equal(duplicateUnlock.campaign.base.dct, firstUnlock.campaign.base.dct);
});

test('dismemberment occurs ONLY from explosive damage and never from bullet/rifle shots', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const sniper = battle.units.find((u) => u.faction === 'ardenna' && u.unitClass === 'sniper')!;
  const enemy = battle.units.find((u) => u.faction === 'imperial' && !u.isTank)!;

  battle = {
    ...battle,
    obstacles: [],
    units: battle.units.map((u) => {
      if (u.id === sniper.id) return { ...u, x: 400, y: 400, facing: 0, attackPower: 400 };
      if (u.id === enemy.id) return { ...u, x: 520, y: 400, hp: 60, maxHp: 120, armor: 0 };
      return u;
    }),
  };

  battle = selectUnitForAction(battle, sniper.id, campaign);
  const afterRifle = executeAttack(battle, sniper.id, enemy.id, 'primary', () => 0.05).state;
  const deadEnemy = afterRifle.units.find((u) => u.id === enemy.id)!;
  assert.equal(deadEnemy.alive, false);
  assert.equal(deadEnemy.severedLimbs.length, 0, 'Bullet/rifle lethal shot must NEVER sever limbs');
  assert.equal(afterRifle.severedLimbs.length, 0, 'No severed limb events should spawn from bullets');

  let grenadeBattle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const scout = grenadeBattle.units.find((u) => u.faction === 'ardenna' && u.unitClass === 'scout')!;
  const enemy2 = grenadeBattle.units.find((u) => u.faction === 'imperial' && !u.isTank)!;
  grenadeBattle = {
    ...grenadeBattle,
    obstacles: [],
    units: grenadeBattle.units.map((u) => {
      if (u.id === scout.id) return { ...u, x: 400, y: 400, facing: 0, secondaryAmmo: 3 };
      if (u.id === enemy2.id) return { ...u, x: 480, y: 400, hp: 50, maxHp: 120, defense: 0 };
      return u;
    }),
  };
  grenadeBattle = selectUnitForAction(grenadeBattle, scout.id, campaign);
  const afterGrenade = executeAttack(grenadeBattle, scout.id, enemy2.id, 'secondary', () => 0.05).state;
  const blastedEnemy = afterGrenade.units.find((u) => u.id === enemy2.id)!;
  assert.ok(
    blastedEnemy.severedLimbs.length > 0 || afterGrenade.severedLimbs.length > 0,
    'Explosive grenade blast must cause dismemberment on lethal/heavy blast',
  );
});

test('tank can trample enemy infantry, has a per-turn movement cap that resets next turn, and suffers heavy anti-tank damage', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const tank = battle.units.find((u) => u.faction === 'ardenna' && u.isTank)!;
  const enemyInf = battle.units.find((u) => u.faction === 'imperial' && !u.isTank)!;
  const enemyLancer = battle.units.find((u) => u.faction === 'imperial' && u.unitClass === 'lancer')!;
  const enemyValkyria = battle.units.find((u) => u.faction === 'imperial' && u.isValkyriaBeam)!;

  assert.ok(enemyValkyria, 'Mission 1 must include a Valkyria beam adversary for anti-tank balance');
  assert.ok(battle.tankMaxMovePerTurn > 0 && battle.tankTurnMoveRemaining === battle.tankMaxMovePerTurn);

  battle = {
    ...battle,
    obstacles: [],
    units: battle.units.map((u) => {
      if (u.id === tank.id) return { ...u, x: 400, y: 400, facing: 0 };
      if (u.id === enemyInf.id) return { ...u, x: 446, y: 400, hp: 100, maxHp: 100 };
      return u;
    }),
  };

  battle = selectUnitForAction(battle, tank.id, campaign);
  for (let i = 0; i < 6; i++) {
    battle = moveUnitStep(battle, tank.id, 1, 0, 0.12, false).state;
  }
  const crushed = battle.units.find((u) => u.id === enemyInf.id)!;
  assert.equal(crushed.alive, false, 'Tank driving through enemy infantry should trample/crush them');
  assert.ok(
    battle.effects.some((e) => e.kind === 'crush'),
    'Tank trampling should emit a crush visual effect',
  );

  const remainingAfterDrive = battle.tankTurnMoveRemaining;
  assert.ok(remainingAfterDrive < battle.tankMaxMovePerTurn, 'Tank turn move pool must decrease when driving');
  battle = { ...battle, phase: 'player_command', selectedUnitId: null, cp: 8 };
  const reactivated = selectUnitForAction(battle, tank.id, campaign);
  const reactivatedTank = reactivated.units.find((u) => u.id === tank.id)!;
  assert.ok(
    reactivatedTank.ap <= Math.ceil(remainingAfterDrive) + 1,
    'Re-activating tank in the same turn must cap AP to remaining tankTurnMoveRemaining',
  );

  const nextTurn = startNextPlayerTurn(reactivated);
  assert.equal(nextTurn.tankTurnMoveRemaining, nextTurn.tankMaxMovePerTurn);

  const enemyAtTrooper = battle.units.find((u) => u.faction === 'imperial' && (u.antiTankGrenades ?? 0) > 0)!;
  assert.ok(enemyAtTrooper, 'Mission 1 must include an enemy equipped with anti-tank grenades');
  const atBattle = {
    ...battle,
    obstacles: [],
    units: battle.units.map((u) => {
      if (u.id === tank.id) return { ...u, x: 500, y: 500, facing: 0, hp: 700, maxHp: 700 };
      if (u.id === enemyLancer.id) return { ...u, x: 640, y: 500, facing: Math.PI };
      if (u.id === enemyValkyria.id) return { ...u, x: 640, y: 520, facing: Math.PI };
      if (u.id === enemyAtTrooper.id) return { ...u, x: 620, y: 490, facing: Math.PI, secondaryAmmo: 2 };
      return u;
    }),
  };
  const tankTarget = atBattle.units.find((u) => u.id === tank.id)!;
  const lancerUnit = atBattle.units.find((u) => u.id === enemyLancer.id)!;
  const valkyriaUnit = atBattle.units.find((u) => u.id === enemyValkyria.id)!;
  const atTrooperUnit = atBattle.units.find((u) => u.id === enemyAtTrooper.id)!;

  const lancerPreview = computeCombatPreview(lancerUnit, tankTarget, 'primary', atBattle);
  const valkyriaPreview = computeCombatPreview(valkyriaUnit, tankTarget, 'primary', atBattle);
  const atGrenadePreview = computeCombatPreview(atTrooperUnit, tankTarget, 'secondary', atBattle);

  assert.ok(lancerPreview.expectedDamage >= 145, `Lancer should deal heavy AT damage (got ${lancerPreview.expectedDamage})`);
  assert.ok(valkyriaPreview.expectedDamage >= 220, `Valkyria beam should devastate tank (got ${valkyriaPreview.expectedDamage})`);
  assert.equal(valkyriaPreview.isValkyriaBeam, true);
  assert.equal(atGrenadePreview.isAntiTankGrenade, true);
  assert.ok(atGrenadePreview.expectedDamage >= 160, `AT grenade should deal heavy damage to tank (got ${atGrenadePreview.expectedDamage})`);
});

test('obstacles grant +18 armor and +20 evasion cover bonus for both player and enemy units', () => {
  const campaign = createInitialCampaignState();
  const base = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const playerUnit = base.units.find((u) => u.faction === 'ardenna' && u.unitClass === 'scout')!;
  const enemyUnit = base.units.find((u) => u.faction === 'imperial' && !u.isTank)!;

  const openBattle = {
    ...base,
    obstacles: [],
    units: base.units.map((u) => {
      if (u.id === playerUnit.id) return { ...u, x: 300, y: 400, facing: 0 };
      if (u.id === enemyUnit.id) return { ...u, x: 460, y: 400, facing: Math.PI };
      return u;
    }),
  };

  const coverBattle = {
    ...openBattle,
    obstacles: [
      { id: 'sb_enemy', kind: 'sandbag' as const, x: 425, y: 375, w: 18, h: 50, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByFire: true, hp: 80, maxHp: 80 },
      { id: 'sb_player', kind: 'sandbag' as const, x: 320, y: 375, w: 18, h: 50, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByFire: true, hp: 80, maxHp: 80 },
    ],
  };

  const openP = openBattle.units.find((u) => u.id === playerUnit.id)!;
  const openE = openBattle.units.find((u) => u.id === enemyUnit.id)!;
  const coverP = coverBattle.units.find((u) => u.id === playerUnit.id)!;
  const coverE = coverBattle.units.find((u) => u.id === enemyUnit.id)!;

  const openPlayerShot = computeCombatPreview(openP, openE, 'primary', openBattle);
  const coverPlayerShot = computeCombatPreview(coverP, coverE, 'primary', coverBattle);
  assert.equal(coverPlayerShot.targetInCover, true);
  assert.equal(coverPlayerShot.coverArmorBonus, 18);
  assert.equal(coverPlayerShot.coverEvasionBonus, 20);
  assert.ok(coverPlayerShot.expectedDamage < openPlayerShot.expectedDamage, 'Enemy in cover should take less damage');
  assert.ok(coverPlayerShot.hitChance < openPlayerShot.hitChance, 'Enemy in cover should have higher evasion');

  const openEnemyShot = computeCombatPreview(openE, openP, 'primary', openBattle);
  const coverEnemyShot = computeCombatPreview(coverE, coverP, 'primary', coverBattle);
  assert.equal(coverEnemyShot.targetInCover, true);
  assert.equal(coverEnemyShot.coverArmorBonus, 18);
  assert.equal(coverEnemyShot.coverEvasionBonus, 20);
  assert.ok(coverEnemyShot.expectedDamage < openEnemyShot.expectedDamage, 'Player in cover should take less damage');
  assert.ok(coverEnemyShot.hitChance < openEnemyShot.hitChance, 'Player in cover should have higher evasion');
});

test('player infantry can build sandbag cover and tank ramming wooden structures spawns physics wood debris', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const scout = battle.units.find((u) => u.faction === 'ardenna' && u.unitClass === 'scout')!;
  const tank = battle.units.find((u) => u.faction === 'ardenna' && u.isTank)!;

  battle = {
    ...battle,
    obstacles: [
      {
        id: 'wood_hut_test',
        kind: 'building',
        x: 645,
        y: 370,
        w: 60,
        h: 60,
        blocksMovement: true,
        blocksSight: true,
        grantsCover: true,
        destructibleByTank: true,
        destructibleByFire: true,
        isWooden: true,
        hp: 120,
        maxHp: 120,
        label: 'Деревянный сарай',
      },
    ],
    units: battle.units.map((u) => {
      if (u.id === scout.id) return { ...u, x: 300, y: 400, facing: 0 };
      if (u.id === tank.id) return { ...u, x: 590, y: 400, facing: 0 };
      return u;
    }),
  };

  battle = selectUnitForAction(battle, scout.id, campaign);
  assert.equal(canBuildCover(battle, scout.id), true);
  const initialObstacleCount = battle.obstacles.length;
  const kitsBefore = battle.units.find((u) => u.id === scout.id)!.inventory.sandbag_kit ?? 0;
  const apBefore = battle.units.find((u) => u.id === scout.id)!.ap;

  const built = buildCover(battle, scout.id);
  assert.equal(built.ok, true);
  assert.ok(built.obstacleId);
  assert.equal(built.state.obstacles.length, initialObstacleCount + 1);
  const builtObs = built.state.obstacles.find((o) => o.id === built.obstacleId)!;
  assert.equal(builtObs.kind, 'sandbag');
  assert.equal(builtObs.grantsCover, true);
  assert.equal(built.state.units.find((u) => u.id === scout.id)!.ap, apBefore - 25);
  assert.equal(built.state.units.find((u) => u.id === scout.id)!.inventory.sandbag_kit, kitsBefore - 1);

  let ramBattle = {
    ...built.state,
    phase: 'player_command' as typeof built.state.phase,
    selectedUnitId: null as string | null,
    cp: 8,
  };
  ramBattle = selectUnitForAction(ramBattle, tank.id, campaign);
  for (let i = 0; i < 8; i++) {
    ramBattle = moveUnitStep(ramBattle, tank.id, 1, 0, 0.14, false).state;
  }
  const smashedHut = ramBattle.obstacles.find((o) => o.id === 'wood_hut_test')!;
  assert.equal(smashedHut.destroyed, true, 'Tank ramming wooden building must demolish it');
  assert.ok(ramBattle.woodDebrisEvents.length > 0, 'Wooden building smash must emit physics WoodDebrisEvent');
  assert.ok(ramBattle.effects.some((e) => e.kind === 'wood_smash'));
});

test('explosive barrel detonation creates a persistent crater granting infantry cover and penalizing tanks', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const shooter = battle.units.find((u) => u.faction === 'ardenna' && u.unitClass === 'scout')!;
  const tank = battle.units.find((u) => u.faction === 'ardenna' && u.isTank)!;
  const enemy = battle.units.find((u) => u.faction === 'imperial' && !u.isTank)!;

  battle = {
    ...battle,
    obstacles: [
      {
        id: 'test_barrel',
        kind: 'barrel',
        x: 500,
        y: 400,
        w: 24,
        h: 24,
        blocksMovement: true,
        blocksSight: false,
        grantsCover: false,
        destructibleByFire: true,
        explosive: true,
        hp: 20,
        maxHp: 20,
      },
    ],
    units: battle.units.map((u) => {
      if (u.id === shooter.id) return { ...u, x: 420, y: 400, facing: 0 };
      if (u.id === tank.id) return { ...u, x: 240, y: 400, facing: 0 };
      if (u.id === enemy.id) return { ...u, x: 640, y: 400, facing: Math.PI };
      return u;
    }),
  };

  battle = selectUnitForAction(battle, shooter.id, campaign);
  const afterBlast = attackObstacle(battle, shooter.id, 'test_barrel', 'primary', () => 0.1).state;
  assert.equal(afterBlast.craters.length, 1, 'Detonating an explosive barrel must create a crater');
  const crater = afterBlast.craters[0];

  const infInCraterState = {
    ...afterBlast,
    units: afterBlast.units.map((u) =>
      u.id === shooter.id ? { ...u, x: crater.x, y: crater.y } : u,
    ),
  };
  const infUnit = infInCraterState.units.find((u) => u.id === shooter.id)!;
  const enemyInCraterTest = infInCraterState.units.find((u) => u.id === enemy.id)!;
  assert.equal(isUnitInCrater(infUnit, infInCraterState.craters), true);
  const previewVsInfInCrater = computeCombatPreview(enemyInCraterTest, infUnit, 'primary', infInCraterState);
  assert.equal(previewVsInfInCrater.targetInCover, true, 'Infantry inside crater must receive cover');

  const tankOpenState = {
    ...afterBlast,
    units: afterBlast.units.map((u) => {
      if (u.id === tank.id) return { ...u, x: 350, y: 400, facing: 0 };
      if (u.id === enemy.id) return { ...u, x: 560, y: 400, facing: Math.PI };
      return u;
    }),
  };
  const tankCraterState = {
    ...tankOpenState,
    units: tankOpenState.units.map((u) => {
      if (u.id === tank.id) return { ...u, x: crater.x, y: crater.y, facing: 0 };
      if (u.id === enemy.id) return { ...u, x: crater.x + 210, y: crater.y, facing: Math.PI };
      return u;
    }),
  };

  const openTankShot = computeCombatPreview(
    tankOpenState.units.find((u) => u.id === tank.id)!,
    tankOpenState.units.find((u) => u.id === enemy.id)!,
    'primary',
    tankOpenState,
  );
  const craterTankShot = computeCombatPreview(
    tankCraterState.units.find((u) => u.id === tank.id)!,
    tankCraterState.units.find((u) => u.id === enemy.id)!,
    'primary',
    tankCraterState,
  );
  assert.equal(craterTankShot.tankInCrater, true);
  assert.ok(craterTankShot.hitChance < openTankShot.hitChance, 'Tank in crater must suffer accuracy penalty');

  const tankOpenReady = selectUnitForAction(
    { ...tankOpenState, phase: 'player_command', selectedUnitId: null },
    tank.id,
    campaign,
  );
  const tankCraterReady = selectUnitForAction(
    { ...tankCraterState, phase: 'player_command', selectedUnitId: null },
    tank.id,
    campaign,
  );
  const tankOpenMove = moveUnitStep(tankOpenReady, tank.id, 1, 0, 0.2, false).state;
  const tankCraterMove = moveUnitStep(tankCraterReady, tank.id, 1, 0, 0.2, false).state;
  const openDx = tankOpenMove.units.find((u) => u.id === tank.id)!.x - 350;
  const craterDx = tankCraterMove.units.find((u) => u.id === tank.id)!.x - crater.x;
  assert.ok(craterDx < openDx * 0.7, 'Tank driving in crater must move significantly slower');
});

test('dual-faction morale scales survivability on kills for both player and enemy sides, and all enemies have dossiers', () => {
  const campaign = createInitialCampaignState();

  for (const mission of MISSIONS) {
    for (const enemyDef of mission.enemies) {
      assert.ok(enemyDef.name && enemyDef.name.trim().length > 2, `Enemy ${enemyDef.id} missing personal name`);
      assert.ok(enemyDef.rank && enemyDef.rank.trim().length > 2, `Enemy ${enemyDef.id} missing rank`);
      assert.ok(enemyDef.bio && enemyDef.bio.trim().length > 12, `Enemy ${enemyDef.id} missing biography`);
    }
  }

  const baseBonus = getMoraleSurvivabilityBonus(50);
  const highBonus = getMoraleSurvivabilityBonus(95);
  assert.equal(baseBonus.reductionPct, 0);
  assert.ok(highBonus.reductionPct >= 25 && highBonus.armorBonus >= 12 && highBonus.evasionBonus >= 8);

  const battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const playerUnit = battle.units.find((u) => u.faction === 'ardenna' && u.unitClass === 'scout')!;
  const enemyUnit = battle.units.find((u) => u.faction === 'imperial' && !u.isTank)!;

  const neutralMoraleBattle = {
    ...battle,
    obstacles: [],
    morale: { ardenna: 50, imperial: 50 },
    units: battle.units.map((u) => {
      if (u.id === playerUnit.id) return { ...u, x: 400, y: 400, facing: 0 };
      if (u.id === enemyUnit.id) return { ...u, x: 520, y: 400, facing: Math.PI };
      return u;
    }),
  };

  const highPlayerMoraleBattle = { ...neutralMoraleBattle, morale: { ardenna: 95, imperial: 50 } };
  const highEnemyMoraleBattle = { ...neutralMoraleBattle, morale: { ardenna: 50, imperial: 95 } };

  const pNeutral = neutralMoraleBattle.units.find((u) => u.id === playerUnit.id)!;
  const eNeutral = neutralMoraleBattle.units.find((u) => u.id === enemyUnit.id)!;

  const dmgToPlayerBase = computeCombatPreview(eNeutral, pNeutral, 'primary', neutralMoraleBattle);
  const dmgToPlayerHigh = computeCombatPreview(eNeutral, pNeutral, 'primary', highPlayerMoraleBattle);
  assert.ok(dmgToPlayerHigh.moraleDamageReductionPct >= 25);
  assert.ok(dmgToPlayerHigh.expectedDamage < dmgToPlayerBase.expectedDamage);

  const dmgToEnemyBase = computeCombatPreview(pNeutral, eNeutral, 'primary', neutralMoraleBattle);
  const dmgToEnemyHigh = computeCombatPreview(pNeutral, eNeutral, 'primary', highEnemyMoraleBattle);
  assert.ok(dmgToEnemyHigh.moraleDamageReductionPct >= 25);
  assert.ok(dmgToEnemyHigh.expectedDamage < dmgToEnemyBase.expectedDamage);
});

test('AI-vs-AI demo attract mode step advances battle cleanly across turns', () => {
  const campaign = createInitialCampaignState();
  let demo = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const initialLogs = demo.logs.length;

  for (let i = 0; i < 12; i++) {
    demo = executeDemoBattleStep(demo, campaign, () => 0.25);
  }
  assert.ok(demo.logs.length > initialLogs, 'Demo battle steps should produce active combat log events');
  assert.ok(demo.units.some((u) => u.actedCountThisTurn > 0 || u.hp < u.maxHp || !u.alive));
});

test('all characters start with 70 AP and 50% hit chance, scaling +10 AP and +2% accuracy up to Rank 20', () => {
  let campaign = createInitialCampaignState();
  assert.equal(MAX_CHARACTER_LEVEL, 20);
  assert.equal(BASE_STARTING_AP, 70);
  assert.equal(AP_PER_LEVEL, 10);
  assert.equal(BASE_STARTING_ACCURACY, 50);
  assert.equal(ACCURACY_PER_LEVEL, 2);

  for (const char of campaign.roster) {
    assert.equal(char.level, 1);
    assert.equal(char.baseAp, 70, `${char.id} must start with 70 AP`);
    assert.equal(char.baseAccuracy, 50, `${char.id} must start with 50% base accuracy`);
  }

  // Open-ground clear-day Rank 1 hit chance must be exactly 50%
  const checkHitAtLevel = (camp: typeof campaign) => {
    const b = createBattleState(MISSIONS[0], camp, { weatherOverride: 'clear_day' });
    const scout = b.units.find((u) => u.id === 'p_alisa')!;
    const enemy = b.units.find((u) => u.faction === 'imperial' && !u.isTank)!;
    const open = {
      ...b,
      obstacles: [],
      units: b.units.map((u) => {
        if (u.id === scout.id) return { ...u, x: 400, y: 400, facing: 0 };
        if (u.id === enemy.id) return { ...u, x: 520, y: 400, facing: Math.PI };
        return u;
      }),
    };
    return computeCombatPreview(
      open.units.find((u) => u.id === scout.id)!,
      open.units.find((u) => u.id === enemy.id)!,
      'primary',
      open,
    ).hitChance;
  };

  assert.equal(checkHitAtLevel(campaign), 50, 'Rank 1 player hit chance in open clear weather must be 50%');

  // Give abundant EXP and level Alisa all the way from Rank 1 to Rank 20
  campaign = { ...campaign, base: { ...campaign.base, exp: 100_000 } };
  for (let expectedLvl = 2; expectedLvl <= 20; expectedLvl++) {
    const res = levelUpCharacter(campaign, 'alisa');
    assert.equal(res.ok, true, `Level up to rank ${expectedLvl} must succeed`);
    campaign = res.campaign;
    const alisa = campaign.roster.find((c) => c.id === 'alisa')!;
    assert.equal(alisa.level, expectedLvl);
    assert.equal(alisa.baseAp, 70 + (expectedLvl - 1) * 10);
    assert.equal(alisa.baseAccuracy, 50 + (expectedLvl - 1) * 2);
    if (expectedLvl === 2 || expectedLvl === 10 || expectedLvl === 20) {
      assert.equal(
        checkHitAtLevel(campaign),
        50 + (expectedLvl - 1) * 2,
        `Rank ${expectedLvl} hit chance must be ${50 + (expectedLvl - 1) * 2}%`,
      );
    }
  }

  // Rank 21 must be rejected
  const overCap = levelUpCharacter(campaign, 'alisa');
  assert.equal(overCap.ok, false, 'Cannot level beyond Rank 20');
  assert.equal(overCap.campaign.roster.find((c) => c.id === 'alisa')!.level, 20);
  assert.equal(overCap.campaign.roster.find((c) => c.id === 'alisa')!.baseAp, 260);
  assert.equal(overCap.campaign.roster.find((c) => c.id === 'alisa')!.baseAccuracy, 88);
});

test('12-mission expanded campaign has larger maps, 12 unique themes (incl. naval battleship & sky airship), 3 urban quarters, and manga briefings for every chapter', () => {
  assert.equal(MISSIONS.length, 12, 'Campaign must contain 12 missions');
  const uniqueThemes = new Set(MISSIONS.map((m) => m.theme));
  assert.equal(uniqueThemes.size, 12, 'All 12 missions must have unique location themes');
  assert.ok(uniqueThemes.has('naval_dreadnought'), 'Campaign must include a Naval Battleship mission');
  assert.ok(uniqueThemes.has('sky_airship'), 'Campaign must include a Sky Airship mission');

  // Every mission map must be expanded (larger tactical scale >= 1550x980)
  for (const m of MISSIONS) {
    assert.ok(
      m.width >= 1550 && m.height >= 980,
      `Mission ${m.id} must have expanded dimensions (got ${m.width}x${m.height})`,
    );
  }

  // Verify the 3 urban missions have multi-block European city quarters
  const urbanThemes = ['brul_city', 'osthaven_urban', 'eisengrad_capital'] as const;
  for (const theme of urbanThemes) {
    const m = MISSIONS.find((x) => x.theme === theme);
    assert.ok(m, `Urban theme ${theme} must exist in campaign`);
    const buildings = m!.obstacles.filter((o) => o.kind === 'building');
    assert.ok(
      buildings.length >= 8,
      `Urban city-quarter mission ${m!.id} must contain at least 8 building blocks (got ${buildings.length})`,
    );
  }

  // Every mission 0..11 must have a pre-mission manga briefing scene with >= 5 dialogue panels
  for (let i = 0; i < MISSIONS.length; i++) {
    const preScene = STORY_SCENES.find((s) => s.missionIndex === i && s.timing === 'pre');
    assert.ok(preScene, `Mission index ${i} must have a pre-mission manga briefing scene`);
    assert.ok(
      preScene!.lines.length >= 5,
      `Manga briefing for mission ${i} must have at least 5 dialogue panels`,
    );
  }
});

test('terrain geomorphing: playable rolling relief, flat naval/airship decks, and live explosion crater bowl + rim deformation', async () => {
  const {
    groundHeightAt,
    craterDisplacementAt,
    craterScorchAt,
    worldToThree,
  } = await import('./three/webgl');
  // Valley bridge playable flank has gentle non-zero rolling geomorphology while origin stays 0
  assert.equal(groundHeightAt(0, 0, 1656, 1034, 'valley_bridge'), 0);
  const flankH = groundHeightAt(22, 18, 1656, 1034, 'valley_bridge');
  assert.notEqual(flankH, 0, 'Playable land flanks must exhibit smooth geomorphological relief');

  // Naval & Sky Airship decks stay engineered flat (0) without craters
  assert.equal(groundHeightAt(22, 18, 1720, 1040, 'naval_dreadnought'), 0);
  assert.equal(groundHeightAt(-28, 24, 1760, 1060, 'sky_airship'), 0);

  // Live explosion crater geomorphing carves a recessed bowl at crater center and raises a blast rim
  const crater = { x: 860, y: 520, radius: 42 };
  const cXZ = worldToThree(crater.x, crater.y, 1656, 1034);
  const centerDisp = craterDisplacementAt(cXZ.x, cXZ.z, 1656, 1034, [crater]);
  const rimDisp = craterDisplacementAt(cXZ.x + 4.1, cXZ.z, 1656, 1034, [crater]);
  const farDisp = craterDisplacementAt(cXZ.x + 25, cXZ.z, 1656, 1034, [crater]);
  assert.ok(centerDisp < -0.5, `Crater center must depress terrain (got ${centerDisp})`);
  assert.ok(rimDisp > 0.05, `Crater rim must raise blast earth (got ${rimDisp})`);
  assert.equal(farDisp, 0, 'Distant vertices outside crater radius must be unaffected');
  assert.ok(craterScorchAt(cXZ.x, cXZ.z, 1656, 1034, [crater]) > 0.9, 'Crater center must be heavily scorched');
});

test('cheat system: master switch gating, passive battle cheats (God Mode, Infinite AP/CP, 100% Acc, One-Hit Kill)', () => {
  const baseCampaign = createInitialCampaignState();
  assert.deepEqual(baseCampaign.cheats, DEFAULT_CHEATS);
  assert.equal(isCheatActive(baseCampaign.cheats, 'godMode'), false);

  // Turning a flag on with master toggle manually turned off must keep isCheatActive false
  const toggledThenDisabled = setCheatsEnabled(toggleCheatFlag(baseCampaign, 'godMode'), false);
  assert.equal(toggledThenDisabled.cheats?.godMode, true);
  assert.equal(toggledThenDisabled.cheats?.enabled, false);
  assert.equal(isCheatActive(toggledThenDisabled.cheats, 'godMode'), false);

  // Turn all 5 passive cheats on
  let cheatCampaign = setCheatsEnabled(baseCampaign, true);
  cheatCampaign = toggleCheatFlag(cheatCampaign, 'godMode');
  cheatCampaign = toggleCheatFlag(cheatCampaign, 'infiniteAp');
  cheatCampaign = toggleCheatFlag(cheatCampaign, 'infiniteCp');
  cheatCampaign = toggleCheatFlag(cheatCampaign, 'perfectAccuracy');
  cheatCampaign = toggleCheatFlag(cheatCampaign, 'oneHitKill');

  let battle = createBattleState(MISSIONS[0], cheatCampaign, { weatherOverride: 'fog' });
  const scout = battle.units.find((u) => u.faction === 'ardenna' && u.unitClass === 'scout')!;
  const tank = battle.units.find((u) => u.faction === 'ardenna' && u.isTank)!;
  const enemy = battle.units.find((u) => u.faction === 'imperial' && !u.isTank)!;

  // 1) Infinite CP: selecting unit & applying order cost 0 CP
  const cpBefore = battle.cp;
  battle = applyCommanderOrder(battle, 'order_defense', 1);
  assert.equal(battle.cp, cpBefore, 'Infinite CP cheat must make commander orders cost 0 CP');

  battle = selectUnitForAction(battle, scout.id, cheatCampaign);
  assert.equal(battle.cp, cpBefore, 'Infinite CP cheat must make unit selection cost 0 CP');

  // 2) Infinite AP: movement & building cover do not drain AP
  const apBeforeMove = battle.units.find((u) => u.id === scout.id)!.ap;
  battle = moveUnitStep(battle, scout.id, 1, 0, 0.25, false).state;
  assert.equal(
    battle.units.find((u) => u.id === scout.id)!.ap,
    apBeforeMove,
    'Infinite AP cheat must prevent AP drain while moving',
  );
  const built = buildCover(battle, scout.id);
  assert.equal(built.ok, true);
  assert.equal(
    built.state.units.find((u) => u.id === scout.id)!.ap,
    apBeforeMove,
    'Infinite AP cheat must prevent AP drain when building cover',
  );

  // Tank driving budget cap is also lifted under Infinite AP
  let tankBattle: typeof battle = { ...built.state, phase: 'player_command', selectedUnitId: null };
  tankBattle = selectUnitForAction(tankBattle, tank.id, cheatCampaign);
  const tankRemainBefore = tankBattle.tankTurnMoveRemaining;
  tankBattle = moveUnitStep(tankBattle, tank.id, 1, 0, 0.3, false).state;
  assert.equal(
    tankBattle.tankTurnMoveRemaining,
    tankRemainBefore,
    'Infinite AP cheat must prevent tank turn driving cap drain',
  );

  // 3) 100% Accuracy + One-Hit Kill + God Mode
  const combatSetup: typeof battle = {
    ...battle,
    obstacles: [],
    units: battle.units.map((u) => {
      if (u.id === scout.id) return { ...u, x: 400, y: 400, facing: 0, hp: 180, maxHp: 180, bleeding: true };
      if (u.id === enemy.id) return { ...u, x: 520, y: 400, facing: Math.PI, hp: 900, maxHp: 900 };
      return u;
    }),
  };
  const sUnit = combatSetup.units.find((u) => u.id === scout.id)!;
  const eUnit = combatSetup.units.find((u) => u.id === enemy.id)!;

  // Player preview & shot: 100% hit chance & 9999 lethal damage
  const playerPreview = computeCombatPreview(sUnit, eUnit, 'primary', combatSetup);
  assert.equal(playerPreview.hitChance, 100, 'Perfect Accuracy cheat must guarantee 100% hit chance');
  assert.equal(playerPreview.expectedDamage, 9999, 'One-Hit Kill cheat must deal 9999 expected damage');

  const afterPlayerShot = executeAttack(combatSetup, scout.id, enemy.id, 'primary', () => 0.99);
  assert.equal(afterPlayerShot.killed, true, 'One-Hit Kill + 100% Accuracy must instantly eliminate target even on 0.99 roll');
  assert.equal(afterPlayerShot.state.units.find((u) => u.id === enemy.id)!.alive, false);

  // Enemy shot against Ardenna under God Mode deals 0 damage and bleeding does not drain HP
  const enemyPreview = computeCombatPreview(eUnit, sUnit, 'primary', combatSetup);
  assert.equal(enemyPreview.expectedDamage, 0, 'God Mode preview against Ardenna must be 0 damage');

  const afterEnemyShot = executeAttack(combatSetup, enemy.id, scout.id, 'primary', () => 0.01);
  assert.equal(afterEnemyShot.damageDealt, 0, 'God Mode must negate enemy weapon damage');
  assert.equal(afterEnemyShot.state.units.find((u) => u.id === scout.id)!.hp, 180);

  const afterNextTurn = startNextPlayerTurn(combatSetup);
  assert.equal(
    afterNextTurn.units.find((u) => u.id === scout.id)!.hp,
    180,
    'God Mode must prevent bleeding damage on Ardenna units',
  );
});

test('cheat system: instant campaign & battle actions + classic cheat code parser', () => {
  const initial = createInitialCampaignState();

  const rich = applyCheatResources(initial);
  assert.equal(rich.base.dct, initial.base.dct + 10000);
  assert.equal(rich.base.aet, initial.base.aet + 500);
  assert.equal(rich.base.exp, initial.base.exp + 5000);
  assert.equal(rich.cheats?.enabled, true);

  const unlocked = applyCheatUnlockAll(initial);
  assert.equal(unlocked.highestUnlockedMission, MISSIONS.length - 1);
  assert.equal(unlocked.completedMissions.length, MISSIONS.length);
  assert.ok(unlocked.tankCustomization.unlockedParts.length >= 6);

  const maxed = applyCheatMaxSquadRank(initial);
  for (const member of maxed.roster) {
    assert.equal(member.level, MAX_CHARACTER_LEVEL);
    assert.equal(member.baseAp, BASE_STARTING_AP + (MAX_CHARACTER_LEVEL - 1) * AP_PER_LEVEL);
    assert.equal(member.baseAccuracy, BASE_STARTING_ACCURACY + (MAX_CHARACTER_LEVEL - 1) * ACCURACY_PER_LEVEL);
  }

  // Battle refill & instant victory
  let battle = createBattleState(MISSIONS[0], initial);
  const firstUnit = battle.units.find((u) => u.faction === 'ardenna')!;
  battle = {
    ...battle,
    cp: 1,
    units: battle.units.map((u) =>
      u.id === firstUnit.id ? { ...u, hp: 10, ap: 0, bleeding: true, woundLevel: 'critical' } : u,
    ),
  };
  const synced = syncBattleCheats(battle, { ...DEFAULT_CHEATS, enabled: true, infiniteAp: true, infiniteCp: true });
  assert.equal(synced.cp, battle.maxCp);
  assert.equal(synced.units.find((u) => u.id === firstUnit.id)!.ap, firstUnit.maxAp);

  const refilled = applyBattleCheatRefill(battle);
  const restoredUnit = refilled.units.find((u) => u.id === firstUnit.id)!;
  assert.equal(restoredUnit.hp, restoredUnit.maxHp);
  assert.equal(restoredUnit.ap, restoredUnit.maxAp);
  assert.equal(restoredUnit.bleeding, false);
  assert.equal(restoredUnit.woundLevel, 'none');
  assert.equal(refilled.cp, refilled.maxCp);

  const won = applyBattleCheatInstantVictory(refilled);
  assert.equal(won.outcome, 'victory');
  assert.equal(won.phase, 'player_command');

  // Cheat code parser
  assert.equal(parseCheatCode('godmode'), 'godMode');
  assert.equal(parseCheatCode('  IDDQD '), 'godMode');
  assert.equal(parseCheatCode('GOLD'), 'resources');
  assert.equal(parseCheatCode('max_rank'), 'maxRank');
  assert.equal(parseCheatCode('UNLOCKALL'), 'unlockAll');
  assert.equal(parseCheatCode('VICTORY'), 'victory');
  assert.equal(parseCheatCode('ARDENNA'), 'enableAll');
  assert.equal(parseCheatCode('unknown_code_xyz'), null);
});

test('multi-level elevation plateaus & ramps: continuous slope climb, cliff blocking, and multi-tier high-ground bonus', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const scout = battle.units.find((u) => u.faction === 'ardenna' && u.unitClass === 'scout')!;
  const enemy = battle.units.find((u) => u.faction === 'imperial' && !u.isTank)!;

  const testObstacles = [
    {
      id: 'plat_1',
      kind: 'plateau' as const,
      x: 400,
      y: 250,
      w: 220,
      h: 180,
      elevationLevel: 1,
      blocksMovement: false,
      blocksSight: false,
      grantsCover: false,
    },
    {
      id: 'ramp_0_1',
      kind: 'ramp' as const,
      x: 320,
      y: 300,
      w: 84,
      h: 72,
      rampFrom: 0,
      rampTo: 1,
      rampDir: 'east' as const,
      blocksMovement: false,
      blocksSight: false,
      grantsCover: false,
    },
    {
      id: 'plat_2',
      kind: 'plateau' as const,
      x: 460,
      y: 280,
      w: 120,
      h: 120,
      elevationLevel: 2,
      blocksMovement: false,
      blocksSight: false,
      grantsCover: false,
    },
  ];

  // Continuous elevation checks
  assert.equal(getContinuousTerrainLevelAt(200, 336, testObstacles).level, 0);
  const midRampLevel = getContinuousTerrainLevelAt(362, 336, testObstacles).level;
  assert.ok(midRampLevel > 0.4 && midRampLevel < 0.6, `Expected ~0.5 on mid-ramp, got ${midRampLevel}`);
  assert.equal(getContinuousTerrainLevelAt(430, 336, testObstacles).level, 1);
  assert.equal(getContinuousTerrainLevelAt(500, 336, testObstacles).level, 2);
  assert.equal(getTerrainElevationTierAt(500, 336, testObstacles), 2);

  // Sheer cliff edge blocks walking directly from Level 0 (x=392, y=260) onto Level 1 (x=408, y=260)
  assert.equal(isBlockedByElevationCliff(392, 260, 408, 260, testObstacles), true);
  // Ramp allows smooth transition from Level 0 (x=315, y=336) onto ramp (x=328, y=336)
  assert.equal(isBlockedByElevationCliff(315, 336, 328, 336, testObstacles), false);

  // Drive/walk scout smoothly up the ramp from ground onto Level 1 plateau
  battle = {
    ...battle,
    obstacles: testObstacles,
    units: battle.units.map((u) => {
      if (u.id === scout.id) return { ...u, x: 310, y: 336, elevation: 0, ap: 200, maxAp: 200 };
      if (u.id === enemy.id) return { ...u, x: 680, y: 336, elevation: 0 };
      return u;
    }),
  };
  battle = selectUnitForAction(battle, scout.id, campaign);
  battle = {
    ...battle,
    units: battle.units.map((u) => (u.id === scout.id ? { ...u, ap: 220, maxAp: 220 } : u)),
  };
  for (let i = 0; i < 18; i++) {
    battle = moveUnitStep(battle, scout.id, 1, 0, 0.08, false).state;
  }
  const climbedScout = battle.units.find((u) => u.id === scout.id)!;
  assert.ok(climbedScout.x >= 400, `Scout should have ascended east ramp onto plateau (x=${climbedScout.x})`);
  assert.equal(climbedScout.elevation, 1, 'Scout on Level 1 plateau must automatically have elevation=1');

  // Compare Level 0 vs Level 1 vs Level 2 high-ground combat bonuses
  const groundShooter = { ...climbedScout, x: 430, y: 336, elevation: 0 };
  const tier1Shooter = { ...climbedScout, x: 430, y: 336, elevation: 1 };
  const tier2Shooter = { ...climbedScout, x: 500, y: 336, elevation: 2 };
  const targetEnemy = battle.units.find((u) => u.id === enemy.id)!;

  const p0 = computeCombatPreview(groundShooter, targetEnemy, 'primary', battle);
  const p1 = computeCombatPreview(tier1Shooter, targetEnemy, 'primary', battle);
  const p2 = computeCombatPreview(tier2Shooter, targetEnemy, 'primary', battle);
  assert.equal(p0.hasHighGround, false);
  assert.equal(p1.hasHighGround, true);
  assert.equal(p2.hasHighGround, true);
  assert.equal(p2.elevationDiff, 2);
  assert.ok(p1.expectedDamage > p0.expectedDamage, 'Level 1 high ground must boost damage');
  assert.ok(p2.expectedDamage > p1.expectedDamage, 'Level 2 summit must boost damage beyond Level 1');
  assert.ok(p2.hitChance >= p1.hitChance, 'Level 2 summit must grant >= accuracy of Level 1');
});

test('enterable multi-story buildings: walk/key enter, 2nd floor stairs, fortified cover, window LOS, and tank block', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const scout = battle.units.find((u) => u.faction === 'ardenna' && u.unitClass === 'scout')!;
  const tank = battle.units.find((u) => u.faction === 'ardenna' && u.isTank)!;
  const enemy = battle.units.find((u) => u.faction === 'imperial' && !u.isTank)!;

  const house = {
    id: 'test_house',
    kind: 'building' as const,
    x: 400,
    y: 260,
    w: 112,
    h: 92,
    elevationLevel: 0,
    enterable: true,
    doorSide: 'south' as const,
    floors: 2 as const,
    blocksMovement: true,
    blocksSight: true,
    grantsCover: true,
    label: 'Тестовый каменный дом',
  };
  const door = getBuildingDoorway(house);
  assert.ok(door);

  battle = {
    ...battle,
    obstacles: [house],
    units: battle.units.map((u) => {
      if (u.id === scout.id) {
        return { ...u, x: door.outsideX, y: door.outsideY, elevation: 0, insideBuildingId: null, buildingFloor: 0 };
      }
      if (u.id === tank.id) {
        return { ...u, x: door.outsideX, y: door.outsideY + 25, elevation: 0 };
      }
      if (u.id === enemy.id) {
        return { ...u, x: 640, y: 310, elevation: 0, insideBuildingId: null };
      }
      return u;
    }),
  };

  // Tank cannot enter buildings
  assert.equal(getBuildingInteraction(battle, tank.id), null, 'Tanks must not be able to enter buildings');

  // Infantry at doorway gets 'enter' prompt
  battle = selectUnitForAction(battle, scout.id, campaign);
  const enterPrompt = getBuildingInteraction(battle, scout.id);
  assert.ok(enterPrompt && enterPrompt.action === 'enter');

  // Enter via interactWithBuilding ([F])
  battle = interactWithBuilding(battle, scout.id, 'enter');
  const insideF1 = battle.units.find((u) => u.id === scout.id)!;
  assert.equal(insideF1.insideBuildingId, 'test_house');
  assert.equal(insideF1.buildingFloor, 0);
  assert.equal(insideF1.inCover, true, 'Unit inside building must automatically have fortified cover');
  assert.equal(getUnitElevationMeters(insideF1, battle.obstacles), 0.14);

  // Unit inside building can shoot out through windows (ignoring own building's blocksSight)
  const targetEnemy = battle.units.find((u) => u.id === enemy.id)!;
  assert.equal(
    hasLineOfSight(insideF1.x, insideF1.y, targetEnemy.x, targetEnemy.y, battle.obstacles, new Set(['test_house'])),
    true,
  );
  const indoorOutPreview = computeCombatPreview(insideF1, targetEnemy, 'primary', battle);
  assert.equal(indoorOutPreview.hasLos, true, 'Unit inside building must have line of sight out windows');

  // Enemy shooting into building sees fortified +26 armor / +24 evasion cover
  const enemyVsIndoors = computeCombatPreview(targetEnemy, insideF1, 'primary', battle);
  assert.equal(enemyVsIndoors.targetInCover, true);
  assert.equal(enemyVsIndoors.targetInsideBuilding, true);
  assert.equal(enemyVsIndoors.coverArmorBonus, 26);
  assert.equal(enemyVsIndoors.coverEvasionBonus, 24);

  // Climb interior stairs to 2nd floor -> elevation +1 AND indoor cover!
  const stairsPrompt = getBuildingInteraction(battle, scout.id);
  assert.ok(stairsPrompt && stairsPrompt.action === 'floor_up' && stairsPrompt.canExit === true);
  battle = interactWithBuilding(battle, scout.id, 'floor_up');
  const insideF2 = battle.units.find((u) => u.id === scout.id)!;
  assert.equal(insideF2.insideBuildingId, 'test_house');
  assert.equal(insideF2.buildingFloor, 1);
  assert.equal(insideF2.elevation, 1);
  assert.ok(
    Math.abs(getUnitElevationMeters(insideF2, battle.obstacles) - (INTERIOR_FLOOR_METERS + 0.14)) < 0.01,
  );

  // Descend back to Floor 1 then exit outdoors
  battle = interactWithBuilding(battle, scout.id, 'floor_down');
  assert.equal(battle.units.find((u) => u.id === scout.id)!.buildingFloor, 0);
  battle = interactWithBuilding(battle, scout.id, 'exit');
  const outsideAgain = battle.units.find((u) => u.id === scout.id)!;
  assert.equal(outsideAgain.insideBuildingId, null);
  assert.equal(outsideAgain.elevation, 0);
});

test('all 12 campaign missions feature multi-level plateaus, connecting ramps, and enterable buildings', () => {
  assert.equal(MISSIONS.length, 12);
  let twoTierMissions = 0;
  for (const m of MISSIONS) {
    const plateaus = m.obstacles.filter((o) => o.kind === 'plateau');
    const ramps = m.obstacles.filter((o) => o.kind === 'ramp');
    const enterable = m.obstacles.filter((o) => o.kind === 'building' && o.enterable);
    assert.ok(plateaus.length >= 1, `Mission ${m.id} must have at least 1 elevated plateau`);
    assert.ok(ramps.length >= 1, `Mission ${m.id} must have at least 1 connecting ramp`);
    assert.ok(enterable.length >= 1, `Mission ${m.id} must have at least 1 enterable building`);
    if (plateaus.some((p) => (p.elevationLevel ?? 0) >= 2)) {
      twoTierMissions += 1;
    }
    // Sanity check: TERRAIN_LEVEL_METERS > 2m for clear vertical silhouette
    assert.ok(TERRAIN_LEVEL_METERS >= 2.5);
  }
  assert.ok(twoTierMissions >= 6, `Expected at least 6 missions with Level 2 summits, found ${twoTierMissions}`);
});

test('manga briefing scenic backdrops exist on disk and map uniquely across all 12 missions', () => {
  for (const [key, relUrl] of Object.entries(MANGA_BACKDROPS)) {
    assert.ok(
      relUrl.startsWith('./assets/images/'),
      `Manga backdrop "${key}" must use subpath-safe relative URL, got "${relUrl}"`,
    );
    const absPath = path.resolve(process.cwd(), 'public', relUrl.replace(/^\.?\//, ''));
    assert.ok(fs.existsSync(absPath), `Manga backdrop "${key}" missing at ${absPath}`);
  }

  for (let i = 0; i < MISSIONS.length; i++) {
    const mission = MISSIONS[i];
    const scene = STORY_SCENES.find((s) => s.missionIndex === i && s.timing === 'pre');
    assert.ok(scene, `Pre-mission manga scene missing for mission ${mission.id}`);
    const header = getSceneHeaderBackdrop(scene, mission.theme);
    assert.ok(header.imageSrc.startsWith('./assets/images/'));

    const positions = new Set<string>();
    scene.lines.forEach((line, idx) => {
      const art = resolveMangaPanelArt(scene, line, idx, mission.theme);
      assert.ok(art.imageSrc.startsWith('./assets/images/'));
      assert.ok(art.zoomScale >= 1.0 && art.zoomScale <= 1.25);
      positions.add(art.objectPosition);
      if (/радио|перехват|кронос/i.test(line.role)) {
        assert.equal(art.isRadioIntercept, true);
        assert.equal(art.moodGraphic, 'radio_wave');
      }
    });
    assert.ok(positions.size >= 4, `Panels in ${scene.id} should vary camera framing`);
  }
});

test('Schwarzwald Sector 7 standalone tank-only mission spawns 5 allied vs 7 imperial tanks with independent move caps, 1 CP cost, tactical map art, and isolated campaign progression', () => {
  // Tactical map image provided by user exists in public/ and uses subpath-safe relative URL
  assert.ok(
    SCHWARZWALD_TACTICAL_MAP_IMAGE.startsWith('./assets/'),
    `Expected relative ./assets/ URL, got "${SCHWARZWALD_TACTICAL_MAP_IMAGE}"`,
  );
  const mapDiskPath = path.resolve(
    process.cwd(),
    'public',
    SCHWARZWALD_TACTICAL_MAP_IMAGE.replace(/^\.?\//, ''),
  );
  assert.ok(fs.existsSync(mapDiskPath), `Tactical map image missing at ${mapDiskPath}`);

  // Main campaign remains untouched at 12 missions while special mission resolves via getMissionByIndex
  assert.equal(MISSIONS.length, 12);
  const resolved = getMissionByIndex(SCHWARZWALD_MISSION_INDEX);
  assert.equal(resolved.id, SCHWARZWALD_TANK_MISSION.id);
  assert.equal(resolved.isTankOnly, true);
  assert.equal(resolved.isSpecialMission, true);
  assert.equal(resolved.tacticalMapImage, SCHWARZWALD_TACTICAL_MAP_IMAGE);

  // Pre-mission manga briefing resolves and uses tactical map image on non-radio frames
  const preScene = getStorySceneForMission(SCHWARZWALD_MISSION_INDEX, 'pre');
  assert.ok(preScene && preScene.lines.length >= 6);
  const headerBackdrop = getSceneHeaderBackdrop(preScene, resolved.theme, resolved.tacticalMapImage);
  assert.equal(headerBackdrop.imageSrc, SCHWARZWALD_TACTICAL_MAP_IMAGE);
  const firstPanelArt = resolveMangaPanelArt(
    preScene,
    preScene.lines[0],
    0,
    resolved.theme,
    resolved.tacticalMapImage,
  );
  assert.equal(firstPanelArt.imageSrc, SCHWARZWALD_TACTICAL_MAP_IMAGE);

  // Spawn battle state: strictly tanks only (ZERO infantry), 5 Blue vs 7 Red + Boss Lupus + 9 mines
  const campaign = createInitialCampaignState();
  let battle = createBattleState(SCHWARZWALD_TANK_MISSION, campaign, { weatherOverride: 'clear_day' });
  assert.equal(battle.isTankOnly, true);
  assert.equal(battle.isSpecialMission, true);
  assert.equal(battle.tacticalMapImage, SCHWARZWALD_TACTICAL_MAP_IMAGE);

  const blueTanks = battle.units.filter((u) => u.faction === 'ardenna');
  const redTanks = battle.units.filter((u) => u.faction === 'imperial');
  assert.equal(blueTanks.length, 5, 'Must spawn 5 allied Ardenna tanks');
  assert.equal(redTanks.length, 7, 'Must spawn 7 imperial tanks');
  assert.equal(
    battle.units.every((u) => u.isTank === true),
    true,
    'Every single unit in Sector 7 must be a tank (zero infantry)',
  );
  const bossLupus = redTanks.find((u) => u.id === 'e_lupus_boss');
  assert.ok(bossLupus && bossLupus.isBoss === true, 'Boss heavy tank Lupus must be present');
  assert.equal(battle.mines.length, 9, 'All 9 mines across the 3 Schwarzwald minefields must spawn');

  // CP cost for tanks is 1 CP in tank-only battles vs 2 CP in standard mixed battles
  assert.equal(getUnitCpCost(blueTanks[0], true), 1);
  assert.equal(getUnitCpCost(blueTanks[0], false), 2);

  // Per-tank independent turn driving budgets (moving Tank #1 must not drain Tank #2)
  const tank1 = blueTanks[0];
  const tank2 = blueTanks[1];
  const tank2InitialCap = battle.tankTurnMoveByUnit?.[tank2.id] ?? 0;
  assert.ok(tank2InitialCap >= 70, 'Tank #2 must start with full per-tank move cap');

  const cpBefore = battle.cp;
  battle = selectUnitForAction(battle, tank1.id, campaign);
  assert.equal(battle.cp, cpBefore - 1, 'Selecting a tank in tank-only mode must cost 1 CP');
  for (let i = 0; i < 6; i++) {
    battle = moveUnitStep(battle, tank1.id, 1, 0, 0.14, false).state;
  }
  const tank1CapAfter = battle.tankTurnMoveByUnit?.[tank1.id] ?? 0;
  const tank2CapAfter = battle.tankTurnMoveByUnit?.[tank2.id] ?? 0;
  assert.ok(tank1CapAfter < tank1.maxAp, 'Tank #1 move cap should decrease after driving');
  assert.equal(
    tank2CapAfter,
    tank2InitialCap,
    'Tank #2 move cap must remain untouched when Tank #1 drives',
  );

  // Destroying Boss Lupus triggers victory and updates campaign without altering main chapter unlocks
  let bossBattle: typeof battle = {
    ...battle,
    obstacles: [],
    mines: [],
    phase: 'player_command',
    selectedUnitId: null,
    cp: 7,
    units: battle.units.map((u) => {
      if (u.id === tank1.id) return { ...u, x: 900, y: 400, facing: 0, attackPower: 900, accuracy: 99, hasFiredThisAction: false };
      if (u.id === 'e_lupus_boss') return { ...u, x: 1020, y: 400, hp: 50, armor: 0, defense: 0 };
      return u;
    }),
  };
  bossBattle = selectUnitForAction(bossBattle, tank1.id, campaign);
  const afterKill = executeAttack(bossBattle, tank1.id, 'e_lupus_boss', 'primary', () => 0.05).state;
  assert.equal(afterKill.outcome, 'victory', 'Destroying Boss Lupus must win Sector 7');

  const result = calculateMissionResult(afterKill, campaign);
  assert.equal(result.outcome, 'victory');
  assert.equal(result.missionIndex, SCHWARZWALD_MISSION_INDEX);
  const updatedCampaign = applyMissionResultToCampaign(campaign, result);
  assert.ok(updatedCampaign.bestRanks[SCHWARZWALD_MISSION_INDEX], 'Special mission rank should be recorded');
  assert.equal(
    updatedCampaign.highestUnlockedMission,
    campaign.highestUnlockedMission,
    'Completing special mission must not mutate main campaign chapter progression',
  );
  assert.equal(
    updatedCampaign.completedMissions.length,
    campaign.completedMissions.length,
    'Completing special mission must not append index 100 into main completedMissions',
  );
});

test('chasm (пропасть) blocks walking & cover building, bridge spans it safely, and gunfire crosses over it', () => {
  const campaign = createInitialCampaignState();
  const chasmObs = {
    id: 'test_chasm',
    kind: 'chasm' as const,
    x: 420,
    y: 120,
    w: 110,
    h: 500,
    blocksMovement: true,
    blocksSight: false,
    grantsCover: false,
    label: 'Горная пропасть',
  };
  const bridgeObs = {
    id: 'test_viaduct',
    kind: 'bridge' as const,
    x: 405,
    y: 340,
    w: 140,
    h: 120,
    blocksMovement: false,
    blocksSight: false,
    grantsCover: false,
    label: 'Каменный виадук',
  };

  assert.equal(isPointInChasm(460, 200, [chasmObs, bridgeObs]), true, 'Open chasm area is hazardous');
  assert.equal(isPointInChasm(460, 390, [chasmObs, bridgeObs]), false, 'Spanning bridge overrides chasm');
  assert.ok(CHASM_DEPTH_METERS >= 12, 'Chasm must carve a deep vertical abyss');

  let battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  battle = {
    ...battle,
    obstacles: [chasmObs, bridgeObs],
    units: battle.units.map((u) => {
      if (u.id === 'p_alisa') return { ...u, x: 392, y: 200, facing: 0, ap: 120, maxAp: 120, elevation: 0 };
      if (u.id === 'p_edelweiss') return { ...u, x: 380, y: 400, facing: 0, ap: 120, maxAp: 120, elevation: 0 };
      if (u.faction === 'imperial') return { ...u, x: 580, y: 200, elevation: 0 };
      return u;
    }),
  };

  // Infantry attempting to step directly into the open chasm at y=200 must be stopped at the rim
  const actionInf = selectUnitForAction(battle, 'p_alisa', campaign);
  let blockedInf = actionInf;
  for (let i = 0; i < 8; i++) {
    blockedInf = moveUnitStep(blockedInf, 'p_alisa', 1, 0, 0.12, false).state;
  }
  const alisaAfter = blockedInf.units.find((u) => u.id === 'p_alisa')!;
  assert.ok(alisaAfter.x < 420, `Infantry must not fall into open chasm (x=${alisaAfter.x})`);

  // Building sandbag cover into the open chasm must be rejected
  const built = buildCover(blockedInf, 'p_alisa');
  assert.equal(built.ok, false, 'Cannot build sandbag cover over an open chasm');

  // Gunfire crosses freely over the open chasm (blocksSight: false)
  const enemy = blockedInf.units.find((u) => u.faction === 'imperial')!;
  const previewAcrossChasm = computeCombatPreview(alisaAfter, enemy, 'primary', blockedInf);
  assert.equal(previewAcrossChasm.hasLos, true, 'Line of sight must pass cleanly over a chasm');

  // Tank driving along the spanning bridge at y=400 crosses straight across the chasm!
  const actionTank = selectUnitForAction(battle, 'p_edelweiss', campaign);
  let crossedTank = actionTank;
  for (let i = 0; i < 16; i++) {
    crossedTank = moveUnitStep(crossedTank, 'p_edelweiss', 1, 0, 0.14, false).state;
  }
  const tankAfter = crossedTank.units.find((u) => u.id === 'p_edelweiss')!;
  assert.ok(tankAfter.x > 460, `Tank must cross chasm via viaduct bridge (x=${tankAfter.x})`);
});

test('explicit altitude (Высота): bidirectional High-Ground vs Low-Ground combat, Level 3 peak, and uphill AP drain', () => {
  const campaign = createInitialCampaignState();
  const mods3 = getAltitudeCombatModifiers(3);
  const modsDown = getAltitudeCombatModifiers(-2);
  assert.equal(mods3.hasHighGround, true);
  assert.ok(mods3.damageMult > getAltitudeCombatModifiers(2).damageMult, 'Level +3 peak grants stronger bonus than +2');
  assert.equal(modsDown.hasLowGroundPenalty, true);
  assert.ok(modsDown.damageMult < 1 && modsDown.accuracyMod < 0 && modsDown.rangeMod < 0, 'Shooting uphill incurs explicit penalty');

  const rampEast = {
    id: 'test_ramp_slope',
    kind: 'ramp' as const,
    x: 300,
    y: 260,
    w: 140,
    h: 100,
    blocksMovement: false,
    blocksSight: false,
    grantsCover: false,
    rampFrom: 0,
    rampTo: 1,
    rampDir: 'east' as const,
  };
  const peakL3 = {
    id: 'test_peak_l3',
    kind: 'plateau' as const,
    x: 520,
    y: 240,
    w: 160,
    h: 140,
    blocksMovement: false,
    blocksSight: false,
    grantsCover: false,
    elevationLevel: 3,
  };

  let battle = createBattleState(MISSIONS[5], campaign, { weatherOverride: 'clear_day' }); // alpine_snow (1840m)
  assert.equal(battle.baseAltitudeM, 1840);
  battle = {
    ...battle,
    obstacles: [rampEast, peakL3],
    units: battle.units.map((u) => {
      if (u.id === 'p_alisa') return { ...u, x: 590, y: 300, elevation: 3, facing: 0, ap: 120, maxAp: 120 };
      if (u.id === 'p_elena') return { ...u, x: 340, y: 310, elevation: 0, facing: 0, ap: 120, maxAp: 120 };
      if (u.faction === 'imperial') return { ...u, x: 760, y: 300, elevation: 0, facing: Math.PI };
      return u;
    }),
  };

  const highUnit = battle.units.find((u) => u.id === 'p_alisa')!;
  const lowEnemy = battle.units.find((u) => u.faction === 'imperial')!;

  const altInfo = getUnitAltitudeInfo(highUnit, battle.obstacles, battle.baseAltitudeM);
  assert.equal(altInfo.tier, 3);
  assert.ok(Math.abs(altInfo.relativeMeters - 3 * TERRAIN_LEVEL_METERS) < 0.15);
  assert.equal(altInfo.absoluteMeters, Math.round(1840 + 3 * TERRAIN_LEVEL_METERS));

  // Shooting downhill (+3 tiers): huge advantage
  const downhill = computeCombatPreview(highUnit, lowEnemy, 'primary', battle);
  assert.equal(downhill.hasHighGround, true);
  assert.equal(downhill.hasLowGroundPenalty, false);
  assert.equal(downhill.elevationDiff, 3);
  assert.ok((downhill.altitudeDeltaMeters ?? 0) >= 8.0);
  assert.equal(downhill.elevationDamageModPct, 42);

  // Shooting uphill (-3 tiers): explicit low-ground disadvantage
  const uphill = computeCombatPreview(lowEnemy, highUnit, 'primary', battle);
  assert.equal(uphill.hasHighGround, false);
  assert.equal(uphill.hasLowGroundPenalty, true);
  assert.equal(uphill.elevationDiff, -3);
  assert.ok((uphill.altitudeDeltaMeters ?? 0) <= -8.0);
  assert.ok((uphill.elevationDamageModPct ?? 0) < 0);
  assert.ok((uphill.elevationAccuracyMod ?? 0) < 0);

  // Moving uphill on a ramp consumes more AP than moving downhill the same duration
  const rampAction = selectUnitForAction(battle, 'p_elena', campaign);
  const upStep = moveUnitStep(rampAction, 'p_elena', 1, 0, 0.12, false);
  const downStep = moveUnitStep(rampAction, 'p_elena', -1, 0, 0.12, false);
  const upDrain = 120 - upStep.state.units.find((u) => u.id === 'p_elena')!.ap;
  const downDrain = 120 - downStep.state.units.find((u) => u.id === 'p_elena')!.ap;
  assert.ok(upDrain > downDrain * 1.25, `Uphill AP drain (${upDrain.toFixed(2)}) must exceed downhill (${downDrain.toFixed(2)})`);
});

test('tall mountain ridge blocks line-of-sight between low-ground units but allows fire from atop the height', () => {
  const mountainRidge = {
    id: 'ridge_l2',
    kind: 'plateau' as const,
    x: 450,
    y: 200,
    w: 140,
    h: 220,
    blocksMovement: false,
    blocksSight: false,
    grantsCover: false,
    elevationLevel: 2,
  };

  // Both units on valley floor (elevation 0) separated by Level 2 mountain ridge -> blocked!
  assert.equal(
    isSightBlockedByHigherTerrain(350, 300, 0, 680, 300, 0, [mountainRidge]),
    true,
    'Tall mountain ridge must block LOS between valley-floor units on opposite sides',
  );
  // Unit perched on the Level 2 ridge sees cleanly down to valley unit -> clear!
  assert.equal(
    isSightBlockedByHigherTerrain(510, 300, 2, 680, 300, 0, [mountainRidge]),
    false,
    'Unit standing atop the mountain ridge must have clear sight into the valley',
  );
});

test('mountain & alpine locations have spawn-safe chasms, viaduct bridges, Level 3 peaks, and real baseAltitudeM', () => {
  const allMissions = [...MISSIONS, SCHWARZWALD_TANK_MISSION];
  const missionsWithChasms = allMissions.filter((m) => m.obstacles.some((o) => o.kind === 'chasm'));
  assert.ok(
    missionsWithChasms.length >= 6,
    `Expected at least 6 locations with dramatic chasms, got ${missionsWithChasms.length}`,
  );

  const missionsWithLevel3 = allMissions.filter((m) =>
    m.obstacles.some((o) => o.kind === 'plateau' && (o.elevationLevel ?? 0) >= 3),
  );
  assert.ok(
    missionsWithLevel3.length >= 3,
    `Expected at least 3 high-altitude mountain locations with Level 3 peaks, got ${missionsWithLevel3.length}`,
  );

  // Verify zero player spawns, enemy spawns, camps, or secrets fall inside any open chasm!
  for (const m of allMissions) {
    assert.ok((m.baseAltitudeM ?? 0) > 0, `Mission ${m.id} must define positive baseAltitudeM`);
    for (const ps of m.playerSpawns) {
      assert.equal(
        isPointInChasm(ps.x, ps.y, m.obstacles, 0),
        false,
        `Player spawn ${ps.characterId} in ${m.id} must not overlap a chasm`,
      );
    }
    for (const en of m.enemies) {
      assert.equal(
        isPointInChasm(en.x, en.y, m.obstacles, 0),
        false,
        `Enemy spawn ${en.id} in ${m.id} must not overlap a chasm`,
      );
    }
    for (const c of m.camps) {
      assert.equal(
        isPointInChasm(c.x, c.y, m.obstacles, 0),
        false,
        `Camp ${c.id} in ${m.id} must not overlap a chasm`,
      );
    }
    for (const s of m.secrets) {
      assert.equal(
        isPointInChasm(s.x, s.y, m.obstacles, 0),
        false,
        `Secret ${s.id} in ${m.id} must not overlap a chasm`,
      );
    }
  }
});

test('i18n UI dictionary: full RU/EN/UK key parity, zero Cyrillic in EN, interpolation, and URL/locale parsing', () => {
  const cyrillicRe = /[А-Яа-яЁёІіЇїЄєҐґ]/;
  const ruKeys = Object.keys(UI_DICT.ru).sort();
  const enKeys = Object.keys(UI_DICT.en).sort();
  const ukKeys = Object.keys(UI_DICT.uk).sort();

  assert.deepEqual(enKeys, ruKeys, 'UI_DICT.en must match UI_DICT.ru keys 1:1');
  assert.deepEqual(ukKeys, ruKeys, 'UI_DICT.uk must match UI_DICT.ru keys 1:1');

  const enCyrillicLeaks: string[] = [];
  for (const key of enKeys) {
    const enVal = UI_DICT.en[key as keyof typeof UI_DICT.en];
    const ukVal = UI_DICT.uk[key as keyof typeof UI_DICT.uk];
    assert.ok(enVal && enVal.trim().length > 0, `UI_DICT.en.${key} must be non-empty`);
    assert.ok(ukVal && ukVal.trim().length > 0, `UI_DICT.uk.${key} must be non-empty`);
    if (cyrillicRe.test(enVal)) {
      enCyrillicLeaks.push(`${key}: ${enVal}`);
    }
  }
  assert.deepEqual(enCyrillicLeaks, [], `UI_DICT.en must contain zero Cyrillic strings`);

  // Variable interpolation works across all three locales
  assert.ok(t('ru', 'tabTrophies', { unlocked: 4, total: 14 }).includes('4/14'));
  assert.ok(t('en', 'tabTrophies', { unlocked: 4, total: 14 }).includes('4/14'));
  assert.ok(t('uk', 'tabTrophies', { unlocked: 4, total: 14 }).includes('4/14'));
  assert.equal(cyrillicRe.test(t('en', 'tabTrophies', { unlocked: 4, total: 14 })), false);

  // Locale parser & query parameter priority
  assert.equal(parseLocale('en'), 'en');
  assert.equal(parseLocale('en-US'), 'en');
  assert.equal(parseLocale('uk'), 'uk');
  assert.equal(parseLocale('ua'), 'uk');
  assert.equal(parseLocale('uk-UA'), 'uk');
  assert.equal(parseLocale('ru-RU'), 'ru');
  assert.equal(parseLocale('fr'), null);

  assert.equal(loadSavedLocale('?lang=en'), 'en');
  assert.equal(loadSavedLocale('?mission=2&lang=uk'), 'uk');
  assert.equal(loadSavedLocale('?lang=ru'), 'ru');
});

test('i18n localizeText: zero Cyrillic leaks in EN and full non-empty UK coverage across all game data, stories & runtime strings', () => {
  const cyrillicRe = /[А-Яа-яЁёІіЇїЄєҐґ]/;
  const collected: Array<{ source: string; text: string }> = [];
  const push = (source: string, text?: string | null) => {
    if (text && text.trim().length > 0) {
      collected.push({ source, text });
    }
  };

  // All 13 missions (12 campaign + Schwarzwald tank battle)
  const allMissions = [...MISSIONS, SCHWARZWALD_TANK_MISSION];
  for (const m of allMissions) {
    push(`mission.${m.id}.chapterCode`, m.chapterCode);
    push(`mission.${m.id}.title`, m.title);
    push(`mission.${m.id}.subtitle`, m.subtitle);
    push(`mission.${m.id}.date`, m.date);
    push(`mission.${m.id}.location`, m.location);
    push(`mission.${m.id}.regionLabel`, m.regionLabel);
    push(`mission.${m.id}.objectiveText`, m.objectiveText);
    push(`mission.${m.id}.defeatText`, m.defeatText);
    push(`mission.${m.id}.tacticalTip`, m.tacticalTip);
    for (const w of m.winConditions) push(`mission.${m.id}.win`, w);
    for (const l of m.loseConditions) push(`mission.${m.id}.lose`, l);
    for (const c of m.camps) push(`mission.${m.id}.camp.${c.id}`, c.name);
    for (const s of m.sideObjectives) {
      push(`mission.${m.id}.side.${s.id}.title`, s.title);
      push(`mission.${m.id}.side.${s.id}.desc`, s.description);
    }
    for (const sec of m.secrets) {
      push(`mission.${m.id}.secret.${sec.id}.title`, sec.title);
      push(`mission.${m.id}.secret.${sec.id}.desc`, sec.description);
      push(`mission.${m.id}.secret.${sec.id}.bonus`, sec.tacticalBonusText);
    }
    for (const e of m.enemies) {
      push(`mission.${m.id}.enemy.${e.id}.name`, e.name);
      push(`mission.${m.id}.enemy.${e.id}.rank`, e.rank);
      push(`mission.${m.id}.enemy.${e.id}.origin`, e.origin);
      push(`mission.${m.id}.enemy.${e.id}.bio`, e.bio);
    }
    for (const ps of m.playerSpawns) {
      if (ps.tankSpec) {
        push(`mission.${m.id}.tank.${ps.tankSpec.id}.name`, ps.tankSpec.name);
        push(`mission.${m.id}.tank.${ps.tankSpec.id}.rank`, ps.tankSpec.rank);
        push(`mission.${m.id}.tank.${ps.tankSpec.id}.sec`, ps.tankSpec.secondaryLabel);
      }
    }
    for (const obs of m.obstacles) {
      push(`mission.${m.id}.obs.${obs.id}`, obs.label);
    }
  }

  // Roster, weapons, weather, trophies, orders, facilities, policies, cosmetics, lore, crests
  for (const c of INITIAL_ROSTER) {
    push(`roster.${c.id}.name`, c.name);
    push(`roster.${c.id}.callsign`, c.callsign);
    push(`roster.${c.id}.rank`, c.rank);
    push(`roster.${c.id}.classLabel`, c.classLabel);
    push(`roster.${c.id}.origin`, c.origin);
    push(`roster.${c.id}.quote`, c.quote);
    push(`roster.${c.id}.secLabel`, c.secondaryLabel);
    for (const para of c.backstory) push(`roster.${c.id}.backstory`, para);
    for (const b of c.bonds) {
      push(`roster.${c.id}.bond.target`, b.targetName);
      push(`roster.${c.id}.bond.rel`, b.relation);
    }
    for (const pot of c.potentials) {
      push(`roster.${c.id}.pot.${pot.id}.name`, pot.name);
      push(`roster.${c.id}.pot.${pot.id}.trig`, pot.triggerDescription);
      push(`roster.${c.id}.pot.${pot.id}.eff`, pot.effectText);
    }
  }
  for (const w of WEAPONS) {
    push(`weapon.${w.id}.name`, w.name);
    push(`weapon.${w.id}.desc`, w.description);
  }
  for (const w of Object.values(WEATHER_CATALOG)) {
    push(`weather.${w.id}.name`, w.name);
    push(`weather.${w.id}.short`, w.shortLabel);
    push(`weather.${w.id}.desc`, w.description);
    push(`weather.${w.id}.effect`, w.effectSummary);
  }
  for (const tr of TROPHIES) {
    push(`trophy.${tr.id}.title`, tr.title);
    push(`trophy.${tr.id}.desc`, tr.description);
    push(`trophy.${tr.id}.flavor`, tr.flavor);
  }
  for (const ord of COMMANDER_ORDERS) {
    push(`order.${ord.id}.name`, ord.name);
    push(`order.${ord.id}.desc`, ord.description);
  }
  for (const fac of BASE_FACILITIES) {
    push(`facility.${fac.id}.name`, fac.name);
    push(`facility.${fac.id}.subtitle`, fac.subtitle);
    push(`facility.${fac.id}.desc`, fac.description);
    for (const le of fac.levelEffects) push(`facility.${fac.id}.lvlEff`, le);
  }
  for (const pol of BASE_POLICIES) {
    push(`policy.${pol.id}.name`, pol.name);
    push(`policy.${pol.id}.desc`, pol.description);
    push(`policy.${pol.id}.effect`, pol.effectSummary);
  }
  for (const sk of TANK_SKINS) {
    push(`tankSkin.${sk.id}.name`, sk.name);
    push(`tankSkin.${sk.id}.subtitle`, sk.subtitle);
    push(`tankSkin.${sk.id}.desc`, sk.description);
    push(`tankSkin.${sk.id}.unlock`, sk.unlockLabel);
  }
  for (const em of TANK_EMBLEMS) {
    push(`tankEmblem.${em.id}.name`, em.name);
    push(`tankEmblem.${em.id}.subtitle`, em.subtitle);
    push(`tankEmblem.${em.id}.desc`, em.description);
    push(`tankEmblem.${em.id}.unlock`, em.unlockLabel);
  }
  for (const pt of TANK_PARTS) {
    push(`tankPart.${pt.id}.slot`, pt.slotLabel);
    push(`tankPart.${pt.id}.name`, pt.name);
    push(`tankPart.${pt.id}.desc`, pt.description);
    push(`tankPart.${pt.id}.effect`, pt.effectSummary);
  }
  for (const cs of CHARACTER_SKINS) {
    push(`charSkin.${cs.id}.name`, cs.name);
    push(`charSkin.${cs.id}.subtitle`, cs.subtitle);
    push(`charSkin.${cs.id}.desc`, cs.description);
    push(`charSkin.${cs.id}.unlock`, cs.unlockLabel);
  }
  for (const lore of LORE_ENTRIES) {
    push(`lore.${lore.id}.title`, lore.title);
    push(`lore.${lore.id}.subtitle`, lore.subtitle);
    for (const p of lore.paragraphs) push(`lore.${lore.id}.p`, p);
  }
  for (const cr of Object.values(FACTION_CRESTS)) {
    push(`crest.${cr.id}.name`, cr.name);
    push(`crest.${cr.id}.shortName`, cr.shortName);
    push(`crest.${cr.id}.motto`, cr.motto);
    push(`crest.${cr.id}.capital`, cr.capital);
    push(`crest.${cr.id}.heraldry`, cr.heraldryDescription);
    push(`crest.${cr.id}.doctrine`, cr.doctrine);
  }

  // All story scenes & manga briefings (including Schwarzwald special briefing)
  const allScenes = [...STORY_SCENES, SCHWARZWALD_BRIEFING_SCENE];
  for (const sc of allScenes) {
    push(`scene.${sc.id}.chapterLabel`, sc.chapterLabel);
    push(`scene.${sc.id}.title`, sc.title);
    push(`scene.${sc.id}.location`, sc.location);
    push(`scene.${sc.id}.date`, sc.date);
    for (const line of sc.lines) {
      push(`scene.${sc.id}.line.speaker`, line.speaker);
      push(`scene.${sc.id}.line.role`, line.role);
      push(`scene.${sc.id}.line.text`, line.text);
      push(`scene.${sc.id}.line.sfx`, line.sfx);
    }
    if (sc.choice) {
      push(`scene.${sc.id}.choice.prompt`, sc.choice.prompt);
      for (const opt of sc.choice.options) {
        push(`scene.${sc.id}.choice.opt.label`, opt.label);
        push(`scene.${sc.id}.choice.opt.hint`, opt.consequenceHint);
        push(`scene.${sc.id}.choice.opt.note`, opt.chronicleNote);
        push(`scene.${sc.id}.choice.opt.respSpeaker`, opt.responseLine.speaker);
        push(`scene.${sc.id}.choice.opt.respRole`, opt.responseLine.role);
        push(`scene.${sc.id}.choice.opt.respText`, opt.responseLine.text);
      }
    }
  }

  // Dynamic runtime templates (combat logs, elevation labels, saves, AI posture, etc.)
  const runtimeSamples = [
    'Низина (Ур. 0)',
    'Терраса (Ур. 1)',
    'Высота (Ур. 2)',
    'Горный пик (Ур. 3)',
    'Здание · 1-й этаж',
    'Здание · 2-й этаж',
    'Войти в здание [F]',
    'Выйти из здания [F]',
    'На 2-й эт. здания [F]',
    'На 1-й эт. здания [F]',
    'Взобраться на «Вышка» [F]',
    'Спуститься с вышки [F]',
    'Оборона штаба — выбить Арденну с нашей базы!',
    'Быстрое сохранение (F5 / F9)',
    'Ячейка 1',
    `${INITIAL_ROSTER[1].name} наносит 64 урона по цели Ганс Шульц.`,
    'Удерживать 2 х.',
    'Захват: 1/2 х.',
    'Огонь на подавление!',
    'Во имя Империи Кронос!',
    '14 марта 1935 г., рассвет',
    'Штаб-квартира Арденны (3/12 миссий)',
    'Танк «Эдельвейс-IV» уничтожен.',
  ];
  for (const sample of runtimeSamples) {
    push('runtime', sample);
  }
  for (const m of MISSIONS) {
    const pre = getStorySceneForMission(m.index, 'pre');
    if (pre && pre.lines[0]) {
      const art = resolveMangaPanelArt(pre, pre.lines[0], 0);
      push(`mangaArt.${m.theme}.alt`, art.alt);
    }
  }

  const enLeaks: string[] = [];
  const ukEmpty: string[] = [];

  for (const item of collected) {
    const en = localizeText(item.text, 'en');
    const uk = localizeText(item.text, 'uk');
    if (cyrillicRe.test(en)) {
      enLeaks.push(`[${item.source}] "${item.text}" -> "${en}"`);
    }
    if (!uk || uk.trim().length === 0) {
      ukEmpty.push(`[${item.source}] "${item.text}"`);
    }
  }

  assert.equal(ukEmpty.length, 0, `Empty UK translations:\n${ukEmpty.slice(0, 20).join('\n')}`);
  assert.equal(
    enLeaks.length,
    0,
    `Found ${enLeaks.length} Cyrillic leaks in EN localizeText:\n${enLeaks.slice(0, 30).join('\n')}`,
  );
});

// ════════════════════════════════════════════════════════════════════════════════
// STAGE 15 — UNIFIED COLLISIONS, MAP VALIDATOR, BALANCE, ECONOMY, AI & SIMULATOR
// ════════════════════════════════════════════════════════════════════════════════

test('unified collision system: OBB tank clearance, anti-tunneling through thin walls, diagonal corner-cut blocking, zero AP drain on blocked move, and destructible obstacle clearance', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const scout = battle.units.find((u) => u.id === 'p_alisa')!;
  const tank = battle.units.find((u) => u.id === 'p_edelweiss')!;

  const infFp = getUnitFootprint(scout);
  const tankFp = getUnitFootprint(tank);
  assert.equal(infFp.shape, 'circle');
  assert.equal(infFp.radius, BALANCE.colliders.infantryRadiusPx);
  assert.equal(tankFp.shape, 'obb');
  assert.equal(tankFp.halfLength, BALANCE.colliders.mediumVehicle.halfLength);
  assert.equal(tankFp.halfWidth, BALANCE.colliders.mediumVehicle.halfWidth);

  const thinWall = {
    id: 'thin_wall',
    kind: 'wall' as const,
    x: 450,
    y: 260,
    w: 14,
    h: 220,
    blocksMovement: true,
    blocksSight: true,
    grantsCover: true,
    label: 'Каменная стена',
  };
  const destructibleFence = {
    id: 'dest_fence',
    kind: 'fence' as const,
    x: 620,
    y: 260,
    w: 22,
    h: 140,
    blocksMovement: true,
    blocksSight: false,
    grantsCover: true,
    destructibleByFire: true,
    hp: 30,
    maxHp: 30,
    label: 'Деревянный забор',
  };

  battle = {
    ...battle,
    obstacles: [thinWall, destructibleFence],
    units: battle.units.map((u) => {
      if (u.id === scout.id) return { ...u, x: 425, y: 360, facing: 0, ap: 120, maxAp: 120, elevation: 0 };
      if (u.id === tank.id) return { ...u, x: 420, y: 440, facing: Math.PI / 2, ap: 120, maxAp: 120, elevation: 0 };
      return { ...u, x: 1100, y: 800 };
    }),
  };

  // 1) Anti-tunneling: huge single swept step (425 -> 560) must NOT jump past thin wall at x=450..464
  const scoutUnit = battle.units.find((u) => u.id === scout.id)!;
  const swept = sweepUnitMovement(scoutUnit, 560, 360, 0, battle);
  assert.ok(swept.x < thinWall.x, `Anti-tunneling failed: scout tunneled to x=${swept.x} past wall at x=${thinWall.x}`);
  assert.equal(swept.blocked, true);
  assert.equal(swept.reason, 'blocked_wall');

  // 2) Tank OBB rotation clearance
  const tankUnit = battle.units.find((u) => u.id === tank.id)!;
  const tankParallel = validateUnitPlacement(tankUnit, 424, 440, Math.PI / 2, battle);
  const tankNoseIntoWall = validateUnitPlacement(tankUnit, 424, 440, 0, battle);
  assert.equal(tankParallel.valid, true, 'Tank parked parallel to wall should fit cleanly');
  assert.equal(tankNoseIntoWall.valid, false, 'Tank nose rotating into wall must be blocked by OBB');

  // 3) Zero AP drain when movement is completely blocked against a wall
  const blockedSetup = selectUnitForAction(
    {
      ...battle,
      units: battle.units.map((u) =>
        u.id === scout.id ? { ...u, x: thinWall.x - infFp.radius - 1, y: 360, facing: 0, ap: 100, maxAp: 100 } : u,
      ),
    },
    scout.id,
    campaign,
  );
  const apBeforeBlocked = blockedSetup.units.find((u) => u.id === scout.id)!.ap;
  const afterBlocked = moveUnitStep(blockedSetup, scout.id, 1, 0, 0.16, false).state;
  const apAfterBlocked = afterBlocked.units.find((u) => u.id === scout.id)!.ap;
  assert.ok(
    Math.abs(apAfterBlocked - apBeforeBlocked) < 1.5,
    `Blocked wall press must not drain AP unfairly (before=${apBeforeBlocked}, after=${apAfterBlocked})`,
  );
  assert.equal(afterBlocked.lastMoveBlockReason, 'blocked_wall');

  // 4) Nearest valid destination & A* pathfinding around wall
  const nearest = findNearestValidDestination(scoutUnit, 456, 360, battle);
  assert.equal(nearest.wasAdjusted, true, 'Target inside wall must be adjusted to nearest valid position');
  assert.equal(validateUnitPlacement(scoutUnit, nearest.x, nearest.y, 0, battle).valid, true);

  const pathRes = computeTacticalPath(scoutUnit, 520, 360, battle);
  assert.ok(pathRes.waypoints.length >= 2, 'A* pathfinder must route around the wall to reach the other side');
  assert.ok(
    pathRes.waypoints.every((p) => !(p.x >= thinWall.x && p.x <= thinWall.x + thinWall.w && p.y >= thinWall.y && p.y <= thinWall.y + thinWall.h)),
    'No A* waypoint may lie inside the solid wall',
  );

  // 5) Destroying a destructible obstacle removes its collision immediately (no invisible wall)
  const preDestroyCheck = validateUnitPlacement(scoutUnit, 630, 320, 0, battle);
  assert.equal(preDestroyCheck.valid, false, 'Intact fence must block placement');
  const postDestroyBattle = {
    ...battle,
    obstacles: battle.obstacles.map((o) => (o.id === 'dest_fence' ? { ...o, destroyed: true, hp: 0 } : o)),
  };
  const postDestroyCheck = validateUnitPlacement(scoutUnit, 630, 320, 0, postDestroyBattle);
  assert.equal(postDestroyCheck.valid, true, 'Destroyed fence must immediately allow passage with no invisible wall');
});

test('all 13 locations (12 campaign missions + Schwarzwald Sector 7) pass automated map validation with 0 errors and 0 warnings', () => {
  const summary = validateAllMissions([...MISSIONS, SCHWARZWALD_TANK_MISSION]);
  assert.equal(summary.reports.length, 13, 'Must validate all 12 campaign missions + Schwarzwald Sector 7');
  assert.equal(summary.allPassed, true);
  assert.equal(summary.totalErrors, 0);
  assert.equal(summary.totalWarnings, 0);
  for (const r of summary.reports) {
    assert.equal(
      r.errors.length,
      0,
      `Map ${r.missionId} failed validation with ${r.errors.length} error(s): ${r.errors
        .map((i) => i.message)
        .join('; ')}`,
    );
    assert.equal(
      r.warnings.length,
      0,
      `Map ${r.missionId} has ${r.warnings.length} warning(s): ${r.warnings
        .map((i) => i.message)
        .join('; ')}`,
    );
    assert.equal(r.passed, true);
  }
});

test('combat preview parity: minDamage..maxDamage range, structured modifiers[], offense cap, and exact execution match', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const scout = battle.units.find((u) => u.id === 'p_alisa')!;
  const enemy = battle.units.find((u) => u.faction === 'imperial' && !u.isTank)!;

  battle = {
    ...battle,
    obstacles: [],
    units: battle.units.map((u) => {
      if (u.id === scout.id) {
        return { ...u, x: 400, y: 400, facing: 0, elevation: 2, attackBuff: 0.45, accuracy: 95 };
      }
      if (u.id === enemy.id) {
        return { ...u, x: 510, y: 400, facing: 0, elevation: 0, hp: 500, maxHp: 500 };
      }
      return u;
    }),
  };

  const attacker = battle.units.find((u) => u.id === scout.id)!;
  const target = battle.units.find((u) => u.id === enemy.id)!;
  const preview = computeCombatPreview(attacker, target, 'primary', battle);

  assert.ok(preview.minDamage !== undefined && preview.maxDamage !== undefined, 'Combat preview must include minDamage and maxDamage');
  assert.ok(preview.minDamage! <= preview.expectedDamage && preview.expectedDamage <= preview.maxDamage!);
  assert.ok(Array.isArray(preview.modifiers) && preview.modifiers.length >= 2, 'Stacked combat modifiers must be exposed in preview.modifiers');
  assert.ok(preview.modifiers!.some((m) => m.key === 'elevation'));
  assert.ok(preview.modifiers!.some((m) => m.key === 'buff'));

  const lowRollAtk = executeAttack(battle, scout.id, enemy.id, 'primary', () => 0.01);
  assert.ok(
    lowRollAtk.damageDealt >= preview.minDamage! && lowRollAtk.damageDealt <= preview.maxDamage!,
    `Actual hit damage (${lowRollAtk.damageDealt}) must match preview range [${preview.minDamage}, ${preview.maxDamage}]`,
  );
  const highRollAtk = executeAttack(battle, scout.id, enemy.id, 'primary', () => 0.45);
  assert.ok(
    highRollAtk.damageDealt >= preview.minDamage! && highRollAtk.damageDealt <= preview.maxDamage!,
    `Actual hit damage (${highRollAtk.damageDealt}) must match preview range [${preview.minDamage}, ${preview.maxDamage}]`,
  );
});

test('economy anti-farming: replay reward scaling (0.4x) and one-time side objective payout tracking', () => {
  const initial = createInitialCampaignState();
  const sideObj = {
    id: 'm1_side_unique',
    title: 'Удержать фланг',
    description: 'Тестовая доп. задача',
    kind: 'weakpoint_hit' as const,
    targetCount: 1,
    progress: 1,
    rewardDct: 200,
    rewardAet: 20,
    rewardExp: 100,
    completed: true,
  };
  const firstVictoryResult = {
    outcome: 'victory' as const,
    missionIndex: 0,
    missionTitle: MISSIONS[0].title,
    turns: 4,
    parTurns: MISSIONS[0].parTurns,
    rank: 'S' as const,
    enemiesDefeated: 6,
    totalEnemies: 6,
    damageTaken: 40,
    rewardDct: 500,
    rewardAet: 40,
    rewardExp: 300,
    completedSideObjectives: [sideObj],
    secretsFoundCount: 0,
    weatherId: 'clear_day' as const,
    baseCapturedVictory: true,
  };

  const afterFirst = applyMissionResultToCampaign(initial, firstVictoryResult);
  assert.equal(afterFirst.base.dct, initial.base.dct + 500);
  assert.ok(afterFirst.completedSideObjectives?.includes('m1_side_unique'));

  const replayBattle = createBattleState(MISSIONS[0], afterFirst, { weatherOverride: 'clear_day' });
  const replayWon = {
    ...replayBattle,
    outcome: 'victory' as const,
    sideObjectives: replayBattle.sideObjectives.map((s) => ({ ...s, id: 'm1_side_unique', completed: true })),
  };
  const firstCalc = calculateMissionResult(replayWon, initial);
  const replayCalc = calculateMissionResult(replayWon, afterFirst);
  assert.ok(
    replayCalc.rewardDct < firstCalc.rewardDct,
    `Replay DCT reward (${replayCalc.rewardDct}) must be strictly reduced compared to first clear (${firstCalc.rewardDct})`,
  );
  assert.equal(
    replayCalc.completedSideObjectives.length,
    0,
    'Already-completed side objectives must not grant duplicate rewards on replay',
  );
});

test('legacy save schema v1 migration upgrades to v2 and resolves overlapping units safely', () => {
  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const u0 = battle.units[0];
  const u1 = battle.units[1];
  const stackedBattle = {
    ...battle,
    units: battle.units.map((u) => (u.id === u1.id ? { ...u, x: u0.x, y: u0.y } : u)),
  };

  const legacySlot = {
    slotId: 'slot_1' as const,
    savedAt: new Date().toISOString(),
    label: 'Legacy Save',
    screen: 'playing' as const,
    hubTab: 'map' as const,
    campaign,
    battle: stackedBattle,
    meta: {
      missionTitle: battle.missionTitle,
      turn: battle.turn,
      completedCount: 0,
      trophiesCount: 0,
    },
  };

  const migrated = migrateSaveSlot(legacySlot);
  assert.ok(migrated && migrated.battle);
  assert.ok(Array.isArray(migrated.campaign.completedSideObjectives), 'Migrated campaign must initialize completedSideObjectives');
  assert.ok(migrated.battle.baseAltitudeM > 0, 'Migrated battle must ensure baseAltitudeM');
  const m0 = migrated.battle.units.find((u) => u.id === u0.id)!;
  const m1 = migrated.battle.units.find((u) => u.id === u1.id)!;
  const distAfter = Math.hypot(m0.x - m1.x, m0.y - m1.y);
  assert.ok(
    distAfter >= BALANCE.colliders.infantryRadiusPx * 1.5,
    `Post-load overlap resolver must separate stacked units (dist=${distAfter.toFixed(1)})`,
  );
  assert.equal(resolveUnitOverlaps(migrated.battle), 0);
});

test('Schwarzwald Sector 7 defeat condition (all 5 allied tanks destroyed) & enemy AI guaranteed turn termination', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(SCHWARZWALD_TANK_MISSION, campaign, { weatherOverride: 'clear_day' });

  const alliedTanks = battle.units.filter((u) => u.faction === 'ardenna');
  const survivor = alliedTanks[0];
  const lupus = battle.units.find((u) => u.id === 'e_lupus_boss')!;
  battle = {
    ...battle,
    obstacles: [],
    mines: [],
    units: battle.units.map((u) => {
      if (u.faction === 'ardenna' && u.id !== survivor.id) return { ...u, alive: false, hp: 0 };
      if (u.id === survivor.id) return { ...u, x: 700, y: 400, hp: 5, armor: 0, defense: 0 };
      if (u.id === lupus.id) return { ...u, x: 820, y: 400, facing: Math.PI, accuracy: 99 };
      return u;
    }),
  };

  const fatalAttack = executeAttack(battle, lupus.id, survivor.id, 'primary', () => 0.05);
  assert.equal(fatalAttack.state.outcome, 'defeat', 'Losing all 5 allied tanks in Sector 7 must trigger defeat');

  let aiBattle = createBattleState(SCHWARZWALD_TANK_MISSION, campaign, { weatherOverride: 'clear_day' });
  aiBattle = startEnemyPhase(aiBattle);
  let steps = 0;
  while (aiBattle.phase === 'enemy_turn' && aiBattle.outcome === 'ongoing' && steps < 40) {
    aiBattle = executeEnemyActionStep(aiBattle, () => 0.35);
    steps++;
  }
  assert.ok(steps < 40, `Enemy AI turn must terminate cleanly in bounded steps (took ${steps})`);
  assert.ok(aiBattle.phase === 'player_command' || aiBattle.outcome !== 'ongoing');
});

test('graphics quality tiers return valid ascending render budgets and deterministic simulator runs cleanly without errors', () => {
  const low = getGraphicsQualityConfig('low', false);
  const med = getGraphicsQualityConfig('medium', false);
  const high = getGraphicsQualityConfig('high', false);
  assert.ok(low.pixelRatioMax <= med.pixelRatioMax && med.pixelRatioMax <= high.pixelRatioMax);
  assert.ok(low.shadowMapSize <= med.shadowMapSize && med.shadowMapSize <= high.shadowMapSize);
  assert.ok(low.particleMultiplier < med.particleMultiplier && med.particleMultiplier < high.particleMultiplier);
  assert.ok(low.ambientDetailScale < med.ambientDetailScale && med.ambientDetailScale < high.ambientDetailScale);

  const m1Sim = simulateMissionBatch(MISSIONS[0], 0, 4, 22);
  const swSim = simulateMissionBatch(SCHWARZWALD_TANK_MISSION, SCHWARZWALD_MISSION_INDEX, 4, 22);
  assert.equal(m1Sim.errorCount, 0, 'Mission 1 simulator must run with 0 errors');
  assert.equal(swSim.errorCount, 0, 'Schwarzwald simulator must run with 0 errors');
  assert.equal(m1Sim.runs, 4);
  assert.equal(swSim.runs, 4);
});

// ============================================================================
// SECOND AUDIT (V2) REGRESSION TESTS — PRIORITIES 1 TO 6
// ============================================================================

test('P1.1: Camp capture succeeds on flat plain (elevation 0)', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const enemyCamp = battle.camps.find((c) => c.owner === 'imperial')!;
  const scout = battle.units.find((u) => u.faction === 'ardenna' && !u.isTank)!;

  battle = {
    ...battle,
    units: battle.units.map((u) => {
      if (u.faction === 'imperial') return { ...u, x: 100, y: 100 };
      if (u.id === scout.id) return { ...u, x: enemyCamp.x, y: enemyCamp.y, elevation: 0, platformId: null, insideBuildingId: null };
      return u;
    }),
  };
  battle = { ...battle, camps: syncCampOccupancy(battle.camps, battle.units, battle.obstacles) };
  assert.equal(canUnitCaptureCamp(battle, scout.id), enemyCamp.id);
  battle = advanceBaseCaptureProgress(battle, 'ardenna');
  assert.equal(battle.camps.find((c) => c.id === enemyCamp.id)!.captureTurns, 1);
});

test('P1.2: Camp capture succeeds on natural elevation 1 plateau', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const plat1 = battle.obstacles.find((o) => {
    if (o.kind !== 'plateau' || (o.elevationLevel ?? 1) !== 1) return false;
    const lvl = getContinuousTerrainLevelAt(o.x + o.w * 0.5, o.y + o.h * 0.5, battle.obstacles).level;
    return Math.abs(lvl - 1) < 0.05;
  })!;
  assert.ok(plat1, 'Mission 1 must have a clear level-1 plateau center');
  const cx = plat1.x + plat1.w * 0.5;
  const cy = plat1.y + plat1.h * 0.5;
  const scout = battle.units.find((u) => u.faction === 'ardenna' && !u.isTank)!;

  battle = {
    ...battle,
    camps: [
      { id: 'camp_elev1', name: 'Высота 1', x: cx, y: cy, radius: 70, owner: 'imperial', isObjective: true },
    ],
    units: battle.units.map((u) => {
      if (u.faction === 'imperial') return { ...u, x: 100, y: 100, elevation: 0 };
      if (u.id === scout.id) return { ...u, x: cx, y: cy, elevation: 1, platformId: null, insideBuildingId: null };
      return u;
    }),
  };
  battle = { ...battle, camps: syncCampOccupancy(battle.camps, battle.units, battle.obstacles) };
  assert.equal(isUnitOnCampSurface(battle.units.find((u) => u.id === scout.id)!, battle.camps[0], battle.obstacles), true);
  assert.equal(canUnitCaptureCamp(battle, scout.id), 'camp_elev1');
  battle = advanceBaseCaptureProgress(battle, 'ardenna');
  assert.equal(battle.camps[0].captureTurns, 1);
});

test('P1.3: Camp capture succeeds on natural elevation 2 and elevation 3 terraces', () => {
  const campaign = createInitialCampaignState();
  const m6 = MISSIONS.find((m) => m.id === 'm6_alpine_snow')!;
  const baseBattle = createBattleState(m6, campaign, { weatherOverride: 'clear_day' });
  const scout = baseBattle.units.find((u) => u.faction === 'ardenna' && !u.isTank)!;

  for (const targetLvl of [2, 3]) {
    const plat = baseBattle.obstacles.find((o) => o.kind === 'plateau' && o.elevationLevel === targetLvl)!;
    assert.ok(plat, `Mission m6_alpine_snow must have level ${targetLvl} plateau`);
    const cx = plat.x + plat.w * 0.5;
    const cy = plat.y + plat.h * 0.5;
    let b: typeof baseBattle = {
      ...baseBattle,
      camps: [
        { id: `camp_l${targetLvl}`, name: `Пик Ур.${targetLvl}`, x: cx, y: cy, radius: 64, owner: 'imperial', isObjective: true },
      ],
      units: baseBattle.units.map((u) => {
        if (u.faction === 'imperial') return { ...u, x: 100, y: 500, elevation: 0 };
        if (u.id === scout.id) return { ...u, x: cx, y: cy, elevation: targetLvl, platformId: null, insideBuildingId: null };
        return u;
      }),
    };
    b = { ...b, camps: syncCampOccupancy(b.camps, b.units, b.obstacles) };
    assert.equal(canUnitCaptureCamp(b, scout.id), `camp_l${targetLvl}`);
    b = advanceBaseCaptureProgress(b, 'ardenna');
    assert.equal(b.camps[0].captureTurns, 1, `Level ${targetLvl} camp must advance capture progress`);
  }
});

test('P1.4 & P1.8: Exact center of sp7_camp_enemy_hq (2780, 930, elev 1) captures in 2 consecutive turns and triggers victory', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(SCHWARZWALD_TANK_MISSION, campaign, { weatherOverride: 'clear_day' });
  const hq = battle.camps.find((c) => c.id === 'sp7_camp_enemy_hq')!;
  assert.equal(hq.x, 2780);
  assert.equal(hq.y, 930);
  assert.equal(getContinuousTerrainLevelAt(hq.x, hq.y, battle.obstacles).level, 1);

  const edelweiss = battle.units.find((u) => u.faction === 'ardenna' && u.alive)!;
  battle = {
    ...battle,
    units: battle.units.map((u) => {
      if (u.faction === 'imperial') return { ...u, x: 1550, y: 800, elevation: 0 };
      if (u.id === edelweiss.id) return { ...u, x: hq.x, y: hq.y, elevation: 1, platformId: null, insideBuildingId: null };
      return u;
    }),
  };
  battle = { ...battle, camps: syncCampOccupancy(battle.camps, battle.units, battle.obstacles) };
  assert.equal(canUnitCaptureCamp(battle, edelweiss.id), 'sp7_camp_enemy_hq');

  // Turn 1 hold -> progress 1/2, ongoing
  battle = advanceBaseCaptureProgress(battle, 'ardenna');
  assert.equal(battle.camps.find((c) => c.id === 'sp7_camp_enemy_hq')!.captureTurns, 1);
  assert.equal(battle.outcome, 'ongoing');

  // Turn 2 hold -> progress 2/2, owned by ardenna, VICTORY!
  battle = advanceBaseCaptureProgress(battle, 'ardenna');
  const hqAfter = battle.camps.find((c) => c.id === 'sp7_camp_enemy_hq')!;
  assert.equal(hqAfter.owner, 'ardenna');
  assert.equal(hqAfter.captureTurns, BASE_CAPTURE_TURNS_REQUIRED);
  assert.equal(battle.outcome, 'victory');
});

test('P1.5: Camp capture progress resets immediately if capturing unit leaves the zone', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(SCHWARZWALD_TANK_MISSION, campaign, { weatherOverride: 'clear_day' });
  const hq = battle.camps.find((c) => c.id === 'sp7_camp_enemy_hq')!;
  const edelweiss = battle.units.find((u) => u.faction === 'ardenna')!;

  battle = {
    ...battle,
    units: battle.units.map((u) => {
      if (u.faction === 'imperial') return { ...u, x: 1550, y: 800, elevation: 0 };
      if (u.id === edelweiss.id) return { ...u, x: hq.x, y: hq.y, elevation: 1 };
      return u;
    }),
  };
  battle = { ...battle, camps: syncCampOccupancy(battle.camps, battle.units, battle.obstacles) };
  battle = advanceBaseCaptureProgress(battle, 'ardenna');
  assert.equal(battle.camps.find((c) => c.id === hq.id)!.captureTurns, 1);

  // Move unit out of camp radius -> progress must reset to 0
  battle = {
    ...battle,
    units: battle.units.map((u) => (u.id === edelweiss.id ? { ...u, x: hq.x - 220, y: hq.y, elevation: 0 } : u)),
  };
  battle = { ...battle, camps: syncCampOccupancy(battle.camps, battle.units, battle.obstacles) };
  assert.equal(battle.camps.find((c) => c.id === hq.id)!.captureTurns, 0);
  battle = advanceBaseCaptureProgress(battle, 'ardenna');
  assert.equal(battle.camps.find((c) => c.id === hq.id)!.captureTurns, 0);
});

test('P1.6: Camp capture is interrupted and reset when an enemy defender arrives in the zone', () => {
  const campaign = createInitialCampaignState();
  let battle = createBattleState(SCHWARZWALD_TANK_MISSION, campaign, { weatherOverride: 'clear_day' });
  const hq = battle.camps.find((c) => c.id === 'sp7_camp_enemy_hq')!;
  const edelweiss = battle.units.find((u) => u.faction === 'ardenna')!;
  const enemy = battle.units.find((u) => u.faction === 'imperial')!;

  battle = {
    ...battle,
    units: battle.units.map((u) => {
      if (u.faction === 'imperial') return { ...u, x: 1550, y: 800, elevation: 0 };
      if (u.id === edelweiss.id) return { ...u, x: hq.x, y: hq.y, elevation: 1 };
      return u;
    }),
  };
  battle = { ...battle, camps: syncCampOccupancy(battle.camps, battle.units, battle.obstacles) };
  battle = advanceBaseCaptureProgress(battle, 'ardenna');
  assert.equal(battle.camps.find((c) => c.id === hq.id)!.captureTurns, 1);

  // Defender enters the same elevated surface inside camp radius
  battle = {
    ...battle,
    units: battle.units.map((u) => (u.id === enemy.id ? { ...u, x: hq.x + 30, y: hq.y, elevation: 1 } : u)),
  };
  battle = { ...battle, camps: syncCampOccupancy(battle.camps, battle.units, battle.obstacles) };
  assert.equal(canUnitCaptureCamp(battle, edelweiss.id), null);
  assert.equal(battle.camps.find((c) => c.id === hq.id)!.captureTurns, 0);
});

test('P1.7: Unit on wrong floor, watchtower platform, or mismatched elevation cannot capture camp', () => {
  const campaign = createInitialCampaignState();
  const baseBattle = createBattleState(SCHWARZWALD_TANK_MISSION, campaign, { weatherOverride: 'clear_day' });
  const hq = baseBattle.camps.find((c) => c.id === 'sp7_camp_enemy_hq')!;
  const unit = baseBattle.units.find((u) => u.faction === 'ardenna')!;

  // Case A: Standing on watchtower platform above camp
  const onTower = { ...unit, x: hq.x, y: hq.y, elevation: 1, platformId: 'tower_1', insideBuildingId: null };
  assert.equal(isUnitOnCampSurface(onTower, hq, baseBattle.obstacles), false);

  // Case B: Standing on 2nd floor of a building
  const onFloor2 = { ...unit, x: hq.x, y: hq.y, elevation: 1, platformId: null, insideBuildingId: 'bldg_1', buildingFloor: 2 };
  assert.equal(isUnitOnCampSurface(onFloor2, hq, baseBattle.obstacles), false);

  // Case C: Wrong logical elevation tier (elevation 0 or 2 at an elevation-1 camp)
  const wrongElev0 = { ...unit, x: hq.x, y: hq.y, elevation: 0, platformId: null, insideBuildingId: null };
  const wrongElev2 = { ...unit, x: hq.x, y: hq.y, elevation: 2, platformId: null, insideBuildingId: null };
  assert.equal(isUnitOnCampSurface(wrongElev0, hq, baseBattle.obstacles), false);
  assert.equal(isUnitOnCampSurface(wrongElev2, hq, baseBattle.obstacles), false);
});

test('P2: Unified calculateMovementCost matches real moveUnitStep on m1_brul_bridge ramp and crater within <= 1 AP across 30/60/120/144 FPS', () => {
  const campaign = createInitialCampaignState();
  const m1 = MISSIONS[0];
  const baseBattle = createBattleState(m1, campaign, { weatherOverride: 'clear_day' });
  const ramp = baseBattle.obstacles.find((o) => o.id === 'o1_west_ramp')!;
  assert.ok(ramp, 'o1_west_ramp must exist');

  // Place Viktor at the south foot of ramp heading straight north up the ramp for 54px
  const startX = ramp.x + ramp.w * 0.5;
  const startY = ramp.y + ramp.h - 4;
  const endY = startY - 54;
  const viktor = baseBattle.units.find((u) => u.id === 'p_viktor')!;
  const setupBattle: typeof baseBattle = {
    ...baseBattle,
    phase: 'player_action',
    selectedUnitId: viktor.id,
    units: baseBattle.units.map((u) =>
      u.id === viktor.id
        ? {
            ...u,
            x: startX,
            y: startY,
            facing: -Math.PI / 2,
            ap: 200,
            maxAp: 200,
            elevation: Math.round(getContinuousTerrainLevelAt(startX, startY, baseBattle.obstacles).level),
          }
        : u.faction === 'imperial'
          ? { ...u, x: 2200, y: 1500 }
          : u,
    ),
  };

  const vUnit = setupBattle.units.find((u) => u.id === viktor.id)!;
  const forecast = calculateMovementCost({
    unit: vUnit,
    waypoints: [
      { x: startX, y: startY },
      { x: startX, y: endY },
    ],
    obstacles: setupBattle.obstacles,
    craters: setupBattle.craters,
    mapWidth: setupBattle.width,
    mapHeight: setupBattle.height,
  });

  // Measure actual AP spent at 30, 60, 120, and 144 FPS
  const actualCosts: number[] = [];
  for (const fps of [30, 60, 120, 144]) {
    let cur = setupBattle;
    const dt = 1 / fps;
    const apStart = cur.units.find((u) => u.id === viktor.id)!.ap;
    for (let step = 0; step < fps * 4; step++) {
      const u = cur.units.find((x) => x.id === viktor.id)!;
      const rem = u.y - endY;
      if (rem <= 0.35) break;
      const stepDist = 175 * dt;
      const speedScale = rem < stepDist ? Math.max(0.15, rem / stepDist) : 1;
      cur = moveUnitStep(cur, viktor.id, 0, -1, dt, false, speedScale).state;
    }
    const uEnd = cur.units.find((u) => u.id === viktor.id)!;
    const spent = apStart - uEnd.ap;
    actualCosts.push(spent);
    assert.ok(
      Math.abs(spent - forecast.totalApCost) <= 1.0,
      `Ramp AP mismatch at ${fps} FPS: forecast=${forecast.totalApCost.toFixed(2)}, actual=${spent.toFixed(2)}`,
    );
  }
  const fpsSpread = Math.max(...actualCosts) - Math.min(...actualCosts);
  assert.ok(fpsSpread <= 1.0, `FPS invariance spread must be <= 1 AP (got ${fpsSpread.toFixed(3)})`);

  // Also test tank driving through a shell crater: forecast vs real <= 1 AP
  const tank = baseBattle.units.find((u) => u.isTank && u.faction === 'ardenna')!;
  const craterBattle: typeof baseBattle = {
    ...baseBattle,
    phase: 'player_action',
    selectedUnitId: tank.id,
    obstacles: [],
    craters: [{ id: 'test_crater_1', x: 460, y: 500, radius: 55 }],
    tankTurnMoveRemaining: 240,
    tankTurnMoveByUnit: { ...(baseBattle.tankTurnMoveByUnit ?? {}), [tank.id]: 240 },
    units: baseBattle.units.map((u) =>
      u.id === tank.id
        ? { ...u, x: 380, y: 500, facing: 0, ap: 220, maxAp: 220, elevation: 0 }
        : u.faction === 'imperial'
          ? { ...u, x: 2200, y: 1500 }
          : { ...u, x: 120, y: 120 },
    ),
  };
  const tUnit = craterBattle.units.find((u) => u.id === tank.id)!;
  const tankForecast = calculateMovementCost({
    unit: tUnit,
    waypoints: [
      { x: 380, y: 500 },
      { x: 540, y: 500 },
    ],
    obstacles: craterBattle.obstacles,
    craters: craterBattle.craters,
    tankTurnBudgetRemaining: craterBattle.tankTurnMoveRemaining,
    mapWidth: craterBattle.width,
    mapHeight: craterBattle.height,
  });
  let tCur = craterBattle;
  const tApStart = tUnit.ap;
  for (let i = 0; i < 400; i++) {
    const u = tCur.units.find((x) => x.id === tank.id)!;
    const rem = 540 - u.x;
    if (rem <= 0.4) break;
    const dt = 1 / 60;
    const stepDist = 115 * dt;
    tCur = moveUnitStep(tCur, tank.id, 1, 0, dt, false, rem < stepDist ? Math.max(0.15, rem / stepDist) : 1).state;
  }
  const tankActualAp = tApStart - tCur.units.find((u) => u.id === tank.id)!.ap;
  assert.ok(
    Math.abs(tankActualAp - tankForecast.totalApCost) <= 1.0,
    `Tank crater AP mismatch: forecast=${tankForecast.totalApCost.toFixed(2)}, actual=${tankActualAp.toFixed(2)}`,
  );
});

test('P3: Swept tank rotation OBB catches intermediate corner obstacles and allows unobstructed arcs', () => {
  const campaign = createInitialCampaignState();
  const baseBattle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const tank = baseBattle.units.find((u) => u.isTank && u.faction === 'ardenna')!;
  const wallObs = {
    id: 'corner_wall',
    kind: 'wall' as const,
    x: 522,
    y: 448,
    w: 44,
    h: 44,
    blocksMovement: true,
    blocksSight: true,
    grantsCover: true,
  };
  const testState: typeof baseBattle = {
    ...baseBattle,
    obstacles: [wallObs],
    units: [
      { ...tank, x: 500, y: 500, facing: 0, elevation: 0 },
    ],
  };
  const t = testState.units[0];

  // Rotating north-east (-PI/2) sweeps the long front/rear corners through (522..566, 448..492)
  const blockedSweep = validateUnitRotationSweep(t, 500, 500, 0, -Math.PI / 2, testState, { ignoreUnits: true });
  assert.equal(blockedSweep.valid, false, 'Swept tank rotation through corner wall must be rejected');

  // With wall removed, exact same rotation arc succeeds
  const clearState = { ...testState, obstacles: [] };
  const clearSweep = validateUnitRotationSweep(t, 500, 500, 0, -Math.PI / 2, clearState, { ignoreUnits: true });
  assert.equal(clearSweep.valid, true, 'Swept tank rotation in open terrain must succeed');
});

test('P4: Four difficulty presets scale battle parameters cleanly, keep EN free of Cyrillic, and migrate legacy saves', () => {
  const story = getDifficultyPreset('story');
  const normal = getDifficultyPreset('normal');
  const hard = getDifficultyPreset('hard');
  const expert = getDifficultyPreset('expert');

  assert.equal(Object.keys(DIFFICULTY_PRESETS).length, 4);
  assert.ok(story.enemyHpMult < normal.enemyHpMult && normal.enemyHpMult < hard.enemyHpMult && hard.enemyHpMult < expert.enemyHpMult);
  assert.ok(story.enemyDamageMult < normal.enemyDamageMult && normal.enemyDamageMult < hard.enemyDamageMult && hard.enemyDamageMult < expert.enemyDamageMult);
  assert.ok(story.playerCpBonus >= normal.playerCpBonus && normal.playerCpBonus >= expert.playerCpBonus);
  assert.ok(story.enemyCpBonus < normal.enemyCpBonus && normal.enemyCpBonus < hard.enemyCpBonus && hard.enemyCpBonus < expert.enemyCpBonus);

  // Verify EN localization for difficulty labels has zero Cyrillic
  for (const key of ['difficultyLabel', 'diffStory', 'diffNormal', 'diffHard', 'diffExpert', 'diffDescStory', 'diffDescNormal', 'diffDescHard', 'diffDescExpert'] as const) {
    const enText = t('en', key);
    assert.ok(enText.length > 0 && !/[А-Яа-яЁёІіЇїЄє]/.test(enText), `EN key ${key} must have no Cyrillic: "${enText}"`);
  }

  // Verify difficulty propagates into battle state and legacy saves default cleanly to 'normal'
  const campHard = setCampaignDifficulty(createInitialCampaignState(), 'hard');
  const campStory = setCampaignDifficulty(createInitialCampaignState(), 'story');
  const bHard = createBattleState(MISSIONS[0], campHard, { weatherOverride: 'clear_day' });
  const bStory = createBattleState(MISSIONS[0], campStory, { weatherOverride: 'clear_day' });
  const eHard = bHard.units.find((u) => u.faction === 'imperial')!;
  const eStory = bStory.units.find((u) => u.faction === 'imperial')!;
  assert.ok(eHard.maxHp > eStory.maxHp, 'Hard difficulty enemies must have higher HP than Story difficulty');
  assert.equal(bHard.difficulty, 'hard');

  const legacySlot = {
    slotId: 'slot_1' as const,
    savedAt: new Date().toISOString(),
    label: 'Legacy No Difficulty',
    screen: 'hub' as const,
    hubTab: 'map' as const,
    campaign: { ...createInitialCampaignState(), difficulty: undefined },
    battle: null,
    meta: { missionTitle: 'Test', turn: 1, completedCount: 0, trophiesCount: 0 },
  };
  const migrated = migrateSaveSlot(legacySlot);
  assert.equal(migrated?.campaign.difficulty, 'normal');
});

test('P5: Expanded map validator verifies all 13 missions (all spawns, elevated camps, doorways, ramps, secrets & real moveUnitStep walks) with 0 errors and 0 warnings', () => {
  const res = validateAllMissions([...MISSIONS, SCHWARZWALD_TANK_MISSION]);
  assert.equal(res.reports.length, 13);
  assert.equal(res.totalErrors, 0, `Expected 0 validation errors, got ${res.totalErrors}: ${res.reports.flatMap((r) => r.errors.map((e) => `${r.missionId}:${e.code}:${e.message}`)).join('; ')}`);
  assert.equal(res.totalWarnings, 0, `Expected 0 validation warnings, got ${res.totalWarnings}: ${res.reports.flatMap((r) => r.warnings.map((w) => `${r.missionId}:${w.code}:${w.message}`)).join('; ')}`);
  for (const r of res.reports) {
    assert.ok(r.coverage.realWalkTests.length >= 1, `${r.missionId} must run at least 1 real moveUnitStep walk test`);
    for (const w of r.coverage.realWalkTests) {
      assert.equal(w.passed, true, `${r.missionId} real walk for ${w.unitId} must pass (dist=${w.finalDistPx})`);
    }
  }
});

test('P6: Analytical 2-bone leg IK hits target without backward knee hyperextension, adapts to uneven L/R ground, and tank wheels/tracks have zero idle spin and exact rolling sync', () => {
  // 1) 2-bone IK forward kinematics exactness & anatomical knee constraint (kneeZ <= 0)
  const L1 = SOLDIER_LEG_METRICS.thighLength;
  const L2 = SOLDIER_LEG_METRICS.shinLength;
  const targets = [
    { x: 0, y: -0.62, slope: 0 },
    { x: 0.24, y: -0.52, slope: 0.22 },
    { x: -0.22, y: -0.54, slope: -0.18 },
    { x: 0.12, y: -0.38, slope: 0.3 }, // climbing high step
  ];
  for (const tgt of targets) {
    const ik = solveTwoBoneLegIK(tgt.x, tgt.y, L1, L2, tgt.slope);
    assert.ok(ik.kneeZ <= 0.0001, `Knee must never bend backward (got kneeZ=${ik.kneeZ})`);
    assert.ok(Math.abs(ik.solvedAnkleX - tgt.x) < 0.01, `IK ankle X mismatch: ${ik.solvedAnkleX} vs ${tgt.x}`);
    assert.ok(Math.abs(ik.solvedAnkleY - tgt.y) < 0.01, `IK ankle Y mismatch: ${ik.solvedAnkleY} vs ${tgt.y}`);
    // Ankle compensates shin pitch to align sole with slope
    const solePitch = ik.hipZ + ik.kneeZ + ik.ankleZ;
    assert.ok(Math.abs(solePitch - tgt.slope) < 0.05 || Math.abs(ik.ankleZ) >= 0.61);
  }

  // 2) Distinct class gait profiles
  assert.ok(CLASS_POSTURES.scout.runStrideLen > CLASS_POSTURES.lancer.runStrideLen);
  assert.ok(CLASS_POSTURES.sniper.bobAmp < CLASS_POSTURES.scout.bobAmp);

  // 3) Uneven terrain produces distinct left vs right knee bends in updateSoldierAnimation
  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const soldier = battle.units.find((u) => !u.isTank && u.faction === 'ardenna')!;
  const mesh = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const upperBody = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  const leftKnee = new THREE.Group();
  const rightKnee = new THREE.Group();
  const leftAnkle = new THREE.Group();
  const rightAnkle = new THREE.Group();
  const rig = {
    unitId: soldier.id,
    isTank: false,
    bodyGroup,
    upperBody,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    leftAnkle,
    rightAnkle,
    selectionRing: new THREE.Mesh(),
    hitMaterials: [],
    baseEmissiveHex: [],
  };
  const rt = createUnitAnimRuntime(soldier.id);
  // Sloped ground rising in +Z (left foot higher than right foot)
  const sampleUneven = (_wx: number, wz: number) => (wz > 0 ? 0.22 : -0.04);
  for (let i = 0; i < 40; i++) {
    updateSoldierAnimation(mesh, rig, { ...soldier, facing: 0 }, rt, 0, 0, {
      dt: 1 / 60,
      elapsed: i / 60,
      isSelected: false,
      isTargetMode: false,
      battleOutcome: 'ongoing',
      sampleSurfaceY: sampleUneven,
    });
  }
  assert.ok(
    leftKnee.rotation.z < rightKnee.rotation.z - 0.12,
    `Higher left foot must bend left knee deeper than lower right foot (L=${leftKnee.rotation.z.toFixed(3)}, R=${rightKnee.rotation.z.toFixed(3)})`,
  );

  // 4) Exact tank wheel/sprocket/track sync & strictly ZERO spin when stationary
  const idleStep = computeTankTrackWheelStep(0, 0, 1.166, 0.2756, 0.3392, 0.7526);
  assert.equal(idleStep.moved, false);
  assert.equal(idleStep.leftRoadWheelDelta, 0);
  assert.equal(idleStep.rightRoadWheelDelta, 0);
  assert.equal(idleStep.leftTrackUDelta, 0);
  assert.equal(idleStep.rightTrackUDelta, 0);

  const dist = 2.5;
  const roadR = 0.2756;
  const sprocketR = 0.3392;
  const tileLen = 0.7526;
  const driveStep = computeTankTrackWheelStep(dist, 0, 1.166, roadR, sprocketR, tileLen);
  assert.equal(driveStep.moved, true);
  assert.ok(Math.abs(Math.abs(driveStep.leftRoadWheelDelta) * roadR - dist) < 1e-6, 'Road wheel rolling arc must equal linear distance');
  assert.ok(Math.abs(Math.abs(driveStep.leftSprocketDelta) * sprocketR - dist) < 1e-6, 'Sprocket rolling arc must equal linear distance');
  assert.ok(Math.abs(driveStep.leftTrackUDelta * tileLen - dist) < 1e-6, 'Track UV travel must equal linear distance');

  // Stationary updateTankAnimation produces strictly zero wheel rotation over 60 frames
  const tank = battle.units.find((u) => u.isTank && u.faction === 'ardenna')!;
  const tankMesh = new THREE.Group();
  const lWheel = new THREE.Group();
  const rWheel = new THREE.Group();
  const tankRig = {
    unitId: tank.id,
    isTank: true,
    chassisGroup: new THREE.Group(),
    turretGroup: new THREE.Group(),
    leftWheels: [lWheel],
    rightWheels: [rWheel],
    selectionRing: new THREE.Mesh(),
    hitMaterials: [],
    baseEmissiveHex: [],
  };
  const tankRt = createUnitAnimRuntime(tank.id);
  for (let i = 0; i < 60; i++) {
    updateTankAnimation(tankMesh, tankRig, { ...tank, facing: 0 }, tankRt, 10, 5, {
      dt: 1 / 60,
      elapsed: i / 60,
      isSelected: false,
      isTargetMode: false,
      battleOutcome: 'ongoing',
      sampleSurfaceY: () => 0,
    });
  }
  assert.equal(lWheel.rotation.z, 0, 'Stationary tank wheels must never spin');
  assert.equal(rWheel.rotation.z, 0, 'Stationary tank wheels must never spin');
});

test('S3.1: WorldScaleConfig anchors architecture and corridors to soldier height H = 2.20 m and scales AP sublinearly on large maps', () => {
  assert.equal(WORLD_SCALE.mapGeometryVersion, 3);
  assert.equal(WORLD_SCALE.soldierHeightM, 2.2);
  assert.equal(WORLD_SCALE.soldierHeightPx, 27.5);
  assert.ok(WORLD_SCALE.architecture.doorHeightH >= 1.15 && WORLD_SCALE.architecture.doorHeightH <= 1.35);
  assert.ok(WORLD_SCALE.architecture.groundFloorH >= 1.6 && WORLD_SCALE.architecture.groundFloorH <= 2.1);
  assert.ok(WORLD_SCALE.corridors.narrowAlleyStdPx < WORLD_SCALE.corridors.streetStdPx);
  assert.ok(WORLD_SCALE.corridors.streetStdPx < WORLD_SCALE.corridors.boulevardStdPx);
  // Larger Stage 3 maps reduce raw AP/px friction smoothly while remaining bounded
  const legacyScale = getMapMovementApScale(1656, 1034);
  const capitalScale = getMapMovementApScale(3800, 4400);
  const schwarzwaldScale = getMapMovementApScale(4400, 3200);
  assert.ok(capitalScale < legacyScale, 'Larger Eisengrad map must ease AP/px friction vs legacy');
  assert.ok(schwarzwaldScale < legacyScale, 'Larger Schwarzwald map must ease AP/px friction vs legacy');
  assert.ok(capitalScale >= 0.45 && capitalScale <= 1.0);
});

test('S3.2: Third-person action camera frames infantry at 50-60% height (head 40-48% from top) and tanks at 35-50% across 16:9, 16:10, and 21:9', () => {
  const aspects = [
    { name: '16:9', ratio: 16 / 9 },
    { name: '16:10', ratio: 16 / 10 },
    { name: '21:9', ratio: 21 / 9 },
  ];
  for (const a of aspects) {
    // Infantry framing
    const infPose = computeThirdPersonPose({
      unitX: 10,
      unitY: 0,
      unitZ: 12,
      viewAngle: 0,
      isTank: false,
      isIndoors: false,
      stance: 'standing',
      zoomFactor: 1.0,
      settings: DEFAULT_CAMERA_SETTINGS,
    });
    const infCam = new THREE.PerspectiveCamera(infPose.fov, a.ratio, 0.1, 400);
    infCam.position.copy(infPose.position);
    infCam.lookAt(infPose.target);
    const infFrame = measureUnitScreenFraming(infCam, new THREE.Vector3(10, 0, 12), SOLDIER_HEIGHT_M);
    assert.equal(infFrame.inViewport, true, `Infantry must be in viewport on ${a.name}`);
    assert.ok(
      infFrame.unitHeightPct >= 50 && infFrame.unitHeightPct <= 60,
      `Infantry height on ${a.name} must be 50-60% (got ${infFrame.unitHeightPct}%)`,
    );
    assert.ok(
      infFrame.headTopPct >= 40 && infFrame.headTopPct <= 48,
      `Infantry headTopPct on ${a.name} must be 40-48% (got ${infFrame.headTopPct}%)`,
    );

    // Tank framing (canonical hull+turret height = 2.65 m)
    const tankPose = computeThirdPersonPose({
      unitX: 25,
      unitY: 0,
      unitZ: 20,
      viewAngle: Math.PI * 0.25,
      isTank: true,
      isIndoors: false,
      stance: 'standing',
      zoomFactor: 1.0,
      settings: DEFAULT_CAMERA_SETTINGS,
    });
    const tankCam = new THREE.PerspectiveCamera(tankPose.fov, a.ratio, 0.1, 400);
    tankCam.position.copy(tankPose.position);
    tankCam.lookAt(tankPose.target);
    const tankFrame = measureUnitScreenFraming(tankCam, new THREE.Vector3(25, 0, 20), 2.65);
    assert.equal(tankFrame.inViewport, true, `Tank must be in viewport on ${a.name}`);
    assert.ok(
      tankFrame.unitHeightPct >= 35 && tankFrame.unitHeightPct <= 50,
      `Tank height on ${a.name} must be 35-50% (got ${tankFrame.unitHeightPct}%)`,
    );
  }
});

test('S3.3: Multi-ray whisker camera wall collision pulls camera cleanly in front of masonry facades and releases in open streets', () => {
  const wallGeo = new THREE.BoxGeometry(0.6, 8, 12);
  const wallMat = new THREE.MeshBasicMaterial();
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  // Unit at origin facing +X; desired camera at (-4.6, 2.5, 0); wall behind unit at x = -2.3
  wallMesh.position.set(-2.3, 4, 0);
  wallMesh.updateMatrixWorld(true);

  const unitPos = new THREE.Vector3(0, 0, 0);
  const desired = new THREE.Vector3(-4.6, 2.5, 0);
  const collState = { currentFraction: 1.0 };
  const resolved = new THREE.Vector3();

  for (let i = 0; i < 30; i++) {
    resolveCameraWallCollision(unitPos, desired, [wallMesh], collState, 1 / 60, {
      isTank: false,
      isIndoors: false,
      minDist: 1.35,
    }, resolved);
  }
  assert.ok(resolved.x > -2.3, `Camera must pull in front of wall at x=-2.3 (got x=${resolved.x.toFixed(2)})`);
  assert.ok(collState.currentFraction < 0.75, `Collision fraction must contract near wall (got ${collState.currentFraction.toFixed(2)})`);

  // Removing wall lets camera smoothly release back toward full desired distance
  for (let i = 0; i < 60; i++) {
    resolveCameraWallCollision(unitPos, desired, [], collState, 1 / 60, {
      isTank: false,
      isIndoors: false,
      minDist: 1.35,
    }, resolved);
  }
  assert.ok(collState.currentFraction > 0.96, `Camera must smoothly release when unobstructed (got ${collState.currentFraction.toFixed(2)})`);
  wallGeo.dispose();
  wallMat.dispose();
});

test('S3.4: Save migration upgrades pre-v3 battle saves to MAP_GEOMETRY_VERSION 3 and relocates stranded units onto valid terrain', () => {
  const campaign = createInitialCampaignState();
  const freshBattle = createBattleState(MISSIONS[1], campaign, { weatherOverride: 'clear_day' });
  const solidBuilding = freshBattle.obstacles.find((o) => o.kind === 'building' && !o.enterable)!;
  assert.ok(solidBuilding, 'Mission II must have a solid non-enterable building for migration test');

  // Construct a pre-v3 save where a unit sits inside a Stage 3 building footprint
  const legacyBattle = {
    ...freshBattle,
    mapGeometryVersion: 2,
    units: freshBattle.units.map((u, idx) =>
      idx === 0
        ? { ...u, x: solidBuilding.x + solidBuilding.w * 0.5, y: solidBuilding.y + solidBuilding.h * 0.5 }
        : u,
    ),
  };
  const migratedSlot = migrateSaveSlot({
    slotId: 'slot_2',
    savedAt: new Date().toISOString(),
    label: 'Pre-Stage-3 Battle Save',
    screen: 'playing',
    campaign,
    battle: legacyBattle,
    meta: { missionTitle: freshBattle.missionTitle, turn: 2, completedCount: 1, trophiesCount: 0 },
  });
  assert.ok(migratedSlot?.battle, 'Migrated battle slot must exist');
  assert.equal(migratedSlot!.battle!.mapGeometryVersion, MAP_GEOMETRY_VERSION);
  const relocated = migratedSlot!.battle!.units[0];
  const check = validateUnitPlacement(relocated, relocated.x, relocated.y, relocated.facing, migratedSlot!.battle!, {
    ignoreUnits: true,
  });
  assert.equal(check.valid, true, `Relocated unit must land on valid passable terrain (${check.reason ?? 'ok'})`);
});

test('S3.5: All 13 Stage 3 maps carry geometry v3, bespoke distinct layouts (m2 != m7 != m10), and m10 has >= 64 buildings', () => {
  const allMissions = [...MISSIONS, SCHWARZWALD_TANK_MISSION];
  assert.equal(allMissions.length, 13);
  for (const m of allMissions) {
    assert.equal(m.mapGeometryVersion, MAP_GEOMETRY_VERSION, `${m.id} must have mapGeometryVersion === 3`);
    assert.ok(m.width >= 2300 && m.height >= 1400, `${m.id} must be full Stage 3 scale (${m.width}x${m.height})`);
  }

  const m2 = MISSIONS.find((m) => m.id === 'm2_brul_quarters')!;
  const m7 = MISSIONS.find((m) => m.id === 'm7_osthaven_urban')!;
  const m10 = MISSIONS.find((m) => m.id === 'm10_eisengrad_capital')!;

  // Distinct dimensions & building counts across the three urban cities
  assert.notEqual(`${m2.width}x${m2.height}`, `${m7.width}x${m7.height}`);
  assert.notEqual(`${m7.width}x${m7.height}`, `${m10.width}x${m10.height}`);
  assert.notEqual(`${m2.width}x${m2.height}`, `${m10.width}x${m10.height}`);

  const m2Bldgs = m2.obstacles.filter((o) => o.kind === 'building').length;
  const m7Bldgs = m7.obstacles.filter((o) => o.kind === 'building').length;
  const m10Bldgs = m10.obstacles.filter((o) => o.kind === 'building').length;
  assert.ok(m2Bldgs >= 30, `m2_brul_quarters must have >= 30 buildings (got ${m2Bldgs})`);
  assert.ok(m7Bldgs >= 30, `m7_osthaven_urban must have >= 30 buildings (got ${m7Bldgs})`);
  assert.ok(m10Bldgs >= 64, `m10_eisengrad_capital must have >= 64 buildings (got ${m10Bldgs})`);
});

test('S3.6: Stage 3 map localization tables have zero Cyrillic in EN and full UK coverage', () => {
  const enKeys = Object.keys(STAGE3_MAPS_EN);
  const ukKeys = Object.keys(STAGE3_MAPS_UK);
  assert.ok(enKeys.length >= 250, `Expected rich Stage 3 EN label dictionary (got ${enKeys.length})`);
  assert.equal(enKeys.length, ukKeys.length, 'EN and UK Stage 3 dictionaries must have matching key counts');
  for (const k of enKeys) {
    const enVal = STAGE3_MAPS_EN[k];
    const ukVal = STAGE3_MAPS_UK[k];
    assert.ok(enVal.length > 0 && !/[А-Яа-яЁёІіЇїЄє]/.test(enVal), `EN leak for "${k}": "${enVal}"`);
    assert.ok(typeof ukVal === 'string' && ukVal.length > 0, `Missing UK translation for "${k}"`);
  }
});

test('S4.1: FramePerfTracker & splitFrameDelta report real unclamped FPS accurately at 5, 10, 15, and 20 FPS', async () => {
  const { FramePerfTracker, splitFrameDelta } = await import('./three/perfMetrics');

  // Verify splitFrameDelta clamps simulation/animation dt without corrupting realDeltaTime
  const slowSplit = splitFrameDelta(1200, 1000); // 5 FPS (200ms frame)
  assert.equal(slowSplit.realDeltaTime, 0.2);
  assert.equal(slowSplit.simulationDeltaTime, 0.05);
  assert.equal(slowSplit.animationDeltaTime, 0.05);

  const testCases = [
    { frameMs: 200, expectedFps: 5 },
    { frameMs: 100, expectedFps: 10 },
    { frameMs: 66.6667, expectedFps: 15 },
    { frameMs: 50, expectedFps: 20 },
  ];

  for (const { frameMs, expectedFps } of testCases) {
    const tracker = new FramePerfTracker(120);
    let now = 1000;
    for (let i = 0; i < 15; i++) {
      const next = now + frameMs;
      const split = splitFrameDelta(next, now);
      tracker.recordFrame(split.realDeltaTime);
      now = next;
    }
    const snap = tracker.computeStats();
    assert.ok(
      Math.abs(snap.fps - expectedFps) <= 0.6,
      `At ${frameMs}ms/frame, real FPS must be ~${expectedFps} (got ${snap.fps})`,
    );
    assert.ok(
      Math.abs(snap.avgFrameMs - frameMs) <= 1.0,
      `At ${frameMs}ms/frame, avgFrameMs must be ~${frameMs} (got ${snap.avgFrameMs})`,
    );
    assert.ok(
      snap.onePercentLowFps <= snap.fps + 0.5 && snap.onePercentLowFps > 0,
      `1% low FPS must be valid (got ${snap.onePercentLowFps})`,
    );
    assert.ok(snap.p95FrameMs >= frameMs - 1.0, `p95FrameMs must reflect real frame time (got ${snap.p95FrameMs})`);
  }
});

test('S4.2: Special mission save migration upgrades legacy 1920x1120 Schwarzwald saves (both v2 and mis-stamped v3) and preserves campaign progress', async () => {
  const { findMissionById } = await import('./data');
  assert.equal(findMissionById('sp_schwarzwald_tanks')?.id, 'sp_schwarzwald_tanks');
  assert.equal(findMissionById('m2_brul_quarters')?.id, 'm2_brul_quarters');

  const campaign = createInitialCampaignState();
  campaign.completedMissions = [0, 1];
  campaign.base.dct = 7777;

  const freshSchwarzwald = createBattleState(SCHWARZWALD_TANK_MISSION, campaign, { weatherOverride: 'clear_day' });
  assert.equal(freshSchwarzwald.width, SCHWARZWALD_TANK_MISSION.width);
  assert.equal(freshSchwarzwald.height, SCHWARZWALD_TANK_MISSION.height);

  // Test both a legacy v2 save AND a previously broken save that got stamped v3 with old 1920x1120 dims
  for (const legacyVersion of [2, 3]) {
    const legacyBattle = {
      ...freshSchwarzwald,
      mapGeometryVersion: legacyVersion,
      width: 1920,
      height: 1120,
      obstacles: freshSchwarzwald.obstacles.slice(0, 3),
      units: freshSchwarzwald.units.map((u, idx) =>
        idx === 0 ? { ...u, x: 40, y: 40 } : u,
      ),
    };
    const migrated = migrateSaveSlot({
      slotId: 'slot_3',
      savedAt: new Date().toISOString(),
      label: `Legacy Schwarzwald v${legacyVersion}`,
      screen: 'playing',
      campaign,
      battle: legacyBattle,
      meta: { missionTitle: freshSchwarzwald.missionTitle, turn: 3, completedCount: 2, trophiesCount: 0 },
    });
    assert.ok(migrated?.battle, `Migrated Schwarzwald v${legacyVersion} slot must exist`);
    assert.equal(migrated!.battle!.width, SCHWARZWALD_TANK_MISSION.width, 'Must upgrade width to canonical v3 width');
    assert.equal(migrated!.battle!.height, SCHWARZWALD_TANK_MISSION.height, 'Must upgrade height to canonical v3 height');
    assert.equal(migrated!.battle!.mapGeometryVersion, MAP_GEOMETRY_VERSION);
    assert.equal(migrated!.battle!.obstacles.length, SCHWARZWALD_TANK_MISSION.obstacles.length);
    assert.deepEqual(migrated!.campaign.completedMissions, [0, 1]);
    assert.equal(migrated!.campaign.base.dct, 7777);
    const relocated = migrated!.battle!.units[0];
    const check = validateUnitPlacement(relocated, relocated.x, relocated.y, relocated.facing, migrated!.battle!, {
      ignoreUnits: true,
    });
    assert.equal(check.valid, true, `Relocated Schwarzwald tank must be valid (${check.reason ?? 'ok'})`);
  }
});

test('S4.3: AI simulator resolves navigation cleanly on audited m2_brul_quarters (seed 35894) and m5_verden_night (seed 50077) with zero nav_error', async () => {
  const { simulateMissionBatch } = await import('./simulator');
  const m2Stats = simulateMissionBatch(MISSIONS[1], 1, 3, 22, { difficulty: 'normal', profile: 'average' });
  assert.equal(m2Stats.stuckBreakdown.nav_error, 0, 'm2_brul_quarters must have 0 nav_error');
  assert.equal(m2Stats.stuckBreakdown.real_stuck, 0, 'm2_brul_quarters must have 0 real_stuck');
  assert.equal(m2Stats.incomplete, 0, 'm2_brul_quarters must complete cleanly');

  const m5Stats = simulateMissionBatch(MISSIONS[4], 4, 3, 22, { difficulty: 'normal', profile: 'average' });
  assert.equal(m5Stats.stuckBreakdown.nav_error, 0, 'm5_verden_night must have 0 nav_error');
  assert.equal(m5Stats.stuckBreakdown.real_stuck, 0, 'm5_verden_night must have 0 real_stuck');
  assert.equal(m5Stats.incomplete, 0, 'm5_verden_night must complete cleanly');
});

test('S4.4: 12+ distinct European urban facade families distribute rich deterministic variety across Brul and Eisengrad', async () => {
  const { URBAN_FACADE_FAMILIES, pickUrbanFacadeFamily } = await import('./three/architecture');
  assert.ok(
    URBAN_FACADE_FAMILIES.length >= 12,
    `Expected >= 12 urban facade families, got ${URBAN_FACADE_FAMILIES.length}`,
  );
  assert.equal(
    new Set(URBAN_FACADE_FAMILIES).size,
    URBAN_FACADE_FAMILIES.length,
    'All urban facade family identifiers must be unique',
  );

  for (const id of ['m2_brul_quarters', 'm10_eisengrad_capital'] as const) {
    const mission = MISSIONS.find((m) => m.id === id)!;
    const buildings = mission.obstacles.filter((o) => o.kind === 'building' && !o.enterable);
    const chosen = new Set(buildings.map((b) => pickUrbanFacadeFamily(b, mission.theme)));
    assert.ok(
      chosen.size >= 8,
      `${id} must utilize at least 8 distinct architectural facade families (got ${chosen.size})`,
    );
    // Determinism check: picking twice yields identical family
    for (const b of buildings.slice(0, 6)) {
      assert.equal(pickUrbanFacadeFamily(b, mission.theme), pickUrbanFacadeFamily(b, mission.theme));
    }
  }
});

test('S4.5: batchStaticObstaclesIntoSectors merges multi-mesh static groups cleanly per quality tier (1x1 Low, 2x2 Med/High)', async () => {
  const THREE = await import('three');
  const { batchStaticObstaclesIntoSectors } = await import('./three/architecture');

  const matA = new THREE.MeshStandardMaterial({ color: 0xd9cbb0 });
  const matB = new THREE.MeshStandardMaterial({ color: 0x8e4c3d });

  const makeItems = () => {
    const items: Array<{ group: THREE.Group; isSolidWallCollider: boolean }> = [];
    for (let i = 0; i < 16; i++) {
      const g = new THREE.Group();
      const x = ((i % 4) - 1.5) * 20;
      const z = (Math.floor(i / 4) - 1.5) * 16;
      g.position.set(x, 0, z);
      for (let k = 0; k < 5; k++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), k % 2 === 0 ? matA : matB);
        m.position.set(k * 0.5, 1, 0);
        m.castShadow = true;
        g.add(m);
      }
      items.push({ group: g, isSolidWallCollider: true });
    }
    return items;
  };

  const lowRes = batchStaticObstaclesIntoSectors(makeItems(), 100, 80, 'low');
  assert.equal(lowRes.inputMeshCount, 80);
  assert.equal(lowRes.sectorCount, 1, 'Low quality must merge into 1 global sector');
  assert.equal(lowRes.outputMeshCount, 2, '2 shared materials across 1 sector must collapse 80 meshes into 2');
  assert.equal(lowRes.colliderMeshes.length, 2);

  const highRes = batchStaticObstaclesIntoSectors(makeItems(), 100, 80, 'high');
  assert.equal(highRes.inputMeshCount, 80);
  assert.equal(highRes.sectorCount, 4, 'High quality must partition into 2x2 = 4 sectors');
  assert.equal(highRes.outputMeshCount, 8, '2 shared materials across 4 sectors must collapse 80 meshes into 8');
  assert.ok(highRes.outputMeshCount < highRes.inputMeshCount * 0.15);
});

test('S4.6: Remastered 7.1-head anime soldier builder creates valid articulated rigs, IK leg metrics, face blink/brow/mouth & swinging hair', async () => {
  const THREE = await import('three');
  const { SOLDIER_LEG_METRICS } = await import('./three/animController');
  const { buildRemasteredSoldierModel } = await import('./three/characterBuilder');

  // Verify exact ground contact geometry (hipHeight == thigh + shin + ankleToSole)
  const legSum =
    SOLDIER_LEG_METRICS.thighLength +
    SOLDIER_LEG_METRICS.shinLength +
    SOLDIER_LEG_METRICS.ankleToSole;
  assert.ok(
    Math.abs(SOLDIER_LEG_METRICS.hipHeight - legSum) < 0.001,
    `hipHeight (${SOLDIER_LEG_METRICS.hipHeight}) must equal leg chain sum (${legSum})`,
  );

  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[1], campaign, { weatherOverride: 'clear_day' });
  const testUnits = [
    battle.units.find((u) => u.id === 'p_viktor') ?? battle.units[0],
    battle.units.find((u) => u.id === 'p_alisa') ?? battle.units[1],
    battle.units.find((u) => u.faction === 'imperial' && !u.isTank)!,
  ];

  const dummyTextures = { contactShadow: null } as unknown as import('./three/textures').ProceduralTexturePack;
  const makeDummyShadow = () => new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial());
  const makeDummyRing = () => new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 12), new THREE.MeshBasicMaterial());

  for (const unit of testUnits) {
    const group = buildRemasteredSoldierModel(
      unit.id,
      unit.unitClass,
      unit.faction,
      unit.characterId,
      dummyTextures,
      makeDummyShadow,
      makeDummyRing,
    );
    const rig = group.userData as import('./three/models').UnitRigUserData;
    assert.ok(rig.bodyGroup && rig.upperBody && rig.headGroup, `${unit.name} must have articulated spine & head`);
    assert.ok(rig.leftLeg && rig.leftKnee && rig.leftAnkle, `${unit.name} must have full left leg IK chain`);
    assert.ok(rig.rightLeg && rig.rightKnee && rig.rightAnkle, `${unit.name} must have full right leg IK chain`);
    assert.ok(rig.eyelidLeft && rig.eyelidRight && rig.mouthMesh, `${unit.name} must have animated facial rig`);
    assert.ok(Array.isArray(rig.hairSwingGroups), `${unit.name} must expose hairSwingGroups array`);
    if (unit.characterId === 'viktor' || unit.characterId === 'alisa') {
      assert.ok((rig.hairSwingGroups?.length ?? 0) >= 1, `${unit.name} must have dynamic swinging hair locks`);
    }

    // Bounding box silhouette height of articulated bodyGroup should match calibrated ~2.20m (7.1-head scale)
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.bodyGroup);
    const heightM = box.max.y - box.min.y;
    assert.ok(
      heightM >= 1.95 && heightM <= 2.45,
      `${unit.name} remastered height (${heightM.toFixed(2)}m) must sit in calibrated 7.1-head scale`,
    );
  }
});

test('S5.1: All runtime asset URLs are subpath-safe relative ./assets/ paths on disk and legacy /src/assets/ saves migrate cleanly', () => {
  const allUrls: Array<{ source: string; url: string }> = [];

  for (const [key, url] of Object.entries(GAME_ASSETS)) {
    allUrls.push({ source: `GAME_ASSETS.${key}`, url });
  }
  for (const [key, url] of Object.entries(MANGA_BACKDROPS)) {
    allUrls.push({ source: `MANGA_BACKDROPS.${key}`, url });
  }
  allUrls.push({ source: 'SCHWARZWALD_TACTICAL_MAP_IMAGE', url: SCHWARZWALD_TACTICAL_MAP_IMAGE });

  for (const member of INITIAL_ROSTER) {
    if (member.portrait) {
      allUrls.push({ source: `INITIAL_ROSTER.${member.id}`, url: member.portrait });
    }
  }
  for (const mission of [...MISSIONS, SCHWARZWALD_TANK_MISSION]) {
    if (mission.tacticalMapImage) {
      allUrls.push({ source: `${mission.id}.tacticalMapImage`, url: mission.tacticalMapImage });
    }
    for (const spawn of mission.playerSpawns) {
      if (spawn.tankSpec?.portrait) {
        allUrls.push({ source: `${mission.id}.player.${spawn.characterId}`, url: spawn.tankSpec.portrait });
      }
    }
  }
  for (const scene of [...STORY_SCENES, SCHWARZWALD_BRIEFING_SCENE]) {
    for (let i = 0; i < scene.lines.length; i++) {
      const portrait = scene.lines[i].portrait;
      if (portrait) {
        allUrls.push({ source: `scene.${scene.id}[${i}]`, url: portrait });
      }
    }
  }

  for (const { source, url } of allUrls) {
    assert.ok(
      !url.startsWith('/src/assets/') && !url.startsWith('/assets/'),
      `${source} must not use root-absolute asset path: "${url}"`,
    );
    assert.ok(
      url.startsWith('./assets/'),
      `${source} must resolve via relative ./assets/ path for nested itch.io hosting: "${url}"`,
    );
    const diskPath = path.resolve(process.cwd(), 'public', url.replace(/^\.?\//, ''));
    assert.ok(fs.existsSync(diskPath), `${source} asset missing on disk at ${diskPath}`);
  }

  // Legacy save migration rewrites /src/assets/images/* and /assets/* to ./assets/*
  assert.equal(normalizeAssetUrl('/src/assets/images/portrait_viktor.jpg'), './assets/images/portrait_viktor.jpg');
  assert.equal(normalizeAssetUrl('/assets/aistudio/image_9f0c93db.png'), './assets/aistudio/image_9f0c93db.png');
  const campaign = createInitialCampaignState();
  campaign.roster[0].portrait = '/src/assets/images/portrait_viktor.jpg';
  const battle = createBattleState(SCHWARZWALD_TANK_MISSION, campaign, { weatherOverride: 'clear_day' });
  battle.tacticalMapImage = '/assets/aistudio/image_9f0c93db.png';
  battle.units[0].portrait = '/src/assets/images/portrait_viktor.jpg';
  const migrated = migrateSaveSlot({
    slotId: 'slot_1',
    savedAt: new Date().toISOString(),
    label: 'Legacy Stage 4 Save',
    screen: 'playing',
    campaign,
    battle,
    meta: { missionTitle: 'Legacy', completedCount: 0, trophiesCount: 0 },
  });
  assert.equal(migrated.campaign.roster[0].portrait, './assets/images/portrait_viktor.jpg');
  assert.equal(migrated.battle?.tacticalMapImage, './assets/aistudio/image_9f0c93db.png');
  assert.equal(migrated.battle?.units[0].portrait, './assets/images/portrait_viktor.jpg');
});

test('S5.2: Tank firing never wedges hull OBB into adjacent cliffs/buildings and true tank reverse gear backs clear of tight corners', () => {
  const campaign = createInitialCampaignState();
  const baseBattle = createBattleState(SCHWARZWALD_TANK_MISSION, campaign, {
    weatherOverride: 'clear_day',
  });
  // Place Shamrock at (1715, 513) facing -135deg where forward is blocked by the crest cliff
  // and an enemy sits directly east (0deg) where snapping hull to 0deg would embed the OBB into the cliff.
  const shamrock = baseBattle.units.find((u) => u.id === 'p_tank_b_shamrock')!;
  const enemy = baseBattle.units.find((u) => u.faction === 'imperial' && u.alive)!;
  const safeFacing = (-135 * Math.PI) / 180;
  const setupBattle = {
    ...baseBattle,
    phase: 'player_action' as const,
    selectedUnitId: shamrock.id,
    units: baseBattle.units.map((u) => {
      if (u.id === shamrock.id) {
        return { ...u, x: 1715, y: 513, facing: safeFacing, ap: 105, hasFiredThisAction: false };
      }
      if (u.id === enemy.id) {
        return { ...u, x: 1960, y: 513, elevation: 1 };
      }
      return u;
    }),
  };

  // Firing east must NOT wedge Shamrock's rectangular hull into the cliff ledge
  const atk = executeAttack(setupBattle, shamrock.id, enemy.id, 'primary', () => 0.1);
  const afterFire = atk.state.units.find((u) => u.id === shamrock.id)!;
  const postFireCheck = validateUnitPlacement(afterFire, afterFire.x, afterFire.y, afterFire.facing, atk.state, {
    allowTankCrush: true,
  });
  assert.equal(
    postFireCheck.valid,
    true,
    `Tank pose after firing must remain collision-valid (got ${postFireCheck.reason})`,
  );

  // Command reverse (-cos(facing), -sin(facing)): tank backs smoothly away from the cliff instead of spinning in place
  const rev = moveUnitStep(
    atk.state,
    shamrock.id,
    -Math.cos(afterFire.facing),
    -Math.sin(afterFire.facing),
    0.14,
    false,
  );
  assert.ok(
    rev.movedDistance >= 5,
    `Tank reverse gear must pull cleanly out of cliff corner (moved ${rev.movedDistance.toFixed(2)}px)`,
  );
  const afterRev = rev.state.units.find((u) => u.id === shamrock.id)!;
  const postRevCheck = validateUnitPlacement(afterRev, afterRev.x, afterRev.y, afterRev.facing, rev.state, {
    allowTankCrush: true,
  });
  assert.equal(postRevCheck.valid, true, 'Tank pose after reverse pullout must remain collision-valid');
});

test('S5.3: Audited missions (m3_vallen_foundry, m4_harbor_coast, sp_schwarzwald_tanks) complete with zero stuck events and zero incomplete battles', async () => {
  const { simulateMissionBatch } = await import('./simulator');
  const audited: Array<{ mission: (typeof MISSIONS)[number]; idx: number }> = [
    { mission: MISSIONS[2], idx: 2 }, // m3_vallen_foundry
    { mission: MISSIONS[3], idx: 3 }, // m4_harbor_coast
    { mission: SCHWARZWALD_TANK_MISSION, idx: SCHWARZWALD_MISSION_INDEX }, // sp_schwarzwald_tanks
  ];

  for (const { mission, idx } of audited) {
    const stats = simulateMissionBatch(mission, idx, 5, 22, {
      difficulty: 'normal',
      profile: 'average',
    });
    assert.equal(stats.errorCount, 0, `${mission.id} must have 0 simulation errors`);
    assert.equal(stats.incomplete, 0, `${mission.id} must have 0 incomplete battles`);
    assert.equal(
      stats.stuckBreakdown.real_stuck,
      0,
      `${mission.id} must have 0 real_stuck events (got ${JSON.stringify(stats.stuckReasonCounts)})`,
    );
    assert.equal(stats.stuckBreakdown.nav_error, 0, `${mission.id} must have 0 nav_error events`);
    assert.equal(stats.stuckCount, 0, `${mission.id} must have 0 total stuck events`);
  }
});

test('S5.4: Stage 5.2 sculpted character models have valid smooth normals, distinct hero heights, anime face rigs & dynamic cloth/hair panels', async () => {
  const THREE = await import('three');
  const { buildRemasteredSoldierModel, resolveCharacterSpec } = await import('./three/characterBuilder');

  const dummyTextures = { contactShadow: null } as unknown as import('./three/textures').ProceduralTexturePack;
  const makeDummyShadow = () => new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial());
  const makeDummyRing = () => new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 12), new THREE.MeshBasicMaterial());

  const roster: Array<{
    id: string;
    unitClass: import('./types').UnitClass;
    faction: import('./types').Faction;
    characterId?: string;
    isValkyria?: boolean;
    expectHairSwing: boolean;
    expectSecondaryScarf: boolean;
  }> = [
    { id: 't_alisa', unitClass: 'scout', faction: 'ardenna', characterId: 'alisa', expectHairSwing: true, expectSecondaryScarf: true },
    { id: 't_martha', unitClass: 'engineer', faction: 'ardenna', characterId: 'martha', expectHairSwing: true, expectSecondaryScarf: false },
    { id: 't_elena', unitClass: 'sniper', faction: 'ardenna', characterId: 'elena', expectHairSwing: true, expectSecondaryScarf: false },
    { id: 't_viktor', unitClass: 'commander', faction: 'ardenna', characterId: 'viktor', expectHairSwing: true, expectSecondaryScarf: false },
    { id: 't_falken', unitClass: 'commander', faction: 'imperial', characterId: 'falken', expectHairSwing: true, expectSecondaryScarf: false },
    { id: 't_roland', unitClass: 'lancer', faction: 'ardenna', characterId: 'roland', expectHairSwing: true, expectSecondaryScarf: true },
    { id: 't_valkyria', unitClass: 'commander', faction: 'imperial', characterId: 'valkyria', isValkyria: true, expectHairSwing: true, expectSecondaryScarf: false },
    { id: 't_imp', unitClass: 'scout', faction: 'imperial', expectHairSwing: false, expectSecondaryScarf: false },
  ];

  const heights: Record<string, number> = {};

  for (const entry of roster) {
    const spec = resolveCharacterSpec(entry.unitClass, entry.faction, entry.characterId, undefined, entry.isValkyria);
    const group = buildRemasteredSoldierModel(
      entry.id,
      entry.unitClass,
      entry.faction,
      entry.characterId,
      dummyTextures,
      makeDummyShadow,
      makeDummyRing,
      undefined,
      entry.isValkyria,
    );
    const rig = group.userData as import('./three/models').UnitRigUserData;

    // Validate finite positions and non-zero normals across every sculpted mesh
    let meshCount = 0;
    let totalVertices = 0;
    rig.bodyGroup?.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      meshCount += 1;
      const pos = obj.geometry.getAttribute('position');
      const norm = obj.geometry.getAttribute('normal');
      assert.ok(pos && pos.count > 0, `${entry.id} mesh must have vertices`);
      assert.ok(norm && norm.count === pos.count, `${entry.id} mesh must have matching normal attribute`);
      totalVertices += pos.count;
      const step = Math.max(1, Math.floor(pos.count / 64));
      for (let i = 0; i < pos.count; i += step) {
        assert.ok(
          Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
          `${entry.id} has non-finite vertex position`,
        );
        const nx = norm.getX(i);
        const ny = norm.getY(i);
        const nz = norm.getZ(i);
        const len = Math.hypot(nx, ny, nz);
        assert.ok(Number.isFinite(len) && len > 0.5, `${entry.id} has degenerate normal length ${len}`);
      }
    });
    assert.ok(meshCount >= 10, `${entry.id} should contain sculpted articulated sub-meshes`);
    assert.ok(totalVertices >= 2000, `${entry.id} should contain detailed custom sculpted geometry (got ${totalVertices} verts)`);

    // Validate Stage 5.2 expressive anime facial & dynamic cloth/hair rigs
    assert.ok(rig.eyeLeft && rig.eyeRight, `${entry.id} must have articulated curved eyeballs`);
    assert.ok(rig.eyelidLeft && rig.eyelidRight, `${entry.id} must have upper eyelids`);
    assert.ok(rig.lowerLidLeft && rig.lowerLidRight, `${entry.id} must have lower eyelids for smile/squint`);
    assert.ok(rig.browLeft && rig.browRight, `${entry.id} must have articulated eyebrows`);
    assert.ok(rig.mouthMesh, `${entry.id} must have articulated mouth`);
    assert.ok(
      rig.coatTailLeft && rig.coatTailRight && rig.coatTailBack,
      `${entry.id} must have 3-panel split dynamic coat skirt`,
    );
    if (entry.expectHairSwing) {
      assert.ok(
        (rig.hairSwingGroups?.length ?? 0) >= 1,
        `${entry.id} must have dynamic multi-layered hair pivots`,
      );
    }
    if (entry.expectSecondaryScarf) {
      assert.ok(rig.scarfTail && rig.scarfTailSecondary, `${entry.id} must have 2-segment dynamic scarf`);
    }
    assert.equal(rig.heightScale, spec.heightScale, `${entry.id} rig heightScale must match resolved spec`);

    // Validate grounded height in calibrated scale
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.bodyGroup!);
    assert.ok(box.min.y >= -0.08 && box.min.y <= 0.08, `${entry.id} boot sole must sit grounded near y=0 (got ${box.min.y.toFixed(3)})`);
    assert.ok(box.max.y >= 1.95 && box.max.y <= 2.55, `${entry.id} height must stay in calibrated 7.1-head range (got ${box.max.y.toFixed(3)})`);
    heights[entry.id] = spec.heightScale;
  }

  // Distinct character silhouettes & stature ordering
  assert.ok(heights.t_alisa < heights.t_martha && heights.t_martha < heights.t_elena);
  assert.ok(heights.t_elena < heights.t_viktor && heights.t_viktor < heights.t_falken && heights.t_falken < heights.t_roland);
});

test('S5.5: Stage 5.2 facial expressions, brow polarity, dual-eyelid blink, saccades & second-order hair/cloth spring physics run cleanly', async () => {
  const THREE = await import('three');
  const { buildRemasteredSoldierModel } = await import('./three/characterBuilder');

  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[1], campaign, { weatherOverride: 'clear_day' });
  const alisaUnit = battle.units.find((u) => u.characterId === 'alisa') ?? battle.units[0];

  const dummyTextures = { contactShadow: null } as unknown as import('./three/textures').ProceduralTexturePack;
  const makeDummyShadow = () => new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial());
  const makeDummyRing = () => new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 12), new THREE.MeshBasicMaterial());

  const mesh = buildRemasteredSoldierModel(
    alisaUnit.id,
    'scout',
    'ardenna',
    'alisa',
    dummyTextures,
    makeDummyShadow,
    makeDummyRing,
  );
  const rig = mesh.userData as import('./three/models').UnitRigUserData;
  const rt = createUnitAnimRuntime(alisaUnit.id);
  const flatGround = () => 0;

  const stepFrames = (
    frames: number,
    opts: { speedX?: number; forcedExpression?: import('./three/animController').FacialExpressionId },
  ) => {
    rt.forcedExpression = opts.forcedExpression ?? 'auto';
    let x = rt.initialized ? rt.prevX : 0;
    let elapsed = 0;
    for (let i = 0; i < frames; i++) {
      const dt = 0.02;
      x += (opts.speedX ?? 0) * dt;
      elapsed += dt;
      updateSoldierAnimation(mesh, rig, alisaUnit, rt, x, 0, {
        dt,
        elapsed,
        isSelected: true,
        isTargetMode: false,
        battleOutcome: 'ongoing',
        sampleSurfaceY: flatGround,
      });
    }
  };

  // 1. Blink closes upper lids
  stepFrames(20, { forcedExpression: 'blink' });
  assert.ok((rig.eyelidLeft?.scale.y ?? 0) > 0.75, 'blink must close left upper eyelid');
  assert.ok((rig.eyelidRight?.scale.y ?? 0) > 0.75, 'blink must close right upper eyelid');

  // 2. Happy lifts lower lids, opens smiling mouth, and tilts brows cheerfully (opposite sign to determined)
  stepFrames(25, { forcedExpression: 'happy' });
  const happyBrowLeft = rig.browLeft!.rotation.x;
  const happyBrowRight = rig.browRight!.rotation.x;
  assert.ok((rig.lowerLidLeft?.scale.y ?? 0) > 0.25, 'happy expression must lift lower eyelids');
  assert.ok((rig.mouthMesh?.scale.y ?? 0) > 1.35, 'happy expression must animate smile mouth');
  assert.ok(happyBrowLeft > 0.05 && happyBrowRight < -0.05, 'happy brows must arch cheerfully outward');

  // 3. Determined furrows brows inward with opposite polarity to happy
  stepFrames(25, { forcedExpression: 'determined' });
  const detBrowLeft = rig.browLeft!.rotation.x;
  const detBrowRight = rig.browRight!.rotation.x;
  assert.ok(detBrowLeft < -0.1 && detBrowRight > 0.1, 'determined brows must furrow inward');
  assert.ok(Math.sign(detBrowLeft) === -Math.sign(happyBrowLeft), 'determined and happy brow angles must oppose');

  // 4. Shout opens mouth wide
  stepFrames(20, { forcedExpression: 'shout' });
  assert.ok((rig.mouthMesh?.scale.y ?? 0) > 1.8, 'shout expression must open mouth wide');

  // 5. Running excites second-order hair & cloth spring physics, coat-tail flare, and 2-segment scarf wave
  stepFrames(40, { speedX: 4.2, forcedExpression: 'auto' });
  assert.ok(Number.isFinite(rt.hairSpringZ) && Math.abs(rt.hairSpringZ) > 0.15, 'running must excite hair spring inertia');
  assert.ok(Number.isFinite(rt.clothSpringZ) && Math.abs(rt.clothSpringZ) > 0.25, 'running must excite cloth spring inertia');
  assert.ok(
    Math.abs(rig.hairSwingGroups![0].rotation.z) > 0.1,
    'primary hair pivot must trail behind sprinting motion',
  );
  assert.ok(
    Math.abs(rig.coatTailBack!.rotation.z) > 0.08,
    'back coat tail panel must trail during sprint',
  );
  assert.ok(
    Number.isFinite(rig.scarfTail!.rotation.z) && Number.isFinite(rig.scarfTailSecondary!.rotation.z),
    '2-segment scarf pivots must stay finite during sprint',
  );
});

test('S5.6: Stage 5.3 23-state Animation FSM, smooth cross-fade blending & distinct individual hero gaits', async () => {
  const THREE = await import('three');
  const { buildRemasteredSoldierModel } = await import('./three/characterBuilder');
  const {
    ALL_STAGE53_ANIM_STATES,
    CHARACTER_GAIT_PROFILES,
    resolveCharacterGaitProfile,
  } = await import('./three/animController');

  // Verify all 23 canonical Stage 5.3 states are present
  assert.equal(ALL_STAGE53_ANIM_STATES.length, 23, 'Stage 5.3 must define all 23 canonical states');
  const expectedStates = [
    'Idle', 'RelaxedIdle', 'AlertIdle', 'Walk', 'Run', 'Sprint',
    'StartMovement', 'StopMovement', 'TurnInPlace', 'WalkBackward',
    'StrafeLeft', 'StrafeRight', 'Crouch', 'CrouchWalk', 'Prone', 'Crawl',
    'TakeCover', 'LeaveCover', 'Interaction', 'Hurt', 'Exhausted', 'Victory', 'Defeat',
  ];
  for (const st of expectedStates) {
    assert.ok(ALL_STAGE53_ANIM_STATES.includes(st as import('./three/animController').CharacterAnimState), `Missing canonical state ${st}`);
  }

  // Verify individual hero gait signatures exist and differ cleanly across the main cast
  const mainCast = ['viktor', 'alisa', 'roland', 'elena', 'martha', 'falken', 'valkyria'];
  const gaitSignatures = new Set<string>();
  for (const cid of mainCast) {
    assert.ok(CHARACTER_GAIT_PROFILES[cid], `Missing individual gait profile for ${cid}`);
    const g = resolveCharacterGaitProfile('scout', cid);
    gaitSignatures.add(`${g.walkStrideLen.toFixed(3)}|${g.armSwingAmp.toFixed(3)}|${g.pelvisShiftAmp.toFixed(3)}|${g.shoulderTwistAmp.toFixed(3)}`);
  }
  assert.equal(gaitSignatures.size, mainCast.length, 'Every main character must have a unique individual gait signature');

  // Step a real sculpted character through every single one of the 23 states & verify finite poses + cross-fade blending
  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const viktor = battle.units.find((u) => u.characterId === 'viktor') ?? battle.units[0];
  const dummyTextures = { contactShadow: null } as unknown as import('./three/textures').ProceduralTexturePack;
  const makeDummyShadow = () => new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial());
  const makeDummyRing = () => new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 12), new THREE.MeshBasicMaterial());
  const mesh = buildRemasteredSoldierModel(viktor.id, 'commander', 'ardenna', 'viktor', dummyTextures, makeDummyShadow, makeDummyRing);
  const rig = mesh.userData as import('./three/models').UnitRigUserData;
  const rt = createUnitAnimRuntime(viktor.id);

  let elapsed = 0;
  let vx = 0;
  let observedMidBlend = false;
  for (const st of ALL_STAGE53_ANIM_STATES) {
    rt.forcedState = st;
    const speed = st === 'Sprint' ? 4.5 : st === 'Run' ? 3.2 : st === 'Walk' || st === 'CrouchWalk' ? 1.4 : st === 'WalkBackward' ? -1.2 : 0;
    for (let f = 0; f < 10; f++) {
      const dt = 0.025;
      elapsed += dt;
      vx += speed * dt;
      const outState = updateSoldierAnimation(mesh, rig, viktor, rt, vx, 0, {
        dt,
        elapsed,
        isSelected: true,
        isTargetMode: false,
        battleOutcome: st === 'Victory' ? 'victory' : st === 'Defeat' ? 'defeat' : 'ongoing',
        sampleSurfaceY: () => 0,
        isSprinting: st === 'Sprint',
        isInteracting: st === 'Interaction',
        nearbyEnemyThreat: st === 'AlertIdle',
      });
      assert.equal(outState, st, `Forced state ${st} should be active`);
      if (f === 1 && rt.blendAlpha > 0.01 && rt.blendAlpha < 0.99) {
        observedMidBlend = true;
      }
      assert.ok(Number.isFinite(rig.bodyGroup!.position.y), `bodyGroup.y must be finite in ${st}`);
      assert.ok(Number.isFinite(rig.upperBody!.rotation.z), `upperBody.rotZ must be finite in ${st}`);
      assert.ok(Number.isFinite(rig.leftLeg!.rotation.z) && Number.isFinite(rig.rightLeg!.rotation.z), `legs must be finite in ${st}`);
      assert.ok(Number.isFinite(rig.leftKnee!.rotation.z) && Number.isFinite(rig.rightKnee!.rotation.z), `knees must be finite in ${st}`);
    }
  }
  assert.ok(observedMidBlend, 'FSM state transitions must cross-fade smoothly with 0 < blendAlpha < 1 mid-transition');
});

test('S5.7: Stage 5.3 Foot IK on ramps & stairs eliminates floating/clipping across heightScale, syncs stride to speed & abducts on strafe', async () => {
  const THREE = await import('three');
  const { buildRemasteredSoldierModel } = await import('./three/characterBuilder');

  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[1], campaign, { weatherOverride: 'clear_day' });
  const dummyTextures = { contactShadow: null } as unknown as import('./three/textures').ProceduralTexturePack;
  const makeDummyShadow = () => new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial());
  const makeDummyRing = () => new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 12), new THREE.MeshBasicMaterial());

  // Test both shorter (Alisa 0.945) and taller (Roland 1.045) characters on sloped ramp & stepped stairs
  const rampGround = (wx: number) => Math.max(0, wx * 0.25);
  const stairGround = (wx: number) => Math.max(0, Math.floor(wx / 0.45) * 0.14);

  for (const spec of [
    { cid: 'alisa', unitClass: 'scout' as const },
    { cid: 'roland', unitClass: 'lancer' as const },
  ]) {
    const unit = {
      ...(battle.units.find((u) => u.characterId === spec.cid) ?? battle.units[0]),
      characterId: spec.cid,
      unitClass: spec.unitClass,
      facing: 0,
      stance: 'standing' as const,
      woundLevel: 'none' as const,
      inCover: false,
      alive: true,
    };
    const mesh = buildRemasteredSoldierModel(unit.id, spec.unitClass, 'ardenna', spec.cid, dummyTextures, makeDummyShadow, makeDummyRing);
    const rig = mesh.userData as import('./three/models').UnitRigUserData;

    for (const [label, sampler] of [
      ['ramp', rampGround],
      ['stairs', stairGround],
    ] as const) {
      const rt = createUnitAnimRuntime(`${spec.cid}_${label}`);
      let x = 0.5;
      let elapsed = 0;
      let plantedSamples = 0;
      let maxPenetration = 0;
      let maxHover = 0;

      for (let i = 0; i < 90; i++) {
        const dt = 1 / 60;
        x += 1.6 * dt;
        elapsed += dt;
        mesh.position.set(x, sampler(x), 0);
        updateSoldierAnimation(mesh, rig, unit, rt, x, 0, {
          dt,
          elapsed,
          isSelected: true,
          isTargetMode: false,
          battleOutcome: 'ongoing',
          sampleSurfaceY: sampler,
        });
        if (i >= 25) {
          if (rt.leftFootPlanted) {
            const err = rt.lastLeftSoleWorldY - rt.lastLeftGroundWorldY;
            if (err < 0) maxPenetration = Math.max(maxPenetration, -err);
            if (err > 0) maxHover = Math.max(maxHover, err);
            plantedSamples += 1;
          }
          if (rt.rightFootPlanted) {
            const err = rt.lastRightSoleWorldY - rt.lastRightGroundWorldY;
            if (err < 0) maxPenetration = Math.max(maxPenetration, -err);
            if (err > 0) maxHover = Math.max(maxHover, err);
            plantedSamples += 1;
          }
        }
      }
      assert.ok(plantedSamples > 15, `${spec.cid} on ${label} should have planted foot samples`);
      assert.ok(
        maxPenetration < 0.08,
        `${spec.cid} on ${label} boot penetrated terrain by ${maxPenetration.toFixed(3)}m`,
      );
      assert.ok(
        maxHover < 0.12,
        `${spec.cid} on ${label} planted boot hovered ${maxHover.toFixed(3)}m above terrain`,
      );
    }

    // Verify stride length grows with speed (Walk vs Sprint) and Strafe abducts legs laterally
    const rtWalk = createUnitAnimRuntime(`${spec.cid}_walk`);
    const rtSprint = createUnitAnimRuntime(`${spec.cid}_sprint`);
    const rtStrafe = createUnitAnimRuntime(`${spec.cid}_strafe`);
    let wx = 0;
    let sx = 0;
    let lz = 0;
    let maxLatAbduction = 0;
    for (let i = 0; i < 45; i++) {
      const dt = 1 / 60;
      wx += 1.45 * dt;
      sx += 4.35 * dt;
      lz += 1.45 * dt;
      updateSoldierAnimation(mesh, rig, unit, rtWalk, wx, 0, {
        dt, elapsed: i * dt, isSelected: true, isTargetMode: false, battleOutcome: 'ongoing', sampleSurfaceY: () => 0,
      });
      updateSoldierAnimation(mesh, rig, unit, rtSprint, sx, 0, {
        dt, elapsed: i * dt, isSelected: true, isTargetMode: false, battleOutcome: 'ongoing', sampleSurfaceY: () => 0, isSprinting: true,
      });
      updateSoldierAnimation(mesh, rig, unit, rtStrafe, 0, lz, {
        dt, elapsed: i * dt, isSelected: true, isTargetMode: false, battleOutcome: 'ongoing', sampleSurfaceY: () => 0,
      });
      maxLatAbduction = Math.max(maxLatAbduction, Math.abs(rig.leftLeg!.rotation.x), Math.abs(rig.rightLeg!.rotation.x));
    }
    assert.ok(
      rtSprint.lastEffectiveStrideLen > rtWalk.lastEffectiveStrideLen * 1.35,
      `${spec.cid} sprint stride (${rtSprint.lastEffectiveStrideLen.toFixed(2)}m) must scale above walk stride (${rtWalk.lastEffectiveStrideLen.toFixed(2)}m)`,
    );
    assert.ok(
      maxLatAbduction > 0.06,
      `${spec.cid} strafing must engage lateral hip abduction (got ${maxLatAbduction.toFixed(3)} rad)`,
    );
  }
});

test('S5.8: Stage 5.3 Tank animation: zero-spin idle, no-slip wheels/tracks, 10-wheel torsion-bar bogies, hull suspension & cannon recoil slide', async () => {
  const { createTankModel } = await import('./three/models');

  const campaign = createInitialCampaignState();
  const battle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const tankUnit = battle.units.find((u) => u.isTank) ?? {
    ...battle.units[0],
    id: 'p_tank_test',
    isTank: true,
    unitClass: 'tank' as const,
  };
  const dummyTextures = {
    contactShadow: null,
    steelArdenna: null,
    steelImperial: null,
    steelNormal: null,
    trackMap: null,
  } as unknown as import('./three/textures').ProceduralTexturePack;

  const tankMesh = createTankModel(tankUnit.id, 'ardenna', false, dummyTextures);
  const rig = tankMesh.userData as import('./three/models').UnitRigUserData;
  const rt = createUnitAnimRuntime(tankUnit.id);

  assert.equal(rig.leftWheels?.length, 7, 'Tank must have 7 left wheels (5 road wheels + sprocket + idler)');
  assert.equal(rig.rightWheels?.length, 7, 'Tank must have 7 right wheels (5 road wheels + sprocket + idler)');
  assert.equal(rig.leftSuspensionArms?.length, 5, 'Tank must have 5 left torsion-bar swing arms');
  assert.equal(rig.rightSuspensionArms?.length, 5, 'Tank must have 5 right torsion-bar swing arms');
  assert.ok(rig.cannonBarrelGroup, 'Tank must have articulating cannonBarrelGroup for recoil slide');
  assert.ok(rig.antennaGroup, 'Tank must have spring-pivoted whip antennaGroup');

  // 1. Stationary: zero wheel rotation & zero track scroll
  const stationaryUnit = { ...tankUnit, facing: 0, recoilTimer: 0, alive: true };
  for (let i = 0; i < 20; i++) {
    const out = updateTankAnimation(tankMesh, rig, stationaryUnit, rt, 0, 0, {
      dt: 1 / 60,
      elapsed: i / 60,
      isSelected: true,
      isTargetMode: false,
      battleOutcome: 'ongoing',
      sampleSurfaceY: () => 0,
    });
    assert.equal(out.isMoving, false);
  }
  assert.equal(rt.leftWheelAngle, 0, 'Stationary tank left wheel angle must stay strictly 0');
  assert.equal(rt.rightWheelAngle, 0, 'Stationary tank right wheel angle must stay strictly 0');
  assert.equal(rt.leftTrackU, 0, 'Stationary tank left track U must stay strictly 0');

  // 2. Drive forward over bumpy terrain: wheels & tracks advance with exact no-slip sign, bogies & swing arms articulate independently
  const bumpy = (wx: number, wz: number) => Math.sin(wx * 2.4) * 0.16 + Math.cos(wx * 4.5 + wz * 1.5) * 0.08;
  let tx = 0;
  for (let i = 0; i < 60; i++) {
    const dt = 1 / 60;
    tx += 2.6 * dt;
    tankMesh.position.set(tx, bumpy(tx, 0), 0);
    updateTankAnimation(tankMesh, rig, stationaryUnit, rt, tx, 0, {
      dt,
      elapsed: 0.4 + i * dt,
      isSelected: true,
      isTargetMode: false,
      battleOutcome: 'ongoing',
      sampleSurfaceY: bumpy,
    });
  }
  assert.ok(Math.abs(rt.leftWheelAngle) > 4.0, 'Driving forward must rotate road wheels significantly');
  assert.ok(rt.leftTrackU > 0.05 && rt.leftTrackU < 1.0, `Driving forward must scroll wrapped track UV in (0, 1), got ${rt.leftTrackU}`);
  assert.equal(rig.leftTrackTex?.offset.x, rt.leftTrackU, 'Tank track texture offset.x must stay synchronized with rt.leftTrackU');
  const minBogie = Math.min(...rt.leftBogieOffsets);
  const maxBogie = Math.max(...rt.leftBogieOffsets);
  assert.ok(
    maxBogie - minBogie > 0.025,
    `Bumpy terrain must articulate individual bogie wheels independently (spread ${(maxBogie - minBogie).toFixed(4)}m)`,
  );
  const armAngles = rig.leftSuspensionArms!.map((a) => a.rotation.z);
  assert.ok(
    Math.max(...armAngles) - Math.min(...armAngles) > 0.03,
    'Torsion-bar swing arms must articulate differentially over terrain bumps',
  );

  // 3. Cannon firing recoil slides barrel back and rocks hull suspension + whip antenna
  const baseBarrelX = (rig.cannonBarrelGroup!.userData.baseX as number) ?? 0;
  const firingUnit = { ...stationaryUnit, recoilTimer: 0.42 };
  updateTankAnimation(tankMesh, rig, firingUnit, rt, tx, 0, {
    dt: 1 / 60,
    elapsed: 1.5,
    isSelected: true,
    isTargetMode: false,
    battleOutcome: 'ongoing',
    sampleSurfaceY: bumpy,
  });
  assert.ok(
    rig.cannonBarrelGroup!.position.x < baseBarrelX - 0.12,
    'Firing cannon must slide cannonBarrelGroup backward inside turret sleeve',
  );
  assert.ok(Math.abs(rt.antennaPitch) > 0.005 || Math.abs(rt.antennaPitchVel) > 0.05, 'Firing & motion must excite whip antenna spring');
});

test('S5.9: Frame-rate independence across 15, 30, 60, 120, and 144 FPS for movement, animation FSM, springs & tank physics', async () => {
  const THREE = await import('three');
  const { computeFixedSubsteps } = await import('./three/perfMetrics');
  const { buildRemasteredSoldierModel } = await import('./three/characterBuilder');
  const { createTankModel } = await import('./three/models');

  // 1. Substep schedule preserves 100% real-time at 15 FPS (never clamps to 0.05s) while capping extreme stalls
  const sched15 = computeFixedSubsteps(1 / 15, 0.025, 0.125);
  assert.ok(Math.abs(sched15.frameDeltaTime - 1 / 15) < 1e-6, '15 FPS must run at 100% real-time without slowdown');
  assert.equal(sched15.substeps, 3, '15 FPS must split into 3 safe substeps <= 0.025s');
  assert.ok(sched15.substepDt <= 0.025 + 1e-6);

  const schedStall = computeFixedSubsteps(2.0, 0.025, 0.125);
  assert.equal(schedStall.frameDeltaTime, 0.125, 'Tab-switch stall must safely cap at maxFrameDt');

  const fpsList = [15, 30, 60, 120, 144] as const;
  const dummyTextures = {
    contactShadow: null,
    steelArdenna: null,
    steelImperial: null,
    steelNormal: null,
    trackMap: null,
  } as unknown as import('./three/textures').ProceduralTexturePack;
  const makeDummyShadow = () => new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial());
  const makeDummyRing = () => new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 12), new THREE.MeshBasicMaterial());

  // 2. Gameplay moveUnitStep parity across 15-144 FPS (infantry straight + tank turning curve over 1.0s)
  const campaign = createInitialCampaignState();
  const baseBattle = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const infUnit = baseBattle.units.find((u) => !u.isTank && u.faction === 'ardenna')!;
  const tankUnit = baseBattle.units.find((u) => u.isTank && u.faction === 'ardenna')!;

  const infMovedByFps: Record<number, number> = {};
  const tankMovedByFps: Record<number, number> = {};
  const tankFacingByFps: Record<number, number> = {};
  const soldierStrideByFps: Record<number, number> = {};
  const soldierHairByFps: Record<number, number> = {};
  const tankWheelByFps: Record<number, number> = {};
  const tankTrackByFps: Record<number, number> = {};

  for (const fps of fpsList) {
    const dt = 1 / fps;
    const totalFrames = fps; // exactly 1.0 second

    // Gameplay infantry movement (open ground)
    let infState: import('./types').BattleState = {
      ...baseBattle,
      phase: 'player_action' as const,
      selectedUnitId: infUnit.id,
      units: baseBattle.units.map((u) =>
        u.id === infUnit.id ? { ...u, x: 300, y: 400, ap: 500, maxAp: 500, facing: 0 } : u,
      ),
      obstacles: [],
    };
    let infDist = 0;
    for (let f = 0; f < totalFrames; f++) {
      const r = moveUnitStep(infState, infUnit.id, 1, 0, dt, false, 1);
      infState = r.state;
      infDist += r.movedDistance;
    }
    infMovedByFps[fps] = infDist;

    // Gameplay tank turning curve (0 rad -> 90 deg turn)
    let tankState: import('./types').BattleState = {
      ...baseBattle,
      phase: 'player_action' as const,
      selectedUnitId: tankUnit.id,
      tankTurnMoveRemaining: 500,
      tankTurnMoveByUnit: { [tankUnit.id]: 500 },
      units: baseBattle.units.map((u) =>
        u.id === tankUnit.id ? { ...u, x: 400, y: 400, ap: 500, maxAp: 500, facing: 0 } : u,
      ),
      obstacles: [],
    };
    let tankDist = 0;
    for (let f = 0; f < totalFrames; f++) {
      const r = moveUnitStep(tankState, tankUnit.id, 0, 1, dt, false, 1);
      tankState = r.state;
      tankDist += r.movedDistance;
    }
    tankMovedByFps[fps] = tankDist;
    tankFacingByFps[fps] = tankState.units.find((u) => u.id === tankUnit.id)!.facing;

    // Soldier animation & spring physics over 1.0s running (spawned cleanly at x=0 first)
    const sMesh = buildRemasteredSoldierModel('fps_alisa', 'scout', 'ardenna', 'alisa', dummyTextures, makeDummyShadow, makeDummyRing);
    const sRig = sMesh.userData as import('./three/models').UnitRigUserData;
    const sRt = createUnitAnimRuntime('fps_alisa');
    const mockSoldier = { ...infUnit, characterId: 'alisa', facing: 0, stance: 'standing' as const, woundLevel: 'none' as const, inCover: false };
    updateSoldierAnimation(sMesh, sRig, mockSoldier, sRt, 0, 0, {
      dt: 1 / 60, elapsed: 0, isSelected: true, isTargetMode: false, battleOutcome: 'ongoing', sampleSurfaceY: () => 0,
    });
    let sx = 0;
    for (let f = 0; f < totalFrames; f++) {
      sx += 3.2 * dt;
      updateSoldierAnimation(sMesh, sRig, mockSoldier, sRt, sx, 0, {
        dt,
        elapsed: (f + 1) * dt,
        isSelected: true,
        isTargetMode: false,
        battleOutcome: 'ongoing',
        sampleSurfaceY: () => 0,
      });
    }
    soldierStrideByFps[fps] = sRt.stridePhase;
    soldierHairByFps[fps] = sRt.hairSpringZ;

    // Tank animation wheel/track/suspension over 1.0s driving (spawned cleanly at x=0 first)
    const tMesh = createTankModel('fps_tank', 'ardenna', false, dummyTextures);
    const tRig = tMesh.userData as import('./three/models').UnitRigUserData;
    const tRt = createUnitAnimRuntime('fps_tank');
    const mockTank = { ...tankUnit, facing: 0, recoilTimer: 0, alive: true };
    updateTankAnimation(tMesh, tRig, mockTank, tRt, 0, 0, {
      dt: 1 / 60, elapsed: 0, isSelected: true, isTargetMode: false, battleOutcome: 'ongoing', sampleSurfaceY: (wx) => Math.sin(wx * 1.5) * 0.1,
    });
    let tx = 0;
    for (let f = 0; f < totalFrames; f++) {
      tx += 2.5 * dt;
      updateTankAnimation(tMesh, tRig, mockTank, tRt, tx, 0, {
        dt,
        elapsed: (f + 1) * dt,
        isSelected: true,
        isTargetMode: false,
        battleOutcome: 'ongoing',
        sampleSurfaceY: (wx) => Math.sin(wx * 1.5) * 0.1,
      });
    }
    tankWheelByFps[fps] = tRt.leftWheelAngle;
    tankTrackByFps[fps] = tRt.leftTrackU;
  }

  const refInf = infMovedByFps[60];
  const refTank = tankMovedByFps[60];
  const refTankYaw = tankFacingByFps[60];
  const refStride = soldierStrideByFps[60];
  const refHair = soldierHairByFps[60];
  const refWheel = tankWheelByFps[60];
  const refTrack = tankTrackByFps[60];

  for (const fps of fpsList) {
    assert.ok(
      Math.abs(infMovedByFps[fps] - refInf) / refInf < 0.01,
      `Infantry move distance at ${fps} FPS (${infMovedByFps[fps].toFixed(2)}) drifted vs 60 FPS (${refInf.toFixed(2)})`,
    );
    assert.ok(
      Math.abs(tankMovedByFps[fps] - refTank) / refTank < 0.03,
      `Tank curved move distance at ${fps} FPS (${tankMovedByFps[fps].toFixed(2)}) drifted vs 60 FPS (${refTank.toFixed(2)})`,
    );
    assert.ok(
      Math.abs(tankFacingByFps[fps] - refTankYaw) < 0.04,
      `Tank facing at ${fps} FPS (${tankFacingByFps[fps].toFixed(3)}) drifted vs 60 FPS (${refTankYaw.toFixed(3)})`,
    );
    assert.ok(
      Math.abs(soldierStrideByFps[fps] - refStride) < 0.6,
      `Soldier stride phase at ${fps} FPS (${soldierStrideByFps[fps].toFixed(2)}) drifted vs 60 FPS (${refStride.toFixed(2)})`,
    );
    assert.ok(
      Math.abs(soldierHairByFps[fps] - refHair) < 0.08,
      `Soldier hair spring at ${fps} FPS (${soldierHairByFps[fps].toFixed(3)}) drifted vs 60 FPS (${refHair.toFixed(3)})`,
    );
    assert.ok(
      Math.abs(tankWheelByFps[fps] - refWheel) / Math.abs(refWheel) < 0.04,
      `Tank wheel angle at ${fps} FPS (${tankWheelByFps[fps].toFixed(2)}) drifted vs 60 FPS (${refWheel.toFixed(2)})`,
    );
    assert.ok(
      Math.abs(tankTrackByFps[fps] - refTrack) / Math.abs(refTrack) < 0.04,
      `Tank track UV at ${fps} FPS (${tankTrackByFps[fps].toFixed(3)}) drifted vs 60 FPS (${refTrack.toFixed(3)})`,
    );
  }
});

test('S5.10: Stage 5.4 Modular Architecture: >=24 distinct European families, 3D geometry validity across quality tiers, and 100% deterministic save/reload stability', async () => {
  const THREE = await import('three');
  const {
    URBAN_FACADE_FAMILIES,
    URBAN_DISTRICT_TYPES,
    createArchitectureResources,
    createModularBuildingMesh,
    buildBuildingDesignSpec,
    resolveBuildingPlanForMap,
  } = await import('./three/architecture');

  assert.ok(
    URBAN_FACADE_FAMILIES.length >= 24,
    `Expected at least 24 distinct architectural families, got ${URBAN_FACADE_FAMILIES.length}`,
  );
  assert.equal(
    new Set(URBAN_FACADE_FAMILIES).size,
    URBAN_FACADE_FAMILIES.length,
    'URBAN_FACADE_FAMILIES must not contain duplicates',
  );
  assert.deepEqual(
    [...URBAN_DISTRICT_TYPES],
    ['historic_center', 'wealthy_quarter', 'industrial', 'outskirts'],
    'Must define all 4 urban district identities',
  );

  // Verify every requested early-20th-century European archetype is represented
  const requiredFamilies = [
    'townhouse',
    'mansard_residence',
    'corner_building',
    'inn',
    'grand_hotel',
    'civic_hall',
    'post_office',
    'railway_station',
    'pharmacy',
    'bakery',
    'bookshop',
    'cafe',
    'workshop',
    'bank',
    'school',
    'hospital',
    'cathedral',
    'clock_tower',
    'mansion',
    'windmill',
    'factory_hall',
    'half_timbered_house',
    'country_cottage',
    'market_pavilion',
  ] as const;
  for (const fam of requiredFamilies) {
    assert.ok(
      URBAN_FACADE_FAMILIES.includes(fam),
      `Missing required European architectural family: ${fam}`,
    );
  }

  const dummyTextures = {
    stoneMap: new THREE.DataTexture(new Uint8Array([180, 170, 160, 255]), 1, 1),
    brickMap: new THREE.DataTexture(new Uint8Array([165, 95, 78, 255]), 1, 1),
    roofTileMap: new THREE.DataTexture(new Uint8Array([160, 82, 62, 255]), 1, 1),
    cobbleMap: new THREE.DataTexture(new Uint8Array([140, 138, 134, 255]), 1, 1),
    concreteMap: new THREE.DataTexture(new Uint8Array([155, 152, 148, 255]), 1, 1),
    steelImperial: new THREE.DataTexture(new Uint8Array([92, 98, 106, 255]), 1, 1),
    steelNormal: new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1),
  } as unknown as import('./three/textures').ProceduralTexturePack;

  const res = createArchitectureResources('brul_city', dummyTextures);
  try {
    // Build every single one of the 24 families across low/medium/high quality tiers and verify valid finite geometry
    const triangleCounts = new Map<string, number>();
    for (let idx = 0; idx < URBAN_FACADE_FAMILIES.length; idx++) {
      const fam = URBAN_FACADE_FAMILIES[idx];
      const obs: import('./types').MapObstacle = {
        id: `test_fam_${fam}`,
        kind: 'building',
        x: 200 + idx * 180,
        y: 300 + (idx % 3) * 200,
        w: fam === 'railway_station' || fam === 'factory_hall' || fam === 'cathedral' ? 320 : 185,
        h: fam === 'clock_tower' || fam === 'windmill' ? 110 : 155,
        blocksMovement: true,
        blocksSight: true,
        grantsCover: true,
        stories: fam === 'country_cottage' ? 1 : fam === 'cathedral' ? 4 : 3,
      };
      const baseSpec = buildBuildingDesignSpec(
        obs,
        'brul_city',
        res.facadeMats.length,
        res.roofMats.length,
        res.awningMats.length,
      );
      const forcedSpec = { ...baseSpec, family: fam };

      for (const tier of ['low', 'medium', 'high'] as const) {
        const meshGroup = createModularBuildingMesh(obs, 'brul_city', res, tier, forcedSpec);
        assert.ok(meshGroup, `Family ${fam} (${tier}) must produce a valid THREE.Group`);
        let meshCount = 0;
        let triCount = 0;
        meshGroup.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            meshCount += 1;
            const pos = child.geometry.getAttribute('position');
            assert.ok(pos && pos.count >= 3, `Family ${fam} (${tier}) mesh must have valid vertices`);
            for (let k = 0; k < Math.min(pos.count, 36); k++) {
              assert.ok(
                Number.isFinite(pos.getX(k)) && Number.isFinite(pos.getY(k)) && Number.isFinite(pos.getZ(k)),
                `Family ${fam} (${tier}) produced non-finite vertex`,
              );
            }
            const idxAttr = child.geometry.getIndex();
            triCount += idxAttr ? idxAttr.count / 3 : pos.count / 3;
          }
        });
        assert.ok(meshCount >= 1 && triCount >= 12, `Family ${fam} (${tier}) must contain visible geometry (got ${triCount} tris)`);
        if (tier === 'high') {
          triangleCounts.set(fam, Math.round(triCount));
        }
      }
    }
    assert.equal(triangleCounts.size, URBAN_FACADE_FAMILIES.length);

    // Verify 100% deterministic save/reload stability (identical even if input obstacle order is reversed!)
    const brul = MISSIONS.find((m) => m.id === 'm2_brul_quarters')!;
    const planA = resolveBuildingPlanForMap(
      brul.obstacles,
      brul.theme,
      res.facadeMats.length,
      res.roofMats.length,
      res.awningMats.length,
      brul.districts,
      brul.width,
      brul.height,
    );
    const planB = resolveBuildingPlanForMap(
      [...brul.obstacles].reverse(),
      brul.theme,
      res.facadeMats.length,
      res.roofMats.length,
      res.awningMats.length,
      brul.districts,
      brul.width,
      brul.height,
    );
    assert.equal(planA.size, planB.size);
    for (const [id, specA] of planA.entries()) {
      assert.deepEqual(
        specA,
        planB.get(id),
        `Building design spec for ${id} must be 100% deterministic regardless of save/reload order`,
      );
    }
  } finally {
    res.dispose();
  }
});

test('S5.11: Stage 5.4 Urban Districts, Neighbor Anti-Repetition & Verden Night Gothic Routing', async () => {
  const THREE = await import('three');
  const {
    createArchitectureResources,
    resolveBuildingPlanForMap,
  } = await import('./three/architecture');
  const { createObstacleMesh } = await import('./three/models');

  const dummyTextures = {
    stoneMap: new THREE.DataTexture(new Uint8Array([180, 170, 160, 255]), 1, 1),
    brickMap: new THREE.DataTexture(new Uint8Array([165, 95, 78, 255]), 1, 1),
    roofTileMap: new THREE.DataTexture(new Uint8Array([160, 82, 62, 255]), 1, 1),
    cobbleMap: new THREE.DataTexture(new Uint8Array([140, 138, 134, 255]), 1, 1),
    concreteMap: new THREE.DataTexture(new Uint8Array([155, 152, 148, 255]), 1, 1),
    steelImperial: new THREE.DataTexture(new Uint8Array([92, 98, 106, 255]), 1, 1),
    steelNormal: new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1),
  } as unknown as import('./three/textures').ProceduralTexturePack;

  // 1. All 4 urban districts must appear across the campaign's urban/rural/industrial maps
  const observedDistricts = new Set<string>();
  const observedFamiliesAcrossCampaign = new Set<string>();
  const urbanMissionIds = [
    'm1_brul_bridge',
    'm2_brul_quarters',
    'm3_vallen_foundry',
    'm4_harbor_coast',
    'm5_verden_night',
    'm6_alpine_snow',
    'm7_osthaven_urban',
    'm10_eisengrad_capital',
  ];

  for (const mid of urbanMissionIds) {
    const mission = MISSIONS.find((m) => m.id === mid);
    assert.ok(mission, `Campaign mission ${mid} must exist`);
    const res = createArchitectureResources(mission.theme, dummyTextures);
    try {
      const plan = resolveBuildingPlanForMap(
        mission.obstacles,
        mission.theme,
        res.facadeMats.length,
        res.roofMats.length,
        res.awningMats.length,
        mission.districts,
        mission.width,
        mission.height,
      );
      for (const spec of plan.values()) {
        observedDistricts.add(spec.district);
        observedFamiliesAcrossCampaign.add(spec.family);
      }

      // Check neighbor anti-repetition on dense European cities
      if (mid === 'm2_brul_quarters' || mid === 'm7_osthaven_urban' || mid === 'm10_eisengrad_capital') {
        const buildings = mission.obstacles.filter(
          (o) => o.kind === 'building' && !o.enterable && !o.isWooden && plan.has(o.id),
        );
        const familiesInCity = new Set(buildings.map((b) => plan.get(b.id)!.family));
        assert.ok(
          familiesInCity.size >= 8,
          `${mid} must showcase rich architectural diversity (>=8 distinct families, got ${familiesInCity.size})`,
        );

        let exactClonePairs = 0;
        for (let i = 0; i < buildings.length; i++) {
          const a = buildings[i];
          const sa = plan.get(a.id)!;
          const ax = a.x + a.w * 0.5;
          const ay = a.y + a.h * 0.5;
          for (let j = i + 1; j < buildings.length; j++) {
            const b = buildings[j];
            const sb = plan.get(b.id)!;
            const bx = b.x + b.w * 0.5;
            const by = b.y + b.h * 0.5;
            if (Math.hypot(ax - bx, ay - by) <= 280) {
              if (
                sa.family === sb.family &&
                sa.facadeColorIndex === sb.facadeColorIndex &&
                sa.roofColorIndex === sb.roofColorIndex
              ) {
                exactClonePairs += 1;
              }
            }
          }
        }
        assert.equal(
          exactClonePairs,
          0,
          `${mid} must have 0 adjacent exact-clone buildings within 280px (found ${exactClonePairs})`,
        );
      }
    } finally {
      res.dispose();
    }
  }

  for (const d of ['historic_center', 'wealthy_quarter', 'industrial', 'outskirts']) {
    assert.ok(observedDistricts.has(d), `District "${d}" must be represented across campaign missions`);
  }
  assert.ok(
    observedFamiliesAcrossCampaign.size >= 16,
    `Campaign maps should showcase >=16 distinct architectural families (got ${observedFamiliesAcrossCampaign.size})`,
  );

  // 2. Verify m5_verden_night routes real buildings to European architecture (NOT boxcars!) while train_car stays train_car
  const m5 = MISSIONS.find((m) => m.id === 'm5_verden_night')!;
  const resM5 = createArchitectureResources(m5.theme, dummyTextures);
  try {
    const planM5 = resolveBuildingPlanForMap(
      m5.obstacles,
      m5.theme,
      resM5.facadeMats.length,
      resM5.roofMats.length,
      resM5.awningMats.length,
      m5.districts,
      m5.width,
      m5.height,
    );
    const depot = m5.obstacles.find((o) => o.id === 'o5_depot_hq')!;
    const depotMesh = createObstacleMesh(depot, m5.width, m5.height, m5.theme, dummyTextures, resM5, 'high', planM5.get(depot.id));
    const depotBox = new THREE.Box3().setFromObject(depotMesh);
    assert.ok(
      depotBox.max.y > 10.0,
      `Verden Night railway station must render as multi-story European station (>10m tall, got ${depotBox.max.y.toFixed(1)}m — not a 3.3m boxcar!)`,
    );

    const trainCar = m5.obstacles.find((o) => o.id === 'o5_train_w')!;
    const trainMesh = createObstacleMesh(trainCar, m5.width, m5.height, m5.theme, dummyTextures, resM5, 'high', planM5.get(trainCar.id));
    const trainBox = new THREE.Box3().setFromObject(trainMesh);
    assert.ok(
      trainBox.max.y > 2.5 && trainBox.max.y < 5.0,
      `Verden Night armored train car must stay boxcar height (~3.3m, got ${trainBox.max.y.toFixed(1)}m)`,
    );
  } finally {
    resM5.dispose();
  }
});

test('S5.12: Stage 5.4 Batched Draw-Call Budgets & District-Aware Instanced Street Dressing on Dense Capital Map', async () => {
  const THREE = await import('three');
  const {
    batchStaticObstaclesIntoSectors,
    createArchitectureResources,
    createInstancedWorldDressing,
    resolveBuildingPlanForMap,
  } = await import('./three/architecture');
  const { createObstacleMesh } = await import('./three/models');

  const dummyTextures = {
    stoneMap: new THREE.DataTexture(new Uint8Array([180, 170, 160, 255]), 1, 1),
    brickMap: new THREE.DataTexture(new Uint8Array([165, 95, 78, 255]), 1, 1),
    roofTileMap: new THREE.DataTexture(new Uint8Array([160, 82, 62, 255]), 1, 1),
    cobbleMap: new THREE.DataTexture(new Uint8Array([140, 138, 134, 255]), 1, 1),
    concreteMap: new THREE.DataTexture(new Uint8Array([155, 152, 148, 255]), 1, 1),
    steelImperial: new THREE.DataTexture(new Uint8Array([92, 98, 106, 255]), 1, 1),
    steelNormal: new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1),
  } as unknown as import('./three/textures').ProceduralTexturePack;

  // Test the largest, densest city map in the entire game: m10_eisengrad_capital (66 buildings)
  const capital = MISSIONS.find((m) => m.id === 'm10_eisengrad_capital')!;
  const campaign = createInitialCampaignState();
  const battle = createBattleState(capital, campaign, { weatherOverride: 'clear_day' });
  const res = createArchitectureResources(capital.theme, dummyTextures);

  try {
    const plan = resolveBuildingPlanForMap(
      capital.obstacles,
      capital.theme,
      res.facadeMats.length,
      res.roofMats.length,
      res.awningMats.length,
      capital.districts,
      capital.width,
      capital.height,
    );

    const tierBudgets: Array<{ tier: 'low' | 'medium' | 'high'; maxBatchedDrawCalls: number }> = [
      { tier: 'low', maxBatchedDrawCalls: 220 },
      { tier: 'medium', maxBatchedDrawCalls: 420 },
      { tier: 'high', maxBatchedDrawCalls: 650 },
    ];

    for (const { tier, maxBatchedDrawCalls } of tierBudgets) {
      const staticItems: Array<{ group: THREE.Group; isSolidWallCollider: boolean }> = [];
      for (const obs of capital.obstacles) {
        if (
          obs.destructibleByFire ||
          obs.destructibleByTank ||
          obs.enterable ||
          obs.kind === 'water' ||
          obs.kind === 'chasm'
        ) {
          continue;
        }
        const g = createObstacleMesh(
          obs,
          capital.width,
          capital.height,
          capital.theme,
          dummyTextures,
          res,
          tier,
          plan.get(obs.id),
        );
        staticItems.push({
          group: g,
          isSolidWallCollider: obs.kind === 'building' || obs.kind === 'wall',
        });
      }

      const batched = batchStaticObstaclesIntoSectors(
        staticItems,
        capital.width * 0.08,
        capital.height * 0.08,
        tier,
      );
      assert.ok(
        batched.outputMeshCount <= maxBatchedDrawCalls,
        `Eisengrad Capital (${tier}) batched static draw calls (${batched.outputMeshCount}) exceeded Stage 5.4 budget (${maxBatchedDrawCalls})`,
      );
      assert.ok(
        batched.outputMeshCount < batched.inputMeshCount,
        `Sector batching (${tier}) must reduce draw calls (${batched.inputMeshCount} -> ${batched.outputMeshCount})`,
      );
    }

    // Instanced street dressing must populate European street life with minimal instanced draw calls
    const dressing = createInstancedWorldDressing(battle, res, () => 0, false, 'high');
    let instancedDrawCalls = 0;
    let totalProps = 0;
    dressing.traverse((child) => {
      if (child instanceof THREE.InstancedMesh) {
        instancedDrawCalls += 1;
        totalProps += child.count;
      }
    });
    assert.ok(totalProps >= 30, `Capital street dressing must place >=30 European street props (got ${totalProps})`);
    assert.ok(instancedDrawCalls <= 26, `Street dressing instanced draw calls must remain <=26 (got ${instancedDrawCalls})`);
  } finally {
    res.dispose();
  }
});

test('S5.13: Stage 5.5 Living World Props Library (>=60 Distinct Objects, Valid Geometry, Determinism & Zero Gameplay Interference Across All 13 Maps)', async () => {
  const THREE = await import('three');
  const { resolveBuildingPlanForMap } = await import('./three/architecture');
  const {
    WORLD_PROP_CATALOG,
    buildWorldPropGeometry,
    planWorldPropsForMap,
  } = await import('./three/worldProps');

  // 1. Catalog completeness: >= 60 unique props covering every requested category
  assert.ok(
    WORLD_PROP_CATALOG.length >= 60,
    `Expected >= 60 distinct world props in WORLD_PROP_CATALOG, got ${WORLD_PROP_CATALOG.length}`,
  );
  const uniqueIds = new Set(WORLD_PROP_CATALOG.map((p) => p.id));
  assert.equal(uniqueIds.size, WORLD_PROP_CATALOG.length, 'All world prop IDs must be unique');

  const requiredPropIds = [
    'gas_streetlamp',
    'park_bench_wood',
    'cast_iron_trash_bin',
    'ardenna_postbox',
    'vintage_bicycle',
    'wooden_handcart',
    'oak_barrel_single',
    'newspaper_kiosk',
    'bookshop_bookstall',
    'cafe_bistro_table',
    'cafe_bentwood_chair',
    'striped_shop_canopy',
    'market_produce_tent',
    'wicker_produce_basket',
    'leather_suitcase_stack',
    'morris_poster_column',
    'tiered_stone_fountain',
    'marble_civic_statue',
    'obelisk_war_monument',
    'wrought_iron_fence',
    'stone_flowerbed_round',
    'wooden_direction_signpost',
    'cast_iron_manhole',
    'telegraph_pole',
    'stone_village_well',
    'clothesline_post_rig',
  ];
  for (const id of requiredPropIds) {
    assert.ok(uniqueIds.has(id), `Required world prop "${id}" missing from WORLD_PROP_CATALOG`);
  }

  // 2. Every single prop builds valid, finite, vertex-colored composite 3D geometry
  for (const def of WORLD_PROP_CATALOG) {
    const built = buildWorldPropGeometry(def.id);
    const pos = built.solid.attributes.position as THREE.BufferAttribute;
    const col = built.solid.attributes.color as THREE.BufferAttribute;
    assert.ok(pos && pos.count >= 24, `Prop "${def.id}" solid geometry must have >= 24 vertices (got ${pos?.count ?? 0})`);
    assert.ok(col && col.count === pos.count, `Prop "${def.id}" must have baked vertex colors`);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(
        Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
        `Prop "${def.id}" contains non-finite vertex coordinate at index ${i}`,
      );
    }
    if (def.hasGlow) {
      assert.ok(built.glow && built.glow.attributes.position.count > 0, `Glowing prop "${def.id}" must build emissive glow geometry`);
    }
    built.solid.dispose();
    built.glow?.dispose();
  }

  // 3. Plan props across ALL 13 maps: verify determinism, lively density, overhead wires & zero spawn/camp/doorway blocking
  const allMissions = [...MISSIONS, SCHWARZWALD_TANK_MISSION];
  assert.equal(allMissions.length, 13, 'Expected all 13 missions (12 campaign + Schwarzwald)');

  const globalDistinctPropsUsed = new Set<string>();
  let totalWireSpans = 0;

  for (const m of allMissions) {
    const bPlan = resolveBuildingPlanForMap(m.obstacles, m.theme, 6, 4, 4, m.districts, m.width, m.height);
    const planA = planWorldPropsForMap(m, bPlan, () => 0, 'high');
    const planB = planWorldPropsForMap(m, bPlan, () => 0, 'high');

    // 100% deterministic placement
    assert.equal(planA.placements.length, planB.placements.length, `${m.id} prop count must be deterministic`);
    assert.deepEqual(
      planA.placements.map((p) => `${p.propId}:${p.x.toFixed(2)},${p.z.toFixed(2)}`),
      planB.placements.map((p) => `${p.propId}:${p.x.toFixed(2)},${p.z.toFixed(2)}`),
      `${m.id} prop coordinates must be 100% deterministic`,
    );

    assert.ok(planA.placements.length >= 16, `${m.id} must spawn rich contextual props (>=16, got ${planA.placements.length})`);
    for (const id of planA.distinctPropIds) globalDistinctPropsUsed.add(id);
    totalWireSpans += planA.wireSpans.length;

    // Zero interference with spawns, camps, or enterable doorways
    for (const p of planA.placements) {
      for (const sp of m.playerSpawns) {
        assert.ok(
          Math.hypot(p.mapX - sp.x, p.mapY - sp.y) >= 34,
          `${m.id} prop ${p.propId} too close to player spawn ${sp.characterId}`,
        );
      }
      for (const en of m.enemies) {
        assert.ok(
          Math.hypot(p.mapX - en.x, p.mapY - en.y) >= 34,
          `${m.id} prop ${p.propId} too close to enemy spawn ${en.id}`,
        );
      }
      for (const c of m.camps) {
        assert.ok(
          Math.hypot(p.mapX - c.x, p.mapY - c.y) >= c.radius + 16,
          `${m.id} prop ${p.propId} encroaches on camp ${c.id}`,
        );
      }
      for (const obs of m.obstacles) {
        if (!obs.enterable) continue;
        const side = obs.doorSide ?? 'south';
        const dx = side === 'west' ? obs.x - 16 : side === 'east' ? obs.x + obs.w + 16 : obs.x + obs.w * 0.5;
        const dy = side === 'north' ? obs.y - 16 : side === 'south' ? obs.y + obs.h + 16 : obs.y + obs.h * 0.5;
        assert.ok(
          Math.hypot(p.mapX - dx, p.mapY - dy) >= 42,
          `${m.id} prop ${p.propId} blocks doorway of enterable building ${obs.id}`,
        );
      }
    }
  }

  assert.ok(
    globalDistinctPropsUsed.size >= 50,
    `Across all 13 maps, at least 50 distinct prop types should appear naturally (got ${globalDistinctPropsUsed.size})`,
  );
  assert.ok(totalWireSpans >= 8, `Expected overhead telegraph/tram/clothesline spans across maps (got ${totalWireSpans})`);
});

test('S5.14: Stage 5.6 Botanical Vegetation Overhaul (10 Branching Tree Species, 10 Micro-Flora Types, Distance LOD & Biome Coverage Across All 13 Maps)', async () => {
  const THREE = await import('three');
  const {
    BOTANICAL_TREE_SPECIES,
    GROUND_FLORA_TYPES,
    buildBotanicalTreeGeometry,
    buildGroundFloraGeometry,
    planBotanicalVegetationForMap,
  } = await import('./three/vegetation');

  // 1. All 10 tree species build branching trunks + multi-layer watercolor foliage + lighter LOD geometry
  assert.equal(BOTANICAL_TREE_SPECIES.length, 10, 'Expected 10 distinct botanical tree species');
  for (const species of BOTANICAL_TREE_SPECIES) {
    const geo = buildBotanicalTreeGeometry(species);
    const hiTrunkVerts = geo.highTrunk.attributes.position.count;
    const hiFolVerts = geo.highFoliage.attributes.position.count;
    const lodFolVerts = geo.lodFoliage.attributes.position.count;

    // Must have real branching trunk geometry (far more vertices than a simple 6-sided cylinder!)
    assert.ok(
      hiTrunkVerts >= 120,
      `Tree species "${species}" must have branching trunk+roots geometry (>=120 verts, got ${hiTrunkVerts})`,
    );
    // Must have rich multi-layer foliage crown (not a single primitive sphere/cone)
    assert.ok(
      hiFolVerts >= 240,
      `Tree species "${species}" must have multi-layered organic foliage (>=240 verts, got ${hiFolVerts})`,
    );
    // LOD geometry must meaningfully simplify triangles for distant rendering
    assert.ok(
      lodFolVerts > 0 && lodFolVerts < hiFolVerts,
      `Tree species "${species}" LOD foliage (${lodFolVerts}) must be strictly lighter than high-detail (${hiFolVerts})`,
    );
    assert.ok(geo.highFoliage.attributes.color, `Tree species "${species}" must bake watercolor vertex gradients`);

    geo.highTrunk.dispose();
    geo.highFoliage.dispose();
    geo.lodTrunk.dispose();
    geo.lodFoliage.dispose();
  }

  // 2. All 10 ground-cover & micro-flora types build valid vertex-colored geometry
  assert.equal(GROUND_FLORA_TYPES.length, 10, 'Expected 10 distinct ground-cover/micro-flora types');
  for (const ft of GROUND_FLORA_TYPES) {
    const g = buildGroundFloraGeometry(ft);
    const pos = g.attributes.position as THREE.BufferAttribute;
    assert.ok(pos && pos.count >= 24, `Micro-flora "${ft}" must have >=24 vertices (got ${pos?.count ?? 0})`);
    assert.ok(g.attributes.color, `Micro-flora "${ft}" must have vertex colors`);
    g.dispose();
  }

  // 3. Biome coverage across ALL 13 maps (11 land maps richly vegetated, 2 vessel maps clean decks)
  const allMissions = [...MISSIONS, SCHWARZWALD_TANK_MISSION];
  const allSpeciesUsed = new Set<string>();
  const allFloraUsed = new Set<string>();

  for (const m of allMissions) {
    const plan = planBotanicalVegetationForMap(m, () => 0, 'high');
    const isVessel = m.theme === 'naval_dreadnought' || m.theme === 'sky_airship';
    if (isVessel) {
      assert.equal(plan.trees.length, 0, `${m.id} steel/airship deck must not spawn land trees`);
      assert.equal(plan.flora.length, 0, `${m.id} steel/airship deck must not spawn land grass`);
      continue;
    }

    assert.ok(plan.trees.length >= 45, `${m.id} must populate multi-species in-map + perimeter trees (got ${plan.trees.length})`);
    assert.ok(plan.speciesPresent.length >= 3, `${m.id} must mix at least 3 distinct tree species (got ${plan.speciesPresent.join(', ')})`);
    assert.ok(plan.flora.length >= 45, `${m.id} must populate ground-cover micro-flora (got ${plan.flora.length})`);
    for (const s of plan.speciesPresent) allSpeciesUsed.add(s);
    for (const f of plan.floraPresent) allFloraUsed.add(f);

    // Ensure in-map trees never block spawns, camps, or doorways
    for (const t of plan.trees) {
      if (t.isPerimeter) continue;
      for (const sp of m.playerSpawns) {
        assert.ok(Math.hypot(t.mapX - sp.x, t.mapY - sp.y) >= 42, `${m.id} tree overlaps player spawn`);
      }
      for (const c of m.camps) {
        assert.ok(Math.hypot(t.mapX - c.x, t.mapY - c.y) >= c.radius + 20, `${m.id} tree overlaps camp ${c.id}`);
      }
    }
  }

  // Every single one of the 10 tree species & 10 micro-flora types must appear across the campaign!
  assert.equal(
    allSpeciesUsed.size,
    BOTANICAL_TREE_SPECIES.length,
    `All 10 tree species must appear across the 13 maps (missing: ${BOTANICAL_TREE_SPECIES.filter((s) => !allSpeciesUsed.has(s)).join(', ')})`,
  );
  assert.equal(
    allFloraUsed.size,
    GROUND_FLORA_TYPES.length,
    `All 10 ground-flora types must appear across the 13 maps (missing: ${GROUND_FLORA_TYPES.filter((f) => !allFloraUsed.has(f)).join(', ')})`,
  );
});

test('S5.15: Stage 5.5 & 5.6 GPU Instancing, Wind Shader Uniforms, Distance LOD Switching & Frustum Culling Audit', async () => {
  const THREE = await import('three');
  const { resolveBuildingPlanForMap } = await import('./three/architecture');
  const { createWorldPropsSystem } = await import('./three/worldProps');
  const { createBotanicalVegetationSystem } = await import('./three/vegetation');

  const testMaps = [
    MISSIONS.find((m) => m.id === 'm2_brul_quarters')!,
    MISSIONS.find((m) => m.id === 'm6_alpine_snow')!,
    MISSIONS.find((m) => m.id === 'm10_eisengrad_capital')!,
    SCHWARZWALD_TANK_MISSION,
  ];

  for (const m of testMaps) {
    const bPlan = resolveBuildingPlanForMap(m.obstacles, m.theme, 6, 4, 4, m.districts, m.width, m.height);
    const propsSys = createWorldPropsSystem(m, bPlan, () => 0, false, 'high');
    const vegSys = createBotanicalVegetationSystem(m, () => 0, false, 'high');

    try {
      // 1. Verify 100% frustumCulled + valid boundingSphere on every InstancedMesh
      let propInstanced = 0;
      propsSys.root.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) {
          propInstanced++;
          assert.equal(obj.frustumCulled, true, `${m.id} prop mesh ${obj.name} must have frustumCulled = true`);
          assert.ok(obj.boundingSphere && obj.boundingSphere.radius > 0, `${m.id} prop mesh ${obj.name} must have valid boundingSphere`);
        }
      });
      assert.ok(propInstanced > 0 && propInstanced <= 72, `${m.id} prop instanced draw calls (${propInstanced}) must stay tightly bounded`);

      assert.ok(vegSys.chunkCount >= 1 && vegSys.chunkCount <= 4, `${m.id} vegetation chunks must be compact spatial quadrants`);
      assert.ok(vegSys.highInstancedMeshCount > 0, `${m.id} must build high-detail instanced trees`);
      assert.equal(vegSys.highInstancedMeshCount, vegSys.lodInstancedMeshCount, `${m.id} must pair every high tree batch with a Distance LOD batch`);

      // 2. Test live Distance LOD & wind shader updates (near camera -> high detail; far camera -> LOD active + flora culled!)
      const nearCam = new THREE.Vector3(0, 12, 16);
      vegSys.update(2.5, nearCam, 'wind');
      propsSys.update(nearCam);
      assert.equal(vegSys.windUniforms.uTime.value, 2.5, 'Wind shader uTime must track elapsed seconds');
      assert.ok(vegSys.windUniforms.uWindStrength.value > 1.8, 'Wind weather must boost uWindStrength');

      let highVisibleNear = 0;
      let lodVisibleNear = 0;
      vegSys.root.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) {
          if (obj.name.startsWith('TreeHi') && obj.visible) highVisibleNear++;
          if (obj.name.startsWith('TreeLod') && obj.visible) lodVisibleNear++;
        }
      });
      assert.ok(highVisibleNear > 0 && lodVisibleNear === 0, `${m.id} near camera must show high-detail trees and hide LOD proxies`);

      // Move camera far away -> LOD proxies engage & tiny ground flora culls!
      const farCam = new THREE.Vector3(420, 95, 420);
      vegSys.update(5.0, farCam, 'clear_day');
      propsSys.update(farCam);
      assert.equal(vegSys.windUniforms.uWindStrength.value, 1.0, 'Clear day wind strength must return to 1.0');

      let highVisibleFar = 0;
      let lodVisibleFar = 0;
      let floraVisibleFar = 0;
      vegSys.root.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) {
          if (obj.name.startsWith('TreeHi') && obj.visible) highVisibleFar++;
          if (obj.name.startsWith('TreeLod') && obj.visible) lodVisibleFar++;
          if (obj.name.startsWith('Flora_') && obj.visible) floraVisibleFar++;
        }
      });
      assert.equal(highVisibleFar, 0, `${m.id} far camera must switch off high-detail tree meshes`);
      assert.ok(lodVisibleFar > 0, `${m.id} far camera must enable low-poly LOD tree proxies`);
      assert.equal(floraVisibleFar, 0, `${m.id} far camera must distance-cull micro-flora chunks`);
    } finally {
      propsSys.dispose();
      vegSys.dispose();
    }
  }
});

test('S5.16: Stage 5.7 Artistic Watercolor & Anime Renderer — 7 Times of Day, Calibrated Exposure, Colored Shadows, Shaders & Per-Effect Toggles', async () => {
  const {
    DEFAULT_RENDER_EFFECTS,
    TIME_OF_DAY_LIST,
    TIME_OF_DAY_PROFILES,
    WATERCOLOR_POST_FRAGMENT_SHADER,
    WATERCOLOR_POST_VERTEX_SHADER,
    getDefaultEffectsForQuality,
    resolveArtisticAtmosphere,
    resolveMissionTimeOfDay,
  } = await import('./three/watercolorRender');

  // 1. All 7 Times of Day exist and have calibrated non-overexposed lighting
  assert.equal(TIME_OF_DAY_LIST.length, 7, 'Must define all 7 Times of Day');
  const expectedTods = ['dawn', 'morning', 'noon', 'evening', 'sunset', 'twilight', 'night'];
  assert.deepEqual([...TIME_OF_DAY_LIST], expectedTods);

  for (const tod of TIME_OF_DAY_LIST) {
    const p = TIME_OF_DAY_PROFILES[tod];
    assert.ok(p, `Missing profile for ${tod}`);
    assert.ok(p.exposure >= 0.85 && p.exposure <= 1.02, `${tod} exposure (${p.exposure}) must avoid overexposure`);
    assert.ok(p.inkStrength > 0.25 && p.inkStrength <= 0.45, `${tod} ink strength (${p.inkStrength}) must remain delicate`);
    assert.ok(p.sunIntensity > 0.8 && p.sunIntensity <= 2.1, `${tod} sunIntensity (${p.sunIntensity}) must stay balanced`);
    assert.notEqual(p.sunColor, p.hemiSky, `${tod} must maintain warm/cool key-vs-ambient separation`);
  }

  // Night & Twilight must drive significantly brighter building windows & street lanterns than Noon
  assert.ok(
    TIME_OF_DAY_PROFILES.night.windowGlowIntensity > TIME_OF_DAY_PROFILES.noon.windowGlowIntensity * 5,
    'Night windows must illuminate brightly compared to noon',
  );
  assert.ok(
    TIME_OF_DAY_PROFILES.night.lanternGlowIntensity > TIME_OF_DAY_PROFILES.noon.lanternGlowIntensity * 5,
    'Night street lanterns must illuminate brightly compared to noon',
  );
  assert.ok(
    TIME_OF_DAY_PROFILES.twilight.starVisibility > 0 && TIME_OF_DAY_PROFILES.night.starVisibility === 1.0,
    'Twilight and Night must reveal starfield',
  );

  // 2. Alpine snow exposure clamp prevents washed-out glare
  const snowNoon = resolveArtisticAtmosphere('alpine_snow', 'snow', 'noon');
  assert.ok(snowNoon.exposure <= 0.92, `Alpine snow exposure (${snowNoon.exposure}) must stay <= 0.92 to prevent glare`);

  // Rain boosts window/lantern warmth & overcast haze
  const rainMorning = resolveArtisticAtmosphere('brul_city', 'rain', 'morning');
  assert.ok(rainMorning.windowGlowIntensity >= 0.85, 'Rainy day must warm up interior windows');
  assert.ok(rainMorning.fogDensity >= 0.004, 'Rain must increase atmospheric haze density');

  // Auto Time of Day maps themes naturally + respects explicit override
  assert.equal(resolveMissionTimeOfDay('verden_night', 'night', 'auto'), 'night');
  assert.equal(resolveMissionTimeOfDay('foundry_dusk', 'clear_day', 'auto'), 'sunset');
  assert.equal(resolveMissionTimeOfDay('brul_city', 'clear_day', 'dawn'), 'dawn');

  // 3. Per-effect toggles: all 8 heavy graphical effects independently toggleable + quality presets
  const effectKeys = Object.keys(DEFAULT_RENDER_EFFECTS);
  assert.equal(effectKeys.length, 8, 'Must expose 8 independently toggleable render effects');
  const lowPreset = getDefaultEffectsForQuality('low');
  const highPreset = getDefaultEffectsForQuality('high');
  assert.equal(lowPreset.artisticOutlines, false, 'Low quality disables heavy outlines by default');
  assert.equal(lowPreset.watercolorPaper, false, 'Low quality disables paper pass by default');
  assert.equal(highPreset.artisticOutlines, true, 'High quality enables artistic outlines');
  assert.equal(highPreset.watercolorPaper, true, 'High quality enables watercolor paper & hatching');

  // 4. Shader sanity: contains Sobel depth/luma contours, paper tooth, hatching, colored shadow & aerial haze
  assert.ok(WATERCOLOR_POST_VERTEX_SHADER.includes('gl_Position'));
  assert.ok(WATERCOLOR_POST_FRAGMENT_SHADER.includes('uOutlinesEnabled'));
  assert.ok(WATERCOLOR_POST_FRAGMENT_SHADER.includes('uPaperEnabled'));
  assert.ok(WATERCOLOR_POST_FRAGMENT_SHADER.includes('uShadowTint'));
  assert.ok(WATERCOLOR_POST_FRAGMENT_SHADER.includes('acesSoftToneMap'));
  assert.ok(WATERCOLOR_POST_FRAGMENT_SHADER.includes('pencilHatch'));
});

test('S5.17: Stage 5.8 Surface Details (Curbs, Cracks, Tracks, Grime, Transitions) & Reflective Puddles Across All 13 Maps', async () => {
  const { computeSurfaceDetailPlan, createWorldSurfaceDetailsSystem } = await import('./three/surfaceDetails');
  const { resolveArtisticAtmosphere, resolveMissionTimeOfDay } = await import('./three/watercolorRender');

  const campaign = createInitialCampaignState();
  const allMissions = [...MISSIONS, SCHWARZWALD_TANK_MISSION];

  for (const m of allMissions) {
    const battle = createBattleState(m, campaign, {
      weatherOverride: REGION_WEATHER_POOLS[m.theme]?.[0] ?? 'clear_day',
    });
    const sampleY = () => 0;
    const planA = computeSurfaceDetailPlan(battle, sampleY, 'high', [{ x: 0, z: 0 }]);
    const planB = computeSurfaceDetailPlan(battle, sampleY, 'high', [{ x: 0, z: 0 }]);

    // 100% deterministic placement
    assert.equal(planA.puddles.length, planB.puddles.length, `${m.id} puddle placement must be deterministic`);
    assert.equal(planA.cracks.length, planB.cracks.length, `${m.id} crack placement must be deterministic`);
    assert.equal(planA.tracks.length, planB.tracks.length, `${m.id} track placement must be deterministic`);
    assert.equal(planA.grime.length, planB.grime.length, `${m.id} grime placement must be deterministic`);

    const isVessel = m.theme === 'naval_dreadnought' || m.theme === 'sky_airship';
    if (!isVessel) {
      const totalDetails =
        planA.puddles.length +
        planA.cracks.length +
        planA.tracks.length +
        planA.grime.length +
        planA.transitions.length +
        planA.curbStones.length;
      assert.ok(totalDetails >= 20, `${m.id} must place rich surface storytelling details (got ${totalDetails})`);
      assert.ok(planA.grime.length > 0 || planA.tracks.length > 0, `${m.id} must have weathering or movement tracks`);
    }

    // Verify full 3D system builds cleanly, updates puddles/details toggles, and disposes with 0 errors
    const profile = resolveArtisticAtmosphere(
      m.theme,
      battle.weather.id,
      resolveMissionTimeOfDay(m.theme, battle.weather.id, 'auto'),
    );
    const sys = createWorldSurfaceDetailsSystem(battle, sampleY, 'high', [{ x: 0, z: 0 }], profile);
    try {
      sys.update(3.2, profile, 'rain', true, true);
      assert.equal(sys.detailsGroup.visible, true);
      assert.equal(sys.puddlesGroup.visible, true);
      sys.update(3.5, profile, 'rain', false, false);
      assert.equal(sys.detailsGroup.visible, false, 'Surface details toggle must hide decals immediately');
      assert.equal(sys.puddlesGroup.visible, false, 'Night/puddles toggle must hide puddles immediately');
    } finally {
      sys.dispose();
    }
  }
});

test('S5.18: Stage 5.9 Painterly Sky Dome, Moving Clouds, Dynamic 3D Weather & Night Lantern Illumination', async () => {
  const THREE = await import('three');
  const { createAtmosphericSkyAndWeatherSystem } = await import('./three/atmosphere');
  const { resolveArtisticAtmosphere, TIME_OF_DAY_LIST } = await import('./three/watercolorRender');

  const sampleLanterns = [
    { x: -12, y: 0, z: 4, lampY: 4.1 },
    { x: 6, y: 0, z: -5, lampY: 4.1 },
    { x: 18, y: 0, z: 8, lampY: 4.1 },
  ];

  const weathers: Array<'clear_day' | 'rain' | 'snow' | 'fog' | 'wind' | 'night'> = [
    'clear_day',
    'rain',
    'snow',
    'fog',
    'wind',
    'night',
  ];

  for (const w of weathers) {
    const profile = resolveArtisticAtmosphere('brul_city', w, w === 'night' ? 'night' : 'morning');
    const sys = createAtmosphericSkyAndWeatherSystem('brul_city', w, profile, sampleLanterns, 'high', false);
    try {
      const camPos = new THREE.Vector3(0, 12, 18);
      // Cycle through all 7 Times of Day live without rebuilding
      for (const tod of TIME_OF_DAY_LIST) {
        const todProfile = resolveArtisticAtmosphere('brul_city', w, tod);
        sys.applyProfile(todProfile, w);
        sys.update(4.0, 0.016, camPos, todProfile, w, true, true, true);
      }

      // Verify independent visibility toggles
      sys.update(5.0, 0.016, camPos, profile, w, false, false, false);
      assert.equal(sys.skyGroup.visible, false, 'Sky toggle must hide sky dome & clouds');
      assert.equal(sys.weatherGroup.visible, false, 'Weather toggle must hide 3D weather particles');
      assert.equal(sys.nightLightsGroup.visible, false, 'Night lights toggle must hide lantern glows & point lights');

      // Re-enable at night -> night lights group must turn ON with active dynamic PointLights
      const nightProfile = resolveArtisticAtmosphere('verden_night', 'night', 'night');
      sys.applyProfile(nightProfile, 'night');
      sys.update(6.0, 0.016, camPos, nightProfile, 'night', true, true, true);
      assert.equal(sys.skyGroup.visible, true);
      assert.equal(sys.nightLightsGroup.visible, true, 'Night street lantern lighting must activate at night');

      let activePointLights = 0;
      sys.nightLightsGroup.traverse((obj) => {
        if (obj instanceof THREE.PointLight && obj.visible && obj.intensity > 0.2) {
          activePointLights++;
        }
      });
      assert.ok(activePointLights >= 2, `Expected >= 2 active pooled PointLights near lanterns at night, got ${activePointLights}`);
    } finally {
      sys.dispose();
    }
  }
});

test('S5.19: Stage 5.10 Individual Artistic Identity & Bespoke Signature Landmarks Across All 13 Maps', async () => {
  const THREE = await import('three');
  const {
    ALL_MAP_ART_IDS,
    MAP_ART_PROFILES,
    createMapSignatureLandmarksSystem,
    resolveMapArtId,
  } = await import('./three/mapLandmarks');
  const { resolveMissionTimeOfDay } = await import('./three/watercolorRender');

  const campaign = createInitialCampaignState();
  const allMissions = [...MISSIONS, SCHWARZWALD_TANK_MISSION];
  assert.equal(allMissions.length, 13, 'Must validate all 13 playable maps');

  // 1. Every single one of the 13 maps resolves to a strictly unique MapArtId & profile
  const resolvedIds = new Set<string>();
  for (const m of allMissions) {
    const artId = resolveMapArtId(m.id, m.theme);
    assert.ok(ALL_MAP_ART_IDS.includes(artId), `${m.id} resolved to valid MapArtId (${artId})`);
    assert.ok(!resolvedIds.has(artId), `Duplicate MapArtId '${artId}' detected for mission '${m.id}'`);
    resolvedIds.add(artId);
    const profile = MAP_ART_PROFILES[artId];
    assert.ok(profile.signatureElements.length >= 4, `${artId} must declare >= 4 signature artistic elements`);
  }
  assert.equal(resolvedIds.size, 13, 'All 13 maps must have 13 distinct MapArtIds');

  // Schwarzwald Forest resolves to misty dawn while Brul Valley stays sunlit noon
  assert.equal(resolveMissionTimeOfDay('valley_bridge', 'clear_day', 'auto', 'm1_brul_bridge'), 'noon');
  assert.equal(resolveMissionTimeOfDay('valley_bridge', 'fog', 'auto', 'sp_schwarzwald_tanks'), 'dawn');

  // 2. Build, animate, verify determinism, and dispose the full 3D landmark system for ALL 13 maps
  const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  dummyTex.needsUpdate = true;
  const stubTextures = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'dispose') return () => dummyTex.dispose();
        return dummyTex;
      },
    },
  ) as unknown as import('./three/textures').ProceduralTexturePack;

  const stubMat = new THREE.MeshStandardMaterial({ color: 0xdddddd });
  const stubArch = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'dispose') return () => stubMat.dispose();
        return stubMat;
      },
    },
  ) as unknown as import('./three/architecture').ArchitectureSharedResources;

  try {
    for (const m of allMissions) {
      const battle = createBattleState(m, campaign, {
        weatherOverride: REGION_WEATHER_POOLS[m.theme]?.[0] ?? 'clear_day',
      });
      const sampleY = () => 0;
      const sysA = createMapSignatureLandmarksSystem(battle, stubTextures, stubArch, sampleY, 'high', false);
      const sysB = createMapSignatureLandmarksSystem(battle, stubTextures, stubArch, sampleY, 'high', false);
      try {
        assert.equal(sysA.artId, sysB.artId, `${m.id} artId must be deterministic`);
        assert.equal(sysA.landmarkCount, sysB.landmarkCount, `${m.id} landmarkCount must be deterministic`);
        assert.ok(sysA.landmarkCount >= 6, `${m.id} (${sysA.artId}) must build rich signature landmarks (got ${sysA.landmarkCount})`);

        let meshCount = 0;
        sysA.root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            meshCount++;
            const posAttr = obj.geometry.getAttribute('position');
            assert.ok(posAttr && posAttr.count > 0, `${m.id} landmark mesh must have valid geometry`);
          }
        });
        assert.ok(meshCount >= 2, `${m.id} (${sysA.artId}) must generate visible landmark meshes (got ${meshCount})`);

        const camPos = new THREE.Vector3(0, 14, 24);
        sysA.update(1.5, 0.016, camPos, m.theme === 'verden_night' ? 1.0 : 0.1);
        sysA.update(3.2, 0.016, camPos, m.theme === 'verden_night' ? 1.0 : 0.1);
      } finally {
        sysA.dispose();
        sysB.dispose();
      }
    }
  } finally {
    dummyTex.dispose();
    stubMat.dispose();
  }
});

test('S5.20: Stage 5.11 Cinematic 3rd-Person Camera — 45-60% Framing, Critically-Damped Inertia, Adaptive Distance, Shoulder Swap, Anti-Clipping & 13-Map Intro Flyovers', () => {
  // 1. Default framing verification: infantry occupies 45-60% viewport height across standard aspect ratios
  const unitWorld = new THREE.Vector3(0, 0, 0);
  for (const aspect of [16 / 9, 16 / 10, 4 / 3]) {
    const pose = computeThirdPersonPose({
      unitX: 0,
      unitY: 0,
      unitZ: 0,
      viewAngle: 0,
      isTank: false,
      zoomFactor: 1.0,
      settings: DEFAULT_CAMERA_SETTINGS,
    });
    const cam = new THREE.PerspectiveCamera(pose.fov, aspect, 0.1, 500);
    cam.position.copy(pose.position);
    cam.lookAt(pose.target);
    const framing = measureUnitScreenFraming(cam, unitWorld, SOLDIER_HEIGHT_M);
    assert.ok(framing.inViewport, `Unit must be in viewport at aspect ${aspect}`);
    assert.ok(
      framing.unitHeightPct >= 45 && framing.unitHeightPct <= 60,
      `Infantry height must stay in 45-60% range (got ${framing.unitHeightPct}% at aspect ${aspect.toFixed(2)})`,
    );
  }

  // 2. Shoulder switching flips lateral framing symmetrically & settings clamp cleanly
  const rightSettings = clampCameraSettings({ ...DEFAULT_CAMERA_SETTINGS, shoulderSide: 1, shoulderOffset: 0.35 });
  const leftSettings = toggleCameraShoulder(rightSettings);
  assert.equal(leftSettings.shoulderSide, -1);
  const poseR = computeThirdPersonPose({
    unitX: 0, unitY: 0, unitZ: 0, viewAngle: 0, isTank: false, zoomFactor: 1, settings: rightSettings,
  });
  const poseL = computeThirdPersonPose({
    unitX: 0, unitY: 0, unitZ: 0, viewAngle: 0, isTank: false, zoomFactor: 1, settings: leftSettings,
  });
  assert.ok(poseR.position.z > 0.2 && poseL.position.z < -0.2, 'Right/left shoulder must mirror lateral Z axis cleanly');
  assert.ok(Math.abs(poseR.position.z + poseL.position.z) < 0.01, 'Shoulder mirror must be symmetric');

  // 3. Critically-damped inertia: smooth acceleration, adaptive sprint pullback, graceful deceleration without overshoot
  const rig = createCinematicCameraRigState(rightSettings);
  let sprintDyn = updateCinematicRigDynamics(rig, {
    unitX: 0, unitZ: 0, isMoving: false, isTank: false, isIndoors: false, stance: 'standing', wallFraction: 1, settings: rightSettings, dt: 0.016,
  });
  for (let i = 1; i <= 30; i++) {
    sprintDyn = updateCinematicRigDynamics(rig, {
      unitX: i * 0.12, unitZ: 0, isMoving: true, isSprinting: true, isTank: false, isIndoors: false, stance: 'standing', wallFraction: 1, settings: rightSettings, dt: 0.016,
    });
  }
  assert.ok(sprintDyn.adaptiveDistOffset > 0.15, `Sprint adaptive distance should pull back smoothly (got ${sprintDyn.adaptiveDistOffset})`);
  assert.ok(sprintDyn.effectiveFov > rightSettings.fov + 0.5, `Sprint dynamic FOV should widen gently (got ${sprintDyn.effectiveFov})`);

  // Flip shoulder mid-stride: lateral coordinate glides smoothly (not instantaneous teleport)
  const midFlip = updateCinematicRigDynamics(rig, {
    unitX: 3.6, unitZ: 0, isMoving: false, isTank: false, isIndoors: false, stance: 'standing', wallFraction: 1, settings: leftSettings, dt: 0.016,
  });
  assert.ok(midFlip.effectiveShoulder > -0.35 && midFlip.effectiveShoulder < 0.35, 'Shoulder flip must glide smoothly across frames');

  // Critically-damped vector spring converges smoothly without overshooting target
  const curPos = new THREE.Vector3(0, 2, 0);
  const vel = new THREE.Vector3();
  const dstPos = new THREE.Vector3(10, 2, 0);
  let maxX = 0;
  for (let i = 0; i < 60; i++) {
    smoothDampVec3(curPos, dstPos, vel, 0.16, 45, 0.016);
    if (curPos.x > maxX) maxX = curPos.x;
  }
  assert.ok(curPos.x > 9.9 && maxX <= 10.05, `Spring damper must converge cleanly without overshoot (x=${curPos.x.toFixed(3)}, max=${maxX.toFixed(3)})`);

  // Yaw damper handles wrap-around (-PI..+PI) over shortest arc without sudden 360° spins
  const yawStep = smoothDampAngle(Math.PI * 0.95, -Math.PI * 0.95, 0, 0.2, 5.0, 0.016);
  assert.ok(yawStep.value > Math.PI * 0.95, 'Yaw wrap-around must rotate across PI boundary via shortest arc');

  // 4. Analytical AABB wall collision prevents camera clipping through solid buildings even without Three.js meshes
  const campaign = createInitialCampaignState();
  const brulBattle = createBattleState(MISSIONS[1], campaign);
  const solidBuilding = brulBattle.obstacles.find((o) => o.kind === 'building' && !o.enterable && !o.destroyed);
  assert.ok(solidBuilding, 'Brul Quarters must have solid buildings for camera anti-clipping verification');
  const bCenter = worldToThree(
    solidBuilding.x + solidBuilding.w * 0.5,
    solidBuilding.y + solidBuilding.h * 0.5,
    brulBattle.width,
    brulBattle.height,
  );
  // Stand right in front of building south face, desire camera inside building
  const halfD = solidBuilding.h * BATTLE_SCALE * 0.5;
  const soldierOutside = new THREE.Vector3(bCenter.x, 0, bCenter.z + halfD + 1.4);
  const desiredInsideBuilding = new THREE.Vector3(bCenter.x, 2.2, bCenter.z);
  const colState = { currentFraction: 1.0, fractionVel: 0, occlusionLift: 0 };
  const resolved = resolveCameraWallCollision(
    soldierOutside,
    desiredInsideBuilding,
    [],
    colState,
    0.016,
    {
      isTank: false,
      isIndoors: false,
      minDist: 1.85,
      obstacles: brulBattle.obstacles,
      battleWidth: brulBattle.width,
      battleHeight: brulBattle.height,
    },
    new THREE.Vector3(),
  );
  assert.ok(colState.currentFraction < 0.95, `Camera must pull in before penetrating solid building (frac=${colState.currentFraction})`);
  assert.ok(resolved.z > bCenter.z + halfD - 0.1, `Resolved camera must stay outside building interior (z=${resolved.z.toFixed(2)}, face=${(bCenter.z + halfD).toFixed(2)})`);

  // 5. Mission Intro Flyover Choreography for ALL 13 maps — smooth, above-ground, zero-snap transition to Command Overview
  const allMissions = [...MISSIONS, SCHWARZWALD_TANK_MISSION];
  for (const m of allMissions) {
    const b = createBattleState(m, campaign);
    const artId = resolveMapArtId(m.id, m.theme);
    const flyover = createMissionIntroFlyover(b, artId, () => 0, 48);
    assert.ok(flyover.durationSec >= 3.5 && flyover.durationSec <= 6.5, `${m.id} flyover must be short & punchy`);
    const sStart = sampleMissionIntroFlyover(flyover, 0);
    const sMid = sampleMissionIntroFlyover(flyover, flyover.durationSec * 0.5);
    const sEnd = sampleMissionIntroFlyover(flyover, flyover.durationSec);
    assert.equal(sStart.finished, false);
    assert.equal(sEnd.finished, true);
    assert.ok(sStart.position.y >= 5.0 && sMid.position.y >= 5.0 && sEnd.position.y >= 10.0, `${m.id} flyover must stay safely above ground`);
    assert.ok(sStart.position.distanceTo(sEnd.position) > 10, `${m.id} flyover must sweep visibly across battlefield`);
    const overview = computeCommandOverviewPose(b, 1.0, 0);
    assert.ok(
      sEnd.position.distanceTo(overview.position) < 0.05,
      `${m.id} flyover end must land seamlessly on Command Overview camera (delta=${sEnd.position.distanceTo(overview.position).toFixed(3)})`,
    );
  }
});

test('S5.21: Stage 5.12 Multi-Layered Spatial Soundscape, Smooth Distance Attenuation, Stereo Pan, Surface Footsteps & 4-Bus Mixer', () => {
  // 1. Independent audio mixer settings clamping & channel isolation
  const clamped = clampAudioSettings({ master: 1.5, music: -0.2, ui: 0.6, ambient: 0.4, sfx: 0.9 });
  assert.equal(clamped.master, 1);
  assert.equal(clamped.music, 0);
  assert.equal(clamped.ui, 0.6);
  assert.equal(clamped.ambient, 0.4);
  assert.equal(clamped.sfx, 0.9);
  assert.ok(
    DEFAULT_AUDIO_SETTINGS.master > 0 &&
      DEFAULT_AUDIO_SETTINGS.music > 0 &&
      DEFAULT_AUDIO_SETTINGS.ui > 0 &&
      DEFAULT_AUDIO_SETTINGS.ambient > 0 &&
      DEFAULT_AUDIO_SETTINGS.sfx > 0,
    'All 5 default audio buses must be active',
  );

  // 2. Spatial audio distance attenuation (monotonic, smooth decay to 0 at maxDist) & stereo panning
  const listenerPos = { x: 0, y: 2, z: 0 };
  const fwd = { x: 0, y: 0, z: -1 };
  const right = { x: 1, y: 0, z: 0 };

  const near = computeSpatialAudioGainAndPan({ x: 3, y: 2, z: -4 }, listenerPos, fwd, right, 10, 80);
  const mid = computeSpatialAudioGainAndPan({ x: 25, y: 2, z: -10 }, listenerPos, fwd, right, 10, 80);
  const far = computeSpatialAudioGainAndPan({ x: 60, y: 2, z: -10 }, listenerPos, fwd, right, 10, 80);
  const beyond = computeSpatialAudioGainAndPan({ x: 95, y: 2, z: 0 }, listenerPos, fwd, right, 10, 80);
  assert.equal(near.gain, 1.0, 'Within refDist gain must be 1.0');
  assert.ok(near.gain > mid.gain && mid.gain > far.gain && far.gain > 0, 'Distance gain must attenuate smoothly & monotonically');
  assert.equal(beyond.gain, 0, 'Beyond maxDist gain must smoothly reach 0');
  assert.ok(near.lowpassHz > far.lowpassHz, 'Distant sounds must experience air-absorption lowpass attenuation');

  const panRight = computeSpatialAudioGainAndPan({ x: 20, y: 2, z: 0 }, listenerPos, fwd, right, 8, 80);
  const panLeft = computeSpatialAudioGainAndPan({ x: -20, y: 2, z: 0 }, listenerPos, fwd, right, 8, 80);
  const panCenter = computeSpatialAudioGainAndPan({ x: 0, y: 2, z: -20 }, listenerPos, fwd, right, 8, 80);
  assert.ok(panRight.pan > 0.7, `Emitter to right must pan positive (got ${panRight.pan})`);
  assert.ok(panLeft.pan < -0.7, `Emitter to left must pan negative (got ${panLeft.pan})`);
  assert.ok(Math.abs(panCenter.pan) < 0.05, `Emitter straight ahead must pan center (got ${panCenter.pan})`);

  // 3. Multi-layered map soundscapes across ALL 13 maps cover all 10 environmental sound categories
  const campaign = createInitialCampaignState();
  const allMissions = [...MISSIONS, SCHWARZWALD_TANK_MISSION];
  const coveredKinds = new Set<AmbientEmitterKind>();

  for (const m of allMissions) {
    const b = createBattleState(m, campaign, {
      weatherOverride: m.id === 'm5_verden_night' ? 'rain' : REGION_WEATHER_POOLS[m.theme]?.[0] ?? 'clear_day',
    });
    const artId = resolveMapArtId(m.id, m.theme);
    const emitters = buildMapSoundEmitters(b, artId, m.theme === 'verden_night' ? 0.9 : 0.1);
    assert.ok(emitters.length >= 3, `${m.id} (${artId}) must have multi-layered spatial emitters (got ${emitters.length})`);
    for (const em of emitters) {
      coveredKinds.add(em.kind);
      assert.ok(Number.isFinite(em.position.x) && Number.isFinite(em.position.z));
      assert.ok(em.maxDist > em.refDist && em.baseGain > 0);
    }
  }
  const requiredKinds: AmbientEmitterKind[] = [
    'wind',
    'foliage',
    'birds',
    'river',
    'sea_waves',
    'rain',
    'urban_murmur',
    'wood_creak',
    'industrial',
    'bells',
  ];
  for (const k of requiredKinds) {
    assert.ok(coveredKinds.has(k), `Campaign soundscape must include layer '${k}'`);
  }

  // 4. Surface-aware footstep classification covers cobble, grass, snow, wood, metal, stone, water, dirt
  const m1 = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' }); // Brul Bridge (meadow)
  const m2 = createBattleState(MISSIONS[1], campaign, { weatherOverride: 'clear_day' }); // Brul Quarters (cobble)
  const m6 = createBattleState(MISSIONS[5], campaign, { weatherOverride: 'snow' }); // Alpine Snow
  const m11 = createBattleState(MISSIONS[10], campaign, { weatherOverride: 'clear_day' }); // Naval Dreadnought (wood deck)
  const m12 = createBattleState(MISSIONS[11], campaign, { weatherOverride: 'clear_day' }); // Sky Airship (metal deck)
  assert.equal(detectSurfaceTypeAt(m6, 120, 120, null), 'snow');
  assert.equal(detectSurfaceTypeAt(m11, 400, 400, null), 'wood');
  assert.equal(detectSurfaceTypeAt(m12, 400, 400, null), 'metal');
  assert.equal(detectSurfaceTypeAt(m2, 120, 120, 'b_indoor'), 'wood');
  const m1Water = m1.obstacles.find((o) => o.kind === 'water');
  if (m1Water) {
    assert.equal(detectSurfaceTypeAt(m1, m1Water.x + m1Water.w * 0.5, m1Water.y + m1Water.h * 0.5, null), 'water');
  }
  const m2Road = m2.roads?.find((r) => r.points.length >= 2);
  if (m2Road) {
    const p0 = m2Road.points[0];
    const p1 = m2Road.points[1];
    const surfaceOnRoad = detectSurfaceTypeAt(m2, (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, null);
    assert.ok(
      surfaceOnRoad === 'cobble' || surfaceOnRoad === 'stone' || surfaceOnRoad === 'wood',
      `Urban road surface must be cobble/stone/wood (got ${surfaceOnRoad})`,
    );
  }
  assert.ok(['grass', 'dirt', 'wood', 'water'].includes(detectSurfaceTypeAt(m1, 80, 80, null)));
});

test('S5.22 Stage 5.13: 4 graphics presets, 13 granular settings, monotonic GPU scaling & truthful renderer classification', () => {
  // 1. All 4 presets exist and are distinct across all 13 settings
  const presets = ['low', 'medium', 'high', 'ultra'] as const;
  for (const p of presets) {
    const s = getGraphicsSettingsForPreset(p);
    assert.equal(s.preset, p);
    assert.equal(areGraphicsSettingsEqual(s, GRAPHICS_PRESETS[p]), true);
    assert.equal(deriveBaseQualityTier(s), p);
  }

  // 2. Clamping sanitizes out-of-range values & unknown enum strings cleanly
  const dirty = clampGraphicsSettings({
    preset: 'custom',
    renderScale: 9.9,
    shadowQuality: 'bogus' as unknown as 'high',
    antiAliasing: 'msaa_4x',
    ambientOcclusion: 'high',
    postProcessing: 'off',
  });
  assert.equal(dirty.renderScale, 1.25);
  assert.equal(dirty.shadowQuality, 'high');
  assert.equal(dirty.antiAliasing, 'msaa_4x');
  assert.equal(dirty.ambientOcclusion, 'high');
  assert.equal(dirty.postProcessing, 'off');

  // 3. Resolved GPU parameters scale monotonically LOW -> MEDIUM -> HIGH -> ULTRA on real GPU
  const rLow = resolveGraphicsParams(GRAPHICS_PRESETS.low, false, 1);
  const rMed = resolveGraphicsParams(GRAPHICS_PRESETS.medium, false, 1);
  const rHigh = resolveGraphicsParams(GRAPHICS_PRESETS.high, false, 1);
  const rUltra = resolveGraphicsParams(GRAPHICS_PRESETS.ultra, false, 1);

  assert.ok(rLow.effectiveRenderScale < rMed.effectiveRenderScale);
  assert.ok(rMed.effectiveRenderScale <= rHigh.effectiveRenderScale);
  assert.ok(rHigh.effectiveRenderScale <= rUltra.effectiveRenderScale);
  assert.ok(rLow.shadowMapSize < rMed.shadowMapSize && rMed.shadowMapSize < rHigh.shadowMapSize && rHigh.shadowMapSize < rUltra.shadowMapSize);
  assert.ok(rLow.textureTerrainSize < rMed.textureTerrainSize && rMed.textureTerrainSize < rHigh.textureTerrainSize && rHigh.textureTerrainSize <= rUltra.textureTerrainSize);
  assert.ok(rLow.anisotropy < rMed.anisotropy && rMed.anisotropy < rHigh.anisotropy && rHigh.anisotropy < rUltra.anisotropy);
  assert.ok(rLow.vegetationScale < rMed.vegetationScale && rMed.vegetationScale < rHigh.vegetationScale && rHigh.vegetationScale < rUltra.vegetationScale);
  assert.ok(rLow.drawDistanceScale < rMed.drawDistanceScale && rMed.drawDistanceScale < rHigh.drawDistanceScale && rHigh.drawDistanceScale < rUltra.drawDistanceScale);
  assert.ok(rLow.cameraFar < rHigh.cameraFar && rHigh.cameraFar < rUltra.cameraFar);
  assert.ok(rLow.particleScale < rMed.particleScale && rMed.particleScale < rHigh.particleScale && rHigh.particleScale < rUltra.particleScale);
  assert.ok(rLow.characterFullDetailDistM < rHigh.characterFullDetailDistM && rHigh.characterFullDetailDistM < rUltra.characterFullDetailDistM);
  assert.equal(rLow.waterReflectionsEnabled, false);
  assert.equal(rHigh.waterReflectionsEnabled, true);
  assert.equal(rLow.aoLevel, 0);
  assert.ok(rHigh.aoLevel >= 2 && rUltra.aoLevel === 3);
  assert.ok(rHigh.outlineLevel >= 2 && rHigh.watercolorLevel >= 2 && rHigh.postLevel >= 2);
  assert.equal(getGraphicsQualityConfig('ultra', false).shadowMapSize, 4096);

  // 4. Honest renderer hardware detection: NEVER disguise SwiftShader/llvmpipe as hardware GPU
  const swInfo = classifyRendererString(
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'Google Inc. (Google)',
  );
  assert.equal(swInfo.rendererType, 'software-swiftshader');
  assert.equal(swInfo.isSoftwareGl, true);

  const mesaSw = classifyRendererString('llvmpipe (LLVM 15.0.7, 256 bits)', 'Mesa');
  assert.equal(mesaSw.rendererType, 'software-swiftshader');
  assert.equal(mesaSw.isSoftwareGl, true);

  const rtx5060 = classifyRendererString(
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'Google Inc. (NVIDIA)',
  );
  assert.equal(rtx5060.rendererType, 'hardware-gpu');
  assert.equal(rtx5060.isSoftwareGl, false);
});

test('S5.23 Stage 5.13: 3x3 spatial sector batching, vegetation density scaling & zero-leak disposeObject3D', () => {
  // 1. Spatial sector batching uses 3x3 grid on large maps (>135m) and merges dozens of meshes into compact sector draw calls
  const sharedMatA = new THREE.MeshStandardMaterial({ color: 0x887766 });
  const sharedMatB = new THREE.MeshStandardMaterial({ color: 0x445566 });
  const items: Array<{ group: THREE.Group; isSolidWallCollider: boolean }> = [];
  for (let gx = -2; gx <= 2; gx++) {
    for (let gz = -2; gz <= 2; gz++) {
      const g = new THREE.Group();
      g.position.set(gx * 35, 0, gz * 30);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 6), sharedMatA);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2, 6.4), sharedMatB);
      roof.position.y = 5;
      g.add(wall, roof);
      items.push({ group: g, isSolidWallCollider: true });
    }
  }
  const batched = batchStaticObstaclesIntoSectors(items, 220, 180, 'high');
  assert.equal(batched.inputMeshCount, 50);
  assert.ok(batched.sectorCount >= 5 && batched.sectorCount <= 9, `Expected 3x3 spatial sectors (5..9), got ${batched.sectorCount}`);
  assert.ok(batched.outputMeshCount < batched.inputMeshCount * 0.45, `Expected strong batching reduction (${batched.inputMeshCount} -> ${batched.outputMeshCount})`);

  // 2. Vegetation planner respects densityMultiplier monotonically
  const campaign = createInitialCampaignState();
  const m1 = createBattleState(MISSIONS[0], campaign, { weatherOverride: 'clear_day' });
  const lowVeg = planBotanicalVegetationForMap(m1, () => 0, 'low', 0.45);
  const highVeg = planBotanicalVegetationForMap(m1, () => 0, 'high', 1.0);
  const ultraVeg = planBotanicalVegetationForMap(m1, () => 0, 'ultra', 1.25);
  assert.ok(lowVeg.trees.length < highVeg.trees.length, `Low veg (${lowVeg.trees.length}) must be smaller than High (${highVeg.trees.length})`);
  assert.ok(highVeg.trees.length <= ultraVeg.trees.length, `Ultra veg (${ultraVeg.trees.length}) must be >= High (${highVeg.trees.length})`);

  // 3. disposeObject3D deduplicates shared assets, disposes ownedByMaterial textures, and preserves sharedCache textures
  let ownedTexDisposed = 0;
  let sharedTexDisposed = 0;
  let sharedGeoDisposed = 0;
  const ownedTex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  ownedTex.userData.ownedByMaterial = true;
  ownedTex.dispose = () => {
    ownedTexDisposed += 1;
  };
  const cachedTex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  cachedTex.userData.sharedCache = true;
  cachedTex.dispose = () => {
    sharedTexDisposed += 1;
  };
  const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
  const origGeoDispose = sharedGeo.dispose.bind(sharedGeo);
  sharedGeo.dispose = () => {
    sharedGeoDisposed += 1;
    origGeoDispose();
  };
  const mat1 = new THREE.MeshStandardMaterial({ map: ownedTex });
  const mat2 = new THREE.MeshStandardMaterial({ map: cachedTex });
  const root = new THREE.Group();
  root.add(new THREE.Mesh(sharedGeo, mat1), new THREE.Mesh(sharedGeo, mat2));
  disposeObject3D(root);
  assert.equal(ownedTexDisposed, 1, 'ownedByMaterial texture must be disposed once');
  assert.equal(sharedTexDisposed, 0, 'sharedCache texture must NOT be disposed during scene unmount');
  assert.equal(sharedGeoDisposed, 1, 'shared geometry referenced by multiple meshes must be disposed once');

  disposeObject3D(batched.root);
  sharedMatA.dispose();
  sharedMatB.dispose();
});

test('S5.24 Stage 5.14: Full 13-map integrity, Stage 5.1-5.13 subsystem coverage & subpath-safe assets on disk', async () => {
  const fs = await import('node:fs');
  const {
    PORTRAIT_ASSETS,
    GAME_IMAGE_ASSETS,
    MANGA_BACKDROP_ASSETS,
    SCHWARZWALD_MAP_ASSET,
  } = await import('./assets');
  const { URBAN_FACADE_FAMILIES, URBAN_DISTRICT_TYPES } = await import('./three/architectureCatalog');
  const { WORLD_PROP_CATALOG } = await import('./three/worldProps');
  const { BOTANICAL_TREE_SPECIES, GROUND_FLORA_TYPES } = await import('./three/vegetation');
  const { ALL_STAGE53_ANIM_STATES } = await import('./three/animController');
  const { TIME_OF_DAY_LIST } = await import('./three/watercolorRender');
  const { MAP_ART_PROFILES, resolveMapArtId } = await import('./three/mapLandmarks');
  const { GRAPHICS_PRESETS } = await import('./three/graphicsSettings');
  const { validateAllMissions } = await import('./mapValidator');

  const allMissions = [...MISSIONS, SCHWARZWALD_TANK_MISSION];
  assert.equal(allMissions.length, 13, 'Must preserve all 13 missions (12 campaign + Schwarzwald)');

  // Zero map validation errors across all 13 maps
  const valReport = validateAllMissions(allMissions);
  assert.equal(valReport.totalErrors, 0, `Expected 0 map validation errors, got ${valReport.totalErrors}`);

  // All 13 maps map to distinct bespoke art landmark profiles
  const uniqueArtIds = new Set(allMissions.map((m) => resolveMapArtId(m.id, m.theme)));
  assert.equal(uniqueArtIds.size, 13);
  assert.equal(Object.keys(MAP_ART_PROFILES).length, 13);

  // Stage 5.3-5.13 quantitative guarantees
  assert.ok(ALL_STAGE53_ANIM_STATES.length >= 23, 'Must expose all 23 canonical animation states');
  assert.ok(URBAN_FACADE_FAMILIES.length >= 24, 'Must include >= 24 European architectural families');
  assert.equal(URBAN_DISTRICT_TYPES.length, 4, 'Must include 4 urban district types');
  assert.ok(WORLD_PROP_CATALOG.length >= 60, 'Must include >= 60 decorative world props');
  assert.ok(BOTANICAL_TREE_SPECIES.length >= 10, 'Must include >= 10 branching tree species');
  assert.ok(GROUND_FLORA_TYPES.length >= 10, 'Must include >= 10 micro-flora types');
  assert.equal(TIME_OF_DAY_LIST.length, 7, 'Must include 7 times of day');
  assert.deepEqual(Object.keys(GRAPHICS_PRESETS), ['low', 'medium', 'high', 'ultra']);

  // Every runtime image asset uses relative ./assets/... and exists in public/
  const allAssets = [
    ...Object.values(PORTRAIT_ASSETS),
    ...Object.values(GAME_IMAGE_ASSETS),
    ...Object.values(MANGA_BACKDROP_ASSETS),
    SCHWARZWALD_MAP_ASSET,
  ];
  for (const url of allAssets) {
    assert.ok(url.startsWith('./assets/'), `Asset URL must be subpath-safe relative ./assets/: ${url}`);
    const diskPath = `public/${url.slice(2)}`;
    assert.ok(fs.existsSync(diskPath), `Runtime asset missing on disk: ${diskPath}`);
  }
});

test('S5.25 Stage 5.14: Legacy Stage 1-4 save compatibility & 3-language (RU/EN/UK) localization parity', async () => {
  const { UI_RU, UI_EN, UI_UK } = await import('./locales/uiDict');
  const { localizeText } = await import('./i18n');
  const { loadAllSaveSlots } = await import('./saves');

  // 1. 100% key parity across RU / EN / UK
  const ruKeys = Object.keys(UI_RU);
  const enKeys = Object.keys(UI_EN);
  const ukKeys = Object.keys(UI_UK);
  assert.equal(ruKeys.length, enKeys.length, 'RU and EN UI dictionaries must have equal key counts');
  assert.equal(ruKeys.length, ukKeys.length, 'RU and UK UI dictionaries must have equal key counts');
  for (const k of ruKeys) {
    assert.ok(k in UI_EN && UI_EN[k as keyof typeof UI_EN].length > 0, `Missing EN key: ${k}`);
    assert.ok(k in UI_UK && UI_UK[k as keyof typeof UI_UK].length > 0, `Missing UK key: ${k}`);
  }

  // 2. All 13 missions have non-empty RU/EN/UK titles & objectives
  for (const m of [...MISSIONS, SCHWARZWALD_TANK_MISSION]) {
    for (const loc of ['ru', 'en', 'uk'] as const) {
      assert.ok(localizeText(m.title, loc).trim().length > 0, `Empty title for ${m.id} (${loc})`);
      assert.ok(localizeText(m.objectiveText, loc).trim().length > 0, `Empty objective for ${m.id} (${loc})`);
    }
    assert.notEqual(localizeText(m.title, 'en'), m.title, `Mission ${m.id} EN title must differ from RU`);
  }

  // 3. Legacy Stage 1-4 save payload (schema v1, old 1656x1034 coords, /src/assets/ paths, missing cheats/roads/districts)
  const camp = createInitialCampaignState();
  const sampleBattle = createBattleState(MISSIONS[1], camp, { weatherOverride: 'clear_day' });
  const legacyPayload = {
    slot_1: {
      slotId: 'slot_1',
      version: 1,
      savedAt: '2025-11-01T12:00:00.000Z',
      screen: 'playing',
      label: 'Legacy Stage 2 Save',
      campaign: {
        ...camp,
        highestUnlockedMission: 2,
        completedMissions: [0, 1],
        totalVictories: 2,
      },
      battle: {
        ...sampleBattle,
        width: 1656,
        height: 1034,
        mapGeometryVersion: 1,
        roads: [],
        districts: [],
        tacticalMapImage: '/assets/aistudio/image_9f0c93db.png',
        units: sampleBattle.units.map((u) => ({
          ...u,
          x: Math.round((u.x / sampleBattle.width) * 1656),
          y: Math.round((u.y / sampleBattle.height) * 1034),
          portrait: '/src/assets/images/portrait_commander_1796548941267.jpg',
        })),
      },
    },
  };
  const memStore: Record<string, string> = {
    ardenna_chronicles_saves_v1: JSON.stringify(legacyPayload),
  };
  const loaded = loadAllSaveSlots({
    getItem: (k) => memStore[k] ?? null,
    setItem: (k, v) => {
      memStore[k] = v;
    },
  });
  const migrated = loaded.slot_1;
  assert.ok(migrated, 'Legacy Stage 1-4 save slot must load cleanly');
  assert.equal(migrated.campaign.totalVictories, 2);
  assert.deepEqual(migrated.campaign.completedMissions, [0, 1]);
  assert.ok(migrated.battle, 'Migrated battle must exist');
  assert.equal(migrated.battle.width, MISSIONS[1].width, 'Legacy map dimensions must migrate to canonical Stage 3-5 dimensions');
  assert.equal(migrated.battle.height, MISSIONS[1].height);
  assert.ok((migrated.battle.roads?.length ?? 0) > 0, 'Migrated battle must restore canonical roads');
  assert.ok(
    migrated.battle.tacticalMapImage?.startsWith('./assets/'),
    `Legacy tacticalMapImage must normalize to ./assets/, got ${migrated.battle.tacticalMapImage}`,
  );
  for (const u of migrated.battle.units) {
    assert.ok(
      !u.portrait || u.portrait.startsWith('./assets/'),
      `Legacy unit portrait must normalize to ./assets/, got ${u.portrait}`,
    );
  }
});

test('S5.26 Stage 5.14-5.16: Authorship (Santolege), relative Vite base & sky cloud clearance over large maps', async () => {
  const fs = await import('node:fs');
  const THREE = await import('three');
  const { createAtmosphericSkyAndWeatherSystem } = await import('./three/atmosphere');
  const { TIME_OF_DAY_PROFILES } = await import('./three/watercolorRender');

  // 1. Authorship Santolege preserved in README & index.html
  const readme = fs.readFileSync('README.md', 'utf8');
  const indexHtml = fs.readFileSync('index.html', 'utf8');
  assert.ok(readme.includes('Santolege'), 'README.md must preserve author Santolege');
  assert.ok(indexHtml.includes('Santolege'), 'index.html must include author Santolege');

  // 2. Vite config uses subpath-safe base: './' and does not bundle docs/
  const viteCfg = fs.readFileSync('vite.config.ts', 'utf8');
  assert.ok(viteCfg.includes("base: './'"), "vite.config.ts must configure base: './' for itch.io subpath launch");
  assert.ok(!viteCfg.includes('docs/stage5'), 'vite.config.ts must not copy docs/stage5 screenshots into dist');

  // 3. Stage 5.14 cloud horizon clearance: cumulus clouds stay >= 220m radius and >= 40m altitude so overview camera on Eisengrad is never blocked
  const profile = TIME_OF_DAY_PROFILES.morning;
  const atmos = createAtmosphericSkyAndWeatherSystem('eisengrad_capital', 'clear_day', profile, [], 'high', false, 1.0);
  const cloudMesh = atmos.root.getObjectByName('Sky_MovingCumulusClouds') as THREE.InstancedMesh | undefined;
  assert.ok(cloudMesh && cloudMesh.isInstancedMesh, 'Must build instanced 3D cumulus clouds');
  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  for (let i = 0; i < cloudMesh.count; i++) {
    cloudMesh.getMatrixAt(i, mat);
    pos.setFromMatrixPosition(mat);
    const radial = Math.hypot(pos.x, pos.z);
    assert.ok(radial >= 220, `Cloud ${i} radial distance (${radial.toFixed(1)}m) must stay outside Eisengrad overview camera`);
    assert.ok(pos.y >= 40, `Cloud ${i} altitude (${pos.y.toFixed(1)}m) must stay above tactical overview line of sight`);
  }
  atmos.dispose();
});







