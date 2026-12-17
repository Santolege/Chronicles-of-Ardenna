import * as THREE from 'three';
import type { MissionTheme, WeatherId } from '../types';
import type { GraphicsQuality } from './webgl';
import type { ResolvedGraphicsParams } from './graphicsSettings';

/**
 * STAGE 5.7 — CHRONICLES OF ARDENNA ARTISTIC WATERCOLOR & ANIME RENDERER
 *
 * Custom Three.js painterly post-processing, stylized warm/cool lighting profiles,
 * variable-thickness sepia-indigo ink outlines, cold-pressed watercolor paper tooth,
 * pigment granulation, shadow-side graphite pencil hatching, soft colored shadows,
 * and depth-graded atmospheric perspective.
 *
 * Inspired by European watercolor illustration and Japanese tactical animation
 * (Valkyria Chronicles CANVAS) while keeping HTML HUD overlays 100% razor-sharp.
 */

export type TimeOfDayId =
  | 'dawn'
  | 'morning'
  | 'noon'
  | 'evening'
  | 'sunset'
  | 'twilight'
  | 'night';

export type TimeOfDaySelection = 'auto' | TimeOfDayId;

export const TIME_OF_DAY_LIST: readonly TimeOfDayId[] = [
  'dawn',
  'morning',
  'noon',
  'evening',
  'sunset',
  'twilight',
  'night',
] as const;

/**
 * Independently toggleable graphical effects so players on any hardware
 * can disable each heavy artistic or atmospheric feature individually.
 */
export interface RenderEffectsSettings {
  /** Stylized warm-sun / cool-ambient lighting, soft colored shadows & gentle highlight roll-off. */
  stylizedLighting: boolean;
  /** Variable-thickness delicate artistic sepia/indigo ink contours (distance-tapered). */
  artisticOutlines: boolean;
  /** Cold-pressed European watercolor paper texture, pigment granulation & shadow pencil hatching. */
  watercolorPaper: boolean;
  /** Depth-graded painterly atmospheric perspective & distant horizon haze wash. */
  atmosphericPerspective: boolean;
  /** Painterly animated sky dome, sun/moon glow, stars & drifting layered clouds. */
  skyAndClouds: boolean;
  /** Dynamic 3D weather particles (rain streaks, snowflakes, ground mist, wind leaves). */
  weatherEffects: boolean;
  /** Night/dusk illuminated windows, street-lantern halos, dynamic point lights & puddle reflections. */
  nightLightsAndPuddles: boolean;
  /** Ground surface storytelling decals: curbs, cracks, wheel/tank tracks, grime & smooth transitions. */
  surfaceDetails: boolean;
}

export type RenderEffectKey = keyof RenderEffectsSettings;

export const DEFAULT_RENDER_EFFECTS: RenderEffectsSettings = {
  stylizedLighting: true,
  artisticOutlines: true,
  watercolorPaper: true,
  atmosphericPerspective: true,
  skyAndClouds: true,
  weatherEffects: true,
  nightLightsAndPuddles: true,
  surfaceDetails: true,
};

export function getDefaultEffectsForQuality(quality: GraphicsQuality): RenderEffectsSettings {
  if (quality === 'low') {
    return {
      stylizedLighting: true,
      artisticOutlines: false,
      watercolorPaper: false,
      atmosphericPerspective: true,
      skyAndClouds: true,
      weatherEffects: false,
      nightLightsAndPuddles: false,
      surfaceDetails: false,
    };
  }
  if (quality === 'medium') {
    return {
      stylizedLighting: true,
      artisticOutlines: true,
      watercolorPaper: true,
      atmosphericPerspective: true,
      skyAndClouds: true,
      weatherEffects: true,
      nightLightsAndPuddles: true,
      surfaceDetails: true,
    };
  }
  return { ...DEFAULT_RENDER_EFFECTS };
}

const EFFECTS_STORAGE_KEY = 'ardenna_render_effects_v1';
const TOD_STORAGE_KEY = 'ardenna_time_of_day_v1';

export function loadRenderEffectsSettings(): RenderEffectsSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_RENDER_EFFECTS };
  try {
    const raw = window.localStorage.getItem(EFFECTS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RENDER_EFFECTS };
    const parsed = JSON.parse(raw) as Partial<RenderEffectsSettings>;
    return {
      stylizedLighting:
        typeof parsed.stylizedLighting === 'boolean'
          ? parsed.stylizedLighting
          : DEFAULT_RENDER_EFFECTS.stylizedLighting,
      artisticOutlines:
        typeof parsed.artisticOutlines === 'boolean'
          ? parsed.artisticOutlines
          : DEFAULT_RENDER_EFFECTS.artisticOutlines,
      watercolorPaper:
        typeof parsed.watercolorPaper === 'boolean'
          ? parsed.watercolorPaper
          : DEFAULT_RENDER_EFFECTS.watercolorPaper,
      atmosphericPerspective:
        typeof parsed.atmosphericPerspective === 'boolean'
          ? parsed.atmosphericPerspective
          : DEFAULT_RENDER_EFFECTS.atmosphericPerspective,
      skyAndClouds:
        typeof parsed.skyAndClouds === 'boolean'
          ? parsed.skyAndClouds
          : DEFAULT_RENDER_EFFECTS.skyAndClouds,
      weatherEffects:
        typeof parsed.weatherEffects === 'boolean'
          ? parsed.weatherEffects
          : DEFAULT_RENDER_EFFECTS.weatherEffects,
      nightLightsAndPuddles:
        typeof parsed.nightLightsAndPuddles === 'boolean'
          ? parsed.nightLightsAndPuddles
          : DEFAULT_RENDER_EFFECTS.nightLightsAndPuddles,
      surfaceDetails:
        typeof parsed.surfaceDetails === 'boolean'
          ? parsed.surfaceDetails
          : DEFAULT_RENDER_EFFECTS.surfaceDetails,
    };
  } catch {
    return { ...DEFAULT_RENDER_EFFECTS };
  }
}

export function saveRenderEffectsSettings(settings: RenderEffectsSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EFFECTS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadTimeOfDaySelection(): TimeOfDaySelection {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(TOD_STORAGE_KEY);
    if (raw === 'auto' || TIME_OF_DAY_LIST.includes(raw as TimeOfDayId)) {
      return raw as TimeOfDaySelection;
    }
  } catch {
    // ignore
  }
  return 'auto';
}

export function saveTimeOfDaySelection(tod: TimeOfDaySelection): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOD_STORAGE_KEY, tod);
  } catch {
    // ignore
  }
}

/**
 * Resolves the canonical atmospheric Time of Day for each mission theme & weather
 * when the player leaves Time of Day on 'auto'.
 */
export function resolveMissionTimeOfDay(
  theme: MissionTheme,
  weatherId: WeatherId,
  override: TimeOfDaySelection = 'auto',
  missionId?: string,
): TimeOfDayId {
  if (override !== 'auto') return override;
  if (weatherId === 'night' || theme === 'verden_night') return 'night';
  if (missionId === 'sp_schwarzwald_tanks') return 'dawn';
  switch (theme) {
    case 'harbor_coast':
    case 'sky_airship':
      return 'dawn';
    case 'brul_city':
    case 'eisengrad_capital':
    case 'alpine_snow':
      return 'morning';
    case 'valley_bridge':
    case 'naval_dreadnought':
      return 'noon';
    case 'osthaven_urban':
    case 'iron_bastion':
      return 'evening';
    case 'foundry_dusk':
      return 'sunset';
    case 'aether_ruins':
      return 'twilight';
    default:
      return 'morning';
  }
}

export interface TimeOfDayLightingProfile {
  id: TimeOfDayId;
  /** Warm directional key light (sun or moon) */
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  /** Cool atmospheric hemisphere fill (sky dome vs bounced ground) */
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  /** Subtle colored rim/back light for anime silhouette separation */
  rimColor: number;
  rimIntensity: number;
  /** Calibrated ACES exposure preventing blown-out highlights */
  exposure: number;
  /** Soft colored shadow tint (watercolor cobalt / violet / warm umber) */
  shadowTint: number;
  /** Warm painterly highlight tint */
  highlightTint: number;
  /** Ink contour color (warm sepia / Prussian blue — never harsh pure black) */
  inkColor: number;
  /** Subtle outline strength (0.28..0.44 — delicate watercolor pen, never thick cartoon) */
  inkStrength: number;
  /** Sky palette stops for painterly gradient dome */
  skyZenith: string;
  skyMid: string;
  skyLow: string;
  skyHorizon: string;
  cloudLit: string;
  cloudShadow: string;
  sunHaloColor: string;
  /** Atmospheric perspective haze color & fog density */
  fogColor: number;
  fogDensity: number;
  aerialHazeStrength: number;
  /** 0 = full daylight, 1 = deep night (drives lit windows, lanterns & puddle reflections) */
  nightFactor: number;
  /** Emissive intensity for warm building windows */
  windowGlowIntensity: number;
  /** Emissive & light-pool strength for street lanterns */
  lanternGlowIntensity: number;
  /** Starfield visibility (0..1) */
  starVisibility: number;
  /** Sun disk elevation normalized in sky dome (0 = horizon, 1 = high sky) */
  sunElevation: number;
}

export const TIME_OF_DAY_PROFILES: Record<TimeOfDayId, TimeOfDayLightingProfile> = {
  dawn: {
    id: 'dawn',
    sunColor: 0xffcda0,
    sunIntensity: 1.48,
    sunPos: [62, 26, 26],
    hemiSky: 0xa8c6e4,
    hemiGround: 0x5c5358,
    hemiIntensity: 0.72,
    rimColor: 0x90b4df,
    rimIntensity: 0.42,
    exposure: 0.98,
    shadowTint: 0x5e6c9c,
    highlightTint: 0xfff0dc,
    inkColor: 0x332b34,
    inkStrength: 0.36,
    skyZenith: '#3e6398',
    skyMid: '#7695be',
    skyLow: '#d7a89a',
    skyHorizon: '#f2cba6',
    cloudLit: '#ffe7d1',
    cloudShadow: '#9aa4c2',
    sunHaloColor: '#ffd7a8',
    fogColor: 0xd8c3b6,
    fogDensity: 0.0028,
    aerialHazeStrength: 0.34,
    nightFactor: 0.25,
    windowGlowIntensity: 0.48,
    lanternGlowIntensity: 0.55,
    starVisibility: 0.22,
    sunElevation: 0.16,
  },
  morning: {
    id: 'morning',
    sunColor: 0xffe4b5,
    sunIntensity: 1.88,
    sunPos: [50, 52, 32],
    hemiSky: 0xb0d3f0,
    hemiGround: 0x64594c,
    hemiIntensity: 0.68,
    rimColor: 0x8db8e2,
    rimIntensity: 0.42,
    exposure: 0.96,
    shadowTint: 0x4b6a9a,
    highlightTint: 0xfff3dc,
    inkColor: 0x2c2522,
    inkStrength: 0.36,
    skyZenith: '#2f6cb5',
    skyMid: '#5c9ad4',
    skyLow: '#9ac7e8',
    skyHorizon: '#e4e8e4',
    cloudLit: '#fdf9ef',
    cloudShadow: '#aac2db',
    sunHaloColor: '#fff0cc',
    fogColor: 0xc2d5e2,
    fogDensity: 0.0016,
    aerialHazeStrength: 0.3,
    nightFactor: 0.0,
    windowGlowIntensity: 0.14,
    lanternGlowIntensity: 0.12,
    starVisibility: 0.0,
    sunElevation: 0.42,
  },
  noon: {
    id: 'noon',
    sunColor: 0xffeecc,
    sunIntensity: 1.92,
    sunPos: [28, 72, 24],
    hemiSky: 0xbadcf4,
    hemiGround: 0x676050,
    hemiIntensity: 0.7,
    rimColor: 0x99c0e6,
    rimIntensity: 0.38,
    exposure: 0.95,
    shadowTint: 0x4b6b9c,
    highlightTint: 0xfff7e6,
    inkColor: 0x2b2522,
    inkStrength: 0.34,
    skyZenith: '#2664b2',
    skyMid: '#4f94d6',
    skyLow: '#8ec2ea',
    skyHorizon: '#dce8ee',
    cloudLit: '#fffdf7',
    cloudShadow: '#adc6df',
    sunHaloColor: '#fff6dc',
    fogColor: 0xbfd6e6,
    fogDensity: 0.0014,
    aerialHazeStrength: 0.26,
    nightFactor: 0.0,
    windowGlowIntensity: 0.06,
    lanternGlowIntensity: 0.04,
    starVisibility: 0.0,
    sunElevation: 0.68,
  },
  evening: {
    id: 'evening',
    sunColor: 0xffcf94,
    sunIntensity: 1.52,
    sunPos: [-48, 38, 30],
    hemiSky: 0xaabed8,
    hemiGround: 0x5d5044,
    hemiIntensity: 0.7,
    rimColor: 0x7da4d4,
    rimIntensity: 0.42,
    exposure: 0.96,
    shadowTint: 0x556496,
    highlightTint: 0xffebd0,
    inkColor: 0x312628,
    inkStrength: 0.36,
    skyZenith: '#39629c',
    skyMid: '#6e8fb8',
    skyLow: '#c4ab98',
    skyHorizon: '#e8c49e',
    cloudLit: '#ffe8c9',
    cloudShadow: '#939ab5',
    sunHaloColor: '#ffd49b',
    fogColor: 0xcab9a9,
    fogDensity: 0.0028,
    aerialHazeStrength: 0.34,
    nightFactor: 0.32,
    windowGlowIntensity: 0.68,
    lanternGlowIntensity: 0.65,
    starVisibility: 0.08,
    sunElevation: 0.28,
  },
  sunset: {
    id: 'sunset',
    sunColor: 0xffa663,
    sunIntensity: 1.55,
    sunPos: [-64, 21, 26],
    hemiSky: 0xb68a9c,
    hemiGround: 0x4c3a32,
    hemiIntensity: 0.66,
    rimColor: 0x7b88c4,
    rimIntensity: 0.48,
    exposure: 0.97,
    shadowTint: 0x5a5086,
    highlightTint: 0xffd7ad,
    inkColor: 0x352126,
    inkStrength: 0.38,
    skyZenith: '#2c3d6e',
    skyMid: '#765b80',
    skyLow: '#ce7f68',
    skyHorizon: '#f2b179',
    cloudLit: '#ffd4a6',
    cloudShadow: '#856078',
    sunHaloColor: '#ffb16b',
    fogColor: 0xc89378,
    fogDensity: 0.0034,
    aerialHazeStrength: 0.4,
    nightFactor: 0.56,
    windowGlowIntensity: 1.12,
    lanternGlowIntensity: 1.05,
    starVisibility: 0.26,
    sunElevation: 0.12,
  },
  twilight: {
    id: 'twilight',
    sunColor: 0x9bbce6,
    sunIntensity: 1.18,
    sunPos: [-44, 34, -26],
    hemiSky: 0x5b76a8,
    hemiGround: 0x2c3040,
    hemiIntensity: 0.64,
    rimColor: 0x78a4df,
    rimIntensity: 0.45,
    exposure: 0.99,
    shadowTint: 0x3b4e84,
    highlightTint: 0xdce8fa,
    inkColor: 0x1d2334,
    inkStrength: 0.36,
    skyZenith: '#162447',
    skyMid: '#2d4473',
    skyLow: '#665b84',
    skyHorizon: '#a87d82',
    cloudLit: '#b69db2',
    cloudShadow: '#3f4b70',
    sunHaloColor: '#d9a4a0',
    fogColor: 0x515b7a,
    fogDensity: 0.0038,
    aerialHazeStrength: 0.42,
    nightFactor: 0.8,
    windowGlowIntensity: 1.48,
    lanternGlowIntensity: 1.42,
    starVisibility: 0.68,
    sunElevation: 0.06,
  },
  night: {
    id: 'night',
    sunColor: 0x98bde8,
    sunIntensity: 1.12,
    sunPos: [34, 54, -32],
    hemiSky: 0x45638e,
    hemiGround: 0x1a2230,
    hemiIntensity: 0.62,
    rimColor: 0x76aaf0,
    rimIntensity: 0.46,
    exposure: 1.0,
    shadowTint: 0x263b69,
    highlightTint: 0xd0e4ff,
    inkColor: 0x131a29,
    inkStrength: 0.34,
    skyZenith: '#0a1426',
    skyMid: '#152745',
    skyLow: '#253d61',
    skyHorizon: '#374f70',
    cloudLit: '#546b8c',
    cloudShadow: '#23324a',
    sunHaloColor: '#c8defa',
    fogColor: 0x1e2e45,
    fogDensity: 0.0036,
    aerialHazeStrength: 0.4,
    nightFactor: 1.0,
    windowGlowIntensity: 1.75,
    lanternGlowIntensity: 1.72,
    starVisibility: 1.0,
    sunElevation: 0.46,
  },
};

/**
 * Computes the final blended lighting & atmospheric profile combining
 * Time of Day + Regional Weather + Mission Biome nuances.
 */
export function resolveArtisticAtmosphere(
  theme: MissionTheme,
  weatherId: WeatherId,
  timeOfDay: TimeOfDayId,
): TimeOfDayLightingProfile {
  const base = { ...TIME_OF_DAY_PROFILES[timeOfDay] };

  // Biome nuances (keep lighting rich, never washed-out or flat)
  if (theme === 'alpine_snow' && timeOfDay !== 'night' && timeOfDay !== 'twilight') {
    // Prevent snow glare / overexposure
    base.exposure = Math.min(base.exposure, 0.91);
    base.sunIntensity *= 0.92;
    base.shadowTint = 0x5c7eb2;
  } else if (theme === 'aether_ruins') {
    base.rimColor = 0x6ae2f8;
    base.rimIntensity = Math.max(base.rimIntensity, 0.5);
  } else if (theme === 'naval_dreadnought' || theme === 'sky_airship') {
    base.fogDensity = Math.min(base.fogDensity, 0.0024);
    base.aerialHazeStrength = Math.min(base.aerialHazeStrength, 0.28);
  }

  // Regional weather modulation
  if (weatherId === 'rain') {
    base.sunIntensity *= 0.68;
    base.hemiIntensity = Math.max(base.hemiIntensity, 0.72);
    base.fogDensity = Math.max(base.fogDensity, 0.0042);
    base.aerialHazeStrength = Math.max(base.aerialHazeStrength, 0.44);
    base.windowGlowIntensity = Math.max(base.windowGlowIntensity, 0.85);
    base.lanternGlowIntensity = Math.max(base.lanternGlowIntensity, 0.9);
    if (timeOfDay !== 'night' && timeOfDay !== 'twilight') {
      base.skyZenith = '#415568';
      base.skyMid = '#607587';
      base.skyLow = '#8094a4';
      base.skyHorizon = '#a5b3be';
      base.cloudLit = '#bcc7d0';
      base.cloudShadow = '#6c7f90';
      base.fogColor = 0x768796;
      base.sunColor = 0xcfdde8;
    }
  } else if (weatherId === 'fog') {
    base.sunIntensity *= 0.64;
    base.hemiIntensity = Math.max(base.hemiIntensity, 0.8);
    base.fogDensity = Math.max(base.fogDensity, 0.0054);
    base.aerialHazeStrength = Math.max(base.aerialHazeStrength, 0.56);
    base.windowGlowIntensity = Math.max(base.windowGlowIntensity, 0.72);
    base.lanternGlowIntensity = Math.max(base.lanternGlowIntensity, 0.82);
    if (timeOfDay !== 'night') {
      base.skyZenith = '#748896';
      base.skyMid = '#98a9b5';
      base.skyLow = '#bcc8d0';
      base.skyHorizon = '#d4dde0';
      base.fogColor = 0xaab7be;
    }
  } else if (weatherId === 'snow') {
    base.sunIntensity *= 0.82;
    base.exposure = Math.min(base.exposure, 0.92);
    base.fogDensity = Math.max(base.fogDensity, 0.0036);
    base.aerialHazeStrength = Math.max(base.aerialHazeStrength, 0.38);
    if (timeOfDay !== 'night' && timeOfDay !== 'twilight') {
      base.skyZenith = '#537ea8';
      base.skyMid = '#85accb';
      base.skyLow = '#b4cde0';
      base.skyHorizon = '#dbe6ef';
      base.fogColor = 0xbecddb;
    }
  } else if (weatherId === 'wind') {
    base.fogDensity = Math.max(base.fogDensity, 0.0032);
    base.aerialHazeStrength = Math.max(base.aerialHazeStrength, 0.34);
  }

  return base;
}

/**
 * Generates a tileable 512x512 cold-pressed European cotton watercolor paper texture:
 * - Red channel: fine cotton paper grain & tooth height
 * - Green channel: low-frequency organic watercolor pigment granulation / blotch variation
 * - Blue channel: subtle directional diagonal graphite pencil hatching pattern
 * Zero external image assets (zero 404 risk).
 */
export function createWatercolorPaperTexture(size = 512): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Deterministic tileable value noise helper
  const hash = (x: number, y: number, period: number, seed: number): number => {
    const wx = ((x % period) + period) % period;
    const wy = ((y % period) + period) % period;
    let h = Math.imul(wx, 374761393) + Math.imul(wy, 668265263) + Math.imul(seed, 1442695041);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };

  const smoothNoise = (u: number, v: number, period: number, seed: number): number => {
    const gx = u * period;
    const gy = v * period;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const n00 = hash(x0, y0, period, seed);
    const n10 = hash(x0 + 1, y0, period, seed);
    const n01 = hash(x0, y0 + 1, period, seed);
    const n11 = hash(x0 + 1, y0 + 1, period, seed);
    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      // R: Cold-pressed cotton paper tooth (multi-octave fine grain + woven fiber hints)
      const f1 = smoothNoise(u, v, 32, 11);
      const f2 = smoothNoise(u, v, 64, 23);
      const f3 = smoothNoise(u, v, 128, 37);
      const fiberH = Math.sin((u * 42 + f1 * 0.4) * Math.PI * 2) * 0.06;
      const fiberV = Math.sin((v * 38 + f2 * 0.4) * Math.PI * 2) * 0.05;
      const paperGrain = THREE.MathUtils.clamp(f1 * 0.45 + f2 * 0.35 + f3 * 0.2 + fiberH + fiberV, 0, 1);

      // G: Organic watercolor pigment granulation & wash pooling
      const p1 = smoothNoise(u, v, 6, 53);
      const p2 = smoothNoise(u, v, 14, 71);
      const p3 = smoothNoise(u, v, 28, 97);
      const pigment = THREE.MathUtils.clamp(p1 * 0.55 + p2 * 0.3 + p3 * 0.15, 0, 1);

      // B: Delicate hand-drawn diagonal graphite pencil hatching (tileable 45° + subtle cross)
      const diagA = (u + v) * 44;
      const wobble = (smoothNoise(u, v, 16, 131) - 0.5) * 0.55;
      const strokeA = Math.pow(0.5 + 0.5 * Math.sin((diagA + wobble) * Math.PI * 2), 3.4);
      const diagB = (u * 0.85 - v * 0.95) * 38;
      const strokeB = Math.pow(0.5 + 0.5 * Math.sin((diagB - wobble * 0.8) * Math.PI * 2), 4.0);
      const hatchBreak = smoothNoise(u, v, 20, 149);
      const hatch = THREE.MathUtils.clamp(
        1.0 - (strokeA * 0.62 + strokeB * 0.28) * (0.45 + 0.55 * hatchBreak),
        0,
        1,
      );

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(paperGrain * 255);
      data[idx + 1] = Math.round(pigment * 255);
      data[idx + 2] = Math.round(hatch * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export const WATERCOLOR_POST_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Unified Single-Pass European Watercolor & Anime Illustration Post-Process Shader.
 * Operates strictly on the WebGL scene buffer — HTML HUD overlays stay 100% crisp.
 */
export const WATERCOLOR_POST_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tDiffuse;
  uniform sampler2D tDepth;
  uniform sampler2D tPaper;

  uniform vec2 uResolution;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform float uExposure;

  uniform float uStylizedLighting;
  uniform float uOutlinesEnabled;
  uniform float uPaperEnabled;
  uniform float uAtmosphereEnabled;
  uniform float uOutlineLevel;
  uniform float uWatercolorLevel;
  uniform float uAoLevel;
  uniform float uAaLevel;
  uniform float uPostLevel;

  uniform vec3 uShadowTint;
  uniform vec3 uHighlightTint;
  uniform vec3 uInkColor;
  uniform float uInkStrength;
  uniform vec3 uFogColor;
  uniform float uAerialHaze;
  uniform float uNightFactor;

  varying vec2 vUv;

  float linearizeDepth(float depthSample) {
    float z = depthSample * 2.0 - 1.0;
    return (2.0 * uCameraNear * uCameraFar) / max(0.0001, (uCameraFar + uCameraNear - z * (uCameraFar - uCameraNear)));
  }

  float getLuma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  // Calibrated soft ACES Filmic tone mapping with gentle highlight shoulder to prevent blown-out whites
  vec3 acesSoftToneMap(vec3 x) {
    x = max(vec3(0.0), x);
    vec3 rolled = x / (1.0 + x * 0.14);
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((rolled * (a * rolled + b)) / (rolled * (c * rolled + d) + e), 0.0, 1.0);
  }

  vec3 linearToSrgbSafe(vec3 c) {
    vec3 lo = c * 12.92;
    vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), c));
  }

  vec3 sampleToneMapped(vec2 uv) {
    return linearToSrgbSafe(acesSoftToneMap(texture2D(tDiffuse, uv).rgb * uExposure));
  }

  void main() {
    vec2 texel = 1.0 / max(uResolution, vec2(1.0));
    float rawDepth = texture2D(tDepth, vUv).r;
    float linDepth = linearizeDepth(rawDepth);
    float isSky = step(uCameraFar * 0.88, linDepth);

    // 1. Tone-map & optional single-pass FXAA / subpixel edge anti-aliasing
    vec3 col = sampleToneMapped(vUv);
    if (uAaLevel > 0.5) {
      vec3 cNW = sampleToneMapped(vUv + vec2(-texel.x,  texel.y));
      vec3 cNE = sampleToneMapped(vUv + vec2( texel.x,  texel.y));
      vec3 cSW = sampleToneMapped(vUv + vec2(-texel.x, -texel.y));
      vec3 cSE = sampleToneMapped(vUv + vec2( texel.x, -texel.y));
      float lM  = getLuma(col);
      float lNW = getLuma(cNW);
      float lNE = getLuma(cNE);
      float lSW = getLuma(cSW);
      float lSE = getLuma(cSE);
      float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
      float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
      float lRange = lMax - lMin;
      float aaThreshold = uAaLevel > 2.5 ? 0.055 : uAaLevel > 1.5 ? 0.075 : 0.095;
      if (lRange > max(aaThreshold, lMax * 0.12)) {
        vec2 dir = vec2(
          -((lNW + lNE) - (lSW + lSE)),
           ((lNW + lSW) - (lNE + lSE))
        );
        float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
        float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
        float maxSpan = uAaLevel > 1.5 ? 4.5 : 3.0;
        dir = clamp(dir * rcpDirMin, vec2(-maxSpan), vec2(maxSpan)) * texel;
        vec3 rgbA = 0.5 * (
          sampleToneMapped(vUv + dir * (1.0 / 3.0 - 0.5)) +
          sampleToneMapped(vUv + dir * (2.0 / 3.0 - 0.5))
        );
        vec3 rgbB = rgbA * 0.5 + 0.25 * (
          sampleToneMapped(vUv + dir * -0.5) +
          sampleToneMapped(vUv + dir *  0.5)
        );
        float lB = getLuma(rgbB);
        col = (lB < lMin || lB > lMax) ? rgbA : rgbB;
      }
    }

    // 2. Stylized Lighting, Soft Colored Shadows & Painterly Color Harmony
    if (uStylizedLighting > 0.5 && uPostLevel > 0.5) {
      float lum = getLuma(col);

      // Softly tame over-bright daytime highlights (preserve warm golden lamps/windows at night!)
      float overBright = smoothstep(0.78, 1.0, lum) * (1.0 - uNightFactor * 0.75);
      col = mix(col, col * 0.91 + uHighlightTint * 0.05, overBright * 0.52);

      // Lift harsh dark gray/black shadows into rich cool watercolor shadow hues (cobalt/indigo/plum)
      float shadowMask = (1.0 - smoothstep(0.05, 0.48, lum)) * (1.0 - isSky);
      vec3 coloredShadow = mix(col, col * 0.70 + uShadowTint * 0.36, 0.52);
      col = mix(col, coloredShadow, shadowMask * 0.66);

      // Warm sunlit highlight kiss on mid-bright geometry (warm sun vs cool shadow contrast)
      float litMask = smoothstep(0.40, 0.86, lum) * (1.0 - isSky);
      col = mix(col, col * mix(vec3(1.0), uHighlightTint, 0.26), litMask * 0.56);

      // Gentle gouache / anime color richness (soft transitions, vivid sunlit watercolor palette)
      float newLum = getLuma(col);
      vec3 satCol = mix(vec3(newLum), col, 1.13 - uNightFactor * 0.04);
      col = clamp(satCol, 0.0, 1.0);
    }

    // 2.5. Screen-Space Watercolor Crevice Ambient Occlusion (SSAO — single-pass depth taps)
    if (uAoLevel > 0.5 && isSky < 0.5 && linDepth < 145.0) {
      float aoRadiusPx = mix(5.5, 2.2, smoothstep(8.0, 95.0, linDepth));
      vec2 aoOff = texel * aoRadiusPx;
      float rangeScale = max(0.35, linDepth * 0.042);
      float occ = 0.0;
      float taps = 4.0;

      // 4 cardinal taps (Low / Medium / High)
      float d0 = linearizeDepth(texture2D(tDepth, vUv + vec2( aoOff.x,  0.0)).r);
      float d1 = linearizeDepth(texture2D(tDepth, vUv + vec2(-aoOff.x,  0.0)).r);
      float d2 = linearizeDepth(texture2D(tDepth, vUv + vec2( 0.0,  aoOff.y)).r);
      float d3 = linearizeDepth(texture2D(tDepth, vUv + vec2( 0.0, -aoOff.y)).r);
      float diff0 = linDepth - d0; occ += smoothstep(0.04, rangeScale, diff0) * (1.0 - smoothstep(rangeScale, rangeScale * 4.0, diff0));
      float diff1 = linDepth - d1; occ += smoothstep(0.04, rangeScale, diff1) * (1.0 - smoothstep(rangeScale, rangeScale * 4.0, diff1));
      float diff2 = linDepth - d2; occ += smoothstep(0.04, rangeScale, diff2) * (1.0 - smoothstep(rangeScale, rangeScale * 4.0, diff2));
      float diff3 = linDepth - d3; occ += smoothstep(0.04, rangeScale, diff3) * (1.0 - smoothstep(rangeScale, rangeScale * 4.0, diff3));

      // +2 diagonal taps for Medium / High
      if (uAoLevel > 1.5) {
        vec2 diagOff = aoOff * 0.78;
        float d4 = linearizeDepth(texture2D(tDepth, vUv + vec2( diagOff.x,  diagOff.y)).r);
        float d5 = linearizeDepth(texture2D(tDepth, vUv + vec2(-diagOff.x, -diagOff.y)).r);
        float diff4 = linDepth - d4; occ += smoothstep(0.04, rangeScale, diff4) * (1.0 - smoothstep(rangeScale, rangeScale * 4.0, diff4));
        float diff5 = linDepth - d5; occ += smoothstep(0.04, rangeScale, diff5) * (1.0 - smoothstep(rangeScale, rangeScale * 4.0, diff5));
        taps = 6.0;
      }

      // +2 opposite diagonal taps for High (full 8-tap ring)
      if (uAoLevel > 2.5) {
        vec2 diagOff = aoOff * 0.78;
        float d6 = linearizeDepth(texture2D(tDepth, vUv + vec2(-diagOff.x,  diagOff.y)).r);
        float d7 = linearizeDepth(texture2D(tDepth, vUv + vec2( diagOff.x, -diagOff.y)).r);
        float diff6 = linDepth - d6; occ += smoothstep(0.04, rangeScale, diff6) * (1.0 - smoothstep(rangeScale, rangeScale * 4.0, diff6));
        float diff7 = linDepth - d7; occ += smoothstep(0.04, rangeScale, diff7) * (1.0 - smoothstep(rangeScale, rangeScale * 4.0, diff7));
        taps = 8.0;
      }

      float aoFade = 1.0 - smoothstep(75.0, 145.0, linDepth);
      float aoStrength = uAoLevel > 2.5 ? 0.34 : uAoLevel > 1.5 ? 0.26 : 0.18;
      float aoFactor = clamp((occ / taps) * aoStrength * aoFade, 0.0, 0.38);
      // Tint ambient occlusion subtly toward cool watercolor shadow hue rather than muddy black
      vec3 aoColor = mix(col * 0.56, uShadowTint * 0.48, 0.38);
      col = mix(col, aoColor, aoFactor);
    }

    // 3. Depth-Graded Atmospheric Perspective & Painterly Distant Glaze
    if (uAtmosphereEnabled > 0.5 && uPostLevel > 0.5 && isSky < 0.5) {
      float distT = smoothstep(86.0, 310.0, linDepth);
      float hazeAmt = distT * distT * uAerialHaze;
      vec3 farWash = mix(vec3(getLuma(col)), col, 1.0 - distT * 0.28);
      col = mix(farWash, uFogColor, clamp(hazeAmt, 0.0, 0.66));
    }

    // 4. Cold-Pressed Watercolor Paper Texture, Pigment Granulation & Shadow Pencil Hatching
    float activeWatercolor = uPaperEnabled * uWatercolorLevel;
    if (activeWatercolor > 0.5) {
      vec2 aspectUv = vec2(vUv.x * (uResolution.x / 512.0), vUv.y * (uResolution.y / 512.0));
      vec3 paperData = texture2D(tPaper, aspectUv).rgb;

      float paperTooth = (paperData.r - 0.5);
      float paperStrength = mix(0.048, 0.022, isSky) * (1.0 - uNightFactor * 0.35);
      col += vec3(paperTooth * paperStrength);

      // Medium & High: organic watercolor pigment granulation
      if (activeWatercolor > 1.5) {
        vec3 pigmentMacro = texture2D(tPaper, aspectUv * 0.36 + vec2(0.17, 0.31)).rgb;
        float pigmentVar = (pigmentMacro.g - 0.5);
        float pigmentAmt = pigmentVar * mix(0.062, 0.032, isSky);
        col *= (1.0 + vec3(pigmentAmt * 0.85, pigmentAmt * 0.95, pigmentAmt * 1.12));
      }

      // High: light hand-drawn diagonal graphite pencil hatching in shaded areas
      if (activeWatercolor > 2.5) {
        float pencilHatch = paperData.b;
        float lumNow = getLuma(col);
        float hatchZone = smoothstep(0.44, 0.14, lumNow) * smoothstep(0.03, 0.12, lumNow) * (1.0 - isSky);
        float distFade = 1.0 - smoothstep(35.0, 125.0, linDepth);
        float hatchBlend = hatchZone * distFade * (0.20 - uNightFactor * 0.06);
        vec3 hatchedCol = col * mix(vec3(1.0), mix(uInkColor, vec3(0.72), 0.45), (1.0 - pencilHatch));
        col = mix(col, hatchedCol, hatchBlend);
      }
    }

    // 5. Variable-Thickness Delicate Artistic Ink Contours (Depth + Subtle Color Sobel)
    float activeOutline = uOutlinesEnabled * uOutlineLevel;
    if (activeOutline > 0.5) {
      float nearFactor = 1.0 - smoothstep(10.0, 72.0, linDepth);
      float distFade = 1.0 - smoothstep(55.0, 155.0, linDepth);
      float k = mix(0.55, 1.05, nearFactor);
      vec2 off = texel * k;

      float dT = linearizeDepth(texture2D(tDepth, vUv + vec2( 0.0,    off.y)).r);
      float dB = linearizeDepth(texture2D(tDepth, vUv + vec2( 0.0,   -off.y)).r);
      float dL = linearizeDepth(texture2D(tDepth, vUv + vec2(-off.x,  0.0)).r);
      float dR = linearizeDepth(texture2D(tDepth, vUv + vec2( off.x,  0.0)).r);

      float depthGrad;
      if (activeOutline > 1.5) {
        // Full 8-tap Sobel for Medium / High outline quality
        float dTL = linearizeDepth(texture2D(tDepth, vUv + vec2(-off.x,  off.y)).r);
        float dTR = linearizeDepth(texture2D(tDepth, vUv + vec2( off.x,  off.y)).r);
        float dBL = linearizeDepth(texture2D(tDepth, vUv + vec2(-off.x, -off.y)).r);
        float dBR = linearizeDepth(texture2D(tDepth, vUv + vec2( off.x, -off.y)).r);
        float gxD = -dTL - 2.0 * dL - dBL + dTR + 2.0 * dR + dBR;
        float gyD = -dTL - 2.0 * dT - dTR + dBL + 2.0 * dB + dBR;
        depthGrad = length(vec2(gxD, gyD));
      } else {
        // Fast 4-tap Roberts/cardinal depth contour for Low outline quality
        depthGrad = length(vec2((dR - dL) * 2.0, (dT - dB) * 2.0));
      }

      float relDepthEdge = depthGrad / max(2.2, linDepth * 0.24);
      float depthOutline = smoothstep(0.28, 0.92, relDepthEdge);

      float creaseOutline = 0.0;
      if (activeOutline > 1.5) {
        float lT = getLuma(sampleToneMapped(vUv + vec2(0.0, off.y)));
        float lB = getLuma(sampleToneMapped(vUv - vec2(0.0, off.y)));
        float lL = getLuma(sampleToneMapped(vUv - vec2(off.x, 0.0)));
        float lR = getLuma(sampleToneMapped(vUv + vec2(off.x, 0.0)));
        float colorGrad = length(vec2(lR - lL, lT - lB));
        creaseOutline = smoothstep(0.16, 0.42, colorGrad) * nearFactor * 0.52;
      }

      float inkWeight = activeOutline > 2.5 ? (0.86 + 0.28 * texture2D(tPaper, vUv * 2.5).r) : 1.0;
      float edge = clamp(max(depthOutline, creaseOutline) * inkWeight, 0.0, 1.0);
      edge *= distFade * (1.0 - isSky * 0.85);
      col = mix(col, uInkColor, edge * uInkStrength);
    }

    // 6. Subtle Storybook Watercolor Frame Edge Softening (High watercolor level)
    if (activeWatercolor > 2.5) {
      vec2 centered = (vUv - 0.5) * 2.0;
      float vig = smoothstep(0.74, 1.38, length(centered * vec2(0.92, 1.0)));
      vec3 edgePaperColor = mix(vec3(0.93, 0.90, 0.83), uFogColor * 0.72, uNightFactor * 0.75);
      col = mix(col, edgePaperColor, vig * 0.14);
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export interface WatercolorPostPipeline {
  render: (scene: THREE.Scene, camera: THREE.PerspectiveCamera) => void;
  setSize: (width: number, height: number, pixelRatio: number) => void;
  applyProfile: (profile: TimeOfDayLightingProfile, effects: RenderEffectsSettings) => void;
  applyGraphicsParams: (params: ResolvedGraphicsParams) => void;
  isPostActive: () => boolean;
  getLastRenderStats: () => { calls: number; triangles: number };
  getUniforms: () => Record<string, THREE.IUniform>;
  dispose: () => void;
}

/**
 * Creates the single-pass custom Three.js Watercolor & Anime Rendering Pipeline.
 * Automatically falls back to direct rendering when all post-process toggles are off,
 * and safely handles WebGL2 DepthTexture on both hardware GPUs and software WebGL.
 */
export function createWatercolorPostPipeline(
  renderer: THREE.WebGLRenderer,
  initialWidth: number,
  initialHeight: number,
  initialProfile: TimeOfDayLightingProfile,
  initialEffects: RenderEffectsSettings,
): WatercolorPostPipeline {
  const gl = renderer.getContext();
  const isWebGL2 = renderer.capabilities.isWebGL2;
  const supportsHalfFloatRT =
    isWebGL2 &&
    Boolean(
      gl.getExtension('EXT_color_buffer_half_float') ||
        gl.getExtension('EXT_color_buffer_float'),
    );

  const pixelRatio = renderer.getPixelRatio();
  const rtW = Math.max(2, Math.floor(initialWidth * pixelRatio));
  const rtH = Math.max(2, Math.floor(initialHeight * pixelRatio));

  const depthTexture = new THREE.DepthTexture(rtW, rtH);
  depthTexture.type = isWebGL2 ? THREE.UnsignedIntType : THREE.UnsignedShortType;
  depthTexture.format = THREE.DepthFormat;
  depthTexture.minFilter = THREE.NearestFilter;
  depthTexture.magFilter = THREE.NearestFilter;

  const renderTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: supportsHalfFloatRT ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: false,
    depthTexture,
  });

  const paperTexture = createWatercolorPaperTexture(512);
  // 1x1 fallback white DataTexture for headless unit tests without Canvas2D
  const fallbackPaper = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  fallbackPaper.needsUpdate = true;

  const uniforms: Record<string, THREE.IUniform> = {
    tDiffuse: { value: renderTarget.texture },
    tDepth: { value: depthTexture },
    tPaper: { value: paperTexture ?? fallbackPaper },
    uResolution: { value: new THREE.Vector2(rtW, rtH) },
    uCameraNear: { value: 0.35 },
    uCameraFar: { value: 820.0 },
    uExposure: { value: initialProfile.exposure },
    uStylizedLighting: { value: initialEffects.stylizedLighting ? 1.0 : 0.0 },
    uOutlinesEnabled: { value: initialEffects.artisticOutlines ? 1.0 : 0.0 },
    uPaperEnabled: { value: initialEffects.watercolorPaper ? 1.0 : 0.0 },
    uAtmosphereEnabled: { value: initialEffects.atmosphericPerspective ? 1.0 : 0.0 },
    uOutlineLevel: { value: initialEffects.artisticOutlines ? 2.0 : 0.0 },
    uWatercolorLevel: { value: initialEffects.watercolorPaper ? 3.0 : 0.0 },
    uAoLevel: { value: 2.0 },
    uAaLevel: { value: 1.0 },
    uPostLevel: { value: 3.0 },
    uShadowTint: { value: new THREE.Color(initialProfile.shadowTint) },
    uHighlightTint: { value: new THREE.Color(initialProfile.highlightTint) },
    uInkColor: { value: new THREE.Color(initialProfile.inkColor) },
    uInkStrength: { value: initialProfile.inkStrength },
    uFogColor: { value: new THREE.Color(initialProfile.fogColor) },
    uAerialHaze: { value: initialProfile.aerialHazeStrength },
    uNightFactor: { value: initialProfile.nightFactor },
  };

  const postMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: WATERCOLOR_POST_VERTEX_SHADER,
    fragmentShader: WATERCOLOR_POST_FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

  const postGeo = new THREE.PlaneGeometry(2, 2);
  const postQuad = new THREE.Mesh(postGeo, postMaterial);
  postQuad.frustumCulled = false;

  const postScene = new THREE.Scene();
  postScene.add(postQuad);
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let currentEffects: RenderEffectsSettings = { ...initialEffects };
  let currentPostLevel = 3;

  const isPostActive = () =>
    currentPostLevel > 0 &&
    (currentEffects.stylizedLighting ||
      currentEffects.artisticOutlines ||
      currentEffects.watercolorPaper ||
      currentEffects.atmosphericPerspective ||
      (uniforms.uAoLevel.value as number) > 0.5 ||
      (uniforms.uAaLevel.value as number) > 0.5);

  const applyProfile = (profile: TimeOfDayLightingProfile, effects: RenderEffectsSettings) => {
    currentEffects = { ...effects };
    uniforms.uExposure.value = profile.exposure;
    uniforms.uStylizedLighting.value = effects.stylizedLighting ? 1.0 : 0.0;
    uniforms.uOutlinesEnabled.value = effects.artisticOutlines ? 1.0 : 0.0;
    uniforms.uPaperEnabled.value = effects.watercolorPaper ? 1.0 : 0.0;
    uniforms.uAtmosphereEnabled.value = effects.atmosphericPerspective ? 1.0 : 0.0;
    (uniforms.uShadowTint.value as THREE.Color).setHex(profile.shadowTint);
    (uniforms.uHighlightTint.value as THREE.Color).setHex(profile.highlightTint);
    (uniforms.uInkColor.value as THREE.Color).setHex(profile.inkColor);
    uniforms.uInkStrength.value = profile.inkStrength;
    (uniforms.uFogColor.value as THREE.Color).setHex(profile.fogColor);
    uniforms.uAerialHaze.value = profile.aerialHazeStrength;
    uniforms.uNightFactor.value = profile.nightFactor;
  };

  const applyGraphicsParams = (params: ResolvedGraphicsParams) => {
    currentPostLevel = params.postLevel;
    uniforms.uPostLevel.value = params.postLevel;
    uniforms.uOutlineLevel.value = params.outlineLevel;
    uniforms.uWatercolorLevel.value = params.watercolorLevel;
    uniforms.uAoLevel.value = params.aoLevel;
    uniforms.uAaLevel.value =
      params.msaaSamples >= 4 ? 3.0 : params.msaaSamples >= 2 ? 2.0 : params.fxaaEnabled ? 1.0 : 0.0;
  };

  const setSize = (width: number, height: number, pr: number) => {
    const w = Math.max(2, Math.floor(width * pr));
    const h = Math.max(2, Math.floor(height * pr));
    renderTarget.setSize(w, h);
    (uniforms.uResolution.value as THREE.Vector2).set(w, h);
  };

  let lastSceneCalls = 0;
  let lastSceneTriangles = 0;

  const render = (scene: THREE.Scene, camera: THREE.PerspectiveCamera) => {
    if (!isPostActive()) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      lastSceneCalls = renderer.info.render.calls;
      lastSceneTriangles = renderer.info.render.triangles;
      return;
    }

    uniforms.uCameraNear.value = camera.near;
    uniforms.uCameraFar.value = camera.far;

    const prevToneMapping = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(renderTarget);
    renderer.clear();
    renderer.render(scene, camera);
    lastSceneCalls = renderer.info.render.calls + 1;
    lastSceneTriangles = renderer.info.render.triangles + 2;

    renderer.setRenderTarget(null);
    renderer.render(postScene, postCamera);
    renderer.toneMapping = prevToneMapping;
  };

  const dispose = () => {
    renderTarget.dispose();
    depthTexture.dispose();
    postGeo.dispose();
    postMaterial.dispose();
    if (paperTexture) paperTexture.dispose();
    fallbackPaper.dispose();
  };

  return {
    render,
    setSize,
    applyProfile,
    applyGraphicsParams,
    isPostActive,
    getLastRenderStats: () => ({ calls: lastSceneCalls, triangles: lastSceneTriangles }),
    getUniforms: () => uniforms,
    dispose,
  };
}
