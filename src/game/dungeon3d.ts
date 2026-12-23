import * as THREE from 'three';
import { DungeonTextureSet } from './textures';
import { GateDefinition } from './types';

export interface BrazierRef {
  flame: THREE.Mesh;
  light: THREE.PointLight;
  baseIntensity: number;
  phase: number;
}

export interface DungeonRoomHandle {
  group: THREE.Group;
  braziers: BrazierRef[];
  portalCore: THREE.Mesh | null;
  exitPortalGroup: THREE.Group | null;
  exitPortalCore: THREE.Mesh | null;
  sigilMesh: THREE.Mesh | null;
  halfWidth: number;
  halfDepth: number;
  dispose: () => void;
}

function createCompositePillar(
  textures: DungeonTextureSet,
  stoneMat: THREE.MeshStandardMaterial,
  darkTrimMat: THREE.MeshStandardMaterial,
  runeColor: number,
  height = 6.2
): THREE.Group {
  const g = new THREE.Group();
  const base1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.34, 1.55), darkTrimMat);
  base1.position.y = 0.17;
  base1.castShadow = true;
  base1.receiveShadow = true;
  g.add(base1);

  const base2 = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.28, 1.24), stoneMat);
  base2.position.y = 0.48;
  base2.castShadow = true;
  base2.receiveShadow = true;
  g.add(base2);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.52, height - 1.4, 8),
    new THREE.MeshStandardMaterial({ map: textures.pillarAlbedo, roughness: 0.72, metalness: 0.18 })
  );
  shaft.position.y = 0.62 + (height - 1.4) / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  const runeBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.51, 0.04, 8, 16),
    new THREE.MeshBasicMaterial({ color: runeColor })
  );
  runeBand.rotation.x = Math.PI / 2;
  runeBand.position.y = 2.6;
  g.add(runeBand);

  const cap1 = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.3, 1.28), stoneMat);
  cap1.position.y = height - 0.62;
  cap1.castShadow = true;
  g.add(cap1);

  const cap2 = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.36, 1.62), darkTrimMat);
  cap2.position.y = height - 0.28;
  cap2.castShadow = true;
  g.add(cap2);
  return g;
}

function createBrazier(
  flameHex: number,
  phase: number,
  isSoftwareGl: boolean
): { group: THREE.Group; ref: BrazierRef } {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.42, metalness: 0.82 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0x9c7b42, roughness: 0.34, metalness: 0.88 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 0.24, 6), ironMat);
  base.position.y = 0.12;
  base.castShadow = true;
  g.add(base);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.05, 8), ironMat);
  stem.position.y = 0.74;
  stem.castShadow = true;
  g.add(stem);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 12), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.24;
  g.add(collar);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.22, 0.36, 8), ironMat);
  bowl.position.y = 1.4;
  bowl.castShadow = true;
  g.add(bowl);

  const coals = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.32, 0.1, 8),
    new THREE.MeshBasicMaterial({ color: flameHex })
  );
  coals.position.y = 1.56;
  g.add(coals);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.78, 6),
    new THREE.MeshBasicMaterial({ color: flameHex, transparent: true, opacity: 0.92 })
  );
  flame.position.y = 1.9;
  g.add(flame);

  const baseIntensity = isSoftwareGl ? 6.5 : 8.5;
  const light = new THREE.PointLight(flameHex, baseIntensity, 15, 1.5);
  light.position.y = 2.25;
  g.add(light);

  return { group: g, ref: { flame, light, baseIntensity, phase } };
}

function createGateArch(
  textures: DungeonTextureSet,
  portalHex: number,
  scale = 1
): { group: THREE.Group; core: THREE.Mesh } {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x1e2534, roughness: 0.65, metalness: 0.28 });
  const runeMat = new THREE.MeshBasicMaterial({ color: portalHex });

  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(2.1 * scale, 0.36 * scale, 10, 28, Math.PI * 1.2),
    stoneMat
  );
  arch.rotation.z = -Math.PI * 0.1;
  arch.position.y = 2.0 * scale;
  arch.castShadow = true;
  g.add(arch);

  const innerRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.78 * scale, 0.08 * scale, 8, 28, Math.PI * 1.14),
    runeMat
  );
  innerRim.rotation.z = -Math.PI * 0.07;
  innerRim.position.y = 2.0 * scale;
  g.add(innerRim);

  const core = new THREE.Mesh(
    new THREE.CircleGeometry(1.78 * scale, 32),
    new THREE.MeshBasicMaterial({
      map: textures.portalTexture,
      color: portalHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  core.position.set(0, 2.0 * scale, -0.02);
  g.add(core);

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(4.6 * scale, 0.24, 1.4 * scale), stoneMat);
  step1.position.y = 0.12;
  step1.receiveShadow = true;
  g.add(step1);

  return { group: g, core };
}

function disposeGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.geometry.dispose();
      if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
      else m.material.dispose();
    }
  });
}

// =========================================================================
// MAIN MENU SHRINE HUB (Hero stands on glowing obsidian dais before Gate!)
// =========================================================================
export function buildMenuShrine(
  gate: GateDefinition,
  textures: DungeonTextureSet,
  isSoftwareGl: boolean
): DungeonRoomHandle {
  const group = new THREE.Group();
  const braziers: BrazierRef[] = [];

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x263147, roughness: 0.72, metalness: 0.2 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.48, metalness: 0.56 });

  // Broad cathedral floor extending into fog
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 60),
    new THREE.MeshStandardMaterial({
      map: textures.floorAlbedo,
      bumpMap: textures.floorBump,
      bumpScale: 0.12,
      roughnessMap: textures.floorRoughness,
      roughness: 0.78,
      metalness: 0.16,
      color: new THREE.Color(gate.floorTint).multiplyScalar(2.4),
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Elevated circular obsidian hero dais
  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.65, 0.24, 32), darkTrimMat);
  dais1.position.set(1.4, 0.12, 0);
  dais1.receiveShadow = true;
  group.add(dais1);

  const daisRim = new THREE.Mesh(
    new THREE.TorusGeometry(4.2, 0.055, 8, 48),
    new THREE.MeshBasicMaterial({ color: gate.accentHex })
  );
  daisRim.rotation.x = Math.PI / 2;
  daisRim.position.set(1.4, 0.25, 0);
  group.add(daisRim);

  const sigil = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 7.2),
    new THREE.MeshBasicMaterial({
      map: textures.sigilTexture,
      color: gate.accentHex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  sigil.rotation.x = -Math.PI / 2;
  sigil.position.set(1.4, 0.26, 0);
  group.add(sigil);

  // Monumental ranked Gate Portal directly behind hero
  const portal = createGateArch(textures, gate.portalHex, 1.85);
  portal.group.position.set(1.4, 0, -4.6);
  group.add(portal.group);

  // Flanked colonnade pillars curving around shrine
  [-7.2, -3.6, 6.4, 10.0].forEach((px, i) => {
    const p = createCompositePillar(textures, stoneMat, darkTrimMat, gate.accentHex, 7.2);
    p.position.set(px, 0, -5.2 - (i === 0 || i === 3 ? -1.4 : 0));
    group.add(p);
  });

  // Braziers framing dais
  [
    [-2.5, -1.8],
    [5.3, -1.8],
    [-4.8, -3.6],
    [7.6, -3.6],
  ].forEach(([bx, bz], i) => {
    const { group: bGroup, ref } = createBrazier(gate.torchHex, i * 1.4, isSoftwareGl);
    bGroup.position.set(bx, 0, bz);
    group.add(bGroup);
    braziers.push(ref);
  });

  // Dramatic portal backlight
  const portalGlow = new THREE.PointLight(gate.portalHex, isSoftwareGl ? 10 : 14, 22, 1.3);
  portalGlow.position.set(1.4, 3.6, -3.6);
  group.add(portalGlow);

  return {
    group,
    braziers,
    portalCore: portal.core,
    exitPortalGroup: null,
    exitPortalCore: null,
    sigilMesh: sigil,
    halfWidth: 12,
    halfDepth: 5,
    dispose: () => disposeGroup(group),
  };
}

// =========================================================================
// 4-ROOM RANKED DUNGEON CHAMBER BUILDER
// =========================================================================
export function buildDungeonRoom(
  roomIndex: number,
  gate: GateDefinition,
  textures: DungeonTextureSet,
  isSoftwareGl: boolean
): DungeonRoomHandle {
  const group = new THREE.Group();
  const braziers: BrazierRef[] = [];
  const isBossRoom = roomIndex === 3;
  const halfWidth = isBossRoom ? 11.6 : 13.0;
  const halfDepth = isBossRoom ? 4.8 : 4.4;

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x263042, roughness: 0.78, metalness: 0.14 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x151c29, roughness: 0.54, metalness: 0.45 });

  // Floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(halfWidth * 2 + 10, halfDepth * 2 + 10),
    new THREE.MeshStandardMaterial({
      map: textures.floorAlbedo,
      bumpMap: textures.floorBump,
      bumpScale: 0.14,
      roughnessMap: textures.floorRoughness,
      roughness: 0.82,
      metalness: 0.12,
      color: new THREE.Color(gate.floorTint).multiplyScalar(2.6),
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Back wall
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 2 + 10, 7.8, 0.8),
    new THREE.MeshStandardMaterial({
      map: textures.wallAlbedo,
      bumpMap: textures.wallBump,
      bumpScale: 0.18,
      roughness: 0.86,
      metalness: 0.08,
    })
  );
  backWall.position.set(0, 3.9, -(halfDepth + 1.4));
  backWall.receiveShadow = true;
  group.add(backWall);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2 + 10, 0.48, 1.35), darkTrimMat);
  cornice.position.set(0, 6.4, -(halfDepth + 1.1));
  group.add(cornice);

  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2 + 4, 0.34, 0.55), darkTrimMat);
  frontLip.position.set(0, 0.08, halfDepth + 0.9);
  frontLip.receiveShadow = true;
  group.add(frontLip);

  const runner = new THREE.Mesh(
    new THREE.PlaneGeometry(halfWidth * 2, 2.8),
    new THREE.MeshStandardMaterial({
      color: isBossRoom ? 0x3b121b : 0x1a2438,
      roughness: 0.92,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  runner.rotation.x = -Math.PI / 2;
  runner.position.y = 0.016;
  runner.receiveShadow = true;
  group.add(runner);

  const trimMat = new THREE.MeshBasicMaterial({
    color: gate.accentHex,
    transparent: true,
    opacity: isBossRoom ? 0.28 : 0.18,
  });
  [-1.42, 1.42].forEach((zOff) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(halfWidth * 2, 0.08), trimMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0.022, zOff);
    group.add(strip);
  });

  // Back pillars
  const pillarXs = isBossRoom ? [-10.0, -5.4, 5.4, 10.0] : [-10.8, -5.4, 0, 5.4, 10.8];
  pillarXs.forEach((px) => {
    const p = createCompositePillar(textures, stoneMat, darkTrimMat, gate.accentHex, 6.6);
    p.position.set(px, 0, -(halfDepth + 0.45));
    group.add(p);
  });

  // Braziers
  const brazierXs = isBossRoom ? [-7.8, -2.8, 2.8, 7.8] : [-8.1, -2.7, 2.7, 8.1];
  brazierXs.forEach((bx, idx) => {
    const { group: bGroup, ref } = createBrazier(gate.torchHex, idx * 1.37, isSoftwareGl);
    bGroup.position.set(bx, 0, -(halfDepth - 0.15));
    group.add(bGroup);
    braziers.push(ref);
  });

  let portalCore: THREE.Mesh | null = null;
  let exitPortalGroup: THREE.Group | null = null;
  let exitPortalCore: THREE.Mesh | null = null;
  let sigilMesh: THREE.Mesh | null = null;

  if (roomIndex === 0) {
    const entry = createGateArch(textures, gate.portalHex, 1.05);
    entry.group.position.set(-halfWidth + 0.5, 0, 0);
    entry.group.rotation.y = Math.PI / 2;
    group.add(entry.group);
    portalCore = entry.core;
  } else if (roomIndex === 1) {
    // Sunken Reliquary — sarcophagi
    [-8.0, 8.0].forEach((sx) => {
      const tomb = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 1.15), stoneMat);
      body.position.y = 0.46;
      body.castShadow = true;
      tomb.add(body);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 1.32), darkTrimMat);
      lid.position.set(0.12, 1.02, 0);
      lid.rotation.y = 0.06;
      tomb.add(lid);
      tomb.position.set(sx, 0, -(halfDepth - 0.9));
      group.add(tomb);
    });
  } else if (roomIndex === 2) {
    // Elite Sanctum — Glowing central rune altar & guardian statues
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.35, 0.18, 12), darkTrimMat);
    altar.position.set(0, 0.09, 0);
    altar.receiveShadow = true;
    group.add(altar);

    const sigil = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      new THREE.MeshBasicMaterial({
        map: textures.sigilTexture,
        color: gate.accentHex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    );
    sigil.rotation.x = -Math.PI / 2;
    sigil.position.set(0, 0.2, 0);
    group.add(sigil);
    sigilMesh = sigil;

    [-7.2, 7.2].forEach((sx) => {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), stoneMat);
      ped.position.set(sx, 0.7, -(halfDepth - 0.8));
      ped.castShadow = true;
      group.add(ped);
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 0),
        new THREE.MeshStandardMaterial({
          color: gate.accentHex,
          emissive: gate.accentHex,
          emissiveIntensity: 0.9,
          roughness: 0.15,
          metalness: 0.6,
        })
      );
      crystal.position.set(sx, 2.35, -(halfDepth - 0.8));
      group.add(crystal);
    });
  } else {
    // Room 4 (index 3): Boss Throne Arena
    const sigil = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 9.2),
      new THREE.MeshBasicMaterial({
        map: textures.sigilTexture,
        color: gate.accentHex,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    );
    sigil.rotation.x = -Math.PI / 2;
    sigil.position.set(1.2, 0.03, 0);
    group.add(sigil);
    sigilMesh = sigil;

    const throne = new THREE.Group();
    const dais1 = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.36, 3.4), darkTrimMat);
    dais1.position.y = 0.18;
    dais1.receiveShadow = true;
    throne.add(dais1);
    const dais2 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.36, 2.3), stoneMat);
    dais2.position.y = 0.54;
    dais2.receiveShadow = true;
    throne.add(dais2);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 1.25), darkTrimMat);
    seat.position.set(0, 1.18, -0.2);
    seat.castShadow = true;
    throne.add(seat);
    const backSlab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 4.9, 0.5), darkTrimMat);
    backSlab.position.set(0, 2.9, -0.78);
    backSlab.castShadow = true;
    throne.add(backSlab);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.9, 4), stoneMat);
    spire.position.set(0, 5.7, -0.78);
    spire.rotation.y = Math.PI / 4;
    throne.add(spire);
    [-2.5, 2.5].forEach((bx) => {
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 3.8, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x5f1522, roughness: 0.9, metalness: 0.05 })
      );
      banner.position.set(bx, 3.7, -1.05);
      throne.add(banner);
    });
    throne.position.set(0.8, 0, -(halfDepth - 0.1));
    group.add(throne);

    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(4.6, 10, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: gate.accentHex,
        transparent: true,
        opacity: 0.045,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.set(1.2, 4.8, 0);
    group.add(beam);
  }

  if (!isBossRoom) {
    const exit = createGateArch(textures, gate.accentHex, 0.95);
    exit.group.position.set(halfWidth + 0.35, 0, 0);
    exit.group.rotation.y = -Math.PI / 2;
    exit.core.visible = false;
    const exitLight = new THREE.PointLight(gate.accentHex, 4.2, 10, 1.6);
    exitLight.position.set(-1.1, 2.0, 0);
    exit.group.add(exitLight);
    group.add(exit.group);
    exitPortalGroup = exit.group;
    exitPortalCore = exit.core;
  }

  return {
    group,
    braziers,
    portalCore,
    exitPortalGroup,
    exitPortalCore,
    sigilMesh,
    halfWidth,
    halfDepth,
    dispose: () => disposeGroup(group),
  };
}

export function buildPenaltyZone(
  textures: DungeonTextureSet,
  isSoftwareGl: boolean
): DungeonRoomHandle {
  const group = new THREE.Group();
  const braziers: BrazierRef[] = [];
  const halfWidth = 11.8;
  const halfDepth = 5.4;

  const desert = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 90),
    new THREE.MeshStandardMaterial({
      map: textures.penaltyFloorAlbedo,
      roughness: 0.96,
      metalness: 0.02,
      color: 0xcc5a52,
    })
  );
  desert.rotation.x = -Math.PI / 2;
  desert.receiveShadow = true;
  group.add(desert);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(10.6, 11.0, 48),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  group.add(ring);

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x2a1015, roughness: 0.92, metalness: 0.12 });
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 1.15 - Math.PI * 0.075;
    const dist = 14 + (i % 3) * 3.2;
    const h = 3.5 + (i % 4) * 2.1;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.1 + (i % 2) * 0.6, h, 5), rockMat);
    spire.position.set(Math.cos(angle) * dist * 1.15, h * 0.42, -Math.abs(Math.sin(angle)) * dist * 0.62 - 2.5);
    spire.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.12;
    spire.castShadow = true;
    group.add(spire);
  }

  [-6.8, 6.8].forEach((bx, idx) => {
    const { group: bGroup, ref } = createBrazier(0xef4444, idx * 2.1, isSoftwareGl);
    bGroup.position.set(bx, 0, -4.6);
    group.add(bGroup);
    braziers.push(ref);
  });

  return {
    group,
    braziers,
    portalCore: null,
    exitPortalGroup: null,
    exitPortalCore: null,
    sigilMesh: null,
    halfWidth,
    halfDepth,
    dispose: () => disposeGroup(group),
  };
}
