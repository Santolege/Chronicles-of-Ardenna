import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Chapter VIII — Ancient Aether Sanctuary (`m8_aether_ruins`)
 * Dimensions: 3000 x 2800 px (240m x 224m).
 * Monumental terraced ancient Ardenna ruins & crystal sanctuary:
 * - Ceremonial Processional Way leading east through twin ruined colonnades & sunken courtyard
 * - Glowing Aether Rift chasms crossed by 3 wide ancient stone causeways
 * - Three-tier Sanctuary Acropolis terraces (Level 1 North & South wings + Level 2 Altar Overlook)
 * - Ancient ruined temple pavilions, triumphal arches, obelisk sanctuaries, and overgrown courtyards
 */
export function buildAetherRuinsMission(base: MissionConfig): MissionConfig {
  const width = 3000;
  const height = 2800;

  const roads: MapRoadSpec[] = [
    {
      id: 'r_m8_processional',
      kind: 'boulevard',
      points: [
        { x: 160, y: 1400 },
        { x: 2840, y: 1400 },
      ],
      width: 260,
      hasSidewalks: true,
      label: 'Дорога Древних',
    },
    {
      id: 'r_m8_north_cloister',
      kind: 'street',
      points: [
        { x: 560, y: 1400 },
        { x: 560, y: 560 },
        { x: 2440, y: 560 },
        { x: 2440, y: 1400 },
      ],
      width: 175,
      label: 'Северная колоннада',
    },
    {
      id: 'r_m8_south_cloister',
      kind: 'street',
      points: [
        { x: 560, y: 1400 },
        { x: 560, y: 2240 },
        { x: 2440, y: 2240 },
        { x: 2440, y: 1400 },
      ],
      width: 175,
      label: 'Южная галерея',
    },
    {
      id: 'r_m8_sanctuary_cross',
      kind: 'street',
      points: [
        { x: 1760, y: 560 },
        { x: 1760, y: 2240 },
      ],
      width: 165,
      label: 'Поперечный неф',
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_m8_courtyard', name: 'Затонувший двор Этернов', x: 1450, y: 1120, w: 620, h: 560, kind: 'plaza' },
    { id: 'd_m8_altar', name: 'Святилище Резонанса', x: 2380, y: 1100, w: 500, h: 600, kind: 'plaza' },
    { id: 'd_m8_rift', name: 'Этеритовый разлом', x: 1140, y: 980, kind: 'water' },
    { id: 'd_m8_terrace_n', name: 'Северный подиум (Выс. 1)', x: 1760, y: 280, kind: 'high_place' },
    { id: 'd_m8_terrace_s', name: 'Южный подиум (Выс. 1)', x: 1760, y: 2520, kind: 'high_place' },
    { id: 'd_m8_grove', name: 'Заросший сад руин', x: 680, y: 1840, w: 340, h: 310, kind: 'park' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 380, y: 1400 },
        { x: 1140, y: 1400 },
        { x: 1760, y: 1400 },
        { x: 2660, y: 1400 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 560, y: 1260 },
        { x: 560, y: 560 },
        { x: 2440, y: 560 },
        { x: 2440, y: 1240 },
      ],
    },
    {
      color: 'ardenna',
      dashed: true,
      points: [
        { x: 560, y: 1540 },
        { x: 560, y: 2240 },
        { x: 2440, y: 2240 },
        { x: 2440, y: 1560 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // ── ANCIENT AETHER CHASM RIFT (x: 1055 .. 1225) + 3 STONE CAUSEWAYS ───
    { id: 'o8_rift_1', kind: 'chasm', x: 1055, y: 0, w: 170, h: 465, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Северный разлом' },
    { id: 'o8_causeway_n', kind: 'bridge', x: 1042, y: 465, w: 196, h: 195, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Мост северной колоннады' },
    { id: 'o8_rift_2', kind: 'chasm', x: 1055, y: 660, w: 170, h: 605, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Этеритовый разлом' },
    { id: 'o8_causeway_c', kind: 'bridge', x: 1042, y: 1265, w: 196, h: 270, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Большой мост Древних' },
    { id: 'o8_rift_3', kind: 'chasm', x: 1055, y: 1535, w: 170, h: 605, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o8_causeway_s', kind: 'bridge', x: 1042, y: 2140, w: 196, h: 195, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Южный каменный мост' },
    { id: 'o8_rift_4', kind: 'chasm', x: 1055, y: 2335, w: 170, h: 465, blocksMovement: true, blocksSight: false, grantsCover: false },

    // ── MULTI-TIER SANCTUARY TERRACES ─────────────────────────────────────
    { id: 'o8_plat_n', kind: 'plateau', x: 1410, y: 105, w: 740, h: 350, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Северный алтарный подиум' },
    { id: 'o8_ramp_n', kind: 'ramp', x: 1690, y: 455, w: 155, h: 95, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north' },
    { id: 'o8_plat_n_l2', kind: 'plateau', x: 1915, y: 130, w: 215, h: 270, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 2 },
    { id: 'o8_ramp_n_l2', kind: 'ramp', x: 1825, y: 185, w: 90, h: 155, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, rampFrom: 1, rampTo: 2, rampDir: 'east' },

    { id: 'o8_plat_s', kind: 'plateau', x: 1410, y: 2345, w: 740, h: 350, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Южный алтарный подиум' },
    { id: 'o8_ramp_s', kind: 'ramp', x: 1690, y: 2250, w: 155, h: 95, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'south' },

    // ── MONUMENTAL LANDMARKS & RUINED TEMPLE ARCHITECTURE (22 structures) ─
    { id: 'o8_arch_w', kind: 'building', x: 750, y: 1050, w: 180, h: 140, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'archway', isLandmark: true, label: 'Северный пилон арки' },
    { id: 'o8_arch_s', kind: 'building', x: 750, y: 1610, w: 180, h: 140, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'archway', isLandmark: true, label: 'Южный пилон арки' },
    { id: 'o8_altar_temple', kind: 'building', x: 2770, y: 1090, w: 175, h: 620, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'cathedral', isLandmark: true, label: 'Главный храм Этернов' },
    { id: 'o8_fountain_c', kind: 'building', x: 1715, y: 1355, w: 90, h: 90, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'fountain', isLandmark: true, label: 'Чаша Резонанса' },

    // West forecourt ruins
    { id: 'o8_r_w1', kind: 'building', x: 130, y: 195, w: 320, h: 250, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade', label: 'Западный портик' },
    { id: 'o8_r_w2', kind: 'building', x: 130, y: 690, w: 315, h: 380, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'ruined_facade', label: 'Руины трапезной' },
    { id: 'o8_r_w3', kind: 'building', x: 130, y: 1730, w: 315, h: 380, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'ruined_facade', label: 'Обрушенная ротонда' },
    { id: 'o8_r_w4', kind: 'building', x: 130, y: 2350, w: 320, h: 260, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade', label: 'Южный портик' },
    { id: 'o8_r_w5', kind: 'building', x: 690, y: 170, w: 280, h: 270, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chapel', label: 'Святилище Зари' },
    { id: 'o8_r_w6', kind: 'building', x: 690, y: 695, w: 280, h: 265, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'west', floors: 2, stories: 2, archStyle: 'ruined_facade', label: 'Зал летописцев' },
    { id: 'o8_r_w7', kind: 'building', x: 690, y: 2360, w: 280, h: 265, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'chapel', label: 'Святилище Заката' },

    // Inner Sanctuary Colonnade & Ruined Halls (x: 1295 .. 2325)
    { id: 'o8_r_c1', kind: 'building', x: 1310, y: 710, w: 335, h: 285, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 3, archStyle: 'ruined_facade', label: 'Северный неф' },
    { id: 'o8_r_c2', kind: 'building', x: 1905, y: 710, w: 395, h: 285, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'ruined_facade', label: 'Библиотека Этернов' },
    { id: 'o8_r_c3', kind: 'building', x: 1310, y: 1805, w: 335, h: 285, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'north', floors: 2, stories: 3, archStyle: 'ruined_facade', label: 'Южный неф' },
    { id: 'o8_r_c4', kind: 'building', x: 1905, y: 1805, w: 395, h: 285, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'ruined_facade', label: 'Зал Валькирий' },
    { id: 'o8_r_c5', kind: 'building', x: 1320, y: 1065, w: 120, h: 120, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'clock_tower', label: 'Северный обелиск' },
    { id: 'o8_r_c6', kind: 'building', x: 1320, y: 1615, w: 120, h: 120, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'clock_tower', label: 'Южный обелиск' },
    { id: 'o8_r_c7', kind: 'building', x: 2150, y: 1065, w: 120, h: 120, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'clock_tower', label: 'Колонна Резонанса С.' },
    { id: 'o8_r_c8', kind: 'building', x: 2150, y: 1615, w: 120, h: 120, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'clock_tower', label: 'Колонна Резонанса Ю.' },

    // Eastern Acropolis Flanks
    { id: 'o8_r_e1', kind: 'building', x: 2560, y: 195, w: 330, h: 680, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'bastion_tower', label: 'Северная башня Храма' },
    { id: 'o8_r_e2', kind: 'building', x: 2560, y: 1925, w: 330, h: 680, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'bastion_tower', label: 'Южная башня Храма' },

    // Climbable Ruins Watchtowers, Cover, Explosive Aether Barrels, Overgrown Grass
    { id: 'o8_tower_w', kind: 'tower', x: 950, y: 1195, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Обломки арки (2-й эт.)' },
    { id: 'o8_tower_e', kind: 'tower', x: 2300, y: 1185, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Алтарный помост (2-й эт.)' },
    { id: 'o8_sb1', kind: 'sandbag', x: 1525, y: 1335, w: 28, h: 130, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o8_sb2', kind: 'sandbag', x: 1935, y: 1335, w: 28, h: 130, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o8_sb3', kind: 'sandbag', x: 2365, y: 1335, w: 28, h: 130, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o8_barrel1', kind: 'barrel', x: 1625, y: 1295, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Сосуд нестабильного этерита' },
    { id: 'o8_barrel2', kind: 'barrel', x: 2110, y: 1470, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Этеритовый накопитель' },
    { id: 'o8_grass_1', kind: 'grass', x: 705, y: 1860, w: 285, h: 260, blocksMovement: false, blocksSight: false, grantsCover: true, label: 'Заросшие руины' },
  ];

  const enemyPos: Record<string, { x: number; y: number; facing: number; elevation?: number }> = {
    e8r_scout_1: { x: 1515, y: 1215, facing: Math.PI },
    e8r_valkyria_1: { x: 1760, y: 270, facing: Math.PI * 0.65, elevation: 1 },
    e8r_valkyria_2: { x: 1760, y: 2510, facing: -Math.PI * 0.65, elevation: 1 },
    e8r_tank: { x: 2050, y: 1400, facing: Math.PI },
    e8r_sniper: { x: 2440, y: 1020, facing: Math.PI },
    e8r_commander: { x: 2530, y: 1400, facing: Math.PI },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing, ...(p.elevation !== undefined ? { elevation: p.elevation } : {}) } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_m8_crystal_heart') return { ...s, x: 1960, y: 260, elevation: 1 };
    if (s.id === 'sec_m8_valkyria_notes') return { ...s, x: 1960, y: 2520, elevation: 1 };
    return s;
  });

  const playerSpawns: MissionConfig['playerSpawns'] = [
    { characterId: 'viktor', x: 370, y: 1400, facing: 0 },
    { characterId: 'alisa', x: 450, y: 1300, facing: 0 },
    { characterId: 'roland', x: 450, y: 1500, facing: 0 },
    { characterId: 'elena', x: 295, y: 1320, facing: 0 },
    { characterId: 'martha', x: 295, y: 1480, facing: 0 },
    { characterId: 'edelweiss', x: 560, y: 1400, facing: 0 },
  ];

  const camps: MissionConfig['camps'] = [
    { id: 'c8r_home', name: 'Западная арка', x: 195, y: 1400, radius: 72, owner: 'ardenna', isObjective: false },
    { id: 'c8r_enemy', name: 'Алтарь Резонанса', x: 2655, y: 1400, radius: 78, owner: 'imperial', isObjective: true },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 640,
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
