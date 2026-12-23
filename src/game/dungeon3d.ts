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

  // Base plinth (multi-step)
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

  // Fluted octagonal shaft
  const shaftMat = new THREE.MeshStandardMaterial({
    map: textures.pillarAlbedo,
    roughness: 0.72,
    metalness: 0.18,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, height - 1.4, 8), shaftMat);
  shaft.position.y = 0.62 + (height - 1.4) / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Glowing carved rune band collar
  const runeBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.51, 0.04, 8, 16),
    new THREE.MeshBasicMaterial({ color: runeColor })
  );
  runeBand.rotation.x = Math.PI / 2;
  runeBand.position.y = 2.6;
  g.add(runeBand);

  // Iron strap collar
  const strap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.53, 0.53, 0.14, 8),
    darkTrimMat
  );
  strap.position.y = 2.42;
  g.add(strap);

  // Capital crown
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
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262c38,
    roughness: 0.42,
    metalness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0x9c7b42,
    roughness: 0.34,
    metalness: 0.88,
  });

  // Pedestal base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 0.24, 6), ironMat);
  base.position.y = 0.12;
  base.castShadow = true;
  g.add(base);

  // Stand stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.05, 8), ironMat);
  stem.position.y = 0.74;
  stem.castShadow = true;
  g.add(stem);

  // Brass bowl collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 12), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.24;
  g.add(collar);

  // Bowl
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.22, 0.36, 8), ironMat);
  bowl.position.y = 1.4;
  bowl.castShadow = true;
  g.add(bowl);

  // Coals
  const coals = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.32, 0.1, 8),
    new THREE.MeshBasicMaterial({ color: flameHex })
  );
  coals.position.y = 1.56;
  g.add(coals);

  // Layered stylized flame cone
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.78, 6),
    new THREE.MeshBasicMaterial({
      color: flameHex,
      transparent: true,
      opacity: 0.92,
    })
  );
  flame.position.y = 1.9;
  g.add(flame);

  // Dynamic point light
  const baseIntensity = isSoftwareGl ? 6.5 : 8.5;
  const light = new THREE.PointLight(flameHex, baseIntensity, 14, 1.5);
  light.position.y = 2.25;
  g.add(light);

  return {
    group: g,
    ref: { flame, light, baseIntensity, phase },
  };
}

function createGateArch(
  textures: DungeonTextureSet,
  portalHex: number,
  scale = 1
): { group: THREE.Group; core: THREE.Mesh } {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x1e2534,
    roughness: 0.68,
    metalness: 0.25,
  });
  const runeMat = new THREE.MeshBasicMaterial({ color: portalHex });

  // Outer carved stone ring
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.1 * scale, 0.36 * scale, 10, 24, Math.PI * 1.18), stoneMat);
  arch.rotation.z = -Math.PI * 0.09;
  arch.position.y = 2.0 * scale;
  arch.castShadow = true;
  g.add(arch);

  // Glowing inner rim
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(1.78 * scale, 0.08 * scale, 8, 24, Math.PI * 1.12), runeMat);
  innerRim.rotation.z = -Math.PI * 0.06;
  innerRim.position.y = 2.0 * scale;
  g.add(innerRim);

  // Swirling portal vortex disc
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

  // Pedestal steps
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(4.6 * scale, 0.22, 1.4 * scale), stoneMat);
  step1.position.y = 0.11;
  step1.receiveShadow = true;
  g.add(step1);

  return { group: g, core };
}

export function buildDungeonRoom(
  roomIndex: number,
  gate: GateDefinition,
  textures: DungeonTextureSet,
  isSoftwareGl: boolean
): DungeonRoomHandle {
  const group = new THREE.Group();
  const braziers: BrazierRef[] = [];
  const halfWidth = roomIndex === 2 ? 11.2 : 12.6;
  const halfDepth = roomIndex === 2 ? 4.6 : 4.2;

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x263042,
    roughness: 0.78,
    metalness: 0.14,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x151c29,
    roughness: 0.54,
    metalness: 0.45,
  });

  // Main flagstone floor
  const floorGeo = new THREE.PlaneGeometry(halfWidth * 2 + 8, halfDepth * 2 + 8);
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.floorAlbedo,
    bumpMap: textures.floorBump,
    bumpScale: 0.14,
    roughnessMap: textures.floorRoughness,
    roughness: 0.82,
    metalness: 0.12,
    color: new THREE.Color(gate.floorTint).multiplyScalar(2.6),
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Back wall
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.wallAlbedo,
    bumpMap: textures.wallBump,
    bumpScale: 0.18,
    roughness: 0.86,
    metalness: 0.08,
  });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2 + 8, 7.6, 0.8), wallMat);
  backWall.position.set(0, 3.8, -(halfDepth + 1.4));
  backWall.receiveShadow = true;
  group.add(backWall);

  // Horizontal cornice beam along back wall
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2 + 8, 0.46, 1.35), darkTrimMat);
  cornice.position.set(0, 6.2, -(halfDepth + 1.1));
  group.add(cornice);

  // Low front stone ledge edging (frames depth without blocking camera)
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2 + 4, 0.34, 0.55), darkTrimMat);
  frontLip.position.set(0, 0.08, halfDepth + 0.9);
  frontLip.receiveShadow = true;
  group.add(frontLip);

  // Subtle floor path runner (offset +0.015 on Y to prevent Z-fighting)
  const runnerMat = new THREE.MeshStandardMaterial({
    color: roomIndex === 2 ? 0x3b121b : 0x1a2438,
    roughness: 0.92,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(halfWidth * 2, 2.7), runnerMat);
  runner.rotation.x = -Math.PI / 2;
  runner.position.y = 0.016;
  runner.receiveShadow = true;
  group.add(runner);

  // Runner trim borders
  const trimMat = new THREE.MeshBasicMaterial({
    color: gate.accentHex,
    transparent: true,
    opacity: roomIndex === 2 ? 0.25 : 0.16,
  });
  [-1.36, 1.36].forEach((zOff) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(halfWidth * 2, 0.08), trimMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0.022, zOff);
    group.add(strip);
  });

  // Back-wall pillars spaced across chamber
  const pillarXs = roomIndex === 2 ? [-9.8, -5.2, 5.2, 9.8] : [-10.5, -5.2, 0, 5.2, 10.5];
  pillarXs.forEach((px) => {
    const p = createCompositePillar(textures, stoneMat, darkTrimMat, gate.accentHex, 6.4);
    p.position.set(px, 0, -(halfDepth + 0.45));
    group.add(p);
  });

  // Braziers providing warm/cool contrast
  const brazierXs = roomIndex === 2 ? [-7.6, -2.8, 2.8, 7.6] : [-7.8, -2.6, 2.6, 7.8];
  brazierXs.forEach((bx, idx) => {
    const { group: bGroup, ref } = createBrazier(gate.torchHex, idx * 1.37, isSoftwareGl);
    bGroup.position.set(bx, 0, -(halfDepth - 0.15));
    group.add(bGroup);
    braziers.push(ref);
  });

  // Room-specific hero landmarks
  let portalCore: THREE.Mesh | null = null;
  let exitPortalGroup: THREE.Group | null = null;
  let exitPortalCore: THREE.Mesh | null = null;
  let sigilMesh: THREE.Mesh | null = null;

  if (roomIndex === 0) {
    // Entry Blue Gate Portal on left side
    const entry = createGateArch(textures, gate.portalHex, 1.02);
    entry.group.position.set(-halfWidth + 0.6, 0, 0);
    entry.group.rotation.y = Math.PI / 2;
    group.add(entry.group);
    portalCore = entry.core;

    // Exit Gate on right side (brightens when room cleared)
    const exit = createGateArch(textures, gate.accentHex, 0.92);
    exit.group.position.set(halfWidth + 0.35, 0, 0);
    exit.group.rotation.y = -Math.PI / 2;
    exit.core.visible = false;
    group.add(exit.group);
    exitPortalGroup = exit.group;
    exitPortalCore = exit.core;
  } else if (roomIndex === 1) {
    // Sunken Reliquary — Stone sarcophagi along the back wall
    [-7.8, 7.8].forEach((sx) => {
      const tomb = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 1.15), stoneMat);
      body.position.y = 0.46;
      body.castShadow = true;
      body.receiveShadow = true;
      tomb.add(body);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 1.32), darkTrimMat);
      lid.position.set(0.12, 1.02, 0);
      lid.rotation.y = 0.06;
      lid.castShadow = true;
      tomb.add(lid);
      tomb.position.set(sx, 0, -(halfDepth - 0.9));
      group.add(tomb);
    });

    const exit = createGateArch(textures, gate.accentHex, 0.95);
    exit.group.position.set(halfWidth + 0.35, 0, 0);
    exit.group.rotation.y = -Math.PI / 2;
    exit.core.visible = false;
    group.add(exit.group);
    exitPortalGroup = exit.group;
    exitPortalCore = exit.core;
  } else {
    // Room 3: Throne of Ashes Boss Arena!
    const sigil = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 8.6),
      new THREE.MeshBasicMaterial({
        map: textures.sigilTexture,
        color: gate.accentHex,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    );
    sigil.rotation.x = -Math.PI / 2;
    sigil.position.set(1.2, 0.03, 0);
    group.add(sigil);
    sigilMesh = sigil;

    // Towering Obsidian Throne behind boss spawn
    const throne = new THREE.Group();
    const dais1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 3.2), darkTrimMat);
    dais1.position.y = 0.175;
    dais1.receiveShadow = true;
    throne.add(dais1);
    const dais2 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 2.2), stoneMat);
    dais2.position.y = 0.52;
    dais2.receiveShadow = true;
    throne.add(dais2);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.0, 1.2), darkTrimMat);
    seat.position.set(0, 1.15, -0.2);
    seat.castShadow = true;
    throne.add(seat);
    const backSlab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.6, 0.48), darkTrimMat);
    backSlab.position.set(0, 2.75, -0.78);
    backSlab.castShadow = true;
    throne.add(backSlab);
    // Throne crown spire
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.8, 4), stoneMat);
    spire.position.set(0, 5.4, -0.78);
    spire.rotation.y = Math.PI / 4;
    throne.add(spire);
    // Glowing rune banners flanking throne
    [-2.4, 2.4].forEach((bx) => {
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 3.6, 0.08),
        new THREE.MeshStandardMaterial({
          color: 0x5f1522,
          roughness: 0.9,
          metalness: 0.05,
        })
      );
      banner.position.set(bx, 3.6, -1.05);
      throne.add(banner);
    });
    throne.position.set(0.8, 0, -(halfDepth - 0.1));
    group.add(throne);

    // Overhead dramatic spotlight shaft glow
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(4.4, 9.5, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: gate.accentHex,
        transparent: true,
        opacity: 0.045,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.set(1.2, 4.6, 0);
    group.add(beam);
  }

  // Exit light glow when room is cleared (invisible until enabled)
  if (exitPortalGroup) {
    const exitLight = new THREE.PointLight(gate.accentHex, 4.2, 10, 1.6);
    exitLight.position.set(-1.1, 2.0, 0);
    exitPortalGroup.add(exitLight);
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
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    },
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

  // Vast crimson ash desert extending beyond arena into fog (no floating box!)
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

  // Subtle crimson survival ring decal on floor
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(10.6, 11.0, 48),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  group.add(ring);

  // Jagged basalt rock monoliths ringing the perimeter
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x2a1015,
    roughness: 0.92,
    metalness: 0.12,
  });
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

  // Two ominous blood-fire obelisks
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
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}
