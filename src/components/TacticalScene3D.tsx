import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { BALANCE } from '../game/balance';
import {
  computeTacticalPath,
  findNearestValidDestination,
  getDebugCollisionPrimitives,
  type CollisionBlockReason,
} from '../game/collisions';
import { computeCombatPreview } from '../game/engine';
import type { BattleState, BattleUnit } from '../game/types';
import {
  createUnitAnimRuntime,
  updateSoldierAnimation,
  updateTankAnimation,
  type UnitAnimRuntime,
} from '../game/three/animController';
import {
  createBloodPoolDecal,
  createCampFlagModel,
  createCraterMesh,
  createFactionCrestTexture,
  createMineModel,
  createObstacleMesh,
  createScenicPerimeterTrees,
  createSecretCacheModel,
  createSeveredLimbMesh,
  createSoldierModel,
  createTankModel,
  type UnitRigUserData,
} from '../game/three/models';
import {
  createNavalDreadnoughtEnvironment,
  createSkyAirshipEnvironment,
  type AnimatedWorldHandle,
} from '../game/three/environments';
import { createProceduralTexturePack } from '../game/three/textures';
import {
  applyGraphicsQualityToRenderer,
  BATTLE_SCALE,
  craterScorchAt,
  createAfterDraw,
  createRoomEnv,
  createStudioRenderer,
  detectRendererInfo,
  detectSoftwareGl,
  disposeObject3D,
  facingToRotationY,
  getGraphicsQualityConfig,
  groundHeightAt,
  loadGraphicsQuality,
  projectCameraMoveInput,
  threeToWorld,
  worldToThree,
  type GraphicsQuality,
  type GraphicsSettings,
} from '../game/three/webgl';
import {
  areGraphicsSettingsEqual,
  deriveBaseQualityTier,
  getGraphicsSettingsForPreset,
  resolveGraphicsParams,
  type ResolvedGraphicsParams,
} from '../game/three/graphicsSettings';

import {
  batchStaticObstaclesIntoSectors,
  createArchitectureResources,
  createDistantWorldBackdrop,
  createWorldThoroughfaresMesh,
  mergeStaticGroupByMaterial,
  resolveBuildingPlanForMap,
} from '../game/three/architecture';
import { createWorldPropsSystem } from '../game/three/worldProps';
import { createBotanicalVegetationSystem } from '../game/three/vegetation';
import {
  createWatercolorPostPipeline,
  loadRenderEffectsSettings,
  resolveArtisticAtmosphere,
  resolveMissionTimeOfDay,
  type RenderEffectsSettings,
  type TimeOfDayLightingProfile,
  type TimeOfDaySelection,
} from '../game/three/watercolorRender';
import { createWorldSurfaceDetailsSystem } from '../game/three/surfaceDetails';
import { createAtmosphericSkyAndWeatherSystem } from '../game/three/atmosphere';
import { createMapSignatureLandmarksSystem } from '../game/three/mapLandmarks';
import {
  computeCommandOverviewPose,
  computeThirdPersonPose,
  createCinematicCameraRigState,
  createMissionIntroFlyover,
  DEFAULT_CAMERA_SETTINGS,
  measureUnitScreenFraming,
  resetCinematicCameraRigVelocity,
  resolveCameraWallCollision,
  sampleMissionIntroFlyover,
  smoothDampAngle,
  smoothDampVec3,
  updateCinematicRigDynamics,
  type CameraCollisionState,
  type CameraSettings,
} from '../game/three/cameraController';
import { audioEngine } from '../game/audio';
import { detectSurfaceTypeAt } from '../game/soundscape';
import {
  CHASM_DEPTH_METERS,
  getContinuousTerrainLevelAt,
  getUnitElevationMeters,
  TERRAIN_LEVEL_METERS,
} from '../game/elevation';
import { localizeText, t, type Locale } from '../game/i18n';
import { computeFixedSubsteps, FramePerfTracker, splitFrameDelta } from '../game/three/perfMetrics';

export type BattleCameraStyle = 'blitz' | 'overview' | 'free';

export interface RoutePreviewInfo {
  status: 'valid' | 'adjusted' | 'blocked';
  distancePx: number;
  apCost: number;
  reason: CollisionBlockReason | null;
  blockerLabel?: string;
}

function format3dUnitName(unit: BattleUnit, locale: Locale): string {
  const full = localizeText(unit.name, locale);
  if (unit.isTank) {
    return full
      .replace(
        /^(Тяжёлый танк|Важкий танк|Средний танк|Середній танк|Лёгкий танк|Легкий танк|Танк|САУ|Heavy Tank|Medium Tank|Light Tank|Tank Destroyer|Assault Gun|Tank|SPG)\s+/i,
        '',
      )
      .replace(/[«»""]/g, '')
      .split(' (')[0]
      .trim();
  }
  return full.split(' ')[0];
}

interface TacticalScene3DProps {
  battle: BattleState;
  paused: boolean;
  cameraStyle: BattleCameraStyle;
  cameraSettings?: CameraSettings;
  graphicsQuality?: GraphicsQuality;
  graphicsSettings?: GraphicsSettings;
  renderEffects?: RenderEffectsSettings;
  timeOfDay?: TimeOfDaySelection;
  debugColliders?: boolean;
  demoMode?: boolean;
  introFlyoverActive?: boolean;
  locale?: Locale;
  onSelectUnit: (unitId: string) => void;
  onMoveInput: (dx: number, dy: number, dt: number, speedScale?: number) => void;
  onSelectTarget: (targetId: string) => void;
  onFireAtTarget: (targetId: string) => void;
  onAttackObstacle?: (obstacleId: string) => void;
  onInspectEnemy?: (unitId: string) => void;
  onRoutePreviewChange?: (info: RoutePreviewInfo | null) => void;
  onIntroFlyoverFinish?: () => void;
}

interface Tracer3D {
  active: boolean;
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  age: number;
  maxAge: number;
}

interface Particle3D {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  size: number;
  color: THREE.Color;
  gravity: number;
}

interface FloatingCallout3D {
  id: number;
  worldPos: THREE.Vector3;
  text: string;
  color: string;
  age: number;
  maxAge: number;
  el: HTMLDivElement;
}

interface SpeechBubble3D {
  id: number;
  unitId: string;
  fallbackPos: THREE.Vector3;
  isTank: boolean;
  age: number;
  maxAge: number;
  el: HTMLDivElement;
}

function createEmotionSvgNode(emotion: 'fierce' | 'determined' | 'focus' | 'triumph' | 'alarm'): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 28 28');
  svg.setAttribute('width', '22');
  svg.setAttribute('height', '22');
  svg.setAttribute('aria-hidden', 'true');

  const mk = (tag: string, attrs: Record<string, string>) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };

  if (emotion === 'fierce') {
    // Classic anime anger/intensity cross-vein emblem
    svg.appendChild(
      mk('path', {
        d: 'M7 11 Q11 11 11 7 M21 11 Q17 11 17 7 M7 17 Q11 17 11 21 M21 17 Q17 17 17 21',
        fill: 'none',
        stroke: '#C92A2A',
        'stroke-width': '2.8',
        'stroke-linecap': 'round',
      }),
    );
  } else if (emotion === 'determined') {
    // Manga impact starburst spark
    svg.appendChild(
      mk('polygon', {
        points: '14,2 17,10 26,10 19,15 22,25 14,19 6,25 9,15 2,10 11,10',
        fill: '#E09224',
        stroke: '#241B12',
        'stroke-width': '1.6',
        'stroke-linejoin': 'round',
      }),
    );
  } else if (emotion === 'focus') {
    // Sharp anime sniper diamond glint
    svg.appendChild(
      mk('path', {
        d: 'M14 2 L17.2 10.8 L26 14 L17.2 17.2 L14 26 L10.8 17.2 L2 14 L10.8 10.8 Z',
        fill: '#3B9BE0',
        stroke: '#16283D',
        'stroke-width': '1.5',
      }),
    );
    svg.appendChild(mk('circle', { cx: '14', cy: '14', r: '2.5', fill: '#FFFFFF' }));
  } else if (emotion === 'triumph') {
    // Radiant golden double-sparkle victory gleam
    svg.appendChild(
      mk('path', {
        d: 'M12 3 L14.5 9.5 L21 12 L14.5 14.5 L12 21 L9.5 14.5 L3 12 L9.5 9.5 Z',
        fill: '#F2B830',
        stroke: '#241B12',
        'stroke-width': '1.4',
      }),
    );
    svg.appendChild(
      mk('path', {
        d: 'M22 16 L23.2 19.2 L26.4 20.4 L23.2 21.6 L22 24.8 L20.8 21.6 L17.6 20.4 L20.8 19.2 Z',
        fill: '#FFE588',
        stroke: '#241B12',
        'stroke-width': '1.1',
      }),
    );
  } else {
    // Bold anime double exclamation (!!)
    svg.appendChild(
      mk('path', {
        d: 'M10 5 L10 16 M18 5 L18 16',
        stroke: '#C92A2A',
        'stroke-width': '3.4',
        'stroke-linecap': 'round',
      }),
    );
    svg.appendChild(mk('circle', { cx: '10', cy: '21.5', r: '2.1', fill: '#C92A2A' }));
    svg.appendChild(mk('circle', { cx: '18', cy: '21.5', r: '2.1', fill: '#C92A2A' }));
  }

  return svg;
}

function areRenderEffectsEqual(a: RenderEffectsSettings, b: RenderEffectsSettings): boolean {
  return (
    a.stylizedLighting === b.stylizedLighting &&
    a.artisticOutlines === b.artisticOutlines &&
    a.watercolorPaper === b.watercolorPaper &&
    a.atmosphericPerspective === b.atmosphericPerspective &&
    a.skyAndClouds === b.skyAndClouds &&
    a.weatherEffects === b.weatherEffects &&
    a.nightLightsAndPuddles === b.nightLightsAndPuddles &&
    a.surfaceDetails === b.surfaceDetails
  );
}

export function TacticalScene3D({
  battle,
  paused,
  cameraStyle,
  cameraSettings = DEFAULT_CAMERA_SETTINGS,
  graphicsQuality = loadGraphicsQuality(),
  graphicsSettings,
  renderEffects = loadRenderEffectsSettings(),
  timeOfDay = 'auto',
  debugColliders = false,
  demoMode = false,
  introFlyoverActive = false,
  locale = 'ru',
  onSelectUnit,
  onMoveInput,
  onSelectTarget,
  onFireAtTarget,
  onAttackObstacle,
  onInspectEnemy,
  onRoutePreviewChange,
  onIntroFlyoverFinish,
}: TacticalScene3DProps) {
  const effectiveGraphicsSettings: GraphicsSettings =
    graphicsSettings ?? getGraphicsSettingsForPreset(graphicsQuality);
  const effectiveBaseTier: GraphicsQuality = deriveBaseQualityTier(effectiveGraphicsSettings);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const battleRef = useRef(battle);
  const pausedRef = useRef(paused);
  const cameraStyleRef = useRef(cameraStyle);
  const cameraSettingsRef = useRef<CameraSettings>(cameraSettings);
  const graphicsQualityRef = useRef<GraphicsQuality>(effectiveBaseTier);
  const graphicsSettingsRef = useRef<GraphicsSettings>(effectiveGraphicsSettings);
  const renderEffectsRef = useRef<RenderEffectsSettings>(renderEffects);
  const timeOfDayRef = useRef<TimeOfDaySelection>(timeOfDay);
  const debugCollidersRef = useRef<boolean>(debugColliders);
  const demoModeRef = useRef(demoMode);
  const introFlyoverActiveRef = useRef(introFlyoverActive);
  const localeRef = useRef<Locale>(locale);
  const callbacksRef = useRef({
    onSelectUnit,
    onMoveInput,
    onSelectTarget,
    onFireAtTarget,
    onAttackObstacle,
    onInspectEnemy,
    onRoutePreviewChange,
    onIntroFlyoverFinish,
  });

  battleRef.current = battle;
  pausedRef.current = paused;
  cameraStyleRef.current = cameraStyle;
  cameraSettingsRef.current = cameraSettings;
  graphicsQualityRef.current = effectiveBaseTier;
  graphicsSettingsRef.current = effectiveGraphicsSettings;
  renderEffectsRef.current = renderEffects;
  timeOfDayRef.current = timeOfDay;
  debugCollidersRef.current = debugColliders;
  demoModeRef.current = demoMode;
  introFlyoverActiveRef.current = introFlyoverActive;
  localeRef.current = locale;
  callbacksRef.current = {
    onSelectUnit,
    onMoveInput,
    onSelectTarget,
    onFireAtTarget,
    onAttackObstacle,
    onInspectEnemy,
    onRoutePreviewChange,
    onIntroFlyoverFinish,
  };

  // Rebuild 3D battlefield cleanly only when structural scene inputs change (mission, weather, base tier, texture or vegetation density)
  const missionKey = `${battle.missionId}:${battle.width}x${battle.height}:${battle.weather?.id ?? 'clear_day'}:${effectiveBaseTier}:${effectiveGraphicsSettings.textureQuality}:${effectiveGraphicsSettings.vegetationDensity}`;

  useEffect(() => {
    const mount = mountRef.current;
    const overlay = overlayRef.current;
    if (!mount || !overlay) return;

    const initialBattle = battleRef.current;
    const weatherId = initialBattle.weather?.id ?? 'clear_day';
    const initialSwProbe = detectSoftwareGl();
    let appliedQuality: GraphicsQuality = graphicsQualityRef.current;
    let appliedGfxSettings: GraphicsSettings = { ...graphicsSettingsRef.current };

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = createStudioRenderer(mount, initialSwProbe, appliedQuality, appliedGfxSettings);
    } catch {
      setWebglFailed(true);
      return;
    }

    const rendererInfo = detectRendererInfo(renderer.getContext());
    const isSoftwareGl = rendererInfo.isSoftwareGl || initialSwProbe;
    let activeQualityCfg = getGraphicsQualityConfig(appliedQuality, isSoftwareGl);
    let activeGfxParams: ResolvedGraphicsParams = resolveGraphicsParams(
      appliedGfxSettings,
      isSoftwareGl,
      window.devicePixelRatio || 1,
    );

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();

    // Stage 5.7 & 5.9: Resolve 7-Time-of-Day + Weather + Biome Artistic Atmosphere Profile
    let appliedTimeOfDay: TimeOfDaySelection = timeOfDayRef.current;
    let appliedEffects: RenderEffectsSettings = { ...renderEffectsRef.current };
    let activeProfile: TimeOfDayLightingProfile = resolveArtisticAtmosphere(
      initialBattle.theme,
      weatherId,
      resolveMissionTimeOfDay(initialBattle.theme, weatherId, appliedTimeOfDay, initialBattle.missionId),
    );

    const sceneBgColor = new THREE.Color(activeProfile.fogColor);
    const sceneFog = new THREE.FogExp2(
      activeProfile.fogColor,
      appliedEffects.atmosphericPerspective ? activeProfile.fogDensity : 0.0005,
    );
    scene.background = sceneBgColor;
    scene.fog = sceneFog;
    renderer.toneMappingExposure = appliedEffects.stylizedLighting ? activeProfile.exposure : 0.94;

    const env = createRoomEnv(renderer);
    scene.environment = env.envMap;

    const camera = new THREE.PerspectiveCamera(
      cameraSettingsRef.current.fov,
      Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
      0.35,
      activeGfxParams.cameraFar,
    );

    // Stage 5.7: Three-point stylized watercolor lighting (warm key + cool atmospheric fill + rim)
    const hemi = new THREE.HemisphereLight(
      activeProfile.hemiSky,
      activeProfile.hemiGround,
      activeProfile.hemiIntensity,
    );
    scene.add(hemi);

    const arenaW = initialBattle.width * BATTLE_SCALE;
    const arenaHVal = initialBattle.height * BATTLE_SCALE;
    const shadowHalfW = Math.max(66, arenaW * 0.62);
    const shadowHalfH = Math.max(50, arenaHVal * 0.65);

    const sun = new THREE.DirectionalLight(activeProfile.sunColor, activeProfile.sunIntensity);
    sun.position.set(
      activeProfile.sunPos[0],
      activeProfile.sunPos[1],
      activeProfile.sunPos[2],
    );
    sun.castShadow = activeQualityCfg.shadowsEnabled;
    if (sun.castShadow) {
      sun.shadow.mapSize.set(activeQualityCfg.shadowMapSize, activeQualityCfg.shadowMapSize);
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 230;
      sun.shadow.camera.left = -shadowHalfW;
      sun.shadow.camera.right = shadowHalfW;
      sun.shadow.camera.top = shadowHalfH;
      sun.shadow.camera.bottom = -shadowHalfH;
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.045;
    }
    scene.add(sun);

    const rim = new THREE.DirectionalLight(activeProfile.rimColor, activeProfile.rimIntensity);
    rim.position.set(
      -activeProfile.sunPos[0] * 0.72,
      Math.max(22, activeProfile.sunPos[1] * 0.52),
      -activeProfile.sunPos[2] * 0.78,
    );
    scene.add(rim);

    // Stage 5.7 & 5.13: Custom Watercolor & Anime Single-Pass Post-Processing Pipeline (AO + FXAA + Outline + Paper)
    const watercolorPipeline = createWatercolorPostPipeline(
      renderer,
      Math.max(1, mount.clientWidth),
      Math.max(1, mount.clientHeight),
      activeProfile,
      appliedEffects,
    );
    watercolorPipeline.applyGraphicsParams(activeGfxParams);

    // Procedural painterly texture pack (sized by Texture Quality setting) & shared modular architecture library
    const textures = createProceduralTexturePack(initialBattle.theme, renderer, isSoftwareGl, {
      terrainSize: activeGfxParams.textureTerrainSize,
      detailSize: activeGfxParams.textureDetailSize,
      anisotropy: activeGfxParams.anisotropy,
    });
    const archResources = createArchitectureResources(initialBattle.theme, textures);

    // 1. HD PBR Geomorphing Terrain (or Armored Naval / Airship Deck + Animated Sea/Sky World!)
    const isVesselBiome =
      initialBattle.theme === 'naval_dreadnought' || initialBattle.theme === 'sky_airship';
    let animatedWorld: AnimatedWorldHandle | null = null;
    if (initialBattle.theme === 'naval_dreadnought') {
      animatedWorld = createNavalDreadnoughtEnvironment(
        initialBattle.width,
        initialBattle.height,
        textures,
        isSoftwareGl,
      );
      scene.add(animatedWorld.group);
    } else if (initialBattle.theme === 'sky_airship') {
      animatedWorld = createSkyAirshipEnvironment(
        initialBattle.width,
        initialBattle.height,
        textures,
      );
      scene.add(animatedWorld.group);
    }

    const terrainW = isVesselBiome ? arenaW + 10 : Math.max(300, arenaW + 170);
    const terrainD = isVesselBiome ? arenaHVal + 4.5 : Math.max(250, arenaHVal + 160);
    const segX = isVesselBiome ? (isSoftwareGl ? 28 : 48) : isSoftwareGl ? 88 : 148;
    const segZ = isVesselBiome ? (isSoftwareGl ? 20 : 36) : isSoftwareGl ? 68 : 116;

    const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const vCount = posAttr.count;
    const terrainCurY = new Float32Array(vCount);
    const terrainTargetY = new Float32Array(vCount);
    const terrainCurCol = new Float32Array(vCount * 3);
    const terrainTargetCol = new Float32Array(vCount * 3);
    const terrainBaseCol = new Float32Array(vCount * 3);

    const computeTerrainVertexBaseColor = (y: number, outIdx: number) => {
      let r = 1;
      let g = 1;
      let b = 1;
      if (isVesselBiome) {
        r = 1;
        g = 1;
        b = 1;
      } else if (y < -2.1) {
        // Sheer mountain chasm / canyon rock walls plunging into shadow
        const depthT = THREE.MathUtils.clamp((-y - 2.1) / (CHASM_DEPTH_METERS - 2.1), 0, 1);
        r = THREE.MathUtils.lerp(0.62, 0.2, depthT);
        g = THREE.MathUtils.lerp(0.64, 0.24, depthT);
        b = THREE.MathUtils.lerp(0.68, 0.3, depthT);
      } else if (initialBattle.theme === 'alpine_snow') {
        const lift = THREE.MathUtils.clamp(y / 14, -0.1, 1);
        r = 0.92 + lift * 0.08;
        g = 0.95 + lift * 0.05;
        b = 1.0;
      } else {
        // Organic geomorphological tinting: lush valleys, rocky/ochre elevated crests
        const hill = THREE.MathUtils.clamp(y / 12, -0.25, 1);
        if (hill > 0.15) {
          r = 1.0 + hill * 0.06;
          g = 1.0 - hill * 0.04;
          b = 0.98 - hill * 0.08;
        } else if (hill < -0.05) {
          r = 0.88;
          g = 0.92;
          b = 0.86;
        }
      }
      terrainBaseCol[outIdx] = r;
      terrainBaseCol[outIdx + 1] = g;
      terrainBaseCol[outIdx + 2] = b;
    };

    // Pre-compute river/canal & mountain chasm 3D footprints so terrain geomorphing carves natural riverbeds and sheer abysses!
    const waterRects = initialBattle.obstacles
      .filter((o) => o.kind === 'water')
      .map((o) => {
        const c = worldToThree(o.x + o.w / 2, o.y + o.h / 2, initialBattle.width, initialBattle.height);
        return {
          minX: c.x - (o.w * BATTLE_SCALE) / 2,
          maxX: c.x + (o.w * BATTLE_SCALE) / 2,
          minZ: c.z - (o.h * BATTLE_SCALE) / 2,
          maxZ: c.z + (o.h * BATTLE_SCALE) / 2,
        };
      });

    const rawChasms = initialBattle.obstacles.filter((o) => o.kind === 'chasm');
    const chasmBridges = initialBattle.obstacles.filter(
      (o) =>
        o.kind === 'bridge' &&
        rawChasms.some(
          (ch) =>
            o.x < ch.x + ch.w + 40 &&
            o.x + o.w > ch.x - 40 &&
            o.y < ch.y + ch.h + 40 &&
            o.y + o.h > ch.y - 40,
        ),
    );
    const chasmRects = [
      ...rawChasms.map((o) => {
        const c = worldToThree(o.x + o.w / 2, o.y + o.h / 2, initialBattle.width, initialBattle.height);
        return {
          minX: c.x - (o.w * BATTLE_SCALE) / 2,
          maxX: c.x + (o.w * BATTLE_SCALE) / 2,
          minZ: c.z - (o.h * BATTLE_SCALE) / 2,
          maxZ: c.z + (o.h * BATTLE_SCALE) / 2,
        };
      }),
      // Also carve the abyss cleanly UNDER bridges spanning chasms so viaduct piers plunge down with zero ground clipping!
      ...chasmBridges.map((o) => {
        const c = worldToThree(o.x + o.w / 2, o.y + o.h / 2, initialBattle.width, initialBattle.height);
        const insetX = Math.max(0.8, (o.w * BATTLE_SCALE) * 0.14);
        return {
          minX: c.x - (o.w * BATTLE_SCALE) / 2 + insetX,
          maxX: c.x + (o.w * BATTLE_SCALE) / 2 - insetX,
          minZ: c.z - (o.h * BATTLE_SCALE) / 2 - 0.6,
          maxZ: c.z + (o.h * BATTLE_SCALE) / 2 + 0.6,
        };
      }),
    ];

    const sampleGeomorphTerrainY = (
      vx: number,
      vz: number,
      cratersList: BattleState['craters'],
    ): number => {
      let y = groundHeightAt(
        vx,
        vz,
        initialBattle.width,
        initialBattle.height,
        initialBattle.theme,
        cratersList,
      );
      if (waterRects.length > 0) {
        let minEdgeDist = Infinity;
        for (let w = 0; w < waterRects.length; w++) {
          const wr = waterRects[w];
          const dx = vx < wr.minX ? wr.minX - vx : vx > wr.maxX ? vx - wr.maxX : 0;
          const dz = vz < wr.minZ ? wr.minZ - vz : vz > wr.maxZ ? vz - wr.maxZ : 0;
          const d = Math.hypot(dx, dz);
          if (d < minEdgeDist) minEdgeDist = d;
        }
        if (minEdgeDist < 2.6) {
          const t = Math.max(0, 1 - minEdgeDist / 2.6);
          const smoothT = t * t * (3 - 2 * t);
          // Smoothly carve riverbank below water surface (-1.5m) so rolling hills never poke through water
          y = THREE.MathUtils.lerp(y, -1.5, smoothT);
        }
      }
      if (chasmRects.length > 0) {
        let minChasmDist = Infinity;
        for (let ch = 0; ch < chasmRects.length; ch++) {
          const cr = chasmRects[ch];
          const dx = vx < cr.minX ? cr.minX - vx : vx > cr.maxX ? vx - cr.maxX : 0;
          const dz = vz < cr.minZ ? cr.minZ - vz : vz > cr.maxZ ? vz - cr.maxZ : 0;
          const d = Math.hypot(dx, dz);
          if (d < minChasmDist) minChasmDist = d;
        }
        if (minChasmDist < 1.8) {
          // Steep rocky rim bevel plunging sharply down into the -14.5m mountain chasm!
          const t = Math.max(0, 1 - minChasmDist / 1.8);
          const steepT = t * t * (3 - 2 * t);
          y = THREE.MathUtils.lerp(y, -CHASM_DEPTH_METERS, steepT);
        }
      }
      return y;
    };

    for (let i = 0; i < vCount; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const baseY = sampleGeomorphTerrainY(vx, vz, initialBattle.craters);
      posAttr.setY(i, baseY);
      terrainCurY[i] = baseY;
      terrainTargetY[i] = baseY;
      const i3 = i * 3;
      computeTerrainVertexBaseColor(baseY, i3);
      const scorch = craterScorchAt(vx, vz, initialBattle.width, initialBattle.height, initialBattle.craters);
      terrainCurCol[i3] = THREE.MathUtils.lerp(terrainBaseCol[i3], 0.34, scorch);
      terrainCurCol[i3 + 1] = THREE.MathUtils.lerp(terrainBaseCol[i3 + 1], 0.3, scorch);
      terrainCurCol[i3 + 2] = THREE.MathUtils.lerp(terrainBaseCol[i3 + 2], 0.26, scorch);
      terrainTargetCol[i3] = terrainCurCol[i3];
      terrainTargetCol[i3 + 1] = terrainCurCol[i3 + 1];
      terrainTargetCol[i3 + 2] = terrainCurCol[i3 + 2];
    }
    const colorAttr = new THREE.BufferAttribute(terrainCurCol, 3);
    terrainGeo.setAttribute('color', colorAttr);
    terrainGeo.computeVertexNormals();

    let lastMorphedCraterCount = initialBattle.craters?.length ?? 0;
    let geomorphActive = false;

    const terrainMat = new THREE.MeshStandardMaterial({
      map: textures.terrainMap,
      normalMap: isSoftwareGl ? null : textures.terrainNormal,
      normalScale: new THREE.Vector2(isVesselBiome ? 0.9 : 0.72, isVesselBiome ? 0.9 : 0.72),
      roughnessMap: isSoftwareGl ? null : textures.terrainRoughness,
      roughness: isVesselBiome ? 0.62 : 0.92,
      metalness: isVesselBiome ? 0.32 : 0.03,
      vertexColors: true,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // Biome-specific ground thoroughfare & authored multi-avenue street networks
    const hasAuthoredRoads =
      (initialBattle.roads && initialBattle.roads.length > 0) ||
      (initialBattle.districts && initialBattle.districts.some((d) => d.kind === 'plaza' || d.kind === 'park'));
    const isUrbanBiome =
      initialBattle.theme === 'brul_city' ||
      initialBattle.theme === 'osthaven_urban' ||
      initialBattle.theme === 'eisengrad_capital';

    if (hasAuthoredRoads) {
      const thoroughfares = createWorldThoroughfaresMesh(initialBattle, textures, archResources);
      scene.add(thoroughfares);
    } else if (isUrbanBiome) {
      const avenueMat = new THREE.MeshStandardMaterial({
        map: textures.cobbleMap,
        normalMap: textures.cobbleNormal,
        roughnessMap: textures.cobbleRoughness,
        normalScale: new THREE.Vector2(0.8, 0.8),
        color:
          initialBattle.theme === 'eisengrad_capital'
            ? 0x76747a
            : initialBattle.theme === 'osthaven_urban'
              ? 0x86817a
              : 0xb6ab9a,
        roughness: 0.88,
      });
      const curbMat = new THREE.MeshStandardMaterial({
        map: textures.sidewalkMap,
        normalMap: textures.sidewalkNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
        color: initialBattle.theme === 'eisengrad_capital' ? 0xa39b8e : 0xc5baa5,
        roughness: 0.84,
      });
      const railMat = new THREE.MeshStandardMaterial({
        color: 0x454a52,
        metalness: 0.75,
        roughness: 0.35,
      });

      // Central Grand Boulevard (sits along z=0 where terrain relief smoothly zeroes out)
      const aveCenter = new THREE.Mesh(new THREE.PlaneGeometry(arenaW + 24, 6.4), avenueMat);
      aveCenter.rotation.x = -Math.PI / 2;
      aveCenter.position.set(0, 0.025, 0);
      aveCenter.receiveShadow = true;
      scene.add(aveCenter);

      // Central Boulevard Tram Rails & Stone Sidewalk Curbs
      for (const rz of [-0.95, 0.95]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(arenaW + 22, 0.04, 0.1), railMat);
        rail.position.set(0, 0.04, rz);
        scene.add(rail);
      }
      for (const cz of [-3.3, 3.3]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(arenaW + 18, 0.09, 0.26), curbMat);
        curb.position.set(0, 0.05, cz);
        scene.add(curb);
      }
    } else if (!isVesselBiome && initialBattle.theme !== 'verden_night') {
      const roadW =
        initialBattle.theme === 'foundry_dusk'
          ? 6.8
          : initialBattle.theme === 'harbor_coast'
            ? 7.2
            : initialBattle.theme === 'iron_bastion'
              ? 5.2
              : 5.8;
      const isSnowRoad = initialBattle.theme === 'alpine_snow';
      const isCobbleRoad =
        initialBattle.theme === 'valley_bridge' ||
        initialBattle.theme === 'aether_ruins' ||
        initialBattle.theme === 'harbor_coast';
      const roadMap = isSnowRoad
        ? textures.snowMap
        : isCobbleRoad
          ? textures.cobbleMap
          : textures.dirtMap;
      const roadNormal = isSnowRoad
        ? textures.snowNormal
        : isCobbleRoad
          ? textures.cobbleNormal
          : textures.dirtNormal;
      const roadColor =
        initialBattle.theme === 'foundry_dusk'
          ? 0x8a7d70
          : initialBattle.theme === 'alpine_snow'
            ? 0xd5e0ea
            : initialBattle.theme === 'aether_ruins'
              ? 0x909da8
              : initialBattle.theme === 'harbor_coast'
                ? 0xa49f96
                : initialBattle.theme === 'iron_bastion'
                  ? 0x92897d
                  : 0xd0c2a8;
      const roadMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(arenaW + 18, roadW),
        new THREE.MeshStandardMaterial({
          map: roadMap,
          normalMap: roadNormal,
          normalScale: new THREE.Vector2(0.7, 0.7),
          color: roadColor,
          roughness: 0.9,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      roadMesh.rotation.x = -Math.PI / 2;
      roadMesh.position.y = 0.028;
      roadMesh.receiveShadow = true;
      scene.add(roadMesh);
    }

    // Subtle playable sector brass border stakes/line
    const arenaH = initialBattle.height * BATTLE_SCALE;
    const borderPts = [
      new THREE.Vector3(-arenaW / 2, 0.06, -arenaH / 2),
      new THREE.Vector3(arenaW / 2, 0.06, -arenaH / 2),
      new THREE.Vector3(arenaW / 2, 0.06, arenaH / 2),
      new THREE.Vector3(-arenaW / 2, 0.06, arenaH / 2),
      new THREE.Vector3(-arenaW / 2, 0.06, -arenaH / 2),
    ];
    const borderLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(borderPts),
      new THREE.LineBasicMaterial({ color: 0xd9b366, transparent: true, opacity: 0.35 }),
    );
    scene.add(borderLine);

    // 2. Perimeter Scenic Alpine Trees, Instanced Street Furniture & Distant World Horizon
    const perimeterTrees = createScenicPerimeterTrees(
      initialBattle.width,
      initialBattle.height,
      initialBattle.theme,
    );
    scene.add(perimeterTrees);

    const sampleStaticGroundY = (vx: number, vz: number) =>
      groundHeightAt(vx, vz, initialBattle.width, initialBattle.height, initialBattle.theme);

    const archDetailTier: GraphicsQuality = appliedQuality;
    const buildingPlan = resolveBuildingPlanForMap(
      initialBattle.obstacles,
      initialBattle.theme,
      archResources.facadeMats.length,
      archResources.roofMats.length,
      archResources.awningMats.length,
      initialBattle.districts,
      initialBattle.width,
      initialBattle.height,
    );

    // Stage 5.5: 68+ Contextual European & Biome Decorative World Props (100% GPU-Instanced + Culling)
    const worldPropsSystem = createWorldPropsSystem(
      initialBattle,
      buildingPlan,
      sampleStaticGroundY,
      isSoftwareGl,
      appliedQuality,
      activeGfxParams.drawDistanceScale,
    );
    scene.add(worldPropsSystem.root);

    // Stage 5.6: 10 Branching Botanical Tree Species + 10 Ground-Cover Micro-Flora + GPU Wind + Distance LOD
    const vegetationSystem = createBotanicalVegetationSystem(
      initialBattle,
      sampleStaticGroundY,
      isSoftwareGl,
      appliedQuality,
      {
        densityMultiplier: activeGfxParams.vegetationScale,
        drawDistanceScale: activeGfxParams.drawDistanceScale,
      },
    );
    scene.add(vegetationSystem.root);

    // Stage 5.8: World Surface Storytelling Decals (Curbs, Cracks, Tracks, Grime, Transitions) & Reflective Puddles
    const surfaceDetailsSystem = createWorldSurfaceDetailsSystem(
      initialBattle,
      sampleStaticGroundY,
      appliedQuality,
      worldPropsSystem.lanternAnchors,
      activeProfile,
    );
    scene.add(surfaceDetailsSystem.root);

    // Stage 5.9: Painterly Watercolor Sky Dome, Moving Clouds, Dynamic 3D Weather & Night Lantern Illumination
    const atmosphereSystem = createAtmosphericSkyAndWeatherSystem(
      initialBattle.theme,
      weatherId,
      activeProfile,
      worldPropsSystem.lanternAnchors,
      appliedQuality,
      isSoftwareGl,
      activeGfxParams.particleScale,
    );
    scene.add(atmosphereSystem.root);

    // Live helper applying Time of Day & Per-Effect toggles across lights, fog, windows, lanterns, sky & shader
    const applyAtmosphereAndEffects = (
      profile: TimeOfDayLightingProfile,
      effects: RenderEffectsSettings,
    ) => {
      sceneBgColor.setHex(profile.fogColor);
      sceneFog.color.setHex(profile.fogColor);
      sceneFog.density = effects.atmosphericPerspective ? profile.fogDensity : 0.0005;

      const stylized = effects.stylizedLighting;
      sun.color.setHex(stylized ? profile.sunColor : 0xfff5e4);
      sun.intensity = stylized ? profile.sunIntensity : Math.min(1.55, profile.sunIntensity * 0.92);
      sun.position.set(profile.sunPos[0], profile.sunPos[1], profile.sunPos[2]);

      hemi.color.setHex(stylized ? profile.hemiSky : 0xd6e2ee);
      hemi.groundColor.setHex(stylized ? profile.hemiGround : 0x5c5850);
      hemi.intensity = stylized ? profile.hemiIntensity : Math.max(0.62, profile.hemiIntensity);

      rim.color.setHex(profile.rimColor);
      rim.intensity = stylized ? profile.rimIntensity : profile.rimIntensity * 0.35;
      rim.position.set(
        -profile.sunPos[0] * 0.72,
        Math.max(22, profile.sunPos[1] * 0.52),
        -profile.sunPos[2] * 0.78,
      );

      renderer.toneMappingExposure = stylized ? profile.exposure : 0.94;

      // Night/dusk building windows, tower clocks & street lanterns react live to Time of Day & toggle
      const glowOn = effects.nightLightsAndPuddles;
      if (glowOn && profile.nightFactor >= 0.25) {
        archResources.litWindowMat.color.setHex(0xffe09a);
        archResources.litWindowMat.emissive.setHex(0xffa634);
        archResources.litWindowMat.emissiveIntensity = profile.windowGlowIntensity * 1.45;
      } else {
        archResources.litWindowMat.color.setHex(archResources.palette.litWindowColor);
        archResources.litWindowMat.emissive.setHex(archResources.palette.litWindowEmissive);
        archResources.litWindowMat.emissiveIntensity = glowOn ? profile.windowGlowIntensity : 0.08;
      }
      archResources.clockFaceMat.emissiveIntensity = glowOn
        ? Math.max(0.28, profile.windowGlowIntensity * 0.85)
        : 0.15;
      worldPropsSystem.setGlowIntensity(glowOn ? profile.lanternGlowIntensity : 0.08);

      atmosphereSystem.applyProfile(profile, weatherId);
      watercolorPipeline.applyProfile(profile, effects);
    };

    applyAtmosphereAndEffects(activeProfile, appliedEffects);

    const distantBackdrop = createDistantWorldBackdrop(
      initialBattle,
      archResources,
      sampleStaticGroundY,
      isSoftwareGl,
      appliedQuality,
    );
    scene.add(distantBackdrop);

    // Stage 5.10: Bespoke Signature Landmarks & Atmospheric Vista Composition for all 13 Maps
    const mapLandmarksSystem = createMapSignatureLandmarksSystem(
      initialBattle,
      textures,
      archResources,
      sampleStaticGroundY,
      appliedQuality,
      isSoftwareGl,
    );
    scene.add(mapLandmarksSystem.root);

    // 3. Battlefield Obstacles, Scene-Wide Sector Batching, Destructible Click Hitboxes & Landmines
    const obstacleMeshes = new Map<string, THREE.Group>();
    const batchedObstacleIds = new Set<string>();
    const cutawayBuildings = new Map<
      string,
      { roofGroup: THREE.Group | null; secondFloorGroup: THREE.Group | null }
    >();
    const obstacleDestroyedState = new Map<string, boolean>();
    const destructibleHitboxes: THREE.Mesh[] = [];
    const mineMeshes = new Map<string, THREE.Group>();
    const solidWallColliders: THREE.Object3D[] = [];
    const windmillBladesList: THREE.Group[] = [];
    const staticBatchItems: Array<{ group: THREE.Group; isSolidWallCollider: boolean }> = [];

    for (const obs of initialBattle.obstacles) {
      const obsGroup = createObstacleMesh(
        obs,
        initialBattle.width,
        initialBattle.height,
        initialBattle.theme,
        textures,
        archResources,
        archDetailTier,
        buildingPlan.get(obs.id),
      );
      const isSolidWallCollider =
        (obs.kind === 'building' && !obs.enterable) ||
        obs.kind === 'wall' ||
        (obs.kind === 'rail' && obs.blocksMovement);
      const canBatchStatically =
        !obs.destructibleByFire &&
        !obs.destructibleByTank &&
        !obs.enterable &&
        !obs.destroyed &&
        !obsGroup.userData.windmillBlades &&
        obs.kind !== 'water' &&
        obs.kind !== 'chasm';

      if (canBatchStatically) {
        staticBatchItems.push({ group: obsGroup, isSolidWallCollider });
        batchedObstacleIds.add(obs.id);
        continue;
      }

      // Merge multi-part destructible/dynamic obstacles (sandbags, crates, barrels, fences, tall grass)
      // down to 1-2 draw calls each while keeping every obstacle individually destroyable & clickable
      let finalObsGroup = obsGroup;
      if (
        !obs.enterable &&
        !obsGroup.userData.windmillBlades &&
        obs.kind !== 'water' &&
        obs.kind !== 'chasm'
      ) {
        const mergedObs = mergeStaticGroupByMaterial(obsGroup);
        mergedObs.position.copy(obsGroup.position);
        mergedObs.rotation.copy(obsGroup.rotation);
        mergedObs.scale.copy(obsGroup.scale);
        mergedObs.visible = obsGroup.visible;
        finalObsGroup = mergedObs;
      }

      scene.add(finalObsGroup);
      obstacleMeshes.set(obs.id, finalObsGroup);
      obstacleDestroyedState.set(obs.id, Boolean(obs.destroyed));
      if (obs.enterable && finalObsGroup.userData.enterable) {
        cutawayBuildings.set(obs.id, {
          roofGroup: (finalObsGroup.userData.roofGroup as THREE.Group | undefined) ?? null,
          secondFloorGroup: (finalObsGroup.userData.secondFloorGroup as THREE.Group | undefined) ?? null,
        });
      }
      if (finalObsGroup.userData.windmillBlades) {
        windmillBladesList.push(finalObsGroup.userData.windmillBlades as THREE.Group);
      }
      if (isSolidWallCollider) {
        solidWallColliders.push(finalObsGroup);
      }
      if (obs.destructibleByFire || obs.destructibleByTank) {
        const hitW = Math.max(2.0, obs.w * BATTLE_SCALE + 0.5);
        const hitD = Math.max(2.0, obs.h * BATTLE_SCALE + 0.5);
        const hitMesh = new THREE.Mesh(
          new THREE.BoxGeometry(hitW, 1.9, hitD),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        hitMesh.position.y = 0.95;
        hitMesh.userData = { obstacleId: obs.id };
        finalObsGroup.add(hitMesh);
        destructibleHitboxes.push(hitMesh);
      }
    }

    const staticSectorBatch = batchStaticObstaclesIntoSectors(
      staticBatchItems,
      arenaW,
      arenaH,
      appliedQuality,
    );
    scene.add(staticSectorBatch.root);
    for (const cm of staticSectorBatch.colliderMeshes) {
      solidWallColliders.push(cm);
    }

    // 4. Player & Enemy 3D Military Bases (2-Turn Hold Capture Zones)
    const campModels = new Map<
      string,
      {
        group: THREE.Group;
        flagMesh: THREE.Mesh;
        ringMesh: THREE.Mesh;
        progressRing: THREE.Mesh;
        baseOwner: string;
      }
    >();
    const campLabels = new Map<string, HTMLDivElement>();
    for (const camp of initialBattle.camps) {
      const built = createCampFlagModel(camp.id, camp.owner, camp.isObjective, camp.radius);
      const pos = worldToThree(camp.x, camp.y, initialBattle.width, initialBattle.height);
      const campGroundY = groundHeightAt(
        pos.x,
        pos.z,
        initialBattle.width,
        initialBattle.height,
        initialBattle.theme,
        initialBattle.craters,
      );
      built.group.position.set(pos.x, campGroundY, pos.z);
      scene.add(built.group);
      campModels.set(camp.id, { ...built, baseOwner: camp.owner });

      const labelEl = document.createElement('div');
      labelEl.className =
        'absolute top-0 left-0 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide border whitespace-nowrap shadow-md';
      labelEl.style.willChange = 'transform';
      labelEl.style.backgroundColor = 'rgba(24, 20, 16, 0.9)';
      labelEl.style.color = camp.owner === 'ardenna' ? '#9FD4FF' : '#F5D68E';
      labelEl.style.borderColor =
        camp.owner === 'ardenna' ? 'rgba(92, 169, 232, 0.75)' : 'rgba(224, 110, 99, 0.8)';
      const initLoc = localeRef.current;
      const rolePrefix =
        camp.owner === 'ardenna' ? t(initLoc, 'sceneCampArdenna') : t(initLoc, 'sceneCampImperial');
      labelEl.textContent = `${rolePrefix}: ${localizeText(camp.name, initLoc)}`;
      overlay.appendChild(labelEl);
      campLabels.set(camp.id, labelEl);
    }

    // 4B. Hidden 3D Map Secret Caches
    const secretModels = new Map<string, THREE.Group>();
    for (const sec of initialBattle.secrets ?? []) {
      const model = createSecretCacheModel(sec.id, sec.kind);
      const pos = worldToThree(sec.x, sec.y, initialBattle.width, initialBattle.height);
      const secGroundY = groundHeightAt(
        pos.x,
        pos.z,
        initialBattle.width,
        initialBattle.height,
        initialBattle.theme,
        initialBattle.craters,
      );
      model.position.set(pos.x, secGroundY + sec.elevation * TERRAIN_LEVEL_METERS, pos.z);
      model.visible = !sec.discovered;
      scene.add(model);
      secretModels.set(sec.id, model);
    }

    // 5. Composite 3D Unit Rigs + Projected Name/HP Badges
    const unitRigs = new Map<string, THREE.Group>();
    const unitHitboxes: THREE.Mesh[] = [];
    const unitBadges = new Map<
      string,
      {
        root: HTMLDivElement;
        bar: HTMLDivElement;
        nameEl: HTMLSpanElement;
        coverEl: HTMLSpanElement;
        statusEl: HTMLSpanElement;
      }
    >();

    // Persistent 3D Blood Pools, Blast Craters, Tumbling Severed Limbs & Physics Wooden Debris
    const bloodPoolMeshes = new Map<number, THREE.Group>();
    const craterMeshes = new Map<string, THREE.Group>();
    const processedWoodDebrisIds = new Set<number>();
    // Stage 5.13: Object Pool for Wood Debris Planks (1 shared BoxGeometry + 4 shared wood materials -> 0 per-impact allocations!)
    const MAX_WOOD_DEBRIS = 48;
    const woodDebrisGeo = new THREE.BoxGeometry(1, 1, 1);
    const woodDebrisMats = [0x875c36, 0x6b4526, 0x9c7248, 0x54361d].map(
      (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, metalness: 0.04 }),
    );
    let woodDebrisCursor = 0;
    const woodDebrisBodies: {
      active: boolean;
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      angVel: THREE.Vector3;
      settled: boolean;
    }[] = [];
    for (let i = 0; i < MAX_WOOD_DEBRIS; i++) {
      const m = new THREE.Mesh(woodDebrisGeo, woodDebrisMats[i % woodDebrisMats.length]);
      m.visible = false;
      m.castShadow = !isSoftwareGl && activeQualityCfg.shadowsEnabled;
      m.receiveShadow = !isSoftwareGl;
      scene.add(m);
      woodDebrisBodies.push({
        active: false,
        mesh: m,
        vel: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
        settled: true,
      });
    }
    const beamEffects: {
      group: THREE.Group;
      age: number;
      maxAge: number;
    }[] = [];
    const severedLimbBodies = new Map<
      number,
      {
        group: THREE.Group;
        vel: THREE.Vector3;
        angVel: THREE.Vector3;
        floorY: number;
        settled: boolean;
        trailTimer: number;
      }
    >();

    for (const unit of initialBattle.units) {
      const rig = unit.isTank
        ? createTankModel(
            unit.id,
            unit.faction,
            unit.isBoss,
            textures,
            unit.faction === 'ardenna' &&
              (unit.id === 'p_edelweiss' || unit.characterId === 'tank_edelweiss')
              ? initialBattle.tankCustomization
              : undefined,
          )
        : createSoldierModel(
            unit.id,
            unit.unitClass,
            unit.faction,
            unit.characterId,
            textures,
            unit.faction === 'ardenna' ? unit.skinId : undefined,
            unit.isValkyriaBeam || unit.archetype === 'valkyria',
          );
      // On Low graphics tier, skip microscopic 2cm facial overlay draw calls (eyelids/brows/mouth)
      // while preserving full silhouettes, animations, and Medium/High facial expressions
      if (appliedQuality === 'low' && !unit.isTank) {
        const ud = rig.userData as UnitRigUserData;
        for (const tiny of [ud.eyelidLeft, ud.eyelidRight, ud.browLeft, ud.browRight, ud.mouthMesh, ud.eyeLeft, ud.eyeRight]) {
          if (tiny) tiny.visible = false;
        }
      }
      const pos = worldToThree(unit.x, unit.y, initialBattle.width, initialBattle.height);
      const initGY = groundHeightAt(
        pos.x,
        pos.z,
        initialBattle.width,
        initialBattle.height,
        initialBattle.theme,
        initialBattle.craters,
      );
      const initElevY = getUnitElevationMeters(unit, initialBattle.obstacles);
      rig.position.set(pos.x, initGY + initElevY, pos.z);
      rig.rotation.y = facingToRotationY(unit.facing);
      scene.add(rig);
      unitRigs.set(unit.id, rig);

      // Invisible generous raycast capsule/cylinder hitbox for crisp clicking
      const hitbox = new THREE.Mesh(
        new THREE.CylinderGeometry(unit.isTank ? 2.6 : 1.35, unit.isTank ? 2.6 : 1.35, unit.isTank ? 3.2 : 2.8, 10),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitbox.position.y = unit.isTank ? 1.6 : 1.4;
      hitbox.userData = { unitId: unit.id };
      rig.add(hitbox);
      unitHitboxes.push(hitbox);

      // Lightweight projected HP/Nameplate element (zero backdrop-blur)
      const badge = document.createElement('div');
      badge.className = 'absolute top-0 left-0 flex flex-col items-center';
      badge.style.willChange = 'transform';

      const header = document.createElement('div');
      header.className = 'flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap';
      header.style.backgroundColor = 'rgba(20, 17, 14, 0.84)';
      header.style.color = '#F5EDD9';
      header.style.border = `1px solid ${unit.faction === 'ardenna' ? 'rgba(92, 169, 232, 0.65)' : 'rgba(224, 102, 92, 0.65)'}`;

      const nameEl = document.createElement('span');
      nameEl.textContent = format3dUnitName(unit, localeRef.current);

      const coverEl = document.createElement('span');
      coverEl.textContent = '◈';
      coverEl.style.color = '#7BD490';
      coverEl.style.display = 'none';

      const statusEl = document.createElement('span');
      statusEl.className = 'text-[9px] font-bold tracking-wider';
      statusEl.style.color = '#F5D68E';
      statusEl.style.display = 'none';

      header.appendChild(nameEl);
      header.appendChild(coverEl);
      header.appendChild(statusEl);

      const barWrap = document.createElement('div');
      barWrap.className = 'w-14 h-1.5 mt-0.5 overflow-hidden';
      barWrap.style.backgroundColor = 'rgba(14, 12, 10, 0.88)';
      barWrap.style.border = '1px solid rgba(242, 233, 213, 0.35)';

      const bar = document.createElement('div');
      bar.className = 'h-full';
      bar.style.backgroundColor = unit.faction === 'ardenna' ? '#4FA6E8' : '#E0574F';
      bar.style.width = '100%';
      barWrap.appendChild(bar);

      badge.appendChild(header);
      badge.appendChild(barWrap);
      overlay.appendChild(badge);
      unitBadges.set(unit.id, { root: badge, bar, nameEl, coverEl, statusEl });
    }

    // 6. Tactical 3D Indicators (Range Ring, Waypoint Beacon, Sightline, Brass Reticle, AoE Ring)
    const rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.97, 1, 56),
      new THREE.MeshBasicMaterial({
        color: 0xe6be6a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    rangeRing.rotation.x = -Math.PI / 2;
    rangeRing.position.y = 0.06;
    rangeRing.visible = false;
    scene.add(rangeRing);

    const waypointGroup = new THREE.Group();
    const wpRingMat = new THREE.MeshBasicMaterial({
      color: 0x57e389,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const wpRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.86, 24), wpRingMat);
    wpRing.rotation.x = -Math.PI / 2;
    wpRing.position.y = 0.08;
    const wpPillarMat = new THREE.MeshBasicMaterial({ color: 0x57e389, transparent: true, opacity: 0.88 });
    const wpPillar = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 6), wpPillarMat);
    wpPillar.rotation.x = Math.PI;
    wpPillar.position.y = 1.1;
    waypointGroup.add(wpRing, wpPillar);
    waypointGroup.visible = false;
    scene.add(waypointGroup);

    // 3D A* Tactical Route Preview Ribbon (green = reachable, yellow = adjusted/partial, red = blocked)
    const MAX_ROUTE_PTS = 48;
    const routeLinePos = new Float32Array(MAX_ROUTE_PTS * 3);
    const routeLineGeo = new THREE.BufferGeometry();
    routeLineGeo.setAttribute('position', new THREE.BufferAttribute(routeLinePos, 3));
    routeLineGeo.setDrawRange(0, 0);
    const routeLineMat = new THREE.LineBasicMaterial({
      color: 0x57e389,
      transparent: true,
      opacity: 0.9,
    });
    const routeLine = new THREE.Line(routeLineGeo, routeLineMat);
    routeLine.visible = false;
    routeLine.frustumCulled = false;
    scene.add(routeLine);

    // Optional Debug Collider / Nav Overlay (OFF by default, zero cost when disabled)
    const debugGroup = new THREE.Group();
    debugGroup.visible = false;
    scene.add(debugGroup);
    let lastDebugSignature = '';

    const sightLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(0, 1, 0),
    ]);
    const sightLineMat = new THREE.LineBasicMaterial({
      color: 0xf5d68e,
      transparent: true,
      opacity: 0.92,
    });
    const sightLine = new THREE.Line(sightLineGeo, sightLineMat);
    sightLine.visible = false;
    scene.add(sightLine);

    const reticleGroup = new THREE.Group();
    const reticleOuter = new THREE.Mesh(
      new THREE.RingGeometry(1.55, 1.85, 32),
      new THREE.MeshBasicMaterial({
        color: 0xf5c85c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    reticleOuter.rotation.x = -Math.PI / 2;
    reticleOuter.position.y = 0.1;
    const reticleHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.08, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd778,
        transparent: true,
        opacity: 0.85,
      }),
    );
    reticleHalo.rotation.x = Math.PI / 2;
    reticleHalo.position.y = 1.6;
    reticleGroup.add(reticleOuter, reticleHalo);
    reticleGroup.visible = false;
    scene.add(reticleGroup);

    const aoeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1, 40),
      new THREE.MeshBasicMaterial({
        color: 0xff8c42,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    aoeRing.rotation.x = -Math.PI / 2;
    aoeRing.position.y = 0.09;
    aoeRing.visible = false;
    scene.add(aoeRing);

    // 7. Pooled InstancedMesh 3D Particles (Explosions, Smoke, Sparks, Ambient Petals)
    const MAX_PARTICLES = 220;
    const particleGeo = new THREE.IcosahedronGeometry(0.24, 0);
    const particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
    particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    particleMesh.frustumCulled = false;
    scene.add(particleMesh);

    const particles: Particle3D[] = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      pos: new THREE.Vector3(0, -100, 0),
      vel: new THREE.Vector3(),
      age: 0,
      maxAge: 1,
      size: 0.001,
      color: new THREE.Color(0xffffff),
      gravity: 0,
    }));
    let particleCursor = 0;

    const spawnBurst = (
      origin: THREE.Vector3,
      count: number,
      hex: number,
      speed: number,
      size: number,
      gravity = 7.5,
    ) => {
      for (let i = 0; i < count; i++) {
        const p = particles[particleCursor];
        particleCursor = (particleCursor + 1) % MAX_PARTICLES;
        p.active = true;
        p.pos.copy(origin);
        const theta = Math.random() * Math.PI * 2;
        const elev = (Math.random() * 0.75 + 0.2) * speed;
        const horiz = (Math.random() * 0.8 + 0.25) * speed;
        p.vel.set(Math.cos(theta) * horiz, elev, Math.sin(theta) * horiz);
        p.age = 0;
        p.maxAge = 0.38 + Math.random() * 0.55;
        p.size = size * (0.65 + Math.random() * 0.8);
        p.color.setHex(hex);
        p.gravity = gravity;
      }
    };

    // Stage 5.13: Pre-allocated Object Pool for 3D Shell Tracers (shared geometry + cached color materials)
    const MAX_TRACERS = 32;
    const tracers: Tracer3D[] = [];
    const callouts: FloatingCallout3D[] = [];
    const speechBubbles: SpeechBubble3D[] = [];
    const tracerGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6);
    tracerGeo.rotateX(Math.PI / 2);
    const tracerMatCache = new Map<number, THREE.MeshBasicMaterial>();
    const getTracerMaterial = (hex: number): THREE.MeshBasicMaterial => {
      let mat = tracerMatCache.get(hex);
      if (!mat) {
        mat = new THREE.MeshBasicMaterial({ color: hex });
        tracerMatCache.set(hex, mat);
      }
      return mat;
    };
    const defaultTracerMat = getTracerMaterial(0xffe08a);
    for (let i = 0; i < MAX_TRACERS; i++) {
      const mesh = new THREE.Mesh(tracerGeo, defaultTracerMat);
      mesh.visible = false;
      scene.add(mesh);
      tracers.push({
        active: false,
        mesh,
        from: new THREE.Vector3(),
        to: new THREE.Vector3(),
        age: 0,
        maxAge: 0.22,
      });
    }
    let tracerCursor = 0;

    const spawnTracer = (from: THREE.Vector3, to: THREE.Vector3, colorHex: number) => {
      const slot = tracers[tracerCursor];
      tracerCursor = (tracerCursor + 1) % MAX_TRACERS;
      slot.active = true;
      slot.mesh.material = getTracerMaterial(colorHex);
      slot.mesh.position.copy(from);
      slot.mesh.lookAt(to);
      slot.mesh.visible = true;
      slot.from.copy(from);
      slot.to.copy(to);
      slot.age = 0;
      slot.maxAge = 0.22;
    };

    const spawnValkyriaBeam = (from: THREE.Vector3, to: THREE.Vector3) => {
      const beamGroup = new THREE.Group();
      const dist = Math.max(0.5, from.distanceTo(to));
      const mid = from.clone().add(to).multiplyScalar(0.5);

      const outerGeo = new THREE.CylinderGeometry(0.32, 0.42, dist, 10);
      outerGeo.rotateX(Math.PI / 2);
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0x35d6ff,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const outerMesh = new THREE.Mesh(outerGeo, outerMat);

      const coreGeo = new THREE.CylinderGeometry(0.11, 0.14, dist, 8);
      coreGeo.rotateX(Math.PI / 2);
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xf2ffff,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);

      beamGroup.add(outerMesh, coreMesh);
      beamGroup.position.copy(mid);
      beamGroup.lookAt(to);
      scene.add(beamGroup);
      beamEffects.push({ group: beamGroup, age: 0, maxAge: 0.58 });
    };

    const spawnCallout = (pos: THREE.Vector3, text: string, color: string) => {
      const localized = localizeText(text, localeRef.current);
      const el = document.createElement('div');
      el.className = 'absolute top-0 left-0 font-bold text-sm tracking-wide whitespace-nowrap';
      el.style.color = color;
      el.style.textShadow = '0 2px 6px rgba(0,0,0,0.92), 0 0 2px rgba(0,0,0,0.95)';
      el.style.willChange = 'transform, opacity';
      el.textContent = localized;
      overlay.appendChild(el);
      callouts.push({
        id: Math.random(),
        worldPos: pos.clone().add(new THREE.Vector3(0, 2.8, 0)),
        text: localized,
        color,
        age: 0,
        maxAge: 1.25,
        el,
      });
    };

    const spawnSpeechCloud = (
      shout: NonNullable<BattleState['activeShout']>,
      isTank: boolean,
      fallbackPos: THREE.Vector3,
    ) => {
      // Keep at most 2 concurrent bubbles so battlefield stays clean
      while (speechBubbles.length >= 2) {
        const old = speechBubbles.shift();
        old?.el.remove();
      }

      const loc = localeRef.current;
      const wrap = document.createElement('div');
      wrap.className = 'absolute top-0 left-0 pointer-events-none';
      wrap.style.willChange = 'transform, opacity';
      wrap.style.zIndex = '25';

      const isArdenna = shout.faction === 'ardenna';
      const cloud = document.createElement('div');
      cloud.className = 'relative px-3.5 py-2 rounded-2xl max-w-[230px]';
      cloud.style.backgroundColor = '#FAF3DF';
      cloud.style.border = '2px solid #1E1813';
      cloud.style.boxShadow = `3px 3px 0 rgba(20, 16, 12, 0.85), inset 4px 0 0 ${isArdenna ? '#23598F' : '#A62B29'}`;

      // Floating Anime Emotion Emblem Badge on upper-right of the cloud
      const badge = document.createElement('div');
      badge.className = 'absolute -top-3.5 -right-3 w-8 h-8 rounded-full flex items-center justify-center';
      badge.style.backgroundColor = '#FFF9E8';
      badge.style.border = '2px solid #1E1813';
      badge.style.boxShadow = '2px 2px 0 rgba(20, 16, 12, 0.8)';
      badge.appendChild(createEmotionSvgNode(shout.emotion));
      cloud.appendChild(badge);

      const speaker = document.createElement('div');
      speaker.className = 'text-[10px] font-bold uppercase tracking-wider leading-none mb-0.5 pr-4';
      speaker.style.color = isArdenna ? '#1C446E' : '#962624';
      speaker.textContent = localizeText(shout.speakerName, loc);
      cloud.appendChild(speaker);

      const line = document.createElement('div');
      line.className = 'text-[13px] font-bold italic leading-snug text-[#1D1712]';
      const shoutCopy = localizeText(shout.text, loc);
      line.textContent = loc === 'en' ? `"${shoutCopy}"` : `«${shoutCopy}»`;
      cloud.appendChild(line);

      // Comic speech bubble tail pointing toward the 3D character
      const tailOuter = document.createElement('div');
      tailOuter.style.position = 'absolute';
      tailOuter.style.left = '50%';
      tailOuter.style.bottom = '-11px';
      tailOuter.style.transform = 'translateX(-50%)';
      tailOuter.style.width = '0';
      tailOuter.style.height = '0';
      tailOuter.style.borderLeft = '8px solid transparent';
      tailOuter.style.borderRight = '8px solid transparent';
      tailOuter.style.borderTop = '11px solid #1E1813';

      const tailInner = document.createElement('div');
      tailInner.style.position = 'absolute';
      tailInner.style.left = '50%';
      tailInner.style.bottom = '-8px';
      tailInner.style.transform = 'translateX(-50%)';
      tailInner.style.width = '0';
      tailInner.style.height = '0';
      tailInner.style.borderLeft = '6px solid transparent';
      tailInner.style.borderRight = '6px solid transparent';
      tailInner.style.borderTop = '9px solid #FAF3DF';

      cloud.appendChild(tailOuter);
      cloud.appendChild(tailInner);
      wrap.appendChild(cloud);
      overlay.appendChild(wrap);

      speechBubbles.push({
        id: shout.id,
        unitId: shout.unitId,
        fallbackPos: fallbackPos.clone(),
        isTank,
        age: 0,
        maxAge: 2.7,
        el: wrap,
      });
    };

    // Camera Rig State & Stage 5.11 Critically-Damped Inertia + Mission Intro Flyover
    const camPos = new THREE.Vector3(-12, 42, 34);
    const camTarget = new THREE.Vector3(0, 1.2, 0);
    const desiredCamPos = new THREE.Vector3();
    const desiredCamTarget = new THREE.Vector3();
    const cinematicRig = createCinematicCameraRigState(cameraSettingsRef.current);
    const introFlyover = createMissionIntroFlyover(
      initialBattle,
      mapLandmarksSystem.artId,
      (wx, wz) =>
        groundHeightAt(
          wx,
          wz,
          initialBattle.width,
          initialBattle.height,
          initialBattle.theme,
          initialBattle.craters,
        ),
      cameraSettingsRef.current.fov,
    );
    let introElapsed = 0;
    let introFinishedNotified = false;
    let wasIntroActive = introFlyoverActiveRef.current && !demoModeRef.current;
    if (wasIntroActive) {
      const s0 = sampleMissionIntroFlyover(introFlyover, 0, camPos, camTarget);
      camera.position.copy(camPos);
      camera.lookAt(camTarget);
      camera.fov = s0.fov;
      camera.updateProjectionMatrix();
    } else {
      computeCommandOverviewPose(initialBattle, 1.0, 0, camPos, camTarget);
      camera.position.copy(camPos);
      camera.lookAt(camTarget);
    }

    // Stage 5.12 Multi-Layered Spatial Soundscape Setup
    if (!demoModeRef.current) {
      audioEngine.configureBattleSoundscape(
        initialBattle,
        mapLandmarksSystem.artId,
        activeProfile.nightFactor,
      );
    }
    const tmpAudioFwd = new THREE.Vector3();
    const tmpAudioRight = new THREE.Vector3();
    const tmpAudioUp = new THREE.Vector3(0, 1, 0);
    const unitAudioTracker = new Map<
      string,
      { lastStepHalf: number; lastClothTime: number; lastTankStepTime: number; lastStance: string }
    >();

    let orbitYaw = 0; // manual orbit offset (Q/R or right-drag)
    const camCollisionState: CameraCollisionState = { currentFraction: 1.0, fractionVel: 0, occlusionLift: 0 };
    const tmpUnitWorld3 = new THREE.Vector3();
    let cameraFollowYaw = 0; // smoothly damped BLiTZ follow angle so tank turns never whip camera
    let lastCamFocusKey = '';
    const lastFocusUnitXZ = new THREE.Vector2(99999, 99999);
    let zoomFactor = 1;
    let cameraShake = 0;
    let hitstopTimer = 0;
    let tankThrottle = 0; // smooth 0..1 ramp for weighty armored acceleration
    let ambientParticleAccum = 0;
    let freeCamActive = false;
    const freeCamPos = new THREE.Vector3(-10, 22, 26);
    let freeCamYaw = 0;
    let qaCamOverride: {
      pos: [number, number, number];
      target: [number, number, number];
      fov?: number;
    } | null = null;
    const isQaCamEnabled =
      typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('qa') === '1';
    if (isQaCamEnabled) {
      (window as unknown as Record<string, unknown>).__ARDENNA_CAM_QA__ = {
        setCamera: (
          pos: [number, number, number],
          target: [number, number, number],
          fov?: number,
        ) => {
          qaCamOverride = { pos, target, fov };
        },
        clearCamera: () => {
          qaCamOverride = null;
        },
        getArenaBounds: () => ({
          arenaW: initialBattle.width * BATTLE_SCALE,
          arenaH: initialBattle.height * BATTLE_SCALE,
          mapW: initialBattle.width,
          mapH: initialBattle.height,
        }),
      };
    }
    let freeCamPitch = -0.45;
    let lastDemoFocus = new THREE.Vector3(0, 1.2, 0);
    let lastProcessedEffectId =
      initialBattle.effects.length > 0
        ? initialBattle.effects[initialBattle.effects.length - 1].id
        : 0;
    let lastProcessedShoutId = initialBattle.activeShout?.id ?? 0;
    let lastActiveUnitId: string | null = null;
    let waypointWorld: { x: number; y: number } | null = null;
    let waypointQueue: { x: number; y: number }[] = [];
    let blockedMarkerTimer = 0;

    // Full 21-state character & tank animation runtime table (zero per-frame allocations)
    const unitAnimRuntimes = new Map<string, UnitAnimRuntime>();
    for (const unit of initialBattle.units) {
      unitAnimRuntimes.set(unit.id, createUnitAnimRuntime(unit.id));
    }

    // Track occluded building/obstacle materials for smooth camera-to-unit transparency fade
    const occludedMaterials = new Map<THREE.MeshStandardMaterial, { origTransparent: boolean; origOpacity: number; targetOpacity: number }>();

    // Input Tracking (Keyboard + Pointer Raycasting + Right-Drag Orbit)
    const keysPressed = new Set<string>();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const dynamicMovePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const rayHitPoint = new THREE.Vector3();

    let isRightDragging = false;
    let isFreeDragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;

    const clearRoutePreview = () => {
      waypointWorld = null;
      waypointQueue = [];
      routeLine.visible = false;
      callbacksRef.current.onRoutePreviewChange?.(null);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      keysPressed.add(e.code);
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        clearRoutePreview();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.delete(e.code);
    };

    const setPointerFromEvent = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || demoModeRef.current) return;
      if (introFlyoverActiveRef.current) {
        callbacksRef.current.onIntroFlyoverFinish?.();
        return;
      }
      if (cameraStyleRef.current === 'free') {
        isFreeDragging = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        return;
      }
      if (e.button === 2 || e.button === 1) {
        isRightDragging = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        return;
      }
      if (e.button !== 0) return;

      const b = battleRef.current;
      if (b.outcome !== 'ongoing' || b.phase === 'enemy_turn') return;

      setPointerFromEvent(e);
      raycaster.setFromCamera(pointerNdc, camera);

      // 1. Check Unit Hitboxes first
      const hits = raycaster.intersectObjects(unitHitboxes, false);
      if (hits.length > 0) {
        const clickedId = String(hits[0].object.userData.unitId ?? '');
        const clickedUnit = b.units.find((u) => u.id === clickedId && u.alive);
        if (clickedUnit) {
          if (b.phase === 'player_command') {
            if (clickedUnit.faction === 'ardenna') {
              callbacksRef.current.onSelectUnit(clickedUnit.id);
              return;
            } else if (clickedUnit.faction === 'imperial') {
              callbacksRef.current.onInspectEnemy?.(clickedUnit.id);
              return;
            }
          } else if (b.phase === 'player_action') {
            const active = b.units.find((u) => u.id === b.selectedUnitId && u.alive);
            if (clickedUnit.faction === 'imperial' && active && !active.hasFiredThisAction) {
              callbacksRef.current.onSelectTarget(clickedUnit.id);
              return;
            }
          } else if (b.phase === 'player_target') {
            const active = b.units.find((u) => u.id === b.selectedUnitId && u.alive);
            const isRepair = b.weaponMode === 'secondary' && active?.unitClass === 'engineer';
            if (isRepair ? clickedUnit.faction === 'ardenna' : clickedUnit.faction === 'imperial') {
              if (b.targetUnitId === clickedUnit.id) {
                callbacksRef.current.onFireAtTarget(clickedUnit.id);
              } else {
                callbacksRef.current.onSelectTarget(clickedUnit.id);
              }
              return;
            }
          }
        }
      }

      // 2. Check Shootable Destructible Obstacles (Red Fuel Barrels, Crates, Barricades, Sandbags)
      if ((b.phase === 'player_action' || b.phase === 'player_target') && b.selectedUnitId) {
        const active = b.units.find((u) => u.id === b.selectedUnitId && u.alive);
        if (active && !active.hasFiredThisAction && destructibleHitboxes.length > 0) {
          const obsHits = raycaster.intersectObjects(destructibleHitboxes, false);
          if (obsHits.length > 0) {
            const obsId = String(obsHits[0].object.userData.obstacleId ?? '');
            const obs = b.obstacles.find((o) => o.id === obsId && !o.destroyed);
            if (obs && callbacksRef.current.onAttackObstacle) {
              callbacksRef.current.onAttackObstacle(obs.id);
              return;
            }
          }
        }
      }

      // 3. Terrain / Plateau / Interior Floor Click-to-Move with A* Pathing + Nearest Valid Fallback
      if (b.phase === 'player_action' && b.selectedUnitId) {
        const active = b.units.find((u) => u.id === b.selectedUnitId && u.alive);
        if (active) {
          const activeElevY = getUnitElevationMeters(active, b.obstacles);
          dynamicMovePlane.constant = -activeElevY;
          if (raycaster.ray.intersectPlane(dynamicMovePlane, rayHitPoint)) {
            const wPos = threeToWorld(rayHitPoint.x, rayHitPoint.z, b.width, b.height);
            const clampedX = Math.max(24, Math.min(b.width - 24, wPos.x));
            const clampedY = Math.max(24, Math.min(b.height - 24, wPos.y));

            const dest = findNearestValidDestination(active, clampedX, clampedY, b);
            const pathRes = computeTacticalPath(active, dest.x, dest.y, b, { allowTankCrush: active.isTank });

            if (!pathRes.reachable || active.ap <= 1) {
              waypointWorld = { x: clampedX, y: clampedY };
              waypointQueue = [];
              blockedMarkerTimer = 1.4;
              wpRingMat.color.setHex(0xff5e57);
              wpPillarMat.color.setHex(0xff5e57);
              routeLine.visible = false;
              callbacksRef.current.onRoutePreviewChange?.({
                status: 'blocked',
                distancePx: Math.round(Math.hypot(clampedX - active.x, clampedY - active.y)),
                apCost: 0,
                reason: active.ap <= 1 ? 'insufficient_ap' : (dest.reason ?? pathRes.blockedReason ?? 'blocked_obstacle'),
                blockerLabel: dest.blockerLabel ?? pathRes.blockerLabel,
              });
            } else {
              const apCost = Math.round(pathRes.estimatedApCost);
              const overBudget = !pathRes.withinCurrentAp || !pathRes.withinTankTurnBudget;
              const status: RoutePreviewInfo['status'] =
                dest.wasAdjusted || overBudget ? 'adjusted' : 'valid';
              const colorHex = status === 'valid' ? 0x57e389 : 0xf5c84c;
              wpRingMat.color.setHex(colorHex);
              wpPillarMat.color.setHex(colorHex);
              routeLineMat.color.setHex(colorHex);

              waypointQueue = pathRes.waypoints.slice(1);
              waypointWorld = { x: dest.x, y: dest.y };
              blockedMarkerTimer = 0;

              // Update 3D A* Route Ribbon vertices
              const pts = pathRes.waypoints;
              const count = Math.min(MAX_ROUTE_PTS, pts.length);
              const posArr = routeLineGeo.attributes.position as THREE.BufferAttribute;
              for (let i = 0; i < count; i++) {
                const wp3 = worldToThree(pts[i].x, pts[i].y, b.width, b.height);
                const elevY = active.insideBuildingId
                  ? activeElevY
                  : groundHeightAt(wp3.x, wp3.z, b.width, b.height, b.theme, b.craters) +
                    getContinuousTerrainLevelAt(pts[i].x, pts[i].y, b.obstacles).level * TERRAIN_LEVEL_METERS;
                posArr.setXYZ(i, wp3.x, elevY + 0.24, wp3.z);
              }
              posArr.needsUpdate = true;
              routeLineGeo.setDrawRange(0, count);
              routeLine.visible = count >= 2;

              callbacksRef.current.onRoutePreviewChange?.({
                status,
                distancePx: Math.round(pathRes.totalDistancePx),
                apCost,
                reason: dest.wasAdjusted
                  ? (dest.reason ?? null)
                  : overBudget
                    ? 'insufficient_ap'
                    : null,
                blockerLabel: dest.blockerLabel,
              });
            }
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isFreeDragging && cameraStyleRef.current === 'free') {
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        freeCamYaw -= dx * 0.0055;
        freeCamPitch = THREE.MathUtils.clamp(freeCamPitch - dy * 0.0045, -1.32, 0.35);
        return;
      }
      if (isRightDragging) {
        const dx = e.clientX - lastPointerX;
        lastPointerX = e.clientX;
        orbitYaw -= dx * 0.0075 * cameraSettingsRef.current.rotationSensitivity;
      }
    };

    const onPointerUp = () => {
      isRightDragging = false;
      isFreeDragging = false;
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (cameraStyleRef.current === 'free') {
        const step = -e.deltaY * 0.02;
        freeCamPos.x += Math.sin(freeCamYaw) * Math.cos(freeCamPitch) * step;
        freeCamPos.y = THREE.MathUtils.clamp(freeCamPos.y + Math.sin(freeCamPitch) * step, 2.5, 58);
        freeCamPos.z += Math.cos(freeCamYaw) * Math.cos(freeCamPitch) * step;
        return;
      }
      zoomFactor = THREE.MathUtils.clamp(zoomFactor + e.deltaY * 0.0008, 0.68, 1.45);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    // ResizeObserver & WebGL context loss guard
    const onResize = () => {
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      watercolorPipeline.setSize(w, h, renderer.getPixelRatio());
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(mount);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Reusable scratch vectors (zero per-frame GC churn!)
    const tmpVec = new THREE.Vector3();
    const tmpForward = new THREE.Vector3();
    const tmpDummy = new THREE.Object3D();
    const camPullRay = new THREE.Raycaster();
    const camOccludeRay = new THREE.Raycaster();
    const tmpCamDir = new THREE.Vector3();
    const tmpFromV = new THREE.Vector3();
    const tmpToV = new THREE.Vector3();
    const tmpDemoTarget = new THREE.Vector3();
    const tmpFreeDir = new THREE.Vector3();
    const tmpDustOrigin = new THREE.Vector3();
    const visibleBadgeList: {
      unit: BattleUnit;
      badge: { root: HTMLDivElement; nameEl: HTMLSpanElement; bar: HTMLDivElement; coverEl: HTMLSpanElement; statusEl: HTMLSpanElement };
      sx: number;
      sy: number;
      scale: number;
      priority: number;
    }[] = [];

    const { afterDraw, stop } = createAfterDraw(renderer, isSoftwareGl);
    let lastTime = performance.now();
    let elapsed = 0;
    let renderFrameCounter = 0;
    let dustTimer = 0;
    const perfTracker = new FramePerfTracker(120);

    let frameCounter = 0;
    let lastThrottledUnits = 0;

    // Initial live performance tuning sync
    mapLandmarksSystem.setPerformanceConfig?.({
      particleScale: activeGfxParams.particleScale,
      waterWaveDetail: activeGfxParams.waterWaveDetail,
    });

    const tick = () => {
      frameCounter += 1;
      const now = performance.now();
      const { realDeltaTime, animationDeltaTime } = splitFrameDelta(now, lastTime, 0.05);
      // 15–144 FPS parity: allow frameDeltaTime up to 0.125s (8 FPS floor) while sub-stepping
      // movement, Foot IK, springs, and tank physics internally (never slowing 15 FPS down!)
      const frameStep = computeFixedSubsteps(realDeltaTime, 0.025, 0.125);
      const rawDt = frameStep.frameDeltaTime;
      const animDt = animationDeltaTime;
      void animDt;
      lastTime = now;

      // Apply live Stage 5.13 Graphics Quality & 13-Setting updates without remounting WebGL
      const curGfx = graphicsSettingsRef.current;
      if (
        graphicsQualityRef.current !== appliedQuality ||
        !areGraphicsSettingsEqual(curGfx, appliedGfxSettings)
      ) {
        appliedQuality = graphicsQualityRef.current;
        appliedGfxSettings = { ...curGfx };
        activeQualityCfg = applyGraphicsQualityToRenderer(
          renderer,
          isSoftwareGl,
          appliedQuality,
          sun,
          appliedGfxSettings,
        );
        activeGfxParams = resolveGraphicsParams(
          appliedGfxSettings,
          isSoftwareGl,
          window.devicePixelRatio || 1,
        );
        if (Math.abs(camera.far - activeGfxParams.cameraFar) > 1) {
          camera.far = activeGfxParams.cameraFar;
          camera.updateProjectionMatrix();
        }
        watercolorPipeline.applyGraphicsParams(activeGfxParams);
        watercolorPipeline.setSize(
          Math.max(1, mount.clientWidth),
          Math.max(1, mount.clientHeight),
          renderer.getPixelRatio(),
        );
        vegetationSystem.setDrawDistanceScale(activeGfxParams.drawDistanceScale);
        worldPropsSystem.setDrawDistanceScale(activeGfxParams.drawDistanceScale);
        atmosphereSystem.setParticleScale(activeGfxParams.particleScale);
        mapLandmarksSystem.setPerformanceConfig?.({
          particleScale: activeGfxParams.particleScale,
          waterWaveDetail: activeGfxParams.waterWaveDetail,
        });
      }

      // Apply live Time of Day & Per-Effect Toggles without remounting WebGL
      const curEffects = renderEffectsRef.current;
      if (
        timeOfDayRef.current !== appliedTimeOfDay ||
        !areRenderEffectsEqual(curEffects, appliedEffects)
      ) {
        appliedTimeOfDay = timeOfDayRef.current;
        appliedEffects = { ...curEffects };
        activeProfile = resolveArtisticAtmosphere(
          initialBattle.theme,
          weatherId,
          resolveMissionTimeOfDay(initialBattle.theme, weatherId, appliedTimeOfDay, initialBattle.missionId),
        );
        applyAtmosphereAndEffects(activeProfile, appliedEffects);
      }

      const b = battleRef.current;
      const isPaused = pausedRef.current;

      if (!isPaused) {
        if (hitstopTimer > 0) {
          hitstopTimer = Math.max(0, hitstopTimer - rawDt);
        } else {
          elapsed += rawDt;

          const isFreeCam = cameraStyleRef.current === 'free' && !demoModeRef.current;

          if (isFreeCam) {
            // Free-Roam Camera Flight Controls (WASD/Arrows move horizontally, E/Space up, Q/Shift down)
            if (!freeCamActive) {
              freeCamActive = true;
              freeCamPos.copy(camPos);
              tmpFreeDir.copy(camTarget).sub(camPos).normalize();
              freeCamYaw = Math.atan2(tmpFreeDir.x, tmpFreeDir.z);
              freeCamPitch = THREE.MathUtils.clamp(Math.asin(tmpFreeDir.y), -1.32, 0.35);
            }
            const flySpeed = 28 * rawDt;
            const fwdX = Math.sin(freeCamYaw);
            const fwdZ = Math.cos(freeCamYaw);
            const rightX = -Math.cos(freeCamYaw);
            const rightZ = Math.sin(freeCamYaw);
            if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) {
              freeCamPos.x += fwdX * flySpeed;
              freeCamPos.z += fwdZ * flySpeed;
            }
            if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) {
              freeCamPos.x -= fwdX * flySpeed;
              freeCamPos.z -= fwdZ * flySpeed;
            }
            if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) {
              freeCamPos.x += rightX * flySpeed;
              freeCamPos.z += rightZ * flySpeed;
            }
            if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) {
              freeCamPos.x -= rightX * flySpeed;
              freeCamPos.z -= rightZ * flySpeed;
            }
            if (keysPressed.has('KeyE') || keysPressed.has('Space')) {
              freeCamPos.y += flySpeed * 0.85;
            }
            if (keysPressed.has('KeyQ') || keysPressed.has('ShiftLeft') || keysPressed.has('ShiftRight')) {
              freeCamPos.y -= flySpeed * 0.85;
            }
            const maxFlyX = Math.max(76, arenaW * 0.62);
            const maxFlyZ = Math.max(62, arenaHVal * 0.68);
            freeCamPos.x = THREE.MathUtils.clamp(freeCamPos.x, -maxFlyX, maxFlyX);
            freeCamPos.z = THREE.MathUtils.clamp(freeCamPos.z, -maxFlyZ, maxFlyZ);
            freeCamPos.y = THREE.MathUtils.clamp(freeCamPos.y, 2.6, 72);
            waypointWorld = null;
            tankThrottle = 0;
          } else {
            freeCamActive = false;
            // Keyboard Orbit (Q / R)
            const rotSens = cameraSettingsRef.current.rotationSensitivity;
            if (keysPressed.has('KeyQ')) orbitYaw += 1.65 * rotSens * rawDt;
            if (keysPressed.has('KeyR')) orbitYaw -= 1.65 * rotSens * rawDt;

            // Camera-Relative WASD / Arrow movement in Action Mode
            if (!demoModeRef.current && b.phase === 'player_action' && b.selectedUnitId && b.outcome === 'ongoing') {
              const activeMov = b.units.find((u) => u.id === b.selectedUnitId && u.alive);
              let fwdIn = 0;
              let rightIn = 0;
              if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) fwdIn += 1;
              if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) fwdIn -= 1;
              if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) rightIn += 1;
              if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) rightIn -= 1;

              if (fwdIn !== 0 || rightIn !== 0) {
                camera.getWorldDirection(tmpForward);
                const projected = projectCameraMoveInput(fwdIn, rightIn, tmpForward.x, tmpForward.z);
                let speedScale = 1;
                if (activeMov?.isTank) {
                  tankThrottle = Math.min(1, tankThrottle + rawDt * 2.15);
                  speedScale = 0.22 + 0.78 * (tankThrottle * tankThrottle * (3 - 2 * tankThrottle));
                } else {
                  tankThrottle = 0;
                  const shiftHeld = keysPressed.has('ShiftLeft') || keysPressed.has('ShiftRight');
                  if (
                    shiftHeld &&
                    activeMov &&
                    activeMov.stance === 'standing' &&
                    activeMov.woundLevel === 'none' &&
                    activeMov.ap > 18
                  ) {
                    speedScale = 1.18;
                  }
                }
                callbacksRef.current.onMoveInput(projected.dx, projected.dy, rawDt, speedScale);
              } else if (waypointQueue.length > 0 && blockedMarkerTimer <= 0) {
                if (!activeMov || activeMov.ap <= 1) {
                  clearRoutePreview();
                  tankThrottle = Math.max(0, tankThrottle - rawDt * 3.2);
                } else {
                  let wpTarget = waypointQueue[0];
                  while (
                    waypointQueue.length > 1 &&
                    Math.hypot(wpTarget.x - activeMov.x, wpTarget.y - activeMov.y) < 14
                  ) {
                    waypointQueue.shift();
                    wpTarget = waypointQueue[0];
                  }
                  const dx = wpTarget.x - activeMov.x;
                  const dy = wpTarget.y - activeMov.y;
                  const dist = Math.hypot(dx, dy);
                  if (dist < 10 && waypointQueue.length <= 1) {
                    clearRoutePreview();
                    tankThrottle = Math.max(0, tankThrottle - rawDt * 3.2);
                  } else {
                    const finalDist = waypointWorld
                      ? Math.hypot(waypointWorld.x - activeMov.x, waypointWorld.y - activeMov.y)
                      : dist;
                    let speedScale = 1;
                    if (activeMov.isTank) {
                      const approachBrake = Math.min(1, finalDist / 65);
                      tankThrottle = Math.min(approachBrake, tankThrottle + rawDt * 2.1);
                      speedScale = 0.22 + 0.78 * tankThrottle;
                    }
                    callbacksRef.current.onMoveInput(dx / Math.max(0.001, dist), dy / Math.max(0.001, dist), rawDt, speedScale);
                  }
                }
              } else {
                tankThrottle = Math.max(0, tankThrottle - rawDt * 3.4);
              }
            } else {
              if (waypointWorld || waypointQueue.length > 0) clearRoutePreview();
              tankThrottle = 0;
            }
            if (blockedMarkerTimer > 0) {
              blockedMarkerTimer = Math.max(0, blockedMarkerTimer - rawDt);
              if (blockedMarkerTimer === 0 && waypointQueue.length === 0) {
                clearRoutePreview();
              }
            }
          }

          // Animate Stage 5.9 Painterly Sky, Moving Clouds, Dynamic 3D Weather & Night Lanterns
          atmosphereSystem.update(
            elapsed,
            rawDt,
            camera.position,
            activeProfile,
            weatherId,
            appliedEffects.skyAndClouds,
            appliedEffects.weatherEffects,
            appliedEffects.nightLightsAndPuddles,
          );
          // Animate Stage 5.8 Reflective Puddles & Surface Details visibility (respects Water Quality!)
          surfaceDetailsSystem.update(
            elapsed,
            activeProfile,
            weatherId,
            appliedEffects.surfaceDetails,
            appliedEffects.nightLightsAndPuddles && activeGfxParams.waterReflectionsEnabled,
          );
          if (animatedWorld) {
            animatedWorld.update(elapsed, rawDt);
          }

          // Stage 5.5, 5.6 & 5.10: GPU Wind Sway, Props Culling & Bespoke Map Landmarks Animation
          vegetationSystem.update(elapsed, camera.position, weatherId);
          worldPropsSystem.update(camera.position);
          mapLandmarksSystem.update(elapsed, rawDt, camera.position, activeProfile.nightFactor);

          // Animate windmill sails on alpine chapters (faster during strong wind!)
          const windMul = weatherId === 'wind' ? 2.4 : 1;
          for (const blades of windmillBladesList) {
            blades.rotation.x += rawDt * 0.55 * windMul;
          }

          // Subtle biome ambient atmospheric motes (pollen, embers, night mist, storm ash)
          ambientParticleAccum += rawDt;
          if (ambientParticleAccum >= (isSoftwareGl ? 0.34 : 0.16)) {
            ambientParticleAccum = 0;
            const p = particles[particleCursor];
            particleCursor = (particleCursor + 1) % MAX_PARTICLES;
            p.active = true;
            p.pos.set(
              camTarget.x + (Math.random() - 0.5) * 44,
              initialBattle.theme === 'foundry_dusk' ? 0.4 + Math.random() * 2.5 : 1.5 + Math.random() * 11,
              camTarget.z + (Math.random() - 0.5) * 36,
            );
            p.age = 0;
            if (initialBattle.theme === 'foundry_dusk') {
              p.vel.set((Math.random() - 0.5) * 0.8, 1.4 + Math.random() * 1.4, (Math.random() - 0.5) * 0.8);
              p.maxAge = 2.2 + Math.random() * 1.4;
              p.size = 0.32;
              p.color.setHex(Math.random() > 0.35 ? 0xff8c38 : 0xffcf6b);
              p.gravity = -0.25;
            } else if (initialBattle.theme === 'verden_night') {
              p.vel.set(0.35 + Math.random() * 0.3, (Math.random() - 0.4) * 0.25, (Math.random() - 0.5) * 0.3);
              p.maxAge = 2.8 + Math.random() * 1.5;
              p.size = 0.36;
              p.color.setHex(0x9fd0ff);
              p.gravity = 0;
            } else if (initialBattle.theme === 'iron_bastion') {
              p.vel.set(-2.2 - Math.random() * 1.2, -0.75 - Math.random() * 0.5, 0.9 + Math.random() * 0.5);
              p.maxAge = 2.0 + Math.random() * 1.2;
              p.size = 0.34;
              p.color.setHex(Math.random() > 0.4 ? 0xdcd6cc : 0x8f887d);
              p.gravity = 0.2;
            } else {
              p.vel.set(0.45 + Math.random() * 0.35, -0.18 + Math.random() * 0.35, (Math.random() - 0.5) * 0.4);
              p.maxAge = 3.0 + Math.random() * 1.5;
              p.size = 0.28;
              p.color.setHex(0xfff1ba);
              p.gravity = 0.04;
            }
          }
        }
      }

      // Consume new battle combat effects -> spawn 3D tracers, particles, trauma shake & callouts
      for (const eff of b.effects) {
        if (eff.id <= lastProcessedEffectId) continue;
        lastProcessedEffectId = eff.id;

        const fromXZ = worldToThree(eff.fromX, eff.fromY, b.width, b.height);
        const toXZ = worldToThree(eff.toX, eff.toY, b.width, b.height);
        const fromElevY = getContinuousTerrainLevelAt(eff.fromX, eff.fromY, b.obstacles).level * TERRAIN_LEVEL_METERS;
        const toElevY = getContinuousTerrainLevelAt(eff.toX, eff.toY, b.obstacles).level * TERRAIN_LEVEL_METERS;
        const fromV = tmpFromV.set(fromXZ.x, fromElevY + 1.6, fromXZ.z);
        const toV = tmpToV.set(toXZ.x, toElevY + 1.4, toXZ.z);

        if (eff.kind === 'shot') {
          const col = eff.isCrit ? 0x6ce2ff : 0xffe08a;
          spawnTracer(fromV, toV, col);
          spawnBurst(fromV, 6, 0xffd170, 3.2, 0.55, 2);
          spawnBurst(toV, eff.isCrit ? 22 : 12, eff.isCrit ? 0x5cd6ff : 0xff9b4a, 6.2, 0.72, 9);
          cameraShake = Math.min(1, cameraShake + (eff.isCrit ? 0.55 : 0.25));
          if (eff.isCrit) hitstopTimer = 0.045;
          if (eff.damage && eff.damage > 0) {
            const critWord =
              localeRef.current === 'en'
                ? 'RADIATOR'
                : localeRef.current === 'uk'
                  ? 'РАДІАТОР'
                  : 'РАДИАТОР';
            spawnCallout(
              toV,
              eff.isCrit ? `${critWord} -${eff.damage}!` : `-${eff.damage}`,
              eff.isCrit ? '#6CE2FF' : '#FFB08A',
            );
          } else if (eff.label) {
            spawnCallout(toV, eff.label, '#E8DEC8');
          }
        } else if (eff.kind === 'explosion') {
          spawnTracer(fromV, toV, 0xff9944);
          spawnBurst(toV, 36, 0xff7b33, 9.5, 1.25, 11);
          spawnBurst(toV, 18, 0x3b3530, 5.2, 1.5, -1.6);
          cameraShake = Math.min(1, cameraShake + 0.82);
          hitstopTimer = 0.055;
          if (eff.label) spawnCallout(toV, eff.label, '#FFB45E');
        } else if (eff.kind === 'heal') {
          spawnBurst(toV, 18, 0x69e89c, 4.2, 0.65, -2.5);
          if (eff.label) spawnCallout(toV, eff.label, '#7AE59A');
        } else if (eff.kind === 'potential' || eff.kind === 'order' || eff.kind === 'capture') {
          spawnBurst(toV, 20, 0xf2c864, 4.8, 0.68, -2.2);
          if (eff.label) spawnCallout(toV, eff.label, '#F5D68E');
        } else if (eff.kind === 'ko') {
          spawnBurst(toV, 26, 0x9c1118, 6.8, 0.9, 9);
          cameraShake = Math.min(1, cameraShake + 0.45);
          if (eff.label) spawnCallout(toV, eff.label, '#FF8076');
        } else if (eff.kind === 'blood') {
          spawnBurst(toV, eff.isCrit ? 26 : 16, 0xa8121a, eff.isCrit ? 6.4 : 4.5, 0.62, 11);
          spawnBurst(toV, 10, 0x6b080e, 3.8, 0.72, 12);
          if (eff.label) spawnCallout(toV, eff.label, '#FF5A63');
        } else if (eff.kind === 'dismember') {
          spawnBurst(toV, 42, 0xab1018, 8.6, 0.86, 12);
          spawnBurst(toV, 22, 0x5c060a, 6.2, 1.0, 13);
          cameraShake = Math.min(1, cameraShake + 0.72);
          hitstopTimer = 0.05;
          if (eff.label) spawnCallout(toV, eff.label, '#FF3D47');
        } else if (eff.kind === 'secret') {
          spawnBurst(toV, 28, 0xf7d060, 6.2, 0.78, -1.8);
          spawnBurst(toV, 16, 0x56d8ff, 4.8, 0.62, -2.4);
          if (eff.label) spawnCallout(toV, eff.label, '#FFE07A');
        } else if (eff.kind === 'valkyria_beam') {
          spawnValkyriaBeam(fromV, toV);
          spawnBurst(fromV, 14, 0x62e6ff, 4.5, 0.7, 0);
          spawnBurst(toV, 34, 0x52e2ff, 8.8, 1.05, 6);
          spawnBurst(toV, 16, 0xffffff, 6.2, 0.75, 4);
          cameraShake = Math.min(1, cameraShake + 0.74);
          hitstopTimer = 0.05;
          if (eff.label) spawnCallout(toV, eff.label, '#72F0FF');
        } else if (eff.kind === 'crush') {
          spawnBurst(toV, 32, 0xa8121a, 7.2, 0.82, 12);
          spawnBurst(toV, 14, 0x5c4b3a, 5.0, 0.9, 8);
          cameraShake = Math.min(1, cameraShake + 0.56);
          hitstopTimer = 0.04;
          if (eff.label) spawnCallout(toV, eff.label, '#FF5757');
        } else if (eff.kind === 'build_cover') {
          spawnBurst(toV, 16, 0xd4c29a, 3.8, 0.65, 6);
          if (eff.label) spawnCallout(toV, eff.label, '#E8D5A0');
        } else if (eff.kind === 'wood_smash') {
          spawnBurst(toV, 26, 0x8a5f38, 7.5, 0.85, 11);
          spawnBurst(toV, 14, 0xc79e6c, 5.8, 0.7, 9);
          cameraShake = Math.min(1, cameraShake + 0.5);
          if (eff.label) spawnCallout(toV, eff.label, '#E8BE82');
        }
        lastDemoFocus.copy(toV);
      }

      // Sync Persistent 3D Blast Craters & Trigger Live Dynamic Terrain Geomorphing!
      const curCraters = b.craters ?? [];
      if (curCraters.length !== lastMorphedCraterCount) {
        lastMorphedCraterCount = curCraters.length;
        for (let i = 0; i < vCount; i++) {
          const vx = posAttr.getX(i);
          const vz = posAttr.getZ(i);
          terrainTargetY[i] = sampleGeomorphTerrainY(vx, vz, curCraters);
          const scorch = craterScorchAt(vx, vz, b.width, b.height, curCraters);
          const i3 = i * 3;
          terrainTargetCol[i3] = THREE.MathUtils.lerp(terrainBaseCol[i3], 0.34, scorch);
          terrainTargetCol[i3 + 1] = THREE.MathUtils.lerp(terrainBaseCol[i3 + 1], 0.3, scorch);
          terrainTargetCol[i3 + 2] = THREE.MathUtils.lerp(terrainBaseCol[i3 + 2], 0.26, scorch);
        }
        geomorphActive = true;
      }
      if (geomorphActive) {
        const morphAlpha = 1 - Math.exp(-8.5 * rawDt);
        let maxDelta = 0;
        for (let i = 0; i < vCount; i++) {
          const dy = terrainTargetY[i] - terrainCurY[i];
          if (Math.abs(dy) > maxDelta) maxDelta = Math.abs(dy);
          terrainCurY[i] += dy * morphAlpha;
          posAttr.setY(i, terrainCurY[i]);

          const i3 = i * 3;
          terrainCurCol[i3] += (terrainTargetCol[i3] - terrainCurCol[i3]) * morphAlpha;
          terrainCurCol[i3 + 1] += (terrainTargetCol[i3 + 1] - terrainCurCol[i3 + 1]) * morphAlpha;
          terrainCurCol[i3 + 2] += (terrainTargetCol[i3 + 2] - terrainCurCol[i3 + 2]) * morphAlpha;
        }
        posAttr.needsUpdate = true;
        colorAttr.needsUpdate = true;
        terrainGeo.computeVertexNormals();
        if (maxDelta < 0.004) {
          geomorphActive = false;
        }
      }

      for (const crater of curCraters) {
        if (!craterMeshes.has(crater.id)) {
          const cMesh = createCraterMesh(crater.radius);
          const cXZ = worldToThree(crater.x, crater.y, b.width, b.height);
          const baseGround = groundHeightAt(cXZ.x, cXZ.z, b.width, b.height, b.theme);
          cMesh.position.set(cXZ.x, baseGround + 0.04, cXZ.z);
          scene.add(cMesh);
          craterMeshes.set(crater.id, cMesh);
        }
      }

      // Sync & Simulate Pooled 3D Physics-Driven Wooden Debris Planks (tank ramming wooden structures!)
      for (const ev of b.woodDebrisEvents ?? []) {
        if (processedWoodDebrisIds.has(ev.id)) continue;
        processedWoodDebrisIds.add(ev.id);
        const originXZ = worldToThree(ev.x, ev.y, b.width, b.height);
        const plankCount = Math.min(
          16,
          Math.max(6, Math.round(((ev.w + ev.h) / 14) * activeGfxParams.particleScale)),
        );
        for (let i = 0; i < plankCount; i++) {
          const pw = 0.85 + (i % 4) * 0.42;
          const ph = 0.14 + (i % 2) * 0.08;
          const pd = 0.24 + (i % 3) * 0.12;
          const slot = woodDebrisBodies[woodDebrisCursor];
          woodDebrisCursor = (woodDebrisCursor + 1) % MAX_WOOD_DEBRIS;
          const spreadX = (Math.random() - 0.5) * Math.max(1.2, ev.w * BATTLE_SCALE * 0.7);
          const spreadZ = (Math.random() - 0.5) * Math.max(1.2, ev.h * BATTLE_SCALE * 0.7);
          slot.active = true;
          slot.settled = false;
          slot.mesh.visible = true;
          slot.mesh.scale.set(pw, ph, pd);
          slot.mesh.position.set(originXZ.x + spreadX, 0.5 + Math.random() * 1.9, originXZ.z + spreadZ);
          slot.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
          const launchSpeed = 5.5 + Math.random() * 6.5;
          const sideKick = (Math.random() - 0.5) * 6.4;
          slot.vel.set(
            ev.dirX * launchSpeed - ev.dirY * sideKick,
            4.2 + Math.random() * 5.2,
            ev.dirY * launchSpeed + ev.dirX * sideKick,
          );
          slot.angVel.set(
            (Math.random() - 0.5) * 11,
            (Math.random() - 0.5) * 9,
            (Math.random() - 0.5) * 11,
          );
        }
      }

      if (!isPaused) {
        for (const wb of woodDebrisBodies) {
          if (!wb.active || wb.settled) continue;
          wb.vel.y -= 15.5 * rawDt;
          wb.mesh.position.addScaledVector(wb.vel, rawDt);
          wb.mesh.rotation.x += wb.angVel.x * rawDt;
          wb.mesh.rotation.y += wb.angVel.y * rawDt;
          wb.mesh.rotation.z += wb.angVel.z * rawDt;
          if (wb.mesh.position.y <= 0.12) {
            wb.mesh.position.y = 0.12;
            if (Math.abs(wb.vel.y) > 1.1) {
              wb.vel.y *= -0.34;
              wb.vel.x *= 0.68;
              wb.vel.z *= 0.68;
              wb.angVel.multiplyScalar(0.58);
            } else {
              wb.vel.set(0, 0, 0);
              wb.angVel.set(0, 0, 0);
              wb.mesh.rotation.x = 0;
              wb.mesh.rotation.z = 0;
              wb.settled = true;
            }
          }
        }
      }

      // Sync Persistent 3D Ground Blood Pools
      for (const decal of b.bloodDecals) {
        if (!bloodPoolMeshes.has(decal.id)) {
          const pool = createBloodPoolDecal(decal.radius, decal.intensity);
          const dXZ = worldToThree(decal.x, decal.y, b.width, b.height);
          const dGY = groundHeightAt(dXZ.x, dXZ.z, b.width, b.height, b.theme, b.craters);
          pool.position.set(dXZ.x, dGY + decal.elevation * TERRAIN_LEVEL_METERS, dXZ.z);
          pool.rotation.y = (decal.id * 1.73) % (Math.PI * 2);
          scene.add(pool);
          bloodPoolMeshes.set(decal.id, pool);
        }
      }

      // Sync & Simulate Tumbling 3D Severed Limbs!
      for (const sev of b.severedLimbs) {
        if (!severedLimbBodies.has(sev.id)) {
          const limbGroup = createSeveredLimbMesh(sev.limb, sev.faction, sev.coatHex);
          const sXZ = worldToThree(sev.x, sev.y, b.width, b.height);
          const floorY = sev.elevation * TERRAIN_LEVEL_METERS + 0.14;
          limbGroup.position.set(sXZ.x, floorY + 1.1, sXZ.z);
          scene.add(limbGroup);
          const angle = ((sev.id * 2.39996) % (Math.PI * 2));
          const horizSpeed = 3.2 + (sev.id % 4) * 0.75;
          severedLimbBodies.set(sev.id, {
            group: limbGroup,
            vel: new THREE.Vector3(
              Math.cos(angle) * horizSpeed,
              4.6 + (sev.id % 3) * 0.9,
              Math.sin(angle) * horizSpeed,
            ),
            angVel: new THREE.Vector3(6.5, 4.8, -7.2),
            floorY,
            settled: false,
            trailTimer: 0,
          });
        }
      }

      if (!isPaused) {
        for (const body of severedLimbBodies.values()) {
          if (body.settled) continue;
          body.vel.y -= 13.5 * rawDt;
          body.group.position.addScaledVector(body.vel, rawDt);
          body.group.rotation.x += body.angVel.x * rawDt;
          body.group.rotation.y += body.angVel.y * rawDt;
          body.group.rotation.z += body.angVel.z * rawDt;

          body.trailTimer += rawDt;
          if (body.trailTimer >= 0.055) {
            body.trailTimer = 0;
            spawnBurst(body.group.position, 2, 0x990f17, 1.4, 0.36, 10);
          }

          if (body.group.position.y <= body.floorY) {
            body.group.position.y = body.floorY;
            if (Math.abs(body.vel.y) > 1.2) {
              body.vel.y *= -0.34;
              body.vel.x *= 0.52;
              body.vel.z *= 0.52;
              body.angVel.multiplyScalar(0.55);
            } else {
              body.vel.set(0, 0, 0);
              body.angVel.set(0, 0, 0);
              body.settled = true;
            }
          }
        }
      }

      // Consume new anime battle shout -> spawn 3D-tracked speech & emotion cloud over firing character
      if (b.activeShout && b.activeShout.id > lastProcessedShoutId) {
        lastProcessedShoutId = b.activeShout.id;
        const speakerUnit = b.units.find((u) => u.id === b.activeShout!.unitId);
        const sXZ = worldToThree(b.activeShout.x, b.activeShout.y, b.width, b.height);
        spawnSpeechCloud(
          b.activeShout,
          Boolean(speakerUnit?.isTank),
          new THREE.Vector3(sXZ.x, 0, sXZ.z),
        );
      }

      // Sync Dynamically Constructed Obstacles (Player-Built Sandbags) & Destroyed Obstacles
      for (const obs of b.obstacles) {
        if (batchedObstacleIds.has(obs.id)) continue;
        let mesh = obstacleMeshes.get(obs.id);
        if (!mesh && !obs.destroyed) {
          mesh = createObstacleMesh(
            obs,
            b.width,
            b.height,
            b.theme,
            textures,
            archResources,
            archDetailTier,
          );
          scene.add(mesh);
          obstacleMeshes.set(obs.id, mesh);
          obstacleDestroyedState.set(obs.id, false);
          if (obs.destructibleByFire || obs.destructibleByTank) {
            const hitW = Math.max(2.0, obs.w * BATTLE_SCALE + 0.5);
            const hitD = Math.max(2.0, obs.h * BATTLE_SCALE + 0.5);
            const hitMesh = new THREE.Mesh(
              new THREE.BoxGeometry(hitW, 1.9, hitD),
              new THREE.MeshBasicMaterial({ visible: false }),
            );
            hitMesh.position.y = 0.95;
            hitMesh.userData = { obstacleId: obs.id };
            mesh.add(hitMesh);
            destructibleHitboxes.push(hitMesh);
          }
        }
        if (mesh) {
          const wasDestroyed = obstacleDestroyedState.get(obs.id) ?? false;
          const nowDestroyed = Boolean(obs.destroyed);
          if (!wasDestroyed && nowDestroyed) {
            obstacleDestroyedState.set(obs.id, true);
            const burstOrigin = mesh.position.clone().add(new THREE.Vector3(0, 0.9, 0));
            if (obs.explosive) {
              spawnBurst(burstOrigin, 38, 0xff6b2b, 10.5, 1.35, 10);
              spawnBurst(burstOrigin, 20, 0x332d28, 5.8, 1.55, -1.8);
              cameraShake = Math.min(1, cameraShake + 0.78);
            } else if (obs.isWooden || obs.kind === 'crate' || obs.kind === 'fence') {
              spawnBurst(burstOrigin, 22, 0x8a6139, 6.2, 0.78, 11);
              spawnBurst(burstOrigin, 12, 0xd4c29a, 4.4, 0.65, 6);
              cameraShake = Math.min(1, cameraShake + 0.28);
            } else {
              spawnBurst(burstOrigin, 18, 0xd4c29a, 5.4, 0.72, 9);
              cameraShake = Math.min(1, cameraShake + 0.22);
            }
          }
          mesh.visible = !nowDestroyed;
        }
      }

      // Sync Armed 3D Ground Landmines
      const activeMineIds = new Set<string>();
      for (const mine of b.mines) {
        if (mine.triggered) continue;
        activeMineIds.add(mine.id);
        let mGroup = mineMeshes.get(mine.id);
        if (!mGroup) {
          mGroup = createMineModel(mine.id, mine.ownerFaction);
          const mPos = worldToThree(mine.x, mine.y, b.width, b.height);
          const mGY = groundHeightAt(mPos.x, mPos.z, b.width, b.height, b.theme, b.craters);
          const mElevY = getContinuousTerrainLevelAt(mine.x, mine.y, b.obstacles).level * TERRAIN_LEVEL_METERS;
          mGroup.position.set(mPos.x, mGY + mElevY, mPos.z);
          scene.add(mGroup);
          mineMeshes.set(mine.id, mGroup);
        }
        const led = mGroup.userData.ledMesh as THREE.Mesh | undefined;
        if (led) {
          const mat = led.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = 0.7 + Math.max(0, Math.sin(elapsed * 7.5)) * 1.4;
        }
      }
      for (const [mId, mGroup] of mineMeshes.entries()) {
        if (!activeMineIds.has(mId)) {
          scene.remove(mGroup);
          disposeObject3D(mGroup);
          mineMeshes.delete(mId);
        }
      }

      // Sync Hidden 3D Secret Caches (hovering beacon crystal + hide when discovered)
      for (const sec of b.secrets ?? []) {
        const sm = secretModels.get(sec.id);
        if (!sm) continue;
        sm.visible = !sec.discovered;
        if (!sec.discovered) {
          const crystal = sm.userData.hoverCrystal as THREE.Mesh | undefined;
          const ring = sm.userData.glowRing as THREE.Mesh | undefined;
          if (crystal) {
            crystal.position.y = 1.46 + Math.sin(elapsed * 3.4 + sec.x * 0.03) * 0.16;
            crystal.rotation.y = elapsed * 1.8;
          }
          if (ring) {
            const mat = ring.material as THREE.MeshBasicMaterial;
            mat.opacity = 0.4 + Math.abs(Math.sin(elapsed * 2.8 + sec.y * 0.02)) * 0.38;
          }
        }
      }

      // Sync Base Camp Flags (Heraldic Crest Banners), 2-Turn Capture Progress Rings + Wind Ripple
      for (const camp of b.camps) {
        const cm = campModels.get(camp.id);
        if (!cm) continue;
        const lbl = campLabels.get(camp.id);
        if (cm.baseOwner !== camp.owner) {
          cm.baseOwner = camp.owner;
          const flagMat = cm.flagMesh.material as THREE.MeshStandardMaterial;
          if (flagMat.map) {
            flagMat.map.dispose();
          }
          flagMat.map = createFactionCrestTexture(camp.owner);
          flagMat.color.setHex(0xffffff);
          flagMat.emissive.setHex(camp.owner === 'ardenna' ? 0x0b223d : 0x330a0a);
          flagMat.needsUpdate = true;
          const ringMat = cm.ringMesh.material as THREE.MeshBasicMaterial;
          ringMat.color.setHex(camp.owner === 'ardenna' ? 0x4ca2e6 : 0xf0be54);
          if (lbl) {
            lbl.style.borderColor =
              camp.owner === 'ardenna' ? 'rgba(92, 169, 232, 0.75)' : 'rgba(224, 110, 99, 0.8)';
          }
        }
        // Pulse golden/crimson inner ring & update label when a unit is holding this base!
        const progMat = cm.progressRing.material as THREE.MeshBasicMaterial;
        const isCapturing = Boolean(camp.captureFaction && camp.captureFaction !== camp.owner);
        if (isCapturing) {
          progMat.color.setHex(camp.captureFaction === 'ardenna' ? 0x5cc4ff : 0xff5a4f);
          progMat.opacity = 0.42 + Math.abs(Math.sin(elapsed * 4.5)) * 0.42;
          cm.progressRing.rotation.z = elapsed * 0.9;
        } else {
          progMat.opacity = 0;
        }
        if (lbl) {
          const curLoc = localeRef.current;
          const rolePrefix =
            (camp.initialOwner ?? camp.owner) === 'ardenna'
              ? t(curLoc, 'sceneCampArdenna')
              : t(curLoc, 'sceneCampImperial');
          const campLabel = localizeText(camp.name, curLoc);
          if (isCapturing) {
            const holdLabel =
              curLoc === 'en'
                ? `HOLD ${camp.captureTurns ?? 0}/2 TURNS`
                : curLoc === 'uk'
                  ? `УТРИМАННЯ ${camp.captureTurns ?? 0}/2 ХОДИ`
                  : `УДЕРЖАНИЕ ${camp.captureTurns ?? 0}/2 ХОДА`;
            lbl.textContent = `${rolePrefix}: ${campLabel} · ${holdLabel}`;
            lbl.style.color = camp.captureFaction === 'ardenna' ? '#7CE0FF' : '#FF8A80';
          } else {
            lbl.textContent = `${rolePrefix}: ${campLabel}`;
            lbl.style.color = camp.owner === 'ardenna' ? '#9FD4FF' : '#F5D68E';
          }
        }
        // Breeze sway (dramatically stronger in gusting wind) + hide cloth if camera is right beside flagpole
        const waveFreq = weatherId === 'wind' ? 7.6 : 3.1;
        const waveAmp = weatherId === 'wind' ? 0.36 : 0.24;
        cm.flagMesh.rotation.y = Math.sin(elapsed * waveFreq + camp.x * 0.02) * waveAmp;
        const flagDistSq =
          (camera.position.x - cm.group.position.x) ** 2 +
          (camera.position.z - cm.group.position.z) ** 2;
        cm.flagMesh.visible = flagDistSq > 36;
      }

      // Sync 3D Units (Position, Facing, Articulation, Turret Aim, Recoil, Hit Flash, KO Topple)
      const activeUnit: BattleUnit | null =
        b.units.find((u) => u.id === b.selectedUnitId && u.alive) ?? null;
      const targetUnit: BattleUnit | null =
        b.units.find((u) => u.id === b.targetUnitId && u.alive) ?? null;

      if (activeUnit && activeUnit.id !== lastActiveUnitId) {
        lastActiveUnitId = activeUnit.id;
        orbitYaw = 0; // Reset manual orbit when switching active unit (preserve user zoomFactor!)
        cameraFollowYaw = activeUnit.facing;
        tankThrottle = 0;
        clearRoutePreview();
      } else if (!activeUnit) {
        lastActiveUnitId = null;
      }

      const sampleSurfaceY = (wx: number, wz: number): number => {
        const gY = groundHeightAt(wx, wz, b.width, b.height, b.theme, b.craters);
        const w2 = threeToWorld(wx, wz, b.width, b.height);
        const tLvl = getContinuousTerrainLevelAt(w2.x, w2.y, b.obstacles).level;
        return gY + tLvl * TERRAIN_LEVEL_METERS;
      };

      const targetWorldPos3 =
        targetUnit && b.phase === 'player_target'
          ? worldToThree(targetUnit.x, targetUnit.y, b.width, b.height)
          : null;
      dustTimer += rawDt;
      const canEmitDust = dustTimer >= (isSoftwareGl ? 0.22 : 0.085) && activeQualityCfg.particleMultiplier >= 0.4;
      if (canEmitDust) dustTimer = 0;

      let throttledUnitsThisFrame = 0;
      let unitLoopIndex = 0;

      for (const unit of b.units) {
        unitLoopIndex += 1;
        const rig = unitRigs.get(unit.id);
        if (!rig) continue;
        const data = rig.userData as UnitRigUserData;
        let animRt = unitAnimRuntimes.get(unit.id);
        if (!animRt) {
          animRt = createUnitAnimRuntime(unit.id);
          unitAnimRuntimes.set(unit.id, animRt);
        }

        const targetXZ = worldToThree(unit.x, unit.y, b.width, b.height);
        const posAlpha = 1 - Math.exp(-(unit.isTank ? 8.2 : 15.0) * rawDt);
        const xzJump = Math.hypot(targetXZ.x - rig.position.x, targetXZ.z - rig.position.z);
        if (xzJump < 0.002 || xzJump > 6.5) {
          rig.position.x = targetXZ.x;
          rig.position.z = targetXZ.z;
        } else {
          rig.position.x = THREE.MathUtils.lerp(rig.position.x, targetXZ.x, posAlpha);
          rig.position.z = THREE.MathUtils.lerp(rig.position.z, targetXZ.z, posAlpha);
        }

        // Smooth Geomorph Terrain, Ramp & Multi-Floor Elevation (zero sinking or hovering!)
        const unitGroundY = groundHeightAt(
          rig.position.x,
          rig.position.z,
          b.width,
          b.height,
          b.theme,
          b.craters,
        );
        const unitElevM = getUnitElevationMeters(unit, b.obstacles);
        const targetElevY = unitGroundY + unitElevM;
        if (!unit.alive) {
          const fallProgress = 1 - Math.max(0, unit.koTimer);
          rig.position.y = unit.isTank ? targetElevY - fallProgress * 0.14 : targetElevY + 0.02;
          rig.visible = true;
          data.selectionRing.visible = false;
        } else {
          rig.visible = true;
          data.selectionRing.visible = true;
          if (Math.abs(rig.position.y - targetElevY) > 2.2) {
            rig.position.y = targetElevY;
          } else {
            rig.position.y = THREE.MathUtils.lerp(
              rig.position.y,
              targetElevY,
              1 - Math.exp(-12 * rawDt),
            );
          }
        }

        // Stage 5.13 Distance-Based Character LOD & Update Throttling
        const isSelected = unit.id === b.selectedUnitId;
        const isTargetNow = unit.id === b.targetUnitId && b.phase === 'player_target';
        const unitCamDist = Math.hypot(
          rig.position.x - camera.position.x,
          rig.position.z - camera.position.z,
        );
        const isPriorityUnit =
          isSelected ||
          isTargetNow ||
          unit.isBoss ||
          unit.recoilTimer > 0 ||
          unit.hitFlashTimer > 0 ||
          unitCamDist <= activeGfxParams.characterFullDetailDistM;

        // Cull tiny facial sub-meshes on distant infantry (saves ~9 draw calls per distant soldier without losing silhouette!)
        if (!data.isTank) {
          const showMicroFace =
            isSelected ||
            isTargetNow ||
            unitCamDist <= activeGfxParams.characterMicroFaceDistM;
          if (data.eyeLeft) data.eyeLeft.visible = showMicroFace;
          if (data.eyeRight) data.eyeRight.visible = showMicroFace;
          if (data.eyelidLeft) data.eyelidLeft.visible = showMicroFace;
          if (data.eyelidRight) data.eyelidRight.visible = showMicroFace;
          if (data.lowerLidLeft) data.lowerLidLeft.visible = showMicroFace;
          if (data.lowerLidRight) data.lowerLidRight.visible = showMicroFace;
          if (data.browLeft) data.browLeft.visible = showMicroFace;
          if (data.browRight) data.browRight.visible = showMicroFace;
          if (data.mouthMesh) data.mouthMesh.visible = showMicroFace;

          if (data.woundMeshes) {
            if (data.woundMeshes[0]) {
              data.woundMeshes[0].visible = unit.woundLevel !== 'none' || !unit.alive;
            }
            if (data.woundMeshes[1]) {
              data.woundMeshes[1].visible = unit.woundLevel === 'critical' && unit.alive;
            }
          }
          const severed = unit.severedLimbs;
          if (data.leftArm) data.leftArm.visible = !severed.includes('leftArm');
          if (data.rightArm) data.rightArm.visible = !severed.includes('rightArm');
          if (data.leftLeg) data.leftLeg.visible = !severed.includes('leftLeg');
          if (data.rightLeg) data.rightLeg.visible = !severed.includes('rightLeg');
          if (data.headGroup) data.headGroup.visible = !severed.includes('head');
          if (data.stumpMeshes) {
            for (const limbKey of ['leftArm', 'rightArm', 'leftLeg', 'rightLeg', 'head'] as const) {
              const stump = data.stumpMeshes[limbKey];
              if (stump) stump.visible = severed.includes(limbKey);
            }
          }
        }

        // Throttle distant animation FSM / Foot IK evaluations (mid: every 2nd frame, far: every 4th frame)
        const updateStride = isPriorityUnit
          ? 1
          : unitCamDist <= activeGfxParams.characterMidDetailDistM
            ? 2
            : 4;
        const shouldRunFullAnim =
          updateStride === 1 || (frameCounter + unitLoopIndex) % updateStride === 0;

        if (!shouldRunFullAnim) {
          throttledUnitsThisFrame += 1;
        } else {
          // Unified Stage 5.3 23-State Character FSM & Physics-Driven Tank Animation Controller
          const shiftSprintActive =
            isSelected &&
            !unit.isTank &&
            b.phase === 'player_action' &&
            (keysPressed.has('ShiftLeft') || keysPressed.has('ShiftRight')) &&
            unit.stance === 'standing' &&
            unit.woundLevel === 'none' &&
            unit.ap > 18;
          let nearbyEnemyThreat = false;
          for (let ei = 0; ei < b.units.length; ei++) {
            const other = b.units[ei];
            if (!other.alive || other.faction === unit.faction) continue;
            const edx = other.x - unit.x;
            const edy = other.y - unit.y;
            if (edx * edx + edy * edy <= 420 * 420) {
              nearbyEnemyThreat = true;
              break;
            }
          }
          const isInteractingNow =
            isSelected &&
            !unit.isTank &&
            b.phase === 'player_action' &&
            unit.recoilTimer <= 0 &&
            b.camps.some(
              (c) =>
                c.owner !== unit.faction &&
                Math.hypot(c.x - unit.x, c.y - unit.y) <= c.radius,
            );
          const animCtx = {
            dt: Math.min(0.125, rawDt * updateStride),
            elapsed,
            isSelected,
            isTargetMode: b.phase === 'player_target',
            battleOutcome: b.outcome,
            sampleSurfaceY,
            aimWorldTarget: isSelected && targetWorldPos3 ? targetWorldPos3 : null,
            isSprinting: shiftSprintActive,
            isInteracting: isInteractingNow,
            nearbyEnemyThreat,
          };

          if (data.isTank) {
            const tankAnim = updateTankAnimation(rig, data, unit, animRt, rig.position.x, rig.position.z, animCtx);
            // Pulse Aetherite radiator glow
            if (data.radiatorMesh) {
              const rMat = data.radiatorMesh.material as THREE.MeshStandardMaterial;
              rMat.emissiveIntensity = unit.alive ? 1.25 + Math.sin(elapsed * 4.5) * 0.35 : 0.2;
            }
            // Biome-matched track dust / snow spray / water mist & spatial tank tread sound!
            if (tankAnim.isMoving && tankAnim.linearSpeed > 8 && unit.alive) {
              if (!demoModeRef.current) {
                let trk = unitAudioTracker.get(unit.id);
                if (!trk) {
                  trk = { lastStepHalf: 0, lastClothTime: 0, lastTankStepTime: 0, lastStance: unit.stance };
                  unitAudioTracker.set(unit.id, trk);
                }
                if (elapsed - trk.lastTankStepTime >= 0.24) {
                  trk.lastTankStepTime = elapsed;
                  audioEngine.playTankTrackStep(rig.position, Math.min(1.1, tankAnim.linearSpeed / 38));
                }
              }
            }
            if (canEmitDust && tankAnim.isMoving && tankAnim.linearSpeed > 12 && unit.alive) {
              const dustHex =
                b.theme === 'alpine_snow' || weatherId === 'snow'
                  ? 0xe8f2fa
                  : b.theme === 'harbor_coast' || weatherId === 'rain'
                    ? 0x8da4b3
                    : 0xbda886;
              const backX = rig.position.x - Math.cos(unit.facing) * 1.9;
              const backZ = rig.position.z - Math.sin(unit.facing) * 1.9;
              tmpDustOrigin.set(backX, rig.position.y + 0.25, backZ);
              spawnBurst(tmpDustOrigin, activeQualityCfg.quality === 'low' ? 1 : 2, dustHex, 1.8, 0.38, 1.4);
            }
          } else {
            const charState = updateSoldierAnimation(rig, data, unit, animRt, rig.position.x, rig.position.z, animCtx);
            const emitsFootDust =
              charState === 'Sprint' ||
              charState === 'Run' ||
              charState === 'Walk' ||
              charState === 'CrouchWalk' ||
              charState === 'WalkBackward' ||
              charState === 'StrafeLeft' ||
              charState === 'StrafeRight';

            // Stage 5.12 Surface-Aware Spatial Footsteps & Cloth Rustle synced to Foot IK stride
            if (!demoModeRef.current && unit.alive) {
              let trk = unitAudioTracker.get(unit.id);
              if (!trk) {
                trk = {
                  lastStepHalf: Math.floor(unit.walkCycle / Math.PI),
                  lastClothTime: elapsed,
                  lastTankStepTime: 0,
                  lastStance: unit.stance,
                };
                unitAudioTracker.set(unit.id, trk);
              }
              if (trk.lastStance !== unit.stance) {
                trk.lastStance = unit.stance;
                audioEngine.playClothRustle(rig.position, 0.92);
                trk.lastClothTime = elapsed;
              }
              if (emitsFootDust) {
                const curHalf = Math.floor(unit.walkCycle / Math.PI);
                if (curHalf !== trk.lastStepHalf) {
                  trk.lastStepHalf = curHalf;
                  const surface = detectSurfaceTypeAt(b, unit.x, unit.y, unit.insideBuildingId);
                  const stepIntensity =
                    charState === 'Sprint' ? 1.12 : charState === 'CrouchWalk' ? 0.56 : 0.88;
                  audioEngine.playFootstep(surface, rig.position, stepIntensity);
                  if (elapsed - trk.lastClothTime >= (charState === 'Sprint' ? 0.42 : 0.72)) {
                    trk.lastClothTime = elapsed;
                    audioEngine.playClothRustle(
                      rig.position,
                      charState === 'Sprint' ? 0.85 : 0.45,
                    );
                  }
                }
              }
            }

            if (canEmitDust && emitsFootDust && unit.alive && !unit.insideBuildingId) {
              const footHex = b.theme === 'alpine_snow' || weatherId === 'snow' ? 0xeaf4fc : 0xc4b192;
              tmpDustOrigin.set(rig.position.x, rig.position.y + 0.12, rig.position.z);
              spawnBurst(tmpDustOrigin, charState === 'Sprint' ? 2 : 1, footHex, 0.9, 0.2, 2.2);
            }
          }
        }
        lastThrottledUnits = throttledUnitsThisFrame;

        // Selection ring highlight
        const isTarget = unit.id === b.targetUnitId && b.phase === 'player_target';
        const ringMat = data.selectionRing.material as THREE.MeshBasicMaterial;
        if (isSelected) {
          ringMat.color.setHex(0xf5d68e);
          ringMat.opacity = 0.95;
          const pulse = 1.06 + Math.sin(elapsed * 5) * 0.06;
          data.selectionRing.scale.setScalar(pulse);
        } else if (isTarget) {
          ringMat.color.setHex(0xff5a4f);
          ringMat.opacity = 0.95;
          data.selectionRing.scale.setScalar(1.12);
        } else {
          ringMat.color.setHex(unit.faction === 'ardenna' ? 0x5ca9e8 : 0xd9564e);
          ringMat.opacity = 0.52;
          data.selectionRing.scale.setScalar(1);
        }

        // Hit Flash Emissive Feedback
        for (const m of data.hitMaterials) {
          if (unit.hitFlashTimer > 0.01) {
            m.emissive.setHex(0xffd2a8);
            m.emissiveIntensity = Math.min(1.2, unit.hitFlashTimer * 1.8);
          } else {
            m.emissive.setHex(0x000000);
            m.emissiveIntensity = 0;
          }
        }
      }

      // Dynamic Architectural Cutaway for Enterable Multi-Story Buildings
      for (const [bId, parts] of cutawayBuildings.entries()) {
        let revealFloor: number | null = null;
        if (activeUnit && activeUnit.insideBuildingId === bId) {
          revealFloor = activeUnit.buildingFloor ?? 0;
        } else {
          for (const u of b.units) {
            if (!u.alive || u.insideBuildingId !== bId) continue;
            if (u.faction === 'ardenna' || (b.phase === 'player_target' && targetUnit?.id === u.id)) {
              const fl = u.buildingFloor ?? 0;
              if (revealFloor === null || fl < revealFloor) {
                revealFloor = fl;
              }
            }
          }
        }
        if (parts.roofGroup) {
          parts.roofGroup.visible = revealFloor === null;
        }
        if (parts.secondFloorGroup) {
          parts.secondFloorGroup.visible = revealFloor === null || revealFloor >= 1;
        }
      }

      // Sync Range Ring, Waypoint Beacon, Target Sightline & Brass 3D Reticle
      if (activeUnit && (b.phase === 'player_action' || b.phase === 'player_target')) {
        const aPos = worldToThree(activeUnit.x, activeUnit.y, b.width, b.height);
        const aElevY = getUnitElevationMeters(activeUnit, b.obstacles);
        const elevRangeBonus =
          activeUnit.elevation >= 3 ? 155 : activeUnit.elevation >= 2 ? 115 : activeUnit.elevation > 0 ? 75 : 0;
        const effRange =
          (b.weaponMode === 'secondary'
            ? activeUnit.isTank
              ? 430
              : activeUnit.unitClass === 'engineer'
                ? 110
                : 155
            : activeUnit.range) + elevRangeBonus;
        rangeRing.visible = true;
        rangeRing.position.set(aPos.x, 0.08 + aElevY, aPos.z);
        rangeRing.scale.setScalar(effRange * BATTLE_SCALE);
      } else {
        rangeRing.visible = false;
      }

      if (waypointWorld && b.phase === 'player_action') {
        const wp = worldToThree(waypointWorld.x, waypointWorld.y, b.width, b.height);
        const wpElev =
          activeUnit?.insideBuildingId
            ? getUnitElevationMeters(activeUnit, b.obstacles)
            : getContinuousTerrainLevelAt(waypointWorld.x, waypointWorld.y, b.obstacles).level * TERRAIN_LEVEL_METERS;
        waypointGroup.visible = true;
        waypointGroup.position.set(wp.x, wpElev, wp.z);
        wpPillar.position.y = 1.15 + Math.sin(elapsed * 6) * 0.2;
        wpPillar.rotation.y = elapsed * 2.5;
      } else {
        waypointGroup.visible = false;
      }

      if (b.phase === 'player_target' && activeUnit && targetUnit) {
        const preview = computeCombatPreview(activeUnit, targetUnit, b.weaponMode, b);
        const aPos = worldToThree(activeUnit.x, activeUnit.y, b.width, b.height);
        const tPos = worldToThree(targetUnit.x, targetUnit.y, b.width, b.height);
        const aElevY = getUnitElevationMeters(activeUnit, b.obstacles);
        const tElevY = getUnitElevationMeters(targetUnit, b.obstacles);
        const aStanceY = activeUnit.isTank
          ? 1.8
          : activeUnit.stance === 'prone'
            ? 0.58
            : activeUnit.stance === 'crouching'
              ? 1.15
              : 1.45;

        const linePos = sightLine.geometry.attributes.position as THREE.BufferAttribute;
        linePos.setXYZ(0, aPos.x, aElevY + aStanceY, aPos.z);
        linePos.setXYZ(1, tPos.x, tElevY + (targetUnit.isTank ? 1.6 : 1.35), tPos.z);
        linePos.needsUpdate = true;

        const valid = preview.inRange && preview.hasLos;
        sightLineMat.color.setHex(
          preview.isRepairOrHeal ? 0x72e69a : valid ? (preview.isCriticalWeakpoint ? 0x6ce2ff : 0xf5d68e) : 0xe85a50,
        );
        sightLine.visible = true;

        reticleGroup.visible = true;
        reticleGroup.position.set(tPos.x, tElevY, tPos.z);
        reticleGroup.rotation.y = elapsed * 1.8;
        reticleGroup.scale.setScalar(targetUnit.isTank ? 1.55 : 1);

        if (preview.isAreaBlast) {
          aoeRing.visible = true;
          aoeRing.position.set(tPos.x, tElevY + 0.09, tPos.z);
          aoeRing.scale.setScalar(115 * BATTLE_SCALE);
        } else {
          aoeRing.visible = false;
        }
      } else {
        sightLine.visible = false;
        reticleGroup.visible = false;
        aoeRing.visible = false;
      }

      // 8. BLiTZ 3D Camera State Machine (Mission Intro Flyover / Free-Roam / Demo / Command / 3rd-Person / Target / Enemy)
      const camStyle = cameraStyleRef.current;
      const introActive = introFlyoverActiveRef.current && !demoModeRef.current;
      let introProgress = introActive ? Math.min(1, introElapsed / introFlyover.durationSec) : 1;
      let useSpringDamper = false;

      if (introActive && !wasIntroActive) {
        introElapsed = 0;
        introFinishedNotified = false;
      }
      wasIntroActive = introActive;

      if (demoModeRef.current) {
        // Cinematic sweeping orbit around active battlefield action during AI-vs-AI Demo Attract Mode
        const demoUnit =
          b.units.find((u) => u.id === b.selectedUnitId && u.alive) ??
          b.units.find((u) => u.id === b.aiActiveEnemyId && u.alive) ??
          b.units.find((u) => u.alive);
        if (demoUnit) {
          const dXZ = worldToThree(demoUnit.x, demoUnit.y, b.width, b.height);
          const dElevY = getUnitElevationMeters(demoUnit, b.obstacles);
          tmpDemoTarget.set(dXZ.x, 1.4 + dElevY, dXZ.z);
          lastDemoFocus.lerp(tmpDemoTarget, 0.08);
        }
        const sweepAngle = elapsed * 0.28;
        desiredCamPos.set(
          lastDemoFocus.x + Math.cos(sweepAngle) * 24,
          17 + Math.sin(elapsed * 0.45) * 4,
          lastDemoFocus.z + Math.sin(sweepAngle) * 24,
        );
        desiredCamTarget.copy(lastDemoFocus);
      } else if (introActive) {
        // Stage 5.11 Short Skippable Mission Intro Cinematic Flyover
        if (!isPaused) {
          introElapsed += rawDt;
        }
        const sample = sampleMissionIntroFlyover(
          introFlyover,
          introElapsed,
          desiredCamPos,
          desiredCamTarget,
        );
        introProgress = sample.progress;
        camPos.copy(desiredCamPos);
        camTarget.copy(desiredCamTarget);
        if (Math.abs(camera.fov - sample.fov) > 0.05) {
          camera.fov = sample.fov;
          camera.updateProjectionMatrix();
        }
        if (sample.finished && !introFinishedNotified) {
          introFinishedNotified = true;
          resetCinematicCameraRigVelocity(cinematicRig, cameraSettingsRef.current);
          callbacksRef.current.onIntroFlyoverFinish?.();
        }
      } else if (camStyle === 'free') {
        desiredCamPos.copy(freeCamPos);
        desiredCamTarget.set(
          freeCamPos.x + Math.sin(freeCamYaw) * Math.cos(freeCamPitch) * 14,
          freeCamPos.y + Math.sin(freeCamPitch) * 14,
          freeCamPos.z + Math.cos(freeCamYaw) * Math.cos(freeCamPitch) * 14,
        );
      } else if (b.phase === 'player_target' && activeUnit && targetUnit) {
        const aXZ = worldToThree(activeUnit.x, activeUnit.y, b.width, b.height);
        const tXZ = worldToThree(targetUnit.x, targetUnit.y, b.width, b.height);
        const aElevY = getUnitElevationMeters(activeUnit, b.obstacles);
        const tElevY = getUnitElevationMeters(targetUnit, b.obstacles);
        const dx = tXZ.x - aXZ.x;
        const dz = tXZ.z - aXZ.z;
        const len = Math.hypot(dx, dz) || 1;
        const nx = dx / len;
        const nz = dz / len;
        // Over-the-shoulder aim mirrors cleanly with active left/right shoulder side!
        const shoulderSign = cameraSettingsRef.current.shoulderSide;
        const rx = -nz * shoulderSign;
        const rz = nx * shoulderSign;
        const backDist = activeUnit.isTank ? 10.5 : activeUnit.insideBuildingId ? 7.4 : 6.2;
        const height =
          (activeUnit.isTank ? 5.2 : activeUnit.insideBuildingId ? 5.8 : 3.2) + aElevY;

        desiredCamPos.set(
          aXZ.x - nx * backDist + rx * 2.1,
          height,
          aXZ.z - nz * backDist + rz * 2.1,
        );
        desiredCamTarget.set(
          THREE.MathUtils.lerp(aXZ.x, tXZ.x, 0.68),
          THREE.MathUtils.lerp(aElevY, tElevY, 0.68) + (targetUnit.isTank ? 1.5 : 1.35),
          THREE.MathUtils.lerp(aXZ.z, tXZ.z, 0.68),
        );
        // Prevent aiming camera from clipping through nearby walls/buildings
        tmpUnitWorld3.set(aXZ.x, aElevY, aXZ.z);
        resolveCameraWallCollision(
          tmpUnitWorld3,
          desiredCamPos,
          solidWallColliders,
          camCollisionState,
          rawDt,
          {
            isTank: activeUnit.isTank,
            isIndoors: Boolean(activeUnit.insideBuildingId),
            minDist: activeUnit.isTank ? 4.8 : 2.1,
            obstacles: b.obstacles,
            battleWidth: b.width,
            battleHeight: b.height,
          },
          desiredCamPos,
        );
        useSpringDamper = true;
      } else if (b.phase === 'player_action' && activeUnit) {
        const aXZ = worldToThree(activeUnit.x, activeUnit.y, b.width, b.height);
        const aElevY = getUnitElevationMeters(activeUnit, b.obstacles);
        const camSettings = cameraSettingsRef.current;

        let snapCameraNow = false;
        const focusKey = `${b.phase}:${activeUnit.id}:${camStyle}`;
        const unitJumpDist = Math.hypot(aXZ.x - lastFocusUnitXZ.x, aXZ.z - lastFocusUnitXZ.y);
        if (focusKey !== lastCamFocusKey || unitJumpDist > 10) {
          lastCamFocusKey = focusKey;
          snapCameraNow = true;
          cameraFollowYaw = activeUnit.facing;
          orbitYaw = 0;
          camCollisionState.currentFraction = 1.0;
          camCollisionState.fractionVel = 0;
          camCollisionState.occlusionLift = 0;
          resetCinematicCameraRigVelocity(cinematicRig, camSettings, aXZ.x, aXZ.z);
        }
        lastFocusUnitXZ.set(aXZ.x, aXZ.z);

        if (camStyle === 'blitz') {
          // Stage 5.11 Cinematic Third-Person Action Camera (45-60% soldier screen height, critically-damped inertia!)
          const isIndoors = Boolean(activeUnit.insideBuildingId);
          const isMovingNow =
            keysPressed.has('KeyW') ||
            keysPressed.has('KeyS') ||
            keysPressed.has('KeyA') ||
            keysPressed.has('KeyD') ||
            keysPressed.has('ArrowUp') ||
            keysPressed.has('ArrowDown') ||
            Boolean(waypointWorld);
          const isSprintingNow =
            isMovingNow &&
            !activeUnit.isTank &&
            (keysPressed.has('ShiftLeft') || keysPressed.has('ShiftRight')) &&
            activeUnit.stance === 'standing' &&
            activeUnit.ap > 18;

          if (camSettings.autoReturnBehindUnit && isMovingNow && !isRightDragging) {
            orbitYaw = THREE.MathUtils.damp(orbitYaw, 0, 2.8 * camSettings.followSpeed, rawDt);
          }

          // Smooth velocity-limited yaw follow (eliminates abrupt whip-turns)
          if (!snapCameraNow) {
            const yawSmoothTime = (activeUnit.isTank ? 0.32 : 0.19) / Math.max(0.5, camSettings.followSpeed);
            const yawRes = smoothDampAngle(
              cameraFollowYaw,
              activeUnit.facing,
              cinematicRig.yawVel,
              yawSmoothTime,
              activeUnit.isTank ? 3.2 : 5.6,
              rawDt,
            );
            cameraFollowYaw = yawRes.value;
            cinematicRig.yawVel = yawRes.velocity;
          }

          const rigDyn = updateCinematicRigDynamics(cinematicRig, {
            unitX: aXZ.x,
            unitZ: aXZ.z,
            isMoving: isMovingNow,
            isSprinting: isSprintingNow,
            isTank: activeUnit.isTank,
            isIndoors,
            stance: activeUnit.stance,
            wallFraction: camCollisionState.currentFraction,
            settings: camSettings,
            dt: rawDt,
          });

          // Live smooth FOV sync (base user FOV + subtle sprint dynamic FOV)
          if (Math.abs(camera.fov - rigDyn.effectiveFov) > 0.05) {
            camera.fov = rigDyn.effectiveFov;
            camera.updateProjectionMatrix();
          }

          const viewAngle = cameraFollowYaw + orbitYaw;
          const unitGroundY =
            activeUnit.insideBuildingId || activeUnit.platformId
              ? aElevY
              : groundHeightAt(aXZ.x, aXZ.z, b.width, b.height, b.theme, b.craters) + aElevY;

          const pose = computeThirdPersonPose(
            {
              unitX: aXZ.x,
              unitY: unitGroundY,
              unitZ: aXZ.z,
              viewAngle,
              isTank: activeUnit.isTank,
              isBossTank: activeUnit.isBoss,
              isIndoors,
              stance: activeUnit.stance,
              zoomFactor,
              settings: camSettings,
              walkCycle: activeUnit.walkCycle,
              isMoving: isMovingNow,
              effectiveShoulder: rigDyn.effectiveShoulder,
              adaptiveDistOffset: rigDyn.adaptiveDistOffset,
              effectiveFov: rigDyn.effectiveFov,
              inertiaLag: rigDyn.inertiaLag,
            },
            desiredCamPos,
            desiredCamTarget,
          );

          // 9-ray whisker + analytical obstacle AABB anti-clipping collision solver
          tmpUnitWorld3.set(aXZ.x, unitGroundY, aXZ.z);
          resolveCameraWallCollision(
            tmpUnitWorld3,
            desiredCamPos,
            solidWallColliders,
            camCollisionState,
            snapCameraNow ? 1.0 : rawDt,
            {
              isTank: activeUnit.isTank,
              isIndoors,
              minDist: pose.profile.minPullInDist,
              obstacles: b.obstacles,
              battleWidth: b.width,
              battleHeight: b.height,
            },
            desiredCamPos,
          );
          if (snapCameraNow) {
            camPos.copy(desiredCamPos);
            camTarget.copy(desiredCamTarget);
          }
          useSpringDamper = true;
        } else {
          // Elevated Tactical Overview Follow Camera
          if (Math.abs(camera.fov - camSettings.fov) > 0.1) {
            camera.fov = camSettings.fov;
            camera.updateProjectionMatrix();
          }
          const dist = 28 * zoomFactor;
          desiredCamPos.set(
            aXZ.x + Math.sin(orbitYaw) * dist,
            26 * zoomFactor + aElevY * 0.75,
            aXZ.z + Math.cos(orbitYaw) * dist,
          );
          desiredCamTarget.set(aXZ.x, 1.0 + aElevY, aXZ.z);
          if (snapCameraNow) {
            camPos.copy(desiredCamPos);
            camTarget.copy(desiredCamTarget);
          }
        }
      } else if (b.phase === 'enemy_turn') {
        const enemy =
          b.units.find((u) => u.id === b.aiActiveEnemyId && u.alive) ??
          b.units.find((u) => u.faction === 'imperial' && u.alive);
        if (enemy) {
          const eXZ = worldToThree(enemy.x, enemy.y, b.width, b.height);
          const eElevY = getUnitElevationMeters(enemy, b.obstacles);
          desiredCamPos.set(eXZ.x - 14, 24 + eElevY * 0.65, eXZ.z + 22);
          desiredCamTarget.set(eXZ.x, 1.2 + eElevY, eXZ.z);
        }
      } else {
        // Command Mode: Sweeping Angled Strategic Overview (matches Intro Flyover final keyframe!)
        lastCamFocusKey = `${b.phase}::${camStyle}`;
        const camSettings = cameraSettingsRef.current;
        if (Math.abs(camera.fov - camSettings.fov) > 0.1) {
          camera.fov = camSettings.fov;
          camera.updateProjectionMatrix();
        }
        computeCommandOverviewPose(b, zoomFactor, orbitYaw, desiredCamPos, desiredCamTarget);
      }

      // Ground/terrain clearance guard across ALL camera modes so camera never clips underground!
      const camGroundY = sampleSurfaceY(desiredCamPos.x, desiredCamPos.z);
      const minClearY = camStyle === 'blitz' && b.phase === 'player_action' ? 1.25 : 1.85;
      if (desiredCamPos.y < camGroundY + minClearY) {
        desiredCamPos.y = camGroundY + minClearY;
      }

      if (!introActive) {
        if (useSpringDamper) {
          // Critically-damped 2nd-order spring kinematics: natural acceleration, follow inertia & soft braking!
          const speedMult = Math.max(0.5, cameraSettingsRef.current.followSpeed);
          const posSmooth = 0.14 / speedMult;
          const targetSmooth = 0.11 / speedMult;
          smoothDampVec3(camPos, desiredCamPos, cinematicRig.posVel, posSmooth, 48, rawDt);
          smoothDampVec3(camTarget, desiredCamTarget, cinematicRig.targetVel, targetSmooth, 64, rawDt);
        } else {
          const dampRate =
            camStyle === 'free' && !demoModeRef.current
              ? 16
              : 7.2 * cameraSettingsRef.current.followSpeed;
          const damp = 1 - Math.exp(-dampRate * rawDt);
          camPos.lerp(desiredCamPos, damp);
          camTarget.lerp(desiredCamTarget, damp);
        }
      }

      // Apply decaying trauma shake (or ?qa=1 static close-up camera override)
      if (qaCamOverride) {
        camera.position.set(qaCamOverride.pos[0], qaCamOverride.pos[1], qaCamOverride.pos[2]);
        if (qaCamOverride.fov && Math.abs(camera.fov - qaCamOverride.fov) > 0.05) {
          camera.fov = qaCamOverride.fov;
          camera.updateProjectionMatrix();
        }
        camera.lookAt(qaCamOverride.target[0], qaCamOverride.target[1], qaCamOverride.target[2]);
      } else {
        if (cameraShake > 0.001) {
          cameraShake = Math.max(0, cameraShake - rawDt * 2.4);
          const s = cameraShake * cameraShake * 0.85;
          camera.position.set(
            camPos.x + (Math.random() - 0.5) * s,
            Math.max(camGroundY + 1.15, camPos.y + (Math.random() - 0.5) * s),
            camPos.z + (Math.random() - 0.5) * s,
          );
        } else {
          camera.position.copy(camPos);
        }
        camera.lookAt(camTarget);
      }

      // Update Stage 5.12 Spatial Audio Listener relative to 3D Camera orientation
      if (!demoModeRef.current) {
        camera.getWorldDirection(tmpAudioFwd);
        tmpAudioRight.crossVectors(tmpAudioFwd, tmpAudioUp);
        if (tmpAudioRight.lengthSq() > 0.0001) {
          tmpAudioRight.normalize();
        } else {
          tmpAudioRight.set(1, 0, 0);
        }
        audioEngine.updateSpatialListener(
          rawDt,
          camera.position,
          tmpAudioFwd,
          tmpAudioRight,
          Boolean(activeUnit?.insideBuildingId),
        );
      }

      // Live non-visible framing, camera kinematics & spatial audio telemetry for automated QA
      if (typeof window !== 'undefined') {
        const aRig = activeUnit ? unitRigs.get(activeUnit.id) : null;
        const framing =
          activeUnit && aRig
            ? measureUnitScreenFraming(camera, aRig.position, activeUnit.isTank ? 2.85 : 2.2)
            : null;
        renderFrameCounter += 1;
        (window as unknown as Record<string, unknown>).__ARDENNA_CAM__ = {
          missionId: b.missionId,
          phase: b.phase,
          camStyle,
          frameNum: renderFrameCounter,
          camPos: [
            Number(camera.position.x.toFixed(2)),
            Number(camera.position.y.toFixed(2)),
            Number(camera.position.z.toFixed(2)),
          ],
          fov: Number(camera.fov.toFixed(2)),
          introActive,
          introProgress: Number(introProgress.toFixed(2)),
          shoulderSide: cameraSettingsRef.current.shoulderSide,
          effectiveShoulder: Number(cinematicRig.currentShoulder.toFixed(2)),
          adaptiveDistOffset: Number(cinematicRig.adaptiveDistOffset.toFixed(2)),
          unitId: activeUnit?.id ?? null,
          unitName: activeUnit?.name ?? null,
          isTank: Boolean(activeUnit?.isTank),
          framing,
          wallPullInFraction: Number(camCollisionState.currentFraction.toFixed(2)),
          renderCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
        };
        (window as unknown as Record<string, unknown>).__ARDENNA_AUDIO__ = {
          settings: audioEngine.getSettings(),
          soundscape: audioEngine.getSoundscapeSummary(),
        };
      }

      // Camera-to-Active-Unit Occlusion Transparency Fade (smoothly fades intervening buildings/trees)
      for (const entry of occludedMaterials.values()) {
        entry.targetOpacity = entry.origOpacity;
      }
      if (activeUnit && (b.phase === 'player_action' || b.phase === 'player_target') && solidWallColliders.length > 0) {
        const aRig = unitRigs.get(activeUnit.id);
        if (aRig) {
          tmpVec.set(aRig.position.x, aRig.position.y + (activeUnit.isTank ? 1.8 : 1.5), aRig.position.z);
          tmpCamDir.copy(tmpVec).sub(camera.position);
          const distToUnit = tmpCamDir.length();
          if (distToUnit > 2.5) {
            camOccludeRay.set(camera.position, tmpCamDir.divideScalar(distToUnit));
            camOccludeRay.far = distToUnit - 1.2;
            const occlHits = camOccludeRay.intersectObjects(solidWallColliders, true);
            for (let i = 0; i < occlHits.length; i++) {
              const hitMesh = occlHits[i].object as THREE.Mesh;
              // Never fade batched city sector meshes (wall pull-in handles solid buildings cleanly)
              if (hitMesh.userData?.isBatchedSector) continue;
              const mats = Array.isArray(hitMesh.material) ? hitMesh.material : [hitMesh.material];
              for (const m of mats) {
                if (m instanceof THREE.MeshStandardMaterial) {
                  let rec = occludedMaterials.get(m);
                  if (!rec) {
                    rec = { origTransparent: m.transparent, origOpacity: m.opacity, targetOpacity: 0.28 };
                    occludedMaterials.set(m, rec);
                  }
                  rec.targetOpacity = 0.28;
                }
              }
            }
          }
        }
      }
      for (const [mat, rec] of occludedMaterials.entries()) {
        const nextOp = THREE.MathUtils.damp(mat.opacity, rec.targetOpacity, 10, rawDt);
        if (Math.abs(nextOp - rec.origOpacity) < 0.015 && rec.targetOpacity === rec.origOpacity) {
          mat.opacity = rec.origOpacity;
          mat.transparent = rec.origTransparent;
          mat.needsUpdate = true;
          occludedMaterials.delete(mat);
        } else {
          if (!mat.transparent) {
            mat.transparent = true;
            mat.needsUpdate = true;
          }
          mat.opacity = nextOp;
        }
      }

      // Optional 3D Debug Collider / Nav Overlay (OFF by default, toggled via settings/F7)
      const showDebug = debugCollidersRef.current;
      debugGroup.visible = showDebug;
      if (showDebug) {
        const sig = `${b.turn}:${b.units.map((u) => `${Math.round(u.x)},${Math.round(u.y)},${u.alive ? 1 : 0}`).join('|')}:${b.obstacles.filter((o) => !o.destroyed).length}`;
        if (sig !== lastDebugSignature) {
          lastDebugSignature = sig;
          while (debugGroup.children.length > 0) {
            const ch = debugGroup.children[0];
            debugGroup.remove(ch);
            disposeObject3D(ch);
          }
          const prims = getDebugCollisionPrimitives(b);
          for (const pr of prims) {
            const p3 = worldToThree(pr.x, pr.y, b.width, b.height);
            const colHex =
              pr.kind === 'obb'
                ? 0x38bdf8
                : pr.kind === 'circle'
                  ? 0x60a5fa
                  : pr.category === 'chasm' || pr.category === 'water'
                    ? 0xef4444
                    : pr.category === 'bridge' || pr.passable
                      ? 0x22c55e
                      : pr.category === 'destructible' || pr.category === 'sandbag' || pr.category === 'fence'
                        ? 0xf59e0b
                        : 0xfacc15;
            const mat = new THREE.MeshBasicMaterial({
              color: colHex,
              wireframe: true,
              transparent: true,
              opacity: 0.72,
            });
            const yBase = sampleSurfaceY(p3.x, p3.z) + 0.35;
            if (pr.kind === 'circle') {
              const r = Math.max(0.4, (pr.w / 2) * BATTLE_SCALE);
              const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.8, 12), mat);
              cyl.position.set(p3.x, yBase + 0.9, p3.z);
              debugGroup.add(cyl);
            } else {
              const w = Math.max(0.4, pr.w * BATTLE_SCALE);
              const h = Math.max(0.4, pr.h * BATTLE_SCALE);
              const box = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, h), mat);
              box.position.set(p3.x, yBase + 0.7, p3.z);
              if (pr.angle) box.rotation.y = -pr.angle;
              debugGroup.add(box);
            }
          }
        }
      }

      // Update Pooled 3D Tracers & Valkyria Energy Beams
      for (let i = 0; i < tracers.length; i++) {
        const tr = tracers[i];
        if (!tr.active) continue;
        tr.age += rawDt;
        const t = tr.age / tr.maxAge;
        if (t >= 1) {
          tr.active = false;
          tr.mesh.visible = false;
        } else {
          tr.mesh.position.lerpVectors(tr.from, tr.to, t);
        }
      }
      for (let i = beamEffects.length - 1; i >= 0; i--) {
        const bm = beamEffects[i];
        bm.age += rawDt;
        const t = bm.age / bm.maxAge;
        if (t >= 1) {
          scene.remove(bm.group);
          disposeObject3D(bm.group);
          beamEffects.splice(i, 1);
        } else {
          const fade = 1 - t;
          bm.group.scale.set(0.4 + fade * 0.9, 0.4 + fade * 0.9, 1);
          bm.group.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              const m = child.material as THREE.MeshBasicMaterial;
              m.opacity = fade * 0.85;
            }
          });
        }
      }

      // Update Pooled InstancedMesh Particles
      let anyParticle = false;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = particles[i];
        if (!p.active) {
          tmpDummy.position.set(0, -100, 0);
          tmpDummy.scale.setScalar(0.0001);
          tmpDummy.updateMatrix();
          particleMesh.setMatrixAt(i, tmpDummy.matrix);
          continue;
        }
        anyParticle = true;
        p.age += rawDt;
        if (p.age >= p.maxAge) {
          p.active = false;
          tmpDummy.position.set(0, -100, 0);
          tmpDummy.scale.setScalar(0.0001);
          tmpDummy.updateMatrix();
          particleMesh.setMatrixAt(i, tmpDummy.matrix);
          continue;
        }
        p.vel.y -= p.gravity * rawDt;
        p.pos.addScaledVector(p.vel, rawDt);
        if (p.pos.y < 0.08) {
          p.pos.y = 0.08;
          p.vel.y *= -0.35;
          p.vel.x *= 0.7;
          p.vel.z *= 0.7;
        }
        const life = 1 - p.age / p.maxAge;
        tmpDummy.position.copy(p.pos);
        tmpDummy.scale.setScalar(Math.max(0.02, p.size * life));
        tmpDummy.rotation.set(p.age * 4, p.age * 3, 0);
        tmpDummy.updateMatrix();
        particleMesh.setMatrixAt(i, tmpDummy.matrix);
        particleMesh.setColorAt(i, p.color);
      }
      particleMesh.instanceMatrix.needsUpdate = true;
      if (anyParticle && particleMesh.instanceColor) {
        particleMesh.instanceColor.needsUpdate = true;
      }

      // Render 3D Frame through Stage 5.7 Custom Watercolor & Anime Pipeline (HTML HUD stays 100% crisp)
      watercolorPipeline.render(scene, camera);
      const renderStats = watercolorPipeline.getLastRenderStats();

      // Update post-render draw call stats on camera telemetry so counts match the rendered frame
      if (typeof window !== 'undefined') {
        const camDiag = (window as unknown as Record<string, Record<string, unknown>>).__ARDENNA_CAM__;
        if (camDiag) {
          camDiag.renderCalls = renderStats.calls;
          camDiag.triangles = renderStats.triangles;
          camDiag.geometries = renderer.info.memory.geometries;
          camDiag.textures = renderer.info.memory.textures;
        }
      }

      // Real-time read-only WebGL performance diagnostics using UNCLAMPED realDeltaTime
      // Skip the sub-2ms bootstrap tick immediately after mount so frame 0 never injects a 10000 FPS outlier
      if (realDeltaTime >= 0.002) {
        perfTracker.recordFrame(realDeltaTime);
      }
      const hasPerfPublished =
        typeof window !== 'undefined' &&
        Boolean((window as unknown as Record<string, unknown>).__ARDENNA_PERF__);
      if ((perfTracker.shouldPublish(0.5) || !hasPerfPublished) && typeof window !== 'undefined') {
        const stats = perfTracker.computeStats();
        const perfMem = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
        const jsHeapUsedMB = perfMem?.usedJSHeapSize
          ? Number((perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(1))
          : null;
        (window as unknown as Record<string, unknown>).__ARDENNA_PERF__ = {
          missionId: b.missionId,
          mapArtId: mapLandmarksSystem.artId,
          landmarkCount: mapLandmarksSystem.landmarkCount,
          quality: appliedQuality,
          preset: appliedGfxSettings.preset,
          graphicsSettings: { ...appliedGfxSettings },
          timeOfDay: activeProfile.id,
          watercolorPostActive: watercolorPipeline.isPostActive(),
          renderEffects: { ...appliedEffects },
          softwareGl: isSoftwareGl,
          rendererType: rendererInfo.rendererType,
          rendererString: rendererInfo.rendererString,
          rendererVendor: rendererInfo.vendorString,
          effectiveRenderScale: activeGfxParams.effectiveRenderScale,
          resolution: `${Math.round(mount.clientWidth * renderer.getPixelRatio())}x${Math.round(mount.clientHeight * renderer.getPixelRatio())}`,
          debugColliders: showDebug,
          fps: stats.fps,
          avgFrameMs: stats.avgFrameMs,
          frameMs: stats.avgFrameMs,
          onePercentLowFps: stats.onePercentLowFps,
          p95FrameMs: stats.p95FrameMs,
          peakFrameMs: stats.peakFrameMs,
          sampleCount: stats.sampleCount,
          drawCalls: renderStats.calls,
          triangles: renderStats.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          pixelRatio: renderer.getPixelRatio(),
          jsHeapUsedMB,
          throttledUnits: lastThrottledUnits,
          batchedInputMeshes: staticSectorBatch.inputMeshCount,
          batchedOutputMeshes: staticSectorBatch.outputMeshCount,
          batchedSectors: staticSectorBatch.sectorCount,
        };
        perfTracker.markPublished();
      }

      // 9. Project 3D World Markers -> 2D Screen Overlay with Distance Scaling & Anti-Overlap Decluttering
      overlay.style.visibility = introActive ? 'hidden' : 'visible';
      const viewW = mount.clientWidth;
      const viewH = mount.clientHeight;
      visibleBadgeList.length = 0;

      for (const unit of b.units) {
        const badge = unitBadges.get(unit.id);
        const rig = unitRigs.get(unit.id);
        if (!badge || !rig) continue;
        if (!unit.alive) {
          badge.root.style.display = 'none';
          continue;
        }
        const badgeYOffset = unit.isTank
          ? 3.55
          : unit.stance === 'prone'
            ? 1.55
            : unit.stance === 'crouching'
              ? 2.25
              : 2.68;
        tmpVec.set(rig.position.x, rig.position.y + badgeYOffset, rig.position.z);
        const camDist = camera.position.distanceTo(tmpVec);
        // In 3rd-person action view, cull distant unit badges so far-off enemies behind blocks don't clutter the street vista
        if (
          camStyle === 'blitz' &&
          b.phase === 'player_action' &&
          unit.id !== b.selectedUnitId &&
          unit.id !== b.targetUnitId &&
          camDist > 48
        ) {
          badge.root.style.display = 'none';
          continue;
        }
        tmpVec.project(camera);
        if (tmpVec.z < -1 || tmpVec.z > 1) {
          badge.root.style.display = 'none';
          continue;
        }
        const sx = (tmpVec.x * 0.5 + 0.5) * viewW;
        const sy = (-tmpVec.y * 0.5 + 0.5) * viewH;
        if (sx < -60 || sx > viewW + 60 || sy < -40 || sy > viewH + 40) {
          badge.root.style.display = 'none';
          continue;
        }
        const scale = THREE.MathUtils.clamp(34 / Math.max(14, camDist), 0.78, 1.04);
        const priority =
          unit.id === b.selectedUnitId ? 3 : unit.id === b.targetUnitId ? 2 : unit.faction === 'ardenna' ? 1 : 0;
        visibleBadgeList.push({ unit, badge, sx, sy, scale, priority });
      }

      // Anti-overlap pass: keep higher-priority badges anchored and nudge colliding neighbors upward
      visibleBadgeList.sort((a, bItem) => bItem.priority - a.priority || a.sy - bItem.sy);
      for (let i = 0; i < visibleBadgeList.length; i++) {
        const cur = visibleBadgeList[i];
        for (let j = 0; j < i; j++) {
          const prev = visibleBadgeList[j];
          if (Math.abs(cur.sx - prev.sx) < 92 && Math.abs(cur.sy - prev.sy) < 26) {
            cur.sy = prev.sy - 26;
          }
        }
      }

      const curLoc = localeRef.current;
      const unitM = curLoc === 'en' ? 'm' : 'м';
      const tierShort = curLoc === 'en' ? 'T' : curLoc === 'uk' ? 'Р.' : 'УР.';

      for (let i = 0; i < visibleBadgeList.length; i++) {
        const { unit, badge, sx, sy, scale } = visibleBadgeList[i];
        badge.root.style.display = 'flex';
        badge.root.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(2)})`;
        const localizedShort = format3dUnitName(unit, curLoc);
        if (badge.nameEl.textContent !== localizedShort) {
          badge.nameEl.textContent = localizedShort;
        }
        badge.bar.style.width = `${Math.max(0, Math.min(100, Math.round((unit.hp / unit.maxHp) * 100)))}%`;
        badge.coverEl.style.display = unit.inCover ? 'inline' : 'none';
        const statusTags: string[] = [];
        if (unit.insideBuildingId) {
          const fl = (unit.buildingFloor ?? 0) + 1;
          statusTags.push(
            curLoc === 'en' ? `INDOORS ${fl}F` : curLoc === 'uk' ? `БУД. ${fl}П` : `ДОМ ${fl}ЭТ`,
          );
        } else if (unit.elevation >= 3) {
          statusTags.push(`▲+${(unit.elevation * TERRAIN_LEVEL_METERS).toFixed(1)}${unitM}·${tierShort}3`);
        } else if (unit.elevation >= 2) {
          statusTags.push(`▲+${(unit.elevation * TERRAIN_LEVEL_METERS).toFixed(1)}${unitM}·${tierShort}2`);
        } else if (unit.elevation === 1) {
          statusTags.push(`▲+${TERRAIN_LEVEL_METERS.toFixed(1)}${unitM}·${tierShort}1`);
        }
        if (!unit.isTank && unit.stance === 'prone') {
          statusTags.push(curLoc === 'en' ? 'PRONE' : curLoc === 'uk' ? 'ЛЕЖАЧИ' : 'ЛЁЖА');
        } else if (!unit.isTank && unit.stance === 'crouching') {
          statusTags.push(curLoc === 'en' ? 'CROUCH' : curLoc === 'uk' ? 'ПРИС' : 'ПРИС');
        }
        if (!unit.isTank && unit.bleeding) {
          statusTags.push(curLoc === 'en' ? 'BLEED' : curLoc === 'uk' ? 'КРОВ' : 'КРОВЬ');
        } else if (!unit.isTank && unit.woundLevel === 'critical') {
          statusTags.push(curLoc === 'en' ? 'CRIT.WND' : curLoc === 'uk' ? 'ТЯЖ.РАНА' : 'ТЯЖ.РАНА');
        }
        if (statusTags.length > 0) {
          badge.statusEl.textContent = `[${statusTags.join('·')}]`;
          badge.statusEl.style.color = unit.bleeding || unit.woundLevel === 'critical' ? '#FF6B73' : '#F5D68E';
          badge.statusEl.style.display = 'inline';
        } else {
          badge.statusEl.style.display = 'none';
        }
      }

      for (const camp of b.camps) {
        const lbl = campLabels.get(camp.id);
        const cm = campModels.get(camp.id);
        if (!lbl || !cm) continue;
        tmpVec.set(cm.group.position.x, 4.4, cm.group.position.z);
        const campCamDist = camera.position.distanceTo(tmpVec);
        if (camStyle === 'blitz' && b.phase === 'player_action' && campCamDist > 60) {
          lbl.style.display = 'none';
          continue;
        }
        tmpVec.project(camera);
        if (tmpVec.z < -1 || tmpVec.z > 1) {
          lbl.style.display = 'none';
          continue;
        }
        const sx = (tmpVec.x * 0.5 + 0.5) * viewW;
        const sy = (-tmpVec.y * 0.5 + 0.5) * viewH;
        if (sx < 10 || sx > viewW - 10 || sy < 48 || sy > viewH - 90) {
          lbl.style.display = 'none';
          continue;
        }
        lbl.style.display = 'block';
        lbl.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
      }

      for (let i = callouts.length - 1; i >= 0; i--) {
        const c = callouts[i];
        c.age += rawDt;
        if (c.age >= c.maxAge) {
          c.el.remove();
          callouts.splice(i, 1);
          continue;
        }
        c.worldPos.y += rawDt * 2.1;
        tmpVec.copy(c.worldPos).project(camera);
        if (tmpVec.z < -1 || tmpVec.z > 1) {
          c.el.style.display = 'none';
          continue;
        }
        const sx = (tmpVec.x * 0.5 + 0.5) * viewW;
        const sy = (-tmpVec.y * 0.5 + 0.5) * viewH;
        c.el.style.display = 'block';
        c.el.style.opacity = String(Math.max(0, 1 - c.age / c.maxAge));
        c.el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -50%)`;
      }

      // Project Anime Speech & Emotion Clouds above firing 3D characters
      for (let i = speechBubbles.length - 1; i >= 0; i--) {
        const sb = speechBubbles[i];
        sb.age += rawDt;
        if (sb.age >= sb.maxAge) {
          sb.el.remove();
          speechBubbles.splice(i, 1);
          continue;
        }

        const rig = unitRigs.get(sb.unitId);
        const wx = rig ? rig.position.x : sb.fallbackPos.x;
        const wz = rig ? rig.position.z : sb.fallbackPos.z;
        const elevOffset = rig ? rig.position.y : 0;
        const wy = elevOffset + (sb.isTank ? 4.35 : 3.35) + Math.sin(sb.age * 4.5) * 0.08;
        tmpVec.set(wx, wy, wz);
        tmpVec.project(camera);

        if (tmpVec.z < -1 || tmpVec.z > 1) {
          sb.el.style.display = 'none';
          continue;
        }

        const rawSx = (tmpVec.x * 0.5 + 0.5) * viewW;
        const rawSy = (-tmpVec.y * 0.5 + 0.5) * viewH;
        const clampedX = Math.max(135, Math.min(viewW - 135, rawSx));
        const clampedY = Math.max(108, Math.min(viewH - 145, rawSy));

        // Elastic comic pop-in (0..0.2s) and gentle fade-out (last 0.45s)
        const popT = Math.min(1, sb.age / 0.2);
        const scale = popT < 0.7 ? 0.65 + (popT / 0.7) * 0.43 : 1.08 - ((popT - 0.7) / 0.3) * 0.08;
        const remaining = sb.maxAge - sb.age;
        const opacity = remaining < 0.45 ? Math.max(0, remaining / 0.45) : 1;

        sb.el.style.display = 'block';
        sb.el.style.opacity = String(opacity);
        sb.el.style.transform = `translate3d(${Math.round(clampedX)}px, ${Math.round(clampedY)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
      }

      afterDraw(tick);
    };

    tick();

    return () => {
      stop();
      if (!demoModeRef.current) {
        audioEngine.stopBattleSoundscape();
      }
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      if (isQaCamEnabled && typeof window !== 'undefined') {
        delete (window as unknown as Record<string, unknown>).__ARDENNA_CAM_QA__;
      }

      // Stage 5.13 Hardened Zero-Leak Disposal of All Three.js Resources
      for (const bm of beamEffects) {
        scene.remove(bm.group);
        disposeObject3D(bm.group);
      }
      beamEffects.length = 0;
      for (const mat of tracerMatCache.values()) {
        mat.dispose();
      }
      tracerMatCache.clear();
      tracerGeo.dispose();
      for (const m of woodDebrisMats) {
        m.dispose();
      }
      woodDebrisGeo.dispose();
      overlay.innerHTML = '';
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
      watercolorPipeline.dispose();
      atmosphereSystem.dispose();
      surfaceDetailsSystem.dispose();
      mapLandmarksSystem.dispose();
      worldPropsSystem.dispose();
      vegetationSystem.dispose();
      archResources.dispose();
      disposeObject3D(scene);
      scene.environment = null;
      scene.background = null;
      scene.clear();
      textures.dispose();
      env.dispose();
      renderer.renderLists?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [missionKey]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1D2430]">
      <div ref={mountRef} className="absolute inset-0" />
      <div ref={overlayRef} className="absolute inset-0 pointer-events-none overflow-hidden z-10" />
      {webglFailed && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#181C22] text-[#F3EBD8] p-6 text-center">
          <div className="max-w-md border border-[#B38234]/60 bg-[#231E19] p-6">
            <h2 className="font-display text-2xl font-bold text-[#DFB970]">
              {t(locale, 'sceneWebglFallbackTitle')}
            </h2>
            <p className="text-sm text-[#D6CBB4] mt-2">
              {t(locale, 'sceneWebglFallbackDesc')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
