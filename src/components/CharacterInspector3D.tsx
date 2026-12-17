import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BattleUnit, Faction, UnitClass } from '../game/types';
import {
  ALL_STAGE53_ANIM_STATES,
  createUnitAnimRuntime,
  updateSoldierAnimation,
  updateTankAnimation,
  type CharacterAnimState,
  type FacialExpressionId,
  type UnitAnimRuntime,
} from '../game/three/animController';
import { createSoldierModel, createTankModel, type UnitRigUserData } from '../game/three/models';
import { createProceduralTexturePack } from '../game/three/textures';

export type InspectCharId =
  | 'viktor'
  | 'alisa'
  | 'roland'
  | 'elena'
  | 'martha'
  | 'falken'
  | 'valkyria'
  | 'imperial_trooper'
  | 'edelweiss'
  | 'lineup';

export type InspectViewId = 'hero' | 'front' | 'side' | 'back' | 'face' | 'feet';
export type InspectTerrainId = 'flat' | 'ramp' | 'stairs' | 'bumpy';
export type InspectAnimId = CharacterAnimState;

interface CharCatalogEntry {
  id: Exclude<InspectCharId, 'lineup'>;
  label: string;
  unitClass: UnitClass;
  faction: Faction;
  characterId?: string;
  isValkyria?: boolean;
  isTank?: boolean;
}

const CHAR_CATALOG: CharCatalogEntry[] = [
  { id: 'viktor', label: 'Viktor', unitClass: 'commander', faction: 'ardenna', characterId: 'viktor' },
  { id: 'alisa', label: 'Alisa', unitClass: 'scout', faction: 'ardenna', characterId: 'alisa' },
  { id: 'roland', label: 'Roland', unitClass: 'lancer', faction: 'ardenna', characterId: 'roland' },
  { id: 'elena', label: 'Elena', unitClass: 'sniper', faction: 'ardenna', characterId: 'elena' },
  { id: 'martha', label: 'Martha', unitClass: 'engineer', faction: 'ardenna', characterId: 'martha' },
  { id: 'falken', label: 'Falken', unitClass: 'commander', faction: 'imperial', characterId: 'falken' },
  { id: 'valkyria', label: 'Valkyria', unitClass: 'lancer', faction: 'imperial', characterId: 'valkyria', isValkyria: true },
  { id: 'imperial_trooper', label: 'Imperial', unitClass: 'scout', faction: 'imperial' },
  { id: 'edelweiss', label: 'Edelweiss Tank', unitClass: 'tank', faction: 'ardenna', isTank: true },
];

const STUDIO_ANIM_LIST: InspectAnimId[] = [
  ...ALL_STAGE53_ANIM_STATES,
  'Aim',
  'Attack',
];

/**
 * Exact deterministic heightfield matching the visible 3D studio testbed geometry
 * so Foot IK sole placement & 10-wheel tank bogie suspension can be visually audited!
 */
export function sampleInspectTerrainY(terrain: InspectTerrainId, wx: number, wz: number): number {
  if (terrain === 'flat') return 0;
  if (terrain === 'ramp') {
    // Smooth 14-degree stone ramp climbing along +X from x=-2.4 to x=+2.4
    const clamped = Math.max(-2.4, Math.min(2.4, wx));
    return (clamped + 2.4) * 0.24;
  }
  if (terrain === 'stairs') {
    // 10 crisp stone steps (tread = 0.44m, riser = 0.14m) from x=-2.2 to x=+2.2
    const clamped = Math.max(-2.2, Math.min(2.2, wx));
    const stepIdx = Math.floor((clamped + 2.2) / 0.44);
    return Math.max(0, Math.min(10, stepIdx)) * 0.14;
  }
  // 'bumpy' — asymmetric cobblestone ruts + left/right wheel undulations for suspension & slope IK
  const h =
    Math.sin(wx * 2.1) * 0.15 +
    Math.cos(wx * 4.3 + wz * 1.4) * 0.08 +
    Math.sin(wz * 1.9) * 0.06;
  return Math.max(0, h + 0.18);
}

function buildTerrainTestbedMesh(terrain: InspectTerrainId): THREE.Group {
  const group = new THREE.Group();
  if (terrain === 'flat') return group;

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xbcae93,
    roughness: 0.86,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x8e7d62,
    roughness: 0.8,
    metalness: 0.08,
  });

  if (terrain === 'stairs') {
    for (let i = 0; i < 11; i++) {
      const x0 = -2.2 + i * 0.44;
      const topY = i * 0.14;
      const stepH = Math.max(0.06, topY + 0.08);
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(0.44, stepH, 4.4), i % 2 === 0 ? stoneMat : trimMat);
      stepMesh.position.set(x0 + 0.22, topY - stepH * 0.5, 0);
      stepMesh.receiveShadow = true;
      stepMesh.castShadow = true;
      group.add(stepMesh);
    }
    return group;
  }

  // Smooth displaced heightfield mesh for 'ramp' and 'bumpy'
  const segX = 64;
  const segZ = 24;
  const geo = new THREE.PlaneGeometry(7.2, 5.2, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, sampleInspectTerrainY(terrain, x, z));
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, stoneMat);
  mesh.receiveShadow = true;
  group.add(mesh);

  // Subtle brass distance markers along runway sides
  for (let mx = -2.0; mx <= 2.01; mx += 1.0) {
    const my = sampleInspectTerrainY(terrain, mx, 2.35);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.06), trimMat);
    post.position.set(mx, my + 0.12, 2.35);
    group.add(post);
  }
  return group;
}

function makeMockBattleUnit(
  entry: CharCatalogEntry,
  anim: InspectAnimId,
  facing = 0,
): BattleUnit {
  const isCrouch = anim === 'Crouch' || anim === 'CrouchWalk' || anim === 'TakeCover';
  const isProne = anim === 'Prone' || anim === 'Crawl';
  const isHurt = anim === 'Hurt';
  const isExhausted = anim === 'Exhausted';
  return {
    id: `inspect_${entry.id}`,
    characterId: entry.characterId,
    name: entry.label,
    unitClass: entry.unitClass,
    faction: entry.faction,
    x: 0,
    y: 0,
    facing,
    hp: isHurt ? 55 : isExhausted ? 22 : 100,
    maxHp: 100,
    ap: isExhausted ? 8 : 100,
    maxAp: 100,
    defense: 15,
    accuracy: 85,
    evasion: 10,
    vsInfantry: 30,
    vsArmor: 15,
    shots: 3,
    range: 300,
    secondaryLabel: 'Grenade',
    secondaryAmmo: 2,
    secondaryMaxAmmo: 2,
    isTank: Boolean(entry.isTank),
    isBoss: entry.id === 'falken' || Boolean(entry.isValkyria),
    isValkyriaBeam: Boolean(entry.isValkyria),
    alive: anim !== 'KnockedOut',
    koTimer: anim === 'KnockedOut' ? 0.5 : 0,
    inCover: anim === 'TakeCover',
    actedCountThisTurn: 0,
    hasFiredThisAction: false,
    attackBuff: 0,
    defenseBuff: 0,
    activePotentialName: null,
    hitFlashTimer: isHurt ? 0.45 : 0,
    recoilTimer: anim === 'Attack' ? 0.45 : 0,
    walkCycle: 0,
    elevation: 0,
    platformId: null,
    stance: isProne ? 'prone' : isCrouch ? 'crouching' : 'standing',
    inventory: { medkit: 1, ammo_pack: 1, mine: 0 },
    woundLevel: isExhausted ? 'critical' : 'none',
    bleeding: false,
    severedLimbs: [],
  };
}

function getCameraPreset(
  view: InspectViewId,
  isLineup: boolean,
  isTank: boolean,
  heightScale = 1.0,
  centerX = 0,
  centerY = 0,
  anim: InspectAnimId = 'Idle',
) {
  if (isTank) {
    switch (view) {
      case 'front':
        return { pos: [centerX + 5.6, centerY + 1.9, 0.2], target: [centerX, centerY + 0.95, 0] };
      case 'side':
        return { pos: [centerX + 0.2, centerY + 1.45, 5.8], target: [centerX, centerY + 0.85, 0] };
      case 'back':
        return { pos: [centerX - 5.6, centerY + 2.0, 0.4], target: [centerX, centerY + 0.95, 0] };
      case 'feet':
        return { pos: [centerX + 0.6, centerY + 0.65, 3.6], target: [centerX, centerY + 0.42, 0.65] };
      case 'face':
        return { pos: [centerX + 3.2, centerY + 2.05, 1.4], target: [centerX + 0.3, centerY + 1.35, 0] };
      case 'hero':
      default:
        return { pos: [centerX + 4.4, centerY + 2.15, 3.9], target: [centerX, centerY + 0.9, 0] };
    }
  }
  if (isLineup) {
    if (view === 'back') return { pos: [-6.4, 1.85, 0], target: [0, 1.12, 0] };
    if (view === 'side') return { pos: [0.4, 1.8, 6.6], target: [0, 1.12, 0] };
    if (view === 'face') return { pos: [3.6, 1.88, 0.2], target: [0, 1.72, 0] };
    if (view === 'feet') return { pos: [4.2, 0.65, 2.2], target: [0, 0.35, 0] };
    return { pos: [6.2, 1.78, 0.5], target: [0, 1.12, 0] };
  }
  const isProne = anim === 'Prone' || anim === 'Crawl';
  const isCrouch = anim === 'Crouch' || anim === 'CrouchWalk' || anim === 'TakeCover';
  const headY = centerY + (isProne ? 0.45 : isCrouch ? 1.45 : 1.94) * heightScale;
  const midY = centerY + (isProne ? 0.34 : isCrouch ? 0.82 : 1.12) * heightScale;
  switch (view) {
    case 'front':
      return { pos: [centerX + 3.85, midY + 0.14, 0.02], target: [centerX, midY, 0] };
    case 'side':
      return { pos: [centerX + 0.08, midY + 0.12, 3.95], target: [centerX, midY, 0] };
    case 'back':
      return { pos: [centerX - 3.85, midY + 0.16, 0.06], target: [centerX, midY, 0] };
    case 'face':
      return { pos: [centerX + 0.98, headY + 0.02, 0.24], target: [centerX + 0.02, headY - 0.02, 0] };
    case 'feet':
      return { pos: [centerX + 1.15, centerY + 0.56, 2.35], target: [centerX, centerY + 0.32, 0] };
    case 'hero':
    default:
      return {
        pos: [centerX + (isProne ? 2.65 : 3.25), midY + (isProne ? 0.85 : 0.22), isProne ? 2.15 : 1.98],
        target: [centerX + (isProne ? 0.22 : 0), midY, 0],
      };
  }
}

export interface InspectTelemetry {
  char: InspectCharId;
  state: CharacterAnimState;
  prevState: CharacterAnimState;
  blendAlpha: number;
  leftSoleErr: number;
  rightSoleErr: number;
  terrain: InspectTerrainId;
  bogieOffsets: number[];
  wheelAngle: number;
}

declare global {
  interface Window {
    __ardennaInspectReady?: boolean;
    __ardennaInspectTelemetry?: InspectTelemetry;
    __ardennaSetInspect?: (opts: {
      char?: InspectCharId;
      view?: InspectViewId;
      anim?: InspectAnimId;
      expr?: FacialExpressionId;
      terrain?: InspectTerrainId;
      hideUi?: boolean;
    }) => void;
  }
}

export function CharacterInspector3D() {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initChar = (params?.get('char') as InspectCharId) || 'viktor';
  const initView = (params?.get('view') as InspectViewId) || 'hero';
  const initAnim = (params?.get('anim') as InspectAnimId) || 'Idle';
  const initExpr = (params?.get('expr') as FacialExpressionId) || 'auto';
  const initTerrain = (params?.get('terrain') as InspectTerrainId) || 'flat';
  const initHideUi = params?.get('clean') === '1';

  const [activeChar, setActiveChar] = useState<InspectCharId>(initChar);
  const [activeView, setActiveView] = useState<InspectViewId>(initView);
  const [activeAnim, setActiveAnim] = useState<InspectAnimId>(initAnim);
  const [activeExpr, setActiveExpr] = useState<FacialExpressionId>(initExpr);
  const [activeTerrain, setActiveTerrain] = useState<InspectTerrainId>(initTerrain);
  const [hideUi, setHideUi] = useState<boolean>(initHideUi);
  const [dockOpen, setDockOpen] = useState<boolean>(true);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ activeChar, activeView, activeAnim, activeExpr, activeTerrain });
  stateRef.current = { activeChar, activeView, activeAnim, activeExpr, activeTerrain };

  const rebuildFnRef = useRef<(() => void) | null>(null);
  const rebuildTerrainFnRef = useRef<(() => void) | null>(null);
  const snapCamFnRef = useRef<((v: InspectViewId) => void) | null>(null);

  useEffect(() => {
    window.__ardennaSetInspect = (opts) => {
      if (opts.char) setActiveChar(opts.char);
      if (opts.view) setActiveView(opts.view);
      if (opts.anim) setActiveAnim(opts.anim);
      if (opts.expr) setActiveExpr(opts.expr);
      if (opts.terrain) setActiveTerrain(opts.terrain);
      if (opts.hideUi !== undefined) setHideUi(opts.hideUi);
    };
    return () => {
      delete window.__ardennaSetInspect;
      delete window.__ardennaInspectReady;
      delete window.__ardennaInspectTelemetry;
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const gl = renderer.getContext();
    const glRendererStr = String(gl?.getParameter(gl.RENDERER) ?? '');
    const isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa/i.test(glRendererStr);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 1280, container.clientHeight || 800);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeae2d1);
    scene.fog = new THREE.Fog(0xeae2d1, 14, 34);

    let envTex: THREE.Texture | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    if (!isSoftwareGl) {
      pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
    }

    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 1280) / (container.clientHeight || 800),
      0.08,
      70,
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.45;
    controls.maxDistance = 16;

    // 3-point sunlit watercolor studio lighting
    const hemi = new THREE.HemisphereLight(0xfff6e5, 0x6c7c92, isSoftwareGl ? 0.95 : 0.78);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffeed4, 1.85);
    keyLight.position.set(4.8, 7.2, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xaac8f0, 0.82);
    fillLight.position.set(-3.5, 3.2, -3.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffdfb2, 0.95);
    rimLight.position.set(-4.2, 4.0, 2.2);
    scene.add(rimLight);

    // Parchment studio floor & turntable plinth
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(50, 50),
      new THREE.MeshStandardMaterial({ color: 0xe3dac6, roughness: 0.92, metalness: 0.02 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.24, 0.08, 48),
      new THREE.MeshStandardMaterial({ color: 0xd5cab4, roughness: 0.78, metalness: 0.08 }),
    );
    plinth.position.y = -0.04;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const plinthRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.20, 0.022, 10, 48),
      new THREE.MeshStandardMaterial({ color: 0xc5a255, roughness: 0.32, metalness: 0.78 }),
    );
    plinthRim.rotation.x = Math.PI / 2;
    plinthRim.position.y = -0.002;
    scene.add(plinthRim);

    const textures = createProceduralTexturePack('valley_bridge', renderer, isSoftwareGl);
    const terrainGroup = new THREE.Group();
    scene.add(terrainGroup);
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    let actors: {
      entry: CharCatalogEntry;
      mesh: THREE.Group;
      rig: UnitRigUserData;
      rt: UnitAnimRuntime;
      baseZ: number;
      runwayX: number;
    }[] = [];

    const rebuildTerrain = () => {
      while (terrainGroup.children.length > 0) {
        terrainGroup.remove(terrainGroup.children[0]);
      }
      const t = stateRef.current.activeTerrain;
      const isLineup = stateRef.current.activeChar === 'lineup';
      const isTank = stateRef.current.activeChar === 'edelweiss';
      plinth.visible = t === 'flat' && !isLineup && !isTank;
      plinthRim.visible = plinth.visible;
      const built = buildTerrainTestbedMesh(t);
      terrainGroup.add(built);
    };
    rebuildTerrainFnRef.current = rebuildTerrain;

    let lastCamTrackX = 0;
    let lastCamTrackY = 0;

    const snapCamera = (view: InspectViewId) => {
      const isLineup = stateRef.current.activeChar === 'lineup';
      const isTank = stateRef.current.activeChar === 'edelweiss';
      const hScale = actors[0]?.rig.heightScale ?? 1.0;
      const cx = actors[0]?.mesh.position.x ?? 0;
      const cy = sampleInspectTerrainY(stateRef.current.activeTerrain, cx, 0);
      const preset = getCameraPreset(view, isLineup, isTank, hScale, cx, cy, stateRef.current.activeAnim);
      camera.position.set(preset.pos[0], preset.pos[1], preset.pos[2]);
      controls.target.set(preset.target[0], preset.target[1], preset.target[2]);
      lastCamTrackX = cx;
      lastCamTrackY = cy;
      controls.update();
    };
    snapCamFnRef.current = snapCamera;

    const rebuildActors = () => {
      while (stageGroup.children.length > 0) {
        stageGroup.remove(stageGroup.children[0]);
      }
      actors = [];

      const cur = stateRef.current.activeChar;
      const isLineup = cur === 'lineup';
      rebuildTerrain();

      const list: CharCatalogEntry[] = isLineup
        ? CHAR_CATALOG.slice(0, 5)
        : [CHAR_CATALOG.find((c) => c.id === cur) ?? CHAR_CATALOG[0]];

      const spacing = 1.05;
      list.forEach((entry, idx) => {
        const mesh = entry.isTank
          ? createTankModel(`inspect_${entry.id}`, entry.faction, false, textures)
          : createSoldierModel(
              `inspect_${entry.id}`,
              entry.unitClass,
              entry.faction,
              entry.characterId,
              textures,
              undefined,
              entry.isValkyria,
            );
        const rig = mesh.userData as UnitRigUserData;
        if (rig.selectionRing) rig.selectionRing.visible = false;
        const zOff = isLineup ? (idx - (list.length - 1) * 0.5) * spacing : 0;
        const startY = sampleInspectTerrainY(stateRef.current.activeTerrain, 0, zOff);
        mesh.position.set(0, startY, zOff);
        stageGroup.add(mesh);

        const rt = createUnitAnimRuntime(entry.id);
        actors.push({ entry, mesh, rig, rt, baseZ: zOff, runwayX: 0 });
      });

      snapCamera(stateRef.current.activeView);
    };

    rebuildFnRef.current = rebuildActors;
    rebuildActors();

    let simTime = 0;
    let lastTs = performance.now();

    const stepActors = (dt: number) => {
      const { activeAnim: anim, activeExpr: expr, activeTerrain: terrain, activeChar: curChar } = stateRef.current;
      const sampleSurfaceY = (wx: number, wz: number) => sampleInspectTerrainY(terrain, wx, wz);

      // Speed profile per state for live motion & Foot IK demonstration
      let vx = 0;
      let vz = 0;
      let facing = 0;
      if (anim === 'Walk') vx = 1.55;
      else if (anim === 'Run') vx = 3.2;
      else if (anim === 'Sprint') vx = 4.55;
      else if (anim === 'WalkBackward') vx = -1.25;
      else if (anim === 'StrafeLeft') vz = -1.45;
      else if (anim === 'StrafeRight') vz = 1.45;
      else if (anim === 'CrouchWalk') vx = 1.25;
      else if (anim === 'Crawl') vx = 0.85;
      else if (anim === 'StartMovement') vx = 0.75 + 0.55 * Math.sin(simTime * 3.5);
      else if (anim === 'TurnInPlace') facing = Math.sin(simTime * 1.8) * 1.15;

      const isMovingOnTestbed = terrain !== 'flat' && (Math.abs(vx) > 0.1 || curChar === 'edelweiss');

      for (const a of actors) {
        const mock = makeMockBattleUnit(a.entry, anim, facing);
        if (a.entry.isTank) {
          const tankDriveSpeed =
            anim === 'Walk'
              ? 1.4
              : anim === 'Run' || anim === 'Sprint'
                ? 2.8
                : anim === 'WalkBackward'
                  ? -1.35
                  : anim === 'TurnInPlace'
                    ? 0
                    : 0;
          if (Math.abs(tankDriveSpeed) > 0.01) {
            a.runwayX += tankDriveSpeed * dt;
            if (a.runwayX > 1.8) a.runwayX = -1.8;
            if (a.runwayX < -1.8) a.runwayX = 1.8;
          } else if (terrain === 'flat') {
            a.runwayX = 0;
          }
          const tx = terrain === 'flat' ? simTime * tankDriveSpeed : a.runwayX;
          const ty = sampleSurfaceY(terrain === 'flat' ? 0 : a.runwayX, a.baseZ);
          a.mesh.position.set(terrain === 'flat' ? 0 : a.runwayX, ty, a.baseZ);
          mock.recoilTimer = anim === 'Attack' ? Math.max(0, 0.5 - ((simTime * 0.8) % 1.4)) : 0;
          updateTankAnimation(a.mesh, a.rig, mock, a.rt, tx, a.baseZ, {
            dt,
            elapsed: simTime,
            isSelected: true,
            isTargetMode: anim === 'Aim',
            battleOutcome: 'ongoing',
            sampleSurfaceY: (wx, wz) => sampleSurfaceY(terrain === 'flat' ? 0 : wx, wz),
          });
          if (terrain === 'flat') {
            a.mesh.position.set(0, 0, a.baseZ);
          }
          window.__ardennaInspectTelemetry = {
            char: curChar,
            state: anim,
            prevState: anim,
            blendAlpha: 1,
            leftSoleErr: 0,
            rightSoleErr: 0,
            terrain,
            bogieOffsets: [...a.rt.leftBogieOffsets],
            wheelAngle: a.rt.leftWheelAngle,
          };
          continue;
        }

        a.rt.forcedExpression = expr;
        a.rt.forcedState = anim;

        // Move character smoothly along terrain runway when inspecting slopes/stairs/bumps!
        let sampleX = 0;
        let sampleZ = a.baseZ;
        if (isMovingOnTestbed && Math.abs(vx) > 0.05) {
          a.runwayX += vx * dt;
          if (a.runwayX > 1.65) {
            a.runwayX = -1.65;
            a.rt.initialized = false;
          } else if (a.runwayX < -1.65) {
            a.runwayX = 1.65;
            a.rt.initialized = false;
          }
          sampleX = a.runwayX;
        } else if (terrain !== 'flat') {
          a.runwayX = 0;
          sampleX = 0;
        } else {
          // Flat turntable: feed continuous virtual displacement so Foot IK + stride phase run cleanly
          sampleX = simTime * vx;
          sampleZ = a.baseZ + simTime * vz;
        }

        const groundY = sampleSurfaceY(terrain === 'flat' ? 0 : sampleX, a.baseZ);
        a.mesh.position.set(terrain === 'flat' ? 0 : sampleX, groundY, a.baseZ);

        updateSoldierAnimation(a.mesh, a.rig, mock, a.rt, sampleX, sampleZ, {
          dt,
          elapsed: simTime,
          isSelected: anim === 'Aim' || anim === 'AlertIdle',
          isTargetMode: anim === 'Aim',
          battleOutcome: anim === 'Victory' ? 'victory' : anim === 'Defeat' ? 'defeat' : 'ongoing',
          isSprinting: anim === 'Sprint',
          isInteracting: anim === 'Interaction',
          nearbyEnemyThreat: anim === 'AlertIdle',
          sampleSurfaceY: (wx, wz) => sampleSurfaceY(terrain === 'flat' ? 0 : wx, wz),
        });

        // Keep centered on turntable for flat mode, or ride exact runway position on sloped/stair testbeds
        a.mesh.position.set(terrain === 'flat' ? 0 : sampleX, groundY, a.baseZ);

        if (a === actors[0]) {
          window.__ardennaInspectTelemetry = {
            char: curChar,
            state: a.rt.state,
            prevState: a.rt.prevState,
            blendAlpha: a.rt.blendAlpha,
            leftSoleErr: a.rt.lastLeftSoleWorldY - a.rt.lastLeftGroundWorldY,
            rightSoleErr: a.rt.lastRightSoleWorldY - a.rt.lastRightGroundWorldY,
            terrain,
            bogieOffsets: [],
            wheelAngle: 0,
          };
        }
      }
      // Keep moving character / tank centered in camera view along sloped/stair/bumpy runways
      const lead = actors[0];
      if (lead && stateRef.current.activeChar !== 'lineup' && stateRef.current.activeTerrain !== 'flat') {
        const dxCam = lead.mesh.position.x - lastCamTrackX;
        const dyCam = lead.mesh.position.y - lastCamTrackY;
        if (Math.abs(dxCam) > 1e-4 || Math.abs(dyCam) > 1e-4) {
          camera.position.x += dxCam;
          camera.position.y += dyCam;
          controls.target.x += dxCam;
          controls.target.y += dyCam;
          lastCamTrackX = lead.mesh.position.x;
          lastCamTrackY = lead.mesh.position.y;
        }
      }
    };

    // Warm up 18 frames immediately so initial pose & springs settle cleanly on first capture
    for (let i = 0; i < 18; i++) {
      simTime += 1 / 60;
      stepActors(1 / 60);
    }
    snapCamera(stateRef.current.activeView);
    controls.update();
    renderer.render(scene, camera);
    window.__ardennaInspectReady = true;

    let rafId = 0;
    let timerId = 0;
    let disposed = false;

    const scheduleNext = () => {
      if (disposed) return;
      if (isSoftwareGl) {
        timerId = window.setTimeout(tick, 110);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      simTime += dt;
      stepActors(dt);
      controls.update();
      renderer.render(scene, camera);
      window.__ardennaInspectReady = true;
      scheduleNext();
    };
    scheduleNext();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      if (envTex) envTex.dispose();
      if (pmrem) pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    rebuildFnRef.current?.();
  }, [activeChar]);

  useEffect(() => {
    rebuildTerrainFnRef.current?.();
    snapCamFnRef.current?.(stateRef.current.activeView);
  }, [activeTerrain]);

  useEffect(() => {
    snapCamFnRef.current?.(activeView);
  }, [activeView, activeAnim]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#eae2d1] select-none font-serif text-[#2a221b]">
      <div ref={mountRef} className="h-full w-full" />

      {!hideUi && (
        <>
          <div className="pointer-events-none absolute top-4 left-4 border border-[#8c7a5b]/40 bg-[#f6efe0]/92 px-3.5 py-2 shadow-sm">
            <div className="text-[11px] tracking-[0.22em] text-[#7a6445] uppercase">
              Chronicles of Ardenna · Animation & Vehicle Atelier
            </div>
            <div className="text-base font-bold text-[#251d16]">
              {activeChar === 'lineup'
                ? 'Squad 7 Lineup'
                : CHAR_CATALOG.find((c) => c.id === activeChar)?.label ?? activeChar}
              <span className="ml-2 text-xs font-normal text-[#6a5943]">
                [{activeView} · {activeAnim} · {activeTerrain} · {activeExpr}]
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDockOpen((o) => !o)}
            className="absolute right-4 bottom-4 border border-[#8c7a5b]/50 bg-[#f6efe0] px-3 py-1.5 text-xs font-semibold tracking-wider text-[#3a2e22] uppercase shadow-sm hover:bg-[#ece1cb]"
          >
            {dockOpen ? 'Hide Studio' : 'Studio Controls'}
          </button>

          {dockOpen && (
            <div className="absolute right-4 bottom-14 left-4 mx-auto max-w-6xl border border-[#8c7a5b]/45 bg-[#f7f1e3]/95 p-3 shadow-md">
              <div className="flex flex-wrap items-center gap-1.5 pb-2">
                <span className="mr-1 text-[11px] font-bold tracking-wider text-[#6e5c45] uppercase">Subject:</span>
                {[
                  ...CHAR_CATALOG.map((c) => ({ id: c.id as InspectCharId, label: c.label })),
                  { id: 'lineup' as InspectCharId, label: 'Squad 7 Lineup' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveChar(c.id)}
                    className={`border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      activeChar === c.id
                        ? 'border-[#335a7e] bg-[#335a7e] text-[#faf5e8]'
                        : 'border-[#b9aa8e] bg-[#efe7d6] text-[#2f261d] hover:bg-[#e5d9c2]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-[#c9bba0] py-2">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-[11px] font-bold tracking-wider text-[#6e5c45] uppercase">View:</span>
                  {(['hero', 'front', 'side', 'back', 'face', 'feet'] as InspectViewId[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setActiveView(v)}
                      className={`border px-2 py-0.5 text-xs capitalize ${
                        activeView === v
                          ? 'border-[#8f3232] bg-[#8f3232] text-[#faf5e8]'
                          : 'border-[#b9aa8e] bg-[#efe7d6] text-[#2f261d]'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-[11px] font-bold tracking-wider text-[#6e5c45] uppercase">Terrain:</span>
                  {(['flat', 'ramp', 'stairs', 'bumpy'] as InspectTerrainId[]).map((tr) => (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => setActiveTerrain(tr)}
                      className={`border px-2 py-0.5 text-xs capitalize ${
                        activeTerrain === tr
                          ? 'border-[#4a6b42] bg-[#4a6b42] text-[#faf5e8]'
                          : 'border-[#b9aa8e] bg-[#efe7d6] text-[#2f261d]'
                      }`}
                    >
                      {tr}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-[11px] font-bold tracking-wider text-[#6e5c45] uppercase">Face:</span>
                  {(['auto', 'neutral', 'determined', 'shout', 'wince', 'injured', 'happy', 'blink'] as FacialExpressionId[]).map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setActiveExpr(ex)}
                      className={`border px-2 py-0.5 text-xs capitalize ${
                        activeExpr === ex
                          ? 'border-[#7a5d2e] bg-[#7a5d2e] text-[#faf5e8]'
                          : 'border-[#b9aa8e] bg-[#efe7d6] text-[#2f261d]'
                      }`}
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 border-t border-[#c9bba0] pt-2">
                <span className="mr-1 text-[11px] font-bold tracking-wider text-[#6e5c45] uppercase">FSM State:</span>
                {STUDIO_ANIM_LIST.map((an) => (
                  <button
                    key={an}
                    type="button"
                    onClick={() => setActiveAnim(an)}
                    className={`border px-2 py-0.5 text-[11px] ${
                      activeAnim === an
                        ? 'border-[#335a7e] bg-[#335a7e] text-[#faf5e8]'
                        : 'border-[#b9aa8e] bg-[#efe7d6] text-[#2f261d]'
                    }`}
                  >
                    {an}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
