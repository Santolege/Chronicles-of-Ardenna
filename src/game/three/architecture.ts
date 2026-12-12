/**
 * Modular 3D Architectural Library, World Thoroughfares, Instanced Urban Dressing
 * & Distant Horizon Vistas — anchored 100% to `WORLD_SCALE` (adult soldier H = 2.20 m).
 *
 * Designed for:
 *  - Authentic European silhouettes matching Valkyria Chronicles references (tall 2-4 story
 *    facades rising past upper camera edge, recessed framed windows on all 4 walls, stone
 *    plinths, quoins, cornices, pitched/mansard roofs, dormers, chimneys, balconies, landmarks)
 *  - High performance even on Eisengrad Capital (60-90 buildings) via shared unit geometries,
 *    material caching, and `THREE.InstancedMesh` batching for windows, props, trees & horizon.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  BattleState,
  MapDistrictZone,
  MapObstacle,
  MapRoadSpec,
  MissionTheme,
} from '../types';
import {
  getBuildingRoofHeightMeters,
  getBuildingWallHeightMeters,
  hToMeters,
  WORLD_SCALE,
} from '../worldScale';
import type { ProceduralTexturePack } from './textures';
import { BATTLE_SCALE, worldToThree } from './webgl';

export interface CityPalette {
  facades: number[];
  plinth: number;
  trim: number;
  roofs: number[];
  frame: number;
  shutter: number;
  awnings: number[];
  litWindowColor: number;
  litWindowEmissive: number;
  litWindowIntensity: number;
  darkWindowColor: number;
  roadColor: number;
  sidewalkColor: number;
  curbColor: number;
  foliageColors: number[];
  trunkColor: number;
  horizonBuildingColors: number[];
  horizonHillColor: number;
}

export function getCityPalette(theme: MissionTheme): CityPalette {
  switch (theme) {
    case 'brul_city':
      return {
        facades: [0xdccfb6, 0xcfbc9d, 0xe3cca8, 0xc8beac, 0xd8c3a5],
        plinth: 0x7b7265,
        trim: 0xede2c9,
        roofs: [0xa65241, 0x8d4839, 0x525b63, 0x9b5a3c],
        frame: 0x4b3523,
        shutter: 0x3b5848,
        awnings: [0x2a5178, 0x8e3a2e, 0x3a644b],
        litWindowColor: 0xffe4a8,
        litWindowEmissive: 0xd08d38,
        litWindowIntensity: 0.45,
        darkWindowColor: 0x263544,
        roadColor: 0x8e8679,
        sidewalkColor: 0xbeb4a1,
        curbColor: 0xd2c8b4,
        foliageColors: [0x4c743c, 0x5d8444, 0x3f6333],
        trunkColor: 0x553b27,
        horizonBuildingColors: [0xb9ae9c, 0xa89b88, 0x9c9284],
        horizonHillColor: 0x6f8266,
      };
    case 'osthaven_urban':
      return {
        facades: [0x926955, 0x7d746b, 0xa58e76, 0x87614e, 0x6f7377],
        plinth: 0x565452,
        trim: 0xd5c9b6,
        roofs: [0x43484e, 0x6b4137, 0x384550],
        frame: 0x3c2e24,
        shutter: 0x2d4858,
        awnings: [0x234460, 0x7d3a2c, 0x475c54],
        litWindowColor: 0xffd996,
        litWindowEmissive: 0xd4842c,
        litWindowIntensity: 0.65,
        darkWindowColor: 0x212f3c,
        roadColor: 0x6c6a66,
        sidewalkColor: 0x9b958a,
        curbColor: 0xb2aba0,
        foliageColors: [0x456640, 0x527248, 0x395638],
        trunkColor: 0x4b3828,
        horizonBuildingColors: [0x7e7670, 0x6d6968, 0x8b7e73],
        horizonHillColor: 0x5a686e,
      };
    case 'eisengrad_capital':
      return {
        facades: [0x63656c, 0x76726c, 0x837f78, 0x565962, 0x6d6a68],
        plinth: 0x3b3d42,
        trim: 0xc4b9a3,
        roofs: [0x282e38, 0x343b46, 0x3e4d4b],
        frame: 0x2a292b,
        shutter: 0x2e3640,
        awnings: [0x8c1e24, 0x353b45, 0x6b2626],
        litWindowColor: 0xffcf7e,
        litWindowEmissive: 0xd97a26,
        litWindowIntensity: 0.92,
        darkWindowColor: 0x1d2530,
        roadColor: 0x59595e,
        sidewalkColor: 0x8d877e,
        curbColor: 0xa9a296,
        foliageColors: [0x485c3b, 0x5d6b3c, 0x3b4c33],
        trunkColor: 0x423328,
        horizonBuildingColors: [0x5d6068, 0x50535b, 0x6a6866],
        horizonHillColor: 0x4d5159,
      };
    case 'verden_night':
      return {
        facades: [0x585e6a, 0x676972, 0x4e5562, 0x6f6c6a],
        plinth: 0x343942,
        trim: 0x9aa0aa,
        roofs: [0x212936, 0x2a313e, 0x32333c],
        frame: 0x23262d,
        shutter: 0x253545,
        awnings: [0x253d56, 0x5c2b2b],
        litWindowColor: 0xffd584,
        litWindowEmissive: 0xffa030,
        litWindowIntensity: 1.55,
        darkWindowColor: 0x16202e,
        roadColor: 0x3e4652,
        sidewalkColor: 0x5d6470,
        curbColor: 0x777e8a,
        foliageColors: [0x223834, 0x2b453e, 0x1b2d2b],
        trunkColor: 0x2d241f,
        horizonBuildingColors: [0x2c3442, 0x252d3a, 0x333c4b],
        horizonHillColor: 0x1d2736,
      };
    case 'foundry_dusk':
      return {
        facades: [0x8b4c3c, 0x77463a, 0x6c655f, 0x965745],
        plinth: 0x433e3b,
        trim: 0xb7a995,
        roofs: [0x333130, 0x443a36, 0x2a2d30],
        frame: 0x2c2624,
        shutter: 0x3d3834,
        awnings: [0x5e3429, 0x3d4347],
        litWindowColor: 0xffaa4d,
        litWindowEmissive: 0xff621e,
        litWindowIntensity: 1.35,
        darkWindowColor: 0x242122,
        roadColor: 0x645b53,
        sidewalkColor: 0x897e73,
        curbColor: 0x9d9387,
        foliageColors: [0x5e683a, 0x6d6a3c, 0x4c5433],
        trunkColor: 0x4a3829,
        horizonBuildingColors: [0x5c4a44, 0x4d4341, 0x665047],
        horizonHillColor: 0x5e534a,
      };
    case 'harbor_coast':
      return {
        facades: [0xcbc3b4, 0xbfb6a5, 0xd4c9b6, 0x9f9b93],
        plinth: 0x6c6b66,
        trim: 0xe6decb,
        roofs: [0x394d5e, 0x4b5c69, 0x8c4c3e],
        frame: 0x403326,
        shutter: 0x2f546d,
        awnings: [0x244f72, 0x8d4436],
        litWindowColor: 0xffe4a8,
        litWindowEmissive: 0xc98b3a,
        litWindowIntensity: 0.45,
        darkWindowColor: 0x25394a,
        roadColor: 0x8b877d,
        sidewalkColor: 0xbcb5a6,
        curbColor: 0xd0c8b8,
        foliageColors: [0x4c7244, 0x5b824d, 0x3f6139],
        trunkColor: 0x543c29,
        horizonBuildingColors: [0x9a9c9d, 0x8a8f94, 0xa8a59e],
        horizonHillColor: 0x6c7c7b,
      };
    case 'alpine_snow':
      return {
        facades: [0xd3cec4, 0xc3bdb3, 0xb89c7c, 0xd8d5cc],
        plinth: 0x6d6c68,
        trim: 0xeae7df,
        roofs: [0xedf4fa, 0xdde7f0, 0x554234],
        frame: 0x4e3522,
        shutter: 0x355046,
        awnings: [0x7d362d, 0x2c4b68],
        litWindowColor: 0xffe096,
        litWindowEmissive: 0xeb9534,
        litWindowIntensity: 1.05,
        darkWindowColor: 0x293b4c,
        roadColor: 0xa2b0bd,
        sidewalkColor: 0xcad6e0,
        curbColor: 0xdfe9f2,
        foliageColors: [0x2e4e42, 0x3b5d4e, 0xd9e6f0],
        trunkColor: 0x4a3525,
        horizonBuildingColors: [0xb4bec7, 0x9faab5, 0xc4cdd6],
        horizonHillColor: 0xcad6e3,
      };
    case 'aether_ruins':
      return {
        facades: [0x98a2a6, 0x849094, 0xa5adae, 0x7b888c],
        plinth: 0x5f6a6e,
        trim: 0xc2cbcc,
        roofs: [0x506166, 0x425257],
        frame: 0x3e4c50,
        shutter: 0x2e6472,
        awnings: [0x28697c, 0x3e5864],
        litWindowColor: 0x86f2ff,
        litWindowEmissive: 0x22c4ff,
        litWindowIntensity: 1.4,
        darkWindowColor: 0x1e323c,
        roadColor: 0x7b868e,
        sidewalkColor: 0x9aa4a8,
        curbColor: 0xb2bcbd,
        foliageColors: [0x3d6d5a, 0x4d8068, 0x2f5a4b],
        trunkColor: 0x463d34,
        horizonBuildingColors: [0x7c8a90, 0x6c7a82, 0x8a979c],
        horizonHillColor: 0x556c6e,
      };
    case 'iron_bastion':
      return {
        facades: [0x7a7873, 0x6b6a66, 0x88847d, 0x5e5e5c],
        plinth: 0x454544,
        trim: 0xa8a398,
        roofs: [0x3b3e42, 0x4c4743],
        frame: 0x2c2d30,
        shutter: 0x3b3d40,
        awnings: [0x822424, 0x424447],
        litWindowColor: 0xffbd6b,
        litWindowEmissive: 0xd45b24,
        litWindowIntensity: 0.95,
        darkWindowColor: 0x1e2024,
        roadColor: 0x756f66,
        sidewalkColor: 0x948e84,
        curbColor: 0xa8a296,
        foliageColors: [0x55613b, 0x465233, 0x626b42],
        trunkColor: 0x483829,
        horizonBuildingColors: [0x61605e, 0x525251, 0x6f6c67],
        horizonHillColor: 0x6b6359,
      };
    case 'valley_bridge':
    default:
      return {
        facades: [0xdfd2b8, 0xd4c2a3, 0xe4d4b7, 0xc9b99c],
        plinth: 0x7c7467,
        trim: 0xefe5ce,
        roofs: [0xb45d49, 0x964e3d, 0x5a6268],
        frame: 0x543a24,
        shutter: 0x3b5d44,
        awnings: [0x2a567d, 0x943d32],
        litWindowColor: 0xffe6ad,
        litWindowEmissive: 0xd0923e,
        litWindowIntensity: 0.42,
        darkWindowColor: 0x2c4052,
        roadColor: 0xb9aa8d,
        sidewalkColor: 0xcfc2a8,
        curbColor: 0xdcd1ba,
        foliageColors: [0x4c7838, 0x608d42, 0x3d6630],
        trunkColor: 0x5a3e28,
        horizonBuildingColors: [0xb8ae9c, 0xa89e8c, 0xc4b8a4],
        horizonHillColor: 0x6c885f,
      };
  }
}

export interface ArchitectureSharedResources {
  palette: CityPalette;
  unitBox: THREE.BoxGeometry;
  unitCyl8: THREE.CylinderGeometry;
  unitCone4: THREE.ConeGeometry;
  unitMansard4: THREE.CylinderGeometry;
  facadeMats: THREE.MeshStandardMaterial[];
  brickMat: THREE.MeshStandardMaterial;
  plinthMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  roofMats: THREE.MeshStandardMaterial[];
  frameMat: THREE.MeshStandardMaterial;
  shutterMat: THREE.MeshStandardMaterial;
  awningMats: THREE.MeshStandardMaterial[];
  litWindowMat: THREE.MeshStandardMaterial;
  darkWindowMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  aetherMat: THREE.MeshStandardMaterial;
  clockFaceMat: THREE.MeshStandardMaterial;
  bannerMat: THREE.MeshStandardMaterial;
  waterMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createArchitectureResources(
  theme: MissionTheme,
  textures: ProceduralTexturePack,
): ArchitectureSharedResources {
  const palette = getCityPalette(theme);
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const unitBox = track(new THREE.BoxGeometry(1, 1, 1));
  const unitCyl8 = track(new THREE.CylinderGeometry(1, 1, 1, 8));
  const unitCone4 = track(new THREE.ConeGeometry(1, 1, 4));
  unitCone4.rotateY(Math.PI / 4);
  const unitMansard4 = track(new THREE.CylinderGeometry(0.68, 1, 1, 4));
  unitMansard4.rotateY(Math.PI / 4);

  const baseWallMap =
    theme === 'eisengrad_capital' || theme === 'iron_bastion'
      ? textures.concreteMap
      : textures.stoneMap;
  const baseWallNormal =
    theme === 'eisengrad_capital' || theme === 'iron_bastion' ? null : textures.stoneNormal;

  const facadeMats = palette.facades.map((hex) =>
    track(
      new THREE.MeshStandardMaterial({
        map: baseWallMap,
        normalMap: baseWallNormal,
        normalScale: new THREE.Vector2(0.7, 0.7),
        color: hex,
        roughness: 0.84,
      }),
    ),
  );
  const brickMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.brickMap,
      normalMap: textures.brickNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.85,
    }),
  );
  const plinthMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      normalMap: textures.stoneNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: palette.plinth,
      roughness: 0.88,
    }),
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.trim,
      roughness: 0.78,
    }),
  );
  const roofMats = palette.roofs.map((hex) =>
    track(
      new THREE.MeshStandardMaterial({
        map: textures.roofTileMap,
        color: hex,
        roughness: 0.74,
      }),
    ),
  );
  const frameMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.frame,
      roughness: 0.78,
    }),
  );
  const shutterMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.shutter,
      roughness: 0.8,
    }),
  );
  const awningMats = palette.awnings.map((hex) =>
    track(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.85,
      }),
    ),
  );
  const litWindowMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.litWindowColor,
      emissive: palette.litWindowEmissive,
      emissiveIntensity: palette.litWindowIntensity,
      roughness: 0.25,
    }),
  );
  const darkWindowMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.darkWindowColor,
      roughness: 0.22,
      metalness: 0.35,
    }),
  );
  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x303338,
      metalness: 0.72,
      roughness: 0.42,
    }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4aa52,
      metalness: 0.78,
      roughness: 0.3,
    }),
  );
  const aetherMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7ef2ff,
      emissive: 0x1fc4ff,
      emissiveIntensity: 1.65,
      roughness: 0.18,
    }),
  );
  const clockFaceMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbf4df,
      emissive: 0xffd784,
      emissiveIntensity: theme === 'verden_night' ? 1.1 : 0.45,
      roughness: 0.35,
    }),
  );
  const bannerMat = track(
    new THREE.MeshStandardMaterial({
      color: theme === 'eisengrad_capital' || theme === 'iron_bastion' ? 0x941e24 : 0x26527e,
      roughness: 0.76,
    }),
  );
  const waterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4c8ea8,
      roughness: 0.18,
      metalness: 0.35,
    }),
  );

  return {
    palette,
    unitBox,
    unitCyl8,
    unitCone4,
    unitMansard4,
    facadeMats,
    brickMat,
    plinthMat,
    trimMat,
    roofMats,
    frameMat,
    shutterMat,
    awningMats,
    litWindowMat,
    darkWindowMat,
    ironMat,
    brassMat,
    aetherMat,
    clockFaceMat,
    bannerMat,
    waterMat,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Helper to place a scaled box using the shared `unitBox` geometry so
 * hundreds of architectural trim/mullion/window elements share a single VBO!
 */
function addBox(
  parent: THREE.Group,
  res: ArchitectureSharedResources,
  mat: THREE.Material,
  sx: number,
  sy: number,
  sz: number,
  px: number,
  py: number,
  pz: number,
  castShadow = false,
  receiveShadow = false,
): THREE.Mesh {
  const m = new THREE.Mesh(res.unitBox, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(px, py, pz);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/**
 * Builds a true-scale European non-enterable building or landmark using
 * `WORLD_SCALE` proportions (adult soldier H = 2.20 m).
 *
 * Returns `null` if the obstacle should be handled by a specialized legacy
 * builder (e.g., enterable interior buildings, naval/airship hulls, wooden sheds,
 * alpine windmill, rail boxcars).
 */
export function createModularBuildingMesh(
  obs: MapObstacle,
  theme: MissionTheme,
  res: ArchitectureSharedResources,
  lowDetail = false,
): THREE.Group | null {
  if (obs.kind !== 'building') return null;
  if (obs.enterable || obs.isWooden) return null;
  if (theme === 'naval_dreadnought' || theme === 'sky_airship') return null;
  const label = obs.label ?? '';
  if (label.includes('Мельница') || label.includes('Вагон') || label.includes('Платформа')) {
    return null;
  }

  const w = Math.max(2.4, obs.w * BATTLE_SCALE);
  const d = Math.max(2.4, obs.h * BATTLE_SCALE);
  const seedVal = Math.abs(Math.round(obs.x * 13 + obs.y * 7 + obs.w * 3));
  const group = new THREE.Group();
  const archStyle = obs.archStyle;

  // ── SPECIAL LANDMARK: CLOCK TOWER / BELL TOWER (10-18 H = 22-35m) ──
  if (archStyle === 'clock_tower') {
    const baseH = hToMeters(3.4);
    const shaftH = hToMeters(7.2);
    const belfryH = hToMeters(2.2);
    const spireH = hToMeters(4.2);
    const wallMat = res.facadeMats[seedVal % res.facadeMats.length];
    const roofMat = res.roofMats[seedVal % res.roofMats.length];

    addBox(group, res, res.plinthMat, w + 0.5, baseH, d + 0.5, 0, baseH / 2, 0, true, true);
    addBox(group, res, res.trimMat, w + 0.8, 0.38, d + 0.8, 0, baseH + 0.14, 0);
    const sw = w * 0.84;
    const sd = d * 0.84;
    addBox(group, res, wallMat, sw, shaftH, sd, 0, baseH + shaftH / 2, 0, true, true);
    // Corner buttresses
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(
          group,
          res,
          res.trimMat,
          0.55,
          baseH + shaftH,
          0.55,
          sx * (sw / 2),
          (baseH + shaftH) / 2,
          sz * (sd / 2),
        );
      }
    }
    const clockY = baseH + shaftH - 2.6;
    const dialSize = Math.min(sw, sd) * 0.56;
    // 4 Illuminated Clock Faces
    for (const side of [-1, 1]) {
      addBox(group, res, res.frameMat, dialSize + 0.35, dialSize + 0.35, 0.25, 0, clockY, side * (sd / 2 + 0.08));
      addBox(group, res, res.clockFaceMat, dialSize, dialSize, 0.28, 0, clockY, side * (sd / 2 + 0.12));
      addBox(group, res, res.ironMat, 0.14, dialSize * 0.38, 0.34, 0, clockY + dialSize * 0.14, side * (sd / 2 + 0.16));
      addBox(group, res, res.ironMat, dialSize * 0.3, 0.12, 0.34, side * dialSize * 0.1, clockY, side * (sd / 2 + 0.16));

      addBox(group, res, res.frameMat, 0.25, dialSize + 0.35, dialSize + 0.35, side * (sw / 2 + 0.08), clockY, 0);
      addBox(group, res, res.clockFaceMat, 0.28, dialSize, dialSize, side * (sw / 2 + 0.12), clockY, 0);
    }
    // Belfry & Tall Steep Spire
    const belfryY = baseH + shaftH;
    addBox(group, res, res.trimMat, sw + 0.9, 0.45, sd + 0.9, 0, belfryY + 0.15, 0);
    addBox(group, res, res.plinthMat, sw * 0.78, belfryH, sd * 0.78, 0, belfryY + belfryH / 2, 0, true);
    const spire = new THREE.Mesh(res.unitCone4, roofMat);
    spire.scale.set((sw * 0.96) / Math.SQRT2, spireH, (sd * 0.96) / Math.SQRT2);
    spire.position.y = belfryY + belfryH + spireH / 2;
    spire.castShadow = true;
    group.add(spire);
    // Brass finial
    addBox(group, res, res.brassMat, 0.18, 2.2, 0.18, 0, belfryY + belfryH + spireH + 0.9, 0);
    return group;
  }

  // ── SPECIAL LANDMARK: FOUNTAIN OR MONUMENT ──
  if (archStyle === 'fountain' || archStyle === 'monument') {
    const basinR = Math.min(w, d) * 0.46;
    const base = new THREE.Mesh(res.unitCyl8, res.plinthMat);
    base.scale.set(basinR, 0.95, basinR);
    base.position.y = 0.48;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    if (archStyle === 'fountain') {
      const water = new THREE.Mesh(res.unitCyl8, res.waterMat);
      water.scale.set(basinR * 0.86, 0.18, basinR * 0.86);
      water.position.y = 0.92;
      const stem = new THREE.Mesh(res.unitCyl8, res.trimMat);
      stem.scale.set(basinR * 0.24, 2.6, basinR * 0.24);
      stem.position.y = 2.0;
      const bowl = new THREE.Mesh(res.unitCyl8, res.trimMat);
      bowl.scale.set(basinR * 0.48, 0.34, basinR * 0.48);
      bowl.position.y = 3.1;
      const finial = new THREE.Mesh(res.unitCone4, res.brassMat);
      finial.scale.set(0.45, 1.2, 0.45);
      finial.position.y = 3.85;
      group.add(water, stem, bowl, finial);
    } else {
      addBox(group, res, res.trimMat, basinR * 1.1, 2.4, basinR * 1.1, 0, 2.1, 0, true);
      const obelisk = new THREE.Mesh(res.unitCone4, res.plinthMat);
      obelisk.scale.set(basinR * 0.48, 6.2, basinR * 0.48);
      obelisk.position.y = 6.35;
      obelisk.castShadow = true;
      const eagle = new THREE.Mesh(res.unitBox, res.brassMat);
      eagle.scale.set(0.9, 0.9, 0.9);
      eagle.position.y = 9.5;
      group.add(obelisk, eagle);
    }
    return group;
  }

  // ── SPECIAL LANDMARK: COASTAL LIGHTHOUSE (12.5 H = 27.5 m) ──
  if (archStyle === 'lighthouse') {
    const r = Math.min(w, d) * 0.42;
    const h = hToMeters(11.0);
    const tower = new THREE.Mesh(res.unitCyl8, res.trimMat);
    tower.scale.set(r, h, r);
    tower.position.y = h / 2;
    tower.castShadow = true;
    tower.receiveShadow = true;
    const band = new THREE.Mesh(res.unitCyl8, res.bannerMat);
    band.scale.set(r * 1.03, h * 0.22, r * 1.03);
    band.position.y = h * 0.56;
    const gallery = new THREE.Mesh(res.unitCyl8, res.ironMat);
    gallery.scale.set(r * 1.24, 0.65, r * 1.24);
    gallery.position.y = h + 0.32;
    const beacon = new THREE.Mesh(res.unitCyl8, res.litWindowMat);
    beacon.scale.set(r * 0.72, 2.4, r * 0.72);
    beacon.position.y = h + 1.8;
    const cap = new THREE.Mesh(res.unitCone4, res.roofMats[0]);
    cap.scale.set(r * 1.2, 2.6, r * 1.2);
    cap.position.y = h + 4.1;
    group.add(tower, band, gallery, beacon, cap);
    return group;
  }

  // ── SPECIAL LANDMARK: HARBOR / RAIL GANTRY CRANE ──
  if (archStyle === 'crane') {
    const h = hToMeters(5.2);
    const legT = 0.55;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(group, res, res.ironMat, legT, h, legT, sx * (w * 0.38), h / 2, sz * (d * 0.38), true);
      }
    }
    addBox(group, res, res.ironMat, w, 0.7, d * 0.85, 0, h + 0.35, 0, true);
    addBox(group, res, res.roofMats[0], w * 0.46, 2.4, d * 0.56, -w * 0.15, h + 1.8, 0, true);
    // Angled crane boom arm
    const boom = new THREE.Mesh(res.unitBox, res.ironMat);
    boom.scale.set(w * 1.45, 0.52, 0.65);
    boom.position.set(w * 0.45, h + 4.6, 0);
    boom.rotation.z = 0.36;
    boom.castShadow = true;
    group.add(boom);
    return group;
  }

  // ── SPECIAL LANDMARK: RUINED WAR FACADE ──
  if (archStyle === 'ruined_facade') {
    const h = getBuildingWallHeightMeters(obs.stories ?? 2) * 0.74;
    const wallMat = res.facadeMats[seedVal % res.facadeMats.length];
    addBox(group, res, res.plinthMat, w, 1.5, d, 0, 0.75, 0, true, true);
    // Asymmetric broken walls
    addBox(group, res, wallMat, w * 0.62, h, d * 0.94, -w * 0.18, 1.5 + h / 2, 0, true, true);
    addBox(group, res, wallMat, w * 0.36, h * 0.48, d * 0.92, w * 0.3, 1.5 + h * 0.24, 0, true, true);
    // Exposed charred roof timber beams
    for (let i = 0; i < 3; i++) {
      const beam = new THREE.Mesh(res.unitBox, res.frameMat);
      beam.scale.set(w * 0.65, 0.24, 0.24);
      beam.position.set(-w * 0.08, 1.5 + h * 0.78, (i - 1) * (d * 0.26));
      beam.rotation.z = -0.18 - i * 0.06;
      group.add(beam);
    }
    return group;
  }

  // ── SPECIAL LANDMARK: ANCIENT TEMPLE RUIN / COLONNADE ──
  if (archStyle === 'temple_ruin' || archStyle === 'colonnade' || theme === 'aether_ruins') {
    const stories = obs.stories ?? 2;
    const h = getBuildingWallHeightMeters(stories) * 0.82;
    const stoneMat = res.facadeMats[seedVal % res.facadeMats.length];
    addBox(group, res, res.plinthMat, w + 0.6, 1.1, d + 0.6, 0, 0.55, 0, true, true);
    addBox(group, res, stoneMat, w * 0.84, h, d * 0.84, 0, 1.1 + h / 2, 0, true, true);
    // Fluted perimeter columns
    const colCountX = Math.max(2, Math.min(5, Math.floor(w / 3.2)));
    for (let i = 0; i < colCountX; i++) {
      const cx = -w * 0.44 + (i / Math.max(1, colCountX - 1)) * w * 0.88;
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(res.unitCyl8, res.trimMat);
        col.scale.set(0.42, h + 0.9, 0.42);
        col.position.set(cx, 1.1 + (h + 0.9) / 2, sz * (d * 0.46));
        col.castShadow = true;
        group.add(col);
      }
    }
    addBox(group, res, res.trimMat, w + 0.5, 0.75, d + 0.5, 0, 1.1 + h + 0.55, 0, true);
    // Glowing Aetherite crystal cluster atop ruin
    for (let i = -1; i <= 1; i++) {
      const shard = new THREE.Mesh(res.unitCone4, res.aetherMat);
      shard.scale.set(0.65, 2.4 + (i === 0 ? 1.4 : 0), 0.65);
      shard.position.set(i * 1.4, 1.1 + h + 1.8, 0);
      shard.rotation.z = i * 0.22;
      group.add(shard);
    }
    return group;
  }

  // ── SPECIAL LANDMARK: FORTRESS BUNKER / BASTION TOWER / GATEHOUSE ──
  if (archStyle === 'bunker' || archStyle === 'bastion_tower' || archStyle === 'fortress_gate') {
    const stories = archStyle === 'bastion_tower' ? 3 : archStyle === 'fortress_gate' ? 3 : 2;
    const h = archStyle === 'bunker' ? hToMeters(2.2) : getBuildingWallHeightMeters(stories);
    const wallMat = res.facadeMats[seedVal % res.facadeMats.length];
    addBox(group, res, res.plinthMat, w + 0.4, 2.0, d + 0.4, 0, 1.0, 0, true, true);
    addBox(group, res, wallMat, w, h, d, 0, 2.0 + h / 2, 0, true, true);
    addBox(group, res, res.trimMat, w + 0.6, 0.55, d + 0.6, 0, 2.0 + h + 0.25, 0);
    // Battlement merlons along parapet
    const merlonCount = Math.max(3, Math.floor(w / 2.4));
    for (let i = 0; i < merlonCount; i++) {
      const mx = -w * 0.44 + (i / Math.max(1, merlonCount - 1)) * w * 0.88;
      for (const sz of [-1, 1]) {
        addBox(group, res, wallMat, 1.1, 1.1, 0.55, mx, 2.0 + h + 1.05, sz * (d / 2 - 0.1));
      }
    }
    if (archStyle === 'bunker') {
      addBox(group, res, res.ironMat, w * 0.72, 0.55, d + 0.16, 0, 2.0 + h * 0.58, 0);
    } else if (archStyle === 'bastion_tower' || archStyle === 'fortress_gate') {
      // Imperial crimson fortress banners
      for (const sz of [-1, 1]) {
        addBox(group, res, res.bannerMat, 1.4, 4.4, 0.16, 0, 2.0 + h * 0.55, sz * (d / 2 + 0.16));
      }
    }
    return group;
  }

  // ── STANDARD MULTI-STORY EUROPEAN ARCHITECTURE (TOWNHOUSE, CITY HALL, CATHEDRAL, PALACE, FACTORY, WAREHOUSE, CHALET) ──
  const defaultStories: 1 | 2 | 3 | 4 =
    archStyle === 'cathedral' || archStyle === 'palace'
      ? 4
      : archStyle === 'city_hall'
        ? 3
        : theme === 'eisengrad_capital'
          ? (seedVal % 3 === 0 ? 4 : 3)
          : theme === 'brul_city' || theme === 'osthaven_urban' || theme === 'verden_night'
            ? (seedVal % 3 === 0 ? 3 : 2)
            : theme === 'foundry_dusk'
              ? 3
              : 2;

  const stories = obs.stories ?? defaultStories;
  const totalWallH = getBuildingWallHeightMeters(stories);
  const plinthH = Math.min(2.1, WORLD_SCALE.architecture.groundFloorM * 0.44);
  const upperWallH = Math.max(1.8, totalWallH - plinthH);

  const useBrick =
    theme === 'foundry_dusk' ||
    archStyle === 'factory_hall' ||
    archStyle === 'blast_furnace' ||
    (theme === 'osthaven_urban' && seedVal % 2 === 0);

  const wallMat = useBrick
    ? res.brickMat
    : res.facadeMats[seedVal % res.facadeMats.length];
  const roofMat = res.roofMats[seedVal % res.roofMats.length];

  // 1. Heavy Ground Stone Plinth
  addBox(group, res, res.plinthMat, w + 0.24, plinthH, d + 0.24, 0, plinthH / 2, 0, true, true);

  // 2. Main Multi-Story Masonry / Plaster Facade
  addBox(group, res, wallMat, w, upperWallH, d, 0, plinthH + upperWallH / 2, 0, true, true);

  // 3. Molded Floor Belt Courses, Corner Pilasters & Roofline Cornice
  for (let fl = 1; fl < stories; fl++) {
    const beltY = WORLD_SCALE.architecture.groundFloorM + (fl - 1) * WORLD_SCALE.architecture.upperFloorM;
    addBox(group, res, res.trimMat, w + 0.26, 0.24, d + 0.26, 0, beltY, 0);
  }
  addBox(group, res, res.trimMat, w + 0.48, 0.34, d + 0.48, 0, totalWallH + 0.14, 0);

  // Corner stone quoins / pilasters (strong architectural framing along narrow streets!)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(
        group,
        res,
        res.trimMat,
        0.44,
        totalWallH,
        0.44,
        sx * (w / 2 - 0.1),
        totalWallH / 2,
        sz * (d / 2 - 0.1),
      );
    }
  }

  // 4. Recessed Framed European Windows on ALL 4 FACES (North, South, East, West!)
  const winW = WORLD_SCALE.architecture.windowWidthM;
  const winH = WORLD_SCALE.architecture.windowHeightM;
  const baySpacing = WORLD_SCALE.architecture.windowBaySpacingM;
  const colsX = Math.max(1, Math.min(lowDetail ? 4 : 7, Math.floor((w - 1.4) / baySpacing)));
  const colsZ = Math.max(1, Math.min(lowDetail ? 3 : 6, Math.floor((d - 1.4) / baySpacing)));

  const placeWindow = (
    wx: number,
    wy: number,
    wz: number,
    alongZFace: boolean,
    isLit: boolean,
    withShutters: boolean,
  ) => {
    const fw = winW + 0.24;
    const fh = winH + 0.24;
    if (alongZFace) {
      const sign = wz >= 0 ? 1 : -1;
      // Outer recessed stone/timber frame
      addBox(group, res, res.frameMat, fw, fh, 0.16, wx, wy, wz + sign * 0.04);
      // Inner glass pane
      addBox(group, res, isLit ? res.litWindowMat : res.darkWindowMat, winW, winH, 0.12, wx, wy, wz + sign * 0.08);
      // Stone window sill ledge
      addBox(group, res, res.trimMat, fw + 0.18, 0.16, 0.34, wx, wy - fh / 2 - 0.04, wz + sign * 0.14);
      // Optional decorative side shutters (European character, Ref 4)
      if (withShutters && !lowDetail) {
        addBox(group, res, res.shutterMat, 0.32, winH, 0.08, wx - fw / 2 - 0.18, wy, wz + sign * 0.06);
        addBox(group, res, res.shutterMat, 0.32, winH, 0.08, wx + fw / 2 + 0.18, wy, wz + sign * 0.06);
      }
    } else {
      const sign = wx >= 0 ? 1 : -1;
      addBox(group, res, res.frameMat, 0.16, fh, fw, wx + sign * 0.04, wy, wz);
      addBox(group, res, isLit ? res.litWindowMat : res.darkWindowMat, 0.12, winH, winW, wx + sign * 0.08, wy, wz);
      addBox(group, res, res.trimMat, 0.34, 0.16, fw + 0.18, wx + sign * 0.14, wy - fh / 2 - 0.04, wz);
      if (withShutters && !lowDetail) {
        addBox(group, res, res.shutterMat, 0.08, winH, 0.32, wx + sign * 0.06, wy, wz - fw / 2 - 0.18);
        addBox(group, res, res.shutterMat, 0.08, winH, 0.32, wx + sign * 0.06, wy, wz + fw / 2 + 0.18);
      }
    }
  };

  const hasShutters =
    theme === 'brul_city' || theme === 'valley_bridge' || theme === 'alpine_snow' || theme === 'verden_night';

  for (let fl = 0; fl < stories; fl++) {
    const floorBase =
      fl === 0
        ? 0
        : WORLD_SCALE.architecture.groundFloorM + (fl - 1) * WORLD_SCALE.architecture.upperFloorM;
    const floorH =
      fl === 0 ? WORLD_SCALE.architecture.groundFloorM : WORLD_SCALE.architecture.upperFloorM;
    const wy = floorBase + floorH * 0.56;

    // North & South facades
    for (let i = 0; i < colsX; i++) {
      const t = colsX === 1 ? 0.5 : i / (colsX - 1);
      const wx = -w * 0.38 + t * w * 0.76;
      // Leave central ground-floor bay for framed European doorway!
      if (fl === 0 && colsX >= 3 && i === Math.floor(colsX / 2)) {
        const doorH = WORLD_SCALE.architecture.doorHeightM;
        const doorW = WORLD_SCALE.architecture.doorWidthM;
        for (const side of [-1, 1]) {
          addBox(group, res, res.trimMat, doorW + 0.42, doorH + 0.3, 0.24, wx, (doorH + 0.3) / 2, side * (d / 2 + 0.08));
          addBox(group, res, res.frameMat, doorW, doorH, 0.28, wx, doorH / 2, side * (d / 2 + 0.1));
        }
        continue;
      }
      const isLit = (seedVal + fl * 5 + i * 3) % (theme === 'verden_night' ? 2 : 3) === 0;
      placeWindow(wx, wy, d / 2, true, isLit, hasShutters);
      placeWindow(wx, wy, -d / 2, true, (seedVal + fl * 2 + i) % 3 === 0, hasShutters);
    }

    // East & West facades (vital for alley depth!)
    for (let j = 0; j < colsZ; j++) {
      const t = colsZ === 1 ? 0.5 : j / (colsZ - 1);
      const wz = -d * 0.38 + t * d * 0.76;
      const isLit = (seedVal + fl * 4 + j * 3) % (theme === 'verden_night' ? 2 : 3) === 0;
      placeWindow(w / 2, wy, wz, false, isLit, hasShutters);
      placeWindow(-w / 2, wy, wz, false, (seedVal + fl + j * 2) % 3 === 0, hasShutters);
    }
  }

  // 5. Ground-floor Shopfront Awnings, Balconies or Imperial Banners
  if (archStyle === 'city_hall' || archStyle === 'palace' || archStyle === 'cathedral') {
    // Grand front portico columns & pediment
    const colCount = Math.max(4, Math.min(6, Math.floor(w / 3.0)));
    for (let i = 0; i < colCount; i++) {
      const cx = -w * 0.36 + (i / Math.max(1, colCount - 1)) * w * 0.72;
      const col = new THREE.Mesh(res.unitCyl8, res.trimMat);
      col.scale.set(0.36, totalWallH * 0.72, 0.36);
      col.position.set(cx, (totalWallH * 0.72) / 2, d / 2 + 0.75);
      col.castShadow = true;
      group.add(col);
    }
    addBox(group, res, res.trimMat, w * 0.82, 0.65, 1.4, 0, totalWallH * 0.74, d / 2 + 0.65);
    // Banners flanking entrance
    for (const bx of [-w * 0.28, w * 0.28]) {
      addBox(group, res, res.bannerMat, 1.15, 4.2, 0.14, bx, totalWallH * 0.52, d / 2 + 0.24);
    }
  } else if (theme === 'eisengrad_capital') {
    for (const side of [-1, 1]) {
      addBox(group, res, res.bannerMat, 1.1, 4.0, 0.14, 0, totalWallH * 0.58, side * (d / 2 + 0.18));
    }
  } else if (
    (theme === 'brul_city' || theme === 'osthaven_urban' || theme === 'verden_night') &&
    seedVal % 2 === 0
  ) {
    const awningMat = res.awningMats[seedVal % res.awningMats.length];
    const awningH = WORLD_SCALE.architecture.groundFloorM - 0.55;
    for (const side of [-1, 1]) {
      const awning = new THREE.Mesh(res.unitBox, awningMat);
      awning.scale.set(w * 0.68, 0.16, 1.05);
      awning.position.set(0, awningH, side * (d / 2 + 0.45));
      awning.rotation.x = side * 0.28;
      group.add(awning);
    }
    // Second-floor wrought-iron balcony on taller townhouses
    if (stories >= 3 && !lowDetail) {
      const balY = WORLD_SCALE.architecture.groundFloorM + 0.15;
      addBox(group, res, res.trimMat, w * 0.44, 0.22, 0.95, 0, balY, d / 2 + 0.48);
      addBox(group, res, res.ironMat, w * 0.44, 0.85, 0.08, 0, balY + 0.5, d / 2 + 0.92);
    }
  }

  // 6. Authentic European Roofs (Mansard / Pitched / Cathedral Spires / Palace Dome / Factory Sawtooth)
  const roofStyle =
    obs.roofStyle ??
    (archStyle === 'palace'
      ? 'dome'
      : archStyle === 'factory_hall' || archStyle === 'blast_furnace'
        ? 'flat'
        : theme === 'eisengrad_capital' || archStyle === 'city_hall'
          ? 'mansard'
          : seedVal % 2 === 0
            ? 'mansard'
            : 'pitched');

  const roofH = getBuildingRoofHeightMeters(Math.min(w, d), roofStyle);

  if (archStyle === 'cathedral') {
    const roof = new THREE.Mesh(res.unitMansard4, roofMat);
    roof.scale.set((w + 0.5) / Math.SQRT2, roofH * 1.25, (d + 0.5) / Math.SQRT2);
    roof.position.y = totalWallH + 0.25 + (roofH * 1.25) / 2;
    roof.castShadow = true;
    group.add(roof);
    // Twin cathedral bell spires rising to ~16-17 H!
    for (const sx of [-1, 1]) {
      const tw = Math.min(4.2, w * 0.24);
      addBox(group, res, wallMat, tw, 9.5, tw, sx * (w * 0.34), totalWallH + 4.75, d * 0.34, true);
      const sp = new THREE.Mesh(res.unitCone4, roofMat);
      sp.scale.set((tw * 1.05) / Math.SQRT2, 8.8, (tw * 1.05) / Math.SQRT2);
      sp.position.set(sx * (w * 0.34), totalWallH + 9.5 + 4.4, d * 0.34);
      sp.castShadow = true;
      group.add(sp);
    }
  } else if (roofStyle === 'dome') {
    const roof = new THREE.Mesh(res.unitMansard4, roofMat);
    roof.scale.set((w + 0.45) / Math.SQRT2, roofH * 0.55, (d + 0.45) / Math.SQRT2);
    roof.position.y = totalWallH + 0.24 + (roofH * 0.55) / 2;
    group.add(roof);
    const drumR = Math.min(w, d) * 0.28;
    const drum = new THREE.Mesh(res.unitCyl8, res.trimMat);
    drum.scale.set(drumR, 2.8, drumR);
    drum.position.y = totalWallH + roofH * 0.55 + 1.4;
    const dome = new THREE.Mesh(res.unitCone4, roofMat);
    dome.scale.set(drumR * 1.38, 4.6, drumR * 1.38);
    dome.position.y = totalWallH + roofH * 0.55 + 2.8 + 2.3;
    dome.castShadow = true;
    addBox(group, res, res.brassMat, 0.22, 2.2, 0.22, 0, totalWallH + roofH * 0.55 + 8.3, 0);
    group.add(drum, dome);
  } else if (roofStyle === 'flat' || theme === 'foundry_dusk') {
    // Sawtooth industrial roof ridges + tall smokestacks
    const ridges = Math.max(2, Math.min(4, Math.floor(w / 4.5)));
    for (let i = 0; i < ridges; i++) {
      const rx = -w / 2 + ((i + 0.5) / ridges) * w;
      const saw = new THREE.Mesh(res.unitCone4, res.ironMat);
      saw.scale.set((w / ridges) * 0.72, 1.9, d * 0.7);
      saw.position.set(rx, totalWallH + 1.0, 0);
      group.add(saw);
    }
    const stacks = archStyle === 'blast_furnace' ? 2 : 1;
    for (let i = 0; i < stacks; i++) {
      const stackH = hToMeters(archStyle === 'blast_furnace' ? 6.5 : 4.5);
      const stack = new THREE.Mesh(res.unitCyl8, res.brickMat);
      stack.scale.set(0.85, stackH, 0.85);
      stack.position.set(w * 0.26 - i * 3.0, totalWallH + stackH / 2, -d * 0.2);
      stack.castShadow = true;
      group.add(stack);
    }
  } else if (roofStyle === 'mansard') {
    const mansard = new THREE.Mesh(res.unitMansard4, roofMat);
    mansard.scale.set((w + 0.5) / Math.SQRT2, roofH, (d + 0.5) / Math.SQRT2);
    mansard.position.y = totalWallH + 0.25 + roofH / 2;
    mansard.castShadow = true;
    group.add(mansard);
    // City Hall central cupola turret
    if (archStyle === 'city_hall') {
      const cup = new THREE.Mesh(res.unitBox, res.trimMat);
      cup.scale.set(3.2, 4.2, 3.2);
      cup.position.y = totalWallH + roofH + 2.0;
      const cupSpire = new THREE.Mesh(res.unitCone4, roofMat);
      cupSpire.scale.set(2.8, 4.6, 2.8);
      cupSpire.position.y = totalWallH + roofH + 6.2;
      group.add(cup, cupSpire);
    }
  } else {
    const pitched = new THREE.Mesh(res.unitCone4, roofMat);
    pitched.scale.set((w + 0.56) / Math.SQRT2, roofH, (d + 0.56) / Math.SQRT2);
    pitched.position.y = totalWallH + 0.24 + roofH / 2;
    pitched.castShadow = true;
    group.add(pitched);
  }

  // 7. Brick Chimneys (classic European roofline silhouettes)
  if (roofStyle !== 'flat' && roofStyle !== 'dome') {
    const chimCount = w > 10 ? 2 : 1;
    for (let i = 0; i < chimCount; i++) {
      const cx = chimCount === 1 ? w * 0.22 : (i === 0 ? -w * 0.26 : w * 0.26);
      addBox(
        group,
        res,
        res.plinthMat,
        0.78,
        2.3,
        0.78,
        cx,
        totalWallH + roofH * 0.72 + 0.9,
        -d * 0.16,
      );
    }
  }

  return mergeStaticGroupByMaterial(group);
}

/**
 * Merges static child meshes of a group by shared Material reference so each
 * multi-story European building (50-80 sub-boxes) renders in ~4-6 draw calls
 * instead of 60+, delivering a 10x draw-call reduction on dense urban maps.
 */
function mergeStaticGroupByMaterial(source: THREE.Group): THREE.Group {
  source.updateMatrixWorld(true);
  const buckets = new Map<
    THREE.Material,
    { geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }
  >();
  const keepNodes: THREE.Object3D[] = [];

  for (const child of source.children) {
    if (!(child instanceof THREE.Mesh) || child.userData?.keepSeparate) {
      keepNodes.push(child);
      continue;
    }
    const mat = Array.isArray(child.material) ? child.material[0] : child.material;
    if (!mat) {
      keepNodes.push(child);
      continue;
    }
    child.updateMatrix();
    const rawGeo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    rawGeo.applyMatrix4(child.matrix);
    // Keep only consistent core attributes for clean merging
    for (const key of Object.keys(rawGeo.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        rawGeo.deleteAttribute(key);
      }
    }
    if (!rawGeo.getAttribute('normal')) {
      rawGeo.computeVertexNormals();
    }
    if (!rawGeo.getAttribute('uv')) {
      const posCount = rawGeo.getAttribute('position').count;
      rawGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posCount * 2), 2));
    }

    let bucket = buckets.get(mat);
    if (!bucket) {
      bucket = { geos: [], castShadow: false, receiveShadow: false };
      buckets.set(mat, bucket);
    }
    bucket.geos.push(rawGeo);
    if (child.castShadow) bucket.castShadow = true;
    if (child.receiveShadow) bucket.receiveShadow = true;
  }

  const out = new THREE.Group();
  out.userData = { ...source.userData };
  for (const keep of keepNodes) {
    out.add(keep);
  }
  for (const [mat, bucket] of buckets.entries()) {
    const merged = mergeGeometries(bucket.geos, false);
    for (const g of bucket.geos) g.dispose();
    if (merged) {
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      out.add(mesh);
    }
  }
  return out;
}

/**
 * Generates authored 3D boulevards, side streets, alleys, sidewalks with curbs,
 * plazas, and iron tram/railway lines directly from `battle.roads` and `battle.districts`
 * so 3D ground geometry and the 2D Parchment Tactical Map are 100% synchronized.
 */
export function createWorldThoroughfaresMesh(
  battle: BattleState,
  textures: ProceduralTexturePack,
  res: ArchitectureSharedResources,
): THREE.Group {
  const group = new THREE.Group();
  const roads = battle.roads ?? [];
  const districts = battle.districts ?? [];
  if (roads.length === 0 && districts.length === 0) return group;

  const palette = res.palette;
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: palette.roadColor,
    roughness: battle.theme === 'verden_night' ? 0.34 : 0.86,
    metalness: battle.theme === 'verden_night' ? 0.24 : 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const alleyMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    color: new THREE.Color(palette.roadColor).multiplyScalar(0.92),
    roughness: battle.theme === 'verden_night' ? 0.36 : 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    color: palette.sidewalkColor,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: palette.curbColor,
    roughness: 0.82,
  });
  const dirtMat = new THREE.MeshStandardMaterial({
    color: battle.theme === 'alpine_snow' ? 0x9aa8b4 : 0xa39274,
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const ballastMat = new THREE.MeshStandardMaterial({
    color: 0x5c564f,
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const parkMat = new THREE.MeshStandardMaterial({
    color: battle.theme === 'alpine_snow' ? 0xd4e2ec : 0x547741,
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Render Plazas & Parks from districts
  for (const dist of districts) {
    if (!dist.w || !dist.h) continue;
    if (dist.kind !== 'plaza' && dist.kind !== 'park') continue;
    const center = worldToThree(
      dist.x + dist.w * 0.5,
      dist.y + dist.h * 0.5,
      battle.width,
      battle.height,
    );
    const pw = dist.w * BATTLE_SCALE;
    const pd = dist.h * BATTLE_SCALE;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(pw, pd),
      dist.kind === 'park' ? parkMat : sidewalkMat,
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(center.x, dist.kind === 'plaza' ? 0.036 : 0.03, center.z);
    mesh.receiveShadow = true;
    group.add(mesh);

    if (dist.kind === 'plaza') {
      // Ornamental stone border curb around plaza
      const borderT = 0.35;
      for (const sz of [-1, 1]) {
        const b = new THREE.Mesh(res.unitBox, curbMat);
        b.scale.set(pw, 0.11, borderT);
        b.position.set(center.x, 0.055, center.z + sz * (pd / 2));
        group.add(b);
      }
      for (const sx of [-1, 1]) {
        const b = new THREE.Mesh(res.unitBox, curbMat);
        b.scale.set(borderT, 0.11, pd);
        b.position.set(center.x + sx * (pw / 2), 0.055, center.z);
        group.add(b);
      }
    }
  }

  // Render Road / Boulevard / Alley / Railway / Tram segments
  for (const road of roads) {
    for (let i = 1; i < road.points.length; i++) {
      const p0 = worldToThree(road.points[i - 1].x, road.points[i - 1].y, battle.width, battle.height);
      const p1 = worldToThree(road.points[i].x, road.points[i].y, battle.width, battle.height);
      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.2) continue;

      const midX = (p0.x + p1.x) * 0.5;
      const midZ = (p0.z + p1.z) * 0.5;
      const angle = Math.atan2(dx, dz);
      const widthM = Math.max(1.8, road.width * BATTLE_SCALE);

      const segGroup = new THREE.Group();
      segGroup.position.set(midX, 0, midZ);
      segGroup.rotation.y = angle;

      if (road.kind === 'rail_line') {
        const bed = new THREE.Mesh(new THREE.PlaneGeometry(widthM, segLen + 0.5), ballastMat);
        bed.rotation.x = -Math.PI / 2;
        bed.position.y = 0.032;
        bed.receiveShadow = true;
        segGroup.add(bed);
        for (const rx of [-widthM * 0.28, widthM * 0.28]) {
          const rail = new THREE.Mesh(res.unitBox, res.ironMat);
          rail.scale.set(0.14, 0.1, segLen + 0.4);
          rail.position.set(rx, 0.09, 0);
          segGroup.add(rail);
        }
        // Wooden railway ties (spaced every ~1.2m)
        const tieCount = Math.min(48, Math.max(3, Math.floor(segLen / 1.35)));
        for (let t = 0; t < tieCount; t++) {
          const tz = -segLen / 2 + ((t + 0.5) / tieCount) * segLen;
          const tie = new THREE.Mesh(res.unitBox, res.frameMat);
          tie.scale.set(widthM * 0.86, 0.06, 0.24);
          tie.position.set(0, 0.05, tz);
          segGroup.add(tie);
        }
      } else {
        const surfaceMat =
          road.kind === 'dirt_road'
            ? dirtMat
            : road.kind === 'alley'
              ? alleyMat
              : roadMat;
        const yOff = road.kind === 'boulevard' ? 0.032 : road.kind === 'street' ? 0.028 : 0.024;
        const surf = new THREE.Mesh(new THREE.PlaneGeometry(widthM, segLen + 0.5), surfaceMat);
        surf.rotation.x = -Math.PI / 2;
        surf.position.y = yOff;
        surf.receiveShadow = true;
        segGroup.add(surf);

        if (road.hasSidewalks || road.kind === 'boulevard') {
          const swW = Math.min(3.1, Math.max(1.8, widthM * 0.16));
          for (const sx of [-1, 1]) {
            const sw = new THREE.Mesh(res.unitBox, sidewalkMat);
            sw.scale.set(swW, 0.11, segLen + 0.4);
            sw.position.set(sx * (widthM * 0.5 - swW * 0.5), 0.06, 0);
            sw.receiveShadow = true;
            segGroup.add(sw);

            const curb = new THREE.Mesh(res.unitBox, curbMat);
            curb.scale.set(0.24, 0.14, segLen + 0.4);
            curb.position.set(sx * (widthM * 0.5 - swW), 0.075, 0);
            segGroup.add(curb);
          }
        }

        if (road.kind === 'tram_line' || (road.kind === 'boulevard' && battle.theme === 'eisengrad_capital')) {
          for (const rx of [-1.05, 1.05]) {
            const rail = new THREE.Mesh(res.unitBox, res.ironMat);
            rail.scale.set(0.09, 0.04, segLen + 0.4);
            rail.position.set(rx, 0.045, 0);
            segGroup.add(rail);
          }
        }
      }

      group.add(segGroup);
    }
  }

  // Flatten thoroughfare segments so all sidewalks, curbs, and road stripes batch cleanly
  group.updateMatrixWorld(true);
  const flat = new THREE.Group();
  const childrenToFlatten: THREE.Mesh[] = [];
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      childrenToFlatten.push(obj);
    }
  });
  for (const m of childrenToFlatten) {
    const cloned = new THREE.Mesh(m.geometry, m.material);
    cloned.applyMatrix4(m.matrixWorld);
    cloned.castShadow = m.castShadow;
    cloned.receiveShadow = m.receiveShadow;
    flat.add(cloned);
  }
  return mergeStaticGroupByMaterial(flat);
}

/**
 * Populates instanced European streetlamps, street trees (3.6-7.0 H), and
 * park groves along authored boulevards & parks while keeping all roads,
 * camps, and doorways strictly unobstructed.
 */
export function createInstancedWorldDressing(
  battle: BattleState,
  res: ArchitectureSharedResources,
  sampleY: (x: number, z: number) => number,
  isSoftwareGl: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const roads = battle.roads ?? [];
  const districts = battle.districts ?? [];
  if (roads.length === 0 && districts.length === 0) return group;

  const isUrban =
    battle.theme === 'brul_city' ||
    battle.theme === 'osthaven_urban' ||
    battle.theme === 'eisengrad_capital' ||
    battle.theme === 'verden_night';

  const lampPositions: { x: number; y: number; z: number }[] = [];
  const treePositions: { x: number; y: number; z: number; scale: number; tint: number }[] = [];

  const isClearOfObstacles = (wx: number, wy: number, margin = 24): boolean => {
    if (wx < 24 || wx > battle.width - 24 || wy < 24 || wy > battle.height - 24) return false;
    for (let i = 0; i < battle.obstacles.length; i++) {
      const o = battle.obstacles[i];
      if (
        wx >= o.x - margin &&
        wx <= o.x + o.w + margin &&
        wy >= o.y - margin &&
        wy <= o.y + o.h + margin
      ) {
        return false;
      }
    }
    for (let i = 0; i < battle.camps.length; i++) {
      const c = battle.camps[i];
      if (Math.hypot(wx - c.x, wy - c.y) < c.radius + 26) return false;
    }
    return true;
  };

  // Helper: detect if a candidate streetlamp falls inside another road's carriageway or inside a plaza
  const isInsideOtherRoadOrPlaza = (wx: number, wy: number, ownerRoadId: string): boolean => {
    for (let i = 0; i < districts.length; i++) {
      const d = districts[i];
      if (d.kind === 'plaza' && d.w && d.h) {
        if (wx >= d.x + 12 && wx <= d.x + d.w - 12 && wy >= d.y + 12 && wy <= d.y + d.h - 12) {
          return true;
        }
      }
    }
    for (let r = 0; r < roads.length; r++) {
      const other = roads[r];
      if (other.id === ownerRoadId) continue;
      const halfW = other.width * 0.48 + 14;
      for (let i = 1; i < other.points.length; i++) {
        const a = other.points[i - 1];
        const b = other.points[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 1) continue;
        const t = Math.max(0, Math.min(1, ((wx - a.x) * dx + (wy - a.y) * dy) / lenSq));
        const px = a.x + dx * t;
        const py = a.y + dy * t;
        if (Math.hypot(wx - px, wy - py) < halfW) {
          return true;
        }
      }
    }
    return false;
  };

  // Place iron gas streetlamps along boulevards & main streets (never in intersections or plazas)
  if (isUrban) {
    for (const road of roads) {
      if (road.kind !== 'boulevard' && road.kind !== 'street') continue;
      const spacingPx = road.kind === 'boulevard' ? 280 : 380;
      for (let i = 1; i < road.points.length; i++) {
        const a = road.points[i - 1];
        const b = road.points[i];
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (segLen < 160) continue;
        const ux = (b.x - a.x) / segLen;
        const uy = (b.y - a.y) / segLen;
        const nx = -uy;
        const ny = ux;
        const count = Math.min(12, Math.floor(segLen / spacingPx));
        const offsetPx = road.width * 0.44;
        for (let k = 1; k <= count; k++) {
          const t = k / (count + 1);
          const bx = a.x + (b.x - a.x) * t;
          const by = a.y + (b.y - a.y) * t;
          for (const side of [-1, 1]) {
            const lx = bx + nx * offsetPx * side;
            const ly = by + ny * offsetPx * side;
            if (!isClearOfObstacles(lx, ly, 16)) continue;
            if (isInsideOtherRoadOrPlaza(lx, ly, road.id)) continue;
            const p3 = worldToThree(lx, ly, battle.width, battle.height);
            lampPositions.push({ x: p3.x, y: sampleY(p3.x, p3.z), z: p3.z });
          }
        }
      }
    }
  }

  // Place tall European park trees (3.6-6.8 H = 8-15m!) inside authored park districts
  for (const dist of districts) {
    if (dist.kind !== 'park' || !dist.w || !dist.h) continue;
    const cols = Math.max(2, Math.min(isSoftwareGl ? 3 : 5, Math.floor(dist.w / 140)));
    const rows = Math.max(2, Math.min(isSoftwareGl ? 3 : 5, Math.floor(dist.h / 140)));
    for (let ix = 0; ix < cols; ix++) {
      for (let iy = 0; iy < rows; iy++) {
        const hash = Math.sin((ix + 1) * 37.1 + (iy + 1) * 91.7 + dist.x) * 43758.5453;
        const jitterX = (hash - Math.floor(hash) - 0.5) * 42;
        const jitterY = (Math.sin(hash * 3.1) * 0.5) * 42;
        const wx = dist.x + ((ix + 0.5) / cols) * dist.w + jitterX;
        const wy = dist.y + ((iy + 0.5) / rows) * dist.h + jitterY;
        if (!isClearOfObstacles(wx, wy, 28)) continue;
        const p3 = worldToThree(wx, wy, battle.width, battle.height);
        treePositions.push({
          x: p3.x,
          y: sampleY(p3.x, p3.z),
          z: p3.z,
          scale: 0.85 + ((ix * 7 + iy * 13) % 5) * 0.14,
          tint: (ix + iy) % res.palette.foliageColors.length,
        });
      }
    }
  }

  const dummy = new THREE.Object3D();

  // Instanced Street Lamps (2 draw calls total!)
  if (lampPositions.length > 0) {
    const lampH = hToMeters(WORLD_SCALE.vegetation.lampPostH); // ~5.17 m
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.16, lampH, 6);
    const lanternGeo = new THREE.OctahedronGeometry(0.32, 0);
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffe8ad,
      emissive: 0xffab3b,
      emissiveIntensity: battle.theme === 'verden_night' ? 2.4 : 0.75,
      roughness: 0.2,
    });
    const poles = new THREE.InstancedMesh(poleGeo, res.ironMat, lampPositions.length);
    const lanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, lampPositions.length);
    for (let i = 0; i < lampPositions.length; i++) {
      const lp = lampPositions[i];
      dummy.position.set(lp.x, lp.y + lampH / 2, lp.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lp.x, lp.y + lampH + 0.18, lp.z);
      dummy.updateMatrix();
      lanterns.setMatrixAt(i, dummy.matrix);
    }
    poles.instanceMatrix.needsUpdate = true;
    lanterns.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    lanterns.computeBoundingSphere();
    group.add(poles, lanterns);
  }

  // Instanced Park Trees (true 4-6.5 H height = 9-14m!)
  if (treePositions.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.44, 4.4, 7);
    const canopyGeo = new THREE.DodecahedronGeometry(2.8, 1);
    const trunkMat = new THREE.MeshStandardMaterial({ color: res.palette.trunkColor, roughness: 0.92 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
    const col = new THREE.Color();

    for (let i = 0; i < treePositions.length; i++) {
      const tp = treePositions[i];
      dummy.position.set(tp.x, tp.y + 2.2 * tp.scale, tp.z);
      dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
      dummy.scale.set(tp.scale, tp.scale, tp.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x, tp.y + 6.0 * tp.scale, tp.z);
      dummy.scale.set(tp.scale * 1.12, tp.scale * 1.32, tp.scale * 1.12);
      dummy.updateMatrix();
      canopies.setMatrixAt(i, dummy.matrix);
      col.setHex(res.palette.foliageColors[tp.tint]);
      canopies.setColorAt(i, col);
    }
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    group.add(trunks, canopies);
  }

  return group;
}

/**
 * Builds rich off-map distant world vistas so NO location ever feels like a
 * rectangular floating board:
 *  - Urban maps: rings of distant European city blocks, pitched roofs & spires
 *  - Industrial maps: distant factory silhouettes & continuing railway tracks
 *  - Mountain/valley/bastion maps: layered distant alpine ridges & cliff walls
 *  - Coastal maps: outer headland cliffs & harbor silhouettes
 *
 * Uses `THREE.InstancedMesh` (only 3-4 draw calls total!) with `.computeBoundingSphere()`.
 */
export function createDistantWorldBackdrop(
  battle: BattleState,
  res: ArchitectureSharedResources,
  sampleY: (x: number, z: number) => number,
  isSoftwareGl: boolean,
): THREE.Group {
  const group = new THREE.Group();
  if (battle.theme === 'naval_dreadnought' || battle.theme === 'sky_airship') {
    return group;
  }

  const arenaW = battle.width * BATTLE_SCALE;
  const arenaH = battle.height * BATTLE_SCALE;
  const halfW = arenaW * 0.5;
  const halfH = arenaH * 0.5;
  const isUrban =
    battle.theme === 'brul_city' ||
    battle.theme === 'osthaven_urban' ||
    battle.theme === 'eisengrad_capital' ||
    battle.theme === 'verden_night' ||
    battle.theme === 'foundry_dusk';

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // 1. Distant Off-Map City Quarters & Rooftops (for Urban & Industrial biomes)
  if (isUrban) {
    const blocks: { x: number; z: number; w: number; h: number; d: number; colIdx: number }[] = [];
    const ringCount = isSoftwareGl ? 52 : 96;
    for (let i = 0; i < ringCount; i++) {
      const side = i % 4;
      const t = ((Math.floor(i / 4) + 0.5) / Math.ceil(ringCount / 4)) * 2 - 1;
      const depthBand = 12 + ((i * 19) % 58);
      let x = 0;
      let z = 0;
      if (side === 0) {
        x = t * (halfW + 44);
        z = -halfH - depthBand;
      } else if (side === 1) {
        x = t * (halfW + 44);
        z = halfH + depthBand;
      } else if (side === 2) {
        x = -halfW - depthBand;
        z = t * (halfH + 44);
      } else {
        x = halfW + depthBand;
        z = t * (halfH + 44);
      }
      // Leave central avenue sightlines open at north/south ends so streets visually continue!
      if (Math.abs(x) < 12 && (side === 0 || side === 1)) continue;
      if (Math.abs(z) < 12 && (side === 2 || side === 3)) continue;

      const bw = 9 + ((i * 11) % 12);
      const bd = 8 + ((i * 7) % 10);
      const stories = battle.theme === 'eisengrad_capital' ? 3 + (i % 2) : 2 + (i % 3);
      const bh = getBuildingWallHeightMeters(stories);
      blocks.push({
        x,
        z,
        w: bw,
        h: bh,
        d: bd,
        colIdx: i % res.palette.horizonBuildingColors.length,
      });
    }

    if (blocks.length > 0) {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      const roofMat = new THREE.MeshStandardMaterial({
        color: res.palette.roofs[0],
        roughness: 0.86,
      });
      const bodies = new THREE.InstancedMesh(res.unitBox, bodyMat, blocks.length);
      const roofs = new THREE.InstancedMesh(res.unitMansard4, roofMat, blocks.length);

      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const gy = sampleY(b.x, b.z);
        dummy.position.set(b.x, gy + b.h * 0.5 - 0.8, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        color.setHex(res.palette.horizonBuildingColors[b.colIdx]);
        bodies.setColorAt(i, color);

        const rh = Math.min(4.2, Math.min(b.w, b.d) * 0.32);
        dummy.position.set(b.x, gy + b.h + rh * 0.5 - 0.85, b.z);
        dummy.scale.set((b.w + 0.5) / Math.SQRT2, rh, (b.d + 0.5) / Math.SQRT2);
        dummy.updateMatrix();
        roofs.setMatrixAt(i, dummy.matrix);
      }
      bodies.instanceMatrix.needsUpdate = true;
      if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
      roofs.instanceMatrix.needsUpdate = true;
      bodies.computeBoundingSphere();
      roofs.computeBoundingSphere();
      group.add(bodies, roofs);
    }
  }

  // 2. Layered Distant Mountain / Hill Silhouettes Framing the Entire Horizon
  const peakCount = isSoftwareGl ? 24 : 38;
  const peakGeo = new THREE.ConeGeometry(1, 1, 6);
  const peakMat = new THREE.MeshStandardMaterial({
    color: res.palette.horizonHillColor,
    roughness: 0.95,
  });
  const peaks = new THREE.InstancedMesh(peakGeo, peakMat, peakCount);
  const radiusX = halfW + (isUrban ? 120 : 88);
  const radiusZ = halfH + (isUrban ? 120 : 88);
  const isAlpine =
    battle.theme === 'alpine_snow' ||
    battle.theme === 'iron_bastion' ||
    battle.theme === 'aether_ruins';

  for (let i = 0; i < peakCount; i++) {
    const a = (i / peakCount) * Math.PI * 2 + 0.13;
    const distJitter = 1.0 + ((i * 17) % 7) * 0.06;
    const px = Math.cos(a) * radiusX * distJitter;
    const pz = Math.sin(a) * radiusZ * distJitter;
    const pw = (isAlpine ? 48 : 56) + ((i * 23) % 32);
    const ph = (isAlpine ? 44 : 24) + ((i * 19) % (isAlpine ? 46 : 22));
    dummy.position.set(px, ph * 0.42 - 4, pz);
    dummy.rotation.set(0, i * 0.8, 0);
    dummy.scale.set(pw, ph, pw * 0.78);
    dummy.updateMatrix();
    peaks.setMatrixAt(i, dummy.matrix);
  }
  peaks.instanceMatrix.needsUpdate = true;
  peaks.computeBoundingSphere();
  group.add(peaks);

  return group;
}
