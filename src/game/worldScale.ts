/**
 * WorldScaleConfig — Single Source of Truth for World Proportions & Architectural Scale
 *
 * Every building, doorway, window, floor, tower, street, alley, sidewalk, plaza,
 * tree, and camera distance in Chronicles of Ardenna is derived from one human
 * reference unit: adult soldier height `H`.
 *
 * Measured directly on `createSoldierModel` (`src/game/three/models.ts`):
 *   - Boot soles: y = 0.00 m
 *   - Hip pivot:  y = 0.78 m
 *   - Neck:       y = 1.77 m
 *   - Crown/hair: y = 2.24 m  => canonical adult soldier height H = 2.20 m
 *
 * Coordinate conversion (`BATTLE_SCALE = 0.08`):
 *   - 1 world px  = 0.08 Three.js meters
 *   - 1 meter     = 12.5 world px
 *   - 1 H (2.20m) = 27.5 world px
 */

export const MAP_GEOMETRY_VERSION = 3;

export const BATTLE_SCALE_METERS_PER_PX = 0.08;
export const SOLDIER_HEIGHT_M = 2.2;
export const SOLDIER_HEIGHT_PX = SOLDIER_HEIGHT_M / BATTLE_SCALE_METERS_PER_PX; // 27.5 px

export function hToMeters(hMultiple: number): number {
  return hMultiple * SOLDIER_HEIGHT_M;
}

export function hToWorldPx(hMultiple: number): number {
  return hMultiple * SOLDIER_HEIGHT_PX;
}

export function metersToWorldPx(meters: number): number {
  return meters / BATTLE_SCALE_METERS_PER_PX;
}

export function worldPxToMeters(px: number): number {
  return px * BATTLE_SCALE_METERS_PER_PX;
}

export const WORLD_SCALE = {
  /** Current map geometry schema version for safe save migration. */
  mapGeometryVersion: MAP_GEOMETRY_VERSION,

  /** Fundamental coordinate & human scale anchors. */
  battleScale: BATTLE_SCALE_METERS_PER_PX,
  soldierHeightM: SOLDIER_HEIGHT_M,
  soldierHeightPx: SOLDIER_HEIGHT_PX,

  /** Architectural vertical proportions in multiples of H and exact meters. */
  architecture: {
    /** Standard doorway: 1.15-1.35 H tall (2.68m = 1.22 H), 0.55-0.75 H wide (1.50m = 0.68 H). */
    doorHeightH: 1.22,
    doorHeightM: hToMeters(1.22), // 2.684 m
    doorWidthH: 0.68,
    doorWidthM: hToMeters(0.68), // 1.496 m
    /** Enterable doorway opening (wider for clean infantry & camera sightlines): ~0.95-1.25 H. */
    enterableDoorWidthM: 2.35,
    enterableDoorHeightM: 2.72,

    /** Window proportions: sill at ~0.55-0.65 H above floor, tall European casement ~0.78 H tall. */
    windowSillRatioOfFloor: 0.30,
    windowHeightM: hToMeters(0.76), // 1.67 m
    windowWidthM: hToMeters(0.46), // 1.01 m
    windowBaySpacingM: hToMeters(1.35), // 2.97 m

    /** Single story height: 1.6-2.1 H (ground floor 1.90 H = 4.18m, upper floors 1.72 H = 3.78m). */
    groundFloorH: 1.9,
    groundFloorM: hToMeters(1.9), // 4.18 m
    upperFloorH: 1.72,
    upperFloorM: hToMeters(1.72), // 3.784 m
    /** Enterable building playable floor height (matches `INTERIOR_FLOOR_METERS` + generous ceiling). */
    enterableFloor1M: 3.95,
    enterableFloor2M: 3.6,

    /** Reference total building heights (including roof eaves/ridge) in multiples of H. */
    storiesHeightH: {
      1: 2.55, // ~5.6 m (1 story + pitched roof)
      2: 4.35, // ~9.6 m (2 stories + roof, inside 3.5-5.0 H)
      3: 6.15, // ~13.5 m (3 stories + roof, inside 5.0-7.0 H)
      4: 7.95, // ~17.5 m (4 stories + roof, inside 7.0-9.0 H)
    } as const,

    /** Monumental landmarks: clock towers, bell towers, cathedrals (10-18 H). */
    clockTowerH: 13.5, // ~29.7 m
    cathedralSpireH: 17.0, // ~37.4 m
    palaceHeightH: 9.2, // ~20.2 m
    fortressWallH: 3.6, // ~7.9 m (3-4 H, matching Ref 5)
    fortressBastionH: 8.5, // ~18.7 m (8-10 H watchtower/bastion)
    lighthouseH: 12.5, // ~27.5 m
    factoryHallH: 5.4, // ~11.9 m
    smokestackH: 13.0, // ~28.6 m
  },

  /** Natural props & vegetation scale (trees 3-8 H). */
  vegetation: {
    treeMinH: 3.4, // 7.48 m
    treeMaxH: 7.4, // 16.28 m
    streetTreeH: 4.6, // 10.12 m
    alpinePineMinH: 4.2, // 9.24 m
    alpinePineMaxH: 7.8, // 17.16 m
    lampPostH: 2.35, // 5.17 m (tall European iron gas streetlamp)
    benchHeightH: 0.42, // 0.92 m
  },

  /** Urban & tactical corridor clearances (world px & meters). */
  corridors: {
    /** Narrow pedestrian alley: 1.5-2.8 H (48-77 px, ~3.8-6.2 m). Infantry-only dramatic framing! */
    narrowAlleyMinPx: Math.round(hToWorldPx(1.8)), // 50 px
    narrowAlleyStdPx: Math.round(hToWorldPx(2.45)), // 67 px
    narrowAlleyMaxPx: Math.round(hToWorldPx(2.8)), // 77 px

    /** Standard European street: 4-7 H (110-192 px, ~8.8-15.4 m). Fits tanks + sidewalks. */
    streetMinPx: Math.round(hToWorldPx(4.2)), // 116 px
    streetStdPx: Math.round(hToWorldPx(5.8)), // 160 px
    streetMaxPx: Math.round(hToWorldPx(7.0)), // 193 px

    /** Central Boulevard / Avenue: 8-14 H (220-385 px, ~17.6-30.8 m). */
    boulevardMinPx: Math.round(hToWorldPx(8.2)), // 226 px
    boulevardStdPx: Math.round(hToWorldPx(10.0)), // 275 px
    boulevardMaxPx: Math.round(hToWorldPx(13.5)), // 371 px

    /** Sidewalk width: 0.8-1.8 H (22-50 px, ~1.76-4.0 m). */
    sidewalkMinPx: Math.round(hToWorldPx(0.85)), // 23 px
    sidewalkStdPx: Math.round(hToWorldPx(1.25)), // 34 px
    sidewalkMaxPx: Math.round(hToWorldPx(1.75)), // 48 px

    /** City Plaza / Market Square: 15-40 H (412-1100 px, ~33-88 m). */
    plazaMinPx: Math.round(hToWorldPx(15.0)), // 413 px
    plazaStdPx: Math.round(hToWorldPx(22.0)), // 605 px
    plazaMaxPx: Math.round(hToWorldPx(38.0)), // 1045 px
  },

  /** Camera framing targets (verified in unit tests and live Chromium telemetry). */
  cameraTargets: {
    infantryScreenHeightMinPct: 48,
    infantryScreenHeightMaxPct: 62,
    infantryHeadTopMinPct: 38,
    infantryHeadTopMaxPct: 50,
    tankScreenHeightMinPct: 34,
    tankScreenHeightMaxPct: 52,
  },
} as const;

/**
 * Computes the total facade height (excluding pitched roof peak) for a building
 * with `stories` floors using `WORLD_SCALE` proportions.
 */
export function getBuildingWallHeightMeters(stories: number): number {
  const clamped = Math.max(1, Math.min(5, Math.round(stories)));
  if (clamped === 1) return WORLD_SCALE.architecture.groundFloorM;
  return (
    WORLD_SCALE.architecture.groundFloorM +
    (clamped - 1) * WORLD_SCALE.architecture.upperFloorM
  );
}

/**
 * Computes roof ridge height above the top cornice in meters, proportional to
 * building span and roof style so silhouettes read as authentic European roofs.
 */
export function getBuildingRoofHeightMeters(
  spanMeters: number,
  style: 'pitched' | 'mansard' | 'gabled' | 'flat' | 'dome' = 'pitched',
): number {
  if (style === 'flat') return 0.55;
  if (style === 'mansard') return Math.max(2.1, Math.min(3.4, spanMeters * 0.28));
  if (style === 'dome') return Math.max(3.2, Math.min(6.5, spanMeters * 0.42));
  return Math.max(2.2, Math.min(4.6, spanMeters * 0.34));
}

/**
 * Computes an adaptive AP distance efficiency factor for larger Stage 3 maps.
 * Instead of inflating every class blindly, larger battlefields reduce raw AP-per-pixel
 * friction smoothly using a sublinear scale curve so scouts remain nimble flankers,
 * tanks command long avenues, and lancers/snipers keep meaningful positioning budgets.
 */
export function getMapMovementApScale(width: number, height: number): number {
  const diag = Math.hypot(width, height);
  const legacyDiag = Math.hypot(1656, 1034); // ~1952 px
  if (diag <= legacyDiag * 1.05) return 1.0;
  // Sublinear damping: a 2x larger map diagonal reduces AP cost/px to ~0.60x (so units cover ~1.67x more distance per turn, preserving multi-turn tactical progression)
  const ratio = diag / legacyDiag;
  return Math.max(0.46, Math.min(1.0, 1 / Math.pow(ratio, 0.72)));
}
