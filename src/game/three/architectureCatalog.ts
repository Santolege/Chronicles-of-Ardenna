/**
 * Stage 5.4 — Early-20th-Century European Architectural Catalog, Urban District Classifier,
 * Deterministic Neighbor Anti-Repetition Planner & Procedural Sign/Number/Clock Atlases.
 *
 * Designed specifically for the world of Ardenna: 24 visually distinct architectural families,
 * 4 urban district identities (historic_center, wealthy_quarter, industrial, outskirts),
 * 100% deterministic hashing (zero Math.random), and Node-safe texture atlas generation.
 */

import * as THREE from 'three';
import type { MapDistrictZone, MapObstacle, MissionTheme } from '../types';

export const URBAN_FACADE_FAMILIES = [
  'corner_building',
  'townhouse',
  'mansion',
  'inn',
  'bakery',
  'pharmacy',
  'bookshop',
  'cafe',
  'post_office',
  'civic_hall',
  'market_pavilion',
  'mansard_residence',
  // Stage 5.4 expansion -> 24 visually distinct early-20th-century European architectural families:
  'grand_hotel',
  'railway_station',
  'workshop',
  'bank',
  'school',
  'hospital',
  'cathedral',
  'clock_tower',
  'windmill',
  'factory_hall',
  'half_timbered_house',
  'country_cottage',
] as const;

export type UrbanFacadeFamily = (typeof URBAN_FACADE_FAMILIES)[number];

export const URBAN_DISTRICT_TYPES = [
  'historic_center',
  'wealthy_quarter',
  'industrial',
  'outskirts',
] as const;

export type UrbanDistrictType = (typeof URBAN_DISTRICT_TYPES)[number];

export type ArchitecturalRoofVariant =
  | 'gabled'
  | 'stepped_gable'
  | 'mansard'
  | 'hipped'
  | 'dome'
  | 'sawtooth'
  | 'barrel_vault'
  | 'cathedral_spire'
  | 'conical_mill';

export interface BuildingDesignSpec {
  family: UrbanFacadeFamily;
  district: UrbanDistrictType;
  roofVariant: ArchitecturalRoofVariant;
  facadeColorIndex: number;
  roofColorIndex: number;
  shutterVariant: 0 | 1;
  awningIndex: number;
  houseNumberIndex: number;
  houseNumberText: string;
  signTileIndex: number | null;
  useBrick: boolean;
  hasHalfTimber: boolean;
  hasDecorativeBrick: boolean;
  hasShutters: boolean;
  hasFlowerBoxes: boolean;
  hasWroughtBalcony: boolean;
  hasGroundArches: boolean;
  hasFacadeClock: boolean;
  hasDormers: boolean;
  blossomColorIndex: 0 | 1 | 2;
  seedVal: number;
}

export const HOUSE_NUMBER_LABELS = [
  '4',
  '7',
  '11',
  '14',
  '18',
  '21',
  '24',
  '27',
  '32',
  '36',
  '41',
  '45',
  '48',
  '53',
  '62',
  '74',
] as const;

/**
 * 16-cell (4x4) shop sign & civic plaque UV atlas layout.
 * Cells 0..11 are distinct illustrated trade/civic fascia signs; cells 12..15 are heraldic plaques.
 */
export const SIGN_ATLAS_INDEX_BY_FAMILY: Partial<Record<UrbanFacadeFamily, number>> = {
  bakery: 0,
  pharmacy: 1,
  bookshop: 2,
  cafe: 3,
  inn: 4,
  grand_hotel: 5,
  post_office: 6,
  bank: 7,
  railway_station: 8,
  workshop: 9,
  school: 10,
  hospital: 11,
  market_pavilion: 12,
  civic_hall: 13,
};

/**
 * Deterministic 32-bit integer hash (zero Math.random, bit-identical across reloads & runtimes).
 */
export function hashObstacleSeed(
  obs: Pick<MapObstacle, 'x' | 'y' | 'w' | 'h'> & { id?: string },
  salt = 0,
): number {
  let h = (2166136261 ^ salt) >>> 0;
  const nums = [Math.round(obs.x), Math.round(obs.y), Math.round(obs.w), Math.round(obs.h)];
  for (let i = 0; i < nums.length; i++) {
    h ^= nums[i] & 0xffff;
    h = Math.imul(h, 16777619) >>> 0;
    h ^= (nums[i] >>> 16) & 0xffff;
    h = Math.imul(h, 16777619) >>> 0;
  }
  if (obs.id) {
    for (let i = 0; i < obs.id.length; i++) {
      h ^= obs.id.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
  }
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Classifies a building's urban district zone (`historic_center`, `wealthy_quarter`,
 * `industrial`, or `outskirts`) deterministically from map theme, authored district boxes,
 * obstacle label/archStyle, and relative position inside the city.
 */
export function resolveUrbanDistrict(
  obs: Pick<MapObstacle, 'x' | 'y' | 'w' | 'h' | 'archStyle' | 'label'>,
  theme: MissionTheme,
  districts?: MapDistrictZone[],
  mapWidth = 2200,
  mapHeight = 1600,
): UrbanDistrictType {
  const lbl = (obs.label ?? '').toLowerCase();
  const cx = obs.x + obs.w * 0.5;
  const cy = obs.y + obs.h * 0.5;

  // Explicit industrial markers always belong to industrial quarter
  if (
    obs.archStyle === 'factory_hall' ||
    obs.archStyle === 'blast_furnace' ||
    obs.archStyle === 'crane' ||
    lbl.includes('цех') ||
    lbl.includes('литей') ||
    lbl.includes('завод') ||
    lbl.includes('депо') ||
    lbl.includes('пакгауз') ||
    lbl.includes('склад угля') ||
    lbl.includes('док')
  ) {
    return 'industrial';
  }

  // Explicit rural/outskirts markers
  if (
    obs.archStyle === 'chalet' ||
    lbl.includes('мельниц') ||
    lbl.includes('коттедж') ||
    lbl.includes('сторожк') ||
    lbl.includes('амбар') ||
    lbl.includes('леснич') ||
    lbl.includes('приют') ||
    lbl.includes('шале') ||
    lbl.includes('ферм')
  ) {
    return 'outskirts';
  }

  // Explicit wealthy/imperial markers
  if (
    obs.archStyle === 'palace' ||
    lbl.includes('дворц') ||
    lbl.includes('дворец') ||
    lbl.includes('министер') ||
    lbl.includes('особняк') ||
    lbl.includes('банк') ||
    lbl.includes('отель') ||
    lbl.includes('судовладел') ||
    lbl.includes('клуб')
  ) {
    return 'wealthy_quarter';
  }

  // Check authored district zones if present
  if (districts && districts.length > 0) {
    let bestDist: MapDistrictZone | null = null;
    let bestScore = Infinity;
    for (const d of districts) {
      if (d.w && d.h) {
        const inside = cx >= d.x - 40 && cx <= d.x + d.w + 40 && cy >= d.y - 40 && cy <= d.y + d.h + 40;
        if (inside) {
          bestDist = d;
          bestScore = 0;
          break;
        }
        const dcx = d.x + d.w * 0.5;
        const dcy = d.y + d.h * 0.5;
        const dist = Math.hypot(cx - dcx, cy - dcy);
        if (dist < bestScore) {
          bestScore = dist;
          bestDist = d;
        }
      } else {
        const dist = Math.hypot(cx - d.x, cy - d.y);
        if (dist < bestScore) {
          bestScore = dist;
          bestDist = d;
        }
      }
    }
    if (bestDist && bestScore < 420) {
      const dn = bestDist.name.toLowerCase();
      if (
        dn.includes('док') ||
        dn.includes('груз') ||
        dn.includes('депо') ||
        dn.includes('литей') ||
        dn.includes('сортиров') ||
        bestDist.kind === 'railway'
      ) {
        return 'industrial';
      }
      if (
        dn.includes('дворц') ||
        dn.includes('корон') ||
        dn.includes('министер') ||
        dn.includes('верхняя торговая') ||
        dn.includes('верхняя набереж')
      ) {
        return 'wealthy_quarter';
      }
      if (
        dn.includes('ратуш') ||
        dn.includes('рыноч') ||
        dn.includes('собор') ||
        dn.includes('пекар') ||
        dn.includes('торгов') ||
        dn.includes('фонтан')
      ) {
        return 'historic_center';
      }
      if (
        dn.includes('деревн') ||
        dn.includes('шале') ||
        dn.includes('мельниц') ||
        dn.includes('блокпост') ||
        dn.includes('западные ворота') ||
        dn.includes('предполье') ||
        dn.includes('разрушен')
      ) {
        return 'outskirts';
      }
    }
  }

  // Theme & normalized distance from city center determines organic urban zoning rings
  const normDist = Math.hypot(
    (cx - mapWidth * 0.5) / Math.max(1, mapWidth * 0.5),
    (cy - mapHeight * 0.5) / Math.max(1, mapHeight * 0.5),
  );

  if (theme === 'foundry_dusk') {
    return normDist > 0.85 ? 'outskirts' : 'industrial';
  }
  if (theme === 'valley_bridge' || theme === 'alpine_snow') {
    return normDist < 0.42 ? 'historic_center' : 'outskirts';
  }
  if (theme === 'harbor_coast') {
    return cy > mapHeight * 0.56 ? 'industrial' : normDist < 0.5 ? 'historic_center' : 'outskirts';
  }
  if (theme === 'eisengrad_capital') {
    if (normDist < 0.58) return 'wealthy_quarter';
    if (cy > mapHeight * 0.72) return 'outskirts';
    return 'historic_center';
  }
  if (theme === 'osthaven_urban') {
    if (cy > mapHeight * 0.65) return 'industrial';
    if (cx > mapWidth * 0.62 && cy < mapHeight * 0.45) return 'wealthy_quarter';
    if (normDist > 0.88) return 'outskirts';
    return 'historic_center';
  }
  if (theme === 'verden_night') {
    if (cy < mapHeight * 0.36) return 'industrial';
    if (normDist < 0.56) return 'wealthy_quarter';
    return 'historic_center';
  }
  if (theme === 'brul_city') {
    if (normDist < 0.55) return 'historic_center';
    if (cy < mapHeight * 0.32 && cx > mapWidth * 0.45) return 'wealthy_quarter';
    if (normDist > 0.86) return 'outskirts';
    return 'historic_center';
  }

  return normDist > 0.72 ? 'outskirts' : 'historic_center';
}

const DISTRICT_FAMILY_POOLS: Record<UrbanDistrictType, readonly UrbanFacadeFamily[]> = {
  historic_center: [
    'half_timbered_house',
    'bakery',
    'pharmacy',
    'bookshop',
    'cafe',
    'inn',
    'townhouse',
    'corner_building',
    'market_pavilion',
    'post_office',
    'school',
    'mansard_residence',
    'bank',
    'hospital',
  ],
  wealthy_quarter: [
    'mansard_residence',
    'mansion',
    'grand_hotel',
    'bank',
    'corner_building',
    'post_office',
    'cafe',
    'bookshop',
    'pharmacy',
    'civic_hall',
    'school',
    'hospital',
    'townhouse',
  ],
  industrial: [
    'factory_hall',
    'workshop',
    'railway_station',
    'market_pavilion',
    'townhouse',
    'bakery',
    'inn',
    'post_office',
    'hospital',
  ],
  outskirts: [
    'country_cottage',
    'half_timbered_house',
    'townhouse',
    'inn',
    'bakery',
    'workshop',
    'school',
    'pharmacy',
    'market_pavilion',
  ],
};

/**
 * Deterministically assigns one of the 24 European architectural families to a building
 * obstacle based on its authored archStyle, Russian/English label, district zone, footprint
 * proportions, and optional neighbor-avoidance list.
 */
export function pickUrbanFacadeFamily(
  obs: Pick<MapObstacle, 'x' | 'y' | 'w' | 'h' | 'archStyle' | 'label' | 'stories'> & { id?: string },
  theme: MissionTheme,
  districtOverride?: UrbanDistrictType,
  avoidFamilies?: ReadonlySet<UrbanFacadeFamily>,
): UrbanFacadeFamily {
  const lbl = (obs.label ?? '').toLowerCase();

  // 1. Explicit authored landmarks & semantic building names
  if (obs.archStyle === 'clock_tower' || lbl.includes('часовая башня') || lbl.includes('башня курант') || lbl.includes('башня с часами')) {
    return 'clock_tower';
  }
  if (obs.archStyle === 'cathedral' || lbl.includes('собор') || lbl.includes('часовн') || lbl.includes('cathedral')) {
    return 'cathedral';
  }
  if (lbl.includes('мельниц') || lbl.includes('windmill')) {
    return 'windmill';
  }
  if (lbl.includes('вокзал') || lbl.includes('станция') || lbl.includes('депо') || lbl.includes('station')) {
    return 'railway_station';
  }
  if (
    obs.archStyle === 'factory_hall' ||
    obs.archStyle === 'blast_furnace' ||
    lbl.includes('литей') ||
    lbl.includes('прокатн') ||
    lbl.includes('цех') ||
    lbl.includes('завод')
  ) {
    return 'factory_hall';
  }
  if (obs.archStyle === 'city_hall' || lbl.includes('ратуш') || lbl.includes('судебн') || lbl.includes('министер') || lbl.includes('управа') || lbl.includes('штаб')) {
    return 'civic_hall';
  }
  if (lbl.includes('почт') || lbl.includes('телеграф') || lbl.includes('канцеляр') || lbl.includes('post')) {
    return 'post_office';
  }
  if (lbl.includes('банк') || lbl.includes('казнач') || lbl.includes('контора') || lbl.includes('тамож') || lbl.includes('bank')) {
    return 'bank';
  }
  if (lbl.includes('школ') || lbl.includes('лицей') || lbl.includes('гимназ') || lbl.includes('училищ') || lbl.includes('school')) {
    return 'school';
  }
  if (lbl.includes('больниц') || lbl.includes('госпитал') || lbl.includes('лазарет') || lbl.includes('hospital')) {
    return 'hospital';
  }
  if (lbl.includes('гранд-отел') || lbl.includes('отель') || lbl.includes('офицерский клуб') || lbl.includes('hotel')) {
    return 'grand_hotel';
  }
  if (lbl.includes('гостин') || lbl.includes('постоял') || lbl.includes('приют') || lbl.includes('inn') || lbl.includes('трактир')) {
    return 'inn';
  }
  if (lbl.includes('мастерск') || lbl.includes('кузниц') || lbl.includes('workshop') || lbl.includes('леснич')) {
    return 'workshop';
  }
  if (lbl.includes('рын') || lbl.includes('market') || lbl.includes('пакгауз') || lbl.includes('склад') || lbl.includes('ангар')) {
    return 'market_pavilion';
  }
  if (lbl.includes('кафе') || lbl.includes('cafe') || lbl.includes('бистро') || lbl.includes('кофейн')) {
    return 'cafe';
  }
  if (lbl.includes('пекар') || lbl.includes('bakery') || lbl.includes('лавк')) {
    return 'bakery';
  }
  if (lbl.includes('аптек') || lbl.includes('pharm')) {
    return 'pharmacy';
  }
  if (lbl.includes('книж') || lbl.includes('book') || lbl.includes('библио') || lbl.includes('архив')) {
    return 'bookshop';
  }
  if (obs.archStyle === 'palace' || lbl.includes('особняк') || lbl.includes('mansion') || lbl.includes('двор') || lbl.includes('дом капитан')) {
    return 'mansion';
  }
  if (obs.archStyle === 'chalet' || lbl.includes('коттедж') || lbl.includes('сторожк') || lbl.includes('шале')) {
    return 'country_cottage';
  }
  if (lbl.includes('фахверк')) {
    return 'half_timbered_house';
  }

  // 2. Deterministic district-weighted selection across the 24 architectural families
  const district = districtOverride ?? resolveUrbanDistrict(obs, theme);
  const h = hashObstacleSeed(obs, 5401);
  const aspect = Math.max(obs.w, obs.h) / Math.max(1, Math.min(obs.w, obs.h));

  const pool = DISTRICT_FAMILY_POOLS[district];
  const candidates: UrbanFacadeFamily[] = [];

  // Prefer signature architectural silhouettes matched to footprint geometry
  if (aspect < 1.24 && obs.w >= 115 && h % 4 === 0 && district !== 'industrial') {
    candidates.push('corner_building');
  }
  if (obs.w >= 210 && obs.h >= 115 && h % 3 === 0) {
    candidates.push(district === 'industrial' ? 'factory_hall' : district === 'wealthy_quarter' ? 'grand_hotel' : 'market_pavilion');
  }
  if (obs.w <= 125 && obs.h <= 115 && district === 'outskirts') {
    candidates.push('country_cottage', 'half_timbered_house');
  }

  const startIdx = h % pool.length;
  for (let i = 0; i < pool.length; i++) {
    const f = pool[(startIdx + i) % pool.length];
    if (!candidates.includes(f)) candidates.push(f);
  }

  if (avoidFamilies && avoidFamilies.size > 0) {
    for (const c of candidates) {
      if (!avoidFamilies.has(c)) return c;
    }
  }
  return candidates[0];
}

/**
 * Picks a roof silhouette tailored to the building's architectural family and district
 * so skylines feature true variety (gabled, stepped Flemish gable, mansard, hipped,
 * copper dome, industrial sawtooth, vaulted station hall, cathedral spires).
 */
export function pickRoofVariant(
  family: UrbanFacadeFamily,
  district: UrbanDistrictType,
  theme: MissionTheme,
  seedVal: number,
  explicitRoof?: MapObstacle['roofStyle'],
  archStyle?: MapObstacle['archStyle'],
): ArchitecturalRoofVariant {
  if (family === 'cathedral' || archStyle === 'cathedral') return 'cathedral_spire';
  if (family === 'windmill') return 'conical_mill';
  if (family === 'factory_hall' || archStyle === 'factory_hall' || archStyle === 'blast_furnace') {
    return 'sawtooth';
  }
  if (family === 'railway_station' || family === 'market_pavilion') {
    return 'barrel_vault';
  }
  if (explicitRoof === 'dome' || archStyle === 'palace') return 'dome';
  if (explicitRoof === 'flat') return 'sawtooth';

  if (family === 'half_timbered_house' || family === 'country_cottage') {
    return seedVal % 3 === 0 ? 'stepped_gable' : 'gabled';
  }
  if (family === 'mansard_residence' || family === 'grand_hotel' || family === 'mansion') {
    return 'mansard';
  }
  if (family === 'civic_hall' || family === 'bank' || family === 'hospital') {
    return seedVal % 2 === 0 ? 'mansard' : 'hipped';
  }
  if (family === 'school' || family === 'bakery' || family === 'bookshop' || family === 'inn') {
    return seedVal % 3 === 0 ? 'stepped_gable' : seedVal % 3 === 1 ? 'gabled' : 'hipped';
  }
  if (family === 'pharmacy' || family === 'post_office') {
    return seedVal % 2 === 0 ? 'mansard' : 'stepped_gable';
  }
  if (family === 'workshop') {
    return district === 'industrial' ? 'sawtooth' : 'gabled';
  }
  if (family === 'corner_building') {
    return 'mansard';
  }
  if (explicitRoof === 'mansard') return 'mansard';
  if (explicitRoof === 'pitched') return seedVal % 2 === 0 ? 'gabled' : 'hipped';

  if (theme === 'eisengrad_capital' || district === 'wealthy_quarter') {
    return seedVal % 3 === 0 ? 'hipped' : 'mansard';
  }
  const variants: ArchitecturalRoofVariant[] = ['gabled', 'stepped_gable', 'mansard', 'hipped'];
  return variants[seedVal % variants.length];
}

/**
 * Builds the full deterministic `BuildingDesignSpec` for a single building,
 * optionally avoiding neighboring families & palette pairs so adjacent townhouses
 * along the same street NEVER look like copy-pasted clones.
 */
export function buildBuildingDesignSpec(
  obs: Pick<MapObstacle, 'x' | 'y' | 'w' | 'h' | 'archStyle' | 'label' | 'stories' | 'roofStyle'> & { id?: string },
  theme: MissionTheme,
  paletteFacadeCount: number,
  paletteRoofCount: number,
  paletteAwningCount: number,
  options?: {
    district?: UrbanDistrictType;
    districts?: MapDistrictZone[];
    mapWidth?: number;
    mapHeight?: number;
    avoidFamilies?: ReadonlySet<UrbanFacadeFamily>;
    avoidFacadeIndices?: ReadonlySet<number>;
    avoidRoofIndices?: ReadonlySet<number>;
  },
): BuildingDesignSpec {
  const seedVal = hashObstacleSeed(obs, 5407);
  const district =
    options?.district ??
    resolveUrbanDistrict(obs, theme, options?.districts, options?.mapWidth, options?.mapHeight);
  const family = pickUrbanFacadeFamily(obs, theme, district, options?.avoidFamilies);

  const roofVariant = pickRoofVariant(family, district, theme, seedVal, obs.roofStyle, obs.archStyle);

  // Pick facade color index with district bias + neighbor anti-repetition
  const safeFacadeCount = Math.max(1, paletteFacadeCount);
  const districtOffset =
    district === 'wealthy_quarter' ? 0 : district === 'historic_center' ? 1 : district === 'outskirts' ? 2 : 3;
  let facadeColorIndex = (seedVal + districtOffset) % safeFacadeCount;
  if (options?.avoidFacadeIndices && options.avoidFacadeIndices.size > 0) {
    for (let k = 0; k < safeFacadeCount; k++) {
      const cand = (facadeColorIndex + k) % safeFacadeCount;
      if (!options.avoidFacadeIndices.has(cand)) {
        facadeColorIndex = cand;
        break;
      }
    }
  }

  const safeRoofCount = Math.max(1, paletteRoofCount);
  let roofColorIndex = ((seedVal >>> 3) + districtOffset) % safeRoofCount;
  if (options?.avoidRoofIndices && options.avoidRoofIndices.size > 0) {
    for (let k = 0; k < safeRoofCount; k++) {
      const cand = (roofColorIndex + k) % safeRoofCount;
      if (!options.avoidRoofIndices.has(cand)) {
        roofColorIndex = cand;
        break;
      }
    }
  }

  const useBrick =
    family === 'factory_hall' ||
    family === 'railway_station' ||
    district === 'industrial' ||
    (family === 'workshop' && seedVal % 2 === 0) ||
    (family === 'school' && seedVal % 2 === 0) ||
    (family === 'bakery' && seedVal % 2 === 0) ||
    (theme === 'osthaven_urban' && seedVal % 3 === 0);

  const hasHalfTimber =
    family === 'half_timbered_house' ||
    (family === 'inn' && district !== 'wealthy_quarter') ||
    (family === 'country_cottage' && seedVal % 2 === 0);

  const hasDecorativeBrick =
    useBrick ||
    family === 'post_office' ||
    family === 'school' ||
    family === 'workshop' ||
    (district === 'historic_center' && seedVal % 3 === 0);

  const hasShutters =
    family === 'townhouse' ||
    family === 'inn' ||
    family === 'bakery' ||
    family === 'cafe' ||
    family === 'bookshop' ||
    family === 'half_timbered_house' ||
    family === 'country_cottage' ||
    family === 'mansard_residence' ||
    district === 'outskirts';

  const hasFlowerBoxes =
    theme !== 'foundry_dusk' &&
    theme !== 'iron_bastion' &&
    (family === 'townhouse' ||
      family === 'inn' ||
      family === 'bakery' ||
      family === 'cafe' ||
      family === 'bookshop' ||
      family === 'pharmacy' ||
      family === 'half_timbered_house' ||
      family === 'country_cottage' ||
      family === 'grand_hotel' ||
      family === 'mansard_residence');

  const hasWroughtBalcony =
    family === 'mansard_residence' ||
    family === 'grand_hotel' ||
    family === 'mansion' ||
    family === 'cafe' ||
    family === 'corner_building' ||
    family === 'townhouse' ||
    (family === 'inn' && district === 'wealthy_quarter');

  const hasGroundArches =
    family === 'post_office' ||
    family === 'railway_station' ||
    family === 'bank' ||
    family === 'market_pavilion' ||
    family === 'cafe' ||
    family === 'workshop' ||
    family === 'cathedral' ||
    family === 'civic_hall' ||
    family === 'hospital' ||
    district === 'wealthy_quarter';

  const hasFacadeClock =
    family === 'clock_tower' ||
    family === 'civic_hall' ||
    family === 'railway_station' ||
    family === 'post_office' ||
    family === 'school' ||
    (family === 'bank' && seedVal % 2 === 0);

  const hasDormers =
    roofVariant === 'mansard' ||
    roofVariant === 'gabled' ||
    roofVariant === 'hipped' ||
    roofVariant === 'stepped_gable';

  const houseNumberIndex = (seedVal >>> 5) % HOUSE_NUMBER_LABELS.length;
  const signTileIndex = SIGN_ATLAS_INDEX_BY_FAMILY[family] ?? null;

  return {
    family,
    district,
    roofVariant,
    facadeColorIndex,
    roofColorIndex,
    shutterVariant: ((seedVal >>> 2) & 1) as 0 | 1,
    awningIndex: (seedVal >>> 4) % Math.max(1, paletteAwningCount),
    houseNumberIndex,
    houseNumberText: HOUSE_NUMBER_LABELS[houseNumberIndex],
    signTileIndex,
    useBrick,
    hasHalfTimber,
    hasDecorativeBrick,
    hasShutters,
    hasFlowerBoxes,
    hasWroughtBalcony,
    hasGroundArches,
    hasFacadeClock,
    hasDormers,
    blossomColorIndex: ((seedVal >>> 7) % 3) as 0 | 1 | 2,
    seedVal,
  };
}

/**
 * Deterministically solves architectural designs for ALL building obstacles on a map
 * in sorted `(id, x, y)` order, preventing immediate neighbors within `neighborRadiusPx`
 * from repeating identical facade families or facade+roof color pairings.
 *
 * Guarantees identical visual appearance after saving and reloading!
 */
export function resolveBuildingPlanForMap(
  obstacles: readonly MapObstacle[],
  theme: MissionTheme,
  paletteFacadeCount: number,
  paletteRoofCount: number,
  paletteAwningCount: number,
  districts?: MapDistrictZone[],
  mapWidth = 2200,
  mapHeight = 1600,
  neighborRadiusPx = 420,
): Map<string, BuildingDesignSpec> {
  const result = new Map<string, BuildingDesignSpec>();
  const buildings = obstacles
    .filter((o) => o.kind === 'building')
    .slice()
    .sort((a, b) => a.x - b.x || a.y - b.y || a.id.localeCompare(b.id));

  const placed: Array<{ cx: number; cy: number; spec: BuildingDesignSpec }> = [];

  for (const b of buildings) {
    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;
    const avoidFamilies = new Set<UrbanFacadeFamily>();
    const avoidFacadeIndices = new Set<number>();
    const avoidRoofIndices = new Set<number>();

    for (const p of placed) {
      if (Math.hypot(cx - p.cx, cy - p.cy) <= neighborRadiusPx) {
        avoidFamilies.add(p.spec.family);
        avoidFacadeIndices.add(p.spec.facadeColorIndex);
        avoidRoofIndices.add(p.spec.roofColorIndex);
      }
    }

    const spec = buildBuildingDesignSpec(b, theme, paletteFacadeCount, paletteRoofCount, paletteAwningCount, {
      districts,
      mapWidth,
      mapHeight,
      avoidFamilies,
      avoidFacadeIndices,
      avoidRoofIndices,
    });

    result.set(b.id, spec);
    placed.push({ cx, cy, spec });
  }

  return result;
}

function makeFallbackDataTexture(r: number, g: number, b: number): THREE.DataTexture {
  const data = new Uint8Array([r, g, b, 255, r, g, b, 255, r, g, b, 255, r, g, b, 255]);
  const tex = new THREE.DataTexture(data, 2, 2, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a subtle striped European shopfront canvas texture (watercolor woven cotton).
 * Safe in headless Node (returns DataTexture fallback when `document` is unavailable).
 */
export function createStripedAwningTexture(baseHex: number): THREE.Texture {
  if (typeof document === 'undefined') {
    const c = new THREE.Color(baseHex);
    return makeFallbackDataTexture(Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255));
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  const darkCol = col.clone().multiplyScalar(0.84);
  const cream = '#f3ebd4';

  const stripes = 8;
  const sw = 128 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? `#${col.getHexString()}` : cream;
    ctx.fillRect(i * sw, 0, sw, 128);
  }
  // Scalloped lower trim band + delicate fabric weave shading
  ctx.fillStyle = `#${darkCol.getHexString()}`;
  ctx.fillRect(0, 112, 128, 16);
  ctx.fillStyle = 'rgba(28, 22, 16, 0.12)';
  for (let y = 0; y < 128; y += 6) {
    ctx.fillRect(0, y, 128, 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an original 1930s Ardenna newspaper-kiosk / poster-column wrap texture.
 */
export function createArdennaPosterTexture(isImperial: boolean): THREE.Texture {
  if (typeof document === 'undefined') {
    return makeFallbackDataTexture(220, 206, 180);
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e7ddc4';
  ctx.fillRect(0, 0, 256, 128);

  const panels = [
    { x: 6, w: 56, bg: isImperial ? '#8e242a' : '#265380', accent: '#e5be68' },
    { x: 68, w: 56, bg: '#d9c598', accent: '#365848' },
    { x: 130, w: 56, bg: '#3e5e52', accent: '#f0e2c0' },
    { x: 192, w: 58, bg: '#b85c3e', accent: '#f5ebd4' },
  ];
  for (const p of panels) {
    ctx.fillStyle = p.bg;
    ctx.fillRect(p.x, 10, p.w, 108);
    ctx.strokeStyle = '#2c241d';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, 10, p.w, 108);
    ctx.fillStyle = p.accent;
    ctx.fillRect(p.x + 6, 18, p.w - 12, 14);
    ctx.beginPath();
    ctx.arc(p.x + p.w * 0.5, 62, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(248, 240, 224, 0.85)';
    ctx.fillRect(p.x + 8, 86, p.w - 16, 5);
    ctx.fillRect(p.x + 12, 96, p.w - 24, 4);
    ctx.fillRect(p.x + 10, 104, p.w - 20, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp 256x256 vintage European Roman-numeral clock dial texture
 * (ivory enameled face, brass chapter ring, Roman hours, and wrought-iron hands).
 */
export function createClockDialTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    return makeFallbackDataTexture(250, 242, 220);
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  ctx.fillStyle = '#2b2824';
  ctx.fillRect(0, 0, 256, 256);

  // Brass bezel ring
  ctx.fillStyle = '#c8a24b';
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  // Warm parchment-ivory enameled dial face
  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 112);
  grad.addColorStop(0, '#fffcf2');
  grad.addColorStop(0.85, '#f2e6c8');
  grad.addColorStop(1, '#dfd0ab');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 110, 0, Math.PI * 2);
  ctx.fill();

  // Minute & hour chapter ring
  ctx.strokeStyle = '#2c251d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 100, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.stroke();

  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#1e1914';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const rx = cx + Math.cos(a) * 86;
    const ry = cy + Math.sin(a) * 86;
    ctx.fillText(romans[i], rx, ry);

    // Bold hour tick
    ctx.strokeStyle = '#241e18';
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 98, cy + Math.sin(a) * 98);
    ctx.lineTo(cx + Math.cos(a) * 107, cy + Math.sin(a) * 107);
    ctx.stroke();
  }

  // Ornate clock hands (10:10 iconic European facade silhouette!)
  ctx.strokeStyle = '#1a1714';
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - 46, cy - 34);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 66, cy - 42);
  ctx.stroke();

  // Central brass boss
  ctx.fillStyle = '#c9a148';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates ONE shared 512x512 Vintage Early-20th-Century European Shop Sign & House Number Atlas.
 * - Top half (y: 0..255, 4x4 grid of 128x64 cells): 16 distinct illustrated trade/civic fascia signs
 *   (Bakery, Pharmacy, Bookshop, Cafe, Inn, Hotel, Post, Bank, Station, Workshop, School, Hospital, Market, Civic)
 * - Bottom half (y: 256..511, 4x4 grid of 128x64 cells): 16 crisp cobalt-blue & white European
 *   enamel house number plaques (`№ 4` .. `№ 74`)!
 *
 * Because all signs & plaques share ONE material, every building in a sector batches into 1 draw call!
 */
export function createShopSignAndNumberAtlasTexture(isImperial: boolean): THREE.Texture {
  if (typeof document === 'undefined') {
    return makeFallbackDataTexture(235, 224, 196);
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d251e';
  ctx.fillRect(0, 0, 512, 512);

  const signs: Array<{ label: string; bg: string; border: string; fg: string; emblem: string }> = [
    { label: 'BÄCKEREI', bg: '#7c3f26', border: '#e9c46a', fg: '#fff4dc', emblem: 'loaf' },
    { label: 'APOTHEKE', bg: '#1e5440', border: '#e8d7a8', fg: '#f4f8f2', emblem: 'cross_green' },
    { label: 'BUCHHANDLUNG', bg: '#3e2d25', border: '#d8b062', fg: '#f8ebd0', emblem: 'book' },
    { label: 'CAFÉ ARDENNA', bg: '#223e5c', border: '#e5be6a', fg: '#fff5e0', emblem: 'cup' },
    { label: 'GASTHOF', bg: '#5a3222', border: '#e2b658', fg: '#fff2d4', emblem: 'crown' },
    { label: 'GRAND HÔTEL', bg: '#202b3c', border: '#e4bf68', fg: '#f7ecc8', emblem: 'stars' },
    { label: 'POSTAMT', bg: isImperial ? '#6d2024' : '#1f4972', border: '#ebd07a', fg: '#fff6dd', emblem: 'horn' },
    { label: 'BANKHAUS', bg: '#252a30', border: '#d8b25c', fg: '#f5e8c8', emblem: 'pillars' },
    { label: 'BAHNHOF', bg: '#23313f', border: '#e0c070', fg: '#f7f0dc', emblem: 'wheel' },
    { label: 'WERKSTATT', bg: '#4b3b2f', border: '#cfa152', fg: '#f4e6cc', emblem: 'gear' },
    { label: 'LYCEUM', bg: '#2c4252', border: '#e2c574', fg: '#f6eed8', emblem: 'crest' },
    { label: 'HOSPITAL', bg: '#eef0ec', border: '#8c2828', fg: '#252a2e', emblem: 'cross_red' },
    { label: 'MARKTHALLE', bg: '#365845', border: '#e8cb7c', fg: '#fbf2da', emblem: 'arch' },
    { label: 'RATHAUS', bg: isImperial ? '#761f24' : '#1c4268', border: '#ebca70', fg: '#fff4d6', emblem: 'crest' },
    { label: 'ATELIER', bg: '#4e394a', border: '#e4c272', fg: '#faf0dc', emblem: 'stars' },
    { label: 'ARDENNA', bg: '#2b4764', border: '#e4c06c', fg: '#f8eed6', emblem: 'crest' },
  ];

  // Top 4x4 grid (cells 0..15, each 128x64) = Shop & Civic Fascia Signs
  for (let idx = 0; idx < 16; idx++) {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const x = col * 128;
    const y = row * 64;
    const s = signs[idx];

    ctx.fillStyle = s.bg;
    ctx.fillRect(x + 2, y + 2, 124, 60);
    ctx.strokeStyle = s.border;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 5, y + 5, 118, 54);

    // Mini trade emblem on left side
    const ex = x + 22;
    const ey = y + 32;
    ctx.fillStyle = s.emblem === 'cross_red' ? '#b82424' : s.emblem === 'cross_green' ? '#62d48e' : s.border;
    if (s.emblem === 'cross_red' || s.emblem === 'cross_green') {
      ctx.fillRect(ex - 4, ey - 11, 8, 22);
      ctx.fillRect(ex - 11, ey - 4, 22, 8);
    } else if (s.emblem === 'loaf' || s.emblem === 'cup') {
      ctx.beginPath();
      ctx.ellipse(ex, ey, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.emblem === 'book') {
      ctx.fillRect(ex - 10, ey - 8, 9, 16);
      ctx.fillRect(ex + 1, ey - 8, 9, 16);
    } else if (s.emblem === 'wheel' || s.emblem === 'gear') {
      ctx.beginPath();
      ctx.arc(ex, ey, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = s.bg;
      ctx.beginPath();
      ctx.arc(ex, ey, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(ex, ey - 11);
      ctx.lineTo(ex + 9, ey);
      ctx.lineTo(ex, ey + 11);
      ctx.lineTo(ex - 9, ey);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = s.fg;
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.label, x + 76, y + 33, 82);
  }

  // Bottom 4x4 grid (cells 16..31, each 128x64) = Crisp European Enamel House Number Plaques!
  for (let idx = 0; idx < 16; idx++) {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const x = col * 128;
    const y = 256 + row * 64;
    const num = HOUSE_NUMBER_LABELS[idx];

    ctx.fillStyle = isImperial ? '#2b3340' : '#1b4372';
    ctx.fillRect(x + 6, y + 6, 116, 52);
    ctx.strokeStyle = '#f6f0e0';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(x + 11, y + 11, 106, 42);

    ctx.fillStyle = '#fcf8ec';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`№ ${num}`, x + 64, y + 33);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
