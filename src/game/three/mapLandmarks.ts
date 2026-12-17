import * as THREE from 'three';
import type { BattleState, MissionTheme } from '../types';
import type { ProceduralTexturePack } from './textures';
import {
  mergeStaticGroupByMaterial,
  type ArchitectureSharedResources,
} from './architecture';
import { BATTLE_SCALE, worldToThree, type GraphicsQuality } from './webgl';

/**
 * STAGE 5.10 — INDIVIDUAL ARTISTIC DIRECTION & SIGNATURE LANDMARKS FOR ALL 13 MAPS
 *
 * Gives every single one of the 13 Chronicles of Ardenna battlefields an unmistakable,
 * handcrafted European watercolor & anime visual identity without modifying map sizes,
 * obstacle collision footprints, mission objectives, or gameplay rules.
 *
 * 100% deterministic (seeded LCG), strictly draw-call budgeted via static merging and
 * GPU instancing, and cleanly disposable.
 */

export type MapArtId =
  | 'brul_valley'
  | 'brul_quarters'
  | 'vallen_foundry'
  | 'harbor_coast'
  | 'verden_night'
  | 'alpine_snow'
  | 'osthaven_urban'
  | 'aether_ruins'
  | 'iron_bastion'
  | 'eisengrad_capital'
  | 'naval_dreadnought'
  | 'sky_airship'
  | 'schwarzwald_forest';

export const ALL_MAP_ART_IDS: readonly MapArtId[] = [
  'brul_valley',
  'brul_quarters',
  'vallen_foundry',
  'harbor_coast',
  'verden_night',
  'alpine_snow',
  'osthaven_urban',
  'aether_ruins',
  'iron_bastion',
  'eisengrad_capital',
  'naval_dreadnought',
  'sky_airship',
  'schwarzwald_forest',
] as const;

export interface MapArtProfile {
  id: MapArtId;
  title: string;
  accentHex: number;
  horizonStyle: 'valley_hills' | 'historic_town' | 'industrial_stacks' | 'harbor_sea' | 'moonlit_gothic' | 'alpine_peaks' | 'dense_rooftops' | 'ancient_sanctuary' | 'fortress_walls' | 'imperial_skyline' | 'open_ocean' | 'high_altitude_clouds' | 'black_forest';
  signatureElements: readonly string[];
}

export const MAP_ART_PROFILES: Record<MapArtId, MapArtProfile> = {
  brul_valley: {
    id: 'brul_valley',
    title: 'Brul Bridge — European Valley',
    accentHex: 0x7ea858,
    horizonStyle: 'valley_hills',
    signatureElements: ['valley_windmills', 'wildflower_meadows', 'hillside_cottages', 'pasture_fences', 'wooded_valley_hills'],
  },
  brul_quarters: {
    id: 'brul_quarters',
    title: 'Brul Quarters — Historic Market Town',
    accentHex: 0xd9a24b,
    horizonStyle: 'historic_town',
    signatureElements: ['market_fountain', 'vintage_streetcar', 'cafe_terraces', 'festive_bunting', 'market_stalls'],
  },
  vallen_foundry: {
    id: 'vallen_foundry',
    title: 'Vallen Foundry — Industrial Brick Works',
    accentHex: 0xd46a34,
    horizonStyle: 'industrial_stacks',
    signatureElements: ['brick_smokestacks', 'steam_plumes', 'gantry_cranes', 'pipe_bridges', 'coal_hoppers'],
  },
  harbor_coast: {
    id: 'harbor_coast',
    title: 'Harbor Coast — Maritime Port',
    accentHex: 0x3b8ea8,
    horizonStyle: 'harbor_sea',
    signatureElements: ['striped_lighthouse', 'rotating_beacon', 'fishing_boats', 'timber_piers', 'harbor_seagulls'],
  },
  verden_night: {
    id: 'verden_night',
    title: 'Verden Night — Moonlit Gothic Station',
    accentHex: 0x628ec8,
    horizonStyle: 'moonlit_gothic',
    signatureElements: ['watercolor_full_moon', 'victorian_gas_lamps', 'locomotive_steam', 'moonlit_mist', 'station_canopy'],
  },
  alpine_snow: {
    id: 'alpine_snow',
    title: 'Alpine Snow — High Mountain Pass',
    accentHex: 0xa8c8e2,
    horizonStyle: 'alpine_peaks',
    signatureElements: ['snow_capped_peaks', 'sculpted_snowdrifts', 'alpine_timber_chalets', 'granite_boulders', 'chalet_hearth_smoke'],
  },
  osthaven_urban: {
    id: 'osthaven_urban',
    title: 'Osthaven Urban — Courtyards & Arcades',
    accentHex: 0xb87a58,
    horizonStyle: 'dense_rooftops',
    signatureElements: ['alley_arch_bridges', 'courtyard_wells', 'ivy_trellises', 'hanging_laundry', 'dense_chimneys'],
  },
  aether_ruins: {
    id: 'aether_ruins',
    title: 'Aether Ruins — Ancient Crystal Sanctuary',
    accentHex: 0x45d8ea,
    horizonStyle: 'ancient_sanctuary',
    signatureElements: ['fluted_marble_columns', 'broken_arches', 'aetherite_crystals', 'velvet_moss', 'carved_medallions'],
  },
  iron_bastion: {
    id: 'iron_bastion',
    title: 'Iron Bastion — Monumental Fortress',
    accentHex: 0x8b4238,
    horizonStyle: 'fortress_walls',
    signatureElements: ['curtain_walls', 'bastion_towers', 'sweeping_searchlights', 'crimson_banners', 'steel_girders'],
  },
  eisengrad_capital: {
    id: 'eisengrad_capital',
    title: 'Eisengrad Capital — Grand Imperial Capital',
    accentHex: 0xdcb45c,
    horizonStyle: 'imperial_skyline',
    signatureElements: ['gilded_imperial_palace', 'twin_spire_cathedral', 'triumphal_arch', 'palace_gardens', 'bronze_statues', 'canal_balustrades'],
  },
  naval_dreadnought: {
    id: 'naval_dreadnought',
    title: 'Naval Dreadnought — Steel Battleship',
    accentHex: 0x2c6a92,
    horizonStyle: 'open_ocean',
    signatureElements: ['teak_deck_inlays', 'rotating_radar_director', 'funnel_smoke', 'bow_sea_spray', 'life_rings'],
  },
  sky_airship: {
    id: 'sky_airship',
    title: 'Sky Airship — High-Altitude Zeppelin',
    accentHex: 0x72b6e6,
    horizonStyle: 'high_altitude_clouds',
    signatureElements: ['multi_tier_cloud_abyss', 'distant_peaks_through_clouds', 'wind_vapor_trails', 'fluttering_pennants', 'aether_exhaust'],
  },
  schwarzwald_forest: {
    id: 'schwarzwald_forest',
    title: 'Schwarzwald — Ancient European Forest',
    accentHex: 0x3b6e44,
    horizonStyle: 'black_forest',
    signatureElements: ['black_forest_canopy', 'forest_streams', 'ranger_cabins', 'morning_mist_ribbons', 'sunlit_clearings'],
  },
};

export function resolveMapArtId(missionId: string, theme: MissionTheme): MapArtId {
  if (missionId === 'sp_schwarzwald_tanks') return 'schwarzwald_forest';
  switch (theme) {
    case 'valley_bridge':
      return 'brul_valley';
    case 'brul_city':
      return 'brul_quarters';
    case 'foundry_dusk':
      return 'vallen_foundry';
    case 'harbor_coast':
      return 'harbor_coast';
    case 'verden_night':
      return 'verden_night';
    case 'alpine_snow':
      return 'alpine_snow';
    case 'osthaven_urban':
      return 'osthaven_urban';
    case 'aether_ruins':
      return 'aether_ruins';
    case 'iron_bastion':
      return 'iron_bastion';
    case 'eisengrad_capital':
      return 'eisengrad_capital';
    case 'naval_dreadnought':
      return 'naval_dreadnought';
    case 'sky_airship':
      return 'sky_airship';
    default:
      return 'brul_valley';
  }
}

export interface MapLandmarksHandle {
  root: THREE.Group;
  artId: MapArtId;
  profile: MapArtProfile;
  landmarkCount: number;
  update: (elapsed: number, dt: number, cameraPos: THREE.Vector3, nightFactor: number) => void;
  setPerformanceConfig?: (opts: { particleScale: number; waterWaveDetail: number }) => void;
  dispose: () => void;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

interface PuffParticle {
  baseX: number;
  baseY: number;
  baseZ: number;
  riseSpeed: number;
  maxRise: number;
  driftX: number;
  driftZ: number;
  baseScale: number;
  phase: number;
}

/**
 * Builds the Stage 5.10 bespoke artistic landmarks, skyline silhouettes, environmental storytelling
 * structures & gentle ambient animations tailored uniquely to each of the 13 maps.
 */
export function createMapSignatureLandmarksSystem(
  battle: BattleState,
  textures: ProceduralTexturePack,
  archResources: ArchitectureSharedResources,
  sampleGroundY: (wx: number, wz: number) => number,
  quality: GraphicsQuality = 'high',
  isSoftwareGl = false,
): MapLandmarksHandle {
  const artId = resolveMapArtId(battle.missionId, battle.theme);
  const profile = MAP_ART_PROFILES[artId];
  const root = new THREE.Group();
  root.name = `Stage510_MapLandmarks_${artId}`;

  const staticGroup = new THREE.Group();
  staticGroup.name = `Stage510_Static_${artId}`;
  const dynamicGroup = new THREE.Group();
  dynamicGroup.name = `Stage510_Dynamic_${artId}`;
  root.add(dynamicGroup);

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const unitBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const unitCyl = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 10));
  const unitCone = trackGeo(new THREE.ConeGeometry(1, 1, 8));
  const unitSphere = trackGeo(new THREE.SphereGeometry(1, 10, 8));

  const addStaticBox = (
    mat: THREE.Material,
    sx: number,
    sy: number,
    sz: number,
    px: number,
    py: number,
    pz: number,
    ry = 0,
    rx = 0,
    rz = 0,
  ) => {
    const m = new THREE.Mesh(unitBox, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = !isSoftwareGl && quality !== 'low';
    m.receiveShadow = true;
    staticGroup.add(m);
  };

  const addStaticCyl = (
    mat: THREE.Material,
    r: number,
    h: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const m = new THREE.Mesh(unitCyl, mat);
    m.scale.set(r, h, r);
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = !isSoftwareGl && quality !== 'low';
    m.receiveShadow = true;
    staticGroup.add(m);
  };

  const addStaticCone = (
    mat: THREE.Material,
    r: number,
    h: number,
    px: number,
    py: number,
    pz: number,
    ry = 0,
  ) => {
    const m = new THREE.Mesh(unitCone, mat);
    m.scale.set(r, h, r);
    m.position.set(px, py, pz);
    m.rotation.y = ry;
    m.castShadow = !isSoftwareGl && quality !== 'low';
    staticGroup.add(m);
  };

  const addStaticSphere = (
    mat: THREE.Material,
    sx: number,
    sy: number,
    sz: number,
    px: number,
    py: number,
    pz: number,
  ) => {
    const m = new THREE.Mesh(unitSphere, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(px, py, pz);
    m.receiveShadow = true;
    staticGroup.add(m);
  };

  const arenaW = battle.width * BATTLE_SCALE;
  const arenaH = battle.height * BATTLE_SCALE;
  const halfW = arenaW * 0.5;
  const halfH = arenaH * 0.5;
  const rand = makeRng(hashString(`${battle.missionId}:${artId}:s510`));
  const density = quality === 'low' ? 0.5 : quality === 'medium' ? 0.8 : 1.0;

  let landmarkCount = 0;

  // Collision-free placement checker for any in-arena decorative accent
  const isClearOnArena = (wx: number, wz: number, padPx = 36): boolean => {
    const mapX = wx / BATTLE_SCALE + battle.width * 0.5;
    const mapY = wz / BATTLE_SCALE + battle.height * 0.5;
    for (let i = 0; i < battle.obstacles.length; i++) {
      const o = battle.obstacles[i];
      if (mapX >= o.x - padPx && mapX <= o.x + o.w + padPx && mapY >= o.y - padPx && mapY <= o.y + o.h + padPx) {
        return false;
      }
    }
    for (let i = 0; i < battle.camps.length; i++) {
      const c = battle.camps[i];
      if (Math.hypot(mapX - c.x, mapY - c.y) < c.radius + padPx + 24) return false;
    }
    for (let i = 0; i < battle.units.length; i++) {
      const u = battle.units[i];
      if (Math.hypot(mapX - u.x, mapY - u.y) < padPx + 34) return false;
    }
    return true;
  };

  // Shared animation callback registry
  const animators: Array<(elapsed: number, dt: number, camPos: THREE.Vector3, nightFactor: number) => void> = [];
  const tmpDummy = new THREE.Object3D();

  // Helper: Reusable instanced rising steam / smoke plume pool (1 draw call!)
  const steamSources: PuffParticle[] = [];
  let steamColorHex = 0xedeae2;
  let steamOpacity = 0.42;

  const registerSmokeStack = (x: number, y: number, z: number, count: number, maxRise: number, scale: number) => {
    for (let i = 0; i < count; i++) {
      steamSources.push({
        baseX: x,
        baseY: y,
        baseZ: z,
        riseSpeed: 1.6 + rand() * 1.1,
        maxRise,
        driftX: 1.8 + rand() * 1.4,
        driftZ: (rand() - 0.5) * 1.4,
        baseScale: scale * (0.75 + rand() * 0.5),
        phase: (i / Math.max(1, count)) + rand() * 0.12,
      });
    }
  };

  // Helper: Build a detailed European stone windmill with animated sails
  const buildScenicWindmill = (wx: number, wz: number, rotY: number, scale = 1.0) => {
    const gy = sampleGroundY(wx, wz);
    const stoneMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: 0xe2d5ba, roughness: 0.84 }));
    const plinthMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: 0x9b907f, roughness: 0.88 }));
    const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x964b3a, roughness: 0.78 }));
    const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.85 }));
    const sailMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4ead2, roughness: 0.9, side: THREE.DoubleSide }));

    const mill = new THREE.Group();
    mill.position.set(wx, gy - 0.25, wz);
    mill.rotation.y = rotY;
    mill.scale.setScalar(scale);

    const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.8, 3.3, 1.5, 10)), plinthMat);
    plinth.position.y = 0.75;
    const tower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.05, 2.75, 6.2, 10)), stoneMat);
    tower.position.y = 4.5;
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.5, 2.5, 10)), roofMat);
    cap.position.y = 8.8;
    mill.add(plinth, tower, cap);

    const blades = new THREE.Group();
    blades.position.set(2.25, 6.8, 0);
    const axle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.8, 8)), woodMat);
    axle.rotation.z = Math.PI / 2;
    blades.add(axle);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.x = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 4.4, 0.16)), woodMat);
      spar.position.y = 2.2;
      const sail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 3.4, 0.95)), sailMat);
      sail.position.set(0.05, 2.5, 0.45);
      arm.add(spar, sail);
      blades.add(arm);
    }
    mill.add(blades);
    dynamicGroup.add(mill);
    animators.push((_el, dt) => {
      blades.rotation.x += dt * (0.48 + (scale - 1) * 0.15);
    });
    landmarkCount++;
  };

  // Helper: Build a cozy European hillside cottage (strictly off-map perimeter vista)
  const buildPerimeterCottage = (
    wx: number,
    wz: number,
    rotY: number,
    wallHex: number,
    roofHex: number,
    isAlpineChalet = false,
    hasSmoke = false,
  ) => {
    const gy = sampleGroundY(wx, wz);
    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: isAlpineChalet ? textures.woodMap : textures.stoneMap,
        color: wallHex,
        roughness: 0.88,
      }),
    );
    const roofMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: isAlpineChalet ? textures.snowMap : textures.roofTileMap,
        color: roofHex,
        roughness: 0.82,
      }),
    );
    const winMat = archResources.litWindowMat;
    const timberMat = archResources.frameMat;

    const w = 6.2 + rand() * 2.4;
    const d = 4.8 + rand() * 1.8;
    const h = isAlpineChalet ? 3.8 : 3.4;

    addStaticBox(wallMat, w, h, d, wx, gy + h * 0.5 - 0.3, wz, rotY);
    // Steep pitched roof prism using cone4 rotated 45 deg
    addStaticCone(roofMat, Math.max(w, d) * 0.78, isAlpineChalet ? 2.8 : 2.3, wx, gy + h + (isAlpineChalet ? 1.05 : 0.85), wz, rotY + Math.PI / 4);
    // Warm chalet / cottage window glow & chimney
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    addStaticBox(winMat, 1.1, 1.1, 0.18, wx + sinR * (d * 0.5 + 0.06), gy + 1.8, wz + cosR * (d * 0.5 + 0.06), rotY);
    addStaticBox(timberMat, 0.72, 2.2, 0.72, wx + cosR * (w * 0.28), gy + h + 1.6, wz - sinR * (w * 0.28), rotY);
    if (hasSmoke) {
      registerSmokeStack(wx + cosR * (w * 0.28), gy + h + 2.8, wz - sinR * (w * 0.28), 3, 7.5, 0.85);
    }
    landmarkCount++;
  };

  // =========================================================================
  // MAP 1: BRUL BRIDGE — European Valley, River, Windmills, Meadows, Cottages
  // =========================================================================
  if (artId === 'brul_valley') {
    const meadowGoldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6c854, roughness: 0.85 }));
    const meadowLavMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa288d4, roughness: 0.88 }));
    const meadowWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f0dc, roughness: 0.88 }));
    const fenceMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.woodMap, color: 0x7b5b3c, roughness: 0.9 }));
    const hayMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9b868, roughness: 0.94 }));
    const hillMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x628554, roughness: 0.95 }));
    const hillFarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7a9978, roughness: 0.96 }));

    // 1. Three iconic rotating European valley windmills crowning the north & east hills
    buildScenicWindmill(-halfW * 0.44, -halfH - 12, 0.35, 1.24);
    buildScenicWindmill(halfW * 0.42, -halfH - 14, -0.45, 1.15);
    buildScenicWindmill(halfW + 15, halfH * 0.25, -1.1, 1.08);

    // 2. Charming hillside stone cottages & haystacks dotting the pastoral valley
    const cottageSpots: Array<[number, number, number]> = [
      [-halfW - 16, -halfH * 0.45, 0.4],
      [-halfW - 22, halfH * 0.42, 0.8],
      [halfW + 19, -halfH * 0.52, -0.5],
      [-halfW * 0.18, -halfH - 26, 0.12],
      [halfW * 0.25, halfH + 18, 2.8],
    ];
    for (let i = 0; i < cottageSpots.length; i++) {
      const [cx, cz, cr] = cottageSpots[i];
      buildPerimeterCottage(cx, cz, cr, i % 2 === 0 ? 0xe9ddc4 : 0xdecbb0, i % 2 === 0 ? 0xa95440 : 0x8f4c3c, false, i < 3);
      // Pastoral haystack beside cottage
      const gy = sampleGroundY(cx + 5.8, cz + 2.4);
      addStaticCyl(hayMat, 1.35, 1.5, cx + 5.8, gy + 0.75, cz + 2.4);
      addStaticSphere(hayMat, 1.4, 0.9, 1.4, cx + 5.8, gy + 1.45, cz + 2.4);
    }

    // 3. Split-rail wooden pasture fences bordering the outer valley meadows
    for (const side of [-1, 1]) {
      const fz = side * (halfH + 4.2);
      for (let seg = -4; seg <= 4; seg++) {
        if (Math.abs(seg) <= 1) continue; // leave river corridor open
        const fx = seg * 12;
        const gy = sampleGroundY(fx, fz);
        addStaticBox(fenceMat, 10.5, 0.12, 0.12, fx, gy + 0.95, fz);
        addStaticBox(fenceMat, 10.5, 0.12, 0.12, fx, gy + 0.52, fz);
        addStaticBox(fenceMat, 0.18, 1.25, 0.18, fx - 5.1, gy + 0.6, fz);
      }
    }

    // 4. Rolling rounded wooded valley hills (soft watercolor mounds beyond the valley)
    const hillCount = Math.round(16 * density);
    for (let i = 0; i < hillCount; i++) {
      const a = (i / hillCount) * Math.PI * 2;
      const rx = halfW + 58 + (i % 3) * 18;
      const rz = halfH + 54 + ((i + 1) % 3) * 16;
      const hx = Math.cos(a) * rx;
      const hz = Math.sin(a) * rz;
      const wRad = 28 + (i % 4) * 11;
      const hRad = 13 + (i % 3) * 7;
      addStaticSphere(i % 2 === 0 ? hillMat : hillFarMat, wRad, hRad, wRad * 0.78, hx, hRad * 0.22 - 2.5, hz);
    }

    // 5. Delicate wildflower meadow tufts strictly on outer grassy meadow verges (never on roads/pavement!)
    const flowerCount = Math.round(48 * density);
    const flowerMats = [meadowGoldMat, meadowLavMat, meadowWhiteMat];
    const petalGeo = trackGeo(new THREE.DodecahedronGeometry(0.18, 0));
    for (let fType = 0; fType < 3; fType++) {
      const pts: Array<[number, number, number]> = [];
      for (let i = 0; i < flowerCount; i++) {
        const angle = rand() * Math.PI * 2;
        const edgeBand = 3.5 + rand() * 14;
        const fx = Math.cos(angle) * (halfW + edgeBand);
        const fz = Math.sin(angle) * (halfH + edgeBand);
        if (Math.abs(fx) < 11) continue; // keep river clear
        const gy = sampleGroundY(fx, fz);
        pts.push([fx, gy + 0.16, fz]);
        pts.push([fx + 0.28, gy + 0.14, fz - 0.22]);
      }
      if (pts.length > 0) {
        const inst = new THREE.InstancedMesh(petalGeo, flowerMats[fType], pts.length);
        for (let i = 0; i < pts.length; i++) {
          const [px, py, pz] = pts[i];
          tmpDummy.position.set(px, py, pz);
          tmpDummy.scale.set(0.95 + rand() * 0.45, 0.75 + rand() * 0.3, 0.95 + rand() * 0.45);
          tmpDummy.updateMatrix();
          inst.setMatrixAt(i, tmpDummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        dynamicGroup.add(inst);
      }
    }
    landmarkCount += 12;
  }

  // =========================================================================
  // MAP 2: BRUL QUARTERS — Historic Market Town, Cafes, Tramway, Bunting & Fountains
  // =========================================================================
  else if (artId === 'brul_quarters') {
    const limestoneMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: 0xe6dbc4, roughness: 0.8 }));
    const waterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x67b6d6, emissive: 0x204d66, emissiveIntensity: 0.22, roughness: 0.18, metalness: 0.2 }));
    const tramBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x295682, roughness: 0.42, metalness: 0.25 }));
    const tramCreamMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4ead2, roughness: 0.52 }));
    const ironMat = archResources.ironMat;
    const brassMat = archResources.brassMat;

    // 1. Vintage Historic Brul Streetcar (Tram) parked cleanly along the boulevard entrance north/south edge
    const tramZ = -halfH - 5.2;
    const tramX = 0;
    const tramY = sampleGroundY(tramX, tramZ);
    addStaticBox(ironMat, 2.6, 0.55, 8.8, tramX, tramY + 0.5, tramZ);
    addStaticBox(tramBlueMat, 2.75, 1.35, 9.2, tramX, tramY + 1.4, tramZ);
    addStaticBox(tramCreamMat, 2.72, 1.15, 8.8, tramX, tramY + 2.65, tramZ);
    addStaticBox(archResources.litWindowMat, 2.78, 0.85, 7.2, tramX, tramY + 2.68, tramZ);
    addStaticBox(ironMat, 2.85, 0.32, 9.4, tramX, tramY + 3.38, tramZ);
    // Brass pantograph arm & glowing brass headlamp
    addStaticBox(brassMat, 0.12, 1.4, 0.12, tramX, tramY + 4.1, tramZ, 0, 0.35, 0);
    addStaticBox(brassMat, 1.4, 0.08, 0.08, tramX, tramY + 4.75, tramZ);
    addStaticCyl(archResources.litWindowMat, 0.28, 0.18, tramX, tramY + 1.45, tramZ + 4.65, Math.PI / 2);
    landmarkCount++;

    // 2. Overhead Steel Tram Catenary Arches & Festive Street Bunting Pennants spanning high (y=6.2m+)
    const pennantColors = [0xc9423a, 0x2c6396, 0xe8b948, 0xf4ead2];
    const pennantMats = pennantColors.map((hex) =>
      trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, side: THREE.DoubleSide })),
    );
    const archZs = [-halfH * 0.62, -halfH * 0.18, halfH * 0.24, halfH * 0.64];
    for (let ai = 0; ai < archZs.length; ai++) {
      const az = archZs[ai];
      const spanW = 13.4;
      const gyL = sampleGroundY(-spanW * 0.5, az);
      const gyR = sampleGroundY(spanW * 0.5, az);
      const topY = Math.max(gyL, gyR) + 6.4;
      // Ornate vertical cast-iron streetcar catenary poles anchoring BOTH ends of the wire cleanly to the ground
      addStaticCyl(ironMat, 0.12, topY - gyL + 0.4, -spanW * 0.5, gyL + (topY - gyL) * 0.5, az);
      addStaticCyl(ironMat, 0.12, topY - gyR + 0.4, spanW * 0.5, gyR + (topY - gyR) * 0.5, az);
      addStaticSphere(brassMat, 0.2, 0.24, 0.2, -spanW * 0.5, topY + 0.35, az);
      addStaticSphere(brassMat, 0.2, 0.24, 0.2, spanW * 0.5, topY + 0.35, az);
      // Overhead steel wire matching exact pole-to-pole span
      addStaticBox(ironMat, spanW, 0.06, 0.06, 0, topY, az);
      for (let p = -5; p <= 5; p++) {
        const px = p * 1.12;
        const sag = (1 - (px / (spanW * 0.5)) ** 2) * 0.58;
        addStaticCone(pennantMats[Math.abs(p + ai) % pennantMats.length], 0.28, 0.52, px, topY - 0.28 - sag, az, Math.PI);
      }
    }
    landmarkCount += archZs.length;

    // 3. Ornate Secondary Town Plaza Fountain with Animated Sparkling Water Jets (if clear spot near square)
    const fountainSpots: Array<[number, number]> = [
      [0, -halfH * 0.42],
      [-halfW * 0.34, halfH * 0.28],
      [halfW * 0.34, halfH * 0.28],
    ];
    const jetMeshes: THREE.Mesh[] = [];
    for (const [fx, fz] of fountainSpots) {
      if (!isClearOnArena(fx, fz, 46)) continue;
      const gy = sampleGroundY(fx, fz);
      addStaticCyl(limestoneMat, 2.8, 0.55, fx, gy + 0.28, fz);
      addStaticCyl(waterMat, 2.45, 0.42, fx, gy + 0.36, fz);
      addStaticCyl(limestoneMat, 0.42, 2.1, fx, gy + 1.25, fz);
      addStaticCyl(limestoneMat, 1.25, 0.28, fx, gy + 1.7, fz);
      addStaticSphere(brassMat, 0.38, 0.55, 0.38, fx, gy + 2.55, fz);
      const jet = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 1.35, 8)), waterMat);
      jet.position.set(fx, gy + 2.85, fz);
      dynamicGroup.add(jet);
      jetMeshes.push(jet);
      landmarkCount++;
      break;
    }
    if (jetMeshes.length > 0) {
      animators.push((elapsed) => {
        for (let i = 0; i < jetMeshes.length; i++) {
          const pulse = 0.85 + Math.sin(elapsed * 5.2 + i) * 0.18;
          jetMeshes[i].scale.set(1, pulse, 1);
        }
      });
    }
  }

  // =========================================================================
  // MAP 3: VALLEN FOUNDRY — Brick Smokestacks, Steam Plumes, Gantry Cranes & Pipes
  // =========================================================================
  else if (artId === 'vallen_foundry') {
    steamColorHex = 0xdfd4c6;
    steamOpacity = 0.46;
    const brickMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.brickMap, normalMap: textures.brickNormal, color: 0xa4543d, roughness: 0.86 }));
    const ironMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.steelImperial, color: 0x3b3837, metalness: 0.65, roughness: 0.48 }));
    const rustMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c4530, metalness: 0.45, roughness: 0.68 }));
    const moltenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffb354, emissive: 0xff5a18, emissiveIntensity: 1.75, roughness: 0.25 }));

    // 1. Towering Industrial Brick Smokestacks framing the foundry horizon + billowing smoke plumes
    const stackCoords: Array<[number, number, number]> = [
      [-halfW - 11, -halfH * 0.65, 22],
      [-halfW - 14, halfH * 0.55, 19],
      [halfW + 12, -halfH * 0.58, 24],
      [halfW + 15, halfH * 0.42, 20],
      [-halfW * 0.35, -halfH - 12, 26],
      [halfW * 0.32, -halfH - 14, 23],
      [0, halfH + 14, 21],
    ];
    for (const [sx, sz, sh] of stackCoords) {
      const gy = sampleGroundY(sx, sz);
      addStaticBox(brickMat, 4.6, 4.2, 4.6, sx, gy + 2.1, sz);
      addStaticCyl(brickMat, 1.55, sh, sx, gy + 4.0 + sh * 0.5, sz);
      // Iron tension hoops & glowing furnace fire-box vent at base
      for (const bandFrac of [0.35, 0.68, 0.94]) {
        addStaticCyl(ironMat, 1.72, 0.45, sx, gy + 4.0 + sh * bandFrac, sz);
      }
      addStaticBox(moltenMat, 1.6, 1.8, 0.22, sx, gy + 1.6, sz + 2.34);
      registerSmokeStack(sx, gy + 4.2 + sh, sz, quality === 'low' ? 3 : 5, 15, 2.2);
      landmarkCount++;
    }

    // 2. Towering Foundry Steel Gantry Cranes framing the northern & southern yards (clear of mid-arena eye-level horizon!)
    for (const gz of [-halfH - 5.5, halfH + 5.5]) {
      const spanX = arenaW * 0.58;
      const gyW = sampleGroundY(-spanX * 0.5, gz);
      const gyE = sampleGroundY(spanX * 0.5, gz);
      const beamY = Math.max(gyW, gyE) + 14.8;
      // Heavy riveted lattice gantry legs outside north & south yard perimeter
      addStaticBox(ironMat, 2.0, beamY + 1.5, 2.0, -spanX * 0.5, beamY * 0.5, gz);
      addStaticBox(ironMat, 2.0, beamY + 1.5, 2.0, spanX * 0.5, beamY * 0.5, gz);
      // High open-frame overhead gantry girder + steam conduit + hanging foundry crane hook
      addStaticBox(ironMat, spanX + 2.4, 0.85, 1.2, 0, beamY, gz);
      addStaticBox(rustMat, spanX + 2.0, 0.35, 1.4, 0, beamY + 0.95, gz);
      addStaticCyl(ironMat, 0.45, spanX, 0, beamY - 0.7, gz + 1.0, 0, 0, Math.PI / 2);
      addStaticBox(rustMat, 3.2, 1.8, 2.2, gz < 0 ? -8 : 8, beamY - 1.3, gz);
      landmarkCount++;
    }

    // 3. Low yard steam vents releasing white steam puffs near perimeter pipes
    for (const [vx, vz] of [[-halfW - 4, 0], [halfW + 4, -8], [0, -halfH - 5]] as Array<[number, number]>) {
      const gy = sampleGroundY(vx, vz);
      addStaticCyl(ironMat, 0.85, 2.6, vx, gy + 1.3, vz);
      registerSmokeStack(vx, gy + 2.7, vz, 3, 7.5, 1.25);
    }
  }

  // =========================================================================
  // MAP 4: HARBOR COAST — Striped Lighthouse, Rotating Beam, Sea Bay, Boats & Seagulls
  // =========================================================================
  else if (artId === 'harbor_coast') {
    const seaMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.oceanMap,
        normalMap: isSoftwareGl ? null : textures.oceanNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        color: 0x266d8e,
        roughness: 0.22,
        metalness: 0.25,
      }),
    );
    const whiteMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: 0xf4eee0, roughness: 0.78 }));
    const redStripeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb8382e, roughness: 0.75 }));
    const timberMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.woodMap, color: 0x765438, roughness: 0.88 }));
    const hullBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2e5878, roughness: 0.72 }));
    const hullRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x983e32, roughness: 0.74 }));
    const sailMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf6eed8, roughness: 0.86, side: THREE.DoubleSide }));
    const ironMat = archResources.ironMat;
    const beaconMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfff0b2, emissive: 0xffc654, emissiveIntensity: 2.2, roughness: 0.15 }),
    );
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffe8a0,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );

    // 1. Expansive Sparkling Harbor Sea Bay framing the Northern & Eastern coastline
    const bayMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(420, 220)), seaMat);
    bayMesh.rotation.x = -Math.PI / 2;
    bayMesh.position.set(0, -0.42, -(halfH + 114));
    dynamicGroup.add(bayMesh);

    // 2. Iconic Red-and-White Striped Coastal Lighthouse on Rocky Headland + Rotating Golden Beam
    const lhX = halfW * 0.22;
    const lhZ = -(halfH + 12);
    const lhY = sampleGroundY(lhX, lhZ);
    // Rocky headland outcrop
    addStaticSphere(archResources.plinthMat, 9.5, 4.2, 8.2, lhX, lhY + 0.8, lhZ);
    // Striped cylindrical masonry tower
    const bandHeights = [4.5, 3.6, 3.6, 3.6, 3.2];
    let curY = lhY + 2.4;
    for (let bi = 0; bi < bandHeights.length; bi++) {
      const bh = bandHeights[bi];
      const rad = 2.65 - bi * 0.24;
      addStaticCyl(bi % 2 === 0 ? whiteMat : redStripeMat, rad, bh, lhX, curY + bh * 0.5, lhZ);
      curY += bh;
    }
    // Iron lantern gallery, glowing glass room & crimson dome cap
    addStaticCyl(ironMat, 2.25, 0.45, lhX, curY + 0.2, lhZ);
    addStaticCyl(beaconMat, 1.42, 2.1, lhX, curY + 1.45, lhZ);
    addStaticCone(redStripeMat, 1.95, 2.2, lhX, curY + 3.55, lhZ);
    // Animated rotating golden lighthouse beam!
    const beamPivot = new THREE.Group();
    beamPivot.position.set(lhX, curY + 1.5, lhZ);
    const beamCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(5.2, 46, 12, 1, true)), beamMat);
    beamCone.rotation.z = Math.PI / 2;
    beamCone.position.x = 23;
    beamPivot.add(beamCone);
    dynamicGroup.add(beamPivot);
    landmarkCount++;

    // 3. Timber Harbor Piers, Mooring Pilings & Harbor Cranes along the North Quay
    const pierXs = [-halfW * 0.62, -halfW * 0.16, halfW * 0.46];
    for (let pi = 0; pi < pierXs.length; pi++) {
      const px = pierXs[pi];
      const pz = -(halfH + 14);
      addStaticBox(timberMat, 4.8, 0.45, 24, px, 0.45, pz);
      for (let post = 0; post < 5; post++) {
        for (const sx of [-2.1, 2.1]) {
          addStaticCyl(timberMat, 0.26, 3.2, px + sx, -0.5, -(halfH + 4 + post * 5));
        }
      }
      if (pi === 1) {
        addStaticBox(ironMat, 2.4, 8.5, 2.4, px, 4.6, -(halfH + 7));
        addStaticBox(ironMat, 1.1, 0.85, 14, px, 9.2, -(halfH + 11.5), 0, -0.28, 0);
      }
      landmarkCount++;
    }

    // 4. Gently Bobbing Wooden Fishing Boats & Sailboats in the Open Harbor Canal & Northern Bay
    const boats: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
    const boatSpots: Array<[number, number, number, boolean]> = [
      // Two scenic sailboats floating right inside the wide impassable central sea canal (well clear of timber bridges!)
      [2.5, halfH * 0.62, 0.22, true],
      [-2.2, -halfH * 0.72, -0.18, true],
      [-halfW * 0.42, -(halfH + 18), 0.3, true],
      [-halfW * 0.04, -(halfH + 26), -0.45, true],
      [halfW * 0.46, -(halfH + 22), 0.8, false],
      [-halfW * 0.78, -(halfH + 28), -0.2, false],
    ];
    for (let bi = 0; bi < boatSpots.length; bi++) {
      const [bx, bz, rot, hasSail] = boatSpots[bi];
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.6, 1.05, 7.2)),
        bi % 2 === 0 ? hullBlueMat : hullRedMat,
      );
      hull.position.y = 0.25;
      const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.22, 6.6)), timberMat);
      deck.position.y = 0.82;
      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 1.35, 2.4)), whiteMat);
      cabin.position.set(0, 1.5, -0.8);
      boat.add(hull, deck, cabin);
      if (hasSail) {
        const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 7.2, 6)), timberMat);
        mast.position.set(0, 4.2, 0.9);
        const sail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.3, 5.4, 3)), sailMat);
        sail.scale.set(0.14, 1, 1);
        sail.position.set(0, 4.4, 1.3);
        boat.add(mast, sail);
      }
      boat.position.set(bx, -0.15, bz);
      boat.rotation.y = rot;
      dynamicGroup.add(boat);
      boats.push({ group: boat, baseY: -0.15, phase: bi * 1.3 });
      landmarkCount++;
    }

    // 5. Circling White Watercolor Seagulls High Above the Harbor
    const gullCount = quality === 'low' ? 6 : 12;
    const gullGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.08, 0.32));
    const gullInst = new THREE.InstancedMesh(gullGeo, whiteMat, gullCount);
    gullInst.frustumCulled = false;
    dynamicGroup.add(gullInst);

    animators.push((elapsed, dt) => {
      beamPivot.rotation.y += dt * 0.65;
      textures.oceanMap.offset.x = (textures.oceanMap.offset.x + dt * 0.045) % 1;
      for (const b of boats) {
        b.group.position.y = b.baseY + Math.sin(elapsed * 1.6 + b.phase) * 0.18;
        b.group.rotation.z = Math.sin(elapsed * 1.3 + b.phase) * 0.055;
      }
      for (let i = 0; i < gullCount; i++) {
        const ang = elapsed * (0.28 + (i % 3) * 0.07) + i * 1.1;
        const r = 18 + (i % 4) * 14;
        tmpDummy.position.set(
          Math.cos(ang) * r,
          17 + (i % 3) * 4 + Math.sin(elapsed * 2.4 + i) * 0.8,
          -(halfH * 0.6) + Math.sin(ang) * r * 0.65,
        );
        tmpDummy.rotation.set(0, -ang, Math.sin(elapsed * 7.5 + i) * 0.25);
        tmpDummy.scale.setScalar(1);
        tmpDummy.updateMatrix();
        gullInst.setMatrixAt(i, tmpDummy.matrix);
      }
      gullInst.instanceMatrix.needsUpdate = true;
    });
  }

  // =========================================================================
  // MAP 5: VERDEN NIGHT — Full Watercolor Moon, Moonlit Mist, Victorian Canopies & Train Steam
  // =========================================================================
  else if (artId === 'verden_night') {
    steamColorHex = 0xc6d4e6;
    steamOpacity = 0.34;

    // 1. Luminous Watercolor Full Moon & Halo hanging over the Gothic skyline
    const moonMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf4f2dc, fog: false }),
    );
    const haloMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x8eb8e8,
        transparent: true,
        opacity: 0.22,
        fog: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const moonMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(12.5, 16, 12)), moonMat);
    moonMesh.position.set(-72, 92, -halfH - 135);
    const haloMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(22, 16, 12)), haloMat);
    haloMesh.position.copy(moonMesh.position);
    dynamicGroup.add(moonMesh, haloMesh);
    landmarkCount++;

    // 2. Ornate Gothic Station Iron Arch Canopies + Moonlit Clock Spires framing the skyline
    const ironMat = archResources.ironMat;
    const warmGlassMat = archResources.litWindowMat;
    const gothicStoneMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: 0x4b5566, roughness: 0.86 }),
    );
    const gothicSlateMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.roofTileMap, color: 0x222c3c, roughness: 0.72 }),
    );
    for (const sx of [-halfW - 6, halfW + 6]) {
      const gy = sampleGroundY(sx, 0);
      addStaticCyl(ironMat, 0.24, 6.2, sx, gy + 3.1, -6.5);
      addStaticCyl(ironMat, 0.24, 6.2, sx, gy + 3.1, 6.5);
      addStaticBox(ironMat, 3.2, 0.32, 14.5, sx, gy + 6.2, 0);
      addStaticSphere(warmGlassMat, 0.55, 0.55, 0.55, sx, gy + 5.3, 0);
      landmarkCount++;
    }
    // Two towering Gothic bell/clock spires on the northern edge silhouetted against the moon
    for (const [tx, tz] of [
      [-halfW * 0.48, -halfH - 18],
      [halfW * 0.44, -halfH - 22],
    ]) {
      const gy = sampleGroundY(tx, tz);
      addStaticBox(gothicStoneMat, 8.2, 18.0, 8.2, tx, gy + 9.0, tz);
      addStaticCone(gothicSlateMat, 5.2, 11.5, tx, gy + 23.6, tz, 4);
      // Warm amber glowing Gothic rose/clock windows on upper belfry
      addStaticBox(warmGlassMat, 2.2, 3.2, 8.45, tx, gy + 14.2, tz);
      addStaticBox(warmGlassMat, 8.45, 3.2, 2.2, tx, gy + 14.2, tz);
      landmarkCount++;
    }
    // Six tall Victorian twin-globe gas lamps casting warm pools along the station approaches
    for (let i = 0; i < 6; i++) {
      const lx = -halfW * 0.75 + i * (arenaW * 0.3);
      const lz = i % 2 === 0 ? -halfH - 3.2 : halfH + 3.2;
      const gy = sampleGroundY(lx, lz);
      addStaticCyl(ironMat, 0.14, 5.4, lx, gy + 2.7, lz);
      addStaticBox(ironMat, 1.35, 0.1, 0.1, lx, gy + 5.35, lz);
      addStaticSphere(warmGlassMat, 0.34, 0.42, 0.34, lx - 0.62, gy + 5.52, lz);
      addStaticSphere(warmGlassMat, 0.34, 0.42, 0.34, lx + 0.62, gy + 5.52, lz);
      landmarkCount++;
    }

    // 3. Steam rising from armored train cars along the railway track
    for (const obs of battle.obstacles) {
      if (obs.archStyle === 'train_car' || (obs.label ?? '').includes('Вагон') || (obs.label ?? '').includes('Бронепоезд')) {
        const p3 = worldToThree(obs.x + obs.w * 0.5, obs.y + obs.h * 0.5, battle.width, battle.height);
        registerSmokeStack(p3.x, sampleGroundY(p3.x, p3.z) + 3.6, p3.z, 3, 8.5, 1.35);
        landmarkCount++;
      }
    }

    // 4. Low drifting moonlit silver-blue mist wisps along the wet streets
    const mistCount = quality === 'low' ? 8 : 16;
    landmarkCount++;
    const mistMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7ea2cc,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      }),
    );
    const mistGeo = trackGeo(new THREE.PlaneGeometry(18, 8));
    mistGeo.rotateX(-Math.PI / 2);
    const mistInst = new THREE.InstancedMesh(mistGeo, mistMat, mistCount);
    const mistSeeds: Array<{ x: number; z: number; sp: number; sc: number }> = [];
    for (let i = 0; i < mistCount; i++) {
      mistSeeds.push({
        x: (rand() - 0.5) * (arenaW + 20),
        z: (rand() - 0.5) * (arenaH + 20),
        sp: 0.7 + rand() * 0.8,
        sc: 0.8 + rand() * 0.9,
      });
    }
    dynamicGroup.add(mistInst);
    animators.push((elapsed) => {
      for (let i = 0; i < mistCount; i++) {
        const ms = mistSeeds[i];
        const mx = ((ms.x + elapsed * ms.sp + halfW + 14) % (arenaW + 28)) - (halfW + 14);
        tmpDummy.position.set(mx, sampleGroundY(mx, ms.z) + 0.55, ms.z);
        tmpDummy.rotation.set(0, Math.sin(elapsed * 0.2 + i) * 0.2, 0);
        tmpDummy.scale.set(ms.sc, 1, ms.sc * 0.75);
        tmpDummy.updateMatrix();
        mistInst.setMatrixAt(i, tmpDummy.matrix);
      }
      mistInst.instanceMatrix.needsUpdate = true;
    });
  }

  // =========================================================================
  // MAP 6: ALPINE SNOW — Snow-Capped Jagged Peaks, Snowdrifts, Granite Boulders & Timber Chalets
  // =========================================================================
  else if (artId === 'alpine_snow') {
    steamColorHex = 0xe8eef4;
    steamOpacity = 0.38;
    const graniteMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: 0x5d6c7d, roughness: 0.92 }));
    const snowCapMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.snowMap, color: 0xe6eff6, roughness: 0.84 }));
    const driftMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.snowMap, normalMap: textures.snowNormal, color: 0xdce8f2, roughness: 0.86 }));

    // 1. Towering Two-Tone Snow-Capped Alpine Mountain Ring (granite cliffs + bright glacier caps)
    const peakCount = quality === 'low' ? 14 : 24;
    for (let i = 0; i < peakCount; i++) {
      const a = (i / peakCount) * Math.PI * 2 + 0.08;
      const rx = halfW + 76 + (i % 3) * 24;
      const rz = halfH + 72 + ((i + 1) % 3) * 22;
      const px = Math.cos(a) * rx;
      const pz = Math.sin(a) * rz;
      const rad = 28 + (i % 4) * 10;
      const h = 48 + (i % 5) * 16;
      addStaticCone(graniteMat, rad, h, px, h * 0.42 - 6, pz, i * 0.7);
      // Bright snow glacier cap crowning the upper 45% of each peak
      addStaticCone(snowCapMat, rad * 0.56, h * 0.52, px, h * 0.7 - 6, pz, i * 0.7);
    }
    landmarkCount += peakCount;

    // 2. Warm Alpine Timber Chalets with Glowing Hearth Windows & Chimney Smoke in Mountain Clearings
    const chaletSpots: Array<[number, number, number]> = [
      [-halfW - 14, -halfH * 0.45, 0.35],
      [halfW + 15, -halfH * 0.38, -0.5],
      [-halfW * 0.35, -halfH - 14, 0.15],
      [halfW * 0.42, halfH + 14, 2.9],
    ];
    for (const [cx, cz, cr] of chaletSpots) {
      buildPerimeterCottage(cx, cz, cr, 0x8a5d3b, 0xdfe9f2, true, true);
    }

    // 3. Sculpted Wind-Blown Snowdrifts & Craggy Alpine Granite Boulders around arena margins & clear spots
    const driftCount = Math.round(38 * density);
    for (let i = 0; i < driftCount; i++) {
      const sx = (rand() - 0.5) * (arenaW + 24);
      const sz = (rand() - 0.5) * (arenaH + 22);
      if (Math.abs(sx) < halfW && Math.abs(sz) < halfH && !isClearOnArena(sx, sz, 34)) continue;
      const gy = sampleGroundY(sx, sz);
      if (i % 3 === 0) {
        // Craggy granite boulder with snow pillow on top
        const br = 0.85 + rand() * 0.95;
        addStaticSphere(graniteMat, br * 1.3, br * 0.85, br, sx, gy + br * 0.35, sz);
        addStaticSphere(snowCapMat, br * 1.1, br * 0.35, br * 0.85, sx, gy + br * 0.82, sz);
      } else {
        // Wind-sculpted elongated snowdrift bank
        addStaticSphere(driftMat, 2.2 + rand() * 2.4, 0.55 + rand() * 0.45, 1.3 + rand() * 1.2, sx, gy + 0.12, sz);
      }
    }
    landmarkCount += 10;
  }

  // =========================================================================
  // MAP 7: OSTHAVEN URBAN — Overhead Alley Archways, Courtyards, Ivy & Hanging Laundry
  // =========================================================================
  else if (artId === 'osthaven_urban') {
    const stoneMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: 0xc8b89e, roughness: 0.86 }));
    const brickMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.brickMap, color: 0x9b644e, roughness: 0.86 }));
    const ivyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3d6636, roughness: 0.92 }));
    const ironMat = archResources.ironMat;
    const clothMats = [0xf2e8d4, 0x9eb8cc, 0xc98b78, 0xd8c38c].map((hex) =>
      trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, side: THREE.DoubleSide })),
    );

    // 1. Overhead Old-World Stone & Brick Archway Passage Bridges spanning high between neighboring buildings (y = 5.4m+)
    const buildings = battle.obstacles.filter((o) => o.kind === 'building');
    let archesPlaced = 0;
    for (let i = 0; i < buildings.length && archesPlaced < 8; i++) {
      const a = buildings[i];
      for (let j = i + 1; j < buildings.length && archesPlaced < 8; j++) {
        const b = buildings[j];
        // Find adjacent building pairs facing across a narrow alley (gap 120..260px)
        const aCx = a.x + a.w * 0.5;
        const aCy = a.y + a.h * 0.5;
        const bCx = b.x + b.w * 0.5;
        const bCy = b.y + b.h * 0.5;
        const gapX = Math.max(0, Math.abs(aCx - bCx) - (a.w + b.w) * 0.5);
        const gapY = Math.max(0, Math.abs(aCy - bCy) - (a.h + b.h) * 0.5);
        const horizAlley = gapX >= 55 && gapX <= 320 && Math.abs(aCy - bCy) < Math.max(a.h, b.h) * 0.55;
        const vertAlley = gapY >= 55 && gapY <= 320 && Math.abs(aCx - bCx) < Math.max(a.w, b.w) * 0.55;
        if (!horizAlley && !vertAlley) continue;

        const mid3 = worldToThree((aCx + bCx) * 0.5, (aCy + bCy) * 0.5, battle.width, battle.height);
        const spanM = (horizAlley ? gapX : gapY) * BATTLE_SCALE + 1.2;
        const gy = sampleGroundY(mid3.x, mid3.z);
        const archY = gy + 5.6;
        const rot = horizAlley ? 0 : Math.PI / 2;

        // Covered gallery skybridge with small illuminated windows & hanging alley lantern underneath
        addStaticBox(archesPlaced % 2 === 0 ? stoneMat : brickMat, spanM, 1.85, 2.3, mid3.x, archY + 0.9, mid3.z, rot);
        addStaticBox(stoneMat, spanM + 0.2, 0.28, 2.6, mid3.x, archY + 1.9, mid3.z, rot);
        addStaticBox(archResources.litWindowMat, spanM * 0.45, 0.72, 2.38, mid3.x, archY + 0.95, mid3.z, rot);
        addStaticSphere(archResources.litWindowMat, 0.26, 0.34, 0.26, mid3.x, archY - 0.32, mid3.z);
        // Ivy clusters draping from the archway cornice
        addStaticSphere(ivyMat, 0.9, 0.65, 0.6, mid3.x + (horizAlley ? 0 : 1.15), archY + 0.15, mid3.z + (horizAlley ? 1.15 : 0));

        // Gently swaying laundry line strung nearby
        const lineY = gy + 5.2;
        addStaticBox(ironMat, spanM * 0.95, 0.04, 0.04, mid3.x + (horizAlley ? 0 : 2.1), lineY, mid3.z + (horizAlley ? 2.1 : 0), rot);
        for (let c = -2; c <= 2; c++) {
          const offset = c * (spanM * 0.16);
          const lx = mid3.x + (horizAlley ? offset : 2.1);
          const lz = mid3.z + (horizAlley ? 2.1 : offset);
          addStaticBox(clothMats[(archesPlaced + Math.abs(c)) % clothMats.length], 0.58, 0.72, 0.08, lx, lineY - 0.42, lz, rot);
        }

        archesPlaced++;
        landmarkCount++;
        break;
      }
    }

    // 2. Courtyard Stone Wells & Ivy Garden Pergolas in open courtyard pockets
    const courtyardCandidates: Array<[number, number]> = [
      [-halfW * 0.28, -halfH * 0.24],
      [halfW * 0.28, halfH * 0.22],
      [0, -halfH * 0.56],
      [0, halfH * 0.54],
      [-halfW * 0.52, halfH * 0.18],
      [halfW * 0.52, -halfH * 0.18],
    ];
    for (const [wx, wz] of courtyardCandidates) {
      if (!isClearOnArena(wx, wz, 36)) continue;
      const gy = sampleGroundY(wx, wz);
      addStaticCyl(stoneMat, 1.05, 0.95, wx, gy + 0.48, wz);
      addStaticBox(ironMat, 0.1, 1.8, 0.1, wx - 0.95, gy + 1.4, wz);
      addStaticBox(ironMat, 0.1, 1.8, 0.1, wx + 0.95, gy + 1.4, wz);
      addStaticCone(brickMat, 1.45, 0.9, wx, gy + 2.55, wz);
      addStaticSphere(ivyMat, 0.55, 0.42, 0.55, wx + 0.85, gy + 0.4, wz + 0.5);
      landmarkCount++;
    }

    // 3. Old-Quarter Stone Gate Arcades flanking north & south town approaches + cozy rooftop chimney smoke
    for (const [gx, gz, grot] of [
      [-halfW - 6.5, 0, Math.PI / 2],
      [halfW + 6.5, 0, Math.PI / 2],
      [0, -halfH - 6.5, 0],
      [0, halfH + 6.5, 0],
    ] as Array<[number, number, number]>) {
      const gy = sampleGroundY(gx, gz);
      const isZ = Math.abs(grot) > 0.5;
      addStaticBox(stoneMat, isZ ? 3.2 : 12.5, 2.2, isZ ? 12.5 : 3.2, gx, gy + 6.8, gz);
      addStaticBox(brickMat, isZ ? 3.5 : 13.0, 1.4, isZ ? 13.0 : 3.5, gx, gy + 8.5, gz);
      addStaticBox(stoneMat, 2.4, 6.2, 2.4, gx + (isZ ? 0 : -5.2), gy + 3.1, gz + (isZ ? -5.2 : 0));
      addStaticBox(stoneMat, 2.4, 6.2, 2.4, gx + (isZ ? 0 : 5.2), gy + 3.1, gz + (isZ ? 5.2 : 0));
      addStaticSphere(archResources.litWindowMat, 0.34, 0.44, 0.34, gx, gy + 5.3, gz);
      registerSmokeStack(gx + 1.2, gy + 9.4, gz - 1.2, 2, 5.5, 0.72);
      landmarkCount++;
    }
  }

  // =========================================================================
  // MAP 8: AETHER RUINS — Fluted Marble Columns, Broken Arches, Moss & Glowing Crystals
  // =========================================================================
  else if (artId === 'aether_ruins') {
    const marbleMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: 0xc2d0d4, roughness: 0.78 }));
    const agedStoneMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: 0x7b8f94, roughness: 0.88 }));
    const mossMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f7854, roughness: 0.94 }));
    const goldRuneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd4b66a, metalness: 0.65, roughness: 0.36 }));
    const crystalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x62f0ff,
        emissive: 0x1cbde8,
        emissiveIntensity: 1.85,
        roughness: 0.14,
        metalness: 0.15,
      }),
    );

    // 1. Monumental Perimeter Ruined Temple Colonnades & Broken Triumphal Arches
    const colonnadeSides: Array<[number, number, number, number]> = [
      [-halfW - 10, -halfH * 0.55, 0, 5],
      [halfW + 10, halfH * 0.45, 0, 5],
      [-halfW * 0.48, -halfH - 11, Math.PI / 2, 5],
      [halfW * 0.44, halfH + 11, Math.PI / 2, 5],
    ];
    for (let si = 0; si < colonnadeSides.length; si++) {
      const [bx, bz, rot, colN] = colonnadeSides[si];
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      for (let c = 0; c < colN; c++) {
        const off = (c - (colN - 1) * 0.5) * 4.4;
        const cx = bx + sinR * off;
        const cz = bz + cosR * off;
        const gy = sampleGroundY(cx, cz);
        const isBroken = c === 2 || (si % 2 === 1 && c === 4);
        const colH = isBroken ? 4.4 + (c % 2) * 1.4 : 8.6;
        // Pedestal, fluted marble shaft, capital & moss cloak
        addStaticBox(agedStoneMat, 1.5, 0.75, 1.5, cx, gy + 0.38, cz, rot);
        addStaticCyl(marbleMat, 0.52, colH, cx, gy + 0.75 + colH * 0.5, cz);
        if (!isBroken) {
          addStaticBox(marbleMat, 1.45, 0.55, 1.45, cx, gy + 0.75 + colH + 0.25, cz, rot);
        }
        addStaticSphere(mossMat, 0.85, 0.42, 0.85, cx, gy + 0.85, cz);
      }
      // Ruined carved stone architrave lintel spanning unbroken end columns
      const gy0 = sampleGroundY(bx, bz);
      addStaticBox(marbleMat, 1.55, 1.05, 8.8, bx - sinR * 5.2, gy0 + 9.8, bz - cosR * 5.2, rot);
      addStaticBox(goldRuneMat, 1.62, 0.22, 8.6, bx - sinR * 5.2, gy0 + 9.8, bz - cosR * 5.2, rot);
      landmarkCount++;
    }

    // 2. Luminous Faceted Cyan Aetherite Mineral Crystal Clusters + Mossy Fallen Ruins
    const crystalCount = Math.round(18 * density);
    for (let i = 0; i < crystalCount; i++) {
      const ang = (i / crystalCount) * Math.PI * 2;
      const inArena = i % 3 === 0;
      const cx = inArena ? (rand() - 0.5) * (arenaW * 0.78) : Math.cos(ang) * (halfW + 6 + rand() * 14);
      const cz = inArena ? (rand() - 0.5) * (arenaH * 0.78) : Math.sin(ang) * (halfH + 6 + rand() * 14);
      if (inArena && !isClearOnArena(cx, cz, 38)) continue;
      const gy = sampleGroundY(cx, cz);
      // Mossy rock base + 3 angled radiant crystal spires
      addStaticSphere(agedStoneMat, 1.5, 0.65, 1.35, cx, gy + 0.22, cz);
      addStaticSphere(mossMat, 1.35, 0.32, 1.2, cx, gy + 0.52, cz);
      for (let s = -1; s <= 1; s++) {
        const sh = (s === 0 ? 3.2 : 2.1) + rand() * 1.1;
        addStaticCone(crystalMat, s === 0 ? 0.48 : 0.34, sh, cx + s * 0.52, gy + sh * 0.48, cz + (s === 0 ? 0 : 0.3), s * 0.3);
      }
      landmarkCount++;
    }

    // 3. Carved Ancient Ornamental Runic Stone Medallion Ring + Floating Luminous Aether Motes
    const moteCount = quality === 'low' ? 14 : 28;
    const moteInst = new THREE.InstancedMesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), crystalMat, moteCount);
    const moteSeeds: Array<{ x: number; y: number; z: number; ph: number }> = [];
    for (let i = 0; i < moteCount; i++) {
      moteSeeds.push({
        x: (rand() - 0.5) * (arenaW + 14),
        y: 1.6 + rand() * 7.5,
        z: (rand() - 0.5) * (arenaH + 14),
        ph: rand() * Math.PI * 2,
      });
    }
    dynamicGroup.add(moteInst);

    animators.push((elapsed) => {
      crystalMat.emissiveIntensity = 1.55 + Math.sin(elapsed * 2.6) * 0.45;
      for (let i = 0; i < moteCount; i++) {
        const ms = moteSeeds[i];
        tmpDummy.position.set(
          ms.x + Math.sin(elapsed * 0.7 + ms.ph) * 0.65,
          ms.y + Math.sin(elapsed * 1.3 + ms.ph) * 0.75,
          ms.z + Math.cos(elapsed * 0.65 + ms.ph) * 0.65,
        );
        tmpDummy.rotation.set(elapsed + ms.ph, elapsed * 1.4, 0);
        tmpDummy.scale.setScalar(0.85 + Math.sin(elapsed * 3.1 + ms.ph) * 0.25);
        tmpDummy.updateMatrix();
        moteInst.setMatrixAt(i, tmpDummy.matrix);
      }
      moteInst.instanceMatrix.needsUpdate = true;
    });
  }

  // =========================================================================
  // MAP 9: IRON BASTION — Monumental Industrial Fortress Walls, Towers & Searchlights
  // =========================================================================
  else if (artId === 'iron_bastion') {
    const concreteMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.concreteMap, color: 0x625f5a, roughness: 0.9 }));
    const darkSteelMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.steelImperial, color: 0x383a3e, metalness: 0.72, roughness: 0.42 }));
    const crimsonBannerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8e2422, roughness: 0.78 }));
    const goldTrimMat = archResources.brassMat;
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffe4b2,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );

    // 1. Colossal Perimeter Bastion Curtain Walls & Corner Flak Towers framing all 4 fortress sides
    const cornerTowers: Array<[number, number]> = [
      [-halfW - 10, -halfH - 10],
      [halfW + 10, -halfH - 10],
      [-halfW - 10, halfH + 10],
      [halfW + 10, halfH + 10],
      [0, -halfH - 12],
    ];
    const searchlightPivots: THREE.Group[] = [];
    for (let ti = 0; ti < cornerTowers.length; ti++) {
      const [tx, tz] = cornerTowers[ti];
      const gy = sampleGroundY(tx, tz);
      const th = ti === 4 ? 22 : 17;
      // Sloped concrete bastion base + upper armored watch tower + twin flak barrels
      addStaticBox(concreteMat, 11.5, 5.5, 11.5, tx, gy + 2.75, tz);
      addStaticBox(concreteMat, 8.6, th - 5.5, 8.6, tx, gy + 5.5 + (th - 5.5) * 0.5, tz);
      addStaticBox(darkSteelMat, 9.4, 1.3, 9.4, tx, gy + th + 0.5, tz);
      // Giant vertical Imperial Crimson Banner hanging down the bastion facade
      addStaticBox(crimsonBannerMat, 2.2, 8.4, 0.18, tx, gy + th * 0.56, tz + (tz < 0 ? 4.42 : -4.42));
      addStaticBox(goldTrimMat, 2.3, 0.35, 0.22, tx, gy + th * 0.56 + 4.2, tz + (tz < 0 ? 4.42 : -4.42));

      // Sweeping Fortress Anti-Air Searchlight on northern towers
      if (ti < 2 || ti === 4) {
        const pivot = new THREE.Group();
        pivot.position.set(tx, gy + th + 1.6, tz);
        const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.2, 48, 10, 1, true)), beamMat);
        cone.position.y = 24;
        cone.rotation.z = 0.42;
        pivot.add(cone);
        dynamicGroup.add(pivot);
        searchlightPivots.push(pivot);
      }
      landmarkCount++;
    }

    // 2. Massive Buttressed Curtain Wall Segments linking the fortress perimeter
    for (const sideZ of [-halfH - 11, halfH + 11]) {
      for (let seg = -3; seg <= 3; seg++) {
        if (seg === 0) continue;
        const wx = seg * 16;
        const gy = sampleGroundY(wx, sideZ);
        addStaticBox(concreteMat, 14.5, 10.5, 3.8, wx, gy + 5.2, sideZ);
        addStaticBox(darkSteelMat, 1.4, 8.8, 4.6, wx - 4.5, gy + 4.4, sideZ);
        addStaticBox(darkSteelMat, 1.4, 8.8, 4.6, wx + 4.5, gy + 4.4, sideZ);
      }
    }
    landmarkCount += 6;

    animators.push((elapsed) => {
      for (let i = 0; i < searchlightPivots.length; i++) {
        searchlightPivots[i].rotation.y = Math.sin(elapsed * 0.45 + i * 1.9) * 1.15;
      }
    });
  }

  // =========================================================================
  // MAP 10: EISENGRAD CAPITAL — CROWN JEWEL IMPERIAL CAPITAL!
  // Grand Palaces, Twin-Spire Cathedral, Triumphal Arch, Gardens, Statues & Boulevards
  // =========================================================================
  else if (artId === 'eisengrad_capital') {
    const marbleMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneMap, normalMap: textures.stoneNormal, color: 0xeee4cf, roughness: 0.72 }));
    const limestoneMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: 0xdccfb6, roughness: 0.78 }));
    const copperDomeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x458074, metalness: 0.35, roughness: 0.48 }));
    const goldDomeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6be5c, metalness: 0.84, roughness: 0.24 }));
    const slateMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.roofTileMap, color: 0x3b4858, roughness: 0.68 }));
    const bronzeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6f5838, metalness: 0.78, roughness: 0.34 }));
    const hedgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3a6d40, roughness: 0.92 }));
    const roseRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc83e48, roughness: 0.82 }));
    const roseGoldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xebb648, roughness: 0.82 }));
    const waterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5aa8c8, emissive: 0x1a4458, emissiveIntensity: 0.22, roughness: 0.16, metalness: 0.24 }));

    // 1. GRAND IMPERIAL PALACE WITH COLOSSAL GILDED DOME & COLONNADED WINGS (North Horizon Crown Jewel!)
    const palX = 0;
    const palZ = -(halfH + 18);
    const palY = sampleGroundY(palX, palZ);
    // Broad marble plinth & central palace rotunda
    addStaticBox(limestoneMat, 58, 3.8, 22, palX, palY + 1.9, palZ);
    addStaticBox(marbleMat, 54, 16.5, 18, palX, palY + 11.8, palZ);
    // Flanking palace mansard wing pavilions with verdigris copper roofs & golden spires
    for (const sx of [-1, 1]) {
      addStaticBox(marbleMat, 14, 19.5, 20.5, palX + sx * 23, palY + 13.0, palZ + 1.5);
      addStaticCone(copperDomeMat, 10.4, 6.4, palX + sx * 23, palY + 25.4, palZ + 1.5, Math.PI / 4);
      addStaticCyl(goldDomeMat, 0.32, 3.2, palX + sx * 23, palY + 30.0, palZ + 1.5);
    }
    // Classical Corinthian colonnade across palace front
    for (let c = -6; c <= 6; c++) {
      addStaticCyl(marbleMat, 0.62, 13.8, palX + c * 2.7, palY + 10.5, palZ + 9.6);
    }
    // Colossal Golden Imperial Dome crowning the Palace Rotunda (visible across the whole city!)
    addStaticCyl(marbleMat, 11.2, 7.6, palX, palY + 23.2, palZ);
    addStaticSphere(goldDomeMat, 10.8, 9.8, 10.8, palX, palY + 28.0, palZ);
    addStaticCyl(goldDomeMat, 1.6, 4.8, palX, palY + 38.6, palZ);
    addStaticCone(goldDomeMat, 1.1, 4.4, palX, palY + 42.8, palZ);
    // Warm luminous palace arcade windows
    addStaticBox(archResources.litWindowMat, 32, 2.8, 0.25, palX, palY + 9.6, palZ + 9.1);
    addStaticBox(archResources.litWindowMat, 32, 2.5, 0.25, palX, palY + 15.2, palZ + 9.1);
    landmarkCount++;

    // 2. TWIN-SPIRED NEO-GOTHIC IMPERIAL CATHEDRAL (East Horizon Skyline Landmark!)
    const catX = halfW + 17;
    const catZ = -halfH * 0.24;
    const catY = sampleGroundY(catX, catZ);
    addStaticBox(limestoneMat, 20, 19, 32, catX, catY + 9.5, catZ);
    addStaticCone(slateMat, 13.0, 8.4, catX, catY + 23.0, catZ, Math.PI / 4);
    for (const sz of [-1, 1]) {
      // Twin Gothic belltowers with verdigris copper spires & gilded crosses
      addStaticBox(marbleMat, 7.0, 29, 7.0, catX - 6.0, catY + 14.5, catZ + sz * 10.5);
      addStaticCone(copperDomeMat, 4.4, 15.5, catX - 6.0, catY + 36.4, catZ + sz * 10.5, Math.PI / 4);
      addStaticCyl(goldDomeMat, 0.22, 3.0, catX - 6.0, catY + 45.2, catZ + sz * 10.5);
    }
    // Glowing stained-glass rose window facing the capital avenues
    addStaticCyl(archResources.litWindowMat, 3.8, 0.35, catX - 10.1, catY + 13.5, catZ, 0, 0, Math.PI / 2);
    landmarkCount++;

    // 3. MONUMENTAL IMPERIAL TRIUMPHAL ARCH straddling the Grand Boulevard entrance (West vista)
    const archX = -(halfW + 14);
    const archZ = 0;
    const archY = sampleGroundY(archX, archZ);
    for (const sz of [-1, 1]) {
      addStaticBox(marbleMat, 5.8, 13.5, 4.8, archX, archY + 6.75, archZ + sz * 6.0);
      addStaticCyl(marbleMat, 0.62, 11.4, archX + 3.0, archY + 6.0, archZ + sz * 4.5);
      addStaticCyl(marbleMat, 0.62, 11.4, archX + 3.0, archY + 6.0, archZ + sz * 7.5);
    }
    addStaticBox(marbleMat, 6.4, 5.0, 18.0, archX, archY + 15.6, archZ);
    addStaticBox(goldDomeMat, 6.8, 0.65, 18.6, archX, archY + 18.4, archZ);
    addStaticBox(bronzeMat, 3.6, 2.8, 5.8, archX, archY + 20.0, archZ);
    addStaticSphere(goldDomeMat, 1.65, 2.1, 1.65, archX, archY + 22.4, archZ);
    landmarkCount++;

    // 4. FORMAL IMPERIAL PALACE SQUARE GARDENS, GILDED BRONZE STATUES & MARBLE FOUNTAINS
    const gardenCandidates: Array<[number, number]> = [
      // Framing corners of central Palace Square (strictly checked against obstacles/units)
      [-8.5, -8.5],
      [8.5, -8.5],
      [-8.5, 8.5],
      [8.5, 8.5],
      [-halfW * 0.24, -halfH * 0.42],
      [halfW * 0.24, -halfH * 0.42],
      [-halfW * 0.32, halfH * 0.36],
      [halfW * 0.32, halfH * 0.36],
    ];
    const palaceJets: THREE.Mesh[] = [];
    for (let gi = 0; gi < gardenCandidates.length; gi++) {
      const [gx, gz] = gardenCandidates[gi];
      if (!isClearOnArena(gx, gz, 38)) continue;
      const gy = sampleGroundY(gx, gz);
      // Geometric parterre clipped emerald hedges + crimson/gold imperial rose beds
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addStaticBox(hedgeMat, 2.0, 0.58, 0.68, gx + sx * 1.95, gy + 0.29, gz + sz * 2.45);
          addStaticSphere(gi % 2 === 0 ? roseRedMat : roseGoldMat, 0.62, 0.34, 0.62, gx + sx * 1.85, gy + 0.54, gz + sz * 1.85);
        }
      }
      if (gi % 2 === 0) {
        // Marble Basin Fountain with gilded finial & animated water spray
        addStaticCyl(marbleMat, 2.2, 0.58, gx, gy + 0.29, gz);
        addStaticCyl(waterMat, 1.88, 0.44, gx, gy + 0.38, gz);
        addStaticCyl(marbleMat, 0.36, 1.85, gx, gy + 1.15, gz);
        addStaticSphere(goldDomeMat, 0.42, 0.58, 0.42, gx, gy + 2.25, gz);
        const jet = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.45, 1.5, 8)), waterMat);
        jet.position.set(gx, gy + 2.65, gz);
        dynamicGroup.add(jet);
        palaceJets.push(jet);
      } else {
        // Monumental Gilded Bronze Victory Statue on Tiered Marble Column Pedestal
        addStaticBox(marbleMat, 2.1, 0.55, 2.1, gx, gy + 0.28, gz);
        addStaticBox(limestoneMat, 1.45, 2.4, 1.45, gx, gy + 1.75, gz);
        addStaticBox(goldDomeMat, 1.62, 0.18, 1.62, gx, gy + 3.0, gz);
        addStaticCyl(bronzeMat, 0.38, 2.0, gx, gy + 4.05, gz);
        addStaticSphere(goldDomeMat, 0.42, 0.48, 0.42, gx, gy + 5.3, gz);
        addStaticBox(goldDomeMat, 1.45, 0.16, 0.16, gx, gy + 4.9, gz, 0, 0, 0.42);
      }
      landmarkCount++;
    }

    // 4 perimeter avenue equestrian bronze monuments flanking the Palace Forecourt
    for (const sx of [-18, -6, 6, 18]) {
      const mz = -(halfH + 7.5);
      const gy = sampleGroundY(sx, mz);
      addStaticBox(marbleMat, 2.2, 2.4, 2.2, sx, gy + 1.2, mz);
      addStaticCyl(bronzeMat, 0.55, 2.4, sx, gy + 3.6, mz);
      addStaticSphere(goldDomeMat, 0.46, 0.52, 0.46, sx, gy + 5.1, mz);
      landmarkCount++;
    }

    if (palaceJets.length > 0) {
      animators.push((elapsed) => {
        for (let i = 0; i < palaceJets.length; i++) {
          palaceJets[i].scale.set(1, 0.85 + Math.sin(elapsed * 5.0 + i) * 0.2, 1);
        }
      });
    }
  }

  // =========================================================================
  // MAP 11: NAVAL DREADNOUGHT — Deck Teak Inlays, Radar Director, Funnel Smoke & Sea Spray
  // =========================================================================
  else if (artId === 'naval_dreadnought') {
    steamColorHex = 0x5c646c;
    steamOpacity = 0.44;
    const teakMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.woodMap, color: 0xa6825a, roughness: 0.82 }));
    const brassMat = archResources.brassMat;
    const redBuoyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd94236, roughness: 0.6 }));
    const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f0e4, roughness: 0.72 }));
    const darkSteelMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.steelImperial, color: 0x3b4550, metalness: 0.72, roughness: 0.38 }));

    // 1. Detailed Teakwood Deck Plank Strips & Brass Trim Borders running along the armored deck
    const teakStrip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(arenaW - 4, arenaH - 4)), teakMat);
    teakStrip.rotation.x = -Math.PI / 2;
    teakStrip.position.set(0, 0.032, 0);
    teakStrip.receiveShadow = true;
    dynamicGroup.add(teakStrip);

    // 2. Red-and-White Life-Ring Buoys mounted along perimeter railings
    const deckD = arenaH + 4.5;
    const deckW = arenaW + 10;
    const buoyGeo = trackGeo(new THREE.TorusGeometry(0.45, 0.13, 6, 12));
    for (const sz of [-1, 1]) {
      for (let i = -3; i <= 3; i += 2) {
        const buoy = new THREE.Mesh(buoyGeo, redBuoyMat);
        buoy.position.set(i * (deckW * 0.12), 0.92, sz * (deckD * 0.5 - 0.22));
        dynamicGroup.add(buoy);
      }
    }

    // 3. Rotating Fire-Control Radar Director + Tall Tripod Radio Mast & Smoking Battleship Funnels
    const bridgeX = deckW * 0.28;
    const bridgeZ = -(deckD * 0.5 + 6.5);
    addStaticCyl(darkSteelMat, 0.38, 18.0, bridgeX - 5.5, 15.0, bridgeZ);
    addStaticBox(darkSteelMat, 7.5, 0.24, 0.24, bridgeX - 5.5, 21.5, bridgeZ);
    addStaticBox(redBuoyMat, 3.2, 0.9, 0.12, bridgeX - 3.2, 22.8, bridgeZ);
    const radarGroup = new THREE.Group();
    radarGroup.position.set(bridgeX, 27.5, bridgeZ);
    const dish = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 2.2, 5.4)), darkSteelMat);
    const mastCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.65, 1.2, 8)), brassMat);
    radarGroup.add(dish, mastCap);
    dynamicGroup.add(radarGroup);

    // Billowing coal-smoke plumes rising from the twin armored funnels!
    registerSmokeStack(bridgeX - 4.2, 17.5, bridgeZ - 3.5, quality === 'low' ? 4 : 7, 18, 2.8);
    registerSmokeStack(bridgeX + 4.2, 17.5, bridgeZ - 3.5, quality === 'low' ? 4 : 7, 18, 2.8);

    // 4. Wind-Whipped White Bow Sea Spray & Circling Ocean Seabirds
    const sprayMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6f4fc, transparent: true, opacity: 0.38, depthWrite: false }));
    const sprayInst = new THREE.InstancedMesh(unitSphere, sprayMat, 14);
    const birdInst = new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry(1.1, 0.08, 0.3)), whiteMat, 8);
    dynamicGroup.add(sprayInst, birdInst);

    animators.push((elapsed, dt) => {
      radarGroup.rotation.y += dt * 1.15;
      for (let i = 0; i < 14; i++) {
        const life = (elapsed * 0.7 + i / 14) % 1;
        const side = i % 2 === 0 ? 1 : -1;
        tmpDummy.position.set(
          -deckW * 0.5 - 12 + life * 26,
          -2.2 + Math.sin(life * Math.PI) * 4.2,
          side * (deckD * 0.35 + life * 6.5),
        );
        tmpDummy.scale.setScalar(0.9 + life * 2.2);
        tmpDummy.updateMatrix();
        sprayInst.setMatrixAt(i, tmpDummy.matrix);
      }
      sprayInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < 8; i++) {
        const a = elapsed * 0.32 + i * 1.4;
        tmpDummy.position.set(Math.cos(a) * 34, 15 + (i % 3) * 3.5, Math.sin(a) * 26);
        tmpDummy.rotation.set(0, -a, Math.sin(elapsed * 7 + i) * 0.25);
        tmpDummy.scale.setScalar(1);
        tmpDummy.updateMatrix();
        birdInst.setMatrixAt(i, tmpDummy.matrix);
      }
      birdInst.instanceMatrix.needsUpdate = true;
    });
    landmarkCount += 10;
  }

  // =========================================================================
  // MAP 12: SKY AIRSHIP — Multi-Tier Cloud Abyss, Distant Mountain Peaks & High-Altitude Wind Trails
  // =========================================================================
  else if (artId === 'sky_airship') {
    const deckW = arenaW + 12;
    const deckD = arenaH + 5;
    const deepCloudMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8e8f5,
        emissive: 0xa0bedc,
        emissiveIntensity: 0.22,
        roughness: 0.96,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const highCirrusMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    const peakMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7b98b8, roughness: 0.95 }));
    const snowTipMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.88 }));
    const pennantMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb82e2e, roughness: 0.78, side: THREE.DoubleSide }));
    const streakMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf2f8ff,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
    );

    // 1. Multi-Tier Cumulus Cloud Sea (Mid Flank Banks at y = -16..-28m + Deep Abyss at y = -48..-68m)
    const deepCount = quality === 'low' ? 18 : 30;
    const deepCloudGeo = trackGeo(new THREE.DodecahedronGeometry(16, 1));
    const deepClouds = new THREE.InstancedMesh(deepCloudGeo, deepCloudMat, deepCount);
    const deepSeeds: Array<{ x: number; y: number; z: number; sx: number; sz: number; sp: number }> = [];
    for (let i = 0; i < deepCount; i++) {
      const isNearBank = i < 12;
      const side = i % 2 === 0 ? 1 : -1;
      deepSeeds.push({
        x: (rand() - 0.5) * (isNearBank ? 240 : 480),
        y: isNearBank ? -14 - rand() * 14 : -44 - rand() * 24,
        z: isNearBank ? side * (deckD * 0.5 + 16 + rand() * 44) : (rand() - 0.5) * 440,
        sx: isNearBank ? 1.4 + rand() * 0.9 : 1.9 + rand() * 1.4,
        sz: isNearBank ? 1.1 + rand() * 0.7 : 1.3 + rand() * 1.1,
        sp: isNearBank ? 4.8 + rand() * 3.2 : 2.2 + rand() * 2.4,
      });
    }
    deepClouds.frustumCulled = false;
    dynamicGroup.add(deepClouds);

    // Distant snow-capped alpine mountain peaks emerging far below through the vast cloud sea (creates immense height!)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.25;
      const dist = 125 + (i % 3) * 35;
      const px = Math.cos(a) * dist;
      const pz = Math.sin(a) * dist;
      addStaticCone(peakMat, 22, 36, px, -36, pz, i * 0.9);
      addStaticCone(snowTipMat, 11.0, 17, px, -24, pz, i * 0.9);
    }

    // 2. High-Altitude Cirrus Cloud Ribbons overhead (y = +46m)
    const cirrusGeo = trackGeo(new THREE.PlaneGeometry(54, 14));
    cirrusGeo.rotateX(Math.PI / 2);
    const cirrusInst = new THREE.InstancedMesh(cirrusGeo, highCirrusMat, 10);
    cirrusInst.frustumCulled = false;
    dynamicGroup.add(cirrusInst);

    // 3. Fast Jetstream Wind-Streak Vapor Trails racing past the hull edges
    const streakCount = quality === 'low' ? 12 : 24;
    const streakGeo = trackGeo(new THREE.BoxGeometry(11, 0.08, 0.14));
    const streakInst = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
    const streakSeeds: Array<{ x: number; y: number; z: number; sp: number }> = [];
    for (let i = 0; i < streakCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      streakSeeds.push({
        x: (rand() - 0.5) * 180,
        y: -6 + rand() * 22,
        z: side * (deckD * 0.5 + 4 + rand() * 28),
        sp: 24 + rand() * 18,
      });
    }
    streakInst.frustumCulled = false;
    dynamicGroup.add(streakInst);

    // 4. Fluttering Imperial Crimson Pennant Flags along the Brass Deck Railings
    const pennantGeo = trackGeo(new THREE.PlaneGeometry(2.2, 0.72));
    const pennantMeshes: THREE.Mesh[] = [];
    for (const sz of [-1, 1]) {
      for (const frac of [-0.36, 0, 0.36]) {
        const flag = new THREE.Mesh(pennantGeo, pennantMat);
        flag.position.set(frac * deckW, 2.05, sz * (deckD * 0.5 - 0.3));
        dynamicGroup.add(flag);
        pennantMeshes.push(flag);
      }
    }

    animators.push((elapsed) => {
      for (let i = 0; i < deepCount; i++) {
        const d = deepSeeds[i];
        const dx = ((d.x + elapsed * d.sp + 240) % 480) - 240;
        tmpDummy.position.set(dx, d.y, d.z);
        tmpDummy.rotation.set(0, i * 0.5, 0);
        tmpDummy.scale.set(d.sx, 0.36, d.sz);
        tmpDummy.updateMatrix();
        deepClouds.setMatrixAt(i, tmpDummy.matrix);
      }
      deepClouds.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < 10; i++) {
        const cx = (((i * 48 + elapsed * 3.4) % 440) - 220);
        tmpDummy.position.set(cx, 48 + (i % 3) * 8, (i - 5) * 34);
        tmpDummy.rotation.set(0, 0.15, 0);
        tmpDummy.scale.set(1.2, 1, 0.9);
        tmpDummy.updateMatrix();
        cirrusInst.setMatrixAt(i, tmpDummy.matrix);
      }
      cirrusInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < streakCount; i++) {
        const st = streakSeeds[i];
        const sx = ((st.x + elapsed * st.sp + 90) % 180) - 90;
        tmpDummy.position.set(sx, st.y, st.z);
        tmpDummy.rotation.set(0, 0, 0);
        tmpDummy.scale.setScalar(1);
        tmpDummy.updateMatrix();
        streakInst.setMatrixAt(i, tmpDummy.matrix);
      }
      streakInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < pennantMeshes.length; i++) {
        pennantMeshes[i].rotation.y = Math.sin(elapsed * 9.5 + i * 1.4) * 0.28;
      }
    });
    landmarkCount += 12;
  }

  // =========================================================================
  // MAP 13: SCHWARZWALD — Dense Ancient European Forest, Brooks, Clearings, Cabins & Morning Mist
  // =========================================================================
  else if (artId === 'schwarzwald_forest') {
    steamColorHex = 0xe8efe8;
    steamOpacity = 0.36;
    const darkSpruceMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x24422a, roughness: 0.92 }));
    const midSpruceMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x325a34, roughness: 0.9 }));
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.woodMap, color: 0x4c3420, roughness: 0.92 }));
    const mossStoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x546e4c, roughness: 0.94 }));
    const brookMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.oceanMap,
        color: 0x3b788a,
        roughness: 0.18,
        metalness: 0.22,
      }),
    );
    const clearingFlowerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xead468, roughness: 0.85 }));

    // 1. Deep Towering Black-Forest Spruce Canopy Wall encircling the entire Schwarzwald valley
    const wallTreeCount = quality === 'low' ? 40 : 72;
    const canopyConeGeo = trackGeo(new THREE.ConeGeometry(3.5, 12.8, 7));
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.72, 6.2, 6));
    const canopyInst = new THREE.InstancedMesh(canopyConeGeo, darkSpruceMat, wallTreeCount * 2);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, wallTreeCount);

    for (let i = 0; i < wallTreeCount; i++) {
      const a = (i / wallTreeCount) * Math.PI * 2;
      const ringOff = 6.5 + (i % 4) * 7.5;
      const tx = Math.cos(a) * (halfW + ringOff);
      const tz = Math.sin(a) * (halfH + ringOff);
      const gy = sampleGroundY(tx, tz);
      const sc = 1.25 + (i % 3) * 0.34;

      tmpDummy.position.set(tx, gy + 2.8 * sc, tz);
      tmpDummy.rotation.set(0, i * 0.7, 0);
      tmpDummy.scale.setScalar(sc);
      tmpDummy.updateMatrix();
      trunkInst.setMatrixAt(i, tmpDummy.matrix);

      // Lower & upper dense spruce tiers
      tmpDummy.position.set(tx, gy + 7.2 * sc, tz);
      tmpDummy.scale.set(sc * 1.15, sc, sc * 1.15);
      tmpDummy.updateMatrix();
      canopyInst.setMatrixAt(i * 2, tmpDummy.matrix);

      tmpDummy.position.set(tx, gy + 11.6 * sc, tz);
      tmpDummy.scale.set(sc * 0.78, sc * 0.85, sc * 0.78);
      tmpDummy.updateMatrix();
      canopyInst.setMatrixAt(i * 2 + 1, tmpDummy.matrix);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    dynamicGroup.add(trunkInst, canopyInst);
    landmarkCount += 8;

    // 2. Cozy Half-Timbered Black-Forest Ranger Cabins with Smoking Chimneys in Forest Clearings
    const cabinSpots: Array<[number, number, number]> = [
      [-halfW - 12, -halfH * 0.42, 0.5],
      [halfW + 13, -halfH * 0.35, -0.4],
      [-halfW * 0.3, -halfH - 12, 0.15],
      [halfW * 0.35, halfH + 13, 2.8],
    ];
    for (const [cx, cz, cr] of cabinSpots) {
      buildPerimeterCottage(cx, cz, cr, 0x7b5332, 0x5a402c, true, true);
    }

    // 3. Meandering Forest Brook & Mossy Fallen Logs / Forest Clearing Wildflowers
    const brook = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.5, arenaH + 36)), brookMat);
    brook.rotation.x = -Math.PI / 2;
    brook.position.set(-halfW - 5.5, 0.04, 0);
    dynamicGroup.add(brook);

    const logCount = Math.round(24 * density);
    for (let i = 0; i < logCount; i++) {
      const lx = (rand() - 0.5) * (arenaW + 18);
      const lz = (rand() - 0.5) * (arenaH + 18);
      if (Math.abs(lx) < halfW && Math.abs(lz) < halfH && !isClearOnArena(lx, lz, 40)) continue;
      const gy = sampleGroundY(lx, lz);
      if (i % 3 === 0) {
        // Fallen mossy pine trunk
        addStaticCyl(trunkMat, 0.34, 3.6, lx, gy + 0.32, lz, Math.PI / 2, rand() * Math.PI);
        addStaticSphere(mossStoneMat, 0.85, 0.25, 0.65, lx, gy + 0.45, lz);
      } else if (i % 3 === 1) {
        // Sunlit forest clearing wildflower patch
        addStaticSphere(clearingFlowerMat, 0.72, 0.22, 0.72, lx, gy + 0.12, lz);
      } else {
        // Mossy forest boulder & fern mound
        addStaticSphere(midSpruceMat, 1.1, 0.55, 1.0, lx, gy + 0.24, lz);
      }
    }

    // 4. Drifting Golden-Blue Morning Forest Mist Ribbons threading low between the pine trunks
    const fogCount = quality === 'low' ? 10 : 20;
    const fogMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xdae8df,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    );
    const fogGeo = trackGeo(new THREE.PlaneGeometry(24, 10));
    fogGeo.rotateX(-Math.PI / 2);
    const fogInst = new THREE.InstancedMesh(fogGeo, fogMat, fogCount);
    const fogSeeds: Array<{ x: number; z: number; sp: number; sc: number }> = [];
    for (let i = 0; i < fogCount; i++) {
      fogSeeds.push({
        x: (rand() - 0.5) * (arenaW + 30),
        z: (rand() - 0.5) * (arenaH + 26),
        sp: 0.65 + rand() * 0.7,
        sc: 0.85 + rand() * 0.9,
      });
    }
    dynamicGroup.add(fogInst);
    animators.push((elapsed, dt) => {
      textures.oceanMap.offset.y = (textures.oceanMap.offset.y + dt * 0.06) % 1;
      for (let i = 0; i < fogCount; i++) {
        const fs = fogSeeds[i];
        const fx = ((fs.x + elapsed * fs.sp + halfW + 18) % (arenaW + 36)) - (halfW + 18);
        tmpDummy.position.set(fx, sampleGroundY(fx, fs.z) + 0.65, fs.z);
        tmpDummy.rotation.set(0, Math.sin(elapsed * 0.18 + i) * 0.15, 0);
        tmpDummy.scale.set(fs.sc, 1, fs.sc * 0.8);
        tmpDummy.updateMatrix();
        fogInst.setMatrixAt(i, tmpDummy.matrix);
      }
      fogInst.instanceMatrix.needsUpdate = true;
    });
    landmarkCount += 8;
  }

  // =========================================================================
  // SHARED INSTANCED RISING STEAM / CHIMNEY SMOKE PLUMES (1 DRAW CALL TOTAL!)
  // =========================================================================
  if (steamSources.length > 0) {
    const puffGeo = trackGeo(new THREE.DodecahedronGeometry(0.65, 1));
    const puffMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: steamColorHex,
        roughness: 0.96,
        transparent: true,
        opacity: steamOpacity,
        depthWrite: false,
      }),
    );
    const puffInst = new THREE.InstancedMesh(puffGeo, puffMat, steamSources.length);
    puffInst.frustumCulled = false;
    dynamicGroup.add(puffInst);

    animators.push((elapsed) => {
      for (let i = 0; i < steamSources.length; i++) {
        const p = steamSources[i];
        const t = (elapsed * (p.riseSpeed / p.maxRise) + p.phase) % 1;
        const sc = p.baseScale * (0.55 + t * 1.65) * Math.sin(Math.min(1, t * 4) * (Math.PI * 0.5)) * (1 - t * 0.45);
        tmpDummy.position.set(
          p.baseX + p.driftX * t * 3.2 + Math.sin(elapsed * 1.1 + i) * 0.4,
          p.baseY + t * p.maxRise,
          p.baseZ + p.driftZ * t * 3.2,
        );
        tmpDummy.rotation.set(t * 1.4, elapsed * 0.4 + i, 0);
        tmpDummy.scale.setScalar(Math.max(0.05, sc));
        tmpDummy.updateMatrix();
        puffInst.setMatrixAt(i, tmpDummy.matrix);
      }
      puffInst.instanceMatrix.needsUpdate = true;
    });
  }

  // Merge all static landmark geometry by material to keep draw calls super low!
  if (staticGroup.children.length > 0) {
    const mergedStatic = mergeStaticGroupByMaterial(staticGroup);
    mergedStatic.name = `Stage510_MergedStatic_${artId}`;
    root.add(mergedStatic);
  }

  let animTick = 0;
  let particleScaleCfg = 1.0;
  let waterWaveDetailCfg = 1.0;

  const setPerformanceConfig = (opts: { particleScale: number; waterWaveDetail: number }) => {
    particleScaleCfg = opts.particleScale;
    waterWaveDetailCfg = opts.waterWaveDetail;
  };

  const update = (elapsed: number, dt: number, cameraPos: THREE.Vector3, nightFactor: number) => {
    animTick += 1;
    // Throttle ambient landmark animations on lower particle/water budgets
    if (particleScaleCfg < 0.6 && waterWaveDetailCfg < 0.6 && animTick % 2 !== 0) {
      return;
    }
    const scaledElapsed = elapsed * Math.max(0.35, waterWaveDetailCfg);
    for (let i = 0; i < animators.length; i++) {
      animators[i](scaledElapsed, dt, cameraPos, nightFactor);
    }
  };

  const dispose = () => {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry && !ownedGeos.includes(obj.geometry)) {
        obj.geometry.dispose();
      }
    });
  };

  return {
    root,
    artId,
    profile,
    landmarkCount,
    update,
    setPerformanceConfig,
    dispose,
  };
}
