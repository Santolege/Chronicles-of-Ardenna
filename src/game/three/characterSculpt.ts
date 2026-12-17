import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _tmpColor = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpMat4 = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();

export interface CharacterMaterialSet {
  clothMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  metalMat: THREE.MeshStandardMaterial;
  hitMaterials: THREE.MeshStandardMaterial[];
  baseEmissiveHex: number[];
}

export type JawStyle =
  | 'angular_refined'
  | 'soft_youthful'
  | 'rugged_square'
  | 'regal_slender'
  | 'aristocratic_sharp';

export interface LoftRing {
  /** Center position of cross-section ring */
  pos: [number, number, number];
  /** Semi-axis along local X (front/back) */
  rx: number;
  /** Semi-axis along local Z (left/right) */
  rz: number;
  /** Optional vertical tilt along X in radians */
  tiltZ?: number;
  /** Optional lateral roll along Z in radians */
  tiltX?: number;
  /** Optional subtle fold wave amplitude */
  foldAmp?: number;
  /** Number of pleats/folds around circumference */
  foldFreq?: number;
  /** Fold phase offset */
  foldPhase?: number;
  /** Ring color hex */
  hex: number;
  /** Optional AO darkening [0..0.5] */
  ao?: number;
  /** Optional front-side X bulge multiplier (>1 rounds chest/knee/instep) */
  frontScale?: number;
  /** Optional back-side X bulge multiplier */
  backScale?: number;
}

/**
 * Injects Valkyria Chronicles-inspired Canvas watercolor shading into a MeshStandardMaterial:
 * - Soft cel-watercolor lighting ramp blending smoothly with PBR lighting
 * - Warm sunlit highlight lift + cool slate-violet shadow harmonization (eliminating dull gray shadows)
 * - Painterly Fresnel rim glow along silhouettes
 * - Subtle sepia-ink contour darkening at extreme grazing angles
 * - Optional horizontal anime silk specular band for hair
 * Fully compatible with WebGL2 hardware & SwiftShader software rendering.
 */
function enhanceWatercolorMaterial(
  mat: THREE.MeshStandardMaterial,
  kind: 'cloth' | 'skin' | 'hair' | 'metal',
): void {
  mat.customProgramCacheKey = () => `ardenna_watercolor_char_v52_${kind}`;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCharWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vCharWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    const isSkin = kind === 'skin';
    const isHair = kind === 'hair';
    const isMetal = kind === 'metal';

    const tintCode = isSkin
      ? `
        // Warm anime skin wrap-lighting & peach watercolor shadow terminator (never washes out to white!)
        vec3 viewDirW = normalize(vViewPosition);
        float ndotv = clamp(dot(normalize(normal), viewDirW), 0.0, 1.0);
        float lum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
        vec3 warmShadow = vec3(0.95, 0.74, 0.64);
        outgoingLight = mix(outgoingLight * warmShadow + vec3(0.035, 0.015, 0.010), outgoingLight * 0.96, smoothstep(0.16, 0.62, lum));
        // Delicate warm rim light on anime cheekbones & jawline
        float rim = pow(1.0 - ndotv, 3.0) * 0.11;
        outgoingLight += vec3(1.0, 0.86, 0.74) * rim;
        // Soft ink-sepia silhouette contour at extreme grazing edge
        float contour = smoothstep(0.22, 0.03, ndotv);
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.54, 0.39, 0.34), contour * 0.52);
      `
      : isHair
        ? `
        // Anime silk hair anisotropic sheen band + crisp ink edge
        vec3 viewDirW = normalize(vViewPosition);
        vec3 nNorm = normalize(normal);
        float ndotv = clamp(dot(nNorm, viewDirW), 0.0, 1.0);
        vec3 halfVec = normalize(viewDirW + normalize(vec3(0.32, 0.86, 0.40)));
        float angelBand = exp(-pow((dot(nNorm, halfVec) - 0.86) * 8.5, 2.0));
        float verticalMask = smoothstep(-0.35, 0.55, nNorm.y);
        outgoingLight += diffuseColor.rgb * angelBand * verticalMask * 0.34;
        float rim = pow(1.0 - ndotv, 2.6) * 0.22;
        outgoingLight += (diffuseColor.rgb * 0.65 + vec3(0.28, 0.26, 0.24)) * rim;
        float contour = smoothstep(0.22, 0.04, ndotv);
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.42, 0.36, 0.38), contour * 0.55);
      `
        : isMetal
          ? `
        // Brushed military brass/steel crisp rim glint
        vec3 viewDirW = normalize(vViewPosition);
        float ndotv = clamp(dot(normalize(normal), viewDirW), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 3.0) * 0.24;
        outgoingLight += vec3(1.0, 0.95, 0.84) * rim;
        float contour = smoothstep(0.18, 0.03, ndotv);
        outgoingLight = mix(outgoingLight, outgoingLight * 0.48, contour * 0.50);
      `
          : `
        // Watercolor uniform fabric: subtle paper tooth, cool shadow wash, crisp ink silhouette
        vec3 viewDirW = normalize(vViewPosition);
        float ndotv = clamp(dot(normalize(normal), viewDirW), 0.0, 1.0);
        float lum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
        // Subtle procedural watercolor paper grain & canvas cross-hatch in shadowed fabric
        float grain = fract(sin(dot(floor(vCharWorldPos.xy * 55.0 + vCharWorldPos.zy * 42.0), vec2(12.9898, 78.233))) * 43758.5453);
        float hatch = sin((vCharWorldPos.x + vCharWorldPos.y * 1.4 + vCharWorldPos.z) * 68.0) * 0.5 + 0.5;
        float shadowFactor = 1.0 - smoothstep(0.12, 0.52, lum);
        vec3 coolWash = vec3(0.84, 0.88, 0.98);
        outgoingLight = mix(outgoingLight, outgoingLight * coolWash * (0.94 + hatch * 0.08), shadowFactor * 0.38);
        outgoingLight *= 0.975 + grain * 0.045;
        float rim = pow(1.0 - ndotv, 2.9) * 0.20;
        outgoingLight += vec3(0.96, 0.93, 0.86) * rim;
        float contour = smoothstep(0.22, 0.04, ndotv);
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.36, 0.34, 0.40), contour * 0.56);
      `;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCharWorldPos;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `${tintCode}
        #include <opaque_fragment>`,
      );
  };
}

export function createCharacterMaterialSet(): CharacterMaterialSet {
  const clothMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.03,
    envMapIntensity: 0.38,
    side: THREE.DoubleSide,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.64,
    metalness: 0.0,
    envMapIntensity: 0.28,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.48,
    metalness: 0.06,
    envMapIntensity: 0.42,
    side: THREE.DoubleSide,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.26,
    metalness: 0.80,
    envMapIntensity: 0.95,
    side: THREE.DoubleSide,
  });

  enhanceWatercolorMaterial(clothMat, 'cloth');
  enhanceWatercolorMaterial(skinMat, 'skin');
  enhanceWatercolorMaterial(hairMat, 'hair');
  enhanceWatercolorMaterial(metalMat, 'metal');

  return {
    clothMat,
    skinMat,
    hairMat,
    metalMat,
    hitMaterials: [clothMat, skinMat, hairMat, metalMat],
    baseEmissiveHex: [0x000000, 0x000000, 0x000000, 0x000000],
  };
}

/**
 * Prepares any geometry for vertex-colored merging while PRESERVING SMOOTH NORMALS!
 * Critical fix over Stage 4: computes vertex normals & applies transforms WHILE INDEXED,
 * then converts to non-indexed ONLY after normals are baked so curved surfaces stay silky smooth.
 */
export function preparePart(
  rawGeo: THREE.BufferGeometry,
  hex: number,
  options?: {
    pos?: [number, number, number];
    rot?: [number, number, number];
    scale?: [number, number, number];
    shadeBottomHex?: number;
    aoBottom?: number;
    flat?: boolean;
  },
): THREE.BufferGeometry {
  const work = rawGeo.clone();
  rawGeo.dispose();

  if (options?.pos || options?.rot || options?.scale) {
    _tmpPos.set(...(options.pos ?? [0, 0, 0]));
    _tmpEuler.set(...(options.rot ?? [0, 0, 0]));
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.set(...(options.scale ?? [1, 1, 1]));
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    work.applyMatrix4(_tmpMat4);
  }

  // Compute smooth normals WHILE INDEXED unless flat shading is explicitly requested
  if (!options?.flat) {
    if (!work.getAttribute('normal')) {
      work.computeVertexNormals();
    } else if (work.index) {
      work.computeVertexNormals();
    }
  }

  const geo = work.index ? work.toNonIndexed() : work;
  if (geo !== work) work.dispose();

  if (options?.flat || !geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv');

  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);

  const baseColor = new THREE.Color(hex);
  const bottomColor =
    options?.shadeBottomHex !== undefined
      ? new THREE.Color(options.shadeBottomHex)
      : baseColor.clone().multiplyScalar(0.82);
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
    _tmpColor.copy(bottomColor).lerp(baseColor, Math.min(1, Math.pow(tY, 0.65) * 0.85 + 0.15));
    const hemiBoost = 1 + ny * 0.08 - (1 - tY) * aoAmt;
    colors[i * 3] = Math.min(1, Math.max(0, _tmpColor.r * hemiBoost));
    colors[i * 3 + 1] = Math.min(1, Math.max(0, _tmpColor.g * hemiBoost));
    colors[i * 3 + 2] = Math.min(1, Math.max(0, _tmpColor.b * hemiBoost));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export function mergeColorParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) {
    throw new Error('mergeColorParts called with empty array');
  }
  if (parts.length === 1) return parts[0];
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge character geometry parts');
  }
  return merged;
}

/**
 * Builds a silky-smooth indexed lofted anatomical/fabric surface from ordered cross-section rings,
 * computes smooth welded vertex normals across the entire loft & wrap seam, bakes painterly vertex colors,
 * and returns non-indexed BufferGeometry ready for mergeColorParts().
 *
 * Used for: torsos, necks, thighs, calves, boots, biceps, forearms, palms, fingers, collars,
 * lapels, flared split coat panels, capelets, and contoured belts/packs.
 */
export function buildLoftedSurface(
  rings: LoftRing[],
  radialSegments = 18,
  options?: {
    angleStart?: number;
    angleLength?: number;
    capBottom?: boolean;
    capTop?: boolean;
    doubleSided?: boolean;
    seamDarkenAngles?: number[];
  },
): THREE.BufferGeometry {
  const angleStart = options?.angleStart ?? 0;
  const angleLength = options?.angleLength ?? Math.PI * 2;
  const isClosedLoop = Math.abs(angleLength - Math.PI * 2) < 0.001;
  const cols = isClosedLoop ? radialSegments : radialSegments + 1;
  const rows = rings.length;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const ring = rings[r];
    const [cx, cy, cz] = ring.pos;
    const tiltZ = ring.tiltZ ?? 0;
    const tiltX = ring.tiltX ?? 0;
    const cosZ = Math.cos(tiltZ);
    const sinZ = Math.sin(tiltZ);
    const cosX = Math.cos(tiltX);
    const sinX = Math.sin(tiltX);
    const foldAmp = ring.foldAmp ?? 0;
    const foldFreq = ring.foldFreq ?? 6;
    const foldPhase = ring.foldPhase ?? 0;
    const frontScale = ring.frontScale ?? 1;
    const backScale = ring.backScale ?? 1;

    _tmpColor.setHex(ring.hex);
    const ao = ring.ao ?? 0;

    for (let s = 0; s < cols; s++) {
      const frac = isClosedLoop ? s / radialSegments : s / radialSegments;
      const theta = angleStart + frac * angleLength;
      const c = Math.cos(theta);
      const sn = Math.sin(theta);

      const foldWave = foldAmp !== 0 ? Math.sin(theta * foldFreq + foldPhase) * foldAmp : 0;
      const xScale = c >= 0 ? frontScale : backScale;
      const lx = c * (ring.rx * xScale + foldWave);
      const lz = sn * (ring.rz + foldWave);

      // Apply local ring tilt around Z then X
      const rx1 = lx * cosZ;
      const ry1 = lx * sinZ;
      const ry2 = ry1 * cosX - lz * sinX;
      const rz2 = ry1 * sinX + lz * cosX;

      positions.push(cx + rx1, cy + ry2, cz + rz2);

      // Subtle fold crevice darkening + optional vertical tailored seam groove shading
      let shade = 1 - ao + (foldAmp !== 0 ? Math.sin(theta * foldFreq + foldPhase) * 0.055 : 0);
      if (options?.seamDarkenAngles) {
        for (const sa of options.seamDarkenAngles) {
          let dAng = Math.abs(theta - sa) % (Math.PI * 2);
          if (dAng > Math.PI) dAng = Math.PI * 2 - dAng;
          if (dAng < 0.14) {
            shade *= 1 - (1 - dAng / 0.14) * 0.18;
          }
        }
      }
      colors.push(
        Math.min(1, Math.max(0, _tmpColor.r * shade)),
        Math.min(1, Math.max(0, _tmpColor.g * shade)),
        Math.min(1, Math.max(0, _tmpColor.b * shade)),
      );
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let s = 0; s < radialSegments; s++) {
      const sNext = isClosedLoop ? (s + 1) % radialSegments : s + 1;
      const a = r * cols + s;
      const b = r * cols + sNext;
      const c = (r + 1) * cols + sNext;
      const d = (r + 1) * cols + s;
      // Outward winding for counter-clockwise rings (material uses DoubleSide so NEVER push reversed
      // indices onto shared vertices, which would cancel smooth vertex normals to zero!)
      indices.push(a, d, c, a, c, b);
    }
  }

  if (options?.capBottom && isClosedLoop && rows > 0) {
    const first = rings[0];
    const centerIdx = positions.length / 3;
    positions.push(first.pos[0], first.pos[1], first.pos[2]);
    _tmpColor.setHex(first.hex);
    const shade = 0.82 * (1 - (first.ao ?? 0));
    colors.push(_tmpColor.r * shade, _tmpColor.g * shade, _tmpColor.b * shade);
    for (let s = 0; s < radialSegments; s++) {
      const sNext = (s + 1) % radialSegments;
      indices.push(centerIdx, s, sNext);
    }
  }

  if (options?.capTop && isClosedLoop && rows > 0) {
    const last = rings[rows - 1];
    const centerIdx = positions.length / 3;
    const baseRow = (rows - 1) * cols;
    positions.push(last.pos[0], last.pos[1], last.pos[2]);
    _tmpColor.setHex(last.hex);
    const shade = 1.04 * (1 - (last.ao ?? 0));
    colors.push(
      Math.min(1, _tmpColor.r * shade),
      Math.min(1, _tmpColor.g * shade),
      Math.min(1, _tmpColor.b * shade),
    );
    for (let s = 0; s < radialSegments; s++) {
      const sNext = (s + 1) % radialSegments;
      indices.push(centerIdx, baseRow + sNext, baseRow + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  indexed.setIndex(indices);
  indexed.computeVertexNormals();

  // Subtle normal-based upward hemisphere tint for richer watercolor volume
  const normAttr = indexed.getAttribute('normal');
  const colAttr = indexed.getAttribute('color');
  for (let i = 0; i < colAttr.count; i++) {
    const ny = normAttr.getY(i);
    const boost = 1 + ny * 0.065;
    colAttr.setXYZ(
      i,
      Math.min(1, Math.max(0, colAttr.getX(i) * boost)),
      Math.min(1, Math.max(0, colAttr.getY(i) * boost)),
      Math.min(1, Math.max(0, colAttr.getZ(i) * boost)),
    );
  }

  const nonIndexed = indexed.toNonIndexed();
  indexed.dispose();
  return nonIndexed;
}

/**
 * Builds a high-resolution sculpted anime head with SILKY-SMOOTH indexed normals!
 * Features:
 * - Portrait-accurate jaw/chin style per character
 * - Subtle brow ridge, recessed orbital sockets, soft zygomatic cheeks
 * - Delicate defined anime nose bridge, tip & slight nostril plane
 * - Subtle Cupid's-bow philtrum & lip mound
 * - Painterly watercolor blush, ear/chin AO, and optional stubble/scar tinting
 */
export function buildSculptedHeadGeometry(
  isFemale: boolean,
  jawStyle: JawStyle,
  skinHex: number,
  blushHex: number,
  options?: {
    hasCheekScar?: boolean;
    hasStubble?: boolean;
    lipHex?: number;
  },
): THREE.BufferGeometry {
  // Keep indexed while sculpting so computeVertexNormals() averages shared vertices smoothly!
  const geo = new THREE.SphereGeometry(0.146, 32, 24);
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv');

  const pos = geo.getAttribute('position');
  const count = pos.count;

  const rx = isFemale ? 0.96 : jawStyle === 'rugged_square' ? 1.03 : 1.0;
  const ry = isFemale ? 1.09 : 1.13;
  const rz =
    jawStyle === 'rugged_square'
      ? 0.94
      : jawStyle === 'regal_slender' || jawStyle === 'aristocratic_sharp'
        ? 0.85
        : isFemale
          ? 0.87
          : 0.90;

  for (let i = 0; i < count; i++) {
    _tmpVecA.fromBufferAttribute(pos, i);
    const nx = _tmpVecA.x / 0.146;
    const ny = _tmpVecA.y / 0.146;
    const nz = _tmpVecA.z / 0.146;

    let x = _tmpVecA.x * rx;
    let y = _tmpVecA.y * ry;
    let z = _tmpVecA.z * rz;

    // 1) Tapered anime jawline & chin
    if (ny < -0.06) {
      const jawT = Math.min(1, (-ny - 0.06) / 0.94);
      const pinchZ =
        jawStyle === 'soft_youthful'
          ? 0.45
          : jawStyle === 'regal_slender'
            ? 0.48
            : jawStyle === 'rugged_square'
              ? 0.25
              : jawStyle === 'aristocratic_sharp'
                ? 0.42
                : 0.36;
      z *= 1 - jawT * jawT * pinchZ;

      if (nx > 0.05) {
        const chinPush =
          jawStyle === 'rugged_square'
            ? 0.024
            : jawStyle === 'aristocratic_sharp'
              ? 0.022
              : isFemale
                ? 0.015
                : 0.019;
        x += Math.sin(jawT * Math.PI * 0.82) * chinPush * Math.max(0, nx);
        // Defined chin point (tucked slightly beneath mouth)
        if (ny < -0.58) {
          const chinDrop = ((-ny - 0.58) / 0.42) * (isFemale ? 0.012 : 0.018);
          y -= chinDrop;
        }
      } else {
        // Taper sub-mental under-jaw cleanly toward the neck
        x += jawT * 0.022;
      }
    }

    // 2) Slight anime cheek softness at mid-face + subtle jaw angle
    if (nx > 0.15 && ny > -0.34 && ny < 0.08) {
      const cheekSide = Math.exp(-Math.pow((Math.abs(nz) - 0.50) / 0.26, 2));
      const cheekV = Math.exp(-Math.pow((ny + 0.12) / 0.20, 2));
      const fullness = isFemale ? 0.010 : 0.006;
      x += cheekSide * cheekV * fullness;
      z += Math.sign(nz) * cheekSide * cheekV * fullness * 0.65;
    }

    // 3) Gently recessed orbital eye sockets so curved anime eyes sit naturally flush
    if (nx > 0.42 && ny > -0.08 && ny < 0.28) {
      const eyeD = Math.exp(-Math.pow((Math.abs(nz) - 0.36) / 0.20, 2));
      const eyeV = Math.exp(-Math.pow((ny - 0.08) / 0.14, 2));
      x -= eyeD * eyeV * 0.013;
    }

    // 4) Subtle anime brow ridge above eye sockets
    if (nx > 0.48 && ny >= 0.16 && ny <= 0.42) {
      const browW = Math.exp(-Math.pow((Math.abs(nz) - 0.30) / 0.28, 2));
      const browV = Math.exp(-Math.pow((ny - 0.28) / 0.10, 2));
      x += browW * browV * (isFemale ? 0.004 : 0.0085);
    }

    // 5) Crisp sculpted anime nose bridge, defined tip & delicate underside plane
    if (nx > 0.58 && ny > -0.26 && ny < 0.20) {
      const noseCenter = Math.exp(-Math.pow(nz / 0.095, 2));
      const noseProfile = Math.exp(-Math.pow((ny + 0.055) / 0.130, 2));
      const noseTip = Math.exp(-Math.pow((ny + 0.132) / 0.058, 2));
      const noseHeight = isFemale ? 0.0205 : jawStyle === 'aristocratic_sharp' ? 0.0265 : 0.0245;
      x += noseCenter * (noseProfile * noseHeight * 0.66 + noseTip * noseHeight * 0.64);
      y -= noseCenter * noseTip * 0.0035;
    }

    // 6) Soft sculpted lip pillow & philtrum dip below nose
    if (nx > 0.55 && ny > -0.52 && ny < -0.22) {
      const mouthW = Math.exp(-Math.pow(nz / 0.18, 2));
      const upperLip = Math.exp(-Math.pow((ny + 0.325) / 0.048, 2));
      const lowerLip = Math.exp(-Math.pow((ny + 0.395) / 0.050, 2));
      const mouthSeam = Math.exp(-Math.pow((ny + 0.36) / 0.022, 2));
      x += mouthW * (upperLip * 0.0055 + lowerLip * 0.005 - mouthSeam * 0.0032);
    }

    // 7) Full rounded back cranium (classic anime head silhouette from side profile!)
    if (nx < -0.15 && ny > -0.15) {
      const occiput = Math.exp(-Math.pow((ny - 0.15) / 0.58, 2));
      x -= occiput * Math.abs(nx) * 0.018;
    }

    pos.setXYZ(i, x, y, z);
  }

  // Smooth welded vertex normals across the entire head!
  geo.computeVertexNormals();

  // Bake soft watercolor skin shading (warm cheek blush, subtle lip tint, under-chin shadow, optional scar/stubble)
  const skinColor = new THREE.Color(skinHex);
  const blushColor = new THREE.Color(blushHex);
  const shadowSkin = skinColor.clone().multiplyScalar(0.84);
  const lipColor = new THREE.Color(options?.lipHex ?? (isFemale ? 0xd98a7c : 0xc98b78));
  const stubbleColor = new THREE.Color(0x887465);
  const scarColor = new THREE.Color(0xb87568);

  const colors = new Float32Array(count * 3);
  const norm = geo.getAttribute('normal');

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = norm.getY(i);

    _tmpColor.copy(skinColor);

    // Warm peach watercolor cheek blush
    if (x > 0.055 && y > -0.055 && y < 0.018) {
      const cheekMask =
        Math.exp(-Math.pow((Math.abs(z) - 0.066) / 0.034, 2)) *
        Math.exp(-Math.pow((y + 0.020) / 0.026, 2));
      _tmpColor.lerp(blushColor, cheekMask * (isFemale ? 0.42 : 0.22));
    }

    // Crisp painterly anime nose-side & underside shadow (gives clear 3D nose readability even in front view!)
    if (x > 0.118 && Math.abs(z) < 0.026 && y > -0.042 && y < 0.016) {
      const noseUnder =
        Math.exp(-Math.pow(z / 0.013, 2)) * Math.exp(-Math.pow((y + 0.030) / 0.008, 2));
      const noseSideShadow =
        Math.exp(-Math.pow((z + 0.010) / 0.0085, 2)) * Math.exp(-Math.pow((y + 0.012) / 0.018, 2));
      _tmpColor.lerp(shadowSkin, Math.min(0.62, noseUnder * 0.52 + noseSideShadow * 0.34));
    }

    // Soft sculpted lip tint on the lip pillow
    if (x > 0.095 && Math.abs(z) < 0.032 && y > -0.075 && y < -0.042) {
      const lipMask =
        Math.exp(-Math.pow(z / 0.022, 2)) * Math.exp(-Math.pow((y + 0.057) / 0.011, 2));
      _tmpColor.lerp(lipColor, lipMask * (isFemale ? 0.42 : 0.24));
    }

    // Optional weathered jawline stubble (Roland Kraus)
    if (options?.hasStubble && x > 0.02 && y < -0.045) {
      const stubbleMask = Math.min(1, (-y - 0.045) / 0.085) * Math.min(1, (x - 0.02) / 0.09);
      _tmpColor.lerp(stubbleColor, stubbleMask * 0.26);
    }

    // Optional diagonal left-cheek battle scar (Roland Kraus)
    if (options?.hasCheekScar && x > 0.075 && z > 0.03 && z < 0.085 && y > -0.045 && y < 0.015) {
      const diag = Math.abs((y + 0.015) * 1.15 - (z - 0.058) * 0.72);
      if (diag < 0.008) {
        _tmpColor.lerp(scarColor, (1 - diag / 0.008) * 0.58);
      }
    }

    // Soft ambient occlusion under chin & neck junction
    if (y < -0.085) {
      const chinAO = Math.min(1, (-y - 0.085) / 0.075);
      _tmpColor.lerp(shadowSkin, chinAO * 0.52);
    }

    // Soft subtle eye-socket shading
    if (x > 0.09 && y > -0.008 && y < 0.038) {
      const sock =
        Math.exp(-Math.pow((Math.abs(z) - 0.048) / 0.024, 2)) *
        Math.exp(-Math.pow((y - 0.014) / 0.020, 2));
      _tmpColor.lerp(shadowSkin, sock * 0.14);
    }

    const boost = 1 + ny * 0.05;
    colors[i * 3] = Math.min(1, Math.max(0, _tmpColor.r * boost));
    colors[i * 3 + 1] = Math.min(1, Math.max(0, _tmpColor.g * boost));
    colors[i * 3 + 2] = Math.min(1, Math.max(0, _tmpColor.b * boost));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const nonIndexed = geo.toNonIndexed();
  geo.dispose();
  return nonIndexed;
}

/**
 * Builds an anatomical sculpted ear (curved helix shell + shadowed concha + soft earlobe)
 * mounted at ±Z on the skull.
 */
export function buildSculptedEarGeometry(
  side: -1 | 1,
  skinHex: number,
  blushHex: number,
): THREE.BufferGeometry {
  const earColor = new THREE.Color(skinHex).lerp(new THREE.Color(blushHex), 0.22).getHex();
  const earInnerColor = new THREE.Color(skinHex).lerp(new THREE.Color(blushHex), 0.42).multiplyScalar(0.88).getHex();

  // Outer helix lobe built from smooth lofted rings
  const rings: LoftRing[] = [
    { pos: [-0.008, -0.024, 0], rx: 0.011, rz: 0.007, hex: earColor, ao: 0.14 },
    { pos: [-0.012, -0.010, side * 0.006], rx: 0.016, rz: 0.009, hex: earColor, ao: 0.08 },
    { pos: [-0.014, 0.006, side * 0.008], rx: 0.019, rz: 0.0095, hex: earInnerColor, ao: 0.10 },
    { pos: [-0.010, 0.022, side * 0.006], rx: 0.017, rz: 0.0085, hex: earColor, ao: 0.05 },
    { pos: [-0.004, 0.030, side * 0.002], rx: 0.009, rz: 0.0055, hex: earColor, ao: 0.04 },
  ];
  return buildLoftedSurface(rings, 10, { capBottom: true, capTop: true });
}

// Cache procedural anime eye textures by eyeHex + gender so all instances share GPU textures!
const _eyeTextureCache = new Map<string, THREE.CanvasTexture>();

/**
 * Generates a high-resolution 256×256 painterly Japanese JRPG anime iris & sclera texture:
 * - Warm ivory sclera with upper-eyelid ambient shadow gradient
 * - Crisp dark limbal ring framing the iris
 * - Multi-layered watercolor radial iris fibers & upper shadow dome
 * - Luminous lower crescent glow in the character's signature eye color
 * - Deep velvet pupil + dual bright specular catchlights!
 */
export function getAnimeEyeTexture(eyeHex: number, isFemale: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const key = `${eyeHex}_${isFemale ? 'f' : 'm'}`;
  const cached = _eyeTextureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const baseCol = new THREE.Color(eyeHex);
  const darkIris = baseCol.clone().multiplyScalar(0.36);
  const midIris = baseCol.clone();
  const brightIris = baseCol.clone().lerp(new THREE.Color(0xffffff), 0.56);
  const limbalCol = baseCol.clone().multiplyScalar(0.18);

  const toCss = (c: THREE.Color, a = 1) =>
    `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${a})`;

  // 1) Warm ivory sclera with soft upper-lash shadow gradient
  const scleraGrad = ctx.createLinearGradient(0, 0, 0, size);
  scleraGrad.addColorStop(0.0, '#c6c0c8');
  scleraGrad.addColorStop(0.28, '#ebe6e4');
  scleraGrad.addColorStop(0.55, '#faf7f4');
  scleraGrad.addColorStop(1.0, '#f0ece8');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.51;
  const rx = isFemale ? size * 0.305 : size * 0.275;
  const ry = isFemale ? size * 0.365 : size * 0.315;

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  // 2) Vertical watercolor gradient across the iris (dark upper shadow -> rich mid -> glowing lower crescent)
  const irisGrad = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
  irisGrad.addColorStop(0.0, toCss(limbalCol));
  irisGrad.addColorStop(0.26, toCss(darkIris));
  irisGrad.addColorStop(0.56, toCss(midIris));
  irisGrad.addColorStop(0.84, toCss(brightIris));
  irisGrad.addColorStop(1.0, toCss(darkIris));
  ctx.fillStyle = irisGrad;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);

  // 3) Subtle radial painterly iris fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? toCss(brightIris, 0.22) : toCss(darkIris, 0.24);
    ctx.lineWidth = i % 3 === 0 ? 3.0 : 1.6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rx * 0.26, Math.sin(a) * ry * 0.26);
    ctx.lineTo(Math.cos(a) * rx * 0.94, Math.sin(a) * ry * 0.94);
    ctx.stroke();
  }
  ctx.restore();

  // 4) Luminous lower-iris anime crescent bounce highlight
  const glowGrad = ctx.createRadialGradient(
    cx,
    cy + ry * 0.44,
    ry * 0.05,
    cx,
    cy + ry * 0.44,
    ry * 0.56,
  );
  glowGrad.addColorStop(0, toCss(brightIris, 0.85));
  glowGrad.addColorStop(0.55, toCss(brightIris, 0.32));
  glowGrad.addColorStop(1, toCss(brightIris, 0));
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.42, rx * 0.68, ry * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5) Crisp deep pupil
  ctx.fillStyle = '#141218';
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.02, rx * 0.40, ry * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft upper iris shadow veil under the eyelashes
  const topVeil = ctx.createLinearGradient(0, cy - ry, 0, cy - ry * 0.05);
  topVeil.addColorStop(0, 'rgba(18, 14, 24, 0.62)');
  topVeil.addColorStop(1, 'rgba(18, 14, 24, 0.0)');
  ctx.fillStyle = topVeil;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 1.05);

  ctx.restore();

  // 6) Crisp dark limbal outer ring
  ctx.strokeStyle = toCss(limbalCol, 0.92);
  ctx.lineWidth = isFemale ? 6.5 : 5.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 7) Iconic JRPG dual specular catchlights (primary oval + secondary jewel glint)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.42, cy - ry * 0.34, rx * 0.24, ry * 0.19, -0.32, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 252, 245, 0.84)';
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.36, cy + ry * 0.36, rx * 0.12, ry * 0.10, 0.2, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.sharedCache = true;
  tex.needsUpdate = true;
  _eyeTextureCache.set(key, tex);
  return tex;
}

/**
 * Builds a curved, head-contour-hugging anime eye patch (spherical cap) with clean planar front UVs
 * so our 256×256 painterly iris texture maps undistorted with ZERO floating planes or z-fighting!
 * Local front faces +X; centered around origin so rotating eyePivot produces natural saccades.
 */
export function buildCurvedEyePatchGeometry(
  width: number,
  height: number,
  curvatureRadius = 0.095,
): THREE.BufferGeometry {
  const segU = 12;
  const segV = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const ny = (v - 0.5) * 2; // -1..+1
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const nz = (u - 0.5) * 2; // -1..+1
      // Almond anime eye contour envelope
      const taperY = Math.sqrt(Math.max(0.14, 1 - nz * nz * 0.74));
      const z = nz * width * 0.5;
      const y = ny * height * 0.5 * taperY;
      // Gentle convex spherical curvature wrapping naturally with skull contour
      const d2 = z * z + y * y;
      const x = Math.sqrt(Math.max(0.0001, curvatureRadius * curvatureRadius - d2)) - curvatureRadius;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1) + 1;
      const d = a + (segU + 1);
      // Outward +X normal winding
      indices.push(a, c, b, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a curved sculpted arch ribbon (for upper eyelashes, lower lashes, eyebrows, and sculpted lips!)
 * with smooth indexed normals and tapered ends so ZERO boxes appear on the face!
 */
export function buildCurvedFaceRibbonGeometry(
  points: [number, number, number][],
  halfHeightAt: (t: number) => number,
  thicknessAt: (t: number) => number,
  hex: number,
  tipHex?: number,
): THREE.BufferGeometry {
  const n = points.length;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const baseCol = new THREE.Color(hex);
  const edgeCol = new THREE.Color(tipHex ?? hex);

  // 4 vertices per cross-section: top, front, bottom, back (smooth diamond/lens profile)
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const [px, py, pz] = points[i];
    const hh = halfHeightAt(t);
    const th = thicknessAt(t);
    const edgeFade = Math.abs(t - 0.5) * 2;
    _tmpColor.copy(baseCol).lerp(edgeCol, edgeFade * 0.6);

    // 0: top, 1: front (+X), 2: bottom, 3: back (-X)
    positions.push(
      px, py + hh, pz,
      px + th, py, pz,
      px, py - hh, pz,
      px - th * 0.55, py, pz,
    );
    for (let k = 0; k < 4; k++) {
      const boost = k === 0 ? 1.08 : k === 2 ? 0.85 : 1.0;
      colors.push(
        Math.min(1, _tmpColor.r * boost),
        Math.min(1, _tmpColor.g * boost),
        Math.min(1, _tmpColor.b * boost),
      );
    }
  }

  const zIncreasing = points[n - 1][2] >= points[0][2];
  for (let i = 0; i < n - 1; i++) {
    const r0 = i * 4;
    const r1 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      if (zIncreasing) {
        indices.push(r0 + k, r1 + kn, r0 + kn, r0 + k, r1 + k, r1 + kn);
      } else {
        indices.push(r0 + k, r0 + kn, r1 + kn, r0 + k, r1 + kn, r1 + k);
      }
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  indexed.setIndex(indices);
  indexed.computeVertexNormals();
  const nonIndexed = indexed.toNonIndexed();
  indexed.dispose();
  return nonIndexed;
}

/**
 * Builds a curved eyelid shell that hugs the eye contour and scales smoothly downward from the upper lash line
 * during blinks and hit winces — completely replacing flat BoxGeometry eyelids!
 */
export function buildCurvedEyelidShellGeometry(
  width: number,
  height: number,
  skinHex: number,
  lashHex: number,
  isUpper: boolean,
): THREE.BufferGeometry {
  const segU = 10;
  const segV = 5;
  const curvR = 0.092;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const skinCol = new THREE.Color(skinHex);
  const creaseCol = skinCol.clone().multiplyScalar(0.86);
  const lashCol = new THREE.Color(lashHex);

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = pivot anchor edge, 1 = closing lid margin
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const nz = (u - 0.5) * 2;
      const arch = Math.sqrt(Math.max(0.16, 1 - nz * nz * 0.70));
      const z = nz * width * 0.54;
      const y = isUpper ? -v * height * arch : v * height * arch;
      const d2 = z * z + (y * 0.65) * (y * 0.65);
      const x = Math.sqrt(Math.max(0.0001, curvR * curvR - d2)) - curvR + 0.0038;
      positions.push(x, y, z);

      // Dark lash-line margin along the closing rim
      if (v > 0.84) {
        _tmpColor.copy(lashCol);
      } else {
        _tmpColor.copy(creaseCol).lerp(skinCol, 1 - v * 0.55);
      }
      colors.push(_tmpColor.r, _tmpColor.g, _tmpColor.b);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1) + 1;
      const d = a + (segU + 1);
      if (isUpper) {
        indices.push(a, b, c, a, c, d);
      } else {
        indices.push(a, c, b, a, d, c);
      }
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  indexed.setIndex(indices);
  indexed.computeVertexNormals();
  const nonIndexed = indexed.toNonIndexed();
  indexed.dispose();
  return nonIndexed;
}

/**
 * Builds a silky-smooth curved tapered hair ribbon along a quadratic Bezier spline
 * with a 6-point lenticular cross-section and INDEXED smooth vertex normals!
 * Renders painterly Valkyria-style layered locks with root shadow, midtone, crown angel-ring highlight, and pointed tip.
 */
export function createSmoothHairStrandGeometry(
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  width: number,
  thickness: number,
  hairHex: number,
  shadowHex: number,
  highlightHex: number,
  segments = 8,
  twist = 0,
): THREE.BufferGeometry {
  const v0 = new THREE.Vector3(...p0);
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);

  const ringPts = 6; // 6-point smooth lens cross-section
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseColor = new THREE.Color(hairHex);
  const darkColor = new THREE.Color(shadowHex);
  const lightColor = new THREE.Color(highlightHex);

  const curvePt = (t: number, out: THREE.Vector3) => {
    const inv = 1 - t;
    out.set(
      inv * inv * v0.x + 2 * inv * t * v1.x + t * t * v2.x,
      inv * inv * v0.y + 2 * inv * t * v1.y + t * t * v2.y,
      inv * inv * v0.z + 2 * inv * t * v1.z + t * t * v2.z,
    );
    return out;
  };

  // Parallel-transport frame along curve: guarantees silky-smooth twist-free hair ribbons even in local pivots!
  const prevOut = new THREE.Vector3();
  const prevTangent = new THREE.Vector3();
  const curSide = new THREE.Vector3();
  const curOut = new THREE.Vector3();
  const midPt = curvePt(0.5, new THREE.Vector3());

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curvePt(t, new THREE.Vector3());
    const ptNext = curvePt(Math.min(1, t + 0.04), new THREE.Vector3());
    const ptPrev = curvePt(Math.max(0, t - 0.04), new THREE.Vector3());
    const tangent = ptNext.sub(ptPrev).normalize();

    if (i === 0) {
      // Choose an initial outward radial direction away from local spine center
      _tmpVecB.set(midPt.x, Math.max(0.04, midPt.y - 0.12), midPt.z);
      if (_tmpVecB.lengthSq() < 0.0025) {
        _tmpVecB.set(1, 0.2, 0);
      }
      _tmpVecB.normalize();
      if (Math.abs(_tmpVecB.dot(tangent)) > 0.92) {
        _tmpVecB.set(Math.abs(tangent.x) < 0.8 ? 1 : 0, 0, Math.abs(tangent.z) < 0.8 ? 1 : 0).normalize();
      }
      curSide.crossVectors(tangent, _tmpVecB).normalize();
      curOut.crossVectors(curSide, tangent).normalize();
      prevOut.copy(curOut);
      prevTangent.copy(tangent);
    } else {
      // Parallel-transport prevOut onto the new tangent plane (zero sudden flips or bowtie pinches!)
      const rotQ = _tmpQuat.setFromUnitVectors(prevTangent, tangent);
      curOut.copy(prevOut).applyQuaternion(rotQ);
      curOut.addScaledVector(tangent, -curOut.dot(tangent));
      if (curOut.lengthSq() < 1e-5) {
        curOut.copy(prevOut);
      }
      curOut.normalize();
      curSide.crossVectors(tangent, curOut).normalize();
      curOut.crossVectors(curSide, tangent).normalize();
      prevOut.copy(curOut);
      prevTangent.copy(tangent);
    }

    const side = curSide.clone();
    const out = curOut.clone();

    // Optional graceful twist along strand
    if (twist !== 0) {
      const ang = twist * t;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const sx = side.x * ca + out.x * sa;
      const sy = side.y * ca + out.y * sa;
      const sz = side.z * ca + out.z * sa;
      const ox = -side.x * sa + out.x * ca;
      const oy = -side.y * sa + out.y * ca;
      const oz = -side.z * sa + out.z * ca;
      side.set(sx, sy, sz);
      out.set(ox, oy, oz);
    }

    // Smooth taper: slight swell at t=0.25, sharp anime point at t=1.0
    const profile = t < 0.2 ? 0.72 + (t / 0.2) * 0.28 : Math.max(0.03, Math.pow(1 - (t - 0.2) / 0.8, 0.78));
    const hw = width * 0.5 * profile;
    const ht = thickness * 0.5 * profile;

    // Painterly root-to-tip gradient with luminous mid-upper sheen band
    _tmpColor.copy(darkColor).lerp(baseColor, Math.min(1, t * 2.4 + 0.18));
    const sheen = Math.exp(-Math.pow((t - 0.34) / 0.18, 2));
    _tmpColor.lerp(lightColor, sheen * 0.45);
    if (t > 0.75) {
      _tmpColor.lerp(darkColor, ((t - 0.75) / 0.25) * 0.25);
    }

    for (let k = 0; k < ringPts; k++) {
      const phi = (k / ringPts) * Math.PI * 2;
      const cs = Math.cos(phi);
      const sn = Math.sin(phi);
      const px = pt.x + side.x * cs * hw + out.x * sn * ht;
      const py = pt.y + side.y * cs * hw + out.y * sn * ht;
      const pz = pt.z + side.z * cs * hw + out.z * sn * ht;
      positions.push(px, py, pz);

      // Subtle ridge highlight on outward spine, deeper shade on inner surface facing skull
      const ridgeBoost = sn > 0 ? 1 + sn * 0.12 : 1 + sn * 0.16;
      colors.push(
        Math.min(1, Math.max(0, _tmpColor.r * ridgeBoost)),
        Math.min(1, Math.max(0, _tmpColor.g * ridgeBoost)),
        Math.min(1, Math.max(0, _tmpColor.b * ridgeBoost)),
      );
    }
  }

  for (let i = 0; i < segments; i++) {
    const r0 = i * ringPts;
    const r1 = (i + 1) * ringPts;
    for (let k = 0; k < ringPts; k++) {
      const kn = (k + 1) % ringPts;
      // Outward normal: tangent x out = +side at phi=0
      indices.push(r0 + k, r1 + kn, r0 + kn, r0 + k, r1 + k, r1 + kn);
    }
  }

  // Cap pointed tip cleanly with outward normals
  const tipCenter = positions.length / 3;
  positions.push(v2.x, v2.y, v2.z);
  _tmpColorB.copy(baseColor).lerp(darkColor, 0.25);
  colors.push(_tmpColorB.r, _tmpColorB.g, _tmpColorB.b);
  const lastRow = segments * ringPts;
  for (let k = 0; k < ringPts; k++) {
    const kn = (k + 1) % ringPts;
    indices.push(lastRow + k, tipCenter, lastRow + kn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  indexed.setIndex(indices);
  indexed.computeVertexNormals();
  const nonIndexed = indexed.toNonIndexed();
  indexed.dispose();
  return nonIndexed;
}

/**
 * Builds a smooth lofted anatomical limb segment oriented cleanly along an arbitrary 3D bone vector
 * from start point p0 to end point p1 (used for natural hanging upper arms & angled weapon-holding forearms!).
 */
export function buildLoftedLimbSegment(
  p0: [number, number, number],
  p1: [number, number, number],
  stations: { t: number; rx: number; rz: number; hex: number; ao?: number; foldAmp?: number }[],
  radialSegments = 14,
): THREE.BufferGeometry {
  const start = new THREE.Vector3(...p0);
  const end = new THREE.Vector3(...p1);
  const dir = end.clone().sub(start);
  const len = Math.max(0.001, dir.length());
  dir.divideScalar(len);

  const rings: LoftRing[] = stations.map((st) => ({
    pos: [0, st.t * len, 0],
    rx: st.rx,
    rz: st.rz,
    hex: st.hex,
    ao: st.ao,
    foldAmp: st.foldAmp,
    foldFreq: 6,
  }));

  const geo = buildLoftedSurface(rings, radialSegments, { capBottom: true, capTop: true });
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const mat = new THREE.Matrix4().compose(start, quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat);
  return geo;
}

/**
 * Builds a detailed sculpted gloved hand (contoured metacarpal palm + 4 bent articulated fingers +
 * opposable thumb + flared leather gauntlet wrist cuff) — ZERO BoxGeometry!
 * Oriented along +X starting at origin; caller applies quaternion + translation to align with forearm.
 */
export function buildSculptedHandParts(
  wristPos: [number, number, number],
  forearmDir: [number, number, number],
  side: -1 | 1,
  scale: number,
  leatherHex: number,
  cuffHex: number,
  brassHex: number,
  clothParts: THREE.BufferGeometry[],
  metalParts: THREE.BufferGeometry[],
): void {
  const leatherDark = new THREE.Color(leatherHex).multiplyScalar(0.76).getHex();
  const leatherLight = new THREE.Color(leatherHex).multiplyScalar(1.12).getHex();
  const s = scale;

  const dirVec = new THREE.Vector3(...forearmDir).normalize();
  const orientQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dirVec);
  const handMat = new THREE.Matrix4().compose(
    new THREE.Vector3(...wristPos),
    orientQuat,
    new THREE.Vector3(1, 1, 1),
  );

  const localCloth: THREE.BufferGeometry[] = [];
  const localMetal: THREE.BufferGeometry[] = [];

  // 1) Flared tailored sleeve/glove wrist cuff
  const cuffGeo = buildLoftedSurface(
    [
      { pos: [0, -0.028 * s, 0], rx: 0.044 * s, rz: 0.046 * s, hex: cuffHex, ao: 0.14 },
      { pos: [0, 0.015 * s, 0], rx: 0.039 * s, rz: 0.041 * s, hex: cuffHex, ao: 0.06 },
      { pos: [0, 0.038 * s, 0], rx: 0.034 * s, rz: 0.036 * s, hex: leatherDark, ao: 0.12 },
    ],
    14,
    { capBottom: true, capTop: true },
  );
  cuffGeo.rotateZ(-Math.PI / 2);
  localCloth.push(cuffGeo);

  // Brass wrist cuff button
  localMetal.push(
    preparePart(new THREE.SphereGeometry(0.0085 * s, 8, 6), brassHex, {
      pos: [-0.01 * s, 0.01 * s, side * 0.042 * s],
    }),
  );

  // 2) Contoured anatomical palm (tapered flat oval — wider across knuckles, slimmer at wrist)
  const palmGeo = buildLoftedSurface(
    [
      { pos: [0, 0, 0], rx: 0.026 * s, rz: 0.032 * s, hex: leatherDark, ao: 0.12 },
      { pos: [0, 0.030 * s, 0], rx: 0.024 * s, rz: 0.040 * s, hex: leatherHex, ao: 0.06 },
      { pos: [0, 0.064 * s, 0], rx: 0.022 * s, rz: 0.043 * s, hex: leatherLight, ao: 0.04 },
      { pos: [0, 0.082 * s, 0], rx: 0.018 * s, rz: 0.039 * s, hex: leatherHex, ao: 0.08 },
    ],
    12,
    { capBottom: true, capTop: true },
  );
  palmGeo.rotateZ(-Math.PI / 2);
  palmGeo.translate(0.024 * s, 0, 0);
  localCloth.push(palmGeo);

  // 3) Four individually sculpted curled gloved fingers gripping weapon
  const fingerSpecs = [
    { zOff: -0.026 * side, len: 0.056, r: 0.0095, curl: 0.65 },
    { zOff: -0.008 * side, len: 0.062, r: 0.0098, curl: 0.72 },
    { zOff: 0.010 * side, len: 0.058, r: 0.0092, curl: 0.78 },
    { zOff: 0.026 * side, len: 0.046, r: 0.0080, curl: 0.82 },
  ];
  for (const f of fingerSpecs) {
    const fGeo = buildLoftedSurface(
      [
        { pos: [0, 0, 0], rx: f.r * s, rz: f.r * 0.96 * s, hex: leatherHex, ao: 0.08 },
        { pos: [-0.012 * f.curl * s, f.len * 0.45 * s, 0], rx: f.r * 0.92 * s, rz: f.r * 0.88 * s, hex: leatherLight, ao: 0.04 },
        { pos: [-0.030 * f.curl * s, f.len * 0.78 * s, 0], rx: f.r * 0.78 * s, rz: f.r * 0.76 * s, hex: leatherHex, ao: 0.08 },
        { pos: [-0.042 * f.curl * s, f.len * 0.90 * s, 0], rx: f.r * 0.54 * s, rz: f.r * 0.54 * s, hex: leatherDark, ao: 0.14 },
      ],
      8,
      { capBottom: true, capTop: true },
    );
    fGeo.rotateZ(-Math.PI / 2);
    fGeo.translate(0.102 * s, -0.004 * s, f.zOff * s);
    localCloth.push(fGeo);
  }

  // 4) Opposable articulated gloved thumb tucked inward toward grip
  const thumbGeo = buildLoftedSurface(
    [
      { pos: [0, 0, 0], rx: 0.0125 * s, rz: 0.0115 * s, hex: leatherDark, ao: 0.10 },
      { pos: [0.004 * s, 0.028 * s, -side * 0.008 * s], rx: 0.0105 * s, rz: 0.010 * s, hex: leatherHex, ao: 0.05 },
      { pos: [0.010 * s, 0.050 * s, -side * 0.014 * s], rx: 0.0075 * s, rz: 0.0075 * s, hex: leatherLight, ao: 0.08 },
    ],
    8,
    { capBottom: true, capTop: true },
  );
  thumbGeo.rotateZ(-Math.PI / 2 + 0.35);
  thumbGeo.translate(0.062 * s, 0.012 * s, -side * 0.034 * s);
  localCloth.push(thumbGeo);

  for (const g of localCloth) {
    g.applyMatrix4(handMat);
    clothParts.push(g);
  }
  for (const g of localMetal) {
    g.applyMatrix4(handMat);
    metalParts.push(g);
  }
}

/**
 * Builds a contoured 1930s military laced combat boot grounded to exact y = -soleOff (-0.12)
 * with smooth lofted ankle collar, curved instep/vamp, rounded toe cap, distinct heel counter,
 * lugged sole + stacked heel, sculpted crossed laces, brass eyelets, and ankle buckle strap!
 * ZERO BoxGeometry!
 */
export function buildSculptedBootParts(
  soleOff: number,
  isFemale: boolean,
  leatherHex: number,
  brassHex: number,
  clothParts: THREE.BufferGeometry[],
  metalParts: THREE.BufferGeometry[],
): void {
  const s = isFemale ? 0.90 : 1.0;
  const bootDark = new THREE.Color(leatherHex).multiplyScalar(0.68).getHex();
  const bootLight = new THREE.Color(leatherHex).multiplyScalar(1.14).getHex();
  const soleHex = 0x1c1816;

  // 1) Sculpted lofted boot vamp from heel counter (-0.085) through arch/instep to rounded toe (+0.195)
  // Note: rotateZ(-Math.PI / 2) maps (+X -> -Y down, +Y -> +X forward), so positive pos[0] lowers the toe onto the sole!
  const vampGeo = buildLoftedSurface(
    [
      { pos: [0.004 * s, -0.082 * s, 0], rx: 0.044 * s, rz: 0.044 * s, hex: bootDark, ao: 0.18 },
      { pos: [0.006 * s, -0.042 * s, 0], rx: 0.056 * s, rz: 0.055 * s, hex: leatherHex, ao: 0.12 },
      { pos: [0.008 * s, 0.012 * s, 0], rx: 0.058 * s, rz: 0.056 * s, hex: leatherHex, ao: 0.08 },
      { pos: [0.012 * s, 0.078 * s, 0], rx: 0.047 * s, rz: 0.058 * s, hex: bootLight, ao: 0.05 },
      { pos: [0.018 * s, 0.140 * s, 0], rx: 0.038 * s, rz: 0.054 * s, hex: leatherHex, ao: 0.06 },
      { pos: [0.025 * s, 0.182 * s, 0], rx: 0.027 * s, rz: 0.040 * s, hex: bootLight, ao: 0.08 },
      { pos: [0.031 * s, 0.198 * s, 0], rx: 0.014 * s, rz: 0.022 * s, hex: bootDark, ao: 0.14 },
    ],
    14,
    { capBottom: true, capTop: true },
  );
  // Rotate loft axis (+Y -> +X forward) and lift so vamp hugs the outsole flush from heel to toe
  vampGeo.rotateZ(-Math.PI / 2);
  vampGeo.translate(0, -soleOff + 0.062 * s, 0);
  clothParts.push(vampGeo);

  // 2) Sculpted treaded rubber/leather outsole + stacked heel grounded flush at y = -soleOff
  const soleGeo = buildLoftedSurface(
    [
      { pos: [0, -0.086 * s, 0], rx: 0.017 * s, rz: 0.046 * s, hex: soleHex, ao: 0.25 },
      { pos: [0, -0.032 * s, 0], rx: 0.017 * s, rz: 0.054 * s, hex: soleHex, ao: 0.22 },
      { pos: [0.004 * s, 0.025 * s, 0], rx: 0.012 * s, rz: 0.046 * s, hex: soleHex, ao: 0.20 },
      { pos: [0, 0.095 * s, 0], rx: 0.014 * s, rz: 0.060 * s, hex: soleHex, ao: 0.18 },
      { pos: [0.002 * s, 0.168 * s, 0], rx: 0.013 * s, rz: 0.052 * s, hex: soleHex, ao: 0.18 },
      { pos: [0.006 * s, 0.202 * s, 0], rx: 0.009 * s, rz: 0.028 * s, hex: soleHex, ao: 0.20 },
    ],
    12,
    { capBottom: true, capTop: true },
  );
  soleGeo.rotateZ(-Math.PI / 2);
  soleGeo.translate(0, -soleOff + 0.017 * s, 0);
  clothParts.push(soleGeo);

  // 3) Smooth ankle collar transition cup blending into lower shin gaiter
  clothParts.push(
    buildLoftedSurface(
      [
        { pos: [0, -soleOff + 0.085 * s, 0], rx: 0.058 * s, rz: 0.056 * s, hex: leatherHex, ao: 0.12 },
        { pos: [0, 0.015, 0], rx: 0.056 * s, rz: 0.054 * s, hex: bootDark, ao: 0.08 },
      ],
      14,
    ),
  );

  // 4) Sculpted laces & brass eyelets across the instep
  for (let i = 0; i < 4; i++) {
    const lx = 0.052 * s + i * 0.022 * s;
    const ly = -soleOff + (0.095 - i * 0.010) * s;
    clothParts.push(
      preparePart(new THREE.CylinderGeometry(0.0045 * s, 0.0045 * s, 0.046 * s, 6), 0x261d18, {
        pos: [lx, ly, 0],
        rot: [Math.PI / 2, 0, 0],
      }),
    );
    for (const ez of [-0.024 * s, 0.024 * s]) {
      metalParts.push(
        preparePart(new THREE.SphereGeometry(0.0055 * s, 6, 5), brassHex, {
          pos: [lx, ly - 0.002 * s, ez],
        }),
      );
    }
  }

  // 5) Ankle strap & brass side buckle
  clothParts.push(
    preparePart(new THREE.TorusGeometry(0.058 * s, 0.009 * s, 6, 14), bootDark, {
      pos: [0.004 * s, -0.004, 0],
      rot: [Math.PI / 2, 0.12, 0],
    }),
  );
  metalParts.push(
    preparePart(new THREE.TorusGeometry(0.012 * s, 0.0035 * s, 6, 10), brassHex, {
      pos: [0.015 * s, -0.004, 0.058 * s],
      rot: [0, 0, 0],
    }),
  );
}
