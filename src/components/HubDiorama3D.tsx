import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MISSIONS } from '../game/data';
import type {
  BaseFacilityId,
  CampaignState,
  CharacterProfile,
  TankCustomization,
} from '../game/types';
import { animateShowcaseUnit } from '../game/three/animController';
import {
  createCampFlagModel,
  createSoldierModel,
  createTankModel,
} from '../game/three/models';
import { createProceduralTexturePack } from '../game/three/textures';
import { useI18n } from '../i18n/I18nContext';
import {
  createOnDemandRenderer,
  createRoomEnv,
  createStudioRenderer,
  detectSoftwareGl,
  disposeObject3D,
} from '../game/three/webgl';

interface WarTableMap3DProps {
  campaign: CampaignState;
  selectedMissionIdx: number;
  onSelectMission: (idx: number) => void;
}

/**
 * Interactive 3D Sculpted Relief War-Table Map of Continent Valdoria.
 * Renders strictly on-demand via requestRender() for zero idle CPU/GPU cost.
 */
export function WarTableMap3D({
  campaign,
  selectedMissionIdx,
  onSelectMission,
}: WarTableMap3DProps) {
  const { locale, t, tx } = useI18n();
  const txRef = useRef(tx);
  txRef.current = tx;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectMission);
  onSelectRef.current = onSelectMission;

  const pinStateRef = useRef({
    selectedMissionIdx,
    highestUnlocked: campaign.highestUnlockedMission,
    completed: campaign.completedMissions,
    bestRanks: campaign.bestRanks,
  });
  pinStateRef.current = {
    selectedMissionIdx,
    highestUnlocked: campaign.highestUnlockedMission,
    completed: campaign.completedMissions,
    bestRanks: campaign.bestRanks,
  };

  const refreshFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    refreshFnRef.current?.();
  }, [selectedMissionIdx, campaign.highestUnlockedMission, campaign.completedMissions, campaign.bestRanks, locale]);

  useEffect(() => {
    const mount = mountRef.current;
    const overlay = overlayRef.current;
    if (!mount || !overlay) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = createStudioRenderer(mount, isSoftwareGl);
    } catch {
      return;
    }

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x211b15);

    const env = createRoomEnv(renderer);
    scene.environment = env.envMap;

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
      0.5,
      180,
    );
    camera.position.set(0, 19.5, 16.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.6, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 12;
    controls.maxDistance = 32;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.update();

    // Warm tabletop study lamp lighting
    scene.add(new THREE.HemisphereLight(0xf0dfc0, 0x2f251b, 0.62));
    const lamp = new THREE.DirectionalLight(0xffe1b0, 1.35);
    lamp.position.set(12, 24, 10);
    lamp.castShadow = !isSoftwareGl;
    scene.add(lamp);

    // Mahogany War-Table Frame & Ocean Basin
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3a281c, roughness: 0.65, metalness: 0.1 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xcfa455, roughness: 0.32, metalness: 0.72 });
    const seaMat = new THREE.MeshStandardMaterial({ color: 0x4b6d7c, roughness: 0.42, metalness: 0.14 });

    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(26.2, 0.8, 16.2), woodMat);
    tableBase.position.y = -0.45;
    scene.add(tableBase);

    const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.14, 15.2), brassMat);
    brassTrim.position.y = -0.02;
    scene.add(brassTrim);

    const sea = new THREE.Mesh(new THREE.BoxGeometry(24.4, 0.12, 14.4), seaMat);
    sea.position.y = 0.03;
    sea.receiveShadow = true;
    scene.add(sea);

    // Helper: Convert 1000x560 mapCoords into tabletop XZ (-11.5..+11.5, -6.5..+6.5)
    const mapToTable = (mx: number, my: number) => ({
      x: ((mx - 500) / 500) * 11.4,
      z: ((my - 280) / 280) * 6.4,
    });

    const buildLandmass = (pts: [number, number][], depth: number, colorHex: number) => {
      const shape = new THREE.Shape();
      pts.forEach(([mx, my], idx) => {
        const p = mapToTable(mx, my);
        if (idx === 0) shape.moveTo(p.x, -p.z);
        else shape.lineTo(p.x, -p.z);
      });
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.08,
        bevelSegments: 2,
      });
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.84, metalness: 0.04 }),
      );
      mesh.position.y = 0.08;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    // Three Geopolitical Powers in Rich Sculpted 3D Relief
    scene.add(
      buildLandmass(
        [
          [20, 45],
          [295, 60],
          [340, 185],
          [315, 345],
          [270, 485],
          [20, 515],
        ],
        0.42,
        0x9c865b,
      ),
    );
    scene.add(
      buildLandmass(
        [
          [295, 60],
          [580, 85],
          [635, 235],
          [585, 415],
          [315, 430],
          [340, 185],
        ],
        0.58,
        0x3e6282,
      ),
    );
    scene.add(
      buildLandmass(
        [
          [580, 85],
          [980, 42],
          [980, 520],
          [585, 485],
          [635, 235],
        ],
        0.46,
        0x8c4742,
      ),
    );

    // Sculpted 3D Alpine Border Mountain Peaks
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x766c62, roughness: 0.9 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.72 });
    const peaks: [number, number, number][] = [
      [560, 125, 1.55],
      [598, 165, 1.85],
      [626, 215, 1.45],
      [602, 270, 1.25],
      [378, 148, 1.35],
      [420, 118, 1.5],
      [565, 390, 1.2],
    ];
    for (const [mx, my, h] of peaks) {
      const p = mapToTable(mx, my);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(h * 0.65, h, 6), rockMat);
      cone.position.set(p.x, 0.56 + h / 2, p.z);
      cone.castShadow = true;
      scene.add(cone);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.28, h * 0.42, 6), snowMat);
      cap.position.set(p.x, 0.56 + h * 0.8, p.z);
      scene.add(cap);
    }

    // 3D Trans-Ardenna Aetherite Railway Curve
    const railPts = [
      mapToTable(170, 310),
      mapToTable(365, 275),
      mapToTable(470, 248),
      mapToTable(575, 292),
      mapToTable(780, 210),
    ].map((p) => new THREE.Vector3(p.x, 0.72, p.z));
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const railMesh = new THREE.Mesh(
      new THREE.TubeGeometry(railCurve, 36, 0.08, 6, false),
      new THREE.MeshStandardMaterial({ color: 0x3b3025, metalness: 0.6, roughness: 0.4 }),
    );
    scene.add(railMesh);

    // 3D Clickable Mission Pin Beacons + Projected Chapter Labels
    const pinHitboxes: THREE.Mesh[] = [];
    const pinVisuals = new Map<
      number,
      { head: THREE.Mesh; halo: THREE.Mesh; labelEl: HTMLButtonElement; pos: THREE.Vector3 }
    >();

    for (const m of MISSIONS) {
      const p = mapToTable(m.mapCoords.x, m.mapCoords.y);
      const pinGroup = new THREE.Group();
      pinGroup.position.set(p.x, 0.66, p.z);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.25, 8), brassMat);
      stem.position.y = 0.62;
      pinGroup.add(stem);

      const head = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshStandardMaterial({ color: 0x9e2b2a, roughness: 0.35, metalness: 0.45 }),
      );
      head.position.y = 1.48;
      head.castShadow = true;
      pinGroup.add(head);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.6, 0.82, 24),
        new THREE.MeshBasicMaterial({
          color: 0xe6be6a,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        }),
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.08;
      pinGroup.add(halo);

      const hitbox = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 2.2, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitbox.position.y = 1.1;
      hitbox.userData = { missionIndex: m.index };
      pinGroup.add(hitbox);
      pinHitboxes.push(hitbox);

      scene.add(pinGroup);

      const labelEl = document.createElement('button');
      labelEl.type = 'button';
      labelEl.className =
        'pointer-events-auto absolute top-0 left-0 px-2 py-0.5 text-[11px] font-semibold border whitespace-nowrap shadow cursor-pointer transition-colors';
      labelEl.style.willChange = 'transform';
      labelEl.addEventListener('click', () => onSelectRef.current(m.index));
      overlay.appendChild(labelEl);

      pinVisuals.set(m.index, {
        head,
        halo,
        labelEl,
        pos: new THREE.Vector3(p.x, 2.55, p.z),
      });
    }

    // Static Nation Nameplate Overlays (placed clearly away from mission pins)
    const nationAnchors = [
      { label: 'Атлантическая Федерация', pos: mapToTable(160, 215), color: '#F5E7C6' },
      { label: 'Княжество Арденна', pos: mapToTable(430, 105), color: '#D4ECFF' },
      { label: 'Восточная Империя Кронос', pos: mapToTable(805, 365), color: '#FFD2CC' },
    ].map((n) => {
      const el = document.createElement('div');
      el.className = 'absolute top-0 left-0 font-display text-sm font-bold whitespace-nowrap';
      el.style.color = n.color;
      el.style.textShadow = '0 1px 5px rgba(12,9,6,0.98), 0 0 2px rgba(12,9,6,0.95)';
      el.textContent = txRef.current(n.label);
      overlay.appendChild(el);
      return { el, rawLabel: n.label, world: new THREE.Vector3(n.pos.x, 0.9, n.pos.z) };
    });

    const tmpVec = new THREE.Vector3();

    const syncAndRender = () => {
      const st = pinStateRef.current;
      const translate = txRef.current;
      for (const n of nationAnchors) {
        n.el.textContent = translate(n.rawLabel);
      }
      for (const m of MISSIONS) {
        const vis = pinVisuals.get(m.index);
        if (!vis) continue;
        const unlocked = m.index <= st.highestUnlocked;
        const done = st.completed.includes(m.index);
        const selected = st.selectedMissionIdx === m.index;
        const rank = st.bestRanks[m.index];

        const headMat = vis.head.material as THREE.MeshStandardMaterial;
        headMat.color.setHex(!unlocked ? 0x6b6459 : done ? 0x2e6ca8 : 0xb8302c);
        headMat.emissive.setHex(selected ? 0x8f6b24 : 0x000000);
        headMat.emissiveIntensity = selected ? 0.85 : 0;
        vis.halo.visible = selected;

        const chCode = translate(m.chapterCode);
        vis.labelEl.textContent = rank ? `${chCode} · ${rank}` : chCode;
        vis.labelEl.style.backgroundColor = selected ? '#1C3F60' : 'rgba(26, 21, 16, 0.9)';
        vis.labelEl.style.color = selected ? '#F8F1E1' : unlocked ? '#E8DEC8' : '#9E9382';
        vis.labelEl.style.borderColor = selected ? '#DFB970' : 'rgba(180, 140, 75, 0.55)';
      }

      renderer.render(scene, camera);

      const viewW = mount.clientWidth;
      const viewH = mount.clientHeight;
      for (const vis of pinVisuals.values()) {
        tmpVec.copy(vis.pos).project(camera);
        if (tmpVec.z < -1 || tmpVec.z > 1) {
          vis.labelEl.style.display = 'none';
          continue;
        }
        const sx = (tmpVec.x * 0.5 + 0.5) * viewW;
        const sy = (-tmpVec.y * 0.5 + 0.5) * viewH;
        vis.labelEl.style.display = 'block';
        vis.labelEl.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
      }

      for (const n of nationAnchors) {
        tmpVec.copy(n.world).project(camera);
        if (tmpVec.z < -1 || tmpVec.z > 1) {
          n.el.style.display = 'none';
          continue;
        }
        const sx = (tmpVec.x * 0.5 + 0.5) * viewW;
        const sy = (-tmpVec.y * 0.5 + 0.5) * viewH;
        n.el.style.display = 'block';
        n.el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -50%)`;
      }
    };

    const { requestRender, dispose } = createOnDemandRenderer(renderer, isSoftwareGl, syncAndRender);
    refreshFnRef.current = requestRender;

    controls.addEventListener('change', requestRender);

    // Raycast Click on 3D Mission Beacons
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pinHitboxes, false);
      if (hits.length > 0) {
        const idx = Number(hits[0].object.userData.missionIndex ?? 0);
        onSelectRef.current(idx);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onResize = () => {
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);

    requestRender();

    return () => {
      refreshFnRef.current = null;
      dispose();
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      overlay.innerHTML = '';
      disposeObject3D(scene);
      env.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#211B15] overflow-hidden">
      <div ref={mountRef} className="absolute inset-0" />
      <div ref={overlayRef} className="absolute inset-0 pointer-events-none overflow-hidden" />
      <div className="absolute bottom-2 right-2.5 pointer-events-none text-[10px] text-[#E8DEC8]/75 bg-[#19140F]/80 px-2 py-0.5 border border-[#8A7048]/35">
        {t('dioramaMapHint')}
      </div>
    </div>
  );
}

interface BaseCampDiorama3DProps {
  facilities: Record<BaseFacilityId, number>;
  tankCustomization?: TankCustomization;
}

/**
 * Interactive 3D 7th Squad Base Camp Diorama whose facilities visually evolve across Lv 1..3.
 */
export function BaseCampDiorama3D({ facilities, tankCustomization }: BaseCampDiorama3DProps) {
  const { t } = useI18n();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const facKey = `${facilities.armory}-${facilities.training}-${facilities.intel}-${facilities.refinery}-${tankCustomization?.skinId ?? ''}-${tankCustomization?.emblemId ?? ''}-${tankCustomization?.parts.front ?? ''}-${tankCustomization?.parts.skirts ?? ''}-${tankCustomization?.parts.turret ?? ''}`;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = createStudioRenderer(mount, isSoftwareGl);
    } catch {
      return;
    }

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xc5d5df);
    scene.fog = new THREE.FogExp2(0xc5d5df, 0.015);

    const env = createRoomEnv(renderer);
    scene.environment = env.envMap;

    const camera = new THREE.PerspectiveCamera(
      36,
      Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
      0.4,
      160,
    );
    camera.position.set(13.2, 10.6, 14.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.4, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.minDistance = 9;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI * 0.45;
    controls.update();

    scene.add(new THREE.HemisphereLight(0xd4e7f7, 0x5c4f3a, 0.75));
    const sun = new THREE.DirectionalLight(0xffe4b5, 1.65);
    sun.position.set(18, 26, 14);
    sun.castShadow = !isSoftwareGl;
    scene.add(sun);

    const textures = createProceduralTexturePack('valley_bridge', renderer, isSoftwareGl);

    // Base Camp Plinth Plateau
    const baseGround = new THREE.Mesh(
      new THREE.CylinderGeometry(14.5, 15.6, 1.2, 32),
      new THREE.MeshStandardMaterial({ map: textures.terrainMap, roughness: 0.92 }),
    );
    baseGround.position.y = -0.6;
    baseGround.receiveShadow = true;
    scene.add(baseGround);

    const motorPad = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.14, 7.5),
      new THREE.MeshStandardMaterial({ map: textures.stoneMap, roughness: 0.85 }),
    );
    motorPad.position.set(0, 0.04, 0.5);
    motorPad.receiveShadow = true;
    scene.add(motorPad);

    // Centerpiece: Tank «Эдельвейс-IV» + Ardenna Banner in Motor Pool
    const tank = createTankModel('base_tank', 'ardenna', false, textures, tankCustomization);
    tank.position.set(0.2, 0.12, 0.6);
    tank.rotation.y = -0.5;
    (tank.userData as { selectionRing?: THREE.Mesh }).selectionRing!.visible = false;
    scene.add(tank);

    const flag = createCampFlagModel('base_flag', 'ardenna', false, 20);
    flag.ringMesh.visible = false;
    flag.group.position.set(-2.8, 0.1, -1.8);
    scene.add(flag.group);

    const wallMat = new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      color: 0xd6cab2,
      roughness: 0.82,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      map: textures.roofTileMap,
      color: 0xbf6e5a,
      roughness: 0.72,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4d63, metalness: 0.6, roughness: 0.4 });
    const aetMat = new THREE.MeshStandardMaterial({
      color: 0x6de3ff,
      emissive: 0x29b6ff,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    // 1. Armory Workshop (North-West) — expands with hangar annex & foundry crane per level
    const armoryLvl = facilities.armory;
    const armory = new THREE.Group();
    armory.position.set(-6.2, 0, -4.4);
    const armHall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2 + armoryLvl * 0.45, 3.2), wallMat);
    armHall.position.y = (2.2 + armoryLvl * 0.45) / 2;
    armHall.castShadow = true;
    armory.add(armHall);
    const armRoof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.4, 3.6), roofMat);
    armRoof.position.y = 2.2 + armoryLvl * 0.45 + 0.2;
    armory.add(armRoof);
    if (armoryLvl >= 2) {
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 4.6, 8), steelMat);
      chimney.position.set(1.6, 2.3, -1.2);
      armory.add(chimney);
    }
    if (armoryLvl >= 3) {
      const crane = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 0.45), steelMat);
      crane.position.set(2.4, 3.6, 0.6);
      armory.add(crane);
    }
    scene.add(armory);

    // 2. Training Ground (South-West) — sandbags + shooting targets + watchtower per level
    const trainLvl = facilities.training;
    const training = new THREE.Group();
    training.position.set(-5.8, 0, 5.2);
    const yard = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 3.6), wallMat);
    yard.position.y = 0.06;
    training.add(yard);
    for (let i = 0; i < trainLvl + 1; i++) {
      const target = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.3, 0.9), roofMat);
      target.position.set(-1.6 + i * 1.1, 0.72, -1.1);
      training.add(target);
    }
    if (trainLvl >= 2) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.8 + trainLvl * 0.5, 1.5), wallMat);
      tower.position.set(1.8, (2.8 + trainLvl * 0.5) / 2, 1.0);
      training.add(tower);
    }
    scene.add(training);

    // 3. Intel HQ (North-East) — command house + tall radio mast & dish per level
    const intelLvl = facilities.intel;
    const intel = new THREE.Group();
    intel.position.set(6.4, 0, -4.4);
    const hqBody = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.4 + intelLvl * 0.4, 3.4), wallMat);
    hqBody.position.y = (2.4 + intelLvl * 0.4) / 2;
    hqBody.castShadow = true;
    intel.add(hqBody);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 2.2 + intelLvl * 1.3, 6), steelMat);
    mast.position.set(0.6, 2.4 + intelLvl * 0.4 + (2.2 + intelLvl * 1.3) / 2, 0);
    intel.add(mast);
    if (intelLvl >= 2) {
      const dish = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.35, 12), steelMat);
      dish.rotation.z = -Math.PI / 3;
      dish.position.set(0.85, 4.2 + intelLvl * 0.6, 0.3);
      intel.add(dish);
    }
    scene.add(intel);

    // 4. Aetherite Refinery (South-East) — glowing blue Aetherite condenser silos per level
    const refLvl = facilities.refinery;
    const refinery = new THREE.Group();
    refinery.position.set(6.2, 0, 5.0);
    for (let i = 0; i < refLvl; i++) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.8, 2.6 + i * 0.5, 12), steelMat);
      silo.position.set(-1.3 + i * 1.45, (2.6 + i * 0.5) / 2, 0);
      silo.castShadow = true;
      refinery.add(silo);

      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 10), aetMat);
      core.position.set(-1.3 + i * 1.45, 2.6 + i * 0.5 + 0.45, 0);
      refinery.add(core);
    }
    scene.add(refinery);

    const { requestRender, dispose } = createOnDemandRenderer(renderer, isSoftwareGl, () => {
      renderer.render(scene, camera);
    });
    controls.addEventListener('change', requestRender);

    const onResize = () => {
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);
    requestRender();

    return () => {
      dispose();
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      disposeObject3D(scene);
      textures.dispose();
      env.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [facKey]);

  return (
    <div className="relative w-full h-56 md:h-64 border border-[#8A7048]/45 bg-[#C5D5DF] overflow-hidden">
      <div ref={mountRef} className="absolute inset-0" />
      <div className="absolute bottom-2 left-2.5 pointer-events-none text-[11px] font-medium text-[#F3EBD8] bg-[#1B1713]/85 px-2.5 py-0.5 border border-[#B38234]/50">
        {t('dioramaBaseHint')}
      </div>
    </div>
  );
}

interface UnitInspector3DProps {
  character: CharacterProfile;
  tankCustomization?: TankCustomization;
}

/**
 * Interactive 3D Turntable Stage inside Squad Roster so players can inspect
 * every 7th Squad soldier or Tank «Эдельвейс-IV» in full 3D.
 */
export function UnitInspector3D({ character, tankCustomization }: UnitInspector3DProps) {
  const { t } = useI18n();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const customKey = character.isTank
    ? `${tankCustomization?.skinId ?? ''}-${tankCustomization?.emblemId ?? ''}-${tankCustomization?.parts.front ?? ''}-${tankCustomization?.parts.skirts ?? ''}-${tankCustomization?.parts.turret ?? ''}`
    : `${character.skinId ?? 'squad7_blue'}`;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = createStudioRenderer(mount, isSoftwareGl);
    } catch {
      return;
    }

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1e2c3d);

    const env = createRoomEnv(renderer);
    scene.environment = env.envMap;

    const camera = new THREE.PerspectiveCamera(
      36,
      Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
      0.2,
      80,
    );
    camera.position.set(character.isTank ? 5.8 : 3.2, character.isTank ? 3.1 : 2.1, character.isTank ? 5.6 : 3.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, character.isTank ? 1.0 : 1.05, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.enablePan = false;
    controls.minDistance = character.isTank ? 4.2 : 2.2;
    controls.maxDistance = character.isTank ? 11 : 6.5;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    scene.add(new THREE.HemisphereLight(0xcbe0f5, 0x3b3024, 0.72));
    const key = new THREE.DirectionalLight(0xffebc8, 1.55);
    key.position.set(6, 10, 8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x6eb8ff, 0.75);
    rim.position.set(-7, 5, -6);
    scene.add(rim);

    const textures = createProceduralTexturePack('valley_bridge', renderer, isSoftwareGl);

    // Brass-Rimmed Military Inspection Plinth
    const plinthRadius = character.isTank ? 2.9 : 1.35;
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(plinthRadius, plinthRadius + 0.2, 0.28, 28),
      new THREE.MeshStandardMaterial({ color: 0x2b251f, roughness: 0.6, metalness: 0.25 }),
    );
    plinth.position.y = -0.14;
    scene.add(plinth);

    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(plinthRadius, 0.055, 8, 36),
      new THREE.MeshStandardMaterial({ color: 0xd9b366, metalness: 0.78, roughness: 0.28 }),
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.01;
    scene.add(rimRing);

    const model = character.isTank
      ? createTankModel(character.id, 'ardenna', false, textures, tankCustomization)
      : createSoldierModel(
          character.id,
          character.unitClass,
          'ardenna',
          character.id,
          textures,
          character.skinId,
        );
    model.rotation.y = -0.55;
    (model.userData as { selectionRing?: THREE.Mesh }).selectionRing!.visible = false;
    scene.add(model);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let liveElapsed = 0;
    let liveRaf = 0;
    let lastTs = performance.now();

    const { requestRender, dispose } = createOnDemandRenderer(renderer, isSoftwareGl, () => {
      animateShowcaseUnit(model, liveElapsed, 0.37, character.isTank ? 'tank' : character.unitClass);
      renderer.render(scene, camera);
    });
    controls.addEventListener('change', requestRender);

    if (!isSoftwareGl && !reducedMotion) {
      const idleLoop = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        liveElapsed += dt;
        requestRender();
        liveRaf = window.requestAnimationFrame(idleLoop);
      };
      liveRaf = window.requestAnimationFrame(idleLoop);
    }

    const onResize = () => {
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);
    requestRender();

    return () => {
      if (liveRaf) window.cancelAnimationFrame(liveRaf);
      dispose();
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      disposeObject3D(scene);
      textures.dispose();
      env.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [character.id, character.isTank, character.unitClass, customKey]);

  return (
    <div className="relative w-44 sm:w-48 aspect-[3/4] shrink-0 border-2 border-[#7E6338] bg-[#1E2C3D] overflow-hidden shadow-md">
      <div ref={mountRef} className="absolute inset-0" />
      <span className="absolute bottom-1.5 inset-x-1.5 text-center pointer-events-none text-[10px] font-mono-tabular text-[#DFB970] bg-[#151D27]/85 py-0.5 border border-[#7E6338]/40">
        {t('dioramaUnitHint')}
      </span>
    </div>
  );
}
