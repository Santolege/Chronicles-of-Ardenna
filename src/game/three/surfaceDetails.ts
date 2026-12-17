import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BattleState, WeatherId } from '../types';
import { BATTLE_SCALE, worldToThree, type GraphicsQuality } from './webgl';
import type { TimeOfDayLightingProfile } from './watercolorRender';

/**
 * STAGE 5.8 — WORLD SURFACE DETAILS, CURBS, CRACKS, WHEEL TRACKS, GRIME,
 * SMOOTH MATERIAL TRANSITIONS & REFLECTIVE PUDDLES
 *
 * Adds rich environmental storytelling across roads, sidewalks, plazas, alleys,
 * countryside trails, snow passes, and docks using batched decals and a custom
 * GLSL reflective puddle shader (sky/horizon reflection + warm night lantern
 * reflections + expanding concentric rain ripples).
 *
 * Zero gameplay/collision interference, 100% deterministic (seeded LCG),
 * and independently toggleable via RenderEffectsSettings.
 */

export interface SurfaceDetailPlan {
  puddles: Array<{ x: number; y: number; z: number; rx: number; rz: number; rotY: number; lanternBoost: number }>;
  cracks: Array<{ x: number; y: number; z: number; scale: number; rotY: number }>;
  tracks: Array<{ x: number; y: number; z: number; len: number; width: number; rotY: number }>;
  grime: Array<{ x: number; y: number; z: number; rx: number; rz: number; rotY: number; tint: number }>;
  transitions: Array<{ x: number; y: number; z: number; len: number; width: number; rotY: number }>;
  curbStones: Array<{ x: number; y: number; z: number; len: number; rotY: number }>;
}

export interface WorldSurfaceDetailsHandle {
  root: THREE.Group;
  detailsGroup: THREE.Group;
  puddlesGroup: THREE.Group;
  plan: SurfaceDetailPlan;
  update: (
    elapsed: number,
    profile: TimeOfDayLightingProfile,
    weatherId: WeatherId,
    detailsVisible: boolean,
    puddlesVisible: boolean,
  ) => void;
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

/**
 * Pure deterministic surface-detail placement planner (tested directly in Node unit tests).
 */
export function computeSurfaceDetailPlan(
  battle: BattleState,
  sampleGroundY: (wx: number, wz: number) => number,
  quality: GraphicsQuality = 'high',
  lanternPositions: ReadonlyArray<{ x: number; z: number }> = [],
): SurfaceDetailPlan {
  const plan: SurfaceDetailPlan = {
    puddles: [],
    cracks: [],
    tracks: [],
    grime: [],
    transitions: [],
    curbStones: [],
  };

  const rand = makeRng(hashString(`${battle.missionId}:${battle.theme}:s58`));
  const isVessel = battle.theme === 'naval_dreadnought' || battle.theme === 'sky_airship';
  const isSnow = battle.theme === 'alpine_snow' || battle.weather?.id === 'snow';
  const isWetBiome =
    battle.weather?.id === 'rain' ||
    battle.theme === 'verden_night' ||
    battle.theme === 'harbor_coast' ||
    battle.theme === 'osthaven_urban';
  const density = quality === 'low' ? 0.45 : quality === 'medium' ? 0.78 : quality === 'ultra' ? 1.15 : 1.0;

  const isInsideSolidObstacle = (px: number, py: number, pad = 12): boolean => {
    for (let i = 0; i < battle.obstacles.length; i++) {
      const o = battle.obstacles[i];
      if (o.kind === 'bridge' || o.kind === 'grass' || o.kind === 'ramp') continue;
      if (px >= o.x - pad && px <= o.x + o.w + pad && py >= o.y - pad && py <= o.y + o.h + pad) {
        return true;
      }
    }
    return false;
  };

  const nearestLanternBoost = (wx: number, wz: number): number => {
    let best = 0;
    for (let i = 0; i < lanternPositions.length; i++) {
      const lp = lanternPositions[i];
      const d = Math.hypot(wx - lp.x, wz - lp.z);
      if (d < 14) {
        const b = Math.max(0, 1 - d / 14);
        if (b > best) best = b;
      }
    }
    return best;
  };

  // 1. Road-based curbs, material transition aprons, tire/tank tracks, cracks & gutter puddles
  const roads = battle.roads ?? [];
  for (let rIdx = 0; rIdx < roads.length; rIdx++) {
    const road = roads[rIdx];
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1];
      const b = road.points[i];
      const p0 = worldToThree(a.x, a.y, battle.width, battle.height);
      const p1 = worldToThree(b.x, b.y, battle.width, battle.height);
      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 2.2) continue;

      const rotY = Math.atan2(dx, dz);
      const dirX = dx / segLen;
      const dirZ = dz / segLen;
      const rightX = dirZ;
      const rightZ = -dirX;
      const widthM = Math.max(2.0, road.width * BATTLE_SCALE);

      // Soft feathered edge transition strips along both sides of roads (eliminates hard grass/cobble edge!)
      if (!isVessel && road.kind !== 'rail_line') {
        const midX = (p0.x + p1.x) * 0.5;
        const midZ = (p0.z + p1.z) * 0.5;
        const midY = sampleGroundY(midX, midZ);
        for (const side of [-1, 1]) {
          const offset = widthM * 0.5 + 0.52;
          plan.transitions.push({
            x: midX + rightX * side * offset,
            y: midY + 0.036,
            z: midZ + rightZ * side * offset,
            len: segLen + 0.6,
            width: 1.55,
            rotY,
          });
        }
      }

      // Segmented weathered granite curbstones strictly along paved urban boulevards & streets (flush at sidewalk lip)
      const isUrbanStoneMap =
        battle.theme === 'brul_city' ||
        battle.theme === 'osthaven_urban' ||
        battle.theme === 'eisengrad_capital' ||
        battle.theme === 'verden_night';
      if (!isVessel && isUrbanStoneMap && (road.kind === 'boulevard' || road.kind === 'street')) {
        const curbStep = Math.max(5.5, 7.2 / density);
        const curbCount = Math.min(26, Math.floor(segLen / curbStep));
        const curbOff = widthM * 0.5 - 0.14;
        for (let c = 0; c < curbCount; c++) {
          const t = (c + 0.5) / Math.max(1, curbCount);
          const cx = p0.x + dx * t;
          const cz = p0.z + dz * t;
          const cy = sampleGroundY(cx, cz);
          for (const side of [-1, 1]) {
            if (rand() < 0.16) continue; // natural wear breaks & driveways
            plan.curbStones.push({
              x: cx + rightX * side * curbOff,
              y: cy + 0.068,
              z: cz + rightZ * side * curbOff,
              len: Math.min(2.8, curbStep * 0.72),
              rotY,
            });
          }
        }
      }

      // Wheel & armored tank movement tracks along thoroughfares
      if (road.kind !== 'rail_line') {
        const trackStep = Math.max(6.8, 8.5 / density);
        const trackCount = Math.min(18, Math.floor(segLen / trackStep));
        for (let tIdx = 0; tIdx < trackCount; tIdx++) {
          if (rand() > 0.72) continue;
          const t = (tIdx + 0.5) / Math.max(1, trackCount);
          const tx = p0.x + dx * t;
          const tz = p0.z + dz * t;
          const ty = sampleGroundY(tx, tz);
          const lateral = (rand() - 0.5) * Math.min(1.4, widthM * 0.22);
          plan.tracks.push({
            x: tx + rightX * lateral,
            y: ty + 0.044,
            z: tz + rightZ * lateral,
            len: 4.2 + rand() * 3.4,
            width: Math.min(2.35, widthM * 0.42),
            rotY: rotY + (rand() - 0.5) * 0.05,
          });
        }
      }

      // Pavement cracks & stone fractures along streets
      const crackStep = Math.max(8.5, 11.5 / density);
      const crackCount = Math.min(14, Math.floor(segLen / crackStep));
      for (let k = 0; k < crackCount; k++) {
        if (rand() > 0.65) continue;
        const t = (k + 0.3 + rand() * 0.4) / Math.max(1, crackCount);
        const kx = p0.x + dx * t + rightX * (rand() - 0.5) * (widthM * 0.64);
        const kz = p0.z + dz * t + rightZ * (rand() - 0.5) * (widthM * 0.64);
        const ky = sampleGroundY(kx, kz);
        plan.cracks.push({
          x: kx,
          y: ky + 0.046,
          z: kz,
          scale: 1.4 + rand() * 1.9,
          rotY: rand() * Math.PI * 2,
        });
      }

      // Gutter & road reflective puddles (abundant in wet/night/harbor, selective in sunlit European streets)
      const puddleChance = isSnow ? 0.14 : isWetBiome ? 0.72 : 0.36;
      const puddleStep = isWetBiome ? 8.5 / density : 14.5 / density;
      const puddleCount = Math.min(16, Math.floor(segLen / Math.max(6.5, puddleStep)));
      for (let p = 0; p < puddleCount; p++) {
        if (rand() > puddleChance) continue;
        const t = (p + 0.2 + rand() * 0.6) / Math.max(1, puddleCount);
        const side = rand() > 0.5 ? 1 : -1;
        const gutterOff = Math.max(0.5, widthM * (0.22 + rand() * 0.18));
        const px3 = p0.x + dx * t + rightX * side * gutterOff;
        const pz3 = p0.z + dz * t + rightZ * side * gutterOff;
        const py3 = sampleGroundY(px3, pz3);
        plan.puddles.push({
          x: px3,
          y: py3 + 0.052,
          z: pz3,
          rx: 1.15 + rand() * 1.45,
          rz: 0.78 + rand() * 1.05,
          rotY: rotY + (rand() - 0.5) * 0.55,
          lanternBoost: nearestLanternBoost(px3, pz3),
        });
      }
    }
  }

  // 2. Fallback central thoroughfare tracks/cracks/puddles on maps without authored road polylines
  if (roads.length === 0) {
    const arenaW = battle.width * BATTLE_SCALE;
    const step = Math.max(8, 12 / density);
    const count = Math.min(20, Math.floor((arenaW - 8) / step));
    for (let i = 0; i < count; i++) {
      const wx = -arenaW * 0.44 + (i / Math.max(1, count - 1)) * (arenaW * 0.88);
      const wz = (rand() - 0.5) * 4.2;
      const px2 = wx / BATTLE_SCALE + battle.width * 0.5;
      const py2 = wz / BATTLE_SCALE + battle.height * 0.5;
      if (isInsideSolidObstacle(px2, py2, 14)) continue;
      const wy = sampleGroundY(wx, wz);

      if (!isVessel) {
        plan.tracks.push({
          x: wx,
          y: wy + 0.044,
          z: wz,
          len: 5.0 + rand() * 3.0,
          width: 2.1,
          rotY: Math.PI * 0.5 + (rand() - 0.5) * 0.12,
        });
      }
      if (rand() < 0.6) {
        plan.cracks.push({
          x: wx + (rand() - 0.5) * 3.5,
          y: wy + 0.046,
          z: wz + (rand() - 0.5) * 3.5,
          scale: 1.3 + rand() * 1.7,
          rotY: rand() * Math.PI * 2,
        });
      }
      if (rand() < (isSnow ? 0.16 : isWetBiome ? 0.65 : 0.34)) {
        plan.puddles.push({
          x: wx + (rand() - 0.5) * 3.0,
          y: wy + 0.052,
          z: wz + (rand() > 0.5 ? 2.2 : -2.2),
          rx: 1.2 + rand() * 1.4,
          rz: 0.85 + rand() * 0.95,
          rotY: rand() * Math.PI * 2,
          lanternBoost: nearestLanternBoost(wx, wz),
        });
      }
    }
  }

  // 3. Building-base weathering, grime, soot & damp moss patches (gives buildings real ground contact!)
  const grimeLimit = Math.round(68 * density);
  for (let i = 0; i < battle.obstacles.length && plan.grime.length < grimeLimit; i++) {
    const o = battle.obstacles[i];
    if (o.kind !== 'building' && o.kind !== 'wall' && o.kind !== 'tower') continue;
    if (rand() > 0.72) continue;

    // Place grime strip just outside one exterior wall face
    const side = Math.floor(rand() * 4);
    let gx2 = o.x + o.w * (0.2 + rand() * 0.6);
    let gy2 = o.y + o.h * (0.2 + rand() * 0.6);
    if (side === 0) gy2 = o.y - 10;
    else if (side === 1) gy2 = o.y + o.h + 10;
    else if (side === 2) gx2 = o.x - 10;
    else gx2 = o.x + o.w + 10;

    if (isInsideSolidObstacle(gx2, gy2, 4)) continue;
    const p3 = worldToThree(gx2, gy2, battle.width, battle.height);
    const gy3 = sampleGroundY(p3.x, p3.z);
    const isIndustrial = battle.theme === 'foundry_dusk' || battle.theme === 'iron_bastion' || isVessel;
    const tint = isSnow
      ? 0x8ea2b5
      : isIndustrial
        ? 0x2c2824
        : rand() > 0.45
          ? 0x4b4438
          : 0x45543c;

    plan.grime.push({
      x: p3.x,
      y: gy3 + 0.042,
      z: p3.z,
      rx: 1.35 + rand() * 1.85,
      rz: 0.95 + rand() * 1.35,
      rotY: rand() * Math.PI * 2,
      tint,
    });
  }

  // 4. Extra plaza/street puddles near night lanterns so reflections shimmer in every urban vista!
  const extraLanternPuddles = isSnow ? 3 : isWetBiome ? 14 : 6;
  for (let i = 0; i < lanternPositions.length && i < extraLanternPuddles * 3; i += 3) {
    if (plan.puddles.length >= Math.round(74 * density)) break;
    const lp = lanternPositions[i];
    const ox = (rand() - 0.5) * 3.2;
    const oz = (rand() - 0.5) * 3.2;
    const px3 = lp.x + ox;
    const pz3 = lp.z + oz;
    const px2 = px3 / BATTLE_SCALE + battle.width * 0.5;
    const py2 = pz3 / BATTLE_SCALE + battle.height * 0.5;
    if (isInsideSolidObstacle(px2, py2, 10)) continue;
    const py3 = sampleGroundY(px3, pz3);
    plan.puddles.push({
      x: px3,
      y: py3 + 0.052,
      z: pz3,
      rx: 1.25 + rand() * 1.1,
      rz: 0.9 + rand() * 0.85,
      rotY: rand() * Math.PI * 2,
      lanternBoost: 1.0,
    });
  }

  return plan;
}

function createSurfaceDecalTexture(
  kind: 'crack' | 'tracks' | 'grime' | 'transition',
  theme: BattleState['theme'],
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 256, 256);

  if (kind === 'crack') {
    // Organic branching stone/asphalt fracture with subtle watercolor rim
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const drawBranch = (x: number, y: number, ang: number, len: number, width: number, depth: number) => {
      if (depth <= 0 || len < 6) return;
      const nx = x + Math.cos(ang) * len;
      const ny = y + Math.sin(ang) * len;
      // Soft dust rim
      ctx.strokeStyle = 'rgba(42, 36, 30, 0.22)';
      ctx.lineWidth = width + 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      // Crisp inner fissure
      ctx.strokeStyle = 'rgba(22, 19, 16, 0.72)';
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      drawBranch(nx, ny, ang + 0.28 * (depth % 2 === 0 ? 1 : -1), len * 0.72, width * 0.74, depth - 1);
      if (depth >= 2) {
        drawBranch(nx, ny, ang - 0.62 * (depth % 2 === 0 ? 1 : -1), len * 0.56, width * 0.62, depth - 2);
      }
    };
    drawBranch(128, 128, -0.4, 38, 2.2, 4);
    drawBranch(128, 128, 2.4, 34, 2.0, 4);
    drawBranch(128, 128, 0.95, 26, 1.5, 3);
  } else if (kind === 'tracks') {
    // Twin vehicle / tank tread tracks with soft feathered ends
    const isSnow = theme === 'alpine_snow';
    const baseRgb = isSnow ? '72, 92, 114' : '44, 36, 28';
    for (const tx of [68, 188]) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, `rgba(${baseRgb}, 0)`);
      grad.addColorStop(0.18, `rgba(${baseRgb}, 0.28)`);
      grad.addColorStop(0.82, `rgba(${baseRgb}, 0.28)`);
      grad.addColorStop(1, `rgba(${baseRgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(tx - 16, 0, 32, 256);

      // Subtle tread cleat ribs
      ctx.fillStyle = `rgba(${baseRgb}, 0.22)`;
      for (let y = 26; y < 230; y += 14) {
        const edgeFade = Math.min(1, Math.min(y, 256 - y) / 48);
        ctx.globalAlpha = edgeFade;
        ctx.fillRect(tx - 15, y, 30, 5);
      }
      ctx.globalAlpha = 1;
    }
  } else if (kind === 'grime') {
    // Multi-lobe organic watercolor stain / soot / moss weathering
    const blobs: Array<[number, number, number, number]> = [
      [128, 128, 96, 0.36],
      [96, 114, 62, 0.24],
      [158, 140, 58, 0.22],
      [120, 156, 48, 0.2],
    ];
    for (const [bx, by, br, alpha] of blobs) {
      const g = ctx.createRadialGradient(bx, by, br * 0.12, bx, by, br);
      g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      g.addColorStop(0.62, `rgba(255, 255, 255, ${alpha * 0.55})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Soft horizontal feathered road-edge transition blend (blends cobblestone into grass/dirt/snow)
    const rgb =
      theme === 'alpine_snow'
        ? '182, 198, 212'
        : theme === 'valley_bridge'
          ? '116, 120, 82'
          : theme === 'foundry_dusk'
            ? '96, 82, 68'
            : theme === 'verden_night'
              ? '52, 62, 68'
              : '118, 110, 96';
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0.0, `rgba(${rgb}, 0)`);
    grad.addColorStop(0.32, `rgba(${rgb}, 0.42)`);
    grad.addColorStop(0.55, `rgba(${rgb}, 0.46)`);
    grad.addColorStop(1.0, `rgba(${rgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle scattered edge gravel pebbles & watercolor dabs
    let s = 7331;
    const r = () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 180; i++) {
      const px = 44 + r() * 168;
      const py = r() * 256;
      const rad = 1.5 + r() * 4.5;
      ctx.fillStyle = r() > 0.5 ? `rgba(${rgb}, 0.34)` : 'rgba(56, 50, 44, 0.22)';
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.ownedByMaterial = true;
  tex.needsUpdate = true;
  return tex;
}

const PUDDLE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vLanternBoost;

  attribute float aLanternBoost;

  void main() {
    vUv = uv;
    vLanternBoost = aLanternBoost;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PUDDLE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec3 uSkyColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uLanternColor;
  uniform float uNightFactor;
  uniform float uRainStrength;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vLanternBoost;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    // Organic painterly puddle silhouette using harmonic radial wobble
    float ang = atan(p.y, p.x);
    float seed = fract(sin(dot(floor(vWorldPos.xz * 0.2), vec2(12.9898, 78.233))) * 43758.5453);
    float wobble = 0.80 + 0.12 * sin(ang * 3.0 + seed * 6.28) + 0.08 * cos(ang * 5.0 - seed * 4.1);
    float dist = length(p) / wobble;
    if (dist > 1.04) discard;

    // Darkened damp stone ring around the puddle perimeter
    float wetRim = smoothstep(1.04, 0.80, dist);
    float waterCore = smoothstep(0.92, 0.58, dist);

    // Subtle moving surface ripple + concentric raindrop rings during rain
    vec2 rippleN = vec2(
      sin(vWorldPos.x * 2.8 + uTime * 2.2) * 0.03,
      cos(vWorldPos.z * 2.6 - uTime * 1.9) * 0.03
    );
    float rainRing = 0.0;
    if (uRainStrength > 0.05) {
      float t1 = fract(uTime * 1.15 + seed);
      float r1 = abs(length(p - vec2(0.18, -0.12)) - t1 * 0.85);
      float t2 = fract(uTime * 1.15 + seed + 0.52);
      float r2 = abs(length(p - vec2(-0.22, 0.16)) - t2 * 0.85);
      rainRing = (smoothstep(0.06, 0.0, r1) * (1.0 - t1) + smoothstep(0.06, 0.0, r2) * (1.0 - t2)) * uRainStrength;
    }

    // View-dependent Fresnel sky & horizon reflection
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(viewDir.y, 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.2) * 0.65 + 0.35;

    float reflGrad = clamp(0.45 + p.y * 0.35 + rippleN.y * 3.5, 0.0, 1.0);
    vec3 skyRefl = mix(uHorizonColor, uSkyColor, reflGrad);
    // Subtle cloud streak shimmer reflected in water
    float cloudBand = smoothstep(0.3, 0.9, sin(vWorldPos.x * 0.24 + uTime * 0.28 + rippleN.x * 12.0) * 0.5 + 0.5);
    skyRefl = mix(skyRefl, uHorizonColor * 1.08, cloudBand * 0.22 * (1.0 - uNightFactor * 0.5));

    // Warm golden street-lantern & lit-window shimmer inside puddles at dusk/night!
    float lanternGlow = (0.28 + 0.72 * vLanternBoost) * smoothstep(0.15, 0.85, uNightFactor + uRainStrength * 0.28);
    float lanternPool = exp(-dot(p + rippleN * 4.5, p + rippleN * 4.5) * 3.4) * lanternGlow;
    vec3 waterColor = mix(skyRefl * 0.52, skyRefl, fresnel);
    waterColor += uLanternColor * lanternPool * (0.85 + 0.15 * sin(uTime * 4.2 + seed * 12.0));
    waterColor += vec3(0.85, 0.92, 1.0) * rainRing * 0.38;

    vec3 dampStone = vec3(0.16, 0.17, 0.19) * (1.0 - uNightFactor * 0.4);
    vec3 finalCol = mix(dampStone, waterColor, waterCore);
    float alpha = mix(wetRim * 0.42, 0.78 + fresnel * 0.14, waterCore);

    gl_FragColor = vec4(finalCol, alpha);
  }
`;

/**
 * Builds the GPU-batched Stage 5.8 surface details and custom reflective puddles system.
 */
export function createWorldSurfaceDetailsSystem(
  battle: BattleState,
  sampleGroundY: (wx: number, wz: number) => number,
  quality: GraphicsQuality = 'high',
  lanternPositions: ReadonlyArray<{ x: number; z: number }> = [],
  initialProfile?: TimeOfDayLightingProfile,
): WorldSurfaceDetailsHandle {
  const root = new THREE.Group();
  root.name = 'Stage58_SurfaceDetailsRoot';
  const detailsGroup = new THREE.Group();
  detailsGroup.name = 'Stage58_DetailsGroup';
  const puddlesGroup = new THREE.Group();
  puddlesGroup.name = 'Stage58_PuddlesGroup';
  root.add(detailsGroup, puddlesGroup);

  const plan = computeSurfaceDetailPlan(battle, sampleGroundY, quality, lanternPositions);
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTex: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // 1. Road-edge feathered material transition strips (InstancedMesh: 1 draw call)
  if (plan.transitions.length > 0) {
    const transTex = createSurfaceDecalTexture('transition', battle.theme);
    if (transTex) ownedTex.push(transTex);
    const geo = trackGeo(new THREE.PlaneGeometry(1, 1));
    geo.rotateX(-Math.PI / 2);
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        map: transTex ?? undefined,
        color: 0xffffff,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const inst = new THREE.InstancedMesh(geo, mat, plan.transitions.length);
    inst.name = 'Surface_MaterialTransitions';
    for (let i = 0; i < plan.transitions.length; i++) {
      const tr = plan.transitions[i];
      dummy.position.set(tr.x, tr.y, tr.z);
      dummy.rotation.set(0, tr.rotY, 0);
      dummy.scale.set(tr.width, 1, tr.len);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    detailsGroup.add(inst);
  }

  // 2. Segmented weathered granite curbstones (InstancedMesh: 1 draw call)
  if (plan.curbStones.length > 0) {
    const geo = trackGeo(new THREE.BoxGeometry(0.28, 0.15, 1.0));
    const curbHex =
      battle.theme === 'eisengrad_capital'
        ? 0x9b9488
        : battle.theme === 'verden_night'
          ? 0x626b75
          : 0xbcb19d;
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: curbHex,
        roughness: 0.86,
        metalness: 0.04,
      }),
    );
    const inst = new THREE.InstancedMesh(geo, mat, plan.curbStones.length);
    inst.name = 'Surface_CurbStones';
    inst.receiveShadow = true;
    for (let i = 0; i < plan.curbStones.length; i++) {
      const cs = plan.curbStones[i];
      dummy.position.set(cs.x, cs.y, cs.z);
      dummy.rotation.set(0, cs.rotY, 0);
      dummy.scale.set(1, 1, cs.len);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    detailsGroup.add(inst);
  }

  // 3. Vehicle & Tank movement tracks (InstancedMesh: 1 draw call)
  if (plan.tracks.length > 0) {
    const trackTex = createSurfaceDecalTexture('tracks', battle.theme);
    if (trackTex) ownedTex.push(trackTex);
    const geo = trackGeo(new THREE.PlaneGeometry(1, 1));
    geo.rotateX(-Math.PI / 2);
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex ?? undefined,
        color: 0xffffff,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
    const inst = new THREE.InstancedMesh(geo, mat, plan.tracks.length);
    inst.name = 'Surface_MovementTracks';
    for (let i = 0; i < plan.tracks.length; i++) {
      const tk = plan.tracks[i];
      dummy.position.set(tk.x, tk.y, tk.z);
      dummy.rotation.set(0, tk.rotY, 0);
      dummy.scale.set(tk.width, 1, tk.len);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    detailsGroup.add(inst);
  }

  // 4. Pavement cracks & stone fractures (InstancedMesh: 1 draw call)
  if (plan.cracks.length > 0) {
    const crackTex = createSurfaceDecalTexture('crack', battle.theme);
    if (crackTex) ownedTex.push(crackTex);
    const geo = trackGeo(new THREE.PlaneGeometry(1, 1));
    geo.rotateX(-Math.PI / 2);
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        map: crackTex ?? undefined,
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
    const inst = new THREE.InstancedMesh(geo, mat, plan.cracks.length);
    inst.name = 'Surface_PavementCracks';
    for (let i = 0; i < plan.cracks.length; i++) {
      const ck = plan.cracks[i];
      dummy.position.set(ck.x, ck.y, ck.z);
      dummy.rotation.set(0, ck.rotY, 0);
      dummy.scale.set(ck.scale, 1, ck.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    detailsGroup.add(inst);
  }

  // 5. Building-base grime, soot & damp moss stains (InstancedMesh: 1 draw call)
  if (plan.grime.length > 0) {
    const grimeTex = createSurfaceDecalTexture('grime', battle.theme);
    if (grimeTex) ownedTex.push(grimeTex);
    const geo = trackGeo(new THREE.PlaneGeometry(1, 1));
    geo.rotateX(-Math.PI / 2);
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        map: grimeTex ?? undefined,
        color: 0xffffff,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const inst = new THREE.InstancedMesh(geo, mat, plan.grime.length);
    inst.name = 'Surface_GrimeAndMoss';
    for (let i = 0; i < plan.grime.length; i++) {
      const gr = plan.grime[i];
      dummy.position.set(gr.x, gr.y, gr.z);
      dummy.rotation.set(0, gr.rotY, 0);
      dummy.scale.set(gr.rx * 2, 1, gr.rz * 2);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      tmpColor.setHex(gr.tint);
      inst.setColorAt(i, tmpColor);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    detailsGroup.add(inst);
  }

  // 6. Batched Custom GLSL Reflective Puddles (1 single draw call for all puddles!)
  const puddleUniforms = {
    uTime: { value: 0 },
    uSkyColor: { value: new THREE.Color(initialProfile?.skyMid ?? '#5c9ad4') },
    uHorizonColor: { value: new THREE.Color(initialProfile?.skyHorizon ?? '#e4e8e4') },
    uLanternColor: { value: new THREE.Color(0xffbe5c) },
    uNightFactor: { value: initialProfile?.nightFactor ?? 0.0 },
    uRainStrength: { value: battle.weather?.id === 'rain' ? 1.0 : 0.0 },
  };

  if (plan.puddles.length > 0) {
    const puddleGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < plan.puddles.length; i++) {
      const pd = plan.puddles[i];
      const g = new THREE.PlaneGeometry(pd.rx * 2, pd.rz * 2, 1, 1);
      g.rotateX(-Math.PI / 2);
      g.rotateY(pd.rotY);
      g.translate(pd.x, pd.y, pd.z);
      const count = g.attributes.position.count;
      const boostAttr = new Float32Array(count);
      boostAttr.fill(pd.lanternBoost);
      g.setAttribute('aLanternBoost', new THREE.BufferAttribute(boostAttr, 1));
      puddleGeos.push(g);
    }
    const mergedPuddles = mergeGeometries(puddleGeos, false);
    for (const g of puddleGeos) g.dispose();

    if (mergedPuddles) {
      trackGeo(mergedPuddles);
      const puddleMat = trackMat(
        new THREE.ShaderMaterial({
          uniforms: puddleUniforms,
          vertexShader: PUDDLE_VERTEX_SHADER,
          fragmentShader: PUDDLE_FRAGMENT_SHADER,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
      );
      const puddleMesh = new THREE.Mesh(mergedPuddles, puddleMat);
      puddleMesh.name = 'Surface_ReflectivePuddles';
      puddleMesh.renderOrder = 2;
      puddlesGroup.add(puddleMesh);
    }
  }

  const update = (
    elapsed: number,
    profile: TimeOfDayLightingProfile,
    weatherId: WeatherId,
    detailsVisible: boolean,
    puddlesVisible: boolean,
  ) => {
    detailsGroup.visible = detailsVisible;
    puddlesGroup.visible = puddlesVisible;
    if (puddlesVisible) {
      puddleUniforms.uTime.value = elapsed;
      puddleUniforms.uSkyColor.value.set(profile.skyMid);
      puddleUniforms.uHorizonColor.value.set(profile.skyHorizon);
      puddleUniforms.uNightFactor.value = profile.nightFactor;
      puddleUniforms.uRainStrength.value = weatherId === 'rain' ? 1.0 : 0.0;
    }
  };

  const dispose = () => {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTex) t.dispose();
  };

  return {
    root,
    detailsGroup,
    puddlesGroup,
    plan,
    update,
    dispose,
  };
}
