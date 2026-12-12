import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Chapter IX — Iron Bastion Pass (`m9_iron_bastion`) — Inspired by Reference #5
 * Dimensions: 3500 x 3100 px (280m x 248m).
 * Monumental Imperial Fortress Citadel & Curtain Walls:
 * - Outer Siege Approaches with defensive trenches, anti-tank barricades & flanking ravines
 * - Massive Curtain Wall Line with three armored gate portals (Center Gate 320px wide + North & South Sluice Gates)
 * - Inner Fortress Courtyard with garrison barracks, artillery bastions, and elevated Citadel Ramparts (Level 1)
 * - Boss Heavy Tank «Дредноут-IX» guarding the Grand Inner Plaza in front of the Citadel Keep
 */
export function buildIronBastionMission(base: MissionConfig): MissionConfig {
  const width = 3500;
  const height = 3100;

  const roads: MapRoadSpec[] = [
    {
      id: 'r_m9_siege_road',
      kind: 'boulevard',
      points: [
        { x: 160, y: 1550 },
        { x: 3180, y: 1550 },
      ],
      width: 290,
      hasSidewalks: true,
      label: 'Штурмовая магистраль',
    },
    {
      id: 'r_m9_north_approach',
      kind: 'street',
      points: [
        { x: 640, y: 1550 },
        { x: 640, y: 560 },
        { x: 2660, y: 560 },
        { x: 2660, y: 1550 },
      ],
      width: 195,
      label: 'Северный обход бастиона',
    },
    {
      id: 'r_m9_south_approach',
      kind: 'street',
      points: [
        { x: 640, y: 1550 },
        { x: 640, y: 2540 },
        { x: 2660, y: 2540 },
        { x: 2660, y: 1550 },
      ],
      width: 195,
      label: 'Южный обход бастиона',
    },
    {
      id: 'r_m9_inner_ring',
      kind: 'street',
      points: [
        { x: 1960, y: 560 },
        { x: 1960, y: 2540 },
      ],
      width: 190,
      label: 'Внутренний крепостной проезд',
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_m9_outer', name: 'Предполье Железного Бастиона', x: 960, y: 1280, kind: 'district' },
    { id: 'd_m9_courtyard', name: 'Плац гарнизона', x: 2120, y: 1180, w: 720, h: 740, kind: 'plaza' },
    { id: 'd_m9_rampart_n', name: 'Северный бастион (Выс. 1)', x: 2300, y: 260, kind: 'high_place' },
    { id: 'd_m9_rampart_s', name: 'Южный бастион (Выс. 1)', x: 2300, y: 2830, kind: 'high_place' },
    { id: 'd_m9_moat', name: 'Крепостной ров', x: 1465, y: 1050, kind: 'water' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 420, y: 1550 },
        { x: 1465, y: 1550 },
        { x: 2380, y: 1550 },
        { x: 3000, y: 1550 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 640, y: 1380 },
        { x: 640, y: 560 },
        { x: 1960, y: 560 },
        { x: 2660, y: 560 },
        { x: 2660, y: 1320 },
      ],
    },
    {
      color: 'ardenna',
      dashed: true,
      points: [
        { x: 640, y: 1720 },
        { x: 640, y: 2540 },
        { x: 1960, y: 2540 },
        { x: 2660, y: 2540 },
        { x: 2660, y: 1780 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // ── OUTER FORTIFIED MOAT & 3 WIDE ARMORED CAUSEWAYS (x: 1390 .. 1540) ─
    { id: 'o9_moat_1', kind: 'water', x: 1390, y: 0, w: 150, h: 455, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Северный ров' },
    { id: 'o9_bridge_n', kind: 'bridge', x: 1378, y: 455, w: 174, h: 215, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Северный шлюзовой мост' },
    { id: 'o9_moat_2', kind: 'water', x: 1390, y: 670, w: 150, h: 725, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Крепостной ров' },
    { id: 'o9_bridge_c', kind: 'bridge', x: 1378, y: 1395, w: 174, h: 310, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Главный подъёмный мост' },
    { id: 'o9_moat_3', kind: 'water', x: 1390, y: 1705, w: 150, h: 725, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o9_bridge_s', kind: 'bridge', x: 1378, y: 2430, w: 174, h: 215, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Южный шлюзовой мост' },
    { id: 'o9_moat_4', kind: 'water', x: 1390, y: 2645, w: 150, h: 455, blocksMovement: true, blocksSight: false, grantsCover: false },

    // ── MONUMENTAL CURTAIN WALLS & GATEHOUSE BASTIONS (x: 1620 .. 1760) ───
    { id: 'o9_wall_n1', kind: 'building', x: 1610, y: 95, w: 165, h: 340, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'bastion_tower', label: 'Северный угловой бастион' },
    { id: 'o9_wall_n2', kind: 'building', x: 1610, y: 685, w: 165, h: 560, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'bastion_tower', label: 'Северная куртина' },
    { id: 'o9_gate_n', kind: 'building', x: 1600, y: 1245, w: 185, h: 145, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'archway', isLandmark: true, label: 'Северная башня ворот' },
    { id: 'o9_gate_s', kind: 'building', x: 1600, y: 1710, w: 185, h: 145, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'archway', isLandmark: true, label: 'Южная башня ворот' },
    { id: 'o9_wall_s1', kind: 'building', x: 1610, y: 1855, w: 165, h: 560, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'bastion_tower', label: 'Южная куртина' },
    { id: 'o9_wall_s2', kind: 'building', x: 1610, y: 2665, w: 165, h: 340, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'bastion_tower', label: 'Южный угловой бастион' },

    // ── ELEVATED NORTH & SOUTH BASTION RAMPARTS (Level 1 -> Level 3 Summit!)
    { id: 'o9_plat_n', kind: 'plateau', x: 1960, y: 90, w: 720, h: 355, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Северный артиллерийский вал' },
    { id: 'o9_plat_n2', kind: 'plateau', x: 2195, y: 115, w: 440, h: 270, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 2, label: 'Верхний бастион (Ур. 2)' },
    { id: 'o9_plat_n3', kind: 'plateau', x: 2410, y: 145, w: 190, h: 195, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 3, label: 'Пик бастиона (Ур. 3)' },
    { id: 'o9_ramp_n', kind: 'ramp', x: 2010, y: 445, w: 165, h: 100, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north' },
    { id: 'o9_ramp_n2', kind: 'ramp', x: 2085, y: 175, w: 110, h: 145, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, rampFrom: 1, rampTo: 2, rampDir: 'east' },
    { id: 'o9_ramp_n3', kind: 'ramp', x: 2305, y: 185, w: 105, h: 120, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 2, rampFrom: 2, rampTo: 3, rampDir: 'east' },

    { id: 'o9_plat_s', kind: 'plateau', x: 2070, y: 2655, w: 580, h: 345, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Южный артиллерийский вал' },
    { id: 'o9_ramp_s', kind: 'ramp', x: 2220, y: 2555, w: 165, h: 100, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'south' },

    // Flanking Mountain Pass Chasms (clear of all roads & spawns)
    { id: 'o9_chasm_nw', kind: 'chasm', x: 85, y: 690, w: 360, h: 375, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Северное ущелье перевала' },
    { id: 'o9_chasm_sw', kind: 'chasm', x: 85, y: 2035, w: 360, h: 375, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Южное ущелье перевала' },

    // ── OUTER SIEGE BLOCKHOUSES & BUNKERS (x: 150 .. 1310) ────────────────
    { id: 'o9_out_w1', kind: 'building', x: 150, y: 220, w: 340, h: 245, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Полевой склад Арденны' },
    { id: 'o9_out_w2', kind: 'building', x: 150, y: 2635, w: 340, h: 245, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Сапёрный парк' },
    { id: 'o9_out_c1', kind: 'building', x: 820, y: 740, w: 360, h: 260, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'west', floors: 2, stories: 2, archStyle: 'bastion_tower', label: 'Передовой дот «Север»' },
    { id: 'o9_out_c2', kind: 'building', x: 820, y: 2100, w: 360, h: 260, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'west', floors: 2, stories: 2, archStyle: 'bastion_tower', label: 'Передовой дот «Юг»' },
    { id: 'o9_out_c3', kind: 'building', x: 830, y: 150, w: 380, h: 260, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Артиллерийский капонир С.' },
    { id: 'o9_out_c4', kind: 'building', x: 830, y: 2690, w: 380, h: 260, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Артиллерийский капонир Ю.' },

    // ── INNER CITADEL BARRACKS & GRAND KEEP (x: 2090 .. 3410) ─────────────
    { id: 'o9_in_n1', kind: 'building', x: 2110, y: 710, w: 420, h: 295, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 3, archStyle: 'townhouse', label: 'Казармы 1-й гвардии' },
    { id: 'o9_in_s1', kind: 'building', x: 2110, y: 2095, w: 420, h: 295, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'north', floors: 2, stories: 3, archStyle: 'townhouse', label: 'Танковый арсенал' },
    { id: 'o9_citadel_n', kind: 'building', x: 2820, y: 165, w: 560, h: 860, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'bastion_tower', isLandmark: true, label: 'Северное крыло Цитадели' },
    { id: 'o9_citadel_s', kind: 'building', x: 2820, y: 2075, w: 560, h: 860, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'bastion_tower', isLandmark: true, label: 'Южное крыло Цитадели' },
    { id: 'o9_citadel_keep', kind: 'building', x: 3180, y: 1120, w: 230, h: 860, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'palace', isLandmark: true, label: 'Донжон Железного Бастиона' },

    // Climbable Bastion Towers, Siege Trenches, Barricades & Ammo Barrels
    { id: 'o9_tower_w', kind: 'tower', x: 1185, y: 1265, w: 80, h: 80, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Осадная вышка (2-й эт.)' },
    { id: 'o9_tower_e', kind: 'tower', x: 2560, y: 1185, w: 80, h: 80, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Цитадельная башня (2-й эт.)' },
    { id: 'o9_trench_n', kind: 'trench', x: 900, y: 1165, w: 240, h: 48, blocksMovement: false, blocksSight: false, grantsCover: true, label: 'Осадный окоп С.' },
    { id: 'o9_trench_s', kind: 'trench', x: 900, y: 1885, w: 240, h: 48, blocksMovement: false, blocksSight: false, grantsCover: true, label: 'Осадный окоп Ю.' },
    { id: 'o9_sb1', kind: 'sandbag', x: 1190, y: 1485, w: 28, h: 130, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o9_sb2', kind: 'sandbag', x: 2090, y: 1485, w: 28, h: 130, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o9_sb3', kind: 'sandbag', x: 2770, y: 1485, w: 28, h: 135, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 100, maxHp: 100 },
    { id: 'o9_barrel1', kind: 'barrel', x: 1845, y: 1420, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Снарядный погреб' },
    { id: 'o9_barrel2', kind: 'barrel', x: 2475, y: 1680, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Топливо Дредноута' },
  ];

  const enemyPos: Record<string, { x: number; y: number; facing: number; elevation?: number }> = {
    e9_scout_1: { x: 1125, y: 1550, facing: Math.PI },
    e9_guard_1: { x: 1960, y: 980, facing: Math.PI },
    e9_guard_2: { x: 1960, y: 2120, facing: Math.PI },
    e9_lancer_1: { x: 2210, y: 1680, facing: Math.PI },
    e9_sniper_1: { x: 2500, y: 245, facing: Math.PI * 0.72, elevation: 3 },
    e9_valkyria_boss: { x: 2520, y: 1375, facing: Math.PI },
    e9_boss_dreadnought: { x: 2630, y: 1560, facing: Math.PI },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing, ...(p.elevation !== undefined ? { elevation: p.elevation } : {}) } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_m9_north_proto') return { ...s, x: 2255, y: 245, elevation: 2 };
    if (s.id === 'sec_m9_crown_relic') return { ...s, x: 2355, y: 2820, elevation: 1 };
    return s;
  });

  const playerSpawns: MissionConfig['playerSpawns'] = [
    { characterId: 'viktor', x: 425, y: 1550, facing: 0 },
    { characterId: 'alisa', x: 510, y: 1445, facing: 0 },
    { characterId: 'roland', x: 510, y: 1655, facing: 0 },
    { characterId: 'elena', x: 340, y: 1470, facing: 0 },
    { characterId: 'martha', x: 340, y: 1630, facing: 0 },
    { characterId: 'edelweiss', x: 640, y: 1550, facing: 0 },
  ];

  const camps: MissionConfig['camps'] = [
    { id: 'c4_home', name: 'Штурмовой штаб', x: 210, y: 1550, radius: 74, owner: 'ardenna', isObjective: false },
    { id: 'c4_enemy', name: 'Цитадель перевала', x: 3000, y: 1550, radius: 80, owner: 'imperial', isObjective: false },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 760,
    parTurns: 8,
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
