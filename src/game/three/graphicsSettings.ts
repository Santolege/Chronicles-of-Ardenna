/**
 * STAGE 5.13 — Graphics Presets (LOW / MEDIUM / HIGH / ULTRA), 13 Granular Settings
 * & Honest Hardware vs. Software WebGL Renderer Detection.
 *
 * Designed for crisp 1920x1080 @ 60 FPS on Windows 11 + NVIDIA GeForce RTX 5060 (HIGH)
 * while scaling cleanly down to integrated GPUs (LOW) and up to 4K/supersampled ULTRA.
 */

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type GraphicsPreset = GraphicsQuality | 'custom';

export type OffToUltra = 'off' | 'low' | 'medium' | 'high' | 'ultra';
export type LowToUltra = 'low' | 'medium' | 'high' | 'ultra';
export type OffToHigh = 'off' | 'low' | 'medium' | 'high';
export type AntiAliasingMode = 'off' | 'fxaa' | 'msaa_2x' | 'msaa_4x';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  /** Internal render resolution scale (0.50 .. 1.25; 1.0 = native 100%). */
  renderScale: number;
  /** Shadow map resolution & filtering quality. */
  shadowQuality: OffToUltra;
  /** Procedural PBR texture resolution & anisotropic filtering level. */
  textureQuality: LowToUltra;
  /** Tree & ground micro-flora instancing density multiplier. */
  vegetationDensity: LowToUltra;
  /** Camera far plane, fog horizon & prop/vegetation culling distance. */
  drawDistance: LowToUltra;
  /** Hardware WebGL2 MSAA or single-pass FXAA edge smoothing. */
  antiAliasing: AntiAliasingMode;
  /** Water surface shader animation, specular sheen & reflective puddles. */
  waterQuality: LowToUltra;
  /** Weather particles, combat explosions, tracers & footstep dust budget. */
  particleQuality: LowToUltra;
  /** Sculpted character LOD distances, facial micro-detail & secondary springs. */
  characterDetail: LowToUltra;
  /** Variable-thickness artistic sepia-indigo ink outline kernel quality. */
  outlineQuality: OffToHigh;
  /** Cold-pressed watercolor paper grain, pigment granulation & pencil hatching. */
  watercolorEffects: OffToHigh;
  /** Screen-space depth-based watercolor crevice Ambient Occlusion (SSAO). */
  ambientOcclusion: OffToHigh;
  /** Master artistic post-processing pipeline tier. */
  postProcessing: OffToHigh;
}

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsSettings> = {
  low: {
    preset: 'low',
    renderScale: 0.75,
    shadowQuality: 'off',
    textureQuality: 'low',
    vegetationDensity: 'low',
    drawDistance: 'low',
    antiAliasing: 'off',
    waterQuality: 'low',
    particleQuality: 'low',
    characterDetail: 'low',
    outlineQuality: 'off',
    watercolorEffects: 'off',
    ambientOcclusion: 'off',
    postProcessing: 'low',
  },
  medium: {
    preset: 'medium',
    renderScale: 0.9,
    shadowQuality: 'medium',
    textureQuality: 'medium',
    vegetationDensity: 'medium',
    drawDistance: 'medium',
    antiAliasing: 'fxaa',
    waterQuality: 'medium',
    particleQuality: 'medium',
    characterDetail: 'medium',
    outlineQuality: 'low',
    watercolorEffects: 'medium',
    ambientOcclusion: 'low',
    postProcessing: 'medium',
  },
  high: {
    preset: 'high',
    renderScale: 1.0,
    shadowQuality: 'high',
    textureQuality: 'high',
    vegetationDensity: 'high',
    drawDistance: 'high',
    antiAliasing: 'msaa_2x',
    waterQuality: 'high',
    particleQuality: 'high',
    characterDetail: 'high',
    outlineQuality: 'medium',
    watercolorEffects: 'high',
    ambientOcclusion: 'medium',
    postProcessing: 'high',
  },
  ultra: {
    preset: 'ultra',
    renderScale: 1.15,
    shadowQuality: 'ultra',
    textureQuality: 'ultra',
    vegetationDensity: 'ultra',
    drawDistance: 'ultra',
    antiAliasing: 'msaa_4x',
    waterQuality: 'ultra',
    particleQuality: 'ultra',
    characterDetail: 'ultra',
    outlineQuality: 'high',
    watercolorEffects: 'high',
    ambientOcclusion: 'high',
    postProcessing: 'high',
  },
};

export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = {
  ...GRAPHICS_PRESETS.high,
};

const GFX_SETTINGS_STORAGE_KEY = 'ardenna_gfx_settings_v2';
const LEGACY_GFX_QUALITY_KEY = 'ardenna_gfx_quality_v1';

export function getGraphicsSettingsForPreset(quality: GraphicsQuality): GraphicsSettings {
  return { ...GRAPHICS_PRESETS[quality] };
}

function pickEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val)
    ? (val as T)
    : fallback;
}

const OFF_TO_ULTRA: readonly OffToUltra[] = ['off', 'low', 'medium', 'high', 'ultra'];
const LOW_TO_ULTRA: readonly LowToUltra[] = ['low', 'medium', 'high', 'ultra'];
const OFF_TO_HIGH: readonly OffToHigh[] = ['off', 'low', 'medium', 'high'];
const AA_MODES: readonly AntiAliasingMode[] = ['off', 'fxaa', 'msaa_2x', 'msaa_4x'];
const PRESET_VALUES: readonly GraphicsPreset[] = ['low', 'medium', 'high', 'ultra', 'custom'];

export function clampGraphicsSettings(
  raw: Partial<GraphicsSettings> | null | undefined,
): GraphicsSettings {
  const s = raw ?? {};
  const preset = pickEnum(s.preset, PRESET_VALUES, 'high');
  const base = preset === 'custom' ? GRAPHICS_PRESETS.high : GRAPHICS_PRESETS[preset];
  const rawScale = typeof s.renderScale === 'number' && Number.isFinite(s.renderScale)
    ? s.renderScale
    : base.renderScale;

  return {
    preset,
    renderScale: Math.round(Math.max(0.5, Math.min(1.25, rawScale)) * 100) / 100,
    shadowQuality: pickEnum(s.shadowQuality, OFF_TO_ULTRA, base.shadowQuality),
    textureQuality: pickEnum(s.textureQuality, LOW_TO_ULTRA, base.textureQuality),
    vegetationDensity: pickEnum(s.vegetationDensity, LOW_TO_ULTRA, base.vegetationDensity),
    drawDistance: pickEnum(s.drawDistance, LOW_TO_ULTRA, base.drawDistance),
    antiAliasing: pickEnum(s.antiAliasing, AA_MODES, base.antiAliasing),
    waterQuality: pickEnum(s.waterQuality, LOW_TO_ULTRA, base.waterQuality),
    particleQuality: pickEnum(s.particleQuality, LOW_TO_ULTRA, base.particleQuality),
    characterDetail: pickEnum(s.characterDetail, LOW_TO_ULTRA, base.characterDetail),
    outlineQuality: pickEnum(s.outlineQuality, OFF_TO_HIGH, base.outlineQuality),
    watercolorEffects: pickEnum(s.watercolorEffects, OFF_TO_HIGH, base.watercolorEffects),
    ambientOcclusion: pickEnum(s.ambientOcclusion, OFF_TO_HIGH, base.ambientOcclusion),
    postProcessing: pickEnum(s.postProcessing, OFF_TO_HIGH, base.postProcessing),
  };
}

export function loadGraphicsSettings(): GraphicsSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_GRAPHICS_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(GFX_SETTINGS_STORAGE_KEY);
    if (raw) {
      return clampGraphicsSettings(JSON.parse(raw) as Partial<GraphicsSettings>);
    }
    const legacy = window.localStorage.getItem(LEGACY_GFX_QUALITY_KEY);
    if (legacy === 'low' || legacy === 'medium' || legacy === 'high' || legacy === 'ultra') {
      return getGraphicsSettingsForPreset(legacy);
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_GRAPHICS_SETTINGS };
}

export function saveGraphicsSettings(settings: GraphicsSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const clean = clampGraphicsSettings(settings);
    window.localStorage.setItem(GFX_SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    if (clean.preset !== 'custom') {
      window.localStorage.setItem(LEGACY_GFX_QUALITY_KEY, clean.preset);
    }
  } catch {
    // ignore storage errors
  }
}

export function areGraphicsSettingsEqual(a: GraphicsSettings, b: GraphicsSettings): boolean {
  return (
    a.preset === b.preset &&
    Math.abs(a.renderScale - b.renderScale) < 0.001 &&
    a.shadowQuality === b.shadowQuality &&
    a.textureQuality === b.textureQuality &&
    a.vegetationDensity === b.vegetationDensity &&
    a.drawDistance === b.drawDistance &&
    a.antiAliasing === b.antiAliasing &&
    a.waterQuality === b.waterQuality &&
    a.particleQuality === b.particleQuality &&
    a.characterDetail === b.characterDetail &&
    a.outlineQuality === b.outlineQuality &&
    a.watercolorEffects === b.watercolorEffects &&
    a.ambientOcclusion === b.ambientOcclusion &&
    a.postProcessing === b.postProcessing
  );
}

export function deriveBaseQualityTier(settings: GraphicsSettings): GraphicsQuality {
  if (settings.preset !== 'custom') return settings.preset;
  // Estimate closest structural tier for custom configurations
  const scoreMap: Record<LowToUltra, number> = { low: 0, medium: 1, high: 2, ultra: 3 };
  const avg =
    (scoreMap[settings.textureQuality] +
      scoreMap[settings.vegetationDensity] +
      scoreMap[settings.drawDistance] +
      scoreMap[settings.characterDetail]) /
    4;
  if (avg < 0.6) return 'low';
  if (avg < 1.5) return 'medium';
  if (avg < 2.55) return 'high';
  return 'ultra';
}

export interface ResolvedGraphicsParams {
  effectiveRenderScale: number;
  pixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  textureTerrainSize: number;
  textureDetailSize: number;
  anisotropy: number;
  vegetationScale: number;
  drawDistanceScale: number;
  cameraFar: number;
  msaaSamples: number;
  fxaaEnabled: boolean;
  waterReflectionsEnabled: boolean;
  waterWaveDetail: number;
  particleScale: number;
  /** Full 60Hz character animation/IK/facial distance in meters. */
  characterFullDetailDistM: number;
  /** 30Hz mid-LOD character update distance in meters (beyond this -> 15Hz far LOD). */
  characterMidDetailDistM: number;
  /** Max distance at which facial micro-details (eyelids/brows/pupils) stay visible. */
  characterMicroFaceDistM: number;
  /** 0 = off, 1 = fast 4-tap cross, 2 = 8-tap Sobel + crease, 3 = full variable-weight ink. */
  outlineLevel: 0 | 1 | 2 | 3;
  /** 0 = off, 1 = paper grain, 2 = paper + pigment, 3 = paper + pigment + hatching + frame. */
  watercolorLevel: 0 | 1 | 2 | 3;
  /** 0 = off, 1 = 4-tap subtle AO, 2 = 6-tap medium AO, 3 = 8-tap rich watercolor AO. */
  aoLevel: 0 | 1 | 2 | 3;
  /** 0 = bypass post target, 1 = lite tone+lighting, 2 = medium, 3 = full painterly post. */
  postLevel: 0 | 1 | 2 | 3;
}

/**
 * Resolves the 13 user graphics settings into exact renderer, texture, shader,
 * culling, and LOD parameters. When `isSoftwareGl` is true (headless SwiftShader),
 * keeps scene structure identical while capping expensive software-raster bottlenecks
 * (shadows, MSAA, oversized pixel ratio) so headless verification stays responsive.
 */
export function resolveGraphicsParams(
  settings: GraphicsSettings,
  isSoftwareGl: boolean,
  devicePixelRatio = 1,
): ResolvedGraphicsParams {
  const s = clampGraphicsSettings(settings);
  const dpr = Math.max(1, Math.min(2, devicePixelRatio));

  const shadowMapByTier: Record<OffToUltra, number> = {
    off: 0,
    low: 512,
    medium: 1024,
    high: 2048,
    ultra: 4096,
  };
  const shadowsEnabled = !isSoftwareGl && s.shadowQuality !== 'off';
  const shadowMapSize = shadowsEnabled ? shadowMapByTier[s.shadowQuality] : 512;

  const terrainResByTier: Record<LowToUltra, number> = {
    low: 256,
    medium: 512,
    high: 1024,
    ultra: 1024,
  };
  const detailResByTier: Record<LowToUltra, number> = {
    low: 128,
    medium: 256,
    high: 512,
    ultra: 512,
  };
  const anisoByTier: Record<LowToUltra, number> = {
    low: 1,
    medium: 4,
    high: 8,
    ultra: 16,
  };

  const vegByTier: Record<LowToUltra, number> = {
    low: 0.45,
    medium: 0.72,
    high: 1.0,
    ultra: 1.25,
  };
  const drawByTier: Record<LowToUltra, number> = {
    low: 0.65,
    medium: 0.85,
    high: 1.0,
    ultra: 1.3,
  };
  const particleByTier: Record<LowToUltra, number> = {
    low: 0.4,
    medium: 0.72,
    high: 1.0,
    ultra: 1.35,
  };

  const charFullByTier: Record<LowToUltra, number> = {
    low: 22,
    medium: 34,
    high: 48,
    ultra: 72,
  };
  const charMidByTier: Record<LowToUltra, number> = {
    low: 52,
    medium: 78,
    high: 105,
    ultra: 150,
  };
  const charFaceByTier: Record<LowToUltra, number> = {
    low: 18,
    medium: 30,
    high: 46,
    ultra: 80,
  };

  const levelMap: Record<OffToHigh, 0 | 1 | 2 | 3> = {
    off: 0,
    low: 1,
    medium: 2,
    high: 3,
  };

  const msaaSamples = isSoftwareGl
    ? 0
    : s.antiAliasing === 'msaa_4x'
      ? 4
      : s.antiAliasing === 'msaa_2x'
        ? 2
        : 0;
  const fxaaEnabled = s.antiAliasing === 'fxaa';

  const effectiveRenderScale = isSoftwareGl ? Math.min(1.0, s.renderScale) : s.renderScale;
  const pixelRatio = isSoftwareGl
    ? Math.max(0.5, Math.min(1.0, effectiveRenderScale))
    : Math.max(0.5, Math.min(2.0, dpr * effectiveRenderScale));

  const drawDistanceScale = drawByTier[s.drawDistance];
  const cameraFar = Math.round(620 + 260 * drawDistanceScale);

  const postLevel = levelMap[s.postProcessing];
  const outlineLevel = postLevel === 0 ? 0 : levelMap[s.outlineQuality];
  const watercolorLevel = postLevel === 0 ? 0 : levelMap[s.watercolorEffects];
  const aoLevel = postLevel === 0 ? 0 : levelMap[s.ambientOcclusion];

  return {
    effectiveRenderScale,
    pixelRatio,
    shadowsEnabled,
    shadowMapSize,
    textureTerrainSize: isSoftwareGl
      ? Math.min(512, terrainResByTier[s.textureQuality])
      : terrainResByTier[s.textureQuality],
    textureDetailSize: isSoftwareGl
      ? Math.min(256, detailResByTier[s.textureQuality])
      : detailResByTier[s.textureQuality],
    anisotropy: isSoftwareGl ? 1 : anisoByTier[s.textureQuality],
    vegetationScale: vegByTier[s.vegetationDensity],
    drawDistanceScale,
    cameraFar,
    msaaSamples,
    fxaaEnabled,
    waterReflectionsEnabled: s.waterQuality !== 'low',
    waterWaveDetail:
      s.waterQuality === 'ultra' ? 3 : s.waterQuality === 'high' ? 2 : s.waterQuality === 'medium' ? 1 : 0,
    particleScale: particleByTier[s.particleQuality],
    characterFullDetailDistM: charFullByTier[s.characterDetail],
    characterMidDetailDistM: charMidByTier[s.characterDetail],
    characterMicroFaceDistM: charFaceByTier[s.characterDetail],
    outlineLevel,
    watercolorLevel,
    aoLevel,
    postLevel,
  };
}

// ============================================================================
// HONEST HARDWARE VS. SOFTWARE RENDERER IDENTIFICATION
// ============================================================================

export type RendererType = 'hardware-gpu' | 'software-swiftshader' | 'unknown';

export interface RendererHardwareInfo {
  rendererType: RendererType;
  isSoftwareGl: boolean;
  rendererString: string;
  vendorString: string;
  /** Human-readable truthful renderer label (never masks SwiftShader as a hardware GPU). */
  displayLabel: string;
}

const SOFTWARE_RENDERER_REGEX =
  /SwiftShader|llvmpipe|softpipe|Software|Mesa OffScreen|Microsoft Basic Render|Apple Software/i;

export function classifyRendererString(
  rendererString: string,
  vendorString = '',
): RendererHardwareInfo {
  const cleanRenderer = rendererString.trim() || 'Unknown WebGL Renderer';
  const cleanVendor = vendorString.trim() || 'Unknown Vendor';

  if (!rendererString.trim()) {
    return {
      rendererType: 'unknown',
      isSoftwareGl: false,
      rendererString: cleanRenderer,
      vendorString: cleanVendor,
      displayLabel: 'Unknown WebGL Renderer',
    };
  }

  const isSoft = SOFTWARE_RENDERER_REGEX.test(cleanRenderer);
  if (isSoft) {
    return {
      rendererType: 'software-swiftshader',
      isSoftwareGl: true,
      rendererString: cleanRenderer,
      vendorString: cleanVendor,
      displayLabel: `Software CPU WebGL (${cleanRenderer})`,
    };
  }

  return {
    rendererType: 'hardware-gpu',
    isSoftwareGl: false,
    rendererString: cleanRenderer,
    vendorString: cleanVendor,
    displayLabel: `Hardware GPU (${cleanRenderer})`,
  };
}

/**
 * Queries the active WebGL2/WebGL context for its truthful renderer & vendor strings.
 * Frees any temporary probe context immediately so zero WebGL contexts leak.
 */
export function detectRendererInfo(
  gl?: WebGLRenderingContext | WebGL2RenderingContext | null,
): RendererHardwareInfo {
  try {
    let ctx: WebGLRenderingContext | WebGL2RenderingContext | null = gl ?? null;
    let ownedProbe = false;
    if (!ctx && typeof document !== 'undefined') {
      const probe = document.createElement('canvas');
      ctx = (probe.getContext('webgl2') || probe.getContext('webgl')) as
        | WebGLRenderingContext
        | WebGL2RenderingContext
        | null;
      ownedProbe = true;
    }
    if (!ctx) {
      return classifyRendererString('', '');
    }
    const dbg = ctx.getExtension('WEBGL_debug_renderer_info');
    const rawRenderer = dbg
      ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
      : ctx.getParameter(ctx.RENDERER);
    const rawVendor = dbg
      ? ctx.getParameter(dbg.UNMASKED_VENDOR_WEBGL)
      : ctx.getParameter(ctx.VENDOR);

    if (ownedProbe) {
      ctx.getExtension('WEBGL_lose_context')?.loseContext();
    }

    return classifyRendererString(
      typeof rawRenderer === 'string' ? rawRenderer : '',
      typeof rawVendor === 'string' ? rawVendor : '',
    );
  } catch {
    return classifyRendererString('', '');
  }
}
