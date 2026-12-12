import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Chapter IV — Twin Coastal Batteries & Central Bridge (`m4_harbor_coast`)
 * Dimensions: 3800 x 2100 px (304m x 168m).
 * Directly inspired by Reference #2 (1st & 2nd Coast Batteries connected by Central Bridge):
 * - Two fortified coastal headlands separated by a wide sea cove
 * - Long Central Stone Bridge (tank-capable) + Northern Harbor Catwalk Bridge (infantry flank!)
 * - Iconic Lighthouse, Harbor Cranes, Coastal Bunkers, Enterable Customs Houses, Terraced Batteries
 */
export function buildHarborCoastMission(base: MissionConfig): MissionConfig {
  const width = 3800;
  const height = 2100;

  const roads: MapRoadSpec[] = [
    {
      id: 'r_m4_central_bridge_rd',
      kind: 'boulevard',
      points: [
        { x: 340, y: 1050 },
        { x: 3460, y: 1050 },
      ],
      width: 240,
      hasSidewalks: true,
      label: 'Центральный мост',
    },
    {
      id: 'r_m4_west_ring',
      kind: 'promenade',
      points: [
        { x: 760, y: 280 },
        { x: 760, y: 1820 },
      ],
      width: 175,
      label: '1-я Береговая батарея',
    },
    {
      id: 'r_m4_east_ring',
      kind: 'promenade',
      points: [
        { x: 3040, y: 280 },
        { x: 3040, y: 1820 },
      ],
      width: 175,
      label: '2-я Береговая батарея',
    },
    {
      id: 'r_m4_north_pier',
      kind: 'street',
      points: [
        { x: 760, y: 420 },
        { x: 3040, y: 420 },
      ],
      width: 120,
      label: 'Северный мол',
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_m4_west_bat', name: '1-я Береговая батарея', x: 540, y: 810, w: 460, h: 480, kind: 'plaza' },
    { id: 'd_m4_east_bat', name: '2-я Береговая батарея', x: 2800, y: 810, w: 540, h: 480, kind: 'plaza' },
    { id: 'd_m4_bridge', name: 'Центральный мост', x: 1900, y: 1050, kind: 'landmark' },
    { id: 'd_m4_cove', name: 'Залив Вестпорт', x: 1900, y: 1520, kind: 'water' },
    { id: 'd_m4_lighthouse', name: 'Мыс Маяка', x: 3320, y: 310, kind: 'high_place' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 560, y: 1050 },
        { x: 1900, y: 1050 },
        { x: 3120, y: 1050 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 760, y: 820 },
        { x: 760, y: 420 },
        { x: 1900, y: 420 },
        { x: 3040, y: 420 },
        { x: 3040, y: 860 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // Wide Sea Cove separating West & East Coastal Batteries (Ref #2!)
    { id: 'o4_sea_n', kind: 'water', x: 1470, y: 0, w: 860, h: 350, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Залив Вестпорт' },
    { id: 'o4_bridge_n', kind: 'bridge', x: 1455, y: 350, w: 890, h: 140, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Северный мол' },
    { id: 'o4_sea_mid', kind: 'water', x: 1470, y: 490, w: 860, h: 430, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o4_bridge_main', kind: 'bridge', x: 1450, y: 920, w: 900, h: 260, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Центральный мост' },
    { id: 'o4_sea_s', kind: 'water', x: 1470, y: 1180, w: 860, h: 920, blocksMovement: true, blocksSight: false, grantsCover: false },

    // Elevated Coastal Battery Terraces (West South Battery & East North Lighthouse Terrace)
    { id: 'o4_plat_ws', kind: 'plateau', x: 220, y: 1460, w: 500, h: 460, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Южная батарея' },
    { id: 'o4_ramp_ws', kind: 'ramp', x: 390, y: 1320, w: 165, h: 140, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'south' },
    { id: 'o4_plat_ws_l2', kind: 'plateau', x: 250, y: 1660, w: 240, h: 220, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 2 },
    { id: 'o4_ramp_ws_l2', kind: 'ramp', x: 490, y: 1705, w: 110, h: 130, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, rampFrom: 1, rampTo: 2, rampDir: 'west' },

    { id: 'o4_plat_en', kind: 'plateau', x: 3180, y: 160, w: 480, h: 480, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Мыс Маяка' },
    { id: 'o4_ramp_en', kind: 'ramp', x: 3320, y: 640, w: 170, h: 145, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north' },

    { id: 'o4_plat_es', kind: 'plateau', x: 2560, y: 1470, w: 520, h: 450, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Артиллерийская площадка' },
    { id: 'o4_ramp_es', kind: 'ramp', x: 2740, y: 1330, w: 165, h: 140, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'south' },

    // West Headland Structures (1st Coast Battery)
    { id: 'o4_w_bunker_n', kind: 'building', x: 360, y: 160, w: 220, h: 160, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'bunker', label: 'Северный каземат' },
    { id: 'o4_w_customs', kind: 'building', x: 960, y: 540, w: 210, h: 185, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 2, archStyle: 'warehouse', label: 'Береговая казарма' },
    { id: 'o4_w_crane', kind: 'building', x: 1250, y: 575, w: 120, h: 120, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'crane', isLandmark: true, label: 'Портовый кран (Зап.)' },
    { id: 'o4_w_store_s', kind: 'building', x: 960, y: 1310, w: 230, h: 185, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Склад боеприпасов' },
    { id: 'o4_w_house_s', kind: 'building', x: 980, y: 1680, w: 260, h: 190, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'townhouse', facadeTint: 0xe6e0d2, label: 'Капитанский дом' },
    { id: 'o4_w_tower', kind: 'tower', x: 1295, y: 1290, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Сигнальная вышка (2-й эт.)' },

    // East Headland Structures (2nd Coast Battery & Customs Pier)
    { id: 'o4_lighthouse', kind: 'building', x: 3440, y: 230, w: 125, h: 125, blocksMovement: true, blocksSight: true, grantsCover: true, archStyle: 'lighthouse', elevationLevel: 1, isLandmark: true, label: 'Маяк Вестпорта' },
    { id: 'o4_e_customs', kind: 'building', x: 2560, y: 540, w: 225, h: 185, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 2, archStyle: 'warehouse', label: 'Таможенный склад' },
    { id: 'o4_e_crane', kind: 'building', x: 2390, y: 1300, w: 120, h: 120, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'crane', isLandmark: true, label: 'Портовый кран (Вост.)' },
    { id: 'o4_e_bunker_n', kind: 'building', x: 2575, y: 140, w: 220, h: 155, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'bunker', label: 'Восточный дот' },
    { id: 'o4_e_house_e1', kind: 'building', x: 3420, y: 840, w: 250, h: 195, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', facadeTint: 0xe9e4d7, label: 'Управление порта' },
    { id: 'o4_e_house_e2', kind: 'building', x: 3420, y: 1180, w: 250, h: 195, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', facadeTint: 0xdad5c7, label: 'Пакгауз таможни' },
    { id: 'o4_e_ruin', kind: 'building', x: 3250, y: 1570, w: 240, h: 185, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade', label: 'Разбитый причал' },
    { id: 'o4_e_tower', kind: 'tower', x: 2415, y: 740, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'east', label: 'Портовая вышка (2-й эт.)' },

    // Bridge Approach & Headland Barricades, Explosive Barrels, Crates
    { id: 'o4_sb_br1', kind: 'sandbag', x: 1365, y: 955, w: 28, h: 86, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o4_sb_br2', kind: 'sandbag', x: 2410, y: 1065, w: 28, h: 86, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o4_sb_e1', kind: 'sandbag', x: 2830, y: 925, w: 28, h: 115, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o4_sb_e2', kind: 'sandbag', x: 2830, y: 1085, w: 28, h: 115, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 90, maxHp: 90 },
    { id: 'o4_barrel1', kind: 'barrel', x: 2435, y: 945, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Бочки с нефтью' },
    { id: 'o4_barrel2', kind: 'barrel', x: 2745, y: 895, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Портовый этерит' },
    { id: 'o4_crate1', kind: 'crate', x: 2410, y: 385, w: 48, h: 42, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, isWooden: true, hp: 55, maxHp: 55, label: 'Морские контейнеры' },
  ];

  const enemyPos: Record<string, { x: number; y: number; facing: number }> = {
    e4h_scout_1: { x: 1940, y: 420, facing: Math.PI },
    e4h_shock_1: { x: 2095, y: 1085, facing: Math.PI },
    e4h_lancer_1: { x: 2740, y: 1620, facing: Math.PI },
    e4h_car: { x: 2680, y: 1050, facing: Math.PI },
    e4h_sniper_1: { x: 3320, y: 410, facing: Math.PI },
    e4h_commander: { x: 3110, y: 1050, facing: Math.PI },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_m4h_pier_cargo') return { ...s, x: 470, y: 1660, elevation: 1 };
    if (s.id === 'sec_m4h_lighthouse_log') return { ...s, x: 3310, y: 260, elevation: 1 };
    return s;
  });

  const playerSpawns: MissionConfig['playerSpawns'] = [
    { characterId: 'viktor', x: 540, y: 1050, facing: 0 },
    { characterId: 'alisa', x: 640, y: 920, facing: 0 },
    { characterId: 'roland', x: 640, y: 1180, facing: 0 },
    { characterId: 'elena', x: 440, y: 945, facing: 0 },
    { characterId: 'martha', x: 440, y: 1155, facing: 0 },
    { characterId: 'edelweiss', x: 750, y: 1050, facing: 0 },
  ];

  const camps: MissionConfig['camps'] = [
    { id: 'c4h_home', name: 'Береговая батарея', x: 325, y: 1050, radius: 70, owner: 'ardenna', isObjective: false },
    { id: 'c4h_enemy', name: 'Таможенный пирс', x: 3175, y: 1050, radius: 78, owner: 'imperial', isObjective: true },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 22,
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
