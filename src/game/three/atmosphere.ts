import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MissionTheme, WeatherId } from '../types';
import type { GraphicsQuality } from './webgl';
import type { TimeOfDayLightingProfile } from './watercolorRender';

/**
 * STAGE 5.9 — PAINTERLY WATERCOLOR SKY, MOVING CLOUDS, 7 TIMES OF DAY,
 * DYNAMIC WEATHER (RAIN, SNOW, FOG, WIND) & NIGHT LANTERN ILLUMINATION
 *
 * - Custom GLSL painterly sky dome with smooth 4-band watercolor gradient,
 *   luminous sun/moon disk & watercolor halo, painterly cirrus wisps,
 *   horizon haze silhouette, and twinkling starfield at twilight/night.
 * - Multi-layered instanced 3D watercolor cumulus clouds with warm lit crests
 *   and cool shaded undersides drifting continuously with the wind.
 * - Realistic 3D weather system: angled raindrop streaks + puddle splash rings,
 *   swaying snowflakes, low-altitude drifting mist wisps, and wind-blown leaves.
 * - Night & dusk street-lantern illumination: soft warm glow halos + ground
 *   light pools beneath streetlamps + pooled dynamic PointLights that track the
 *   closest active street lanterns to the camera (zero draw-call explosion).
 */

export interface LanternAnchor {
  x: number;
  y: number;
  z: number;
  lampY: number;
}

export interface AtmosphericSystemHandle {
  root: THREE.Group;
  skyGroup: THREE.Group;
  weatherGroup: THREE.Group;
  nightLightsGroup: THREE.Group;
  applyProfile: (profile: TimeOfDayLightingProfile, weatherId: WeatherId) => void;
  update: (
    elapsed: number,
    dt: number,
    cameraPos: THREE.Vector3,
    profile: TimeOfDayLightingProfile,
    weatherId: WeatherId,
    skyEnabled: boolean,
    weatherEnabled: boolean,
    nightLightsEnabled: boolean,
  ) => void;
  setParticleScale: (scale: number) => void;
  dispose: () => void;
}

const SKY_DOME_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_DOME_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform vec3 uZenith;
  uniform vec3 uMidSky;
  uniform vec3 uLowSky;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform vec3 uSunHaloColor;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudShadow;
  uniform float uTime;
  uniform float uStarVis;
  uniform float uNightFactor;
  uniform float uCloudCover;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = p * 2.04 + vec2(17.1, 31.7);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float elev = clamp(dir.y, -0.25, 1.0);
    float h = max(0.0, elev);

    // 1. Painterly 4-stop watercolor sky gradient
    vec3 sky = mix(uHorizon, uLowSky, smoothstep(0.0, 0.16, h));
    sky = mix(sky, uMidSky, smoothstep(0.14, 0.44, h));
    sky = mix(sky, uZenith, smoothstep(0.42, 0.88, h));

    // Gentle horizontal watercolor brush wash bands near horizon
    float washWave = sin(dir.y * 42.0 + dir.x * 2.4) * 0.5 + 0.5;
    sky += (uHorizon - sky) * washWave * 0.04 * (1.0 - smoothstep(0.05, 0.42, h));

    // 2. Painterly Sun / Moon Disk & Atmospheric Watercolor Halo
    vec3 sunD = normalize(uSunDir);
    float sunCos = max(0.0, dot(dir, sunD));
    float wideHalo = pow(sunCos, 5.0) * 0.34;
    float tightGlow = pow(sunCos, 42.0) * 0.42;
    float disk = smoothstep(0.9965, 0.9992, sunCos) * (1.0 - uCloudCover * 0.45);
    sky += uSunHaloColor * (wideHalo + tightGlow) * (1.0 - uNightFactor * 0.38);
    sky = mix(sky, mix(uSunHaloColor, vec3(1.0, 0.99, 0.95), 0.65), disk * 0.85);

    // 3. Moving Painterly Watercolor Cirrus & Horizon Cloud Banks (projected dome UVs)
    if (h > 0.015) {
      vec2 skyUv = dir.xz / (h + 0.24);
      vec2 drift = vec2(uTime * 0.016, uTime * 0.005);
      float cBase = fbm(skyUv * 0.72 + drift);
      float cDetail = fbm(skyUv * 1.65 - drift * 0.65);
      float cloudField = cBase * 0.7 + cDetail * 0.3;

      float threshold = mix(0.56, 0.34, uCloudCover);
      float cloudMask = smoothstep(threshold, threshold + 0.26, cloudField);
      // Fade clouds gently right at the very horizon & overhead pole
      cloudMask *= smoothstep(0.02, 0.14, h) * (1.0 - smoothstep(0.75, 0.98, h) * 0.35);

      // Lit sunlit top vs soft lavender-slate underside
      float sunSide = clamp(dot(dir, sunD) * 0.5 + 0.5, 0.0, 1.0);
      vec3 cloudCol = mix(uCloudShadow, uCloudLit, smoothstep(0.25, 0.82, cDetail + sunSide * 0.35));
      sky = mix(sky, cloudCol, cloudMask * mix(0.68, 0.36, uNightFactor));
    }

    // 4. Twinkling Night & Twilight Starfield
    if (uStarVis > 0.02 && h > 0.08) {
      vec2 starCell = floor(dir.xz / (h + 0.35) * 95.0);
      float sRand = hash21(starCell);
      if (sRand > 0.986) {
        vec2 cellUv = fract(dir.xz / (h + 0.35) * 95.0) - 0.5;
        float starDot = smoothstep(0.26, 0.02, length(cellUv));
        float twinkle = 0.65 + 0.35 * sin(uTime * (2.2 + fract(sRand * 37.0) * 3.0) + sRand * 62.0);
        float starAlpha = starDot * twinkle * uStarVis * smoothstep(0.08, 0.32, h) * (1.0 - uCloudCover * 0.7);
        sky += vec3(0.95, 0.96, 1.0) * starAlpha * 0.92;
      }
    }

    // Below horizon blends smoothly into horizon haze color
    sky = mix(uHorizon * 0.92, sky, smoothstep(-0.08, 0.02, elev));

    gl_FragColor = vec4(sky, 1.0);
  }
`;

function createSoftGlowDiscTexture(innerRgba: string, midRgba: string, outerRgba: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.42, midRgba);
  g.addColorStop(1, outerRgba);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.ownedByMaterial = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates the Stage 5.9 Painterly Sky, Moving Clouds, Dynamic Weather & Night Street-Lantern System.
 */
export function createAtmosphericSkyAndWeatherSystem(
  theme: MissionTheme,
  weatherId: WeatherId,
  initialProfile: TimeOfDayLightingProfile,
  lanternAnchors: ReadonlyArray<LanternAnchor>,
  quality: GraphicsQuality,
  isSoftwareGl: boolean,
  particleScale = 1.0,
): AtmosphericSystemHandle {
  const root = new THREE.Group();
  root.name = 'Stage59_AtmosphereRoot';

  const skyGroup = new THREE.Group();
  skyGroup.name = 'Stage59_SkyAndClouds';
  const weatherGroup = new THREE.Group();
  weatherGroup.name = 'Stage59_DynamicWeather';
  const nightLightsGroup = new THREE.Group();
  nightLightsGroup.name = 'Stage59_NightLanternLights';
  root.add(skyGroup, weatherGroup, nightLightsGroup);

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

  // =========================================================================
  // 1. PAINTERLY WATERCOLOR SKY DOME (CUSTOM GLSL SHADER)
  // =========================================================================
  const skyUniforms = {
    uZenith: { value: new THREE.Color(initialProfile.skyZenith) },
    uMidSky: { value: new THREE.Color(initialProfile.skyMid) },
    uLowSky: { value: new THREE.Color(initialProfile.skyLow) },
    uHorizon: { value: new THREE.Color(initialProfile.skyHorizon) },
    uSunDir: { value: new THREE.Vector3(...initialProfile.sunPos).normalize() },
    uSunHaloColor: { value: new THREE.Color(initialProfile.sunHaloColor) },
    uCloudLit: { value: new THREE.Color(initialProfile.cloudLit) },
    uCloudShadow: { value: new THREE.Color(initialProfile.cloudShadow) },
    uTime: { value: 0 },
    uStarVis: { value: initialProfile.starVisibility },
    uNightFactor: { value: initialProfile.nightFactor },
    uCloudCover: {
      value:
        weatherId === 'rain' || weatherId === 'fog'
          ? 0.82
          : weatherId === 'snow'
            ? 0.65
            : weatherId === 'wind'
              ? 0.56
              : 0.38,
    },
  };

  const domeGeo = trackGeo(new THREE.SphereGeometry(385, 28, 18));
  const domeMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: SKY_DOME_VERTEX_SHADER,
      fragmentShader: SKY_DOME_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  const skyDome = new THREE.Mesh(domeGeo, domeMat);
  skyDome.name = 'Sky_WatercolorDome';
  skyDome.renderOrder = -12;
  skyGroup.add(skyDome);

  // =========================================================================
  // 2. INSTANCED 3D PAINTERLY MOVING CUMULUS CLOUDS (1 DRAW CALL, LIT + SHADED)
  // =========================================================================
  const puffCount = quality === 'low' ? 8 : quality === 'medium' ? 18 : quality === 'ultra' ? 34 : 28;
  const cloudSeeds: Array<{
    angle: number;
    radius: number;
    y: number;
    sx: number;
    sy: number;
    sz: number;
    speed: number;
  }> = [];
  const dummy = new THREE.Object3D();

  const p1 = new THREE.DodecahedronGeometry(1.0, 1);
  const p2 = new THREE.DodecahedronGeometry(0.76, 1);
  p2.translate(0.95, -0.08, 0.25);
  const p3 = new THREE.DodecahedronGeometry(0.68, 1);
  p3.translate(-0.9, -0.14, -0.2);
  const p4 = new THREE.DodecahedronGeometry(0.55, 1);
  p4.translate(0.2, 0.35, -0.12);
  const cloudGeo = trackGeo(mergeGeometries([p1, p2, p3, p4], false)!);
  p1.dispose();
  p2.dispose();
  p3.dispose();
  p4.dispose();

  // Add soft vertical vertex-color gradient so cloud tops catch warm light and bellies stay cool!
  const cPos = cloudGeo.attributes.position as THREE.BufferAttribute;
  const cCols = new Float32Array(cPos.count * 3);
  for (let i = 0; i < cPos.count; i++) {
    const py = cPos.getY(i);
    const t = THREE.MathUtils.clamp((py + 0.9) / 1.85, 0, 1);
    const shade = 0.76 + t * 0.24;
    cCols[i * 3] = shade;
    cCols[i * 3 + 1] = shade * (0.98 + t * 0.02);
    cCols[i * 3 + 2] = Math.min(1, shade * (1.04 - t * 0.04));
  }
  cloudGeo.setAttribute('color', new THREE.BufferAttribute(cCols, 3));

  const cloudMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(initialProfile.cloudLit),
      vertexColors: true,
      transparent: true,
      opacity: THREE.MathUtils.lerp(0.82, 0.28, initialProfile.nightFactor),
      depthWrite: false,
      fog: false,
    }),
  );
  const cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, puffCount);
  cloudInst.name = 'Sky_MovingCumulusClouds';
  cloudInst.renderOrder = -8;

  let cs = 1939;
  const crand = () => {
    cs = (Math.imul(1664525, cs) + 1013904223) >>> 0;
    return cs / 4294967296;
  };
  for (let i = 0; i < puffCount; i++) {
    const seed = {
      angle: (i / puffCount) * Math.PI * 2 + (crand() - 0.5) * 0.28,
      radius: 235 + crand() * 95,
      y: 44 + crand() * 42,
      sx: 16 + crand() * 20,
      sy: 4.5 + crand() * 4.8,
      sz: 10 + crand() * 13,
      speed: (weatherId === 'wind' ? 0.014 : 0.005) + crand() * 0.005,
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
  skyGroup.add(cloudInst);

  // =========================================================================
  // 3. DYNAMIC 3D WEATHER SYSTEM (RAIN STREAKS, SNOWFLAKES, GROUND MIST, WIND)
  // =========================================================================
  let rainLines: THREE.LineSegments | null = null;
  let rainPosAttr: THREE.BufferAttribute | null = null;
  let rainVels: Float32Array | null = null;
  let rainCount = 0;

  let particlePoints: THREE.Points | null = null;
  let particlePosAttr: THREE.BufferAttribute | null = null;
  let particleVels: Float32Array | null = null;
  let particleCount = 0;

  const clampedParticleMul = Math.max(0.35, Math.min(1.4, particleScale));
  let activeParticleScale = clampedParticleMul;

  if (weatherId === 'rain') {
    // Angled shimmering rain streaks (far superior to square points!)
    const baseRain = quality === 'low' ? 180 : isSoftwareGl ? 280 : quality === 'ultra' ? 680 : 520;
    rainCount = Math.max(60, Math.round(baseRain * clampedParticleMul));
    const linePos = new Float32Array(rainCount * 6);
    rainVels = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      const rx = (crand() - 0.5) * 92;
      const ry = crand() * 30;
      const rz = (crand() - 0.5) * 76;
      const vx = -2.8;
      const vy = -(24 + crand() * 8);
      const vz = 1.2;
      rainVels[i * 3] = vx;
      rainVels[i * 3 + 1] = vy;
      rainVels[i * 3 + 2] = vz;
      const idx = i * 6;
      linePos[idx] = rx;
      linePos[idx + 1] = ry;
      linePos[idx + 2] = rz;
      linePos[idx + 3] = rx - vx * 0.045;
      linePos[idx + 4] = ry - vy * 0.045;
      linePos[idx + 5] = rz - vz * 0.045;
    }
    const rGeo = trackGeo(new THREE.BufferGeometry());
    rainPosAttr = new THREE.BufferAttribute(linePos, 3);
    rGeo.setAttribute('position', rainPosAttr);
    const rMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0xc8e0f4,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    );
    rainLines = new THREE.LineSegments(rGeo, rMat);
    rainLines.name = 'Weather_RainStreaks';
    rainLines.frustumCulled = false;
    weatherGroup.add(rainLines);
  } else if (weatherId === 'snow' || weatherId === 'fog' || weatherId === 'wind') {
    const basePart =
      weatherId === 'snow'
        ? quality === 'low' ? 160 : isSoftwareGl ? 240 : quality === 'ultra' ? 560 : 440
        : weatherId === 'wind'
          ? quality === 'low' ? 100 : isSoftwareGl ? 160 : quality === 'ultra' ? 360 : 280
          : quality === 'low' ? 42 : quality === 'ultra' ? 110 : 84;
    particleCount = Math.max(24, Math.round(basePart * clampedParticleMul));
    const pPos = new Float32Array(particleCount * 3);
    particleVels = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      if (weatherId === 'snow') {
        pPos[i3] = (crand() - 0.5) * 92;
        pPos[i3 + 1] = crand() * 28;
        pPos[i3 + 2] = (crand() - 0.5) * 76;
        particleVels[i3] = (crand() - 0.5) * 1.6;
        particleVels[i3 + 1] = -(2.2 + crand() * 1.5);
        particleVels[i3 + 2] = (crand() - 0.5) * 1.4;
      } else if (weatherId === 'fog') {
        pPos[i3] = (crand() - 0.5) * 96;
        pPos[i3 + 1] = 0.9 + crand() * 4.8;
        pPos[i3 + 2] = (crand() - 0.5) * 78;
        particleVels[i3] = 0.65 + crand() * 0.55;
        particleVels[i3 + 1] = 0;
        particleVels[i3 + 2] = (crand() - 0.5) * 0.3;
      } else {
        // Wind-blown golden leaves & dust motes
        pPos[i3] = (crand() - 0.5) * 96;
        pPos[i3 + 1] = 0.7 + crand() * 16;
        pPos[i3 + 2] = (crand() - 0.5) * 76;
        particleVels[i3] = 13 + crand() * 8;
        particleVels[i3 + 1] = -0.5 + crand() * 0.7;
        particleVels[i3 + 2] = 2.2 + crand() * 2.4;
      }
    }
    const pGeo = trackGeo(new THREE.BufferGeometry());
    particlePosAttr = new THREE.BufferAttribute(pPos, 3);
    pGeo.setAttribute('position', particlePosAttr);

    const softTex =
      weatherId === 'fog'
        ? createSoftGlowDiscTexture('rgba(232,238,242,0.22)', 'rgba(210,222,228,0.10)', 'rgba(210,222,228,0)')
        : weatherId === 'snow'
          ? createSoftGlowDiscTexture('rgba(255,255,255,0.95)', 'rgba(236,246,255,0.55)', 'rgba(236,246,255,0)')
          : createSoftGlowDiscTexture('rgba(232,196,130,0.92)', 'rgba(198,148,76,0.45)', 'rgba(198,148,76,0)');
    if (softTex) ownedTex.push(softTex);

    const pMat = trackMat(
      new THREE.PointsMaterial({
        map: softTex ?? undefined,
        color: weatherId === 'snow' ? 0xf6fbff : weatherId === 'fog' ? 0xd2dce2 : 0xe4c288,
        size: weatherId === 'fog' ? 7.2 : weatherId === 'snow' ? 0.58 : 0.48,
        transparent: true,
        opacity: weatherId === 'fog' ? 0.32 : weatherId === 'snow' ? 0.88 : 0.76,
        depthWrite: false,
      }),
    );
    particlePoints = new THREE.Points(pGeo, pMat);
    particlePoints.name = `Weather_${weatherId}`;
    particlePoints.frustumCulled = false;
    weatherGroup.add(particlePoints);
  }

  // =========================================================================
  // 4. NIGHT & DUSK STREET-LANTERN HALOS, GROUND POOLS & DYNAMIC POINT LIGHTS
  // =========================================================================
  const isAetherLamp = theme === 'aether_ruins' || theme === 'sky_airship';
  const lampHex = isAetherLamp ? 0x70e6ff : 0xffbe62;

  const haloTex = createSoftGlowDiscTexture(
    isAetherLamp ? 'rgba(195,248,255,0.95)' : 'rgba(255,238,186,0.95)',
    isAetherLamp ? 'rgba(92,224,255,0.34)' : 'rgba(255,176,72,0.36)',
    'rgba(0,0,0,0)',
  );
  if (haloTex) ownedTex.push(haloTex);

  const groundPoolMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: haloTex ?? undefined,
      color: lampHex,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    }),
  );

  const lanternHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: haloTex ?? undefined,
      color: lampHex,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const usableLanterns = lanternAnchors.slice(0, 72);
  if (usableLanterns.length > 0) {
    // Ground warm light pools directly beneath street lanterns (1 draw call!)
    const poolGeo = trackGeo(new THREE.PlaneGeometry(6.8, 6.8));
    poolGeo.rotateX(-Math.PI / 2);
    const poolInst = new THREE.InstancedMesh(poolGeo, groundPoolMat, usableLanterns.length);
    poolInst.name = 'NightLights_LanternGroundPools';
    poolInst.renderOrder = 3;

    // Crossed glowing halo quads around lantern bulbs (1 draw call!)
    const q1 = new THREE.PlaneGeometry(2.1, 2.1);
    const q2 = new THREE.PlaneGeometry(2.1, 2.1);
    q2.rotateY(Math.PI * 0.5);
    const haloGeo = trackGeo(mergeGeometries([q1, q2], false)!);
    q1.dispose();
    q2.dispose();
    const haloInst = new THREE.InstancedMesh(haloGeo, lanternHaloMat, usableLanterns.length);
    haloInst.name = 'NightLights_LanternHalos';
    haloInst.renderOrder = 4;

    for (let i = 0; i < usableLanterns.length; i++) {
      const l = usableLanterns[i];
      dummy.position.set(l.x, l.y + 0.06, l.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poolInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x, l.lampY, l.z);
      dummy.rotation.set(0, (i * 0.7) % Math.PI, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      haloInst.setMatrixAt(i, dummy.matrix);
    }
    poolInst.instanceMatrix.needsUpdate = true;
    poolInst.computeBoundingSphere();
    haloInst.instanceMatrix.needsUpdate = true;
    haloInst.computeBoundingSphere();
    nightLightsGroup.add(poolInst, haloInst);
  }

  // Pooled real dynamic Three.js PointLights (max 4 on GPU, 2 on Medium, 0 on Low/SW for crisp perf)
  const dynamicLightBudget = isSoftwareGl || quality === 'low' ? 0 : quality === 'medium' ? 2 : 4;
  const pooledPointLights: THREE.PointLight[] = [];
  for (let i = 0; i < dynamicLightBudget; i++) {
    const pl = new THREE.PointLight(lampHex, 0, 18, 1.8);
    pl.castShadow = false;
    nightLightsGroup.add(pl);
    pooledPointLights.push(pl);
  }

  // Pre-allocated distance scratch list for zero-GC nearest-lantern tracking
  const closestIndices = new Int32Array(Math.max(1, dynamicLightBudget));
  const closestDists = new Float32Array(Math.max(1, dynamicLightBudget));

  const applyProfile = (profile: TimeOfDayLightingProfile, wId: WeatherId) => {
    skyUniforms.uZenith.value.set(profile.skyZenith);
    skyUniforms.uMidSky.value.set(profile.skyMid);
    skyUniforms.uLowSky.value.set(profile.skyLow);
    skyUniforms.uHorizon.value.set(profile.skyHorizon);
    skyUniforms.uSunDir.value.set(...profile.sunPos).normalize();
    skyUniforms.uSunHaloColor.value.set(profile.sunHaloColor);
    skyUniforms.uCloudLit.value.set(profile.cloudLit);
    skyUniforms.uCloudShadow.value.set(profile.cloudShadow);
    skyUniforms.uStarVis.value = profile.starVisibility;
    skyUniforms.uNightFactor.value = profile.nightFactor;
    skyUniforms.uCloudCover.value =
      wId === 'rain' || wId === 'fog'
        ? 0.82
        : wId === 'snow'
          ? 0.65
          : wId === 'wind'
            ? 0.56
            : 0.38;

    cloudMat.color.set(profile.cloudLit);
    cloudMat.opacity = THREE.MathUtils.lerp(0.8, 0.28, profile.nightFactor);

    const glowFactor = THREE.MathUtils.clamp((profile.lanternGlowIntensity - 0.22) / 1.4, 0, 1);
    groundPoolMat.opacity = glowFactor * 0.42;
    lanternHaloMat.opacity = glowFactor * 0.72;
  };

  applyProfile(initialProfile, weatherId);

  const update = (
    elapsed: number,
    dt: number,
    cameraPos: THREE.Vector3,
    profile: TimeOfDayLightingProfile,
    wId: WeatherId,
    skyEnabled: boolean,
    weatherEnabled: boolean,
    nightLightsEnabled: boolean,
  ) => {
    skyGroup.visible = skyEnabled;
    weatherGroup.visible = weatherEnabled;

    const lampActive = nightLightsEnabled && profile.lanternGlowIntensity > 0.22;
    nightLightsGroup.visible = lampActive;

    // 1. Drift shader sky clouds & 3D cumulus puffs
    if (skyEnabled) {
      skyUniforms.uTime.value = elapsed;
      const windMult = wId === 'wind' ? 2.4 : wId === 'rain' ? 1.5 : 1.0;
      for (let i = 0; i < cloudSeeds.length; i++) {
        const c = cloudSeeds[i];
        c.angle += c.speed * windMult * dt;
        dummy.position.set(Math.cos(c.angle) * c.radius, c.y, Math.sin(c.angle) * c.radius);
        dummy.rotation.set(0, -c.angle, 0);
        dummy.scale.set(c.sx, c.sy, c.sz);
        dummy.updateMatrix();
        cloudInst.setMatrixAt(i, dummy.matrix);
      }
      cloudInst.instanceMatrix.needsUpdate = true;
    }

    // 2. Animate weather particles / angled rain streaks around camera
    if (weatherEnabled) {
      if (rainLines && rainPosAttr && rainVels) {
        const arr = rainPosAttr.array as Float32Array;
        const cx = cameraPos.x;
        const cz = cameraPos.z;
        for (let i = 0; i < rainCount; i++) {
          const i3 = i * 3;
          const idx = i * 6;
          let x = arr[idx] + rainVels[i3] * dt;
          let y = arr[idx + 1] + rainVels[i3 + 1] * dt;
          let z = arr[idx + 2] + rainVels[i3 + 2] * dt;
          if (y < 0.05) {
            y = 26 + ((i * 7) % 7);
            x = cx + (((i * 31) % 92) - 46);
            z = cz + (((i * 23) % 76) - 38);
          }
          arr[idx] = x;
          arr[idx + 1] = y;
          arr[idx + 2] = z;
          arr[idx + 3] = x - rainVels[i3] * 0.048;
          arr[idx + 4] = y - rainVels[i3 + 1] * 0.048;
          arr[idx + 5] = z - rainVels[i3 + 2] * 0.048;
        }
        rainPosAttr.needsUpdate = true;
      } else if (particlePoints && particlePosAttr && particleVels) {
        const arr = particlePosAttr.array as Float32Array;
        const cx = cameraPos.x;
        const cz = cameraPos.z;
        for (let i = 0; i < particleCount; i++) {
          const i3 = i * 3;
          let x = arr[i3] + particleVels[i3] * dt;
          let y = arr[i3 + 1] + particleVels[i3 + 1] * dt;
          let z = arr[i3 + 2] + particleVels[i3 + 2] * dt;
          if (wId === 'snow') {
            x += Math.sin(elapsed * 1.8 + i) * 0.8 * dt;
            if (y < 0.05) {
              y = 24 + (i % 6);
              x = cx + (((i * 37) % 90) - 45);
              z = cz + (((i * 29) % 76) - 38);
            }
          } else if (wId === 'fog') {
            if (x > cx + 52) x = cx - 52;
            if (z > cz + 42) z = cz - 42;
            if (z < cz - 42) z = cz + 42;
          } else {
            // Wind leaves
            y += Math.sin(elapsed * 3.5 + i * 0.9) * 0.55 * dt;
            if (x > cx + 52 || y < 0.2) {
              x = cx - 48;
              y = 1.0 + (i % 15);
              z = cz + (((i * 19) % 72) - 36);
            }
          }
          arr[i3] = x;
          arr[i3 + 1] = y;
          arr[i3 + 2] = z;
        }
        particlePosAttr.needsUpdate = true;
      }
    }

    // 3. Flicker lantern glow softly & position pooled PointLights on closest active lanterns
    if (lampActive && usableLanterns.length > 0) {
      const flicker = 0.94 + Math.sin(elapsed * 5.2) * 0.04 + Math.sin(elapsed * 11.7) * 0.02;
      const glowFactor = THREE.MathUtils.clamp((profile.lanternGlowIntensity - 0.22) / 1.4, 0, 1);
      groundPoolMat.opacity = glowFactor * 0.42 * flicker;
      lanternHaloMat.opacity = glowFactor * 0.72 * flicker;

      if (pooledPointLights.length > 0) {
        for (let k = 0; k < pooledPointLights.length; k++) {
          closestIndices[k] = -1;
          closestDists[k] = Infinity;
        }
        for (let i = 0; i < usableLanterns.length; i++) {
          const l = usableLanterns[i];
          const dx = l.x - cameraPos.x;
          const dz = l.z - cameraPos.z;
          const dSq = dx * dx + dz * dz;
          // Insert into sorted top-K closest lanterns
          for (let k = 0; k < pooledPointLights.length; k++) {
            if (dSq < closestDists[k]) {
              for (let m = pooledPointLights.length - 1; m > k; m--) {
                closestDists[m] = closestDists[m - 1];
                closestIndices[m] = closestIndices[m - 1];
              }
              closestDists[k] = dSq;
              closestIndices[k] = i;
              break;
            }
          }
        }
        const lightPower = glowFactor * 16.0 * flicker;
        for (let k = 0; k < pooledPointLights.length; k++) {
          const idx = closestIndices[k];
          const pl = pooledPointLights[k];
          if (idx >= 0) {
            const l = usableLanterns[idx];
            pl.position.set(l.x, l.lampY, l.z);
            pl.intensity = lightPower;
          } else {
            pl.intensity = 0;
          }
        }
      }
    } else if (pooledPointLights.length > 0) {
      for (let k = 0; k < pooledPointLights.length; k++) {
        pooledPointLights[k].intensity = 0;
      }
    }
  };

  const setParticleScale = (scale: number) => {
    activeParticleScale = Math.max(0.25, Math.min(1.4, scale));
    const ratio = Math.min(1, activeParticleScale / Math.max(0.35, clampedParticleMul));
    if (rainLines) {
      rainLines.geometry.setDrawRange(0, Math.max(20, Math.floor(rainCount * ratio)) * 2);
    }
    if (particlePoints) {
      particlePoints.geometry.setDrawRange(0, Math.max(12, Math.floor(particleCount * ratio)));
    }
  };

  const dispose = () => {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTex) t.dispose();
  };

  return {
    root,
    skyGroup,
    weatherGroup,
    nightLightsGroup,
    applyProfile,
    update,
    setParticleScale,
    dispose,
  };
}
