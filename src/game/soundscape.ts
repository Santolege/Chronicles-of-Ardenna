/**
 * Multi-Layered Procedural Spatial Soundscape & Audio Mixer (Stage 5.12).
 *
 * 100% procedural Web Audio API synthesis (zero external servers, zero paid APIs,
 * zero missing audio files). Provides:
 *  - Independent 4-channel volume settings (Music, UI, Ambient, SFX) + Master
 *  - Spatial 3D distance attenuation, stereo panning & air-absorption filtering
 *  - 10 environmental soundscape layers: wind, foliage rustle, birdsong, river,
 *    sea waves, rain, urban murmur, wood creak, industrial hum/steam, and bronze bells
 *  - Surface-aware footsteps (cobble, grass, dirt, snow, wood, metal, water, stone)
 *    plus cloth rustle and armored tank tread clatter
 */

import { BATTLE_SCALE, worldToThree } from './three/webgl';
import type { BattleState, WeatherId } from './types';
import type { MapArtId } from './three/mapLandmarks';

// ============================================================================
// INDEPENDENT AUDIO MIXER SETTINGS (PERSISTED IN LOCALSTORAGE)
// ============================================================================

export interface AudioSettings {
  /** Master output level (0..1, default 0.80). */
  master: number;
  /** Orchestral soundtrack level (0..1, default 0.45). */
  music: number;
  /** UI clicks, page turns, stamps & trophy chimes (0..1, default 0.75). */
  ui: number;
  /** Multi-layered environmental ambience & spatial emitters (0..1, default 0.72). */
  ambient: number;
  /** Combat gunfire, footsteps, cloth rustle, repairs & shouts (0..1, default 0.82). */
  sfx: number;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  master: 0.8,
  music: 0.45,
  ui: 0.75,
  ambient: 0.72,
  sfx: 0.82,
};

const AUDIO_SETTINGS_STORAGE_KEY = 'ardenna_audio_settings_v1';

export function clampAudioSettings(raw: Partial<AudioSettings> | null | undefined): AudioSettings {
  const s = raw ?? {};
  const clamp = (v: unknown, fallback: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    return Math.max(0, Math.min(1, n));
  };
  return {
    master: clamp(s.master, DEFAULT_AUDIO_SETTINGS.master),
    music: clamp(s.music, DEFAULT_AUDIO_SETTINGS.music),
    ui: clamp(s.ui, DEFAULT_AUDIO_SETTINGS.ui),
    ambient: clamp(s.ambient, DEFAULT_AUDIO_SETTINGS.ambient),
    sfx: clamp(s.sfx, DEFAULT_AUDIO_SETTINGS.sfx),
  };
}

export function loadAudioSettings(): AudioSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    return clampAudioSettings(JSON.parse(raw) as Partial<AudioSettings>);
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      AUDIO_SETTINGS_STORAGE_KEY,
      JSON.stringify(clampAudioSettings(settings)),
    );
  } catch {
    // ignore storage quota errors
  }
}

// ============================================================================
// PURE 3D SPATIAL AUDIO ATTENUATION & STEREO PANNING MATH
// ============================================================================

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface SpatialAudioResult {
  /** Smooth distance-attenuated gain multiplier in [0..1]. */
  gain: number;
  /** Stereo pan in [-1 (left) .. +1 (right)]. */
  pan: number;
  /** Distance-based air-absorption lowpass cutoff in Hz (1400..18000). */
  lowpassHz: number;
  /** Euclidean 3D distance in meters. */
  distance: number;
}

/**
 * Computes smooth, click-free 3D distance attenuation, stereo panning, and
 * air-absorption lowpass frequency for any sound source relative to the camera listener.
 */
export function computeSpatialAudioGainAndPan(
  emitterPos: Vec3Like,
  listenerPos: Vec3Like,
  listenerForward: Vec3Like,
  listenerRight: Vec3Like,
  refDist = 8,
  maxDist = 90,
  rolloff = 1.25,
): SpatialAudioResult {
  const dx = emitterPos.x - listenerPos.x;
  const dy = emitterPos.y - listenerPos.y;
  const dz = emitterPos.z - listenerPos.z;
  const distance = Math.hypot(dx, dy, dz);

  const safeRef = Math.max(0.5, refDist);
  const safeMax = Math.max(safeRef + 1, maxDist);

  let gain = 1.0;
  if (distance >= safeMax) {
    gain = 0;
  } else if (distance > safeRef) {
    // Inverse distance rolloff multiplied by smoothstep boundary window so gain reaches 0 smoothly
    const inv = safeRef / (safeRef + rolloff * (distance - safeRef));
    const edgeT = (distance - safeRef) / (safeMax - safeRef);
    const smoothFade = 1 - edgeT * edgeT * (3 - 2 * edgeT);
    gain = Math.max(0, Math.min(1, inv * (0.35 + 0.65 * smoothFade) * (1 - edgeT * 0.85)));
    if (edgeT > 0.82) {
      const tail = (1 - edgeT) / 0.18;
      gain *= tail * tail;
    }
  }

  let pan = 0;
  let frontDot = 1;
  if (distance > 0.05) {
    const nx = dx / distance;
    const ny = dy / distance;
    const nz = dz / distance;
    const rightDot = nx * listenerRight.x + ny * listenerRight.y + nz * listenerRight.z;
    frontDot = nx * listenerForward.x + ny * listenerForward.y + nz * listenerForward.z;
    // Soften extreme panning when source is very close to listener
    const nearBlend = Math.min(1, distance / Math.max(2.0, safeRef * 0.45));
    pan = Math.max(-1, Math.min(1, rightDot * 0.88 * nearBlend));
  }

  // Natural air absorption + slight rear-hemisphere warmth
  const distNorm = Math.min(1, distance / safeMax);
  const rearFactor = frontDot < 0 ? 0.78 + 0.22 * (1 + frontDot) : 1.0;
  const lowpassHz = Math.round(
    Math.max(1200, (18000 * Math.pow(1 - distNorm * 0.82, 1.8) + 1200) * rearFactor),
  );

  return {
    gain: Number(gain.toFixed(4)),
    pan: Number(pan.toFixed(4)),
    lowpassHz,
    distance: Number(distance.toFixed(2)),
  };
}

// ============================================================================
// SURFACE TYPE DETECTION FOR FOOTSTEPS & CLOTH RUSTLE
// ============================================================================

export type FootstepSurfaceType =
  | 'cobble'
  | 'grass'
  | 'dirt'
  | 'snow'
  | 'wood'
  | 'metal'
  | 'water'
  | 'stone';

/**
 * Classifies the exact ground material beneath a world 2D coordinate `(x, y)`
 * across all 13 maps, obstacles, bridges, ramps, buildings, and weather.
 */
export function detectSurfaceTypeAt(
  battle: Pick<BattleState, 'theme' | 'weather' | 'obstacles' | 'roads'>,
  x: number,
  y: number,
  insideBuildingId?: string | null,
): FootstepSurfaceType {
  if (insideBuildingId) {
    return battle.theme === 'foundry_dusk' || battle.theme === 'iron_bastion' ? 'stone' : 'wood';
  }

  // Check obstacles underfoot (bridges, ramps, platforms, trenches, shallow water)
  for (let i = 0; i < battle.obstacles.length; i++) {
    const o = battle.obstacles[i];
    if (o.destroyed) continue;
    if (x < o.x || x > o.x + o.w || y < o.y || y > o.y + o.h) continue;
    if (o.kind === 'bridge') {
      if (battle.theme === 'harbor_coast' || battle.theme === 'valley_bridge') return 'wood';
      if (battle.theme === 'foundry_dusk' || battle.theme === 'naval_dreadnought' || battle.theme === 'sky_airship') {
        return 'metal';
      }
      return 'stone';
    }
    if (o.kind === 'ramp' || o.kind === 'plateau') {
      if (battle.theme === 'foundry_dusk' || battle.theme === 'iron_bastion' || battle.theme === 'naval_dreadnought' || battle.theme === 'sky_airship') {
        return 'metal';
      }
      if (battle.theme === 'alpine_snow') return 'snow';
      return 'stone';
    }
    if (o.kind === 'trench') return 'dirt';
    if (o.kind === 'water') return 'water';
    if (o.kind === 'grass') return 'grass';
  }

  // Vessel steel / teak decks
  if (battle.theme === 'naval_dreadnought') return 'wood';
  if (battle.theme === 'sky_airship') return 'metal';

  // Rain puddles / Verden wet cobbles occasionally splash along polyline roads
  let matchedRoadKind: string | null = null;
  if (battle.roads) {
    outerRoad: for (let ri = 0; ri < battle.roads.length; ri++) {
      const r = battle.roads[ri];
      const pts = r.points;
      if (!pts || pts.length < 2) continue;
      const halfW = r.width * 0.52;
      for (let pi = 0; pi < pts.length - 1; pi++) {
        const p1 = pts[pi];
        const p2 = pts[pi + 1];
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const lenSq = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((x - p1.x) * dx + (y - p1.y) * dy) / lenSq));
        const px = p1.x + t * dx;
        const py = p1.y + t * dy;
        if (Math.hypot(x - px, y - py) <= halfW) {
          matchedRoadKind = r.kind;
          break outerRoad;
        }
      }
    }
  }
  const onRoad = matchedRoadKind !== null;

  const weatherId: WeatherId = battle.weather?.id ?? 'clear_day';
  if (weatherId === 'rain' && onRoad) {
    // Deterministic puddle pockets along wet streets
    const hash = Math.abs(Math.sin(Math.floor(x / 55) * 12.9898 + Math.floor(y / 55) * 78.233) * 43758.5453) % 1;
    if (hash < 0.34) return 'water';
  }

  if (matchedRoadKind === 'dirt_road') return 'dirt';
  if (matchedRoadKind === 'canal') return 'water';

  switch (battle.theme) {
    case 'alpine_snow':
      return 'snow';
    case 'brul_city':
    case 'osthaven_urban':
    case 'eisengrad_capital':
    case 'verden_night':
      return onRoad ? 'cobble' : 'stone';
    case 'harbor_coast':
      return onRoad ? 'wood' : 'cobble';
    case 'foundry_dusk':
    case 'iron_bastion':
      return onRoad ? 'stone' : 'metal';
    case 'aether_ruins':
      return onRoad ? 'stone' : 'dirt';
    case 'valley_bridge':
    default:
      return onRoad ? 'dirt' : 'grass';
  }
}

// ============================================================================
// PER-MAP SPATIAL SOUNDSCAPE EMITTERS (ALL 13 MAPS)
// ============================================================================

export type AmbientEmitterKind =
  | 'wind'
  | 'foliage'
  | 'birds'
  | 'river'
  | 'sea_waves'
  | 'rain'
  | 'urban_murmur'
  | 'wood_creak'
  | 'industrial'
  | 'bells';

export interface SpatialSoundEmitter {
  id: string;
  kind: AmbientEmitterKind;
  position: Vec3Like;
  refDist: number;
  maxDist: number;
  rolloff: number;
  baseGain: number;
  /** Whether this layer is continuous (looping bed) or periodic (scheduled impulse). */
  mode: 'continuous' | 'periodic';
  /** Base interval in seconds for periodic sounds (birds, bells, wood creaks, steam). */
  intervalSec?: number;
  /** Variant pitch / timbre hint (e.g., seagull vs songbird, deep cathedral vs ship bell). */
  variant?: 'default' | 'seagull' | 'cathedral' | 'ship_bell' | 'aether_chime' | 'steam';
}

/**
 * Generates an authentic, spatially placed multi-layer soundscape layout
 * for each of the 13 maps using real obstacle locations (water, bridges, towers)
 * and the map's artistic identity + weather.
 */
export function buildMapSoundEmitters(
  battle: Pick<BattleState, 'missionId' | 'width' | 'height' | 'theme' | 'weather' | 'obstacles'>,
  mapArtId: MapArtId,
  nightFactor = 0,
): SpatialSoundEmitter[] {
  const emitters: SpatialSoundEmitter[] = [];
  const arenaW = battle.width * BATTLE_SCALE;
  const arenaH = battle.height * BATTLE_SCALE;
  const halfW = arenaW * 0.5;
  const halfH = arenaH * 0.5;
  const weather: WeatherId = battle.weather?.id ?? 'clear_day';
  let seq = 0;

  const push = (e: Omit<SpatialSoundEmitter, 'id'>) => {
    emitters.push({ id: `${mapArtId}_${e.kind}_${seq++}`, ...e });
  };

  // 1. Global / Wide Wind Layer (stronger on mountains, airship, ocean, stormy weather)
  const windBoost =
    weather === 'wind' ? 1.55 : weather === 'snow' || weather === 'rain' ? 1.28 : 1.0;
  const windBase =
    mapArtId === 'sky_airship'
      ? 0.48
      : mapArtId === 'alpine_snow' || mapArtId === 'naval_dreadnought'
        ? 0.4
        : mapArtId === 'harbor_coast' || mapArtId === 'brul_valley'
          ? 0.3
          : 0.2;
  push({
    kind: 'wind',
    position: { x: 0, y: 12, z: 0 },
    refDist: 65,
    maxDist: 280,
    rolloff: 0.45,
    baseGain: Math.min(0.65, windBase * windBoost),
    mode: 'continuous',
  });

  // 2. Rain Layer (active whenever weather === 'rain')
  if (weather === 'rain') {
    push({
      kind: 'rain',
      position: { x: 0, y: 10, z: 0 },
      refDist: 70,
      maxDist: 300,
      rolloff: 0.4,
      baseGain: 0.42,
      mode: 'continuous',
    });
  }

  // 3. Water Obstacles -> Spatial River or Sea Wave Emitters
  const waterObs = battle.obstacles.filter((o) => !o.destroyed && o.kind === 'water');
  const isSeaMap = mapArtId === 'harbor_coast' || mapArtId === 'naval_dreadnought';
  if (waterObs.length > 0) {
    const stride = Math.max(1, Math.ceil(waterObs.length / 4));
    for (let i = 0; i < waterObs.length; i += stride) {
      const w = waterObs[i];
      const p = worldToThree(w.x + w.w * 0.5, w.y + w.h * 0.5, battle.width, battle.height);
      push({
        kind: isSeaMap ? 'sea_waves' : 'river',
        position: { x: p.x, y: 0.5, z: p.z },
        refDist: 14,
        maxDist: 82,
        rolloff: 1.2,
        baseGain: isSeaMap ? 0.38 : 0.36,
        mode: 'continuous',
      });
    }
  } else if (isSeaMap) {
    // Open ocean surrounding dreadnought or harbor coastline
    push({
      kind: 'sea_waves',
      position: { x: 0, y: 0, z: -halfH * 0.8 },
      refDist: 24,
      maxDist: 130,
      rolloff: 0.9,
      baseGain: 0.4,
      mode: 'continuous',
    });
    push({
      kind: 'sea_waves',
      position: { x: 0, y: 0, z: halfH * 0.8 },
      refDist: 24,
      maxDist: 130,
      rolloff: 0.9,
      baseGain: 0.38,
      mode: 'continuous',
    });
  } else if (mapArtId === 'schwarzwald_forest') {
    // Forest brooks running through Schwarzwald clearings
    push({
      kind: 'river',
      position: { x: -halfW * 0.25, y: 0.5, z: -halfH * 0.15 },
      refDist: 12,
      maxDist: 75,
      rolloff: 1.3,
      baseGain: 0.28,
      mode: 'continuous',
    });
  }

  // 4. Bridges & Piers -> Spatial Wood Creak Emitters
  const bridgeObs = battle.obstacles.filter((o) => !o.destroyed && o.kind === 'bridge');
  for (let i = 0; i < Math.min(2, bridgeObs.length); i++) {
    const br = bridgeObs[i];
    const p = worldToThree(br.x + br.w * 0.5, br.y + br.h * 0.5, battle.width, battle.height);
    if (
      mapArtId === 'harbor_coast' ||
      mapArtId === 'brul_valley' ||
      mapArtId === 'schwarzwald_forest' ||
      mapArtId === 'alpine_snow'
    ) {
      push({
        kind: 'wood_creak',
        position: { x: p.x, y: 1.5, z: p.z },
        refDist: 10,
        maxDist: 56,
        rolloff: 1.4,
        baseGain: 0.24,
        mode: 'periodic',
        intervalSec: 7.5,
      });
    }
  }

  // 5. Map-Specific Bespoke Soundscape Layers
  const isDayOrDawn = nightFactor < 0.55 && weather !== 'rain' && weather !== 'snow';

  switch (mapArtId) {
    case 'brul_valley':
      // Lush valley foliage, cheerful European songbirds, wooden windmill creaks & distant village bell
      push({ kind: 'foliage', position: { x: -halfW * 0.4, y: 4, z: -halfH * 0.2 }, refDist: 18, maxDist: 95, rolloff: 1.1, baseGain: 0.32, mode: 'continuous' });
      push({ kind: 'foliage', position: { x: halfW * 0.38, y: 4, z: halfH * 0.25 }, refDist: 18, maxDist: 95, rolloff: 1.1, baseGain: 0.3, mode: 'continuous' });
      if (isDayOrDawn) {
        push({ kind: 'birds', position: { x: -halfW * 0.25, y: 8, z: -halfH * 0.1 }, refDist: 20, maxDist: 110, rolloff: 0.9, baseGain: 0.28, mode: 'periodic', intervalSec: 4.8 });
        push({ kind: 'birds', position: { x: halfW * 0.3, y: 8, z: halfH * 0.15 }, refDist: 20, maxDist: 110, rolloff: 0.9, baseGain: 0.24, mode: 'periodic', intervalSec: 6.4 });
      }
      push({ kind: 'wood_creak', position: { x: -halfW * 0.55, y: 6, z: -halfH * 0.45 }, refDist: 16, maxDist: 85, rolloff: 1.2, baseGain: 0.26, mode: 'periodic', intervalSec: 5.5 });
      push({ kind: 'bells', position: { x: halfW * 0.6, y: 16, z: -halfH * 0.5 }, refDist: 24, maxDist: 140, rolloff: 0.85, baseGain: 0.22, mode: 'periodic', intervalSec: 18.0, variant: 'default' });
      break;

    case 'brul_quarters':
      // Historic European town square murmur, street trees, town hall clock bell & songbirds
      push({ kind: 'urban_murmur', position: { x: 0, y: 3, z: 0 }, refDist: 22, maxDist: 115, rolloff: 1.0, baseGain: 0.34, mode: 'continuous' });
      push({ kind: 'foliage', position: { x: -halfW * 0.25, y: 5, z: halfH * 0.2 }, refDist: 14, maxDist: 75, rolloff: 1.25, baseGain: 0.2, mode: 'continuous' });
      push({ kind: 'bells', position: { x: 0, y: 18, z: -halfH * 0.35 }, refDist: 22, maxDist: 135, rolloff: 0.85, baseGain: 0.32, mode: 'periodic', intervalSec: 14.0, variant: 'default' });
      if (isDayOrDawn) {
        push({ kind: 'birds', position: { x: halfW * 0.25, y: 9, z: -halfH * 0.2 }, refDist: 18, maxDist: 90, rolloff: 1.0, baseGain: 0.2, mode: 'periodic', intervalSec: 6.2 });
      }
      break;

    case 'vallen_foundry':
      // Heavy industrial machinery drone, intermittent steam vents, factory shift bell
      push({ kind: 'industrial', position: { x: -halfW * 0.22, y: 4, z: -halfH * 0.15 }, refDist: 18, maxDist: 110, rolloff: 1.05, baseGain: 0.42, mode: 'continuous' });
      push({ kind: 'industrial', position: { x: halfW * 0.28, y: 6, z: halfH * 0.1 }, refDist: 16, maxDist: 95, rolloff: 1.15, baseGain: 0.36, mode: 'periodic', intervalSec: 5.2, variant: 'steam' });
      push({ kind: 'bells', position: { x: 0, y: 14, z: -halfH * 0.45 }, refDist: 20, maxDist: 120, rolloff: 0.9, baseGain: 0.24, mode: 'periodic', intervalSec: 19.0, variant: 'ship_bell' });
      break;

    case 'harbor_coast':
      // Coastal seagulls, creaking timber piers/boats, harbor town murmur & lighthouse bell
      if (weather !== 'rain') {
        push({ kind: 'birds', position: { x: -halfW * 0.3, y: 12, z: -halfH * 0.3 }, refDist: 26, maxDist: 135, rolloff: 0.85, baseGain: 0.28, mode: 'periodic', intervalSec: 5.5, variant: 'seagull' });
      }
      push({ kind: 'wood_creak', position: { x: 0, y: 1.5, z: -halfH * 0.1 }, refDist: 14, maxDist: 75, rolloff: 1.25, baseGain: 0.28, mode: 'periodic', intervalSec: 4.8 });
      push({ kind: 'urban_murmur', position: { x: halfW * 0.25, y: 3, z: halfH * 0.32 }, refDist: 18, maxDist: 90, rolloff: 1.15, baseGain: 0.22, mode: 'continuous' });
      push({ kind: 'bells', position: { x: -halfW * 0.48, y: 16, z: -halfH * 0.45 }, refDist: 24, maxDist: 140, rolloff: 0.85, baseGain: 0.26, mode: 'periodic', intervalSec: 16.0, variant: 'ship_bell' });
      break;

    case 'verden_night':
      // Hushed nocturnal city streets, distant cathedral midnight bells, soft night breeze in leaves
      push({ kind: 'urban_murmur', position: { x: 0, y: 3, z: 0 }, refDist: 20, maxDist: 105, rolloff: 1.1, baseGain: 0.18, mode: 'continuous' });
      push({ kind: 'bells', position: { x: -halfW * 0.25, y: 20, z: -halfH * 0.38 }, refDist: 26, maxDist: 150, rolloff: 0.8, baseGain: 0.34, mode: 'periodic', intervalSec: 13.5, variant: 'cathedral' });
      push({ kind: 'foliage', position: { x: halfW * 0.3, y: 5, z: halfH * 0.25 }, refDist: 14, maxDist: 72, rolloff: 1.3, baseGain: 0.18, mode: 'continuous' });
      break;

    case 'alpine_snow':
      // Howling mountain ridge gusts, creaking alpine timber chalets, snowy pines rustling
      push({ kind: 'foliage', position: { x: -halfW * 0.35, y: 6, z: -halfH * 0.2 }, refDist: 18, maxDist: 95, rolloff: 1.1, baseGain: 0.26, mode: 'continuous' });
      push({ kind: 'wood_creak', position: { x: halfW * 0.22, y: 2.5, z: halfH * 0.18 }, refDist: 12, maxDist: 65, rolloff: 1.3, baseGain: 0.26, mode: 'periodic', intervalSec: 6.2 });
      push({ kind: 'bells', position: { x: 0, y: 14, z: -halfH * 0.48 }, refDist: 22, maxDist: 130, rolloff: 0.85, baseGain: 0.22, mode: 'periodic', intervalSec: 17.0, variant: 'default' });
      break;

    case 'osthaven_urban':
      // Dense Old-Quarter courtyards, reverberant city hum, echoing town bells & creaking shutters
      push({ kind: 'urban_murmur', position: { x: 0, y: 4, z: 0 }, refDist: 22, maxDist: 110, rolloff: 1.0, baseGain: 0.36, mode: 'continuous' });
      push({ kind: 'bells', position: { x: halfW * 0.3, y: 18, z: -halfH * 0.3 }, refDist: 22, maxDist: 135, rolloff: 0.85, baseGain: 0.3, mode: 'periodic', intervalSec: 15.0, variant: 'cathedral' });
      push({ kind: 'wood_creak', position: { x: -halfW * 0.2, y: 4, z: halfH * 0.15 }, refDist: 12, maxDist: 62, rolloff: 1.3, baseGain: 0.2, mode: 'periodic', intervalSec: 7.4 });
      break;

    case 'aether_ruins':
      // Ancient harmonic crystal chimes, wind whistling through ruins, mossy trees
      push({ kind: 'bells', position: { x: 0, y: 8, z: 0 }, refDist: 20, maxDist: 125, rolloff: 0.9, baseGain: 0.32, mode: 'periodic', intervalSec: 8.5, variant: 'aether_chime' });
      push({ kind: 'foliage', position: { x: -halfW * 0.3, y: 5, z: halfH * 0.2 }, refDist: 16, maxDist: 85, rolloff: 1.15, baseGain: 0.24, mode: 'continuous' });
      if (isDayOrDawn) {
        push({ kind: 'birds', position: { x: halfW * 0.3, y: 10, z: -halfH * 0.2 }, refDist: 20, maxDist: 100, rolloff: 1.0, baseGain: 0.18, mode: 'periodic', intervalSec: 7.5 });
      }
      break;

    case 'iron_bastion':
      // Monumental industrial fortress hum, high-pressure steam blasts, warning bell
      push({ kind: 'industrial', position: { x: 0, y: 6, z: -halfH * 0.25 }, refDist: 22, maxDist: 125, rolloff: 0.95, baseGain: 0.4, mode: 'continuous' });
      push({ kind: 'industrial', position: { x: -halfW * 0.32, y: 5, z: halfH * 0.15 }, refDist: 16, maxDist: 95, rolloff: 1.15, baseGain: 0.32, mode: 'periodic', intervalSec: 6.0, variant: 'steam' });
      push({ kind: 'bells', position: { x: halfW * 0.35, y: 20, z: -halfH * 0.4 }, refDist: 24, maxDist: 140, rolloff: 0.85, baseGain: 0.28, mode: 'periodic', intervalSec: 16.5, variant: 'cathedral' });
      break;

    case 'eisengrad_capital':
      // Grand Imperial Capital: majestic cathedral bells, bustling boulevard murmur, palace gardens & birds
      push({ kind: 'urban_murmur', position: { x: 0, y: 4, z: 0 }, refDist: 26, maxDist: 135, rolloff: 0.95, baseGain: 0.34, mode: 'continuous' });
      push({ kind: 'bells', position: { x: halfW + 12, y: 24, z: -halfH * 0.24 }, refDist: 32, maxDist: 175, rolloff: 0.8, baseGain: 0.38, mode: 'periodic', intervalSec: 12.5, variant: 'cathedral' });
      push({ kind: 'foliage', position: { x: 0, y: 5, z: -halfH * 0.18 }, refDist: 16, maxDist: 85, rolloff: 1.15, baseGain: 0.24, mode: 'continuous' });
      if (isDayOrDawn) {
        push({ kind: 'birds', position: { x: -halfW * 0.18, y: 9, z: -halfH * 0.2 }, refDist: 22, maxDist: 110, rolloff: 0.95, baseGain: 0.24, mode: 'periodic', intervalSec: 5.4 });
      }
      break;

    case 'naval_dreadnought':
      // Deep battleship engine room rumble, creaking teak deck & rigging, ship's brass bell, seagulls
      push({ kind: 'industrial', position: { x: halfW * 0.22, y: 4, z: -halfH * 0.3 }, refDist: 20, maxDist: 120, rolloff: 1.0, baseGain: 0.36, mode: 'continuous' });
      push({ kind: 'wood_creak', position: { x: 0, y: 1.5, z: 0 }, refDist: 16, maxDist: 85, rolloff: 1.15, baseGain: 0.24, mode: 'periodic', intervalSec: 5.8 });
      push({ kind: 'bells', position: { x: halfW * 0.25, y: 12, z: -halfH * 0.35 }, refDist: 22, maxDist: 125, rolloff: 0.9, baseGain: 0.28, mode: 'periodic', intervalSec: 15.0, variant: 'ship_bell' });
      if (weather !== 'rain') {
        push({ kind: 'birds', position: { x: -halfW * 0.3, y: 14, z: halfH * 0.2 }, refDist: 24, maxDist: 130, rolloff: 0.9, baseGain: 0.22, mode: 'periodic', intervalSec: 6.8, variant: 'seagull' });
      }
      break;

    case 'sky_airship':
      // High-altitude rushing wind, Aether lift turbine hum + steam, creaking hull gondola spars
      push({ kind: 'industrial', position: { x: -halfW * 0.25, y: 3, z: 0 }, refDist: 18, maxDist: 105, rolloff: 1.05, baseGain: 0.38, mode: 'continuous' });
      push({ kind: 'industrial', position: { x: halfW * 0.25, y: 3, z: 0 }, refDist: 18, maxDist: 105, rolloff: 1.05, baseGain: 0.32, mode: 'periodic', intervalSec: 6.4, variant: 'steam' });
      push({ kind: 'wood_creak', position: { x: 0, y: 4, z: -halfH * 0.25 }, refDist: 18, maxDist: 95, rolloff: 1.1, baseGain: 0.26, mode: 'periodic', intervalSec: 5.4 });
      break;

    case 'schwarzwald_forest':
      // Dense Black Forest conifers, morning dawn birdsong chorus, forest cabin timber creaks
      push({ kind: 'foliage', position: { x: -halfW * 0.35, y: 6, z: -halfH * 0.25 }, refDist: 22, maxDist: 115, rolloff: 0.95, baseGain: 0.4, mode: 'continuous' });
      push({ kind: 'foliage', position: { x: halfW * 0.35, y: 6, z: halfH * 0.25 }, refDist: 22, maxDist: 115, rolloff: 0.95, baseGain: 0.38, mode: 'continuous' });
      if (isDayOrDawn) {
        push({ kind: 'birds', position: { x: -halfW * 0.2, y: 9, z: 0 }, refDist: 22, maxDist: 115, rolloff: 0.9, baseGain: 0.34, mode: 'periodic', intervalSec: 3.8 });
        push({ kind: 'birds', position: { x: halfW * 0.28, y: 9, z: -halfH * 0.15 }, refDist: 22, maxDist: 115, rolloff: 0.9, baseGain: 0.3, mode: 'periodic', intervalSec: 5.2 });
      }
      push({ kind: 'wood_creak', position: { x: halfW * 0.15, y: 3, z: halfH * 0.3 }, refDist: 14, maxDist: 75, rolloff: 1.25, baseGain: 0.22, mode: 'periodic', intervalSec: 7.0 });
      break;
  }

  return emitters;
}

// ============================================================================
// LIVE WEB AUDIO PROCEDURAL SPATIAL SOUNDSCAPE ENGINE
// ============================================================================

interface ActiveContinuousEmitter {
  emitter: SpatialSoundEmitter;
  source: AudioBufferSourceNode;
  secondaryOsc?: OscillatorNode;
  lfo?: OscillatorNode;
  lfoGain?: GainNode;
  filter: BiquadFilterNode;
  airFilter: BiquadFilterNode;
  panner: StereoPannerNode;
  gain: GainNode;
}

interface PeriodicEmitterTracker {
  emitter: SpatialSoundEmitter;
  cooldownSec: number;
}

export class SpatialSoundscapeController {
  private ctx: AudioContext | null = null;
  private ambientDest: GainNode | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;

  private continuousNodes: ActiveContinuousEmitter[] = [];
  private periodicTrackers: PeriodicEmitterTracker[] = [];
  private activeEmitters: SpatialSoundEmitter[] = [];
  private activeMapArtId: MapArtId | null = null;
  private isStarted = false;

  private lastListenerPos: Vec3Like = { x: 0, y: 12, z: 24 };
  private lastListenerFwd: Vec3Like = { x: 0, y: 0, z: -1 };
  private lastListenerRight: Vec3Like = { x: 1, y: 0, z: 0 };

  public attach(ctx: AudioContext, ambientDest: GainNode): void {
    if (this.ctx === ctx && this.ambientDest === ambientDest) return;
    this.stop();
    this.ctx = ctx;
    this.ambientDest = ambientDest;
    this.ensureNoiseBuffers(ctx);
    if (this.activeEmitters.length > 0) {
      this.buildLiveNodes();
    }
  }

  private ensureNoiseBuffers(ctx: AudioContext): void {
    const sampleRate = ctx.sampleRate;
    const durSec = 4.0;
    const len = Math.floor(sampleRate * durSec);

    // Seamless pink noise buffer (Voss-McCartney approximation)
    const pink = ctx.createBuffer(1, len, sampleRate);
    const pd = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    // Crossfade loop ends smoothly so 4s loop has zero click
    const fadeLen = Math.floor(sampleRate * 0.12);
    for (let i = 0; i < fadeLen; i++) {
      const t = i / fadeLen;
      pd[len - fadeLen + i] = pd[len - fadeLen + i] * (1 - t) + pd[i] * t;
    }
    this.pinkNoiseBuffer = pink;

    // Seamless white noise buffer
    const whiteBuf = ctx.createBuffer(1, len, sampleRate);
    const wd = whiteBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      wd[i] = (Math.random() * 2 - 1) * 0.55;
    }
    this.whiteNoiseBuffer = whiteBuf;
  }

  public configureForBattle(
    battle: Pick<BattleState, 'missionId' | 'width' | 'height' | 'theme' | 'weather' | 'obstacles'>,
    mapArtId: MapArtId,
    nightFactor = 0,
  ): void {
    this.stop();
    this.activeMapArtId = mapArtId;
    this.activeEmitters = buildMapSoundEmitters(battle, mapArtId, nightFactor);
    if (this.ctx && this.ambientDest) {
      this.buildLiveNodes();
    }
  }

  private buildLiveNodes(): void {
    if (!this.ctx || !this.ambientDest || !this.pinkNoiseBuffer || !this.whiteNoiseBuffer) return;
    this.teardownLiveNodes();

    const ctx = this.ctx;
    const now = ctx.currentTime;

    for (let i = 0; i < this.activeEmitters.length; i++) {
      const em = this.activeEmitters[i];
      if (em.mode === 'periodic') {
        this.periodicTrackers.push({
          emitter: em,
          cooldownSec: (em.intervalSec ?? 6.0) * (0.25 + (i % 5) * 0.17),
        });
        continue;
      }

      const source = ctx.createBufferSource();
      source.buffer = em.kind === 'rain' ? this.whiteNoiseBuffer : this.pinkNoiseBuffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'lowpass';
      airFilter.frequency.value = 14000;

      const panner = ctx.createStereoPanner();
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);

      let lfo: OscillatorNode | undefined;
      let lfoGain: GainNode | undefined;
      let secondaryOsc: OscillatorNode | undefined;

      switch (em.kind) {
        case 'wind':
          filter.type = 'bandpass';
          filter.frequency.value = 340;
          filter.Q.value = 1.6;
          lfo = ctx.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.value = 0.14 + (i % 3) * 0.04;
          lfoGain = ctx.createGain();
          lfoGain.gain.value = 175;
          lfo.connect(lfoGain);
          lfoGain.connect(filter.frequency);
          lfo.start(now);
          break;
        case 'foliage':
          filter.type = 'bandpass';
          filter.frequency.value = 2400;
          filter.Q.value = 1.2;
          lfo = ctx.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.value = 0.35 + (i % 4) * 0.11;
          lfoGain = ctx.createGain();
          lfoGain.gain.value = 680;
          lfo.connect(lfoGain);
          lfoGain.connect(filter.frequency);
          lfo.start(now);
          break;
        case 'river':
          filter.type = 'bandpass';
          filter.frequency.value = 920;
          filter.Q.value = 0.65;
          lfo = ctx.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.value = 0.28 + (i % 3) * 0.08;
          lfoGain = ctx.createGain();
          lfoGain.gain.value = 240;
          lfo.connect(lfoGain);
          lfoGain.connect(filter.frequency);
          lfo.start(now);
          break;
        case 'sea_waves':
          filter.type = 'lowpass';
          filter.frequency.value = 540;
          filter.Q.value = 0.85;
          lfo = ctx.createOscillator();
          lfo.type = 'sine';
          lfo.frequency.value = 0.13 + (i % 2) * 0.03; // ~7.5s surf swell wave cycle!
          lfoGain = ctx.createGain();
          lfoGain.gain.value = 310;
          lfo.connect(lfoGain);
          lfoGain.connect(filter.frequency);
          lfo.start(now);
          break;
        case 'rain':
          filter.type = 'highpass';
          filter.frequency.value = 1650;
          filter.Q.value = 0.6;
          break;
        case 'urban_murmur':
          filter.type = 'bandpass';
          filter.frequency.value = 460;
          filter.Q.value = 0.7;
          break;
        case 'industrial':
          filter.type = 'lowpass';
          filter.frequency.value = 290;
          filter.Q.value = 1.4;
          secondaryOsc = ctx.createOscillator();
          secondaryOsc.type = 'sawtooth';
          secondaryOsc.frequency.value = 54;
          const oscG = ctx.createGain();
          oscG.gain.value = 0.18;
          secondaryOsc.connect(oscG);
          oscG.connect(filter);
          secondaryOsc.start(now);
          break;
        default:
          filter.type = 'lowpass';
          filter.frequency.value = 1200;
          break;
      }

      source.connect(filter);
      filter.connect(airFilter);
      airFilter.connect(panner);
      panner.connect(gain);
      gain.connect(this.ambientDest);
      source.start(now, (i * 0.73) % 3.5);

      this.continuousNodes.push({
        emitter: em,
        source,
        secondaryOsc,
        lfo,
        lfoGain,
        filter,
        airFilter,
        panner,
        gain,
      });
    }
    this.isStarted = true;
  }

  private teardownLiveNodes(): void {
    for (const node of this.continuousNodes) {
      try {
        node.source.stop();
        node.source.disconnect();
      } catch {
        // ignore already stopped
      }
      try {
        node.secondaryOsc?.stop();
        node.secondaryOsc?.disconnect();
      } catch {
        // ignore
      }
      try {
        node.lfo?.stop();
        node.lfo?.disconnect();
      } catch {
        // ignore
      }
      try {
        node.filter.disconnect();
        node.airFilter.disconnect();
        node.panner.disconnect();
        node.gain.disconnect();
      } catch {
        // ignore
      }
    }
    this.continuousNodes = [];
    this.periodicTrackers = [];
    this.isStarted = false;
  }

  public stop(): void {
    this.teardownLiveNodes();
    this.activeEmitters = [];
    this.activeMapArtId = null;
  }

  /**
   * Per-frame listener update: smoothly updates spatial stereo pan, distance gain,
   * indoor muffling, and triggers organic periodic events (birds, bells, wood creaks, steam).
   */
  public update(
    dt: number,
    listenerPos: Vec3Like,
    listenerForward: Vec3Like,
    listenerRight: Vec3Like,
    isIndoors = false,
    muted = false,
    paused = false,
  ): void {
    this.lastListenerPos = listenerPos;
    this.lastListenerFwd = listenerForward;
    this.lastListenerRight = listenerRight;

    if (!this.ctx || !this.ambientDest || this.ctx.state !== 'running') return;
    if (!this.isStarted && this.activeEmitters.length > 0) {
      this.buildLiveNodes();
    }

    const now = this.ctx.currentTime;
    const indoorDamp = isIndoors ? 0.36 : 1.0;

    // 1. Update continuous spatial soundscape beds
    for (let i = 0; i < this.continuousNodes.length; i++) {
      const node = this.continuousNodes[i];
      const sp = computeSpatialAudioGainAndPan(
        node.emitter.position,
        listenerPos,
        listenerForward,
        listenerRight,
        node.emitter.refDist,
        node.emitter.maxDist,
        node.emitter.rolloff,
      );
      const targetGain = muted || paused ? 0 : node.emitter.baseGain * sp.gain * indoorDamp;
      node.gain.gain.setTargetAtTime(Math.max(0.0001, targetGain), now, 0.1);
      node.panner.pan.setTargetAtTime(sp.pan, now, 0.08);
      node.airFilter.frequency.setTargetAtTime(
        isIndoors ? Math.min(sp.lowpassHz, 1600) : sp.lowpassHz,
        now,
        0.1,
      );
    }

    if (muted || paused) return;

    // 2. Step periodic spatial wildlife, bell, creak & steam impulses
    const safeDt = Math.max(0, Math.min(0.15, dt));
    for (let i = 0; i < this.periodicTrackers.length; i++) {
      const tr = this.periodicTrackers[i];
      tr.cooldownSec -= safeDt;
      if (tr.cooldownSec <= 0) {
        const baseInterval = tr.emitter.intervalSec ?? 6.5;
        tr.cooldownSec = baseInterval * (0.72 + Math.random() * 0.65);

        const sp = computeSpatialAudioGainAndPan(
          tr.emitter.position,
          listenerPos,
          listenerForward,
          listenerRight,
          tr.emitter.refDist,
          tr.emitter.maxDist,
          tr.emitter.rolloff,
        );
        const effGain = tr.emitter.baseGain * sp.gain * indoorDamp;
        if (effGain > 0.012) {
          this.triggerPeriodicSound(tr.emitter, effGain, sp.pan, sp.lowpassHz);
        }
      }
    }
  }

  private triggerPeriodicSound(
    em: SpatialSoundEmitter,
    gainLevel: number,
    pan: number,
    lowpassHz: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientDest) return;
    const now = ctx.currentTime;

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'lowpass';
    airFilter.frequency.value = lowpassHz;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    const outGain = ctx.createGain();
    outGain.gain.value = gainLevel;

    airFilter.connect(panner);
    panner.connect(outGain);
    outGain.connect(this.ambientDest);

    if (em.kind === 'birds') {
      if (em.variant === 'seagull') {
        // Coastal seagull cry (2 descending harmonic calls)
        for (let c = 0; c < 2; c++) {
          const t0 = now + c * 0.42;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          const startF = 1650 + Math.random() * 320;
          osc.frequency.setValueAtTime(startF, t0);
          osc.frequency.exponentialRampToValueAtTime(startF * 0.66, t0 + 0.34);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.24, t0 + 0.05);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
          osc.connect(g);
          g.connect(airFilter);
          osc.start(t0);
          osc.stop(t0 + 0.38);
        }
      } else {
        // European woodland songbird chirp (2-3 crisp FM notes)
        const noteCount = 2 + Math.floor(Math.random() * 2);
        const baseFreq = 2600 + Math.random() * 1400;
        for (let n = 0; n < noteCount; n++) {
          const t0 = now + n * (0.11 + Math.random() * 0.05);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          const f1 = baseFreq * (0.9 + Math.random() * 0.25);
          osc.frequency.setValueAtTime(f1, t0);
          osc.frequency.exponentialRampToValueAtTime(f1 * (n % 2 === 0 ? 1.24 : 0.82), t0 + 0.085);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.18, t0 + 0.018);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.095);
          osc.connect(g);
          g.connect(airFilter);
          osc.start(t0);
          osc.stop(t0 + 0.11);
        }
      }
    } else if (em.kind === 'bells') {
      // Authentic inharmonic bronze bell additive synthesis (hum, fundamental, tierce, fifth, nominal)
      const root =
        em.variant === 'cathedral'
          ? 196.0 // Deep G3 cathedral bell
          : em.variant === 'ship_bell'
            ? 587.33 // Bright brass ship bell
            : em.variant === 'aether_chime'
              ? 440.0 // Ethereal harmonic crystal resonance
              : 293.66; // D4 European town clock bell
      const partials =
        em.variant === 'aether_chime'
          ? [1.0, 1.5, 2.0, 2.98]
          : [0.5, 1.0, 1.183, 1.506, 2.0, 2.514];
      const decay = em.variant === 'ship_bell' ? 1.9 : 3.4;

      for (let p = 0; p < partials.length; p++) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(root * partials[p], now);
        const amp = 0.22 / (1 + p * 0.55);
        const pDecay = decay / (1 + p * 0.35);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0008, now + pDecay);
        osc.connect(g);
        g.connect(airFilter);
        osc.start(now);
        osc.stop(now + pDecay + 0.06);
      }
    } else if (em.kind === 'wood_creak') {
      // Resonant wooden timber creak (slow bowed pitch glide through bandpass)
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const f0 = 135 + Math.random() * 75;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.linearRampToValueAtTime(f0 * 0.72, now + 0.45);
      bp.type = 'bandpass';
      bp.frequency.value = 390;
      bp.Q.value = 6.0;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      osc.connect(bp);
      bp.connect(g);
      g.connect(airFilter);
      osc.start(now);
      osc.stop(now + 0.56);
    } else if (em.kind === 'industrial' && em.variant === 'steam' && this.whiteNoiseBuffer) {
      // Pressurized steam valve release hiss
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2600, now);
      bp.frequency.exponentialRampToValueAtTime(1100, now + 0.9);
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      src.connect(bp);
      bp.connect(g);
      g.connect(airFilter);
      src.start(now);
      src.stop(now + 1.0);
    }
  }

  public getDebugSummary(): {
    mapArtId: MapArtId | null;
    emitterCount: number;
    continuousCount: number;
    periodicCount: number;
    kinds: AmbientEmitterKind[];
    listenerPos: Vec3Like;
  } {
    return {
      mapArtId: this.activeMapArtId,
      emitterCount: this.activeEmitters.length,
      continuousCount: this.continuousNodes.length,
      periodicCount: this.periodicTrackers.length,
      kinds: Array.from(new Set(this.activeEmitters.map((e) => e.kind))),
      listenerPos: this.lastListenerPos,
    };
  }

  public getListenerState(): { pos: Vec3Like; fwd: Vec3Like; right: Vec3Like } {
    return {
      pos: this.lastListenerPos,
      fwd: this.lastListenerFwd,
      right: this.lastListenerRight,
    };
  }
}
