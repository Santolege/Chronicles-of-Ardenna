import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Special Tank-Only Mission — Sector 7: Battle of Schwarzwald (`sp_schwarzwald_tanks`)
 * Dimensions: 4400 x 3200 px (352m x 256m).
 * Grand Armored Valley faithfully modeled on the Sector 7 tactical chart:
 * - NW Hill 420 Artillery Ridge (Level 1) + North Hill 420 Crest (Level 1 -> Level 2 -> Level 3 Summit)
 * - NE Imperial Ridge (Level 1) holding `sp7_camp_enemy_hq` (CRITICAL: elevated Level 1 camp!) + Boss Heavy Tank «Люпус» + Outposts A/B/C
 * - Central Pass Highway, Schwarzwald Factory, Armored Rail Spur & Defensive Trenches
 * - SW Supply Depot, 3 live Minefield Sectors («Минное Поле»), winding River Schwarz with 220px wide tank stone bridges
 * - SE Walled Town («Городской Центр» & «Штаб») with 14 stone buildings & wide armored streets + gates (>= 230px)
 * - Preserves all 5 Allied player tanks (including their full `tankSpec`) and all 7 Imperial tanks!
 */
export function buildSchwarzwaldMission(base: MissionConfig): MissionConfig {
  const width = 4400;
  const height = 3200;

  const roads: MapRoadSpec[] = [
    {
      id: 'r_sp7_central_highway',
      kind: 'boulevard',
      points: [
        { x: 420, y: 2180 },
        { x: 1260, y: 1580 },
        { x: 2480, y: 1580 },
        { x: 3420, y: 1860 },
        { x: 3420, y: 2480 },
      ],
      width: 260,
      label: 'Центральное шоссе (200м)',
    },
    {
      id: 'r_sp7_north_ridge_road',
      kind: 'dirt_road',
      points: [
        { x: 740, y: 740 },
        { x: 1620, y: 740 },
        { x: 2740, y: 880 },
        { x: 3740, y: 1020 },
      ],
      width: 210,
      label: 'Дорога Высоты 420',
    },
    {
      id: 'r_sp7_south_depot_road',
      kind: 'dirt_road',
      points: [
        { x: 640, y: 2420 },
        { x: 1640, y: 2540 },
        { x: 2880, y: 2480 },
        { x: 3920, y: 2480 },
      ],
      width: 210,
      label: 'Тракт склада снабжения',
    },
    {
      id: 'r_sp7_rail_spur',
      kind: 'rail_line',
      points: [
        { x: 0, y: 1320 },
        { x: 2420, y: 1320 },
      ],
      width: 115,
      label: 'Заводская ветка',
    },
    {
      id: 'r_sp7_city_ave',
      kind: 'boulevard',
      points: [
        { x: 3560, y: 1780 },
        { x: 3560, y: 2980 },
      ],
      width: 220,
      hasSidewalks: true,
      label: 'Проспект Городского центра',
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_sp7_hill420', name: 'Высота 420 · Гребень (Выс. 3)', x: 2120, y: 420, kind: 'high_place' },
    { id: 'd_sp7_artillery', name: 'Артиллерийская позиция (Выс. 1)', x: 960, y: 540, kind: 'high_place' },
    { id: 'd_sp7_outposts', name: 'Форпосты A/B/C · Люпус (Выс. 1)', x: 3320, y: 900, kind: 'high_place' },
    { id: 'd_sp7_factory', name: 'Завод Шварцвальда', x: 1920, y: 1120, kind: 'district' },
    { id: 'd_sp7_depot', name: 'Склад снабжения (Supply Depot)', x: 1220, y: 2420, kind: 'district' },
    { id: 'd_sp7_river', name: 'Река Шварц', x: 2350, y: 2990, kind: 'water' },
    { id: 'd_sp7_city', name: 'Городской центр Шварцвальда', x: 3060, y: 2050, w: 1200, h: 980, kind: 'plaza' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 1380, y: 1580 },
        { x: 2250, y: 1580 },
        { x: 2660, y: 1020 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 1120, y: 740 },
        { x: 2120, y: 520 },
        { x: 2740, y: 880 },
      ],
    },
    {
      color: 'ardenna',
      dashed: true,
      points: [
        { x: 840, y: 2380 },
        { x: 1920, y: 2520 },
        { x: 3420, y: 2480 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // ── 1. MULTI-LEVEL ELEVATION TERRACES & WIDE TANK RAMPS (>= 180px!) ───
    // NW Terrace: Высота 420 / Артиллерийская позиция (Level 1)
    { id: 'sp7_plat_nw', kind: 'plateau', x: 340, y: 220, w: 1180, h: 740, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Высота 420 · Западная гряда' },
    { id: 'sp7_ramp_nw_s', kind: 'ramp', x: 760, y: 960, w: 230, h: 185, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north', label: 'Танковый подъём на Высоту 420' },
    { id: 'sp7_ramp_nw_e', kind: 'ramp', x: 1520, y: 630, w: 195, h: 220, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'west', label: 'Спуск к заводу' },

    // North Summit: Hill 420 Crest (Level 1 -> Level 2 -> Level 3!)
    { id: 'sp7_plat_crest_l1', kind: 'plateau', x: 1715, y: 170, w: 800, h: 520, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Склон Высоты 420' },
    { id: 'sp7_plat_crest_l2', kind: 'plateau', x: 1835, y: 210, w: 600, h: 420, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 2, label: 'Гребень Высоты 420 (300м)' },
    { id: 'sp7_plat_crest_l3', kind: 'plateau', x: 1980, y: 245, w: 350, h: 280, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 3, label: 'Пик Высоты 420 (Ур. 3)' },
    { id: 'sp7_ramp_crest_w', kind: 'ramp', x: 1520, y: 315, w: 315, h: 195, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, rampFrom: 1, rampTo: 2, rampDir: 'east', label: 'Подъём на гребень Высоты 420' },
    { id: 'sp7_ramp_crest_l3', kind: 'ramp', x: 1835, y: 300, w: 145, h: 175, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 2, rampFrom: 2, rampTo: 3, rampDir: 'east', label: 'Подъём на пик Высоты 420' },
    { id: 'sp7_ramp_crest_s', kind: 'ramp', x: 2010, y: 690, w: 225, h: 180, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north', label: 'Южный подъём к гребню' },

    // NE Imperial Ridge (Level 1 — holds `sp7_camp_enemy_hq` + Boss Lupus + Outposts A/B/C!)
    { id: 'sp7_plat_ne', kind: 'plateau', x: 2580, y: 460, w: 1420, h: 920, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Восточная гряда · Форпосты A/B/C' },
    { id: 'sp7_ramp_ne_w', kind: 'ramp', x: 2360, y: 785, w: 220, h: 310, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'east', label: 'Штурмовой подъём к КП Врага' },
    { id: 'sp7_ramp_ne_s', kind: 'ramp', x: 3100, y: 1380, w: 260, h: 200, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north', label: 'Подъём к форпостам A/B/C' },

    // ── 2. CONCRETE BUNKERS ALONG WESTERN & CENTRAL RIDGES ────────────────
    { id: 'sp7_bunker_nw1', kind: 'building', x: 480, y: 1090, w: 140, h: 105, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 1, archStyle: 'bunker', label: 'Бункер A-1' },
    { id: 'sp7_bunker_nw2', kind: 'building', x: 1060, y: 315, w: 155, h: 100, blocksMovement: true, blocksSight: true, grantsCover: true, elevationLevel: 1, stories: 1, archStyle: 'bunker', label: 'Бункер A-2' },
    { id: 'sp7_bunker_center', kind: 'building', x: 1375, y: 1140, w: 145, h: 105, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 1, archStyle: 'bunker', label: 'Центральный бункер' },

    // ── 3. CENTRAL FACTORY & DEFENSIVE TRENCHES ───────────────────────────
    { id: 'sp7_factory', kind: 'building', x: 1735, y: 1020, w: 360, h: 205, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'factory_hall', isLandmark: true, label: 'Завод Шварцвальда (Factory)' },
    { id: 'sp7_train_factory', kind: 'building', x: 960, y: 1288, w: 265, h: 64, blocksMovement: true, blocksSight: true, grantsCover: true, archStyle: 'train_car', label: 'Броневагон завода' },
    { id: 'sp7_trench_1', kind: 'trench', x: 1540, y: 1890, w: 360, h: 52, blocksMovement: false, blocksSight: false, grantsCover: true, label: 'Траншеи перевала' },
    { id: 'sp7_trench_2', kind: 'trench', x: 2110, y: 1930, w: 360, h: 52, blocksMovement: false, blocksSight: false, grantsCover: true, label: 'Восточные траншеи' },
    { id: 'sp7_barrel_factory', kind: 'barrel', x: 2150, y: 1185, w: 38, h: 38, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByFire: true, destructibleByTank: true, explosive: true, hp: 40, maxHp: 40, label: 'Бочки с топливом у завода' },
    { id: 'sp7_barrel_crossroads', kind: 'barrel', x: 2345, y: 1695, w: 38, h: 38, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByFire: true, destructibleByTank: true, explosive: true, hp: 40, maxHp: 40, label: 'Топливная цистерна перевала' },

    // ── 4. SOUTHWEST SUPPLY DEPOT ─────────────────────────────────────────
    { id: 'sp7_supply_depot_bldg', kind: 'building', x: 1090, y: 2210, w: 265, h: 170, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Склад снабжения (Supply Depot)' },
    { id: 'sp7_supply_crates', kind: 'crate', x: 1410, y: 2245, w: 58, h: 54, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 55, maxHp: 55, label: 'Ящики снабжения' },
    { id: 'sp7_wood_fence_sw', kind: 'fence', x: 1580, y: 2295, w: 28, h: 140, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 45, maxHp: 45, label: 'Деревянные заграждения' },

    // ── 5. NE OUTPOST FORTIFICATIONS (Level 1) ────────────────────────────
    { id: 'sp7_outpost_sb1', kind: 'sandbag', x: 3120, y: 940, w: 32, h: 135, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, elevationLevel: 1, label: 'Укрепление форпоста A' },
    { id: 'sp7_outpost_barrel', kind: 'barrel', x: 3485, y: 1055, w: 38, h: 38, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByFire: true, destructibleByTank: true, explosive: true, hp: 40, maxHp: 40, elevationLevel: 1, label: 'Снарядный склад форпоста B' },

    // ── 6. WINDING RIVER SCHWARZ, WIDE TANK BRIDGE & MOUNTAIN GORGES ──────
    { id: 'sp7_river_south', kind: 'water', x: 1750, y: 2920, w: 1180, h: 280, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Река Шварц' },
    { id: 'sp7_river_east', kind: 'water', x: 3760, y: 1620, w: 640, h: 195, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Река у городских стен' },
    { id: 'sp7_river_bridge', kind: 'bridge', x: 3395, y: 1605, w: 325, h: 225, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Каменный мост к Городскому центру' },
    { id: 'sp7_chasm_sw_gorge', kind: 'chasm', x: 60, y: 2770, w: 620, h: 370, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Ущелье Шварцвальда (юг)' },
    { id: 'sp7_chasm_ne_ravine', kind: 'chasm', x: 4060, y: 95, w: 290, h: 660, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Восточный горный обрыв' },

    // ── 7. SE WALLED TOWN («Штаб» & «Городской Центр») WITH WIDE TANK GATES
    { id: 'sp7_city_wall_n1', kind: 'wall', x: 2992, y: 1925, w: 380, h: 42, blocksMovement: true, blocksSight: true, grantsCover: true, label: 'Северная стена Городского центра' },
    { id: 'sp7_city_wall_n2', kind: 'wall', x: 3720, y: 1925, w: 590, h: 42, blocksMovement: true, blocksSight: true, grantsCover: true, label: 'Крепостная стена города' },
    { id: 'sp7_city_wall_w1', kind: 'wall', x: 2940, y: 1986, w: 42, h: 295, blocksMovement: true, blocksSight: true, grantsCover: true, label: 'Западная стена города' },
    { id: 'sp7_city_wall_w2', kind: 'wall', x: 2940, y: 2635, w: 42, h: 310, blocksMovement: true, blocksSight: true, grantsCover: true, label: 'Юго-западная стена города' },
    { id: 'sp7_city_tower_nw', kind: 'tower', x: 2895, y: 1890, w: 92, h: 92, blocksMovement: true, blocksSight: true, grantsCover: true, label: 'Башня Штаба' },
    { id: 'sp7_city_tower_sw', kind: 'tower', x: 2895, y: 2950, w: 92, h: 92, blocksMovement: true, blocksSight: true, grantsCover: true, label: 'Южная угловая башня' },

    // Urban stone blocks inside «Городской Центр» with wide >= 260px tank avenues!
    { id: 'sp7_city_house_1', kind: 'building', x: 3120, y: 2080, w: 280, h: 180, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'city_hall', isLandmark: true, label: 'Здание Штаба' },
    { id: 'sp7_city_house_2', kind: 'building', x: 3780, y: 2080, w: 380, h: 185, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', label: 'Ратушный квартал' },
    { id: 'sp7_city_house_3', kind: 'building', x: 3120, y: 2685, w: 280, h: 215, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', label: 'Южный квартал' },
    { id: 'sp7_city_house_4', kind: 'building', x: 3780, y: 2685, w: 380, h: 215, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', label: 'Городской Центр' },
    { id: 'sp7_city_church', kind: 'building', x: 4195, y: 2330, w: 145, h: 265, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'cathedral', isLandmark: true, label: 'Собор Шварцвальда' },
  ];

  // Preserve every player tank's exact `tankSpec`, updating only Stage 3 coordinates
  const playerPos: Record<string, { x: number; y: number; facing: number; elevation?: number }> = {
    edelweiss: { x: 1430, y: 1560, facing: 0 },
    tank_b_shamrock: { x: 1185, y: 740, facing: 0.12, elevation: 1 },
    tank_artillery_td: { x: 710, y: 585, facing: 0.18, elevation: 1 },
    tank_scout_lancelot: { x: 1085, y: 1825, facing: -0.1 },
    tank_r_thunder: { x: 745, y: 2325, facing: -0.15 },
  };

  const playerSpawns = base.playerSpawns.map((sp) => {
    const p = playerPos[sp.characterId];
    return p ? { ...sp, x: p.x, y: p.y, facing: p.facing, ...(p.elevation !== undefined ? { elevation: p.elevation } : {}) } : sp;
  });

  // Preserve every enemy tank's exact stats/bio/archetype, updating only Stage 3 coordinates
  const enemyPos: Record<string, { x: number; y: number; facing: number; elevation?: number }> = {
    e_lupus_boss: { x: 3060, y: 740, facing: Math.PI - 0.15, elevation: 1 },
    e_tank_crest: { x: 2175, y: 405, facing: Math.PI + 0.2, elevation: 3 },
    e_tank_center: { x: 2495, y: 1585, facing: Math.PI },
    e_tank_outpost_a: { x: 3325, y: 1125, facing: Math.PI + 0.12, elevation: 1 },
    e_tank_outpost_b: { x: 3715, y: 950, facing: Math.PI, elevation: 1 },
    e_tank_south: { x: 2045, y: 2480, facing: Math.PI - 0.12 },
    e_tank_city: { x: 3560, y: 2480, facing: Math.PI + 0.25 },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing, ...(p.elevation !== undefined ? { elevation: p.elevation } : {}) } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_sp7_supply_depot') return { ...s, x: 1265, y: 2540, elevation: 0 };
    if (s.id === 'sec_sp7_hill420_optics') return { ...s, x: 1945, y: 405, elevation: 2 };
    return s;
  });

  // Camps: Allied HQ in SW Valley (Level 0) & Imperial Enemy HQ squarely on NE Level-1 Plateau!
  const camps: MissionConfig['camps'] = [
    {
      id: 'sp7_camp_allied',
      name: 'База Роты R (Запад)',
      x: 495,
      y: 2210,
      radius: 95,
      owner: 'ardenna',
      initialOwner: 'ardenna',
      isObjective: false,
      captureFaction: null,
      captureTurns: 0,
    },
    {
      id: 'sp7_camp_enemy_hq',
      name: 'КП Врага (Высота 420)',
      x: 2780,
      y: 930,
      radius: 98,
      owner: 'imperial',
      initialOwner: 'imperial',
      isObjective: true,
      captureFaction: null,
      captureTurns: 0,
    },
  ];

  // 3 Live Minefield Sectors («Минное Поле» — cleanly clear of all unit spawns & camps)
  const initialMines: MissionConfig['initialMines'] = [
    // Sector 1: West-Center Minefield above trenches
    { x: 1290, y: 1740, faction: 'imperial' },
    { x: 1380, y: 1810, faction: 'imperial' },
    { x: 1315, y: 1885, faction: 'imperial' },
    // Sector 2: Central-South Minefield below enemy CP road
    { x: 2350, y: 2180, faction: 'imperial' },
    { x: 2455, y: 2245, faction: 'imperial' },
    { x: 2385, y: 2320, faction: 'imperial' },
    // Sector 3: South River Bend Minefield
    { x: 2200, y: 2680, faction: 'imperial' },
    { x: 2315, y: 2740, faction: 'imperial' },
    { x: 2425, y: 2675, faction: 'imperial' },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 300,
    parTurns: 8,
    roads,
    districts,
    tacticalArrows,
    playerSpawns,
    enemies,
    obstacles,
    secrets,
    camps,
    initialMines,
  };
}
