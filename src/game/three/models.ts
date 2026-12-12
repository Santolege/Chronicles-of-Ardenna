import * as THREE from 'three';
import { getCharacterSkinById, getTankSkinById } from '../data';
import type {
  CharacterSkinId,
  DismemberedLimb,
  Faction,
  MapObstacle,
  MissionConfig,
  NationId,
  SecretKind,
  TankCustomization,
  TankEmblemId,
  UnitClass,
} from '../types';
import { CHASM_DEPTH_METERS, INTERIOR_FLOOR_METERS, TERRAIN_LEVEL_METERS } from '../elevation';
import { WORLD_SCALE } from '../worldScale';
import {
  createModularBuildingMesh,
  type ArchitectureSharedResources,
} from './architecture';
import type { ProceduralTexturePack } from './textures';
import { BATTLE_SCALE, groundHeightAt } from './webgl';

export interface UnitRigUserData {
  unitId: string;
  isTank: boolean;
  chassisGroup?: THREE.Group;
  turretGroup?: THREE.Group;
  radiatorMesh?: THREE.Mesh;
  wheels?: THREE.Object3D[];
  leftWheels?: THREE.Object3D[];
  rightWheels?: THREE.Object3D[];
  leftTrackTex?: THREE.CanvasTexture;
  rightTrackTex?: THREE.CanvasTexture;
  damageSmokeGroup?: THREE.Group;
  bodyGroup?: THREE.Group;
  headGroup?: THREE.Group;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  leftKnee?: THREE.Object3D;
  rightKnee?: THREE.Object3D;
  leftAnkle?: THREE.Object3D;
  rightAnkle?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftElbow?: THREE.Object3D;
  rightElbow?: THREE.Object3D;
  weaponGroup?: THREE.Group;
  upperBody?: THREE.Object3D;
  scarfTail?: THREE.Object3D;
  woundMeshes?: THREE.Mesh[];
  stumpMeshes?: Partial<Record<DismemberedLimb, THREE.Mesh>>;
  selectionRing: THREE.Mesh;
  hitMaterials: THREE.MeshStandardMaterial[];
  baseEmissiveHex: number[];
}

function createTankTrackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1f1d1b';
  ctx.fillRect(0, 0, 128, 64);
  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = '#332f2b';
    ctx.fillRect(x + 2, 2, 10, 60);
    ctx.fillStyle = '#141210';
    ctx.fillRect(x + 12, 0, 4, 64);
    ctx.fillStyle = '#47423c';
    ctx.fillRect(x + 4, 8, 6, 16);
    ctx.fillRect(x + 4, 40, 6, 16);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  tex.userData.ownedByMaterial = true;
  tex.needsUpdate = true;
  return tex;
}

export function createEmblemTexture(emblemId: TankEmblemId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const drawShield = (fill: string, stroke: string) => {
    ctx.beginPath();
    ctx.moveTo(46, 30);
    ctx.lineTo(210, 30);
    ctx.lineTo(210, 134);
    ctx.quadraticCurveTo(210, 206, 128, 232);
    ctx.quadraticCurveTo(46, 206, 46, 134);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  };

  if (emblemId === 'edelweiss_crest') {
    drawShield('#1E446E', '#E3BA62');
    // 8-petal white Edelweiss alpine star flower
    ctx.save();
    ctx.translate(128, 126);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.ellipse(0, -40, 14, 34, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FAF4E6';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fillStyle = '#E8B84B';
    ctx.fill();
    ctx.restore();
  } else if (emblemId === 'ardenna_lion') {
    drawShield('#8A2226', '#E8BD56');
    // Heraldic golden crown & bold lion crest silhouette
    ctx.fillStyle = '#F2C963';
    ctx.beginPath();
    ctx.moveTo(86, 86);
    ctx.lineTo(100, 56);
    ctx.lineTo(116, 78);
    ctx.lineTo(128, 50);
    ctx.lineTo(140, 78);
    ctx.lineTo(156, 56);
    ctx.lineTo(170, 86);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(128, 138, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8A2226';
    ctx.beginPath();
    ctx.arc(114, 130, 7, 0, Math.PI * 2);
    ctx.arc(142, 130, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(114, 152, 28, 8);
  } else if (emblemId === 'squad7_wings') {
    ctx.beginPath();
    ctx.arc(128, 128, 102, 0, Math.PI * 2);
    ctx.fillStyle = '#1B3552';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#8FD6FF';
    ctx.stroke();
    // Spread silver wings
    ctx.fillStyle = '#DCEFFF';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(128, 134);
      ctx.lineTo(128 + s * 84, 86);
      ctx.lineTo(128 + s * 74, 114);
      ctx.lineTo(128 + s * 56, 136);
      ctx.lineTo(128 + s * 32, 152);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#F0C45E';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VII', 128, 136);
  } else if (emblemId === 'iron_hammer') {
    drawShield('#3D2520', '#ED9842');
    // Gear ring + heavy forge hammer
    ctx.strokeStyle = '#F2AA4C';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(128, 132, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#F7D299';
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(-0.65);
    ctx.fillRect(-10, -54, 20, 118);
    ctx.fillRect(-38, -64, 76, 30);
    ctx.restore();
  } else {
    // valkyria_lance
    drawShield('#152036', '#6AF0FF');
    ctx.strokeStyle = '#7AF3FF';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(128, 42);
    ctx.lineTo(128, 212);
    ctx.stroke();
    ctx.fillStyle = '#B8FAFF';
    ctx.beginPath();
    ctx.moveTo(128, 36);
    ctx.lineTo(156, 108);
    ctx.lineTo(128, 138);
    ctx.lineTo(100, 108);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F2C963';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(80, 146);
    ctx.lineTo(176, 146);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeContactShadowDisc(radiusX: number, radiusZ: number, tex: THREE.CanvasTexture): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  mesh.renderOrder = 1;
  return mesh;
}

function makeSelectionRing(radius: number, faction: Faction): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.87, radius, 32),
    new THREE.MeshBasicMaterial({
      color: faction === 'ardenna' ? 0x69b8f5 : 0xf06e63,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.05;
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Highly detailed composite 24+ part 3D Armored Vehicle
 * («Эдельвейс-IV», Imperial Armored Car, or Boss Dreadnought «Железная Корона»).
 * Features separate chassisGroup (for realistic acceleration pitch & turn roll),
 * spinning bogie road wheels, beveled hull/glacis/sponsons, deck stowage,
 * exhaust mufflers, glowing Aetherite rear radiator with power conduits,
 * and multi-part rotating cast turret with cupola MG & muzzle brake.
 * Front faces +X; pivot grounded at bottom-center (y = 0).
 */
export function createTankModel(
  unitId: string,
  faction: Faction,
  isBoss: boolean,
  textures: ProceduralTexturePack,
  customization?: TankCustomization,
): THREE.Group {
  const root = new THREE.Group();
  const s = isBoss ? 1.38 : 1.06;

  const skinSpec =
    faction === 'ardenna' && customization ? getTankSkinById(customization.skinId) : null;

  const hullMat = new THREE.MeshStandardMaterial({
    map:
      faction === 'ardenna'
        ? skinSpec && skinSpec.id !== 'ardenna_cobalt'
          ? null
          : textures.steelArdenna
        : textures.steelImperial,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color:
      faction === 'ardenna'
        ? skinSpec && skinSpec.id !== 'ardenna_cobalt'
          ? skinSpec.hullHex
          : 0xdbeafa
        : 0xe4beb8,
    roughness: 0.42,
    metalness: 0.5,
  });
  const darkHullMat = new THREE.MeshStandardMaterial({
    color:
      faction === 'ardenna'
        ? skinSpec
          ? skinSpec.darkHex
          : 0x1a3554
        : 0x36191c,
    roughness: 0.55,
    metalness: 0.5,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color:
      faction === 'ardenna'
        ? skinSpec
          ? skinSpec.trimHex
          : 0xdcb66a
        : 0xb8623e,
    roughness: 0.34,
    metalness: 0.72,
  });
  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x22201e,
    roughness: 0.88,
    metalness: 0.22,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x4b4741,
    roughness: 0.55,
    metalness: 0.58,
  });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: faction === 'ardenna' ? 0x2b3746 : 0x362426,
    roughness: 0.34,
    metalness: 0.78,
  });
  const canvasMat = new THREE.MeshStandardMaterial({
    color: 0x8f8062,
    roughness: 0.92,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6b4b2e,
    roughness: 0.86,
  });
  const radiatorMat = new THREE.MeshStandardMaterial({
    color: skinSpec ? skinSpec.radiatorHex : 0x76e8ff,
    emissive: skinSpec ? skinSpec.radiatorHex : 0x29b8ff,
    emissiveIntensity: 1.5,
    roughness: 0.18,
    metalness: 0.25,
  });

  // Contact shadow & tactical selection ring stay flat on ground
  root.add(makeContactShadowDisc(2.7 * s, 1.95 * s, textures.contactShadow));
  const selectionRing = makeSelectionRing(2.55 * s, faction);
  root.add(selectionRing);

  // Articulated Road Wheels + Differential Track Assemblies (stay planted while chassis pitches/rolls)
  const wheels: THREE.Object3D[] = [];
  const leftWheels: THREE.Object3D[] = [];
  const rightWheels: THREE.Object3D[] = [];
  const leftTrackTex = createTankTrackTexture();
  const rightTrackTex = createTankTrackTexture();
  const leftTrackMat = new THREE.MeshStandardMaterial({
    map: leftTrackTex,
    color: 0xd0ccc6,
    roughness: 0.88,
    metalness: 0.24,
  });
  const rightTrackMat = new THREE.MeshStandardMaterial({
    map: rightTrackTex,
    color: 0xd0ccc6,
    roughness: 0.88,
    metalness: 0.24,
  });
  const wheelGeo = new THREE.CylinderGeometry(0.26 * s, 0.26 * s, 0.62 * s, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.BoxGeometry(0.14 * s, 0.14 * s, 0.66 * s);

  for (const side of [-1, 1]) {
    const sideWheels = side < 0 ? leftWheels : rightWheels;
    const sideTrackMat = side < 0 ? leftTrackMat : rightTrackMat;
    // Lower track belt + angled front/rear track climbs
    const trackMid = new THREE.Mesh(new THREE.BoxGeometry(3.55 * s, 0.64 * s, 0.56 * s), sideTrackMat);
    trackMid.position.set(0, 0.34 * s, side * 1.1 * s);
    trackMid.castShadow = true;
    trackMid.receiveShadow = true;
    root.add(trackMid);

    // Front drive sprocket & rear idler drums
    for (const endX of [-1.72, 1.72]) {
      const sprocket = new THREE.Group();
      sprocket.position.set(endX * s, 0.48 * s, side * 1.1 * s);
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32 * s, 0.32 * s, 0.6 * s, 12),
        wheelMat,
      );
      drum.rotation.x = Math.PI / 2;
      const spoke = new THREE.Mesh(hubGeo, trimMat);
      sprocket.add(drum, spoke);
      root.add(sprocket);
      wheels.push(sprocket);
      sideWheels.push(sprocket);
    }

    // 5 lower bogie road wheels with visible rotating hubs
    for (let i = 0; i < 5; i++) {
      const wGroup = new THREE.Group();
      wGroup.position.set((-1.28 + i * 0.64) * s, 0.28 * s, side * 1.1 * s);
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      const bolt = new THREE.Mesh(hubGeo, trimMat);
      wGroup.add(wheel, bolt);
      root.add(wGroup);
      wheels.push(wGroup);
      sideWheels.push(wGroup);
    }
  }

  // Suspended Armored Chassis Group (pitches on accel/brake, rolls gently on steering!)
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  // Armored Fender Skirts + Side Toolboxes + Mudguards
  for (const side of [-1, 1]) {
    const fender = new THREE.Mesh(new THREE.BoxGeometry(4.02 * s, 0.14 * s, 0.68 * s), hullMat);
    fender.position.set(0, 0.78 * s, side * 1.1 * s);
    fender.castShadow = true;
    chassisGroup.add(fender);

    // Armored side skirt apron
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(3.45 * s, 0.32 * s, 0.08 * s), darkHullMat);
    skirt.position.set(0, 0.62 * s, side * 1.44 * s);
    chassisGroup.add(skirt);

    // Side tool chest & stowage
    const toolbox = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 0.24 * s, 0.32 * s), darkHullMat);
    toolbox.position.set(-0.35 * s, 0.96 * s, side * 1.16 * s);
    chassisGroup.add(toolbox);

    // Angled front mudflap
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.1 * s, 0.64 * s), trimMat);
    flap.position.set(2.08 * s, 0.7 * s, side * 1.1 * s);
    flap.rotation.z = -0.52;
    chassisGroup.add(flap);
  }

  // Lower & Upper Beveled Hull
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(3.4 * s, 0.56 * s, 1.72 * s), darkHullMat);
  lowerHull.position.set(0, 0.68 * s, 0);
  lowerHull.castShadow = true;
  chassisGroup.add(lowerHull);

  const upperHull = new THREE.Mesh(new THREE.BoxGeometry(3.52 * s, 0.54 * s, 1.82 * s), hullMat);
  upperHull.position.set(-0.04 * s, 1.06 * s, 0);
  upperHull.castShadow = true;
  upperHull.receiveShadow = true;
  chassisGroup.add(upperHull);

  // Sloped Front Glacis Plate (+X) + Driver Visor Slit + Bow MG + Spare Track Links
  const glacis = new THREE.Mesh(new THREE.BoxGeometry(1.12 * s, 0.52 * s, 1.74 * s), hullMat);
  glacis.position.set(1.8 * s, 0.86 * s, 0);
  glacis.rotation.z = -0.48;
  glacis.castShadow = true;
  chassisGroup.add(glacis);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.14 * s, 0.52 * s), darkHullMat);
  visor.position.set(1.66 * s, 1.18 * s, 0.38 * s);
  chassisGroup.add(visor);

  // Detailed Spare Track Links strapped across front glacis + Front Tow Shackles & Side Braided Tow Cable
  for (let tl = -2; tl <= 2; tl++) {
    const spareLink = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.08 * s, 0.22 * s), trackMat);
    spareLink.position.set(2.05 * s, 0.72 * s, tl * 0.28 * s);
    spareLink.rotation.z = -0.48;
    chassisGroup.add(spareLink);
  }
  for (const side of [-1, 1]) {
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.09 * s, 0.028 * s, 6, 10), trimMat);
    shackle.position.set(2.14 * s, 0.62 * s, side * 0.76 * s);
    const towCable = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 2.35 * s, 6), wheelMat);
    towCable.rotation.z = Math.PI / 2;
    towCable.position.set(0.25 * s, 0.92 * s, side * 1.38 * s);
    chassisGroup.add(shackle, towCable);
  }

  // Bow Hull Machine Gun Ball Mount
  const bowBall = new THREE.Mesh(new THREE.SphereGeometry(0.14 * s, 8, 8), trimMat);
  bowBall.position.set(1.94 * s, 0.98 * s, -0.44 * s);
  const bowBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.035 * s, 0.52 * s, 6), barrelMat);
  bowBarrel.rotation.z = -Math.PI / 2;
  bowBarrel.position.set(2.18 * s, 0.98 * s, -0.44 * s);
  chassisGroup.add(bowBall, bowBarrel);

  // Twin Brass Headlights with Warm Glow Lenses
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xfff5c8,
    emissive: 0xffd268,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });
  for (const side of [-0.62, 0.62]) {
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11 * s, 0.13 * s, 0.18 * s, 10),
      trimMat,
    );
    housing.rotation.z = Math.PI / 2;
    housing.position.set(1.88 * s, 1.04 * s, side * s);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.085 * s, 0.085 * s, 0.05 * s, 10), lensMat);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(1.97 * s, 1.04 * s, side * s);
    chassisGroup.add(housing, lens);
  }

  // Rear Engine Deck Louvers, Twin Exhaust Mufflers w/ Heat Guards & Field Stowage (Bedroll + Crate + Jerrycan)
  const deckGrille = new THREE.Mesh(new THREE.BoxGeometry(0.9 * s, 0.08 * s, 1.24 * s), darkHullMat);
  deckGrille.position.set(-1.18 * s, 1.35 * s, 0);
  chassisGroup.add(deckGrille);

  for (const side of [-0.72, 0.72]) {
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * s, 0.11 * s, 0.92 * s, 8), barrelMat);
    muffler.rotation.z = Math.PI / 2;
    muffler.position.set(-1.26 * s, 1.24 * s, side * s);
    const heatGuard = new THREE.Mesh(new THREE.BoxGeometry(0.86 * s, 0.05 * s, 0.24 * s), trimMat);
    heatGuard.position.set(-1.26 * s, 1.37 * s, side * s);
    chassisGroup.add(muffler, heatGuard);
  }

  // Rolled Canvas Bedroll, Wooden Supply Crate & Fuel Jerrycan strapped to deck
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * s, 0.15 * s, 0.85 * s, 10), canvasMat);
  bedroll.rotation.x = Math.PI / 2;
  bedroll.position.set(-1.02 * s, 1.44 * s, 0.56 * s);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.54 * s, 0.32 * s, 0.42 * s), woodMat);
  crate.position.set(-1.05 * s, 1.48 * s, -0.58 * s);
  const jerrycan = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.34 * s, 0.14 * s), darkHullMat);
  jerrycan.position.set(-1.42 * s, 1.46 * s, -0.56 * s);
  chassisGroup.add(bedroll, crate, jerrycan);

  // Multi-Fin Glowing Blue Aetherite Radiator Weakpoint on Rear (-X) + Conduits
  const radiator = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34 * s, 0.34 * s, 1.08 * s, 14),
    radiatorMat,
  );
  radiator.rotation.x = Math.PI / 2;
  radiator.position.set(-1.86 * s, 1.04 * s, 0);
  chassisGroup.add(radiator);

  // Glowing power conduits linking radiator into engine bay
  for (const side of [-0.36, 0.36]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.06 * s, 0.48 * s, 8), radiatorMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-1.66 * s, 1.24 * s, side * s);
    chassisGroup.add(pipe);
  }

  // Protective Brass Cage around Radiator
  for (const offset of [-0.42, -0.14, 0.14, 0.42]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.62 * s, 0.065 * s), trimMat);
    bar.position.set(-2.14 * s, 1.04 * s, offset * s);
    chassisGroup.add(bar);
  }
  const cageFrame = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.08 * s, 1.14 * s), trimMat);
  cageFrame.position.set(-2.02 * s, 1.34 * s, 0);
  chassisGroup.add(cageFrame);

  // Boss Dreadnought Exclusive Heavy Hardware (Ram Plow + Side Sponson Casemates!)
  if (isBoss) {
    const plow = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.72 * s, 2.55 * s), barrelMat);
    plow.position.set(2.38 * s, 0.56 * s, 0);
    plow.rotation.z = -0.34;
    chassisGroup.add(plow);
    for (let i = -2; i <= 2; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.12 * s, 0.48 * s, 5), trimMat);
      tooth.rotation.z = -Math.PI / 2;
      tooth.position.set(2.65 * s, 0.34 * s, i * 0.5 * s);
      chassisGroup.add(tooth);
    }
    // Side Armored Sponson Cannons
    for (const side of [-1, 1]) {
      const sponson = new THREE.Mesh(new THREE.BoxGeometry(1.15 * s, 0.52 * s, 0.56 * s), hullMat);
      sponson.position.set(0.35 * s, 1.08 * s, side * 1.32 * s);
      const sideGun = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.08 * s, 1.25 * s, 8), barrelMat);
      sideGun.rotation.z = -Math.PI / 2;
      sideGun.position.set(1.2 * s, 1.08 * s, side * 1.32 * s);
      chassisGroup.add(sponson, sideGun);
    }
  }

  // Detailed Rotating Cast-Steel Turret Group
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0.14 * s, 1.34 * s, 0);

  const turretCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.02 * s, 1.08 * s, 0.12 * s, 16),
    trimMat,
  );
  turretCollar.position.y = 0.06 * s;
  turretGroup.add(turretCollar);

  const turretBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76 * s, 0.98 * s, 0.68 * s, 10),
    hullMat,
  );
  turretBody.position.y = 0.42 * s;
  turretBody.castShadow = true;
  turretGroup.add(turretBody);

  // Rear Turret Bustle Stowage Rack
  const bustle = new THREE.Mesh(new THREE.BoxGeometry(0.68 * s, 0.46 * s, 1.06 * s), darkHullMat);
  bustle.position.set(-0.92 * s, 0.44 * s, 0);
  bustle.castShadow = true;
  turretGroup.add(bustle);

  // Commander Cupola Hatch + Vision Ring + Pintle Coaxial MG
  const cupola = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34 * s, 0.38 * s, 0.24 * s, 12),
    hullMat,
  );
  cupola.position.set(-0.22 * s, 0.84 * s, -0.24 * s);
  const hatchRim = new THREE.Mesh(new THREE.TorusGeometry(0.32 * s, 0.045 * s, 6, 14), trimMat);
  hatchRim.rotation.x = Math.PI / 2;
  hatchRim.position.set(-0.22 * s, 0.96 * s, -0.24 * s);
  const pintleMg = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.035 * s, 0.72 * s, 6), barrelMat);
  pintleMg.rotation.z = -Math.PI / 2;
  pintleMg.position.set(0.16 * s, 1.06 * s, -0.44 * s);
  turretGroup.add(cupola, hatchRim, pintleMg);

  // Gunner Periscope Optic
  const optic = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.22 * s, 0.22 * s), trimMat);
  optic.position.set(0.25 * s, 0.84 * s, 0.3 * s);
  turretGroup.add(optic);

  // Stepped Gun Mantlet + Rifled Cannon Barrel(s) + Bore Evacuator + Muzzle Brake
  const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.52 * s, 0.48 * s, 0.82 * s), trimMat);
  mantlet.position.set(0.8 * s, 0.42 * s, 0);
  turretGroup.add(mantlet);

  const barrelOffsets = isBoss ? [-0.24 * s, 0.24 * s] : [0];
  for (const bz of barrelOffsets) {
    const baseSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15 * s, 0.17 * s, 0.65 * s, 10),
      darkHullMat,
    );
    baseSleeve.rotation.z = -Math.PI / 2;
    baseSleeve.position.set(1.18 * s, 0.42 * s, bz);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092 * s, 0.135 * s, 2.45 * s, 12),
      barrelMat,
    );
    barrel.rotation.z = -Math.PI / 2;
    barrel.position.set(2.08 * s, 0.42 * s, bz);
    barrel.castShadow = true;

    const boreEvac = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145 * s, 0.145 * s, 0.38 * s, 10),
      trimMat,
    );
    boreEvac.rotation.z = -Math.PI / 2;
    boreEvac.position.set(1.95 * s, 0.42 * s, bz);

    const muzzleBrake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165 * s, 0.14 * s, 0.34 * s, 10),
      trimMat,
    );
    muzzleBrake.rotation.z = -Math.PI / 2;
    muzzleBrake.position.set(3.32 * s, 0.42 * s, bz);

    turretGroup.add(baseSleeve, barrel, boreEvac, muzzleBrake);
  }

  // Radio Whip Antenna with Tiny Pennant
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * s, 0.026 * s, 1.65 * s, 6), barrelMat);
  antenna.position.set(-0.68 * s, 1.44 * s, 0.44 * s);
  const tinyFlag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.45 * s, 0.22 * s),
    new THREE.MeshBasicMaterial({
      color: faction === 'ardenna' ? 0x3b86d6 : 0xc93834,
      side: THREE.DoubleSide,
    }),
  );
  tinyFlag.position.set(-0.9 * s, 2.05 * s, 0.44 * s);
  turretGroup.add(antenna, tinyFlag);

  chassisGroup.add(turretGroup);

  // Player Tank 3D Customization Parts & Heraldic Emblems!
  if (faction === 'ardenna' && customization) {
    const frontPart = customization.parts.front;
    const skirtsPart = customization.parts.skirts;
    const turretPart = customization.parts.turret;

    // 1. FRONT PART ATTACHMENTS
    if (frontPart === 'front_dozer') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.78 * s, 2.55 * s), barrelMat);
      blade.position.set(2.42 * s, 0.5 * s, 0);
      blade.rotation.z = -0.32;
      blade.castShadow = true;
      chassisGroup.add(blade);
      const bladeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.16 * s, 2.6 * s), trimMat);
      bladeEdge.position.set(2.58 * s, 0.22 * s, 0);
      chassisGroup.add(bladeEdge);
      for (const side of [-0.72, 0.72]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75 * s, 0.14 * s, 0.14 * s), trimMat);
        arm.position.set(2.04 * s, 0.52 * s, side * s);
        chassisGroup.add(arm);
      }
      for (let t = -2; t <= 2; t++) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.09 * s, 0.32 * s, 5), trimMat);
        tooth.rotation.z = -Math.PI / 2;
        tooth.position.set(2.68 * s, 0.22 * s, t * 0.52 * s);
        chassisGroup.add(tooth);
      }
    } else if (frontPart === 'front_reactive') {
      for (let i = -2; i <= 2; i++) {
        const block = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.34 * s, 0.31 * s), darkHullMat);
        block.position.set(2.08 * s, 0.88 * s, i * 0.34 * s);
        block.rotation.z = -0.48;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.26 * s, 0.24 * s), trimMat);
        cap.position.set(2.2 * s, 0.92 * s, i * 0.34 * s);
        cap.rotation.z = -0.48;
        chassisGroup.add(block, cap);
      }
    }

    // 2. SIDE SKIRTS ATTACHMENTS
    if (skirtsPart === 'skirts_armor') {
      for (const side of [-1, 1]) {
        for (let seg = 0; seg < 4; seg++) {
          const plate = new THREE.Mesh(new THREE.BoxGeometry(0.88 * s, 0.58 * s, 0.12 * s), hullMat);
          plate.position.set((-1.38 + seg * 0.92) * s, 0.54 * s, side * 1.52 * s);
          plate.castShadow = true;
          const trimStrip = new THREE.Mesh(new THREE.BoxGeometry(0.82 * s, 0.08 * s, 0.15 * s), trimMat);
          trimStrip.position.set((-1.38 + seg * 0.92) * s, 0.74 * s, side * 1.52 * s);
          chassisGroup.add(plate, trimStrip);
        }
      }
    } else if (skirtsPart === 'skirts_aether') {
      for (const side of [-1, 1]) {
        const tankPod = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.2 * s, 1.55 * s, 12), radiatorMat);
        tankPod.rotation.z = Math.PI / 2;
        tankPod.position.set(-0.62 * s, 1.06 * s, side * 1.48 * s);
        chassisGroup.add(tankPod);
        for (const bx of [-1.15, -0.62, -0.08]) {
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.22 * s, 0.035 * s, 6, 12), trimMat);
          band.rotation.y = Math.PI / 2;
          band.position.set(bx * s, 1.06 * s, side * 1.48 * s);
          chassisGroup.add(band);
        }
      }
    }

    // 3. TURRET ATTACHMENTS
    if (turretPart === 'turret_optics') {
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * s, 0.13 * s, 0.42 * s, 10), trimMat);
        ear.rotation.x = Math.PI / 2;
        ear.position.set(0.1 * s, 0.66 * s, side * 0.98 * s);
        const lens = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08 * s, 0.08 * s, 0.06 * s, 10),
          radiatorMat,
        );
        lens.rotation.z = Math.PI / 2;
        lens.position.set(0.18 * s, 0.66 * s, side * 1.12 * s);
        turretGroup.add(ear, lens);
      }
      const searchlight = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.14 * s, 0.24 * s, 12), trimMat);
      searchlight.rotation.z = Math.PI / 2;
      searchlight.position.set(0.55 * s, 0.88 * s, 0.35 * s);
      const slLens = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * s, 0.13 * s, 0.05 * s, 12), lensMat);
      slLens.rotation.z = Math.PI / 2;
      slLens.position.set(0.68 * s, 0.88 * s, 0.35 * s);
      turretGroup.add(searchlight, slLens);
    } else if (turretPart === 'turret_mantlet') {
      const heavyShield = new THREE.Mesh(new THREE.BoxGeometry(0.45 * s, 0.64 * s, 1.24 * s), hullMat);
      heavyShield.position.set(0.95 * s, 0.44 * s, 0);
      heavyShield.rotation.z = -0.18;
      const superBrake = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.34 * s, 0.44 * s), trimMat);
      superBrake.position.set(3.45 * s, 0.42 * s, 0);
      const ammoRack = new THREE.Mesh(new THREE.BoxGeometry(0.44 * s, 0.42 * s, 1.28 * s), trimMat);
      ammoRack.position.set(-1.26 * s, 0.56 * s, 0);
      turretGroup.add(heavyShield, superBrake, ammoRack);
    }

    // 4. TANK EMBLEM HERALDRY DECALS (Both Turret Sides + Front Glacis!)
    const emblemTex = createEmblemTexture(customization.emblemId);
    const emblemMat = new THREE.MeshBasicMaterial({
      map: emblemTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const sideDecalGeo = new THREE.PlaneGeometry(0.64 * s, 0.64 * s);
    for (const side of [-1, 1]) {
      const decal = new THREE.Mesh(sideDecalGeo, emblemMat);
      decal.position.set(-0.08 * s, 0.44 * s, side * 0.91 * s);
      decal.rotation.y = side === 1 ? 0 : Math.PI;
      turretGroup.add(decal);
    }
    const frontDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.58 * s, 0.58 * s), emblemMat);
    frontDecal.position.set(1.98 * s, 1.1 * s, 0);
    frontDecal.rotation.y = Math.PI / 2;
    frontDecal.rotation.x = -0.48;
    chassisGroup.add(frontDecal);
  }

  // Progressive Engine Damage Smoke Group (hidden until HP < 55%)
  const damageSmokeGroup = new THREE.Group();
  damageSmokeGroup.position.set(-1.35 * s, 1.28 * s, 0);
  damageSmokeGroup.visible = false;
  const smokeGeo = new THREE.DodecahedronGeometry(0.34 * s, 0);
  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(
      smokeGeo,
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x262422 : 0x3b3733,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    damageSmokeGroup.add(puff);
  }
  chassisGroup.add(damageSmokeGroup);

  const rigData: UnitRigUserData = {
    unitId,
    isTank: true,
    chassisGroup,
    turretGroup,
    radiatorMesh: radiator,
    wheels,
    leftWheels,
    rightWheels,
    leftTrackTex,
    rightTrackTex,
    damageSmokeGroup,
    selectionRing,
    hitMaterials: [hullMat, trimMat],
    baseEmissiveHex: [0x000000, 0x000000],
  };
  root.userData = rigData;
  return root;
}

/**
 * Highly detailed composite 18+ part mature-anime 3D Soldier.
 * Features painted anime face plate, character-specific layered hair/headgear,
 * double-breasted 1936 greatcoat with brass buttons & epaulettes, cross-bandolier,
 * belt pouches, canteen, articulated arms/legs, flowing scarf/cape, and multi-part class weapons.
 * Front faces +X; pivot grounded at bottom-center (y = 0).
 */
export function createSoldierModel(
  unitId: string,
  unitClass: UnitClass,
  faction: Faction,
  characterId: string | undefined,
  textures: ProceduralTexturePack,
  skinId?: CharacterSkinId,
  isValkyriaBeam?: boolean,
): THREE.Group {
  const root = new THREE.Group();
  const isValkyria = Boolean(isValkyriaBeam);

  const customSkin =
    faction === 'ardenna' && skinId && skinId !== 'squad7_blue'
      ? getCharacterSkinById(skinId)
      : null;

  const coatHex = customSkin
    ? customSkin.coatHex
    : isValkyria
      ? 0x261a3b
      : faction === 'ardenna'
        ? unitClass === 'commander'
          ? 0x1b3c63
          : unitClass === 'sniper'
            ? 0x294657
            : unitClass === 'lancer'
              ? 0x20344d
              : unitClass === 'engineer'
                ? 0x35536b
                : 0x274d78
        : unitClass === 'lancer'
          ? 0x421d22
          : unitClass === 'sniper'
            ? 0x2d2a33
            : 0x362428;

  const accentHex = customSkin
    ? customSkin.accentHex
    : isValkyria
      ? 0x62e6ff
      : faction === 'ardenna'
        ? characterId === 'alisa'
          ? 0xc2352e
          : characterId === 'elena'
            ? 0x8eaac4
            : 0xdcb66a
        : 0xc93b36;

  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.7, metalness: 0.08 });
  const trimCoatMat = new THREE.MeshStandardMaterial({
    color: customSkin ? customSkin.lapelHex : 0xe8dfd0,
    roughness: 0.72,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: customSkin ? customSkin.leatherHex : 0x3a281a,
    roughness: 0.62,
    metalness: 0.14,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: customSkin ? customSkin.trimHex : 0xdcb66a,
    roughness: 0.34,
    metalness: 0.75,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.56, metalness: 0.18 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf3d6bc, roughness: 0.62, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faction === 'ardenna' ? textures.faceArdenna : textures.faceImperial,
    roughness: 0.58,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x343942, roughness: 0.32, metalness: 0.78 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.78 });

  root.add(makeContactShadowDisc(1.12, 1.12, textures.contactShadow));
  const selectionRing = makeSelectionRing(1.24, faction);
  root.add(selectionRing);

  // Articulated Left & Right Legs with Hip (0.78), Knee (-0.36), Ankle (-0.31) & Laced Combat Boots (sole -0.11)
  const makeLeg = (zOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(0, 0.78, zOffset);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.115, 0.42, 10), coatMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.36, 0);
    const gaiter = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.1, 0.24, 10), trimCoatMat);
    gaiter.position.y = -0.12;
    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.31, 0);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.21), leatherMat);
    boot.position.set(0.05, 0.01, 0);
    boot.castShadow = true;
    anklePivot.add(boot);
    kneePivot.add(gaiter, anklePivot);
    legPivot.add(thigh, kneePivot);
    return { legPivot, kneePivot, anklePivot };
  };
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const leftLegRig = makeLeg(0.17);
  const rightLegRig = makeLeg(-0.17);
  const leftLeg = leftLegRig.legPivot;
  const rightLeg = rightLegRig.legPivot;
  const leftKnee = leftLegRig.kneePivot;
  const rightKnee = rightLegRig.kneePivot;
  const leftAnkle = leftLegRig.anklePivot;
  const rightAnkle = rightLegRig.anklePivot;
  bodyGroup.add(leftLeg, rightLeg);

  // Upper Body Rig
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.78, 0);

  // Flared Greatcoat Skirt + Double-Breasted Tunic Torso
  const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.43, 0.48, 12), coatMat);
  coatSkirt.position.y = 0.08;
  coatSkirt.castShadow = true;
  upperBody.add(coatSkirt);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.72, 0.56), coatMat);
  torso.position.y = 0.56;
  torso.castShadow = true;
  upperBody.add(torso);

  // Refined Double-Breasted Chest Plastron + Brass Uniform Buttons
  const lapelMat = new THREE.MeshStandardMaterial({
    color: faction === 'ardenna' ? 0x2c4e74 : 0x4b2429,
    roughness: 0.65,
    metalness: 0.1,
  });
  const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.24), lapelMat);
  lapel.position.set(0.215, 0.62, 0);
  const collarTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.28), trimCoatMat);
  collarTrim.position.set(0.22, 0.84, 0);
  upperBody.add(lapel, collarTrim);
  for (let row = 0; row < 3; row++) {
    for (const bz of [-0.085, 0.085]) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), brassMat);
      btn.position.set(0.248, 0.48 + row * 0.13, bz);
      upperBody.add(btn);
    }
  }

  // Leather Waist Belt, Brass Buckle, Cross-Bandolier & Hip Pouches / Canteen
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.11, 0.6), leatherMat);
  belt.position.y = 0.26;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.14), brassMat);
  buckle.position.set(0.24, 0.26, 0);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.08, 0.78), leatherMat);
  strap.position.set(0, 0.62, 0);
  strap.rotation.x = 0.74;
  upperBody.add(belt, buckle, strap);

  // Hip Ammo Pouch & Metal Canteen
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.22), leatherMat);
  pouch.position.set(0.12, 0.22, 0.32);
  const canteen = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 8), steelMat);
  canteen.position.set(-0.14, 0.2, -0.32);
  upperBody.add(pouch, canteen);

  // Shoulder Epaulettes / Heavy Lancer Armor / Scarf / Sniper Cloak
  let scarfTail: THREE.Object3D | undefined;
  if (unitClass === 'lancer') {
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.62), steelMat);
    chestPlate.position.y = 0.62;
    const gorget = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.16, 10), brassMat);
    gorget.position.y = 0.94;
    upperBody.add(chestPlate, gorget);
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), steelMat);
      pauldron.position.set(0.03, 0.88, side * 0.37);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 12), brassMat);
      rim.rotation.y = Math.PI / 2;
      rim.position.set(0.03, 0.84, side * 0.42);
      upperBody.add(pauldron, rim);
    }
  } else {
    for (const side of [-1, 1]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.2), brassMat);
      ep.position.set(0, 0.94, side * 0.28);
      upperBody.add(ep);
    }
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.075, 8, 14), accentMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.95;
    upperBody.add(scarf);

    if (characterId === 'alisa' || unitClass === 'commander' || unitClass === 'sniper') {
      const tailGroup = new THREE.Group();
      tailGroup.position.set(-0.24, 0.92, 0.08);
      const seg1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, unitClass === 'sniper' ? 0.82 : 0.54, unitClass === 'sniper' ? 0.52 : 0.22),
        unitClass === 'sniper' ? coatMat : accentMat,
      );
      seg1.position.set(-0.08, unitClass === 'sniper' ? -0.38 : -0.25, 0);
      seg1.rotation.z = 0.24;
      tailGroup.add(seg1);
      upperBody.add(tailGroup);
      scarfTail = tailGroup;
    }
  }

  // Sculpted Anime Head + Painted Face Plate + Character-Specific Hair & Military Headgear
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.12, 8), skinMat);
  neck.position.y = 0.99;
  upperBody.add(neck);

  const headGroup = new THREE.Group();
  upperBody.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skinMat);
  head.position.set(0.02, 1.2, 0);
  head.scale.set(0.96, 1.06, 0.94);
  head.castShadow = true;
  headGroup.add(head);

  // Curved Anime Face Patch facing +X (SphereGeometry x = -cos(phi)*sin(theta), so phi=PI faces +X)
  const facePatch = new THREE.Mesh(
    new THREE.SphereGeometry(
      0.247,
      14,
      12,
      Math.PI - Math.PI * 0.34,
      Math.PI * 0.68,
      Math.PI * 0.2,
      Math.PI * 0.6,
    ),
    faceMat,
  );
  facePatch.position.set(0.02, 1.2, 0);
  facePatch.scale.set(0.96, 1.06, 0.94);
  headGroup.add(facePatch);

  // Character-tailored anime hair locks
  const hairHex =
    characterId === 'elena'
      ? 0xe2cfa0
      : characterId === 'alisa'
        ? 0x7c3e26
        : characterId === 'martha'
          ? 0x5c3e2e
          : characterId === 'viktor'
            ? 0x262933
            : 0x352c26;
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.72 });

  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.255, 12, 10), hairMat);
  hairCrown.position.set(-0.045, 1.23, 0);
  headGroup.add(hairCrown);

  // Side anime hair locks framing face
  for (const side of [-1, 1]) {
    const lock = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, characterId === 'elena' || characterId === 'alisa' ? 0.34 : 0.22, 0.08),
      hairMat,
    );
    lock.position.set(0.09, 1.12, side * 0.2);
    headGroup.add(lock);
  }
  // Swept front bangs
  const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.36), hairMat);
  bangs.position.set(0.17, 1.35, 0);
  bangs.rotation.z = 0.2;
  headGroup.add(bangs);

  // Distinct Headgear (Peaked Officer Cap / Beret / Blast Helmet / Mechanic Goggles / Imperial Stahlhelm)
  if (faction === 'imperial') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.275, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), steelMat);
    helm.position.set(0.01, 1.27, 0);
    const helmBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.06, 12), steelMat);
    helmBrim.position.set(0.01, 1.29, 0);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 8), brassMat);
    spike.position.set(0.01, 1.62, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.055, 12), accentMat);
    band.position.set(0.01, 1.34, 0);
    headGroup.add(helm, helmBrim, spike, band);
  } else if (unitClass === 'lancer') {
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.24, 12), steelMat);
    helm.position.set(0.01, 1.42, 0);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), brassMat);
    crest.position.set(0.01, 1.56, 0);
    headGroup.add(helm, crest);
  } else {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.17, 12), coatMat);
    cap.position.set(0, 1.42, 0);
    const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.05, 12), brassMat);
    capBand.position.set(0, 1.35, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.34), leatherMat);
    visor.position.set(0.21, 1.35, 0);
    headGroup.add(cap, capBand, visor);

    if (characterId === 'martha' || unitClass === 'engineer') {
      // Brass Engineer Goggles resting on cap
      for (const gz of [-0.09, 0.09]) {
        const goggle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 6, 10), brassMat);
        goggle.rotation.y = Math.PI / 2;
        goggle.position.set(0.25, 1.42, gz);
        headGroup.add(goggle);
      }
    }
  }

  // Field Backpack (Engineer gets tall radio + wrench pack; Lancer gets ammo cylinder)
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(
      unitClass === 'engineer' ? 0.34 : 0.24,
      unitClass === 'engineer' ? 0.54 : 0.44,
      0.44,
    ),
    leatherMat,
  );
  pack.position.set(-0.34, 0.6, 0);
  pack.castShadow = true;
  upperBody.add(pack);
  const bedrollTop = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.46, 8), trimCoatMat);
  bedrollTop.rotation.x = Math.PI / 2;
  bedrollTop.position.set(-0.34, 0.87, 0);
  upperBody.add(bedrollTop);

  if (unitClass === 'engineer') {
    const radioRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.85, 6), steelMat);
    radioRod.position.set(-0.42, 1.18, 0.14);
    const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.12), brassMat);
    wrench.position.set(-0.52, 0.62, -0.1);
    wrench.rotation.x = 0.25;
    const torchCan = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 8), accentMat);
    torchCan.position.set(-0.44, 0.54, 0.22);
    upperBody.add(radioRod, wrench, torchCan);
  }

  // High-Detail Soldier Tactical Accoutrements: Collar Tabs, Chest Rank Ribbons/Medals,
  // Sam Browne Cross-Strap, Hip Holster, Belt Grenade Clips, Canteen & Class Micro-Gear!
  for (const side of [-1, 1]) {
    // Collar insignia tabs
    const collarTab = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.07), brassMat);
    collarTab.position.set(0.18, 0.94, side * 0.11);
    upperBody.add(collarTab);

    // Belt ammunition pouches & hip fragmentation grenades
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.1), leatherMat);
    pouch.position.set(0.19, 0.27, side * 0.18);
    const grenade = new THREE.Mesh(new THREE.SphereGeometry(0.052, 7, 7), steelMat);
    grenade.position.set(0.14, 0.25, side * 0.3);
    upperBody.add(pouch, grenade);
  }
  // Chest medal ribbon bar & brass buckle on cross-belt
  const medalBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.16), brassMat);
  medalBar.position.set(0.24, 0.78, 0.12);
  const crossStrap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.06), leatherMat);
  crossStrap.position.set(0.02, 0.58, 0);
  crossStrap.rotation.x = 0.72;
  const holster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.09), leatherMat);
  holster.position.set(-0.02, 0.16, -0.32);
  const fieldFlask = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 8), steelMat);
  fieldFlask.position.set(-0.18, 0.22, 0.28);
  upperBody.add(medalBar, crossStrap, holster, fieldFlask);

  // Class-specific signature tactical micro-props
  if (unitClass === 'commander') {
    // Brass field binoculars hung on chest
    for (const bz of [-0.045, 0.045]) {
      const binoTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.15, 8), brassMat);
      binoTube.rotation.z = Math.PI / 2.2;
      binoTube.position.set(0.27, 0.72, bz);
      upperBody.add(binoTube);
    }
  } else if (unitClass === 'scout') {
    // Leather map-case satchel & compass fob at left hip
    const mapCase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.07), leatherMat);
    mapCase.position.set(-0.05, 0.2, 0.33);
    const compass = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.025, 8), brassMat);
    compass.rotation.z = Math.PI / 2;
    compass.position.set(0.24, 0.68, -0.1);
    upperBody.add(mapCase, compass);
  } else if (unitClass === 'sniper') {
    // Camouflage draped hood mantle across shoulders
    const mantle = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.36, 8, 1, true), trimCoatMat);
    mantle.position.set(-0.02, 0.82, 0);
    upperBody.add(mantle);
  } else if (unitClass === 'lancer') {
    // Heavy steel blast pauldrons + spare warhead canister on pack
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), steelMat);
      pauldron.position.set(0.02, 0.85, side * 0.33);
      upperBody.add(pauldron);
    }
    const spareShell = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 8), brassMat);
    spareShell.position.set(-0.46, 0.76, -0.14);
    upperBody.add(spareShell);
  }

  // Articulated Arms + Elbow Sub-Pivots + Gloved Hands holding Detailed Class Weapons facing +X
  const rightArm = new THREE.Group();
  rightArm.position.set(0.08, 0.72, -0.32);
  const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.15), coatMat);
  rUpper.position.set(0.1, -0.04, 0.02);
  rUpper.rotation.y = 0.18;
  const rightElbow = new THREE.Group();
  rightElbow.position.set(0.2, -0.06, 0.05);
  const rForearm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.14), coatMat);
  rForearm.position.set(0.11, 0, 0.02);
  rForearm.rotation.y = 0.12;
  const rGlove = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), leatherMat);
  rGlove.position.set(0.23, 0, 0.05);
  rightElbow.add(rForearm, rGlove);
  rightArm.add(rUpper, rightElbow);

  const leftArm = new THREE.Group();
  leftArm.position.set(0.08, 0.7, 0.32);
  const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.145, 0.145), coatMat);
  lUpper.position.set(0.1, -0.05, -0.04);
  lUpper.rotation.y = -0.38;
  const leftElbow = new THREE.Group();
  leftElbow.position.set(0.19, -0.08, -0.09);
  const lForearm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.135, 0.135), coatMat);
  lForearm.position.set(0.11, 0, -0.05);
  lForearm.rotation.y = -0.25;
  const lGlove = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), leatherMat);
  lGlove.position.set(0.22, 0, -0.11);
  leftElbow.add(lForearm, lGlove);
  leftArm.add(lUpper, leftElbow);
  upperBody.add(rightArm, leftArm);

  // Detailed Multi-Part Class Weaponry inside articulated weaponGroup
  const weaponGroup = new THREE.Group();
  upperBody.add(weaponGroup);

  if (isValkyria) {
    // Iconic Valkyria Aetherite Beam Lance + Radiant Azure Shield + Floating Energy Halo
    const valkGlowMat = new THREE.MeshStandardMaterial({
      color: 0xaaf7ff,
      emissive: 0x28cfff,
      emissiveIntensity: 2.1,
      roughness: 0.12,
      metalness: 0.2,
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xdce4ee,
      metalness: 0.85,
      roughness: 0.22,
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.35, 10), silverMat);
    shaft.rotation.z = -Math.PI / 2;
    shaft.position.set(1.18, 0.68, -0.18);
    const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.05, 8), valkGlowMat);
    spearTip.rotation.z = -Math.PI / 2;
    spearTip.position.set(2.42, 0.68, -0.18);
    const spiral = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 6, 14), valkGlowMat);
    spiral.rotation.y = Math.PI / 2;
    spiral.position.set(1.45, 0.68, -0.18);
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.08, 14), silverMat);
    shield.rotation.z = Math.PI / 2;
    shield.position.set(0.32, 0.64, 0.36);
    const shieldCore = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), valkGlowMat);
    shieldCore.position.set(0.38, 0.64, 0.36);
    const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 6, 20), valkGlowMat);
    auraRing.rotation.y = Math.PI / 2;
    auraRing.position.set(-0.24, 0.96, 0);
    weaponGroup.add(shaft, spearTip, spiral, shield, shieldCore);
    upperBody.add(auraRing);
  } else if (unitClass === 'lancer') {
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.1, 10), brassMat);
    guard.rotation.z = -Math.PI / 2;
    guard.position.set(0.32, 0.64, -0.18);
    const lanceCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.36, 10),
      new THREE.MeshStandardMaterial({
        color: 0x72e2ff,
        emissive: 0x2bb8ff,
        emissiveIntensity: 1.4,
      }),
    );
    lanceCore.rotation.z = -Math.PI / 2;
    lanceCore.position.set(0.54, 0.64, -0.18);
    const lanceCone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.58, 10), steelMat);
    lanceCone.rotation.z = -Math.PI / 2;
    lanceCone.position.set(1.42, 0.64, -0.18);
    lanceCone.castShadow = true;
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 6, 12), brassMat);
    coil.rotation.y = Math.PI / 2;
    coil.position.set(0.84, 0.64, -0.18);
    weaponGroup.add(guard, lanceCore, lanceCone, coil);
  } else if (unitClass === 'sniper') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.08), woodMat);
    stock.position.set(0.44, 0.63, -0.14);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.09), steelMat);
    receiver.position.set(0.62, 0.67, -0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 1.48, 8), steelMat);
    barrel.rotation.z = -Math.PI / 2;
    barrel.position.set(1.24, 0.67, -0.14);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.44, 10), brassMat);
    scope.rotation.z = -Math.PI / 2;
    scope.position.set(0.68, 0.78, -0.14);
    const bipod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.08), steelMat);
    bipod.position.set(1.32, 0.61, -0.14);
    weaponGroup.add(stock, receiver, barrel, scope, bipod);
  } else if (unitClass === 'commander') {
    // M1934 Submachine Gun with Stick Magazine & Perforated Barrel Shroud
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.09), woodMat);
    stock.position.set(0.34, 0.62, -0.14);
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.62, 10), steelMat);
    shroud.rotation.z = -Math.PI / 2;
    shroud.position.set(0.76, 0.65, -0.14);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.06), steelMat);
    mag.position.set(0.68, 0.48, -0.14);
    mag.rotation.z = 0.18;
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.18, 8), brassMat);
    muzzle.rotation.z = -Math.PI / 2;
    muzzle.position.set(1.12, 0.65, -0.14);
    weaponGroup.add(stock, shroud, mag, muzzle);
  } else {
    // Bolt-Action Rifle / Carbine with Barrel Bands & Bayonet
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.12, 0.085), woodMat);
    stock.position.set(0.44, 0.62, -0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.96, 8), steelMat);
    barrel.rotation.z = -Math.PI / 2;
    barrel.position.set(0.92, 0.65, -0.14);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8), brassMat);
    band.rotation.z = -Math.PI / 2;
    band.position.set(0.84, 0.65, -0.14);
    const bayonet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.03), steelMat);
    bayonet.position.set(1.38, 0.61, -0.14);
    weaponGroup.add(stock, barrel, band, bayonet);
  }

  // Wound Bloodstains & Crimson Stump Caps (hidden until soldier takes wounds / dismemberment!)
  const bloodStainMat = new THREE.MeshStandardMaterial({
    color: 0x8f0f17,
    emissive: 0x3b0408,
    emissiveIntensity: 0.4,
    roughness: 0.28,
    metalness: 0.05,
  });
  const bandageMat = new THREE.MeshStandardMaterial({
    color: 0xe6dac6,
    roughness: 0.9,
  });

  const chestWound = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.2, 0.34), bloodStainMat);
  chestWound.position.set(0.03, 0.64, 0.08);
  chestWound.visible = false;

  const shoulderBandage = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.6), bandageMat);
  shoulderBandage.position.set(0, 0.52, 0);
  shoulderBandage.rotation.x = -0.35;
  shoulderBandage.visible = false;

  const woundMeshes: THREE.Mesh[] = [chestWound, shoulderBandage];
  upperBody.add(chestWound, shoulderBandage);

  const makeStump = (x: number, y: number, z: number, r = 0.095) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), bloodStainMat);
    m.position.set(x, y, z);
    m.visible = false;
    return m;
  };
  const stumpLeftArm = makeStump(0.06, 0.72, 0.31, 0.1);
  const stumpRightArm = makeStump(0.06, 0.72, -0.31, 0.1);
  const stumpHead = makeStump(0, 1.04, 0, 0.115);
  const stumpLeftLeg = makeStump(0, 0.72, 0.17, 0.115);
  const stumpRightLeg = makeStump(0, 0.72, -0.17, 0.115);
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
    headGroup,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    leftAnkle,
    rightAnkle,
    leftArm,
    rightArm,
    leftElbow,
    rightElbow,
    weaponGroup,
    upperBody,
    scarfTail,
    woundMeshes,
    stumpMeshes,
    selectionRing,
    hitMaterials: [coatMat, accentMat],
    baseEmissiveHex: [0x000000, 0x000000],
  };
  root.userData = rigData;
  return root;
}

/**
 * Persistent layered crimson blood splatter decal lying flat on battlefield terrain or 2nd-floor deck.
 */
export function createBloodPoolDecal(radiusWorld: number, intensity: number): THREE.Group {
  const group = new THREE.Group();
  const r = Math.max(0.42, radiusWorld * BATTLE_SCALE * 1.15);

  const outerMat = new THREE.MeshStandardMaterial({
    color: 0x6b080e,
    roughness: 0.25,
    metalness: 0.08,
    transparent: true,
    opacity: Math.min(0.92, 0.62 + intensity * 0.28),
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xa3121a,
    roughness: 0.18,
    metalness: 0.12,
    transparent: true,
    opacity: Math.min(0.95, 0.72 + intensity * 0.22),
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });

  const mainDisc = new THREE.Mesh(new THREE.CircleGeometry(r, 14), outerMat);
  mainDisc.rotation.x = -Math.PI / 2;
  mainDisc.position.y = 0.032;
  mainDisc.scale.set(1.18, 0.88, 1);
  group.add(mainDisc);

  const coreDisc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.62, 12), innerMat);
  coreDisc.rotation.x = -Math.PI / 2;
  coreDisc.position.set(r * 0.14, 0.036, -r * 0.1);
  group.add(coreDisc);

  // Irregular satellite arterial droplets around the pool
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + (radiusWorld % 1.7);
    const dist = r * (0.85 + (i % 2) * 0.38);
    const drop = new THREE.Mesh(
      new THREE.CircleGeometry(r * (0.18 + (i % 2) * 0.09), 8),
      outerMat,
    );
    drop.rotation.x = -Math.PI / 2;
    drop.position.set(Math.cos(ang) * dist, 0.033, Math.sin(ang) * dist);
    group.add(drop);
  }

  return group;
}

/**
 * 3D Severed Limb Prop (Detached Arm, Leg, or Helmeted Head) with crimson stump end
 * that launches & tumbles across the battlefield on severe explosive/critical trauma.
 */
export function createSeveredLimbMesh(
  limb: DismemberedLimb,
  faction: Faction,
  coatHex: number,
): THREE.Group {
  const group = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.72 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3a281a, roughness: 0.65 });
  const stumpMat = new THREE.MeshStandardMaterial({
    color: 0x990f17,
    emissive: 0x3a0408,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });

  if (limb === 'leftArm' || limb === 'rightArm') {
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.15, 0.15), coatMat);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), leatherMat);
    glove.position.x = 0.26;
    const stump = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), stumpMat);
    stump.position.x = -0.24;
    group.add(sleeve, glove, stump);
  } else if (limb === 'leftLeg' || limb === 'rightLeg') {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.105, 0.56, 8), coatMat);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.2), leatherMat);
    boot.position.set(0.05, -0.34, 0);
    const stump = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 8), stumpMat);
    stump.position.y = 0.29;
    group.add(thigh, boot, stump);
  } else {
    // Severed helmeted head prop
    const helmMat = new THREE.MeshStandardMaterial({
      color: faction === 'imperial' ? 0x343942 : coatHex,
      roughness: 0.45,
      metalness: faction === 'imperial' ? 0.72 : 0.12,
    });
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), helmMat);
    const neckStump = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 8), stumpMat);
    neckStump.position.y = -0.2;
    group.add(skull, neckStump);
  }

  return group;
}

/**
 * Diverse Theme-Aware 3D Battlefield Obstacles & Signature Landmarks:
 * - Valley Bridge: Multi-arch stone bridge w/ lanterns, rotating Windmill tower («Мельница»), red-roof alpine cottages.
 * - Foundry Dusk: Flat steel rail tracks on sleepers, brick sawtooth foundry halls, glowing molten Blast Furnace («Доменная печь»).
 * - Verden Night: Dual steel rails, riveted armored freight cars & glowing cyan Aetherite Tank Car («Вагон с этеритом»).
 * - Iron Bastion: Reinforced sloped concrete Pillbox Bunker («ДоТ»), crenelated fortress ramparts, anti-tank fortifications.
 */
export function createObstacleMesh(
  obs: MapObstacle,
  mapWidth: number,
  mapHeight: number,
  theme: MissionConfig['theme'],
  textures: ProceduralTexturePack,
  archResources?: ArchitectureSharedResources,
  lowDetail = false,
): THREE.Group {
  const group = new THREE.Group();
  const w = obs.w * BATTLE_SCALE;
  const d = obs.h * BATTLE_SCALE;
  const cx = (obs.x + obs.w / 2 - mapWidth / 2) * BATTLE_SCALE;
  const cz = (obs.y + obs.h / 2 - mapHeight / 2) * BATTLE_SCALE;
  const baseGroundY =
    obs.kind === 'water' || obs.kind === 'bridge' || obs.kind === 'chasm'
      ? 0
      : groundHeightAt(cx, cz, mapWidth, mapHeight, theme);
  const tierOffset =
    obs.kind === 'plateau' || obs.kind === 'ramp'
      ? 0
      : (obs.elevationLevel ?? 0) * TERRAIN_LEVEL_METERS;
  const gy = baseGroundY + tierOffset;
  group.position.set(cx, gy, cz);
  group.userData = { obstacleId: obs.id, kind: obs.kind, enterable: Boolean(obs.enterable) };

  // 0a. MULTI-LEVEL ELEVATED TACTICAL PLATEAU / TERRACE / SUPERSTRUCTURE DECK!
  if (obs.kind === 'plateau') {
    const level = Math.max(1, obs.elevationLevel ?? 1);
    const topY = level * TERRAIN_LEVEL_METERS;
    const skirt = 1.4; // Extend below ground so rolling hillsides never leave gaps beneath cliffs
    const totalH = topY + skirt;

    const isNaval = theme === 'naval_dreadnought';
    const isAirship = theme === 'sky_airship';
    const isSnow = theme === 'alpine_snow';
    const isFort = theme === 'iron_bastion' || theme === 'eisengrad_capital';
    const isRuins = theme === 'aether_ruins';
    const isUrban = theme === 'brul_city' || theme === 'osthaven_urban';

    const cliffMat = isNaval
      ? new THREE.MeshStandardMaterial({
          map: textures.steelImperial,
          color: 0x566472,
          metalness: 0.62,
          roughness: 0.44,
        })
      : isAirship
        ? new THREE.MeshStandardMaterial({
            map: textures.steelImperial,
            color: 0x4b4644,
            metalness: 0.7,
            roughness: 0.4,
          })
        : isFort
          ? new THREE.MeshStandardMaterial({
              map: textures.concreteMap,
              color: 0x7e7a72,
              roughness: 0.88,
            })
          : new THREE.MeshStandardMaterial({
              map: textures.stoneMap,
              color: isSnow ? 0x8d9aa6 : isRuins ? 0x556666 : isUrban ? 0x8b8173 : 0x7c7262,
              roughness: 0.88,
            });

    const deckTopMat = isNaval
      ? new THREE.MeshStandardMaterial({
          map: textures.terrainMap,
          color: 0xd4ccb8,
          roughness: 0.62,
          metalness: 0.24,
        })
      : isAirship
        ? new THREE.MeshStandardMaterial({
            map: textures.terrainMap,
            color: 0xc9b898,
            roughness: 0.56,
            metalness: 0.36,
          })
        : isSnow
          ? new THREE.MeshStandardMaterial({
              map: textures.terrainMap,
              color: 0xe6f0f8,
              roughness: 0.84,
            })
          : isUrban || isFort
            ? new THREE.MeshStandardMaterial({
                map: textures.stoneMap,
                color: isFort ? 0x9b968d : 0xbcb29f,
                roughness: 0.86,
              })
            : new THREE.MeshStandardMaterial({
                map: textures.terrainMap,
                color: isRuins ? 0x7e8e88 : 0x93a36a,
                roughness: 0.92,
              });

    const trimMat = new THREE.MeshStandardMaterial({
      color: isAirship ? 0xd9ae54 : isNaval ? 0xdce4ec : isRuins ? 0x54d0e6 : 0xcfc4ae,
      emissive: isAirship || isRuins ? 0x169ec4 : 0x000000,
      emissiveIntensity: isAirship || isRuins ? 0.45 : 0,
      metalness: isAirship || isNaval ? 0.72 : 0.12,
      roughness: isAirship || isNaval ? 0.34 : 0.78,
    });

    // Main retaining masonry/steel cliff block
    const cliffBody = new THREE.Mesh(new THREE.BoxGeometry(w, totalH - 0.18, d), cliffMat);
    cliffBody.position.y = -skirt + (totalH - 0.18) / 2;
    cliffBody.castShadow = true;
    cliffBody.receiveShadow = true;
    group.add(cliffBody);

    // Crisp walkable plateau top surface slab sitting flush at y = topY
    const topSlab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.22, d + 0.14), deckTopMat);
    topSlab.position.y = topY - 0.09;
    topSlab.receiveShadow = true;
    group.add(topSlab);

    // Architectural coping edge cornice & corner stone/steel bollards so height drop reads at a glance
    const corniceH = 0.16;
    const copingN = new THREE.Mesh(new THREE.BoxGeometry(w + 0.26, corniceH, 0.28), trimMat);
    copingN.position.set(0, topY - 0.02, -d / 2);
    const copingS = copingN.clone();
    copingS.position.z = d / 2;
    const copingW = new THREE.Mesh(new THREE.BoxGeometry(0.28, corniceH, d + 0.26), trimMat);
    copingW.position.set(-w / 2, topY - 0.02, 0);
    const copingE = copingW.clone();
    copingE.position.x = w / 2;
    group.add(copingN, copingS, copingW, copingE);

    // Corner retaining buttresses & subtle corner posts
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.68, totalH, 0.68), cliffMat);
        buttress.position.set(sx * (w / 2 - 0.16), -skirt + totalH / 2, sz * (d / 2 - 0.16));
        const capPost = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.46), trimMat);
        capPost.position.set(sx * (w / 2 - 0.12), topY + 0.28, sz * (d / 2 - 0.12));
        group.add(buttress, capPost);
      }
    }

    // Natural Alpine / Mountain Geological Cliff Crags & Layered Rock Strata for non-vessel/non-urban hills!
    if (!isNaval && !isAirship && !isUrban) {
      const rockDarkMat = new THREE.MeshStandardMaterial({
        map: textures.stoneMap,
        color: isSnow ? 0x62707e : isRuins ? 0x3f4e4f : 0x5c5347,
        roughness: 0.94,
      });
      // Horizontal geological strata bands wrapping the cliff face
      const strataCount = Math.max(1, Math.min(3, level));
      for (let st = 0; st < strataCount; st++) {
        const sy = topY * (0.28 + st * 0.3) - 0.35;
        const strata = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.32, d + 0.36), rockDarkMat);
        strata.position.y = sy;
        strata.receiveShadow = true;
        group.add(strata);
      }

      // Sculpted rocky cliff buttresses / faceted alpine crags along the cliff skirt
      const cragGeo = new THREE.DodecahedronGeometry(1, 0);
      const stepAlongW = Math.max(3, Math.floor(w / 5.5));
      for (let i = 0; i < stepAlongW; i++) {
        const frac = (i + 0.5) / stepAlongW - 0.5;
        for (const sz of [-1, 1]) {
          const seed = Math.abs(Math.sin(i * 12.7 + sz * 5.3 + level * 3.1));
          const crag = new THREE.Mesh(cragGeo, rockDarkMat);
          const rx = 1.05 + seed * 1.15;
          const ry = Math.min(totalH * 0.52, 1.35 + seed * (0.75 + level * 0.45));
          const rz = 0.72 + seed * 0.65;
          crag.scale.set(rx, ry, rz);
          crag.position.set(frac * (w - 1.8), ry * 0.48 - 0.55, sz * (d / 2 + rz * 0.25));
          crag.rotation.set(seed * 0.35, seed * 2.8, seed * 0.25);
          crag.castShadow = true;
          crag.receiveShadow = true;
          group.add(crag);
        }
      }
      const stepAlongD = Math.max(2, Math.floor(d / 5.5));
      for (let i = 0; i < stepAlongD; i++) {
        const frac = (i + 0.5) / stepAlongD - 0.5;
        for (const sx of [-1, 1]) {
          const seed = Math.abs(Math.cos(i * 9.4 + sx * 4.1 + level * 2.3));
          const crag = new THREE.Mesh(cragGeo, rockDarkMat);
          const rx = 0.72 + seed * 0.65;
          const ry = Math.min(totalH * 0.52, 1.3 + seed * (0.7 + level * 0.42));
          const rz = 1.05 + seed * 1.1;
          crag.scale.set(rx, ry, rz);
          crag.position.set(sx * (w / 2 + rx * 0.25), ry * 0.48 - 0.55, frac * (d - 1.8));
          crag.rotation.set(seed * 0.25, seed * 2.4, seed * 0.3);
          crag.castShadow = true;
          crag.receiveShadow = true;
          group.add(crag);
        }
      }
    }
    return group;
  }

  // 0b. WALKABLE & DRIVABLE SLOPED RAMP / GRAND STAIRCASE CONNECTING ELEVATION TIERS!
  if (obs.kind === 'ramp') {
    const yFrom = (obs.rampFrom ?? 0) * TERRAIN_LEVEL_METERS;
    const yTo = (obs.rampTo ?? 1) * TERRAIN_LEVEL_METERS;
    const dir = obs.rampDir ?? 'east';
    const isNS = dir === 'north' || dir === 'south';
    const runLen = isNS ? d : w;
    const spanW = isNS ? w : d;
    const skirt = 0.8;

    const isNaval = theme === 'naval_dreadnought';
    const isAirship = theme === 'sky_airship';
    const rampSurfaceMat = isNaval || isAirship
      ? new THREE.MeshStandardMaterial({
          map: textures.steelImperial,
          color: isAirship ? 0xb5955c : 0x7b8996,
          metalness: 0.62,
          roughness: 0.44,
        })
      : new THREE.MeshStandardMaterial({
          map: textures.stoneMap,
          color: theme === 'alpine_snow' ? 0xd0dce6 : 0xb3a58e,
          roughness: 0.84,
        });
    const railMat = new THREE.MeshStandardMaterial({
      color: isAirship ? 0xdfb458 : isNaval ? 0xdde5ee : 0x7a6c58,
      metalness: isAirship || isNaval ? 0.72 : 0.12,
      roughness: isAirship || isNaval ? 0.34 : 0.82,
    });

    // Build exact right-angled sloped wedge along local +X (length = runLen, extruded along Z by spanW)
    const shape = new THREE.Shape();
    shape.moveTo(-runLen / 2, -skirt);
    shape.lineTo(runLen / 2, -skirt);
    shape.lineTo(runLen / 2, yTo);
    shape.lineTo(-runLen / 2, yFrom);
    shape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(shape, { depth: spanW, bevelEnabled: false });
    wedgeGeo.translate(0, 0, -spanW / 2);

    const rampInner = new THREE.Group();
    const wedgeMesh = new THREE.Mesh(wedgeGeo, rampSurfaceMat);
    wedgeMesh.castShadow = true;
    wedgeMesh.receiveShadow = true;
    rampInner.add(wedgeMesh);

    // Flank sloped side curbs & subtle tread ribs along the ramp surface so ramps read unmistakably!
    const slopeAngle = Math.atan2(yTo - yFrom, runLen);
    const slopeLen = Math.hypot(runLen, yTo - yFrom);
    const midY = (yFrom + yTo) * 0.5;
    for (const sz of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.1, 0.36, 0.28), railMat);
      curb.position.set(0, midY + 0.16, sz * (spanW / 2 - 0.12));
      curb.rotation.z = slopeAngle;
      curb.castShadow = true;
      rampInner.add(curb);
    }
    const treadCount = Math.max(5, Math.floor(runLen / 1.05));
    for (let i = 1; i < treadCount; i++) {
      const t = i / treadCount;
      const tx = -runLen / 2 + t * runLen;
      const ty = yFrom + (yTo - yFrom) * t;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, spanW - 0.55), railMat);
      tread.position.set(tx, ty + 0.03, 0);
      tread.rotation.z = slopeAngle;
      rampInner.add(tread);
    }

    // Rotate local +X ascending ramp to match world rampDir (+X east, -X west, +Z south, -Z north)
    if (dir === 'west') rampInner.rotation.y = Math.PI;
    else if (dir === 'south') rampInner.rotation.y = -Math.PI / 2;
    else if (dir === 'north') rampInner.rotation.y = Math.PI / 2;

    group.add(rampInner);
    return group;
  }

  // 1. WATER RIVER
  if (obs.kind === 'water') {
    const waterMat = new THREE.MeshStandardMaterial({
      color: theme === 'verden_night' ? 0x1b3752 : 0x35749c,
      roughness: 0.14,
      metalness: 0.32,
    });
    const river = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d + 16), waterMat);
    river.position.y = -0.06;
    river.receiveShadow = true;
    group.add(river);

    // Subtle white water foam streaks
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xe2f2fc, transparent: true, opacity: 0.35 });
    for (let i = -2; i <= 2; i++) {
      const foam = new THREE.Mesh(new THREE.PlaneGeometry(0.45, d * 0.85), foamMat);
      foam.rotation.x = -Math.PI / 2;
      foam.position.set(i * (w * 0.18), 0.03, 0);
      group.add(foam);
    }

    const bankMat = new THREE.MeshStandardMaterial({ map: textures.stoneMap, roughness: 0.85 });
    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.36, d + 16), bankMat);
      bank.position.set(side * (w / 2 + 0.18), 0.08, 0);
      bank.receiveShadow = true;
      group.add(bank);
    }
    return group;
  }

  // 1b. DEEP MOUNTAIN CHASM / GORGE ABYSS (ПРОПАСТЬ) WITH SHEER CLIFF WALLS, CRAGS & ABYSSAL MIST!
  if (obs.kind === 'chasm') {
    const depth = CHASM_DEPTH_METERS;
    const isSnow = theme === 'alpine_snow';
    const isRuins = theme === 'aether_ruins';
    const cliffRockMat = new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      color: isSnow ? 0x4b5c6e : isRuins ? 0x314548 : 0x45403a,
      roughness: 0.94,
      metalness: 0.05,
    });
    const darkRockMat = new THREE.MeshStandardMaterial({
      color: isSnow ? 0x263442 : isRuins ? 0x1a2c30 : 0x24201c,
      roughness: 0.96,
    });
    const abyssFloorMat = new THREE.MeshBasicMaterial({
      color: isSnow ? 0x0b1724 : isRuins ? 0x081a22 : 0x0b0c10,
    });
    const mistColor = isSnow ? 0xd2e4f5 : isRuins ? 0x3ec8de : 0x9aa6b4;

    // Deep pitch-dark gorge floor at -14.5m
    const abyssFloor = new THREE.Mesh(new THREE.PlaneGeometry(w + 1.4, d + 1.4), abyssFloorMat);
    abyssFloor.rotation.x = -Math.PI / 2;
    abyssFloor.position.y = -depth + 0.15;
    group.add(abyssFloor);

    // 4 sheer vertical stratified cliff walls framing the gorge interior
    const wallThick = 0.72;
    const wallW = new THREE.Mesh(new THREE.BoxGeometry(wallThick, depth, d + 0.6), cliffRockMat);
    wallW.position.set(-w / 2 - wallThick * 0.28, -depth / 2 + 0.05, 0);
    wallW.receiveShadow = true;
    const wallE = wallW.clone();
    wallE.position.x = w / 2 + wallThick * 0.28;
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, depth, wallThick), cliffRockMat);
    wallN.position.set(0, -depth / 2 + 0.05, -d / 2 - wallThick * 0.28);
    wallN.receiveShadow = true;
    const wallS = wallN.clone();
    wallS.position.z = d / 2 + wallThick * 0.28;
    group.add(wallW, wallE, wallN, wallS);

    // Jagged rocky ledges & spires protruding into the abyss for dramatic parallax depth!
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rimCountZ = Math.max(4, Math.floor(d / 3.4));
    for (let i = 0; i < rimCountZ; i++) {
      const frac = (i + 0.5) / rimCountZ - 0.5;
      for (const sx of [-1, 1]) {
        const seed = Math.abs(Math.sin(i * 11.3 + sx * 3.7));
        // Rim boulder lip right at cliff edge
        const lip = new THREE.Mesh(rockGeo, cliffRockMat);
        lip.scale.set(0.65 + seed * 0.5, 0.45 + seed * 0.42, 0.95 + seed * 0.8);
        lip.position.set(sx * (w / 2 + 0.2), -0.08 + seed * 0.28, frac * (d - 1.2));
        lip.rotation.set(seed * 0.4, seed * 2.5, seed * 0.3);
        lip.castShadow = true;
        lip.receiveShadow = true;
        group.add(lip);

        // Deep protruding cliff crag partway down the abyss wall
        const deepCrag = new THREE.Mesh(rockGeo, darkRockMat);
        deepCrag.scale.set(0.95 + seed * 0.8, 1.8 + seed * 1.6, 1.15 + seed * 0.95);
        deepCrag.position.set(sx * (w / 2 - 0.22), -2.8 - seed * 5.2, frac * (d - 1.4));
        deepCrag.rotation.set(seed * 0.5, seed * 3.1, seed * 0.4);
        group.add(deepCrag);
      }
    }

    // Layered translucent chasm mist planes drifting inside the abyss (zero depthWrite!)
    const mistUpperMat = new THREE.MeshBasicMaterial({
      color: mistColor,
      transparent: true,
      opacity: isRuins ? 0.24 : 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mistDeepMat = new THREE.MeshBasicMaterial({
      color: mistColor,
      transparent: true,
      opacity: isRuins ? 0.42 : 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mistUpper = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.2, d + 0.2), mistUpperMat);
    mistUpper.rotation.x = -Math.PI / 2;
    mistUpper.position.y = -4.2;
    const mistDeep = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.4, d + 0.4), mistDeepMat);
    mistDeep.rotation.x = -Math.PI / 2;
    mistDeep.position.y = -8.4;
    group.add(mistUpper, mistDeep);

    // Subtle weathered wooden/iron warning posts along the western & eastern cliff rims
    const postMat = new THREE.MeshStandardMaterial({ color: 0x5d442d, roughness: 0.88 });
    const warnCapMat = new THREE.MeshStandardMaterial({
      color: 0xd9a84e,
      emissive: 0x6b4510,
      emissiveIntensity: 0.28,
      roughness: 0.65,
    });
    const postCount = Math.max(3, Math.floor(d / 6.2));
    for (let p = 0; p < postCount; p++) {
      const frac = (p + 0.5) / postCount - 0.5;
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.92, 6), postMat);
        post.position.set(sx * (w / 2 + 0.55), 0.44, frac * (d - 2.0));
        post.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.22), warnCapMat);
        cap.position.set(sx * (w / 2 + 0.55), 0.88, frac * (d - 2.0));
        group.add(post, cap);
      }
    }
    return group;
  }

  // 2. ARCHED STONE VIADUCT BRIDGE WITH DEEP CHASM PIERS & IRON LANTERNS
  if (obs.kind === 'bridge') {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      ...(textures.stoneNormal
        ? { normalMap: textures.stoneNormal, normalScale: new THREE.Vector2(0.85, 0.85) }
        : {}),
      roughness: 0.78,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      color: 0x6d675d,
      roughness: 0.86,
    });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: 0.7, roughness: 0.4 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffe8a3,
      emissive: 0xffc454,
      emissiveIntensity: 0.9,
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.42, d), stoneMat);
    deck.position.y = 0.16;
    deck.receiveShadow = true;
    deck.castShadow = true;
    group.add(deck);

    // Massive arched masonry viaduct piers plunging straight down into the chasm/river below!
    const pierHeight = CHASM_DEPTH_METERS + 0.6;
    const pierPositionsX = [-w * 0.38, 0, w * 0.38];
    for (const px of pierPositionsX) {
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.15, pierHeight, 1.35), darkStoneMat);
        pier.position.set(px, -pierHeight / 2 - 0.08, side * (d / 2 - 0.85));
        pier.castShadow = true;
        pier.receiveShadow = true;
        group.add(pier);
      }
      // Cross-arch girder beam beneath the deck linking north & south piers
      const girder = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, d - 0.4), darkStoneMat);
      girder.position.set(px, -0.72, 0);
      group.add(girder);
    }

    for (const side of [-1, 1]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.65, 0.38), stoneMat);
      parapet.position.set(0, 0.46, side * (d / 2 - 0.19));
      parapet.castShadow = true;
      parapet.receiveShadow = true;
      group.add(parapet);

      for (const ix of [-0.42, 0, 0.42]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.98, 0.56), stoneMat);
        pillar.position.set(ix * w, 0.6, side * (d / 2 - 0.18));
        pillar.castShadow = true;
        group.add(pillar);

        if (ix !== 0) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 6), ironMat);
          post.position.set(ix * w, 1.5, side * (d / 2 - 0.18));
          const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), lampMat);
          lamp.position.set(ix * w, 2.04, side * (d / 2 - 0.18));
          group.add(post, lamp);
        }
      }
    }
    return group;
  }

  // 3. RAILWAY TRACKS (FLAT PASSABLE TRACKS WITH STEEL RAILS & TIMBER SLEEPERS)
  if (obs.kind === 'rail' && !obs.blocksMovement) {
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x524c47, roughness: 0.95 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x4a3624, roughness: 0.9 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x6b727a, metalness: 0.78, roughness: 0.32 });

    const ballast = new THREE.Mesh(new THREE.BoxGeometry(w + 8, 0.06, d + 0.6), ballastMat);
    ballast.position.y = 0.025;
    ballast.receiveShadow = true;
    group.add(ballast);

    const horizontal = w >= d;
    const len = horizontal ? w + 8 : d + 8;
    const gauge = Math.min(w, d) * 0.32;

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        horizontal ? new THREE.BoxGeometry(len, 0.09, 0.11) : new THREE.BoxGeometry(0.11, 0.09, len),
        steelMat,
      );
      rail.position.set(horizontal ? 0 : side * gauge, 0.09, horizontal ? side * gauge : 0);
      group.add(rail);
    }

    // Instanced wooden sleepers for fast zero-bloat draw call
    const tieCount = Math.min(90, Math.max(8, Math.floor(len / 1.15)));
    const tieGeo = horizontal
      ? new THREE.BoxGeometry(0.24, 0.07, gauge * 2.8)
      : new THREE.BoxGeometry(gauge * 2.8, 0.07, 0.24);
    const ties = new THREE.InstancedMesh(tieGeo, tieMat, tieCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tieCount; i++) {
      const t = -len / 2 + ((i + 0.5) / tieCount) * len;
      dummy.position.set(horizontal ? t : 0, 0.06, horizontal ? 0 : t);
      dummy.updateMatrix();
      ties.setMatrixAt(i, dummy.matrix);
    }
    ties.instanceMatrix.needsUpdate = true;
    group.add(ties);
    return group;
  }

  // 4. SANDBAG BARRICADE
  if (obs.kind === 'sandbag') {
    const bagMat = new THREE.MeshStandardMaterial({
      map: textures.sandbagMap,
      normalMap: textures.sandbagNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      color: 0xd4c29a,
      roughness: 0.92,
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c4128, roughness: 0.88 });
    const horizontal = w >= d;
    const len = horizontal ? w : d;
    const thick = Math.max(0.75, horizontal ? d : w);
    const count = Math.max(3, Math.round(len / 0.85));

    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < count; i++) {
        const bag = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.24, Math.max(0.24, len / count - 0.26), 4, 8),
          bagMat,
        );
        const offset = -len / 2 + (i + 0.5) * (len / count);
        if (horizontal) {
          bag.rotation.z = Math.PI / 2;
          bag.position.set(offset, 0.24 + row * 0.38, (row % 2 === 0 ? -0.1 : 0.1) * thick * 0.3);
        } else {
          bag.rotation.x = Math.PI / 2;
          bag.position.set((row % 2 === 0 ? -0.1 : 0.1) * thick * 0.3, 0.24 + row * 0.38, offset);
        }
        bag.castShadow = true;
        bag.receiveShadow = true;
        group.add(bag);
      }
    }
    for (const end of [-1, 1]) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.05, 6), woodMat);
      if (horizontal) stake.position.set(end * (len / 2 - 0.12), 0.52, 0);
      else stake.position.set(0, 0.52, end * (len / 2 - 0.12));
      group.add(stake);
    }
    return group;
  }

  // 4b. CLIMBABLE 2ND-FLOOR WATCHTOWER / ELEVATED SNIPER BALCONY WITH 3D LADDER
  if (obs.kind === 'tower') {
    const FLOOR2_Y = 3.25;
    const isIndustrial = theme === 'foundry_dusk' || theme === 'verden_night';
    const isConcrete = theme === 'iron_bastion';

    const pillarMat = isIndustrial
      ? new THREE.MeshStandardMaterial({ color: 0x3b3d42, metalness: 0.65, roughness: 0.45 })
      : isConcrete
        ? new THREE.MeshStandardMaterial({ map: textures.concreteMap, roughness: 0.85 })
        : new THREE.MeshStandardMaterial({ color: 0x5c3f26, roughness: 0.86 });

    const deckMat = isIndustrial
      ? new THREE.MeshStandardMaterial({ color: 0x52555c, metalness: 0.55, roughness: 0.55 })
      : isConcrete
        ? new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: 0xbcb6aa, roughness: 0.84 })
        : new THREE.MeshStandardMaterial({ color: 0x85603c, roughness: 0.84 });

    const parapetMat = isConcrete
      ? new THREE.MeshStandardMaterial({ map: textures.concreteMap, color: 0x9b958a, roughness: 0.82 })
      : new THREE.MeshStandardMaterial({
          map: textures.sandbagMap,
          color: isIndustrial ? 0x6f685c : 0xc9b086,
          roughness: 0.88,
        });

    const ladderRailMat = new THREE.MeshStandardMaterial({
      color: isIndustrial ? 0xd9b366 : 0x734b28,
      metalness: isIndustrial ? 0.55 : 0.1,
      roughness: isIndustrial ? 0.38 : 0.82,
    });
    const rungMat = new THREE.MeshStandardMaterial({
      color: 0xe6c373,
      metalness: 0.62,
      roughness: 0.34,
    });

    // 4 Corner Support Pillars + Stone Footings
    const px = Math.max(0.6, w / 2 - 0.24);
    const pz = Math.max(0.6, d / 2 - 0.24);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const footing = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.32, 0.6), deckMat);
        footing.position.set(sx * px, 0.16, sz * pz);
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, FLOOR2_Y, 0.32), pillarMat);
        pillar.position.set(sx * px, FLOOR2_Y / 2, sz * pz);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        group.add(footing, pillar);
      }
    }

    // Horizontal Cross-Beams beneath 2nd-floor deck
    const beamX = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, 0.22), pillarMat);
    for (const sz of [-1, 1]) {
      const b = beamX.clone();
      b.position.set(0, FLOOR2_Y - 0.26, sz * pz);
      group.add(b);
    }
    const beamZ = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, d), pillarMat);
    for (const sx of [-1, 1]) {
      const b = beamZ.clone();
      b.position.set(sx * px, FLOOR2_Y - 0.26, 0);
      group.add(b);
    }

    // 2nd-Floor Platform Deck (top surface sits cleanly at y = FLOOR2_Y = 3.25)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.26, d + 0.22), deckMat);
    deck.position.y = FLOOR2_Y - 0.13;
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    // Waist-High Parapet Cover Walls on the 3 non-ladder sides (open entry on ladderSide!)
    const side = obs.ladderSide ?? 'south';
    const wallH = 0.88;
    const wallY = FLOOR2_Y + wallH / 2;
    if (side !== 'north') {
      const pN = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, wallH, 0.24), parapetMat);
      pN.position.set(0, wallY, -d / 2);
      pN.castShadow = true;
      group.add(pN);
    }
    if (side !== 'south') {
      const pS = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, wallH, 0.24), parapetMat);
      pS.position.set(0, wallY, d / 2);
      pS.castShadow = true;
      group.add(pS);
    }
    if (side !== 'west') {
      const pW = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, d + 0.1), parapetMat);
      pW.position.set(-w / 2, wallY, 0);
      pW.castShadow = true;
      group.add(pW);
    }
    if (side !== 'east') {
      const pE = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, d + 0.1), parapetMat);
      pE.position.set(w / 2, wallY, 0);
      pE.castShadow = true;
      group.add(pE);
    }

    // Prominent 3D Climbable Ladder + Golden Brass Climb Marker Ring at Ladder Base!
    const ladderGroup = new THREE.Group();
    const ladderH = FLOOR2_Y + 0.42;
    for (const rx of [-0.36, 0.36]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, ladderH, 0.1), ladderRailMat);
      rail.position.set(rx, ladderH / 2, 0);
      rail.castShadow = true;
      ladderGroup.add(rail);
    }
    const rungCount = 10;
    for (let i = 0; i < rungCount; i++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.72, 6), rungMat);
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0, 0.3 + i * ((FLOOR2_Y - 0.1) / (rungCount - 1)), 0.02);
      ladderGroup.add(rung);
    }

    // Ground climb indicator beacon ring right at the foot of the ladder
    const ladderRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.96, 24),
      new THREE.MeshBasicMaterial({
        color: 0xf5d68e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    ladderRing.rotation.x = -Math.PI / 2;
    ladderRing.position.set(0, 0.06, 0.85);
    ladderGroup.add(ladderRing);

    // Slight natural outward lean & position on requested ladderSide
    if (side === 'south') {
      ladderGroup.position.set(0, 0, d / 2 + 0.28);
      ladderGroup.rotation.x = -0.11;
    } else if (side === 'north') {
      ladderGroup.position.set(0, 0, -(d / 2 + 0.28));
      ladderGroup.rotation.y = Math.PI;
      ladderGroup.rotation.x = -0.11;
    } else if (side === 'west') {
      ladderGroup.position.set(-(w / 2 + 0.28), 0, 0);
      ladderGroup.rotation.y = -Math.PI / 2;
      ladderGroup.rotation.x = -0.11;
    } else {
      ladderGroup.position.set(w / 2 + 0.28, 0, 0);
      ladderGroup.rotation.y = Math.PI / 2;
      ladderGroup.rotation.x = -0.11;
    }
    group.add(ladderGroup);
    return group;
  }

  // 4c. EXPLOSIVE RED FUEL / AETHERITE BARREL CLUSTER (Shootable & Chain-Explosive!)
  if (obs.kind === 'barrel') {
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xc22b26,
      roughness: 0.38,
      metalness: 0.52,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xf2c64b,
      emissive: 0x6b4708,
      emissiveIntensity: 0.35,
      roughness: 0.42,
      metalness: 0.3,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xff5c1c,
      emissiveIntensity: 0.9,
    });

    const offsets: [number, number, number][] = [
      [-0.42, 0.58, -0.32],
      [0.44, 0.58, -0.22],
      [0.02, 0.58, 0.44],
    ];
    for (const [bx, by, bz] of offsets) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.16, 12), redMat);
      drum.position.set(bx, by, bz);
      drum.castShadow = true;
      drum.receiveShadow = true;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.372, 0.372, 0.24, 12), bandMat);
      stripe.position.set(bx, by + 0.04, bz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 8), capMat);
      cap.position.set(bx + 0.1, by + 0.62, bz);
      group.add(drum, stripe, cap);
    }

    // Subtle crimson hazard outline ring on ground so player spots shootable explosive drums!
    const warnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.18, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff6b38,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    );
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.position.y = 0.05;
    group.add(warnRing);
    return group;
  }

  // 4d. DESTRUCTIBLE MILITARY WOODEN SUPPLY CRATES
  if (obs.kind === 'crate') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a6139, roughness: 0.86 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b3530, metalness: 0.6, roughness: 0.5 });

    const baseW = Math.max(1.1, w * 0.48);
    const baseD = Math.max(1.0, d * 0.82);
    for (const sx of [-0.5, 0.5]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(baseW, 0.92, baseD), woodMat);
      box.position.set(sx * baseW * 1.04, 0.46, 0);
      box.castShadow = true;
      box.receiveShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(baseW + 0.05, 0.12, baseD + 0.05), trimMat);
      band.position.set(sx * baseW * 1.04, 0.72, 0);
      group.add(box, band);
    }
    const topBox = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.92, 0.74, baseD * 0.84), woodMat);
    topBox.position.set(0.06, 1.28, -0.04);
    topBox.rotation.y = 0.16;
    topBox.castShadow = true;
    group.add(topBox);
    return group;
  }

  // 4e. DESTRUCTIBLE TIMBER & BARBED-WIRE FIELD BARRICADE / FENCE
  if (obs.kind === 'fence') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4b2d, roughness: 0.88 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x454a52, metalness: 0.72, roughness: 0.4 });
    const horizontal = w >= d;
    const len = horizontal ? w : d;
    const postCount = Math.max(3, Math.round(len / 1.15));

    for (let i = 0; i < postCount; i++) {
      const off = -len / 2 + (i / Math.max(1, postCount - 1)) * len;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.18), woodMat);
      post.position.set(horizontal ? off : 0, 0.62, horizontal ? 0 : off);
      post.castShadow = true;
      group.add(post);
    }
    for (const py of [0.38, 0.86]) {
      const plank = new THREE.Mesh(
        horizontal ? new THREE.BoxGeometry(len, 0.18, 0.1) : new THREE.BoxGeometry(0.1, 0.18, len),
        woodMat,
      );
      plank.position.set(0, py, 0);
      plank.castShadow = true;
      group.add(plank);
    }
    // Coiled barbed-wire loops along top
    const coils = Math.max(3, Math.round(len / 0.85));
    for (let i = 0; i < coils; i++) {
      const off = -len / 2 + ((i + 0.5) / coils) * len;
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 5, 10), wireMat);
      coil.position.set(horizontal ? off : 0, 1.24, horizontal ? 0 : off);
      if (horizontal) coil.rotation.y = 0.35;
      else coil.rotation.y = Math.PI / 2 + 0.35;
      group.add(coil);
    }
    return group;
  }

  // 5. WALLS (Naval Armored Bulkhead / Airship Rib Wall / Brick Industrial Wall / Fortress Rampart)
  if (obs.kind === 'wall') {
    if (theme === 'naval_dreadnought' || theme === 'sky_airship') {
      const isAir = theme === 'sky_airship';
      const steelWallMat = new THREE.MeshStandardMaterial({
        map: textures.steelImperial,
        normalMap: textures.steelNormal,
        normalScale: new THREE.Vector2(0.9, 0.9),
        color: isAir ? 0x524c48 : 0x5d6a78,
        metalness: 0.68,
        roughness: 0.4,
      });
      const trimWallMat = new THREE.MeshStandardMaterial({
        color: isAir ? 0xd4aa54 : 0x9aa6b0,
        metalness: 0.8,
        roughness: 0.3,
      });
      const height = 2.35;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), steelWallMat);
      body.position.y = height / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.22, d + 0.24), trimWallMat);
      cap.position.y = height + 0.11;
      group.add(body, cap);

      // Naval lifebuoy OR airship pressure gauge & warning light mounted on bulkhead
      const prop = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.12, 8, 14),
        new THREE.MeshStandardMaterial({
          color: isAir ? 0x4ad8ff : 0xd94836,
          emissive: isAir ? 0x169bd9 : 0x000000,
          emissiveIntensity: isAir ? 1.1 : 0,
          roughness: 0.45,
        }),
      );
      prop.position.set(w > d ? 0 : w / 2 + 0.1, height * 0.56, w > d ? d / 2 + 0.1 : 0);
      if (w <= d) prop.rotation.y = Math.PI / 2;
      group.add(prop);
      return group;
    }

    const isFortress = theme === 'iron_bastion';
    const isBrick = theme === 'foundry_dusk';
    const wallMat = new THREE.MeshStandardMaterial({
      map: isFortress ? textures.concreteMap : isBrick ? textures.brickMap : textures.stoneMap,
      normalMap: isFortress ? null : isBrick ? textures.brickNormal : textures.stoneNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.84,
    });
    const height = isFortress ? 3.1 : 2.1;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), wallMat);
    body.position.y = height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const coping = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.28, d + 0.28), wallMat);
    coping.position.y = height + 0.14;
    group.add(coping);

    if (isFortress) {
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x383a3f, metalness: 0.7, roughness: 0.4 });
      const ribCount = Math.max(2, Math.floor(Math.max(w, d) / 2.6));
      for (let i = 0; i < ribCount; i++) {
        const off = -Math.max(w, d) / 2 + ((i + 0.5) / ribCount) * Math.max(w, d);
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.65, 0.9), wallMat);
        merlon.position.set(w >= d ? off : 0, height + 0.55, w >= d ? 0 : off);
        const buttress = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, height * 0.72, 0.26), steelMat);
        buttress.position.set(w >= d ? off : 0, height * 0.36, w >= d ? 0 : off);
        group.add(merlon, buttress);
      }
    }
    return group;
  }

  // 6. TRENCH
  if (obs.kind === 'trench') {
    const dirtMat = new THREE.MeshStandardMaterial({ color: 0x4c3b2c, roughness: 0.95 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4e34, roughness: 0.86 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), dirtMat);
    pad.position.y = 0.02;
    pad.receiveShadow = true;
    group.add(pad);

    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.32, 0.28), woodMat);
      rim.position.set(0, 0.16, side * (d / 2));
      group.add(rim);
    }
    return group;
  }

  // 7. TALL GRASS / WILDFLOWERS / FROSTED BRUSH
  if (obs.kind === 'grass') {
    const isSnow = theme === 'alpine_snow';
    const isRuins = theme === 'aether_ruins';
    const meadowMat = new THREE.MeshStandardMaterial({
      color: isSnow
        ? 0xb8ccd9
        : isRuins
          ? 0x456b73
          : theme === 'verden_night'
            ? 0x2f4b48
            : 0x4c6e38,
      roughness: 0.92,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), meadowMat);
    base.position.y = 0.025;
    base.receiveShadow = true;
    group.add(base);

    const tuftGeo = new THREE.ConeGeometry(0.26, 0.95, 5);
    const tuftMat = new THREE.MeshStandardMaterial({
      color: isSnow
        ? 0xd9e8f2
        : isRuins
          ? 0x52a8ba
          : theme === 'verden_night'
            ? 0x3e665c
            : 0x5f8640,
      roughness: 0.88,
    });
    const cols = Math.max(2, Math.floor(w / 1.4));
    const rows = Math.max(2, Math.floor(d / 1.4));
    for (let ix = 0; ix < cols; ix++) {
      for (let iz = 0; iz < rows; iz++) {
        const tuft = new THREE.Mesh(tuftGeo, tuftMat);
        tuft.position.set(
          -w / 2 + ((ix + 0.5) / cols) * w,
          0.46,
          -d / 2 + ((iz + 0.5) / rows) * d,
        );
        group.add(tuft);
      }
    }
    return group;
  }

  // 8. ENTERABLE HOLLOW MULTI-STORY BUILDINGS (Cutaway Roof & 2nd Floor + Real Open Doorway & Windows!)
  const label = obs.label ?? '';
  if (obs.kind === 'building' && obs.enterable && !label.includes('Мельница')) {
    const floors = Math.max(1, Math.min(2, obs.floors ?? (obs.isWooden ? 1 : 2)));
    const doorSide = obs.doorSide ?? 'south';
    const isNaval = theme === 'naval_dreadnought';
    const isAirship = theme === 'sky_airship';
    const isFoundry = theme === 'foundry_dusk';
    const isImperialCap = theme === 'eisengrad_capital';
    const isOsthaven = theme === 'osthaven_urban';
    const isWood = Boolean(obs.isWooden);
    const seedVal = Math.abs(Math.round(obs.x * 13 + obs.y * 7));

    const wallH1 = INTERIOR_FLOOR_METERS; // 3.8m (1.73 H) Floor 1 height
    const wallH2 = WORLD_SCALE.architecture.enterableFloor2M; // 3.6m (1.64 H) Floor 2 height
    const wallT = 0.36;
    const doorW = Math.min(3.5, Math.max(WORLD_SCALE.architecture.enterableDoorWidthM, Math.min(w, d) * 0.4));
    const doorH = WORLD_SCALE.architecture.enterableDoorHeightM; // 2.72m (1.24 H)

    const extWallMat = isNaval
      ? new THREE.MeshStandardMaterial({
          map: textures.steelImperial,
          color: 0x5c6b79,
          metalness: 0.62,
          roughness: 0.42,
        })
      : isAirship
        ? new THREE.MeshStandardMaterial({
            map: textures.steelImperial,
            color: 0x4d4744,
            metalness: 0.7,
            roughness: 0.38,
          })
        : isWood
          ? new THREE.MeshStandardMaterial({ color: 0x875c36, roughness: 0.88 })
          : isFoundry || (isOsthaven && seedVal % 2 === 0)
            ? new THREE.MeshStandardMaterial({ map: textures.brickMap, roughness: 0.84 })
            : new THREE.MeshStandardMaterial({
                map: isImperialCap ? textures.concreteMap : textures.stoneMap,
                color: isImperialCap
                  ? 0x6a696d
                  : theme === 'alpine_snow'
                    ? 0xd6d2c8
                    : theme === 'aether_ruins'
                      ? 0x738582
                      : [0xd9ccb2, 0xcbb797, 0xdec4a1][seedVal % 3],
                roughness: 0.82,
              });

    const interiorFloorMat = new THREE.MeshStandardMaterial({
      color: isNaval || isAirship ? 0x6e6456 : 0x9c7b55,
      roughness: 0.84,
      metalness: isNaval || isAirship ? 0.25 : 0.04,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isAirship ? 0xd9ae54 : isNaval ? 0xcad4de : isWood ? 0x52341c : 0xe5d8bc,
      metalness: isAirship || isNaval ? 0.74 : 0.08,
      roughness: isAirship || isNaval ? 0.32 : 0.78,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: isAirship ? 0xd4aa52 : isNaval ? 0x2e3640 : 0x4c331e,
      roughness: 0.74,
      metalness: isAirship || isNaval ? 0.55 : 0.08,
    });
    const roofMat = isNaval
      ? new THREE.MeshStandardMaterial({ map: textures.steelImperial, color: 0x3b444f, metalness: 0.68, roughness: 0.4 })
      : isAirship
        ? new THREE.MeshStandardMaterial({ color: 0xd9ad56, metalness: 0.78, roughness: 0.3 })
        : new THREE.MeshStandardMaterial({
            map: textures.roofTileMap,
            color: isImperialCap
              ? 0x2e343e
              : isWood
                ? 0x6b4228
                : [0xa95443, 0x8e4c3d, 0x4f5a64][seedVal % 3],
            roughness: 0.74,
          });

    // Helper: builds one exterior wall segment along X (width = len) with either a central open DOOR or open WINDOW embrasures
    const buildWallWithOpening = (
      len: number,
      wallH: number,
      hasDoor: boolean,
    ): THREE.Group => {
      const wg = new THREE.Group();
      if (hasDoor) {
        const sideW = Math.max(0.45, (len - doorW) * 0.5);
        for (const sx of [-1, 1]) {
          const seg = new THREE.Mesh(new THREE.BoxGeometry(sideW, wallH, wallT), extWallMat);
          seg.position.set(sx * (doorW * 0.5 + sideW * 0.5), wallH / 2, 0);
          seg.castShadow = true;
          seg.receiveShadow = true;
          wg.add(seg);
        }
        // Wall lintel above open doorway
        const lintelH = Math.max(0.35, wallH - doorH);
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.1, lintelH, wallT), extWallMat);
        lintel.position.set(0, doorH + lintelH / 2, 0);
        lintel.castShadow = true;
        wg.add(lintel);

        // Framed wooden/brass door jambs & header beam
        for (const sx of [-1, 1]) {
          const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.18, doorH, wallT + 0.14), frameMat);
          jamb.position.set(sx * (doorW * 0.5), doorH / 2, 0);
          wg.add(jamb);
        }
        const header = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.36, 0.2, wallT + 0.18), frameMat);
        header.position.set(0, doorH + 0.06, 0);
        wg.add(header);
      } else {
        // Wall with real open firing window cutout (waist-high sill + side piers + upper header!)
        const winW = Math.min(2.2, len * 0.38);
        const sillH = 1.02;
        const winTop = 2.22;
        const sideW = Math.max(0.4, (len - winW) * 0.5);
        for (const sx of [-1, 1]) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(sideW, wallH, wallT), extWallMat);
          pier.position.set(sx * (winW * 0.5 + sideW * 0.5), wallH / 2, 0);
          pier.castShadow = true;
          pier.receiveShadow = true;
          wg.add(pier);
        }
        const underSill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.06, sillH, wallT), extWallMat);
        underSill.position.set(0, sillH / 2, 0);
        underSill.castShadow = true;
        const overWinH = Math.max(0.3, wallH - winTop);
        const overWin = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.06, overWinH, wallT), extWallMat);
        overWin.position.set(0, winTop + overWinH / 2, 0);
        const sillLedge = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.28, 0.12, wallT + 0.18), trimMat);
        sillLedge.position.set(0, sillH + 0.04, 0);
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, winTop - sillH, 0.1), frameMat);
        mullion.position.set(0, (sillH + winTop) * 0.5, 0);
        wg.add(underSill, overWin, sillLedge, mullion);
      }
      return wg;
    };

    const placeFourWalls = (parent: THREE.Group, wallH: number, yBase: number, allowDoor: boolean) => {
      const wN = buildWallWithOpening(w, wallH, allowDoor && doorSide === 'north');
      wN.position.set(0, yBase, -d / 2 + wallT / 2);
      const wS = buildWallWithOpening(w, wallH, allowDoor && doorSide === 'south');
      wS.position.set(0, yBase, d / 2 - wallT / 2);
      const wW = buildWallWithOpening(d - wallT * 1.4, wallH, allowDoor && doorSide === 'west');
      wW.rotation.y = Math.PI / 2;
      wW.position.set(-w / 2 + wallT / 2, yBase, 0);
      const wE = buildWallWithOpening(d - wallT * 1.4, wallH, allowDoor && doorSide === 'east');
      wE.rotation.y = Math.PI / 2;
      wE.position.set(w / 2 - wallT / 2, yBase, 0);
      parent.add(wN, wS, wW, wE);
    };

    // --- 1. GROUND FLOOR (Always Visible) ---
    const groundFloorGroup = new THREE.Group();
    const floor1 = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.18, d - 0.08), interiorFloorMat);
    floor1.position.y = 0.07;
    floor1.receiveShadow = true;
    groundFloorGroup.add(floor1);

    placeFourWalls(groundFloorGroup, wallH1, 0, true);

    // Corner pilasters for clean architectural silhouette
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.46, wallH1, 0.46), trimMat);
        pilaster.position.set(sx * (w / 2 - 0.14), wallH1 / 2, sz * (d / 2 - 0.14));
        groundFloorGroup.add(pilaster);
      }
    }

    // Furnished Interior Props (tactical table, ammo crates, warm hanging lantern)
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.9), frameMat);
    tableTop.position.set(-w * 0.22, 0.86, -d * 0.2);
    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 0.65), frameMat);
    tableBase.position.set(-w * 0.22, 0.44, -d * 0.2);
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xffa838,
      emissiveIntensity: 1.4,
    });
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), lanternMat);
    lantern.position.set(-w * 0.22, 1.08, -d * 0.2);
    groundFloorGroup.add(tableTop, tableBase, lantern);

    // Interior Staircase connecting Floor 1 -> Floor 2 (for 2-story enterable buildings!)
    if (floors >= 2) {
      const stairCount = 7;
      const stairW = Math.min(1.35, d * 0.28);
      const stairXStart = w * 0.16;
      const stairZ = -d * 0.24;
      for (let s = 0; s < stairCount; s++) {
        const t = (s + 0.5) / stairCount;
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, stairW), frameMat);
        step.position.set(stairXStart + (s - stairCount / 2) * 0.34, 0.28 + t * (wallH1 - 0.36), stairZ);
        groundFloorGroup.add(step);
      }
    }

    // Prominent Amber Entry Threshold Mat & Chevron right outside the open doorway!
    const doorBeaconMat = new THREE.MeshBasicMaterial({
      color: 0xf5d68e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const threshold = new THREE.Mesh(new THREE.PlaneGeometry(doorW * 0.84, 1.15), doorBeaconMat);
    threshold.rotation.x = -Math.PI / 2;
    if (doorSide === 'south') {
      threshold.position.set(0, 0.08, d / 2 + 0.65);
    } else if (doorSide === 'north') {
      threshold.position.set(0, 0.08, -(d / 2 + 0.65));
    } else if (doorSide === 'east') {
      threshold.rotation.z = Math.PI / 2;
      threshold.position.set(w / 2 + 0.65, 0.08, 0);
    } else {
      threshold.rotation.z = Math.PI / 2;
      threshold.position.set(-(w / 2 + 0.65), 0.08, 0);
    }
    groundFloorGroup.add(threshold);
    group.add(groundFloorGroup);

    // --- 2. SECOND FLOOR (Cutaway when unit is on Floor 1; Shown with Roof hidden when on Floor 2!) ---
    const secondFloorGroup = new THREE.Group();
    let roofBaseY = wallH1;
    if (floors >= 2) {
      const floor2Slab = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.2, d - 0.14), interiorFloorMat);
      floor2Slab.position.y = wallH1 + 0.04;
      floor2Slab.receiveShadow = true;
      const midBelt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.22, d + 0.28), trimMat);
      midBelt.position.y = wallH1 + 0.06;
      secondFloorGroup.add(floor2Slab, midBelt);

      placeFourWalls(secondFloorGroup, wallH2, wallH1, false);
      roofBaseY = wallH1 + wallH2;
      group.add(secondFloorGroup);
    }

    // --- 3. ROOF GROUP (Automatically Cut Away When Any Active/Friendly Unit Enters Building!) ---
    const roofGroup = new THREE.Group();
    const topCornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.26, d + 0.36), trimMat);
    topCornice.position.y = roofBaseY + 0.12;
    roofGroup.add(topCornice);

    if (isNaval) {
      // Battleship deckhouse cap with armored twin gun turret or smokestack!
      const capDeck = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.24, d + 0.2), roofMat);
      capDeck.position.y = roofBaseY + 0.28;
      roofGroup.add(capDeck);
      if (label.includes('труба')) {
        for (const fz of [-d * 0.2, d * 0.2]) {
          const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 4.6, 12), roofMat);
          stack.position.set(0, roofBaseY + 2.5, fz);
          roofGroup.add(stack);
        }
      } else {
        const turretHouse = new THREE.Mesh(
          new THREE.CylinderGeometry(Math.min(w, d) * 0.32, Math.min(w, d) * 0.4, 1.6, 10),
          roofMat,
        );
        turretHouse.position.y = roofBaseY + 1.1;
        roofGroup.add(turretHouse);
        for (const bz of [-0.55, 0.55]) {
          const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 5.2, 8), roofMat);
          gun.rotation.z = Math.PI / 2;
          gun.position.set(-2.5, roofBaseY + 1.2, bz);
          roofGroup.add(gun);
        }
      }
    } else if (isAirship) {
      // Airship cabin roof with glowing cyan Aetherite lift core!
      const aetherMat = new THREE.MeshStandardMaterial({
        color: 0x6aefff,
        emissive: 0x1fc4ff,
        emissiveIntensity: 1.5,
        roughness: 0.18,
      });
      const capDeck = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.26, d + 0.2), roofMat);
      capDeck.position.y = roofBaseY + 0.26;
      const coreRad = Math.min(w, d) * 0.26;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(coreRad, coreRad, 2.2, 12), aetherMat);
      core.position.y = roofBaseY + 1.4;
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(coreRad + 0.16, 0.14, 8, 16), roofMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = roofBaseY + 1.4;
      roofGroup.add(capDeck, core, hoop);
    } else {
      // European Mansard / Pitched Terracotta Roof + Brick Chimney!
      const mansardH = isWood ? 1.35 : 1.6;
      const mGeo = new THREE.CylinderGeometry(isWood ? 0.08 : 0.68, 1.0, mansardH, 4);
      mGeo.rotateY(Math.PI / 4);
      const mansard = new THREE.Mesh(mGeo, roofMat);
      mansard.scale.set((w + 0.42) / Math.SQRT2, 1, (d + 0.42) / Math.SQRT2);
      mansard.position.y = roofBaseY + 0.22 + mansardH / 2;
      mansard.castShadow = true;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.45, 0.7), extWallMat);
      chimney.position.set(w * 0.26, roofBaseY + mansardH + 0.45, -d * 0.2);
      roofGroup.add(mansard, chimney);
    }

    group.add(roofGroup);
    group.userData.roofGroup = roofGroup;
    if (floors >= 2) {
      group.userData.secondFloorGroup = secondFloorGroup;
    }
    return group;
  }

  // 8-WOOD. RAMMABLE WOODEN BUILDINGS / TIMBER SHEDS / WOODEN GUARDHOUSES (Tank can smash with physics!)
  if (obs.isWooden && !label.includes('Мельница')) {
    const plankMat = new THREE.MeshStandardMaterial({
      color: 0x875c36,
      roughness: 0.88,
      metalness: 0.04,
    });
    const darkTimberMat = new THREE.MeshStandardMaterial({
      color: 0x54361d,
      roughness: 0.9,
    });
    const shingleMat = new THREE.MeshStandardMaterial({
      color: 0x6b4228,
      roughness: 0.86,
    });
    const isPlatform = label.includes('Платформа');
    const h = isPlatform ? 1.85 : 3.0;

    // Stacked timber plank courses
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plankMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Horizontal timber ribs + corner log posts so players instantly read it as wooden & tank-rammable
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, h + 0.16, 0.28), darkTimberMat);
        post.position.set(sx * (w / 2 - 0.06), h / 2, sz * (d / 2 - 0.06));
        group.add(post);
      }
    }
    const bandCount = isPlatform ? 2 : 3;
    for (let i = 1; i <= bandCount; i++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.12, d + 0.1), darkTimberMat);
      band.position.y = (i / (bandCount + 1)) * h;
      group.add(band);
    }

    if (isPlatform) {
      // Wooden freight deck with timber crates
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.24, d + 0.35), darkTimberMat);
      deck.position.y = h + 0.1;
      group.add(deck);
      for (let i = -1; i <= 1; i++) {
        const cr = new THREE.Mesh(new THREE.BoxGeometry(w * 0.24, 0.85, d * 0.55), plankMat);
        cr.position.set(i * w * 0.28, h + 0.62, 0);
        cr.castShadow = true;
        group.add(cr);
      }
    } else {
      // Pitched wooden shingle roof
      const roofR = Math.hypot(w, d) * 0.55;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(roofR, 1.55, 4), shingleMat);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(w / Math.max(0.5, d), 1, 1);
      roof.position.y = h + 0.76;
      roof.castShadow = true;
      group.add(roof);
    }
    return group;
  }

  // 8-NAVAL: BATTLESHIP DECK GUN TURRETS, ARMORED FUNNELS & CASEMATE SUPERSTRUCTURES!
  if (theme === 'naval_dreadnought') {
    const steelMat = new THREE.MeshStandardMaterial({
      map: textures.steelImperial,
      normalMap: textures.steelNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0x62707e,
      metalness: 0.65,
      roughness: 0.42,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      map: textures.steelImperial,
      color: 0x3b444f,
      metalness: 0.72,
      roughness: 0.38,
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd6ae58, metalness: 0.82, roughness: 0.28 });
    const portholeMat = new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xffb347,
      emissiveIntensity: 0.9,
    });

    const isFunnel = label.includes('труба');
    const h = isFunnel ? 4.8 : 3.2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steelMat);
    base.position.y = h / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    const deckRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.24, d + 0.35), darkMat);
    deckRim.position.y = h + 0.12;
    group.add(base, deckRim);

    if (isFunnel) {
      // Twin massive armored battleship smokestacks + ventilator cowls
      for (const fz of [-d * 0.24, d * 0.24]) {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.85, 6.2, 12), darkMat);
        stack.position.set(0, h + 3.0, fz);
        stack.castShadow = true;
        const redBand = new THREE.Mesh(
          new THREE.CylinderGeometry(1.56, 1.6, 0.9, 12),
          new THREE.MeshStandardMaterial({ color: 0x8a2323, roughness: 0.55 }),
        );
        redBand.position.set(0, h + 4.8, fz);
        group.add(stack, redBand);
      }
    } else {
      // Armored Naval Gun Turret Housing + Twin Long-Range Deck Cannons
      const turretHouse = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, d) * 0.34, Math.min(w, d) * 0.42, 1.9, 10), darkMat);
      turretHouse.position.y = h + 1.05;
      turretHouse.castShadow = true;
      group.add(turretHouse);
      for (const bz of [-0.65, 0.65]) {
        const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.4, 8), darkMat);
        gun.rotation.z = Math.PI / 2;
        gun.position.set(-2.9, h + 1.18, bz);
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.6, 8), brassMat);
        collar.rotation.z = Math.PI / 2;
        collar.position.set(-1.1, h + 1.18, bz);
        group.add(gun, collar);
      }
    }

    // Glowing brass portholes along bulkhead flanks
    const portCount = Math.max(2, Math.floor(w / 3.2));
    for (let i = 0; i < portCount; i++) {
      const px = -w * 0.34 + (i / Math.max(1, portCount - 1)) * w * 0.68;
      for (const sz of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 10), brassMat);
        rim.position.set(px, 1.85, sz * (d / 2 + 0.04));
        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10), portholeMat);
        glass.position.set(px, 1.85, sz * (d / 2 + 0.06));
        if (sz < 0) glass.rotation.y = Math.PI;
        group.add(rim, glass);
      }
    }
    return group;
  }

  // 8-AIRSHIP: COLOSSAL AETHERITE LIFT TURBINES & SKYSHIP REACTOR HOUSINGS!
  if (theme === 'sky_airship') {
    const ironMat = new THREE.MeshStandardMaterial({
      map: textures.steelImperial,
      normalMap: textures.steelNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      color: 0x4b4644,
      metalness: 0.72,
      roughness: 0.38,
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9ad56, metalness: 0.84, roughness: 0.28 });
    const aetherMat = new THREE.MeshStandardMaterial({
      color: 0x6aefff,
      emissive: 0x1fc4ff,
      emissiveIntensity: 1.75,
      roughness: 0.16,
    });

    const isReactor = label.includes('реактор');
    const h = isReactor ? 4.6 : 3.4;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ironMat);
    base.position.y = h / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    const brassCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.32, 0.26, d + 0.32), brassMat);
    brassCap.position.y = h + 0.13;
    group.add(base, brassCap);

    // Glowing Cyan Aetherite Turbine Core Cylinder & Brass Containment Hoops
    const coreRad = Math.min(w, d) * 0.28;
    const coreCyl = new THREE.Mesh(new THREE.CylinderGeometry(coreRad, coreRad, isReactor ? 4.6 : 2.4, 14), aetherMat);
    coreCyl.position.y = h + (isReactor ? 2.2 : 1.2);
    group.add(coreCyl);
    for (let r = 0; r < (isReactor ? 3 : 2); r++) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(coreRad + 0.18, 0.16, 8, 18), brassMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = h + 0.8 + r * 1.35;
      group.add(hoop);
    }

    // Side brass exhaust stacks & glowing conduit strips
    for (const sz of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.28, 0.12), aetherMat);
      strip.position.set(0, 1.7, sz * (d / 2 + 0.05));
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, h + 1.8, 8), brassMat);
      pipe.position.set(w * 0.36, (h + 1.8) / 2, sz * (d / 2 - 0.1));
      group.add(strip, pipe);
    }
    return group;
  }

  // 8a. VERDEN NIGHT: Armored Railway Boxcars & Glowing Aetherite Cargo Tank Car!
  if (theme === 'verden_night' || label.includes('Вагон') || label.includes('Платформа')) {
    const isAetherCar = label.includes('этерит');
    const isFlatbed = label.includes('Платформа');
    const steelMat = new THREE.MeshStandardMaterial({
      map: textures.steelImperial,
      color: isAetherCar ? 0x7b98b8 : 0x8f7f72,
      roughness: 0.48,
      metalness: 0.45,
    });
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x2b2928, metalness: 0.72, roughness: 0.42 });

    // Underframe deck + Bogie Wheels + Buffers
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.45, d * 0.88), chassisMat);
    deck.position.y = 0.82;
    deck.castShadow = true;
    group.add(deck);

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, d * 0.84, 12);
    wheelGeo.rotateX(Math.PI / 2);
    for (const wx of [-w * 0.38, -w * 0.25, w * 0.25, w * 0.38]) {
      const wheel = new THREE.Mesh(wheelGeo, chassisMat);
      wheel.position.set(wx, 0.38, 0);
      group.add(wheel);
    }

    if (isAetherCar) {
      // Glowing Cyan Aetherite Containment Tank Car!
      const tankMat = new THREE.MeshStandardMaterial({
        color: 0x6ae2ff,
        emissive: 0x26b2ff,
        emissiveIntensity: 1.3,
        roughness: 0.22,
      });
      const tankCyl = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.34, d * 0.34, w * 0.78, 14), tankMat);
      tankCyl.rotation.z = Math.PI / 2;
      tankCyl.position.y = 2.05;
      group.add(tankCyl);
      for (const rx of [-w * 0.3, 0, w * 0.3]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(d * 0.36, 0.1, 6, 16), chassisMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(rx, 2.05, 0);
        group.add(ring);
      }
    } else if (isFlatbed) {
      // Armored supply flatbed loaded with timber crates & tarped artillery barrels
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x7a5938, roughness: 0.86 });
      const tarpMat = new THREE.MeshStandardMaterial({ color: 0x4b5e4c, roughness: 0.9 });
      for (let i = -1; i <= 1; i++) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, 1.45, d * 0.68), i === 0 ? tarpMat : crateMat);
        box.position.set(i * w * 0.28, 1.75, 0);
        box.castShadow = true;
        group.add(box);
      }
    } else {
      // Riveted 1936 Armored Boxcar
      const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 2.35, d * 0.84), steelMat);
      body.position.y = 2.15;
      body.castShadow = true;
      body.receiveShadow = true;
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.44, d * 0.46, w * 0.98, 10, 1, false, 0, Math.PI), chassisMat);
      roof.rotation.z = Math.PI / 2;
      roof.rotation.x = -Math.PI / 2;
      roof.scale.set(1, 1, 0.35);
      roof.position.y = 3.32;
      group.add(body, roof);
    }
    return group;
  }

  // 8b. VALLEY BRIDGE: Rotating Alpine Windmill («Мельница»)!
  if (label.includes('Мельница')) {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      color: 0xdccfb4,
      roughness: 0.82,
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.85 });
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xefe3c8, roughness: 0.88, side: THREE.DoubleSide });
    const roofMat = new THREE.MeshStandardMaterial({ map: textures.roofTileMap, color: 0xb86652, roughness: 0.72 });

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.9, 6.2, 8), stoneMat);
    tower.position.y = 3.1;
    tower.castShadow = true;
    tower.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.45, 2.1, 8), roofMat);
    cap.position.y = 7.2;
    cap.castShadow = true;
    group.add(tower, cap);

    // Rotating 4-Blade Windmill Sails (animated inside TacticalScene3D!)
    const hub = new THREE.Group();
    hub.position.set(2.2, 5.4, 0);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.75, 8), woodMat);
    axle.rotation.z = Math.PI / 2;
    hub.add(axle);

    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.x = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.16), woodMat);
      spar.position.y = 1.8;
      const canvas = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.8, 0.78), sailMat);
      canvas.position.set(0.06, 2.05, 0.36);
      arm.add(spar, canvas);
      hub.add(arm);
    }
    group.add(hub);
    group.userData.windmillBlades = hub;
    return group;
  }

  // 8-MODULAR: WORLD_SCALE European Multi-Story Architecture & Landmarks (Shared Cached Resources!)
  if (archResources) {
    const modular = createModularBuildingMesh(obs, theme, archResources, lowDetail);
    if (modular) {
      group.add(modular);
      return group;
    }
  }

  // 8c. FOUNDRY DUSK: Brick Sawtooth Foundry Halls & Glowing Molten Blast Furnace («Доменная печь»)!
  if (theme === 'foundry_dusk') {
    const brickMat = new THREE.MeshStandardMaterial({ map: textures.brickMap, roughness: 0.84 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x35312f, metalness: 0.65, roughness: 0.48 });
    const moltenMat = new THREE.MeshStandardMaterial({
      color: 0xffa84a,
      emissive: 0xff5a1f,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });

    const isFurnace = label.includes('Доменная');
    const h = isFurnace ? 5.6 : 4.2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), brickMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Sawtooth industrial roof ridges
    const ridgeCount = Math.max(2, Math.floor(w / 3.4));
    for (let i = 0; i < ridgeCount; i++) {
      const rx = -w / 2 + ((i + 0.5) / ridgeCount) * w;
      const saw = new THREE.Mesh(new THREE.ConeGeometry((w / ridgeCount) * 0.72, 1.4, 4), ironMat);
      saw.rotation.y = Math.PI / 4;
      saw.position.set(rx, h + 0.65, 0);
      group.add(saw);
    }

    // Tall Industrial Brick Smokestack(s)
    const stackCount = isFurnace ? 2 : 1;
    for (let i = 0; i < stackCount; i++) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.82, 5.8, 10), brickMat);
      stack.position.set(w * 0.25 - i * 2.2, h + 2.4, -d * 0.22);
      stack.castShadow = true;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.22, 10), ironMat);
      ring.position.set(w * 0.25 - i * 2.2, h + 5.1, -d * 0.22);
      group.add(stack, ring);
    }

    // Glowing Furnace Vents / Arched Foundry Windows
    const ventCount = Math.max(2, Math.floor(w / 2.8));
    for (let i = 0; i < ventCount; i++) {
      const vx = -w * 0.34 + (i / Math.max(1, ventCount - 1)) * w * 0.68;
      for (const side of [-1, 1]) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.16), moltenMat);
        vent.position.set(vx, 2.0, side * (d / 2 + 0.02));
        group.add(vent);
      }
    }
    return group;
  }

  // 8u. URBAN CITY QUARTERS (Brül, Osthaven, Eisengrad): Multi-Story European City Blocks!
  if (theme === 'brul_city' || theme === 'osthaven_urban' || theme === 'eisengrad_capital') {
    const isImperialCap = theme === 'eisengrad_capital';
    const isOsthaven = theme === 'osthaven_urban';
    const seedVal = Math.abs(Math.round(obs.x * 13 + obs.y * 7));
    const stories = isImperialCap ? 3 : seedVal % 2 === 0 ? 3 : 2;
    const h = stories * 2.25;

    const facadeColors = isImperialCap
      ? [0x585a62, 0x6b6763, 0x7a7670]
      : isOsthaven
        ? [0x8b6754, 0x766e66, 0x9b8772]
        : [0xd9ccb2, 0xcbb797, 0xdec4a1, 0xc3b9a8];
    const roofColors = isImperialCap
      ? [0x2a2f38, 0x363b45]
      : isOsthaven
        ? [0x4c4846, 0x6b453c]
        : [0xa95443, 0x8e4c3d, 0x49535c];

    const wallMat = new THREE.MeshStandardMaterial({
      map: isOsthaven && seedVal % 3 === 0 ? textures.brickMap : textures.stoneMap,
      normalMap: isOsthaven && seedVal % 3 === 0 ? textures.brickNormal : textures.stoneNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      color: facadeColors[seedVal % facadeColors.length],
      roughness: 0.82,
    });
    const plinthMat = new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      color: isImperialCap ? 0x3b3c40 : 0x7d7467,
      roughness: 0.86,
    });
    const corniceMat = new THREE.MeshStandardMaterial({
      color: isImperialCap ? 0xb8ad96 : 0xe8dcc2,
      roughness: 0.78,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      map: textures.roofTileMap,
      color: roofColors[seedVal % roofColors.length],
      roughness: 0.74,
    });
    const litWindowMat = new THREE.MeshStandardMaterial({
      color: isImperialCap ? 0xffd58a : 0xffe4a8,
      emissive: isImperialCap ? 0xd9862b : 0xc88a38,
      emissiveIntensity: isImperialCap ? 0.85 : 0.42,
      roughness: 0.25,
    });
    const darkWindowMat = new THREE.MeshStandardMaterial({
      color: 0x2a3b4a,
      roughness: 0.2,
      metalness: 0.4,
    });

    // Ground-floor stone plinth + shopfront arcade
    const plinthH = 1.65;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, plinthH, d + 0.2), plinthMat);
    plinth.position.y = plinthH / 2;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    // Main multi-story townhouse / ministry facade
    const upperH = h - plinthH;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, upperH, d), wallMat);
    body.position.y = plinthH + upperH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Molded floor belt & roofline stone cornice
    const midBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.2, d + 0.24), corniceMat);
    midBand.position.y = plinthH + 0.08;
    const topCornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.26, d + 0.36), corniceMat);
    topCornice.position.y = h + 0.1;
    group.add(midBand, topCornice);

    // European mansard or pitched terracotta roof + chimney stacks (geometry rotated before scaling for exact rectangular eaves!)
    if (isImperialCap || seedVal % 2 === 0) {
      const mansardH = 1.45;
      const mGeo = new THREE.CylinderGeometry(0.72, 1.0, mansardH, 4);
      mGeo.rotateY(Math.PI / 4);
      const mansard = new THREE.Mesh(mGeo, roofMat);
      mansard.scale.set((w + 0.38) / Math.SQRT2, 1, (d + 0.38) / Math.SQRT2);
      mansard.position.y = h + 0.2 + mansardH / 2;
      mansard.castShadow = true;
      group.add(mansard);
    } else {
      const rGeo = new THREE.ConeGeometry(1.0, 2.0, 4);
      rGeo.rotateY(Math.PI / 4);
      const roof = new THREE.Mesh(rGeo, roofMat);
      roof.scale.set((w + 0.42) / Math.SQRT2, 1, (d + 0.42) / Math.SQRT2);
      roof.position.y = h + 1.15;
      roof.castShadow = true;
      group.add(roof);
    }

    // Twin brick chimney stacks
    for (const cx of [-w * 0.24, w * 0.24]) {
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.85, 0.62), plinthMat);
      chim.position.set(cx, h + 1.45, -d * 0.15);
      group.add(chim);
    }

    // Multi-story grid of European tall windows on North & South faces
    const winCols = Math.max(2, Math.min(5, Math.floor(w / 1.85)));
    for (let fl = 0; fl < stories; fl++) {
      const wy = fl === 0 ? 0.95 : plinthH + 0.95 + (fl - 1) * 2.1;
      for (let i = 0; i < winCols; i++) {
        const wx = -w * 0.36 + (winCols === 1 ? w * 0.36 : (i / (winCols - 1)) * w * 0.72);
        const isLit = (seedVal + fl * 3 + i) % 3 === 0;
        for (const side of [-1, 1]) {
          const pane = new THREE.Mesh(
            new THREE.BoxGeometry(0.68, fl === 0 ? 1.05 : 1.15, 0.14),
            isLit ? litWindowMat : darkWindowMat,
          );
          pane.position.set(wx, wy, side * (d / 2 + 0.04));
          const sill = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.24), corniceMat);
          sill.position.set(wx, wy - 0.6, side * (d / 2 + 0.08));
          group.add(pane, sill);
        }
      }
    }

    // Ground-floor shopfront canopy awning (Brül / Osthaven) or Imperial crimson banner (Eisengrad)
    if (isImperialCap) {
      const bannerMat = new THREE.MeshStandardMaterial({ color: 0x991c22, roughness: 0.72 });
      for (const side of [-1, 1]) {
        const banner = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.8, 0.1), bannerMat);
        banner.position.set(0, h * 0.56, side * (d / 2 + 0.12));
        group.add(banner);
      }
    } else {
      const awningMat = new THREE.MeshStandardMaterial({
        color: seedVal % 2 === 0 ? 0x2b5078 : 0x8f362c,
        roughness: 0.85,
      });
      for (const side of [-1, 1]) {
        const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.14, 0.78), awningMat);
        awning.position.set(0, plinthH - 0.1, side * (d / 2 + 0.32));
        awning.rotation.x = side * 0.28;
        group.add(awning);
      }
    }
    return group;
  }

  // 8h. HARBOR COAST: Stone Maritime Warehouses & Coastal Port Depots
  if (theme === 'harbor_coast') {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      color: 0xc2bcb0,
      roughness: 0.84,
    });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x3b4d5c, roughness: 0.74 });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c4128, roughness: 0.86 });
    const h = 3.8;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stoneMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    const hGeo = new THREE.ConeGeometry(1.0, 1.85, 4);
    hGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(hGeo, slateMat);
    roof.scale.set((w + 0.4) / Math.SQRT2, 1, (d + 0.4) / Math.SQRT2);
    roof.position.y = h + 0.9;
    roof.castShadow = true;
    const door = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.6, w * 0.45), 2.3, d + 0.14), timberMat);
    door.position.y = 1.15;
    group.add(body, roof, door);
    return group;
  }

  // 8s. ALPINE SNOW: Snow-Capped Mountain Chalets & Bunkers
  if (theme === 'alpine_snow') {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      color: 0xbcb8b0,
      roughness: 0.84,
    });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xedf4fa, roughness: 0.72 });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x583c26, roughness: 0.86 });
    const h = 3.4;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stoneMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    const sGeo = new THREE.ConeGeometry(1.0, 2.15, 4);
    sGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(sGeo, snowMat);
    roof.scale.set((w + 0.45) / Math.SQRT2, 1, (d + 0.45) / Math.SQRT2);
    roof.position.y = h + 1.05;
    roof.castShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.25, d + 0.25), timberMat);
    trim.position.y = h;
    group.add(body, trim, roof);
    return group;
  }

  // 8ar. AETHER RUINS: Ancient Carved Sanctuaries with Glowing Cyan Aetherite Crystals!
  if (theme === 'aether_ruins') {
    const ruinMat = new THREE.MeshStandardMaterial({
      map: textures.stoneMap,
      color: 0x9aa4ab,
      roughness: 0.82,
    });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x76eeff,
      emissive: 0x20b8f0,
      emissiveIntensity: 1.55,
      roughness: 0.2,
    });
    const h = 3.8;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.65, d + 0.4), ruinMat);
    plinth.position.y = 0.32;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, h, d * 0.92), ruinMat);
    body.position.y = 0.65 + h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(plinth, body);

    // Fluted corner pillars + glowing protruding Aetherite crystal shards
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, h + 1.1, 8), ruinMat);
        pillar.position.set(sx * (w * 0.46), 0.65 + (h + 1.1) / 2, sz * (d * 0.46));
        group.add(pillar);
      }
    }
    for (let i = 0; i < 3; i++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.65 + (i % 2) * 0.25, 0), crystalMat);
      shard.scale.set(0.55, 1.9, 0.55);
      shard.position.set((i - 1) * (w * 0.24), h + 1.25, 0);
      shard.rotation.z = (i - 1) * 0.25;
      group.add(shard);
    }
    return group;
  }

  // 8d. IRON BASTION: Reinforced Concrete Pillbox Bunker («ДоТ»)!
  if (theme === 'iron_bastion') {
    const concMat = new THREE.MeshStandardMaterial({ map: textures.concreteMap, roughness: 0.85 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x2d3034, metalness: 0.75, roughness: 0.36 });
    const slitMat = new THREE.MeshStandardMaterial({
      color: 0x1a1514,
      emissive: 0x8f221c,
      emissiveIntensity: 0.45,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 2.8, d), concMat);
    base.position.y = 1.4;
    base.castShadow = true;
    base.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.65, 0.72, d + 0.65), concMat);
    cap.position.y = 3.1;
    cap.castShadow = true;
    const embrasure = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.38, d * 0.62), slitMat);
    embrasure.position.y = 2.15;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * 0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), steelMat);
    dome.position.y = 3.45;
    group.add(base, cap, embrasure, dome);
    return group;
  }

  // 8e. DEFAULT VALLEY BRIDGE: Timber-Framed Alpine Guardhouse Cottage
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.07,
    color: 0xdcd0b6,
    roughness: 0.82,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roofTileMap,
    color: 0xc97b68,
    roughness: 0.72,
  });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x543a24, roughness: 0.86 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x3b536b,
    roughness: 0.22,
    metalness: 0.35,
  });

  const height = 3.5;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.48, d + 0.35), wallMat);
  plinth.position.y = 0.24;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), wallMat);
  walls.position.y = 0.48 + height / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  const roofRadius = Math.hypot(w, d) * 0.56;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(roofRadius, 2.0, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(w / Math.max(0.5, d), 1, 1);
  roof.position.y = 0.48 + height + 0.96;
  roof.castShadow = true;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 0.75), wallMat);
  chimney.position.set(w * 0.25, 0.48 + height + 0.82, -d * 0.2);

  // Corner timber framing beams
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, height, 0.22), timberMat);
      beam.position.set(sx * (w / 2), 0.48 + height / 2, sz * (d / 2));
      group.add(beam);
    }
  }
  const winCount = Math.max(1, Math.min(3, Math.floor(w / 2.6)));
  for (let i = 0; i < winCount; i++) {
    const wx = -w * 0.32 + (winCount === 1 ? w * 0.32 : (i / (winCount - 1)) * w * 0.64);
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.96, 0.14), windowMat);
      win.position.set(wx, 2.1, side * (d / 2 + 0.02));
      group.add(win);
    }
  }
  group.add(plinth, walls, roof, chimney);
  return group;
}

/**
 * Procedural heraldic faction crest banner texture (Ardenna, Empire of Kronos, Western Trade Federation)
 * applied to 3D base camp flags and HQ plaques so warring factions are unmistakable on every map.
 */
export function createFactionCrestTexture(nation: NationId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (nation === 'ardenna') {
    // Royal Azure & White Split Heraldic Banner with Edelweiss Star, Gold Crown & Crossed Swords
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#163B6B');
    grad.addColorStop(0.55, '#205591');
    grad.addColorStop(1, '#123057');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Gold border trim & diagonal stripe
    ctx.strokeStyle = '#DFB968';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 488, 232);
    ctx.fillStyle = 'rgba(244, 238, 224, 0.14)';
    ctx.fillRect(0, 102, 512, 52);

    // Crossed Silver Swords behind shield
    ctx.strokeStyle = '#D9E4F0';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(174, 212);
    ctx.lineTo(338, 46);
    ctx.moveTo(338, 212);
    ctx.lineTo(174, 46);
    ctx.stroke();

    // Central Azure & Gold Shield
    ctx.beginPath();
    ctx.moveTo(206, 56);
    ctx.lineTo(306, 56);
    ctx.lineTo(306, 138);
    ctx.quadraticCurveTo(306, 194, 256, 214);
    ctx.quadraticCurveTo(206, 194, 206, 138);
    ctx.closePath();
    ctx.fillStyle = '#173A69';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#E8C574';
    ctx.stroke();

    // 8-Petal White Edelweiss Star
    ctx.save();
    ctx.translate(256, 132);
    ctx.fillStyle = '#F7F3E6';
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      ctx.beginPath();
      ctx.ellipse(0, -25, 8.5, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#E8B84B';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Royal Gold Crown above shield
    ctx.fillStyle = '#E8C574';
    ctx.beginPath();
    ctx.moveTo(222, 52);
    ctx.lineTo(228, 28);
    ctx.lineTo(244, 42);
    ctx.lineTo(256, 22);
    ctx.lineTo(268, 42);
    ctx.lineTo(284, 28);
    ctx.lineTo(290, 52);
    ctx.closePath();
    ctx.fill();
  } else if (nation === 'imperial') {
    // Obsidian-Crimson Imperial Banner with Double-Headed Iron Eagle & Brass Gear
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#5E1114');
    grad.addColorStop(0.5, '#9E2124');
    grad.addColorStop(1, '#4A0D10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Charcoal iron band + double crimson-gold trim
    ctx.fillStyle = 'rgba(20, 17, 18, 0.45)';
    ctx.fillRect(0, 0, 512, 34);
    ctx.fillRect(0, 222, 512, 34);
    ctx.strokeStyle = '#D4A54D';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 488, 232);

    // Brass Industrial Gear behind Eagle
    ctx.save();
    ctx.translate(256, 128);
    ctx.fillStyle = '#D4A54D';
    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 6);
      ctx.fillRect(-7, -74, 14, 18);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fillStyle = '#221E20';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#D4A54D';
    ctx.stroke();

    // Stylized Double-Headed Iron Eagle Silhouette
    ctx.fillStyle = '#E5DFD2';
    // Outspread wings
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(-96, -46);
    ctx.lineTo(-78, -8);
    ctx.lineTo(-92, 16);
    ctx.lineTo(-50, 24);
    ctx.lineTo(0, 52);
    ctx.lineTo(50, 24);
    ctx.lineTo(92, 16);
    ctx.lineTo(78, -8);
    ctx.lineTo(96, -46);
    ctx.closePath();
    ctx.fill();

    // Twin Eagle Heads
    ctx.beginPath();
    ctx.arc(-18, -32, 13, 0, Math.PI * 2);
    ctx.arc(18, -32, 13, 0, Math.PI * 2);
    ctx.fill();
    // Crimson Chest Diamond
    ctx.fillStyle = '#CC2929';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(15, 6);
    ctx.lineTo(0, 28);
    ctx.lineTo(-15, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    // Western Trade Federation: Emerald & Gold Scales + Anchor
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#124234');
    grad.addColorStop(0.5, '#1D614B');
    grad.addColorStop(1, '#0F362B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#E2BC6B';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 488, 232);

    ctx.save();
    ctx.translate(256, 128);
    ctx.strokeStyle = '#E8C574';
    ctx.fillStyle = '#E8C574';
    ctx.lineWidth = 8;
    // Anchor stem + crossbar
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(0, 56);
    ctx.moveTo(-64, -22);
    ctx.lineTo(64, -22);
    ctx.stroke();
    // Bottom anchor arc
    ctx.beginPath();
    ctx.arc(0, 24, 42, 0.25, Math.PI - 0.25);
    ctx.stroke();
    // Balance scale pans
    ctx.beginPath();
    ctx.arc(-64, 16, 18, 0, Math.PI);
    ctx.arc(64, 16, 18, 0, Math.PI);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Detailed 3D Military Base Camp (Player Base «База Арденны» & Enemy Base «База Империи»):
 * Features reinforced command pad, faction HQ tent/armored shelter, heraldic crest plaque,
 * field radio & supply crates, tall waving crest banner flagpole, and dual perimeter + capture-hold rings.
 */
export function createCampFlagModel(
  campId: string,
  owner: Faction,
  isObjective: boolean,
  radiusWorld: number,
): { group: THREE.Group; flagMesh: THREE.Mesh; ringMesh: THREE.Mesh; progressRing: THREE.Mesh } {
  const group = new THREE.Group();
  const radius = radiusWorld * BATTLE_SCALE;
  const isArdenna = owner === 'ardenna';

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xd4ae62, metalness: 0.72, roughness: 0.28 });
  const padMat = new THREE.MeshStandardMaterial({
    color: isArdenna ? 0x626a70 : 0x5c524d,
    roughness: 0.88,
  });
  const tentMat = new THREE.MeshStandardMaterial({
    color: isArdenna ? 0x264b73 : 0x5e2524,
    roughness: 0.82,
  });
  const roofTrimMat = new THREE.MeshStandardMaterial({
    color: isArdenna ? 0xdcb66a : 0xc4483e,
    roughness: 0.5,
    metalness: 0.4,
  });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x7a5735, roughness: 0.86 });
  const crestTex = createFactionCrestTexture(owner);
  const flagMat = new THREE.MeshStandardMaterial({
    map: crestTex,
    color: 0xffffff,
    emissive: isArdenna ? 0x0b223d : 0x330a0a,
    emissiveIntensity: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.55,
  });

  // Ground tactical command pad
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.84, radius * 0.88, 0.08, 24),
    padMat,
  );
  pad.position.y = 0.04;
  pad.receiveShadow = true;
  group.add(pad);

  // Command HQ Tent / Armored Field Bunker parked on the back edge of the base pad
  const backDir = isArdenna ? -1 : 1;
  const hqGroup = new THREE.Group();
  hqGroup.position.set(backDir * (radius * 0.42), 0.08, -radius * 0.32);

  const hqBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 1.6), tentMat);
  hqBody.position.y = 0.68;
  hqBody.castShadow = true;
  hqBody.receiveShadow = true;
  const hqRoof = new THREE.Mesh(new THREE.ConeGeometry(1.62, 0.72, 4), roofTrimMat);
  hqRoof.rotation.y = Math.PI / 4;
  hqRoof.scale.set(1.1, 1, 0.85);
  hqRoof.position.y = 1.68;
  hqRoof.castShadow = true;
  const radioMast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.5, 6), poleMat);
  radioMast.position.set(-0.7, 2.0, -0.45);
  hqGroup.add(hqBody, hqRoof, radioMast);

  // Supply crates beside the HQ shelter
  const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.56), crateMat);
  crateA.position.set(1.38, 0.26, 0.25);
  crateA.castShadow = true;
  const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.48), crateMat);
  crateB.position.set(1.35, 0.72, 0.2);
  crateB.rotation.y = 0.24;
  hqGroup.add(crateA, crateB);
  group.add(hqGroup);

  // Central Flag Pedestal + Tall Flagpole + Waving Banner
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 0.36, 8), padMat);
  base.position.y = 0.2;
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.3, 8), poleMat);
  pole.position.y = 2.15;
  pole.castShadow = true;
  group.add(pole);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), poleMat);
  finial.position.y = 4.35;
  group.add(finial);

  const flagGeo = new THREE.PlaneGeometry(1.75, 0.92, 6, 2);
  flagGeo.translate(0.87, 0, 0);
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0.05, 3.72, 0);
  flagMesh.castShadow = true;
  group.add(flagMesh);

  // Outer Base Zone Perimeter Ring
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.32, radius, 44),
    new THREE.MeshBasicMaterial({
      color: isArdenna ? 0x4ca2e6 : isObjective ? 0xf0be54 : 0xd94842,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.08;
  ringMesh.renderOrder = 2;
  group.add(ringMesh);

  // Inner Glowing Capture-Hold Progress Ring (lights up when base is being held for 2-turn capture!)
  const progressRing = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.62, radius * 0.78, 36),
    new THREE.MeshBasicMaterial({
      color: 0xf7d164,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }),
  );
  progressRing.rotation.x = -Math.PI / 2;
  progressRing.position.y = 0.095;
  progressRing.renderOrder = 3;
  group.add(progressRing);

  group.userData = { campId };
  return { group, flagMesh, ringMesh, progressRing };
}

/**
 * 3D Armed Ground Landmine with pulsing LED indicator and subtle danger ring.
 */
export function createMineModel(mineId: string, ownerFaction: Faction): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: ownerFaction === 'ardenna' ? 0x3b4d5e : 0x523434,
    metalness: 0.65,
    roughness: 0.42,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xc9a35a,
    metalness: 0.72,
    roughness: 0.34,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xff5a4f,
    emissive: 0xff2a1f,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.16, 10), bodyMat);
  disc.position.y = 0.08;
  disc.castShadow = true;
  group.add(disc);

  const spider = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.07, 8), plateMat);
  spider.position.y = 0.18;
  group.add(spider);

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), ledMat);
  led.position.y = 0.24;
  group.add(led);

  const dangerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.45, 1.68, 24),
    new THREE.MeshBasicMaterial({
      color: ownerFaction === 'ardenna' ? 0xf2a74b : 0xe84c42,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  dangerRing.rotation.x = -Math.PI / 2;
  dangerRing.position.y = 0.04;
  group.add(dangerRing);

  group.userData = { mineId, ledMesh: led };
  return group;
}

/**
 * 3D Hidden Map Secret Cache (Aether Crystal Canister, Brass Supply Chest, Sealed Recon Dispatch, Relic Shrine).
 * Pivoted at ground bottom-center with a warm pulsing ring & hovering beacon crystal so attentive scouts spot it.
 */
export function createSecretCacheModel(secretId: string, kind: SecretKind): THREE.Group {
  const group = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdcb660,
    metalness: 0.78,
    roughness: 0.28,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: kind === 'intel_dossier' ? 0x2f3c4e : 0x5c3e24,
    roughness: 0.78,
  });
  const crystalColor =
    kind === 'aether_cache'
      ? 0x4fd2ff
      : kind === 'intel_dossier'
        ? 0xf7d060
        : kind === 'prototype_crate'
          ? 0x69e89c
          : 0xffb84d;

  const crystalMat = new THREE.MeshStandardMaterial({
    color: crystalColor,
    emissive: crystalColor,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.25,
  });

  if (kind === 'aether_cache') {
    // Glowing Aetherite Fuel Cell Canister
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.22, 10), brassMat);
    base.position.y = 0.11;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.68, 10), crystalMat);
    core.position.y = 0.56;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.16, 10), brassMat);
    cap.position.y = 0.96;
    group.add(base, core, cap);
  } else {
    // Ornate Brass-Bound Tactical Chest / Sealed Field Case
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 0.62), darkWoodMat);
    chest.position.y = 0.26;
    chest.castShadow = true;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.66), brassMat);
    lid.position.y = 0.56;
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.08), brassMat);
    clasp.position.set(0, 0.46, 0.33);
    group.add(chest, lid, clasp);
  }

  // Hovering Golden/Aether Octahedron Beacon
  const hoverCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat);
  hoverCrystal.position.y = 1.48;
  group.add(hoverCrystal);

  // Subtle Ground Shimmer Ring
  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.02, 24),
    new THREE.MeshBasicMaterial({
      color: crystalColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.06;
  group.add(glowRing);

  group.userData = { secretId, hoverCrystal, glowRing };
  return group;
}

/**
 * Distinct Biome Perimeter & Environmental Storytelling Setpieces for all 4 Chapters:
 * - valley_bridge: Instanced alpine pines, autumn birches, rocky boulders & meadow wildflowers.
 * - foundry_dusk: Industrial brick smokestacks, steel factory silos, coal mounds & warm furnace lamps.
 * - verden_night: Station lamp posts with warm glowing amber cones, railway signal semaphores & dark pine silhouettes.
 * - iron_bastion: Jagged volcanic crags, steel anti-tank Czech hedgehogs & fortress watchtowers with crimson searchlights!
 */
export function createScenicPerimeterTrees(
  mapWidth: number,
  mapHeight: number,
  theme: MissionConfig['theme'],
): THREE.Group {
  const group = new THREE.Group();
  const halfW = (mapWidth * BATTLE_SCALE) / 2;
  const halfH = (mapHeight * BATTLE_SCALE) / 2;

  // Naval battleship & Sky airship have dedicated full animated 3D worlds in environments.ts
  if (theme === 'naval_dreadnought' || theme === 'sky_airship') {
    return group;
  }

  const seedMap: Record<MissionConfig['theme'], number> = {
    valley_bridge: 7711,
    brul_city: 5119,
    foundry_dusk: 4421,
    harbor_coast: 6183,
    verden_night: 9903,
    alpine_snow: 8123,
    osthaven_urban: 3347,
    aether_ruins: 2297,
    iron_bastion: 1317,
    eisengrad_capital: 9011,
    naval_dreadnought: 7111,
    sky_airship: 8111,
  };
  let s = seedMap[theme] ?? 7711;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };

  // --- URBAN CITY QUARTERS PERIMETER SKYLINE (Brül, Osthaven, Eisengrad) ---
  if (theme === 'brul_city' || theme === 'osthaven_urban' || theme === 'eisengrad_capital') {
    const isCap = theme === 'eisengrad_capital';
    const isOst = theme === 'osthaven_urban';
    const wallPalette = isCap
      ? [0x4c4e56, 0x5c5a57, 0x69645e]
      : isOst
        ? [0x7c5f4e, 0x68625c, 0x8b7b6a]
        : [0xd2c3a8, 0xc4b092, 0xb9a892];
    const roofPalette = isCap ? [0x262b34, 0x353942] : isOst ? [0x454140, 0x623f37] : [0x9e4f3e, 0x7b4539, 0x455059];
    const wallMats = wallPalette.map((hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86 }));
    const roofMats = roofPalette.map((hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78 }));
    const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x22262c, metalness: 0.7, roughness: 0.42 });
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a0,
      emissive: 0xffb84d,
      emissiveIntensity: 1.85,
    });

    // Surrounding multi-story European city quarter skyline blocks framing the playable streets
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2 + (rand() - 0.5) * 0.06;
      const ring = 1.16 + rand() * 0.42;
      const wx = Math.cos(angle) * halfW * ring * 1.08;
      const wz = Math.sin(angle) * halfH * ring * 1.18;
      if (Math.abs(wx) < halfW + 5.2 && Math.abs(wz) < halfH + 5.2) continue;
      const wy = groundHeightAt(wx, wz, mapWidth, mapHeight, theme);
      const bw = 5.5 + rand() * 5.2;
      const bd = 4.8 + rand() * 4.2;
      const bh = (isCap ? 9.5 : 6.4) + rand() * (isCap ? 7.5 : 5.2);
      const bMesh = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        wallMats[i % wallMats.length],
      );
      bMesh.position.set(wx, wy + bh / 2 - 0.2, wz);
      const rGeo = new THREE.ConeGeometry(1.0, 2.5 + rand() * 1.4, 4);
      rGeo.rotateY(Math.PI / 4);
      const rMesh = new THREE.Mesh(rGeo, roofMats[i % roofMats.length]);
      rMesh.scale.set((bw + 0.4) / Math.SQRT2, 1, (bd + 0.4) / Math.SQRT2);
      rMesh.position.set(wx, wy + bh + 1.2, wz);
      group.add(bMesh, rMesh);

      // Occasional cathedral bell spire or imperial domed rotunda
      if (i % 9 === 0) {
        const spireH = bh + 7.5;
        const spire = new THREE.Mesh(
          isCap ? new THREE.SphereGeometry(2.6, 12, 8) : new THREE.ConeGeometry(1.4, 6.2, 6),
          roofMats[0],
        );
        spire.position.set(wx, wy + spireH - 1.5, wz);
        group.add(spire);
      }
    }

    // Perimeter wrought-iron streetlamps lining North & South urban boulevards
    for (let i = 0; i < 8; i++) {
      const lx = -halfW + 6 + (i / 7) * (halfW * 2 - 12);
      for (const side of [-1, 1]) {
        const lz = side * (halfH + 1.4);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.6, 6), lampPoleMat);
        post.position.set(lx, 2.3, lz);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lampBulbMat);
        bulb.position.set(lx, 4.7, lz);
        group.add(post, bulb);
      }
    }
    return group;
  }

  // --- HARBOR COAST PERIMETER: SHIMMERING SEA, CARGO BARGES & QUAY LANTERNS ---
  if (theme === 'harbor_coast') {
    const seaMat = new THREE.MeshStandardMaterial({
      color: 0x2c617f,
      roughness: 0.24,
      metalness: 0.28,
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(240, 110), seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -0.45, halfH + 58);
    group.add(sea);

    const hullMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.85 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.78 });
    for (const bx of [-22, 16]) {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.2, 3.8), hullMat);
      hull.position.set(bx, 0.3, halfH + 9.5);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 2.8), cabinMat);
      cabin.position.set(bx - 2.6, 2.4, halfH + 9.5);
      group.add(hull, cabin);
    }

    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x6b6f6c, roughness: 0.92 });
    for (let i = 0; i < 18; i++) {
      const cx = -halfW * 1.4 + (i / 17) * halfW * 2.8;
      const cz = -halfH - 9 - rand() * 14;
      const ch = 6 + rand() * 8;
      const crag = new THREE.Mesh(new THREE.ConeGeometry(4.2 + rand() * 3, ch, 6), cliffMat);
      crag.position.set(cx, ch / 2 - 0.5, cz);
      group.add(crag);
    }
    return group;
  }

  // --- AETHER RUINS PERIMETER: GLOWING CYAN CRYSTAL SPIRES & ANCIENT MONOLITHS ---
  if (theme === 'aether_ruins') {
    const monolithMat = new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.88 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x6beeff,
      emissive: 0x1eb6f0,
      emissiveIntensity: 1.5,
      roughness: 0.22,
    });
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2 + (rand() - 0.5) * 0.1;
      const dist = 1.15 + rand() * 0.6;
      const wx = Math.cos(angle) * halfW * dist * 1.15;
      const wz = Math.sin(angle) * halfH * dist * 1.24;
      if (Math.abs(wx) < halfW + 4.5 && Math.abs(wz) < halfH + 4.5) continue;
      const wy = groundHeightAt(wx, wz, mapWidth, mapHeight, theme);
      if (i % 2 === 0) {
        const h = 7 + rand() * 10;
        const spire = new THREE.Mesh(new THREE.OctahedronGeometry(1.6 + rand() * 1.1, 0), crystalMat);
        spire.scale.set(0.65, h / 2.2, 0.65);
        spire.position.set(wx, wy + h * 0.42, wz);
        spire.rotation.z = (rand() - 0.5) * 0.25;
        group.add(spire);
      } else {
        const h = 8 + rand() * 9;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, h, 2.4), monolithMat);
        pillar.position.set(wx, wy + h / 2 - 1, wz);
        group.add(pillar);
      }
    }
    return group;
  }

  // --- BIOME 2: FOUNDRY DUSK INDUSTRIAL SKYLINE ---
  if (theme === 'foundry_dusk') {
    const brickMat = new THREE.MeshStandardMaterial({ color: 0x734638, roughness: 0.88 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b3836, metalness: 0.65, roughness: 0.5 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xffa64d,
      emissive: 0xff5e1a,
      emissiveIntensity: 1.4,
    });

    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const dist = 1.15 + rand() * 0.55;
      const wx = Math.cos(angle) * halfW * dist * 1.12;
      const wz = Math.sin(angle) * halfH * dist * 1.24;
      if (Math.abs(wx) < halfW + 4.5 && Math.abs(wz) < halfH + 4.5) continue;
      const wy = groundHeightAt(wx, wz, mapWidth, mapHeight, theme);

      if (i % 3 === 0) {
        // Towering factory chimney stack
        const h = 11 + rand() * 8;
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.15, h, 8), brickMat);
        stack.position.set(wx, wy + h / 2 - 0.5, wz);
        group.add(stack);
      } else if (i % 3 === 1) {
        // Industrial blast silo + glowing slit
        const h = 6 + rand() * 4;
        const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, h, 10), steelMat);
        silo.position.set(wx, wy + h / 2 - 0.4, wz);
        const vent = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 4.4), glowMat);
        vent.position.set(wx, wy + 2.2, wz);
        group.add(silo, vent);
      } else {
        // Coal slag mound
        const mound = new THREE.Mesh(new THREE.ConeGeometry(3.8 + rand() * 2, 2.8 + rand() * 1.6, 7), steelMat);
        mound.position.set(wx, wy + 1.1, wz);
        group.add(mound);
      }
    }
    return group;
  }

  // --- BIOME 4: IRON BASTION VOLCANIC CRAGS, WATCHTOWERS & ANTI-TANK HEDGEHOGS ---
  if (theme === 'iron_bastion') {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x454341, roughness: 0.94 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xd9d6ce, roughness: 0.8 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x2f3136, metalness: 0.72, roughness: 0.4 });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xff6e63,
      emissive: 0xe62922,
      emissiveIntensity: 1.8,
    });

    // Jagged Alpine Fortress Crags
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2 + (rand() - 0.5) * 0.1;
      const dist = 1.16 + rand() * 0.65;
      const wx = Math.cos(angle) * halfW * dist * 1.15;
      const wz = Math.sin(angle) * halfH * dist * 1.25;
      if (Math.abs(wx) < halfW + 4.5 && Math.abs(wz) < halfH + 4.5) continue;
      const wy = groundHeightAt(wx, wz, mapWidth, mapHeight, theme);
      const h = 8 + rand() * 13;
      const r = 3.2 + rand() * 3.8;
      const crag = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), rockMat);
      crag.position.set(wx, wy + h / 2 - 1.2, wz);
      crag.rotation.y = rand() * Math.PI;
      group.add(crag);

      if (h > 13) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.36, 5), snowCapMat);
        cap.position.set(wx, wy + h * 0.82 - 1.2, wz);
        cap.rotation.y = crag.rotation.y;
        group.add(cap);
      }
    }

    // 4 Perimeter Fortress Watchtowers with Glowing Crimson Imperial Beacons
    const towerCoords: [number, number][] = [
      [-halfW - 4, -halfH - 3],
      [halfW + 4, -halfH - 3],
      [-halfW - 4, halfH + 3],
      [halfW + 4, halfH + 3],
    ];
    for (const [tx, tz] of towerCoords) {
      const ty = groundHeightAt(tx, tz, mapWidth, mapHeight, theme);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.5, 3.2), rockMat);
      tower.position.set(tx, ty + 4.2, tz);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), beaconMat);
      beacon.position.set(tx, ty + 9.0, tz);
      group.add(tower, beacon);
    }

    // Steel Anti-Tank Czech Hedgehogs lining the outer defensive perimeter
    const beamGeo = new THREE.BoxGeometry(0.18, 1.9, 0.18);
    for (let i = 0; i < 18; i++) {
      const hx = -halfW + 6 + (i / 17) * (halfW * 2 - 12);
      for (const side of [-1, 1]) {
        const hedge = new THREE.Group();
        hedge.position.set(hx, 0.72, side * (halfH + 1.8));
        for (let b = 0; b < 3; b++) {
          const beam = new THREE.Mesh(beamGeo, steelMat);
          beam.rotation.set(b === 0 ? 0.8 : -0.6, (b * Math.PI) / 3, 0.65);
          hedge.add(beam);
        }
        group.add(hedge);
      }
    }
    return group;
  }

  // --- BIOME 3: VERDEN NIGHT STATION STREETLAMPS & SIGNAL SEMAPHORES (plus dark pines below) ---
  if (theme === 'verden_night') {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262c34, metalness: 0.7, roughness: 0.4 });
    const warmLampMat = new THREE.MeshStandardMaterial({
      color: 0xffdf96,
      emissive: 0xffb242,
      emissiveIntensity: 2.0,
    });
    const redSignalMat = new THREE.MeshStandardMaterial({
      color: 0xff6b5e,
      emissive: 0xe63529,
      emissiveIntensity: 1.8,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffc66b,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < 6; i++) {
      const lx = -halfW + 8 + (i / 5) * (halfW * 2 - 16);
      for (const side of [-1, 1]) {
        const lz = side * (halfH - 2.2);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.4, 6), poleMat);
        post.position.set(lx, 2.7, lz);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 1.1), poleMat);
        arm.position.set(lx, 5.3, lz - side * 0.45);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), warmLampMat);
        bulb.position.set(lx, 5.12, lz - side * 0.9);
        const pool = new THREE.Mesh(new THREE.CircleGeometry(3.4, 18), haloMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(lx, 0.035, lz - side * 0.9);
        group.add(post, arm, bulb, pool);
      }
    }
    // Railway Signal Semaphores
    for (const sx of [-18, 22]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.2, 6), poleMat);
      mast.position.set(sx, 3.1, -halfH + 4);
      const sig = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), redSignalMat);
      sig.position.set(sx, 5.8, -halfH + 4.25);
      group.add(mast, sig);
    }
  }

  // --- BIOME 1 & 3: INSTANCED ALPINE SPRUCE & AUTUMN TREES + ROCK BOULDERS ---
  const positions: { x: number; y: number; z: number; scale: number; rot: number; tint: number }[] = [];
  for (let i = 0; i < 165; i++) {
    const angle = rand() * Math.PI * 2;
    const ring = 1.08 + rand() * 0.92;
    const wx = Math.cos(angle) * halfW * ring * 1.15;
    const wz = Math.sin(angle) * halfH * ring * 1.25;
    if (Math.abs(wx) < halfW + 3.2 && Math.abs(wz) < halfH + 3.2) continue;
    if (theme === 'valley_bridge' && Math.abs(wx - 0.8) < 6.5) continue;

    const wy = groundHeightAt(wx, wz, mapWidth, mapHeight, theme);
    positions.push({
      x: wx,
      y: wy,
      z: wz,
      scale: 0.85 + rand() * 0.95,
      rot: rand() * Math.PI * 2,
      tint: rand(),
    });
  }

  const count = positions.length;
  if (count === 0) return group;

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 1.9, 6);
  trunkGeo.translate(0, 0.95, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x523b2a, roughness: 0.92 });

  const crownLowGeo = new THREE.ConeGeometry(1.55, 3.2, 7);
  crownLowGeo.translate(0, 2.8, 0);
  const crownTopGeo = new THREE.ConeGeometry(1.12, 2.6, 7);
  crownTopGeo.translate(0, 4.4, 0);

  const foliageColors =
    theme === 'alpine_snow'
      ? [0xdbe8f2, 0xbfd4e0, 0x45655b, 0xebf3fa]
      : theme === 'verden_night'
        ? [0x243b40, 0x2f494f, 0x1e3038]
        : [0x3a643d, 0x4f753e, 0x9c8238, 0xb87236];

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const crownsLow = new THREE.InstancedMesh(crownLowGeo, foliageMat, count);
  const crownsTop = new THREE.InstancedMesh(crownTopGeo, foliageMat, count);

  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  positions.forEach((p, i) => {
    dummy.position.set(p.x, p.y - 0.12, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();

    trunks.setMatrixAt(i, dummy.matrix);
    crownsLow.setMatrixAt(i, dummy.matrix);
    crownsTop.setMatrixAt(i, dummy.matrix);

    const hex = foliageColors[Math.floor(p.tint * foliageColors.length) % foliageColors.length];
    c.setHex(hex).offsetHSL((p.tint - 0.5) * 0.04, 0, (p.tint - 0.5) * 0.08);
    crownsLow.setColorAt(i, c);
    crownsTop.setColorAt(i, c.clone().offsetHSL(0, 0, 0.05));
  });

  trunks.instanceMatrix.needsUpdate = true;
  crownsLow.instanceMatrix.needsUpdate = true;
  crownsTop.instanceMatrix.needsUpdate = true;
  if (crownsLow.instanceColor) crownsLow.instanceColor.needsUpdate = true;
  if (crownsTop.instanceColor) crownsTop.instanceColor.needsUpdate = true;

  group.add(trunks, crownsLow, crownsTop);
  return group;
}

/**
 * Persistent 3D Blast Crater left behind by detonated fuel/aetherite barrels.
 * Provides tactical depression cover for infantry while creating a muddy obstacle hazard for tanks!
 */
export function createCraterMesh(radiusWorld: number): THREE.Group {
  const group = new THREE.Group();
  const r = Math.max(1.4, radiusWorld * BATTLE_SCALE);

  // Outer scorched dirt rim berm
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x453528,
    roughness: 0.96,
    metalness: 0.02,
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.88, r * 0.16, 7, 22), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1, 0.38);
  rim.position.y = 0.08;
  rim.receiveShadow = true;
  group.add(rim);

  // Inner charred blast floor disc
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1c1714,
    roughness: 0.98,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(r * 0.84, 22), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.03;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle glowing warm ember scorch ring inside the pit
  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xc95524,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const emberRing = new THREE.Mesh(new THREE.RingGeometry(r * 0.25, r * 0.42, 18), emberMat);
  emberRing.rotation.x = -Math.PI / 2;
  emberRing.position.y = 0.042;
  group.add(emberRing);

  // Scattered upturned earth clods around berm
  const clodMat = new THREE.MeshStandardMaterial({ color: 0x3a2c21, roughness: 0.96 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const clod = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + (i % 3) * 0.08, 0), clodMat);
    clod.position.set(Math.cos(a) * r * 0.94, 0.14, Math.sin(a) * r * 0.94);
    clod.scale.set(1.2, 0.65, 1.1);
    group.add(clod);
  }

  return group;
}

/**
 * Splintered 3D wooden beam/plank mesh launched with gravity & bounce physics when a tank rams wooden structures.
 */
export function createWoodPlankMesh(w: number, h: number, d: number, tintHex = 0x825732): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: tintHex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

