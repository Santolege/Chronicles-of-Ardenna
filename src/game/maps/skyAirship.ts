import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Chapter XII — Stratospheric Airship «Valkyria-Zenith» (`m12_sky_airship`)
 * Dimensions: 3000 x 1450 px (240m x 116m).
 * Distinct tapered Zeppelin upper armored flight deck & suspended reactor skywalks:
 * - Flanking stratospheric cloud abysses (`chasm`) framing tapered bow/stern hull silhouette
 * - Aft Drop-Hangar Bay, Twin Winged Engine Nacelles connected by wide steel skywalks,
 *   Central Aetherite Reactor Core Gallery, and Elevated Forward Command Gondola Deck (Level 1)
 * - Wide unobstructed armored catwalks so Edelweiss-IV and Boss Zenith-Omega maneuver smoothly
 */
export function buildSkyAirshipMission(base: MissionConfig): MissionConfig {
  const width = 3000;
  const height = 1450;

  const roads: MapRoadSpec[] = [
    {
      id: 'r_m12_spine_deck',
      kind: 'boulevard',
      points: [
        { x: 180, y: 725 },
        { x: 2820, y: 725 },
      ],
      width: 265,
      label: 'Центральный килевой проспект',
    },
    {
      id: 'r_m12_port_skywalk',
      kind: 'street',
      points: [
        { x: 640, y: 725 },
        { x: 640, y: 315 },
        { x: 2240, y: 315 },
        { x: 2240, y: 725 },
      ],
      width: 175,
      label: 'Левая небесная галерея',
    },
    {
      id: 'r_m12_starboard_skywalk',
      kind: 'street',
      points: [
        { x: 640, y: 725 },
        { x: 640, y: 1135 },
        { x: 2240, y: 1135 },
        { x: 2240, y: 725 },
      ],
      width: 175,
      label: 'Правая небесная галерея',
    },
    {
      id: 'r_m12_reactor_cross',
      kind: 'street',
      points: [
        { x: 1460, y: 315 },
        { x: 1460, y: 1135 },
      ],
      width: 185,
      label: 'Реакторный переход',
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_m12_hangar', name: 'Кормовой десантный ангар', x: 190, y: 495, w: 460, h: 460, kind: 'plaza' },
    { id: 'd_m12_reactor', name: 'Зал Этеритового Реактора', x: 1220, y: 485, w: 500, h: 480, kind: 'plaza' },
    { id: 'd_m12_gondola', name: 'Носовая гондола «Зенита»', x: 2360, y: 465, w: 480, h: 520, kind: 'plaza' },
    { id: 'd_m12_abyss_n', name: 'Облачная бездна · 4200м', x: 1500, y: 80, kind: 'water' },
    { id: 'd_m12_abyss_s', name: 'Стратосферный обрыв', x: 1500, y: 1370, kind: 'water' },
    { id: 'd_m12_upper', name: 'Верхний реакторный ярус (Выс. 1)', x: 1860, y: 310, kind: 'high_place' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 420, y: 725 },
        { x: 1460, y: 725 },
        { x: 2660, y: 725 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 640, y: 580 },
        { x: 640, y: 315 },
        { x: 2240, y: 315 },
        { x: 2240, y: 615 },
      ],
    },
    {
      color: 'ardenna',
      dashed: true,
      points: [
        { x: 640, y: 870 },
        { x: 640, y: 1135 },
        { x: 2240, y: 1135 },
        { x: 2240, y: 835 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // ── TAPERED ZEPPELIN CLOUD ABYSSES (DISTINCT SILHOUETTE FROM M11!) ────
    { id: 'o12_abyss_nw', kind: 'chasm', x: 0, y: 0, w: 480, h: 390, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Небесная пропасть (корма С.)' },
    { id: 'o12_abyss_sw', kind: 'chasm', x: 0, y: 1060, w: 480, h: 390, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Небесная пропасть (корма Ю.)' },
    { id: 'o12_abyss_n', kind: 'chasm', x: 480, y: 0, w: 2040, h: 155, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Море облаков (левый борт)' },
    { id: 'o12_abyss_s', kind: 'chasm', x: 480, y: 1295, w: 2040, h: 155, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Море облаков (правый борт)' },
    { id: 'o12_abyss_ne', kind: 'chasm', x: 2520, y: 0, w: 480, h: 365, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Носовой обрыв С.' },
    { id: 'o12_abyss_se', kind: 'chasm', x: 2520, y: 1085, w: 480, h: 365, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Носовой обрыв Ю.' },

    // ── INTERNAL HULL CUTOUT CHASMS SPANNED BY SUSPENDED SKYWALK BRIDGES ──
    { id: 'o12_gap_nw', kind: 'chasm', x: 830, y: 455, w: 420, h: 115, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Турбинный пролёт С.' },
    { id: 'o12_gap_sw', kind: 'chasm', x: 830, y: 880, w: 420, h: 115, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Турбинный пролёт Ю.' },

    // ── ELEVATED REACTOR CATWALK TERRACES (Level 1) ───────────────────────
    { id: 'o12_plat_n', kind: 'plateau', x: 1690, y: 195, w: 420, h: 250, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Северная гондола турбин' },
    { id: 'o12_ramp_nw', kind: 'ramp', x: 1565, y: 245, w: 125, h: 150, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'east' },
    { id: 'o12_ramp_ne', kind: 'ramp', x: 2110, y: 245, w: 125, h: 150, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'west' },

    { id: 'o12_plat_s', kind: 'plateau', x: 1690, y: 1005, w: 420, h: 250, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Южная гондола турбин' },
    { id: 'o12_ramp_sw', kind: 'ramp', x: 1565, y: 1055, w: 125, h: 150, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'east' },
    { id: 'o12_ramp_se', kind: 'ramp', x: 2110, y: 1055, w: 125, h: 150, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'west' },

    // ── AIRSHIP TURBINE NACELLES, REACTOR PYLONS & COMMAND GONDOLA ────────
    { id: 'o12_nacelle_nw', kind: 'building', x: 960, y: 175, w: 230, h: 105, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'south', floors: 2, stories: 2, archStyle: 'factory_hall', isLandmark: true, label: 'Левая гондола двигателя' },
    { id: 'o12_nacelle_sw', kind: 'building', x: 960, y: 1170, w: 230, h: 105, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'north', floors: 2, stories: 2, archStyle: 'factory_hall', isLandmark: true, label: 'Правая гондола двигателя' },
    { id: 'o12_reactor_n', kind: 'building', x: 1685, y: 495, w: 175, h: 115, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'blast_furnace', isLandmark: true, label: 'Конденсатор Этерита С.' },
    { id: 'o12_reactor_s', kind: 'building', x: 1685, y: 840, w: 175, h: 115, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'blast_furnace', isLandmark: true, label: 'Конденсатор Этерита Ю.' },
    { id: 'o12_reactor_core', kind: 'building', x: 2820, y: 420, w: 140, h: 610, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'palace', isLandmark: true, label: 'Главный этеритовый реактор «Зенита»' },

    // Climbable Airship Mast Towers, Cover & Explosive Gas/Aether Canisters
    { id: 'o12_tower_w', kind: 'tower', x: 1280, y: 490, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'east', label: 'Килевая вышка (2-й эт.)' },
    { id: 'o12_tower_e', kind: 'tower', x: 2050, y: 880, w: 78, h: 78, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'west', label: 'Реакторный пост (2-й эт.)' },
    { id: 'o12_sb1', kind: 'sandbag', x: 1140, y: 665, w: 28, h: 120, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o12_sb2', kind: 'sandbag', x: 1975, y: 665, w: 28, h: 120, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 100, maxHp: 100 },
    { id: 'o12_barrel1', kind: 'barrel', x: 1405, y: 615, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Баллоны несущего газа' },
    { id: 'o12_barrel2', kind: 'barrel', x: 1905, y: 815, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Капсулы этерита' },
    { id: 'o12_barrel3', kind: 'barrel', x: 2335, y: 615, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Резервуар реактора' },
  ];

  const enemyPos: Record<string, { x: number; y: number; facing: number; elevation?: number }> = {
    e12_sky_scout: { x: 1210, y: 340, facing: Math.PI },
    e12_sky_eng: { x: 1210, y: 1110, facing: Math.PI },
    e12_sky_guard_n: { x: 1860, y: 315, facing: Math.PI, elevation: 1 },
    e12_sky_lancer_s: { x: 1860, y: 1135, facing: Math.PI, elevation: 1 },
    e12_sky_sniper: { x: 2390, y: 475, facing: Math.PI },
    e12_sky_valk: { x: 2390, y: 975, facing: Math.PI },
    e12_boss_zenith: { x: 2515, y: 725, facing: Math.PI },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing, ...(p.elevation !== undefined ? { elevation: p.elevation } : {}) } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_m12_aether_core') return { ...s, x: 2010, y: 315, elevation: 1 };
    if (s.id === 'sec_m12_sky_logbook') return { ...s, x: 2010, y: 1135, elevation: 1 };
    return s;
  });

  const playerSpawns: MissionConfig['playerSpawns'] = [
    { characterId: 'viktor', x: 350, y: 725, facing: 0 },
    { characterId: 'alisa', x: 430, y: 585, facing: 0 },
    { characterId: 'roland', x: 430, y: 865, facing: 0 },
    { characterId: 'elena', x: 280, y: 615, facing: 0 },
    { characterId: 'martha', x: 280, y: 835, facing: 0 },
    { characterId: 'edelweiss', x: 525, y: 725, facing: 0 },
  ];

  const camps: MissionConfig['camps'] = [
    { id: 'c12_home', name: 'Десантный шлюз', x: 175, y: 725, radius: 70, owner: 'ardenna', isObjective: false },
    { id: 'c12_enemy', name: 'Капитанская гондола «Зенита»', x: 2700, y: 725, radius: 78, owner: 'imperial', isObjective: false },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 4200,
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
