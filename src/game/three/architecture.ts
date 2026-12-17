/**
 * Modular 3D Architectural Library, Scene-Wide Sector Batching, World Thoroughfares,
 * 1930s European Street Life Props, Watercolor Sky Dome & Distant Horizon Vistas —
 * anchored 100% to `WORLD_SCALE` (adult soldier H = 2.20 m).
 *
 * Stage 5.4 Major European Architecture Overhaul:
 *  - 24 visually distinct early-20th-century European architectural families
 *    (`URBAN_FACADE_FAMILIES`) spanning townhouses, mansard residences, corner turrets,
 *    mansions, inns, grand hotels, civic halls, post offices, railway stations,
 *    pharmacies, bakeries, bookshops, cafes, workshops, banks, schools, hospitals,
 *    cathedrals, clock towers, windmills, factory halls, half-timbered houses,
 *    country cottages, and covered market pavilions.
 *  - 4 distinct urban district identities (`historic_center`, `wealthy_quarter`,
 *    `industrial`, `outskirts`) with deterministic neighbor anti-repetition.
 *  - Shared procedural Shop Sign & Enamel House Number Atlas + Roman-Numeral Clock Dial
 *    so all signage, house numbers, and clocks batch cleanly into minimal draw calls.
 *  - Rich 3D architectural relief: recessed window frames/sills/lintels, shutters & curtains,
 *    real wrought-iron baluster balconies, stepped cornices, columns, triangular & stepped
 *    pediments/gables, ground-floor arches, stone entry stoops, zinc rain gutters &
 *    downspouts, varied tiled/mansard/gabled/vault/sawtooth roofs, roof dormers, multi-flue
 *    chimneys with pots, flowerboxes with blossoms, decorative brickwork, and half-timbering.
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
import {
  type ArchitecturalRoofVariant,
  type BuildingDesignSpec,
  buildBuildingDesignSpec,
  createArdennaPosterTexture,
  createClockDialTexture,
  createShopSignAndNumberAtlasTexture,
  createStripedAwningTexture,
  HOUSE_NUMBER_LABELS,
  hashObstacleSeed,
  pickRoofVariant,
  pickUrbanFacadeFamily,
  resolveBuildingPlanForMap,
  resolveUrbanDistrict,
  SIGN_ATLAS_INDEX_BY_FAMILY,
  URBAN_DISTRICT_TYPES,
  URBAN_FACADE_FAMILIES,
  type UrbanDistrictType,
  type UrbanFacadeFamily,
} from './architectureCatalog';
import type { ProceduralTexturePack } from './textures';
import { BATTLE_SCALE, type GraphicsQuality, worldToThree } from './webgl';

export {
  type ArchitecturalRoofVariant,
  type BuildingDesignSpec,
  buildBuildingDesignSpec,
  HOUSE_NUMBER_LABELS,
  hashObstacleSeed,
  pickRoofVariant,
  pickUrbanFacadeFamily,
  resolveBuildingPlanForMap,
  resolveUrbanDistrict,
  SIGN_ATLAS_INDEX_BY_FAMILY,
  URBAN_DISTRICT_TYPES,
  URBAN_FACADE_FAMILIES,
  type UrbanDistrictType,
  type UrbanFacadeFamily,
};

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
        facades: [0xe8dac0, 0xdcc49e, 0xe7ccb0, 0xd5cbb8, 0xe4c694, 0xd8c1ad, 0xc9d0c6, 0xe6dfd0],
        plinth: 0x8a7f70,
        trim: 0xf4ebd7,
        roofs: [0xb45843, 0x974d3b, 0x4e5d6b, 0xa86442, 0x486962, 0x6c423a],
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
        facades: [0xb58a70, 0x9c9286, 0xc6b095, 0xa2785f, 0x8d959c, 0xbeaa92, 0xd2c4ae, 0x9e8476],
        plinth: 0x625f5b,
        trim: 0xe4d8c5,
        roofs: [0x43515c, 0x844c3d, 0x384e5d, 0x4b6a60, 0x6e433a],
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
      return {
        facades: [0xf0e7d6, 0xe7dac2, 0xded2bd, 0xf3ebda, 0xd8cab2, 0xe9dfc9, 0xede6d9, 0xd3c6b2],
        plinth: 0x73716e,
        trim: 0xf7efe0,
        roofs: [0x3d6e63, 0x34485c, 0x4b7b6e, 0x3e4d5f, 0x8a493e],
        frame: 0x38363a,
        shutter: 0x35535e,
        shutterAlt: 0x7a2d32,
        awnings: [0x92262e, 0x2a4b6c, 0x366454, 0x8a642e],
        litWindowColor: 0xffe29e,
        litWindowEmissive: 0xe69232,
        litWindowIntensity: 0.78,
        darkWindowColor: 0x2c4054,
        curtainColor: 0xf4ebd6,
        roadColor: 0x868486,
        sidewalkColor: 0xd5ccbc,
        curbColor: 0xe8e0d0,
        foliageColors: [0x45753d, 0x5c8b48, 0x356134, 0x72984c],
        trunkColor: 0x4e3c2d,
        horizonBuildingColors: [0xcbc4b8, 0xbab5ac, 0xd4cbbd],
        horizonHillColor: 0x728696,
        mailboxColor: 0x92242c,
      };
    case 'verden_night':
      return {
        facades: [0x707888, 0x80828e, 0x626c7d, 0x8a8580, 0x6d7780, 0x7a7478],
        plinth: 0x3e444f,
        trim: 0xb8beca,
        roofs: [0x263140, 0x343f50, 0x3d3b46, 0x2c4246],
        frame: 0x282c34,
        shutter: 0x2c4256,
        shutterAlt: 0x4a3842,
        awnings: [0x294664, 0x6c3234, 0x32524c],
        litWindowColor: 0xffdb8e,
        litWindowEmissive: 0xffa432,
        litWindowIntensity: 1.65,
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
        facades: [0xa55e4a, 0x8d5546, 0x827b72, 0xb06c56, 0x948270, 0x766c68],
        plinth: 0x4d4743,
        trim: 0xcabca6,
        roofs: [0x3c3a39, 0x52453e, 0x343a40, 0x64433a],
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
        facades: [0xded5c4, 0xcfc5b2, 0xe6dac6, 0xb9b4aa, 0xcbd5da, 0xd8c3aa],
        plinth: 0x75746e,
        trim: 0xf0e8d6,
        roofs: [0x3e566a, 0x516674, 0xa25644, 0x476862],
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
        facades: [0xba8f64, 0xa47a52, 0xebe6dc, 0xd8be9a, 0x966e4a, 0xe4dfd4],
        plinth: 0x6b6f74,
        trim: 0xf4f2ec,
        roofs: [0xf4f9fd, 0xe6f0f8, 0xdde8f2, 0xf0f6fb],
        frame: 0x4f3521,
        shutter: 0x325a4c,
        shutterAlt: 0x7f3632,
        awnings: [0x8e3a30, 0x2e5476, 0x3b6452],
        litWindowColor: 0xffe49c,
        litWindowEmissive: 0xf49d34,
        litWindowIntensity: 1.25,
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
        facades: [0xebddc2, 0xdfcca9, 0xefdec2, 0xd7c6a8, 0xe5d1b4, 0xf0e7d6],
        plinth: 0x877e70,
        trim: 0xf5ecd6,
        roofs: [0xc0624c, 0xa25441, 0x5e6972, 0x4f6d5a, 0x8e4c3b],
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
 * Builds a unit triangular gable prism spanning X in [-0.5, 0.5], Y in [0, 1], Z in [-0.5, 0.5].
 * Used for authentic triangular pediments, dormer hoods, and gabled pitched roof slopes!
 */
function createUnitGablePrismGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0, 1);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a unit half-cylinder arch vault spanning X in [-0.5, 0.5], Y in [0, 0.5], Z in [-0.5, 0.5].
 * Used for arched train-station vaults, covered market roofs, and arched masonry door/window crowns!
 */
function createUnitHalfVaultGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, false, 0, Math.PI);
  // Rotate so the curved arch faces +Y and extrudes along Z
  geo.rotateZ(Math.PI / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a unit circular disc facing +Z (radius 0.5) with clean planar [0..1] UVs
 * so our Roman-numeral clock dial texture maps crisply onto circular clocks!
 */
function createUnitClockDiscGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CircleGeometry(0.5, 16);
  geo.computeVertexNormals();
  return geo;
}

export interface ArchitectureSharedResources {
  palette: CityPalette;
  unitBox: THREE.BoxGeometry;
  unitCyl8: THREE.CylinderGeometry;
  unitCone4: THREE.ConeGeometry;
  unitMansard4: THREE.CylinderGeometry;
  unitGablePrism: THREE.BufferGeometry;
  unitHalfVault: THREE.BufferGeometry;
  unitClockDisc: THREE.BufferGeometry;
  facadeMats: THREE.MeshStandardMaterial[];
  brickMat: THREE.MeshStandardMaterial;
  decorativeBrickMat: THREE.MeshStandardMaterial;
  halfTimberMat: THREE.MeshStandardMaterial;
  plinthMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  roofMats: THREE.MeshStandardMaterial[];
  slateRoofMat: THREE.MeshStandardMaterial;
  copperMat: THREE.MeshStandardMaterial;
  frameMat: THREE.MeshStandardMaterial;
  shutterMat: THREE.MeshStandardMaterial;
  shutterAltMat: THREE.MeshStandardMaterial;
  emeraldShopMat: THREE.MeshStandardMaterial;
  awningMats: THREE.MeshStandardMaterial[];
  litWindowMat: THREE.MeshStandardMaterial;
  darkWindowMat: THREE.MeshStandardMaterial;
  curtainMat: THREE.MeshStandardMaterial;
  foliageAccentMat: THREE.MeshStandardMaterial;
  blossomMats: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
  ironMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  aetherMat: THREE.MeshStandardMaterial;
  clockFaceMat: THREE.MeshStandardMaterial;
  signAtlasMat: THREE.MeshStandardMaterial;
  bannerMat: THREE.MeshStandardMaterial;
  hospitalCrossMat: THREE.MeshStandardMaterial;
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
  const unitGablePrism = track(createUnitGablePrismGeometry());
  const unitHalfVault = track(createUnitHalfVaultGeometry());
  const unitClockDisc = track(createUnitClockDiscGeometry());

  const baseWallMap =
    theme === 'iron_bastion' ? textures.concreteMap : textures.stoneMap;
  const baseWallNormal =
    theme === 'iron_bastion' ? null : textures.stoneNormal;

  const facadeMats = palette.facades.map((hex) =>
    track(
      new THREE.MeshStandardMaterial({
        map: baseWallMap,
        normalMap: baseWallNormal,
        normalScale: new THREE.Vector2(0.5, 0.5),
        color: hex,
        roughness: 0.84,
      }),
    ),
  );
  const brickMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.brickMap,
      normalMap: textures.brickNormal,
      normalScale: new THREE.Vector2(0.72, 0.72),
      roughness: 0.85,
    }),
  );
  const decorativeBrickMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.brickMap,
      normalMap: textures.brickNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: 0xc26e52,
      roughness: 0.82,
    }),
  );
  const halfTimberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x493120,
      roughness: 0.86,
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
  const slateRoofMat = track(
    new THREE.MeshStandardMaterial({
      map: theme === 'alpine_snow' ? textures.snowMap : textures.roofTileMap,
      color: theme === 'alpine_snow' ? 0xe8f2fa : 0x3a4856,
      roughness: 0.72,
    }),
  );
  const copperMat = track(
    new THREE.MeshStandardMaterial({
      map: theme === 'alpine_snow' ? textures.snowMap : null,
      color: theme === 'alpine_snow' ? 0xdceaf5 : 0x4c7a70,
      metalness: theme === 'alpine_snow' ? 0.08 : 0.42,
      roughness: theme === 'alpine_snow' ? 0.82 : 0.5,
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
  const emeraldShopMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x265c47,
      roughness: 0.72,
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
  const blossomMats: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] = [
    track(new THREE.MeshStandardMaterial({ color: 0xd94b45, roughness: 0.78 })), // Geranium Crimson
    track(new THREE.MeshStandardMaterial({ color: 0xeab642, roughness: 0.78 })), // Marigold Gold
    track(new THREE.MeshStandardMaterial({ color: 0x6f8bd6, roughness: 0.78 })), // Cornflower / Lavender Blue
  ];
  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2b2f35,
      metalness: 0.72,
      roughness: 0.42,
    }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd8b056,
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
  const clockTex = track(createClockDialTexture());
  const clockFaceMat = track(
    new THREE.MeshStandardMaterial({
      map: clockTex,
      emissiveMap: clockTex,
      color: 0xffffff,
      emissive: 0xffe4a0,
      emissiveIntensity: theme === 'verden_night' ? 0.52 : 0.12,
      roughness: 0.36,
    }),
  );
  const isImperialTheme = theme === 'eisengrad_capital' || theme === 'iron_bastion';
  const signAtlasTex = track(createShopSignAndNumberAtlasTexture(isImperialTheme));
  const signAtlasMat = track(
    new THREE.MeshStandardMaterial({
      map: signAtlasTex,
      roughness: 0.68,
      metalness: 0.08,
    }),
  );
  const bannerMat = track(
    new THREE.MeshStandardMaterial({
      color: isImperialTheme ? 0x941e24 : 0x26527e,
      roughness: 0.76,
    }),
  );
  const hospitalCrossMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc22b2b,
      roughness: 0.62,
    }),
  );
  const waterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4c8ea8,
      roughness: 0.18,
      metalness: 0.35,
    }),
  );
  const posterTex = track(createArdennaPosterTexture(isImperialTheme));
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
    unitGablePrism,
    unitHalfVault,
    unitClockDisc,
    facadeMats,
    brickMat,
    decorativeBrickMat,
    halfTimberMat,
    plinthMat,
    trimMat,
    roofMats,
    slateRoofMat,
    copperMat,
    frameMat,
    shutterMat,
    shutterAltMat,
    emeraldShopMat,
    awningMats,
    litWindowMat,
    darkWindowMat,
    curtainMat,
    foliageAccentMat,
    blossomMats,
    ironMat,
    brassMat,
    aetherMat,
    clockFaceMat,
    signAtlasMat,
    bannerMat,
    hospitalCrossMat,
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
 * Places a crisp UV-cropped panel from the shared 512x512 Shop Sign & House Number Atlas
 * (4 columns x 8 rows of 128x64 cells). Shares `res.signAtlasMat` so every sign and house
 * number in a sector merges into a SINGLE draw call!
 */
function addAtlasPanel(
  parent: THREE.Group,
  res: ArchitectureSharedResources,
  tileIndex: number,
  isHouseNumberRow: boolean,
  width: number,
  height: number,
  px: number,
  py: number,
  pz: number,
  rotY = 0,
): THREE.Mesh {
  const col = tileIndex % 4;
  const rowFromTop = (isHouseNumberRow ? 4 : 0) + Math.floor(tileIndex / 4);
  const u0 = (col + 0.03) / 4;
  const u1 = (col + 0.97) / 4;
  // Canvas row 0 is at UV v=1 (top); row 7 is at v=0 (bottom)
  const v1 = 1 - (rowFromTop + 0.04) / 8;
  const v0 = 1 - (rowFromTop + 0.96) / 8;

  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.getAttribute('uv');
  uv.setXY(0, u0, v1);
  uv.setXY(1, u1, v1);
  uv.setXY(2, u0, v0);
  uv.setXY(3, u1, v0);
  uv.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, res.signAtlasMat);
  mesh.position.set(px, py, pz);
  mesh.rotation.y = rotY;
  parent.add(mesh);
  return mesh;
}

/**
 * Places a crisp circular Roman-numeral facade clock medallion with stone surround & brass bezel.
 */
function addFacadeClock(
  parent: THREE.Group,
  res: ArchitectureSharedResources,
  dialDiameter: number,
  px: number,
  py: number,
  pz: number,
  rotY = 0,
): void {
  const clockGroup = new THREE.Group();
  clockGroup.position.set(px, py, pz);
  clockGroup.rotation.y = rotY;

  const housing = new THREE.Mesh(res.unitCyl8, res.trimMat);
  housing.rotation.x = Math.PI / 2;
  housing.scale.set(dialDiameter * 0.62, 0.22, dialDiameter * 0.62);
  clockGroup.add(housing);

  const bezel = new THREE.Mesh(res.unitCyl8, res.brassMat);
  bezel.rotation.x = Math.PI / 2;
  bezel.scale.set(dialDiameter * 0.54, 0.25, dialDiameter * 0.54);
  clockGroup.add(bezel);

  const face = new THREE.Mesh(res.unitClockDisc, res.clockFaceMat);
  face.scale.set(dialDiameter, dialDiameter, 1);
  face.position.z = 0.145;
  clockGroup.add(face);

  parent.add(clockGroup);
}

/**
 * Builds an authentic wrought-iron European balcony with stone corbel brackets, slab deck,
 * top/bottom horizontal iron rails, and rhythmic vertical balusters (never a flat solid box!).
 * Projection depth is strictly clamped (`<= 0.56m`) to preserve clean street clearance.
 */
function addWroughtIronBalcony(
  parent: THREE.Group,
  res: ArchitectureSharedResources,
  width: number,
  depth: number,
  px: number,
  py: number,
  pz: number,
  sideZ: 1 | -1,
  isLow: boolean,
): void {
  const safeD = Math.min(0.56, Math.max(0.32, depth));
  const centerZ = pz + sideZ * (safeD * 0.5);
  const railZ = pz + sideZ * (safeD - 0.05);
  const railH = 0.88;

  // Molded stone balcony slab
  addBox(parent, res, res.trimMat, width, 0.16, safeD, px, py, centerZ);

  // Under-slab stone corbel brackets
  const corbelCount = Math.max(2, Math.min(5, Math.floor(width / 1.4)));
  for (let c = 0; c < corbelCount; c++) {
    const cx = px - width * 0.42 + (c / Math.max(1, corbelCount - 1)) * width * 0.84;
    addBox(parent, res, res.trimMat, 0.18, 0.34, safeD * 0.72, cx, py - 0.22, pz + sideZ * (safeD * 0.36));
  }

  // Wrought-iron top handrail & lower shoe rail
  addBox(parent, res, res.ironMat, width, 0.07, 0.07, px, py + railH, railZ);
  addBox(parent, res, res.ironMat, width, 0.05, 0.05, px, py + 0.16, railZ);
  // Side return handrails back into wall
  for (const sx of [-1, 1]) {
    addBox(parent, res, res.ironMat, 0.06, 0.06, safeD, px + sx * (width * 0.5 - 0.03), py + railH, centerZ);
    addBox(parent, res, res.ironMat, 0.07, railH, 0.07, px + sx * (width * 0.5 - 0.03), py + railH * 0.5, railZ);
  }

  // Vertical wrought-iron balusters
  const balusterStep = isLow ? 0.75 : 0.36;
  const balusterCount = Math.max(3, Math.min(18, Math.floor(width / balusterStep)));
  for (let b = 0; b < balusterCount; b++) {
    const bx = px - width * 0.46 + (b / Math.max(1, balusterCount - 1)) * width * 0.92;
    addBox(parent, res, res.ironMat, 0.04, railH - 0.1, 0.04, bx, py + railH * 0.52, railZ);
  }
}

/**
 * Builds a grounded 2-tier stone entry stoop in front of a doorway (`depth <= 0.42m`).
 */
function addEntryStoop(
  parent: THREE.Group,
  res: ArchitectureSharedResources,
  doorW: number,
  px: number,
  pz: number,
  sideZ: 1 | -1,
): void {
  addBox(parent, res, res.plinthMat, doorW + 0.65, 0.18, 0.42, px, 0.09, pz + sideZ * 0.21, false, true);
  addBox(parent, res, res.trimMat, doorW + 0.44, 0.16, 0.26, px, 0.25, pz + sideZ * 0.13, false, true);
}

/**
 * Builds a ground-floor masonry arch surround with stone impost piers, curved crown & keystone.
 */
function addGroundArchSurround(
  parent: THREE.Group,
  res: ArchitectureSharedResources,
  archW: number,
  archH: number,
  px: number,
  baseY: number,
  pz: number,
  sideZ: 1 | -1,
): void {
  const springY = baseY + archH * 0.66;
  const archR = archW * 0.5;
  // Left/right stone jamb pilasters
  for (const sx of [-1, 1]) {
    addBox(parent, res, res.trimMat, 0.22, archH * 0.68, 0.2, px + sx * (archR + 0.08), baseY + archH * 0.34, pz + sideZ * 0.07);
    // Molded impost capital
    addBox(parent, res, res.trimMat, 0.3, 0.12, 0.24, px + sx * (archR + 0.08), springY, pz + sideZ * 0.09);
  }
  // Curved masonry arch hood
  const archHood = new THREE.Mesh(res.unitHalfVault, res.trimMat);
  archHood.scale.set(archW + 0.32, archR * 0.85, 0.2);
  archHood.position.set(px, springY, pz + sideZ * 0.08);
  parent.add(archHood);

  // Recessed dark arched tympanum glazing
  const tymp = new THREE.Mesh(res.unitHalfVault, res.darkWindowMat);
  tymp.scale.set(archW * 0.86, archR * 0.66, 0.14);
  tymp.position.set(px, springY, pz + sideZ * 0.11);
  parent.add(tymp);

  // Proud trapezoidal keystone at apex
  addBox(parent, res, res.trimMat, 0.26, 0.34, 0.28, px, springY + archR * 0.44, pz + sideZ * 0.12);
}

/**
 * Builds a true triangular classical pediment (using `unitGablePrism`) with molded raking cornice.
 */
function addTriangularPediment(
  parent: THREE.Group,
  res: ArchitectureSharedResources,
  width: number,
  height: number,
  depth: number,
  px: number,
  py: number,
  pz: number,
  fillMat: THREE.Material,
  trimMat: THREE.Material,
): void {
  const ped = new THREE.Mesh(res.unitGablePrism, fillMat);
  ped.scale.set(width, height, depth);
  ped.position.set(px, py, pz);
  ped.castShadow = true;
  parent.add(ped);

  // Horizontal cornice shelf at pediment base
  addBox(parent, res, trimMat, width + 0.28, 0.18, depth + 0.22, px, py + 0.05, pz);

  // Sloped raking cornice bars on both gable sides
  const slopeLen = Math.hypot(width * 0.5, height) + 0.18;
  const slopeAngle = Math.atan2(height, width * 0.5);
  for (const sx of [-1, 1]) {
    const rake = new THREE.Mesh(res.unitBox, trimMat);
    rake.scale.set(slopeLen, 0.16, depth + 0.24);
    rake.position.set(px + sx * (width * 0.25), py + height * 0.5 + 0.06, pz);
    rake.rotation.z = -sx * slopeAngle;
    parent.add(rake);
  }
}

/**
 * Builds a crisp 3D European attic dormer window with trim cheeks, glass pane, sill, and gabled hood.
 */
function addDormerWindow(
  parent: THREE.Group,
  res: ArchitectureSharedResources,
  px: number,
  py: number,
  pz: number,
  sideZ: 1 | -1,
  roofMat: THREE.Material,
  isLit: boolean,
): void {
  const dw = 1.24;
  const dh = 1.42;
  addBox(parent, res, res.trimMat, dw, dh, 0.92, px, py, pz);
  addBox(parent, res, res.frameMat, dw * 0.78, dh * 0.72, 0.96, px, py - 0.04, pz + sideZ * 0.03);
  addBox(parent, res, isLit ? res.litWindowMat : res.darkWindowMat, dw * 0.64, dh * 0.58, 0.99, px, py - 0.04, pz + sideZ * 0.05);
  addBox(parent, res, res.trimMat, dw + 0.16, 0.12, 1.06, px, py - dh * 0.5, pz + sideZ * 0.06);

  // Pitched triangular dormer roof cap
  const cap = new THREE.Mesh(res.unitGablePrism, roofMat);
  cap.scale.set(dw + 0.34, 0.68, 1.18);
  cap.position.set(px, py + dh * 0.5, pz + sideZ * 0.04);
  parent.add(cap);
}

/**
 * Builds a multi-flue brick chimney stack with stepped stone cap & ceramic terracotta pots.
 */
function addBrickChimney(
  parent: THREE.Group,
  res: ArchitectureSharedResources,
  px: number,
  baseY: number,
  pz: number,
  height: number,
  isLow: boolean,
): void {
  addBox(parent, res, res.brickMat, 0.88, height, 0.76, px, baseY + height * 0.5, pz, true);
  addBox(parent, res, res.trimMat, 1.04, 0.18, 0.92, px, baseY + height + 0.06, pz);
  if (!isLow) {
    for (const sx of [-0.2, 0.2]) {
      const pot = new THREE.Mesh(res.unitCyl8, res.decorativeBrickMat);
      pot.scale.set(0.11, 0.44, 0.11);
      pot.position.set(px + sx, baseY + height + 0.34, pz);
      parent.add(pot);
    }
  }
}

/**
 * Adds authentic Central European half-timbered oak beam framing (horizontal sill/wall plates,
 * corner/bay timber posts, and diagonal St. Andrew's cross braces) along upper facade faces.
 */
function addHalfTimberFraming(
  parent: THREE.Group,
  res: ArchitectureSharedResources,
  w: number,
  d: number,
  yStart: number,
  yEnd: number,
  isLow: boolean,
): void {
  const spanH = Math.max(1.2, yEnd - yStart);
  const midY = (yStart + yEnd) * 0.5;
  const beamT = 0.16;

  for (const side of [-1, 1]) {
    const fz = side * (d / 2 + 0.04);
    // Horizontal sill plate, mid rail, and eaves plate
    addBox(parent, res, res.halfTimberMat, w + 0.16, beamT, 0.12, 0, yStart + 0.08, fz);
    addBox(parent, res, res.halfTimberMat, w + 0.16, beamT, 0.12, 0, yEnd - 0.1, fz);
    if (spanH > 3.6) {
      addBox(parent, res, res.halfTimberMat, w + 0.16, beamT * 0.88, 0.12, 0, midY, fz);
    }

    // Vertical posts & diagonal braces
    const bays = Math.max(2, Math.min(isLow ? 3 : 6, Math.floor(w / 2.6)));
    for (let i = 0; i <= bays; i++) {
      const bx = -w * 0.48 + (i / bays) * w * 0.96;
      addBox(parent, res, res.halfTimberMat, beamT, spanH, 0.12, bx, midY, fz);
      if (!isLow && i < bays && (i === 0 || i === bays - 1)) {
        const nextX = -w * 0.48 + ((i + 1) / bays) * w * 0.96;
        const dx = nextX - bx;
        const diagLen = Math.hypot(dx, Math.min(spanH, 3.2)) * 0.92;
        const diag = new THREE.Mesh(res.unitBox, res.halfTimberMat);
        diag.scale.set(beamT * 0.85, diagLen, 0.1);
        diag.position.set((bx + nextX) * 0.5, yStart + Math.min(spanH, 3.2) * 0.5, fz);
        diag.rotation.z = (i === 0 ? -1 : 1) * Math.atan2(dx, Math.min(spanH, 3.2));
        parent.add(diag);
      }
    }
  }

  for (const side of [-1, 1]) {
    const fx = side * (w / 2 + 0.04);
    addBox(parent, res, res.halfTimberMat, 0.12, beamT, d + 0.16, fx, yStart + 0.08, 0);
    addBox(parent, res, res.halfTimberMat, 0.12, beamT, d + 0.16, fx, yEnd - 0.1, 0);
    const baysZ = Math.max(2, Math.min(isLow ? 2 : 4, Math.floor(d / 2.8)));
    for (let j = 0; j <= baysZ; j++) {
      const bz = -d * 0.48 + (j / baysZ) * d * 0.96;
      addBox(parent, res, res.halfTimberMat, 0.12, spanH, beamT, fx, midY, bz);
    }
  }
}

/**
 * Adds a rhythmic decorative brick corbel / dentil frieze course below cornices and belt lines.
 */
function addDecorativeBrickFrieze(
  parent: THREE.Group,
  res: ArchitectureSharedResources,
  w: number,
  d: number,
  y: number,
  isLow: boolean,
): void {
  // Continuous contrasting polychrome brick band
  addBox(parent, res, res.decorativeBrickMat, w + 0.24, 0.26, d + 0.24, 0, y, 0);
  if (isLow) return;
  const dentilsX = Math.max(4, Math.min(12, Math.floor(w / 1.15)));
  for (let i = 0; i < dentilsX; i++) {
    const dx = -w * 0.45 + (i / Math.max(1, dentilsX - 1)) * w * 0.9;
    for (const side of [-1, 1]) {
      addBox(parent, res, res.decorativeBrickMat, 0.26, 0.22, 0.16, dx, y - 0.2, side * (d / 2 + 0.09));
    }
  }
}

/**
 * Builds a true-scale European non-enterable building or landmark using
 * `WORLD_SCALE` proportions (adult soldier H = 2.20 m), 24 distinct architectural
 * families (`URBAN_FACADE_FAMILIES`), and 4 district identities.
 */
export function createModularBuildingMesh(
  obs: MapObstacle,
  theme: MissionTheme,
  res: ArchitectureSharedResources,
  detailInput: GraphicsQuality | boolean = 'high',
  designOverride?: BuildingDesignSpec,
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
  const isHigh = quality === 'high' || quality === 'ultra';

  const w = Math.max(2.4, obs.w * BATTLE_SCALE);
  const d = Math.max(2.4, obs.h * BATTLE_SCALE);
  const spec =
    designOverride ??
    buildBuildingDesignSpec(
      obs,
      theme,
      res.facadeMats.length,
      res.roofMats.length,
      res.awningMats.length,
    );
  const seedVal = spec.seedVal;
  const group = new THREE.Group();
  const archStyle = obs.archStyle;
  const family = spec.family;
  group.userData.facadeFamily = family;
  group.userData.urbanDistrict = spec.district;
  group.userData.houseNumber = spec.houseNumberText;

  // ── SPECIAL LANDMARK: ANCIENT AETHER OBELISK SPIRE (for tall towers inside Aether Ruins — ZERO modern clocks!) ──
  if (theme === 'aether_ruins' && (archStyle === 'clock_tower' || family === 'clock_tower')) {
    const baseH = 2.6;
    const shaftH = 12.5;
    const stoneMat = res.facadeMats[spec.facadeColorIndex % res.facadeMats.length];
    addBox(group, res, res.plinthMat, w + 0.8, baseH, d + 0.8, 0, baseH * 0.5, 0, true, true);
    addBox(group, res, res.foliageAccentMat, w + 0.9, 0.24, d + 0.9, 0, baseH + 0.12, 0);
    // Tapered ancient sanctuary obelisk shaft with golden ornamental rune rings
    addBox(group, res, stoneMat, w * 0.76, shaftH, d * 0.76, 0, baseH + shaftH * 0.5, 0, true, true);
    for (const frac of [0.28, 0.58, 0.86]) {
      addBox(group, res, res.brassMat, w * 0.82, 0.28, d * 0.82, 0, baseH + shaftH * frac, 0);
    }
    // Fluted corner stone pilasters
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(res.unitCyl8, res.trimMat);
        col.scale.set(0.36, shaftH + 0.6, 0.36);
        col.position.set(sx * w * 0.39, baseH + shaftH * 0.5, sz * d * 0.39);
        col.castShadow = true;
        group.add(col);
      }
    }
    // Glowing cyan Aetherite monolith crown & orbiting crystal shards
    addBox(group, res, res.trimMat, w * 0.86, 0.65, d * 0.86, 0, baseH + shaftH + 0.32, 0);
    const crystalCore = new THREE.Mesh(res.unitCone4, res.aetherMat);
    crystalCore.scale.set(w * 0.28, 5.2, d * 0.28);
    crystalCore.position.set(0, baseH + shaftH + 3.2, 0);
    group.add(crystalCore);
    for (const sx of [-1, 1]) {
      const sideShard = new THREE.Mesh(res.unitCone4, res.aetherMat);
      sideShard.scale.set(0.45, 2.4, 0.45);
      sideShard.position.set(sx * w * 0.26, baseH + shaftH + 1.8, 0);
      sideShard.rotation.z = -sx * 0.26;
      group.add(sideShard);
    }
    return mergeStaticGroupByMaterial(group);
  }

  // ── SPECIAL LANDMARK: CLOCK TOWER / BELL TOWER (10-18 H = 22-35m) ──
  if (archStyle === 'clock_tower' || family === 'clock_tower') {
    const baseH = hToMeters(3.4);
    const shaftH = hToMeters(7.0);
    const belfryH = hToMeters(2.3);
    const spireH = hToMeters(4.4);
    const wallMat = res.facadeMats[spec.facadeColorIndex % res.facadeMats.length];
    const roofMat = res.copperMat;

    addBox(group, res, res.plinthMat, w + 0.5, baseH, d + 0.5, 0, baseH / 2, 0, true, true);
    addBox(group, res, res.trimMat, w + 0.8, 0.38, d + 0.8, 0, baseH + 0.14, 0);
    // Arched tower entry + stoop
    addGroundArchSurround(group, res, Math.min(2.2, w * 0.45), 2.8, 0, 0, d / 2 + 0.25, 1);
    addEntryStoop(group, res, Math.min(2.0, w * 0.4), 0, d / 2 + 0.25, 1);

    const sw = w * 0.84;
    const sd = d * 0.84;
    addBox(group, res, wallMat, sw, shaftH, sd, 0, baseH + shaftH / 2, 0, true, true);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(
          group,
          res,
          res.trimMat,
          0.56,
          baseH + shaftH,
          0.56,
          sx * (sw / 2),
          (baseH + shaftH) / 2,
          sz * (sd / 2),
        );
      }
    }
    const clockY = baseH + shaftH - 2.6;
    const dialSize = Math.min(sw, sd) * 0.62;
    addFacadeClock(group, res, dialSize, 0, clockY, sd / 2 + 0.08, 0);
    addFacadeClock(group, res, dialSize, 0, clockY, -(sd / 2 + 0.08), Math.PI);
    addFacadeClock(group, res, dialSize, sw / 2 + 0.08, clockY, 0, Math.PI / 2);
    addFacadeClock(group, res, dialSize, -(sw / 2 + 0.08), clockY, 0, -Math.PI / 2);

    const belfryY = baseH + shaftH;
    addBox(group, res, res.trimMat, sw + 0.9, 0.45, sd + 0.9, 0, belfryY + 0.15, 0);
    addBox(group, res, res.plinthMat, sw * 0.78, belfryH, sd * 0.78, 0, belfryY + belfryH / 2, 0, true);
    // Belfry arched louvres
    for (const side of [-1, 1]) {
      addBox(group, res, res.darkWindowMat, sw * 0.34, belfryH * 0.65, 0.16, 0, belfryY + belfryH * 0.5, side * (sd * 0.39 + 0.04));
      addBox(group, res, res.darkWindowMat, 0.16, belfryH * 0.65, sd * 0.34, side * (sw * 0.39 + 0.04), belfryY + belfryH * 0.5, 0);
    }
    const spire = new THREE.Mesh(res.unitCone4, roofMat);
    spire.scale.set((sw * 0.96) / Math.SQRT2, spireH, (sd * 0.96) / Math.SQRT2);
    spire.position.y = belfryY + belfryH + spireH / 2;
    spire.castShadow = true;
    group.add(spire);
    addBox(group, res, res.brassMat, 0.18, 2.2, 0.18, 0, belfryY + belfryH + spireH + 0.9, 0);
    return mergeStaticGroupByMaterial(group);
  }

  // ── SPECIAL LANDMARK: STONE EUROPEAN WINDMILL (Generic procedural family) ──
  if (family === 'windmill') {
    const millR = Math.min(w, d) * 0.42;
    const millH = hToMeters(4.6);
    const tower = new THREE.Mesh(res.unitCyl8, res.facadeMats[spec.facadeColorIndex % res.facadeMats.length]);
    tower.scale.set(millR, millH, millR);
    tower.position.y = millH * 0.5;
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    const plinth = new THREE.Mesh(res.unitCyl8, res.plinthMat);
    plinth.scale.set(millR * 1.12, 1.8, millR * 1.12);
    plinth.position.y = 0.9;
    group.add(plinth);

    const gallery = new THREE.Mesh(res.unitCyl8, res.halfTimberMat);
    gallery.scale.set(millR * 1.28, 0.32, millR * 1.28);
    gallery.position.y = millH * 0.58;
    group.add(gallery);

    const cap = new THREE.Mesh(res.unitCone4, res.roofMats[spec.roofColorIndex % res.roofMats.length]);
    cap.scale.set(millR * 1.38, 2.8, millR * 1.38);
    cap.position.y = millH + 1.4;
    cap.castShadow = true;
    group.add(cap);

    // Static crossed European lattice sails facing +Z
    const hubY = millH * 0.82;
    const hubZ = millR + 0.25;
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + 0.4;
      const sailG = new THREE.Group();
      sailG.position.set(0, hubY, hubZ);
      sailG.rotation.z = ang;
      addBox(sailG, res, res.halfTimberMat, 0.14, 3.6, 0.14, 0, 1.8, 0);
      addBox(sailG, res, res.curtainMat, 0.72, 2.8, 0.05, 0.34, 2.0, 0.04);
      group.add(sailG);
    }
    return mergeStaticGroupByMaterial(group);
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
    return mergeStaticGroupByMaterial(group);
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
    return mergeStaticGroupByMaterial(group);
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
    return mergeStaticGroupByMaterial(group);
  }

  // ── SPECIAL LANDMARK: RUINED WAR FACADE ──
  if (archStyle === 'ruined_facade') {
    const h = getBuildingWallHeightMeters(obs.stories ?? 2) * 0.74;
    const wallMat = res.facadeMats[spec.facadeColorIndex % res.facadeMats.length];
    addBox(group, res, res.plinthMat, w, 1.5, d, 0, 0.75, 0, true, true);
    addBox(group, res, wallMat, w * 0.62, h, d * 0.94, -w * 0.18, 1.5 + h / 2, 0, true, true);
    addBox(group, res, wallMat, w * 0.36, h * 0.48, d * 0.92, w * 0.3, 1.5 + h * 0.24, 0, true, true);
    addBox(group, res, res.decorativeBrickMat, w * 0.28, 0.6, d * 0.96, 0.08, 1.5 + h * 0.48, 0);
    for (let i = 0; i < 3; i++) {
      const beam = new THREE.Mesh(res.unitBox, res.halfTimberMat);
      beam.scale.set(w * 0.65, 0.24, 0.24);
      beam.position.set(-w * 0.08, 1.5 + h * 0.78, (i - 1) * (d * 0.26));
      beam.rotation.z = -0.18 - i * 0.06;
      group.add(beam);
    }
    return mergeStaticGroupByMaterial(group);
  }

  // ── SPECIAL LANDMARK: ANCIENT TEMPLE RUIN / COLONNADE ──
  if (archStyle === 'temple_ruin' || archStyle === 'colonnade' || theme === 'aether_ruins') {
    const stories = obs.stories ?? 2;
    const h = getBuildingWallHeightMeters(stories) * 0.84;
    const stoneMat = res.facadeMats[spec.facadeColorIndex % res.facadeMats.length];
    // Stepped temple stylobate plinth + ancient moss carpet band
    addBox(group, res, res.plinthMat, w + 0.85, 0.72, d + 0.85, 0, 0.36, 0, true, true);
    addBox(group, res, res.plinthMat, w + 0.45, 0.56, d + 0.45, 0, 1.0, 0, true, true);
    addBox(group, res, res.foliageAccentMat, w + 0.52, 0.16, d + 0.52, 0, 1.32, 0);
    // Inner sanctuary masonry core with gilded ornamental frieze
    addBox(group, res, stoneMat, w * 0.82, h, d * 0.82, 0, 1.28 + h / 2, 0, true, true);
    addBox(group, res, res.brassMat, w * 0.85, 0.24, d * 0.85, 0, 1.28 + h * 0.82, 0);
    addBox(group, res, res.foliageAccentMat, w * 0.86, 0.26, d * 0.86, 0, 1.28 + h + 0.12, 0);

    // Fluted perimeter columns (with organic weathered breakage on select columns)
    const colCountX = Math.max(2, Math.min(5, Math.floor(w / 3.0)));
    for (let i = 0; i < colCountX; i++) {
      const cx = -w * 0.44 + (i / Math.max(1, colCountX - 1)) * w * 0.88;
      for (const sz of [-1, 1]) {
        const broken = (seedVal + i * 3 + (sz > 0 ? 1 : 0)) % 7 === 0;
        const colH = broken ? (h + 0.9) * 0.62 : h + 0.9;
        const col = new THREE.Mesh(res.unitCyl8, res.trimMat);
        col.scale.set(0.42, colH, 0.42);
        col.position.set(cx, 1.28 + colH / 2, sz * (d * 0.46));
        col.castShadow = true;
        group.add(col);
        if (!broken) {
          addBox(group, res, res.trimMat, 0.98, 0.28, 0.98, cx, 1.28 + colH + 0.12, sz * (d * 0.46));
        }
      }
    }
    // Carved broken architrave & gilded cornice trim
    addBox(group, res, res.trimMat, w + 0.55, 0.68, d + 0.55, 0, 1.28 + h + 0.62, 0, true);
    addBox(group, res, res.brassMat, w + 0.62, 0.16, d + 0.62, 0, 1.28 + h + 0.98, 0);
    // Faceted luminous Aetherite crystal outcrops crowning the ruin
    for (let i = -1; i <= 1; i++) {
      const shard = new THREE.Mesh(res.unitCone4, res.aetherMat);
      shard.scale.set(0.65, 2.4 + (i === 0 ? 1.55 : 0.2), 0.65);
      shard.position.set(i * 1.45, 1.28 + h + 1.95, (i === 0 ? 0.15 : -0.25));
      shard.rotation.set(i * 0.12, i * 0.6, i * 0.24);
      group.add(shard);
    }
    return mergeStaticGroupByMaterial(group);
  }

  // ── SPECIAL LANDMARK: FORTRESS BUNKER / BASTION TOWER / GATEHOUSE ──
  if (archStyle === 'bunker' || archStyle === 'bastion_tower' || archStyle === 'fortress_gate') {
    const stories = archStyle === 'bastion_tower' ? 3 : archStyle === 'fortress_gate' ? 3 : 2;
    const h = archStyle === 'bunker' ? hToMeters(2.2) : getBuildingWallHeightMeters(stories);
    const wallMat = res.facadeMats[spec.facadeColorIndex % res.facadeMats.length];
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
    return mergeStaticGroupByMaterial(group);
  }

  // ═════════════════════════════════════════════════════════════════════════════
  // 24 EARLY-20TH-CENTURY EUROPEAN ARCHITECTURAL FAMILIES (STAGE 5.4 OVERHAUL)
  // ═════════════════════════════════════════════════════════════════════════════
  const defaultStories: 1 | 2 | 3 | 4 =
    family === 'cathedral' || archStyle === 'cathedral' || archStyle === 'palace'
      ? 4
      : family === 'grand_hotel' ||
          family === 'civic_hall' ||
          family === 'mansard_residence' ||
          family === 'mansion' ||
          family === 'bank'
        ? theme === 'eisengrad_capital' || spec.district === 'wealthy_quarter'
          ? 4
          : 3
        : family === 'country_cottage'
          ? 1
          : family === 'market_pavilion' || family === 'workshop' || family === 'railway_station'
            ? 2
            : family === 'hospital' || family === 'school' || family === 'factory_hall'
              ? 3
              : spec.district === 'wealthy_quarter'
                ? seedVal % 2 === 0
                  ? 4
                  : 3
                : spec.district === 'outskirts'
                  ? seedVal % 3 === 0
                    ? 2
                    : 1
                  : seedVal % 3 === 0
                    ? 3
                    : 2;

  const stories = obs.stories ?? defaultStories;
  // Subtle organic height variation (+/- 0.42m) so neighbouring roofs create a lively European skyline
  const organicHeightDelta = ((seedVal % 9) - 4) * 0.1;
  const totalWallH = Math.max(4.4, getBuildingWallHeightMeters(stories) + organicHeightDelta);
  const plinthH =
    family === 'bank' || family === 'mansion' || family === 'mansard_residence' || family === 'grand_hotel'
      ? Math.min(2.45, WORLD_SCALE.architecture.groundFloorM * 0.54)
      : family === 'country_cottage'
        ? 1.15
        : Math.min(1.85, WORLD_SCALE.architecture.groundFloorM * 0.42);
  const upperWallH = Math.max(1.8, totalWallH - plinthH);

  const wallMat = spec.useBrick
    ? res.brickMat
    : family === 'hospital'
      ? res.trimMat
      : res.facadeMats[spec.facadeColorIndex % res.facadeMats.length];

  const roofMat =
    family === 'post_office' ||
    family === 'cathedral' ||
    family === 'bank' ||
    (family === 'corner_building' && seedVal % 2 === 0)
      ? res.copperMat
      : spec.roofVariant === 'mansard' && (spec.district === 'wealthy_quarter' || family === 'grand_hotel')
        ? res.slateRoofMat
        : res.roofMats[spec.roofColorIndex % res.roofMats.length];

  const activeShutterMat =
    family === 'pharmacy'
      ? res.emeraldShopMat
      : spec.shutterVariant === 0
        ? res.shutterMat
        : res.shutterAltMat;
  const awningMat = res.awningMats[spec.awningIndex % res.awningMats.length];
  const blossomMat = res.blossomMats[spec.blossomColorIndex];

  // 1. Rusticated Ground Stone Plinth + Base Water-Table Molding
  addBox(group, res, res.plinthMat, w + 0.22, plinthH, d + 0.22, 0, plinthH / 2, 0, true, true);
  addBox(group, res, res.trimMat, w + 0.32, 0.18, d + 0.32, 0, plinthH + 0.06, 0);

  // 2. Main Multi-Story Masonry / Plaster Facade (slight upper jetty overhang for half-timbered houses!)
  const upperOverhang = family === 'half_timbered_house' ? 0.26 : 0;
  addBox(
    group,
    res,
    wallMat,
    w + upperOverhang,
    upperWallH,
    d + upperOverhang,
    0,
    plinthH + upperWallH / 2,
    0,
    true,
    true,
  );

  // 3. Stepped Molded Floor Belt Courses, Decorative Brick Friezes, Roofline Entablature Cornice & Corner Quoins
  const groundTopY = Math.min(totalWallH - 0.6, WORLD_SCALE.architecture.groundFloorM);
  for (let fl = 1; fl < stories; fl++) {
    const beltY = WORLD_SCALE.architecture.groundFloorM + (fl - 1) * WORLD_SCALE.architecture.upperFloorM;
    if (beltY < totalWallH - 0.45) {
      addBox(group, res, res.trimMat, w + upperOverhang + 0.28, 0.22, d + upperOverhang + 0.28, 0, beltY, 0);
    }
  }
  if (spec.hasDecorativeBrick) {
    addDecorativeBrickFrieze(group, res, w + upperOverhang, d + upperOverhang, totalWallH - 0.26, isLow);
  }
  // Two-tier stepped classical roofline cornice
  addBox(group, res, res.trimMat, w + upperOverhang + 0.44, 0.22, d + upperOverhang + 0.44, 0, totalWallH + 0.05, 0);
  addBox(group, res, res.trimMat, w + upperOverhang + 0.62, 0.18, d + upperOverhang + 0.62, 0, totalWallH + 0.24, 0);

  // Alternating stone or decorative brick corner quoins
  const quoinMat = spec.hasDecorativeBrick && !spec.useBrick ? res.decorativeBrickMat : res.trimMat;
  const quoinH = 0.62;
  const quoinLevels = isLow ? 1 : Math.min(6, Math.max(2, Math.floor(totalWallH / 1.55)));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      if (isLow) {
        addBox(group, res, quoinMat, 0.42, totalWallH, 0.42, sx * (w / 2 - 0.06), totalWallH / 2, sz * (d / 2 - 0.06));
      } else {
        addBox(group, res, quoinMat, 0.34, totalWallH, 0.34, sx * (w / 2 - 0.06), totalWallH / 2, sz * (d / 2 - 0.06));
        for (let q = 0; q < quoinLevels; q++) {
          const qy = plinthH + 0.45 + (q / Math.max(1, quoinLevels - 1)) * Math.max(0.5, upperWallH - 0.9);
          const wideX = q % 2 === 0;
          addBox(
            group,
            res,
            quoinMat,
            wideX ? 0.68 : 0.42,
            quoinH,
            wideX ? 0.42 : 0.68,
            sx * (w / 2 - 0.08),
            qy,
            sz * (d / 2 - 0.08),
          );
        }
      }
    }
  }

  // Authentic Oak Half-Timbering on upper stories (`half_timbered_house`, rustic `inn`, `country_cottage`)
  if (spec.hasHalfTimber) {
    addHalfTimberFraming(group, res, w + upperOverhang, d + upperOverhang, plinthH + 0.12, totalWallH - 0.08, isLow);
  }

  // Zinc roof rain gutters, vertical corner downspouts, collar brackets & splash elbows
  if (!isLow) {
    const gx = w / 2 + upperOverhang * 0.5 + 0.06;
    const gz = d / 2 + upperOverhang * 0.5 + 0.3;
    addBox(group, res, res.ironMat, w + upperOverhang + 0.72, 0.13, 0.13, 0, totalWallH + 0.25, gz);
    addBox(group, res, res.ironMat, w + upperOverhang + 0.72, 0.13, 0.13, 0, totalWallH + 0.25, -gz);
    for (const [sx, sz] of [
      [1, 1],
      [-1, -1],
    ] as const) {
      const px = sx * gx;
      const pz = sz * (d / 2 - 0.42);
      addBox(group, res, res.ironMat, 0.12, totalWallH + 0.15, 0.12, px, (totalWallH + 0.15) / 2, pz);
      // Bottom drainage elbow & top collector hopper
      addBox(group, res, res.ironMat, 0.22, 0.24, 0.22, px, totalWallH + 0.14, pz);
      addBox(group, res, res.ironMat, 0.22, 0.14, 0.14, px + sx * 0.08, 0.22, pz);
    }
  }

  // 4. Recessed Multi-Pane European Windows on ALL 4 FACES (Frames, Mullions, Curtains, Shutters, Flowerboxes w/ Blossoms, Arches, Door Stoops & House Numbers)
  const winW = family === 'factory_hall' || family === 'railway_station' ? WORLD_SCALE.architecture.windowWidthM * 1.32 : WORLD_SCALE.architecture.windowWidthM;
  const winH = family === 'factory_hall' || family === 'school' ? WORLD_SCALE.architecture.windowHeightM * 1.18 : WORLD_SCALE.architecture.windowHeightM;
  const baySpacing = WORLD_SCALE.architecture.windowBaySpacingM;
  const colsX = Math.max(1, Math.min(isLow ? 4 : 7, Math.floor((w - 1.3) / baySpacing)));
  const colsZ = Math.max(1, Math.min(isLow ? 3 : 6, Math.floor((d - 1.3) / baySpacing)));

  const isShopFamily =
    family === 'bakery' ||
    family === 'pharmacy' ||
    family === 'bookshop' ||
    family === 'cafe' ||
    family === 'inn' ||
    family === 'grand_hotel';

  const windowFrameMat = family === 'pharmacy' ? res.emeraldShopMat : res.frameMat;

  const placeWindow = (
    wx: number,
    wy: number,
    wz: number,
    alongZFace: boolean,
    isLit: boolean,
    withShutters: boolean,
    withFlowerBox: boolean,
    isShopfront: boolean,
    withArchCrown: boolean,
  ) => {
    const ww = isShopfront ? Math.min(winW * 1.42, baySpacing * 0.72) : winW;
    const wh = isShopfront ? winH * 1.1 : winH;
    const fw = ww + 0.28;
    const fh = wh + 0.28;

    if (alongZFace) {
      const sign: 1 | -1 = wz >= 0 ? 1 : -1;
      // 3D recessed window casing & upper molded lintel + keystone
      addBox(group, res, windowFrameMat, fw, fh, 0.18, wx, wy, wz + sign * 0.05);
      if (withArchCrown && !isLow) {
        addGroundArchSurround(group, res, ww, wh, wx, wy - wh * 0.5, wz, sign);
      } else {
        addBox(group, res, res.trimMat, fw + 0.26, 0.2, 0.28, wx, wy + fh / 2 + 0.08, wz + sign * 0.11);
        if (!isLow) {
          addBox(group, res, res.trimMat, 0.24, 0.3, 0.32, wx, wy + fh / 2 + 0.1, wz + sign * 0.13);
        }
      }
      // Reflective glass pane
      addBox(group, res, isLit ? res.litWindowMat : res.darkWindowMat, ww, wh, 0.12, wx, wy, wz + sign * 0.08);
      // Stone window sill ledge
      addBox(group, res, res.trimMat, fw + 0.22, 0.18, 0.36, wx, wy - fh / 2 - 0.05, wz + sign * 0.15);

      // Cross mullions (vertical & horizontal muntin bars) — shared frameMat (0 extra draw calls!)
      addBox(group, res, windowFrameMat, 0.08, wh, 0.08, wx, wy, wz + sign * 0.14);
      addBox(group, res, windowFrameMat, ww, 0.08, 0.08, wx, wy + wh * 0.14, wz + sign * 0.14);
      // Interior linen curtains on residential/upper panes (Medium/High)
      if (!isLow && !isShopfront && family !== 'factory_hall') {
        addBox(group, res, res.curtainMat, ww * 0.23, wh * 0.86, 0.05, wx - ww * 0.34, wy, wz + sign * 0.12);
        addBox(group, res, res.curtainMat, ww * 0.23, wh * 0.86, 0.05, wx + ww * 0.34, wy, wz + sign * 0.12);
      }
      // Wooden louvered shutters (visible on all quality tiers!)
      if (withShutters && !isShopfront) {
        addBox(group, res, activeShutterMat, 0.36, wh, 0.09, wx - fw / 2 - 0.2, wy, wz + sign * 0.08);
        addBox(group, res, activeShutterMat, 0.36, wh, 0.09, wx + fw / 2 + 0.2, wy, wz + sign * 0.08);
      }
      // Flowerbox with lush greenery AND colorful European blossoms!
      if (withFlowerBox && !isShopfront) {
        addBox(group, res, res.frameMat, ww * 0.88, 0.22, 0.28, wx, wy - fh / 2 + 0.08, wz + sign * 0.24);
        addBox(group, res, res.foliageAccentMat, ww * 0.92, 0.2, 0.3, wx, wy - fh / 2 + 0.24, wz + sign * 0.26);
        const blossomOffsets = isLow ? [0] : [-ww * 0.28, 0, ww * 0.28];
        for (const bxOff of blossomOffsets) {
          addBox(group, res, blossomMat, 0.2, 0.14, 0.18, wx + bxOff, wy - fh / 2 + 0.36, wz + sign * 0.28);
        }
      }
    } else {
      const sign: 1 | -1 = wx >= 0 ? 1 : -1;
      addBox(group, res, windowFrameMat, 0.18, fh, fw, wx + sign * 0.05, wy, wz);
      addBox(group, res, res.trimMat, 0.28, 0.2, fw + 0.26, wx + sign * 0.11, wy + fh / 2 + 0.08, wz);
      addBox(group, res, isLit ? res.litWindowMat : res.darkWindowMat, 0.12, wh, ww, wx + sign * 0.08, wy, wz);
      addBox(group, res, res.trimMat, 0.36, 0.18, fw + 0.22, wx + sign * 0.15, wy - fh / 2 - 0.05, wz);
      addBox(group, res, windowFrameMat, 0.08, wh, 0.08, wx + sign * 0.14, wy, wz);
      addBox(group, res, windowFrameMat, 0.08, 0.08, ww, wx + sign * 0.14, wy + wh * 0.14, wz);
      if (withShutters && !isShopfront) {
        addBox(group, res, activeShutterMat, 0.09, wh, 0.36, wx + sign * 0.08, wy, wz - fw / 2 - 0.2);
        addBox(group, res, activeShutterMat, 0.09, wh, 0.36, wx + sign * 0.08, wy, wz + fw / 2 + 0.2);
      }
    }
  };

  for (let fl = 0; fl < stories; fl++) {
    const floorBase =
      fl === 0
        ? 0
        : WORLD_SCALE.architecture.groundFloorM + (fl - 1) * WORLD_SCALE.architecture.upperFloorM;
    const floorH =
      fl === 0 ? WORLD_SCALE.architecture.groundFloorM : WORLD_SCALE.architecture.upperFloorM;
    const wy = floorBase + floorH * 0.54;
    if (wy + winH * 0.45 > totalWallH) continue;
    const zFaceOffset = d / 2 + (fl > 0 ? upperOverhang * 0.5 : 0);
    const xFaceOffset = w / 2 + (fl > 0 ? upperOverhang * 0.5 : 0);

    for (let i = 0; i < colsX; i++) {
      const t = colsX === 1 ? 0.5 : i / (colsX - 1);
      const wx = -w * 0.38 + t * w * 0.76;

      // Central European doorway with stone stoop, transom, arched/pedimented hood & enamel house number plaque!
      if (fl === 0 && (colsX === 1 || i === Math.floor(colsX / 2))) {
        const doorH = WORLD_SCALE.architecture.doorHeightM;
        const doorW = family === 'workshop' ? WORLD_SCALE.architecture.doorWidthM * 1.45 : WORLD_SCALE.architecture.doorWidthM;
        for (const side of [-1, 1] as const) {
          const dz = side * (d / 2);
          addBox(group, res, res.trimMat, doorW + 0.5, doorH + 0.36, 0.26, wx, (doorH + 0.36) / 2, dz + side * 0.08);
          addBox(group, res, windowFrameMat, doorW, doorH, 0.3, wx, doorH / 2, dz + side * 0.1);
          // Over-door fanlight transom & molded stone door canopy
          addBox(group, res, res.litWindowMat, doorW * 0.78, 0.42, 0.16, wx, doorH + 0.36, dz + side * 0.14);
          addBox(group, res, res.trimMat, doorW + 0.76, 0.2, 0.52, wx, doorH + 0.68, dz + side * 0.22);
          if (spec.hasGroundArches) {
            addGroundArchSurround(group, res, doorW + 0.2, doorH + 0.55, wx, 0, dz, side);
          }
          // Compact stone entry stoop (safe projection <= 0.42m)
          addEntryStoop(group, res, doorW, wx, dz, side);
          // Crisp European Enamel House Number Plaque beside main doorway!
          if (!isLow) {
            addAtlasPanel(
              group,
              res,
              spec.houseNumberIndex,
              true,
              0.56,
              0.3,
              wx + side * (doorW * 0.5 + 0.52),
              doorH * 0.78,
              dz + side * 0.18,
              side === 1 ? 0 : Math.PI,
            );
          }
        }
        continue;
      }

      const isLit =
        (fl === 0 && isShopFamily) ||
        family === 'hospital' ||
        (seedVal + fl * 5 + i * 3) % (theme === 'verden_night' ? 2 : 3) === 0;
      const flowerHere = isHigh && spec.hasFlowerBoxes && fl === 1 && (i + seedVal) % 2 === 0;
      const archHere = fl === 0 && spec.hasGroundArches && !isLow;
      placeWindow(
        wx,
        wy,
        zFaceOffset,
        true,
        isLit,
        spec.hasShutters && fl > 0,
        flowerHere,
        fl === 0 && isShopFamily,
        archHere,
      );
      placeWindow(
        wx,
        wy,
        -zFaceOffset,
        true,
        (seedVal + fl * 2 + i) % 3 === 0,
        spec.hasShutters && fl > 0,
        false,
        fl === 0 && isShopFamily,
        archHere,
      );
    }

    for (let j = 0; j < colsZ; j++) {
      const t = colsZ === 1 ? 0.5 : j / (colsZ - 1);
      const wz = -d * 0.38 + t * d * 0.76;
      const isLit = (seedVal + fl * 4 + j * 3) % (theme === 'verden_night' ? 2 : 3) === 0;
      placeWindow(xFaceOffset, wy, wz, false, isLit, spec.hasShutters && fl > 0, false, false, false);
      placeWindow(-xFaceOffset, wy, wz, false, (seedVal + fl + j * 2) % 3 === 0, spec.hasShutters && fl > 0, false, false, false);
    }
  }

  // 5. Signature Architectural Family Features (All 24 Distinct Identities!)
  const fasciaSignTile = spec.signTileIndex;
  const placeFasciaSign = (signW: number, signH: number, py: number, bothSides = true) => {
    if (fasciaSignTile === null) return;
    const sides: Array<1 | -1> = bothSides ? [1, -1] : [1];
    for (const side of sides) {
      addBox(group, res, res.frameMat, signW + 0.18, signH + 0.14, 0.12, 0, py, side * (d / 2 + 0.1));
      addAtlasPanel(
        group,
        res,
        fasciaSignTile,
        false,
        signW,
        signH,
        0,
        py,
        side * (d / 2 + 0.175),
        side === 1 ? 0 : Math.PI,
      );
    }
  };

  if (family === 'railway_station') {
    // Early-20th-Century European Train Station: Grand Arched Glazed Entrance Vault + Platform Canopy + Station Clock!
    const archW = Math.min(5.2, w * 0.42);
    const archH = Math.min(5.2, totalWallH * 0.56);
    addGroundArchSurround(group, res, archW, archH, 0, 0, d / 2 + 0.06, 1);
    addBox(group, res, res.litWindowMat, archW * 0.84, archH * 0.66, 0.16, 0, archH * 0.42, d / 2 + 0.14);
    addBox(group, res, res.ironMat, 0.12, archH * 0.68, 0.2, 0, archH * 0.42, d / 2 + 0.16);
    addBox(group, res, res.ironMat, archW * 0.86, 0.12, 0.2, 0, archH * 0.55, d / 2 + 0.16);
    // Glazed wrought-iron arrival marquee canopy
    addBox(group, res, res.ironMat, w * 0.86, 0.16, 0.9, 0, groundTopY - 0.16, d / 2 + 0.46);
    addBox(group, res, res.ironMat, w * 0.86, 0.16, 0.9, 0, groundTopY - 0.16, -(d / 2 + 0.46));
    addTriangularPediment(group, res, Math.min(7.8, w * 0.56), 2.1, 0.6, 0, totalWallH + 0.2, d / 2 + 0.24, wallMat, res.trimMat);
    placeFasciaSign(Math.min(5.0, w * 0.52), 0.78, groundTopY + 0.34, true);
    addFacadeClock(group, res, Math.min(2.05, w * 0.18), 0, totalWallH + 1.05, d / 2 + 0.56, 0);
    addFacadeClock(group, res, Math.min(2.05, w * 0.18), 0, totalWallH + 1.05, -(d / 2 + 0.14), Math.PI);
  } else if (archStyle === 'city_hall' || archStyle === 'palace' || family === 'civic_hall') {
    // Monumental Classical Colonnade Portico + Triangular Pediment + Facade Clock + Banners
    const colCount = Math.max(4, Math.min(6, Math.floor(w / 3.0)));
    const portH = totalWallH * 0.74;
    for (let i = 0; i < colCount; i++) {
      const cx = -w * 0.36 + (i / Math.max(1, colCount - 1)) * w * 0.72;
      const col = new THREE.Mesh(res.unitCyl8, res.trimMat);
      col.scale.set(0.32, portH, 0.32);
      col.position.set(cx, portH / 2, d / 2 + 0.48);
      col.castShadow = true;
      group.add(col);
      addBox(group, res, res.trimMat, 0.72, 0.24, 0.72, cx, portH + 0.1, d / 2 + 0.48);
    }
    addTriangularPediment(group, res, w * 0.82, Math.min(2.2, w * 0.18), 0.78, 0, portH + 0.2, d / 2 + 0.36, wallMat, res.trimMat);
    addFacadeClock(group, res, Math.min(1.65, w * 0.18), 0, portH + 0.98, d / 2 + 0.78, 0);
    for (const bx of [-w * 0.28, w * 0.28]) {
      addBox(group, res, res.bannerMat, 0.95, 3.8, 0.12, bx, totalWallH * 0.52, d / 2 + 0.18);
    }
  } else if (family === 'cathedral' || archStyle === 'cathedral') {
    // Cathedral Buttresses + Grand Arched Portal + Rose Window Medallion + Pediment
    addGroundArchSurround(group, res, Math.min(3.4, w * 0.34), 3.9, 0, 0, d / 2 + 0.04, 1);
    addTriangularPediment(group, res, Math.min(5.2, w * 0.48), 2.3, 0.65, 0, groundTopY + 0.3, d / 2 + 0.3, wallMat, res.trimMat);
    // Stained-glass circular rose window above main portal
    const roseR = Math.min(1.75, w * 0.16);
    const roseRing = new THREE.Mesh(res.unitCyl8, res.trimMat);
    roseRing.rotation.x = Math.PI / 2;
    roseRing.scale.set(roseR * 1.15, 0.22, roseR * 1.15);
    roseRing.position.set(0, totalWallH * 0.66, d / 2 + 0.1);
    const roseGlass = new THREE.Mesh(res.unitCyl8, res.litWindowMat);
    roseGlass.rotation.x = Math.PI / 2;
    roseGlass.scale.set(roseR * 0.92, 0.26, roseR * 0.92);
    roseGlass.position.set(0, totalWallH * 0.66, d / 2 + 0.12);
    group.add(roseRing, roseGlass);
    // Stepped exterior side buttresses
    for (const sx of [-1, 1]) {
      for (const bz of [-d * 0.3, 0, d * 0.3]) {
        addBox(group, res, res.trimMat, 0.45, totalWallH * 0.85, 0.52, sx * (w / 2 + 0.18), totalWallH * 0.42, bz);
      }
    }
  } else if (family === 'bank') {
    // Neo-Classical Bank: Fluted Columns, Pediment, Brass Bank Fascia & Ground Balustrade
    const colCount = Math.max(4, Math.min(6, Math.floor(w / 2.8)));
    const colH = Math.max(3.6, totalWallH * 0.72);
    for (let i = 0; i < colCount; i++) {
      const cx = -w * 0.38 + (i / Math.max(1, colCount - 1)) * w * 0.76;
      const col = new THREE.Mesh(res.unitCyl8, res.trimMat);
      col.scale.set(0.28, colH, 0.28);
      col.position.set(cx, plinthH * 0.5 + colH / 2, d / 2 + 0.34);
      group.add(col);
      addBox(group, res, res.trimMat, 0.64, 0.22, 0.64, cx, plinthH * 0.5 + colH + 0.08, d / 2 + 0.34);
    }
    addTriangularPediment(group, res, w * 0.86, Math.min(1.9, w * 0.16), 0.65, 0, totalWallH + 0.15, d / 2 + 0.22, wallMat, res.trimMat);
    placeFasciaSign(Math.min(4.2, w * 0.56), 0.72, groundTopY + 0.16, true);
    if (spec.hasFacadeClock) {
      addFacadeClock(group, res, 1.35, 0, totalWallH + 0.92, d / 2 + 0.58, 0);
    }
  } else if (family === 'school') {
    // Early-20th-Century Lyceum/School: Flanking Classical Pilasters (keeping all windows 100% open!), Pediment & Facade Clock
    const pavW = Math.min(5.6, w * 0.48);
    for (const sx of [-1, 1]) {
      addBox(group, res, res.trimMat, 0.46, totalWallH + 0.2, 0.28, sx * (pavW * 0.5), totalWallH / 2, d / 2 + 0.1);
    }
    addTriangularPediment(group, res, pavW + 0.55, 1.85, 0.48, 0, totalWallH + 0.25, d / 2 + 0.16, wallMat, res.trimMat);
    addFacadeClock(group, res, 1.35, 0, totalWallH + 0.95, d / 2 + 0.44, 0);
    placeFasciaSign(Math.min(3.8, pavW * 0.82), 0.66, groundTopY + 0.16, false);
  } else if (family === 'hospital') {
    // Luminous Civic Infirmary: Arched Entrance Portico + Bold Crimson Cross Medical Plaque
    addBox(group, res, res.trimMat, Math.min(4.2, w * 0.44), 0.32, 0.82, 0, groundTopY - 0.15, d / 2 + 0.4);
    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(res.unitCyl8, res.trimMat);
      col.scale.set(0.24, groundTopY - 0.2, 0.24);
      col.position.set(sx * Math.min(1.7, w * 0.18), (groundTopY - 0.2) * 0.5, d / 2 + 0.68);
      group.add(col);
    }
    // Iconic raised crimson medical cross shield on facade
    const crossY = totalWallH - 1.25;
    addBox(group, res, res.trimMat, 1.55, 1.55, 0.22, 0, crossY, d / 2 + 0.1);
    addBox(group, res, res.hospitalCrossMat, 0.34, 1.05, 0.26, 0, crossY, d / 2 + 0.14);
    addBox(group, res, res.hospitalCrossMat, 1.05, 0.34, 0.26, 0, crossY, d / 2 + 0.14);
    placeFasciaSign(Math.min(4.0, w * 0.52), 0.68, groundTopY + 0.22, true);
  } else if (family === 'grand_hotel') {
    // Belle Époque Grand Hotel: Glazed Iron Marquee Canopy, Continuous Wrought-Iron Balconies & Hotel Fascia
    addBox(group, res, res.ironMat, Math.min(5.2, w * 0.58), 0.18, 0.88, 0, groundTopY - 0.28, d / 2 + 0.44);
    addBox(group, res, res.brassMat, Math.min(5.2, w * 0.58), 0.08, 0.92, 0, groundTopY - 0.16, d / 2 + 0.44);
    placeFasciaSign(Math.min(4.8, w * 0.62), 0.72, groundTopY + 0.28, true);
    if (stories >= 2) {
      addWroughtIronBalcony(group, res, w * 0.82, 0.54, 0, groundTopY + 0.08, d / 2, 1, isLow);
      addWroughtIronBalcony(group, res, w * 0.82, 0.54, 0, groundTopY + 0.08, -d / 2, -1, isLow);
    }
    if (stories >= 3 && !isLow) {
      addWroughtIronBalcony(group, res, w * 0.48, 0.48, 0, groundTopY + WORLD_SCALE.architecture.upperFloorM + 0.08, d / 2, 1, isLow);
    }
  } else if (family === 'corner_building') {
    // Signature European Corner Rotunda Turret + Conical Copper Spire + Wrought-Iron Balcony
    const turR = Math.min(1.55, Math.min(w, d) * 0.22);
    const sx = seedVal % 2 === 0 ? 1 : -1;
    const sz = seedVal % 3 === 0 ? -1 : 1;
    const tx = sx * (w * 0.5 - 0.12);
    const tz = sz * (d * 0.5 - 0.12);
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
    if (stories >= 2) {
      addWroughtIronBalcony(group, res, w * 0.52, 0.48, -sx * w * 0.14, groundTopY + 0.08, d / 2, 1, isLow);
    }
  } else if (family === 'mansion') {
    // Broad Limestone Manor: Flanking Classical Avant-Corps Pilasters (never blocking windows!), Triangular Pediment & Balcony
    const avW = Math.min(w * 0.48, 7.6);
    for (const sx of [-1, 1]) {
      addBox(group, res, res.trimMat, 0.52, totalWallH + 0.2, 0.28, sx * (avW * 0.5), totalWallH / 2, d / 2 + 0.1);
      addBox(group, res, res.trimMat, 0.52, totalWallH + 0.2, 0.28, sx * (avW * 0.5), totalWallH / 2, -(d / 2 + 0.1));
    }
    addTriangularPediment(group, res, avW + 0.65, 1.75, 0.56, 0, totalWallH + 0.24, d / 2 + 0.2, wallMat, res.trimMat);
    if (stories >= 2) {
      addWroughtIronBalcony(group, res, w * 0.58, 0.54, 0, groundTopY + 0.08, d / 2, 1, isLow);
      addWroughtIronBalcony(group, res, w * 0.58, 0.54, 0, groundTopY + 0.08, -d / 2, -1, isLow);
    }
  } else if (family === 'inn') {
    // European Gasthof Inn: Timber Guest Balcony, Projecting Wrought-Iron Lantern Sign & Fascia
    placeFasciaSign(Math.min(3.8, w * 0.56), 0.62, groundTopY + 0.16, true);
    if (!isLow) {
      if (stories >= 2) {
        addWroughtIronBalcony(group, res, w * 0.54, 0.52, 0, groundTopY + 0.08, d / 2, 1, isLow);
      }
      // Projecting wrought-iron hanging tavern sign bracket & illustrated sign
      addBox(group, res, res.ironMat, 0.08, 0.08, 0.95, w * 0.34, groundTopY - 0.18, d / 2 + 0.48);
      addBox(group, res, res.frameMat, 0.1, 0.62, 0.78, w * 0.34, groundTopY - 0.54, d / 2 + 0.62);
      addAtlasPanel(group, res, 4, false, 0.72, 0.52, w * 0.34 + 0.06, groundTopY - 0.54, d / 2 + 0.62, Math.PI / 2);
      addAtlasPanel(group, res, 4, false, 0.72, 0.52, w * 0.34 - 0.06, groundTopY - 0.54, d / 2 + 0.62, -Math.PI / 2);
    }
  } else if (family === 'bakery' || family === 'cafe') {
    // Striped Shopfront Canvas Awning (raised safely above head height!) + Illustrated Fascia Sign + Balcony
    for (const side of [-1, 1] as const) {
      const awning = new THREE.Mesh(res.unitBox, awningMat);
      awning.scale.set(w * 0.74, 0.14, 0.85);
      awning.position.set(0, groundTopY - 0.38, side * (d / 2 + 0.4));
      awning.rotation.x = side * 0.32;
      group.add(awning);
    }
    placeFasciaSign(Math.min(4.2, w * 0.62), 0.6, groundTopY + 0.18, true);
    if (stories >= 2 && !isLow) {
      addWroughtIronBalcony(group, res, w * 0.52, 0.48, 0, groundTopY + (stories >= 3 ? WORLD_SCALE.architecture.upperFloorM : 0) + 0.12, d / 2, 1, isLow);
    }
  } else if (family === 'pharmacy' || family === 'bookshop') {
    // Emerald/Timber Pilaster Shopfront + Framed Mullioned Upper Oriel Bay Window + Illustrated Hanging Sign
    const shopTrim = family === 'pharmacy' ? res.emeraldShopMat : res.frameMat;
    addBox(group, res, shopTrim, w * 0.86, 0.34, 0.24, 0, groundTopY - 0.18, d / 2 + 0.11);
    placeFasciaSign(Math.min(4.2, w * 0.6), 0.68, groundTopY + 0.22, true);
    if (stories >= 2) {
      const bayW = Math.min(2.8, w * 0.32);
      const bayH = WORLD_SCALE.architecture.upperFloorM * 0.78;
      const bayY = groundTopY + bayH * 0.58;
      addBox(group, res, wallMat, bayW, bayH, 0.54, 0, bayY, d / 2 + 0.26, true);
      addBox(group, res, shopTrim, bayW * 0.84, bayH * 0.66, 0.1, 0, bayY, d / 2 + 0.54);
      addBox(group, res, res.litWindowMat, bayW * 0.72, bayH * 0.52, 0.12, 0, bayY, d / 2 + 0.56);
      // Crisp cross mullions across bay window glass
      addBox(group, res, shopTrim, 0.09, bayH * 0.56, 0.16, 0, bayY, d / 2 + 0.58);
      addBox(group, res, shopTrim, bayW * 0.74, 0.09, 0.16, 0, bayY + 0.12, d / 2 + 0.58);
      // Molded stone corbel sill & copper pitched bay hood
      addBox(group, res, res.trimMat, bayW + 0.24, 0.18, 0.7, 0, bayY - bayH * 0.5 - 0.06, d / 2 + 0.3);
      addBox(group, res, res.trimMat, bayW + 0.24, 0.18, 0.72, 0, bayY + bayH * 0.5 + 0.06, d / 2 + 0.3);
      const bayCap = new THREE.Mesh(res.unitGablePrism, res.copperMat);
      bayCap.scale.set(bayW + 0.26, 0.55, 0.68);
      bayCap.position.set(0, bayY + bayH * 0.5 + 0.15, d / 2 + 0.3);
      group.add(bayCap);
    }
    if (!isLow) {
      addBox(group, res, res.ironMat, 0.08, 0.08, 0.86, -w * 0.34, groundTopY - 0.15, d / 2 + 0.44);
      addBox(group, res, res.brassMat, 0.1, 0.52, 0.54, -w * 0.34, groundTopY - 0.48, d / 2 + 0.6);
    }
  } else if (family === 'post_office') {
    // Dignified Civic Post Office: Arched Arcade, Facade Clock Medallion, Fascia Sign & Civic Banners
    addFacadeClock(group, res, Math.min(1.65, w * 0.22), 0, totalWallH - 1.2, d / 2 + 0.1, 0);
    placeFasciaSign(Math.min(4.0, w * 0.56), 0.62, groundTopY + 0.18, true);
    addBox(group, res, res.bannerMat, 0.88, 3.1, 0.12, -w * 0.3, totalWallH * 0.55, d / 2 + 0.14);
    addBox(group, res, res.bannerMat, 0.88, 3.1, 0.12, w * 0.3, totalWallH * 0.55, d / 2 + 0.14);
  } else if (family === 'workshop') {
    // Artisan Craft & Smithy Workshop: Decorative Brick Archway, Timber Signboard & Iron Hoist Beam
    placeFasciaSign(Math.min(3.8, w * 0.54), 0.6, groundTopY + 0.18, true);
    if (!isLow) {
      addBox(group, res, res.ironMat, 0.16, 0.16, 0.92, 0, totalWallH - 0.2, d / 2 + 0.44);
    }
  } else if (family === 'market_pavilion') {
    // Broad Market Arcade Piers & Striped Side Stall Canopies + Market Fascia
    for (const side of [-1, 1] as const) {
      const canopy = new THREE.Mesh(res.unitBox, awningMat);
      canopy.scale.set(w * 0.86, 0.16, 0.88);
      canopy.position.set(0, groundTopY - 0.42, side * (d / 2 + 0.42));
      canopy.rotation.x = side * 0.28;
      group.add(canopy);
    }
    placeFasciaSign(Math.min(4.6, w * 0.6), 0.66, groundTopY + 0.24, true);
  } else if (family === 'mansard_residence') {
    // Continuous 2nd-Floor Haussmann Wrought-Iron Baluster Balconies + Imperial/Civic Crest
    if (stories >= 2) {
      addWroughtIronBalcony(group, res, w * 0.84, 0.52, 0, groundTopY + 0.08, d / 2, 1, isLow);
      addWroughtIronBalcony(group, res, w * 0.84, 0.52, 0, groundTopY + 0.08, -d / 2, -1, isLow);
    }
    if (theme === 'eisengrad_capital') {
      addBox(group, res, res.bannerMat, 0.95, 3.6, 0.12, 0, totalWallH * 0.62, d / 2 + 0.16);
    }
  } else if (family === 'half_timbered_house' || family === 'country_cottage') {
    // Cozy Rural/Historic Timber Porch Canopy over main door
    const porch = new THREE.Mesh(res.unitGablePrism, roofMat);
    porch.scale.set(2.4, 0.62, 0.72);
    porch.position.set(0, WORLD_SCALE.architecture.doorHeightM + 0.48, d / 2 + 0.34);
    group.add(porch);
  } else if (family === 'townhouse') {
    // Classic European Townhouse: Juliet Wrought-Iron Balcony + Ground Sunblind
    const awning = new THREE.Mesh(res.unitBox, awningMat);
    awning.scale.set(w * 0.48, 0.14, 0.74);
    awning.position.set(0, groundTopY - 0.44, d / 2 + 0.34);
    awning.rotation.x = 0.3;
    group.add(awning);
    if (stories >= 2) {
      addWroughtIronBalcony(group, res, Math.min(2.6, winW + 0.9), 0.38, 0, groundTopY + 0.08, d / 2, 1, isLow);
    }
  }

  // 6. Authentic Early-20th-Century European Roof Silhouettes + 3D Dormers
  const rw = w + upperOverhang;
  const rd = d + upperOverhang;
  const roofVariant = spec.roofVariant;
  const baseRoofH = getBuildingRoofHeightMeters(
    Math.min(rw, rd),
    roofVariant === 'mansard' ? 'mansard' : roofVariant === 'dome' ? 'dome' : 'pitched',
  );

  if (roofVariant === 'cathedral_spire') {
    const roof = new THREE.Mesh(res.unitGablePrism, roofMat);
    roof.scale.set(rw + 0.5, baseRoofH * 1.25, rd + 0.45);
    roof.position.y = totalWallH + 0.28;
    roof.castShadow = true;
    group.add(roof);
    for (const sx of [-1, 1]) {
      const tw = Math.min(4.0, w * 0.24);
      addBox(group, res, wallMat, tw, 9.2, tw, sx * (w * 0.34), totalWallH + 4.6, d * 0.32, true);
      addBox(group, res, res.trimMat, tw + 0.36, 0.34, tw + 0.36, sx * (w * 0.34), totalWallH + 9.2, d * 0.32);
      const sp = new THREE.Mesh(res.unitCone4, res.copperMat);
      sp.scale.set((tw * 1.08) / Math.SQRT2, 8.6, (tw * 1.08) / Math.SQRT2);
      sp.position.set(sx * (w * 0.34), totalWallH + 9.2 + 4.3, d * 0.32);
      sp.castShadow = true;
      group.add(sp);
      addBox(group, res, res.brassMat, 0.14, 1.6, 0.14, sx * (w * 0.34), totalWallH + 18.4, d * 0.32);
    }
  } else if (roofVariant === 'dome') {
    const roof = new THREE.Mesh(res.unitMansard4, roofMat);
    roof.scale.set((rw + 0.45) / Math.SQRT2, baseRoofH * 0.55, (rd + 0.45) / Math.SQRT2);
    roof.position.y = totalWallH + 0.26 + (baseRoofH * 0.55) / 2;
    group.add(roof);
    const drumR = Math.min(w, d) * 0.28;
    const drum = new THREE.Mesh(res.unitCyl8, res.trimMat);
    drum.scale.set(drumR, 2.8, drumR);
    drum.position.y = totalWallH + baseRoofH * 0.55 + 1.4;
    const dome = new THREE.Mesh(res.unitCone4, res.copperMat);
    dome.scale.set(drumR * 1.38, 4.6, drumR * 1.38);
    dome.position.y = totalWallH + baseRoofH * 0.55 + 2.8 + 2.3;
    dome.castShadow = true;
    addBox(group, res, res.brassMat, 0.22, 2.2, 0.22, 0, totalWallH + baseRoofH * 0.55 + 8.3, 0);
    group.add(drum, dome);
  } else if (roofVariant === 'sawtooth') {
    // Industrial Factory Sawtooth Skylight Bays + Tall Banded Brick Smokestacks
    const ridges = Math.max(2, Math.min(5, Math.floor(w / 4.0)));
    const bayW = rw / ridges;
    for (let i = 0; i < ridges; i++) {
      const rx = -rw / 2 + (i + 0.5) * bayW;
      const saw = new THREE.Mesh(res.unitGablePrism, res.ironMat);
      saw.scale.set(bayW * 0.96, 1.95, rd * 0.94);
      saw.position.set(rx, totalWallH + 0.26, 0);
      saw.castShadow = true;
      group.add(saw);
      // North-facing glazed clerestory strip
      addBox(group, res, res.litWindowMat, 0.14, 1.15, rd * 0.86, rx + bayW * 0.2, totalWallH + 1.05, 0);
    }
    const stacks = archStyle === 'blast_furnace' ? 2 : 1;
    for (let i = 0; i < stacks; i++) {
      const stackH = hToMeters(archStyle === 'blast_furnace' ? 6.5 : 4.8);
      const sx = w * 0.26 - i * 3.0;
      const sz = -d * 0.2;
      const stack = new THREE.Mesh(res.unitCyl8, res.brickMat);
      stack.scale.set(0.84, stackH, 0.84);
      stack.position.set(sx, totalWallH + stackH / 2, sz);
      stack.castShadow = true;
      group.add(stack);
      // Iron tension bands around industrial smokestack
      for (const frac of [0.45, 0.78, 0.96]) {
        const ring = new THREE.Mesh(res.unitCyl8, res.ironMat);
        ring.scale.set(0.92, 0.2, 0.92);
        ring.position.set(sx, totalWallH + stackH * frac, sz);
        group.add(ring);
      }
    }
  } else if (roofVariant === 'barrel_vault') {
    // Vaulted Iron-and-Glass Railway Station / Covered Market Roof + Clerestory Monitor
    const vaultH = Math.min(3.8, Math.min(rw, rd) * 0.34);
    const vault = new THREE.Mesh(res.unitHalfVault, roofMat);
    vault.scale.set(rw + 0.3, vaultH * 2, rd + 0.3);
    vault.position.y = totalWallH + 0.26;
    vault.castShadow = true;
    group.add(vault);
    // Ribbed iron arches along vault
    if (!isLow) {
      const ribs = Math.max(3, Math.min(6, Math.floor(rd / 3.2)));
      for (let r = 0; r < ribs; r++) {
        const rz = -rd * 0.45 + (r / Math.max(1, ribs - 1)) * rd * 0.9;
        const rib = new THREE.Mesh(res.unitHalfVault, res.ironMat);
        rib.scale.set(rw + 0.42, vaultH * 2.04, 0.16);
        rib.position.set(0, totalWallH + 0.26, rz);
        group.add(rib);
      }
    }
    // Glazed ridge clerestory lantern
    addBox(group, res, res.trimMat, rw * 0.32, 0.95, rd * 0.76, 0, totalWallH + vaultH + 0.55, 0);
    addBox(group, res, res.litWindowMat, rw * 0.35, 0.54, rd * 0.7, 0, totalWallH + vaultH + 0.55, 0);
    addBox(group, res, res.ironMat, rw * 0.38, 0.18, rd * 0.8, 0, totalWallH + vaultH + 1.08, 0);
  } else if (roofVariant === 'gabled' || roofVariant === 'stepped_gable') {
    // True European Gabled Pitched Clay Tile Roof (aligned along the longer axis!)
    const longAlongX = rw >= rd;
    const span = longAlongX ? rd : rw;
    const length = longAlongX ? rw : rd;
    const gableH = Math.max(2.1, Math.min(4.6, span * 0.42));

    const roofPrism = new THREE.Mesh(res.unitGablePrism, roofMat);
    if (longAlongX) {
      // Prism cross-section in X-Y, extruded along Z -> rotate 90deg Y so ridge runs along X!
      roofPrism.rotation.y = Math.PI / 2;
      roofPrism.scale.set(span + 0.65, gableH, length + 0.55);
    } else {
      roofPrism.scale.set(span + 0.65, gableH, length + 0.55);
    }
    roofPrism.position.y = totalWallH + 0.26;
    roofPrism.castShadow = true;
    group.add(roofPrism);

    // Terracotta / lead ridge beam capping the peak
    if (longAlongX) {
      addBox(group, res, res.trimMat, length + 0.68, 0.24, 0.26, 0, totalWallH + 0.26 + gableH, 0);
    } else {
      addBox(group, res, res.trimMat, 0.26, 0.24, length + 0.68, 0, totalWallH + 0.26 + gableH, 0);
    }

    // End gable masonry infill walls + optional Flemish/German stepped crow-stepped gables!
    for (const endSign of [-1, 1]) {
      const endPrism = new THREE.Mesh(res.unitGablePrism, wallMat);
      if (longAlongX) {
        endPrism.rotation.y = Math.PI / 2;
        endPrism.scale.set(span + 0.08, gableH - 0.06, 0.26);
        endPrism.position.set(endSign * (length * 0.5 + 0.02), totalWallH + 0.26, 0);
      } else {
        endPrism.scale.set(span + 0.08, gableH - 0.06, 0.26);
        endPrism.position.set(0, totalWallH + 0.26, endSign * (length * 0.5 + 0.02));
      }
      group.add(endPrism);

      if (roofVariant === 'stepped_gable') {
        const steps = 4;
        for (let st = 0; st < steps; st++) {
          const frac = st / steps;
          const stepW = (span + 0.35) * (1 - frac * 0.78);
          const stepY = totalWallH + 0.36 + frac * gableH + 0.22;
          if (longAlongX) {
            addBox(group, res, res.trimMat, 0.38, 0.44, stepW, endSign * (length * 0.5 + 0.14), stepY, 0);
          } else {
            addBox(group, res, res.trimMat, stepW, 0.44, 0.38, 0, stepY, endSign * (length * 0.5 + 0.14));
          }
        }
      }
    }

    // 3D Gabled Attic Dormers piercing the pitched tile slope!
    if (longAlongX && rw >= 6.2) {
      const dormers = isLow ? 1 : Math.min(3, Math.max(1, Math.floor(rw / 4.8)));
      for (let dm = 0; dm < dormers; dm++) {
        const dx = dormers === 1 ? 0 : -rw * 0.28 + (dm / (dormers - 1)) * rw * 0.56;
        for (const side of [-1, 1] as const) {
          addDormerWindow(
            group,
            res,
            dx,
            totalWallH + 1.02,
            side * (rd * 0.38),
            side,
            roofMat,
            (seedVal + dm) % 2 === 0,
          );
        }
      }
    }
  } else if (roofVariant === 'mansard') {
    const mansard = new THREE.Mesh(res.unitMansard4, roofMat);
    mansard.scale.set((rw + 0.54) / Math.SQRT2, baseRoofH, (rd + 0.54) / Math.SQRT2);
    mansard.position.y = totalWallH + 0.28 + baseRoofH / 2;
    mansard.castShadow = true;
    group.add(mansard);

    // Ornate iron cresting rail along flat mansard crown
    if (!isLow) {
      addBox(group, res, res.ironMat, rw * 0.68, 0.26, rd * 0.68, 0, totalWallH + 0.32 + baseRoofH, 0);
    }

    // Framed Attic Dormer Windows along mansard eaves
    if (rw >= 5.6) {
      const dormers = isLow ? 1 : Math.min(3, Math.max(1, Math.floor(rw / 4.6)));
      for (let dm = 0; dm < dormers; dm++) {
        const dx = dormers === 1 ? 0 : -rw * 0.28 + (dm / (dormers - 1)) * rw * 0.56;
        for (const side of [-1, 1] as const) {
          addDormerWindow(
            group,
            res,
            dx,
            totalWallH + 1.06,
            side * (rd * 0.43),
            side,
            roofMat,
            (seedVal + dm + 1) % 2 === 0,
          );
        }
      }
    }

    if (archStyle === 'city_hall' || family === 'civic_hall' || family === 'school') {
      const cupW = family === 'school' ? 2.1 : 3.0;
      const cupH = family === 'school' ? 2.6 : 3.8;
      addBox(group, res, res.trimMat, cupW, cupH, cupW, 0, totalWallH + baseRoofH + cupH * 0.5, 0);
      const cupSpire = new THREE.Mesh(res.unitCone4, res.copperMat);
      cupSpire.scale.set(cupW * 0.88, cupH * 1.15, cupW * 0.88);
      cupSpire.position.y = totalWallH + baseRoofH + cupH + cupH * 0.55;
      group.add(cupSpire);
    }
  } else {
    // Classic European Hipped Clay Tile Roof + Ridge Cap + Dormers
    const pitched = new THREE.Mesh(res.unitCone4, roofMat);
    pitched.scale.set((rw + 0.6) / Math.SQRT2, baseRoofH, (rd + 0.6) / Math.SQRT2);
    pitched.position.y = totalWallH + 0.28 + baseRoofH / 2;
    pitched.castShadow = true;
    group.add(pitched);

    if (!isLow && rw >= 6.8) {
      const dormers = Math.min(2, Math.floor(rw / 5.2));
      for (let dm = 0; dm < dormers; dm++) {
        const dx = dormers === 1 ? 0 : (dm === 0 ? -rw * 0.22 : rw * 0.22);
        addDormerWindow(group, res, dx, totalWallH + 0.96, rd * 0.36, 1, roofMat, dm % 2 === 0);
      }
    }
  }

  // Hospital ventilated roof monitor cupola
  if (family === 'hospital') {
    addBox(group, res, res.trimMat, Math.min(3.8, w * 0.34), 1.2, 1.8, 0, totalWallH + baseRoofH * 0.82, 0);
    addBox(group, res, res.copperMat, Math.min(4.2, w * 0.38), 0.35, 2.1, 0, totalWallH + baseRoofH * 0.82 + 0.72, 0);
  }

  // 7. Multi-Flue Brick Chimneys with Stepped Stone Caps & Ceramic Chimney Pots
  if (roofVariant !== 'sawtooth' && roofVariant !== 'dome' && roofVariant !== 'cathedral_spire') {
    const chimCount = w > 10 ? 2 : 1;
    for (let i = 0; i < chimCount; i++) {
      const cx = chimCount === 1 ? w * 0.22 : i === 0 ? -w * 0.26 : w * 0.26;
      const cy = totalWallH + baseRoofH * 0.56;
      addBrickChimney(group, res, cx, cy, -d * 0.16, 2.15, isLow);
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
  const gridN =
    quality === 'low'
      ? 1
      : Math.max(arenaWidthM, arenaHeightM) > 135
        ? 3
        : 2;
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
  const isWet = battle.theme === 'verden_night' || battle.weather?.id === 'rain';
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleMap,
    normalMap: textures.cobbleNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.cobbleRoughness,
    color: palette.roadColor,
    roughness: isWet ? 0.34 : 0.84,
    metalness: isWet ? 0.22 : 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const alleyMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleMap,
    normalMap: textures.cobbleNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    color: new THREE.Color(palette.roadColor).multiplyScalar(0.88),
    roughness: isWet ? 0.36 : 0.88,
    metalness: isWet ? 0.18 : 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    normalMap: textures.sidewalkNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: palette.sidewalkColor,
    roughness: isWet ? 0.52 : 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    color: palette.curbColor,
    roughness: 0.84,
  });
  const dirtMat = new THREE.MeshStandardMaterial({
    map: battle.theme === 'alpine_snow' ? textures.snowMap : textures.dirtMap,
    normalMap: battle.theme === 'alpine_snow' ? textures.snowNormal : textures.dirtNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    color: battle.theme === 'alpine_snow' ? 0xd2dfea : 0xc6b698,
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const ballastMat = new THREE.MeshStandardMaterial({
    map: textures.gravelMap,
    normalMap: textures.gravelNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    color: 0xb2aba0,
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const parkMat = new THREE.MeshStandardMaterial({
    map: battle.theme === 'alpine_snow' ? textures.snowMap : textures.grassMap,
    normalMap: battle.theme === 'alpine_snow' ? textures.snowNormal : textures.grassNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    color: battle.theme === 'alpine_snow' ? 0xdae6f0 : 0x9eb27c,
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
    battle.theme === 'verden_night' ||
    battle.theme === 'foundry_dusk' ||
    battle.theme === 'harbor_coast';
  const isIndustrialTheme = battle.theme === 'foundry_dusk' || battle.theme === 'harbor_coast';
  const isLow = quality === 'low';
  const isHigh = quality === 'high' || quality === 'ultra';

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

  // Walk authored boulevards, streets & alleys for district-aware 1930s European sidewalk dressing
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
        if (road.kind === 'alley' && !isLow && !isIndustrialTheme) {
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

            // Secondary 1930s European sidewalk prop staggered along the sidewalk margin & tailored by urban district
            const px = bx + nx * outerSidewalkPx * side + ux * 46;
            const py = by + ny * outerSidewalkPx * side + uy * 46;
            if (!isClearOfObstacles(px, py, 16) || isInsideOtherRoadOrPlaza(px, py, road.id)) continue;
            const pp3 = worldToThree(px, py, battle.width, battle.height);
            const pgy = sampleY(pp3.x, pp3.z);

            const slotDistrict = resolveUrbanDistrict(
              { x: px, y: py, w: 1, h: 1 },
              battle.theme,
              districts,
              battle.width,
              battle.height,
            );

            const mod = slotCounter % 9;
            if (slotDistrict === 'industrial') {
              if ((mod === 0 || mod === 3 || mod === 6) && !isLow && propClusterPositions.length < 24) {
                propClusterPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
              } else if (mod === 2 && !isLow && mailboxPositions.length < 12) {
                mailboxPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
              } else if (mod === 5 && isHigh && bikePositions.length < 14) {
                bikePositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: roadYaw });
              }
            } else if (slotDistrict === 'wealthy_quarter') {
              if ((mod === 0 || mod === 4) && flowerbedPositions.length < (isLow ? 8 : 26)) {
                flowerbedPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: roadYaw });
              } else if ((mod === 1 || mod === 6) && benchPositions.length < (isLow ? 10 : 28)) {
                benchPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
              } else if (mod === 2 && !isLow && streetClockPositions.length < 8) {
                streetClockPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: roadYaw });
              } else if (mod === 3 && kioskPositions.length < (isLow ? 4 : 10)) {
                kioskPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
              } else if (mod === 5 && isHigh && cafeTablePositions.length < 18) {
                cafeTablePositions.push({ x: pp3.x, y: pgy, z: pp3.z });
              } else if ((mod === 7 || mod === 8) && treePositions.length < (isLow ? 18 : 48)) {
                treePositions.push({
                  x: pp3.x,
                  y: pgy,
                  z: pp3.z,
                  scale: 0.8 + (slotCounter % 3) * 0.12,
                  tint: slotCounter % res.palette.foliageColors.length,
                  cypress: slotCounter % 3 === 0,
                });
              }
            } else if (slotDistrict === 'outskirts') {
              if ((mod === 0 || mod === 4 || mod === 8) && treePositions.length < (isLow ? 18 : 48)) {
                treePositions.push({
                  x: pp3.x,
                  y: pgy,
                  z: pp3.z,
                  scale: 0.82 + (slotCounter % 4) * 0.11,
                  tint: slotCounter % res.palette.foliageColors.length,
                  cypress: slotCounter % 5 === 0,
                });
              } else if ((mod === 1 || mod === 5) && benchPositions.length < (isLow ? 10 : 26)) {
                benchPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
              } else if (mod === 3 && flowerbedPositions.length < (isLow ? 8 : 24)) {
                flowerbedPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: roadYaw });
              } else if (mod === 6 && !isLow && propClusterPositions.length < 20) {
                propClusterPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
              }
            } else {
              // historic_center: lively European market streets with kiosks, cafe tables, mailboxes & bicycles
              if (mod === 0 && kioskPositions.length < (isLow ? 4 : 12)) {
                kioskPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
              } else if (mod === 1 && benchPositions.length < (isLow ? 8 : 24)) {
                benchPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
              } else if (mod === 2 && !isLow && mailboxPositions.length < 14) {
                mailboxPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
              } else if (mod === 3 && flowerbedPositions.length < (isLow ? 6 : 24)) {
                flowerbedPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: roadYaw });
              } else if (mod === 4 && !isLow && propClusterPositions.length < 18) {
                propClusterPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: facingYaw });
              } else if (mod === 5 && isHigh && bikePositions.length < 16) {
                bikePositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: roadYaw });
              } else if (mod === 6 && isHigh && cafeTablePositions.length < 18) {
                cafeTablePositions.push({ x: pp3.x, y: pgy, z: pp3.z });
              } else if (mod === 7 && !isLow && streetClockPositions.length < 6 && road.kind === 'boulevard') {
                streetClockPositions.push({ x: pp3.x, y: pgy, z: pp3.z, yaw: roadYaw });
              } else if (mod === 8 && treePositions.length < (isLow ? 16 : 44)) {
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
  skyTex.userData.ownedByMaterial = true;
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
      // Leave monumental sightlines clear for Eisengrad Capital's Palace (N), Cathedral (E) & Triumphal Arch (W)
      if (battle.theme === 'eisengrad_capital') {
        if (side === 0 && Math.abs(x) < 44) continue;
        if (side === 3 && Math.abs(z) < 30) continue;
        if (side === 2 && Math.abs(z) < 24) continue;
      }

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
  // Maps with bespoke sculpted mountain/hill/forest rings in mapLandmarks.ts keep this ring pushed cleanly to the outer horizon
  const hasBespokeRange =
    battle.theme === 'alpine_snow' ||
    battle.theme === 'valley_bridge';
  const peakCount = quality === 'low' ? 18 : isSoftwareGl ? 24 : 38;
  const peakGeo = new THREE.ConeGeometry(1, 1, 6);
  const peakMat = new THREE.MeshStandardMaterial({
    color: res.palette.horizonHillColor,
    roughness: 0.95,
  });
  const radiusX = halfW + (hasBespokeRange ? 158 : isUrban ? 128 : 96);
  const radiusZ = halfH + (hasBespokeRange ? 158 : isUrban ? 128 : 96);
  const isAlpine =
    battle.theme === 'alpine_snow' ||
    battle.theme === 'iron_bastion' ||
    battle.theme === 'aether_ruins';

  const peakPlacements: { x: number; z: number; pw: number; ph: number; rot: number }[] = [];
  for (let i = 0; i < peakCount; i++) {
    const a = (i / peakCount) * Math.PI * 2 + 0.13;
    // Keep northern ocean horizon completely open on Harbor Coast!
    if (battle.theme === 'harbor_coast' && Math.sin(a) < -0.15) continue;
    const distJitter = 1.0 + ((i * 17) % 7) * 0.06;
    const px = Math.cos(a) * radiusX * distJitter;
    const pz = Math.sin(a) * radiusZ * distJitter;
    const pw = (isAlpine ? 54 : 58) + ((i * 23) % 32);
    const ph = (isAlpine ? 48 : 22) + ((i * 19) % (isAlpine ? 44 : 18));
    peakPlacements.push({ x: px, z: pz, pw, ph, rot: i * 0.8 });
  }
  if (peakPlacements.length > 0) {
    const peaks = new THREE.InstancedMesh(peakGeo, peakMat, peakPlacements.length);
    for (let i = 0; i < peakPlacements.length; i++) {
      const p = peakPlacements[i];
      dummy.position.set(p.x, p.ph * 0.42 - 4, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.pw, p.ph, p.pw * 0.78);
      dummy.updateMatrix();
      peaks.setMatrixAt(i, dummy.matrix);
    }
    peaks.instanceMatrix.needsUpdate = true;
    peaks.computeBoundingSphere();
    group.add(peaks);
  }

  return group;
}
