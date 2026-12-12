import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Chapter V — Verden Night Raid: Rain-Slick Gothic Canal Town & Railway Depot (`m5_verden_night`)
 * Dimensions: 2800 x 3000 px (224m x 240m).
 * Distinctive night urban atmosphere:
 * - East-West Gothic Canal spanned by 3 stone bridges (Central Boulevard Bridge + West & East footbridges)
 * - Northern Aetherite Railway Spur with armored train cars guarding the Dispatch Depot
 * - 26 gothic 2-4 story houses (3 enterable), lit warm windows, Clock Tower, Fountain Square, tight alleys
 */
export function buildVerdenNightMission(base: MissionConfig): MissionConfig {
  const width = 2800;
  const height = 3000;

  const roads: MapRoadSpec[] = [
    {
      id: 'r_m5_main_ave',
      kind: 'boulevard',
      points: [
        { x: 1400, y: 310 },
        { x: 1400, y: 2920 },
      ],
      width: 270,
      hasSidewalks: true,
      label: 'Фонарный проспект',
    },
    {
      id: 'r_m5_west_st',
      kind: 'street',
      points: [
        { x: 650, y: 420 },
        { x: 650, y: 2660 },
      ],
      width: 165,
      hasSidewalks: true,
      label: 'Канальная улица',
    },
    {
      id: 'r_m5_east_st',
      kind: 'street',
      points: [
        { x: 2150, y: 420 },
        { x: 2150, y: 2660 },
      ],
      width: 165,
      hasSidewalks: true,
      label: 'Вокзальный переулок',
    },
    {
      id: 'r_m5_rail_spur',
      kind: 'rail_line',
      points: [
        { x: 0, y: 740 },
        { x: 2800, y: 740 },
      ],
      width: 120,
      label: 'Этеритовая ветка',
    },
    {
      id: 'r_m5_cross_s',
      kind: 'street',
      points: [
        { x: 160, y: 2180 },
        { x: 2640, y: 2180 },
      ],
      width: 150,
      hasSidewalks: true,
      label: 'Старый тракт',
    },
    {
      id: 'r_m5_alley_w',
      kind: 'alley',
      points: [
        { x: 1015, y: 1580 },
        { x: 1015, y: 2160 },
      ],
      width: 86,
      label: 'Тенистый переулок',
    },
    {
      id: 'r_m5_alley_e',
      kind: 'alley',
      points: [
        { x: 1785, y: 1580 },
        { x: 1785, y: 2160 },
      ],
      width: 86,
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_m5_depot', name: 'Диспетчерская Вердена', x: 960, y: 240, w: 880, h: 420, kind: 'plaza' },
    { id: 'd_m5_fountain', name: 'Фонтанная площадь', x: 1050, y: 1690, w: 700, h: 370, kind: 'plaza' },
    { id: 'd_m5_canal', name: 'Канал Вердена', x: 1400, y: 1410, kind: 'water' },
    { id: 'd_m5_garden', name: 'Ночной сквер', x: 2290, y: 1640, w: 390, h: 460, kind: 'park' },
    { id: 'd_m5_terrace', name: 'Верхняя набережная', x: 300, y: 1860, kind: 'high_place' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 1400, y: 2680 },
        { x: 1400, y: 1860 },
        { x: 1400, y: 1410 },
        { x: 1400, y: 520 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 1120, y: 2620 },
        { x: 650, y: 2180 },
        { x: 650, y: 1410 },
        { x: 650, y: 560 },
        { x: 1180, y: 460 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // East-West Gothic Canal with 3 stone bridges
    { id: 'o5_canal_1', kind: 'water', x: 0, y: 1335, w: 560, h: 150, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Канал Вердена' },
    { id: 'o5_bridge_w', kind: 'bridge', x: 560, y: 1320, w: 185, h: 180, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Западный мост' },
    { id: 'o5_canal_2', kind: 'water', x: 745, y: 1335, w: 510, h: 150, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o5_bridge_c', kind: 'bridge', x: 1255, y: 1320, w: 290, h: 180, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Главный мост Вердена' },
    { id: 'o5_canal_3', kind: 'water', x: 1545, y: 1335, w: 510, h: 150, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o5_bridge_e', kind: 'bridge', x: 2055, y: 1320, w: 185, h: 180, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Вокзальный мост' },
    { id: 'o5_canal_4', kind: 'water', x: 2240, y: 1335, w: 560, h: 150, blocksMovement: true, blocksSight: false, grantsCover: false },

    // Elevated West Embankment Terrace (Level 1)
    { id: 'o5_terrace_w', kind: 'plateau', x: 130, y: 1620, w: 390, h: 480, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Верхняя набережная' },
    { id: 'o5_ramp_wn', kind: 'ramp', x: 245, y: 1505, w: 150, h: 115, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'south' },
    { id: 'o5_ramp_ws', kind: 'ramp', x: 245, y: 2100, w: 150, h: 115, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north' },

    // Northern Railway Dispatch Depot & Gothic Quarter (y: 65 .. 660)
    { id: 'o5_depot_hq', kind: 'building', x: 1130, y: 65, w: 540, h: 175, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'city_hall', isLandmark: true, label: 'Станция Верден-Север' },
    { id: 'o5_clock_tower', kind: 'building', x: 1890, y: 260, w: 110, h: 110, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'clock_tower', isLandmark: true, label: 'Ночная башня с часами' },
    { id: 'o5_fountain', kind: 'building', x: 1355, y: 1830, w: 90, h: 90, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'fountain', isLandmark: true, label: 'Старый фонтан' },

    { id: 'o5_n_w1', kind: 'building', x: 130, y: 120, w: 390, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', label: 'Товарный пакгауз' },
    { id: 'o5_n_w2', kind: 'building', x: 130, y: 390, w: 390, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'warehouse', label: 'Этеритовое хранилище' },
    { id: 'o5_n_e1', kind: 'building', x: 2280, y: 120, w: 390, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', label: 'Офицерский клуб' },
    { id: 'o5_n_e2', kind: 'building', x: 2280, y: 390, w: 390, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'warehouse', label: 'Телеграфный узел' },

    // Armored Train Cars on Railway Spur (y = 740)
    { id: 'o5_train_w', kind: 'building', x: 840, y: 708, w: 260, h: 64, blocksMovement: true, blocksSight: true, grantsCover: true, archStyle: 'train_car', label: 'Бронепоезд Кроноса (Зап.)' },
    { id: 'o5_train_e', kind: 'building', x: 1700, y: 708, w: 260, h: 64, blocksMovement: true, blocksSight: true, grantsCover: true, archStyle: 'train_car', label: 'Бронепоезд Кроноса (Вост.)' },

    // North-of-Canal Gothic Blocks (y: 850 .. 1275)
    { id: 'o5_nc_w1', kind: 'building', x: 140, y: 880, w: 380, h: 350, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', label: 'Старая медоварня' },
    { id: 'o5_nc_mw', kind: 'building', x: 785, y: 880, w: 410, h: 340, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'east', floors: 2, stories: 3, archStyle: 'townhouse', label: 'Доходный дом у канала' },
    { id: 'o5_nc_me', kind: 'building', x: 1605, y: 880, w: 410, h: 340, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'west', floors: 2, stories: 3, archStyle: 'townhouse', label: 'Готическая гостиница' },
    { id: 'o5_nc_e1', kind: 'building', x: 2280, y: 880, w: 390, h: 350, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', label: 'Склады набережной' },

    // South-of-Canal Old Town Blocks & Tight Alleys (y: 1580 .. 2090)
    { id: 'o5_sc_mw1', kind: 'building', x: 785, y: 1585, w: 180, h: 485, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', label: 'Переплётная мастерская' },
    { id: 'o5_sc_mw2', kind: 'building', x: 1065, y: 1585, w: 170, h: 175, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade', label: 'Разбитая лавка' },
    { id: 'o5_sc_me1', kind: 'building', x: 1565, y: 1585, w: 170, h: 175, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', label: 'Аптека Вердена' },
    { id: 'o5_sc_me2', kind: 'building', x: 1835, y: 1585, w: 180, h: 485, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'east', floors: 2, stories: 3, archStyle: 'townhouse', label: 'Ночной пансион' },

    // Southern Insertion Quarter (y: 2310 .. 2880)
    { id: 'o5_s_w1', kind: 'building', x: 140, y: 2320, w: 390, h: 440, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', label: 'Южные верфи' },
    { id: 'o5_s_mw', kind: 'building', x: 785, y: 2320, w: 430, h: 250, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', label: 'Каменный квартал' },
    { id: 'o5_s_me', kind: 'building', x: 1585, y: 2320, w: 430, h: 250, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', label: 'Ремесленный двор' },
    { id: 'o5_s_e1', kind: 'building', x: 2280, y: 2320, w: 390, h: 440, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'townhouse', roofStyle: 'gabled', label: 'Жилые дома юга' },

    // Climbable Signal Towers, Barricades, Explosive Barrels, Park Grass
    { id: 'o5_tower_w', kind: 'tower', x: 1120, y: 2100, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'east', label: 'Фонарная вышка (2-й эт.)' },
    { id: 'o5_tower_e', kind: 'tower', x: 1620, y: 545, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Станционная башня (2-й эт.)' },
    { id: 'o5_sb1', kind: 'sandbag', x: 1290, y: 1615, w: 125, h: 28, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o5_sb2', kind: 'sandbag', x: 1385, y: 1165, w: 125, h: 28, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o5_sb3', kind: 'sandbag', x: 1290, y: 585, w: 220, h: 28, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o5_barrel1', kind: 'barrel', x: 1475, y: 1555, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Бочки с керосином' },
    { id: 'o5_barrel2', kind: 'barrel', x: 1320, y: 825, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Цистерна этерита' },
    { id: 'o5_grass_park', kind: 'grass', x: 2320, y: 1700, w: 320, h: 330, blocksMovement: false, blocksSight: false, grantsCover: true, label: 'Тенистый сквер' },
  ];

  const enemyPos: Record<string, { x: number; y: number; facing: number }> = {
    e5v_scout_1: { x: 650, y: 1570, facing: Math.PI * 0.5 },
    e5v_shock_1: { x: 1365, y: 1550, facing: Math.PI * 0.5 },
    e5v_sniper_1: { x: 2150, y: 1160, facing: Math.PI * 0.5 },
    e5v_car: { x: 1400, y: 1030, facing: Math.PI * 0.5 },
    e5v_lancer_1: { x: 1140, y: 540, facing: Math.PI * 0.5 },
    e5v_boss_officer: { x: 1400, y: 475, facing: Math.PI * 0.5 },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_m5_signal_dossier') return { ...s, x: 315, y: 1850, elevation: 1 };
    if (s.id === 'sec_m5_depot_relic') return { ...s, x: 2480, y: 1850, elevation: 0 };
    return s;
  });

  const playerSpawns: MissionConfig['playerSpawns'] = [
    { characterId: 'viktor', x: 1300, y: 2710, facing: -Math.PI * 0.5 },
    { characterId: 'alisa', x: 1170, y: 2660, facing: -Math.PI * 0.5 },
    { characterId: 'roland', x: 1620, y: 2660, facing: -Math.PI * 0.5 },
    { characterId: 'elena', x: 1210, y: 2800, facing: -Math.PI * 0.5 },
    { characterId: 'martha', x: 1580, y: 2800, facing: -Math.PI * 0.5 },
    { characterId: 'edelweiss', x: 1405, y: 2680, facing: -Math.PI * 0.5 },
  ];

  const camps: MissionConfig['camps'] = [
    { id: 'c3_home', name: 'Точка высадки', x: 1400, y: 2860, radius: 70, owner: 'ardenna', isObjective: false },
    { id: 'c3_enemy', name: 'Диспетчерская Вердена', x: 1400, y: 390, radius: 78, owner: 'imperial', isObjective: true },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 210,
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
