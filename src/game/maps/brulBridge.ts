import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Chapter I — Brul River Viaduct & Provincial Town (`m1_brul_bridge`)
 * Dimensions: 2600 x 1800 px (208m x 144m).
 * Distinct provincial river-town geography: winding River Brul spanned by a wide
 * central Stone Viaduct (tank-capable) plus northern & southern footbridges,
 * western windmill village, chapel, market gardens, and eastern fortified hill outpost.
 */
export function buildBrulBridgeMission(base: MissionConfig): MissionConfig {
  const width = 2600;
  const height = 1800;

  const roads: MapRoadSpec[] = [
    {
      id: 'r_m1_highway',
      kind: 'boulevard',
      points: [
        { x: 60, y: 900 },
        { x: 2540, y: 900 },
      ],
      width: 240,
      hasSidewalks: true,
      label: 'Брюльский тракт',
    },
    {
      id: 'r_m1_west_embankment',
      kind: 'street',
      points: [
        { x: 960, y: 140 },
        { x: 960, y: 1660 },
      ],
      width: 150,
      hasSidewalks: true,
      label: 'Западная набережная',
    },
    {
      id: 'r_m1_east_embankment',
      kind: 'street',
      points: [
        { x: 1480, y: 140 },
        { x: 1480, y: 1660 },
      ],
      width: 150,
      hasSidewalks: true,
      label: 'Восточная набережная',
    },
    {
      id: 'r_m1_north_lane',
      kind: 'dirt_road',
      points: [
        { x: 260, y: 340 },
        { x: 2220, y: 340 },
      ],
      width: 120,
      label: 'Мельничная дорога',
    },
    {
      id: 'r_m1_south_lane',
      kind: 'dirt_road',
      points: [
        { x: 260, y: 1480 },
        { x: 2220, y: 1480 },
      ],
      width: 120,
      label: 'Южная тропа',
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_m1_west_sq', name: 'Площадь мельницы', x: 220, y: 740, w: 420, h: 320, kind: 'plaza' },
    { id: 'd_m1_gardens', name: 'Сады Брюля', x: 320, y: 1120, w: 460, h: 300, kind: 'park' },
    { id: 'd_m1_river', name: 'Река Брюль', x: 1220, y: 600, kind: 'water' },
    { id: 'd_m1_viaduct', name: 'Каменный виадук', x: 1220, y: 900, kind: 'landmark' },
    { id: 'd_m1_east_hill', name: 'Высота Аванпоста', x: 2260, y: 900, kind: 'high_place' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 420, y: 900 },
        { x: 1220, y: 900 },
        { x: 1860, y: 900 },
        { x: 2280, y: 900 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 520, y: 740 },
        { x: 960, y: 340 },
        { x: 1480, y: 340 },
        { x: 2040, y: 580 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 520, y: 1060 },
        { x: 960, y: 1480 },
        { x: 1480, y: 1480 },
        { x: 2040, y: 1220 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // River Brul (North, Mid-North, Mid-South, South) with 3 bridges!
    { id: 'o1_river_1', kind: 'water', x: 1135, y: 0, w: 170, h: 275, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Река Брюль' },
    { id: 'o1_bridge_n', kind: 'bridge', x: 1120, y: 275, w: 200, h: 135, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Северный мостик' },
    { id: 'o1_river_2', kind: 'water', x: 1135, y: 410, w: 170, h: 345, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o1_bridge', kind: 'bridge', x: 1115, y: 755, w: 210, h: 290, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Каменный виадук' },
    { id: 'o1_river_3', kind: 'water', x: 1135, y: 1045, w: 170, h: 365, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o1_bridge_s', kind: 'bridge', x: 1120, y: 1410, w: 200, h: 135, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Южная переправа' },
    { id: 'o1_river_4', kind: 'water', x: 1135, y: 1545, w: 170, h: 255, blocksMovement: true, blocksSight: false, grantsCover: false },

    // Elevated Western Overlook & Eastern Outpost Terrace (Level 1)
    { id: 'o1_west_hill', kind: 'plateau', x: 90, y: 120, w: 340, h: 330, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Холм мельника' },
    { id: 'o1_west_ramp', kind: 'ramp', x: 195, y: 450, w: 130, h: 115, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north' },
    { id: 'o1_west_crest_l2', kind: 'plateau', x: 110, y: 140, w: 185, h: 135, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 2 },
    { id: 'o1_west_ramp_l2', kind: 'ramp', x: 295, y: 155, w: 95, h: 110, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, rampFrom: 1, rampTo: 2, rampDir: 'west' },

    { id: 'o1_east_hill', kind: 'plateau', x: 1960, y: 295, w: 420, h: 350, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Высота Аванпоста' },
    { id: 'o1_east_ramp_s', kind: 'ramp', x: 2095, y: 645, w: 165, h: 115, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north', label: 'Въезд на высоту' },

    // West Bank Provincial Village Architecture (Windmill, Chapel, Cottages, Enterable Inn)
    { id: 'o1_windmill', kind: 'building', x: 540, y: 145, w: 115, h: 115, blocksMovement: true, blocksSight: true, grantsCover: true, archStyle: 'windmill', isLandmark: true, label: 'Старая мельница Брюля' },
    { id: 'o1_chapel', kind: 'building', x: 140, y: 1230, w: 165, h: 130, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chapel', isLandmark: true, facadeTint: 0xe6dac2, label: 'Часовня Святого Эдельвейса' },
    { id: 'o1_w_inn', kind: 'building', x: 675, y: 525, w: 165, h: 155, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 2, archStyle: 'townhouse', facadeTint: 0xe5d4b5, label: 'Постоялый двор у моста' },
    { id: 'o1_w_house1', kind: 'building', x: 465, y: 520, w: 155, h: 140, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chalet', facadeTint: 0xdccaa8, label: 'Дом пекаря' },
    { id: 'o1_w_house2', kind: 'building', x: 710, y: 1095, w: 155, h: 145, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xd9c5a2, label: 'Речная лавка' },
    { id: 'o1_w_barn', kind: 'building', x: 690, y: 1575, w: 175, h: 130, blocksMovement: true, blocksSight: true, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 130, maxHp: 130, label: 'Деревянный амбар' },
    { id: 'o1_w_cottage_n', kind: 'building', x: 745, y: 105, w: 145, h: 135, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chalet', facadeTint: 0xe4d7bd, label: 'Сторожка мельника' },

    // East Bank Riverside Quarter & Garrison Outpost
    { id: 'o1_e_customs', kind: 'building', x: 1610, y: 515, w: 165, h: 155, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 2, archStyle: 'townhouse', facadeTint: 0xded0b5, label: 'Восточная таможня' },
    { id: 'o1_e_post', kind: 'building', x: 1625, y: 1105, w: 155, h: 135, blocksMovement: true, blocksSight: true, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 140, maxHp: 140, label: 'Деревянный пост охраны' },
    { id: 'o1_e_house_n1', kind: 'building', x: 1620, y: 100, w: 195, h: 140, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xd6c4a4, label: 'Дом паромщика' },
    { id: 'o1_e_house_n2', kind: 'building', x: 1930, y: 120, w: 220, h: 140, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe5d6b9, label: 'Северный склад' },
    { id: 'o1_e_house_s1', kind: 'building', x: 1620, y: 1575, w: 210, h: 135, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xdac9aa, label: 'Рыбацкий дом' },
    { id: 'o1_e_bunker_n', kind: 'building', x: 2360, y: 130, w: 150, h: 145, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'bunker', label: 'Северный блокгауз' },
    { id: 'o1_e_bunker_s', kind: 'building', x: 2350, y: 1550, w: 155, h: 140, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'bunker', label: 'Южный блокгауз' },

    // Watchtowers (climbable 2nd floor!)
    { id: 'o1_tower_w', kind: 'tower', x: 420, y: 690, w: 76, h: 76, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'south', label: 'Вышка Брюля (2-й эт.)' },
    { id: 'o1_tower_e', kind: 'tower', x: 1805, y: 615, w: 76, h: 76, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'south', label: 'Дозорная башня (2-й эт.)' },

    // Sandbags, Explosive Barrels, Wooden Crates & Fences
    { id: 'o1_sb1', kind: 'sandbag', x: 905, y: 780, w: 28, h: 92, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o1_sb2', kind: 'sandbag', x: 905, y: 940, w: 28, h: 92, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o1_sb3', kind: 'sandbag', x: 1545, y: 830, w: 28, h: 130, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o1_sb4', kind: 'sandbag', x: 2075, y: 760, w: 28, h: 105, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o1_sb5', kind: 'sandbag', x: 2075, y: 960, w: 28, h: 105, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o1_barrel1', kind: 'barrel', x: 1520, y: 735, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Бочки с этеритом' },
    { id: 'o1_barrel2', kind: 'barrel', x: 1835, y: 920, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Топливные бочки' },
    { id: 'o1_crate1', kind: 'crate', x: 1420, y: 1070, w: 48, h: 42, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 55, maxHp: 55, label: 'Ящики снабжения' },
    { id: 'o1_fence1', kind: 'fence', x: 760, y: 1295, w: 24, h: 105, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 50, maxHp: 50, label: 'Деревянный заслон' },

    // Tall grass meadows
    { id: 'o1_grass1', kind: 'grass', x: 1580, y: 270, w: 230, h: 160, blocksMovement: false, blocksSight: false, grantsCover: true },
    { id: 'o1_grass2', kind: 'grass', x: 1620, y: 1320, w: 260, h: 160, blocksMovement: false, blocksSight: false, grantsCover: true },
  ];

  const enemyPos: Record<string, { x: number; y: number; facing: number }> = {
    e1_scout_1: { x: 1545, y: 400, facing: Math.PI },
    e1_shock_1: { x: 1625, y: 900, facing: Math.PI },
    e1_scout_2: { x: 1710, y: 1390, facing: Math.PI },
    e1_lancer_1: { x: 2145, y: 745, facing: Math.PI },
    e1_valkyria_1: { x: 2165, y: 1050, facing: Math.PI },
    e1_officer: { x: 2320, y: 900, facing: Math.PI },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_m1_mill_aether') return { ...s, x: 605, y: 95, elevation: 0 };
    if (s.id === 'sec_m1_river_intel') return { ...s, x: 1735, y: 1410, elevation: 0 };
    return s;
  });

  const playerSpawns: MissionConfig['playerSpawns'] = [
    { characterId: 'viktor', x: 350, y: 900, facing: 0 },
    { characterId: 'alisa', x: 430, y: 785, facing: 0 },
    { characterId: 'roland', x: 430, y: 1020, facing: 0 },
    { characterId: 'elena', x: 270, y: 815, facing: 0 },
    { characterId: 'martha', x: 270, y: 990, facing: 0 },
    { characterId: 'edelweiss', x: 520, y: 900, facing: 0 },
  ];

  const camps: MissionConfig['camps'] = [
    { id: 'c1_home', name: 'Штаб Брюля', x: 215, y: 900, radius: 66, owner: 'ardenna', isObjective: false },
    { id: 'c1_enemy', name: 'Аванпост Империи', x: 2375, y: 900, radius: 74, owner: 'imperial', isObjective: true },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 145,
    parTurns: 6,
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
