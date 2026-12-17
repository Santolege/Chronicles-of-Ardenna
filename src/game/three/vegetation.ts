/**
 * Stage 5.6 — Complete Botanical Vegetation Overhaul (10 Branching Watercolor Tree
 * Species + 10 Ground-Cover & Micro-Flora Types + GPU Wind Sway + Chunked Distance
 * LOD & Frustum Culling across all 13 Maps).
 *
 * Artistic & Engineering Pillars:
 *  - ZERO primitive cylinder+sphere or single-cone trees anywhere in the world!
 *  - 10 distinct botanical tree species (`BOTANICAL_TREE_SPECIES`): oak, birch, pine,
 *    spruce, maple, poplar, willow, blossom, autumn, and snow_conifer.
 *  - Every tree features flared root spurs, a segmented/curved primary trunk, 3–6
 *    angled secondary & tertiary branches, and 10–22 irregular multi-layered foliage
 *    clusters with hand-painted watercolor per-vertex color gradients (cool shaded
 *    undersides -> warm sunlit upper crowns).
 *  - 10 natural ground-cover & micro-flora types (`GROUND_FLORA_TYPES`): grass_tuft,
 *    wildflowers, shrub, fern, moss_patch, ivy_cluster, natural_rock, tree_roots,
 *    fallen_leaves, and reeds.
 *  - Smooth GPU vertex-shader wind animation (`onBeforeCompile`) driven by world-space
 *    instance phase so trees, fronds, reeds, grass, and wildflowers sway organically
 *    with zero CPU matrix overhead and zero per-frame allocations.
 *  - Spatial chunking + true high/low-poly Distance LOD switching + accurate per-chunk
 *    bounding spheres (`frustumCulled = true`) for tight GPU budgets.
 *  - 100% deterministic (Mulberry32 PRNG, zero Math.random) and Node-safe.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  BattleState,
  MapObstacle,
  MissionConfig,
  MissionTheme,
  WeatherId,
} from '../types';
import { BATTLE_SCALE, type GraphicsQuality, worldToThree } from './webgl';
import { isMapPointClearForDecor } from './worldProps';

export type BotanicalTreeSpecies =
  | 'oak'
  | 'birch'
  | 'pine'
  | 'spruce'
  | 'maple'
  | 'poplar'
  | 'willow'
  | 'blossom'
  | 'autumn'
  | 'snow_conifer';

export const BOTANICAL_TREE_SPECIES: readonly BotanicalTreeSpecies[] = [
  'oak',
  'birch',
  'pine',
  'spruce',
  'maple',
  'poplar',
  'willow',
  'blossom',
  'autumn',
  'snow_conifer',
] as const;

export type GroundFloraType =
  | 'grass_tuft'
  | 'wildflowers'
  | 'shrub'
  | 'fern'
  | 'moss_patch'
  | 'ivy_cluster'
  | 'natural_rock'
  | 'tree_roots'
  | 'fallen_leaves'
  | 'reeds';

export const GROUND_FLORA_TYPES: readonly GroundFloraType[] = [
  'grass_tuft',
  'wildflowers',
  'shrub',
  'fern',
  'moss_patch',
  'ivy_cluster',
  'natural_rock',
  'tree_roots',
  'fallen_leaves',
  'reeds',
] as const;

export interface TreeGeometrySet {
  species: BotanicalTreeSpecies;
  highTrunk: THREE.BufferGeometry;
  highFoliage: THREE.BufferGeometry;
  lodTrunk: THREE.BufferGeometry;
  lodFoliage: THREE.BufferGeometry;
  canopyHeightM: number;
  canopyRadiusM: number;
}

export interface TreePlacement {
  species: BotanicalTreeSpecies;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  leanX: number;
  leanZ: number;
  tintHex: number;
  /** True when placed outside the playable arena perimeter as scenic woodland. */
  isPerimeter: boolean;
  mapX: number;
  mapY: number;
}

export interface FloraPlacement {
  floraType: GroundFloraType;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  tintHex: number;
  mapX: number;
  mapY: number;
}

export interface VegetationLayoutPlan {
  trees: TreePlacement[];
  flora: FloraPlacement[];
  speciesPresent: BotanicalTreeSpecies[];
  floraPresent: GroundFloraType[];
}

export interface WindUniformState {
  uTime: { value: number };
  uWindStrength: { value: number };
  uWindDir: { value: THREE.Vector2 };
}

export interface BotanicalVegetationSystemHandle {
  root: THREE.Group;
  plan: VegetationLayoutPlan;
  windUniforms: WindUniformState;
  chunkCount: number;
  highInstancedMeshCount: number;
  lodInstancedMeshCount: number;
  floraInstancedMeshCount: number;
  /** Switches Distance LODs, culls distant flora chunks, and advances GPU wind time. */
  update: (elapsed: number, cameraPos: THREE.Vector3, weatherId?: WeatherId) => void;
  /** Dynamically updates LOD switch & ground flora culling distance multiplier. */
  setDrawDistanceScale: (scale: number) => void;
  dispose: () => void;
}

// ---------------------------------------------------------------------------
// Deterministic Seeded PRNG (Mulberry32)
// ---------------------------------------------------------------------------
function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Vertex-Colored Watercolor Geometry Helpers
// ---------------------------------------------------------------------------
const _cBot = new THREE.Color();
const _cTop = new THREE.Color();
const _cMix = new THREE.Color();

function gradientPaintGeometry(
  raw: THREE.BufferGeometry,
  bottomHex: number,
  topHex: number,
  noiseSeed = 1,
  noiseAmt = 0.06,
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (g.attributes.uv) g.deleteAttribute('uv');

  const pos = g.attributes.position as THREE.BufferAttribute;
  const norm = g.attributes.normal as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanY = Math.max(0.001, maxY - minY);
  _cBot.setHex(bottomHex);
  _cTop.setHex(topHex);
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const ny = norm ? norm.getY(i) : 0.5;
    // Blend vertical position + upward normal so undersides stay cool-shaded & tops glow like watercolor!
    const hT = (py - minY) / spanY;
    const nT = THREE.MathUtils.clamp(ny * 0.5 + 0.5, 0, 1);
    const t = THREE.MathUtils.clamp(hT * 0.68 + nT * 0.32, 0, 1);
    const jitter =
      Math.sin(px * 4.3 + py * 3.1 + pz * 5.7 + noiseSeed * 1.7) * noiseAmt;
    _cMix.copy(_cBot).lerp(_cTop, THREE.MathUtils.clamp(t + jitter, 0, 1));
    colors[i * 3] = _cMix.r;
    colors[i * 3 + 1] = _cMix.g;
    colors[i * 3 + 2] = _cMix.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  raw.dispose();
  return g;
}

/**
 * Builds an organic irregular sculpted leaf pad (displaced icosahedron) so no
 * crown ever reads as a geometric sphere or cone.
 */
function createOrganicFoliageLobe(
  radius: number,
  sx: number,
  sy: number,
  sz: number,
  detail: 0 | 1,
  seed: number,
  bottomHex: number,
  topHex: number,
  pos: THREE.Vector3,
  rotY = 0,
  rotZ = 0,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const attr = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < attr.count; i++) {
    const vx = attr.getX(i);
    const vy = attr.getY(i);
    const vz = attr.getZ(i);
    const n1 = Math.sin(vx * 3.1 + seed * 2.3) * Math.cos(vz * 2.9 - seed * 1.7);
    const n2 = Math.sin((vx + vy - vz) * 4.7 + seed * 3.1);
    const disp = 1 + n1 * 0.16 + n2 * 0.09;
    // Slightly flatten undersides for painterly canopy layering
    const yFlat = vy < 0 ? 0.78 : 1.06;
    attr.setXYZ(i, vx * sx * disp, vy * sy * disp * yFlat, vz * sz * disp);
  }
  if (rotZ !== 0) geo.rotateZ(rotZ);
  if (rotY !== 0) geo.rotateY(rotY);
  geo.translate(pos.x, pos.y, pos.z);
  geo.computeVertexNormals();
  return gradientPaintGeometry(geo, bottomHex, topHex, seed, 0.08);
}

/**
 * Builds a tapered woody limb segment between two 3D points.
 */
function createBranchSegment(
  from: THREE.Vector3,
  to: THREE.Vector3,
  rStart: number,
  rEnd: number,
  radialSegs: number,
  botHex: number,
  topHex: number,
  seed: number,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = Math.max(0.05, dir.length());
  const cyl = new THREE.CylinderGeometry(rEnd, rStart, len, radialSegs, 1);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize(),
  );
  cyl.applyQuaternion(quat);
  cyl.translate((from.x + to.x) * 0.5, (from.y + to.y) * 0.5, (from.z + to.z) * 0.5);
  return gradientPaintGeometry(cyl, botHex, topHex, seed, 0.04);
}

function mergePartsSafe(parts: THREE.BufferGeometry[], fallbackHex: number): THREE.BufferGeometry {
  if (parts.length === 0) {
    return gradientPaintGeometry(new THREE.BoxGeometry(0.1, 0.1, 0.1), fallbackHex, fallbackHex);
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge botanical vegetation geometry');
  }
  merged.computeBoundingSphere();
  return merged;
}

// ---------------------------------------------------------------------------
// 10 Distinct Branching Botanical Tree Species (High-Detail + Distance LOD)
// ---------------------------------------------------------------------------
export function buildBotanicalTreeGeometry(species: BotanicalTreeSpecies): TreeGeometrySet {
  const rng = makeRng(hashStr(`tree56_${species}`));
  const hiTrunk: THREE.BufferGeometry[] = [];
  const hiFol: THREE.BufferGeometry[] = [];
  const loTrunk: THREE.BufferGeometry[] = [];
  const loFol: THREE.BufferGeometry[] = [];

  const addRootFlare = (
    baseR: number,
    count: number,
    barkDark: number,
    barkMid: number,
  ) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng() * 0.45;
      const rootLen = baseR * (2.1 + rng() * 0.85);
      hiTrunk.push(
        createBranchSegment(
          new THREE.Vector3(Math.cos(a) * baseR * 0.3, 0.45 + rng() * 0.2, Math.sin(a) * baseR * 0.3),
          new THREE.Vector3(Math.cos(a) * rootLen, -0.06, Math.sin(a) * rootLen),
          baseR * 0.42,
          baseR * 0.14,
          5,
          barkDark,
          barkMid,
          i + 7,
        ),
      );
    }
  };

  let canopyHeightM = 7.5;
  let canopyRadiusM = 2.8;

  switch (species) {
    case 'oak': {
      // Majestic broad European Oak: gnarled root flare, forked thick boughs, wide layered dome
      const BARK_D = 0x3b2a1c;
      const BARK_L = 0x624933;
      const FOL_D = 0x2d4f2c;
      const FOL_M = 0x4b773c;
      const FOL_L = 0x7ca24d;
      canopyHeightM = 7.8;
      canopyRadiusM = 3.4;

      addRootFlare(0.42, 4, BARK_D, BARK_L);
      const p0 = new THREE.Vector3(0, -0.05, 0);
      const p1 = new THREE.Vector3(0.12, 1.55, -0.08);
      const p2 = new THREE.Vector3(-0.06, 3.1, 0.1);
      hiTrunk.push(createBranchSegment(p0, p1, 0.44, 0.35, 7, BARK_D, BARK_L, 1));
      hiTrunk.push(createBranchSegment(p1, p2, 0.35, 0.28, 7, BARK_D, BARK_L, 2));
      loTrunk.push(createBranchSegment(p0, p2, 0.42, 0.26, 5, BARK_D, BARK_L, 1));

      // 5 spreading gnarled primary limbs + secondary forks
      const limbCount = 5;
      for (let i = 0; i < limbCount; i++) {
        const a = (i / limbCount) * Math.PI * 2 + 0.25;
        const reach = 1.85 + rng() * 0.75;
        const tip = new THREE.Vector3(
          p2.x + Math.cos(a) * reach,
          4.45 + rng() * 1.15,
          p2.z + Math.sin(a) * reach,
        );
        hiTrunk.push(createBranchSegment(p2, tip, 0.21, 0.1, 6, BARK_D, BARK_L, 10 + i));
        loTrunk.push(createBranchSegment(p2, tip, 0.19, 0.09, 4, BARK_D, BARK_L, 10 + i));

        // Secondary twig fork
        const subA = a + (i % 2 === 0 ? 0.55 : -0.55);
        const mid = new THREE.Vector3().lerpVectors(p2, tip, 0.58);
        const subTip = new THREE.Vector3(
          mid.x + Math.cos(subA) * 1.25,
          mid.y + 1.15 + rng() * 0.4,
          mid.z + Math.sin(subA) * 1.25,
        );
        hiTrunk.push(createBranchSegment(mid, subTip, 0.13, 0.06, 5, BARK_D, BARK_L, 20 + i));

        // Multi-layer foliage pads at each branch tip
        hiFol.push(
          createOrganicFoliageLobe(1.48, 1.28, 0.82, 1.18, 1, i * 3 + 1, FOL_D, FOL_M, tip, a),
          createOrganicFoliageLobe(1.18, 1.15, 0.84, 1.1, 1, i * 3 + 2, FOL_M, FOL_L, subTip.clone().add(new THREE.Vector3(0, 0.35, 0)), subA),
        );
        loFol.push(
          createOrganicFoliageLobe(1.55, 1.22, 0.86, 1.18, 0, i * 3 + 1, FOL_D, FOL_L, tip, a),
        );
      }
      // Crown summit layered clusters
      hiFol.push(
        createOrganicFoliageLobe(1.72, 1.25, 0.86, 1.22, 1, 91, FOL_D, FOL_L, new THREE.Vector3(0.05, 6.25, -0.05)),
        createOrganicFoliageLobe(1.32, 1.15, 0.78, 1.12, 1, 92, FOL_M, FOL_L, new THREE.Vector3(-0.75, 6.65, 0.55)),
        createOrganicFoliageLobe(1.25, 1.1, 0.8, 1.1, 1, 93, FOL_M, FOL_L, new THREE.Vector3(0.82, 6.45, -0.42)),
      );
      loFol.push(
        createOrganicFoliageLobe(1.82, 1.25, 0.88, 1.22, 0, 91, FOL_D, FOL_L, new THREE.Vector3(0, 6.25, 0)),
      );
      break;
    }

    case 'birch': {
      // Slender white-barked European Silver Birch with dark lenticel bands & airy golden-green canopy
      const WHITE_BARK = 0xe9e4da;
      const BARK_STRIPE = 0x2e2b28;
      const FOL_D = 0x557e3a;
      const FOL_L = 0xb5c962;
      canopyHeightM = 7.6;
      canopyRadiusM = 2.3;

      // Twin gracefully curving white stems
      const stems = [
        [new THREE.Vector3(-0.08, -0.04, 0), new THREE.Vector3(-0.22, 2.3, 0.08), new THREE.Vector3(-0.14, 4.9, -0.04), new THREE.Vector3(-0.06, 6.5, 0.04)],
        [new THREE.Vector3(0.12, -0.04, 0.04), new THREE.Vector3(0.38, 2.0, -0.1), new THREE.Vector3(0.62, 4.25, -0.18)],
      ];
      for (let s = 0; s < stems.length; s++) {
        const pts = stems[s];
        for (let k = 0; k < pts.length - 1; k++) {
          const r0 = (s === 0 ? 0.17 : 0.12) * (1 - k * 0.24);
          const r1 = r0 * 0.76;
          hiTrunk.push(createBranchSegment(pts[k], pts[k + 1], r0, r1, 6, k === 0 ? 0x625a50 : WHITE_BARK, WHITE_BARK, s * 10 + k));
        }
        // Dark horizontal birch bark striations
        for (let b = 0; b < 5; b++) {
          const yBand = 0.65 + b * 0.82;
          const xBand = s === 0 ? -0.16 : 0.34;
          const band = new THREE.CylinderGeometry(0.155 - b * 0.015, 0.16 - b * 0.015, 0.08, 6);
          band.translate(xBand, yBand, 0);
          hiTrunk.push(gradientPaintGeometry(band, BARK_STRIPE, BARK_STRIPE, b));
        }
      }
      loTrunk.push(createBranchSegment(stems[0][0], stems[0][3], 0.17, 0.06, 5, 0x999286, WHITE_BARK, 1));

      // Delicate upward-sweeping boughs + airy multi-cluster golden-emerald canopy
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        const baseH = 2.9 + (i % 4) * 0.85;
        const start = new THREE.Vector3((i % 2 === 0 ? -0.14 : 0.42), baseH, 0);
        const reach = 1.1 + rng() * 0.75;
        const tip = new THREE.Vector3(start.x + Math.cos(a) * reach, baseH + 1.05 + rng() * 0.65, start.z + Math.sin(a) * reach);
        hiTrunk.push(createBranchSegment(start, tip, 0.065, 0.025, 4, WHITE_BARK, 0x73634f, 30 + i));
        hiFol.push(
          createOrganicFoliageLobe(0.95 + rng() * 0.25, 1.08, 0.86, 1.05, 1, 40 + i, FOL_D, FOL_L, tip, a),
        );
        if (i % 2 === 0) {
          loFol.push(createOrganicFoliageLobe(1.18, 1.1, 0.92, 1.1, 0, 40 + i, FOL_D, FOL_L, tip, a));
        }
      }
      hiFol.push(createOrganicFoliageLobe(1.18, 1.02, 1.18, 1.02, 1, 77, FOL_D, FOL_L, new THREE.Vector3(-0.04, 6.85, 0.04)));
      loFol.push(createOrganicFoliageLobe(1.24, 1.05, 1.2, 1.05, 0, 77, FOL_D, FOL_L, new THREE.Vector3(0, 6.75, 0)));
      break;
    }

    case 'pine': {
      // Tall Scots/European Pine: reddish-cinnamon bark clear lower trunk, crooked high limbs, flat umbrella needle pads
      const BARK_D = 0x4b3326;
      const BARK_TOP = 0x8f5638;
      const NEEDLE_D = 0x224131;
      const NEEDLE_L = 0x4a734a;
      canopyHeightM = 9.4;
      canopyRadiusM = 2.9;

      addRootFlare(0.34, 4, BARK_D, BARK_D);
      const t0 = new THREE.Vector3(0, -0.05, 0);
      const t1 = new THREE.Vector3(0.08, 3.0, 0.05);
      const t2 = new THREE.Vector3(-0.1, 6.1, -0.06);
      const t3 = new THREE.Vector3(0.04, 8.2, 0.02);
      hiTrunk.push(
        createBranchSegment(t0, t1, 0.34, 0.27, 7, BARK_D, 0x67412d, 1),
        createBranchSegment(t1, t2, 0.27, 0.2, 6, 0x67412d, BARK_TOP, 2),
        createBranchSegment(t2, t3, 0.2, 0.11, 6, BARK_TOP, BARK_TOP, 3),
      );
      loTrunk.push(createBranchSegment(t0, t3, 0.34, 0.12, 5, BARK_D, BARK_TOP, 1));

      // High crooked horizontal limbs carrying flat sculpted pine needle pads
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.4;
        const y0 = 5.1 + (i / 7) * 2.85;
        const reach = (1.65 + rng() * 0.95) * (1.12 - (y0 - 5.0) * 0.12);
        const start = new THREE.Vector3(0, y0, 0);
        const tip = new THREE.Vector3(Math.cos(a) * reach, y0 + 0.48 + rng() * 0.45, Math.sin(a) * reach);
        hiTrunk.push(createBranchSegment(start, tip, 0.12, 0.05, 5, BARK_TOP, BARK_TOP, 12 + i));
        hiFol.push(
          createOrganicFoliageLobe(1.18, 1.38, 0.56, 1.24, 1, 20 + i, NEEDLE_D, NEEDLE_L, tip.clone().add(new THREE.Vector3(0, 0.22, 0)), a),
        );
        if (i < 5) {
          loFol.push(
            createOrganicFoliageLobe(1.32, 1.35, 0.62, 1.25, 0, 20 + i, NEEDLE_D, NEEDLE_L, tip, a),
          );
        }
      }
      hiFol.push(
        createOrganicFoliageLobe(1.52, 1.42, 0.62, 1.35, 1, 61, NEEDLE_D, NEEDLE_L, new THREE.Vector3(0.05, 8.75, 0)),
        createOrganicFoliageLobe(1.1, 1.25, 0.55, 1.2, 1, 62, NEEDLE_D, 0x5c8555, new THREE.Vector3(-0.35, 9.15, 0.2)),
      );
      loFol.push(createOrganicFoliageLobe(1.62, 1.4, 0.72, 1.35, 0, 61, NEEDLE_D, NEEDLE_L, new THREE.Vector3(0, 8.6, 0)));
      break;
    }

    case 'spruce': {
      // Authentic European Norway Spruce: straight dark trunk + 6 tiered whorls of drooping layered branch sprays (NEVER a plain cone!)
      const BARK_D = 0x35251a;
      const BARK_L = 0x533c2a;
      const NEEDLE_D = 0x1e3a2b;
      const NEEDLE_M = 0x2f593b;
      const NEEDLE_L = 0x4b774c;
      canopyHeightM = 9.2;
      canopyRadiusM = 2.5;

      addRootFlare(0.32, 4, BARK_D, BARK_L);
      hiTrunk.push(createBranchSegment(new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0, 8.6, 0), 0.32, 0.06, 7, BARK_D, BARK_L, 1));
      loTrunk.push(createBranchSegment(new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0, 8.4, 0), 0.3, 0.07, 5, BARK_D, BARK_L, 1));

      const tiers = 6;
      for (let t = 0; t < tiers; t++) {
        const frac = t / (tiers - 1);
        const y = 1.65 + frac * 6.35;
        const tierR = THREE.MathUtils.lerp(2.25, 0.68, Math.pow(frac, 0.88));
        const boughs = t < 3 ? 6 : 5;
        for (let b = 0; b < boughs; b++) {
          const a = (b / boughs) * Math.PI * 2 + t * 0.62;
          const bTip = new THREE.Vector3(Math.cos(a) * tierR * 0.78, y - 0.28 * (1 - frac), Math.sin(a) * tierR * 0.78);
          if (t < 4) {
            hiTrunk.push(createBranchSegment(new THREE.Vector3(0, y + 0.16, 0), bTip, 0.08 * (1 - frac * 0.5), 0.028, 4, BARK_D, BARK_L, t * 10 + b));
          }
          // Drooping sculpted spruce frond spray
          hiFol.push(
            createOrganicFoliageLobe(
              tierR * 0.42,
              1.35,
              0.46,
              0.78,
              0,
              t * 17 + b,
              NEEDLE_D,
              t >= 4 ? NEEDLE_L : NEEDLE_M,
              bTip,
              -a,
              -0.24,
            ),
          );
        }
        // LOD uses one irregular scalloped whorl per tier
        loFol.push(
          createOrganicFoliageLobe(tierR * 0.72, 1.05, 0.58, 1.05, 0, t * 13 + 3, NEEDLE_D, NEEDLE_L, new THREE.Vector3(0, y, 0), t * 0.5),
        );
      }
      // Tapered feathery leader tip
      hiFol.push(createOrganicFoliageLobe(0.55, 0.72, 1.68, 0.72, 1, 99, NEEDLE_M, NEEDLE_L, new THREE.Vector3(0, 8.72, 0)));
      loFol.push(createOrganicFoliageLobe(0.55, 0.78, 1.6, 0.78, 0, 99, NEEDLE_M, NEEDLE_L, new THREE.Vector3(0, 8.65, 0)));
      break;
    }

    case 'maple': {
      // Stately European Maple: smooth gray-brown forked trunk, rich green-to-amber-gold dappled crown
      const BARK_D = 0x4a4038;
      const BARK_L = 0x736659;
      const FOL_D = 0x3b6334;
      const FOL_M = 0x6d8e3e;
      const FOL_TOP = 0xc59a3e;
      canopyHeightM = 7.4;
      canopyRadiusM = 3.0;

      addRootFlare(0.36, 4, BARK_D, BARK_L);
      const m0 = new THREE.Vector3(0, -0.05, 0);
      const m1 = new THREE.Vector3(0.05, 2.35, 0.03);
      hiTrunk.push(createBranchSegment(m0, m1, 0.36, 0.25, 7, BARK_D, BARK_L, 1));
      loTrunk.push(createBranchSegment(m0, m1, 0.35, 0.24, 5, BARK_D, BARK_L, 1));

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.15;
        const reach = 1.45 + rng() * 0.65;
        const tip = new THREE.Vector3(Math.cos(a) * reach, 4.35 + rng() * 0.95, Math.sin(a) * reach);
        hiTrunk.push(createBranchSegment(m1, tip, 0.16, 0.075, 5, BARK_D, BARK_L, 10 + i));
        hiFol.push(
          createOrganicFoliageLobe(1.32, 1.18, 0.92, 1.15, 1, 20 + i, FOL_D, i % 2 === 0 ? FOL_TOP : FOL_M, tip, a),
        );
        if (i % 2 === 0) {
          loFol.push(createOrganicFoliageLobe(1.52, 1.18, 0.95, 1.15, 0, 20 + i, FOL_D, FOL_TOP, tip, a));
        }
      }
      hiFol.push(
        createOrganicFoliageLobe(1.58, 1.15, 0.96, 1.15, 1, 81, FOL_M, FOL_TOP, new THREE.Vector3(0, 6.05, 0)),
        createOrganicFoliageLobe(1.12, 1.08, 0.88, 1.05, 1, 82, FOL_M, 0xd8a848, new THREE.Vector3(0.45, 6.65, -0.35)),
      );
      loFol.push(createOrganicFoliageLobe(1.65, 1.18, 1.0, 1.18, 0, 81, FOL_D, FOL_TOP, new THREE.Vector3(0, 6.1, 0)));
      break;
    }

    case 'poplar': {
      // Tall columnar European Lombardy Poplar: steep ascending limbs, narrow ruffled vertical foliage spire
      const BARK_D = 0x4d4740;
      const BARK_L = 0x766e64;
      const FOL_D = 0x385e34;
      const FOL_L = 0x7da34c;
      canopyHeightM = 10.6;
      canopyRadiusM = 1.65;

      addRootFlare(0.28, 3, BARK_D, BARK_L);
      hiTrunk.push(createBranchSegment(new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0, 8.8, 0), 0.28, 0.08, 6, BARK_D, BARK_L, 1));
      loTrunk.push(createBranchSegment(new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0, 8.6, 0), 0.26, 0.09, 4, BARK_D, BARK_L, 1));

      for (let k = 0; k < 10; k++) {
        const frac = k / 9;
        const y = 2.0 + frac * 7.6;
        const rad = Math.sin(frac * Math.PI * 0.88 + 0.15) * 1.12 + 0.32;
        const a = k * 2.1;
        const off = new THREE.Vector3(Math.cos(a) * rad * 0.42, y, Math.sin(a) * rad * 0.42);
        if (k < 6) {
          hiTrunk.push(createBranchSegment(new THREE.Vector3(0, y - 0.8, 0), off, 0.07, 0.025, 4, BARK_D, BARK_L, 10 + k));
        }
        hiFol.push(
          createOrganicFoliageLobe(rad * 0.85, 0.92, 1.52, 0.92, 1, 30 + k, FOL_D, FOL_L, off, a),
        );
        if (k % 2 === 0) {
          loFol.push(createOrganicFoliageLobe(rad * 0.95, 0.95, 1.58, 0.95, 0, 30 + k, FOL_D, FOL_L, off, a));
        }
      }
      hiFol.push(createOrganicFoliageLobe(0.74, 0.78, 1.85, 0.78, 1, 95, FOL_D, FOL_L, new THREE.Vector3(0, 9.9, 0)));
      loFol.push(createOrganicFoliageLobe(0.78, 0.8, 1.8, 0.8, 0, 95, FOL_D, FOL_L, new THREE.Vector3(0, 9.8, 0)));
      break;
    }

    case 'willow': {
      // Riverside Weeping Willow: thick leaning gnarled trunk, arching arms, cascading weeping frond curtains!
      const BARK_D = 0x3c3428;
      const BARK_L = 0x625742;
      const FOL_D = 0x456b3a;
      const FOL_L = 0x8eb45b;
      canopyHeightM = 6.9;
      canopyRadiusM = 3.5;

      addRootFlare(0.46, 5, BARK_D, BARK_L);
      const w0 = new THREE.Vector3(0, -0.06, 0);
      const w1 = new THREE.Vector3(0.32, 1.5, 0.14);
      const w2 = new THREE.Vector3(0.46, 3.0, 0.22);
      hiTrunk.push(
        createBranchSegment(w0, w1, 0.46, 0.36, 7, BARK_D, BARK_L, 1),
        createBranchSegment(w1, w2, 0.36, 0.27, 7, BARK_D, BARK_L, 2),
      );
      loTrunk.push(createBranchSegment(w0, w2, 0.44, 0.25, 5, BARK_D, BARK_L, 1));

      // 6 sweeping arching boughs + 14 hanging tapered weeping curtains!
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.2;
        const reach = 2.05 + rng() * 0.65;
        const archMid = new THREE.Vector3(w2.x + Math.cos(a) * reach * 0.6, 4.45 + rng() * 0.5, w2.z + Math.sin(a) * reach * 0.6);
        const archTip = new THREE.Vector3(w2.x + Math.cos(a) * reach, 3.9 + rng() * 0.4, w2.z + Math.sin(a) * reach);
        hiTrunk.push(
          createBranchSegment(w2, archMid, 0.18, 0.11, 5, BARK_D, BARK_L, 10 + i),
          createBranchSegment(archMid, archTip, 0.11, 0.05, 4, BARK_D, BARK_L, 20 + i),
        );
        // Upper dome cushion
        hiFol.push(createOrganicFoliageLobe(1.22, 1.2, 0.72, 1.12, 1, 30 + i, FOL_D, FOL_L, archMid.clone().add(new THREE.Vector3(0, 0.65, 0)), a));

        // Pair of hanging weeping frond curtains draping down toward ground/water!
        for (const sub of [-0.32, 0.32]) {
          const ca = a + sub;
          const dist = reach * (0.85 + Math.abs(sub) * 0.4);
          const drapeH = 2.4 + rng() * 1.1;
          const drape = new THREE.CylinderGeometry(0.42, 0.14, drapeH, 5, 1);
          drape.scale(1.0, 1.0, 0.48);
          drape.rotateY(-ca);
          drape.translate(
            w2.x + Math.cos(ca) * dist,
            archTip.y - drapeH * 0.42,
            w2.z + Math.sin(ca) * dist,
          );
          hiFol.push(gradientPaintGeometry(drape, FOL_D, FOL_L, i * 10 + (sub > 0 ? 1 : 2), 0.09));
        }

        loFol.push(
          createOrganicFoliageLobe(1.42, 1.0, 1.65, 1.0, 0, 30 + i, FOL_D, FOL_L, new THREE.Vector3(archTip.x * 0.9, 3.3, archTip.z * 0.9), a),
        );
      }
      hiFol.push(createOrganicFoliageLobe(1.65, 1.32, 0.75, 1.28, 1, 88, FOL_D, FOL_L, new THREE.Vector3(0.4, 5.55, 0.2)));
      loFol.push(createOrganicFoliageLobe(1.75, 1.32, 0.85, 1.28, 0, 88, FOL_D, FOL_L, new THREE.Vector3(0.4, 5.4, 0.2)));
      break;
    }

    case 'blossom': {
      // Flowering Sakura/Apple Blossom Tree: dark sculptural limbs + soft pink/cream watercolor blossom clouds!
      const BARK_D = 0x3b2622;
      const BARK_L = 0x5c3e36;
      const PETAL_SHADOW = 0xc97b93;
      const PETAL_MID = 0xf2b7c7;
      const PETAL_TOP = 0xfff0f3;
      canopyHeightM = 6.2;
      canopyRadiusM = 2.9;

      addRootFlare(0.32, 4, BARK_D, BARK_L);
      const b0 = new THREE.Vector3(0, -0.05, 0);
      const b1 = new THREE.Vector3(-0.14, 1.45, 0.08);
      const b2 = new THREE.Vector3(0.06, 2.65, -0.06);
      hiTrunk.push(
        createBranchSegment(b0, b1, 0.32, 0.24, 7, BARK_D, BARK_L, 1),
        createBranchSegment(b1, b2, 0.24, 0.18, 6, BARK_D, BARK_L, 2),
      );
      loTrunk.push(createBranchSegment(b0, b2, 0.3, 0.17, 5, BARK_D, BARK_L, 1));

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.35;
        const reach = 1.55 + rng() * 0.65;
        const tip = new THREE.Vector3(Math.cos(a) * reach, 3.65 + rng() * 0.85, Math.sin(a) * reach);
        hiTrunk.push(createBranchSegment(b2, tip, 0.14, 0.055, 5, BARK_D, BARK_L, 10 + i));
        hiFol.push(
          createOrganicFoliageLobe(1.18, 1.24, 0.72, 1.15, 1, 20 + i, PETAL_SHADOW, i % 2 === 0 ? PETAL_TOP : PETAL_MID, tip, a),
        );
        if (i % 2 === 0) {
          loFol.push(createOrganicFoliageLobe(1.38, 1.22, 0.78, 1.18, 0, 20 + i, PETAL_SHADOW, PETAL_TOP, tip, a));
        }
      }
      hiFol.push(
        createOrganicFoliageLobe(1.48, 1.26, 0.78, 1.2, 1, 71, PETAL_SHADOW, PETAL_TOP, new THREE.Vector3(0.05, 5.05, -0.05)),
        createOrganicFoliageLobe(1.06, 1.18, 0.68, 1.12, 1, 72, PETAL_MID, PETAL_TOP, new THREE.Vector3(-0.55, 5.45, 0.35)),
      );
      loFol.push(createOrganicFoliageLobe(1.56, 1.25, 0.85, 1.2, 0, 71, PETAL_SHADOW, PETAL_TOP, new THREE.Vector3(0, 5.0, 0)));
      break;
    }

    case 'autumn': {
      // Painterly Autumn Beech/Oak: spreading dark limbs crowned with fiery ochre, burnt orange & crimson foliage!
      const BARK_D = 0x3c2c22;
      const BARK_L = 0x624b3a;
      const AUT_CRIMSON = 0x993424;
      const AUT_ORANGE = 0xd66b2b;
      const AUT_GOLD = 0xe8b544;
      canopyHeightM = 7.4;
      canopyRadiusM = 3.1;

      addRootFlare(0.38, 4, BARK_D, BARK_L);
      const a0 = new THREE.Vector3(0, -0.05, 0);
      const a1 = new THREE.Vector3(-0.08, 2.45, 0.06);
      hiTrunk.push(createBranchSegment(a0, a1, 0.38, 0.26, 7, BARK_D, BARK_L, 1));
      loTrunk.push(createBranchSegment(a0, a1, 0.36, 0.24, 5, BARK_D, BARK_L, 1));

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.1;
        const reach = 1.65 + rng() * 0.65;
        const tip = new THREE.Vector3(Math.cos(a) * reach, 4.2 + rng() * 1.05, Math.sin(a) * reach);
        hiTrunk.push(createBranchSegment(a1, tip, 0.17, 0.075, 5, BARK_D, BARK_L, 10 + i));
        const botH = i % 2 === 0 ? AUT_CRIMSON : AUT_ORANGE;
        const topH = i % 3 === 0 ? AUT_GOLD : AUT_ORANGE;
        hiFol.push(createOrganicFoliageLobe(1.34, 1.22, 0.84, 1.15, 1, 30 + i, botH, topH, tip, a));
        if (i % 2 === 0) {
          loFol.push(createOrganicFoliageLobe(1.52, 1.22, 0.88, 1.18, 0, 30 + i, AUT_CRIMSON, AUT_GOLD, tip, a));
        }
      }
      hiFol.push(
        createOrganicFoliageLobe(1.62, 1.22, 0.88, 1.2, 1, 85, AUT_CRIMSON, AUT_GOLD, new THREE.Vector3(0, 6.05, 0)),
        createOrganicFoliageLobe(1.18, 1.14, 0.82, 1.12, 1, 86, AUT_ORANGE, AUT_GOLD, new THREE.Vector3(0.52, 6.55, 0.28)),
      );
      loFol.push(createOrganicFoliageLobe(1.7, 1.22, 0.92, 1.2, 0, 85, AUT_CRIMSON, AUT_GOLD, new THREE.Vector3(0, 6.0, 0)));
      break;
    }

    case 'snow_conifer': {
      // Alpine Snow-Laden Spruce: dark frost-dusted bough whorls topped with sculpted winter snow pillows!
      const BARK_D = 0x2e2522;
      const BARK_L = 0x4c413b;
      const PINE_ICE = 0x1e3c3c;
      const PINE_MID = 0x355b56;
      const SNOW_SHADE = 0xc5d8e6;
      const SNOW_BRIGHT = 0xf4f9fc;
      canopyHeightM = 8.9;
      canopyRadiusM = 2.55;

      addRootFlare(0.32, 4, BARK_D, BARK_L);
      hiTrunk.push(createBranchSegment(new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0, 8.2, 0), 0.32, 0.06, 7, BARK_D, BARK_L, 1));
      loTrunk.push(createBranchSegment(new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0, 8.0, 0), 0.3, 0.07, 5, BARK_D, BARK_L, 1));

      const tiers = 5;
      for (let t = 0; t < tiers; t++) {
        const frac = t / (tiers - 1);
        const y = 1.6 + frac * 5.8;
        const tierR = THREE.MathUtils.lerp(2.25, 0.72, Math.pow(frac, 0.86));
        const boughs = t < 3 ? 5 : 4;
        for (let b = 0; b < boughs; b++) {
          const a = (b / boughs) * Math.PI * 2 + t * 0.7;
          const bTip = new THREE.Vector3(Math.cos(a) * tierR * 0.76, y - 0.32 * (1 - frac), Math.sin(a) * tierR * 0.76);
          if (t < 3) {
            hiTrunk.push(createBranchSegment(new THREE.Vector3(0, y + 0.14, 0), bTip, 0.075, 0.03, 4, BARK_D, BARK_L, t * 10 + b));
          }
          // Deep blue-pine underside spray
          hiFol.push(
            createOrganicFoliageLobe(tierR * 0.42, 1.32, 0.46, 0.82, 0, t * 19 + b, PINE_ICE, PINE_MID, bTip, -a, -0.26),
          );
          // Sculpted snow pillow resting atop each bough!
          hiFol.push(
            createOrganicFoliageLobe(
              tierR * 0.34,
              1.25,
              0.34,
              0.76,
              0,
              t * 29 + b,
              SNOW_SHADE,
              SNOW_BRIGHT,
              bTip.clone().add(new THREE.Vector3(0, 0.24, 0)),
              -a,
              -0.22,
            ),
          );
        }
        loFol.push(
          createOrganicFoliageLobe(tierR * 0.74, 1.05, 0.56, 1.05, 0, t * 11, PINE_ICE, SNOW_BRIGHT, new THREE.Vector3(0, y, 0), t * 0.4),
        );
      }
      hiFol.push(
        createOrganicFoliageLobe(0.56, 0.78, 1.55, 0.78, 1, 91, PINE_MID, SNOW_BRIGHT, new THREE.Vector3(0, 8.32, 0)),
      );
      loFol.push(
        createOrganicFoliageLobe(0.58, 0.82, 1.5, 0.82, 0, 91, PINE_MID, SNOW_BRIGHT, new THREE.Vector3(0, 8.25, 0)),
      );
      break;
    }
  }

  return {
    species,
    highTrunk: mergePartsSafe(hiTrunk, 0x563d28),
    highFoliage: mergePartsSafe(hiFol, 0x4b773c),
    lodTrunk: mergePartsSafe(loTrunk, 0x563d28),
    lodFoliage: mergePartsSafe(loFol, 0x4b773c),
    canopyHeightM,
    canopyRadiusM,
  };
}

// ---------------------------------------------------------------------------
// 10 Natural Ground-Cover & Micro-Flora Geometry Builders
// ---------------------------------------------------------------------------
export function buildGroundFloraGeometry(floraType: GroundFloraType): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rng = makeRng(hashStr(`flora56_${floraType}`));

  switch (floraType) {
    case 'grass_tuft': {
      // 8 crossed arching grass blades with rich root-to-tip watercolor gradient
      const count = 8;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + rng() * 0.35;
        const h = 0.36 + rng() * 0.24;
        const lean = 0.26 + rng() * 0.22;
        const blade = new THREE.ConeGeometry(0.055, h, 3);
        blade.scale(1.0, 1.0, 0.35);
        blade.rotateZ(lean);
        blade.rotateY(a);
        blade.translate(Math.cos(a) * 0.08, h * 0.46, Math.sin(a) * 0.08);
        parts.push(gradientPaintGeometry(blade, 0x2f5429, 0x89ab4f, i + 1, 0.08));
      }
      break;
    }

    case 'wildflowers': {
      // Lush green leaf tuft + 5 slender stems topped with colorful watercolor flower heads
      const flowerColors = [0xe86b7f, 0xf2c94c, 0x6c8fe0, 0xf7f2e6, 0xdf584b];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const leaf = new THREE.ConeGeometry(0.06, 0.32, 3);
        leaf.rotateZ(0.45);
        leaf.rotateY(a);
        leaf.translate(Math.cos(a) * 0.09, 0.14, Math.sin(a) * 0.09);
        parts.push(gradientPaintGeometry(leaf, 0x2f572b, 0x6b9342, i));
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        const r = 0.14 + rng() * 0.14;
        const h = 0.42 + rng() * 0.18;
        const sx = Math.cos(a) * r;
        const sz = Math.sin(a) * r;
        parts.push(
          createBranchSegment(
            new THREE.Vector3(sx * 0.4, 0, sz * 0.4),
            new THREE.Vector3(sx, h, sz),
            0.014,
            0.01,
            4,
            0x36602d,
            0x6a9644,
            i + 10,
          ),
        );
        const blossom = new THREE.DodecahedronGeometry(0.085, 0);
        blossom.scale(1.1, 0.65, 1.1);
        blossom.translate(sx, h + 0.03, sz);
        const col = flowerColors[i % flowerColors.length];
        parts.push(gradientPaintGeometry(blossom, col, 0xfff8e8, i + 20, 0.05));
      }
      break;
    }

    case 'shrub': {
      // Multi-lobe organic leafy hedgerow/woodland shrub with woody stems visible underneath
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        parts.push(
          createBranchSegment(
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(Math.cos(a) * 0.25, 0.38, Math.sin(a) * 0.25),
            0.045,
            0.025,
            4,
            0x453020,
            0x614630,
            i,
          ),
        );
      }
      const lobes: Array<[number, number, number, number]> = [
        [0, 0.48, 0, 0.56],
        [-0.36, 0.38, 0.22, 0.44],
        [0.38, 0.4, -0.18, 0.46],
        [0.12, 0.42, 0.36, 0.4],
        [-0.22, 0.36, -0.34, 0.38],
      ];
      for (let i = 0; i < lobes.length; i++) {
        const [lx, ly, lz, lr] = lobes[i];
        parts.push(
          createOrganicFoliageLobe(
            lr,
            1.12,
            0.85,
            1.08,
            0,
            i * 5 + 3,
            0x2b4d2b,
            0x6c9648,
            new THREE.Vector3(lx, ly, lz),
            i * 0.9,
          ),
        );
      }
      break;
    }

    case 'fern': {
      // Radial rosette of 7 arched woodland fern fronds dipping outward
      const fronds = 7;
      for (let i = 0; i < fronds; i++) {
        const a = (i / fronds) * Math.PI * 2 + rng() * 0.2;
        const len = 0.62 + rng() * 0.22;
        const f1 = new THREE.BoxGeometry(0.16, 0.02, len * 0.55);
        f1.rotateX(-0.42);
        f1.translate(0, 0.18, len * 0.24);
        f1.rotateY(a);
        const f2 = new THREE.ConeGeometry(0.11, len * 0.55, 3);
        f2.scale(1.2, 1.0, 0.22);
        f2.rotateX(Math.PI / 2 + 0.16);
        f2.translate(0, 0.24, len * 0.66);
        f2.rotateY(a);
        parts.push(
          gradientPaintGeometry(f1, 0x264b24, 0x56873b, i),
          gradientPaintGeometry(f2, 0x3f7130, 0x8ab052, i + 10),
        );
      }
      break;
    }

    case 'moss_patch': {
      // Velvety sculpted multi-cushion moss mounds hugging ground & stone edges
      const cushions: Array<[number, number, number, number, number]> = [
        [0, 0.06, 0, 0.58, 0.16],
        [0.42, 0.04, 0.24, 0.36, 0.12],
        [-0.38, 0.05, -0.2, 0.42, 0.14],
        [0.14, 0.05, -0.38, 0.34, 0.11],
      ];
      for (let i = 0; i < cushions.length; i++) {
        const [mx, my, mz, mr, mh] = cushions[i];
        parts.push(
          createOrganicFoliageLobe(
            mr,
            1.15,
            mh / mr,
            1.05,
            0,
            i * 7 + 1,
            0x36572b,
            0x799f44,
            new THREE.Vector3(mx, my, mz),
            i * 1.1,
          ),
        );
      }
      break;
    }

    case 'ivy_cluster': {
      // Climbing / draping wall & ruin ivy vine curtain with clustered emerald leaves
      for (let s = 0; s < 3; s++) {
        const sx = (s - 1) * 0.32;
        parts.push(
          createBranchSegment(
            new THREE.Vector3(sx, 0, 0),
            new THREE.Vector3(sx + (s % 2 === 0 ? 0.12 : -0.1), 1.55 + rng() * 0.45, 0.04),
            0.025,
            0.012,
            4,
            0x364427,
            0x4c5f32,
            s,
          ),
        );
      }
      for (let i = 0; i < 11; i++) {
        const frac = i / 10;
        const lx = (rng() - 0.5) * 0.92;
        const ly = 0.16 + frac * 1.65;
        const lz = 0.06 + rng() * 0.08;
        parts.push(
          createOrganicFoliageLobe(
            0.18 + rng() * 0.09,
            1.15,
            0.88,
            0.42,
            0,
            i * 3 + 2,
            0x234526,
            0x54853f,
            new THREE.Vector3(lx, ly, lz),
            rng() * 0.8,
          ),
        );
      }
      break;
    }

    case 'natural_rock': {
      // Sculpted faceted multi-boulder cluster with weathered stone & mossy top tint
      const rocks: Array<[number, number, number, number, number, number]> = [
        [0, 0.24, 0, 0.56, 0.44, 0.48],
        [0.44, 0.14, 0.22, 0.34, 0.26, 0.3],
        [-0.36, 0.12, -0.24, 0.28, 0.22, 0.26],
      ];
      for (let i = 0; i < rocks.length; i++) {
        const [rx, ry, rz, sx, sy, sz] = rocks[i];
        const g = new THREE.DodecahedronGeometry(1, 0);
        g.scale(sx, sy, sz);
        g.rotateY(i * 1.4);
        g.rotateZ((i - 1) * 0.18);
        g.translate(rx, ry, rz);
        parts.push(gradientPaintGeometry(g, 0x5c5b58, 0x999890, i * 11, 0.07));
      }
      break;
    }

    case 'tree_roots': {
      // Gnarled radiating surface roots hugging mature tree trunks & woodland floors
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + rng() * 0.35;
        const len = 0.85 + rng() * 0.45;
        const mid = new THREE.Vector3(Math.cos(a) * len * 0.48, 0.14 + rng() * 0.06, Math.sin(a) * len * 0.48);
        const end = new THREE.Vector3(Math.cos(a + 0.18) * len, -0.04, Math.sin(a + 0.18) * len);
        parts.push(
          createBranchSegment(new THREE.Vector3(0, 0.18, 0), mid, 0.11, 0.07, 5, 0x3d2c1e, 0x624a34, i),
          createBranchSegment(mid, end, 0.07, 0.025, 4, 0x3d2c1e, 0x57422e, i + 10),
        );
      }
      break;
    }

    case 'fallen_leaves': {
      // Painterly scattered carpet of curved autumn/park leaves on the ground
      const leafHexes = [0xc97b32, 0xae462c, 0xdca944, 0x8e5630, 0xc3652e];
      for (let i = 0; i < 12; i++) {
        const a = rng() * Math.PI * 2;
        const r = rng() * 0.85;
        const leaf = new THREE.BoxGeometry(0.14 + rng() * 0.08, 0.015, 0.1 + rng() * 0.06);
        leaf.rotateY(rng() * Math.PI);
        leaf.rotateX((rng() - 0.5) * 0.25);
        leaf.translate(Math.cos(a) * r, 0.025, Math.sin(a) * r);
        const hex = leafHexes[i % leafHexes.length];
        parts.push(gradientPaintGeometry(leaf, hex, 0xe8bc5b, i + 3, 0.06));
      }
      break;
    }

    case 'reeds': {
      // Tall swaying water-edge sedge blades + dark velvety cattail heads!
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + rng() * 0.3;
        const r = 0.06 + rng() * 0.26;
        const h = 1.05 + rng() * 0.55;
        const blade = new THREE.ConeGeometry(0.036, h, 3);
        blade.rotateZ(0.08 + rng() * 0.12);
        blade.rotateY(a);
        blade.translate(Math.cos(a) * r, h * 0.48, Math.sin(a) * r);
        parts.push(gradientPaintGeometry(blade, 0x33532a, 0x8ea34c, i));
      }
      // 3 signature brown cattail stalks
      for (let c = 0; c < 3; c++) {
        const a = (c / 3) * Math.PI * 2 + 0.5;
        const rx = Math.cos(a) * 0.14;
        const rz = Math.sin(a) * 0.14;
        const sh = 1.25 + c * 0.14;
        parts.push(
          createBranchSegment(new THREE.Vector3(rx, 0, rz), new THREE.Vector3(rx * 1.3, sh, rz * 1.3), 0.015, 0.012, 4, 0x3b582c, 0x6b823c, c),
        );
        const head = new THREE.CylinderGeometry(0.036, 0.036, 0.24, 6);
        head.translate(rx * 1.28, sh - 0.16, rz * 1.28);
        parts.push(gradientPaintGeometry(head, 0x452a1b, 0x6b432b, c + 12));
      }
      break;
    }
  }

  return mergePartsSafe(parts, 0x4d783d);
}

// ---------------------------------------------------------------------------
// GPU Wind-Sway Vertex Shader Injection (onBeforeCompile — Zero CPU Overhead)
// ---------------------------------------------------------------------------
function attachWindSwayShader(
  mat: THREE.MeshStandardMaterial,
  windUniforms: WindUniformState,
  config: {
    key: string;
    baseY: number;
    height: number;
    amp: number;
    freq: number;
  },
): void {
  mat.customProgramCacheKey = () => `ardenna_wind_${config.key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.uniforms.uWindDir = windUniforms.uWindDir;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform float uWindStrength;
uniform vec2 uWindDir;
`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec2 ardennaWindAnchor = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
#else
  vec2 ardennaWindAnchor = vec2(modelMatrix[3][0], modelMatrix[3][2]);
#endif
float ardennaSwayT = clamp((transformed.y - ${config.baseY.toFixed(2)}) / ${config.height.toFixed(2)}, 0.0, 1.0);
float ardennaBend = ardennaSwayT * ardennaSwayT;
float ardennaPhase = uTime * ${config.freq.toFixed(2)} + ardennaWindAnchor.x * 0.23 + ardennaWindAnchor.y * 0.29;
float ardennaGust = sin(ardennaPhase) + 0.35 * sin(ardennaPhase * 2.17 + transformed.x * 1.2 + transformed.z * 0.9);
float ardennaFlutter = sin(uTime * ${(config.freq * 2.6).toFixed(2)} + transformed.x * 3.1 + transformed.z * 2.7 + ardennaWindAnchor.x) * 0.16 * ardennaSwayT;
transformed.x += (uWindDir.x * ardennaGust + ardennaFlutter) * uWindStrength * ${config.amp.toFixed(3)} * ardennaBend;
transformed.z += (uWindDir.y * ardennaGust - ardennaFlutter * 0.8) * uWindStrength * ${config.amp.toFixed(3)} * ardennaBend;
`,
      );
  };
}

// ---------------------------------------------------------------------------
// Biome-Specific Species Palettes (All 13 Maps!)
// ---------------------------------------------------------------------------
interface BiomeBotanicalProfile {
  inMapTrees: BotanicalTreeSpecies[];
  perimeterTrees: BotanicalTreeSpecies[];
  waterEdgeTrees: BotanicalTreeSpecies[];
  floraPool: GroundFloraType[];
  inMapTreeBudget: number;
  perimeterTreeBudget: number;
  floraBudget: number;
  hasIvy: boolean;
  hasReeds: boolean;
  hasFallenLeaves: boolean;
  snowyRocks: boolean;
}

function getBiomeBotanicalProfile(theme: MissionTheme, missionId: string): BiomeBotanicalProfile {
  if (missionId === 'sp_schwarzwald_tanks') {
    // Dense Black Forest woodland showcase
    return {
      inMapTrees: ['spruce', 'pine', 'oak', 'birch', 'maple', 'autumn'],
      perimeterTrees: ['spruce', 'pine', 'oak', 'birch', 'autumn', 'maple'],
      waterEdgeTrees: ['willow', 'birch'],
      floraPool: ['grass_tuft', 'fern', 'moss_patch', 'wildflowers', 'shrub', 'natural_rock', 'tree_roots', 'fallen_leaves'],
      inMapTreeBudget: 48,
      perimeterTreeBudget: 112,
      floraBudget: 165,
      hasIvy: false,
      hasReeds: true,
      hasFallenLeaves: true,
      snowyRocks: false,
    };
  }

  switch (theme) {
    case 'valley_bridge':
      return {
        inMapTrees: ['oak', 'birch', 'maple', 'blossom', 'poplar', 'autumn'],
        perimeterTrees: ['oak', 'birch', 'pine', 'spruce', 'maple', 'poplar'],
        waterEdgeTrees: ['willow', 'birch'],
        floraPool: ['grass_tuft', 'wildflowers', 'shrub', 'fern', 'moss_patch', 'natural_rock', 'tree_roots', 'fallen_leaves'],
        inMapTreeBudget: 36,
        perimeterTreeBudget: 86,
        floraBudget: 145,
        hasIvy: true,
        hasReeds: true,
        hasFallenLeaves: true,
        snowyRocks: false,
      };
    case 'brul_city':
      return {
        inMapTrees: ['blossom', 'oak', 'maple', 'birch', 'poplar', 'autumn'],
        perimeterTrees: ['oak', 'maple', 'poplar', 'birch', 'pine', 'blossom'],
        waterEdgeTrees: ['willow', 'birch'],
        floraPool: ['shrub', 'wildflowers', 'grass_tuft', 'fallen_leaves', 'moss_patch'],
        inMapTreeBudget: 24,
        perimeterTreeBudget: 54,
        floraBudget: 95,
        hasIvy: true,
        hasReeds: false,
        hasFallenLeaves: true,
        snowyRocks: false,
      };
    case 'osthaven_urban':
      return {
        inMapTrees: ['poplar', 'oak', 'maple', 'blossom', 'autumn', 'birch'],
        perimeterTrees: ['pine', 'poplar', 'oak', 'birch', 'spruce'],
        waterEdgeTrees: ['willow', 'poplar'],
        floraPool: ['shrub', 'grass_tuft', 'wildflowers', 'moss_patch', 'fallen_leaves', 'natural_rock'],
        inMapTreeBudget: 22,
        perimeterTreeBudget: 52,
        floraBudget: 95,
        hasIvy: true,
        hasReeds: true,
        hasFallenLeaves: true,
        snowyRocks: false,
      };
    case 'eisengrad_capital':
      return {
        inMapTrees: ['poplar', 'maple', 'oak', 'blossom', 'autumn'],
        perimeterTrees: ['poplar', 'oak', 'maple', 'pine', 'spruce'],
        waterEdgeTrees: ['willow', 'poplar'],
        floraPool: ['shrub', 'wildflowers', 'grass_tuft', 'fallen_leaves'],
        inMapTreeBudget: 24,
        perimeterTreeBudget: 50,
        floraBudget: 88,
        hasIvy: true,
        hasReeds: false,
        hasFallenLeaves: true,
        snowyRocks: false,
      };
    case 'verden_night':
      return {
        inMapTrees: ['autumn', 'spruce', 'oak', 'poplar', 'birch'],
        perimeterTrees: ['spruce', 'pine', 'oak', 'autumn', 'poplar'],
        waterEdgeTrees: ['willow', 'birch'],
        floraPool: ['grass_tuft', 'fern', 'moss_patch', 'shrub', 'fallen_leaves', 'natural_rock'],
        inMapTreeBudget: 20,
        perimeterTreeBudget: 54,
        floraBudget: 90,
        hasIvy: true,
        hasReeds: true,
        hasFallenLeaves: true,
        snowyRocks: false,
      };
    case 'foundry_dusk':
      return {
        inMapTrees: ['autumn', 'pine', 'birch', 'poplar'],
        perimeterTrees: ['pine', 'spruce', 'autumn', 'oak'],
        waterEdgeTrees: ['willow', 'birch'],
        floraPool: ['grass_tuft', 'natural_rock', 'shrub', 'fallen_leaves', 'moss_patch'],
        inMapTreeBudget: 14,
        perimeterTreeBudget: 44,
        floraBudget: 72,
        hasIvy: false,
        hasReeds: false,
        hasFallenLeaves: true,
        snowyRocks: false,
      };
    case 'harbor_coast':
      return {
        inMapTrees: ['pine', 'oak', 'poplar', 'birch', 'blossom'],
        perimeterTrees: ['pine', 'spruce', 'oak', 'poplar'],
        waterEdgeTrees: ['willow', 'pine'],
        floraPool: ['grass_tuft', 'shrub', 'natural_rock', 'wildflowers', 'moss_patch'],
        inMapTreeBudget: 18,
        perimeterTreeBudget: 46,
        floraBudget: 105,
        hasIvy: false,
        hasReeds: true,
        hasFallenLeaves: false,
        snowyRocks: false,
      };
    case 'alpine_snow':
      return {
        inMapTrees: ['snow_conifer', 'spruce', 'pine'],
        perimeterTrees: ['snow_conifer', 'spruce', 'pine'],
        waterEdgeTrees: ['snow_conifer', 'spruce'],
        floraPool: ['natural_rock', 'moss_patch', 'shrub', 'tree_roots', 'grass_tuft'],
        inMapTreeBudget: 36,
        perimeterTreeBudget: 96,
        floraBudget: 100,
        hasIvy: false,
        hasReeds: false,
        hasFallenLeaves: false,
        snowyRocks: true,
      };
    case 'aether_ruins':
      return {
        inMapTrees: ['oak', 'willow', 'birch', 'maple', 'blossom', 'autumn'],
        perimeterTrees: ['oak', 'pine', 'spruce', 'birch', 'willow'],
        waterEdgeTrees: ['willow', 'oak'],
        floraPool: ['fern', 'moss_patch', 'wildflowers', 'grass_tuft', 'shrub', 'natural_rock', 'tree_roots', 'fallen_leaves'],
        inMapTreeBudget: 38,
        perimeterTreeBudget: 84,
        floraBudget: 165,
        hasIvy: true,
        hasReeds: true,
        hasFallenLeaves: true,
        snowyRocks: false,
      };
    case 'iron_bastion':
      return {
        inMapTrees: ['pine', 'spruce', 'autumn', 'oak'],
        perimeterTrees: ['spruce', 'pine', 'snow_conifer', 'oak'],
        waterEdgeTrees: ['pine', 'spruce'],
        floraPool: ['natural_rock', 'grass_tuft', 'shrub', 'moss_patch', 'tree_roots'],
        inMapTreeBudget: 16,
        perimeterTreeBudget: 56,
        floraBudget: 86,
        hasIvy: false,
        hasReeds: false,
        hasFallenLeaves: false,
        snowyRocks: false,
      };
    case 'naval_dreadnought':
    case 'sky_airship':
    default:
      return {
        inMapTrees: [],
        perimeterTrees: [],
        waterEdgeTrees: [],
        floraPool: [],
        inMapTreeBudget: 0,
        perimeterTreeBudget: 0,
        floraBudget: 0,
        hasIvy: false,
        hasReeds: false,
        hasFallenLeaves: false,
        snowyRocks: false,
      };
  }
}

// ---------------------------------------------------------------------------
// Deterministic Botanical Layout Planner (All 13 Maps)
// ---------------------------------------------------------------------------
function buildLocalClearance(
  mission: Pick<
    BattleState | MissionConfig,
    'width' | 'height' | 'obstacles' | 'camps' | 'roads'
  > & {
    playerSpawns?: { x: number; y: number }[];
    enemies?: { x: number; y: number }[];
    units?: { x: number; y: number }[];
    secrets?: { x: number; y: number }[];
  },
) {
  const spawns: { x: number; y: number }[] = [];
  if (mission.playerSpawns) for (const s of mission.playerSpawns) spawns.push({ x: s.x, y: s.y });
  if (mission.enemies) for (const e of mission.enemies) spawns.push({ x: e.x, y: e.y });
  if (mission.units) for (const u of mission.units) spawns.push({ x: u.x, y: u.y });

  const doorways: { x: number; y: number; r: number }[] = [];
  for (const obs of mission.obstacles) {
    if (obs.enterable) {
      const side = obs.doorSide ?? 'south';
      let dx = obs.x + obs.w * 0.5;
      let dy = obs.y + obs.h * 0.5;
      if (side === 'north') dy = obs.y - 16;
      else if (side === 'south') dy = obs.y + obs.h + 16;
      else if (side === 'west') dx = obs.x - 16;
      else dx = obs.x + obs.w + 16;
      doorways.push({ x: dx, y: dy, r: 48 });
    }
    if (obs.kind === 'ramp' || obs.kind === 'bridge') {
      doorways.push({
        x: obs.x + obs.w * 0.5,
        y: obs.y + obs.h * 0.5,
        r: Math.max(obs.w, obs.h) * 0.65 + 28,
      });
    }
  }

  const roadSegments: { ax: number; ay: number; bx: number; by: number; halfW: number }[] = [];
  for (const r of mission.roads ?? []) {
    const halfW = r.width * 0.5 + 14;
    for (let i = 0; i < r.points.length - 1; i++) {
      roadSegments.push({
        ax: r.points[i].x,
        ay: r.points[i].y,
        bx: r.points[i + 1].x,
        by: r.points[i + 1].y,
        halfW,
      });
    }
  }

  return {
    width: mission.width,
    height: mission.height,
    obstacles: mission.obstacles,
    spawns,
    camps: mission.camps.map((c) => ({ x: c.x, y: c.y, radius: c.radius })),
    secrets: (mission.secrets ?? []).map((s) => ({ x: s.x, y: s.y })),
    doorways,
    roadSegments,
    placed: [] as { x: number; y: number; rPx: number }[],
  };
}

export function planBotanicalVegetationForMap(
  mission: Pick<
    BattleState | MissionConfig,
    'width' | 'height' | 'theme' | 'obstacles' | 'camps' | 'roads' | 'districts'
  > & {
    id?: string;
    missionId?: string;
    playerSpawns?: { x: number; y: number }[];
    enemies?: { x: number; y: number }[];
    units?: { x: number; y: number }[];
    secrets?: { x: number; y: number }[];
  },
  sampleGroundY: (vx: number, vz: number) => number,
  quality: GraphicsQuality = 'high',
  densityMultiplier = 1.0,
): VegetationLayoutPlan {
  const missionId = mission.id ?? mission.missionId ?? mission.theme;
  const profile = getBiomeBotanicalProfile(mission.theme, missionId);
  if (profile.inMapTrees.length === 0 && profile.perimeterTrees.length === 0) {
    return { trees: [], flora: [], speciesPresent: [], floraPresent: [] };
  }

  const rng = makeRng(hashStr(`veg56_${missionId}_${mission.theme}`));
  const ctx = buildLocalClearance(mission);
  const baseDensity = quality === 'low' ? 0.58 : quality === 'medium' ? 0.82 : quality === 'ultra' ? 1.15 : 1.0;
  const density = Math.max(0.32, Math.min(1.35, baseDensity * densityMultiplier));

  const trees: TreePlacement[] = [];
  const flora: FloraPlacement[] = [];

  const tintVariation = (species: BotanicalTreeSpecies): number => {
    const palettes: Record<BotanicalTreeSpecies, number[]> = {
      oak: [0xffffff, 0xf2f8e8, 0xe8f2dc, 0xf6f0d8],
      birch: [0xffffff, 0xfbf6df, 0xf0f6e2],
      pine: [0xffffff, 0xeef5ef, 0xe6f0e8],
      spruce: [0xffffff, 0xeaf3ee, 0xe2ece8],
      maple: [0xffffff, 0xfff0dc, 0xf4f8e0, 0xfce4cc],
      poplar: [0xffffff, 0xf4f8e4, 0xebf3de],
      willow: [0xffffff, 0xf3f8e2, 0xeaf4e0],
      blossom: [0xffffff, 0xfff2f6, 0xffe8ee],
      autumn: [0xffffff, 0xffe8d2, 0xffeed6, 0xf8dcc8],
      snow_conifer: [0xffffff, 0xf0f7ff, 0xe8f2fc],
    };
    const arr = palettes[species];
    return arr[Math.floor(rng() * arr.length)];
  };

  const addTree = (
    species: BotanicalTreeSpecies,
    px: number,
    py: number,
    isPerimeter: boolean,
    scaleBase = 1.0,
  ): TreePlacement | null => {
    const clearRadiusM = isPerimeter ? 2.4 : 1.95;
    if (
      !isMapPointClearForDecor(ctx, px, py, clearRadiusM, {
        allowOutsideMap: isPerimeter,
        allowNearBuildingMarginPx: 14,
      })
    ) {
      return null;
    }
    const p3 = worldToThree(px, py, mission.width, mission.height);
    const gy = sampleGroundY(p3.x, p3.z);
    const scale = scaleBase * (0.96 + rng() * 0.56);
    const placement: TreePlacement = {
      species,
      x: p3.x,
      y: gy,
      z: p3.z,
      rotY: rng() * Math.PI * 2,
      scale,
      leanX: (rng() - 0.5) * 0.08,
      leanZ: (rng() - 0.5) * 0.08,
      tintHex: tintVariation(species),
      isPerimeter,
      mapX: px,
      mapY: py,
    };
    trees.push(placement);
    ctx.placed.push({ x: px, y: py, rPx: Math.max(18, clearRadiusM / BATTLE_SCALE) });

    // Naturally place gnarled roots & fallen leaves / ferns right around mature in-map trees!
    if (!isPerimeter) {
      if (species === 'oak' || species === 'willow' || species === 'pine' || species === 'autumn') {
        flora.push({
          floraType: 'tree_roots',
          x: p3.x,
          y: gy,
          z: p3.z,
          rotY: placement.rotY,
          scaleX: scale * 0.85,
          scaleY: scale * 0.78,
          scaleZ: scale * 0.85,
          tintHex: 0xffffff,
          mapX: px,
          mapY: py,
        });
      }
      if (profile.hasFallenLeaves && (species === 'autumn' || species === 'maple' || species === 'oak' || species === 'birch')) {
        flora.push({
          floraType: 'fallen_leaves',
          x: p3.x + (rng() - 0.5) * 1.6,
          y: gy,
          z: p3.z + (rng() - 0.5) * 1.6,
          rotY: rng() * Math.PI * 2,
          scaleX: 1.15 + rng() * 0.55,
          scaleY: 1,
          scaleZ: 1.15 + rng() * 0.55,
          tintHex: 0xffffff,
          mapX: px,
          mapY: py,
        });
      }
    }
    return placement;
  };

  // 1. WATERFRONT WILLOWS & RIVERSIDE REEDS (along rivers, canals, ponds & coastal edges)
  const waterObs = mission.obstacles.filter((o) => o.kind === 'water');
  for (const wObs of waterObs) {
    const isVert = wObs.h > wObs.w;
    const span = isVert ? wObs.h : wObs.w;
    const willowCount = Math.max(2, Math.round((span / 210) * density));
    for (let i = 0; i < willowCount; i++) {
      const frac = (i + 0.35 + rng() * 0.3) / willowCount;
      const side = i % 2 === 0 ? -1 : 1;
      const px = isVert ? (side < 0 ? wObs.x - 32 : wObs.x + wObs.w + 32) : wObs.x + frac * wObs.w;
      const py = isVert ? wObs.y + frac * wObs.h : (side < 0 ? wObs.y - 32 : wObs.y + wObs.h + 32);
      const sp = profile.waterEdgeTrees[i % profile.waterEdgeTrees.length];
      addTree(sp, px, py, false, 0.96);
    }

    // Lush riverside/canal reeds & cattails hugging water edges!
    if (profile.hasReeds) {
      const reedCount = Math.max(6, Math.round((span / 52) * density));
      for (let i = 0; i < reedCount; i++) {
        const frac = (i + rng() * 0.6) / reedCount;
        const side = i % 2 === 0 ? -1 : 1;
        const px = isVert ? (side < 0 ? wObs.x - 10 : wObs.x + wObs.w + 10) : wObs.x + frac * wObs.w;
        const py = isVert ? wObs.y + frac * wObs.h : (side < 0 ? wObs.y - 10 : wObs.y + wObs.h + 10);
        if (px < 18 || px > mission.width - 18 || py < 18 || py > mission.height - 18) continue;
        // Skip bridge crossings!
        let nearBridge = false;
        for (const d of ctx.doorways) {
          if (Math.hypot(px - d.x, py - d.y) < d.r + 12) {
            nearBridge = true;
            break;
          }
        }
        if (nearBridge) continue;
        const p3 = worldToThree(px, py, mission.width, mission.height);
        const gy = sampleGroundY(p3.x, p3.z);
        flora.push({
          floraType: 'reeds',
          x: p3.x,
          y: gy - 0.04,
          z: p3.z,
          rotY: rng() * Math.PI * 2,
          scaleX: 0.85 + rng() * 0.45,
          scaleY: 0.8 + rng() * 0.55,
          scaleZ: 0.85 + rng() * 0.45,
          tintHex: 0xffffff,
          mapX: px,
          mapY: py,
        });
      }
    }
  }

  // 2. PARKS, BOULEVARD TREES & IN-MAP WOODLAND GROVES
  for (const dist of mission.districts ?? []) {
    if (dist.kind !== 'park' && dist.kind !== 'plaza') continue;
    const w = dist.w ?? 180;
    const h = dist.h ?? 140;
    const count = Math.round((dist.kind === 'park' ? 6 : 3) * density);
    for (let i = 0; i < count; i++) {
      const px = dist.x + (rng() - 0.5) * w * 0.82;
      const py = dist.y + (rng() - 0.5) * h * 0.82;
      const sp = profile.inMapTrees[i % profile.inMapTrees.length];
      addTree(sp, px, py, false, dist.kind === 'park' ? 0.94 : 0.84);
    }
  }

  // Avenue trees flanking major urban boulevards & promenades
  for (const road of mission.roads ?? []) {
    if (road.kind !== 'boulevard' && road.kind !== 'promenade') continue;
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 120) continue;
      const dx = (b.x - a.x) / len;
      const dy = (b.y - a.y) / len;
      const nx = -dy;
      const ny = dx;
      const step = Math.round(195 / density);
      for (let d = 75; d < len - 60; d += step) {
        const side = (Math.floor(d / step) % 2 === 0 ? 1 : -1);
        const px = a.x + dx * d + nx * (road.width * 0.5 + 32) * side;
        const py = a.y + dy * d + ny * (road.width * 0.5 + 32) * side;
        const sp = profile.inMapTrees[Math.floor(rng() * profile.inMapTrees.length)];
        addTree(sp, px, py, false, 0.86);
      }
    }
  }

  // Fill remaining in-map multi-species tree budget along natural edges, hillsides & clearings
  const inMapGoal = Math.round(profile.inMapTreeBudget * density);
  let attempts = 0;
  while (trees.length < inMapGoal && attempts < inMapGoal * 6) {
    attempts++;
    // Bias slightly toward arena flanks so tactical centerlines stay crisp & readable
    const edgeBias = rng() < 0.65;
    const px = 46 + rng() * (mission.width - 92);
    let py = 46 + rng() * (mission.height - 92);
    if (edgeBias) {
      py = rng() < 0.5 ? 42 + rng() * (mission.height * 0.24) : mission.height - 42 - rng() * (mission.height * 0.24);
    }
    const sp = profile.inMapTrees[attempts % profile.inMapTrees.length];
    addTree(sp, px, py, false, 0.94);
  }

  // 3. CLIMBING IVY CLUSTERS ON BUILDING PLINTHS, STONE WALLS & RUINS
  if (profile.hasIvy) {
    const ivyHosts = mission.obstacles.filter(
      (o) => !o.destroyed && (o.kind === 'building' || o.kind === 'wall'),
    );
    const maxIvy = Math.round((mission.theme === 'aether_ruins' ? 28 : 16) * density);
    let ivyCount = 0;
    for (let i = 0; i < ivyHosts.length && ivyCount < maxIvy; i++) {
      const host = ivyHosts[i];
      if (rng() > (mission.theme === 'aether_ruins' ? 0.85 : 0.48)) continue;
      // Pick a non-door side of the wall/building
      const side = host.doorSide === 'south' ? 'north' : 'south';
      const px = host.x + (0.2 + rng() * 0.6) * host.w;
      const py = side === 'south' ? host.y + host.h + 2 : host.y - 2;
      const p3 = worldToThree(px, py, mission.width, mission.height);
      const gy = sampleGroundY(p3.x, p3.z);
      flora.push({
        floraType: 'ivy_cluster',
        x: p3.x,
        y: gy,
        z: p3.z,
        rotY: side === 'south' ? 0 : Math.PI,
        scaleX: 0.9 + rng() * 0.55,
        scaleY: 0.85 + rng() * 0.7,
        scaleZ: 1.0,
        tintHex: 0xffffff,
        mapX: px,
        mapY: py,
      });
      ivyCount++;
    }
  }

  // 4. NATURAL GROUND-COVER & MICRO-FLORA (Grass, Wildflowers, Shrubs, Ferns, Moss, Rocks, Fallen Leaves)
  const floraGoal = Math.round(profile.floraBudget * density);
  const floraStartCount = flora.length;
  for (let i = 0; i < floraGoal * 2 && flora.length - floraStartCount < floraGoal; i++) {
    const px = 34 + rng() * (mission.width - 68);
    const py = 34 + rng() * (mission.height - 68);
    const fType = profile.floraPool[i % profile.floraPool.length];
    const rM = fType === 'shrub' || fType === 'natural_rock' ? 0.72 : 0.35;
    if (!isMapPointClearForDecor(ctx, px, py, rM, { allowNearBuildingMarginPx: 6, minPropSpacingMul: 0.45 })) {
      continue;
    }
    const p3 = worldToThree(px, py, mission.width, mission.height);
    const gy = sampleGroundY(p3.x, p3.z);
    const baseScale =
      fType === 'grass_tuft'
        ? 0.85 + rng() * 0.55
        : fType === 'shrub'
          ? 0.75 + rng() * 0.52
          : fType === 'natural_rock'
            ? 0.72 + rng() * 0.75
            : 0.82 + rng() * 0.48;
    const tint =
      fType === 'natural_rock' && profile.snowyRocks
        ? 0xdce8f2
        : fType === 'grass_tuft' && mission.theme === 'alpine_snow'
          ? 0xbfd0c8
          : 0xffffff;
    flora.push({
      floraType: fType,
      x: p3.x,
      y: gy,
      z: p3.z,
      rotY: rng() * Math.PI * 2,
      scaleX: baseScale,
      scaleY: baseScale * (0.85 + rng() * 0.32),
      scaleZ: baseScale,
      tintHex: tint,
      mapX: px,
      mapY: py,
    });
  }

  // 5. OFF-MAP PERIMETER SCENIC WOODLAND RING (Replaces old primitive 2-cone trees!)
  const periGoal = Math.round(profile.perimeterTreeBudget * density);
  const halfW = (mission.width * BATTLE_SCALE) * 0.5;
  const halfH = (mission.height * BATTLE_SCALE) * 0.5;
  for (let i = 0; i < periGoal; i++) {
    const edge = i % 4;
    let vx = 0;
    let vz = 0;
    const ringDepth = 4.5 + rng() * 24.0;
    if (edge === 0) {
      vx = (rng() - 0.5) * (halfW * 2 + 38);
      vz = -halfH - ringDepth;
    } else if (edge === 1) {
      vx = (rng() - 0.5) * (halfW * 2 + 38);
      vz = halfH + ringDepth;
    } else if (edge === 2) {
      vx = -halfW - ringDepth;
      vz = (rng() - 0.5) * (halfH * 2 + 24);
    } else {
      vx = halfW + ringDepth;
      vz = (rng() - 0.5) * (halfH * 2 + 24);
    }
    // Keep harbor south sea edge open
    if (mission.theme === 'harbor_coast' && vz > halfH + 2) continue;

    const sp = profile.perimeterTrees[i % profile.perimeterTrees.length];
    const gy = sampleGroundY(vx, vz);
    const scale = 1.12 + rng() * 0.64;
    trees.push({
      species: sp,
      x: vx,
      y: gy,
      z: vz,
      rotY: rng() * Math.PI * 2,
      scale,
      leanX: (rng() - 0.5) * 0.06,
      leanZ: (rng() - 0.5) * 0.06,
      tintHex: tintVariation(sp),
      isPerimeter: true,
      mapX: vx / BATTLE_SCALE + mission.width * 0.5,
      mapY: vz / BATTLE_SCALE + mission.height * 0.5,
    });
  }

  return {
    trees,
    flora,
    speciesPresent: Array.from(new Set(trees.map((t) => t.species))).sort() as BotanicalTreeSpecies[],
    floraPresent: Array.from(new Set(flora.map((f) => f.floraType))).sort() as GroundFloraType[],
  };
}

// ---------------------------------------------------------------------------
// Chunked GPU-Instanced Botanical Scene System + Distance LOD + Wind Shader
// ---------------------------------------------------------------------------
interface VegetationChunk {
  center: THREE.Vector3;
  radius: number;
  highMeshes: THREE.InstancedMesh[];
  lodMeshes: THREE.InstancedMesh[];
  floraMeshes: THREE.InstancedMesh[];
  currentlyLod: boolean;
  floraVisible: boolean;
}

export function createBotanicalVegetationSystem(
  battle: Pick<
    BattleState | MissionConfig,
    'width' | 'height' | 'theme' | 'obstacles' | 'camps' | 'roads' | 'districts'
  > & {
    id?: string;
    missionId?: string;
    playerSpawns?: { x: number; y: number }[];
    enemies?: { x: number; y: number }[];
    units?: { x: number; y: number }[];
    secrets?: { x: number; y: number }[];
  },
  sampleGroundY: (vx: number, vz: number) => number,
  isSoftwareGl: boolean,
  quality: GraphicsQuality = 'high',
  options?: { densityMultiplier?: number; drawDistanceScale?: number },
): BotanicalVegetationSystemHandle {
  const root = new THREE.Group();
  root.name = 'Stage56_BotanicalVegetation';

  const plan = planBotanicalVegetationForMap(
    battle,
    sampleGroundY,
    quality,
    options?.densityMultiplier ?? 1.0,
  );

  const windUniforms: WindUniformState = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
    uWindDir: { value: new THREE.Vector2(0.84, 0.54) },
  };

  // Shared GPU-instanced watercolor botanical materials with wind vertex shaders!
  // Tree trunk + foliage share a single merged vertex-colored geometry per species
  // (cutting tree draw calls by 50% while keeping lower trunks & roots 100% grounded via baseY=1.35!).
  const treeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
  });
  attachWindSwayShader(treeMat, windUniforms, {
    key: 'tree_unified',
    baseY: 1.35,
    height: 6.5,
    amp: 0.25,
    freq: 1.32,
  });

  const floraWindMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
  });
  attachWindSwayShader(floraWindMat, windUniforms, {
    key: 'flora',
    baseY: 0.06,
    height: 1.2,
    amp: 0.16,
    freq: 2.1,
  });

  const floraStaticMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
  });

  // Build & merge high/lod tree geometries per species present on this map (1 draw call per species per chunk!)
  const treeMergedMap = new Map<
    BotanicalTreeSpecies,
    { high: THREE.BufferGeometry; lod: THREE.BufferGeometry }
  >();
  for (const sp of plan.speciesPresent) {
    const rawSet = buildBotanicalTreeGeometry(sp);
    const highMerged = mergePartsSafe([rawSet.highTrunk, rawSet.highFoliage], 0x4b773c);
    const lodMerged = mergePartsSafe([rawSet.lodTrunk, rawSet.lodFoliage], 0x4b773c);
    treeMergedMap.set(sp, { high: highMerged, lod: lodMerged });
  }
  const floraGeoMap = new Map<GroundFloraType, THREE.BufferGeometry>();
  for (const ft of plan.floraPresent) {
    floraGeoMap.set(ft, buildGroundFloraGeometry(ft));
  }

  // Spatial 2-half chunking (west / east sectors) for ultra-clean frustum & LOD culling with half the draw calls!
  const chunkBuckets = new Map<string, { trees: TreePlacement[]; flora: FloraPlacement[] }>();
  const getChunkKey = (x: number) => (x >= 0 ? 'east' : 'west');

  for (const t of plan.trees) {
    const key = getChunkKey(t.x);
    let b = chunkBuckets.get(key);
    if (!b) {
      b = { trees: [], flora: [] };
      chunkBuckets.set(key, b);
    }
    b.trees.push(t);
  }
  for (const f of plan.flora) {
    const key = getChunkKey(f.x);
    let b = chunkBuckets.get(key);
    if (!b) {
      b = { trees: [], flora: [] };
      chunkBuckets.set(key, b);
    }
    b.flora.push(f);
  }

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  const chunks: VegetationChunk[] = [];
  let highInstancedMeshCount = 0;
  let lodInstancedMeshCount = 0;
  let floraInstancedMeshCount = 0;

  const staticFloraTypes = new Set<GroundFloraType>(['natural_rock', 'tree_roots', 'moss_patch', 'fallen_leaves']);

  for (const [chunkKey, bucket] of chunkBuckets) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    const expandBounds = (x: number, y: number, z: number, hPad: number) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y + hPad > maxY) maxY = y + hPad;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    };

    for (const t of bucket.trees) expandBounds(t.x, t.y, t.z, 11 * t.scale);
    for (const f of bucket.flora) expandBounds(f.x, f.y, f.z, 1.8 * f.scaleY);

    if (!Number.isFinite(minX)) continue;
    const center = new THREE.Vector3((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
    const radius = Math.hypot((maxX - minX) * 0.5, (maxY - minY) * 0.5, (maxZ - minZ) * 0.5) + 4.5;
    const sphere = new THREE.Sphere(center.clone(), radius);

    const highMeshes: THREE.InstancedMesh[] = [];
    const lodMeshes: THREE.InstancedMesh[] = [];
    const floraMeshes: THREE.InstancedMesh[] = [];

    // Group chunk trees by species (1 single unified InstancedMesh for High, 1 for LOD!)
    const bySpecies = new Map<BotanicalTreeSpecies, TreePlacement[]>();
    for (const t of bucket.trees) {
      let arr = bySpecies.get(t.species);
      if (!arr) {
        arr = [];
        bySpecies.set(t.species, arr);
      }
      arr.push(t);
    }

    for (const [sp, list] of bySpecies) {
      const geoPair = treeMergedMap.get(sp);
      if (!geoPair || list.length === 0) continue;

      const hiMesh = new THREE.InstancedMesh(geoPair.high, treeMat, list.length);
      const loMesh = new THREE.InstancedMesh(geoPair.lod, treeMat, list.length);

      hiMesh.name = `TreeHi_${sp}_${chunkKey}`;
      loMesh.name = `TreeLod_${sp}_${chunkKey}`;

      const castShadows = !isSoftwareGl && (quality === 'high' || quality === 'ultra');
      hiMesh.castShadow = castShadows;
      hiMesh.receiveShadow = !isSoftwareGl;
      loMesh.castShadow = false;
      loMesh.receiveShadow = false;

      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        dummy.position.set(it.x, it.y, it.z);
        dummy.rotation.set(it.leanX, it.rotY, it.leanZ);
        dummy.scale.setScalar(it.scale);
        dummy.updateMatrix();
        hiMesh.setMatrixAt(i, dummy.matrix);
        loMesh.setMatrixAt(i, dummy.matrix);

        colorTmp.setHex(it.tintHex);
        hiMesh.setColorAt(i, colorTmp);
        loMesh.setColorAt(i, colorTmp);
      }

      for (const m of [hiMesh, loMesh]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        m.frustumCulled = true;
        m.boundingSphere = sphere.clone();
      }
      loMesh.visible = false;

      root.add(hiMesh, loMesh);
      highMeshes.push(hiMesh);
      lodMeshes.push(loMesh);
      highInstancedMeshCount += 1;
      lodInstancedMeshCount += 1;
    }

    // Group chunk ground flora by type
    const byFlora = new Map<GroundFloraType, FloraPlacement[]>();
    for (const f of bucket.flora) {
      let arr = byFlora.get(f.floraType);
      if (!arr) {
        arr = [];
        byFlora.set(f.floraType, arr);
      }
      arr.push(f);
    }

    for (const [ft, list] of byFlora) {
      const geo = floraGeoMap.get(ft);
      if (!geo || list.length === 0) continue;
      const mat = staticFloraTypes.has(ft) ? floraStaticMat : floraWindMat;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      mesh.name = `Flora_${ft}_${chunkKey}`;
      mesh.castShadow = false;
      mesh.receiveShadow = !isSoftwareGl;
      mesh.frustumCulled = true;
      mesh.boundingSphere = sphere.clone();

      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        dummy.position.set(it.x, it.y, it.z);
        dummy.rotation.set(0, it.rotY, 0);
        dummy.scale.set(it.scaleX, it.scaleY, it.scaleZ);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        colorTmp.setHex(it.tintHex);
        mesh.setColorAt(i, colorTmp);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

      root.add(mesh);
      floraMeshes.push(mesh);
      floraInstancedMeshCount++;
    }

    chunks.push({
      center,
      radius,
      highMeshes,
      lodMeshes,
      floraMeshes,
      currentlyLod: false,
      floraVisible: true,
    });
  }

  const baseLodSwitchDist = quality === 'low' ? 68 : quality === 'medium' ? 98 : quality === 'ultra' ? 156 : 132;
  const baseFloraCullDist = quality === 'low' ? 78 : quality === 'medium' ? 115 : quality === 'ultra' ? 185 : 155;
  let drawDistMul = Math.max(0.5, Math.min(1.6, options?.drawDistanceScale ?? 1.0));
  let lodSwitchDist = baseLodSwitchDist * drawDistMul;
  let floraCullDist = baseFloraCullDist * drawDistMul;

  let lodTick = 0;
  let lastCamX = Number.NaN;
  let lastCamY = Number.NaN;
  let lastCamZ = Number.NaN;
  let forceLodRefresh = true;

  const setDrawDistanceScale = (scale: number) => {
    const next = Math.max(0.5, Math.min(1.6, scale));
    if (Math.abs(next - drawDistMul) > 0.005) {
      drawDistMul = next;
      lodSwitchDist = baseLodSwitchDist * drawDistMul;
      floraCullDist = baseFloraCullDist * drawDistMul;
      forceLodRefresh = true;
    }
  };

  const update = (elapsed: number, cameraPos: THREE.Vector3, weatherId?: WeatherId) => {
    windUniforms.uTime.value = elapsed;
    const targetWind =
      weatherId === 'wind'
        ? 2.1
        : weatherId === 'rain' || weatherId === 'snow'
          ? 1.45
          : weatherId === 'fog' || weatherId === 'night'
            ? 0.72
            : 1.0;
    windUniforms.uWindStrength.value = targetWind;

    // Throttle chunk LOD/cull checks when camera barely moved
    lodTick += 1;
    const camMoveSq =
      (cameraPos.x - lastCamX) ** 2 + (cameraPos.y - lastCamY) ** 2 + (cameraPos.z - lastCamZ) ** 2;
    if (!forceLodRefresh && lodTick % 3 !== 0 && camMoveSq < 2.25) {
      return;
    }
    forceLodRefresh = false;
    lastCamX = cameraPos.x;
    lastCamY = cameraPos.y;
    lastCamZ = cameraPos.z;

    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      const dx = cameraPos.x - ch.center.x;
      const dy = cameraPos.y - ch.center.y;
      const dz = cameraPos.z - ch.center.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) - ch.radius * 0.45;

      const useLod = dist > lodSwitchDist;
      if (useLod !== ch.currentlyLod) {
        ch.currentlyLod = useLod;
        for (let k = 0; k < ch.highMeshes.length; k++) ch.highMeshes[k].visible = !useLod;
        for (let k = 0; k < ch.lodMeshes.length; k++) ch.lodMeshes[k].visible = useLod;
      }

      const showFlora = dist <= floraCullDist;
      if (showFlora !== ch.floraVisible) {
        ch.floraVisible = showFlora;
        for (let k = 0; k < ch.floraMeshes.length; k++) ch.floraMeshes[k].visible = showFlora;
      }
    }
  };

  const dispose = () => {
    for (const pair of treeMergedMap.values()) {
      pair.high.dispose();
      pair.lod.dispose();
    }
    for (const geo of floraGeoMap.values()) {
      geo.dispose();
    }
    treeMat.dispose();
    floraWindMat.dispose();
    floraStaticMat.dispose();
  };

  return {
    root,
    plan,
    windUniforms,
    chunkCount: chunks.length,
    highInstancedMeshCount,
    lodInstancedMeshCount,
    floraInstancedMeshCount,
    update,
    setDrawDistanceScale,
    dispose,
  };
}
