import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Chapter VI — Alpine Snow Pass (`m6_alpine_snow`)
 * Dimensions: 3600 x 2900 px (288m x 232m).
 * High-altitude Alpine mountain warfare:
 * - Sweeping switchback mountain highway crossing two dramatic snow chasms via wide stone viaducts
 * - Frozen Alpine River along the eastern valley floor
 * - Elevated South-West Chalet Village (Level 1), North Sniper Ridge (Level 1 -> Level 2),
 *   and East Fortress Outpost Terrace (Level 1)
 * - 22 Alpine chalets, guardhouses, watchtowers, and snow-draped bunkers
 */
export function buildAlpineSnowMission(base: MissionConfig): MissionConfig {
  const width = 3600;
  const height = 2900;

  const roads: MapRoadSpec[] = [
    {
      id: 'r_m6_pass_highway',
      kind: 'boulevard',
      points: [
        { x: 180, y: 1450 },
        { x: 1080, y: 1450 },
        { x: 1620, y: 1450 },
        { x: 2560, y: 1450 },
        { x: 3320, y: 1450 },
      ],
      width: 245,
      label: 'Альпийский тракт',
    },
    {
      id: 'r_m6_north_switchback',
      kind: 'dirt_road',
      points: [
        { x: 540, y: 1450 },
        { x: 540, y: 690 },
        { x: 1480, y: 690 },
        { x: 2320, y: 690 },
        { x: 3060, y: 690 },
        { x: 3060, y: 1450 },
      ],
      width: 175,
      label: 'Северный серпантин',
    },
    {
      id: 'r_m6_south_village',
      kind: 'dirt_road',
      points: [
        { x: 680, y: 1450 },
        { x: 680, y: 2220 },
        { x: 1840, y: 2220 },
        { x: 2940, y: 2220 },
        { x: 2940, y: 1450 },
      ],
      width: 175,
      label: 'Дорога к шале',
    },
    {
      id: 'r_m6_center_link',
      kind: 'street',
      points: [
        { x: 1840, y: 690 },
        { x: 1840, y: 2220 },
      ],
      width: 165,
      label: 'Перевальный проезд',
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_m6_ridge', name: 'Гребень Эдельвейса (Выс. 2)', x: 1580, y: 310, kind: 'high_place' },
    { id: 'd_m6_chalets', name: 'Деревня горных шале', x: 1180, y: 2180, w: 620, h: 360, kind: 'plaza' },
    { id: 'd_m6_gorge_w', name: 'Западное ущелье', x: 1080, y: 1080, kind: 'water' },
    { id: 'd_m6_gorge_e', name: 'Ледяной разлом', x: 2560, y: 1840, kind: 'water' },
    { id: 'd_m6_pine_s', name: 'Хвойная роща', x: 1960, y: 2360, w: 460, h: 320, kind: 'park' },
    { id: 'd_m6_outpost', name: 'Блокпост перевала', x: 3040, y: 1210, w: 420, h: 480, kind: 'plaza' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 420, y: 1450 },
        { x: 1080, y: 1450 },
        { x: 1840, y: 1450 },
        { x: 2560, y: 1450 },
        { x: 3180, y: 1450 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 540, y: 1320 },
        { x: 540, y: 690 },
        { x: 1840, y: 690 },
        { x: 3060, y: 690 },
        { x: 3060, y: 1320 },
      ],
    },
    {
      color: 'ardenna',
      dashed: true,
      points: [
        { x: 680, y: 1580 },
        { x: 680, y: 2220 },
        { x: 2940, y: 2220 },
        { x: 2940, y: 1580 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // ── DRAMATIC WEST CHASM + 3 STONE VIADUCTS (x: 990 .. 1170) ───────────
    { id: 'o6_chasm_w1', kind: 'chasm', x: 990, y: 0, w: 180, h: 590, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Северная пропасть' },
    { id: 'o6_viaduct_wn', kind: 'bridge', x: 978, y: 590, w: 204, h: 200, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Северный виадук' },
    { id: 'o6_chasm_w2', kind: 'chasm', x: 990, y: 790, w: 180, h: 545, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Западное ущелье' },
    { id: 'o6_viaduct_wc', kind: 'bridge', x: 978, y: 1335, w: 204, h: 230, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Главный виадук тракта' },
    { id: 'o6_chasm_w3', kind: 'chasm', x: 990, y: 1565, w: 180, h: 550, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o6_viaduct_ws', kind: 'bridge', x: 978, y: 2115, w: 204, h: 205, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Мост деревни шале' },
    { id: 'o6_chasm_w4', kind: 'chasm', x: 990, y: 2320, w: 180, h: 580, blocksMovement: true, blocksSight: false, grantsCover: false },

    // ── EASTERN FROZEN RIVER GORGE + 3 STONE BRIDGES (x: 2475 .. 2645) ────
    { id: 'o6_river_e1', kind: 'water', x: 2475, y: 0, w: 170, h: 590, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Ледяная река' },
    { id: 'o6_bridge_en', kind: 'bridge', x: 2463, y: 590, w: 194, h: 200, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Верхний ледовый мост' },
    { id: 'o6_river_e2', kind: 'water', x: 2475, y: 790, w: 170, h: 545, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o6_bridge_ec', kind: 'bridge', x: 2463, y: 1335, w: 194, h: 230, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Центральный мост блокпоста' },
    { id: 'o6_river_e3', kind: 'water', x: 2475, y: 1565, w: 170, h: 550, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Ледяной разлом' },
    { id: 'o6_bridge_es', kind: 'bridge', x: 2463, y: 2115, w: 194, h: 205, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Южный мост' },
    { id: 'o6_river_e4', kind: 'water', x: 2475, y: 2320, w: 170, h: 580, blocksMovement: true, blocksSight: false, grantsCover: false },

    // ── MULTI-TIER ALPINE TERRACES & WIDE RAMPS ───────────────────────────
    // North Alpine Sniper Ridge (Level 1 -> Level 2 -> Level 3 Summit!)
    { id: 'o6_plat_n1', kind: 'plateau', x: 1270, y: 105, w: 1080, h: 435, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Северный снежный гребень' },
    { id: 'o6_plat_n2', kind: 'plateau', x: 1495, y: 135, w: 690, h: 330, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 2, label: 'Вершина гребня Эдельвейса' },
    { id: 'o6_plat_n3', kind: 'plateau', x: 1925, y: 165, w: 235, h: 245, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 3, label: 'Альпийский пик (Ур. 3)' },
    { id: 'o6_ramp_n1_w', kind: 'ramp', x: 1310, y: 540, w: 155, h: 115, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north' },
    { id: 'o6_ramp_n1_e', kind: 'ramp', x: 2110, y: 540, w: 155, h: 115, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north' },
    { id: 'o6_ramp_n2_w', kind: 'ramp', x: 1385, y: 215, w: 110, h: 150, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, rampFrom: 1, rampTo: 2, rampDir: 'east' },
    { id: 'o6_ramp_n3_w', kind: 'ramp', x: 1850, y: 215, w: 75, h: 140, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 2, rampFrom: 2, rampTo: 3, rampDir: 'east' },

    // South-West Elevated Overlook (Level 1)
    { id: 'o6_plat_sw', kind: 'plateau', x: 135, y: 1790, w: 410, h: 560, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Западный снежный отрог' },
    { id: 'o6_ramp_sw_e', kind: 'ramp', x: 545, y: 1995, w: 110, h: 150, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'west' },

    // East Fortress Outpost Terrace (Level 1 — clear of east camp at x=3250, y=1450)
    { id: 'o6_plat_se', kind: 'plateau', x: 2740, y: 1650, w: 460, h: 420, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Южная батарея перевала' },
    { id: 'o6_ramp_se_w', kind: 'ramp', x: 2740, y: 1540, w: 155, h: 110, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'south' },

    // ── ALPINE CHALETS, GUARDHOUSES & FORTIFICATIONS (22 structures) ──────
    // Western staging village
    { id: 'o6_b_w1', kind: 'building', x: 130, y: 260, w: 275, h: 190, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chalet', label: 'Приют альпинистов' },
    { id: 'o6_b_w2', kind: 'building', x: 130, y: 560, w: 260, h: 190, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chalet', label: 'Лесничество' },
    { id: 'o6_b_w3', kind: 'building', x: 670, y: 220, w: 245, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chalet', label: 'Горная кузница' },
    { id: 'o6_b_w4', kind: 'building', x: 670, y: 890, w: 235, h: 265, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'west', floors: 2, stories: 2, archStyle: 'townhouse', label: 'Западная сторожка' },
    { id: 'o6_b_w5', kind: 'building', x: 750, y: 1715, w: 185, h: 240, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chalet', label: 'Склад саней' },
    { id: 'o6_b_w6', kind: 'building', x: 195, y: 2490, w: 340, h: 220, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Зимний амбар' },

    // Central Alpine Pass & Chalet Village (x: 1220 .. 2410)
    { id: 'o6_b_c1', kind: 'building', x: 1290, y: 890, w: 360, h: 240, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 3, archStyle: 'townhouse', label: 'Гостиница «Альпийский перевал»' },
    { id: 'o6_b_c2', kind: 'building', x: 2015, y: 880, w: 365, h: 240, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', label: 'Таможня перевала' },
    { id: 'o6_b_c3', kind: 'building', x: 1265, y: 1690, w: 350, h: 225, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'east', floors: 2, stories: 2, archStyle: 'chalet', label: 'Большое шале старосты' },
    { id: 'o6_b_c4', kind: 'building', x: 2025, y: 1695, w: 355, h: 220, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chalet', label: 'Горная пекарня' },
    { id: 'o6_b_c5', kind: 'building', x: 1275, y: 2450, w: 310, h: 220, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chalet', label: 'Южное шале №1' },
    { id: 'o6_b_c6', kind: 'building', x: 1645, y: 2490, w: 220, h: 215, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chapel', isLandmark: true, label: 'Часовня Святого Бернара' },
    { id: 'o6_b_c7', kind: 'building', x: 2110, y: 2460, w: 285, h: 220, blocksMovement: true, blocksSight: true, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 145, maxHp: 145, stories: 1, archStyle: 'chalet', label: 'Деревянная лесопилка' },
    { id: 'o6_b_c8', kind: 'building', x: 1965, y: 1225, w: 180, h: 95, blocksMovement: true, blocksSight: true, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 135, maxHp: 135, stories: 1, archStyle: 'warehouse', label: 'Караульный барак' },
    { id: 'o6_b_c9', kind: 'building', x: 1480, y: 1225, w: 180, h: 95, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chalet', label: 'Почтовый пост' },

    // Eastern Imperial Mountain Outpost (x: 2710 .. 3480)
    { id: 'o6_b_e1', kind: 'building', x: 2740, y: 185, w: 380, h: 255, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'bastion_tower', isLandmark: true, label: 'Северный редут Империи' },
    { id: 'o6_b_e2', kind: 'building', x: 3220, y: 220, w: 260, h: 310, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Казармы егерей' },
    { id: 'o6_b_e3', kind: 'building', x: 2730, y: 895, w: 245, h: 255, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'east', floors: 2, stories: 3, archStyle: 'townhouse', label: 'Комендатура блокпоста' },
    { id: 'o6_b_e4', kind: 'building', x: 3230, y: 880, w: 255, h: 260, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Склад горной артиллерии' },
    { id: 'o6_b_e5', kind: 'building', x: 3230, y: 1790, w: 255, h: 280, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', label: 'Южная казарма' },
    { id: 'o6_b_e6', kind: 'building', x: 2740, y: 2465, w: 360, h: 230, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Ремонтный ангар' },
    { id: 'o6_b_e7', kind: 'building', x: 3190, y: 2465, w: 295, h: 230, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chalet', label: 'Офицерское шале' },

    // Climbable Alpine Watchtowers, Trenches, Sandbags, Explosive Barrels, Pine Cover
    { id: 'o6_tower_w', kind: 'tower', x: 830, y: 1210, w: 80, h: 80, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Снеговая вышка (2-й эт.)' },
    { id: 'o6_tower_e', kind: 'tower', x: 2320, y: 1205, w: 80, h: 80, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Вышка перевала (2-й эт.)' },
    { id: 'o6_trench_1', kind: 'trench', x: 1450, y: 1585, w: 230, h: 46, blocksMovement: false, blocksSight: false, grantsCover: true, label: 'Снежный окоп' },
    { id: 'o6_trench_2', kind: 'trench', x: 2040, y: 1585, w: 230, h: 46, blocksMovement: false, blocksSight: false, grantsCover: true },
    { id: 'o6_sb1', kind: 'sandbag', x: 1620, y: 1385, w: 28, h: 125, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o6_sb2', kind: 'sandbag', x: 2310, y: 1385, w: 28, h: 125, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o6_sb3', kind: 'sandbag', x: 2990, y: 1375, w: 28, h: 145, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o6_barrel1', kind: 'barrel', x: 1710, y: 1365, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Бочки с керосином' },
    { id: 'o6_barrel2', kind: 'barrel', x: 2840, y: 1365, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Топливный резервуар' },
    { id: 'o6_grass_pine', kind: 'grass', x: 1995, y: 2385, w: 360, h: 250, blocksMovement: false, blocksSight: false, grantsCover: true, label: 'Заснеженный сосняк' },
  ];

  const enemyPos: Record<string, { x: number; y: number; facing: number; elevation?: number }> = {
    e6a_sniper_n: { x: 1925, y: 280, facing: Math.PI * 0.65, elevation: 3 },
    e6a_shock_mid: { x: 1840, y: 1450, facing: Math.PI },
    e6a_lancer_s: { x: 1840, y: 2150, facing: Math.PI },
    e6a_car: { x: 2240, y: 1450, facing: Math.PI },
    e6a_valkyria: { x: 2840, y: 1840, facing: Math.PI, elevation: 1 },
    e6a_commander: { x: 3145, y: 1450, facing: Math.PI },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing, ...(p.elevation !== undefined ? { elevation: p.elevation } : {}) } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_m6_chalet_cache') return { ...s, x: 1745, y: 2215, elevation: 0 };
    if (s.id === 'sec_m6_frost_relic') return { ...s, x: 1620, y: 270, elevation: 2 };
    return s;
  });

  const playerSpawns: MissionConfig['playerSpawns'] = [
    { characterId: 'viktor', x: 430, y: 1450, facing: 0 },
    { characterId: 'alisa', x: 480, y: 1320, facing: 0 },
    { characterId: 'roland', x: 470, y: 1580, facing: 0 },
    { characterId: 'elena', x: 345, y: 1365, facing: 0 },
    { characterId: 'martha', x: 350, y: 1535, facing: 0 },
    { characterId: 'edelweiss', x: 560, y: 1450, facing: 0 },
  ];

  const camps: MissionConfig['camps'] = [
    { id: 'c6a_home', name: 'Лагерь альпинистов', x: 220, y: 1450, radius: 72, owner: 'ardenna', isObjective: false },
    { id: 'c6a_enemy', name: 'Горный блокпост', x: 3320, y: 1450, radius: 78, owner: 'imperial', isObjective: true },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 1840,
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
