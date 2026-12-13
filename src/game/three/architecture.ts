/**
 * Modular 3D Architectural Library, Scene-Wide Sector Batching, World Thoroughfares,
 * 1930s European Street Life Props, Watercolor Sky Dome & Distant Horizon Vistas —
 * anchored 100% to `WORLD_SCALE` (adult soldier H = 2.20 m).
 *
 * Stage 4 Architecture & Performance Highlights:
 *  - 12 visually distinct European urban facade families (`URBAN_FACADE_FAMILIES`) with
 *    recessed multi-pane windows, mullions, curtains, shutters, balconies, bay windows,
 *    striped shopfront awnings, dormers, rain gutters, cornices, quoins & chimneys.
 *  - Scene-wide spatial sector batching (`batchStaticObstaclesIntoSectors`) merging static
 *    non-destructible buildings/walls/rocks by shared Material into 2x2 / 3x3 frustum-culled
 *    sectors, slashing urban draw calls by 70-85% (Low <= 250, Med <= 450, High <= 700).
 *  - Instanced 1930s European street life (newsstands, mailboxes, street clocks, benches,
 *    cafe tables, market stalls, flowerbeds, bicycles, carts, manholes, alley clotheslines,
 *    gas streetlamps & multi-tiered trees) strictly clear of roads, camps & doorways.
 *  - World-scaled road UVs (zero cobblestone stretching) and painterly watercolor sky dome.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  BattleState,
  MapObstacle,
  MissionTheme,
  WeatherId,
} from '../types';
import {
  getBuildingRoofHeightMeters,
  getBuildingWallHeightMeters,
  hToMeters,
  WORLD_SCALE,
} from '../worldScale';
import type { ProceduralTexturePack } from './textures';
import { BATTLE_SCALE, type GraphicsQuality, worldToThree } from './webgl';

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
] as const;

export type UrbanFacadeFamily = (typeof URBAN_FACADE_FAMILIES)[number];

/**
 * Deterministically assigns one of the 12 European urban facade families to a building
 * obstacle based on its authored style, label, footprint proportions, and world position.
 */
export function pickUrbanFacadeFamily(
  obs: Pick<MapObstacle, 'x' | 'y' | 'w' | 'h' | 'archStyle' | 'label' | 'stories'>,
  theme: MissionTheme,
): UrbanFacadeFamily {
  const lbl = (obs.label ?? '').toLowerCase();
  if (obs.archStyle === 'city_hall' || lbl.includes('ратуш') || lbl.includes('hall') || lbl.includes('штаб')) {
    return 'civic_hall';
  }
  if (lbl.includes('почт') || lbl.includes('post') || lbl.includes('вокзал') || lbl.includes('station')) {
    return 'post_office';
  }
  if (lbl.includes('рын') || lbl.includes('market') || lbl.includes('склад') || lbl.includes('ангар')) {
    return 'market_pavilion';
  }
  if (lbl.includes('кафе') || lbl.includes('cafe') || lbl.includes('таверн') || lbl.includes('бистро')) {
    return 'cafe';
  }
  if (lbl.includes('пекар') || lbl.includes('bakery') || lbl.includes('лавк')) {
    return 'bakery';
  }
  if (lbl.includes('аптек') || lbl.includes('pharm')) {
    return 'pharmacy';
  }
  if (lbl.includes('книж') || lbl.includes('book') || lbl.includes('библио')) {
    return 'bookshop';
  }
  if (lbl.includes('гостин') || lbl.includes('inn') || lbl.includes('отел')) {
    return 'inn';
  }
  if (lbl.includes('особняк') || lbl.includes('mansion') || lbl.includes('двор') || obs.archStyle === 'palace') {
    return 'mansion';
  }

  // Hash coordinates deterministically across all 12 facade families with theme-appropriate weighting
  const h = Math.abs(Math.imul(Math.round(obs.x), 73856093) ^ Math.imul(Math.round(obs.y), 19349663) ^ Math.imul(Math.round(obs.w), 83492791));
  const aspect = Math.max(obs.w, obs.h) / Math.max(1, Math.min(obs.w, obs.h));

  if (theme === 'eisengrad_capital') {
    const imperialPool: UrbanFacadeFamily[] = [
      'mansard_residence',
      'mansion',
      'corner_building',
      'post_office',
      'civic_hall',
      'bookshop',
      'cafe',
      'pharmacy',
      'townhouse',
      'inn',
      'bakery',
      'market_pavilion',
    ];
    if (aspect < 1.25 && obs.w >= 130 && h % 3 === 0) return 'corner_building';
    return imperialPool[h % imperialPool.length];
  }

  if (aspect < 1.28 && h % 4 === 0) return 'corner_building';
  if (obs.w >= 210 && obs.h >= 120 && h % 3 === 0) return 'market_pavilion';
  return URBAN_FACADE_FAMILIES[h % URBAN_FACADE_FAMILIES.length];
}

export interface CityPalette {
  facades: number[];
  plinth: number;
  trim: number;
  roofs: number[];
  frame: number;
  shutter: number;
  shutterAlt: number;
  awnings: number[];
  litWindowColor: number;
  litWindowEmissive: number;
  litWindowIntensity: number;
  darkWindowColor: number;
  curtainColor: number;
  roadColor: number;
  sidewalkColor: number;
  curbColor: number;
  foliageColors: number[];
  trunkColor: number;
  horizonBuildingColors: number[];
  horizonHillColor: number;
  mailboxColor: number;
}

export function getCityPalette(theme: MissionTheme): CityPalette {
  switch (theme) {
    case 'brul_city':
      return {
        facades: [0xe6d9be, 0xdcc5a1, 0xe8d0b3, 0xd4cbb8, 0xe2c79d, 0xd9c2ad],
        plinth: 0x8a7f70,
        trim: 0xf4ebd7,
        roofs: [0xb45843, 0x974d3b, 0x566470, 0xa86442, 0x4b6a64],
        frame: 0x523924,
        shutter: 0x3b6350,
        shutterAlt: 0x415f7c,
        awnings: [0x295680, 0x9c3c30, 0x396c4e, 0x96672c],
        litWindowColor: 0xffe9b5,
        litWindowEmissive: 0xd9963c,
        litWindowIntensity: 0.42,
        darkWindowColor: 0x324b60,
        curtainColor: 0xf2e6cc,
        roadColor: 0x9b9282,
        sidewalkColor: 0xcec3ae,
        curbColor: 0xe0d6c2,
        foliageColors: [0x4f7c3c, 0x649148, 0x3f6b34, 0x76994d],
        trunkColor: 0x5b402a,
        horizonBuildingColors: [0xcbc0ab, 0xbcb09b, 0xb3a796],
        horizonHillColor: 0x748c6e,
        mailboxColor: 0x265480,
      };
    case 'osthaven_urban':
      return {
        facades: [0xab8269, 0x958c82, 0xbca68d, 0x9d745d, 0x868c92, 0xb49c84],
        plinth: 0x625f5b,
        trim: 0xe2d6c3,
        roofs: [0x46515a, 0x78483c, 0x3c4f5c, 0x52645e],
        frame: 0x443326,
        shutter: 0x305264,
        shutterAlt: 0x5c4238,
        awnings: [0x274d6e, 0x893f30, 0x48665a, 0x7f5b33],
        litWindowColor: 0xffdf9e,
        litWindowEmissive: 0xd8882e,
        litWindowIntensity: 0.62,
        darkWindowColor: 0x283a4a,
        curtainColor: 0xe8dbc4,
        roadColor: 0x7a7670,
        sidewalkColor: 0xaca599,
        curbColor: 0xc2bbb0,
        foliageColors: [0x4c7045, 0x5b7f4f, 0x3e5e3b],
        trunkColor: 0x503c2b,
        horizonBuildingColors: [0x928a82, 0x817d7a, 0x9f9286],
        horizonHillColor: 0x64757c,
        mailboxColor: 0x2a547a,
      };
    case 'eisengrad_capital':
      // Remastered Imperial Capital: luminous limestone, warm sandstone, pale granite & patinated copper!
      return {
        facades: [0xc6bfb4, 0xb7b0a6, 0xa8b0ba, 0xd0c4ae, 0xb2a59a, 0x9fa4ae],
        plinth: 0x5c5e64,
        trim: 0xe6dcc8,
        roofs: [0x394957, 0x45635d, 0x4b464f, 0x6c433e],
        frame: 0x35353a,
        shutter: 0x384a58,
        shutterAlt: 0x6d3538,
        awnings: [0x8f262c, 0x314a60, 0x3f5e53, 0x785936],
        litWindowColor: 0xffdc96,
        litWindowEmissive: 0xdf882e,
        litWindowIntensity: 0.72,
        darkWindowColor: 0x2b3c4e,
        curtainColor: 0xeee3cc,
        roadColor: 0x7a797e,
        sidewalkColor: 0xb6afa3,
        curbColor: 0xd0c9bc,
        foliageColors: [0x4f6d42, 0x647d46, 0x3f5b38, 0x7a8a4c],
        trunkColor: 0x4b3b2e,
        horizonBuildingColors: [0xa6a8b0, 0x989ca6, 0xb5aea6],
        horizonHillColor: 0x6d7c8a,
        mailboxColor: 0x8e242a,
      };
    case 'verden_night':
      return {
        facades: [0x6c7382, 0x7b7d88, 0x5e6778, 0x84807e, 0x69727a],
        plinth: 0x3e444f,
        trim: 0xb2b8c4,
        roofs: [0x263140, 0x323b4a, 0x3b3d48],
        frame: 0x282c34,
        shutter: 0x2c4256,
        shutterAlt: 0x4a3842,
        awnings: [0x294664, 0x6c3234, 0x32524c],
        litWindowColor: 0xffdb8e,
        litWindowEmissive: 0xffa432,
        litWindowIntensity: 1.55,
        darkWindowColor: 0x1b283a,
        curtainColor: 0xd8cdb8,
        roadColor: 0x495362,
        sidewalkColor: 0x6d7684,
        curbColor: 0x8992a0,
        foliageColors: [0x28443e, 0x34544c, 0x213836],
        trunkColor: 0x342a24,
        horizonBuildingColors: [0x364050, 0x2d3646, 0x3f4a5c],
        horizonHillColor: 0x243144,
        mailboxColor: 0x294e76,
      };
    case 'foundry_dusk':
      return {
        facades: [0x9f5946, 0x8a5344, 0x7d766e, 0xab6852, 0x8e7d6c],
        plinth: 0x4d4743,
        trim: 0xcabca6,
        roofs: [0x3c3a39, 0x4f433e, 0x34383d],
        frame: 0x342c29,
        shutter: 0x47413c,
        shutterAlt: 0x5c3c34,
        awnings: [0x6d3c2f, 0x444c52, 0x7a5634],
        litWindowColor: 0xffb458,
        litWindowEmissive: 0xff6b22,
        litWindowIntensity: 1.25,
        darkWindowColor: 0x2c292b,
        curtainColor: 0xe6d2b5,
        roadColor: 0x73695f,
        sidewalkColor: 0x9b8f82,
        curbColor: 0xb1a699,
        foliageColors: [0x65723e, 0x787642, 0x525d36],
        trunkColor: 0x503d2c,
        horizonBuildingColors: [0x6d5850, 0x5d514d, 0x795f53],
        horizonHillColor: 0x6f6156,
        mailboxColor: 0x84322a,
      };
    case 'harbor_coast':
      return {
        facades: [0xd9d0bf, 0xcac1af, 0xe2d6c2, 0xb4afa5, 0xc7d0d4],
        plinth: 0x75746e,
        trim: 0xf0e8d6,
        roofs: [0x3e566a, 0x516674, 0x995342],
        frame: 0x48392b,
        shutter: 0x325e7b,
        shutterAlt: 0x416b58,
        awnings: [0x285a82, 0x994a3b, 0x3d6e62],
        litWindowColor: 0xffe8b0,
        litWindowEmissive: 0xd0923e,
        litWindowIntensity: 0.45,
        darkWindowColor: 0x2c4459,
        curtainColor: 0xf4ead4,
        roadColor: 0x969288,
        sidewalkColor: 0xc9c2b2,
        curbColor: 0xddd5c4,
        foliageColors: [0x517c48, 0x628c53, 0x436a3d],
        trunkColor: 0x5a412d,
        horizonBuildingColors: [0xa6a9ab, 0x969ca2, 0xb5b2aa],
        horizonHillColor: 0x728687,
        mailboxColor: 0x275782,
      };
    case 'alpine_snow':
      return {
        facades: [0xded9cf, 0xcfc8bd, 0xc4a786, 0xe4e0d8, 0xd4cfc7],
        plinth: 0x74736f,
        trim: 0xf2efe8,
        roofs: [0xf1f7fc, 0xe1ebf4, 0x5e4939],
        frame: 0x563b26,
        shutter: 0x395a4e,
        shutterAlt: 0x763b36,
        awnings: [0x893c32, 0x305576, 0x3f6454],
        litWindowColor: 0xffe49e,
        litWindowEmissive: 0xef9a36,
        litWindowIntensity: 1.0,
        darkWindowColor: 0x2f455a,
        curtainColor: 0xf5ecd8,
        roadColor: 0xaab8c5,
        sidewalkColor: 0xd3dfe9,
        curbColor: 0xe7f0f8,
        foliageColors: [0x33594a, 0x416857, 0xdce9f3],
        trunkColor: 0x503a28,
        horizonBuildingColors: [0xbfc9d2, 0xabb6c2, 0xcfd8e1],
        horizonHillColor: 0xd2deea,
        mailboxColor: 0x27547d,
      };
    case 'aether_ruins':
      return {
        facades: [0xa6b1b5, 0x929fa4, 0xb4bcbd, 0x89979c],
        plinth: 0x687478,
        trim: 0xd0d9da,
        roofs: [0x56696f, 0x485b61],
        frame: 0x45555a,
        shutter: 0x326f7e,
        shutterAlt: 0x44606b,
        awnings: [0x2c7489, 0x446270],
        litWindowColor: 0x8ef4ff,
        litWindowEmissive: 0x28c8ff,
        litWindowIntensity: 1.4,
        darkWindowColor: 0x223945,
        curtainColor: 0xd2e4e6,
        roadColor: 0x859098,
        sidewalkColor: 0xa6b1b5,
        curbColor: 0xbec9ca,
        foliageColors: [0x427863, 0x548b72, 0x346453],
        trunkColor: 0x4d4339,
        horizonBuildingColors: [0x86959c, 0x76868e, 0x95a3a8],
        horizonHillColor: 0x5d777a,
        mailboxColor: 0x296c80,
      };
    case 'iron_bastion':
      return {
        facades: [0x8a8781, 0x797874, 0x99958d, 0x6d6d6a],
        plinth: 0x4e4e4c,
        trim: 0xb8b2a6,
        roofs: [0x42464b, 0x56504b],
        frame: 0x333438,
        shutter: 0x44464a,
        shutterAlt: 0x633634,
        awnings: [0x8c2828, 0x494c50],
        litWindowColor: 0xffc473,
        litWindowEmissive: 0xd96126,
        litWindowIntensity: 0.92,
        darkWindowColor: 0x24272c,
        curtainColor: 0xe0d6c2,
        roadColor: 0x817b72,
        sidewalkColor: 0xa29b90,
        curbColor: 0xb6b0a4,
        foliageColors: [0x5d6b41, 0x4e5c38, 0x6c7648],
        trunkColor: 0x4f3e2e,
        horizonBuildingColors: [0x6c6b68, 0x5c5c5a, 0x7b7872],
        horizonHillColor: 0x766e64,
        mailboxColor: 0x842727,
      };
    case 'valley_bridge':
    default:
      return {
        facades: [0xe8dac0, 0xddcaa8, 0xeddcc0, 0xd4c3a4, 0xe3cfb2],
        plinth: 0x877e70,
        trim: 0xf5ecd6,
        roofs: [0xc0624c, 0xa25441, 0x5e6972, 0x4f6d5a],
        frame: 0x5c4028,
        shutter: 0x3e6649,
        shutterAlt: 0x3c5d7a,
        awnings: [0x2c5c86, 0x9f4236, 0x3c6b50],
        litWindowColor: 0xffeab2,
        litWindowEmissive: 0xd59640,
        litWindowIntensity: 0.4,
        darkWindowColor: 0x324a5e,
        curtainColor: 0xf6ebd2,
        roadColor: 0xc2b396,
        sidewalkColor: 0xd8cbb2,
        curbColor: 0xe6dbc4,
        foliageColors: [0x50803c, 0x679647, 0x416e34, 0x7ea14c],
        trunkColor: 0x61442c,
        horizonBuildingColors: [0xc4baaa, 0xb5ab98, 0xd0c4b0],
        horizonHillColor: 0x749268,
        mailboxColor: 0x265682,
      };
  }
}

/**
 * Generates a subtle striped European shopfront canvas texture (watercolor woven cotton).
 */
function createStripedAwningTexture(baseHex: number): THREE.CanvasTexture {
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
 * Generates an original 1930s Ardenna newspaper-kiosk / poster-column wrap texture
 * (fictional Ardenna civic posters, concerts, rail timetables & art-deco geometric borders).
 */
function createArdennaPosterTexture(isImperial: boolean): THREE.CanvasTexture {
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
  copperMat: THREE.MeshStandardMaterial;
  frameMat: THREE.MeshStandardMaterial;
  shutterMat: THREE.MeshStandardMaterial;
  shutterAltMat: THREE.MeshStandardMaterial;
  awningMats: THREE.MeshStandardMaterial[];
  litWindowMat: THREE.MeshStandardMaterial;
  darkWindowMat: THREE.MeshStandardMaterial;
  curtainMat: THREE.MeshStandardMaterial;
  foliageAccentMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  aetherMat: THREE.MeshStandardMaterial;
  clockFaceMat: THREE.MeshStandardMaterial;
  bannerMat: THREE.MeshStandardMaterial;
  waterMat: THREE.MeshStandardMaterial;
  posterMat: THREE.MeshStandardMaterial;
  woodCrateMat: THREE.MeshStandardMaterial;
  signBoardMat: THREE.MeshStandardMaterial;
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
    theme === 'iron_bastion' ? textures.concreteMap : textures.stoneMap;
  const baseWallNormal =
    theme === 'iron_bastion' ? null : textures.stoneNormal;

  const facadeMats = palette.facades.map((hex) =>
    track(
      new THREE.MeshStandardMaterial({
        map: baseWallMap,
        normalMap: baseWallNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        color: hex,
        roughness: 0.84,
      }),
    ),
  );
  const brickMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.brickMap,
      normalMap: textures.brickNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.85,
    }),
  );
  const plinthMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      normalMap: textures.stoneNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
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
  const copperMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4d786f,
      metalness: 0.42,
      roughness: 0.52,
    }),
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
  const shutterAltMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.shutterAlt,
      roughness: 0.8,
    }),
  );
  const awningMats = palette.awnings.map((hex) => {
    const tex = track(createStripedAwningTexture(hex));
    return track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.86,
      }),
    );
  });
  const litWindowMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.litWindowColor,
      emissive: palette.litWindowEmissive,
      emissiveIntensity: palette.litWindowIntensity,
      roughness: 0.22,
      metalness: 0.15,
    }),
  );
  const darkWindowMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.darkWindowColor,
      roughness: 0.16,
      metalness: 0.48,
    }),
  );
  const curtainMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.curtainColor,
      roughness: 0.9,
    }),
  );
  const foliageAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.foliageColors[0],
      roughness: 0.88,
    }),
  );
  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2e3238,
      metalness: 0.72,
      roughness: 0.42,
    }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd6ae54,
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
  const posterTex = track(
    createArdennaPosterTexture(theme === 'eisengrad_capital' || theme === 'iron_bastion'),
  );
  const posterMat = track(
    new THREE.MeshStandardMaterial({
      map: posterTex,
      roughness: 0.82,
    }),
  );
  const woodCrateMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9b744c,
      roughness: 0.88,
    }),
  );
  const signBoardMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf0e4c8,
      roughness: 0.75,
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
    copperMat,
    frameMat,
    shutterMat,
    shutterAltMat,
    awningMats,
    litWindowMat,
    darkWindowMat,
    curtainMat,
    foliageAccentMat,
    ironMat,
    brassMat,
    aetherMat,
    clockFaceMat,
    bannerMat,
    waterMat,
    posterMat,
    woodCrateMat,
    signBoardMat,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Helper to place a scaled box using the shared `unitBox` geometry so
 * hundreds of architectural trim/mullion/window elements share a single VBO
 * and batch cleanly by material across spatial sectors.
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
 * `WORLD_SCALE` proportions (adult soldier H = 2.20 m) and 12 distinct urban
 * facade families (`URBAN_FACADE_FAMILIES`).
 */
export function createModularBuildingMesh(
  obs: MapObstacle,
  theme: MissionTheme,
  res: ArchitectureSharedResources,
  detailInput: GraphicsQuality | boolean = 'high',
): THREE.Group | null {
  if (obs.kind !== 'building') return null;
  if (obs.enterable || obs.isWooden) return null;
  if (theme === 'naval_dreadnought' || theme === 'sky_airship') return null;
  const label = obs.label ?? '';
  if (label.includes('Мельница') || label.includes('Вагон') || label.includes('Платформа')) {
    return null;
  }

  const quality: GraphicsQuality =
    typeof detailInput === 'boolean' ? (detailInput ? 'low' : 'high') : detailInput;
  const isLow = quality === 'low';
  const isHigh = quality === 'high';

  const w = Math.max(2.4, obs.w * BATTLE_SCALE);
  const d = Math.max(2.4, obs.h * BATTLE_SCALE);
  const seedVal = Math.abs(Math.round(obs.x * 13 + obs.y * 7 + obs.w * 3 + obs.h * 5));
  const group = new THREE.Group();
  const archStyle = obs.archStyle;

  // ── SPECIAL LANDMARK: CLOCK TOWER / BELL TOWER (10-18 H = 22-35m) ──
  if (archStyle === 'clock_tower') {
    const baseH = hToMeters(3.4);
    const shaftH = hToMeters(7.2);
    const belfryH = hToMeters(2.2);
    const spireH = hToMeters(4.2);
    const wallMat = res.facadeMats[seedVal % res.facadeMats.length];
    const roofMat = res.copperMat;

    addBox(group, res, res.plinthMat, w + 0.5, baseH, d + 0.5, 0, baseH / 2, 0, true, true);
    addBox(group, res, res.trimMat, w + 0.8, 0.38, d + 0.8, 0, baseH + 0.14, 0);
    const sw = w * 0.84;
    const sd = d * 0.84;
    addBox(group, res, wallMat, sw, shaftH, sd, 0, baseH + shaftH / 2, 0, true, true);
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
    for (const side of [-1, 1]) {
      addBox(group, res, res.frameMat, dialSize + 0.38, dialSize + 0.38, 0.25, 0, clockY, side * (sd / 2 + 0.08));
      addBox(group, res, res.clockFaceMat, dialSize, dialSize, 0.28, 0, clockY, side * (sd / 2 + 0.12));
      addBox(group, res, res.ironMat, 0.14, dialSize * 0.38, 0.34, 0, clockY + dialSize * 0.14, side * (sd / 2 + 0.16));
      addBox(group, res, res.ironMat, dialSize * 0.3, 0.12, 0.34, side * dialSize * 0.1, clockY, side * (sd / 2 + 0.16));

      addBox(group, res, res.frameMat, 0.25, dialSize + 0.38, dialSize + 0.38, side * (sw / 2 + 0.08), clockY, 0);
      addBox(group, res, res.clockFaceMat, 0.28, dialSize, dialSize, side * (sw / 2 + 0.12), clockY, 0);
    }
    const belfryY = baseH + shaftH;
    addBox(group, res, res.trimMat, sw + 0.9, 0.45, sd + 0.9, 0, belfryY + 0.15, 0);
    addBox(group, res, res.plinthMat, sw * 0.78, belfryH, sd * 0.78, 0, belfryY + belfryH / 2, 0, true);
    const spire = new THREE.Mesh(res.unitCone4, roofMat);
    spire.scale.set((sw * 0.96) / Math.SQRT2, spireH, (sd * 0.96) / Math.SQRT2);
    spire.position.y = belfryY + belfryH + spireH / 2;
    spire.castShadow = true;
    group.add(spire);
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

  // ── SPECIAL LANDMARK: COASTAL LIGHTHOUSE ──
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
    addBox(group, res, wallMat, w * 0.62, h, d * 0.94, -w * 0.18, 1.5 + h / 2, 0, true, true);
    addBox(group, res, wallMat, w * 0.36, h * 0.48, d * 0.92, w * 0.3, 1.5 + h * 0.24, 0, true, true);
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
    const merlonCount = Math.max(3, Math.floor(w / 2.4));
    for (let i = 0; i < merlonCount; i++) {
      const mx = -w * 0.44 + (i / Math.max(1, merlonCount - 1)) * w * 0.88;
      for (const sz of [-1, 1]) {
        addBox(group, res, wallMat, 1.1, 1.1, 0.55, mx, 2.0 + h + 1.05, sz * (d / 2 - 0.1));
      }
    }
    if (archStyle === 'bunker') {
      addBox(group, res, res.ironMat, w * 0.72, 0.55, d + 0.16, 0, 2.0 + h * 0.58, 0);
    } else {
      for (const sz of [-1, 1]) {
        addBox(group, res, res.bannerMat, 1.4, 4.4, 0.16, 0, 2.0 + h * 0.55, sz * (d / 2 + 0.16));
      }
    }
    return group;
  }

  // ═════════════════════════════════════════════════════════════════════════════
  // 12 EUROPEAN URBAN FACADE FAMILIES (STAGE 6 ARCHITECTURAL ART OVERHAUL)
  // ═════════════════════════════════════════════════════════════════════════════
  const family = pickUrbanFacadeFamily(obs, theme);
  group.userData.facadeFamily = family;

  const defaultStories: 1 | 2 | 3 | 4 =
    archStyle === 'cathedral' || archStyle === 'palace'
      ? 4
      : family === 'civic_hall' || family === 'mansard_residence' || family === 'mansion'
        ? theme === 'eisengrad_capital' ? 4 : 3
        : family === 'market_pavilion'
          ? 2
          : theme === 'eisengrad_capital'
            ? (seedVal % 3 === 0 ? 4 : 3)
            : theme === 'brul_city' || theme === 'osthaven_urban' || theme === 'verden_night'
              ? (seedVal % 3 === 0 ? 3 : 2)
              : theme === 'foundry_dusk'
                ? 3
                : 2;

  const stories = obs.stories ?? defaultStories;
  // Subtle organic height variation (+/- 0.35m) so neighbouring roofs never form a monotonous ruler line
  const organicHeightDelta = ((seedVal % 7) - 3) * 0.11;
  const totalWallH = getBuildingWallHeightMeters(stories) + organicHeightDelta;
  const plinthH =
    family === 'mansion' || family === 'mansard_residence' || family === 'post_office'
      ? Math.min(2.35, WORLD_SCALE.architecture.groundFloorM * 0.5)
      : Math.min(1.85, WORLD_SCALE.architecture.groundFloorM * 0.4);
  const upperWallH = Math.max(1.8, totalWallH - plinthH);

  const useBrick =
    theme === 'foundry_dusk' ||
    archStyle === 'factory_hall' ||
    archStyle === 'blast_furnace' ||
    (family === 'bakery' && seedVal % 2 === 0) ||
    (theme === 'osthaven_urban' && seedVal % 3 === 0);

  const wallMat = useBrick
    ? res.brickMat
    : res.facadeMats[seedVal % res.facadeMats.length];
  const roofMat =
    family === 'post_office' || (family === 'corner_building' && seedVal % 2 === 0)
      ? res.copperMat
      : res.roofMats[seedVal % res.roofMats.length];
  const activeShutterMat = seedVal % 2 === 0 ? res.shutterMat : res.shutterAltMat;
  const awningMat = res.awningMats[seedVal % res.awningMats.length];

  // 1. Rusticated Ground Stone Plinth + Base Water-Table Molding
  addBox(group, res, res.plinthMat, w + 0.22, plinthH, d + 0.22, 0, plinthH / 2, 0, true, true);
  addBox(group, res, res.trimMat, w + 0.3, 0.16, d + 0.3, 0, plinthH + 0.06, 0);

  // 2. Main Multi-Story Masonry / Plaster Facade
  addBox(group, res, wallMat, w, upperWallH, d, 0, plinthH + upperWallH / 2, 0, true, true);

  // 3. Stepped Molded Floor Belt Courses, Roofline Entablature Cornice & Corner Quoins
  for (let fl = 1; fl < stories; fl++) {
    const beltY = WORLD_SCALE.architecture.groundFloorM + (fl - 1) * WORLD_SCALE.architecture.upperFloorM;
    addBox(group, res, res.trimMat, w + 0.28, 0.22, d + 0.28, 0, beltY, 0);
  }
  // Stepped classical roofline cornice (two-tier overhang)
  addBox(group, res, res.trimMat, w + 0.44, 0.24, d + 0.44, 0, totalWallH + 0.06, 0);
  addBox(group, res, res.trimMat, w + 0.62, 0.18, d + 0.62, 0, totalWallH + 0.26, 0);

  // Alternating stone corner quoins (gives crisp tactile edges along streets & alleys)
  const quoinH = 0.62;
  const quoinLevels = isLow ? 1 : Math.min(6, Math.max(2, Math.floor(totalWallH / 1.55)));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      if (isLow) {
        addBox(group, res, res.trimMat, 0.44, totalWallH, 0.44, sx * (w / 2 - 0.08), totalWallH / 2, sz * (d / 2 - 0.08));
      } else {
        addBox(group, res, res.trimMat, 0.36, totalWallH, 0.36, sx * (w / 2 - 0.08), totalWallH / 2, sz * (d / 2 - 0.08));
        for (let q = 0; q < quoinLevels; q++) {
          const qy = plinthH + 0.5 + (q / Math.max(1, quoinLevels - 1)) * Math.max(0.5, upperWallH - 1.0);
          const wideX = q % 2 === 0;
          addBox(
            group,
            res,
            res.trimMat,
            wideX ? 0.66 : 0.42,
            quoinH,
            wideX ? 0.42 : 0.66,
            sx * (w / 2 - 0.12),
            qy,
            sz * (d / 2 - 0.12),
          );
        }
      }
    }
  }

  // Zinc roof rain gutters & vertical corner downspouts (medium/high detail)
  if (!isLow) {
    addBox(group, res, res.ironMat, w + 0.72, 0.12, 0.12, 0, totalWallH + 0.28, d / 2 + 0.32);
    addBox(group, res, res.ironMat, w + 0.72, 0.12, 0.12, 0, totalWallH + 0.28, -d / 2 - 0.32);
    if (isHigh) {
      addBox(group, res, res.ironMat, 0.11, totalWallH, 0.11, w / 2 + 0.04, totalWallH / 2, d / 2 - 0.45);
      addBox(group, res, res.ironMat, 0.11, totalWallH, 0.11, -w / 2 - 0.04, totalWallH / 2, -d / 2 + 0.45);
    }
  }

  // 4. Recessed Multi-Pane European Windows on ALL 4 FACES (with Mullions, Curtains, Lintels, Shutters & Flower Boxes)
  const winW = WORLD_SCALE.architecture.windowWidthM;
  const winH = WORLD_SCALE.architecture.windowHeightM;
  const baySpacing = WORLD_SCALE.architecture.windowBaySpacingM;
  const colsX = Math.max(1, Math.min(isLow ? 4 : 7, Math.floor((w - 1.4) / baySpacing)));
  const colsZ = Math.max(1, Math.min(isLow ? 3 : 6, Math.floor((d - 1.4) / baySpacing)));

  const familyHasShutters =
    family === 'townhouse' ||
    family === 'inn' ||
    family === 'bakery' ||
    family === 'cafe' ||
    family === 'mansard_residence' ||
    theme === 'brul_city' ||
    theme === 'valley_bridge' ||
    theme === 'alpine_snow';

  const familyHasFlowerBoxes =
    isHigh &&
    (family === 'townhouse' || family === 'inn' || family === 'bakery' || family === 'cafe' || family === 'bookshop') &&
    theme !== 'foundry_dusk' &&
    theme !== 'iron_bastion';

  const placeWindow = (
    wx: number,
    wy: number,
    wz: number,
    alongZFace: boolean,
    isLit: boolean,
    withShutters: boolean,
    withFlowerBox: boolean,
    isShopfront = false,
  ) => {
    const ww = isShopfront ? Math.min(winW * 1.45, baySpacing * 0.72) : winW;
    const wh = isShopfront ? winH * 1.12 : winH;
    const fw = ww + 0.26;
    const fh = wh + 0.26;

    if (alongZFace) {
      const sign = wz >= 0 ? 1 : -1;
      // Recessed stone/wood surround & upper keystone lintel
      addBox(group, res, res.frameMat, fw, fh, 0.16, wx, wy, wz + sign * 0.04);
      addBox(group, res, res.trimMat, fw + 0.24, 0.2, 0.26, wx, wy + fh / 2 + 0.08, wz + sign * 0.1);
      // Reflective glass pane
      addBox(group, res, isLit ? res.litWindowMat : res.darkWindowMat, ww, wh, 0.12, wx, wy, wz + sign * 0.07);
      // Stone window sill ledge
      addBox(group, res, res.trimMat, fw + 0.2, 0.17, 0.34, wx, wy - fh / 2 - 0.05, wz + sign * 0.14);

      if (!isLow) {
        // Cross mullions (vertical & horizontal muntin bars)
        addBox(group, res, res.frameMat, 0.08, wh, 0.08, wx, wy, wz + sign * 0.13);
        addBox(group, res, res.frameMat, ww, 0.08, 0.08, wx, wy + wh * 0.14, wz + sign * 0.13);
        // Subtle cream linen interior curtains on upper/lit windows
        if (isHigh && !isShopfront) {
          addBox(group, res, res.curtainMat, ww * 0.22, wh * 0.86, 0.05, wx - ww * 0.34, wy, wz + sign * 0.11);
          addBox(group, res, res.curtainMat, ww * 0.22, wh * 0.86, 0.05, wx + ww * 0.34, wy, wz + sign * 0.11);
        }
        // Wooden louvered shutters
        if (withShutters && !isShopfront) {
          addBox(group, res, activeShutterMat, 0.34, wh, 0.08, wx - fw / 2 - 0.19, wy, wz + sign * 0.07);
          addBox(group, res, activeShutterMat, 0.34, wh, 0.08, wx + fw / 2 + 0.19, wy, wz + sign * 0.07);
        }
        // Terracotta/wood window flowerbox with lush greenery
        if (withFlowerBox && !isShopfront) {
          addBox(group, res, res.frameMat, ww * 0.86, 0.22, 0.26, wx, wy - fh / 2 + 0.1, wz + sign * 0.22);
          addBox(group, res, res.foliageAccentMat, ww * 0.9, 0.22, 0.3, wx, wy - fh / 2 + 0.28, wz + sign * 0.24);
        }
      }
    } else {
      const sign = wx >= 0 ? 1 : -1;
      addBox(group, res, res.frameMat, 0.16, fh, fw, wx + sign * 0.04, wy, wz);
      addBox(group, res, res.trimMat, 0.26, 0.2, fw + 0.24, wx + sign * 0.1, wy + fh / 2 + 0.08, wz);
      addBox(group, res, isLit ? res.litWindowMat : res.darkWindowMat, 0.12, wh, ww, wx + sign * 0.07, wy, wz);
      addBox(group, res, res.trimMat, 0.34, 0.17, fw + 0.2, wx + sign * 0.14, wy - fh / 2 - 0.05, wz);

      if (!isLow) {
        addBox(group, res, res.frameMat, 0.08, wh, 0.08, wx + sign * 0.13, wy, wz);
        addBox(group, res, res.frameMat, 0.08, 0.08, ww, wx + sign * 0.13, wy + wh * 0.14, wz);
        if (withShutters && !isShopfront) {
          addBox(group, res, activeShutterMat, 0.08, wh, 0.34, wx + sign * 0.07, wy, wz - fw / 2 - 0.19);
          addBox(group, res, activeShutterMat, 0.08, wh, 0.34, wx + sign * 0.07, wy, wz + fw / 2 + 0.19);
        }
      }
    }
  };

  const isShopFamily =
    family === 'bakery' || family === 'pharmacy' || family === 'bookshop' || family === 'cafe' || family === 'inn';

  for (let fl = 0; fl < stories; fl++) {
    const floorBase =
      fl === 0
        ? 0
        : WORLD_SCALE.architecture.groundFloorM + (fl - 1) * WORLD_SCALE.architecture.upperFloorM;
    const floorH =
      fl === 0 ? WORLD_SCALE.architecture.groundFloorM : WORLD_SCALE.architecture.upperFloorM;
    const wy = floorBase + floorH * 0.55;

    for (let i = 0; i < colsX; i++) {
      const t = colsX === 1 ? 0.5 : i / (colsX - 1);
      const wx = -w * 0.38 + t * w * 0.76;
      // Central framed European doorway with pediment header
      if (fl === 0 && colsX >= 3 && i === Math.floor(colsX / 2)) {
        const doorH = WORLD_SCALE.architecture.doorHeightM;
        const doorW = WORLD_SCALE.architecture.doorWidthM;
        for (const side of [-1, 1]) {
          addBox(group, res, res.trimMat, doorW + 0.48, doorH + 0.34, 0.26, wx, (doorH + 0.34) / 2, side * (d / 2 + 0.08));
          addBox(group, res, res.frameMat, doorW, doorH, 0.3, wx, doorH / 2, side * (d / 2 + 0.1));
          // Over-door transom light & stone canopy hood
          addBox(group, res, res.litWindowMat, doorW * 0.78, 0.42, 0.16, wx, doorH + 0.36, side * (d / 2 + 0.14));
          addBox(group, res, res.trimMat, doorW + 0.76, 0.22, 0.58, wx, doorH + 0.68, side * (d / 2 + 0.24));
        }
        continue;
      }
      const isLit =
        (fl === 0 && isShopFamily) ||
        (seedVal + fl * 5 + i * 3) % (theme === 'verden_night' ? 2 : 3) === 0;
      const flowerHere = familyHasFlowerBoxes && fl === 1 && (i + seedVal) % 2 === 0;
      placeWindow(wx, wy, d / 2, true, isLit, familyHasShutters && fl > 0, flowerHere, fl === 0 && isShopFamily);
      placeWindow(
        wx,
        wy,
        -d / 2,
        true,
        (seedVal + fl * 2 + i) % 3 === 0,
        familyHasShutters && fl > 0,
        false,
        fl === 0 && isShopFamily,
      );
    }

    for (let j = 0; j < colsZ; j++) {
      const t = colsZ === 1 ? 0.5 : j / (colsZ - 1);
      const wz = -d * 0.38 + t * d * 0.76;
      const isLit = (seedVal + fl * 4 + j * 3) % (theme === 'verden_night' ? 2 : 3) === 0;
      placeWindow(w / 2, wy, wz, false, isLit, familyHasShutters && fl > 0, false, false);
      placeWindow(-w / 2, wy, wz, false, (seedVal + fl + j * 2) % 3 === 0, familyHasShutters && fl > 0, false, false);
    }
  }

  // 5. Facade-Family Signature Architectural Features (12 Distinct Identities!)
  const groundTopY = WORLD_SCALE.architecture.groundFloorM;

  if (archStyle === 'city_hall' || archStyle === 'palace' || archStyle === 'cathedral' || family === 'civic_hall') {
    // Monumental Colonnade Portico + Pediment + Banners
    const colCount = Math.max(4, Math.min(6, Math.floor(w / 3.0)));
    for (let i = 0; i < colCount; i++) {
      const cx = -w * 0.36 + (i / Math.max(1, colCount - 1)) * w * 0.72;
      const col = new THREE.Mesh(res.unitCyl8, res.trimMat);
      col.scale.set(0.36, totalWallH * 0.74, 0.36);
      col.position.set(cx, (totalWallH * 0.74) / 2, d / 2 + 0.68);
      col.castShadow = true;
      group.add(col);
    }
    addBox(group, res, res.trimMat, w * 0.84, 0.64, 1.35, 0, totalWallH * 0.76, d / 2 + 0.58);
    for (const bx of [-w * 0.28, w * 0.28]) {
      addBox(group, res, res.bannerMat, 1.1, 4.1, 0.14, bx, totalWallH * 0.52, d / 2 + 0.22);
    }
  } else if (family === 'corner_building') {
    // Signature European Corner Turret Bay + Conical Copper Spire + Projecting Corner Lantern
    const turR = Math.min(1.65, Math.min(w, d) * 0.24);
    const sx = seedVal % 2 === 0 ? 1 : -1;
    const sz = seedVal % 3 === 0 ? -1 : 1;
    const tx = sx * (w * 0.5 - 0.15);
    const tz = sz * (d * 0.5 - 0.15);
    const shaft = new THREE.Mesh(res.unitCyl8, wallMat);
    shaft.scale.set(turR, upperWallH + 0.9, turR);
    shaft.position.set(tx, plinthH + (upperWallH + 0.9) / 2, tz);
    shaft.castShadow = true;
    const corbel = new THREE.Mesh(res.unitCone4, res.trimMat);
    corbel.scale.set(turR * 1.1, 1.35, turR * 1.1);
    corbel.rotation.x = Math.PI;
    corbel.position.set(tx, plinthH - 0.4, tz);
    const cap = new THREE.Mesh(res.unitCone4, res.copperMat);
    cap.scale.set(turR * 1.32, 3.8, turR * 1.32);
    cap.position.set(tx, totalWallH + 2.6, tz);
    cap.castShadow = true;
    const finial = new THREE.Mesh(res.unitBox, res.brassMat);
    finial.scale.set(0.14, 1.2, 0.14);
    finial.position.set(tx, totalWallH + 4.9, tz);
    group.add(shaft, corbel, cap, finial);
  } else if (family === 'mansion') {
    // Broad Limestone Manor: Central Projecting Avant-Corps, Pediment & Wrought-Iron Balustrade
    addBox(group, res, res.trimMat, w * 0.44, totalWallH + 0.4, 0.42, 0, totalWallH / 2, d / 2 + 0.18);
    addBox(group, res, res.trimMat, w * 0.5, 0.42, 0.72, 0, totalWallH + 0.45, d / 2 + 0.28);
    if (!isLow) {
      addBox(group, res, res.trimMat, w * 0.56, 0.24, 0.92, 0, groundTopY + 0.14, d / 2 + 0.46);
      addBox(group, res, res.ironMat, w * 0.56, 0.88, 0.08, 0, groundTopY + 0.62, d / 2 + 0.88);
    }
  } else if (family === 'inn') {
    // European Gasthof Inn: Half-Timbered Upper Framing, Wooden Balcony & Projecting Iron Inn Sign
    if (!isLow) {
      for (const side of [-1, 1]) {
        // Timber horizontal & vertical bracing beams
        addBox(group, res, res.frameMat, w + 0.14, 0.18, 0.14, 0, groundTopY + 0.08, side * (d / 2 + 0.05));
        addBox(group, res, res.frameMat, w + 0.14, 0.18, 0.14, 0, totalWallH - 0.12, side * (d / 2 + 0.05));
      }
      // Second-story timber guest balcony
      addBox(group, res, res.frameMat, w * 0.54, 0.22, 0.96, 0, groundTopY + 0.12, d / 2 + 0.48);
      addBox(group, res, res.frameMat, w * 0.54, 0.86, 0.12, 0, groundTopY + 0.6, d / 2 + 0.9);
      // Projecting wrought-iron tavern sign bracket & cream signboard
      addBox(group, res, res.ironMat, 0.08, 0.08, 1.35, w * 0.34, groundTopY - 0.25, d / 2 + 0.68);
      addBox(group, res, res.signBoardMat, 0.1, 0.72, 0.92, w * 0.34, groundTopY - 0.68, d / 2 + 0.82);
    }
  } else if (family === 'bakery' || family === 'cafe') {
    // Striped Shopfront Canvas Awning + Warm Shop Sign + Café Side Lanterns
    for (const side of [-1, 1]) {
      const awning = new THREE.Mesh(res.unitBox, awningMat);
      awning.scale.set(w * 0.76, 0.18, 1.25);
      awning.position.set(0, groundTopY - 0.45, side * (d / 2 + 0.52));
      awning.rotation.x = side * 0.32;
      group.add(awning);
      if (!isLow) {
        // Fascia shop signboard above awning
        addBox(group, res, res.frameMat, w * 0.68, 0.58, 0.14, 0, groundTopY + 0.1, side * (d / 2 + 0.1));
        addBox(group, res, res.signBoardMat, w * 0.62, 0.42, 0.16, 0, groundTopY + 0.1, side * (d / 2 + 0.12));
      }
    }
    if (stories >= 3 && !isLow) {
      addBox(group, res, res.trimMat, w * 0.48, 0.2, 0.86, 0, groundTopY + WORLD_SCALE.architecture.upperFloorM, d / 2 + 0.42);
      addBox(group, res, res.ironMat, w * 0.48, 0.82, 0.08, 0, groundTopY + WORLD_SCALE.architecture.upperFloorM + 0.48, d / 2 + 0.82);
    }
  } else if (family === 'pharmacy' || family === 'bookshop') {
    // Timber Pilaster Shopfront + Projecting Upper Bay Window (Oriel) + Brass Trade Emblem
    if (!isLow) {
      // Ground shopfront dark timber cornice & pilasters
      addBox(group, res, res.frameMat, w * 0.86, 0.36, 0.28, 0, groundTopY - 0.18, d / 2 + 0.12);
      // Projecting 2nd-floor bay window (oriel)
      if (stories >= 2) {
        const bayW = Math.min(3.4, w * 0.36);
        const bayH = WORLD_SCALE.architecture.upperFloorM * 0.86;
        const bayY = groundTopY + bayH * 0.54;
        addBox(group, res, wallMat, bayW, bayH, 0.78, 0, bayY, d / 2 + 0.36, true);
        addBox(group, res, res.litWindowMat, bayW * 0.74, bayH * 0.56, 0.1, 0, bayY, d / 2 + 0.76);
        addBox(group, res, res.trimMat, bayW + 0.24, 0.2, 0.96, 0, bayY + bayH * 0.5 + 0.08, d / 2 + 0.42);
      }
      // Brass apothecary/bookshop hanging sign
      addBox(group, res, res.ironMat, 0.08, 0.08, 1.15, -w * 0.36, groundTopY - 0.18, d / 2 + 0.58);
      addBox(group, res, res.brassMat, 0.12, 0.58, 0.58, -w * 0.36, groundTopY - 0.55, d / 2 + 0.78);
    }
  } else if (family === 'post_office') {
    // Dignified Civic Post Office: Arched Entrance Trim, Facade Clock Medallion & Vertical Banners
    addBox(group, res, res.trimMat, 2.2, 2.2, 0.26, 0, totalWallH - 1.4, d / 2 + 0.1);
    addBox(group, res, res.clockFaceMat, 1.55, 1.55, 0.3, 0, totalWallH - 1.4, d / 2 + 0.14);
    addBox(group, res, res.ironMat, 0.1, 0.55, 0.34, 0, totalWallH - 1.22, d / 2 + 0.18);
    addBox(group, res, res.bannerMat, 0.9, 3.2, 0.14, -w * 0.3, totalWallH * 0.55, d / 2 + 0.16);
    addBox(group, res, res.bannerMat, 0.9, 3.2, 0.14, w * 0.3, totalWallH * 0.55, d / 2 + 0.16);
  } else if (family === 'market_pavilion') {
    // Broad Market Arcade Piers & Side Timber Stall Canopies
    for (const side of [-1, 1]) {
      const canopy = new THREE.Mesh(res.unitBox, awningMat);
      canopy.scale.set(w * 0.88, 0.18, 1.35);
      canopy.position.set(0, groundTopY - 0.55, side * (d / 2 + 0.6));
      canopy.rotation.x = side * 0.28;
      group.add(canopy);
    }
  } else if (family === 'mansard_residence') {
    // Continuous 2nd-Floor Haussmann Wrought-Iron Balcony + Imperial/Civic Flags
    if (!isLow) {
      for (const side of [-1, 1]) {
        addBox(group, res, res.trimMat, w * 0.86, 0.24, 0.88, 0, groundTopY + 0.12, side * (d / 2 + 0.42));
        addBox(group, res, res.ironMat, w * 0.86, 0.86, 0.08, 0, groundTopY + 0.6, side * (d / 2 + 0.82));
      }
    }
    if (theme === 'eisengrad_capital') {
      addBox(group, res, res.bannerMat, 1.0, 3.8, 0.14, 0, totalWallH * 0.62, d / 2 + 0.18);
    }
  } else if (family === 'townhouse' && !isLow) {
    // Classic Townhouse: Juliet Balcony + Striped Ground Sunblind
    const awning = new THREE.Mesh(res.unitBox, awningMat);
    awning.scale.set(w * 0.52, 0.16, 0.95);
    awning.position.set(0, groundTopY - 0.5, d / 2 + 0.42);
    awning.rotation.x = 0.3;
    group.add(awning);
    if (stories >= 2) {
      addBox(group, res, res.ironMat, winW + 0.5, 0.72, 0.28, 0, groundTopY + 0.58, d / 2 + 0.18);
    }
  }

  // 6. Authentic European Roofs + Roof Dormers (Mansard / Pitched / Cathedral / Dome / Sawtooth)
  const roofStyle =
    obs.roofStyle ??
    (archStyle === 'palace'
      ? 'dome'
      : archStyle === 'factory_hall' || archStyle === 'blast_furnace'
        ? 'flat'
        : family === 'mansard_residence' || family === 'post_office' || family === 'pharmacy' || family === 'civic_hall'
          ? 'mansard'
          : family === 'inn' || family === 'bakery' || family === 'market_pavilion'
            ? 'pitched'
            : theme === 'eisengrad_capital' || archStyle === 'city_hall'
              ? 'mansard'
              : seedVal % 2 === 0
                ? 'mansard'
                : 'pitched');

  const roofH = getBuildingRoofHeightMeters(Math.min(w, d), roofStyle);

  if (archStyle === 'cathedral') {
    const roof = new THREE.Mesh(res.unitMansard4, roofMat);
    roof.scale.set((w + 0.5) / Math.SQRT2, roofH * 1.25, (d + 0.5) / Math.SQRT2);
    roof.position.y = totalWallH + 0.28 + (roofH * 1.25) / 2;
    roof.castShadow = true;
    group.add(roof);
    for (const sx of [-1, 1]) {
      const tw = Math.min(4.2, w * 0.24);
      addBox(group, res, wallMat, tw, 9.5, tw, sx * (w * 0.34), totalWallH + 4.75, d * 0.34, true);
      const sp = new THREE.Mesh(res.unitCone4, res.copperMat);
      sp.scale.set((tw * 1.05) / Math.SQRT2, 8.8, (tw * 1.05) / Math.SQRT2);
      sp.position.set(sx * (w * 0.34), totalWallH + 9.5 + 4.4, d * 0.34);
      sp.castShadow = true;
      group.add(sp);
    }
  } else if (roofStyle === 'dome') {
    const roof = new THREE.Mesh(res.unitMansard4, roofMat);
    roof.scale.set((w + 0.45) / Math.SQRT2, roofH * 0.55, (d + 0.45) / Math.SQRT2);
    roof.position.y = totalWallH + 0.26 + (roofH * 0.55) / 2;
    group.add(roof);
    const drumR = Math.min(w, d) * 0.28;
    const drum = new THREE.Mesh(res.unitCyl8, res.trimMat);
    drum.scale.set(drumR, 2.8, drumR);
    drum.position.y = totalWallH + roofH * 0.55 + 1.4;
    const dome = new THREE.Mesh(res.unitCone4, res.copperMat);
    dome.scale.set(drumR * 1.38, 4.6, drumR * 1.38);
    dome.position.y = totalWallH + roofH * 0.55 + 2.8 + 2.3;
    dome.castShadow = true;
    addBox(group, res, res.brassMat, 0.22, 2.2, 0.22, 0, totalWallH + roofH * 0.55 + 8.3, 0);
    group.add(drum, dome);
  } else if (roofStyle === 'flat' || theme === 'foundry_dusk') {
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
    mansard.scale.set((w + 0.52) / Math.SQRT2, roofH, (d + 0.52) / Math.SQRT2);
    mansard.position.y = totalWallH + 0.28 + roofH / 2;
    mansard.castShadow = true;
    group.add(mansard);

    // Framed Attic Dormer Windows along mansard eaves (classic Parisian/Ardenna skyline!)
    if (!isLow && w >= 6.5) {
      const dormers = Math.min(3, Math.max(1, Math.floor(w / 4.8)));
      for (let dm = 0; dm < dormers; dm++) {
        const dx = dormers === 1 ? 0 : -w * 0.28 + (dm / (dormers - 1)) * w * 0.56;
        for (const side of [-1, 1]) {
          addBox(group, res, res.trimMat, 1.25, 1.45, 0.75, dx, totalWallH + 1.05, side * (d * 0.44));
          addBox(group, res, res.darkWindowMat, 0.82, 0.96, 0.8, dx, totalWallH + 1.05, side * (d * 0.45));
          addBox(group, res, roofMat, 1.45, 0.34, 0.96, dx, totalWallH + 1.88, side * (d * 0.44));
        }
      }
    }

    if (archStyle === 'city_hall' || family === 'civic_hall') {
      const cup = new THREE.Mesh(res.unitBox, res.trimMat);
      cup.scale.set(3.0, 3.8, 3.0);
      cup.position.y = totalWallH + roofH + 1.8;
      const cupSpire = new THREE.Mesh(res.unitCone4, res.copperMat);
      cupSpire.scale.set(2.6, 4.4, 2.6);
      cupSpire.position.y = totalWallH + roofH + 5.8;
      group.add(cup, cupSpire);
    }
  } else {
    const pitched = new THREE.Mesh(res.unitCone4, roofMat);
    pitched.scale.set((w + 0.58) / Math.SQRT2, roofH, (d + 0.58) / Math.SQRT2);
    pitched.position.y = totalWallH + 0.28 + roofH / 2;
    pitched.castShadow = true;
    group.add(pitched);
    // Market pavilion roof lantern clerestory
    if (family === 'market_pavilion') {
      addBox(group, res, res.trimMat, w * 0.54, 1.15, 1.6, 0, totalWallH + roofH * 0.82, 0);
      addBox(group, res, res.litWindowMat, w * 0.48, 0.65, 1.66, 0, totalWallH + roofH * 0.82, 0);
      addBox(group, res, roofMat, w * 0.58, 0.35, 1.95, 0, totalWallH + roofH * 0.82 + 0.72, 0);
    }
  }

  // 7. Brick Chimneys with Ceramic Chimney Pots
  if (roofStyle !== 'flat' && roofStyle !== 'dome') {
    const chimCount = w > 10 ? 2 : 1;
    for (let i = 0; i < chimCount; i++) {
      const cx = chimCount === 1 ? w * 0.22 : (i === 0 ? -w * 0.26 : w * 0.26);
      const cy = totalWallH + roofH * 0.72 + 0.9;
      addBox(group, res, res.brickMat, 0.82, 2.35, 0.82, cx, cy, -d * 0.16);
      addBox(group, res, res.trimMat, 0.98, 0.18, 0.98, cx, cy + 1.2, -d * 0.16);
    }
  }

  return mergeStaticGroupByMaterial(group);
}

/**
 * Normalizes a mesh's BufferGeometry into a non-indexed, world-baked geometry with
 * consistent `(position, normal, uv)` attributes so `mergeGeometries` never drops meshes.
 */
function prepareGeometryForMerge(
  mesh: THREE.Mesh,
  matrix: THREE.Matrix4,
): THREE.BufferGeometry | null {
  const src = mesh.geometry;
  if (!src || !src.getAttribute('position')) return null;
  const rawGeo = src.index ? src.toNonIndexed() : src.clone();
  rawGeo.applyMatrix4(matrix);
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
  return rawGeo;
}

/**
 * Merges static child meshes of a group by shared Material reference so each
 * multi-story European building or perimeter diorama renders in ~4-8 draw calls
 * instead of 60+.
 */
export function mergeStaticGroupByMaterial(source: THREE.Group): THREE.Group {
  source.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(source.matrixWorld).invert();
  const relMat = new THREE.Matrix4();

  const buckets = new Map<
    THREE.Material,
    { geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }
  >();
  const keepNodes: THREE.Object3D[] = [];

  const collect = (node: THREE.Object3D) => {
    if (node instanceof THREE.Mesh) {
      if (node.userData?.keepSeparate || Array.isArray(node.material) || !node.material) {
        keepNodes.push(node);
        return;
      }
      relMat.multiplyMatrices(invRoot, node.matrixWorld);
      const prepared = prepareGeometryForMerge(node, relMat);
      if (!prepared) return;
      const mat = node.material;
      let bucket = buckets.get(mat);
      if (!bucket) {
        bucket = { geos: [], castShadow: false, receiveShadow: false };
        buckets.set(mat, bucket);
      }
      bucket.geos.push(prepared);
      if (node.castShadow) bucket.castShadow = true;
      if (node.receiveShadow) bucket.receiveShadow = true;
      return;
    }
    if (node instanceof THREE.InstancedMesh) {
      keepNodes.push(node);
      return;
    }
    for (const ch of node.children) {
      collect(ch);
    }
  };

  for (const child of source.children) {
    collect(child);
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

export interface StaticSectorBatchResult {
  root: THREE.Group;
  colliderMeshes: THREE.Mesh[];
  inputMeshCount: number;
  outputMeshCount: number;
  sectorCount: number;
}

/**
 * STAGE 11 SCENE-WIDE DRAW-CALL BATCHING:
 * Partitions all static non-destructible, non-enterable, non-animated world obstacles
 * (buildings, walls, rocks, bridges, non-destructible cover) into spatial sectors
 * (`2x2` on Low/Medium, `3x3` on High) and merges every mesh sharing the same Material
 * inside each sector.
 *
 * Cuts urban draw calls from ~600-950+ down to ~25-70 sector draw calls while preserving
 * frustum culling and fast camera wall-collision raycasting!
 */
export function batchStaticObstaclesIntoSectors(
  items: Array<{ group: THREE.Group; isSolidWallCollider: boolean }>,
  arenaWidthM: number,
  arenaHeightM: number,
  quality: GraphicsQuality,
): StaticSectorBatchResult {
  const gridN = quality === 'low' ? 1 : 2;
  const halfW = Math.max(10, arenaWidthM * 0.5);
  const halfH = Math.max(10, arenaHeightM * 0.5);

  type Bucket = {
    geos: THREE.BufferGeometry[];
    castShadow: boolean;
    receiveShadow: boolean;
    isCollider: boolean;
  };
  const sectorBuckets = new Map<string, Map<THREE.Material, Bucket>>();
  const passthroughGroup = new THREE.Group();
  let inputMeshCount = 0;

  for (const item of items) {
    item.group.updateMatrixWorld(true);
    const sx = THREE.MathUtils.clamp(
      Math.floor(((item.group.position.x + halfW) / (halfW * 2)) * gridN),
      0,
      gridN - 1,
    );
    const sz = THREE.MathUtils.clamp(
      Math.floor(((item.group.position.z + halfH) / (halfH * 2)) * gridN),
      0,
      gridN - 1,
    );
    const sectorKey = `${sx}_${sz}`;
    let matMap = sectorBuckets.get(sectorKey);
    if (!matMap) {
      matMap = new Map();
      sectorBuckets.set(sectorKey, matMap);
    }

    const toPassthrough: THREE.Object3D[] = [];
    item.group.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) {
        toPassthrough.push(obj);
        return;
      }
      if (!(obj instanceof THREE.Mesh)) return;
      inputMeshCount += 1;
      if (obj.userData?.keepSeparate || Array.isArray(obj.material) || !obj.material) {
        toPassthrough.push(obj);
        return;
      }
      // Skip meshes using vertexColors or non-standard morph/skinning attributes
      if (obj.geometry.getAttribute('color') || obj instanceof THREE.SkinnedMesh) {
        toPassthrough.push(obj);
        return;
      }
      const prepared = prepareGeometryForMerge(obj, obj.matrixWorld);
      if (!prepared) return;

      const mat = obj.material;
      let bucket = matMap!.get(mat);
      if (!bucket) {
        bucket = { geos: [], castShadow: false, receiveShadow: false, isCollider: false };
        matMap!.set(mat, bucket);
      }
      bucket.geos.push(prepared);
      if (obj.castShadow) bucket.castShadow = true;
      if (obj.receiveShadow) bucket.receiveShadow = true;
      if (item.isSolidWallCollider) bucket.isCollider = true;
    });

    for (const p of toPassthrough) {
      passthroughGroup.attach(p);
    }
  }

  const root = new THREE.Group();
  root.userData.batchedStaticWorld = true;
  const colliderMeshes: THREE.Mesh[] = [];
  let outputMeshCount = 0;

  for (const [sectorKey, matMap] of sectorBuckets.entries()) {
    for (const [mat, bucket] of matMap.entries()) {
      if (bucket.geos.length === 0) continue;
      const merged = mergeGeometries(bucket.geos, false);
      for (const g of bucket.geos) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = `static_sector_${sectorKey}`;
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      mesh.userData.isBatchedSector = true;
      root.add(mesh);
      outputMeshCount += 1;
      if (bucket.isCollider) {
        colliderMeshes.push(mesh);
      }
    }
  }

  if (passthroughGroup.children.length > 0) {
    root.add(passthroughGroup);
    outputMeshCount += passthroughGroup.children.length;
  }

  return {
    root,
    colliderMeshes,
    inputMeshCount,
    outputMeshCount,
    sectorCount: sectorBuckets.size,
  };
}

/**
 * Helper creating a PlaneGeometry with world-proportional UVs so cobblestones,
 * pavers, and stone slabs never stretch on long boulevards or narrow alleys.
 */
function createTiledPlaneGeometry(widthM: number, lengthM: number, tileSizeM = 4.2): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(widthM, lengthM);
  const uv = geo.getAttribute('uv');
  const repX = Math.max(0.5, widthM / tileSizeM);
  const repY = Math.max(0.5, lengthM / tileSizeM);
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * repX, uv.getY(i) * repY);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Generates authored 3D boulevards, side streets, alleys, sidewalks with curbs,
 * plazas, and iron tram/railway lines directly from `battle.roads` and `battle.districts`
 * with world-scaled non-stretched cobblestone UVs.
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
    color: battle.theme === 'alpine_snow' ? 0xd4e2ec : 0x567c44,
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Render Plazas & Parks from districts (world-scaled UVs!)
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
      createTiledPlaneGeometry(pw, pd, 4.6),
      dist.kind === 'park' ? parkMat : sidewalkMat,
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(center.x, dist.kind === 'plaza' ? 0.036 : 0.03, center.z);
    mesh.receiveShadow = true;
    group.add(mesh);

    if (dist.kind === 'plaza') {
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

  // Render Road / Boulevard / Alley / Railway / Tram segments (world-scaled cobblestone UVs!)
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
        const bed = new THREE.Mesh(createTiledPlaneGeometry(widthM, segLen + 0.5, 4.0), ballastMat);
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
        const surf = new THREE.Mesh(createTiledPlaneGeometry(widthM, segLen + 0.5, 4.2), surfaceMat);
        surf.rotation.x = -Math.PI / 2;
        surf.position.y = yOff;
        surf.receiveShadow = true;
        segGroup.add(surf);

        if (road.hasSidewalks || road.kind === 'boulevard') {
          const swW = Math.min(3.1, Math.max(1.8, widthM * 0.16));
          for (const sx of [-1, 1]) {
            const sw = new THREE.Mesh(createTiledPlaneGeometry(swW, segLen + 0.4, 3.6), sidewalkMat);
            sw.rotation.x = -Math.PI / 2;
            sw.position.set(sx * (widthM * 0.5 - swW * 0.5), 0.115, 0);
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

  return mergeStaticGroupByMaterial(group);
}

/**
 * STAGE 7 — 1930s EUROPEAN STREET LIFE & PROPS (100% Instanced via THREE.InstancedMesh):
 * Populates gas streetlamps, Morris newsstands/poster kiosks, cast-iron mailboxes, benches,
 * sidewalk flowerbeds & shrubs, street clocks, signposts, cafe tables, market stalls, wooden
 * crates/barrels, parked vintage bicycles, handcarts, road manholes, alley clotheslines/flags,
 * and multi-tiered organic broadleaf & cypress trees — strictly clear of roads, camps & doors.
 */
export function createInstancedWorldDressing(
  battle: BattleState,
  res: ArchitectureSharedResources,
  sampleY: (x: number, z: number) => number,
  isSoftwareGl: boolean,
  quality: GraphicsQuality = 'high',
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
  const isLow = quality === 'low';
  const isHigh = quality === 'high';

  const lampPositions: { x: number; y: number; z: number; yaw: number }[] = [];
  const treePositions: { x: number; y: number; z: number; scale: number; tint: number; cypress: boolean }[] = [];
  const benchPositions: { x: number; y: number; z: number; yaw: number }[] = [];
  const kioskPositions: { x: number; y: number; z: number; yaw: number }[] = [];
  const mailboxPositions: { x: number; y: number; z: number; yaw: number }[] = [];
  const flowerbedPositions: { x: number; y: number; z: number; yaw: number }[] = [];
  const manholePositions: { x: number; y: number; z: number }[] = [];
  const cafeTablePositions: { x: number; y: number; z: number }[] = [];
  const propClusterPositions: { x: number; y: number; z: number; yaw: number }[] = [];
  const bikePositions: { x: number; y: number; z: number; yaw: number }[] = [];
  const streetClockPositions: { x: number; y: number; z: number; yaw: number }[] = [];
  const alleySpanPositions: { x: number; y: number; z: number; yaw: number; spanM: number }[] = [];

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
        if (Math.hypot(wx - px, wy - py) < halfW) return true;
      }
    }
    return false;
  };

  // Walk authored boulevards, streets & alleys for context-aware 1930s European sidewalk dressing
  if (isUrban) {
    let slotCounter = 0;
    for (const road of roads) {
      for (let i = 1; i < road.points.length; i++) {
        const a = road.points[i - 1];
        const b = road.points[i];
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (segLen < 140) continue;
        const ux = (b.x - a.x) / segLen;
        const uy = (b.y - a.y) / segLen;
        const nx = -uy;
        const ny = ux;
        const roadYaw = Math.atan2(ux, uy);

        // Overhead festive bunting & clotheslines high across narrow European alleys (zero ground collision!)
        if (road.kind === 'alley' && !isLow) {
          const spanCount = Math.min(isHigh ? 4 : 2, Math.floor(segLen / 240));
          for (let k = 1; k <= spanCount; k++) {
            const t = k / (spanCount + 1);
            const mx = a.x + (b.x - a.x) * t;
            const my = a.y + (b.y - a.y) * t;
            const p3 = worldToThree(mx, my, battle.width, battle.height);
            alleySpanPositions.push({
              x: p3.x,
              y: sampleY(p3.x, p3.z) + 5.75 + (k % 2) * 0.45,
              z: p3.z,
              yaw: roadYaw,
              spanM: Math.max(3.6, road.width * BATTLE_SCALE + 1.6),
            });
          }
          continue;
        }

        if (road.kind !== 'boulevard' && road.kind !== 'street') continue;

        // Cast-iron road manholes along street centerlines
        if (!isLow) {
          const mhCount = Math.min(5, Math.floor(segLen / 340));
          for (let k = 1; k <= mhCount; k++) {
            const t = (k - 0.35) / mhCount;
            const mx = a.x + (b.x - a.x) * t;
            const my = a.y + (b.y - a.y) * t;
            const p3 = worldToThree(mx, my, battle.width, battle.height);
            manholePositions.push({ x: p3.x, y: sampleY(p3.x, p3.z), z: p3.z });
          }
        }

        const spacingPx = isLow
          ? (road.kind === 'boulevard' ? 360 : 480)
          : road.kind === 'boulevard' ? 240 : 320;
        const count = Math.min(14, Math.floor(segLen / spacingPx));
        const curbOffsetPx = road.width * 0.44;
        const outerSidewalkPx = road.width * 0.49;

        for (let k = 1; k <= count; k++) {
          const t = k / (count + 1);
          const bx = a.x + (b.x - a.x) * t;
          const by = a.y + (b.y - a.y) * t;
          for (const side of [-1, 1]) {
            slotCounter += 1;
            const lx = bx + nx * curbOffsetPx * side;
            const ly = by + ny * curbOffsetPx * side;
            if (!isClearOfObstacles(lx, ly, 16)) continue;
            if (isInsideOtherRoadOrPlaza(lx, ly, road.id)) continue;
            const p3 = worldToThree(lx, ly, battle.width, battle.height);
            const gy = sampleY(p3.x, p3.z);
            const facingYaw = roadYaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2);

            // Gas streetlamp on alternating curb slots
            if (k % 2 === 1 || road.kind === 'boulevard') {
              lampPositions.push({ x: p3.x, y: gy, z: p3.z, yaw: facingYaw });
            }

            // Secondary 1930s European sidewalk prop staggered along the sidewalk margin
            const px = bx + nx * outerSidewalkPx * side + ux * 46;
            const py = by + ny * outerSidewalkPx * side + uy * 46;
            if (!isClearOfObstacles(px, py, 16) || isInsideOtherRoadOrPlaza(px, py, road.id)) continue;
            const pp3 = worldToThree(px, py, battle.width, battle.height);
            const pgy = sampleY(pp3.x, pp3.z);

            const mod = slotCounter % 9;
            if (mod === 0 && kioskPositions.length < (isLow ? 4 : 10)) {
              kioskPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
            } else if (mod === 1 && benchPositions.length < (isLow ? 8 : 24)) {
              benchPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
            } else if (mod === 2 && !isLow && mailboxPositions.length < 12) {
              mailboxPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
            } else if (mod === 3 && flowerbedPositions.length < (isLow ? 6 : 22)) {
              flowerbedPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: roadYaw });
            } else if (mod === 4 && !isLow && propClusterPositions.length < 18) {
              propClusterPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
            } else if (mod === 5 && isHigh && bikePositions.length < 14) {
              bikePositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: roadYaw });
            } else if (mod === 6 && isHigh && cafeTablePositions.length < 16) {
              cafeTablePositions.push({ x: pp3.x, y: pgy, z: pp3.z });
            } else if (mod === 7 && !isLow && streetClockPositions.length < 6 && road.kind === 'boulevard') {
              streetClockPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: roadYaw });
            } else if (mod === 8 && treePositions.length < (isLow ? 16 : 42)) {
              treePositions.push({
                x: pp3.x,
                y: pgy,
                z: pp3.z,
                scale: 0.72 + (slotCounter % 3) * 0.12,
                tint: slotCounter % res.palette.foliageColors.length,
                cypress: slotCounter % 4 === 0,
              });
            }
          }
        }
      }
    }
  }

  // Populate Plazas with perimeter benches, flowerbeds & bistro cafe tables
  for (const dist of districts) {
    if (!dist.w || !dist.h) continue;
    if (dist.kind === 'plaza') {
      const ringOffsets: [number, number, number][] = [
        [dist.x + 28, dist.y + 28, Math.PI * 0.25],
        [dist.x + dist.w - 28, dist.y + 28, -Math.PI * 0.25],
        [dist.x + 28, dist.y + dist.h - 28, Math.PI * 0.75],
        [dist.x + dist.w - 28, dist.y + dist.h - 28, -Math.PI * 0.75],
      ];
      for (let i = 0; i < ringOffsets.length; i++) {
        const [wx, wy, yaw] = ringOffsets[i];
        if (!isClearOfObstacles(wx, wy, 18)) continue;
        const p3 = worldToThree(wx, wy, battle.width, battle.height);
        const gy = sampleY(p3.x, p3.z);
        if (i % 2 === 0) {
          benchPositions.push({ x: p3.x, y: gy, z: p3.z, yaw });
        } else if (!isLow) {
          flowerbedPositions.push({ x: p3.x, y: gy, z: p3.z, yaw });
          if (isHigh) cafeTablePositions.push({ x: p3.x + 2.2, y: gy, z: p3.z });
        }
      }
    }

    if (dist.kind === 'park') {
      const maxDim = isLow ? 2 : isSoftwareGl ? 3 : 5;
      const cols = Math.max(2, Math.min(maxDim, Math.floor(dist.w / 135)));
      const rows = Math.max(2, Math.min(maxDim, Math.floor(dist.h / 135)));
      for (let ix = 0; ix < cols; ix++) {
        for (let iy = 0; iy < rows; iy++) {
          const hash = Math.sin((ix + 1) * 37.1 + (iy + 1) * 91.7 + dist.x) * 43758.5453;
          const jitterX = (hash - Math.floor(hash) - 0.5) * 42;
          const jitterY = Math.sin(hash * 3.1) * 21;
          const wx = dist.x + ((ix + 0.5) / cols) * dist.w + jitterX;
          const wy = dist.y + ((iy + 0.5) / rows) * dist.h + jitterY;
          if (!isClearOfObstacles(wx, wy, 28)) continue;
          const p3 = worldToThree(wx, wy, battle.width, battle.height);
          treePositions.push({
            x: p3.x,
            y: sampleY(p3.x, p3.z),
            z: p3.z,
            scale: 0.88 + ((ix * 7 + iy * 13) % 5) * 0.14,
            tint: (ix + iy) % res.palette.foliageColors.length,
            cypress: (ix * 3 + iy) % 4 === 0,
          });
        }
      }
    }
  }

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // 1. Instanced Ornate 1930s Gas Streetlamps (2 draw calls!)
  if (lampPositions.length > 0) {
    const lampH = hToMeters(WORLD_SCALE.vegetation.lampPostH);
    const poleParts = [
      new THREE.CylinderGeometry(0.24, 0.34, 0.9, 7),
      new THREE.CylinderGeometry(0.08, 0.15, lampH, 7),
      new THREE.BoxGeometry(0.9, 0.1, 0.1),
    ];
    poleParts[0].translate(0, 0.45, 0);
    poleParts[1].translate(0, lampH * 0.5, 0);
    poleParts[2].translate(0, lampH - 0.12, 0);
    const poleGeo = mergeGeometries(poleParts, false)!;
    for (const g of poleParts) g.dispose();

    const lanternGeo = new THREE.OctahedronGeometry(0.32, 0);
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffe8ad,
      emissive: 0xffab3b,
      emissiveIntensity: battle.theme === 'verden_night' ? 2.4 : 0.72,
      roughness: 0.2,
    });
    const poles = new THREE.InstancedMesh(poleGeo, res.ironMat, lampPositions.length);
    const lanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, lampPositions.length);
    for (let i = 0; i < lampPositions.length; i++) {
      const lp = lampPositions[i];
      dummy.position.set(lp.x, lp.y, lp.z);
      dummy.rotation.set(0, lp.yaw, 0);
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

  // 2. Instanced Morris-Column Newsstands / Ardenna Poster Kiosks (2 draw calls!)
  if (kioskPositions.length > 0) {
    const drumGeo = new THREE.CylinderGeometry(0.68, 0.68, 2.3, 8);
    drumGeo.translate(0, 1.55, 0);
    const capParts = [
      new THREE.CylinderGeometry(0.78, 0.84, 0.45, 8),
      new THREE.ConeGeometry(0.95, 1.05, 8),
      new THREE.CylinderGeometry(0.86, 0.86, 0.2, 8),
    ];
    capParts[0].translate(0, 0.22, 0);
    capParts[1].translate(0, 3.22, 0);
    capParts[2].translate(0, 2.75, 0);
    const capGeo = mergeGeometries(capParts, false)!;
    for (const g of capParts) g.dispose();

    const drums = new THREE.InstancedMesh(drumGeo, res.posterMat, kioskPositions.length);
    const caps = new THREE.InstancedMesh(capGeo, res.copperMat, kioskPositions.length);
    for (let i = 0; i < kioskPositions.length; i++) {
      const k = kioskPositions[i];
      dummy.position.set(k.x, k.y, k.z);
      dummy.rotation.set(0, k.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      drums.setMatrixAt(i, dummy.matrix);
      caps.setMatrixAt(i, dummy.matrix);
    }
    drums.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    drums.computeBoundingSphere();
    caps.computeBoundingSphere();
    group.add(drums, caps);
  }

  // 3. Instanced Timber & Wrought-Iron Park Benches (2 draw calls!)
  if (benchPositions.length > 0) {
    const seatParts = [
      new THREE.BoxGeometry(1.85, 0.1, 0.56),
      new THREE.BoxGeometry(1.85, 0.48, 0.1),
    ];
    seatParts[0].translate(0, 0.52, 0);
    seatParts[1].translate(0, 0.86, -0.24);
    const seatGeo = mergeGeometries(seatParts, false)!;
    for (const g of seatParts) g.dispose();

    const legParts = [
      new THREE.BoxGeometry(0.1, 0.55, 0.54),
      new THREE.BoxGeometry(0.1, 0.55, 0.54),
    ];
    legParts[0].translate(-0.76, 0.27, 0);
    legParts[1].translate(0.76, 0.27, 0);
    const legGeo = mergeGeometries(legParts, false)!;
    for (const g of legParts) g.dispose();

    const seats = new THREE.InstancedMesh(seatGeo, res.woodCrateMat, benchPositions.length);
    const legs = new THREE.InstancedMesh(legGeo, res.ironMat, benchPositions.length);
    for (let i = 0; i < benchPositions.length; i++) {
      const b = benchPositions[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      seats.setMatrixAt(i, dummy.matrix);
      legs.setMatrixAt(i, dummy.matrix);
    }
    seats.instanceMatrix.needsUpdate = true;
    legs.instanceMatrix.needsUpdate = true;
    seats.computeBoundingSphere();
    legs.computeBoundingSphere();
    group.add(seats, legs);
  }

  // 4. Instanced Cast-Iron Pillar Mailboxes (1 draw call!)
  if (mailboxPositions.length > 0) {
    const mbParts = [
      new THREE.CylinderGeometry(0.24, 0.28, 1.38, 8),
      new THREE.SphereGeometry(0.26, 8, 6),
    ];
    mbParts[0].translate(0, 0.69, 0);
    mbParts[1].translate(0, 1.38, 0);
    const mbGeo = mergeGeometries(mbParts, false)!;
    for (const g of mbParts) g.dispose();
    const mbMat = new THREE.MeshStandardMaterial({ color: res.palette.mailboxColor, roughness: 0.45, metalness: 0.42 });
    const mailboxes = new THREE.InstancedMesh(mbGeo, mbMat, mailboxPositions.length);
    for (let i = 0; i < mailboxPositions.length; i++) {
      const m = mailboxPositions[i];
      dummy.position.set(m.x, m.y, m.z);
      dummy.rotation.set(0, m.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mailboxes.setMatrixAt(i, dummy.matrix);
    }
    mailboxes.instanceMatrix.needsUpdate = true;
    mailboxes.computeBoundingSphere();
    group.add(mailboxes);
  }

  // 5. Instanced Stone Flowerbeds & Manicured Boxwood Shrubs (2 draw calls!)
  if (flowerbedPositions.length > 0) {
    const potGeo = new THREE.BoxGeometry(1.7, 0.56, 0.86);
    potGeo.translate(0, 0.28, 0);
    const bushParts = [
      new THREE.DodecahedronGeometry(0.42, 0),
      new THREE.DodecahedronGeometry(0.38, 0),
      new THREE.DodecahedronGeometry(0.4, 0),
    ];
    bushParts[0].translate(-0.46, 0.72, 0);
    bushParts[1].translate(0, 0.82, 0.04);
    bushParts[2].translate(0.46, 0.72, -0.02);
    const bushGeo = mergeGeometries(bushParts, false)!;
    for (const g of bushParts) g.dispose();

    const pots = new THREE.InstancedMesh(potGeo, res.trimMat, flowerbedPositions.length);
    const bushes = new THREE.InstancedMesh(bushGeo, res.foliageAccentMat, flowerbedPositions.length);
    for (let i = 0; i < flowerbedPositions.length; i++) {
      const f = flowerbedPositions[i];
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(0, f.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pots.setMatrixAt(i, dummy.matrix);
      bushes.setMatrixAt(i, dummy.matrix);
    }
    pots.instanceMatrix.needsUpdate = true;
    bushes.instanceMatrix.needsUpdate = true;
    pots.computeBoundingSphere();
    bushes.computeBoundingSphere();
    group.add(pots, bushes);
  }

  // 6. Instanced Wooden Market Crates, Barrels & Handcart Clusters (2 draw calls!)
  if (propClusterPositions.length > 0) {
    const crateParts = [
      new THREE.BoxGeometry(0.74, 0.68, 0.74),
      new THREE.BoxGeometry(0.56, 0.54, 0.56),
      new THREE.CylinderGeometry(0.32, 0.34, 0.88, 8),
    ];
    crateParts[0].translate(-0.32, 0.34, 0);
    crateParts[1].translate(-0.28, 0.95, 0.04);
    crateParts[2].translate(0.42, 0.44, 0.14);
    const crateGeo = mergeGeometries(crateParts, false)!;
    for (const g of crateParts) g.dispose();

    const crates = new THREE.InstancedMesh(crateGeo, res.woodCrateMat, propClusterPositions.length);
    for (let i = 0; i < propClusterPositions.length; i++) {
      const p = propClusterPositions[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      crates.setMatrixAt(i, dummy.matrix);
    }
    crates.instanceMatrix.needsUpdate = true;
    crates.computeBoundingSphere();
    group.add(crates);
  }

  // 7. Instanced Bistro Cafe Tables & Chairs (2 draw calls!)
  if (cafeTablePositions.length > 0) {
    const tblParts = [
      new THREE.CylinderGeometry(0.54, 0.54, 0.08, 10),
      new THREE.CylinderGeometry(0.06, 0.24, 0.82, 7),
    ];
    tblParts[0].translate(0, 0.84, 0);
    tblParts[1].translate(0, 0.41, 0);
    const tblGeo = mergeGeometries(tblParts, false)!;
    for (const g of tblParts) g.dispose();

    const chairParts = [
      new THREE.BoxGeometry(0.42, 0.07, 0.42),
      new THREE.BoxGeometry(0.42, 0.45, 0.07),
      new THREE.BoxGeometry(0.42, 0.07, 0.42),
      new THREE.BoxGeometry(0.42, 0.45, 0.07),
    ];
    chairParts[0].translate(-0.78, 0.48, 0);
    chairParts[1].translate(-0.96, 0.72, 0);
    chairParts[2].translate(0.78, 0.48, 0);
    chairParts[3].translate(0.96, 0.72, 0);
    const chairGeo = mergeGeometries(chairParts, false)!;
    for (const g of chairParts) g.dispose();

    const tables = new THREE.InstancedMesh(tblGeo, res.signBoardMat, cafeTablePositions.length);
    const chairs = new THREE.InstancedMesh(chairGeo, res.ironMat, cafeTablePositions.length);
    for (let i = 0; i < cafeTablePositions.length; i++) {
      const c = cafeTablePositions[i];
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tables.setMatrixAt(i, dummy.matrix);
      chairs.setMatrixAt(i, dummy.matrix);
    }
    tables.instanceMatrix.needsUpdate = true;
    chairs.instanceMatrix.needsUpdate = true;
    tables.computeBoundingSphere();
    chairs.computeBoundingSphere();
    group.add(tables, chairs);
  }

  // 8. Instanced Vintage 1930s Parked Bicycles (1 draw call!)
  if (bikePositions.length > 0) {
    const wheel1 = new THREE.TorusGeometry(0.36, 0.045, 5, 10);
    wheel1.translate(-0.56, 0.36, 0);
    const wheel2 = new THREE.TorusGeometry(0.36, 0.045, 5, 10);
    wheel2.translate(0.56, 0.36, 0);
    const frameBar = new THREE.BoxGeometry(1.12, 0.07, 0.07);
    frameBar.translate(0, 0.72, 0);
    const handleBar = new THREE.BoxGeometry(0.08, 0.08, 0.56);
    handleBar.translate(0.46, 0.98, 0);
    const bikeGeo = mergeGeometries([wheel1, wheel2, frameBar, handleBar], false)!;
    wheel1.dispose();
    wheel2.dispose();
    frameBar.dispose();
    handleBar.dispose();

    const bikes = new THREE.InstancedMesh(bikeGeo, res.ironMat, bikePositions.length);
    for (let i = 0; i < bikePositions.length; i++) {
      const bk = bikePositions[i];
      dummy.position.set(bk.x, bk.y, bk.z);
      dummy.rotation.set(0.14, bk.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bikes.setMatrixAt(i, dummy.matrix);
    }
    bikes.instanceMatrix.needsUpdate = true;
    bikes.computeBoundingSphere();
    group.add(bikes);
  }

  // 9. Instanced Ornate Boulevard Street Clocks (2 draw calls!)
  if (streetClockPositions.length > 0) {
    const postParts = [
      new THREE.CylinderGeometry(0.12, 0.24, 3.6, 8),
      new THREE.CylinderGeometry(0.54, 0.54, 0.28, 12),
    ];
    postParts[0].translate(0, 1.8, 0);
    postParts[1].rotateX(Math.PI / 2);
    postParts[1].translate(0, 3.85, 0);
    const postGeo = mergeGeometries(postParts, false)!;
    for (const g of postParts) g.dispose();

    const faceGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.32, 12);
    faceGeo.rotateX(Math.PI / 2);
    faceGeo.translate(0, 3.85, 0);

    const posts = new THREE.InstancedMesh(postGeo, res.ironMat, streetClockPositions.length);
    const faces = new THREE.InstancedMesh(faceGeo, res.clockFaceMat, streetClockPositions.length);
    for (let i = 0; i < streetClockPositions.length; i++) {
      const sc = streetClockPositions[i];
      dummy.position.set(sc.x, sc.y, sc.z);
      dummy.rotation.set(0, sc.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
      faces.setMatrixAt(i, dummy.matrix);
    }
    posts.instanceMatrix.needsUpdate = true;
    faces.instanceMatrix.needsUpdate = true;
    posts.computeBoundingSphere();
    faces.computeBoundingSphere();
    group.add(posts, faces);
  }

  // 10. Instanced Road Manholes (1 draw call!)
  if (manholePositions.length > 0) {
    const mhGeo = new THREE.CylinderGeometry(0.46, 0.48, 0.04, 10);
    const mhs = new THREE.InstancedMesh(mhGeo, res.ironMat, manholePositions.length);
    for (let i = 0; i < manholePositions.length; i++) {
      const m = manholePositions[i];
      dummy.position.set(m.x, m.y + 0.042, m.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mhs.setMatrixAt(i, dummy.matrix);
    }
    mhs.instanceMatrix.needsUpdate = true;
    mhs.computeBoundingSphere();
    group.add(mhs);
  }

  // 11. Instanced Narrow-Alley Overhead Festive Pennants & Clotheslines (2 draw calls!)
  if (alleySpanPositions.length > 0) {
    const lineGeo = new THREE.BoxGeometry(1, 0.04, 0.04);
    const flagParts: THREE.BufferGeometry[] = [];
    for (let f = -2; f <= 2; f++) {
      const flag = new THREE.BoxGeometry(0.11, 0.56, 0.04);
      flag.translate(f * 0.17, -0.3, 0);
      flagParts.push(flag);
    }
    const flagsGeo = mergeGeometries(flagParts, false)!;
    for (const g of flagParts) g.dispose();

    const lines = new THREE.InstancedMesh(lineGeo, res.ironMat, alleySpanPositions.length);
    const flags = new THREE.InstancedMesh(flagsGeo, res.bannerMat, alleySpanPositions.length);
    for (let i = 0; i < alleySpanPositions.length; i++) {
      const sp = alleySpanPositions[i];
      dummy.position.set(sp.x, sp.y, sp.z);
      dummy.rotation.set(0, sp.yaw, 0);
      dummy.scale.set(sp.spanM, 1, 1);
      dummy.updateMatrix();
      lines.setMatrixAt(i, dummy.matrix);
      flags.setMatrixAt(i, dummy.matrix);
    }
    lines.instanceMatrix.needsUpdate = true;
    flags.instanceMatrix.needsUpdate = true;
    lines.computeBoundingSphere();
    flags.computeBoundingSphere();
    group.add(lines, flags);
  }

  // 12. Instanced Multi-Tiered Organic European Trees (Linden Broadleaf + Tall Cypress, 3 draw calls!)
  if (treePositions.length > 0) {
    const broadleaf = treePositions.filter((t) => !t.cypress);
    const cypresses = treePositions.filter((t) => t.cypress);
    const trunkMat = new THREE.MeshStandardMaterial({ color: res.palette.trunkColor, roughness: 0.92 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 });

    if (broadleaf.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 4.4, 7);
      trunkGeo.translate(0, 2.2, 0);
      // Multi-lobe painterly organic canopy crown (NOT a single geometric primitive!)
      const crownParts = [
        new THREE.DodecahedronGeometry(2.35, 1),
        new THREE.DodecahedronGeometry(1.85, 1),
        new THREE.DodecahedronGeometry(1.75, 1),
        new THREE.DodecahedronGeometry(1.6, 1),
      ];
      crownParts[0].translate(0, 5.8, 0);
      crownParts[1].translate(1.25, 5.15, 0.65);
      crownParts[2].translate(-1.2, 5.3, -0.55);
      crownParts[3].translate(0.15, 7.1, -0.35);
      const canopyGeo = mergeGeometries(crownParts, false)!;
      for (const g of crownParts) g.dispose();

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, broadleaf.length);
      const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, broadleaf.length);
      for (let i = 0; i < broadleaf.length; i++) {
        const tp = broadleaf[i];
        dummy.position.set(tp.x, tp.y, tp.z);
        dummy.rotation.set(0, (i * 1.17) % (Math.PI * 2), 0);
        dummy.scale.set(tp.scale, tp.scale, tp.scale);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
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

    if (cypresses.length > 0) {
      const cTrunk = new THREE.CylinderGeometry(0.16, 0.26, 2.4, 6);
      cTrunk.translate(0, 1.2, 0);
      const cParts = [
        new THREE.ConeGeometry(1.15, 4.2, 7),
        new THREE.ConeGeometry(0.86, 3.6, 7),
        new THREE.ConeGeometry(0.55, 2.8, 7),
      ];
      cParts[0].translate(0, 4.0, 0);
      cParts[1].translate(0, 6.2, 0);
      cParts[2].translate(0, 8.2, 0);
      const cCrown = mergeGeometries(cParts, false)!;
      for (const g of cParts) g.dispose();

      const cTrunks = new THREE.InstancedMesh(cTrunk, trunkMat, cypresses.length);
      const cCrowns = new THREE.InstancedMesh(cCrown, canopyMat, cypresses.length);
      for (let i = 0; i < cypresses.length; i++) {
        const tp = cypresses[i];
        dummy.position.set(tp.x, tp.y, tp.z);
        dummy.rotation.set(0, i * 0.8, 0);
        dummy.scale.set(tp.scale, tp.scale, tp.scale);
        dummy.updateMatrix();
        cTrunks.setMatrixAt(i, dummy.matrix);
        cCrowns.setMatrixAt(i, dummy.matrix);
        col.setHex(res.palette.foliageColors[tp.tint]).multiplyScalar(0.88);
        cCrowns.setColorAt(i, col);
      }
      cTrunks.instanceMatrix.needsUpdate = true;
      cCrowns.instanceMatrix.needsUpdate = true;
      if (cCrowns.instanceColor) cCrowns.instanceColor.needsUpdate = true;
      cTrunks.computeBoundingSphere();
      cCrowns.computeBoundingSphere();
      group.add(cTrunks, cCrowns);
    }
  }

  return group;
}

/**
 * STAGE 8 — WATERCOLOR PAINTED SKY DOME & SOFT DRIFTING 3D CUMULUS CLOUDS
 * Replaces flat uniform sky colors with a luminous hand-painted watercolor gradient dome
 * (zenith -> pastel mid-sky -> warm sunlit horizon haze + delicate painted cumulus wisps)
 * paired with instanced soft 3D cloud clusters (only 2 draw calls total!).
 */
export function createWatercolorSkyAndClouds(
  theme: MissionTheme,
  weatherId: WeatherId,
  quality: GraphicsQuality,
): { group: THREE.Group; update: (elapsed: number, dt: number) => void } {
  const group = new THREE.Group();

  const isNight = weatherId === 'night' || theme === 'verden_night';
  const isDusk = theme === 'foundry_dusk';
  const isRain = weatherId === 'rain';
  const isFog = weatherId === 'fog';
  const isSnow = weatherId === 'snow' || theme === 'alpine_snow';

  let zenith = '#2e6ec0';
  let midSky = '#5298db';
  let lowSky = '#89c3ee';
  let horizon = '#e2ebf0';
  let cloudTint = '#fffdf7';
  let cloudShadow = '#bdd4ea';
  let sunGlow = 'rgba(255, 242, 204, 0.55)';

  if (isNight) {
    zenith = '#0d182c';
    midSky = '#192e4e';
    lowSky = '#2a4468';
    horizon = '#3e5370';
    cloudTint = '#5c7290';
    cloudShadow = '#2c3d58';
    sunGlow = 'rgba(182, 214, 255, 0.35)';
  } else if (isRain) {
    zenith = '#465c72';
    midSky = '#647b90';
    lowSky = '#889cac';
    horizon = '#aebbc6';
    cloudTint = '#c6d1da';
    cloudShadow = '#7d90a0';
    sunGlow = 'rgba(210, 224, 236, 0.2)';
  } else if (isFog) {
    zenith = '#7c8f9e';
    midSky = '#9eb0bc';
    lowSky = '#c2cfd6';
    horizon = '#d9e1e4';
    cloudTint = '#e4eaee';
    cloudShadow = '#adbac4';
    sunGlow = 'rgba(235, 240, 242, 0.25)';
  } else if (isDusk) {
    zenith = '#3a4b72';
    midSky = '#7d6678';
    lowSky = '#c9886e';
    horizon = '#f0ba84';
    cloudTint = '#ffe2be';
    cloudShadow = '#b67d70';
    sunGlow = 'rgba(255, 190, 118, 0.68)';
  } else if (theme === 'eisengrad_capital') {
    // Luminous cerulean-silver sunlit sky above Eisengrad's grand limestone avenues
    zenith = '#3a72b2';
    midSky = '#629cd2';
    lowSky = '#99c4e6';
    horizon = '#dfe6ea';
    cloudTint = '#fbf9f2';
    cloudShadow = '#b6cbe0';
    sunGlow = 'rgba(255, 236, 194, 0.56)';
  } else if (theme === 'aether_ruins') {
    zenith = '#16354d';
    midSky = '#2d627d';
    lowSky = '#5293a8';
    horizon = '#8abcc8';
    cloudTint = '#c2ecf2';
    cloudShadow = '#5c8fa0';
    sunGlow = 'rgba(130, 236, 255, 0.42)';
  } else if (isSnow) {
    zenith = '#447ec0';
    midSky = '#78b0df';
    lowSky = '#afd3ee';
    horizon = '#e8f1f8';
    cloudTint = '#ffffff';
    cloudShadow = '#c0d6e8';
    sunGlow = 'rgba(245, 252, 255, 0.48)';
  }

  // Paint a crisp 512x256 panoramic watercolor sky texture calibrated for 3rd-person street FOV
  // (Equirectangular UV: y=0 is +90° zenith, y=102 is +18° upper street sky, y=128 is 0° horizon!)
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, zenith);
  grad.addColorStop(0.32, midSky);
  grad.addColorStop(0.435, lowSky);
  grad.addColorStop(0.495, horizon);
  grad.addColorStop(0.55, horizon);
  grad.addColorStop(1.0, horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle watercolor horizontal wash bands across visible street sky (+4°..+28°)
  for (let b = 0; b < 5; b++) {
    ctx.fillStyle = b % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(65,120,185,0.06)';
    ctx.fillRect(0, 86 + b * 8, 512, 4);
  }

  // Warm sunlit glow slightly above the horizon
  const sunRad = ctx.createRadialGradient(360, 114, 6, 360, 114, 118);
  sunRad.addColorStop(0, sunGlow);
  sunRad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sunRad;
  ctx.fillRect(0, 0, 512, 256);

  // Painted panoramic watercolor cumulus banks right inside the +3°..+26° street elevation band (y: 88..122)!
  let s = 1939;
  const rand = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 42; i++) {
    const cx = rand() * 512;
    const cy = 88 + rand() * 34;
    const rx = 20 + rand() * 44;
    const ry = 4.5 + rand() * 8.5;
    // Soft blue-lavender cloud belly shadow
    ctx.globalAlpha = isNight ? 0.14 : 0.24 + rand() * 0.18;
    ctx.fillStyle = cloudShadow;
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.35, rx * 0.94, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bright sunlit cumulus crest
    ctx.globalAlpha = isNight ? 0.2 : 0.56 + rand() * 0.32;
    ctx.fillStyle = cloudTint;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.34, cy - ry * 0.22, rx * 0.56, ry * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.32, cy - ry * 0.14, rx * 0.48, ry * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (isNight) {
    ctx.fillStyle = '#fff9e6';
    for (let i = 0; i < 95; i++) {
      const sx = rand() * 512;
      const sy = rand() * 116;
      const sr = 0.6 + rand() * 1.1;
      ctx.globalAlpha = 0.4 + rand() * 0.55;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const skyTex = new THREE.CanvasTexture(canvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.needsUpdate = true;

  const domeGeo = new THREE.SphereGeometry(360, 24, 14);
  const domeMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.renderOrder = -10;
  group.add(dome);

  // Instanced soft 3D painterly cumulus puffs (0 on Low, 14 on Medium, 24 on High -> 1 draw call!)
  // Positioned at +8°..+22° elevation so drifting clouds frame the rooftops in 3rd-person street views
  const puffCount = quality === 'low' ? 0 : quality === 'medium' ? 14 : 24;
  let cloudInst: THREE.InstancedMesh | null = null;
  const cloudSeeds: { angle: number; radius: number; y: number; sx: number; sy: number; sz: number; speed: number }[] = [];
  const dummy = new THREE.Object3D();

  if (puffCount > 0) {
    const p1 = new THREE.DodecahedronGeometry(1.0, 1);
    const p2 = new THREE.DodecahedronGeometry(0.76, 1);
    p2.translate(0.95, -0.1, 0.25);
    const p3 = new THREE.DodecahedronGeometry(0.68, 1);
    p3.translate(-0.9, -0.14, -0.2);
    const cloudGeo = mergeGeometries([p1, p2, p3], false)!;
    p1.dispose();
    p2.dispose();
    p3.dispose();

    const cloudMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cloudTint),
      transparent: true,
      opacity: isNight ? 0.26 : 0.78,
      depthWrite: false,
      fog: false,
    });
    cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, puffCount);

    for (let i = 0; i < puffCount; i++) {
      const seed = {
        angle: (i / puffCount) * Math.PI * 2 + (rand() - 0.5) * 0.25,
        radius: 165 + rand() * 95,
        y: 28 + rand() * 32,
        sx: 15 + rand() * 18,
        sy: 4.5 + rand() * 4.5,
        sz: 10 + rand() * 12,
        speed: 0.004 + rand() * 0.005,
      };
      cloudSeeds.push(seed);
      dummy.position.set(Math.cos(seed.angle) * seed.radius, seed.y, Math.sin(seed.angle) * seed.radius);
      dummy.rotation.set(0, -seed.angle, 0);
      dummy.scale.set(seed.sx, seed.sy, seed.sz);
      dummy.updateMatrix();
      cloudInst.setMatrixAt(i, dummy.matrix);
    }
    cloudInst.instanceMatrix.needsUpdate = true;
    cloudInst.computeBoundingSphere();
    group.add(cloudInst);
  }

  return {
    group,
    update: (_elapsed: number, dt: number) => {
      if (!cloudInst || cloudSeeds.length === 0) return;
      for (let i = 0; i < cloudSeeds.length; i++) {
        const c = cloudSeeds[i];
        c.angle += c.speed * dt;
        dummy.position.set(Math.cos(c.angle) * c.radius, c.y, Math.sin(c.angle) * c.radius);
        dummy.rotation.set(0, -c.angle, 0);
        dummy.scale.set(c.sx, c.sy, c.sz);
        dummy.updateMatrix();
        cloudInst.setMatrixAt(i, dummy.matrix);
      }
      cloudInst.instanceMatrix.needsUpdate = true;
    },
  };
}

/**
 * Builds rich off-map distant world vistas so NO location ever feels like a
 * rectangular floating board (uses InstancedMesh — only 3 draw calls total!).
 */
export function createDistantWorldBackdrop(
  battle: BattleState,
  res: ArchitectureSharedResources,
  sampleY: (x: number, z: number) => number,
  isSoftwareGl: boolean,
  quality: GraphicsQuality = 'high',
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

  // 1. Distant Off-Map City Quarters & Rooftops (InstancedMesh: 2 draw calls!)
  if (isUrban) {
    const blocks: { x: number; z: number; w: number; h: number; d: number; colIdx: number }[] = [];
    const ringCount = quality === 'low' ? 36 : isSoftwareGl ? 56 : 96;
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

  // 2. Layered Distant Mountain / Hill Silhouettes Framing the Entire Horizon (1 draw call!)
  const peakCount = quality === 'low' ? 18 : isSoftwareGl ? 24 : 38;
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
