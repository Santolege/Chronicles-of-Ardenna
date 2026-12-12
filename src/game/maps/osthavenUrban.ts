import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Chapter VII — Battle of Osthaven (`m7_osthaven_urban`)
 * Dimensions: 3200 x 3600 px (256m x 288m).
 * Asymmetric coastal port & cathedral city — completely distinct layout from m2 Brul & m10 Eisengrad:
 * - East-West Port Canal & North-South Dock Basin crossed by 3 wide stone bridges
 * - Freight Railway spur running along the southern industrial docks
 * - 40 unique buildings (5 enterable 2-story corner houses), Gothic Cathedral at Cathedral Square,
 *   Harbor Cranes, Clock Tower, Merchant Terrace (Level 1), and narrow 84px harbor alleys
 */
export function buildOsthavenUrbanMission(base: MissionConfig): MissionConfig {
  const width = 3200;
  const height = 3600;

  const roads: MapRoadSpec[] = [
    {
      id: 'r_m7_grand_blvd',
      kind: 'boulevard',
      points: [
        { x: 160, y: 1800 },
        { x: 3040, y: 1800 },
      ],
      width: 270,
      hasSidewalks: true,
      label: 'Соборный бульвар',
    },
    {
      id: 'r_m7_north_quay',
      kind: 'street',
      points: [
        { x: 260, y: 780 },
        { x: 2940, y: 780 },
      ],
      width: 175,
      hasSidewalks: true,
      label: 'Портовая набережная',
    },
    {
      id: 'r_m7_south_rail',
      kind: 'rail_line',
      points: [
        { x: 0, y: 2960 },
        { x: 3200, y: 2960 },
      ],
      width: 120,
      label: 'Портовая железнодорожная ветка',
    },
    {
      id: 'r_m7_west_ave',
      kind: 'street',
      points: [
        { x: 640, y: 240 },
        { x: 640, y: 3340 },
      ],
      width: 170,
      hasSidewalks: true,
      label: 'Западный проспект',
    },
    {
      id: 'r_m7_mid_ave',
      kind: 'street',
      points: [
        { x: 1880, y: 240 },
        { x: 1880, y: 3340 },
      ],
      width: 175,
      hasSidewalks: true,
      label: 'Торговая улица',
    },
    {
      id: 'r_m7_cathedral_ave',
      kind: 'boulevard',
      points: [
        { x: 2680, y: 280 },
        { x: 2680, y: 3240 },
      ],
      width: 210,
      hasSidewalks: true,
      label: 'Проспект Собора',
    },
    {
      id: 'r_m7_alley_1',
      kind: 'alley',
      points: [
        { x: 1220, y: 1940 },
        { x: 1220, y: 2860 },
      ],
      width: 84,
      label: 'Матросский переулок',
    },
    {
      id: 'r_m7_alley_2',
      kind: 'alley',
      points: [
        { x: 2295, y: 880 },
        { x: 2295, y: 1650 },
      ],
      width: 84,
      label: 'Переулок часовщиков',
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_m7_cathedral', name: 'Соборный квартал', x: 2450, y: 1470, w: 640, h: 660, kind: 'plaza' },
    { id: 'd_m7_canal', name: 'Канал Остхавена', x: 1480, y: 1280, kind: 'water' },
    { id: 'd_m7_docks', name: 'Южные грузовые доки', x: 1580, y: 3150, kind: 'district' },
    { id: 'd_m7_park', name: 'Морской сквер', x: 1990, y: 2020, w: 540, h: 490, kind: 'park' },
    { id: 'd_m7_terrace', name: 'Верхняя торговая терраса', x: 1030, y: 450, kind: 'high_place' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 420, y: 1800 },
        { x: 1480, y: 1800 },
        { x: 2680, y: 1800 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 640, y: 1640 },
        { x: 640, y: 780 },
        { x: 1880, y: 780 },
        { x: 2680, y: 780 },
        { x: 2680, y: 1580 },
      ],
    },
    {
      color: 'ardenna',
      dashed: true,
      points: [
        { x: 640, y: 1960 },
        { x: 640, y: 2740 },
        { x: 1880, y: 2740 },
        { x: 2680, y: 2740 },
        { x: 2680, y: 2020 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // ── NORTH-SOUTH HARBOR CANAL (x: 1405 .. 1555) WITH 3 STONE BRIDGES ───
    { id: 'o7_canal_1', kind: 'water', x: 1405, y: 0, w: 150, h: 685, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Северный канал' },
    { id: 'o7_bridge_n', kind: 'bridge', x: 1392, y: 685, w: 176, h: 190, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Портовый мост' },
    { id: 'o7_canal_2', kind: 'water', x: 1405, y: 875, w: 150, h: 780, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Канал Остхавена' },
    { id: 'o7_bridge_c', kind: 'bridge', x: 1392, y: 1655, w: 176, h: 290, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Большой Соборный мост' },
    { id: 'o7_canal_3', kind: 'water', x: 1405, y: 1945, w: 150, h: 900, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o7_bridge_s', kind: 'bridge', x: 1392, y: 2845, w: 176, h: 235, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Железнодорожный мост' },
    { id: 'o7_canal_4', kind: 'water', x: 1405, y: 3080, w: 150, h: 520, blocksMovement: true, blocksSight: false, grantsCover: false },

    // ── ELEVATED NORTH-WEST MERCHANT TERRACE (Level 1) ────────────────────
    { id: 'o7_plat_nw', kind: 'plateau', x: 825, y: 175, w: 465, h: 440, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Торговая терраса' },
    { id: 'o7_ramp_nw_s', kind: 'ramp', x: 960, y: 615, w: 155, h: 90, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north' },

    // ── LANDMARKS ─────────────────────────────────────────────────────────
    { id: 'o7_cathedral', kind: 'building', x: 2865, y: 1120, w: 260, h: 420, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'cathedral', isLandmark: true, label: 'Кафедральный собор Остхавена' },
    { id: 'o7_clock_tower', kind: 'building', x: 2495, y: 1120, w: 105, h: 105, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'clock_tower', isLandmark: true, label: 'Портовая часовая башня' },
    { id: 'o7_fountain', kind: 'building', x: 2635, y: 1755, w: 90, h: 90, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'fountain', isLandmark: true, label: 'Фонтан Мореплавателей' },
    { id: 'o7_crane_1', kind: 'building', x: 1040, y: 3220, w: 120, h: 120, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'crane', isLandmark: true, label: 'Портовый кран №1' },
    { id: 'o7_crane_2', kind: 'building', x: 2220, y: 3220, w: 120, h: 120, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'crane', isLandmark: true, label: 'Портовый кран №2' },

    // ── WEST QUARTERS (x: 80 .. 525, 10 buildings) ────────────────────────
    { id: 'o7_w1', kind: 'building', x: 95, y: 160, w: 410, h: 220, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe3d6be, label: 'Морской лицей' },
    { id: 'o7_w2', kind: 'building', x: 95, y: 440, w: 410, h: 215, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xd9cbb2 },
    { id: 'o7_w3', kind: 'building', x: 95, y: 920, w: 410, h: 295, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe8dec9, label: 'Контора судовладельцев' },
    { id: 'o7_w4', kind: 'building', x: 95, y: 1275, w: 410, h: 320, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'east', floors: 2, stories: 3, archStyle: 'townhouse', facadeTint: 0xdccbb0, label: 'Дом капитанов' },
    { id: 'o7_w5', kind: 'building', x: 95, y: 2010, w: 410, h: 290, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe2d4ba },
    { id: 'o7_w6', kind: 'building', x: 95, y: 2360, w: 410, h: 290, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Канатная фабрика' },
    { id: 'o7_w7', kind: 'building', x: 95, y: 3110, w: 410, h: 280, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Западный пакгауз' },

    // ── WEST-CENTER QUARTERS (x: 765 .. 1350, 9 buildings + narrow alley) ─
    { id: 'o7_wc1', kind: 'building', x: 765, y: 920, w: 265, h: 310, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe5d8c2 },
    { id: 'o7_wc2', kind: 'building', x: 1075, y: 920, w: 270, h: 310, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xd6c7ae },
    { id: 'o7_wc3', kind: 'building', x: 765, y: 1295, w: 265, h: 310, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe9e0cd },
    { id: 'o7_wc4', kind: 'building', x: 1075, y: 1295, w: 270, h: 310, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 3, archStyle: 'townhouse', facadeTint: 0xdfd0b7, label: 'Гостиница «У моста»' },
    { id: 'o7_wc5', kind: 'building', x: 765, y: 1995, w: 395, h: 365, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe3d5bc, label: 'Биржа специй' },
    { id: 'o7_wc6', kind: 'building', x: 1275, y: 1995, w: 95, h: 365, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade', label: 'Разрушенный ряд' },
    { id: 'o7_wc7', kind: 'building', x: 765, y: 2425, w: 395, h: 375, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xd8cab0 },
    { id: 'o7_wc8', kind: 'building', x: 1275, y: 2425, w: 95, h: 375, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe6dac4 },
    { id: 'o7_wc9', kind: 'building', x: 765, y: 3120, w: 230, h: 310, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Док-склад №2' },

    // ── EAST-CENTER QUARTERS (x: 1610 .. 2540, 12 buildings + narrow alley)
    { id: 'o7_ec1', kind: 'building', x: 1610, y: 150, w: 170, h: 480, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe4d7bf },
    { id: 'o7_ec2', kind: 'building', x: 2010, y: 150, w: 505, h: 225, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xdacbb2, label: 'Адмиралтейский квартал' },
    { id: 'o7_ec3', kind: 'building', x: 2010, y: 425, w: 505, h: 220, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe8dfd0 },
    { id: 'o7_ec4', kind: 'building', x: 1610, y: 920, w: 165, h: 315, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xddd0b8 },
    { id: 'o7_ec5', kind: 'building', x: 1610, y: 1295, w: 165, h: 315, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'east', floors: 2, stories: 3, archStyle: 'townhouse', facadeTint: 0xe6d9c2, label: 'Угловой дом канала' },
    { id: 'o7_ec6', kind: 'building', x: 2015, y: 920, w: 225, h: 315, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xd9cbb1 },
    { id: 'o7_ec7', kind: 'building', x: 2350, y: 920, w: 125, h: 315, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe4d7c1 },
    { id: 'o7_ec8', kind: 'building', x: 2015, y: 1295, w: 225, h: 315, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 3, archStyle: 'townhouse', facadeTint: 0xe9e1cf, label: 'Аптека у Собора' },
    { id: 'o7_ec9', kind: 'building', x: 2350, y: 1295, w: 125, h: 315, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade' },
    { id: 'o7_ec10', kind: 'building', x: 1610, y: 1995, w: 165, h: 410, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe0d2b8 },
    { id: 'o7_ec11', kind: 'building', x: 1610, y: 2475, w: 165, h: 340, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse' },
    { id: 'o7_ec12', kind: 'building', x: 2015, y: 2560, w: 505, h: 240, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xdcd0b7, label: 'Южный пассаж' },
    { id: 'o7_ec13', kind: 'building', x: 1625, y: 3120, w: 520, h: 310, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Главный портовый ангар' },

    // ── EAST CATHEDRAL PERIMETER (x: 2825 .. 3130, 5 buildings) ───────────
    { id: 'o7_e1', kind: 'building', x: 2835, y: 150, w: 285, h: 500, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe6dac4, label: 'Семинария Остхавена' },
    { id: 'o7_e2', kind: 'building', x: 2835, y: 2150, w: 285, h: 325, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'west', floors: 2, stories: 3, archStyle: 'townhouse', facadeTint: 0xdccdb3, label: 'Архив епархии' },
    { id: 'o7_e3', kind: 'building', x: 2835, y: 2535, w: 285, h: 270, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe4d7bf },
    { id: 'o7_e4', kind: 'building', x: 2450, y: 3120, w: 660, h: 310, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Таможенные склады Востока' },

    // Freight train car on southern rail spur
    { id: 'o7_train_1', kind: 'building', x: 1980, y: 2928, w: 270, h: 64, blocksMovement: true, blocksSight: true, grantsCover: true, archStyle: 'train_car', label: 'Портовый эшелон' },

    // Towers, Sandbags, Explosive Barrels, Park Grass
    { id: 'o7_tower_w', kind: 'tower', x: 1270, y: 1625, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Башня моста (2-й эт.)' },
    { id: 'o7_tower_e', kind: 'tower', x: 2515, y: 1965, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Соборная вышка (2-й эт.)' },
    { id: 'o7_sb1', kind: 'sandbag', x: 1175, y: 1735, w: 28, h: 125, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o7_sb2', kind: 'sandbag', x: 1755, y: 1735, w: 28, h: 125, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o7_sb3', kind: 'sandbag', x: 2430, y: 1735, w: 28, h: 130, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o7_barrel1', kind: 'barrel', x: 1665, y: 1715, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Бочки с этеритом' },
    { id: 'o7_barrel2', kind: 'barrel', x: 2335, y: 1865, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Горючее гарнизона' },
    { id: 'o7_grass_park', kind: 'grass', x: 2040, y: 2070, w: 430, h: 380, blocksMovement: false, blocksSight: false, grantsCover: true, label: 'Морской сквер' },
  ];

  const enemyPos: Record<string, { x: number; y: number; facing: number }> = {
    e7u_shock_n: { x: 1880, y: 780, facing: Math.PI },
    e7u_shock_s: { x: 1880, y: 2420, facing: Math.PI },
    e7u_sniper: { x: 2680, y: 1180, facing: Math.PI },
    e7u_tank: { x: 2140, y: 1800, facing: Math.PI },
    e7u_lancer: { x: 1880, y: 1690, facing: Math.PI },
    e7u_valkyria: { x: 2540, y: 1620, facing: Math.PI },
    e7u_commander: { x: 2790, y: 1800, facing: Math.PI },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_m7_cathedral_archive') return { ...s, x: 1055, y: 385, elevation: 1 };
    if (s.id === 'sec_m7_courtyard_aether') return { ...s, x: 2255, y: 2255, elevation: 0 };
    return s;
  });

  const playerSpawns: MissionConfig['playerSpawns'] = [
    { characterId: 'viktor', x: 435, y: 1800, facing: 0 },
    { characterId: 'alisa', x: 515, y: 1710, facing: 0 },
    { characterId: 'roland', x: 515, y: 1890, facing: 0 },
    { characterId: 'elena', x: 350, y: 1720, facing: 0 },
    { characterId: 'martha', x: 355, y: 1880, facing: 0 },
    { characterId: 'edelweiss', x: 640, y: 1800, facing: 0 },
  ];

  const camps: MissionConfig['camps'] = [
    { id: 'c7u_home', name: 'Западный бульвар', x: 215, y: 1800, radius: 72, owner: 'ardenna', isObjective: false },
    { id: 'c7u_enemy', name: 'Соборная площадь', x: 2940, y: 1800, radius: 78, owner: 'imperial', isObjective: true },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 32,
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
