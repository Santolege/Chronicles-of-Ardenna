import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Chapter III — Vallen Foundry & Industrial Railway Yard (`m3_vallen_foundry`)
 * Dimensions: 3400 x 2200 px (272m x 176m).
 * Directly inspired by Reference #1 (Industrial Railway & Cargo Storage):
 * - Three parallel railway corridors running off-map (North Mainline, Central Cargo Line, South Siding)
 * - Freight train cars, gantry cranes, brick foundry halls (2 enterable), blast furnaces, cargo warehouses
 * - West & East elevated "HighPlace" loading terraces with dual stone ramps
 */
export function buildVallenFoundryMission(base: MissionConfig): MissionConfig {
  const width = 3400;
  const height = 2200;

  const roads: MapRoadSpec[] = [
    // Three parallel railway corridors extending all the way past map borders
    {
      id: 'r_m3_rail_north',
      kind: 'rail_line',
      points: [
        { x: 0, y: 310 },
        { x: 3400, y: 310 },
      ],
      width: 115,
      label: 'Северная ж/д ветка',
    },
    {
      id: 'r_m3_rail_mid',
      kind: 'rail_line',
      points: [
        { x: 0, y: 1090 },
        { x: 3400, y: 1090 },
      ],
      width: 120,
      label: 'Грузовая магистраль',
    },
    {
      id: 'r_m3_rail_south',
      kind: 'rail_line',
      points: [
        { x: 0, y: 1840 },
        { x: 3400, y: 1840 },
      ],
      width: 115,
      label: 'Южная заводская ветка',
    },
    // Transverse concrete haulage roads for tanks & infantry
    {
      id: 'r_m3_haul_w',
      kind: 'street',
      points: [
        { x: 960, y: 160 },
        { x: 960, y: 2040 },
      ],
      width: 175,
      label: 'Западный проезд',
    },
    {
      id: 'r_m3_haul_mid',
      kind: 'boulevard',
      points: [
        { x: 1720, y: 160 },
        { x: 1720, y: 2040 },
      ],
      width: 210,
      label: 'Центральный переезд',
    },
    {
      id: 'r_m3_haul_e',
      kind: 'street',
      points: [
        { x: 2540, y: 160 },
        { x: 2540, y: 2040 },
      ],
      width: 185,
      label: 'Деповской проезд',
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_m3_cargo', name: 'Грузовой двор', x: 1260, y: 450, w: 940, h: 520, kind: 'plaza' },
    { id: 'd_m3_depot', name: 'Депо Литейной', x: 2740, y: 810, w: 540, h: 560, kind: 'plaza' },
    { id: 'd_m3_hp_w', name: 'Верхняя эстакада (Зап.)', x: 420, y: 1100, kind: 'high_place' },
    { id: 'd_m3_hp_e', name: 'Верхняя эстакада (Вост.)', x: 2880, y: 1570, kind: 'high_place' },
    { id: 'd_m3_rail', name: 'Сортировочный узел', x: 1720, y: 310, kind: 'railway' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 460, y: 1640 },
        { x: 960, y: 1640 },
        { x: 1720, y: 1320 },
        { x: 2540, y: 1090 },
        { x: 2980, y: 1090 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 520, y: 1520 },
        { x: 960, y: 740 },
        { x: 1720, y: 740 },
        { x: 2540, y: 740 },
        { x: 2940, y: 980 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // Elevated HighPlace loading terraces (Ref #1 left & right!)
    { id: 'o3_hp_west', kind: 'plateau', x: 120, y: 690, w: 520, h: 520, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Западная погрузочная терраса' },
    { id: 'o3_ramp_wn', kind: 'ramp', x: 300, y: 550, w: 160, h: 140, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'south' },
    { id: 'o3_ramp_ws', kind: 'ramp', x: 300, y: 1210, w: 160, h: 140, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north' },
    { id: 'o3_hp_west_l2', kind: 'plateau', x: 150, y: 720, w: 230, h: 200, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 2 },
    { id: 'o3_ramp_w_l2', kind: 'ramp', x: 380, y: 750, w: 110, h: 135, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, rampFrom: 1, rampTo: 2, rampDir: 'west' },

    { id: 'o3_hp_east', kind: 'plateau', x: 2700, y: 1380, w: 560, h: 370, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Восточная эстакада' },
    { id: 'o3_ramp_en', kind: 'ramp', x: 2900, y: 1245, w: 165, h: 135, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'south' },
    { id: 'o3_ramp_ew', kind: 'ramp', x: 2560, y: 1485, w: 140, h: 155, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'east' },

    // Massive Industrial Foundry Halls, Warehouses, Blast Furnaces & Gantry Cranes
    { id: 'o3_foundry_nw', kind: 'building', x: 1090, y: 430, w: 460, h: 200, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'factory_hall', label: 'Прокатный цех №1' },
    { id: 'o3_foundry_ne', kind: 'building', x: 1870, y: 430, w: 510, h: 200, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 3, archStyle: 'factory_hall', label: 'Главный литейный цех' },
    { id: 'o3_warehouse_nw', kind: 'building', x: 140, y: 80, w: 420, h: 150, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Склад угля' },
    { id: 'o3_warehouse_nm', kind: 'building', x: 1120, y: 80, w: 450, h: 150, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Сортировочный пакгауз' },
    { id: 'o3_warehouse_ne', kind: 'building', x: 1920, y: 80, w: 480, h: 150, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Склад брони' },
    { id: 'o3_depot_hall', kind: 'building', x: 2740, y: 430, w: 520, h: 240, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'factory_hall', isLandmark: true, label: 'Локомотивное депо' },

    // Blast Furnaces (tall iconic chimneys!)
    { id: 'o3_furnace_1', kind: 'building', x: 1220, y: 1240, w: 145, h: 145, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'blast_furnace', isLandmark: true, label: 'Доменная печь №1' },
    { id: 'o3_furnace_2', kind: 'building', x: 1940, y: 1240, w: 145, h: 145, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'blast_furnace', isLandmark: true, label: 'Доменная печь №2' },
    { id: 'o3_foundry_mid_s', kind: 'building', x: 1090, y: 1460, w: 450, h: 220, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'north', floors: 2, stories: 2, archStyle: 'factory_hall', label: 'Сборочный ангар' },
    { id: 'o3_foundry_se', kind: 'building', x: 1875, y: 1475, w: 470, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'warehouse', label: 'Коксовый цех' },
    { id: 'o3_ruin_yard', kind: 'building', x: 2170, y: 1230, w: 165, h: 150, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade', label: 'Разбитая котельная' },
    { id: 'o3_south_store_w', kind: 'building', x: 1090, y: 1940, w: 440, h: 165, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Южный склад сырья' },
    { id: 'o3_south_store_e', kind: 'building', x: 1910, y: 1940, w: 470, h: 165, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Инструментальный склад' },

    // Freight Train Cars resting along the railway lines!
    { id: 'o3_train_n1', kind: 'building', x: 630, y: 278, w: 220, h: 64, blocksMovement: true, blocksSight: true, grantsCover: true, archStyle: 'train_car', label: 'Броневагон №1' },
    { id: 'o3_train_m1', kind: 'building', x: 1120, y: 1058, w: 230, h: 64, blocksMovement: true, blocksSight: true, grantsCover: true, archStyle: 'train_car', label: 'Товарный состав' },
    { id: 'o3_train_m2', kind: 'building', x: 1960, y: 1058, w: 230, h: 64, blocksMovement: true, blocksSight: true, grantsCover: true, archStyle: 'train_car', label: 'Платформа с рудой' },
    { id: 'o3_train_s1', kind: 'building', x: 1260, y: 1808, w: 230, h: 64, blocksMovement: true, blocksSight: true, grantsCover: true, archStyle: 'train_car', label: 'Цистерна с этеритом' },

    // Industrial Gantry Cranes
    { id: 'o3_crane_w', kind: 'building', x: 750, y: 740, w: 115, h: 115, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'crane', isLandmark: true, label: 'Козловой кран (Зап.)' },
    { id: 'o3_crane_e', kind: 'building', x: 2310, y: 760, w: 115, h: 115, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'crane', isLandmark: true, label: 'Козловой кран (Вост.)' },

    // Climbable Signal & Catwalk Towers
    { id: 'o3_catwalk_w', kind: 'tower', x: 730, y: 1360, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'south', label: 'Погрузочная вышка (2-й эт.)' },
    { id: 'o3_catwalk_e', kind: 'tower', x: 2430, y: 1230, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Сигнальная вышка (2-й эт.)' },

    // Tactical Sandbags, Explosive Barrels, Wooden Crates
    { id: 'o3_sb1', kind: 'sandbag', x: 1090, y: 840, w: 28, h: 115, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o3_sb2', kind: 'sandbag', x: 1630, y: 860, w: 110, h: 28, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o3_sb3', kind: 'sandbag', x: 2395, y: 970, w: 28, h: 115, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o3_sb4', kind: 'sandbag', x: 2770, y: 940, w: 28, h: 115, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o3_barrel1', kind: 'barrel', x: 1555, y: 745, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Бочки с мазутом' },
    { id: 'o3_barrel2', kind: 'barrel', x: 1840, y: 1265, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Баллоны этерита' },
    { id: 'o3_barrel3', kind: 'barrel', x: 2630, y: 1020, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Топливо депо' },
    { id: 'o3_crate1', kind: 'crate', x: 1380, y: 810, w: 52, h: 44, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 55, maxHp: 55, label: 'Ящики деталей' },
    { id: 'o3_crate2', kind: 'crate', x: 2210, y: 1410, w: 52, h: 44, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 55, maxHp: 55, label: 'Ящики кокса' },
    { id: 'o3_chasm_se', kind: 'chasm', x: 2740, y: 1920, w: 580, h: 220, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Шлаковый карьер' },
  ];

  const enemyPos: Record<string, { x: number; y: number; facing: number }> = {
    e3f_shock_1: { x: 1470, y: 890, facing: Math.PI },
    e3f_sniper_1: { x: 2080, y: 760, facing: Math.PI },
    e3f_armored_car: { x: 1720, y: 970, facing: Math.PI },
    e3f_lancer_1: { x: 1720, y: 1470, facing: Math.PI },
    e3f_valkyria_1: { x: 2540, y: 830, facing: Math.PI },
    e3f_scout_1: { x: 2940, y: 1550, facing: Math.PI },
    e3f_commander: { x: 2970, y: 1085, facing: Math.PI },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_m3_catwalk_proto') return { ...s, x: 350, y: 950, elevation: 1 };
    if (s.id === 'sec_m3_coke_aether') return { ...s, x: 2540, y: 1980, elevation: 0 };
    return s;
  });

  const playerSpawns: MissionConfig['playerSpawns'] = [
    { characterId: 'viktor', x: 360, y: 1620, facing: 0 },
    { characterId: 'alisa', x: 470, y: 1520, facing: 0 },
    { characterId: 'roland', x: 470, y: 1710, facing: 0 },
    { characterId: 'elena', x: 270, y: 1545, facing: 0 },
    { characterId: 'martha', x: 270, y: 1695, facing: 0 },
    { characterId: 'edelweiss', x: 560, y: 1620, facing: 0 },
  ];

  const camps: MissionConfig['camps'] = [
    { id: 'c2_home', name: 'Южный плацдарм', x: 225, y: 1620, radius: 68, owner: 'ardenna', isObjective: false },
    { id: 'c2_enemy', name: 'Депо Литейной', x: 3060, y: 1090, radius: 78, owner: 'imperial', isObjective: true },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 240,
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
