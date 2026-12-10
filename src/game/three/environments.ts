import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import { BATTLE_SCALE } from './webgl';

export interface AnimatedWorldHandle {
  group: THREE.Group;
  update: (elapsed: number, dt: number) => void;
}

/**
 * Builds the colossal Naval Dreadnought Battleship 3D environment:
 * - Massive riveted steel warship hull with pointed bow & stern prows, crimson waterline belt,
 *   perimeter stanchion railings, flanking lifeboats, and boarding gangways.
 * - Giant triple-barrel main-battery bow & stern naval gun turrets outside the tactical arena.
 * - Towering Admiral's armored command bridge, signal mast, radar yardarms & smoking funnels.
 * - Animated 480m x 480m rolling deep-sea ocean plane with foaming wakes & 2 steaming escort cruisers.
 */
export function createNavalDreadnoughtEnvironment(
  mapWidth: number,
  mapHeight: number,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): AnimatedWorldHandle {
  const group = new THREE.Group();
  const arenaW = mapWidth * BATTLE_SCALE;
  const arenaH = mapHeight * BATTLE_SCALE;
  const deckW = arenaW + 10;
  const deckD = arenaH + 4.5;

  const hullSteelMat = new THREE.MeshStandardMaterial({
    map: textures.steelImperial,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    color: 0x5c6874,
    metalness: 0.62,
    roughness: 0.44,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    map: textures.steelImperial,
    normalMap: textures.steelNormal,
    color: 0x39424b,
    metalness: 0.68,
    roughness: 0.42,
  });
  const lowerHullRedMat = new THREE.MeshStandardMaterial({
    color: 0x6f2222,
    roughness: 0.62,
    metalness: 0.25,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4ad5a,
    metalness: 0.82,
    roughness: 0.28,
  });
  const deckTrimMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6b0,
    metalness: 0.55,
    roughness: 0.48,
  });
  const warmGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xffb347,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });
  const lifeboatMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.72 });

  // 1. Armored Battleship Hull Beneath the Playable Deck
  const mainHull = new THREE.Mesh(new THREE.BoxGeometry(deckW, 5.2, deckD), hullSteelMat);
  mainHull.position.set(0, -2.62, 0);
  mainHull.receiveShadow = true;
  group.add(mainHull);

  // Crimson anti-fouling lower waterline belt
  const lowerBelt = new THREE.Mesh(new THREE.BoxGeometry(deckW + 0.4, 2.2, deckD + 0.4), lowerHullRedMat);
  lowerBelt.position.set(0, -6.1, 0);
  group.add(lowerBelt);

  // Tapered armored bow (West -X) and stern (East +X) prows extending into the ocean
  for (const dir of [-1, 1]) {
    const prowLen = 28;
    const prowGeo = new THREE.ConeGeometry(deckD * 0.52, prowLen, 4);
    prowGeo.rotateY(Math.PI / 4);
    prowGeo.rotateZ(dir < 0 ? Math.PI / 2 : -Math.PI / 2);
    const prow = new THREE.Mesh(prowGeo, hullSteelMat);
    prow.scale.set(1, 0.22, 1.0);
    prow.position.set(dir * (deckW * 0.5 + prowLen * 0.42), -1.8, 0);
    group.add(prow);

    // Flat armored forecastle / quarterdeck extension
    const extDeck = new THREE.Mesh(new THREE.BoxGeometry(16, 0.4, deckD * 0.78), darkSteelMat);
    extDeck.position.set(dir * (deckW * 0.5 + 7.5), -0.18, 0);
    extDeck.receiveShadow = true;
    group.add(extDeck);

    // Giant Triple-Barrel Main-Battery Naval Turret on Bow & Stern!
    const turret = new THREE.Group();
    const barbette = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 2.4, 14), darkSteelMat);
    barbette.position.y = 1.2;
    const turretHouse = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.2, 7.6), hullSteelMat);
    turretHouse.position.y = 3.4;
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.6, 6.4), darkSteelMat);
    roofCap.position.y = 5.2;
    const rangefinder = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 9.2, 8), brassMat);
    rangefinder.rotation.x = Math.PI / 2;
    rangefinder.position.set(-dir * 1.6, 4.4, 0);
    turret.add(barbette, turretHouse, roofCap, rangefinder);

    for (const bz of [-2.0, 0, 2.0]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 16.5, 10), darkSteelMat);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(dir * 9.5, 3.6, bz);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 2.4, 8), brassMat);
      collar.rotation.z = Math.PI / 2;
      collar.position.set(dir * 4.4, 3.6, bz);
      turret.add(barrel, collar);
    }
    turret.position.set(dir * (deckW * 0.5 + 8.5), 0, 0);
    group.add(turret);
  }

  // 2. Towering Admiral's Superstructure & Twin Smoking Funnels (North & East edge framing)
  const bridgeGroup = new THREE.Group();
  const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(15, 9.5, 11), hullSteelMat);
  bridgeBase.position.y = 4.75;
  const bridgeMid = new THREE.Mesh(new THREE.BoxGeometry(10.5, 6.5, 8.2), darkSteelMat);
  bridgeMid.position.y = 12.2;
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.3, 6.4), warmGlassMat);
  bridgeGlass.position.y = 13.6;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 18, 8), darkSteelMat);
  mast.position.y = 22;
  const yardarm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 12), brassMat);
  yardarm.position.y = 25;
  const crowsNest = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.1, 1.4, 10), darkSteelMat);
  crowsNest.position.y = 21.5;
  bridgeGroup.add(bridgeBase, bridgeMid, bridgeGlass, mast, yardarm, crowsNest);

  // Twin armored smoking funnels
  for (const fx of [-4.2, 4.2]) {
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, 12, 12), darkSteelMat);
    funnel.position.set(fx, 11, -3.5);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(2.02, 2.05, 1.4, 12), lowerHullRedMat);
    band.position.set(fx, 15.2, -3.5);
    bridgeGroup.add(funnel, band);
  }
  bridgeGroup.position.set(deckW * 0.28, 0, -(deckD * 0.5 + 6.5));
  group.add(bridgeGroup);

  // 3. Perimeter Deck Safety Railings, Bollards & Flanking Lifeboats
  for (const sz of [-1, 1]) {
    const railZ = sz * (deckD * 0.5 - 0.35);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(deckW - 1, 0.12, 0.12), deckTrimMat);
    topBar.position.set(0, 1.25, railZ);
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(deckW - 1, 0.08, 0.08), deckTrimMat);
    midBar.position.set(0, 0.68, railZ);
    group.add(topBar, midBar);

    const postCount = 24;
    for (let i = 0; i <= postCount; i++) {
      const px = -deckW * 0.5 + 0.6 + (i / postCount) * (deckW - 1.2);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.3, 6), deckTrimMat);
      post.position.set(px, 0.65, railZ);
      group.add(post);

      if (i % 5 === 2) {
        // Heavy cast-iron mooring bollard pair
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.72, 8), darkSteelMat);
        bollard.position.set(px, 0.36, railZ - sz * 0.7);
        group.add(bollard);
      }
      if (i % 7 === 3) {
        // Suspended white lifeboat slung outside the hull
        const boat = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 3.6, 5, 8), lifeboatMat);
        boat.rotation.z = Math.PI / 2;
        boat.position.set(px, -0.4, railZ + sz * 1.45);
        group.add(boat);
      }
    }
  }

  // 4. Colossal Animated 3D Deep-Sea Ocean + Foam Wake Streaks
  const seaSegs = isSoftwareGl ? 20 : 52;
  const seaGeo = new THREE.PlaneGeometry(520, 520, seaSegs, seaSegs);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMat = new THREE.MeshStandardMaterial({
    map: textures.oceanMap,
    normalMap: isSoftwareGl ? null : textures.oceanNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    color: 0x1c537a,
    roughness: 0.24,
    metalness: 0.26,
  });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.y = -5.4;
  group.add(seaMesh);

  // White foaming bow & side wake bands around the battleship hull
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xdff2fc,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const wakeMeshes: THREE.Mesh[] = [];
  for (const sz of [-1, 1]) {
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(deckW + 56, 7.5), wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, -5.05, sz * (deckD * 0.5 + 4.4));
    group.add(wake);
    wakeMeshes.push(wake);
  }

  // 5. Two Distant Escort Warships Steaming Parallel in the Sea
  const escorts: { mesh: THREE.Group; baseZ: number; phase: number }[] = [];
  for (const [ex, ez, phase] of [
    [-38, -(deckD * 0.5 + 48), 0],
    [46, deckD * 0.5 + 54, 2.2],
  ] as [number, number, number][]) {
    const ship = new THREE.Group();
    const sHull = new THREE.Mesh(new THREE.BoxGeometry(36, 4.4, 8.2), darkSteelMat);
    sHull.position.y = 1.6;
    const sBridge = new THREE.Mesh(new THREE.BoxGeometry(9.5, 7.8, 5.4), hullSteelMat);
    sBridge.position.set(3, 6.2, 0);
    const sFunnel = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 6.5, 8), darkSteelMat);
    sFunnel.position.set(-4, 6.4, 0);
    const sTurret = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.0, 3.8), hullSteelMat);
    sTurret.position.set(-12, 4.4, 0);
    const sWake = new THREE.Mesh(new THREE.PlaneGeometry(52, 5.2), wakeMat);
    sWake.rotation.x = -Math.PI / 2;
    sWake.position.set(8, 0.25, 0);
    ship.add(sHull, sBridge, sFunnel, sTurret, sWake);
    ship.position.set(ex, -5.2, ez);
    group.add(ship);
    escorts.push({ mesh: ship, baseZ: ez, phase });
  }

  const seaPos = seaGeo.attributes.position as THREE.BufferAttribute;
  const baseSeaX = new Float32Array(seaPos.count);
  const baseSeaZ = new Float32Array(seaPos.count);
  for (let i = 0; i < seaPos.count; i++) {
    baseSeaX[i] = seaPos.getX(i);
    baseSeaZ[i] = seaPos.getZ(i);
  }

  return {
    group,
    update: (elapsed: number, dt: number) => {
      // Scroll ocean foam & wave normal map continuously
      textures.oceanMap.offset.x = (textures.oceanMap.offset.x + dt * 0.085) % 1;
      textures.oceanNormal.offset.x = (textures.oceanNormal.offset.x + dt * 0.095) % 1;
      textures.oceanNormal.offset.y = (textures.oceanNormal.offset.y + dt * 0.025) % 1;

      // Animate ocean swells smoothly
      for (let i = 0; i < seaPos.count; i++) {
        const x = baseSeaX[i];
        const z = baseSeaZ[i];
        const wave =
          Math.sin(x * 0.055 + elapsed * 1.45) * 0.62 +
          Math.cos(z * 0.072 - elapsed * 1.1) * 0.46;
        seaPos.setY(i, wave);
      }
      seaPos.needsUpdate = true;

      // Pulse wake shimmer & bob escort cruisers gently on the swells
      wakeMat.opacity = 0.36 + Math.sin(elapsed * 3.2) * 0.09;
      for (const esc of escorts) {
        esc.mesh.position.y = -5.1 + Math.sin(elapsed * 1.3 + esc.phase) * 0.45;
        esc.mesh.rotation.z = Math.sin(elapsed * 0.95 + esc.phase) * 0.022;
        esc.mesh.rotation.x = Math.cos(elapsed * 1.15 + esc.phase) * 0.032;
      }
    },
  };
}

/**
 * Builds the colossal Sky-Dreadnought Zeppelin Airship 3D environment:
 * - Armored riveted flight deck with aerodynamic bow/stern prow, brass railings, amber beacons,
 *   and glowing cyan Aetherite lift-thruster rings.
 * - Side outrigger engine sponsons with 4 huge animated spinning contra-rotating brass propellers.
 * - Two colossal ribbed Zeppelin gas envelopes flanking the North & South skyline margins with
 *   taut steel suspension rigging cables (framed cleanly outside the camera's view of the deck!).
 * - Rear stabilizer rudder & elevator fins.
 * - Multi-layered drifting volumetric cloud sea far below + 2 escort sky-frigates.
 */
export function createSkyAirshipEnvironment(
  mapWidth: number,
  mapHeight: number,
  textures: ProceduralTexturePack,
): AnimatedWorldHandle {
  const group = new THREE.Group();
  const arenaW = mapWidth * BATTLE_SCALE;
  const arenaH = mapHeight * BATTLE_SCALE;
  const deckW = arenaW + 12;
  const deckD = arenaH + 5;

  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.steelImperial,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0x45444a,
    metalness: 0.72,
    roughness: 0.38,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd6ab54,
    metalness: 0.84,
    roughness: 0.28,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0x7c1f22,
    roughness: 0.58,
    metalness: 0.22,
  });
  const envelopeMat = new THREE.MeshStandardMaterial({
    map: textures.sandbagMap,
    color: 0xd9cfb9,
    roughness: 0.78,
    metalness: 0.08,
  });
  const aetherMat = new THREE.MeshStandardMaterial({
    color: 0x62eaff,
    emissive: 0x1fc4ff,
    emissiveIntensity: 1.85,
    roughness: 0.16,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffdf8c,
    emissive: 0xffa62e,
    emissiveIntensity: 1.6,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x2a2d33,
    metalness: 0.75,
    roughness: 0.45,
  });

  // 1. Armored Skyship Under-Hull & Aerodynamic Keel
  const underHull = new THREE.Mesh(new THREE.BoxGeometry(deckW, 4.4, deckD), ironMat);
  underHull.position.set(0, -2.22, 0);
  group.add(underHull);

  const keelSpine = new THREE.Mesh(new THREE.BoxGeometry(deckW + 22, 2.2, 4.6), brassMat);
  keelSpine.position.set(0, -5.2, 0);
  group.add(keelSpine);

  // Tapered armored prow & stern + massive rear tail stabilizer fins
  for (const dir of [-1, 1]) {
    const coneGeo = new THREE.ConeGeometry(deckD * 0.48, 26, 4);
    coneGeo.rotateY(Math.PI / 4);
    coneGeo.rotateZ(dir < 0 ? Math.PI / 2 : -Math.PI / 2);
    const cone = new THREE.Mesh(coneGeo, ironMat);
    cone.scale.set(1, 0.24, 1);
    cone.position.set(dir * (deckW * 0.5 + 10), -1.8, 0);
    group.add(cone);

    // Brass trim bumper
    const tip = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8, 8), brassMat);
    tip.rotation.z = dir < 0 ? Math.PI / 2 : -Math.PI / 2;
    tip.position.set(dir * (deckW * 0.5 + 24), -1.8, 0);
    group.add(tip);
  }

  // Rear Stabilizer Tail Fins on East Stern (+X)
  const vFin = new THREE.Mesh(new THREE.BoxGeometry(16, 15, 1.1), crimsonMat);
  vFin.position.set(deckW * 0.5 + 16, 4.5, 0);
  const vTrim = new THREE.Mesh(new THREE.BoxGeometry(16.4, 1.2, 1.4), brassMat);
  vTrim.position.set(deckW * 0.5 + 16, 11.8, 0);
  const hFin = new THREE.Mesh(new THREE.BoxGeometry(14, 1.0, deckD * 0.85), crimsonMat);
  hFin.position.set(deckW * 0.5 + 15, -1.6, 0);
  group.add(vFin, vTrim, hFin);

  // 2. Perimeter Brass Safety Railings & Glowing Navigation Beacons
  for (const sz of [-1, 1]) {
    const rz = sz * (deckD * 0.5 - 0.35);
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(deckW - 1, 0.14, 0.14), brassMat);
    railTop.position.set(0, 1.25, rz);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(deckW - 1, 0.09, 0.09), ironMat);
    railMid.position.set(0, 0.65, rz);
    group.add(railTop, railMid);

    for (let i = 0; i <= 20; i++) {
      const px = -deckW * 0.5 + 0.8 + (i / 20) * (deckW - 1.6);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.3, 6), brassMat);
      post.position.set(px, 0.65, rz);
      group.add(post);
      if (i % 4 === 0) {
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), beaconMat);
        lamp.position.set(px, 1.52, rz);
        group.add(lamp);
      }
    }
  }

  // 3. Four Side Outrigger Engine Sponsons with Spinning Brass Propellers & Glowing Aetherite Lift Rings
  const propellers: { hub: THREE.Group; speed: number }[] = [];
  const aetherRings: THREE.Mesh[] = [];
  for (const sz of [-1, 1]) {
    for (const sx of [-deckW * 0.28, deckW * 0.26]) {
      const sponsonZ = sz * (deckD * 0.5 + 6.8);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.2, 8.8), ironMat);
      arm.position.set(sx, -1.2, sz * (deckD * 0.5 + 3.4));
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.2, 11.5, 12), ironMat);
      nacelle.rotation.z = Math.PI / 2;
      nacelle.position.set(sx, -0.6, sponsonZ);
      const brassBand = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 1.3, 12), brassMat);
      brassBand.rotation.z = Math.PI / 2;
      brassBand.position.set(sx, -0.6, sponsonZ);
      group.add(arm, nacelle, brassBand);

      // Glowing Aetherite lift ring mounted horizontally around each sponson
      const liftRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.34, 8, 22), aetherMat);
      liftRing.rotation.x = Math.PI / 2;
      liftRing.position.set(sx, -2.5, sponsonZ);
      group.add(liftRing);
      aetherRings.push(liftRing);

      // Spinning 4-blade brass propeller at front of engine nacelle
      const propHub = new THREE.Group();
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 10), brassMat);
      spinner.rotation.z = Math.PI / 2;
      propHub.add(spinner);
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.2, 0.92), brassMat);
        blade.rotation.x = (b * Math.PI) / 2;
        propHub.add(blade);
      }
      propHub.position.set(sx - 6.2, -0.6, sponsonZ);
      group.add(propHub);
      propellers.push({ hub: propHub, speed: sz * 9.5 });
    }
  }

  // 4. Two Colossal Ribbed Zeppelin Gas Envelopes Flanking North & South Margins (Majestic Horizon Framing!)
  for (const sz of [-1, 1]) {
    const envGroup = new THREE.Group();
    const envLen = deckW * 1.18;
    const envRad = 12.5;
    const gasBag = new THREE.Mesh(
      new THREE.CapsuleGeometry(envRad, envLen * 0.72, 10, 18),
      envelopeMat,
    );
    gasBag.rotation.z = Math.PI / 2;
    envGroup.add(gasBag);

    // Armored imperial crimson belly stripe & brass structural girder hoops
    for (let r = -5; r <= 5; r++) {
      const rx = r * (envLen * 0.082);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(envRad + 0.18, 0.38, 6, 20), brassMat);
      hoop.rotation.y = Math.PI / 2;
      hoop.position.x = rx;
      envGroup.add(hoop);
    }
    const band = new THREE.Mesh(new THREE.BoxGeometry(envLen * 0.74, 3.6, envRad * 2.02), crimsonMat);
    envGroup.add(band);

    // Nose cone & tail fins on gas envelope
    const noseCap = new THREE.Mesh(new THREE.SphereGeometry(envRad * 0.45, 10, 8), brassMat);
    noseCap.position.x = -envLen * 0.48;
    envGroup.add(noseCap);

    // Place well outside the north/south edges so overhead camera never clips into the balloons
    const envZ = sz * (deckD * 0.5 + 24);
    const envY = 17.5;
    envGroup.position.set(0, envY, envZ);
    group.add(envGroup);

    // Taut steel suspension rigging cables connecting gas envelope to flight deck edge
    for (let c = -4; c <= 4; c++) {
      const cx = c * (deckW * 0.105);
      const start = new THREE.Vector3(cx, 0.6, sz * (deckD * 0.5));
      const end = new THREE.Vector3(cx, envY - envRad * 0.55, envZ - sz * envRad * 0.4);
      const dirV = end.clone().sub(start);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, dirV.length(), 5), cableMat);
      cable.position.copy(start).addScaledVector(dirV, 0.5);
      cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV.normalize());
      group.add(cable);
    }
  }

  // 5. Animated Multi-Layer Volumetric Cloud Sea Below the Airship
  const cloudFloorMat = new THREE.MeshStandardMaterial({
    color: 0xe6eff7,
    roughness: 0.96,
    metalness: 0,
  });
  const cloudFloor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), cloudFloorMat);
  cloudFloor.rotation.x = -Math.PI / 2;
  cloudFloor.position.y = -34;
  group.add(cloudFloor);

  const puffMat = new THREE.MeshStandardMaterial({
    color: 0xf7fbff,
    emissive: 0xd2e4f5,
    emissiveIntensity: 0.18,
    roughness: 0.95,
    transparent: true,
    opacity: 0.88,
  });
  const cloudPuffs: { mesh: THREE.Group; speed: number; baseY: number; phase: number }[] = [];
  let cs = 4242;
  const crand = () => {
    cs = (Math.imul(1664525, cs) + 1013904223) >>> 0;
    return cs / 4294967296;
  };
  for (let i = 0; i < 34; i++) {
    const puff = new THREE.Group();
    const parts = 2 + (i % 3);
    for (let p = 0; p < parts; p++) {
      const rad = 8 + crand() * 14;
      const blob = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), puffMat);
      blob.scale.set(1.6, 0.42, 1.2);
      blob.position.set((p - 1) * 11, (crand() - 0.5) * 3, (crand() - 0.5) * 9);
      puff.add(blob);
    }
    const px = (crand() - 0.5) * 380;
    const py = -16 - crand() * 15;
    const pz = (crand() - 0.5) * 340;
    puff.position.set(px, py, pz);
    group.add(puff);
    cloudPuffs.push({ mesh: puff, speed: 4.5 + crand() * 5.5, baseY: py, phase: crand() * Math.PI * 2 });
  }

  // 6. Two Distant Escort Sky-Frigates Cruising Alongside Above the Clouds
  const escorts: { mesh: THREE.Group; baseY: number; phase: number }[] = [];
  for (const [fx, fy, fz, phase] of [
    [-42, 4, -(deckD * 0.5 + 72), 0.5],
    [54, -4, deckD * 0.5 + 78, 2.8],
  ] as [number, number, number, number][]) {
    const frig = new THREE.Group();
    const fBag = new THREE.Mesh(new THREE.CapsuleGeometry(6.2, 26, 6, 12), envelopeMat);
    fBag.rotation.z = Math.PI / 2;
    fBag.position.y = 7.5;
    const fStripe = new THREE.Mesh(new THREE.BoxGeometry(24, 1.8, 12.6), crimsonMat);
    fStripe.position.y = 7.5;
    const fGondola = new THREE.Mesh(new THREE.BoxGeometry(16, 3.2, 4.4), ironMat);
    fGondola.position.y = 0;
    const fFin = new THREE.Mesh(new THREE.BoxGeometry(7, 8, 0.7), crimsonMat);
    fFin.position.set(16, 7.5, 0);
    frig.add(fBag, fStripe, fGondola, fFin);
    frig.position.set(fx, fy, fz);
    group.add(frig);
    escorts.push({ mesh: frig, baseY: fy, phase });
  }

  return {
    group,
    update: (elapsed: number, dt: number) => {
      // Spin all 4 contra-rotating brass propellers
      for (const p of propellers) {
        p.hub.rotation.x += p.speed * dt;
      }
      // Pulse Aetherite lift rings
      aetherMat.emissiveIntensity = 1.55 + Math.sin(elapsed * 4.2) * 0.45;
      // Drift clouds seamlessly westward beneath the flying dreadnought
      for (const c of cloudPuffs) {
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > 210) c.mesh.position.x = -210;
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.6 + c.phase) * 0.55;
      }
      // Gently bob escort sky-frigates in the jetstream
      for (const e of escorts) {
        e.mesh.position.y = e.baseY + Math.sin(elapsed * 0.9 + e.phase) * 1.1;
        e.mesh.rotation.z = Math.sin(elapsed * 0.65 + e.phase) * 0.025;
      }
    },
  };
}
