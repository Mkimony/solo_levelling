import * as THREE from 'three';
import { ShadowSoldierData, WeaponVisual } from './types';

export type RigPose =
  | 'idle'
  | 'run'
  | 'walk'
  | 'atk1'
  | 'atk2'
  | 'atk3'
  | 'atk4'
  | 'dodge'
  | 'skill'
  | 'nova'
  | 'auth'
  | 'windup'
  | 'windupCleave'
  | 'cleave'
  | 'windupSlam'
  | 'slam'
  | 'charge'
  | 'kneel'
  | 'hurt';

export type EnemyModelKind = 'goblin' | 'sentinel' | 'acolyte' | 'reaper' | 'centipede';

export interface ArticulatedRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  cape?: THREE.Mesh;
  ring?: THREE.Mesh;
  segments?: THREE.Group[];
  weaponLSlot?: THREE.Group;
  weaponRSlot?: THREE.Group;
  slashArc?: THREE.Mesh;
  novaRing?: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseColors: number[];
  dispose: () => void;
}

// Beveled ExtrudeGeometry sword/dagger blade builder
function makeBladeGeo(len: number, width: number, thick: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -width * 0.48);
  shape.lineTo(len * 0.78, -width * 0.36);
  shape.lineTo(len, 0);
  shape.lineTo(len * 0.78, width * 0.36);
  shape.lineTo(0, width * 0.48);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: thick * 0.45,
    bevelSize: width * 0.14,
    bevelSegments: 2,
  });
  geo.center();
  // Shift so grip end sits at origin (y=0 pointing upward +Y)
  geo.rotateZ(Math.PI / 2);
  geo.translate(0, len * 0.48, 0);
  return geo;
}

function makeWeaponGroup(visual: WeaponVisual, isOffhand = false): THREE.Group {
  const g = new THREE.Group();
  let bladeColor = 0xdbeafe;
  let edgeEmissive = 0x38bdf8;
  let edgeIntensity = 0.65;
  let len = 0.92;
  let width = 0.16;
  let thick = 0.04;
  let guardColor = 0x475569;

  if (visual === 'frost_fangs') {
    bladeColor = 0xbae6fd;
    edgeEmissive = 0x0ea5e9;
    edgeIntensity = 1.15;
    len = 1.05;
    width = 0.18;
    guardColor = 0x38bdf8;
  } else if (visual === 'ember_blades') {
    bladeColor = 0x332421;
    edgeEmissive = 0xf97316;
    edgeIntensity = 1.35;
    len = 1.12;
    width = 0.2;
    guardColor = 0x9a3412;
  } else if (visual === 'jade_reavers') {
    bladeColor = 0x0f2924;
    edgeEmissive = 0x10b981;
    edgeIntensity = 1.35;
    len = 1.18;
    width = 0.17;
    guardColor = 0x065f46;
  } else if (visual === 'void_greatsword') {
    if (isOffhand) return g; // single massive greatsword
    bladeColor = 0x111322;
    edgeEmissive = 0xa855f7;
    edgeIntensity = 1.5;
    len = 2.15;
    width = 0.34;
    thick = 0.075;
    guardColor = 0x4c1d95;
  } else if (visual === 'monarch_twins') {
    bladeColor = 0x090b16;
    edgeEmissive = 0xf43f5e;
    edgeIntensity = 1.7;
    len = 1.32;
    width = 0.24;
    guardColor = 0x312e81;
  }

  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.046, 0.34, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.15 })
  );
  grip.position.y = -0.14;
  g.add(grip);

  const guard = new THREE.Mesh(
    new THREE.BoxGeometry(width * 2.1, 0.08, 0.14),
    new THREE.MeshStandardMaterial({ color: guardColor, roughness: 0.32, metalness: 0.88 })
  );
  guard.position.y = 0.04;
  g.add(guard);

  const blade = new THREE.Mesh(
    makeBladeGeo(len, width, thick),
    new THREE.MeshStandardMaterial({
      color: bladeColor,
      emissive: edgeEmissive,
      emissiveIntensity: edgeIntensity * 0.45,
      roughness: 0.18,
      metalness: 0.92,
    })
  );
  blade.position.y = 0.06;
  blade.castShadow = true;
  g.add(blade);

  // Glowing central fuller strip
  const fuller = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.24, len * 0.72, thick * 1.65),
    new THREE.MeshBasicMaterial({ color: edgeEmissive })
  );
  fuller.position.y = 0.06 + len * 0.42;
  g.add(fuller);

  return g;
}

function makeSlashArcMesh(radius: number, colorHex: number): THREE.Mesh {
  const geo = new THREE.RingGeometry(radius * 0.56, radius, 22, 1, -Math.PI * 0.65, Math.PI * 1.15);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 1.15;
  return m;
}

function makeMat(
  color: number,
  roughness: number,
  metalness: number,
  flashList: THREE.MeshStandardMaterial[],
  baseList: number[],
  emissive?: number,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive: emissive ?? 0x000000,
    emissiveIntensity,
  });
  flashList.push(m);
  baseList.push(emissive ?? 0x000000);
  return m;
}

function disposeGroup(g: THREE.Group): void {
  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.geometry.dispose();
      if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
      else m.material.dispose();
    }
  });
}

// =========================================================================
// PLAYER 3D MODEL: Kael Vance (Articulated Hunter with swappable weapons!)
// =========================================================================
export function createHunterModel(
  weaponVisual: WeaponVisual,
  contactShadowTex: THREE.CanvasTexture
): ArticulatedRig {
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors: number[] = [];

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Soft contact shadow blob grounded at y=0.025
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.35),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.03;
  root.add(blob);

  const coatMat = makeMat(0x111827, 0.74, 0.2, flashMaterials, baseColors);
  const armorMat = makeMat(0x283548, 0.34, 0.78, flashMaterials, baseColors);
  const trimMat = makeMat(0x38bdf8, 0.2, 0.6, flashMaterials, baseColors, 0x38bdf8, 0.85);
  const bootMat = makeMat(0x0b101b, 0.45, 0.4, flashMaterials, baseColors);
  const skinMat = makeMat(0xe6ccb8, 0.72, 0.04, flashMaterials, baseColors);
  const hairMat = makeMat(0x0c111e, 0.58, 0.16, flashMaterials, baseColors);

  // Legs
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.92, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.34, 4, 8), coatMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.42, 8), bootMat);
    shin.position.y = -0.6;
    shin.castShadow = true;
    leg.add(shin);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.36), bootMat);
    boot.position.set(0, -0.84, 0.07);
    boot.castShadow = true;
    leg.add(boot);
    return leg;
  };
  const legL = makeLeg(-0.18);
  const legR = makeLeg(0.18);
  body.add(legL, legR);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.95;
  body.add(torso);

  // Pelvis / belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.36), armorMat);
  belt.position.y = 0.04;
  belt.castShadow = true;
  torso.add(belt);

  // Chest
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.72, 8), coatMat);
  chest.scale.set(1.18, 1, 0.78);
  chest.position.y = 0.46;
  chest.castShadow = true;
  torso.add(chest);

  // Armored chest harness + cyan System seam
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.36), armorMat);
  plate.position.set(0, 0.52, 0.04);
  plate.castShadow = true;
  torso.add(plate);

  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.39), trimMat);
  seam.position.set(0, 0.62, 0.04);
  torso.add(seam);

  // High popped trenchcoat collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.24, 10, 1, true, Math.PI * 0.45, Math.PI * 1.1), coatMat);
  collar.material = coatMat.clone();
  collar.material.side = THREE.DoubleSide;
  collar.position.set(0, 0.88, -0.04);
  torso.add(collar);

  // Flowing articulated coat tail (cape)
  const cape = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.98, 0.07),
    coatMat
  );
  cape.geometry.translate(0, -0.49, 0);
  cape.position.set(0, 0.34, -0.22);
  cape.rotation.x = 0.2;
  cape.castShadow = true;
  torso.add(cape);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.98, 0);
  torso.add(head);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skinMat);
  face.scale.set(0.92, 1.05, 0.95);
  face.castShadow = true;
  head.add(face);

  // Sculpted dark hunter hair spikes
  const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.235, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairBase.position.set(0, 0.04, -0.02);
  head.add(hairBase);
  for (let i = 0; i < 6; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 5), hairMat);
    const ang = -0.8 + i * 0.32;
    spike.position.set(Math.sin(ang) * 0.16, 0.16, -Math.cos(ang) * 0.14);
    spike.rotation.z = -ang * 0.8;
    spike.rotation.x = -0.45;
    head.add(spike);
  }

  // Glowing Awakener eyes (facing +Z local forward)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  [-0.08, 0.08].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.026, 0.03), eyeMat);
    eye.position.set(ex, 0.01, 0.2);
    head.add(eye);
  });

  // Arms + weapon slots
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.42, 0.72, 0);
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), armorMat);
    pauldron.scale.set(1.1, 0.85, 1.0);
    pauldron.castShadow = true;
    arm.add(pauldron);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.28, 4, 8), coatMat);
    upper.position.y = -0.22;
    upper.castShadow = true;
    arm.add(upper);
    const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.28, 8), armorMat);
    gauntlet.position.set(0, -0.5, 0.04);
    gauntlet.castShadow = true;
    arm.add(gauntlet);

    const wSlot = new THREE.Group();
    wSlot.position.set(0, -0.64, 0.12);
    wSlot.rotation.x = Math.PI * 0.45;
    arm.add(wSlot);

    return { arm, wSlot };
  };
  const left = makeArm(-1);
  const right = makeArm(1);
  torso.add(left.arm, right.arm);

  left.wSlot.add(makeWeaponGroup(weaponVisual, true));
  right.wSlot.add(makeWeaponGroup(weaponVisual, false));

  // Built-in 3D crescent slash arc + whirlwind nova ring
  const slashArc = makeSlashArcMesh(2.45, 0x38bdf8);
  root.add(slashArc);

  const novaRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.14, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending })
  );
  novaRing.rotation.x = Math.PI / 2;
  novaRing.position.y = 1.1;
  root.add(novaRing);

  return {
    root,
    body,
    torso,
    head,
    armL: left.arm,
    armR: right.arm,
    legL,
    legR,
    cape,
    weaponLSlot: left.wSlot,
    weaponRSlot: right.wSlot,
    slashArc,
    novaRing,
    flashMaterials,
    baseColors,
    dispose: () => disposeGroup(root),
  };
}

export function swapHunterWeapon(rig: ArticulatedRig, visual: WeaponVisual): void {
  if (rig.weaponLSlot) {
    while (rig.weaponLSlot.children.length > 0) {
      const c = rig.weaponLSlot.children[0];
      rig.weaponLSlot.remove(c);
      if (c instanceof THREE.Group) disposeGroup(c);
    }
    rig.weaponLSlot.add(makeWeaponGroup(visual, true));
  }
  if (rig.weaponRSlot) {
    while (rig.weaponRSlot.children.length > 0) {
      const c = rig.weaponRSlot.children[0];
      rig.weaponRSlot.remove(c);
      if (c instanceof THREE.Group) disposeGroup(c);
    }
    rig.weaponRSlot.add(makeWeaponGroup(visual, false));
  }
}

// =========================================================================
// ENEMY 3D MODELS (Goblin, Sentinel, Acolyte, Reaper, Centipede)
// =========================================================================
export function createEnemyModel(
  kind: EnemyModelKind,
  contactShadowTex: THREE.CanvasTexture
): ArticulatedRig {
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors: number[] = [];

  const root = new THREE.Group();
  const body = new THREE.Group();
  const torso = new THREE.Group();
  const head = new THREE.Group();
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  const legL = new THREE.Group();
  const legR = new THREE.Group();
  root.add(body);
  body.add(torso);

  const blobScale = kind === 'sentinel' || kind === 'reaper' ? 1.85 : kind === 'centipede' ? 2.1 : 1.35;
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(blobScale, blobScale * 0.72),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.65 })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.03;
  root.add(blob);

  let cape: THREE.Mesh | undefined;
  let ring: THREE.Mesh | undefined;
  let segments: THREE.Group[] | undefined;

  if (kind === 'goblin') {
    const skin = makeMat(0x526b52, 0.85, 0.05, flashMaterials, baseColors);
    const rag = makeMat(0x6b4735, 0.92, 0.02, flashMaterials, baseColors);
    const iron = makeMat(0x94a3b8, 0.35, 0.82, flashMaterials, baseColors);

    torso.position.y = 0.65;
    legL.position.set(-0.15, 0.62, 0);
    legR.position.set(0.15, 0.62, 0);
    [legL, legR].forEach((l) => {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 4, 6), skin);
      m.position.y = -0.28;
      m.castShadow = true;
      l.add(m);
      body.add(l);
    });

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), skin);
    belly.scale.set(1.0, 1.15, 0.9);
    belly.position.y = 0.25;
    belly.castShadow = true;
    torso.add(belly);
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.31, 0.25, 8), rag);
    cloth.position.y = 0.04;
    torso.add(cloth);

    head.position.set(0, 0.64, 0.14);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), skin);
    skull.castShadow = true;
    head.add(skull);
    [-0.28, 0.28].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 4), skin);
      ear.rotation.z = ex < 0 ? 1.15 : -1.15;
      ear.position.set(ex, 0.08, -0.05);
      head.add(ear);
    });
    [-0.08, 0.08].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
      eye.position.set(ex, 0.04, 0.2);
      head.add(eye);
    });
    torso.add(head);

    armL.position.set(-0.3, 0.42, 0);
    armR.position.set(0.3, 0.42, 0);
    [armL, armR].forEach((a) => {
      const am = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.34, 4, 6), skin);
      am.position.y = -0.22;
      am.castShadow = true;
      a.add(am);
      torso.add(a);
    });
    const cleaver = new THREE.Mesh(makeBladeGeo(0.75, 0.22, 0.04), iron);
    cleaver.position.set(0, -0.45, 0.12);
    cleaver.rotation.x = Math.PI * 0.45;
    armR.add(cleaver);
  } else if (kind === 'sentinel' || kind === 'reaper') {
    const isReaper = kind === 'reaper';
    const plate = makeMat(isReaper ? 0x2b121c : 0x3b485c, 0.34, 0.82, flashMaterials, baseColors);
    const dark = makeMat(0x131824, 0.52, 0.55, flashMaterials, baseColors);
    const cloak = makeMat(isReaper ? 0x7f1d1d : 0x4c1d24, 0.86, 0.05, flashMaterials, baseColors);
    const glowHex = isReaper ? 0xf43f5e : 0x38bdf8;

    torso.position.y = 1.02;
    legL.position.set(-0.22, 1.0, 0);
    legR.position.set(0.22, 1.0, 0);
    [legL, legR].forEach((l) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.9, 8), plate);
      m.position.y = -0.45;
      m.castShadow = true;
      l.add(m);
      body.add(l);
    });

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.78, 0.46), plate);
    chest.position.y = 0.44;
    chest.castShadow = true;
    torso.add(chest);

    cape = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.18, 0.08), cloak);
    cape.geometry.translate(0, -0.58, 0);
    cape.position.set(0, 0.72, -0.28);
    cape.rotation.x = 0.16;
    torso.add(cape);

    head.position.set(0, 1.05, 0);
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.38, 8), plate);
    helm.castShadow = true;
    head.add(helm);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.26), new THREE.MeshBasicMaterial({ color: glowHex }));
    visor.position.set(0, 0.02, 0.13);
    head.add(visor);
    if (isReaper) {
      [-0.18, 0.18].forEach((hx) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 5), dark);
        horn.position.set(hx, 0.28, -0.02);
        horn.rotation.z = hx < 0 ? 0.38 : -0.38;
        head.add(horn);
      });
    }
    torso.add(head);

    armL.position.set(-0.5, 0.72, 0);
    armR.position.set(0.5, 0.72, 0);
    [armL, armR].forEach((a) => {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), plate);
      sh.castShadow = true;
      a.add(sh);
      const am = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.62, 8), dark);
      am.position.y = -0.34;
      a.add(am);
      torso.add(a);
    });

    if (isReaper) {
      const b1 = new THREE.Mesh(makeBladeGeo(1.25, 0.22, 0.05), makeMat(0x1f0a12, 0.2, 0.9, flashMaterials, baseColors, 0xf43f5e, 0.8));
      b1.position.set(0, -0.62, 0.16);
      b1.rotation.x = Math.PI * 0.45;
      armR.add(b1);
      const b2 = b1.clone();
      armL.add(b2);
    } else {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), dark);
      pole.position.set(0, -0.1, 0.18);
      pole.rotation.x = Math.PI * 0.42;
      const axe = new THREE.Mesh(makeBladeGeo(0.65, 0.42, 0.05), plate);
      axe.position.set(0, 0.72, 0);
      axe.rotation.z = -Math.PI * 0.45;
      pole.add(axe);
      armR.add(pole);
    }
  } else if (kind === 'acolyte') {
    const robe = makeMat(0x271e58, 0.82, 0.14, flashMaterials, baseColors, 0x312e81, 0.25);
    const hoodMat = makeMat(0x11102a, 0.76, 0.2, flashMaterials, baseColors);
    torso.position.y = 0.85;
    const gown = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.55, 10), robe);
    gown.position.y = 0.18;
    gown.castShadow = true;
    torso.add(gown);

    head.position.set(0, 1.05, 0);
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.56, 8), hoodMat);
    hood.position.y = 0.12;
    head.add(hood);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.08), new THREE.MeshBasicMaterial({ color: 0xe879f9 }));
    eye.position.set(0, -0.02, 0.2);
    head.add(eye);
    torso.add(head);

    ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.66, 0.035, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    ring.position.set(0, 0.75, -0.15);
    torso.add(ring);

    armR.position.set(0.45, 0.55, 0);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.0, 6), hoodMat);
    staff.position.y = 0.15;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: 0xe879f9 }));
    orb.position.y = 1.25;
    staff.add(orb);
    armR.add(staff);
    torso.add(armR);
    torso.add(armL);
  } else {
    // Penalty Zone Centipede Horror (articulated 5-segment armored carapace!)
    const shell = makeMat(0x881313, 0.36, 0.62, flashMaterials, baseColors, 0x450a0a, 0.25);
    const legMat = makeMat(0x450a0a, 0.5, 0.4, flashMaterials, baseColors);
    segments = [];
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Group();
      const t = i / 4;
      seg.position.set(0, 0.38 + (1 - t) * 0.72, (0.5 - t) * 1.45);
      const r = 0.36 - t * 0.08;
      const bodyBall = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), shell);
      bodyBall.scale.set(1.15, 0.85, 1.0);
      bodyBall.castShadow = true;
      seg.add(bodyBall);
      [-1, 1].forEach((side) => {
        const sc = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.08), legMat);
        sc.position.set(side * (r + 0.18), -0.1, 0);
        sc.rotation.z = side * -0.55;
        seg.add(sc);
      });
      if (i === 0) {
        [-0.14, 0.14].forEach((ex) => {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
          eye.position.set(ex, 0.1, 0.32);
          seg.add(eye);
          const mand = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.44, 5), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 }));
          mand.position.set(ex * 1.6, -0.05, 0.44);
          mand.rotation.x = Math.PI * 0.52;
          seg.add(mand);
        });
      }
      body.add(seg);
      segments.push(seg);
    }
  }

  return {
    root,
    body,
    torso,
    head,
    armL,
    armR,
    legL,
    legR,
    cape,
    ring,
    segments,
    flashMaterials,
    baseColors,
    dispose: () => disposeGroup(root),
  };
}

// =========================================================================
// BOSS 3D MODEL: Towering Crowned Dark Knight (scales for E-S Gates!)
// =========================================================================
export function createBossModel(
  accentHex: number,
  contactShadowTex: THREE.CanvasTexture,
  isShadow = false,
  scale = 1.0
): ArticulatedRig {
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseColors: number[] = [];

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const body = new THREE.Group();
  root.add(body);

  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 2.8),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.8 })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.035;
  root.add(blob);

  const armorMat = makeMat(
    isShadow ? 0x070a18 : 0x1e2436,
    0.26,
    0.88,
    flashMaterials,
    baseColors,
    isShadow ? 0x1e3a8a : 0x000000,
    isShadow ? 0.5 : 0
  );
  const trimMat = makeMat(
    isShadow ? 0x38bdf8 : accentHex,
    0.2,
    0.6,
    flashMaterials,
    baseColors,
    isShadow ? 0x38bdf8 : accentHex,
    isShadow ? 1.4 : 0.85
  );
  const capeMat = makeMat(isShadow ? 0x17143e : 0x7f1d1d, 0.88, 0.06, flashMaterials, baseColors);

  // Legs
  const makeLeg = (xOff: number) => {
    const l = new THREE.Group();
    l.position.set(xOff, 1.55, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.48), armorMat);
    thigh.position.y = -0.4;
    thigh.castShadow = true;
    l.add(thigh);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.82, 8), armorMat);
    shin.position.y = -1.1;
    shin.castShadow = true;
    l.add(shin);
    return l;
  };
  const legL = makeLeg(-0.46);
  const legR = makeLeg(0.46);
  body.add(legL, legR);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 1.62;
  body.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.32, 0.86), armorMat);
  chest.position.y = 0.72;
  chest.castShadow = true;
  torso.add(chest);

  // Glowing chest core diamond
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), trimMat);
  core.position.set(0, 0.78, 0.44);
  torso.add(core);

  // Sweeping mantle cape
  const cape = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.35, 0.12), capeMat);
  cape.geometry.translate(0, -1.17, 0);
  cape.position.set(0, 1.25, -0.5);
  cape.rotation.x = 0.18;
  cape.castShadow = true;
  torso.add(cape);

  // Crowned Horned Helmet + Plume
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0);
  torso.add(head);

  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.66, 8), armorMat);
  helm.castShadow = true;
  head.add(helm);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.1, 0.34),
    new THREE.MeshBasicMaterial({ color: isShadow ? 0x38bdf8 : 0xef4444 })
  );
  visor.position.set(0, 0.04, 0.24);
  head.add(visor);

  // Twin curved crown horns
  [-0.36, 0.36].forEach((hx) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.68, 6), trimMat);
    horn.position.set(hx, 0.42, 0);
    horn.rotation.z = hx < 0 ? 0.55 : -0.55;
    head.add(horn);
  });

  // Tall knight plume
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.92, 6), capeMat);
  plume.position.set(0, 0.52, -0.32);
  plume.rotation.x = -0.78;
  head.add(plume);

  // Floating spectral halo for shadow knights
  let ring: THREE.Mesh | undefined;
  if (isShadow) {
    ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.05, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    ring.position.set(0, 0.9, -0.62);
    torso.add(ring);
  }

  // Arms + Colossal Greatsword
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.0, 1.18, 0);
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), armorMat);
    pauldron.scale.set(1.15, 0.92, 1.05);
    pauldron.castShadow = true;
    arm.add(pauldron);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.56, 5), trimMat);
    spike.position.set(side * 0.32, 0.38, 0);
    spike.rotation.z = side * -0.52;
    arm.add(spike);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 1.15, 8), armorMat);
    forearm.position.y = -0.62;
    forearm.castShadow = true;
    arm.add(forearm);
    return arm;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  torso.add(armL, armR);

  // Colossal beveled greatsword
  const sword = new THREE.Group();
  sword.position.set(0, -1.1, 0.24);
  sword.rotation.x = Math.PI * 0.44;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.8, 8), armorMat);
  hilt.position.y = -0.35;
  sword.add(hilt);
  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.22), trimMat);
  sword.add(cross);
  const blade = new THREE.Mesh(makeBladeGeo(3.2, 0.54, 0.11), armorMat);
  blade.position.y = 0.08;
  blade.castShadow = true;
  sword.add(blade);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.55, 0.16), new THREE.MeshBasicMaterial({ color: isShadow ? 0x38bdf8 : accentHex }));
  edge.position.y = 1.48;
  sword.add(edge);
  armR.add(sword);

  const slashArc = makeSlashArcMesh(4.4, isShadow ? 0x38bdf8 : 0xef4444);
  slashArc.position.y = 1.6;
  root.add(slashArc);

  return {
    root,
    body,
    torso,
    head,
    armL,
    armR,
    legL,
    legR,
    cape,
    ring,
    slashArc,
    flashMaterials,
    baseColors,
    dispose: () => disposeGroup(root),
  };
}

// =========================================================================
// SHADOW SOLDIER MODEL FACTORY (matches all 5 extractable shadows!)
// =========================================================================
export function createShadowModel(
  data: ShadowSoldierData,
  contactShadowTex: THREE.CanvasTexture
): ArticulatedRig {
  if (data.role === 'knight') return createBossModel(0x38bdf8, contactShadowTex, true, 0.62);
  if (data.role === 'colossus') return createBossModel(0xa855f7, contactShadowTex, true, 0.72);

  const rig = createEnemyModel(
    data.role === 'vanguard' ? 'sentinel' : data.role === 'caster' ? 'acolyte' : 'reaper',
    contactShadowTex
  );
  // Shift materials to spectral obsidian + glowing cyan/indigo soul trim
  rig.flashMaterials.forEach((m) => {
    m.color.setHex(0x090f24);
    m.emissive.setHex(data.role === 'caster' ? 0x818cf8 : 0x38bdf8);
    m.emissiveIntensity = 0.62;
    m.metalness = 0.82;
    m.roughness = 0.25;
  });
  return rig;
}

// =========================================================================
// PROCEDURAL ARTICULATED RIG ANIMATOR (Zero-GC joint angles!)
// =========================================================================
export function animateRig(rig: ArticulatedRig, pose: RigPose, t: number): void {
  // Smooth baseline reset
  let bodyY = 0;
  let torsoRx = 0;
  let torsoRy = 0;
  let armLRx = 0;
  let armRRx = 0;
  let armRRz = 0;
  let legLRx = 0;
  let legRRx = 0;
  let capeRx = 0.18 + Math.sin(t * 3.1) * 0.08;
  let slashOpacity = 0;
  let slashRot = 0;
  let novaOpacity = 0;
  let novaScale = 1;

  if (pose === 'idle') {
    bodyY = Math.sin(t * 2.8) * 0.04;
    armLRx = 0.15 + Math.sin(t * 2.2) * 0.06;
    armRRx = -0.18 - Math.sin(t * 2.2) * 0.06;
  } else if (pose === 'run' || pose === 'walk') {
    const freq = pose === 'run' ? 12 : 6.5;
    const amp = pose === 'run' ? 0.72 : 0.44;
    legLRx = Math.sin(t * freq) * amp;
    legRRx = -Math.sin(t * freq) * amp;
    armLRx = -Math.sin(t * freq) * amp * 0.75;
    armRRx = Math.sin(t * freq) * amp * 0.65;
    torsoRx = pose === 'run' ? 0.22 : 0.08;
    bodyY = Math.abs(Math.cos(t * freq)) * (pose === 'run' ? 0.12 : 0.06);
    capeRx = pose === 'run' ? 0.68 + Math.sin(t * 14) * 0.14 : 0.3;
  } else if (pose === 'atk1') {
    torsoRy = 0.48;
    torsoRx = 0.2;
    armRRx = -1.42;
    armRRz = -0.45;
    armLRx = 0.6;
    slashOpacity = 0.92;
    slashRot = 0.15;
  } else if (pose === 'atk2') {
    torsoRy = -0.48;
    torsoRx = 0.16;
    armLRx = -1.52;
    armRRx = 0.45;
    slashOpacity = 0.9;
    slashRot = Math.PI - 0.3;
  } else if (pose === 'atk3' || pose === 'atk4') {
    torsoRy = pose === 'atk4' ? 0.72 : 0.25;
    torsoRx = 0.32;
    armRRx = -1.68;
    armLRx = -1.5;
    legLRx = -0.35;
    legRRx = 0.35;
    slashOpacity = 1.0;
    slashRot = pose === 'atk4' ? Math.PI * 0.5 : 0;
  } else if (pose === 'dodge') {
    torsoRx = 0.58;
    bodyY = -0.18;
    armLRx = 0.95;
    armRRx = 0.95;
    capeRx = 1.1;
  } else if (pose === 'skill') {
    torsoRx = 0.46;
    armRRx = -1.65;
    armLRx = -1.25;
    capeRx = 1.15;
    slashOpacity = 1.0;
    slashRot = Math.sin(t * 42) * 2.5;
  } else if (pose === 'nova') {
    torsoRy = t * 18;
    armRRx = -1.5;
    armLRx = -1.5;
    novaOpacity = 0.95;
    novaScale = 1 + Math.sin(t * 20) * 0.22;
    slashOpacity = 0.95;
    slashRot = t * 22;
  } else if (pose === 'auth') {
    armRRx = -1.9;
    armLRx = -1.9;
    torsoRx = -0.18;
    bodyY = 0.22;
    novaOpacity = 0.75;
    novaScale = 1.4;
  } else if (pose === 'windup' || pose === 'windupCleave' || pose === 'windupSlam') {
    torsoRx = -0.22;
    armRRx = -2.35;
    armLRx = pose === 'windupSlam' ? -2.35 : -0.6;
  } else if (pose === 'cleave' || pose === 'slam') {
    torsoRx = 0.4;
    armRRx = -0.4;
    armLRx = pose === 'slam' ? -0.4 : 0.3;
    bodyY = pose === 'slam' ? -0.22 : 0;
    slashOpacity = 0.95;
    slashRot = 0;
  } else if (pose === 'charge') {
    torsoRx = 0.48;
    armRRx = -1.1;
    capeRx = 1.05;
  } else if (pose === 'kneel') {
    bodyY = -0.58;
    torsoRx = 0.38;
    armRRx = 0.3;
    armLRx = 0.2;
  } else if (pose === 'hurt') {
    torsoRx = -0.32;
    armLRx = -0.5;
    armRRx = -0.4;
  }

  rig.body.position.y = bodyY;
  rig.torso.rotation.x = torsoRx;
  rig.torso.rotation.y = torsoRy;
  rig.armL.rotation.x = armLRx;
  rig.armR.rotation.x = armRRx;
  rig.armR.rotation.z = armRRz;
  rig.legL.rotation.x = legLRx;
  rig.legR.rotation.x = legRRx;
  if (rig.cape) rig.cape.rotation.x = capeRx;
  if (rig.ring) rig.ring.rotation.z = t * 1.6;

  // Multi-segment centipede undulation
  if (rig.segments) {
    rig.segments.forEach((seg, i) => {
      seg.position.x = Math.sin(t * 7 + i * 0.9) * 0.14;
      seg.position.y = 0.38 + (1 - i / 4) * 0.72 + Math.cos(t * 8 + i * 0.7) * 0.06;
    });
  }

  if (rig.slashArc) {
    const sm = rig.slashArc.material as THREE.MeshBasicMaterial;
    sm.opacity = slashOpacity;
    rig.slashArc.rotation.z = slashRot;
  }
  if (rig.novaRing) {
    const nm = rig.novaRing.material as THREE.MeshBasicMaterial;
    nm.opacity = novaOpacity;
    rig.novaRing.scale.setScalar(novaScale);
  }
}
