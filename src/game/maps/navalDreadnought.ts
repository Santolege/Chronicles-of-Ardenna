import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Chapter XI — Naval Dreadnought «Kronos-Admiral» (`m11_naval_dreadnought`)
 * Dimensions: 3400 x 1500 px (272m x 120m).
 * Colossal armored battleship deck with wide, unobstructed tactical corridors (zero trapped AI):
 * - Outer open ocean flanking North & South hull edges (tapered prow & stern)
 * - Three continuous clear armored gangways (Port Deck, Center Rail Axis, Starboard Deck — all >= 240px wide)
 * - Massive Main Battery Turrets, Armored Conning Superstructure, Smokestack Funnels, Elevated Stern & Bridge Decks (Level 1)
 */
export function buildNavalDreadnoughtMission(base: MissionConfig): MissionConfig {
  const width = 3400;
  const height = 1500;

  const roads: MapRoadSpec[] = [
    {
      id: 'r_m11_center_deck',
      kind: 'rail_line',
      points: [
        { x: 180, y: 750 },
        { x: 3180, y: 750 },
      ],
      width: 140,
      label: 'Главная рельсовая палуба',
    },
    {
      id: 'r_m11_port_deck',
      kind: 'street',
      points: [
        { x: 240, y: 375 },
        { x: 3060, y: 375 },
      ],
      width: 195,
      label: 'Левый бортовой проход',
    },
    {
      id: 'r_m11_starboard_deck',
      kind: 'street',
      points: [
        { x: 240, y: 1125 },
        { x: 3060, y: 1125 },
      ],
      width: 195,
      label: 'Правый бортовой проход',
    },
    {
      id: 'r_m11_cross_1',
      kind: 'street',
      points: [
        { x: 1080, y: 340 },
        { x: 1080, y: 1160 },
      ],
      width: 185,
    },
    {
      id: 'r_m11_cross_2',
      kind: 'street',
      points: [
        { x: 2180, y: 340 },
        { x: 2180, y: 1160 },
      ],
      width: 185,
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_m11_stern', name: 'Абордажная корма', x: 220, y: 500, w: 440, h: 500, kind: 'plaza' },
    { id: 'd_m11_midship', name: 'Батарейная палуба', x: 1380, y: 490, w: 640, h: 520, kind: 'plaza' },
    { id: 'd_m11_bridge', name: 'Рубка «Кронос-Адмирала»', x: 2740, y: 490, w: 480, h: 520, kind: 'plaza' },
    { id: 'd_m11_sea_n', name: 'Северный борт · Океан', x: 1700, y: 95, kind: 'water' },
    { id: 'd_m11_sea_s', name: 'Южный борт · Океан', x: 1700, y: 1405, kind: 'water' },
    { id: 'd_m11_deck_up', name: 'Возвышенный спардек (Выс. 1)', x: 2560, y: 750, kind: 'high_place' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 460, y: 750 },
        { x: 1080, y: 750 },
        { x: 2180, y: 750 },
        { x: 3060, y: 750 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 520, y: 560 },
        { x: 1080, y: 375 },
        { x: 2680, y: 375 },
        { x: 3040, y: 640 },
      ],
    },
    {
      color: 'ardenna',
      dashed: true,
      points: [
        { x: 520, y: 940 },
        { x: 1080, y: 1125 },
        { x: 2680, y: 1125 },
        { x: 3040, y: 860 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // ── OPEN OCEAN FLANKING HULL EDGES (cleanly clear of all 3 wide gangways)
    { id: 'o11_sea_n', kind: 'water', x: 0, y: 0, w: 3400, h: 175, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Западное море (левый борт)' },
    { id: 'o11_sea_s', kind: 'water', x: 0, y: 1325, w: 3400, h: 175, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Западное море (правый борт)' },

    // ── ELEVATED UPPER BRIDGE SPAR DECK (Level 1) WITH 2 WIDE ARMORED RAMPS
    { id: 'o11_spardeck_n', kind: 'plateau', x: 1510, y: 205, w: 440, h: 255, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Левый зенитный спардек' },
    { id: 'o11_ramp_sp_nw', kind: 'ramp', x: 1380, y: 255, w: 130, h: 155, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'east' },
    { id: 'o11_ramp_sp_ne', kind: 'ramp', x: 1950, y: 255, w: 130, h: 155, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'west' },

    { id: 'o11_spardeck_s', kind: 'plateau', x: 1510, y: 1040, w: 440, h: 255, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Правый зенитный спардек' },
    { id: 'o11_ramp_sp_sw', kind: 'ramp', x: 1380, y: 1090, w: 130, h: 155, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'east' },
    { id: 'o11_ramp_sp_se', kind: 'ramp', x: 1950, y: 1090, w: 130, h: 155, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'west' },

    // ── BATTLESHIP SUPERSTRUCTURES, TURRETS & FUNNELS (well-spaced!) ──────
    { id: 'o11_turret_aft', kind: 'building', x: 740, y: 555, w: 195, h: 390, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'bastion_tower', isLandmark: true, label: 'Кормовая башня ГК №1' },
    { id: 'o11_funnel_1', kind: 'building', x: 1245, y: 575, w: 205, h: 350, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'factory_hall', isLandmark: true, label: 'Дымовая труба №1' },
    { id: 'o11_funnel_2', kind: 'building', x: 1715, y: 575, w: 205, h: 350, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'factory_hall', isLandmark: true, label: 'Дымовая труба №2' },
    { id: 'o11_turret_fwd', kind: 'building', x: 2330, y: 555, w: 195, h: 390, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'bastion_tower', isLandmark: true, label: 'Носовая башня ГК №2' },
    { id: 'o11_conning_tower', kind: 'building', x: 3175, y: 425, w: 165, h: 650, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'palace', isLandmark: true, label: 'Бронированная адмиральская рубка' },

    // Deck deckhouses & armored cranes flanking outer bays
    { id: 'o11_house_nw', kind: 'building', x: 640, y: 205, w: 260, h: 105, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 2, archStyle: 'warehouse', label: 'Левый каземат' },
    { id: 'o11_house_sw', kind: 'building', x: 640, y: 1190, w: 260, h: 105, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'north', floors: 2, stories: 2, archStyle: 'warehouse', label: 'Правый каземат' },
    { id: 'o11_crane_n', kind: 'building', x: 2560, y: 215, w: 110, h: 110, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'crane', isLandmark: true, label: 'Палубный кран левый' },
    { id: 'o11_crane_s', kind: 'building', x: 2560, y: 1175, w: 110, h: 110, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'crane', isLandmark: true, label: 'Палубный кран правый' },

    // Climbable Mast Watchtowers, Deck Barricades, Crates & Fuel Oil Barrels
    { id: 'o11_tower_w', kind: 'tower', x: 1090, y: 505, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Кормовой марс (2-й эт.)' },
    { id: 'o11_tower_e', kind: 'tower', x: 2175, y: 925, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Сигнальный мостик (2-й эт.)' },
    { id: 'o11_sb1', kind: 'sandbag', x: 1165, y: 715, w: 28, h: 120, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o11_sb2', kind: 'sandbag', x: 2105, y: 705, w: 28, h: 120, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o11_sb3', kind: 'sandbag', x: 2810, y: 690, w: 28, h: 125, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 100, maxHp: 100 },
    { id: 'o11_crate1', kind: 'crate', x: 1555, y: 610, w: 54, h: 48, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 55, maxHp: 55, label: 'Снарядные ящики' },
    { id: 'o11_barrel1', kind: 'barrel', x: 1565, y: 845, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Флотский мазут' },
    { id: 'o11_barrel2', kind: 'barrel', x: 2635, y: 635, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Этеритовые баки турбин' },
  ];

  const enemyPos: Record<string, { x: number; y: number; facing: number; elevation?: number }> = {
    e11_deck_scout: { x: 1120, y: 405, facing: Math.PI },
    e11_deck_eng: { x: 1120, y: 1100, facing: Math.PI },
    e11_marine_n: { x: 1730, y: 330, facing: Math.PI, elevation: 1 },
    e11_marine_s: { x: 1730, y: 1165, facing: Math.PI, elevation: 1 },
    e11_crow_sniper: { x: 2740, y: 440, facing: Math.PI },
    e11_marine_valk: { x: 2740, y: 1045, facing: Math.PI },
    e11_admiral_tank: { x: 2710, y: 750, facing: Math.PI },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing, ...(p.elevation !== undefined ? { elevation: p.elevation } : {}) } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_m11_admiral_cipher') return { ...s, x: 1850, y: 330, elevation: 1 };
    if (s.id === 'sec_m11_torpedo_aether') return { ...s, x: 1850, y: 1165, elevation: 1 };
    return s;
  });

  const playerSpawns: MissionConfig['playerSpawns'] = [
    { characterId: 'viktor', x: 390, y: 750, facing: 0 },
    { characterId: 'alisa', x: 460, y: 580, facing: 0 },
    { characterId: 'roland', x: 460, y: 920, facing: 0 },
    { characterId: 'elena', x: 315, y: 620, facing: 0 },
    { characterId: 'martha', x: 315, y: 880, facing: 0 },
    { characterId: 'edelweiss', x: 545, y: 750, facing: 0 },
  ];

  const camps: MissionConfig['camps'] = [
    { id: 'c11_home', name: 'Абордажный плацдарм', x: 195, y: 750, radius: 72, owner: 'ardenna', isObjective: false },
    { id: 'c11_enemy', name: 'Адмиральский мостик', x: 3035, y: 750, radius: 78, owner: 'imperial', isObjective: true },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 18,
    parTurns: 7,
    roads,
    districts,
    tacticalArrows,
    playerSpawns,
    enemies,
    obstacles,
    secrets,
    camps,
  };
}
