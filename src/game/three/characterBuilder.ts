import * as THREE from 'three';
import { getCharacterSkinById } from '../data';
import type { CharacterSkinId, DismemberedLimb, Faction, UnitClass } from '../types';
import { SOLDIER_LEG_METRICS } from './animController';
import {
  buildCurvedEyelidShellGeometry,
  buildCurvedEyePatchGeometry,
  buildCurvedFaceRibbonGeometry,
  buildLoftedLimbSegment,
  buildLoftedSurface,
  buildSculptedBootParts,
  buildSculptedEarGeometry,
  buildSculptedHandParts,
  buildSculptedHeadGeometry,
  createCharacterMaterialSet,
  createSmoothHairStrandGeometry,
  getAnimeEyeTexture,
  mergeColorParts,
  preparePart,
  type CharacterMaterialSet,
  type JawStyle,
  type LoftRing,
} from './characterSculpt';
import type { UnitRigUserData } from './models';
import type { ProceduralTexturePack } from './textures';
import { mergeStaticRigBoneByMaterial } from './webgl';

export interface CharacterVisualSpec {
  id: string;
  isFemale: boolean;
  isOfficer: boolean;
  heightScale: number;
  jawStyle: JawStyle;
  shoulderWidth: number;
  waistWidth: number;
  hipWidth: number;
  chestDepth: number;
  skinHex: number;
  blushHex: number;
  lipHex: number;
  hairHex: number;
  hairShadowHex: number;
  hairHighlightHex: number;
  browHex: number;
  eyeHex: number;
  coatHex: number;
  coatShadeHex: number;
  pipingHex: number;
  trouserHex: number;
  leatherHex: number;
  packCanvasHex: number;
  brassHex: number;
  steelHex: number;
  accentHex: number;
  hairStyle:
    | 'viktor_layered'
    | 'alisa_ponytail'
    | 'roland_short'
    | 'elena_bun'
    | 'martha_goggles'
    | 'imperial_officer'
    | 'imperial_helm'
    | 'valkyria_flowing'
    | 'ardenna_cap';
  hasScarf: boolean;
  hasCapelet: boolean;
  hasLeftPauldron: boolean;
  hasCheekScar: boolean;
  hasStubble: boolean;
  hasCravat: boolean;
  hasLaurelGold: boolean;
  hasAiguillette: boolean;
  packStyle:
    | 'officer_satchel'
    | 'scout_light'
    | 'lancer_blast'
    | 'sniper_slim'
    | 'engineer_ruck'
    | 'greatcoat_none'
    | 'field_pack';
  coatLength: 'short_tunic' | 'mid_coat' | 'long_greatcoat';
  collarStyle: 'mandarin' | 'storm_upturned' | 'high_crimson' | 'folded_piped';
}

/**
 * Resolves portrait-faithful individual proportions, colors, facial traits, hairstyles,
 * and uniform tailoring for every hero, officer, Valkyria, and soldier in Ardenna.
 */
export function resolveCharacterSpec(
  unitClass: UnitClass,
  faction: Faction,
  characterId: string | undefined,
  skinId?: CharacterSkinId,
  isValkyria?: boolean,
): CharacterVisualSpec {
  const customSkin =
    faction === 'ardenna' && skinId && skinId !== 'squad7_blue'
      ? getCharacterSkinById(skinId)
      : null;

  let spec: CharacterVisualSpec = {
    id: characterId ?? `${faction}_${unitClass}`,
    isFemale:
      characterId === 'alisa' ||
      characterId === 'elena' ||
      characterId === 'martha' ||
      Boolean(isValkyria),
    isOfficer: unitClass === 'commander' || characterId === 'viktor' || characterId === 'elena',
    heightScale: 1.0,
    jawStyle: 'angular_refined',
    shoulderWidth: 0.48,
    waistWidth: 0.31,
    hipWidth: 0.35,
    chestDepth: 0.23,
    skinHex: 0xf4d8c0,
    blushHex: 0xe39e8c,
    lipHex: 0xc98b78,
    hairHex: 0x3b2d24,
    hairShadowHex: 0x221812,
    hairHighlightHex: 0x614b3c,
    browHex: 0x2c2019,
    eyeHex: 0x4b6e88,
    coatHex: faction === 'ardenna' ? 0x466d91 : 0x302b32,
    coatShadeHex: faction === 'ardenna' ? 0x2c4a69 : 0x1d1a1f,
    pipingHex: faction === 'ardenna' ? 0xe8e0cf : 0xa82e32,
    trouserHex: faction === 'ardenna' ? 0x283546 : 0x222026,
    leatherHex: 0x5c3a23,
    packCanvasHex: faction === 'ardenna' ? 0x857459 : 0x4a443e,
    brassHex: 0xdcb862,
    steelHex: 0x515c69,
    accentHex: faction === 'ardenna' ? 0xc8a45c : 0xb22c30,
    hairStyle: faction === 'imperial' ? 'imperial_helm' : 'ardenna_cap',
    hasScarf: false,
    hasCapelet: false,
    hasLeftPauldron: unitClass === 'lancer',
    hasCheekScar: false,
    hasStubble: false,
    hasCravat: false,
    hasLaurelGold: false,
    hasAiguillette: false,
    packStyle:
      unitClass === 'engineer'
        ? 'engineer_ruck'
        : unitClass === 'lancer'
          ? 'lancer_blast'
          : unitClass === 'sniper'
            ? 'sniper_slim'
            : unitClass === 'scout'
              ? 'scout_light'
              : 'field_pack',
    coatLength: 'mid_coat',
    collarStyle: 'mandarin',
  };

  if (isValkyria) {
    spec = {
      ...spec,
      id: 'valkyria',
      isFemale: true,
      heightScale: 0.99,
      jawStyle: 'regal_slender',
      shoulderWidth: 0.405,
      waistWidth: 0.242,
      hipWidth: 0.335,
      chestDepth: 0.215,
      skinHex: 0xf8e5da,
      blushHex: 0xe8a4a0,
      lipHex: 0xd9878c,
      hairHex: 0xc2c8dc,
      hairShadowHex: 0x7b84a4,
      hairHighlightHex: 0xf0f6ff,
      browHex: 0x8890ab,
      eyeHex: 0x3ed4ff,
      coatHex: 0x261d42,
      coatShadeHex: 0x16102b,
      pipingHex: 0x7ceaff,
      trouserHex: 0x1a142d,
      leatherHex: 0x2d243a,
      accentHex: 0x54dcff,
      hairStyle: 'valkyria_flowing',
      hasCapelet: true,
      packStyle: 'greatcoat_none',
      coatLength: 'long_greatcoat',
      collarStyle: 'high_crimson',
    };
  } else if (characterId === 'viktor') {
    // Viktor Arden — Tall athletic commander matching portrait_commander_1796548941267.jpg
    spec = {
      ...spec,
      id: 'viktor',
      isFemale: false,
      isOfficer: true,
      heightScale: 1.015,
      jawStyle: 'angular_refined',
      shoulderWidth: 0.49,
      waistWidth: 0.305,
      hipWidth: 0.35,
      chestDepth: 0.238,
      skinHex: 0xefc7a8,
      blushHex: 0xd98e7b,
      lipHex: 0xc27e6c,
      hairHex: 0x5d402f,
      hairShadowHex: 0x342116,
      hairHighlightHex: 0x8d674d,
      browHex: 0x3e2a1d,
      eyeHex: 0x5d88a8, // cool steel-blue eyes
      coatHex: 0x6689aa, // powder-blue double-breasted officer tunic
      coatShadeHex: 0x3e5d7c,
      pipingHex: 0xefe9db,
      trouserHex: 0x29394c,
      leatherHex: 0x6f4324, // warm saddle brown Sam Browne strap & boots
      packCanvasHex: 0x7e6d56,
      brassHex: 0xe0bc6a,
      accentHex: 0xd4b26a,
      hairStyle: 'viktor_layered',
      packStyle: 'officer_satchel',
      coatLength: 'mid_coat',
      collarStyle: 'mandarin',
    };
  } else if (characterId === 'alisa') {
    // Alisa Moreau — Agile scout matching portrait_scout_1796548943772.jpg
    spec = {
      ...spec,
      id: 'alisa',
      isFemale: true,
      isOfficer: false,
      heightScale: 0.945,
      jawStyle: 'soft_youthful',
      shoulderWidth: 0.395,
      waistWidth: 0.24,
      hipWidth: 0.33,
      chestDepth: 0.212,
      skinHex: 0xf2ccb0,
      blushHex: 0xe28775,
      lipHex: 0xd1796b,
      hairHex: 0xac5528, // vibrant auburn-copper ponytail
      hairShadowHex: 0x6a2f12,
      hairHighlightHex: 0xdc824c,
      browHex: 0x753618,
      eyeHex: 0xb86e22, // warm amber-gold eyes
      coatHex: 0x4c7498, // slate-blue scout tunic with crisp white piping
      coatShadeHex: 0x304e6c,
      pipingHex: 0xf4eee0,
      trouserHex: 0x2c3747,
      leatherHex: 0x6b4328,
      packCanvasHex: 0x9c8b6d,
      accentHex: 0x9c222a, // signature rich crimson knit scarf
      hairStyle: 'alisa_ponytail',
      hasScarf: true,
      packStyle: 'scout_light',
      coatLength: 'short_tunic',
      collarStyle: 'folded_piped',
    };
  } else if (characterId === 'roland') {
    // Roland Kraus — Broad muscular lancer matching portrait_lancer_1796548943415.jpg
    spec = {
      ...spec,
      id: 'roland',
      isFemale: false,
      isOfficer: false,
      heightScale: 1.045,
      jawStyle: 'rugged_square',
      shoulderWidth: 0.56,
      waistWidth: 0.365,
      hipWidth: 0.395,
      chestDepth: 0.275,
      skinHex: 0xe4b998,
      blushHex: 0xc9846d,
      lipHex: 0xb07260,
      hairHex: 0x2c2622,
      hairShadowHex: 0x171311,
      hairHighlightHex: 0x4c423c,
      browHex: 0x201b18,
      eyeHex: 0x5c4836, // dark hazel-brown intense eyes
      coatHex: 0x485d5a, // weathered olive-slate heavy trench coat
      coatShadeHex: 0x2c3b3a,
      pipingHex: 0x9fa59a,
      trouserHex: 0x272f32,
      leatherHex: 0x53341f,
      packCanvasHex: 0x5d584e,
      steelHex: 0x616f7b, // forged riveted steel pauldron
      accentHex: 0x343d41,
      hairStyle: 'roland_short',
      hasScarf: true,
      hasLeftPauldron: true,
      hasCheekScar: true,
      hasStubble: true,
      packStyle: 'lancer_blast',
      coatLength: 'long_greatcoat',
      collarStyle: 'storm_upturned',
    };
  } else if (characterId === 'elena') {
    // Elena von Stein — Poised noble sniper matching portrait_sniper_1796548943228.jpg
    spec = {
      ...spec,
      id: 'elena',
      isFemale: true,
      isOfficer: true,
      heightScale: 0.975,
      jawStyle: 'regal_slender',
      shoulderWidth: 0.405,
      waistWidth: 0.238,
      hipWidth: 0.332,
      chestDepth: 0.214,
      skinHex: 0xf4d4c2,
      blushHex: 0xe29288,
      lipHex: 0xd17675,
      hairHex: 0xdbe0e6, // luminous platinum silver-white
      hairShadowHex: 0x9aa4b0,
      hairHighlightHex: 0xf7faff,
      browHex: 0x8e97a3,
      eyeHex: 0x2fa888, // piercing emerald-teal eyes
      coatHex: 0x465872, // dark indigo-slate tailored officer coat
      coatShadeHex: 0x293548,
      pipingHex: 0xdeb962, // gold laurel trim
      trouserHex: 0x222936,
      leatherHex: 0x4a3526,
      packCanvasHex: 0x5a5e63,
      accentHex: 0xc2b098, // pleated taupe cravat
      hairStyle: 'elena_bun',
      hasCapelet: true,
      hasCravat: true,
      hasLaurelGold: true,
      packStyle: 'sniper_slim',
      coatLength: 'mid_coat',
      collarStyle: 'mandarin',
    };
  } else if (characterId === 'martha') {
    // Martha Keller — Field Engineer with chestnut bob & forehead brass goggles
    spec = {
      ...spec,
      id: 'martha',
      isFemale: true,
      isOfficer: false,
      heightScale: 0.955,
      jawStyle: 'soft_youthful',
      shoulderWidth: 0.415,
      waistWidth: 0.26,
      hipWidth: 0.34,
      chestDepth: 0.216,
      skinHex: 0xf0c7a8,
      blushHex: 0xdf8e7a,
      lipHex: 0xce796b,
      hairHex: 0x6d422c,
      hairShadowHex: 0x3e2216,
      hairHighlightHex: 0x9c674a,
      browHex: 0x4c2c1c,
      eyeHex: 0x764c2c,
      coatHex: 0x4c718c,
      coatShadeHex: 0x2e4a60,
      pipingHex: 0xede2cb,
      trouserHex: 0x2b3a47,
      leatherHex: 0x674024,
      packCanvasHex: 0x8d7c60,
      accentHex: 0xc97b3a,
      hairStyle: 'martha_goggles',
      packStyle: 'engineer_ruck',
      coatLength: 'short_tunic',
      collarStyle: 'folded_piped',
    };
  } else if (
    faction === 'imperial' &&
    (unitClass === 'commander' || characterId?.includes('falken') || characterId?.includes('boss'))
  ) {
    // General Maximilian von Falken — matching portrait_antagonist_1796548944401.jpg
    spec = {
      ...spec,
      id: 'falken',
      isFemale: false,
      isOfficer: true,
      heightScale: 1.035,
      jawStyle: 'aristocratic_sharp',
      shoulderWidth: 0.515,
      waistWidth: 0.308,
      hipWidth: 0.352,
      chestDepth: 0.242,
      skinHex: 0xeccbb4,
      blushHex: 0xcf9384,
      lipHex: 0xba7c70,
      hairHex: 0xe0dbce, // slicked-back pale platinum-blond
      hairShadowHex: 0x9e988a,
      hairHighlightHex: 0xf8f5ec,
      browHex: 0x9c9687,
      eyeHex: 0x76a2be, // icy glacial-blue eyes
      coatHex: 0x242329, // charcoal-black imperial greatcoat
      coatShadeHex: 0x131217,
      pipingHex: 0xe0b85a, // ornate gold embroidery
      trouserHex: 0x1b1a1f,
      leatherHex: 0x1e1a1a,
      packCanvasHex: 0x353236,
      accentHex: 0xa42228, // dramatic crimson inner collar lining
      hairStyle: 'imperial_officer',
      hasLaurelGold: true,
      hasAiguillette: true,
      packStyle: 'greatcoat_none',
      coatLength: 'long_greatcoat',
      collarStyle: 'high_crimson',
    };
  } else if (faction === 'imperial') {
    spec = {
      ...spec,
      heightScale: unitClass === 'lancer' ? 1.03 : 1.0,
      shoulderWidth: unitClass === 'lancer' ? 0.54 : 0.48,
      waistWidth: unitClass === 'lancer' ? 0.36 : 0.32,
      hipWidth: unitClass === 'lancer' ? 0.38 : 0.35,
      coatHex: unitClass === 'lancer' ? 0x3d2226 : unitClass === 'sniper' ? 0x2c2b33 : 0x332b2f,
      coatShadeHex: 0x1d171a,
      pipingHex: 0xb03034,
      trouserHex: 0x222024,
      leatherHex: 0x2a211c,
      packCanvasHex: 0x4e4842,
      accentHex: 0xb82f34,
      hairStyle: 'imperial_helm',
      hasLeftPauldron: unitClass === 'lancer',
      coatLength: unitClass === 'lancer' ? 'long_greatcoat' : 'mid_coat',
    };
  }

  if (customSkin) {
    spec.coatHex = customSkin.coatHex;
    spec.coatShadeHex = new THREE.Color(customSkin.coatHex).multiplyScalar(0.66).getHex();
    spec.pipingHex = customSkin.lapelHex;
    spec.leatherHex = customSkin.leatherHex;
    spec.brassHex = customSkin.trimHex;
    spec.accentHex = customSkin.accentHex;
  }

  return spec;
}

/**
 * Builds an anatomical lofted uniform torso (pelvis -> cinched waist -> ribcage -> sculpted chest/bust
 * -> sloped trapezius & clavicles) with vertical tailored seam grooves and silky-smooth welded normals!
 */
function buildLoftedTorsoGeometry(spec: CharacterVisualSpec): THREE.BufferGeometry {
  const f = spec.isFemale;
  const cd = spec.chestDepth;
  const sw = spec.shoulderWidth;
  const ww = spec.waistWidth;
  const hw = spec.hipWidth;

  const coatMid = spec.coatHex;
  const coatDark = spec.coatShadeHex;
  const coatHi = new THREE.Color(coatMid).lerp(new THREE.Color(0xffffff), 0.1).getHex();

  const rings: LoftRing[] = [
    // Pelvis / hip tuck
    { pos: [0, 0.0, 0], rx: cd * 0.47, rz: hw * 0.49, hex: coatDark, ao: 0.24 },
    { pos: [0.004, 0.08, 0], rx: cd * 0.45, rz: hw * 0.47, hex: coatDark, ao: 0.16 },
    // Tailored cinched waist
    { pos: [0.006, 0.17, 0], rx: cd * 0.42, rz: ww * 0.50, hex: coatMid, ao: 0.14, foldAmp: 0.004, foldFreq: 8 },
    // Lower ribcage expansion
    { pos: [0.010, 0.28, 0], rx: cd * 0.47, rz: ww * 0.57, hex: coatMid, ao: 0.08, frontScale: f ? 1.04 : 1.02 },
    // Chest / pectoral / bust contour
    {
      pos: [f ? 0.018 : 0.014, 0.41, 0],
      rx: cd * (f ? 0.53 : 0.54),
      rz: sw * 0.47,
      hex: coatHi,
      ao: 0.04,
      frontScale: f ? 1.15 : 1.07,
      backScale: 0.96,
    },
    // Upper chest & broad shoulder shelf
    {
      pos: [0.010, 0.53, 0],
      rx: cd * 0.50,
      rz: sw * 0.51,
      hex: coatHi,
      ao: 0.02,
      frontScale: 1.04,
      backScale: 1.0,
    },
    // Shoulder yoke / deltoid blend
    { pos: [0.006, 0.60, 0], rx: cd * 0.42, rz: sw * 0.44, hex: coatMid, ao: 0.04 },
    // Sloped trapezius & clavicle transition into collar base
    { pos: [0.005, 0.648, 0], rx: 0.095, rz: 0.125, hex: coatDark, ao: 0.10 },
  ];

  return buildLoftedSurface(rings, 22, {
    capBottom: true,
    capTop: true,
    seamDarkenAngles: [0, Math.PI, Math.PI * 0.36, Math.PI * 1.64, Math.PI * 0.68, Math.PI * 1.32],
  });
}

/**
 * Builds seamless sculpted neck & clavicular hollow rising smoothly into the skull base.
 */
function buildSculptedNeckGeometry(spec: CharacterVisualSpec): THREE.BufferGeometry {
  const neckR = spec.isFemale ? 0.052 : spec.jawStyle === 'rugged_square' ? 0.068 : 0.060;
  const skinShadow = new THREE.Color(spec.skinHex).lerp(new THREE.Color(spec.blushHex), 0.25).multiplyScalar(0.86).getHex();
  const rings: LoftRing[] = [
    { pos: [0.005, 0.625, 0], rx: neckR * 1.32, rz: neckR * 1.45, hex: skinShadow, ao: 0.28 },
    { pos: [0.008, 0.665, 0], rx: neckR * 1.05, rz: neckR * 1.08, hex: spec.skinHex, ao: 0.16 },
    { pos: [0.010, 0.715, 0], rx: neckR * 0.96, rz: neckR * 0.97, hex: spec.skinHex, ao: 0.08 },
    { pos: [0.008, 0.768, 0], rx: neckR * 1.06, rz: neckR * 1.04, hex: skinShadow, ao: 0.24 },
  ];
  return buildLoftedSurface(rings, 16, { capBottom: true, capTop: true });
}

/**
 * Builds contoured anatomical legs & laced combat boots matching SOLDIER_LEG_METRICS exactly:
 * hipHeight = 1.06, thighLength = 0.48, shinLength = 0.46, ankleToSole = 0.12.
 * Uses smooth lofted breeches, contoured knee folds/pads, leather gaiters, and sculpted boots!
 */
function buildSculptedLeg(
  spec: CharacterVisualSpec,
  zOffset: number,
  mats: CharacterMaterialSet,
): {
  legPivot: THREE.Group;
  kneePivot: THREE.Group;
  anklePivot: THREE.Group;
} {
  const legPivot = new THREE.Group();
  legPivot.position.set(0, SOLDIER_LEG_METRICS.hipHeight, zOffset);

  const thighLen = SOLDIER_LEG_METRICS.thighLength; // 0.48
  const shinLen = SOLDIER_LEG_METRICS.shinLength; // 0.46
  const soleOff = SOLDIER_LEG_METRICS.ankleToSole; // 0.12
  const f = spec.isFemale;
  const heavy = spec.jawStyle === 'rugged_square';
  const side = zOffset >= 0 ? 1 : -1;

  const trMain = spec.trouserHex;
  const trDark = new THREE.Color(trMain).multiplyScalar(0.86).getHex();
  const trHi = new THREE.Color(trMain).lerp(new THREE.Color(0xffffff), 0.04).getHex();
  const bootMain = spec.leatherHex;
  const bootDark = new THREE.Color(bootMain).multiplyScalar(0.72).getHex();
  const gaiterHex = spec.isOfficer ? bootMain : new THREE.Color(spec.packCanvasHex).multiplyScalar(0.84).getHex();

  // 1) Anatomical lofted thigh (rounded hip tuck -> tailored breeches -> slender knee taper, zero coat clipping!)
  const thS = heavy ? 1.06 : f ? 0.88 : 0.96;
  const thighParts: THREE.BufferGeometry[] = [
    buildLoftedSurface(
      [
        { pos: [0, -thighLen, 0], rx: 0.064 * thS, rz: 0.060 * thS, hex: trDark, ao: 0.14 },
        { pos: [0.004, -thighLen * 0.70, 0], rx: 0.074 * thS, rz: 0.070 * thS, hex: trMain, ao: 0.08, foldAmp: 0.0025, foldFreq: 5 },
        { pos: [0.006, -thighLen * 0.40, 0], rx: 0.084 * thS, rz: 0.078 * thS, hex: trHi, ao: 0.04, frontScale: 1.04 },
        { pos: [0.003, -thighLen * 0.14, 0], rx: 0.088 * thS, rz: 0.082 * thS, hex: trMain, ao: 0.06 },
        { pos: [0, 0.022, 0], rx: 0.074 * thS, rz: 0.070 * thS, hex: trDark, ao: 0.18 },
      ],
      16,
      {
        capBottom: true,
        capTop: true,
        seamDarkenAngles: [side > 0 ? Math.PI * 0.5 : Math.PI * 1.5],
      },
    ),
    // Subtle officer trouser side-stripe piping hugging the outer thigh seam cleanly inside coat panels
    ...(spec.isOfficer
      ? [
          buildLoftedSurface(
            [
              { pos: [0, -thighLen + 0.04, side * 0.062 * thS], rx: 0.009, rz: 0.006, hex: spec.pipingHex },
              { pos: [0.004, -thighLen * 0.45, side * 0.078 * thS], rx: 0.010, rz: 0.006, hex: spec.pipingHex },
              { pos: [0.002, -0.05, side * 0.080 * thS], rx: 0.009, rz: 0.006, hex: spec.pipingHex },
            ],
            8,
          ),
        ]
      : []),
  ];

  // Sculpted thigh holster / strap on right thigh for scouts & snipers
  const thighMetalParts: THREE.BufferGeometry[] = [];
  if (side === -1 && (spec.id === 'alisa' || spec.id === 'elena' || spec.id === 'martha')) {
    thighParts.push(
      preparePart(new THREE.TorusGeometry(0.082 * thS, 0.010, 8, 16), bootMain, {
        pos: [0.004, -thighLen * 0.46, 0],
        rot: [Math.PI / 2, 0.05, 0],
      }),
    );
    thighMetalParts.push(
      preparePart(new THREE.TorusGeometry(0.012, 0.0036, 6, 10), spec.brassHex, {
        pos: [0.036, -thighLen * 0.46, -0.079 * thS],
      }),
    );
  }

  const thighMesh = new THREE.Mesh(mergeColorParts(thighParts), mats.clothMat);
  thighMesh.castShadow = true;
  legPivot.add(thighMesh);
  if (thighMetalParts.length > 0) {
    legPivot.add(new THREE.Mesh(mergeColorParts(thighMetalParts), mats.metalMat));
  }

  // 2) Knee Joint & Sculpted Calf / Leather Boot Shaft / Puttee Gaiter
  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -thighLen, 0);

  const shinParts: THREE.BufferGeometry[] = [
    // Seamless knee cap dome & anatomical calf muscle curve blending into tall boot/gaiter shaft!
    buildLoftedSurface(
      [
        { pos: [0, -shinLen, 0], rx: 0.056 * thS, rz: 0.054 * thS, hex: bootDark, ao: 0.16 },
        { pos: [-0.004, -shinLen * 0.72, 0], rx: 0.064 * thS, rz: 0.060 * thS, hex: bootMain, ao: 0.10 },
        { pos: [-0.008, -shinLen * 0.42, 0], rx: 0.078 * thS, rz: 0.072 * thS, hex: gaiterHex, ao: 0.06, backScale: 1.12 },
        { pos: [-0.002, -shinLen * 0.16, 0], rx: 0.074 * thS, rz: 0.070 * thS, hex: trMain, ao: 0.08, frontScale: 1.06 },
        { pos: [0.005, 0.015, 0], rx: 0.070 * thS, rz: 0.066 * thS, hex: trHi, ao: 0.06, frontScale: 1.08 },
        { pos: [0, 0.052, 0], rx: 0.060 * thS, rz: 0.058 * thS, hex: trDark, ao: 0.14 },
      ],
      16,
      { capBottom: true, capTop: true },
    ),
    // Flared leather boot cuff fold below knee
    buildLoftedSurface(
      [
        { pos: [-0.006, -shinLen * 0.36, 0], rx: 0.081 * thS, rz: 0.075 * thS, hex: bootDark, ao: 0.14 },
        { pos: [-0.004, -shinLen * 0.25, 0], rx: 0.085 * thS, rz: 0.079 * thS, hex: bootMain, ao: 0.04 },
      ],
      16,
      { capTop: true },
    ),
  ];

  // Roland's reinforced tactical knee guard plate
  const shinMetalParts: THREE.BufferGeometry[] = [];
  if (heavy) {
    shinMetalParts.push(
      preparePart(new THREE.SphereGeometry(0.068, 14, 10, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.25, Math.PI * 0.5), spec.steelHex, {
        pos: [0.028, -0.012, 0],
        scale: [0.82, 1.15, 0.96],
      }),
    );
  }
  // Boot cuff side brass buckle
  shinMetalParts.push(
    preparePart(new THREE.TorusGeometry(0.012, 0.0038, 6, 10), spec.brassHex, {
      pos: [0.01, -shinLen * 0.30, side * 0.083 * thS],
    }),
  );

  const shinMesh = new THREE.Mesh(mergeColorParts(shinParts), mats.clothMat);
  shinMesh.castShadow = true;
  kneePivot.add(shinMesh);
  if (shinMetalParts.length > 0) {
    kneePivot.add(new THREE.Mesh(mergeColorParts(shinMetalParts), mats.metalMat));
  }

  // 3) Ankle & Contoured Laced Combat Boot (grounded flush at y = -soleOff = -0.12)
  const anklePivot = new THREE.Group();
  anklePivot.position.set(0, -shinLen, 0);
  const bootClothParts: THREE.BufferGeometry[] = [];
  const bootMetalParts: THREE.BufferGeometry[] = [];
  buildSculptedBootParts(soleOff, f, bootMain, spec.brassHex, bootClothParts, bootMetalParts);

  const bootMesh = new THREE.Mesh(mergeColorParts(bootClothParts), mats.clothMat);
  bootMesh.castShadow = true;
  anklePivot.add(bootMesh);
  if (bootMetalParts.length > 0) {
    anklePivot.add(new THREE.Mesh(mergeColorParts(bootMetalParts), mats.metalMat));
  }

  kneePivot.add(anklePivot);
  legPivot.add(kneePivot);
  return { legPivot, kneePivot, anklePivot };
}

/**
 * Builds sculpted anatomical arms in a natural weapon-ready stance:
 * shoulders tucked cleanly into torso yoke, upper arms hanging downward & forward,
 * elbows bent smoothly so BOTH multi-finger gloved hands grip the rifle/lance naturally!
 */
function buildSculptedArm(
  spec: CharacterVisualSpec,
  side: -1 | 1,
  mats: CharacterMaterialSet,
  isLance = false,
): {
  armPivot: THREE.Group;
  elbowPivot: THREE.Group;
} {
  const armPivot = new THREE.Group();
  const shoulderZ = side * (spec.shoulderWidth * 0.455);
  const shoulderY = 0.572;
  armPivot.position.set(0.01, shoulderY, shoulderZ);

  const f = spec.isFemale;
  const heavy = spec.jawStyle === 'rugged_square';
  const armS = heavy ? 1.12 : f ? 0.84 : 0.98;

  const coatMain = spec.coatHex;
  const coatDark = spec.coatShadeHex;
  const coatHi = new THREE.Color(coatMain).lerp(new THREE.Color(0xffffff), 0.1).getHex();

  // Natural anatomical hanging & weapon-gripping bone vectors in armPivot / elbowPivot space:
  // Right arm (side = -1): hangs down-forward to elbow, forearm extends forward-inward onto rifle grip / lance shaft
  // Left arm  (side = +1): angles down-forward & inward to elbow, forearm reaches across onto rifle handguard
  const weaponZ = isLance ? -0.16 : -0.12;
  const elbowPos: [number, number, number] =
    side === -1
      ? [0.062, -0.228, -0.016]
      : [0.138, -0.205, -0.088];

  const targetWristWorldX = side === -1 ? 0.275 : isLance ? 0.40 : 0.41;
  const targetWristWorldY = side === -1 ? 0.352 : 0.355;
  const targetWristWorldZ = side === -1 ? weaponZ - 0.008 : weaponZ + 0.025;

  const wristPos: [number, number, number] = [
    targetWristWorldX - (0.01 + elbowPos[0]),
    targetWristWorldY - (shoulderY + elbowPos[1]),
    targetWristWorldZ - (shoulderZ + elbowPos[2]),
  ];

  // 1) Smooth lofted deltoid-to-bicep sleeve along shoulder -> elbow bone
  const upperSleeve = buildLoftedLimbSegment(
    [-0.004, 0.016, -side * 0.012],
    elbowPos,
    [
      { t: 0.0, rx: 0.066 * armS, rz: 0.070 * armS, hex: coatDark, ao: 0.14 },
      { t: 0.16, rx: 0.072 * armS, rz: 0.074 * armS, hex: coatHi, ao: 0.04 },
      { t: 0.52, rx: 0.062 * armS, rz: 0.062 * armS, hex: coatMain, ao: 0.06, foldAmp: 0.003 },
      { t: 0.86, rx: 0.056 * armS, rz: 0.056 * armS, hex: coatDark, ao: 0.10, foldAmp: 0.004 },
      { t: 1.04, rx: 0.052 * armS, rz: 0.052 * armS, hex: coatMain, ao: 0.08 },
    ],
    14,
  );

  const upperParts: THREE.BufferGeometry[] = [upperSleeve];
  const upperMetalParts: THREE.BufferGeometry[] = [];

  // Roland's articulated steel upper-arm plate below left pauldron (aligned cleanly to hanging upper arm)
  if (spec.hasLeftPauldron && side === 1) {
    upperMetalParts.push(
      buildLoftedLimbSegment(
        [elbowPos[0] * 0.25, elbowPos[1] * 0.25, elbowPos[2] * 0.25 + 0.012],
        [elbowPos[0] * 0.72, elbowPos[1] * 0.72, elbowPos[2] * 0.72 + 0.012],
        [
          { t: 0.0, rx: 0.078 * armS, rz: 0.076 * armS, hex: spec.steelHex, ao: 0.06 },
          { t: 0.5, rx: 0.076 * armS, rz: 0.074 * armS, hex: spec.steelHex, ao: 0.04 },
          { t: 1.0, rx: 0.070 * armS, rz: 0.068 * armS, hex: spec.steelHex, ao: 0.12 },
        ],
        12,
      ),
    );
  }

  const upperMesh = new THREE.Mesh(mergeColorParts(upperParts), mats.clothMat);
  upperMesh.castShadow = true;
  armPivot.add(upperMesh);
  if (upperMetalParts.length > 0) {
    const uMetal = new THREE.Mesh(mergeColorParts(upperMetalParts), mats.metalMat);
    uMetal.castShadow = true;
    armPivot.add(uMetal);
  }

  // 2) Elbow Pivot, Tapered Forearm Sleeve, Tailored Piped Cuff & Multi-Finger Gloved Hand!
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(elbowPos[0], elbowPos[1], elbowPos[2]);

  const foreClothParts: THREE.BufferGeometry[] = [
    // Seamless spherical sleeve joint cap right at elbow hinge (eliminates sleeve bend seam!)
    preparePart(new THREE.SphereGeometry(0.053 * armS, 12, 10), coatMain, {
      pos: [0, 0, 0],
      shadeBottomHex: coatDark,
      aoBottom: 0.14,
    }),
  ];
  const foreMetalParts: THREE.BufferGeometry[] = [];

  const foreSleeve = buildLoftedLimbSegment(
    [-wristPos[0] * 0.06, -wristPos[1] * 0.06, -wristPos[2] * 0.06],
    wristPos,
    [
      { t: 0.0, rx: 0.052 * armS, rz: 0.052 * armS, hex: coatDark, ao: 0.14 },
      { t: 0.14, rx: 0.056 * armS, rz: 0.055 * armS, hex: coatHi, ao: 0.06 },
      { t: 0.58, rx: 0.048 * armS, rz: 0.047 * armS, hex: coatMain, ao: 0.08, foldAmp: 0.0025 },
      { t: 0.88, rx: 0.044 * armS, rz: 0.045 * armS, hex: coatDark, ao: 0.10 },
      { t: 1.0, rx: 0.043 * armS, rz: 0.044 * armS, hex: coatMain, ao: 0.08 },
    ],
    14,
  );
  foreClothParts.push(foreSleeve);

  // Tailored sleeve cuff piping ring aligned along forearm axis
  const foreDirVec = new THREE.Vector3(wristPos[0], wristPos[1], wristPos[2]).normalize();
  const cuffPipeGeo = buildLoftedLimbSegment(
    [wristPos[0] - foreDirVec.x * 0.036, wristPos[1] - foreDirVec.y * 0.036, wristPos[2] - foreDirVec.z * 0.036],
    [wristPos[0] - foreDirVec.x * 0.020, wristPos[1] - foreDirVec.y * 0.020, wristPos[2] - foreDirVec.z * 0.020],
    [
      { t: 0.0, rx: 0.049 * armS, rz: 0.049 * armS, hex: spec.pipingHex },
      { t: 1.0, rx: 0.048 * armS, rz: 0.048 * armS, hex: spec.pipingHex },
    ],
    14,
  );
  foreClothParts.push(cuffPipeGeo);

  // Roland's forged steel elbow guard on left arm
  if (spec.hasLeftPauldron && side === 1) {
    foreMetalParts.push(
      preparePart(new THREE.SphereGeometry(0.062 * armS, 12, 10), spec.steelHex, {
        pos: [-0.012, -0.010, 0.016],
        scale: [1.05, 0.92, 0.95],
      }),
    );
  }

  // Detailed multi-finger gloved hand + opposable thumb + wrist cuff oriented right onto weapon!
  buildSculptedHandParts(
    wristPos,
    [foreDirVec.x, foreDirVec.y, foreDirVec.z],
    side,
    armS,
    spec.leatherHex,
    coatDark,
    spec.brassHex,
    foreClothParts,
    foreMetalParts,
  );

  const foreMesh = new THREE.Mesh(mergeColorParts(foreClothParts), mats.clothMat);
  foreMesh.castShadow = true;
  elbowPivot.add(foreMesh);
  if (foreMetalParts.length > 0) {
    const fMetal = new THREE.Mesh(mergeColorParts(foreMetalParts), mats.metalMat);
    fMetal.castShadow = true;
    elbowPivot.add(fMetal);
  }

  armPivot.add(elbowPivot);
  return { armPivot, elbowPivot };
}

/**
 * Builds contoured multi-part sculpted backpacks (ZERO rectangular boxes!).
 */
function buildContouredBackpackParts(
  spec: CharacterVisualSpec,
  clothParts: THREE.BufferGeometry[],
  metalParts: THREE.BufferGeometry[],
): void {
  if (spec.packStyle === 'greatcoat_none') return;

  const packX = -(spec.chestDepth * 0.5 + 0.052);
  const packY = 0.42;
  const packMain = spec.packCanvasHex;
  const packDark = new THREE.Color(packMain).multiplyScalar(0.76).getHex();
  const packLight = new THREE.Color(packMain).lerp(new THREE.Color(0xffffff), 0.1).getHex();
  const strapHex = spec.leatherHex;

  if (spec.packStyle === 'officer_satchel' || spec.packStyle === 'sniper_slim') {
    // Viktor & Elena: sleek compact rolled rain cape / leather ammo roll at small of back (cleanly tucked under capelet!)
    const roll = buildLoftedSurface(
      [
        { pos: [0, -0.14, 0], rx: 0.042, rz: 0.042, hex: packDark, ao: 0.16 },
        { pos: [0, -0.065, 0], rx: 0.048, rz: 0.046, hex: packMain, ao: 0.06, foldAmp: 0.003, foldFreq: 7 },
        { pos: [0, 0.065, 0], rx: 0.048, rz: 0.046, hex: packLight, ao: 0.04, foldAmp: 0.003, foldFreq: 7 },
        { pos: [0, 0.14, 0], rx: 0.042, rz: 0.042, hex: packDark, ao: 0.16 },
      ],
      14,
      { capBottom: true, capTop: true },
    );
    roll.rotateX(Math.PI / 2);
    roll.translate(packX + 0.022, 0.215, 0);
    clothParts.push(roll);

    for (const sz of [-0.082, 0.082]) {
      clothParts.push(
        preparePart(new THREE.TorusGeometry(0.049, 0.008, 8, 16), strapHex, {
          pos: [packX + 0.022, 0.215, sz],
          rot: [0, Math.PI / 2, 0],
        }),
      );
      metalParts.push(
        preparePart(new THREE.TorusGeometry(0.010, 0.0032, 6, 10), spec.brassHex, {
          pos: [packX - 0.028, 0.215, sz],
          rot: [0, Math.PI / 2, 0],
        }),
      );
    }
    return;
  }

  // Contoured rounded canvas rucksack body built via smooth loft (ZERO blocky cubes!)
  const wScale =
    spec.packStyle === 'lancer_blast'
      ? 1.15
      : spec.packStyle === 'engineer_ruck'
        ? 1.1
        : 0.94;
  const hScale = spec.packStyle === 'scout_light' ? 0.85 : 1.0;

  clothParts.push(
    buildLoftedSurface(
      [
        { pos: [packX - 0.01, packY - 0.15 * hScale, 0], rx: 0.052, rz: 0.105 * wScale, hex: packDark, ao: 0.24 },
        { pos: [packX - 0.018, packY - 0.06 * hScale, 0], rx: 0.072, rz: 0.135 * wScale, hex: packMain, ao: 0.10, foldAmp: 0.004, foldFreq: 6 },
        { pos: [packX - 0.015, packY + 0.06 * hScale, 0], rx: 0.070, rz: 0.130 * wScale, hex: packLight, ao: 0.05, foldAmp: 0.003, foldFreq: 6 },
        { pos: [packX - 0.004, packY + 0.145 * hScale, 0], rx: 0.054, rz: 0.110 * wScale, hex: packMain, ao: 0.08 },
      ],
      16,
      { capBottom: true, capTop: true },
    ),
  );

  // Curved top flap lid overhanging upper pack + dual leather buckle straps
  clothParts.push(
    buildLoftedSurface(
      [
        { pos: [packX - 0.048, packY + 0.04 * hScale, 0], rx: 0.032, rz: 0.125 * wScale, hex: packDark, ao: 0.12 },
        { pos: [packX - 0.032, packY + 0.12 * hScale, 0], rx: 0.048, rz: 0.128 * wScale, hex: packLight, ao: 0.04 },
        { pos: [packX - 0.002, packY + 0.158 * hScale, 0], rx: 0.044, rz: 0.106 * wScale, hex: packMain, ao: 0.06 },
      ],
      14,
      { capBottom: true, capTop: true },
    ),
  );

  for (const sz of [-0.058 * wScale, 0.058 * wScale]) {
    clothParts.push(
      buildLoftedSurface(
        [
          { pos: [packX - 0.086, packY - 0.09 * hScale, sz], rx: 0.009, rz: 0.014, hex: strapHex, ao: 0.12 },
          { pos: [packX - 0.082, packY + 0.08 * hScale, sz], rx: 0.009, rz: 0.014, hex: strapHex, ao: 0.06 },
        ],
        8,
        { capBottom: true, capTop: true },
      ),
    );
    metalParts.push(
      preparePart(new THREE.TorusGeometry(0.013, 0.0038, 6, 10), spec.brassHex, {
        pos: [packX - 0.09, packY - 0.01, sz],
        rot: [0, Math.PI / 2, 0],
      }),
    );
  }

  // Rolled sleeping bedroll perched atop the field pack
  const bedroll = buildLoftedSurface(
    [
      { pos: [0, -0.155 * wScale, 0], rx: 0.038, rz: 0.038, hex: packDark, ao: 0.16 },
      { pos: [0, -0.06 * wScale, 0], rx: 0.044, rz: 0.044, hex: spec.pipingHex, ao: 0.06, foldAmp: 0.0025, foldFreq: 8 },
      { pos: [0, 0.06 * wScale, 0], rx: 0.044, rz: 0.044, hex: spec.pipingHex, ao: 0.05, foldAmp: 0.0025, foldFreq: 8 },
      { pos: [0, 0.155 * wScale, 0], rx: 0.038, rz: 0.038, hex: packDark, ao: 0.16 },
    ],
    14,
    { capBottom: true, capTop: true },
  );
  bedroll.rotateX(Math.PI / 2);
  bedroll.translate(packX - 0.012, packY + 0.185 * hScale, 0);
  clothParts.push(bedroll);

  // Class-specific silhouette accent on back pack
  if (spec.packStyle === 'lancer_blast') {
    // Roland: twin brass-capped reserve Aetherite warhead canisters mounted upright on pack sides
    for (const sz of [-0.145, 0.145]) {
      metalParts.push(
        preparePart(new THREE.CylinderGeometry(0.034, 0.036, 0.24, 12), spec.steelHex, {
          pos: [packX - 0.025, packY, sz],
        }),
        preparePart(new THREE.ConeGeometry(0.034, 0.065, 12), spec.brassHex, {
          pos: [packX - 0.025, packY + 0.15, sz],
        }),
      );
    }
  } else if (spec.packStyle === 'engineer_ruck') {
    // Martha: field wrench & cylindrical brass oil flask strapped to pack
    metalParts.push(
      preparePart(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 10), spec.steelHex, {
        pos: [packX - 0.095, packY + 0.02, 0.05],
        rot: [0.42, 0, 0],
      }),
      preparePart(new THREE.TorusGeometry(0.024, 0.007, 6, 12, Math.PI * 1.4), spec.steelHex, {
        pos: [packX - 0.095, packY + 0.15, 0.11],
        rot: [0, Math.PI / 2, 0.4],
      }),
      preparePart(new THREE.CylinderGeometry(0.03, 0.032, 0.11, 12), spec.brassHex, {
        pos: [packX - 0.03, packY - 0.08, -0.15],
      }),
    );
  }
}

/**
 * Builds the full stylized anime head, curved high-res watercolor eyes, upper/lower eyelids,
 * sculpted lashes, expressive eyebrows, sculpted Cupid's-bow lips, anatomical ears,
 * and portrait-faithful multi-layered smooth hairstyles with dynamic hairSwingGroups!
 */
function buildHeadAndHair(
  spec: CharacterVisualSpec,
  mats: CharacterMaterialSet,
): {
  headGroup: THREE.Group;
  eyeLeft: THREE.Object3D;
  eyeRight: THREE.Object3D;
  eyelidLeft: THREE.Object3D;
  eyelidRight: THREE.Object3D;
  lowerLidLeft: THREE.Object3D;
  lowerLidRight: THREE.Object3D;
  browLeft: THREE.Object3D;
  browRight: THREE.Object3D;
  mouthMesh: THREE.Object3D;
  hairSwingGroups: THREE.Object3D[];
} {
  const headGroup = new THREE.Group();
  headGroup.position.set(0.008, 0.725, 0);
  const headCenterY = 0.142;

  // 1) Silky-smooth sculpted anime head + anatomical sculpted ears
  const headSkinParts: THREE.BufferGeometry[] = [];
  const headGeo = buildSculptedHeadGeometry(spec.isFemale, spec.jawStyle, spec.skinHex, spec.blushHex, {
    hasCheekScar: spec.hasCheekScar,
    hasStubble: spec.hasStubble,
    lipHex: spec.lipHex,
  });
  headGeo.translate(0, headCenterY, 0);
  headSkinParts.push(headGeo);

  const earZ = spec.isFemale ? 0.123 : spec.jawStyle === 'rugged_square' ? 0.133 : 0.128;
  for (const side of [-1, 1] as const) {
    const earGeo = buildSculptedEarGeometry(side, spec.skinHex, spec.blushHex);
    earGeo.rotateY(side * -0.18);
    earGeo.translate(-0.006, headCenterY - 0.004, side * earZ);
    headSkinParts.push(earGeo);
  }

  const headSkinMesh = new THREE.Mesh(mergeColorParts(headSkinParts), mats.skinMat);
  headSkinMesh.castShadow = true;
  headGroup.add(headSkinMesh);

  // 2) Full Stylized Anime Eyes, Arched Lashes, Curved Upper/Lower Eyelids & Expressive Brows!
  const eyeTex = getAnimeEyeTexture(spec.eyeHex, spec.isFemale);
  const eyeMat = new THREE.MeshStandardMaterial({
    color: eyeTex ? 0xffffff : spec.eyeHex,
    map: eyeTex ?? undefined,
    roughness: 0.16,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const eyeW = spec.isFemale ? 0.053 : 0.046;
  const eyeH = spec.isFemale ? 0.043 : 0.034;
  // Exact front-of-orbital-socket X seated proudly flush on buildSculptedHeadGeometry
  const eyeBaseX = spec.isFemale ? 0.130 : spec.jawStyle === 'rugged_square' ? 0.141 : 0.136;
  const eyeBaseY = headCenterY + 0.012;
  const eyeBaseZ = spec.isFemale ? 0.048 : spec.jawStyle === 'rugged_square' ? 0.052 : 0.050;
  const lashHex = 0x181216;
  const lowerLashHex = 0x453438;
  const eyeCurvR = 0.088;

  const makeEyeRig = (side: -1 | 1) => {
    // Anchor group sits on face contour and tilts smoothly outward along the cheek curvature
    const socketGroup = new THREE.Group();
    socketGroup.position.set(eyeBaseX, eyeBaseY, side * eyeBaseZ);
    socketGroup.rotation.y = side * -0.26;
    socketGroup.rotation.z = side * 0.015;
    headGroup.add(socketGroup);

    // Animated eyeball pivot (rotates smoothly for eye saccades without clipping!)
    const eyePivot = new THREE.Group();
    const eyePatchGeo = buildCurvedEyePatchGeometry(eyeW, eyeH, eyeCurvR);
    const eyeMesh = new THREE.Mesh(eyePatchGeo, eyeMat);
    eyePivot.add(eyeMesh);
    socketGroup.add(eyePivot);

    // Curved sculpted arched upper eyelash (with subtle outer wing for female heroes) + delicate lower lash
    const lashPts: [number, number, number][] = [];
    const wing = spec.isFemale ? 0.0065 : 0.0022;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const nz = (t - 0.5) * 2;
      const isOuter = side > 0 ? nz > 0 : nz < 0;
      const z = nz * eyeW * (isOuter ? 0.56 : 0.50);
      const arch = Math.sqrt(Math.max(0.08, 1 - nz * nz * 0.78));
      const y = eyeH * 0.48 * arch + (isOuter ? Math.abs(nz) * wing : -0.0018);
      const x = Math.sqrt(Math.max(0.0001, eyeCurvR * eyeCurvR - z * z - y * y)) - eyeCurvR + 0.0038;
      lashPts.push([x, y, z]);
    }
    const upperLashGeo = buildCurvedFaceRibbonGeometry(
      lashPts,
      (t) => (spec.isFemale ? 0.0044 : 0.0034) * (0.45 + Math.sin(t * Math.PI) * 0.78),
      (t) => 0.0035 * (0.55 + Math.sin(t * Math.PI) * 0.5),
      lashHex,
      0x2c2226,
    );

    const lowerLashPts: [number, number, number][] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const nz = (t - 0.5) * 2;
      const z = nz * eyeW * 0.42;
      const arch = Math.sqrt(Math.max(0.15, 1 - nz * nz * 0.72));
      const y = -eyeH * 0.46 * arch;
      const x = Math.sqrt(Math.max(0.0001, eyeCurvR * eyeCurvR - z * z - y * y)) - eyeCurvR + 0.0026;
      lowerLashPts.push([x, y, z]);
    }
    const lowerLashGeo = buildCurvedFaceRibbonGeometry(
      lowerLashPts,
      (t) => 0.0015 * Math.sin(t * Math.PI),
      () => 0.0020,
      lowerLashHex,
    );

    // Subtle upper-eyelid crease fold above the eye (classic anime double-eyelid line)
    const creasePts: [number, number, number][] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const nz = (t - 0.5) * 2;
      const z = nz * eyeW * 0.46;
      const arch = Math.sqrt(Math.max(0.12, 1 - nz * nz * 0.72));
      const y = eyeH * 0.64 * arch + 0.004;
      const x = Math.sqrt(Math.max(0.0001, eyeCurvR * eyeCurvR - z * z - y * y)) - eyeCurvR + 0.0028;
      creasePts.push([x, y, z]);
    }
    const creaseHex = new THREE.Color(spec.skinHex).multiplyScalar(0.74).getHex();
    const creaseGeo = buildCurvedFaceRibbonGeometry(
      creasePts,
      (t) => 0.0012 * Math.sin(t * Math.PI),
      () => 0.0018,
      creaseHex,
    );

    socketGroup.add(new THREE.Mesh(mergeColorParts([upperLashGeo, lowerLashGeo, creaseGeo]), mats.skinMat));

    // Curved Upper Eyelid Shell (pivoted at upper lid crease — scales downward cleanly over the iris during blinks!)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, eyeH * 0.50, 0);
    const upperLidMesh = new THREE.Mesh(
      buildCurvedEyelidShellGeometry(eyeW * 1.04, eyeH * 1.06, spec.skinHex, lashHex, true),
      mats.skinMat,
    );
    lidPivot.add(upperLidMesh);
    lidPivot.scale.y = 0.06; // Open at rest
    socketGroup.add(lidPivot);

    // Curved Lower Eyelid Shell (subtle upward squint on HitReaction / Victory smile!)
    const lowerLidPivot = new THREE.Group();
    lowerLidPivot.position.set(0, -eyeH * 0.50, 0);
    const lowerLidMesh = new THREE.Mesh(
      buildCurvedEyelidShellGeometry(eyeW * 1.0, eyeH * 0.52, spec.skinHex, lowerLashHex, false),
      mats.skinMat,
    );
    lowerLidPivot.add(lowerLidMesh);
    lowerLidPivot.scale.y = 0.04;
    socketGroup.add(lowerLidPivot);

    // Expressive Sculpted Arched Eyebrow seated cleanly on brow ridge
    const browPivot = new THREE.Group();
    browPivot.position.set(0.006, eyeH * 0.86 + (spec.isFemale ? 0.006 : 0.003), 0);
    const browPts: [number, number, number][] = [];
    const browThick = spec.jawStyle === 'rugged_square' ? 0.0054 : spec.isFemale ? 0.0028 : 0.0040;
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      const nz = (t - 0.5) * 2;
      const z = nz * eyeW * 0.58;
      const peakDir = side > 0 ? 0.25 : -0.25;
      const arch = Math.exp(-Math.pow((nz - peakDir) / 0.85, 2)) * (spec.isFemale ? 0.0065 : 0.0045);
      const y = arch - Math.abs(nz) * 0.003;
      const x = Math.sqrt(Math.max(0.0001, 0.088 * 0.088 - z * z)) - 0.088 + 0.0055;
      browPts.push([x, y, z]);
    }
    const browGeo = buildCurvedFaceRibbonGeometry(
      browPts,
      (t) => browThick * (0.28 + Math.sin(t * Math.PI) * 0.85),
      () => 0.0036,
      spec.browHex,
      spec.hairShadowHex,
    );
    browPivot.add(new THREE.Mesh(browGeo, mats.hairMat));
    socketGroup.add(browPivot);

    return { eyePivot, lidPivot, lowerLidPivot, browPivot };
  };

  const leftEye = makeEyeRig(1);
  const rightEye = makeEyeRig(-1);

  // 3) Sculpted Cupid's-Bow Anime Mouth seated cleanly ON the lip pillow (never inside skull!)
  const mouthGroup = new THREE.Group();
  const mouthX = spec.isFemale ? 0.146 : spec.jawStyle === 'rugged_square' ? 0.159 : 0.153;
  mouthGroup.position.set(mouthX, headCenterY - 0.056, 0);

  const mouthW = spec.isFemale ? 0.035 : 0.041;
  const lipLinePts: [number, number, number][] = [];
  const lowerLipPts: [number, number, number][] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const nz = (t - 0.5) * 2;
    const z = nz * mouthW * 0.5;
    const curveBack = -nz * nz * 0.0065;
    const cupid = Math.cos(nz * Math.PI * 1.5) * 0.0009 + nz * nz * 0.0020;
    lipLinePts.push([curveBack + 0.0028, 0.0018 + cupid, z]);
    lowerLipPts.push([curveBack + 0.0024, -0.0028 + nz * nz * 0.0014, z]);
  }
  const mouthParts: THREE.BufferGeometry[] = [
    buildCurvedFaceRibbonGeometry(
      lipLinePts,
      (t) => (spec.isFemale ? 0.0024 : 0.0021) * (0.35 + Math.sin(t * Math.PI) * 0.78),
      () => 0.0032,
      new THREE.Color(spec.lipHex).multiplyScalar(0.68).getHex(),
      spec.lipHex,
    ),
    buildCurvedFaceRibbonGeometry(
      lowerLipPts,
      (t) => (spec.isFemale ? 0.0028 : 0.0020) * (0.3 + Math.sin(t * Math.PI) * 0.85),
      () => 0.0030,
      spec.lipHex,
      spec.blushHex,
    ),
  ];
  const mouthMesh = new THREE.Mesh(mergeColorParts(mouthParts), mats.skinMat);
  mouthGroup.add(mouthMesh);
  headGroup.add(mouthGroup);

  // 4) Portrait-Faithful Multi-Layered Hair & Headgear + Dynamic Spring-Animated Hair Locks!
  const hairStaticParts: THREE.BufferGeometry[] = [];
  const headMetalParts: THREE.BufferGeometry[] = [];
  const headClothParts: THREE.BufferGeometry[] = [];
  const hairSwingGroups: THREE.Object3D[] = [];

  const addStrand = (
    target: THREE.BufferGeometry[],
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    w: number,
    th: number,
    segs = 9,
    twist = 0,
  ) => {
    target.push(
      createSmoothHairStrandGeometry(
        p0,
        p1,
        p2,
        w,
        th,
        spec.hairHex,
        spec.hairShadowHex,
        spec.hairHighlightHex,
        segs,
        twist,
      ),
    );
  };

  // Sculpted smooth inner hair cranium cap — lifted CLEANLY above the forehead hairline so brows & eyes are 100% open!
  if (spec.hairStyle !== 'imperial_helm') {
    const capGeo = new THREE.SphereGeometry(0.150, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.60);
    const capPos = capGeo.getAttribute('position');
    for (let i = 0; i < capPos.count; i++) {
      let x = capPos.getX(i) * (spec.isFemale ? 0.98 : 1.02);
      let y = capPos.getY(i) * (spec.isFemale ? 1.10 : 1.13);
      let z = capPos.getZ(i) * (spec.isFemale ? 0.91 : 0.94);

      // Lift front forehead hairline cleanly ABOVE the eyebrows (y >= 0.074 at center forehead, sloping gently toward temples)
      if (x > -0.015) {
        const frontFactor = Math.min(1, (x + 0.015) / 0.11);
        const minForeheadY = 0.074 - Math.abs(z) * 0.24;
        if (y < minForeheadY) {
          y = THREE.MathUtils.lerp(y, minForeheadY, frontFactor);
          // Pull front hairline edge subtly into skull so it blends organically beneath the sculpted bangs
          x *= 1 - frontFactor * 0.055;
        }
      }
      // Deepen back occiput & nape smoothly
      if (x < -0.02) {
        x -= 0.016;
        if (y < 0.03) y -= 0.032;
      }
      capPos.setXYZ(i, x, y, z);
    }
    capGeo.computeVertexNormals();
    hairStaticParts.push(
      preparePart(capGeo, spec.hairHex, {
        pos: [-0.005, headCenterY + 0.014, 0],
        shadeBottomHex: spec.hairShadowHex,
        aoBottom: 0.24,
      }),
    );
  }

  if (spec.hairStyle === 'viktor_layered') {
    // Viktor Arden: layered medium chestnut hair with clean parted bangs framing both steel-blue eyes!
    addStrand(hairStaticParts, [0.02, headCenterY + 0.160, 0.028], [0.140, headCenterY + 0.116, 0.090], [0.106, headCenterY - 0.035, 0.124], 0.064, 0.028, 9, 0.15);
    addStrand(hairStaticParts, [0.025, headCenterY + 0.158, 0.012], [0.144, headCenterY + 0.114, -0.068], [0.108, headCenterY - 0.028, -0.120], 0.068, 0.028, 9, -0.15);
    // Delicate parted central wisps hovering above brows without blocking eyes
    addStrand(hairStaticParts, [0.04, headCenterY + 0.154, 0.018], [0.146, headCenterY + 0.110, 0.038], [0.144, headCenterY + 0.042, 0.062], 0.032, 0.018, 8);
    addStrand(hairStaticParts, [0.04, headCenterY + 0.154, -0.008], [0.148, headCenterY + 0.112, -0.012], [0.145, headCenterY + 0.044, -0.026], 0.032, 0.018, 8);
    addStrand(hairStaticParts, [0.035, headCenterY + 0.148, -0.038], [0.136, headCenterY + 0.095, -0.092], [0.104, headCenterY - 0.048, -0.124], 0.044, 0.022, 8);

    // Layered crown locks sweeping gracefully toward the occiput
    for (let i = -4; i <= 4; i++) {
      const z = i * 0.031;
      const lift = 1 - Math.abs(i) * 0.085;
      addStrand(
        hairStaticParts,
        [0.025, headCenterY + 0.162 * lift, z * 0.65],
        [-0.125, headCenterY + 0.130 * lift, z * 1.06],
        [-0.175, headCenterY - 0.045, z * 1.04],
        0.068,
        0.034,
        9,
      );
    }

    // Dynamic multi-strand nape layer (`hairSwingGroups`)
    const napePivot = new THREE.Group();
    napePivot.position.set(-0.105, headCenterY - 0.008, 0);
    const napeParts: THREE.BufferGeometry[] = [];
    for (let i = -4; i <= 4; i++) {
      const z = i * 0.030;
      const len = i % 2 === 0 ? -0.185 : -0.155;
      addStrand(
        napeParts,
        [0.012, 0.055, z * 0.85],
        [-0.055, -0.048, z * 1.05],
        [-0.072, len, z * 1.12],
        0.058,
        0.030,
        8,
      );
    }
    const napeMesh = new THREE.Mesh(mergeColorParts(napeParts), mats.hairMat);
    napeMesh.castShadow = true;
    napePivot.add(napeMesh);
    headGroup.add(napePivot);
    hairSwingGroups.push(napePivot);

    // Dynamic side temple locks framing Viktor's jawline
    for (const side of [-1, 1] as const) {
      const sidePivot = new THREE.Group();
      sidePivot.position.set(0.050, headCenterY + 0.064, side * 0.120);
      const sParts: THREE.BufferGeometry[] = [];
      addStrand(sParts, [0, 0.025, 0], [0.028, -0.058, side * 0.016], [0.012, -0.145, side * 0.008], 0.040, 0.020, 7);
      sidePivot.add(new THREE.Mesh(mergeColorParts(sParts), mats.hairMat));
      headGroup.add(sidePivot);
      hairSwingGroups.push(sidePivot);
    }
  } else if (spec.hairStyle === 'alisa_ponytail') {
    // Alisa Moreau: airy feathered auburn-copper bangs arching cleanly ABOVE her amber-gold eyes!
    for (let i = -3; i <= 3; i++) {
      const z = i * 0.026;
      const eyeGap = Math.abs(i) === 1 ? 0.018 : 0.008;
      addStrand(
        hairStaticParts,
        [0.03, headCenterY + 0.152, z * 0.52],
        [0.140, headCenterY + 0.106, z * 0.90],
        [0.136, headCenterY + 0.044 + eyeGap, z * 1.12 + 0.008],
        0.036,
        0.018,
        9,
      );
    }
    // Swept crown strands gathering tightly upward into the high ponytail knot
    for (let i = -3; i <= 3; i++) {
      addStrand(
        hairStaticParts,
        [0.01, headCenterY + 0.13, i * 0.036],
        [-0.105, headCenterY + 0.125, i * 0.024],
        [-0.158, headCenterY + 0.092, i * 0.010],
        0.056,
        0.028,
        7,
      );
    }
    // Soft dynamic cheek-framing auburn side locks
    for (const side of [-1, 1] as const) {
      const cheekPivot = new THREE.Group();
      cheekPivot.position.set(0.048, headCenterY + 0.068, side * 0.112);
      const cParts: THREE.BufferGeometry[] = [];
      addStrand(cParts, [0, 0.02, 0], [0.042, -0.068, side * 0.016], [0.024, -0.175, side * 0.004], 0.040, 0.020, 7, side * 0.25);
      cheekPivot.add(new THREE.Mesh(mergeColorParts(cParts), mats.hairMat));
      headGroup.add(cheekPivot);
      hairSwingGroups.push(cheekPivot);
    }

    // Dynamic High Fluffy Ponytail + Sculpted Cream Fabric Bow & Ribbon Tails!
    const ponyPivot = new THREE.Group();
    ponyPivot.position.set(-0.155, headCenterY + 0.092, 0);
    const ponyHairParts: THREE.BufferGeometry[] = [];
    const ponyRibbonParts: THREE.BufferGeometry[] = [];

    // Sculpted cream ribbon band & double bow loops
    ponyRibbonParts.push(
      preparePart(new THREE.TorusGeometry(0.040, 0.014, 10, 18), spec.pipingHex, {
        pos: [0, 0, 0],
        rot: [0, Math.PI / 2, 0.2],
      }),
    );
    for (const side of [-1, 1] as const) {
      ponyRibbonParts.push(
        preparePart(new THREE.TorusGeometry(0.036, 0.011, 8, 14), spec.pipingHex, {
          pos: [-0.015, 0.025, side * 0.044],
          rot: [side * 0.45, Math.PI / 2 + side * 0.35, 0.25],
          scale: [1.25, 0.72, 1.0],
        }),
        createSmoothHairStrandGeometry(
          [-0.01, -0.01, side * 0.022],
          [-0.075, -0.14, side * 0.072],
          [-0.115, -0.32, side * 0.105],
          0.042,
          0.010,
          spec.pipingHex,
          0xc8bea6,
          0xfdfaf0,
          7,
          side * 0.4,
        ),
      );
    }

    // 10 lush layered swinging auburn ponytail locks with natural wave!
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const rz = Math.sin(ang) * 0.056;
      const rx = Math.cos(ang) * 0.038;
      const len = -0.35 - (i % 3) * 0.045;
      addStrand(
        ponyHairParts,
        [0, 0.012, 0],
        [-0.125 + rx * 0.65, -0.055, rz * 1.18],
        [-0.175 + rx * 1.15, len, rz * 1.48],
        0.068,
        0.034,
        8,
        (i % 2 === 0 ? 1 : -1) * 0.28,
      );
    }
    const ponyMesh = new THREE.Mesh(mergeColorParts(ponyHairParts), mats.hairMat);
    ponyMesh.castShadow = true;
    const ribbonMesh = new THREE.Mesh(mergeColorParts(ponyRibbonParts), mats.clothMat);
    ribbonMesh.castShadow = true;
    ponyPivot.add(ponyMesh, ribbonMesh);
    headGroup.add(ponyPivot);
    hairSwingGroups.push(ponyPivot);
  } else if (spec.hairStyle === 'elena_bun') {
    // Elena von Stein: sleek platinum-silver asymmetrical sweeping bangs revealing both emerald eyes clearly!
    addStrand(hairStaticParts, [0.02, headCenterY + 0.156, 0.048], [0.140, headCenterY + 0.112, -0.028], [0.106, headCenterY - 0.042, -0.114], 0.068, 0.026, 9, -0.2);
    addStrand(hairStaticParts, [0.025, headCenterY + 0.152, 0.058], [0.136, headCenterY + 0.088, 0.092], [0.102, headCenterY - 0.075, 0.122], 0.056, 0.022, 9, 0.2);
    addStrand(hairStaticParts, [0.035, headCenterY + 0.150, 0.022], [0.142, headCenterY + 0.112, -0.004], [0.136, headCenterY + 0.048, -0.052], 0.032, 0.016, 8);

    // Sleek pulled-back side/crown strands into the nape bun
    for (let i = -3; i <= 3; i++) {
      addStrand(
        hairStaticParts,
        [0.01, headCenterY + 0.135, i * 0.036],
        [-0.115, headCenterY + 0.085, i * 0.044],
        [-0.158, headCenterY - 0.035, i * 0.016],
        0.058,
        0.026,
        7,
      );
    }

    // Sculpted twisted low nape chignon bun + braided outer ring + ornate gold hairpin
    hairStaticParts.push(
      preparePart(new THREE.SphereGeometry(0.072, 18, 14), spec.hairHex, {
        pos: [-0.156, headCenterY - 0.038, 0],
        scale: [0.84, 0.94, 1.12],
        shadeBottomHex: spec.hairShadowHex,
      }),
      preparePart(new THREE.TorusGeometry(0.056, 0.019, 10, 18), spec.hairHighlightHex, {
        pos: [-0.152, headCenterY - 0.038, 0],
        rot: [0, Math.PI / 2, 0],
      }),
    );
    headMetalParts.push(
      // Diagonal ornate gold chignon pin with pearl/gold finial
      preparePart(new THREE.CylinderGeometry(0.0045, 0.0035, 0.18, 8), spec.brassHex, {
        pos: [-0.155, headCenterY - 0.032, 0],
        rot: [0.65, 0, 0],
      }),
      preparePart(new THREE.SphereGeometry(0.013, 10, 8), spec.brassHex, {
        pos: [-0.155, headCenterY + 0.032, 0.055],
      }),
    );

    // Dynamic long face-framing silver locks on both sides
    for (const side of [-1, 1] as const) {
      const lockPivot = new THREE.Group();
      lockPivot.position.set(0.068, headCenterY + 0.062, side * 0.106);
      const lParts: THREE.BufferGeometry[] = [];
      addStrand(
        lParts,
        [0, 0.01, 0],
        [0.038, -0.088, side * 0.018],
        [0.014, side > 0 ? -0.205 : -0.155, side * 0.004],
        0.042,
        0.020,
        7,
        side * 0.25,
      );
      lockPivot.add(new THREE.Mesh(mergeColorParts(lParts), mats.hairMat));
      headGroup.add(lockPivot);
      hairSwingGroups.push(lockPivot);
    }
  } else if (spec.hairStyle === 'roland_short') {
    // Roland Kraus: rugged tousled short charcoal locks hugging crown & temples (zero sticking-up temple horns!)
    for (let i = -3; i <= 3; i++) {
      const z = i * 0.028;
      const sideDrop = Math.abs(i) * 0.014;
      addStrand(
        hairStaticParts,
        [0.02, headCenterY + 0.150 - sideDrop, z * 0.65],
        [0.136, headCenterY + 0.114 - sideDrop * 0.7, z * 0.92],
        [0.142, headCenterY + 0.052 + (i % 2) * 0.010, z * 1.02 - 0.010],
        0.046,
        0.024,
        8,
      );
    }
    for (let i = -3; i <= 3; i++) {
      const sideDrop = Math.abs(i) * 0.016;
      addStrand(
        hairStaticParts,
        [-0.01, headCenterY + 0.154 - sideDrop, i * 0.032],
        [-0.120, headCenterY + 0.122 - sideDrop, i * 0.040],
        [-0.168, headCenterY - 0.025 + (i % 2) * 0.014, i * 0.038],
        0.058,
        0.028,
        8,
      );
    }
    // Rugged tapered sideburns
    for (const side of [-1, 1] as const) {
      addStrand(
        hairStaticParts,
        [0.02, headCenterY + 0.05, side * 0.128],
        [0.035, headCenterY - 0.005, side * 0.126],
        [0.030, headCenterY - 0.048, side * 0.115],
        0.030,
        0.016,
        5,
      );
    }
    // Subtle dynamic tousled nape tips
    const rNapePivot = new THREE.Group();
    rNapePivot.position.set(-0.11, headCenterY - 0.01, 0);
    const rnParts: THREE.BufferGeometry[] = [];
    for (let i = -2; i <= 2; i++) {
      addStrand(rnParts, [0, 0.03, i * 0.034], [-0.045, -0.025, i * 0.042], [-0.068, -0.095, i * 0.044], 0.046, 0.024, 5);
    }
    rNapePivot.add(new THREE.Mesh(mergeColorParts(rnParts), mats.hairMat));
    headGroup.add(rNapePivot);
    hairSwingGroups.push(rNapePivot);
  } else if (spec.hairStyle === 'martha_goggles') {
    // Martha Keller: warm chestnut layered bob + feathered bangs below snug brass mechanic goggles!
    for (let i = -3; i <= 3; i++) {
      addStrand(
        hairStaticParts,
        [0.03, headCenterY + 0.144, i * 0.025],
        [0.138, headCenterY + 0.100, i * 0.033],
        [0.135, headCenterY + 0.048 + (Math.abs(i) === 1 ? 0.010 : 0), i * 0.038],
        0.036,
        0.018,
        8,
      );
    }
    const bobPivot = new THREE.Group();
    bobPivot.position.set(-0.085, headCenterY, 0);
    const bobParts: THREE.BufferGeometry[] = [];
    for (let i = -4; i <= 4; i++) {
      const z = i * 0.034;
      addStrand(bobParts, [0.025, 0.055, z * 0.85], [-0.062, -0.052, z * 1.12], [-0.036, -0.158, z * 0.96], 0.058, 0.030, 8);
    }
    const bobMesh = new THREE.Mesh(mergeColorParts(bobParts), mats.hairMat);
    bobMesh.castShadow = true;
    bobPivot.add(bobMesh);
    headGroup.add(bobPivot);
    hairSwingGroups.push(bobPivot);

    // Snug leather goggle strap hugging hair crown + bevelled brass goggle cups + tinted cyan-glass lenses!
    headClothParts.push(
      preparePart(new THREE.TorusGeometry(0.139, 0.012, 8, 24), spec.leatherHex, {
        pos: [-0.010, headCenterY + 0.098, 0],
        rot: [Math.PI / 2, 0.16, 0],
        scale: [1.04, 0.90, 1],
      }),
    );
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x62bfd6,
      emissive: 0x164452,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.45,
    });
    for (const side of [-1, 1] as const) {
      headMetalParts.push(
        preparePart(new THREE.TorusGeometry(0.034, 0.010, 10, 18), spec.brassHex, {
          pos: [0.132, headCenterY + 0.100, side * 0.046],
          rot: [0, Math.PI / 2 - side * 0.28, 0],
        }),
        preparePart(new THREE.CylinderGeometry(0.032, 0.035, 0.020, 14, 1, true), spec.brassHex, {
          pos: [0.122, headCenterY + 0.100, side * 0.046],
          rot: [0, side * -0.28, Math.PI / 2],
        }),
      );
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.030, 14, 10), lensMat);
      lens.scale.set(0.35, 1, 1);
      lens.position.set(0.133, headCenterY + 0.100, side * 0.046);
      lens.rotation.y = side * -0.28;
      headGroup.add(lens);
    }
    // Nose bridge connecting goggles
    headMetalParts.push(
      preparePart(new THREE.CylinderGeometry(0.0055, 0.0055, 0.036, 8), spec.brassHex, {
        pos: [0.141, headCenterY + 0.104, 0],
        rot: [Math.PI / 2, 0, 0],
      }),
    );
  } else if (spec.hairStyle === 'imperial_officer') {
    // General Maximilian von Falken: sleek slicked-back platinum-blond waves + 2 stray aristocratic forehead strands!
    for (let i = -3; i <= 3; i++) {
      const sideDrop = Math.abs(i) * 0.016;
      addStrand(
        hairStaticParts,
        [0.080, headCenterY + 0.132 - sideDrop, i * 0.030],
        [-0.035, headCenterY + 0.164 - sideDrop, i * 0.038],
        [-0.166, headCenterY - 0.038, i * 0.036],
        0.062,
        0.028,
        9,
      );
    }
    // Two iconic stray forehead strands swaying gently
    for (const side of [-1, 1] as const) {
      const tPivot = new THREE.Group();
      tPivot.position.set(0.102, headCenterY + 0.095, side * 0.068);
      const tParts: THREE.BufferGeometry[] = [];
      addStrand(
        tParts,
        [0, 0, 0],
        [0.030, -0.052, side * 0.008],
        [0.016, side > 0 ? -0.112 : -0.095, side * -0.006],
        0.022,
        0.013,
        6,
      );
      tPivot.add(new THREE.Mesh(mergeColorParts(tParts), mats.hairMat));
      headGroup.add(tPivot);
      hairSwingGroups.push(tPivot);
    }
  } else if (spec.hairStyle === 'valkyria_flowing') {
    for (let i = -3; i <= 3; i++) {
      addStrand(
        hairStaticParts,
        [0.04, headCenterY + 0.145, i * 0.028],
        [0.142, headCenterY + 0.085, i * 0.042],
        [0.114, headCenterY - 0.085, i * 0.058],
        0.046,
        0.024,
        7,
      );
    }
    const flowPivot = new THREE.Group();
    flowPivot.position.set(-0.115, headCenterY + 0.025, 0);
    const fParts: THREE.BufferGeometry[] = [];
    for (let i = -4; i <= 4; i++) {
      addStrand(fParts, [0, 0.045, i * 0.030], [-0.085, -0.185, i * 0.048], [-0.148, -0.52, i * 0.062], 0.066, 0.030, 8);
    }
    const flowMesh = new THREE.Mesh(mergeColorParts(fParts), mats.hairMat);
    flowMesh.castShadow = true;
    flowPivot.add(flowMesh);
    headGroup.add(flowPivot);
    hairSwingGroups.push(flowPivot);
  } else if (spec.hairStyle === 'imperial_helm') {
    // Smoothly lofted Imperial Stahlhelm with flared neck guard, crimson band, brass crest finial, and nape hair!
    hairStaticParts.push(
      preparePart(new THREE.SphereGeometry(0.146, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), spec.hairHex, {
        pos: [-0.008, headCenterY + 0.01, 0],
      }),
    );
    headMetalParts.push(
      buildLoftedSurface(
        [
          { pos: [-0.018, headCenterY - 0.012, 0], rx: 0.194, rz: 0.178, hex: spec.steelHex, ao: 0.20 },
          { pos: [-0.008, headCenterY + 0.042, 0], rx: 0.174, rz: 0.162, hex: spec.steelHex, ao: 0.08 },
          { pos: [-0.004, headCenterY + 0.115, 0], rx: 0.158, rz: 0.148, hex: spec.steelHex, ao: 0.04 },
          { pos: [-0.004, headCenterY + 0.176, 0], rx: 0.102, rz: 0.096, hex: spec.steelHex, ao: 0.02 },
          { pos: [-0.004, headCenterY + 0.205, 0], rx: 0.028, rz: 0.028, hex: spec.steelHex, ao: 0.0 },
        ],
        20,
        { capTop: true },
      ),
      preparePart(new THREE.ConeGeometry(0.024, 0.075, 12), spec.brassHex, {
        pos: [-0.004, headCenterY + 0.242, 0],
      }),
    );
    headClothParts.push(
      preparePart(new THREE.TorusGeometry(0.168, 0.014, 8, 22), spec.accentHex, {
        pos: [-0.008, headCenterY + 0.056, 0],
        rot: [Math.PI / 2, 0.06, 0],
        scale: [1.05, 0.96, 1],
      }),
    );
  } else {
    // Ardenna generic soldier: layered hair + smooth lofted tailored peaked field cap with curved leather visor
    for (let i = -2; i <= 2; i++) {
      addStrand(
        hairStaticParts,
        [-0.02, headCenterY + 0.08, i * 0.036],
        [-0.125, headCenterY + 0.015, i * 0.04],
        [-0.145, headCenterY - 0.095, i * 0.036],
        0.048,
        0.026,
        6,
      );
    }
    headClothParts.push(
      buildLoftedSurface(
        [
          { pos: [-0.008, headCenterY + 0.088, 0], rx: 0.152, rz: 0.142, hex: spec.coatShadeHex, ao: 0.14 },
          { pos: [-0.010, headCenterY + 0.145, 0], rx: 0.165, rz: 0.155, hex: spec.coatHex, ao: 0.04 },
          { pos: [-0.012, headCenterY + 0.188, 0], rx: 0.145, rz: 0.138, hex: spec.coatHex, ao: 0.02 },
        ],
        18,
        { capTop: true },
      ),
      // Curved peaked visor (smooth lofted crescent, NOT a BoxGeometry!)
      buildLoftedSurface(
        [
          { pos: [0.06, headCenterY + 0.098, 0], rx: 0.095, rz: 0.128, hex: spec.leatherHex, ao: 0.12 },
          { pos: [0.115, headCenterY + 0.082, 0], rx: 0.098, rz: 0.115, hex: spec.leatherHex, ao: 0.06 },
        ],
        14,
        { angleStart: -Math.PI * 0.42, angleLength: Math.PI * 0.84, doubleSided: true },
      ),
    );
    headMetalParts.push(
      preparePart(new THREE.TorusGeometry(0.148, 0.011, 8, 20), spec.brassHex, {
        pos: [-0.008, headCenterY + 0.096, 0],
        rot: [Math.PI / 2, 0.04, 0],
        scale: [1.04, 0.96, 1],
      }),
    );
  }

  if (hairStaticParts.length > 0) {
    const hairMesh = new THREE.Mesh(mergeColorParts(hairStaticParts), mats.hairMat);
    hairMesh.castShadow = true;
    headGroup.add(hairMesh);
  }
  if (headClothParts.length > 0) {
    const hClothMesh = new THREE.Mesh(mergeColorParts(headClothParts), mats.clothMat);
    hClothMesh.castShadow = true;
    headGroup.add(hClothMesh);
  }
  if (headMetalParts.length > 0) {
    const hMetalMesh = new THREE.Mesh(mergeColorParts(headMetalParts), mats.metalMat);
    hMetalMesh.castShadow = true;
    headGroup.add(hMetalMesh);
  }

  return {
    headGroup,
    eyeLeft: leftEye.eyePivot,
    eyeRight: rightEye.eyePivot,
    eyelidLeft: leftEye.lidPivot,
    eyelidRight: rightEye.lidPivot,
    lowerLidLeft: leftEye.lowerLidPivot,
    lowerLidRight: rightEye.lowerLidPivot,
    browLeft: leftEye.browPivot,
    browRight: rightEye.browPivot,
    mouthMesh: mouthGroup,
    hairSwingGroups,
  };
}

/**
 * Builds sculpted multi-part class weapons with smooth contoured stocks, rounded receivers,
 * brass bands, optics, and energy cores.
 */
function buildSculptedWeapon(
  unitClass: UnitClass,
  isValkyria: boolean,
  spec: CharacterVisualSpec,
  mats: CharacterMaterialSet,
): THREE.Group {
  const weaponGroup = new THREE.Group();
  const woodParts: THREE.BufferGeometry[] = [];
  const steelParts: THREE.BufferGeometry[] = [];
  const woodHex = 0x6b4326;
  const woodDark = 0x4b2d18;
  const gunMetalHex = 0x313842;
  const wy = 0.37;

  if (isValkyria) {
    const valkGlowMat = new THREE.MeshStandardMaterial({
      color: 0xaaf7ff,
      emissive: 0x28cfff,
      emissiveIntensity: 2.0,
      roughness: 0.14,
      metalness: 0.25,
    });
    const silverParts: THREE.BufferGeometry[] = [
      preparePart(new THREE.CylinderGeometry(0.040, 0.066, 2.05, 14), 0xdce4ee, {
        pos: [1.04, wy, -0.18],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.CylinderGeometry(0.38, 0.34, 0.055, 18), 0xdce4ee, {
        pos: [0.28, wy, 0.3],
        rot: [0, 0, Math.PI / 2],
      }),
    ];
    weaponGroup.add(new THREE.Mesh(mergeColorParts(silverParts), mats.metalMat));

    const glowGeo = mergeColorParts([
      preparePart(new THREE.ConeGeometry(0.135, 0.88, 12), 0xaaf7ff, {
        pos: [2.15, wy, -0.18],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.TorusGeometry(0.138, 0.025, 8, 18), 0xaaf7ff, {
        pos: [1.3, wy, -0.18],
        rot: [0, Math.PI / 2, 0],
      }),
      preparePart(new THREE.SphereGeometry(0.115, 14, 10), 0xaaf7ff, {
        pos: [0.33, wy, 0.3],
      }),
    ]);
    weaponGroup.add(new THREE.Mesh(glowGeo, valkGlowMat));
    return weaponGroup;
  }

  // Helper for contoured ergonomic walnut rifle/SMG stock + pistol grip (aligned directly with gloved hands!)
  const wz = -0.12;
  const makeStock = (xStart: number, len: number, height: number) => {
    const sGeo = buildLoftedSurface(
      [
        { pos: [0, 0, 0], rx: height * 0.62, rz: 0.028, hex: woodDark, ao: 0.18 },
        { pos: [-0.012, len * 0.32, 0], rx: height * 0.44, rz: 0.026, hex: woodHex, ao: 0.08 },
        { pos: [0.008, len * 0.68, 0], rx: height * 0.48, rz: 0.030, hex: woodHex, ao: 0.05 },
        { pos: [0.012, len, 0], rx: height * 0.36, rz: 0.024, hex: woodDark, ao: 0.10 },
      ],
      12,
      { capBottom: true, capTop: true },
    );
    sGeo.rotateZ(-Math.PI / 2);
    sGeo.translate(xStart, wy - 0.02, wz);
    return sGeo;
  };
  const makePistolGrip = (gx: number) =>
    preparePart(new THREE.CylinderGeometry(0.020, 0.025, 0.105, 10), woodDark, {
      pos: [gx, wy - 0.058, wz],
      rot: [0, 0, -0.26],
    });

  if (unitClass === 'lancer') {
    const lz = -0.16;
    steelParts.push(
      preparePart(new THREE.CylinderGeometry(0.155, 0.185, 0.085, 16), spec.brassHex, {
        pos: [0.30, wy, lz],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.ConeGeometry(0.132, 1.48, 16), gunMetalHex, {
        pos: [1.26, wy, lz],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.TorusGeometry(0.115, 0.022, 8, 16), spec.brassHex, {
        pos: [0.76, wy, lz],
        rot: [0, Math.PI / 2, 0],
      }),
    );
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.3, 14),
      new THREE.MeshStandardMaterial({
        color: 0x72e2ff,
        emissive: 0x2bb8ff,
        emissiveIntensity: 1.4,
      }),
    );
    core.rotation.z = -Math.PI / 2;
    core.position.set(0.49, wy, lz);
    weaponGroup.add(core);
  } else if (unitClass === 'sniper') {
    woodParts.push(makeStock(0.06, 0.62, 0.095), makePistolGrip(0.32));
    steelParts.push(
      preparePart(new THREE.CylinderGeometry(0.032, 0.034, 0.36, 12), gunMetalHex, {
        pos: [0.54, wy + 0.018, wz],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.CylinderGeometry(0.022, 0.030, 1.38, 12), gunMetalHex, {
        pos: [1.12, wy + 0.018, wz],
        rot: [0, 0, -Math.PI / 2],
      }),
      // Solid twin scope mount brackets joining receiver to brass optic (ZERO floating scope!)
      preparePart(new THREE.CylinderGeometry(0.010, 0.012, 0.082, 8), gunMetalHex, {
        pos: [0.50, wy + 0.056, wz],
      }),
      preparePart(new THREE.CylinderGeometry(0.010, 0.012, 0.082, 8), gunMetalHex, {
        pos: [0.70, wy + 0.056, wz],
      }),
      preparePart(new THREE.CylinderGeometry(0.034, 0.037, 0.40, 14), spec.brassHex, {
        pos: [0.60, wy + 0.098, wz],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.TorusGeometry(0.037, 0.008, 8, 14), gunMetalHex, {
        pos: [0.80, wy + 0.098, wz],
        rot: [0, Math.PI / 2, 0],
      }),
    );
  } else if (unitClass === 'commander') {
    woodParts.push(makeStock(0.06, 0.42, 0.098), makePistolGrip(0.31));
    steelParts.push(
      preparePart(new THREE.CylinderGeometry(0.038, 0.042, 0.56, 14), gunMetalHex, {
        pos: [0.66, wy + 0.012, wz],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 10), gunMetalHex, {
        pos: [0.59, wy - 0.13, wz],
        rot: [0, 0, 0.18],
        scale: [1.15, 1, 0.72],
      }),
      preparePart(new THREE.CylinderGeometry(0.026, 0.030, 0.16, 12), spec.brassHex, {
        pos: [0.97, wy + 0.012, wz],
        rot: [0, 0, -Math.PI / 2],
      }),
    );
  } else {
    woodParts.push(makeStock(0.06, 0.62, 0.092), makePistolGrip(0.31));
    steelParts.push(
      preparePart(new THREE.CylinderGeometry(0.024, 0.031, 0.92, 12), gunMetalHex, {
        pos: [0.82, wy + 0.010, wz],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.CylinderGeometry(0.036, 0.036, 0.068, 12), spec.brassHex, {
        pos: [0.74, wy + 0.010, wz],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.ConeGeometry(0.014, 0.26, 8), gunMetalHex, {
        pos: [1.26, wy - 0.022, wz],
        rot: [0, 0, -Math.PI / 2],
      }),
    );
  }

  if (woodParts.length > 0) {
    const woodMesh = new THREE.Mesh(mergeColorParts(woodParts), mats.clothMat);
    woodMesh.castShadow = true;
    weaponGroup.add(woodMesh);
  }
  if (steelParts.length > 0) {
    const steelMesh = new THREE.Mesh(mergeColorParts(steelParts), mats.metalMat);
    steelMesh.castShadow = true;
    weaponGroup.add(steelMesh);
  }

  return weaponGroup;
}

/**
 * STAGE 5.2 ARTISTIC CHARACTER OVERHAUL — JAPANESE WATERCOLOR TACTICAL JRPG BUILDER
 *
 * - True smooth-normal indexed lofted BufferGeometry across every limb, torso, collar, lapel, coat panel & boot
 * - Painterly Valkyria-inspired watercolor cel-rim shader + anime hair silk sheen + warm skin wrap lighting
 * - Full stylized anime faces with curved 256×256 procedural iris textures, curved upper/lower eyelids,
 *   winged lashes, expressive sculpted eyebrows, sculpted Cupid's-bow lips, and anatomical ears
 * - Portrait-faithful multi-layered hairstyles & individualized body proportions/heights for Viktor, Alisa,
 *   Roland, Elena, Martha, General Falken, Valkyria, and Imperial/Ardenna troops
 * - Multi-panel split dynamic coat tails, 2-segment scarf/capelet physics, and spring-animated hair locks
 * - 100% compatible with SOLDIER_LEG_METRICS, 2-bone leg IK, character skins, and dismemberment!
 */
export function buildRemasteredSoldierModel(
  unitId: string,
  unitClass: UnitClass,
  faction: Faction,
  characterId: string | undefined,
  textures: ProceduralTexturePack,
  makeContactShadowDisc: (w: number, d: number, tex: THREE.CanvasTexture) => THREE.Mesh,
  makeSelectionRing: (radius: number, faction: Faction) => THREE.Mesh,
  skinId?: CharacterSkinId,
  isValkyriaBeam?: boolean,
): THREE.Group {
  const root = new THREE.Group();
  const isValkyria = Boolean(isValkyriaBeam);
  const spec = resolveCharacterSpec(unitClass, faction, characterId, skinId, isValkyria);
  const mats = createCharacterMaterialSet();

  root.add(makeContactShadowDisc(0.95, 0.95, textures.contactShadow));
  const selectionRing = makeSelectionRing(1.08, faction);
  root.add(selectionRing);

  const bodyGroup = new THREE.Group();
  // Individual authentic character height scaling while keeping foot sole locked at y = 0!
  bodyGroup.scale.setScalar(spec.heightScale);
  root.add(bodyGroup);

  // 1) Articulated Sculpted Legs & Contoured Laced Boots
  const leftLegRig = buildSculptedLeg(spec, SOLDIER_LEG_METRICS.hipHalfWidthZ, mats);
  const rightLegRig = buildSculptedLeg(spec, -SOLDIER_LEG_METRICS.hipHalfWidthZ, mats);
  bodyGroup.add(leftLegRig.legPivot, rightLegRig.legPivot);

  // 2) Upper Body Rig (pivoted at hip y = 1.06 m)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, SOLDIER_LEG_METRICS.hipHeight, 0);

  const torsoClothParts: THREE.BufferGeometry[] = [];
  const torsoSkinParts: THREE.BufferGeometry[] = [];
  const torsoMetalParts: THREE.BufferGeometry[] = [];

  // Smooth anatomical lofted uniform torso + seamless sculpted neck
  torsoClothParts.push(buildLoftedTorsoGeometry(spec));
  torsoSkinParts.push(buildSculptedNeckGeometry(spec));

  // Tailored Portrait-Faithful Collars (smooth lofted open shells + rolled piping — ZERO raw boxes!)
  if (spec.collarStyle === 'mandarin') {
    torsoClothParts.push(
      buildLoftedSurface(
        [
          { pos: [0.006, 0.635, 0], rx: 0.098, rz: 0.110, hex: spec.coatShadeHex, ao: 0.14 },
          { pos: [0.007, 0.678, 0], rx: 0.092, rz: 0.102, hex: spec.coatHex, ao: 0.04 },
          { pos: [0.007, 0.722, 0], rx: 0.090, rz: 0.098, hex: spec.coatHex, ao: 0.02 },
        ],
        18,
        { doubleSided: true },
      ),
      preparePart(new THREE.TorusGeometry(0.094, 0.0085, 8, 20), spec.pipingHex, {
        pos: [0.007, 0.722, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.96, 1.04, 1],
      }),
    );
    // Brass collar rank tabs (Viktor) or gold laurel filigree (Elena)
    for (const side of [-1, 1] as const) {
      torsoMetalParts.push(
        buildLoftedSurface(
          [
            { pos: [0.088, 0.668, side * 0.042], rx: 0.010, rz: 0.016, hex: spec.brassHex },
            { pos: [0.082, 0.692, side * 0.062], rx: 0.010, rz: 0.022, hex: spec.brassHex },
          ],
          8,
          { capBottom: true, capTop: true },
        ),
      );
    }
    // Elena's signature pleated taupe cravat with gold tie-pin!
    if (spec.hasCravat) {
      torsoClothParts.push(
        buildLoftedSurface(
          [
            { pos: [spec.chestDepth * 0.5 + 0.022, 0.49, 0], rx: 0.012, rz: 0.026, hex: spec.accentHex, ao: 0.14 },
            { pos: [spec.chestDepth * 0.5 + 0.028, 0.57, 0], rx: 0.016, rz: 0.042, hex: spec.accentHex, ao: 0.04, foldAmp: 0.004, foldFreq: 8 },
            { pos: [0.084, 0.648, 0], rx: 0.022, rz: 0.046, hex: spec.accentHex, ao: 0.06 },
          ],
          12,
          { capBottom: true, capTop: true },
        ),
      );
      torsoMetalParts.push(
        preparePart(new THREE.SphereGeometry(0.011, 10, 8), spec.brassHex, {
          pos: [spec.chestDepth * 0.5 + 0.044, 0.59, 0],
        }),
      );
    }
  } else if (spec.collarStyle === 'high_crimson') {
    // General Falken / Valkyria: tall flared collar with crimson velvet lining & gold oak-leaf rim!
    torsoClothParts.push(
      buildLoftedSurface(
        [
          { pos: [-0.004, 0.635, 0], rx: 0.104, rz: 0.114, hex: spec.coatShadeHex, ao: 0.16 },
          { pos: [-0.006, 0.705, 0], rx: 0.122, rz: 0.132, hex: spec.coatHex, ao: 0.04 },
          { pos: [-0.010, 0.772, 0], rx: 0.144, rz: 0.152, hex: spec.coatHex, ao: 0.02 },
        ],
        20,
        { angleStart: Math.PI * 0.16, angleLength: Math.PI * 1.68, doubleSided: true },
      ),
      buildLoftedSurface(
        [
          { pos: [-0.004, 0.640, 0], rx: 0.098, rz: 0.108, hex: spec.accentHex, ao: 0.12 },
          { pos: [-0.006, 0.706, 0], rx: 0.115, rz: 0.125, hex: spec.accentHex, ao: 0.04 },
          { pos: [-0.010, 0.768, 0], rx: 0.136, rz: 0.144, hex: spec.accentHex, ao: 0.02 },
        ],
        20,
        { angleStart: Math.PI * 0.18, angleLength: Math.PI * 1.64, doubleSided: true },
      ),
      preparePart(new THREE.TorusGeometry(0.146, 0.010, 8, 22, Math.PI * 1.68), spec.pipingHex, {
        pos: [-0.010, 0.772, 0],
        rot: [Math.PI / 2, 0, Math.PI * 0.16],
      }),
    );
  } else if (spec.collarStyle === 'storm_upturned') {
    // Roland: rugged wide upturned olive-slate storm trench collar + charcoal neck wrap
    torsoClothParts.push(
      buildLoftedSurface(
        [
          { pos: [-0.006, 0.632, 0], rx: 0.116, rz: 0.132, hex: spec.coatShadeHex, ao: 0.18 },
          { pos: [-0.010, 0.695, 0], rx: 0.136, rz: 0.152, hex: spec.coatHex, ao: 0.06, foldAmp: 0.006, foldFreq: 7 },
          { pos: [-0.014, 0.752, 0], rx: 0.152, rz: 0.164, hex: spec.coatHex, ao: 0.04, foldAmp: 0.005, foldFreq: 7 },
        ],
        20,
        { angleStart: Math.PI * 0.18, angleLength: Math.PI * 1.64, doubleSided: true },
      ),
      preparePart(new THREE.TorusGeometry(0.112, 0.036, 12, 22), spec.accentHex, {
        pos: [0.005, 0.668, 0],
        rot: [Math.PI / 2, 0.06, 0],
      }),
    );
  } else {
    // Alisa / Martha: folded piped military collar with crisp white trim & rank patches
    torsoClothParts.push(
      buildLoftedSurface(
        [
          { pos: [0.006, 0.635, 0], rx: 0.104, rz: 0.116, hex: spec.coatShadeHex, ao: 0.14 },
          { pos: [0.007, 0.678, 0], rx: 0.108, rz: 0.118, hex: spec.coatHex, ao: 0.04 },
          { pos: [0.006, 0.708, 0], rx: 0.098, rz: 0.106, hex: spec.coatHex, ao: 0.02 },
        ],
        18,
        { doubleSided: true },
      ),
      preparePart(new THREE.TorusGeometry(0.104, 0.009, 8, 20), spec.pipingHex, {
        pos: [0.006, 0.708, 0],
        rot: [Math.PI / 2, 0, 0],
      }),
    );
  }

  // Contoured Curved Double-Breasted Lapel Placket (hugs torso curvature — ZERO flat boxes!)
  const f = spec.isFemale;
  const cd = spec.chestDepth;
  const sw = spec.shoulderWidth;
  const lapelHalfAngle = 0.44;
  torsoClothParts.push(
    buildLoftedSurface(
      [
        { pos: [0.012, 0.19, 0], rx: cd * 0.455, rz: spec.waistWidth * 0.515, hex: spec.coatShadeHex, ao: 0.12 },
        { pos: [0.016, 0.31, 0], rx: cd * 0.505, rz: spec.waistWidth * 0.57, hex: spec.coatShadeHex, ao: 0.06, frontScale: f ? 1.07 : 1.04 },
        { pos: [f ? 0.024 : 0.020, 0.43, 0], rx: cd * (f ? 0.56 : 0.57), rz: sw * 0.46, hex: spec.coatShadeHex, ao: 0.04, frontScale: f ? 1.15 : 1.07 },
        { pos: [0.016, 0.565, 0], rx: cd * 0.525, rz: sw * 0.49, hex: spec.coatHex, ao: 0.02, frontScale: 1.06 },
      ],
      14,
      { angleStart: -lapelHalfAngle, angleLength: lapelHalfAngle * 2, doubleSided: true },
    ),
    // Crisp curved upper yoke & placket piping stripe
    buildLoftedSurface(
      [
        { pos: [0.018, 0.558, 0], rx: cd * 0.538, rz: sw * 0.50, hex: spec.pipingHex },
        { pos: [0.016, 0.574, 0], rx: cd * 0.532, rz: sw * 0.495, hex: spec.pipingHex },
      ],
      14,
      { angleStart: -lapelHalfAngle * 1.08, angleLength: lapelHalfAngle * 2.16, doubleSided: true },
    ),
  );

  // Two neat vertical rows of gleaming domed brass double-breasted buttons
  const chestFrontX = cd * 0.5 + (f ? 0.036 : 0.026);
  for (let row = 0; row < 4; row++) {
    const by = 0.24 + row * 0.095;
    const bx = chestFrontX + (row === 2 ? (f ? 0.016 : 0.008) : row === 0 ? -0.016 : 0.002);
    const bz = sw * (0.14 + row * 0.015);
    for (const side of [-1, 1] as const) {
      torsoMetalParts.push(
        preparePart(new THREE.SphereGeometry(0.013, 10, 8), spec.brassHex, {
          pos: [bx, by, side * bz],
          scale: [0.65, 1, 1],
        }),
      );
    }
  }

  // Sculpted Chest Flap Pockets (contoured curved flaps + brass snap button!)
  for (const side of [-1, 1] as const) {
    if (spec.hasAiguillette && side === -1) continue;
    const pZ = side * (sw * 0.24);
    const pX = chestFrontX - 0.018;
    torsoClothParts.push(
      buildLoftedSurface(
        [
          { pos: [pX, 0.415, pZ], rx: 0.012, rz: 0.038, hex: spec.coatShadeHex, ao: 0.14 },
          { pos: [pX + 0.004, 0.475, pZ], rx: 0.014, rz: 0.042, hex: spec.coatHex, ao: 0.04 },
          { pos: [pX + 0.006, 0.495, pZ], rx: 0.012, rz: 0.044, hex: spec.pipingHex, ao: 0.02 },
        ],
        10,
        { capBottom: true, capTop: true },
      ),
    );
    torsoMetalParts.push(
      preparePart(new THREE.SphereGeometry(0.009, 8, 6), spec.brassHex, {
        pos: [pX + 0.018, 0.476, pZ],
      }),
    );
  }

  // Shoulder Epaulettes OR Roland's Multi-Plate Riveted Steel Pauldron!
  for (const side of [-1, 1] as const) {
    if (spec.hasLeftPauldron && side === 1) {
      const pZ = side * (sw * 0.455);
      // Forged domed main steel plate + properly seated lower brass rim + 5 flush brass rivets
      torsoMetalParts.push(
        preparePart(new THREE.SphereGeometry(0.158, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), spec.steelHex, {
          pos: [0.01, 0.578, pZ],
          rot: [-0.38, 0, 0],
          scale: [1.06, 0.90, 1.04],
        }),
        preparePart(new THREE.TorusGeometry(0.152, 0.013, 8, 20), spec.brassHex, {
          pos: [0.01, 0.556, pZ + 0.010],
          rot: [Math.PI / 2 - 0.38, 0, 0],
          scale: [1.05, 1.02, 1],
        }),
        // Secondary flared lower pauldron rim lame hugging upper arm
        buildLoftedSurface(
          [
            { pos: [0.01, 0.468, pZ + 0.022], rx: 0.136, rz: 0.088, hex: spec.steelHex, ao: 0.16 },
            { pos: [0.01, 0.535, pZ + 0.016], rx: 0.132, rz: 0.084, hex: spec.steelHex, ao: 0.05 },
          ],
          16,
          { angleStart: 0, angleLength: Math.PI },
        ),
      );
      // 5 brass rivets seated cleanly along the outer steel dome arc
      for (let rv = -2; rv <= 2; rv++) {
        const a = rv * 0.44;
        torsoMetalParts.push(
          preparePart(new THREE.SphereGeometry(0.0095, 8, 6), spec.brassHex, {
            pos: [0.01 + Math.sin(a) * 0.142, 0.568 + Math.cos(a) * 0.022, pZ + Math.cos(a) * 0.098],
          }),
        );
      }
    } else {
      // Smooth contoured curved shoulder epaulette with piped trim & gleaming brass button!
      const epZ0 = side * (sw * 0.24);
      const epZ1 = side * (sw * 0.47);
      torsoClothParts.push(
        buildLoftedSurface(
          [
            { pos: [0.004, 0.640, epZ0], rx: 0.032, rz: 0.012, hex: spec.coatShadeHex, ao: 0.08 },
            { pos: [0.004, 0.628, (epZ0 + epZ1) * 0.5], rx: 0.036, rz: 0.013, hex: spec.hasLaurelGold ? spec.accentHex : spec.coatShadeHex, ao: 0.04 },
            { pos: [0.004, 0.608, epZ1], rx: 0.038, rz: 0.014, hex: spec.pipingHex, ao: 0.04 },
          ],
          10,
          { capBottom: true, capTop: true },
        ),
      );
      torsoMetalParts.push(
        preparePart(new THREE.SphereGeometry(0.0125, 8, 6), spec.brassHex, {
          pos: [0.004, 0.648, side * (sw * 0.265)],
        }),
      );
    }
  }

  // General Falken's ornate braided gold aiguillette cords draped FLUSH across chest + Iron Cross collar medal!
  if (spec.hasAiguillette) {
    const goldDark = new THREE.Color(spec.brassHex).multiplyScalar(0.68).getHex();
    const goldHi = new THREE.Color(spec.brassHex).lerp(new THREE.Color(0xffffff), 0.35).getHex();
    torsoMetalParts.push(
      createSmoothHairStrandGeometry(
        [chestFrontX - 0.022, 0.608, -sw * 0.38],
        [chestFrontX + 0.006, 0.435, -sw * 0.16],
        [chestFrontX + 0.002, 0.505, -0.022],
        0.020,
        0.012,
        spec.brassHex,
        goldDark,
        goldHi,
        8,
      ),
      createSmoothHairStrandGeometry(
        [chestFrontX - 0.020, 0.602, -sw * 0.34],
        [chestFrontX + 0.008, 0.478, -sw * 0.14],
        [chestFrontX + 0.004, 0.545, -0.018],
        0.016,
        0.010,
        spec.brassHex,
        goldDark,
        goldHi,
        8,
      ),
      // Brass hanging aiguillette aglet tips
      preparePart(new THREE.ConeGeometry(0.008, 0.048, 8), spec.brassHex, {
        pos: [chestFrontX + 0.008, 0.445, -sw * 0.24],
        rot: [0, 0, Math.PI],
      }),
      // Iron Cross collar insignia seated flush on throat
      preparePart(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 4), spec.steelHex, {
        pos: [0.105, 0.648, 0],
        rot: [0, 0, Math.PI / 2],
      }),
      preparePart(new THREE.TorusGeometry(0.022, 0.0045, 6, 4), spec.brassHex, {
        pos: [0.108, 0.648, 0],
        rot: [0, Math.PI / 2, 0],
      }),
    );
  }

  // Contoured Curved Leather Waist Belt, Sculpted Brass Buckle, Curved Sam Browne Strap & Molded Pouches!
  const beltY = 0.168;
  const beltRx = cd * 0.45 + 0.016;
  const beltRz = spec.waistWidth * 0.525 + 0.016;
  const leatherDark = new THREE.Color(spec.leatherHex).multiplyScalar(0.72).getHex();

  torsoClothParts.push(
    buildLoftedSurface(
      [
        { pos: [0.005, beltY - 0.036, 0], rx: beltRx, rz: beltRz, hex: leatherDark, ao: 0.18 },
        { pos: [0.005, beltY, 0], rx: beltRx + 0.005, rz: beltRz + 0.005, hex: spec.leatherHex, ao: 0.04 },
        { pos: [0.005, beltY + 0.036, 0], rx: beltRx, rz: beltRz, hex: leatherDark, ao: 0.10 },
      ],
      22,
      { capBottom: true, capTop: true },
    ),
  );

  // Ornate brass belt buckle frame + tongue
  torsoMetalParts.push(
    preparePart(new THREE.TorusGeometry(0.038, 0.009, 8, 4), spec.brassHex, {
      pos: [beltRx + 0.010, beltY, 0],
      rot: [Math.PI / 4, Math.PI / 2, 0],
      scale: [1.15, 0.92, 1],
    }),
    preparePart(new THREE.CylinderGeometry(0.005, 0.005, 0.062, 8), spec.brassHex, {
      pos: [beltRx + 0.012, beltY, 0],
    }),
  );

  // Curved Sam Browne diagonal leather cross-belt wrapping smoothly across chest (zero clipping!)
  const strapRings: LoftRing[] = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    const sy = 0.18 + t * 0.45;
    const sz = (-0.5 + t) * sw * 0.62;
    const chestBulge = Math.sin(t * Math.PI) * (f ? 0.032 : 0.018);
    const sx = cd * 0.47 + chestBulge + 0.016;
    strapRings.push({
      pos: [sx, sy, sz],
      rx: 0.009,
      rz: 0.022,
      hex: i === 0 || i === 7 ? leatherDark : spec.leatherHex,
      ao: 0.06,
    });
  }
  torsoClothParts.push(buildLoftedSurface(strapRings, 8, { capBottom: true, capTop: true }));
  // Brass diagonal adjuster buckle
  torsoMetalParts.push(
    preparePart(new THREE.TorusGeometry(0.022, 0.006, 6, 4), spec.brassHex, {
      pos: [cd * 0.47 + (f ? 0.048 : 0.036), 0.43, sw * 0.04],
      rot: [0.82, Math.PI / 2, 0],
    }),
  );

  // Molded rounded leather waist ammo pouches with folded top flap & brass clasp!
  for (const side of [-1, 1] as const) {
    const pX = beltRx * 0.80;
    const pZ = side * (beltRz * 0.72);
    torsoClothParts.push(
      buildLoftedSurface(
        [
          { pos: [pX, beltY - 0.068, pZ], rx: 0.032, rz: 0.038, hex: leatherDark, ao: 0.20 },
          { pos: [pX + 0.006, beltY - 0.018, pZ], rx: 0.042, rz: 0.046, hex: spec.leatherHex, ao: 0.06 },
          { pos: [pX + 0.004, beltY + 0.032, pZ], rx: 0.038, rz: 0.044, hex: spec.leatherHex, ao: 0.04 },
        ],
        12,
        { capBottom: true, capTop: true },
      ),
    );
    torsoMetalParts.push(
      preparePart(new THREE.SphereGeometry(0.0095, 8, 6), spec.brassHex, {
        pos: [pX + 0.046, beltY - 0.012, pZ],
      }),
    );
  }
  // Rear hip rounded canteen & leather holster case
  torsoClothParts.push(
    buildLoftedSurface(
      [
        { pos: [-0.035, beltY - 0.095, -beltRz - 0.024], rx: 0.040, rz: 0.026, hex: leatherDark, ao: 0.20 },
        { pos: [-0.032, beltY - 0.025, -beltRz - 0.028], rx: 0.052, rz: 0.032, hex: spec.leatherHex, ao: 0.06 },
        { pos: [-0.035, beltY + 0.035, -beltRz - 0.022], rx: 0.042, rz: 0.026, hex: leatherDark, ao: 0.10 },
      ],
      12,
      { capBottom: true, capTop: true },
    ),
  );

  // Contoured multi-part sculpted backpack
  buildContouredBackpackParts(spec, torsoClothParts, torsoMetalParts);

  const torsoClothMesh = new THREE.Mesh(mergeColorParts(torsoClothParts), mats.clothMat);
  torsoClothMesh.castShadow = true;
  upperBody.add(torsoClothMesh);

  const torsoSkinMesh = new THREE.Mesh(mergeColorParts(torsoSkinParts), mats.skinMat);
  torsoSkinMesh.castShadow = true;
  upperBody.add(torsoSkinMesh);

  if (torsoMetalParts.length > 0) {
    const torsoMetalMesh = new THREE.Mesh(mergeColorParts(torsoMetalParts), mats.metalMat);
    torsoMetalMesh.castShadow = true;
    upperBody.add(torsoMetalMesh);
  }

  // 3) Dynamic Multi-Panel Split Coat Skirt (`coatTailGroup` + articulated left, right & back fabric panels!)
  // Tailored waist bell flaring generously over hips & thighs — ZERO leg clipping even in full sprint!
  const coatTailGroup = new THREE.Group();
  coatTailGroup.position.set(0, 0.155, 0);
  const skirtLen =
    spec.coatLength === 'long_greatcoat' ? 0.58 : spec.coatLength === 'short_tunic' ? 0.35 : 0.46;
  const skirtTopRx = cd * 0.49;
  const skirtTopRz = Math.max(spec.waistWidth * 0.54, spec.hipWidth * 0.53);
  const skirtHipRx = cd * 0.64;
  const skirtHipRz = Math.max(spec.hipWidth * 0.72, SOLDIER_LEG_METRICS.hipHalfWidthZ + 0.115);
  const skirtBotRx = cd * (spec.coatLength === 'long_greatcoat' ? 0.84 : 0.76);
  const skirtBotRz = Math.max(
    spec.hipWidth * (spec.coatLength === 'long_greatcoat' ? 0.92 : 0.84),
    skirtHipRz + 0.055,
  );

  const makeCoatPanel = (angleStart: number, angleLen: number, foldPhase: number): THREE.Group => {
    const panelPivot = new THREE.Group();
    const parts: THREE.BufferGeometry[] = [
      buildLoftedSurface(
        [
          {
            pos: [0, -skirtLen, 0],
            rx: skirtBotRx,
            rz: skirtBotRz,
            hex: spec.coatShadeHex,
            ao: 0.18,
            foldAmp: 0.011,
            foldFreq: 8,
            foldPhase,
          },
          {
            pos: [0, -skirtLen * 0.55, 0],
            rx: (skirtHipRx + skirtBotRx) * 0.5,
            rz: (skirtHipRz + skirtBotRz) * 0.5,
            hex: spec.coatHex,
            ao: 0.06,
            foldAmp: 0.008,
            foldFreq: 8,
            foldPhase,
          },
          {
            pos: [0, -skirtLen * 0.24, 0],
            rx: skirtHipRx,
            rz: skirtHipRz,
            hex: spec.coatHex,
            ao: 0.04,
            foldAmp: 0.005,
            foldFreq: 8,
            foldPhase,
          },
          {
            pos: [0, 0, 0],
            rx: skirtTopRx,
            rz: skirtTopRz,
            hex: spec.coatHex,
            ao: 0.04,
            foldAmp: 0.002,
            foldFreq: 8,
            foldPhase,
          },
        ],
        14,
        { angleStart, angleLength: angleLen },
      ),
      // Crisp curved hem piping along bottom edge of coat panel
      buildLoftedSurface(
        [
          { pos: [0, -skirtLen - 0.014, 0], rx: skirtBotRx + 0.005, rz: skirtBotRz + 0.005, hex: spec.pipingHex, foldAmp: 0.011, foldFreq: 8, foldPhase },
          { pos: [0, -skirtLen + 0.004, 0], rx: skirtBotRx + 0.004, rz: skirtBotRz + 0.004, hex: spec.pipingHex, foldAmp: 0.011, foldFreq: 8, foldPhase },
        ],
        14,
        { angleStart, angleLength: angleLen },
      ),
    ];
    const m = new THREE.Mesh(mergeColorParts(parts), mats.clothMat);
    m.castShadow = true;
    panelPivot.add(m);
    return panelPivot;
  };

  // Left side panel, right side panel, and rear vent panel (cleanly split so thighs stride unobstructed!)
  const coatTailLeft = makeCoatPanel(0.18, Math.PI * 0.60, 0.3);
  const coatTailRight = makeCoatPanel(-Math.PI * 0.78, Math.PI * 0.60, 1.4);
  const coatTailBack = makeCoatPanel(Math.PI * 0.76, Math.PI * 0.48, 2.5);
  coatTailGroup.add(coatTailLeft, coatTailRight, coatTailBack);
  upperBody.add(coatTailGroup);

  // 4) Dynamic Draped Scarf / 2-Segment Flowing Tails OR Sniper Capelet!
  let scarfTail: THREE.Object3D | undefined;
  let scarfTailSecondary: THREE.Object3D | undefined;
  if (spec.hasScarf) {
    // Plush multi-fold wrapped knit scarf hugging neck in deep saturated Valkyria crimson
    const scarfDark = new THREE.Color(spec.accentHex).multiplyScalar(0.62).getHex();
    const scarfBright = new THREE.Color(spec.accentHex).lerp(new THREE.Color(0xffffff), 0.06).getHex();
    const collarGeo = buildLoftedSurface(
      [
        { pos: [0.008, 0.615, 0], rx: 0.132, rz: 0.145, hex: scarfDark, ao: 0.18, foldAmp: 0.007, foldFreq: 10 },
        { pos: [0.010, 0.652, 0], rx: 0.138, rz: 0.152, hex: spec.accentHex, ao: 0.06, foldAmp: 0.009, foldFreq: 10, foldPhase: 0.6 },
        { pos: [0.008, 0.688, 0], rx: 0.122, rz: 0.134, hex: scarfBright, ao: 0.04, foldAmp: 0.006, foldFreq: 10, foldPhase: 1.2 },
      ],
      20,
      { capBottom: true, capTop: true },
    );
    const scarfCollar = new THREE.Mesh(collarGeo, mats.clothMat);
    scarfCollar.castShadow = true;
    upperBody.add(scarfCollar);

    // 2-segment articulated dynamic crimson scarf tails (upper drape -> whipping lower tail!)
    const tailGroup = new THREE.Group();
    tailGroup.position.set(-0.105, 0.635, 0.035);
    const seg1Parts: THREE.BufferGeometry[] = [
      createSmoothHairStrandGeometry(
        [0, 0, 0],
        [-0.065, -0.11, 0.032],
        [-0.105, -0.24, 0.052],
        0.132,
        0.024,
        spec.accentHex,
        scarfDark,
        scarfBright,
        7,
        0.18,
      ),
      createSmoothHairStrandGeometry(
        [0, -0.01, -0.032],
        [-0.055, -0.10, -0.056],
        [-0.095, -0.22, -0.082],
        0.098,
        0.020,
        spec.accentHex,
        scarfDark,
        scarfBright,
        6,
        -0.18,
      ),
    ];
    const seg1Mesh = new THREE.Mesh(mergeColorParts(seg1Parts), mats.clothMat);
    seg1Mesh.castShadow = true;
    tailGroup.add(seg1Mesh);

    const tailSeg2 = new THREE.Group();
    tailSeg2.position.set(-0.098, -0.21, 0.042);
    const seg2Parts: THREE.BufferGeometry[] = [
      createSmoothHairStrandGeometry(
        [0, 0, 0],
        [-0.042, -0.12, 0.026],
        [-0.072, -0.25, 0.045],
        0.108,
        0.018,
        spec.accentHex,
        scarfDark,
        scarfBright,
        6,
        0.24,
      ),
      createSmoothHairStrandGeometry(
        [0.01, 0.01, -0.11],
        [-0.032, -0.09, -0.135],
        [-0.055, -0.18, -0.155],
        0.076,
        0.015,
        spec.accentHex,
        scarfDark,
        scarfBright,
        5,
        -0.2,
      ),
    ];
    const seg2Mesh = new THREE.Mesh(mergeColorParts(seg2Parts), mats.clothMat);
    seg2Mesh.castShadow = true;
    tailSeg2.add(seg2Mesh);
    tailGroup.add(tailSeg2);

    upperBody.add(tailGroup);
    scarfTail = tailGroup;
    scarfTailSecondary = tailSeg2;
  } else if (spec.hasCapelet) {
    // Elena / Valkyria: flowing sculpted shoulder capelet with vertical drape ripples & gold/cyan hem piping
    const capeGroup = new THREE.Group();
    capeGroup.position.set(-0.06, 0.625, 0);
    const capeParts: THREE.BufferGeometry[] = [
      buildLoftedSurface(
        [
          { pos: [-0.05, -0.54, 0], rx: 0.25, rz: 0.34, hex: spec.coatShadeHex, ao: 0.18, foldAmp: 0.016, foldFreq: 9 },
          { pos: [-0.01, -0.26, 0], rx: 0.20, rz: 0.28, hex: spec.coatHex, ao: 0.06, foldAmp: 0.010, foldFreq: 9 },
          { pos: [0.02, 0.0, 0], rx: 0.14, rz: 0.18, hex: spec.coatHex, ao: 0.04, foldAmp: 0.004, foldFreq: 9 },
        ],
        16,
        { angleStart: Math.PI * 0.56, angleLength: Math.PI * 0.88, doubleSided: true },
      ),
      buildLoftedSurface(
        [
          { pos: [-0.05, -0.556, 0], rx: 0.256, rz: 0.346, hex: spec.pipingHex, foldAmp: 0.016, foldFreq: 9 },
          { pos: [-0.05, -0.534, 0], rx: 0.252, rz: 0.342, hex: spec.pipingHex, foldAmp: 0.016, foldFreq: 9 },
        ],
        16,
        { angleStart: Math.PI * 0.56, angleLength: Math.PI * 0.88, doubleSided: true },
      ),
    ];
    const capeMesh = new THREE.Mesh(mergeColorParts(capeParts), mats.clothMat);
    capeMesh.castShadow = true;
    capeGroup.add(capeMesh);
    upperBody.add(capeGroup);
    scarfTail = capeGroup;
  }

  // 5) Sculpted Head, High-Res Stylized Anime Face & Portrait-Faithful 3D Hair
  const headRig = buildHeadAndHair(spec, mats);
  upperBody.add(headRig.headGroup);

  // 6) Articulated Sculpted Arms & Multi-Finger Gloved Hands holding weapon naturally
  const isLanceWeapon = isValkyria || unitClass === 'lancer';
  const rightArmRig = buildSculptedArm(spec, -1, mats, isLanceWeapon);
  const leftArmRig = buildSculptedArm(spec, 1, mats, isLanceWeapon);
  upperBody.add(rightArmRig.armPivot, leftArmRig.armPivot);

  // 7) Sculpted Class Weapon
  const weaponGroup = buildSculptedWeapon(unitClass, isValkyria, spec, mats);
  upperBody.add(weaponGroup);

  // Valkyria floating radiant energy halo
  if (isValkyria) {
    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.026, 8, 24),
      new THREE.MeshStandardMaterial({
        color: 0xaaf7ff,
        emissive: 0x28cfff,
        emissiveIntensity: 2.0,
      }),
    );
    auraRing.rotation.y = Math.PI / 2;
    auraRing.position.set(-0.22, 0.72, 0);
    upperBody.add(auraRing);
  }

  // 8) Wound & Dismemberment Visuals (hidden until triggered, 100% compatible with existing combat feedback!)
  const bloodStainMat = new THREE.MeshStandardMaterial({
    color: 0x8f0f17,
    emissive: 0x3b0408,
    emissiveIntensity: 0.4,
    roughness: 0.28,
  });
  const bandageMat = new THREE.MeshStandardMaterial({ color: 0xe6dac6, roughness: 0.9 });

  const chestWound = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.24), bloodStainMat);
  chestWound.position.set(0.04, 0.44, 0.05);
  chestWound.visible = false;

  const shoulderBandage = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.46), bandageMat);
  shoulderBandage.position.set(0, 0.44, 0);
  shoulderBandage.rotation.x = -0.35;
  shoulderBandage.visible = false;

  const woundMeshes: THREE.Mesh[] = [chestWound, shoulderBandage];
  upperBody.add(chestWound, shoulderBandage);

  const makeStump = (x: number, y: number, z: number, r = 0.075) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), bloodStainMat);
    m.position.set(x, y, z);
    m.visible = false;
    return m;
  };
  const stumpLeftArm = makeStump(0.02, 0.56, spec.shoulderWidth * 0.5, 0.07);
  const stumpRightArm = makeStump(0.02, 0.56, -spec.shoulderWidth * 0.5, 0.07);
  const stumpHead = makeStump(0.01, 0.72, 0, 0.075);
  const stumpLeftLeg = makeStump(0, SOLDIER_LEG_METRICS.hipHeight - 0.04, SOLDIER_LEG_METRICS.hipHalfWidthZ, 0.085);
  const stumpRightLeg = makeStump(0, SOLDIER_LEG_METRICS.hipHeight - 0.04, -SOLDIER_LEG_METRICS.hipHalfWidthZ, 0.085);
  upperBody.add(stumpLeftArm, stumpRightArm, stumpHead);
  bodyGroup.add(stumpLeftLeg, stumpRightLeg);

  const stumpMeshes: Partial<Record<DismemberedLimb, THREE.Mesh>> = {
    leftArm: stumpLeftArm,
    rightArm: stumpRightArm,
    head: stumpHead,
    leftLeg: stumpLeftLeg,
    rightLeg: stumpRightLeg,
  };

  bodyGroup.add(upperBody);

  const rigData: UnitRigUserData = {
    unitId,
    isTank: false,
    bodyGroup,
    headGroup: headRig.headGroup,
    leftLeg: leftLegRig.legPivot,
    rightLeg: rightLegRig.legPivot,
    leftKnee: leftLegRig.kneePivot,
    rightKnee: rightLegRig.kneePivot,
    leftAnkle: leftLegRig.anklePivot,
    rightAnkle: rightLegRig.anklePivot,
    leftArm: leftArmRig.armPivot,
    rightArm: rightArmRig.armPivot,
    leftElbow: leftArmRig.elbowPivot,
    rightElbow: rightArmRig.elbowPivot,
    weaponGroup,
    upperBody,
    scarfTail,
    scarfTailSecondary,
    coatTailGroup,
    coatTailLeft,
    coatTailRight,
    coatTailBack,
    hairSwingGroups: headRig.hairSwingGroups,
    eyeLeft: headRig.eyeLeft,
    eyeRight: headRig.eyeRight,
    eyelidLeft: headRig.eyelidLeft,
    eyelidRight: headRig.eyelidRight,
    lowerLidLeft: headRig.lowerLidLeft,
    lowerLidRight: headRig.lowerLidRight,
    browLeft: headRig.browLeft,
    browRight: headRig.browRight,
    mouthMesh: headRig.mouthMesh,
    heightScale: spec.heightScale,
    woundMeshes,
    stumpMeshes,
    selectionRing,
    hitMaterials: mats.hitMaterials,
    baseEmissiveHex: mats.baseEmissiveHex,
  };

  root.userData = rigData;

  // Stage 5.13: Merge rigid static sub-meshes per articulated bone (preserves all IK joints, facial micro-parts, springs & wounds!)
  const protectedParts = new Set<THREE.Object3D>();
  const addProtected = (obj?: THREE.Object3D | null) => {
    if (obj) protectedParts.add(obj);
  };
  addProtected(headRig.headGroup);
  addProtected(leftLegRig.legPivot);
  addProtected(rightLegRig.legPivot);
  addProtected(leftLegRig.kneePivot);
  addProtected(rightLegRig.kneePivot);
  addProtected(leftLegRig.anklePivot);
  addProtected(rightLegRig.anklePivot);
  addProtected(leftArmRig.armPivot);
  addProtected(rightArmRig.armPivot);
  addProtected(leftArmRig.elbowPivot);
  addProtected(rightArmRig.elbowPivot);
  addProtected(weaponGroup);
  addProtected(upperBody);
  addProtected(scarfTail);
  addProtected(scarfTailSecondary);
  addProtected(coatTailGroup);
  addProtected(coatTailLeft);
  addProtected(coatTailRight);
  addProtected(coatTailBack);
  addProtected(headRig.eyeLeft);
  addProtected(headRig.eyeRight);
  addProtected(headRig.eyelidLeft);
  addProtected(headRig.eyelidRight);
  addProtected(headRig.lowerLidLeft);
  addProtected(headRig.lowerLidRight);
  addProtected(headRig.browLeft);
  addProtected(headRig.browRight);
  addProtected(headRig.mouthMesh);
  addProtected(selectionRing);
  for (const h of headRig.hairSwingGroups) addProtected(h);
  for (const w of woundMeshes) addProtected(w);
  for (const st of Object.values(stumpMeshes)) addProtected(st);

  const rigidBones: Array<THREE.Object3D | undefined> = [
    upperBody,
    headRig.headGroup,
    weaponGroup,
    leftArmRig.armPivot,
    rightArmRig.armPivot,
    leftArmRig.elbowPivot,
    rightArmRig.elbowPivot,
    leftLegRig.legPivot,
    rightLegRig.legPivot,
    leftLegRig.kneePivot,
    rightLegRig.kneePivot,
    leftLegRig.anklePivot,
    rightLegRig.anklePivot,
    coatTailLeft,
    coatTailRight,
    coatTailBack,
  ];
  for (const bone of rigidBones) {
    if (bone) mergeStaticRigBoneByMaterial(bone, protectedParts);
  }

  return root;
}
