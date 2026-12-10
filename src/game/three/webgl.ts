import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { MissionConfig } from '../types';

export const BATTLE_SCALE = 0.08;
export const FLOOR2_Y = 3.2;

export interface CraterFieldItem {
  x: number;
  y: number;
  radius: number;
}

/**
 * Maps 2D tactical map coordinates (0..width, 0..height) into centered 3D world XZ coordinates.
 * +X = East, +Z = South (matches 2D +Y), so facing=0 (+X) and facing=PI/2 (+Z) align intuitively.
 */
export function worldToThree(
  x: number,
  y: number,
  mapWidth: number,
  mapHeight: number,
): { x: number; z: number } {
  return {
    x: (x - mapWidth / 2) * BATTLE_SCALE,
    z: (y - mapHeight / 2) * BATTLE_SCALE,
  };
}

/**
 * Inverse mapping from 3D world XZ coordinates back to 2D tactical map coordinates.
 */
export function threeToWorld(
  wx: number,
  wz: number,
  mapWidth: number,
  mapHeight: number,
): { x: number; y: number } {
  return {
    x: wx / BATTLE_SCALE + mapWidth / 2,
    y: wz / BATTLE_SCALE + mapHeight / 2,
  };
}

/**
 * Converts 2D tactical facing angle (0 = +X East, +PI/2 = +Y South) into Three.js Y rotation
 * for models authored with their front pointing along local +X.
 */
export function facingToRotationY(facing: number): number {
  return -facing;
}

/**
 * Projects camera-relative WASD inputs into normalized 2D tactical movement direction (dx, dy).
 * Uses the camera's XZ forward direction so W always walks forward into the screen and D walks right.
 */
export function projectCameraMoveInput(
  forwardInput: number,
  rightInput: number,
  camForwardX: number,
  camForwardZ: number,
): { dx: number; dy: number } {
  const fLen = Math.hypot(camForwardX, camForwardZ);
  const fx = fLen > 0.0001 ? camForwardX / fLen : 1;
  const fz = fLen > 0.0001 ? camForwardZ / fLen : 0;
  // Right vector = cross(forward, up(0,1,0)) = (-fz, fx)
  const rx = -fz;
  const rz = fx;

  const dx = fx * forwardInput + rx * rightInput;
  const dy = fz * forwardInput + rz * rightInput;
  const len = Math.hypot(dx, dy);
  if (len < 0.0001) return { dx: 0, dy: 0 };
  return { dx: dx / len, dy: dy / len };
}

/**
 * Computes smooth dynamic geomorphing crater displacement (bowl depression + raised scorched rim)
 * at 3D world coordinate (wx, wz) from all active battle craters.
 */
export function craterDisplacementAt(
  wx: number,
  wz: number,
  mapWidth: number,
  mapHeight: number,
  craters?: readonly CraterFieldItem[],
  maxDepthScale = 1,
): number {
  if (!craters || craters.length === 0) return 0;
  let disp = 0;
  for (let i = 0; i < craters.length; i++) {
    const c = craters[i];
    const cx = (c.x - mapWidth / 2) * BATTLE_SCALE;
    const cz = (c.y - mapHeight / 2) * BATTLE_SCALE;
    const dx = wx - cx;
    const dz = wz - cz;
    const r = Math.max(2.1, c.radius * BATTLE_SCALE * 1.15);
    const outer = r * 1.65;
    const distSq = dx * dx + dz * dz;
    if (distSq >= outer * outer) continue;
    const dist = Math.sqrt(distSq);
    if (dist < r) {
      // Smooth recessed crater bowl (-0.84m at center, smoothly rising to +0.24m lip at r)
      const t = dist / r;
      const bowl = -0.84 * Math.pow(Math.cos(t * Math.PI * 0.5), 1.45);
      const lip = 0.24 * Math.pow(t, 2.4);
      disp += (bowl + lip) * maxDepthScale;
    } else {
      // Raised blast earth rim tapering smoothly back to 0 at 1.65r
      const u = (dist - r) / (outer - r);
      const rim = 0.24 * Math.pow(Math.cos(u * Math.PI * 0.5), 1.8);
      disp += rim * maxDepthScale;
    }
  }
  return disp;
}

/**
 * Returns scorch/charred earth factor in [0, 1] for geomorphing terrain vertex coloration around craters.
 */
export function craterScorchAt(
  wx: number,
  wz: number,
  mapWidth: number,
  mapHeight: number,
  craters?: readonly CraterFieldItem[],
): number {
  if (!craters || craters.length === 0) return 0;
  let scorch = 0;
  for (let i = 0; i < craters.length; i++) {
    const c = craters[i];
    const cx = (c.x - mapWidth / 2) * BATTLE_SCALE;
    const cz = (c.y - mapHeight / 2) * BATTLE_SCALE;
    const dx = wx - cx;
    const dz = wz - cz;
    const r = Math.max(2.1, c.radius * BATTLE_SCALE * 1.35);
    const distSq = dx * dx + dz * dz;
    if (distSq >= r * r) continue;
    const dist = Math.sqrt(distSq);
    const s = 1 - dist / r;
    if (s > scorch) scorch = s;
  }
  return Math.min(1, scorch * 1.18);
}

/**
 * Evaluates procedural sculpted geomorphological elevation at world (wx, wz).
 * - Land maps feature subtle playable-zone rolling hills, ridges, and dynamic blast craters
 *   (while keeping the central thoroughfare z=0 smooth and exact 0 at origin).
 * - Naval battleship and sky airship decks remain engineered flat deck surfaces (y = 0)
 *   with shallow blast denting on explosions.
 */
export function groundHeightAt(
  wx: number,
  wz: number,
  mapWidth: number,
  mapHeight: number,
  theme: MissionConfig['theme'],
  craters?: readonly CraterFieldItem[],
): number {
  if (theme === 'naval_dreadnought' || theme === 'sky_airship') {
    const dent = craterDisplacementAt(wx, wz, mapWidth, mapHeight, craters, 0.22);
    return Math.min(0.08, Math.max(-0.22, dent));
  }

  const halfW = (mapWidth * BATTLE_SCALE) / 2;
  const halfH = (mapHeight * BATTLE_SCALE) / 2;

  // Playable-zone rolling geomorphological relief (vanishes cleanly along central axis z=0 & origin (0,0))
  const isUrban =
    theme === 'brul_city' ||
    theme === 'osthaven_urban' ||
    theme === 'eisengrad_capital';
  const reliefAmp = isUrban
    ? 0.22
    : theme === 'alpine_snow' || theme === 'iron_bastion'
      ? 1.12
      : theme === 'aether_ruins' || theme === 'valley_bridge'
        ? 0.84
        : 0.62;

  // Smooth fade-out near central avenue (|wz| < 3.6) so boulevards & roads stay clean and readable
  const roadQuiet = Math.min(1, Math.max(0, (Math.abs(wz) - 2.6) / 6.5));
  const playableRelief =
    roadQuiet *
    reliefAmp *
    (Math.sin(wx * 0.052) * Math.sin(wz * 0.074) * 0.68 +
      Math.sin(wx * 0.105 + 0.6) * Math.sin(wz * 0.118) * 0.32);

  // Dynamic explosion crater geomorphing (bowl depression + raised earth rim)
  const craterDisp = craterDisplacementAt(wx, wz, mapWidth, mapHeight, craters, 1);

  const marginX = Math.max(0, Math.abs(wx) - (halfW + 3.5));
  const marginZ = Math.max(0, Math.abs(wz) - (halfH + 3.5));
  const dist = Math.hypot(marginX, marginZ);
  if (dist <= 0.001) {
    return playableRelief + craterDisp;
  }

  const blend = Math.min(1, dist / 24);
  const smooth = blend * blend * (3 - 2 * blend);
  const ridge1 = Math.sin(wx * 0.072 + wz * 0.052) * 0.5 + 0.5;
  const ridge2 = Math.cos(wx * 0.042 - wz * 0.088) * 0.5 + 0.5;
  const ridge3 = Math.sin(wx * 0.14 + wz * 0.12) * 0.5 + 0.5;

  const maxH =
    theme === 'alpine_snow'
      ? 33
      : theme === 'iron_bastion'
        ? 28
        : theme === 'aether_ruins'
          ? 24
          : theme === 'valley_bridge'
            ? 22
            : theme === 'verden_night'
              ? 19
              : theme === 'foundry_dusk'
                ? 14
                : theme === 'harbor_coast'
                  ? 9
                  : theme === 'brul_city' || theme === 'osthaven_urban' || theme === 'eisengrad_capital'
                    ? 8.5
                    : 15;

  if (theme === 'harbor_coast' && wz > halfH + 3.5) {
    // Southern waterfront slopes cleanly down into the ocean harbor
    const waterBlend = Math.min(1, marginZ / 16);
    return playableRelief + craterDisp - waterBlend * 3.8;
  }

  const isMountainBiome =
    theme === 'alpine_snow' ||
    theme === 'iron_bastion' ||
    theme === 'aether_ruins' ||
    theme === 'valley_bridge';
  const sharpPeak = isMountainBiome ? Math.pow(ridge1, 1.4) : ridge1;

  const hillH =
    smooth *
    (2.6 + sharpPeak * maxH * 0.56 + ridge2 * maxH * 0.34 + ridge3 * maxH * 0.2);

  return playableRelief * (1 - smooth * 0.65) + craterDisp + hillH;
}

/**
 * Software WebGL detector (SwiftShader / llvmpipe / Mesa / Apple Software).
 * Used to keep rendering fluid in headless or VM browsers without altering scene geometry.
 */
export function detectSoftwareGl(gl?: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    let ctx: WebGLRenderingContext | WebGL2RenderingContext | null = gl ?? null;
    if (!ctx && typeof document !== 'undefined') {
      const probe = document.createElement('canvas');
      ctx = (probe.getContext('webgl2') || probe.getContext('webgl')) as
        | WebGLRenderingContext
        | WebGL2RenderingContext
        | null;
    }
    if (!ctx) return false;
    const dbg = ctx.getExtension('WEBGL_debug_renderer_info');
    const raw = dbg ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER);
    const str = typeof raw === 'string' ? raw : '';
    return /SwiftShader|llvmpipe|Software|Mesa|Microsoft Basic/i.test(str);
  } catch {
    return false;
  }
}

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GraphicsQualityConfig {
  quality: GraphicsQuality;
  pixelRatioMax: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  particleMultiplier: number;
  ambientDetailScale: number;
  antialias: boolean;
}

const GFX_QUALITY_STORAGE_KEY = 'ardenna_gfx_quality_v1';

export function loadGraphicsQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'high';
  try {
    const raw = window.localStorage.getItem(GFX_QUALITY_STORAGE_KEY);
    if (raw === 'low' || raw === 'medium' || raw === 'high') return raw;
  } catch {
    // ignore storage errors
  }
  return 'high';
}

export function saveGraphicsQuality(quality: GraphicsQuality): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GFX_QUALITY_STORAGE_KEY, quality);
  } catch {
    // ignore storage errors
  }
}

export function getGraphicsQualityConfig(
  quality: GraphicsQuality,
  isSoftwareGl: boolean,
): GraphicsQualityConfig {
  if (isSoftwareGl) {
    return {
      quality,
      pixelRatioMax: 1,
      shadowsEnabled: false,
      shadowMapSize: 512,
      particleMultiplier: quality === 'low' ? 0.45 : quality === 'medium' ? 0.72 : 1,
      ambientDetailScale: quality === 'low' ? 0.5 : quality === 'medium' ? 0.8 : 1,
      antialias: false,
    };
  }
  if (quality === 'low') {
    return {
      quality,
      pixelRatioMax: 1,
      shadowsEnabled: false,
      shadowMapSize: 512,
      particleMultiplier: 0.4,
      ambientDetailScale: 0.55,
      antialias: false,
    };
  }
  if (quality === 'medium') {
    return {
      quality,
      pixelRatioMax: 1.5,
      shadowsEnabled: true,
      shadowMapSize: 1024,
      particleMultiplier: 0.75,
      ambientDetailScale: 0.85,
      antialias: true,
    };
  }
  return {
    quality: 'high',
    pixelRatioMax: 2,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    particleMultiplier: 1,
    ambientDetailScale: 1,
    antialias: true,
  };
}

/**
 * Builds a WebGLRenderer sized to `container` with ACESFilmic tone mapping and sRGB output.
 * Respects both `isSoftwareGl` and user-selected `GraphicsQuality` tier.
 */
export function createStudioRenderer(
  container: HTMLElement,
  isSoftwareGl: boolean,
  quality: GraphicsQuality = loadGraphicsQuality(),
): THREE.WebGLRenderer {
  const cfg = getGraphicsQualityConfig(quality, isSoftwareGl);
  const renderer = new THREE.WebGLRenderer({
    antialias: cfg.antialias,
    powerPreference: 'high-performance',
    alpha: false,
  });

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.pixelRatioMax));
  renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
  renderer.shadowMap.enabled = cfg.shadowsEnabled;
  if (cfg.shadowsEnabled) {
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  return renderer;
}

/**
 * Applies a live graphics quality change to an existing renderer & shadow-casting key light
 * without tearing down the WebGL context.
 */
export function applyGraphicsQualityToRenderer(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  quality: GraphicsQuality,
  keyLight?: THREE.DirectionalLight | null,
): GraphicsQualityConfig {
  const cfg = getGraphicsQualityConfig(quality, isSoftwareGl);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.pixelRatioMax));
  renderer.shadowMap.enabled = cfg.shadowsEnabled;
  if (keyLight) {
    keyLight.castShadow = cfg.shadowsEnabled;
    if (cfg.shadowsEnabled && keyLight.shadow.mapSize.width !== cfg.shadowMapSize) {
      keyLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
      if (keyLight.shadow.map) {
        keyLight.shadow.map.dispose();
        keyLight.shadow.map = null;
      }
    }
  }
  renderer.shadowMap.needsUpdate = true;
  return cfg;
}

/**
 * Creates a neutral indoor/studio RoomEnvironment PMREM for crisp metallic tank & brass reflections
 * without external HDR downloads.
 */
export function createRoomEnv(renderer: THREE.WebGLRenderer): {
  envMap: THREE.Texture;
  dispose: () => void;
} {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const rt = pmrem.fromScene(room, 0.04);
  room.dispose();
  return {
    envMap: rt.texture,
    dispose: () => {
      rt.dispose();
      pmrem.dispose();
    },
  };
}

/**
 * Software-safe frame pacer: on GPU uses requestAnimationFrame directly;
 * on SwiftShader polls WebGL2 fenceSync and pauses 80ms so pointer & UI events never stall.
 */
export function createAfterDraw(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): {
  afterDraw: (fn: () => void) => void;
  stop: () => void;
} {
  let rafId = 0;
  let timerId = 0;
  let stopped = false;

  const afterDraw = (fn: () => void) => {
    if (stopped) return;
    if (isSoftwareGl) {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (stopped) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
            if (status === gl.UNSIGNALED) {
              timerId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              timerId = window.setTimeout(() => {
                if (!stopped) fn();
              }, 80);
            }
          };
          timerId = window.setTimeout(poll, 5);
          return;
        }
        gl.finish();
      } catch {
        // ignore lost context
      }
      timerId = window.setTimeout(() => {
        if (!stopped) fn();
      }, 95);
    } else {
      rafId = window.requestAnimationFrame(() => {
        if (!stopped) fn();
      });
    }
  };

  const stop = () => {
    stopped = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    if (timerId) window.clearTimeout(timerId);
  };

  return { afterDraw, stop };
}

/**
 * Coalesces rapid on-demand render requests (e.g., from OrbitControls / resize / state updates)
 * and paces frames safely on software WebGL so pointer events stay responsive.
 */
export function createOnDemandRenderer(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  renderFn: () => void,
): {
  requestRender: () => void;
  dispose: () => void;
} {
  let scheduled = false;
  let dirty = false;
  let disposed = false;
  let rafId = 0;
  let timerId = 0;

  const flush = () => {
    scheduled = false;
    if (disposed) return;
    dirty = false;
    renderFn();
    if (isSoftwareGl) {
      try {
        renderer.getContext().finish();
      } catch {
        // ignore lost context
      }
      if (dirty && !disposed) {
        scheduled = true;
        timerId = window.setTimeout(flush, 16);
      }
    } else if (dirty && !disposed) {
      scheduled = true;
      rafId = window.requestAnimationFrame(flush);
    }
  };

  const requestRender = () => {
    if (disposed) return;
    dirty = true;
    if (scheduled) return;
    scheduled = true;
    if (isSoftwareGl) {
      timerId = window.setTimeout(flush, 16);
    } else {
      rafId = window.requestAnimationFrame(flush);
    }
  };

  const dispose = () => {
    disposed = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    if (timerId) window.clearTimeout(timerId);
  };

  return { requestRender, dispose };
}

/**
 * Recursively disposes geometries, materials, and CanvasTextures in a Three.js subtree.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        disposeMaterial(m);
      }
    } else if (mat) {
      disposeMaterial(mat);
    }
  });
}

function disposeMaterial(mat: THREE.Material): void {
  const std = mat as THREE.MeshStandardMaterial;
  if (std.map && std.map.userData?.ownedByMaterial) {
    std.map.dispose();
  }
  if (std.bumpMap && std.bumpMap.userData?.ownedByMaterial) {
    std.bumpMap.dispose();
  }
  if (std.normalMap && std.normalMap.userData?.ownedByMaterial) {
    std.normalMap.dispose();
  }
  if (std.roughnessMap && std.roughnessMap.userData?.ownedByMaterial) {
    std.roughnessMap.dispose();
  }
  mat.dispose();
}
