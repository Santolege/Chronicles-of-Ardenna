import { MAP_GEOMETRY_VERSION } from '../worldScale';
import type {
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MapTacticalArrow,
  MissionConfig,
} from '../types';

/**
 * Chapter X — Storming of Eisengrad Capital (`m10_eisengrad_capital`)
 * Dimensions: 3800 x 4400 px (304m x 352m).
 * Grand Imperial Metropolis — 66 individual buildings & monumental landmarks:
 * - Grand Imperial Avenue with central tramline from Triumphal Arch (South) to Palace Square (North)
 * - Imperial Palace (grand domed landmark), Twin-Spire Cathedral, City Hall, Clock Tower, 2 Fountains, Triumphal Arch pylons
 * - East-West Imperial Canal with 3 wide ceremonial stone bridges
 * - Imperial Park, War-Torn Ruined Quarters, Elevated Ministry Terrace (Level 1), 6 enterable corner buildings, narrow 86px capital alleys
 */
export function buildEisengradCapitalMission(base: MissionConfig): MissionConfig {
  const width = 3800;
  const height = 4400;

  const roads: MapRoadSpec[] = [
    {
      id: 'r_m10_imperial_ave',
      kind: 'boulevard',
      points: [
        { x: 1900, y: 420 },
        { x: 1900, y: 4260 },
      ],
      width: 320,
      hasSidewalks: true,
      label: 'Имперский проспект',
    },
    {
      id: 'r_m10_tram_line',
      kind: 'tram_line',
      points: [
        { x: 1900, y: 680 },
        { x: 1900, y: 4160 },
      ],
      width: 82,
      label: 'Столичная трамвайная линия',
    },
    {
      id: 'r_m10_west_blvd',
      kind: 'boulevard',
      points: [
        { x: 760, y: 480 },
        { x: 760, y: 4040 },
      ],
      width: 210,
      hasSidewalks: true,
      label: 'Проспект Министерств',
    },
    {
      id: 'r_m10_east_blvd',
      kind: 'boulevard',
      points: [
        { x: 3040, y: 480 },
        { x: 3040, y: 4040 },
      ],
      width: 210,
      hasSidewalks: true,
      label: 'Соборный проспект',
    },
    {
      id: 'r_m10_north_ring',
      kind: 'street',
      points: [
        { x: 220, y: 1220 },
        { x: 3580, y: 1220 },
      ],
      width: 190,
      hasSidewalks: true,
      label: 'Дворцовое кольцо',
    },
    {
      id: 'r_m10_mid_ring',
      kind: 'street',
      points: [
        { x: 220, y: 2740 },
        { x: 3580, y: 2740 },
      ],
      width: 190,
      hasSidewalks: true,
      label: 'Центральный бульвар',
    },
    {
      id: 'r_m10_south_ring',
      kind: 'street',
      points: [
        { x: 220, y: 3680 },
        { x: 3580, y: 3680 },
      ],
      width: 185,
      hasSidewalks: true,
      label: 'Триумфальное шоссе',
    },
    {
      id: 'r_m10_alley_w',
      kind: 'alley',
      points: [
        { x: 1320, y: 2850 },
        { x: 1320, y: 3570 },
      ],
      width: 86,
      label: 'Министерский переулок',
    },
    {
      id: 'r_m10_alley_e',
      kind: 'alley',
      points: [
        { x: 2480, y: 2850 },
        { x: 2480, y: 3570 },
      ],
      width: 86,
      label: 'Гвардейский переулок',
    },
  ];

  const districts: MapDistrictZone[] = [
    { id: 'd_m10_palace', name: 'Дворцовый ансамбль', x: 1320, y: 360, w: 1160, h: 680, kind: 'plaza' },
    { id: 'd_m10_fountain', name: 'Площадь Короны', x: 1460, y: 2450, w: 880, h: 560, kind: 'plaza' },
    { id: 'd_m10_canal', name: 'Имперский канал', x: 1900, y: 2010, kind: 'water' },
    { id: 'd_m10_park', name: 'Императорский сад', x: 200, y: 2880, w: 420, h: 660, kind: 'park' },
    { id: 'd_m10_terrace', name: 'Терраса Министерства (Выс. 1)', x: 380, y: 760, kind: 'high_place' },
    { id: 'd_m10_ruins', name: 'Разрушенный квартал Юга', x: 3350, y: 3180, kind: 'district' },
  ];

  const tacticalArrows: MapTacticalArrow[] = [
    {
      color: 'ardenna',
      points: [
        { x: 1900, y: 4040 },
        { x: 1900, y: 2740 },
        { x: 1900, y: 2010 },
        { x: 1900, y: 820 },
      ],
    },
    {
      color: 'ardenna',
      points: [
        { x: 1620, y: 3940 },
        { x: 760, y: 3680 },
        { x: 760, y: 2010 },
        { x: 760, y: 1220 },
        { x: 1580, y: 1220 },
      ],
    },
    {
      color: 'ardenna',
      dashed: true,
      points: [
        { x: 2180, y: 3940 },
        { x: 3040, y: 3680 },
        { x: 3040, y: 2010 },
        { x: 3040, y: 1220 },
        { x: 2220, y: 1220 },
      ],
    },
  ];

  const obstacles: MapObstacle[] = [
    // ── EAST-WEST IMPERIAL CANAL (y: 1930 .. 2090) WITH 3 CEREMONIAL BRIDGES
    { id: 'o10_canal_1', kind: 'water', x: 0, y: 1930, w: 645, h: 160, blocksMovement: true, blocksSight: false, grantsCover: false, label: 'Имперский канал' },
    { id: 'o10_bridge_w', kind: 'bridge', x: 645, y: 1915, w: 230, h: 190, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Мост Министерств' },
    { id: 'o10_canal_2', kind: 'water', x: 875, y: 1930, w: 855, h: 160, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o10_bridge_c', kind: 'bridge', x: 1730, y: 1915, w: 340, h: 190, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Большой Императорский мост' },
    { id: 'o10_canal_3', kind: 'water', x: 2070, y: 1930, w: 855, h: 160, blocksMovement: true, blocksSight: false, grantsCover: false },
    { id: 'o10_bridge_e', kind: 'bridge', x: 2925, y: 1915, w: 230, h: 190, blocksMovement: false, blocksSight: false, grantsCover: false, label: 'Соборный мост' },
    { id: 'o10_canal_4', kind: 'water', x: 3155, y: 1930, w: 645, h: 160, blocksMovement: true, blocksSight: false, grantsCover: false },

    // ── ELEVATED MINISTRY TERRACE (Level 1, NW) ───────────────────────────
    { id: 'o10_plat_nw', kind: 'plateau', x: 140, y: 520, w: 465, h: 520, blocksMovement: false, blocksSight: false, grantsCover: false, elevationLevel: 1, label: 'Терраса Министерства' },
    { id: 'o10_ramp_nw_s', kind: 'ramp', x: 290, y: 1040, w: 160, h: 90, blocksMovement: false, blocksSight: false, grantsCover: false, rampFrom: 0, rampTo: 1, rampDir: 'north' },

    // ── MONUMENTAL CAPITAL LANDMARKS (8 landmarks) ────────────────────────
    { id: 'o10_palace', kind: 'building', x: 1410, y: 80, w: 980, h: 250, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'palace', isLandmark: true, label: 'Императорский дворец Айзенграда' },
    { id: 'o10_cathedral', kind: 'building', x: 3255, y: 160, w: 380, h: 660, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'cathedral', isLandmark: true, label: 'Имперский собор Короны' },
    { id: 'o10_ministry_hq', kind: 'building', x: 930, y: 200, w: 340, h: 235, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'city_hall', isLandmark: true, label: 'Военное министерство' },
    { id: 'o10_clock_tower', kind: 'building', x: 2645, y: 220, w: 120, h: 120, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'clock_tower', isLandmark: true, label: 'Имперская башня курантов' },
    { id: 'o10_fountain_n', kind: 'building', x: 1855, y: 955, w: 90, h: 90, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'fountain', isLandmark: true, label: 'Дворцовый фонтан' },
    { id: 'o10_fountain_c', kind: 'building', x: 1855, y: 2695, w: 90, h: 90, blocksMovement: true, blocksSight: false, grantsCover: true, archStyle: 'fountain', isLandmark: true, label: 'Фонтан Короны' },
    { id: 'o10_arch_w', kind: 'building', x: 1550, y: 3845, w: 155, h: 140, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'archway', isLandmark: true, label: 'Западный пилон Триумфальной арки' },
    { id: 'o10_arch_e', kind: 'building', x: 2095, y: 3845, w: 155, h: 140, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'archway', isLandmark: true, label: 'Восточный пилон Триумфальной арки' },

    // ── ZONE 1: NORTH PALACE QUARTER (y: 160 .. 1100, 10 buildings) ───────
    { id: 'o10_n_w1', kind: 'building', x: 140, y: 150, w: 460, h: 265, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe6dbc4, label: 'Дипломатический корпус' },
    { id: 'o10_n_mw1', kind: 'building', x: 930, y: 500, w: 340, h: 245, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xdccdb4 },
    { id: 'o10_n_mw2', kind: 'building', x: 930, y: 805, w: 340, h: 265, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'east', floors: 2, stories: 3, archStyle: 'townhouse', facadeTint: 0xe8dfd0, label: 'Генштаб Империи' },
    { id: 'o10_n_me1', kind: 'building', x: 2530, y: 420, w: 345, h: 295, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe3d6be, label: 'Казначейство Айзенграда' },
    { id: 'o10_n_me2', kind: 'building', x: 2530, y: 785, w: 345, h: 285, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'west', floors: 2, stories: 3, archStyle: 'townhouse', facadeTint: 0xd8cab0, label: 'Гвардейская канцелярия' },
    { id: 'o10_n_e1', kind: 'building', x: 3255, y: 880, w: 380, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe6dac4, label: 'Дом Капитула' },

    // ── ZONE 2: NORTH-OF-CANAL GRAND BOULEVARD BLOCKS (y: 1350 .. 1860, 16 buildings)
    { id: 'o10_nc_w1', kind: 'building', x: 140, y: 1355, w: 225, h: 230, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe2d4bc },
    { id: 'o10_nc_w2', kind: 'building', x: 395, y: 1355, w: 215, h: 230, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xd9cbb1 },
    { id: 'o10_nc_w3', kind: 'building', x: 140, y: 1625, w: 225, h: 235, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe8e0cf },
    { id: 'o10_nc_w4', kind: 'building', x: 395, y: 1625, w: 215, h: 235, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xddd0b8 },

    { id: 'o10_nc_mw1', kind: 'building', x: 925, y: 1355, w: 360, h: 230, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe6dac3, label: 'Имперская опера' },
    { id: 'o10_nc_mw2', kind: 'building', x: 1330, y: 1355, w: 345, h: 230, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xdacbb2 },
    { id: 'o10_nc_mw3', kind: 'building', x: 925, y: 1625, w: 360, h: 235, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe4d7bf },
    { id: 'o10_nc_mw4', kind: 'building', x: 1330, y: 1625, w: 345, h: 235, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'east', floors: 2, stories: 4, archStyle: 'townhouse', facadeTint: 0xe9e1cf, label: 'Отель «Айзенград»' },

    { id: 'o10_nc_me1', kind: 'building', x: 2125, y: 1355, w: 345, h: 230, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe0d2b8 },
    { id: 'o10_nc_me2', kind: 'building', x: 2515, y: 1355, w: 360, h: 230, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe6d9c2, label: 'Музей Военной Славы' },
    { id: 'o10_nc_me3', kind: 'building', x: 2125, y: 1625, w: 345, h: 235, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'west', floors: 2, stories: 4, archStyle: 'townhouse', facadeTint: 0xdcccb3, label: 'Имперский банк' },
    { id: 'o10_nc_me4', kind: 'building', x: 2515, y: 1625, w: 360, h: 235, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe5d8c1 },

    { id: 'o10_nc_e1', kind: 'building', x: 3190, y: 1355, w: 225, h: 230, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xddd0b7 },
    { id: 'o10_nc_e2', kind: 'building', x: 3445, y: 1355, w: 215, h: 230, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe7dcc7 },
    { id: 'o10_nc_e3', kind: 'building', x: 3190, y: 1625, w: 225, h: 235, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xd9cbb1 },
    { id: 'o10_nc_e4', kind: 'building', x: 3445, y: 1625, w: 215, h: 235, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade' },

    // ── ZONE 3: SOUTH-OF-CANAL CENTRAL QUARTER (y: 2150 .. 2600, 12 buildings)
    { id: 'o10_sc_w1', kind: 'building', x: 140, y: 2160, w: 225, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe4d7bf },
    { id: 'o10_sc_w2', kind: 'building', x: 395, y: 2160, w: 215, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xdacbb2 },
    { id: 'o10_sc_w3', kind: 'building', x: 140, y: 2405, w: 470, h: 200, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe7dcc7, label: 'Университет Айзенграда' },

    { id: 'o10_sc_mw1', kind: 'building', x: 925, y: 2160, w: 350, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xdfd1b8 },
    { id: 'o10_sc_mw2', kind: 'building', x: 1320, y: 2160, w: 340, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe6dac3 },
    { id: 'o10_sc_mw3', kind: 'building', x: 925, y: 2405, w: 350, h: 200, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xd7c8ae },

    { id: 'o10_sc_me1', kind: 'building', x: 2140, y: 2160, w: 340, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe4d6be },
    { id: 'o10_sc_me2', kind: 'building', x: 2525, y: 2160, w: 350, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xddd0b7 },
    { id: 'o10_sc_me3', kind: 'building', x: 2525, y: 2405, w: 350, h: 200, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe8e0cf },

    { id: 'o10_sc_e1', kind: 'building', x: 3190, y: 2160, w: 225, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe2d4bc },
    { id: 'o10_sc_e2', kind: 'building', x: 3445, y: 2160, w: 215, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade' },
    { id: 'o10_sc_e3', kind: 'building', x: 3190, y: 2405, w: 470, h: 200, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xd9cbb1, label: 'Восточная галерея' },

    // ── ZONE 4: ALLEY & WAR-TORN QUARTER (y: 2880 .. 3540, 14 buildings) ──
    { id: 'o10_al_mw1', kind: 'building', x: 925, y: 2885, w: 335, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe4d7bf },
    { id: 'o10_al_mw2', kind: 'building', x: 1380, y: 2885, w: 295, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'east', floors: 2, stories: 3, archStyle: 'townhouse', facadeTint: 0xdccdb3, label: 'Доходный дом Короны' },
    { id: 'o10_al_mw3', kind: 'building', x: 925, y: 3240, w: 335, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe8dfd0 },
    { id: 'o10_al_mw4', kind: 'building', x: 1380, y: 3240, w: 295, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade', label: 'Разбитое кафе' },

    { id: 'o10_al_me1', kind: 'building', x: 2125, y: 2885, w: 295, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, enterable: true, doorSide: 'west', floors: 2, stories: 3, archStyle: 'townhouse', facadeTint: 0xe3d5bd, label: 'Книжный пассаж' },
    { id: 'o10_al_me2', kind: 'building', x: 2540, y: 2885, w: 335, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xd8cab0 },
    { id: 'o10_al_me3', kind: 'building', x: 2125, y: 3240, w: 295, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe6dac4 },
    { id: 'o10_al_me4', kind: 'building', x: 2540, y: 3240, w: 335, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade' },

    { id: 'o10_al_e1', kind: 'building', x: 3195, y: 2885, w: 220, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade', label: 'Руины казарм' },
    { id: 'o10_al_e2', kind: 'building', x: 3445, y: 2885, w: 215, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xdacbb2 },
    { id: 'o10_al_e3', kind: 'building', x: 3195, y: 3240, w: 220, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe4d7bf },
    { id: 'o10_al_e4', kind: 'building', x: 3445, y: 3240, w: 215, h: 300, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'ruined_facade' },

    // ── ZONE 5: SOUTHERN TRIUMPHAL APPROACH (y: 3825 .. 4260, 12 buildings)
    { id: 'o10_s_w1', kind: 'building', x: 140, y: 3835, w: 225, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe3d6be },
    { id: 'o10_s_w1b', kind: 'building', x: 395, y: 3835, w: 215, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xd9cbb1 },
    { id: 'o10_s_w2', kind: 'building', x: 140, y: 4080, w: 470, h: 205, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Южные склады' },
    { id: 'o10_s_mw1', kind: 'building', x: 925, y: 3835, w: 255, h: 205, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xdccdb3 },
    { id: 'o10_s_mw1b', kind: 'building', x: 1210, y: 3835, w: 255, h: 205, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xe8e0cf },
    { id: 'o10_s_mw2', kind: 'building', x: 925, y: 4080, w: 540, h: 205, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe7dcc7 },
    { id: 'o10_s_me1', kind: 'building', x: 2335, y: 3835, w: 255, h: 205, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 4, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xe2d5bd },
    { id: 'o10_s_me1b', kind: 'building', x: 2620, y: 3835, w: 255, h: 205, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xd8cab0 },
    { id: 'o10_s_me2', kind: 'building', x: 2335, y: 4080, w: 540, h: 205, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'gabled', facadeTint: 0xd8cab0 },
    { id: 'o10_s_e1', kind: 'building', x: 3195, y: 3835, w: 220, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'pitched', facadeTint: 0xe5d8c2 },
    { id: 'o10_s_e1b', kind: 'building', x: 3445, y: 3835, w: 215, h: 210, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 3, archStyle: 'townhouse', roofStyle: 'mansard', facadeTint: 0xddd0b7 },
    { id: 'o10_s_e2', kind: 'building', x: 3195, y: 4080, w: 465, h: 205, blocksMovement: true, blocksSight: true, grantsCover: true, stories: 2, archStyle: 'warehouse', label: 'Трамвайное депо' },

    // Climbable Capital Towers, Street Barricades, Explosive Barrels, Park Grass
    { id: 'o10_tower_w', kind: 'tower', x: 1550, y: 2495, w: 80, h: 80, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'south', label: 'Наблюдательная вышка (2-й эт.)' },
    { id: 'o10_tower_e', kind: 'tower', x: 2210, y: 1095, w: 80, h: 80, blocksMovement: true, blocksSight: false, grantsCover: true, ladderSide: 'south', label: 'Дворцовый пост (2-й эт.)' },
    { id: 'o10_sb1', kind: 'sandbag', x: 1790, y: 2945, w: 220, h: 28, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o10_sb2', kind: 'sandbag', x: 1790, y: 2245, w: 220, h: 28, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 95, maxHp: 95 },
    { id: 'o10_sb3', kind: 'sandbag', x: 1790, y: 1470, w: 220, h: 28, blocksMovement: true, blocksSight: false, grantsCover: true, destructibleByTank: true, destructibleByFire: true, hp: 100, maxHp: 100 },
    { id: 'o10_barrel1', kind: 'barrel', x: 2015, y: 2855, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Запас этерита' },
    { id: 'o10_barrel2', kind: 'barrel', x: 1745, y: 1380, w: 36, h: 36, blocksMovement: true, blocksSight: false, grantsCover: false, destructibleByTank: true, destructibleByFire: true, explosive: true, hp: 35, maxHp: 35, label: 'Топливо гвардии' },
    { id: 'o10_grass_park', kind: 'grass', x: 230, y: 2925, w: 350, h: 550, blocksMovement: false, blocksSight: false, grantsCover: true, label: 'Императорский сад' },
  ];

  const enemyPos: Record<string, { x: number; y: number; facing: number; elevation?: number }> = {
    e10_scout: { x: 1900, y: 2845, facing: Math.PI * 0.5 },
    e10_guard_n: { x: 760, y: 2220, facing: Math.PI * 0.5 },
    e10_guard_s: { x: 3040, y: 2220, facing: Math.PI * 0.5 },
    e10_lancer: { x: 1755, y: 1620, facing: Math.PI * 0.5 },
    e10_sniper: { x: 360, y: 780, facing: Math.PI * 0.4, elevation: 1 },
    e10_valkyria_prime: { x: 2145, y: 1035, facing: Math.PI * 0.5 },
    e10_boss_emperor: { x: 1900, y: 740, facing: Math.PI * 0.5 },
  };

  const enemies = base.enemies.map((e) => {
    const p = enemyPos[e.id];
    return p ? { ...e, x: p.x, y: p.y, facing: p.facing, ...(p.elevation !== undefined ? { elevation: p.elevation } : {}) } : e;
  });

  const secrets = base.secrets.map((s) => {
    if (s.id === 'sec_m10_ministry_vault') return { ...s, x: 465, y: 640, elevation: 1 };
    if (s.id === 'sec_m10_palace_relic') return { ...s, x: 390, y: 3180, elevation: 0 };
    return s;
  });

  const playerSpawns: MissionConfig['playerSpawns'] = [
    { characterId: 'viktor', x: 1805, y: 4045, facing: -Math.PI * 0.5 },
    { characterId: 'alisa', x: 1690, y: 4020, facing: -Math.PI * 0.5 },
    { characterId: 'roland', x: 2110, y: 4020, facing: -Math.PI * 0.5 },
    { characterId: 'elena', x: 1720, y: 4145, facing: -Math.PI * 0.5 },
    { characterId: 'martha', x: 2080, y: 4145, facing: -Math.PI * 0.5 },
    { characterId: 'edelweiss', x: 1900, y: 3960, facing: -Math.PI * 0.5 },
  ];

  const camps: MissionConfig['camps'] = [
    { id: 'c10_home', name: 'Триумфальная арка', x: 1900, y: 4235, radius: 74, owner: 'ardenna', isObjective: false },
    { id: 'c10_enemy', name: 'Дворцовая площадь', x: 1900, y: 540, radius: 82, owner: 'imperial', isObjective: false },
  ];

  return {
    ...base,
    mapGeometryVersion: MAP_GEOMETRY_VERSION,
    width,
    height,
    baseAltitudeM: 120,
    parTurns: 9,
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
