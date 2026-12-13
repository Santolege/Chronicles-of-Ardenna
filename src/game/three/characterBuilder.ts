import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getCharacterSkinById } from '../data';
import type { CharacterSkinId, DismemberedLimb, Faction, UnitClass } from '../types';
import { SOLDIER_LEG_METRICS } from './animController';
import type { UnitRigUserData } from './models';
import type { ProceduralTexturePack } from './textures';

interface CharacterVisualSpec {
  isFemale: boolean;
  isOfficer: boolean;
  shoulderWidth: number;
  waistWidth: number;
  hipWidth: number;
  chestDepth: number;
  skinHex: number;
  blushHex: number;
  hairHex: number;
  hairShadowHex: number;
  hairHighlightHex: number;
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
  packStyle: 'officer_satchel' | 'scout_light' | 'lancer_blast' | 'sniper_slim' | 'engineer_ruck' | 'greatcoat_none' | 'field_pack';
  coatLength: 'short_tunic' | 'mid_coat' | 'long_greatcoat';
  collarStyle: 'mandarin' | 'storm_upturned' | 'high_crimson' | 'folded_piped';
}

const _tmpColor = new THREE.Color();
const _tmpMat4 = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();

function preparePart(
  rawGeo: THREE.BufferGeometry,
  hex: number,
  options?: {
    pos?: [number, number, number];
    rot?: [number, number, number];
    scale?: [number, number, number];
    shadeBottomHex?: number;
    aoBottom?: number;
  },
): THREE.BufferGeometry {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (rawGeo !== geo) rawGeo.dispose();

  if (options?.pos || options?.rot || options?.scale) {
    _tmpPos.set(...(options.pos ?? [0, 0, 0]));
    _tmpEuler.set(...(options.rot ?? [0, 0, 0]));
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.set(...(options.scale ?? [1, 1, 1]));
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    geo.applyMatrix4(_tmpMat4);
  }

  geo.computeVertexNormals();
  // Strip UVs if inconsistent before merging
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv');

  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);

  const baseColor = new THREE.Color(hex);
  const bottomColor = options?.shadeBottomHex !== undefined ? new THREE.Color(options.shadeBottomHex) : baseColor.clone().multiplyScalar(0.84);
  const aoAmt = options?.aoBottom ?? 0.16;

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = posAttr.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanY = Math.max(0.001, maxY - minY);

  for (let i = 0; i < count; i++) {
    const ny = normAttr.getY(i);
    const tY = (posAttr.getY(i) - minY) / spanY;
    // Soft painterly vertical + normal shading baked into vertex color
    _tmpColor.copy(bottomColor).lerp(baseColor, Math.min(1, Math.pow(tY, 0.65) * 0.85 + 0.15));
    const hemiBoost = 1 + ny * 0.07 - (1 - tY) * aoAmt;
    colors[i * 3] = Math.min(1, Math.max(0, _tmpColor.r * hemiBoost));
    colors[i * 3 + 1] = Math.min(1, Math.max(0, _tmpColor.g * hemiBoost));
    colors[i * 3 + 2] = Math.min(1, Math.max(0, _tmpColor.b * hemiBoost));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function mergeColorParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 1) return parts[0];
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge character geometry parts');
  }
  return merged;
}

/**
 * Builds a smooth sculpted anime head (NOT a raw sphere!):
 * tapered oval cranium, brow ridge, recessed eye sockets, zygomatic cheeks,
 * delicate nose bridge & tip, defined jawline tapering cleanly to chin, and facial tinting.
 * Front faces +X; head center at (0, 0, 0), height ~0.30m.
 */
function buildSculptedHeadGeometry(isFemale: boolean, skinHex: number, blushHex: number): THREE.BufferGeometry {
  const raw = new THREE.SphereGeometry(0.145, 22, 16);
  const geo = raw.toNonIndexed();
  raw.dispose();
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv');

  const pos = geo.getAttribute('position');
  const count = pos.count;
  const v = new THREE.Vector3();

  const rx = isFemale ? 0.96 : 1.01;
  const ry = isFemale ? 1.08 : 1.12;
  const rz = isFemale ? 0.87 : 0.91;

  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(pos, i);
    // Normalize into canonical unit sphere coordinates
    const nx = v.x / 0.145;
    const ny = v.y / 0.145;
    const nz = v.z / 0.145;

    let x = v.x * rx;
    let y = v.y * ry;
    let z = v.z * rz;

    // 1) Tapered anime jawline & chin (below mouth line ny < -0.15)
    if (ny < -0.1) {
      const jawT = Math.min(1, (-ny - 0.1) / 0.9);
      const pinchZ = isFemale ? 0.44 : 0.34;
      z *= 1 - jawT * jawT * pinchZ;
      // Forward sculpted chin point on front face
      if (nx > 0.15) {
        const chinTip = Math.exp(-Math.pow((ny + 0.82) / 0.25, 2)) * Math.exp(-Math.pow(nz / 0.36, 2));
        x += chinTip * (isFemale ? 0.014 : 0.02);
        y -= chinTip * 0.012;
      }
      // Subtle mandibular angle for male jaw
      if (!isFemale && nx > -0.1 && nx < 0.55) {
        const jawCorner = Math.exp(-Math.pow((ny + 0.52) / 0.2, 2)) * Math.exp(-Math.pow((Math.abs(nz) - 0.62) / 0.22, 2));
        z += Math.sign(nz) * jawCorner * 0.008;
      }
    }

    // 2) Fuller occiput (back of cranium) and sleeker forehead slope
    if (nx < -0.2 && ny > -0.15) {
      x -= 0.012 * Math.max(0, 1 - Math.abs(ny - 0.15));
    }
    if (nx > 0.4 && ny > 0.25) {
      x -= (ny - 0.25) * 0.012;
    }

    // 3) Gently recessed eye sockets so eyes sit naturally inside skull
    if (nx > 0.35) {
      const eyeMask =
        Math.exp(-Math.pow((ny - 0.08) / 0.19, 2)) *
        Math.exp(-Math.pow((Math.abs(nz) - 0.34) / 0.2, 2));
      x -= eyeMask * 0.016;

      // Subtle brow ridge right above eye sockets
      const browMask =
        Math.exp(-Math.pow((ny - 0.29) / 0.12, 2)) *
        Math.exp(-Math.pow((Math.abs(nz) - 0.28) / 0.26, 2));
      x += browMask * (isFemale ? 0.006 : 0.012);

      // Cheekbone contour below eye sockets
      const cheekMask =
        Math.exp(-Math.pow((ny + 0.17) / 0.18, 2)) *
        Math.exp(-Math.pow((Math.abs(nz) - 0.44) / 0.24, 2));
      x += cheekMask * 0.009;
      z += Math.sign(nz) * cheekMask * 0.006;

      // Delicate anime nose bridge & tip along centerline (nz ≈ 0)
      const noseBridge =
        Math.exp(-Math.pow((ny + 0.08) / 0.22, 2)) *
        Math.exp(-Math.pow(nz / 0.13, 2));
      const noseTip =
        Math.exp(-Math.pow((ny + 0.22) / 0.11, 2)) *
        Math.exp(-Math.pow(nz / 0.11, 2));
      x += noseBridge * 0.014 + noseTip * (isFemale ? 0.016 : 0.02);

      // Subtle mouth/lip mound
      const lipMound =
        Math.exp(-Math.pow((ny + 0.48) / 0.11, 2)) *
        Math.exp(-Math.pow(nz / 0.22, 2));
      x += lipMound * 0.007;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();

  // Painterly skin vertex colors (warm peach blush on cheeks, soft shadow under chin & eye sockets)
  const norm = geo.getAttribute('normal');
  const skinCol = new THREE.Color(skinHex);
  const blushCol = new THREE.Color(blushHex);
  const shadowCol = skinCol.clone().multiplyScalar(0.84);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = norm.getY(i);

    _tmpColor.copy(skinCol);
    // Soft cheek warmth
    if (x > 0.04) {
      const cheek =
        Math.exp(-Math.pow((y + 0.026) / 0.032, 2)) *
        Math.exp(-Math.pow((Math.abs(z) - 0.056) / 0.034, 2));
      _tmpColor.lerp(blushCol, cheek * (isFemale ? 0.36 : 0.18));
      // Subtle nose bridge warmth
      const nose = Math.exp(-Math.pow((y + 0.032) / 0.024, 2)) * Math.exp(-Math.pow(z / 0.018, 2));
      _tmpColor.lerp(blushCol, nose * 0.12);
    }
    // Soft shadow under chin & jaw
    if (y < -0.08 || ny < -0.35) {
      const underT = Math.min(1, Math.max(0, (-y - 0.07) / 0.09) * 0.6 + Math.max(0, -ny - 0.25) * 0.5);
      _tmpColor.lerp(shadowCol, underT * 0.55);
    }
    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Builds a single curved, tapered 3D stylized anime hair ribbon/lock following a quadratic Bezier spine.
 * Thicker at scalp root, tapering gracefully to a fine pointed tip with root-to-tip shading.
 */
function createHairStrandGeometry(
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  baseWidth: number,
  baseThickness: number,
  hairHex: number,
  shadowHex: number,
  highlightHex: number,
  segments = 6,
): THREE.BufferGeometry {
  const v0 = new THREE.Vector3(...p0);
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);

  const curve = new THREE.QuadraticBezierCurve3(v0, v1, v2);
  const pts = curve.getPoints(segments);

  const baseCol = new THREE.Color(hairHex);
  const shadCol = new THREE.Color(shadowHex);
  const hiCol = new THREE.Color(highlightHex);

  const positions: number[] = [];
  const colors: number[] = [];

  const ringCount = segments + 1;
  // 4-point diamond/lens cross-section per ring: [left, outerRidge, right, innerBack]
  const rings: THREE.Vector3[][] = [];
  const ringColors: THREE.Color[] = [];

  const upHint = new THREE.Vector3(0, 1, 0);
  const altHint = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i < ringCount; i++) {
    const t = i / segments;
    const p = pts[i];
    const tan = curve.getTangent(t).normalize();
    const ref = Math.abs(tan.dot(upHint)) > 0.92 ? altHint : upHint;
    const side = new THREE.Vector3().crossVectors(tan, ref).normalize();
    const out = new THREE.Vector3().crossVectors(side, tan).normalize();

    // Ensure "out" points generally away from head center (0, 0, 0)
    if (out.dot(p) < 0) {
      out.negate();
      side.negate();
    }

    // Width swells slightly near root, then tapers cleanly to fine point at tip
    const wProfile = t < 0.2 ? 0.78 + t * 1.1 : Math.pow(Math.max(0.03, 1 - (t - 0.2) / 0.8), 0.72);
    const thProfile = Math.pow(Math.max(0.04, 1 - t * 0.94), 0.8);
    const w = baseWidth * wProfile * 0.5;
    const th = baseThickness * thProfile * 0.5;

    rings.push([
      p.clone().addScaledVector(side, -w),
      p.clone().addScaledVector(out, th * 1.15),
      p.clone().addScaledVector(side, w),
      p.clone().addScaledVector(out, -th * 0.55),
    ]);

    // Painterly root shadow -> luminous anime halo sheen around t=0.45 -> rich tip
    const c = shadCol.clone().lerp(baseCol, Math.min(1, t * 1.8));
    const sheen = Math.exp(-Math.pow((t - 0.38) / 0.22, 2));
    c.lerp(hiCol, sheen * 0.42);
    ringColors.push(c);
  }

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };

  for (let i = 0; i < segments; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    const c0 = ringColors[i];
    const c1 = ringColors[i + 1];
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      pushTri(r0[k], r0[kn], r1[kn], c0, c0, c1);
      pushTri(r0[k], r1[kn], r1[k], c0, c1, c1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an anatomical lofted torso/tunic shell from pelvis (y=0) to shoulder yoke (y=0.64)
 * with realistic tapered waist, ribcage, shoulder slope, and subtle gender silhouette.
 */
function buildLoftedTorsoGeometry(spec: CharacterVisualSpec): THREE.BufferGeometry {
  // Cross-section stations: [y, halfDepthX, halfWidthZ, frontChestBoostX, backBladeBoostX]
  const sW = spec.shoulderWidth * 0.5;
  const wW = spec.waistWidth * 0.5;
  const hW = spec.hipWidth * 0.5;
  const cD = spec.chestDepth * 0.5;

  const stations: Array<[number, number, number, number, number]> = [
    [-0.03, cD * 0.86, hW * 0.98, 0.0, 0.0],
    [0.06, cD * 0.84, hW * 0.94, 0.0, 0.005],
    [0.18, cD * 0.78, wW, 0.004, 0.004], // tailored waist
    [0.32, cD * 0.94, wW * 1.12, spec.isFemale ? 0.022 : 0.012, 0.01], // lower ribcage
    [0.46, cD * 1.04, sW * 0.92, spec.isFemale ? 0.036 : 0.024, 0.016], // chest / bust / pectoral plane
    [0.58, cD * 0.92, sW, 0.008, 0.012], // shoulder line
    [0.645, cD * 0.62, sW * 0.52, 0.0, 0.0], // trapezius / collar base
  ];

  const radialSegs = 16;
  const positions: number[] = [];
  const colors: number[] = [];

  const mainCol = new THREE.Color(spec.coatHex);
  const shadeCol = new THREE.Color(spec.coatShadeHex);
  const rings: THREE.Vector3[][] = [];
  const ringCols: THREE.Color[][] = [];

  for (let s = 0; s < stations.length; s++) {
    const [y, hx, hz, chestB, backB] = stations[s];
    const tY = s / (stations.length - 1);
    const ring: THREE.Vector3[] = [];
    const cols: THREE.Color[] = [];
    for (let k = 0; k < radialSegs; k++) {
      const a = (k / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a); // +1 front (+X), -1 back (-X)
      const sa = Math.sin(a); // ±1 sides (±Z)
      // Superellipse squared-off shoulders / soft organic ribcage
      const pow = 0.86;
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), pow);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), pow);
      let x = sx * hx;
      const z = sz * hz;
      if (ca > 0) x += Math.pow(ca, 2) * chestB;
      if (ca < 0) x -= Math.pow(-ca, 2) * backB;
      ring.push(new THREE.Vector3(x, y, z));

      // Subtle tailor seam & fold shading
      const c = shadeCol.clone().lerp(mainCol, 0.45 + tY * 0.55);
      // Slight under-arm and center-back seam shading
      const seam = Math.abs(sa) > 0.88 ? 0.9 : 1.0;
      c.multiplyScalar(seam);
      cols.push(c);
    }
    rings.push(ring);
    ringCols.push(cols);
  }

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };

  for (let s = 0; s < stations.length - 1; s++) {
    for (let k = 0; k < radialSegs; k++) {
      const kn = (k + 1) % radialSegs;
      pushTri(rings[s][k], rings[s + 1][k], rings[s + 1][kn], ringCols[s][k], ringCols[s + 1][k], ringCols[s + 1][kn]);
      pushTri(rings[s][k], rings[s + 1][kn], rings[s][kn], ringCols[s][k], ringCols[s + 1][kn], ringCols[s][kn]);
    }
  }
  // Cap top & bottom cleanly
  const topCenter = new THREE.Vector3(0, stations[stations.length - 1][0], 0);
  const botCenter = new THREE.Vector3(0, stations[0][0], 0);
  for (let k = 0; k < radialSegs; k++) {
    const kn = (k + 1) % radialSegs;
    pushTri(topCenter, rings[stations.length - 1][kn], rings[stations.length - 1][k], mainCol, mainCol, mainCol);
    pushTri(botCenter, rings[0][k], rings[0][kn], shadeCol, shadeCol, shadeCol);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a contoured rounded canvas field backpack (ZERO rectangular boxiness!):
 * uses smooth beveled ExtrudeGeometry for the main curved rucksack body, overhanging flap,
 * rounded side pockets, rolled bedroll/map tube, and contoured leather harness straps.
 */
function buildContouredBackpackParts(
  spec: CharacterVisualSpec,
  clothParts: THREE.BufferGeometry[],
  metalParts: THREE.BufferGeometry[],
): void {
  if (spec.packStyle === 'greatcoat_none') return;

  const isEngineer = spec.packStyle === 'engineer_ruck';
  const isLancer = spec.packStyle === 'lancer_blast';
  const isSlim = spec.packStyle === 'sniper_slim' || spec.packStyle === 'scout_light';

  const packW = isEngineer ? 0.3 : isSlim ? 0.24 : 0.27; // Z width (fits cleanly inside shoulders!)
  const packH = isEngineer ? 0.36 : isSlim ? 0.27 : 0.31; // Y height
  const packD = isEngineer ? 0.14 : isSlim ? 0.105 : 0.125; // X thickness
  const backX = -(spec.chestDepth * 0.5 + 0.015);
  const centerY = 0.41;

  // Rounded-rectangle 2D profile extruded with generous bevel -> sculpted soft canvas pack!
  const makeRoundedBody = (w: number, h: number, depth: number, bevel: number): THREE.BufferGeometry => {
    const hw = w * 0.5 - bevel;
    const hh = h * 0.5 - bevel;
    const r = Math.min(hw, hh) * 0.48;
    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hh);
    shape.lineTo(hw - r, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    shape.lineTo(hw, hh - r);
    shape.quadraticCurveTo(hw, hh, hw - r, hh);
    shape.lineTo(-hw + r, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    shape.lineTo(-hw, -hh + r);
    shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

    const ext = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.01, depth - bevel * 2),
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 6,
    });
    ext.center();
    // Rotate so Z-width runs along world Z and thickness runs along world -X
    ext.rotateY(Math.PI / 2);
    return ext;
  };

  // Main contoured rucksack body
  const mainPackHex = isLancer ? spec.steelHex : spec.packCanvasHex;
  clothParts.push(
    preparePart(makeRoundedBody(packW, packH, packD, 0.024), mainPackHex, {
      pos: [backX - packD * 0.45, centerY, 0],
      rot: [0, 0, -0.05], // gently follows upper back contour
      aoBottom: 0.22,
    }),
  );

  // Draped overhanging curved top flap
  const flapHex = spec.packStyle === 'officer_satchel' ? spec.leatherHex : mainPackHex;
  clothParts.push(
    preparePart(makeRoundedBody(packW * 1.04, packH * 0.36, packD * 0.82, 0.02), flapHex, {
      pos: [backX - packD * 0.62, centerY + packH * 0.31, 0],
      rot: [0, 0, -0.14],
      shadeBottomHex: spec.leatherHex,
    }),
  );

  // Dual vertical dark leather closing straps + brass roller buckles on back of pack
  for (const side of [-1, 1]) {
    const zOff = side * packW * 0.28;
    clothParts.push(
      preparePart(new THREE.BoxGeometry(0.022, packH * 0.88, 0.032), spec.leatherHex, {
        pos: [backX - packD * 0.96, centerY + 0.01, zOff],
        rot: [0, 0, -0.05],
      }),
    );
    metalParts.push(
      preparePart(new THREE.BoxGeometry(0.028, 0.034, 0.044), spec.brassHex, {
        pos: [backX - packD * 0.98, centerY + packH * 0.08, zOff],
      }),
    );
  }

  // Twin rounded side utility pouches
  if (!isSlim) {
    for (const side of [-1, 1]) {
      clothParts.push(
        preparePart(makeRoundedBody(0.072, packH * 0.48, packD * 0.68, 0.014), spec.leatherHex, {
          pos: [backX - packD * 0.42, centerY - 0.04, side * (packW * 0.52 + 0.02)],
        }),
      );
    }
  }

  // Neatly strapped rolled wool blanket / tactical map tube under pack (with twin leather loops!)
  const rollRadius = isSlim ? 0.036 : 0.044;
  const rollLen = packW * 1.08;
  const rollY = spec.packStyle === 'officer_satchel' ? centerY + packH * 0.56 : centerY - packH * 0.56;
  const rollX = backX - packD * 0.48;
  clothParts.push(
    preparePart(new THREE.CylinderGeometry(rollRadius, rollRadius, rollLen, 10), spec.pipingHex, {
      pos: [rollX, rollY, 0],
      rot: [Math.PI / 2, 0, 0],
      aoBottom: 0.2,
    }),
  );
  for (const side of [-1, 1]) {
    clothParts.push(
      preparePart(new THREE.TorusGeometry(rollRadius + 0.006, 0.008, 6, 12), spec.leatherHex, {
        pos: [rollX, rollY, side * rollLen * 0.28],
        rot: [0, Math.PI / 2, 0],
      }),
    );
  }

  // Ergonomic leather shoulder harness straps looping over clavicles to front belt
  const strapHalfZ = spec.shoulderWidth * 0.29;
  for (const side of [-1, 1]) {
    const z = side * strapHalfZ;
    // Top shoulder arch
    clothParts.push(
      preparePart(new THREE.BoxGeometry(spec.chestDepth * 1.08, 0.022, 0.038), spec.leatherHex, {
        pos: [-0.01, 0.615, z],
      }),
    );
    // Front vertical suspender down to belt
    clothParts.push(
      preparePart(new THREE.BoxGeometry(0.022, 0.42, 0.036), spec.leatherHex, {
        pos: [spec.chestDepth * 0.52 + 0.012, 0.39, z * 0.94],
        rot: [0, 0, -0.06],
      }),
    );
    // Chest harness brass buckle
    metalParts.push(
      preparePart(new THREE.BoxGeometry(0.028, 0.032, 0.046), spec.brassHex, {
        pos: [spec.chestDepth * 0.53 + 0.016, 0.43, z * 0.94],
      }),
    );
  }

  // Class-specific pack accoutrements
  if (isEngineer) {
    // Radio whip antenna, brass wrench & oil canister neatly lashed to pack
    metalParts.push(
      preparePart(new THREE.CylinderGeometry(0.006, 0.01, 0.62, 6), spec.steelHex, {
        pos: [backX - packD * 0.6, centerY + 0.44, 0.11],
      }),
      preparePart(new THREE.BoxGeometry(0.024, 0.28, 0.055), spec.brassHex, {
        pos: [backX - packD * 1.05, centerY, -0.06],
        rot: [0.22, 0, 0],
      }),
    );
    clothParts.push(
      preparePart(new THREE.CylinderGeometry(0.038, 0.038, 0.16, 8), spec.accentHex, {
        pos: [backX - packD * 0.55, centerY - 0.02, 0.18],
      }),
    );
  } else if (isLancer) {
    // Angled spare anti-tank shell cylinder strapped along pack side
    metalParts.push(
      preparePart(new THREE.CylinderGeometry(0.042, 0.046, 0.34, 10), spec.brassHex, {
        pos: [backX - packD * 0.82, centerY + 0.06, -0.15],
        rot: [0.16, 0, 0],
      }),
      preparePart(new THREE.ConeGeometry(0.042, 0.12, 10), spec.steelHex, {
        pos: [backX - packD * 0.82, centerY + 0.28, -0.19],
        rot: [0.16, 0, 0],
      }),
    );
  } else if (spec.packStyle === 'scout_light') {
    // Compact canteen & compass pouch at lower pack rim
    metalParts.push(
      preparePart(new THREE.CylinderGeometry(0.042, 0.044, 0.11, 10), spec.steelHex, {
        pos: [backX - packD * 0.72, centerY - 0.14, 0.12],
      }),
    );
  }
}

/**
 * Resolves exact character-specific visual specification aligned with each hero's portrait
 * and honoring equipped CHARACTER_SKINS overrides.
 */
function resolveCharacterSpec(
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

  // Base defaults by faction & class
  let spec: CharacterVisualSpec = {
    isFemale: characterId === 'alisa' || characterId === 'elena' || characterId === 'martha' || Boolean(isValkyria),
    isOfficer: unitClass === 'commander' || characterId === 'viktor' || characterId === 'elena',
    shoulderWidth: 0.48,
    waistWidth: 0.31,
    hipWidth: 0.35,
    chestDepth: 0.23,
    skinHex: 0xf4d8c0,
    blushHex: 0xe39e8c,
    hairHex: 0x3b2d24,
    hairShadowHex: 0x221812,
    hairHighlightHex: 0x614b3c,
    eyeHex: 0x4b6e88,
    coatHex: faction === 'ardenna' ? 0x466d91 : 0x302b32,
    coatShadeHex: faction === 'ardenna' ? 0x2c4a69 : 0x1d1a1f,
    pipingHex: faction === 'ardenna' ? 0xe8e0cf : 0xa82e32,
    trouserHex: faction === 'ardenna' ? 0x283546 : 0x222026,
    leatherHex: 0x5c3a23,
    packCanvasHex: faction === 'ardenna' ? 0x857459 : 0x4a443e,
    brassHex: 0xd9b35f,
    steelHex: 0x4b535e,
    accentHex: faction === 'ardenna' ? 0xc8a45c : 0xb22c30,
    hairStyle: faction === 'imperial' ? 'imperial_helm' : 'ardenna_cap',
    hasScarf: false,
    hasCapelet: false,
    hasLeftPauldron: unitClass === 'lancer',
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

  // Portrait-faithful hero tailoring!
  if (isValkyria) {
    spec = {
      ...spec,
      isFemale: true,
      shoulderWidth: 0.41,
      waistWidth: 0.25,
      hipWidth: 0.33,
      chestDepth: 0.21,
      skinHex: 0xf7e4d8,
      hairHex: 0xc2c8dc,
      hairShadowHex: 0x7b84a4,
      hairHighlightHex: 0xeef4ff,
      eyeHex: 0x42d4ff,
      coatHex: 0x261d40,
      coatShadeHex: 0x161029,
      pipingHex: 0x7ae8ff,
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
    // Viktor Arden — Reference Hero matching portrait_commander_1796548941267.jpg
    spec = {
      ...spec,
      isFemale: false,
      isOfficer: true,
      shoulderWidth: 0.49,
      waistWidth: 0.31,
      hipWidth: 0.35,
      chestDepth: 0.235,
      skinHex: 0xf2d6be,
      blushHex: 0xdfa28f,
      hairHex: 0x5b3f2e, // rich layered chestnut-brown
      hairShadowHex: 0x352217,
      hairHighlightHex: 0x866149,
      eyeHex: 0x62859c, // cool steel-blue eyes
      coatHex: 0x6386a6, // pale powder-blue double-breasted officer tunic
      coatShadeHex: 0x3d5c7a,
      pipingHex: 0xe8e2d5,
      trouserHex: 0x2b3b4e,
      leatherHex: 0x6b4123, // warm saddle brown Sam Browne strap & boots
      packCanvasHex: 0x7e6d56,
      brassHex: 0xdcb968,
      accentHex: 0xd4b26a,
      hairStyle: 'viktor_layered',
      hasScarf: false,
      hasCapelet: false,
      packStyle: 'officer_satchel',
      coatLength: 'mid_coat',
      collarStyle: 'mandarin',
    };
  } else if (characterId === 'alisa') {
    // Alisa Moreau — matching portrait_scout_1796548943772.jpg
    spec = {
      ...spec,
      isFemale: true,
      isOfficer: false,
      shoulderWidth: 0.4,
      waistWidth: 0.245,
      hipWidth: 0.325,
      chestDepth: 0.21,
      skinHex: 0xf6dac4,
      blushHex: 0xe79886,
      hairHex: 0xa65429, // warm auburn-copper ponytail
      hairShadowHex: 0x693114,
      hairHighlightHex: 0xd47d48,
      eyeHex: 0xa46224, // warm amber eyes
      coatHex: 0x4d7496, // slate-blue scout tunic with crisp cream piping
      coatShadeHex: 0x314e6b,
      pipingHex: 0xf0eadc,
      trouserHex: 0x2c3747,
      leatherHex: 0x694228,
      packCanvasHex: 0x9c8b6d,
      accentHex: 0xa33236, // signature crimson knit scarf!
      hairStyle: 'alisa_ponytail',
      hasScarf: true,
      packStyle: 'scout_light',
      coatLength: 'short_tunic',
      collarStyle: 'folded_piped',
    };
  } else if (characterId === 'roland') {
    // Roland Kraus — matching portrait_lancer_1796548943415.jpg
    spec = {
      ...spec,
      isFemale: false,
      isOfficer: false,
      shoulderWidth: 0.55,
      waistWidth: 0.36,
      hipWidth: 0.39,
      chestDepth: 0.27,
      skinHex: 0xebc9ae,
      blushHex: 0xd0927c,
      hairHex: 0x2e2824, // short dark charcoal tousled hair
      hairShadowHex: 0x191513,
      hairHighlightHex: 0x4d433d,
      eyeHex: 0x524234,
      coatHex: 0x485b59, // weathered olive-slate heavy trench coat
      coatShadeHex: 0x2d3a39,
      pipingHex: 0x9aa095,
      trouserHex: 0x293033,
      leatherHex: 0x523420,
      packCanvasHex: 0x5d584e,
      steelHex: 0x5d6a75, // forged battleship-plate steel pauldron
      accentHex: 0x3a4347,
      hairStyle: 'roland_short',
      hasScarf: true,
      hasLeftPauldron: true,
      packStyle: 'lancer_blast',
      coatLength: 'long_greatcoat',
      collarStyle: 'storm_upturned',
    };
  } else if (characterId === 'elena') {
    // Elena von Stein — matching portrait_sniper_1796548943228.jpg
    spec = {
      ...spec,
      isFemale: true,
      isOfficer: true,
      shoulderWidth: 0.41,
      waistWidth: 0.245,
      hipWidth: 0.325,
      chestDepth: 0.21,
      skinHex: 0xf7dfd0,
      blushHex: 0xe69f94,
      hairHex: 0xd8dde2, // platinum silver-white hair + low bun
      hairShadowHex: 0x99a2ad,
      hairHighlightHex: 0xf5f8fb,
      eyeHex: 0x379c80, // piercing emerald-teal eyes
      coatHex: 0x4c5c73, // dark indigo-slate tailored sniper coat
      coatShadeHex: 0x2e394a,
      pipingHex: 0xd9b864, // gold laurel trim
      trouserHex: 0x232a36,
      leatherHex: 0x4c3728,
      packCanvasHex: 0x5a5e63,
      accentHex: 0xbaa890, // taupe cravat
      hairStyle: 'elena_bun',
      hasScarf: false,
      hasCapelet: true,
      packStyle: 'sniper_slim',
      coatLength: 'mid_coat',
      collarStyle: 'mandarin',
    };
  } else if (characterId === 'martha') {
    // Martha Keller — Engineer with chestnut bob & forehead brass goggles
    spec = {
      ...spec,
      isFemale: true,
      isOfficer: false,
      shoulderWidth: 0.42,
      waistWidth: 0.265,
      hipWidth: 0.34,
      chestDepth: 0.215,
      skinHex: 0xf4d6be,
      blushHex: 0xe59c88,
      hairHex: 0x693f2b,
      hairShadowHex: 0x3d2216,
      hairHighlightHex: 0x946146,
      eyeHex: 0x6d482b,
      coatHex: 0x4c6f89,
      coatShadeHex: 0x2f495d,
      pipingHex: 0xeadfc8,
      trouserHex: 0x2c3a46,
      leatherHex: 0x643e23,
      packCanvasHex: 0x8a795d,
      accentHex: 0xc97b3a,
      hairStyle: 'martha_goggles',
      hasScarf: false,
      packStyle: 'engineer_ruck',
      coatLength: 'short_tunic',
      collarStyle: 'folded_piped',
    };
  } else if (faction === 'imperial' && (unitClass === 'commander' || characterId?.includes('falken') || characterId?.includes('boss'))) {
    // Imperial Officer / General Maximilian von Falken — matching portrait_antagonist_1796548944401.jpg
    spec = {
      ...spec,
      isFemale: false,
      isOfficer: true,
      shoulderWidth: 0.51,
      waistWidth: 0.31,
      hipWidth: 0.35,
      chestDepth: 0.24,
      skinHex: 0xf0d6c2,
      blushHex: 0xd69f90,
      hairHex: 0xdcd7ca, // slicked pale platinum-blond
      hairShadowHex: 0x9b9588,
      hairHighlightHex: 0xf4f1e8,
      eyeHex: 0x7ba0b8, // icy steel-blue
      coatHex: 0x26252a, // charcoal-black imperial greatcoat
      coatShadeHex: 0x151418,
      pipingHex: 0xdcb458, // ornate gold embroidery
      trouserHex: 0x1c1b20,
      leatherHex: 0x201c1c,
      packCanvasHex: 0x353236,
      accentHex: 0x9c2428, // dramatic crimson inner collar/lapel
      hairStyle: 'imperial_officer',
      hasScarf: false,
      packStyle: 'greatcoat_none',
      coatLength: 'long_greatcoat',
      collarStyle: 'high_crimson',
    };
  } else if (faction === 'imperial') {
    // Imperial Rank-and-File Soldier
    spec = {
      ...spec,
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

  // Honor equipped Ardenna CHARACTER_SKINS overrides
  if (customSkin) {
    spec.coatHex = customSkin.coatHex;
    spec.coatShadeHex = new THREE.Color(customSkin.coatHex).multiplyScalar(0.68).getHex();
    spec.pipingHex = customSkin.lapelHex;
    spec.leatherHex = customSkin.leatherHex;
    spec.brassHex = customSkin.trimHex;
    spec.accentHex = customSkin.accentHex;
  }

  return spec;
}

/**
 * Builds sculpted anatomical legs & laced combat boots matching SOLDIER_LEG_METRICS exactly:
 * Hip pivot y = 1.06, Knee offset = -0.48, Ankle offset = -0.46, Boot sole below ankle = -0.12.
 */
function buildSculptedLeg(
  spec: CharacterVisualSpec,
  zOffset: number,
  clothMat: THREE.MeshStandardMaterial,
  metalMat: THREE.MeshStandardMaterial,
): { legPivot: THREE.Group; kneePivot: THREE.Group; anklePivot: THREE.Group } {
  const legPivot = new THREE.Group();
  legPivot.position.set(0, SOLDIER_LEG_METRICS.hipHeight, zOffset);

  const thighLen = SOLDIER_LEG_METRICS.thighLength; // 0.48
  const shinLen = SOLDIER_LEG_METRICS.shinLength; // 0.46
  const soleOff = SOLDIER_LEG_METRICS.ankleToSole; // 0.12

  const slim = spec.isFemale ? 0.86 : 1.0;

  // Sculpted thigh (slightly fuller at hip/riding-breeches, tapering cleanly into knee)
  const thighParts: THREE.BufferGeometry[] = [
    preparePart(new THREE.CylinderGeometry(0.1 * slim, 0.08 * slim, thighLen * 0.96, 12), spec.trouserHex, {
      pos: [0, -thighLen * 0.48, 0],
      scale: [1.05, 1, 0.94],
    }),
    // Knee cap articulation guard/fabric fold
    preparePart(new THREE.SphereGeometry(0.078 * slim, 10, 8), spec.trouserHex, {
      pos: [0.008, -thighLen, 0],
      scale: [1.02, 0.95, 0.92],
    }),
  ];
  const thighMesh = new THREE.Mesh(mergeColorParts(thighParts), clothMat);
  thighMesh.castShadow = true;
  legPivot.add(thighMesh);

  // Knee pivot -> sculpted calf + tall laced leather boot shaft / gaiter
  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -thighLen, 0);

  const shinClothParts: THREE.BufferGeometry[] = [
    // Upper calf / trouser-to-boot transition
    preparePart(new THREE.CylinderGeometry(0.078 * slim, 0.072 * slim, shinLen * 0.34, 12), spec.isFemale ? spec.pipingHex : spec.trouserHex, {
      pos: [0, -shinLen * 0.16, 0],
    }),
    // Tall contoured leather boot cuff & shaft
    preparePart(new THREE.CylinderGeometry(0.076 * slim, 0.062 * slim, shinLen * 0.72, 12), spec.leatherHex, {
      pos: [0, -shinLen * 0.65, 0],
      aoBottom: 0.22,
    }),
    // Turned boot top collar rim
    preparePart(new THREE.TorusGeometry(0.076 * slim, 0.011, 6, 12), spec.leatherHex, {
      pos: [0, -shinLen * 0.3, 0],
      rot: [Math.PI / 2, 0, 0],
    }),
  ];
  const shinMesh = new THREE.Mesh(mergeColorParts(shinClothParts), clothMat);
  shinMesh.castShadow = true;
  kneePivot.add(shinMesh);

  // Boot strap brass buckle at upper calf
  const bootBuckle = new THREE.Mesh(
    preparePart(new THREE.BoxGeometry(0.022, 0.022, 0.022), spec.brassHex, {
      pos: [0, -shinLen * 0.34, Math.sign(zOffset) * 0.078 * slim],
    }),
    metalMat,
  );
  kneePivot.add(bootBuckle);

  // Ankle pivot -> contoured multi-part combat boot (heel, sole, rounded toe box, tongue)
  const anklePivot = new THREE.Group();
  anklePivot.position.set(0, -shinLen, 0);

  const bootParts: THREE.BufferGeometry[] = [
    // Boot heel & sole block (bottom at y = -soleOff = -0.12)
    preparePart(new THREE.BoxGeometry(0.24, 0.036, 0.125 * slim), 0x1e1612, {
      pos: [0.045, -soleOff + 0.018, 0],
    }),
    // Instep & ankle collar
    preparePart(new THREE.CylinderGeometry(0.064 * slim, 0.068 * slim, 0.09, 10), spec.leatherHex, {
      pos: [-0.005, -soleOff + 0.075, 0],
    }),
    // Rounded sculpted toe cap extending forward (+X)
    preparePart(new THREE.SphereGeometry(0.064 * slim, 10, 8), spec.leatherHex, {
      pos: [0.115, -soleOff + 0.056, 0],
      scale: [1.35, 0.72, 0.96],
    }),
    // Mid-foot bridge connecting instep to toe cap
    preparePart(new THREE.BoxGeometry(0.13, 0.075, 0.115 * slim), spec.leatherHex, {
      pos: [0.055, -soleOff + 0.064, 0],
    }),
  ];
  const bootMesh = new THREE.Mesh(mergeColorParts(bootParts), clothMat);
  bootMesh.castShadow = true;
  anklePivot.add(bootMesh);

  kneePivot.add(anklePivot);
  legPivot.add(kneePivot);
  return { legPivot, kneePivot, anklePivot };
}

/**
 * Builds sculpted anatomical arm + turned sleeve cuff + gloved hand with thumb.
 */
function buildSculptedArm(
  spec: CharacterVisualSpec,
  side: 1 | -1, // +1 left (+Z), -1 right (-Z)
  clothMat: THREE.MeshStandardMaterial,
  metalMat: THREE.MeshStandardMaterial,
): { armPivot: THREE.Group; elbowPivot: THREE.Group } {
  const armPivot = new THREE.Group();
  const shoulderZ = side * (spec.shoulderWidth * 0.5 + 0.02);
  armPivot.position.set(0.02, 0.56, shoulderZ);

  const slim = spec.isFemale ? 0.85 : 1.0;

  // Natural relaxed tactical ready pose: upper arm angles downward & slightly forward from shoulder
  const upperParts: THREE.BufferGeometry[] = [
    preparePart(new THREE.SphereGeometry(0.068 * slim, 10, 8), spec.coatHex, {
      pos: [0.005, 0, -side * 0.014],
      scale: [1.04, 1.04, 0.94],
    }),
    // Upper sleeve angled downward (-Y) and gently forward (+X)
    preparePart(new THREE.CylinderGeometry(0.062 * slim, 0.052 * slim, 0.27, 10), spec.coatHex, {
      pos: [0.058, -0.11, -side * 0.018],
      rot: [side * 0.08, side * -0.1, 0.44],
    }),
    // Elbow joint sleeve fold
    preparePart(new THREE.SphereGeometry(0.052 * slim, 8, 6), spec.coatShadeHex, {
      pos: [0.115, -0.22, -side * 0.032],
    }),
    // Piping stripe along outer upper sleeve
    preparePart(new THREE.BoxGeometry(0.014, 0.22, 0.012), spec.pipingHex, {
      pos: [0.056, -0.11, side * (0.048 * slim - 0.014)],
      rot: [side * 0.08, 0, 0.44],
    }),
  ];
  const upperMesh = new THREE.Mesh(mergeColorParts(upperParts), clothMat);
  upperMesh.castShadow = true;
  armPivot.add(upperMesh);

  // Elbow pivot at natural anatomical elbow drop -> forearm reaches smoothly forward/inward to cradle weapon
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0.115, -0.22, -side * 0.032);

  const forearmParts: THREE.BufferGeometry[] = [
    preparePart(new THREE.CylinderGeometry(0.051 * slim, 0.044 * slim, 0.23, 10), spec.coatHex, {
      pos: [0.105, 0.025, -side * 0.048],
      rot: [0, side * -0.38, -Math.PI / 2 + 0.22],
    }),
    // Turned uniform cuff with crisp piping
    preparePart(new THREE.CylinderGeometry(0.052 * slim, 0.05 * slim, 0.052, 10), spec.coatShadeHex, {
      pos: [0.19, 0.046, -side * 0.082],
      rot: [0, side * -0.38, -Math.PI / 2 + 0.22],
    }),
    preparePart(new THREE.TorusGeometry(0.051 * slim, 0.008, 6, 10), spec.pipingHex, {
      pos: [0.168, 0.04, -side * 0.074],
      rot: [0, Math.PI / 2 - side * 0.38, 0.22],
    }),
    // Sculpted leather-gloved palm
    preparePart(new THREE.BoxGeometry(0.082, 0.052 * slim, 0.062 * slim), spec.leatherHex, {
      pos: [0.245, 0.055, -side * 0.102],
      rot: [0, side * -0.3, 0.12],
    }),
    // Curled fingers gripping stock/forend
    preparePart(new THREE.CylinderGeometry(0.024 * slim, 0.022 * slim, 0.06 * slim, 8), spec.leatherHex, {
      pos: [0.28, 0.05, -side * 0.114],
      rot: [Math.PI / 2, 0, side * -0.3],
    }),
    // Distinct thumb
    preparePart(new THREE.CylinderGeometry(0.014 * slim, 0.013 * slim, 0.044 * slim, 6), spec.leatherHex, {
      pos: [0.252, 0.08, -side * 0.086],
      rot: [0, 0, -0.5],
    }),
  ];
  const forearmMesh = new THREE.Mesh(mergeColorParts(forearmParts), clothMat);
  forearmMesh.castShadow = true;
  elbowPivot.add(forearmMesh);

  // Brass cuff button
  const cuffBtn = new THREE.Mesh(
    preparePart(new THREE.SphereGeometry(0.009, 6, 6), spec.brassHex, {
      pos: [0.19, 0.036, side * (0.048 * slim) - side * 0.082],
    }),
    metalMat,
  );
  elbowPivot.add(cuffBtn);

  armPivot.add(elbowPivot);
  return { armPivot, elbowPivot };
}

/**
 * Builds the sculpted head, expressive animated eyes/eyelids/brows/mouth,
 * individual character hairstyle (curved tapered 3D strands), and dynamic hair swing groups.
 */
function buildHeadAndHair(
  spec: CharacterVisualSpec,
  clothMat: THREE.MeshStandardMaterial,
  metalMat: THREE.MeshStandardMaterial,
): {
  headGroup: THREE.Group;
  eyeLeft: THREE.Object3D;
  eyeRight: THREE.Object3D;
  eyelidLeft: THREE.Object3D;
  eyelidRight: THREE.Object3D;
  browLeft: THREE.Object3D;
  browRight: THREE.Object3D;
  mouthMesh: THREE.Object3D;
  hairSwingGroups: THREE.Object3D[];
} {
  // Head pivots cleanly at top of neck (upperBody y = 0.72 -> world 1.78m)
  const headGroup = new THREE.Group();
  headGroup.position.set(0.01, 0.72, 0);

  const headCenterY = 0.19; // head spans local y = 0.03..0.35 -> world 1.81..2.13m (hair top ~2.18-2.22m = 7.1 heads!)

  // 1) Sculpted anatomical head + sculpted left/right ears
  const headParts: THREE.BufferGeometry[] = [
    buildSculptedHeadGeometry(spec.isFemale, spec.skinHex, spec.blushHex),
  ];
  for (const side of [-1, 1]) {
    headParts.push(
      preparePart(new THREE.SphereGeometry(0.026, 8, 6), spec.skinHex, {
        pos: [-0.012, -0.008, side * (spec.isFemale ? 0.122 : 0.13)],
        rot: [0, side * 0.25, -0.15],
        scale: [0.75, 1.35, 0.48],
        shadeBottomHex: spec.blushHex,
      }),
    );
  }
  const headMesh = new THREE.Mesh(mergeColorParts(headParts), clothMat);
  headMesh.position.set(0.006, headCenterY, 0);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // 2) Expressive Layered Anime Eyes (Sclera + Colored Iris + Pupil + Catchlight + Lash Arch)
  const eyeY = headCenterY + 0.01;
  const eyeX = 0.126;
  const eyeHalfZ = spec.isFemale ? 0.044 : 0.046;

  const makeEye = (side: 1 | -1) => {
    // Sclera & upper lash frame fixed to skull
    const frameParts: THREE.BufferGeometry[] = [
      preparePart(new THREE.SphereGeometry(0.022, 10, 8), 0xf8f6f2, {
        pos: [0, 0, 0],
        scale: [0.42, spec.isFemale ? 1.05 : 0.82, 1.08],
      }),
      // Crisp dark upper eyelash arch
      preparePart(new THREE.BoxGeometry(0.012, 0.007, 0.048), 0x1d1614, {
        pos: [0.007, spec.isFemale ? 0.018 : 0.014, 0],
        rot: [side * -0.1, 0, 0],
      }),
    ];
    const frameMesh = new THREE.Mesh(mergeColorParts(frameParts), clothMat);
    frameMesh.position.set(eyeX, eyeY, side * eyeHalfZ);
    frameMesh.rotation.y = side * -0.22;
    headGroup.add(frameMesh);

    // Animated iris/pupil/catchlight group for subtle eye saccades
    const eyePivot = new THREE.Group();
    eyePivot.position.set(eyeX + 0.006, eyeY, side * eyeHalfZ);
    eyePivot.rotation.y = side * -0.22;
    const irisParts: THREE.BufferGeometry[] = [
      preparePart(new THREE.SphereGeometry(spec.isFemale ? 0.0155 : 0.0135, 10, 8), spec.eyeHex, {
        scale: [0.35, 1.12, 0.96],
      }),
      preparePart(new THREE.SphereGeometry(0.0078, 8, 6), 0x141318, {
        pos: [0.004, 0, 0],
        scale: [0.35, 1.05, 0.92],
      }),
      // Crisp white anime catchlight
      preparePart(new THREE.SphereGeometry(0.0042, 6, 6), 0xffffff, {
        pos: [0.006, 0.006, side * 0.004],
      }),
    ];
    eyePivot.add(new THREE.Mesh(mergeColorParts(irisParts), clothMat));
    headGroup.add(eyePivot);

    // Animated upper eyelid for natural blinking
    const lidPivot = new THREE.Group();
    lidPivot.position.set(eyeX + 0.009, eyeY + 0.022, side * eyeHalfZ);
    lidPivot.rotation.y = side * -0.22;
    const lidMesh = new THREE.Mesh(
      preparePart(new THREE.BoxGeometry(0.014, 0.036, 0.052), spec.skinHex, {
        pos: [0, -0.018, 0],
      }),
      clothMat,
    );
    lidPivot.add(lidMesh);
    lidPivot.scale.y = 0.05; // open by default; animated 0.05 -> 1.0 on blink!
    headGroup.add(lidPivot);

    // Animated expressive eyebrow
    const browPivot = new THREE.Group();
    browPivot.position.set(eyeX + 0.009, eyeY + (spec.isFemale ? 0.035 : 0.03), side * eyeHalfZ);
    browPivot.rotation.y = side * -0.22;
    const browMesh = new THREE.Mesh(
      preparePart(new THREE.BoxGeometry(0.009, spec.isFemale ? 0.007 : 0.011, 0.048), spec.hairShadowHex),
      clothMat,
    );
    browPivot.add(browMesh);
    headGroup.add(browPivot);

    return { eyePivot, lidPivot, browPivot };
  };

  const leftEye = makeEye(1);
  const rightEye = makeEye(-1);

  // 3) Articulated Mouth (supports expression & simple lip-sync!)
  const mouthMesh = new THREE.Mesh(
    preparePart(new THREE.BoxGeometry(0.01, 0.008, spec.isFemale ? 0.036 : 0.044), spec.isFemale ? 0xc4746a : 0xa36c5c),
    clothMat,
  );
  mouthMesh.position.set(0.132, headCenterY - 0.068, 0);
  headGroup.add(mouthMesh);

  // 4) Character-Specific Sculpted 3D Hair & Dynamic Swing Strands
  const hairStaticParts: THREE.BufferGeometry[] = [];
  const headMetalParts: THREE.BufferGeometry[] = [];
  const hairSwingGroups: THREE.Object3D[] = [];

  const addStrand = (
    target: THREE.BufferGeometry[],
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    w: number,
    th: number,
    segs = 6,
  ) => {
    target.push(
      createHairStrandGeometry(
        p0,
        p1,
        p2,
        w,
        th,
        spec.hairHex,
        spec.hairShadowHex,
        spec.hairHighlightHex,
        segs,
      ),
    );
  };

  // Sculpted hair cap hugging upper/back cranium cleanly (never clips face!)
  if (spec.hairStyle !== 'imperial_helm') {
    hairStaticParts.push(
      preparePart(new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), spec.hairHex, {
        pos: [-0.014, headCenterY + 0.022, 0],
        rot: [0, 0, 0.24],
        scale: [1.02, 1.05, 0.94],
        shadeBottomHex: spec.hairShadowHex,
      }),
    );
  }

  if (spec.hairStyle === 'viktor_layered') {
    // Viktor Arden: layered medium chestnut hair, off-center parted sweeping bangs, face-framing side locks, and nape layers
    // Sweeping parted bangs
    addStrand(hairStaticParts, [0.04, headCenterY + 0.145, 0.02], [0.135, headCenterY + 0.11, 0.085], [0.115, headCenterY - 0.035, 0.118], 0.062, 0.036);
    addStrand(hairStaticParts, [0.05, headCenterY + 0.142, -0.01], [0.142, headCenterY + 0.105, -0.07], [0.12, headCenterY - 0.025, -0.112], 0.064, 0.036);
    addStrand(hairStaticParts, [0.06, headCenterY + 0.14, 0.015], [0.146, headCenterY + 0.095, 0.028], [0.138, headCenterY + 0.02, 0.048], 0.034, 0.022);
    addStrand(hairStaticParts, [0.05, headCenterY + 0.14, -0.02], [0.144, headCenterY + 0.095, -0.015], [0.134, headCenterY + 0.015, -0.035], 0.032, 0.022);

    // Crown layered volume sweeping back
    for (let i = -3; i <= 3; i++) {
      const z = i * 0.038;
      const sideLift = 1 - Math.abs(i) * 0.1;
      addStrand(
        hairStaticParts,
        [0.02, headCenterY + 0.15 * sideLift, z * 0.7],
        [-0.12, headCenterY + 0.12 * sideLift, z * 1.08],
        [-0.165, headCenterY - 0.05, z * 1.05],
        0.068,
        0.042,
      );
    }

    // Dynamic nape & side locks (sway gently with movement and breeze!)
    const napePivot = new THREE.Group();
    napePivot.position.set(-0.095, headCenterY - 0.01, 0);
    const napeParts: THREE.BufferGeometry[] = [
      // Lush inner nape hair base so hair looks full and painterly from behind
      preparePart(new THREE.CylinderGeometry(0.115, 0.098, 0.16, 12, 1, false, Math.PI * 0.45, Math.PI * 1.1), spec.hairShadowHex, {
        pos: [-0.005, -0.055, 0],
        rot: [0, 0, -0.14],
      }),
    ];
    for (let i = -3; i <= 3; i++) {
      const z = i * 0.036;
      const len = i % 2 === 0 ? -0.185 : -0.155;
      addStrand(
        napeParts,
        [0.01, 0.045, z * 0.88],
        [-0.05, -0.055, z * 1.06],
        [-0.068, len, z * 1.12],
        0.062,
        0.038,
        5,
      );
    }
    const napeMesh = new THREE.Mesh(mergeColorParts(napeParts), clothMat);
    napeMesh.castShadow = true;
    napePivot.add(napeMesh);
    headGroup.add(napePivot);
    hairSwingGroups.push(napePivot);

    // Subtle side temple strands that sway slightly
    for (const side of [-1, 1]) {
      const sidePivot = new THREE.Group();
      sidePivot.position.set(0.05, headCenterY + 0.06, side * 0.115);
      const sParts: THREE.BufferGeometry[] = [];
      addStrand(
        sParts,
        [0, 0.02, 0],
        [0.032, -0.06, side * 0.022],
        [0.018, -0.15, side * 0.012],
        0.044,
        0.026,
        5,
      );
      sidePivot.add(new THREE.Mesh(mergeColorParts(sParts), clothMat));
      headGroup.add(sidePivot);
      hairSwingGroups.push(sidePivot);
    }
  } else if (spec.hairStyle === 'alisa_ponytail') {
    // Alisa Moreau: warm auburn feathered bangs, cheek strands + lively high swinging ponytail with cream ribbon!
    for (let i = -2; i <= 2; i++) {
      const z = i * 0.032;
      addStrand(
        hairStaticParts,
        [0.04, headCenterY + 0.14, z * 0.6],
        [0.142, headCenterY + 0.095, z * 0.95],
        [0.136, headCenterY + 0.025, z * 1.12 + 0.012],
        0.042,
        0.026,
      );
    }
    // Side locks framing cheeks
    for (const side of [-1, 1]) {
      addStrand(
        hairStaticParts,
        [0.03, headCenterY + 0.11, side * 0.1],
        [0.095, headCenterY - 0.01, side * 0.125],
        [0.075, headCenterY - 0.14, side * 0.105],
        0.046,
        0.028,
      );
    }
    // Swept back crown strands gathering into ponytail base
    for (let i = -2; i <= 2; i++) {
      addStrand(
        hairStaticParts,
        [0.0, headCenterY + 0.12, i * 0.04],
        [-0.11, headCenterY + 0.11, i * 0.03],
        [-0.155, headCenterY + 0.08, i * 0.012],
        0.055,
        0.032,
      );
    }

    // Dynamic High Ponytail + Flowing Cream Ribbon!
    const ponyPivot = new THREE.Group();
    ponyPivot.position.set(-0.15, headCenterY + 0.085, 0);
    const ponyParts: THREE.BufferGeometry[] = [];
    // Ribbon knot band
    ponyParts.push(
      preparePart(new THREE.TorusGeometry(0.038, 0.014, 6, 12), spec.pipingHex, {
        pos: [0, 0, 0],
        rot: [0, Math.PI / 2, 0.2],
      }),
    );
    // 7 lush layered swinging auburn ponytail locks
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const rz = Math.sin(ang) * 0.052;
      const rx = Math.cos(ang) * 0.035;
      addStrand(
        ponyParts,
        [0, 0.01, 0],
        [-0.11 + rx * 0.6, -0.06, rz * 1.15],
        [-0.16 + rx, -0.34 - (i % 2) * 0.05, rz * 1.4],
        0.068,
        0.042,
        6,
      );
    }
    // Two fluttering cream linen ribbon tails
    for (const side of [-1, 1]) {
      ponyParts.push(
        createHairStrandGeometry(
          [-0.01, -0.01, side * 0.02],
          [-0.07, -0.13, side * 0.068],
          [-0.11, -0.29, side * 0.095],
          0.038,
          0.012,
          spec.pipingHex,
          0xc8bea6,
          0xfaf6ea,
          5,
        ),
      );
    }
    const ponyMesh = new THREE.Mesh(mergeColorParts(ponyParts), clothMat);
    ponyMesh.castShadow = true;
    ponyPivot.add(ponyMesh);
    headGroup.add(ponyPivot);
    hairSwingGroups.push(ponyPivot);
  } else if (spec.hairStyle === 'elena_bun') {
    // Elena von Stein: sleek platinum-silver asymmetrical sweeping bangs + sculpted low nape chignon bun
    addStrand(hairStaticParts, [0.02, headCenterY + 0.145, 0.04], [0.14, headCenterY + 0.095, -0.02], [0.115, headCenterY - 0.045, -0.105], 0.068, 0.032);
    addStrand(hairStaticParts, [0.03, headCenterY + 0.14, 0.055], [0.135, headCenterY + 0.07, 0.085], [0.105, headCenterY - 0.08, 0.118], 0.056, 0.028);
    // Low twisted chignon bun at nape
    hairStaticParts.push(
      preparePart(new THREE.SphereGeometry(0.068, 12, 10), spec.hairHex, {
        pos: [-0.155, headCenterY - 0.04, 0],
        scale: [0.85, 0.92, 1.08],
        shadeBottomHex: spec.hairShadowHex,
      }),
      preparePart(new THREE.TorusGeometry(0.052, 0.016, 6, 12), spec.hairHighlightHex, {
        pos: [-0.152, headCenterY - 0.04, 0],
        rot: [0, Math.PI / 2, 0],
      }),
    );
    // Subtle front-left swinging long silver strand
    const lockPivot = new THREE.Group();
    lockPivot.position.set(0.07, headCenterY + 0.06, 0.105);
    const lParts: THREE.BufferGeometry[] = [];
    addStrand(lParts, [0, 0, 0], [0.038, -0.085, 0.018], [0.015, -0.185, 0.005], 0.042, 0.022, 5);
    lockPivot.add(new THREE.Mesh(mergeColorParts(lParts), clothMat));
    headGroup.add(lockPivot);
    hairSwingGroups.push(lockPivot);
  } else if (spec.hairStyle === 'roland_short') {
    // Roland Kraus: tousled rugged short charcoal spikes + sweeping bangs
    for (let i = -2; i <= 2; i++) {
      const z = i * 0.034;
      addStrand(
        hairStaticParts,
        [0.02, headCenterY + 0.145, z * 0.7],
        [0.132, headCenterY + 0.115, z * 0.95],
        [0.136, headCenterY + 0.045, z * 1.05 - 0.015],
        0.045,
        0.028,
        5,
      );
    }
    for (let i = -3; i <= 3; i++) {
      addStrand(
        hairStaticParts,
        [-0.01, headCenterY + 0.148, i * 0.034],
        [-0.12, headCenterY + 0.13, i * 0.04],
        [-0.165, headCenterY - 0.02, i * 0.038],
        0.052,
        0.032,
        5,
      );
    }
  } else if (spec.hairStyle === 'martha_goggles') {
    // Martha Keller: chestnut bob + twin dynamic bob locks + brass mechanic goggles on forehead!
    for (let i = -2; i <= 2; i++) {
      addStrand(
        hairStaticParts,
        [0.04, headCenterY + 0.13, i * 0.032],
        [0.138, headCenterY + 0.088, i * 0.038],
        [0.13, headCenterY + 0.03, i * 0.044],
        0.042,
        0.024,
      );
    }
    const bobPivot = new THREE.Group();
    bobPivot.position.set(-0.08, headCenterY, 0);
    const bobParts: THREE.BufferGeometry[] = [];
    for (let i = -3; i <= 3; i++) {
      const z = i * 0.04;
      addStrand(bobParts, [0.02, 0.05, z * 0.85], [-0.06, -0.05, z * 1.1], [-0.04, -0.15, z * 1.0], 0.058, 0.034, 5);
    }
    bobPivot.add(new THREE.Mesh(mergeColorParts(bobParts), clothMat));
    headGroup.add(bobPivot);
    hairSwingGroups.push(bobPivot);

    // Leather goggle strap around crown + twin brass-rimmed goggles with tinted lenses!
    hairStaticParts.push(
      preparePart(new THREE.TorusGeometry(0.148, 0.012, 6, 16), spec.leatherHex, {
        pos: [-0.005, headCenterY + 0.092, 0],
        rot: [Math.PI / 2, 0.18, 0],
      }),
    );
    for (const side of [-1, 1]) {
      headMetalParts.push(
        preparePart(new THREE.TorusGeometry(0.034, 0.01, 6, 12), spec.brassHex, {
          pos: [0.135, headCenterY + 0.095, side * 0.046],
          rot: [0, Math.PI / 2 - side * 0.25, 0],
        }),
      );
      hairStaticParts.push(
        preparePart(new THREE.CylinderGeometry(0.029, 0.029, 0.012, 10), 0x6ba8bd, {
          pos: [0.133, headCenterY + 0.095, side * 0.046],
          rot: [0, side * -0.25, Math.PI / 2],
        }),
      );
    }
  } else if (spec.hairStyle === 'imperial_officer') {
    // General Maximilian / Imperial Officer: slicked-back pale silver-blond wave + 2 loose temple strands
    for (let i = -3; i <= 3; i++) {
      addStrand(
        hairStaticParts,
        [0.08, headCenterY + 0.135, i * 0.03],
        [-0.04, headCenterY + 0.165, i * 0.038],
        [-0.165, headCenterY - 0.03, i * 0.034],
        0.054,
        0.034,
        6,
      );
    }
    for (const side of [-1, 1]) {
      const tPivot = new THREE.Group();
      tPivot.position.set(0.095, headCenterY + 0.08, side * 0.085);
      const tParts: THREE.BufferGeometry[] = [];
      addStrand(tParts, [0, 0, 0], [0.028, -0.055, side * 0.015], [0.012, -0.12, side * 0.004], 0.022, 0.014, 4);
      tPivot.add(new THREE.Mesh(mergeColorParts(tParts), clothMat));
      headGroup.add(tPivot);
      hairSwingGroups.push(tPivot);
    }
  } else if (spec.hairStyle === 'valkyria_flowing') {
    // Valkyria: sweeping silver-violet bangs + long flowing back veil of hair!
    for (let i = -2; i <= 2; i++) {
      addStrand(
        hairStaticParts,
        [0.04, headCenterY + 0.14, i * 0.034],
        [0.14, headCenterY + 0.08, i * 0.046],
        [0.11, headCenterY - 0.08, i * 0.06],
        0.046,
        0.026,
      );
    }
    const flowPivot = new THREE.Group();
    flowPivot.position.set(-0.11, headCenterY + 0.02, 0);
    const fParts: THREE.BufferGeometry[] = [];
    for (let i = -3; i <= 3; i++) {
      addStrand(fParts, [0, 0.04, i * 0.035], [-0.08, -0.18, i * 0.052], [-0.14, -0.48, i * 0.065], 0.066, 0.034, 6);
    }
    flowPivot.add(new THREE.Mesh(mergeColorParts(fParts), clothMat));
    headGroup.add(flowPivot);
    hairSwingGroups.push(flowPivot);
  } else if (spec.hairStyle === 'imperial_helm') {
    // Sleek sculpted Imperial Stahlhelm (proportioned to 7-head scale!) + nape hair underneath
    hairStaticParts.push(
      preparePart(new THREE.SphereGeometry(0.144, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), spec.hairHex, {
        pos: [-0.01, headCenterY + 0.01, 0],
      }),
    );
    headMetalParts.push(
      // Helmet dome
      preparePart(new THREE.SphereGeometry(0.168, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), spec.steelHex, {
        pos: [-0.006, headCenterY + 0.048, 0],
        scale: [1.06, 1.0, 0.96],
      }),
      // Flared rear/side steel neck skirt
      preparePart(new THREE.CylinderGeometry(0.166, 0.192, 0.068, 14, 1, true), spec.steelHex, {
        pos: [-0.018, headCenterY + 0.024, 0],
        rot: [0, 0, -0.14],
      }),
      // Brass helmet crest finial
      preparePart(new THREE.ConeGeometry(0.026, 0.085, 8), spec.brassHex, {
        pos: [-0.005, headCenterY + 0.245, 0],
      }),
    );
    // Crimson imperial helmet band
    hairStaticParts.push(
      preparePart(new THREE.CylinderGeometry(0.17, 0.172, 0.024, 14), spec.accentHex, {
        pos: [-0.006, headCenterY + 0.064, 0],
      }),
    );
  } else {
    // Ardenna generic soldier: layered hair + sleek tailored Ardenna peaked field cap
    for (let i = -2; i <= 2; i++) {
      addStrand(
        hairStaticParts,
        [-0.02, headCenterY + 0.08, i * 0.036],
        [-0.12, headCenterY + 0.02, i * 0.04],
        [-0.14, headCenterY - 0.09, i * 0.036],
        0.048,
        0.028,
        4,
      );
    }
    hairStaticParts.push(
      preparePart(new THREE.CylinderGeometry(0.162, 0.148, 0.095, 14), spec.coatHex, {
        pos: [-0.008, headCenterY + 0.14, 0],
        rot: [0, 0, -0.06],
      }),
      preparePart(new THREE.BoxGeometry(0.12, 0.018, 0.2), spec.leatherHex, {
        pos: [0.128, headCenterY + 0.094, 0],
        rot: [0, 0, -0.18],
      }),
    );
    headMetalParts.push(
      preparePart(new THREE.CylinderGeometry(0.152, 0.152, 0.022, 14), spec.brassHex, {
        pos: [-0.006, headCenterY + 0.098, 0],
      }),
    );
  }

  if (hairStaticParts.length > 0) {
    const hairMesh = new THREE.Mesh(mergeColorParts(hairStaticParts), clothMat);
    hairMesh.castShadow = true;
    headGroup.add(hairMesh);
  }
  if (headMetalParts.length > 0) {
    const headMetalMesh = new THREE.Mesh(mergeColorParts(headMetalParts), metalMat);
    headMetalMesh.castShadow = true;
    headGroup.add(headMetalMesh);
  }

  return {
    headGroup,
    eyeLeft: leftEye.eyePivot,
    eyeRight: rightEye.eyePivot,
    eyelidLeft: leftEye.lidPivot,
    eyelidRight: rightEye.lidPivot,
    browLeft: leftEye.browPivot,
    browRight: rightEye.browPivot,
    mouthMesh,
    hairSwingGroups,
  };
}

/**
 * Builds detailed multi-part class weapon merged into 1–2 draw calls.
 */
function buildSculptedWeapon(
  unitClass: UnitClass,
  isValkyria: boolean,
  spec: CharacterVisualSpec,
  clothMat: THREE.MeshStandardMaterial,
  metalMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const weaponGroup = new THREE.Group();
  const woodParts: THREE.BufferGeometry[] = [];
  const steelParts: THREE.BufferGeometry[] = [];
  const woodHex = 0x6b4528;
  const gunMetalHex = 0x2f353e;

  // Hold weapons naturally at waist/lower-chest level aligned with relaxed bent elbows!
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
      preparePart(new THREE.CylinderGeometry(0.042, 0.068, 2.05, 10), 0xdce4ee, {
        pos: [1.04, wy, -0.18],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.CylinderGeometry(0.38, 0.34, 0.06, 14), 0xdce4ee, {
        pos: [0.28, wy, 0.3],
        rot: [0, 0, Math.PI / 2],
      }),
    ];
    weaponGroup.add(new THREE.Mesh(mergeColorParts(silverParts), metalMat));

    const glowGeo = mergeColorParts([
      preparePart(new THREE.ConeGeometry(0.14, 0.88, 8), 0xaaf7ff, {
        pos: [2.15, wy, -0.18],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.TorusGeometry(0.14, 0.026, 6, 14), 0xaaf7ff, {
        pos: [1.3, wy, -0.18],
        rot: [0, Math.PI / 2, 0],
      }),
      preparePart(new THREE.SphereGeometry(0.12, 10, 8), 0xaaf7ff, {
        pos: [0.33, wy, 0.3],
      }),
    ]);
    weaponGroup.add(new THREE.Mesh(glowGeo, valkGlowMat));
    return weaponGroup;
  }

  if (unitClass === 'lancer') {
    steelParts.push(
      preparePart(new THREE.CylinderGeometry(0.16, 0.19, 0.08, 12), spec.brassHex, {
        pos: [0.3, wy, -0.18],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.ConeGeometry(0.135, 1.48, 12), gunMetalHex, {
        pos: [1.26, wy, -0.18],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.TorusGeometry(0.115, 0.022, 6, 12), spec.brassHex, {
        pos: [0.76, wy, -0.18],
        rot: [0, Math.PI / 2, 0],
      }),
    );
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.3, 10),
      new THREE.MeshStandardMaterial({
        color: 0x72e2ff,
        emissive: 0x2bb8ff,
        emissiveIntensity: 1.4,
      }),
    );
    core.rotation.z = -Math.PI / 2;
    core.position.set(0.49, wy, -0.18);
    weaponGroup.add(core);
  } else if (unitClass === 'sniper') {
    woodParts.push(
      preparePart(new THREE.BoxGeometry(0.58, 0.095, 0.06), woodHex, { pos: [0.38, wy - 0.02, -0.14] }),
    );
    steelParts.push(
      preparePart(new THREE.BoxGeometry(0.32, 0.075, 0.068), gunMetalHex, { pos: [0.56, wy + 0.02, -0.14] }),
      preparePart(new THREE.CylinderGeometry(0.024, 0.032, 1.38, 8), gunMetalHex, {
        pos: [1.14, wy + 0.02, -0.14],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.CylinderGeometry(0.036, 0.038, 0.38, 10), spec.brassHex, {
        pos: [0.62, wy + 0.11, -0.14],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.BoxGeometry(0.24, 0.03, 0.06), gunMetalHex, { pos: [1.22, wy - 0.03, -0.14] }),
    );
  } else if (unitClass === 'commander') {
    // M1934 Submachine Gun with walnut stock, perforated barrel shroud & angled stick magazine
    woodParts.push(
      preparePart(new THREE.BoxGeometry(0.38, 0.1, 0.068), woodHex, { pos: [0.29, wy - 0.02, -0.14] }),
    );
    steelParts.push(
      preparePart(new THREE.CylinderGeometry(0.04, 0.044, 0.56, 10), gunMetalHex, {
        pos: [0.68, wy + 0.015, -0.14],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.BoxGeometry(0.052, 0.28, 0.045), gunMetalHex, {
        pos: [0.61, wy - 0.13, -0.14],
        rot: [0, 0, 0.18],
      }),
      preparePart(new THREE.CylinderGeometry(0.028, 0.032, 0.15, 8), spec.brassHex, {
        pos: [0.99, wy + 0.015, -0.14],
        rot: [0, 0, -Math.PI / 2],
      }),
    );
  } else {
    // Bolt-Action Ardenna Rifle / Carbine with barrel bands & bayonet
    woodParts.push(
      preparePart(new THREE.BoxGeometry(0.58, 0.092, 0.064), woodHex, { pos: [0.38, wy - 0.02, -0.14] }),
    );
    steelParts.push(
      preparePart(new THREE.CylinderGeometry(0.026, 0.032, 0.9, 8), gunMetalHex, {
        pos: [0.84, wy + 0.012, -0.14],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.CylinderGeometry(0.038, 0.038, 0.065, 8), spec.brassHex, {
        pos: [0.76, wy + 0.012, -0.14],
        rot: [0, 0, -Math.PI / 2],
      }),
      preparePart(new THREE.BoxGeometry(0.24, 0.018, 0.024), gunMetalHex, { pos: [1.26, wy - 0.025, -0.14] }),
    );
  }

  if (woodParts.length > 0) {
    const woodMesh = new THREE.Mesh(mergeColorParts(woodParts), clothMat);
    woodMesh.castShadow = true;
    weaponGroup.add(woodMesh);
  }
  if (steelParts.length > 0) {
    const steelMesh = new THREE.Mesh(mergeColorParts(steelParts), metalMat);
    steelMesh.castShadow = true;
    weaponGroup.add(steelMesh);
  }

  return weaponGroup;
}

/**
 * STAGE 4 REMASTERED STYLIZED ADULT ANIME SOLDIER BUILDER
 *
 * - True 7.1-head stylized adult anime proportions (H = 2.20 m exact, preserving WORLD_SCALE & 50-60% camera framing)
 * - Sculpted anatomical head (jaw, chin, cheekbones, nose bridge, recessed sockets, ears) — ZERO raw sphere!
 * - Animated blinking eyelids, subtle eye saccades, expressive brows & lip-syncable mouth
 * - Portrait-faithful individual 3D hairstyles built from curved tapered hair strands with secondary motion
 * - Layered 1930s European military uniforms (standing/storm collars, double-breasted lapels, buttons, piping,
 *   epaulettes, Sam Browne cross-straps, waist pouches, flared dynamic coat tails, scarves/capelets)
 * - Contoured sculpted rounded backpacks (ZERO boxy cube!) with flaps, straps, buckles & rolled bedroll/map tube
 * - Per-bone vertex-colored geometry merging (~14 draw calls per entire hero instead of ~55!)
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

  // Only 2 core materials per soldier (matte watercolor cloth/leather/skin/hair + metallic brass/steel)
  // Both support hitFlash emissive & shadows while slashing draw calls by ~75%!
  const clothMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.04,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.72,
  });

  root.add(makeContactShadowDisc(0.95, 0.95, textures.contactShadow));
  const selectionRing = makeSelectionRing(1.08, faction);
  root.add(selectionRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 1) Articulated Sculpted Legs (exact SOLDIER_LEG_METRICS: hip 1.06, thigh 0.48, shin 0.46, sole 0.12)
  const leftLegRig = buildSculptedLeg(spec, SOLDIER_LEG_METRICS.hipHalfWidthZ, clothMat, metalMat);
  const rightLegRig = buildSculptedLeg(spec, -SOLDIER_LEG_METRICS.hipHalfWidthZ, clothMat, metalMat);
  bodyGroup.add(leftLegRig.legPivot, rightLegRig.legPivot);

  // 2) Upper Body Rig (pivoted at hip y = 1.06 m)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, SOLDIER_LEG_METRICS.hipHeight, 0);

  const torsoClothParts: THREE.BufferGeometry[] = [];
  const torsoMetalParts: THREE.BufferGeometry[] = [];

  // Anatomical lofted uniform torso
  torsoClothParts.push(buildLoftedTorsoGeometry(spec));

  // Sculpted anatomical neck rising from shoulder yoke (y = 0.63..0.75)
  torsoClothParts.push(
    preparePart(new THREE.CylinderGeometry(0.058, 0.068, 0.14, 12), spec.skinHex, {
      pos: [0.008, 0.695, 0],
      shadeBottomHex: spec.blushHex,
      aoBottom: 0.28,
    }),
  );

  // Tailored Collar matching each character's portrait!
  if (spec.collarStyle === 'mandarin') {
    // Crisp standing officer collar with piping edge (Viktor / Elena)
    torsoClothParts.push(
      preparePart(new THREE.CylinderGeometry(0.094, 0.104, 0.09, 14, 1, true), spec.coatHex, {
        pos: [0.006, 0.675, 0],
      }),
      preparePart(new THREE.TorusGeometry(0.095, 0.009, 6, 14), spec.pipingHex, {
        pos: [0.006, 0.718, 0],
        rot: [Math.PI / 2, 0, 0],
      }),
    );
    for (const side of [-1, 1]) {
      torsoMetalParts.push(
        preparePart(new THREE.BoxGeometry(0.036, 0.024, 0.048), spec.brassHex, {
          pos: [0.088, 0.675, side * 0.056],
          rot: [0, side * -0.45, 0],
        }),
      );
    }
  } else if (spec.collarStyle === 'high_crimson') {
    // Dramatic tall flared crimson-lined imperial officer collar (Maximilian / Valkyria)
    torsoClothParts.push(
      preparePart(new THREE.CylinderGeometry(0.135, 0.105, 0.13, 14, 1, true), spec.coatHex, {
        pos: [-0.005, 0.695, 0],
      }),
      preparePart(new THREE.CylinderGeometry(0.128, 0.098, 0.125, 14, 1, true), spec.accentHex, {
        pos: [-0.005, 0.695, 0],
      }),
      preparePart(new THREE.TorusGeometry(0.135, 0.011, 6, 14), spec.brassHex, {
        pos: [-0.005, 0.758, 0],
        rot: [Math.PI / 2, 0, 0],
      }),
    );
  } else if (spec.collarStyle === 'storm_upturned') {
    // Wide weathered storm trench collar (Roland)
    torsoClothParts.push(
      preparePart(new THREE.CylinderGeometry(0.145, 0.115, 0.125, 14, 1, true), spec.coatHex, {
        pos: [-0.008, 0.688, 0],
      }),
      preparePart(new THREE.TorusGeometry(0.11, 0.035, 8, 14), spec.accentHex, {
        pos: [0.004, 0.665, 0],
        rot: [Math.PI / 2, 0, 0],
      }),
    );
  } else {
    // Folded piped military collar (Alisa / Martha)
    torsoClothParts.push(
      preparePart(new THREE.CylinderGeometry(0.098, 0.108, 0.075, 14), spec.coatHex, {
        pos: [0.006, 0.67, 0],
      }),
      preparePart(new THREE.TorusGeometry(0.102, 0.01, 6, 14), spec.pipingHex, {
        pos: [0.006, 0.706, 0],
        rot: [Math.PI / 2, 0, 0],
      }),
    );
  }

  // Double-breasted front lapel flap, piping seams & gleaming brass uniform buttons
  const chestFrontX = spec.chestDepth * 0.5 + (spec.isFemale ? 0.025 : 0.018);
  torsoClothParts.push(
    preparePart(new THREE.BoxGeometry(0.026, 0.34, spec.shoulderWidth * 0.44), spec.coatShadeHex, {
      pos: [chestFrontX - 0.004, 0.44, 0],
      rot: [0, 0, -0.04],
    }),
    // Crisp lapel border piping
    preparePart(new THREE.BoxGeometry(0.03, 0.016, spec.shoulderWidth * 0.48), spec.pipingHex, {
      pos: [chestFrontX, 0.59, 0],
    }),
  );
  for (let row = 0; row < 3; row++) {
    for (const side of [-1, 1]) {
      torsoMetalParts.push(
        preparePart(new THREE.SphereGeometry(0.015, 8, 6), spec.brassHex, {
          pos: [chestFrontX + 0.012, 0.32 + row * 0.11, side * (spec.shoulderWidth * 0.17)],
        }),
      );
    }
  }

  // Shoulder Epaulettes (or Roland's forged steel layered asymmetrical left pauldron!)
  for (const side of [-1, 1]) {
    if (spec.hasLeftPauldron && side === 1) {
      // Multi-plate riveted battleship-steel shoulder pauldron + brass crest
      torsoMetalParts.push(
        preparePart(new THREE.SphereGeometry(0.165, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), spec.steelHex, {
          pos: [0.01, 0.58, side * (spec.shoulderWidth * 0.5 + 0.02)],
          rot: [side * -0.45, 0, 0],
          scale: [1.08, 0.92, 1.05],
        }),
        preparePart(new THREE.CylinderGeometry(0.145, 0.16, 0.095, 10, 1, true, 0, Math.PI), spec.steelHex, {
          pos: [0.01, 0.49, side * (spec.shoulderWidth * 0.5 + 0.045)],
          rot: [0, Math.PI / 2, 0],
        }),
        preparePart(new THREE.TorusGeometry(0.145, 0.014, 6, 12), spec.brassHex, {
          pos: [0.01, 0.555, side * (spec.shoulderWidth * 0.5 + 0.04)],
          rot: [0, Math.PI / 2, 0],
        }),
      );
    } else {
      torsoClothParts.push(
        preparePart(new THREE.BoxGeometry(0.068, 0.02, 0.135), spec.coatShadeHex, {
          pos: [0.0, 0.625, side * (spec.shoulderWidth * 0.39)],
          rot: [side * -0.18, 0, 0],
        }),
      );
      torsoMetalParts.push(
        preparePart(new THREE.SphereGeometry(0.014, 6, 6), spec.brassHex, {
          pos: [0.0, 0.638, side * (spec.shoulderWidth * 0.27)],
        }),
      );
    }
  }

  // Imperial Officer gold braided aiguillette shoulder cords
  if (spec.hairStyle === 'imperial_officer') {
    torsoMetalParts.push(
      preparePart(new THREE.TorusGeometry(0.14, 0.015, 6, 14, Math.PI * 1.1), spec.brassHex, {
        pos: [chestFrontX + 0.008, 0.51, -0.07],
        rot: [0.15, Math.PI / 2, -0.5],
      }),
      // Kronos iron-cross collar medal
      preparePart(new THREE.BoxGeometry(0.016, 0.055, 0.055), spec.steelHex, {
        pos: [chestFrontX + 0.016, 0.61, 0],
      }),
    );
  }

  // Tailored Leather Waist Belt, Brass Buckle, Contoured Sam Browne Cross-Strap & Molded Hip Pouches
  const beltY = 0.165;
  const beltX = spec.chestDepth * 0.44 + 0.018;
  const beltZ = spec.waistWidth * 0.52 + 0.018;
  torsoClothParts.push(
    preparePart(new THREE.BoxGeometry(beltX * 2, 0.068, beltZ * 2), spec.leatherHex, {
      pos: [0, beltY, 0],
    }),
    // Flush contoured front diagonal Sam Browne leather strap (tucked cleanly against chest — zero back clipping!)
    preparePart(new THREE.BoxGeometry(0.024, 0.042, 0.48), spec.leatherHex, {
      pos: [chestFrontX + 0.008, 0.41, 0],
      rot: [0.84, 0, -0.04],
    }),
  );
  torsoMetalParts.push(
    preparePart(new THREE.BoxGeometry(0.032, 0.08, 0.084), spec.brassHex, {
      pos: [beltX + 0.008, beltY, 0],
    }),
    // Brass slider buckle on front diagonal strap
    preparePart(new THREE.BoxGeometry(0.03, 0.052, 0.052), spec.brassHex, {
      pos: [chestFrontX + 0.012, 0.43, 0.035],
      rot: [0.84, 0, 0],
    }),
  );

  // Molded leather ammo pouches & side holster/canteen along belt
  for (const side of [-1, 1]) {
    torsoClothParts.push(
      preparePart(new THREE.BoxGeometry(0.075, 0.105, 0.085), spec.leatherHex, {
        pos: [beltX * 0.85, beltY - 0.01, side * (beltZ * 0.68)],
      }),
    );
    torsoMetalParts.push(
      preparePart(new THREE.SphereGeometry(0.01, 6, 6), spec.brassHex, {
        pos: [beltX * 0.85 + 0.04, beltY - 0.01, side * (beltZ * 0.68)],
      }),
    );
  }
  // Rear hip canteen / map pouch
  torsoClothParts.push(
    preparePart(new THREE.BoxGeometry(0.095, 0.145, 0.058), spec.leatherHex, {
      pos: [-0.03, beltY - 0.04, -beltZ - 0.018],
    }),
  );

  // Contoured Sculpted Multi-Part Field Pack (ZERO rectangular slab!)
  buildContouredBackpackParts(spec, torsoClothParts, torsoMetalParts);

  // Merge all static upper-body cloth/leather/pack parts (1 draw call) and metallic parts (1 draw call)!
  const torsoClothMesh = new THREE.Mesh(mergeColorParts(torsoClothParts), clothMat);
  torsoClothMesh.castShadow = true;
  upperBody.add(torsoClothMesh);

  if (torsoMetalParts.length > 0) {
    const torsoMetalMesh = new THREE.Mesh(mergeColorParts(torsoMetalParts), metalMat);
    torsoMetalMesh.castShadow = true;
    upperBody.add(torsoMetalMesh);
  }

  // 3) Dynamic Flared Split Coat Skirt (`coatTailGroup` — sways smoothly during walking/running!)
  const coatTailGroup = new THREE.Group();
  coatTailGroup.position.set(0, 0.14, 0);
  const skirtLen = spec.coatLength === 'long_greatcoat' ? 0.56 : spec.coatLength === 'short_tunic' ? 0.34 : 0.44;
  const skirtParts: THREE.BufferGeometry[] = [
    // Left & right flared side-back panels with split rear vent (so walking legs never clip!)
    preparePart(
      new THREE.CylinderGeometry(spec.waistWidth * 0.56, spec.hipWidth * 0.72, skirtLen, 14, 1, true, 0.18, Math.PI * 0.78),
      spec.coatHex,
      {
        pos: [0, -skirtLen * 0.5, 0],
        scale: [0.85, 1, 1.06],
        shadeBottomHex: spec.coatShadeHex,
      },
    ),
    preparePart(
      new THREE.CylinderGeometry(spec.waistWidth * 0.56, spec.hipWidth * 0.72, skirtLen, 14, 1, true, Math.PI + 0.04, Math.PI * 0.78),
      spec.coatHex,
      {
        pos: [0, -skirtLen * 0.5, 0],
        scale: [0.85, 1, 1.06],
        shadeBottomHex: spec.coatShadeHex,
      },
    ),
    // Bottom coat hem piping trim
    preparePart(new THREE.TorusGeometry(spec.hipWidth * 0.68, 0.01, 6, 16), spec.pipingHex, {
      pos: [0, -skirtLen, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [0.84, 1.04, 1],
    }),
  ];
  const coatTailMesh = new THREE.Mesh(mergeColorParts(skirtParts), clothMat);
  coatTailMesh.castShadow = true;
  coatTailGroup.add(coatTailMesh);
  upperBody.add(coatTailGroup);

  // 4) Dynamic Scarf / Capelet Tail (`scarfTail`)
  let scarfTail: THREE.Object3D | undefined;
  if (spec.hasScarf) {
    // Cozy wrapped knit neck scarf
    const scarfCollar = new THREE.Mesh(
      preparePart(new THREE.TorusGeometry(0.112, 0.036, 8, 16), spec.accentHex, {
        pos: [0.008, 0.645, 0],
        rot: [Math.PI / 2, 0.08, 0],
      }),
      clothMat,
    );
    upperBody.add(scarfCollar);

    const tailGroup = new THREE.Group();
    tailGroup.position.set(-0.1, 0.63, 0.03);
    const tailParts: THREE.BufferGeometry[] = [
      createHairStrandGeometry(
        [0, 0, 0],
        [-0.08, -0.18, 0.04],
        [-0.14, -0.44, 0.07],
        0.13,
        0.022,
        spec.accentHex,
        new THREE.Color(spec.accentHex).multiplyScalar(0.68).getHex(),
        new THREE.Color(spec.accentHex).multiplyScalar(1.18).getHex(),
        6,
      ),
      createHairStrandGeometry(
        [0, -0.01, -0.03],
        [-0.06, -0.15, -0.06],
        [-0.1, -0.34, -0.09],
        0.095,
        0.018,
        spec.accentHex,
        new THREE.Color(spec.accentHex).multiplyScalar(0.68).getHex(),
        new THREE.Color(spec.accentHex).multiplyScalar(1.18).getHex(),
        5,
      ),
    ];
    const tailMesh = new THREE.Mesh(mergeColorParts(tailParts), clothMat);
    tailMesh.castShadow = true;
    tailGroup.add(tailMesh);
    upperBody.add(tailGroup);
    scarfTail = tailGroup;
  } else if (spec.hasCapelet) {
    // Refined sniper / Valkyria shoulder capelet
    const capeGroup = new THREE.Group();
    capeGroup.position.set(-0.08, 0.63, 0);
    const capeParts: THREE.BufferGeometry[] = [
      preparePart(new THREE.CylinderGeometry(0.15, 0.34, 0.56, 12, 1, true, Math.PI * 0.55, Math.PI * 0.9), spec.coatShadeHex, {
        pos: [0.04, -0.28, 0],
        rot: [0, 0, 0.16],
      }),
      preparePart(new THREE.TorusGeometry(0.32, 0.01, 6, 12, Math.PI * 0.9), spec.pipingHex, {
        pos: [-0.05, -0.54, 0],
        rot: [Math.PI / 2, 0, Math.PI * 0.55],
      }),
    ];
    const capeMesh = new THREE.Mesh(mergeColorParts(capeParts), clothMat);
    capeMesh.castShadow = true;
    capeGroup.add(capeMesh);
    upperBody.add(capeGroup);
    scarfTail = capeGroup;
  }

  // 5) Sculpted Head, Animated Face & Portrait-Faithful 3D Hair
  const headRig = buildHeadAndHair(spec, clothMat, metalMat);
  upperBody.add(headRig.headGroup);

  // 6) Articulated Sculpted Arms & Gloved Hands
  const rightArmRig = buildSculptedArm(spec, -1, clothMat, metalMat);
  const leftArmRig = buildSculptedArm(spec, 1, clothMat, metalMat);
  upperBody.add(rightArmRig.armPivot, leftArmRig.armPivot);

  // 7) Detailed Multi-Part Class Weapon
  const weaponGroup = buildSculptedWeapon(unitClass, isValkyria, spec, clothMat, metalMat);
  upperBody.add(weaponGroup);

  // Valkyria floating energy halo
  if (isValkyria) {
    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.028, 6, 20),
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
    coatTailGroup,
    hairSwingGroups: headRig.hairSwingGroups,
    eyeLeft: headRig.eyeLeft,
    eyeRight: headRig.eyeRight,
    eyelidLeft: headRig.eyelidLeft,
    eyelidRight: headRig.eyelidRight,
    browLeft: headRig.browLeft,
    browRight: headRig.browRight,
    mouthMesh: headRig.mouthMesh,
    woundMeshes,
    stumpMeshes,
    selectionRing,
    hitMaterials: [clothMat, metalMat],
    baseEmissiveHex: [0x000000, 0x000000],
  };

  root.userData = rigData;
  return root;
}
