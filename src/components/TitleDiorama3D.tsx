import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GAME_ASSETS } from '../game/data';
import { animateShowcaseUnit } from '../game/three/animController';
import {
  createCampFlagModel,
  createObstacleMesh,
  createScenicPerimeterTrees,
  createSoldierModel,
  createTankModel,
} from '../game/three/models';
import { createProceduralTexturePack } from '../game/three/textures';
import {
  createAfterDraw,
  createRoomEnv,
  createStudioRenderer,
  detectSoftwareGl,
  disposeObject3D,
} from '../game/three/webgl';

import { useI18n } from '../i18n/I18nContext';

/**
 * Live 3D WebGL alpine battlefield diorama for the Title Screen.
 * Hero tank «Эдельвейс-IV» and 7th Squad occupy the right two-thirds,
 * leaving the left negative-space third calm for the Ardenna crest lockup and Start CTA.
 */
export function TitleDiorama3D() {
  const { t } = useI18n();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = createStudioRenderer(mount, isSoftwareGl);
    } catch {
      setFallback(true);
      return;
    }

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xb8ccd9);
    scene.fog = new THREE.FogExp2(0xc4cfd6, 0.0115);

    const env = createRoomEnv(renderer);
    scene.environment = env.envMap;

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
      0.3,
      240,
    );

    // Golden-hour painterly alpine light rig
    const hemi = new THREE.HemisphereLight(0xd4e7f7, 0x5c4f3a, 0.72);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffdfb0, 1.85);
    sun.position.set(28, 32, 22);
    sun.castShadow = !isSoftwareGl;
    if (sun.castShadow) {
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 5;
      sun.shadow.camera.far = 110;
      sun.shadow.camera.left = -28;
      sun.shadow.camera.right = 28;
      sun.shadow.camera.top = 24;
      sun.shadow.camera.bottom = -24;
    }
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x7ca7d6, 0.65);
    rim.position.set(-24, 18, -20);
    scene.add(rim);

    const textures = createProceduralTexturePack('valley_bridge', renderer, isSoftwareGl);

    // Sculpted alpine ridge terrain
    const groundGeo = new THREE.PlaneGeometry(160, 160, 48, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // Flat overlook plateau around hero formation (x: -4..12, z: -6..8), valley drop behind
      const dHero = Math.hypot(x - 4, z - 1);
      let y = 0;
      if (dHero > 9) {
        const t = Math.min(1, (dHero - 9) / 26);
        const hills =
          Math.sin(x * 0.09 + z * 0.06) * 4.5 + Math.cos(x * 0.06 - z * 0.08) * 5.2;
        y = t * t * (z < -12 ? 7.5 + hills : Math.max(-2.5, hills * 0.65));
      }
      pos.setY(i, y);
    }
    groundGeo.computeVertexNormals();
    const ground = new THREE.Mesh(
      groundGeo,
      new THREE.MeshStandardMaterial({
        map: textures.terrainMap,
        bumpMap: textures.terrainBump,
        bumpScale: 0.12,
        roughness: 0.92,
      }),
    );
    ground.receiveShadow = true;
    scene.add(ground);

    // Stone parapet / bridge backdrop in valley mid-ground
    const viaduct = createObstacleMesh(
      {
        id: 'title_bridge',
        kind: 'bridge',
        x: 560,
        y: 190,
        w: 220,
        h: 72,
        blocksMovement: false,
        blocksSight: false,
        grantsCover: false,
      },
      1200,
      760,
      'valley_bridge',
      textures,
    );
    viaduct.position.set(14, 0.2, -16);
    viaduct.rotation.y = 0.25;
    scene.add(viaduct);

    const cottage = createObstacleMesh(
      {
        id: 'title_house',
        kind: 'building',
        x: 680,
        y: 220,
        w: 95,
        h: 75,
        blocksMovement: true,
        blocksSight: true,
        grantsCover: true,
      },
      1200,
      760,
      'valley_bridge',
      textures,
    );
    cottage.position.set(-14, 0.2, -20);
    cottage.rotation.y = 0.45;
    scene.add(cottage);

    const sandbag = createObstacleMesh(
      {
        id: 'title_sandbag',
        kind: 'sandbag',
        x: 600,
        y: 380,
        w: 84,
        h: 22,
        blocksMovement: false,
        blocksSight: false,
        grantsCover: true,
      },
      1200,
      760,
      'valley_bridge',
      textures,
    );
    sandbag.position.set(8.2, 0, 4.4);
    sandbag.rotation.y = -0.35;
    scene.add(sandbag);

    // Perimeter alpine trees
    const trees = createScenicPerimeterTrees(520, 400, 'valley_bridge');
    trees.position.set(0, -0.3, -4);
    scene.add(trees);

    // Hero Centerpiece: Tank «Эдельвейс-IV» + 3 Uniformed 7th Squad Soldiers in right-third focal zone
    const tank = createTankModel('title_tank', 'ardenna', false, textures);
    tank.position.set(4.8, 0, -0.8);
    tank.rotation.y = -0.58;
    const tankRig = tank.userData as {
      turretGroup?: THREE.Group;
      selectionRing?: THREE.Mesh;
    };
    if (tankRig.selectionRing) tankRig.selectionRing.visible = false;
    scene.add(tank);

    const viktor = createSoldierModel('t_viktor', 'commander', 'ardenna', 'viktor', textures);
    viktor.position.set(1.2, 0, 2.3);
    viktor.rotation.y = -0.45;
    (viktor.userData as { selectionRing?: THREE.Mesh }).selectionRing!.visible = false;
    scene.add(viktor);

    const alisa = createSoldierModel('t_alisa', 'scout', 'ardenna', 'alisa', textures);
    alisa.position.set(3.2, 0, 3.1);
    alisa.rotation.y = -0.32;
    (alisa.userData as { selectionRing?: THREE.Mesh }).selectionRing!.visible = false;
    scene.add(alisa);

    const roland = createSoldierModel('t_roland', 'lancer', 'ardenna', 'roland', textures);
    roland.position.set(8.1, 0, 2.4);
    roland.rotation.y = -0.8;
    (roland.userData as { selectionRing?: THREE.Mesh }).selectionRing!.visible = false;
    scene.add(roland);

    // Waving 7th Squad Ardenna Standard Banner
    const flag = createCampFlagModel('title_flag', 'ardenna', false, 20);
    flag.ringMesh.visible = false;
    flag.group.position.set(7.6, 0, -3.5);
    scene.add(flag.group);

    // Floating golden dust motes / watercolor petals
    const MOTE_COUNT = 55;
    const moteGeo = new THREE.OctahedronGeometry(0.08, 0);
    const moteMat = new THREE.MeshBasicMaterial({ color: 0xf7e3ab });
    const motes = new THREE.InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
    const moteSeeds = Array.from({ length: MOTE_COUNT }, (_, i) => ({
      x: (Math.sin(i * 17.3) * 0.5 + 0.15) * 26,
      y: 0.8 + ((i * 0.37) % 6.5),
      z: (Math.cos(i * 11.7) * 0.5) * 22,
      speed: 0.4 + (i % 5) * 0.12,
    }));
    scene.add(motes);
    const dummy = new THREE.Object3D();

    const onResize = () => {
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(mount);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const { afterDraw, stop } = createAfterDraw(renderer, isSoftwareGl);
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!reducedMotion) elapsed += dt;

      // Gentle cinematic camera dolly framing hero tank & squad on the right third
      const sway = Math.sin(elapsed * 0.28) * 1.4;
      const elev = Math.sin(elapsed * 0.19) * 0.35;
      camera.position.set(-4.2 + sway, 4.4 + elev, 13.6);
      camera.lookAt(2.2, 1.55, 0.2);

      // Subtle living motion: tank engine idle/turret sweep, soldier breathing/head scan/scarf breeze, banner breeze
      animateShowcaseUnit(tank, elapsed, 0.12, 'tank');
      animateShowcaseUnit(viktor, elapsed, 0.31, 'commander');
      animateShowcaseUnit(alisa, elapsed, 0.57, 'scout');
      animateShowcaseUnit(roland, elapsed, 0.84, 'lancer');
      flag.flagMesh.rotation.y = Math.sin(elapsed * 3.2) * 0.28;

      for (let i = 0; i < MOTE_COUNT; i++) {
        const m = moteSeeds[i];
        dummy.position.set(
          m.x + Math.sin(elapsed * m.speed + i) * 0.9,
          m.y + Math.cos(elapsed * 0.7 + i) * 0.35,
          m.z + Math.cos(elapsed * m.speed * 0.6 + i) * 0.7,
        );
        dummy.rotation.set(elapsed + i, elapsed * 0.8, 0);
        dummy.scale.setScalar(0.8 + Math.sin(elapsed * 2 + i) * 0.25);
        dummy.updateMatrix();
        motes.setMatrixAt(i, dummy.matrix);
      }
      motes.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
      afterDraw(tick);
    };

    tick();

    return () => {
      stop();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposeObject3D(scene);
      textures.dispose();
      env.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (fallback) {
    return (
      <img
        src={GAME_ASSETS.titleBg}
        alt={t('gameTitleCrestAria')}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />
    );
  }

  return <div ref={mountRef} className="absolute inset-0" />;
}
