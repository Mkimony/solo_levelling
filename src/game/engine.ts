import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { buildDungeonRoom, buildPenaltyZone, DungeonRoomHandle } from './dungeon3d';
import {
  BossPose,
  createSpriteLibrary,
  EnemyKind,
  EnemyPose,
  HunterPose,
  SpriteLibrary,
} from './sprites';
import { clearSave, loadSave, persistSave } from './storage';
import { createDungeonTextures, DungeonTextureSet } from './textures';
import {
  ArisePromptPos,
  BannerMessage,
  computeDerivedStats,
  EnemyHudBar,
  FloatingDamage,
  GameMode,
  GATE_DEFINITIONS,
  GateDefinition,
  GateRank,
  HudSnapshot,
  ROOM_NAMES,
  SaveState,
  ShadowHudTag,
  ShadowId,
  StatKey,
  xpForLevel,
} from './types';

// Reusable module-scope math helpers (zero GC in render loop)
const _projVec = new THREE.Vector3();
const _tmpColor = new THREE.Color();

interface Particle {
  mesh: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size0: number;
  gravity: number;
}

interface Afterimage {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface Projectile {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  life: number;
  fromShadow: boolean;
  radius: number;
}

interface Telegraph {
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  kind: 'circle' | 'rect';
  x: number;
  z: number;
  radius: number;
  width: number;
  depth: number;
  dir: number;
  timer: number;
  duration: number;
  damage: number;
  resolved: boolean;
  color: number;
  onResolve?: () => void;
}

interface EnemyEntity {
  id: number;
  kind: EnemyKind | 'boss';
  name: string;
  isBoss: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number; // 1 right, -1 left
  hp: number;
  maxHp: number;
  stagger: number;
  maxStagger: number;
  staggerTimer: number;
  attackDmg: number;
  speed: number;
  radius: number;
  spriteW: number;
  spriteH: number;
  group: THREE.Group;
  spriteMesh: THREE.Mesh;
  spriteMat: THREE.MeshBasicMaterial;
  shadowBlob: THREE.Mesh;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'recover' | 'hurt' | 'kneel' | 'dead';
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  animTime: number;
  bossPattern: 'cleave' | 'slam' | 'charge' | 'nova';
  bossPatternIdx: number;
  enraged: boolean;
  chargeDir: number;
  chargeHitPlayer: boolean;
  xpReward: number;
}

interface ShadowEntity {
  id: number;
  dataId: ShadowId;
  name: string;
  role: 'knight' | 'vanguard' | 'caster';
  x: number;
  z: number;
  facing: number;
  baseDamage: number;
  group: THREE.Group;
  spriteMesh: THREE.Mesh;
  spriteMat: THREE.MeshBasicMaterial;
  shadowBlob: THREE.Mesh;
  attackCooldown: number;
  attackAnim: number;
  animTime: number;
  burstTimer: number;
}

interface FloatingDmgInternal {
  id: number;
  wx: number;
  wy: number;
  wz: number;
  text: string;
  kind: FloatingDamage['kind'];
  life: number;
  maxLife: number;
}

export class AshenGateEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onContextLost: () => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private textures: DungeonTextureSet;
  private sprites: SpriteLibrary;
  private isSoftwareGl: boolean;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private roomHandle: DungeonRoomHandle | null = null;
  private entityLayer = new THREE.Group();
  private vfxLayer = new THREE.Group();

  // Ambient drifting embers
  private ambientEmbers: THREE.Points;
  private emberBasePos: Float32Array;

  // Player
  private playerGroup = new THREE.Group();
  private playerSprite: THREE.Mesh;
  private playerMat: THREE.MeshBasicMaterial;
  private playerShadow: THREE.Mesh;
  private px = -6;
  private pz = 0;
  private pvx = 0;
  private pvz = 0;
  private pFacing = 1;
  private pHp = 270;
  private pMp = 130;
  private pInvuln = 0;
  private pHitFlash = 0;
  private pAnimTime = 0;
  private pState: 'idle' | 'run' | 'attack' | 'dodge' | 'skill' | 'hurt' = 'idle';
  private pStateTimer = 0;
  private pAttackHitDone = false;
  private comboStep = 0;
  private comboResetTimer = 0;
  private comboBuffer = false;
  private comboCount = 0;
  private comboDisplayTimer = 0;
  private dodgeCooldown = 0;
  private dodgeMaxCooldown = 0.78;
  private dodgeDirX = 1;
  private dodgeDirZ = 0;
  private skillCooldown = 0;
  private skillMaxCooldown = 3.2;
  private skillHitsLeft = 0;
  private skillTickTimer = 0;
  private summonCooldown = 0;
  private summonMaxCooldown = 6.0;
  private afterimageTimer = 0;

  // Game & Progression State
  private save: SaveState;
  private mode: GameMode = 'TITLE';
  private systemOpen = false;
  private activeGate: GateDefinition = GATE_DEFINITIONS[0];
  private roomIndex = 0;
  private roomCleared = false;
  private elapsedSeconds = 0;
  private killsThisRun = 0;
  private xpEarnedThisRun = 0;
  private penaltyTimeLeft = 0;
  private penaltyDuration = 25;
  private penaltySpawnTimer = 0;
  private lastExtractedName: string | null = null;
  private penaltyFailedDebuff = false;

  // Extraction state
  private extractBossRef: EnemyEntity | null = null;
  private extractAttemptsLeft = 3;
  private extractTimer = 0;
  private extractInProgress = false;

  // Entities & pools
  private nextId = 1;
  private enemies: EnemyEntity[] = [];
  private shadows: ShadowEntity[] = [];
  private particles: Particle[] = [];
  private afterimages: Afterimage[] = [];
  private projectiles: Projectile[] = [];
  private telegraphs: Telegraph[] = [];
  private floatingDamages: FloatingDmgInternal[] = [];
  private banner: (BannerMessage & { timer: number }) | null = null;

  // Camera & Juice
  private camX = -2;
  private camY = 5.4;
  private camZ = 12.6;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;

  // Input
  private keys = new Set<string>();
  private frameId = 0;
  private lastTime = 0;
  private clockElapsed = 0;
  private hudEmitTimer = 0;
  private disposed = false;

  // Shared geometries for pooled effects
  private planeGeo1 = new THREE.PlaneGeometry(1, 1);
  private projGeo = new THREE.SphereGeometry(0.28, 10, 10);

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onContextLost: () => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextLost = onContextLost;

    this.save = loadSave();
    this.activeGate =
      GATE_DEFINITIONS.find((g) => g.rank === this.save.selectedRank) ?? GATE_DEFINITIONS[0];

    // Software WebGL detection from GPU renderer string
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // WebGL context safety
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);

    // Scene & Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.activeGate.fogColor);
    this.scene.fog = new THREE.FogExp2(this.activeGate.fogColor, 0.032);

    // Studio RoomEnvironment reflection map
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

    // Side-angled 2.5D beat-'em-up camera
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 140);
    this.camera.position.set(0, 5.4, 13.0);
    this.camera.lookAt(0, 1.2, 0);

    // Warm/cool 3-point dungeon lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x7aa2f7, 0x151822, 0.9);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe1b5, 1.8);
    this.keyLight.position.set(8, 14, 10);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 12;
    this.keyLight.shadow.camera.bottom = -12;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    this.rimLight.position.set(-10, 6, -12);
    this.scene.add(this.rimLight);

    // Assets
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createDungeonTextures(maxAniso);
    this.sprites = createSpriteLibrary();

    // Layers
    this.scene.add(this.entityLayer);
    this.scene.add(this.vfxLayer);

    // Player mesh setup (bottom-center pivot via offset)
    this.playerMat = new THREE.MeshBasicMaterial({
      map: this.sprites.hunter.idle,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    });
    this.playerSprite = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), this.playerMat);
    this.playerSprite.position.y = 1.15;
    this.playerGroup.add(this.playerSprite);

    this.playerShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.75),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      })
    );
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.playerShadow.position.y = 0.035;
    this.playerGroup.add(this.playerShadow);
    this.entityLayer.add(this.playerGroup);

    // Ambient floating embers
    const emberCount = 55;
    const pos = new Float32Array(emberCount * 3);
    this.emberBasePos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 26;
      pos[i * 3 + 1] = 0.3 + Math.random() * 5.2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
      this.emberBasePos[i * 3] = pos[i * 3];
      this.emberBasePos[i * 3 + 1] = pos[i * 3 + 1];
      this.emberBasePos[i * 3 + 2] = pos[i * 3 + 2];
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.ambientEmbers = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({
        map: this.textures.emberTexture,
        color: this.activeGate.accentHex,
        size: 0.19,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.ambientEmbers);

    // Build initial title backdrop scene (live 3D crypt with Kael before portal!)
    this.loadRoom(0, false);
    this.resetPlayerStatsToFull();
    this.px = -6.2;
    this.pz = 0.2;
    this.pFacing = 1;
    this.syncPlayerTransform();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.emitHud();
    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLost();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Tab'
    ) {
      e.preventDefault();
    }

    soundEngine.unlock();

    if (e.repeat) return;

    // System Window toggle
    if ((code === 'Tab' || code === 'KeyC') && this.mode !== 'TITLE') {
      this.toggleSystem();
      return;
    }

    if (code === 'Escape' && this.systemOpen) {
      this.systemOpen = false;
      soundEngine.playSystemBlip();
      this.emitHud();
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    this.keys.add(code);

    if (this.systemOpen) return;

    if (this.mode === 'EXTRACTING' && (code === 'KeyQ' || code === 'KeyR' || code === 'Enter')) {
      this.attemptExtraction();
      return;
    }

    if (this.mode === 'PLAYING' || this.mode === 'PENALTY') {
      if (code === 'KeyJ' || code === 'KeyZ') this.triggerAttack();
      else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') this.triggerDodge();
      else if (code === 'KeyE' || code === 'KeyL') this.triggerSkill();
      else if (code === 'KeyQ' || code === 'KeyR') this.triggerShadowBurst();
      else if (code === 'KeyH' || code === 'KeyF') this.usePotion();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  // =========================================================================
  // PUBLIC API (called by React UI / HUD buttons)
  // =========================================================================
  public startGate(rank?: GateRank): void {
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    if (rank) {
      const idx = GATE_DEFINITIONS.findIndex((g) => g.rank === rank);
      if (idx >= 0 && idx <= this.save.unlockedRankIndex) {
        this.save.selectedRank = rank;
        persistSave(this.save);
      }
    }
    this.activeGate =
      GATE_DEFINITIONS.find((g) => g.rank === this.save.selectedRank) ?? GATE_DEFINITIONS[0];

    this.systemOpen = false;
    this.mode = 'PLAYING';
    this.elapsedSeconds = 0;
    this.killsThisRun = 0;
    this.xpEarnedThisRun = 0;
    this.lastExtractedName = null;
    this.penaltyFailedDebuff = this.save.penaltyDebuffTimer > 0;
    this.resetPlayerStatsToFull();
    this.loadRoom(0, true);
    this.showBanner(`${this.activeGate.rank}-Rank Gate: ${this.activeGate.name}`, ROOM_NAMES[0], 'cyan');
    this.emitHud();
  }

  public startPenaltyZone(): void {
    soundEngine.unlock();
    soundEngine.playBossTelegraph();
    this.systemOpen = false;
    this.mode = 'PENALTY';
    this.penaltyTimeLeft = this.penaltyDuration;
    this.penaltySpawnTimer = 0.6;
    this.killsThisRun = 0;
    this.xpEarnedThisRun = 0;
    this.resetPlayerStatsToFull();
    this.loadPenaltyArena();
    this.showBanner('PENALTY ZONE', 'Daily Quest Skipped — Survive 25 seconds', 'crimson');
    this.emitHud();
  }

  public returnToTitle(): void {
    this.systemOpen = false;
    this.mode = 'TITLE';
    this.loadRoom(0, false);
    this.px = -6.2;
    this.pz = 0.2;
    this.pFacing = 1;
    this.syncPlayerTransform();
    this.emitHud();
  }

  public toggleSystem(): void {
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    this.systemOpen = !this.systemOpen;
    this.keys.clear();
    this.emitHud();
  }

  public toggleMute(): void {
    soundEngine.toggleMute();
    this.emitHud();
  }

  public allocateStat(stat: StatKey): void {
    if (this.save.statPoints <= 0) return;
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    const prevDerived = this.getDerived();
    this.save.stats[stat] += 1;
    this.save.statPoints -= 1;
    const nextDerived = this.getDerived();
    // Preserve HP/MP increase immediately
    if (nextDerived.maxHp > prevDerived.maxHp) this.pHp += nextDerived.maxHp - prevDerived.maxHp;
    if (nextDerived.maxMp > prevDerived.maxMp) this.pMp += nextDerived.maxMp - prevDerived.maxMp;
    persistSave(this.save);
    this.emitHud();
  }

  public resetStats(): void {
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    const base = { str: 10, agi: 10, vit: 10, int: 8, per: 8 };
    const refunded =
      this.save.stats.str - base.str +
      (this.save.stats.agi - base.agi) +
      (this.save.stats.vit - base.vit) +
      (this.save.stats.int - base.int) +
      (this.save.stats.per - base.per);
    if (refunded <= 0) return;
    this.save.stats = { ...base };
    this.save.statPoints += refunded;
    const d = this.getDerived();
    this.pHp = Math.min(this.pHp, d.maxHp);
    this.pMp = Math.min(this.pMp, d.maxMp);
    persistSave(this.save);
    this.emitHud();
  }

  public claimDailyReward(): void {
    const d = this.save.daily;
    if (d.rewardClaimed) return;
    if (d.kills < d.killsTarget || d.skills < d.skillsTarget || d.gatesCleared < d.gatesTarget) return;
    soundEngine.unlock();
    soundEngine.playLevelUp();
    d.rewardClaimed = true;
    this.save.statPoints += 4;
    this.save.potions += 2;
    this.resetPlayerStatsToFull();
    persistSave(this.save);
    this.showBanner('DAILY QUEST COMPLETE', '+4 Stat Points · +2 Elixirs · Full Recovery', 'cyan');
    this.emitHud();
  }

  public skipDayPenalty(): void {
    this.save.daily.day += 1;
    this.save.daily.kills = 0;
    this.save.daily.skills = 0;
    this.save.daily.gatesCleared = 0;
    this.save.daily.rewardClaimed = false;
    persistSave(this.save);
    this.startPenaltyZone();
  }

  public toggleShadowActive(id: ShadowId): void {
    const s = this.save.shadows.find((sh) => sh.id === id);
    if (!s || !s.extracted) return;
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    s.active = !s.active;
    persistSave(this.save);
    if (this.mode === 'PLAYING' || this.mode === 'PENALTY') {
      this.rebuildShadowEntities();
    }
    this.emitHud();
  }

  public selectGateRank(rank: GateRank): void {
    const idx = GATE_DEFINITIONS.findIndex((g) => g.rank === rank);
    if (idx < 0 || idx > this.save.unlockedRankIndex) return;
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    this.save.selectedRank = rank;
    this.activeGate = GATE_DEFINITIONS[idx];
    persistSave(this.save);
    this.emitHud();
  }

  public wipeSave(): void {
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    this.save = clearSave();
    this.activeGate = GATE_DEFINITIONS[0];
    this.returnToTitle();
  }

  public pointerAttack(button: number): void {
    if (this.systemOpen) return;
    soundEngine.unlock();
    if (this.mode === 'EXTRACTING') {
      this.attemptExtraction();
      return;
    }
    if (this.mode !== 'PLAYING' && this.mode !== 'PENALTY') return;
    if (button === 2) this.triggerSkill();
    else this.triggerAttack();
  }

  public triggerAttack(): void {
    if (this.systemOpen || (this.mode !== 'PLAYING' && this.mode !== 'PENALTY')) return;
    if (this.pState === 'dodge' || this.pState === 'skill') return;

    if (this.pState === 'attack') {
      this.comboBuffer = true;
      return;
    }

    this.pState = 'attack';
    this.pStateTimer = this.comboStep === 2 ? 0.3 : 0.21;
    this.pAttackHitDone = false;
    this.comboResetTimer = 0.72;

    // Slight forward lunge for crunchy beat-'em-up feel
    const lunge = this.comboStep === 2 ? 5.2 : 3.2;
    this.pvx = this.pFacing * lunge;
    soundEngine.playSwing(this.comboStep);
  }

  public triggerDodge(): void {
    if (this.systemOpen || (this.mode !== 'PLAYING' && this.mode !== 'PENALTY')) return;
    if (this.dodgeCooldown > 0 || this.pState === 'dodge') return;

    const { ix, iz } = this.readMoveInput();
    this.dodgeDirX = ix !== 0 || iz !== 0 ? ix : this.pFacing;
    this.dodgeDirZ = iz;
    const len = Math.hypot(this.dodgeDirX, this.dodgeDirZ) || 1;
    this.dodgeDirX /= len;
    this.dodgeDirZ /= len;
    if (this.dodgeDirX !== 0) this.pFacing = this.dodgeDirX > 0 ? 1 : -1;

    const d = this.getDerived();
    this.pState = 'dodge';
    this.pStateTimer = 0.2;
    this.pInvuln = 0.34;
    this.dodgeCooldown = this.dodgeMaxCooldown * d.cooldownMult;
    soundEngine.playDodge();
    this.spawnBurst(this.px, 0.9, this.pz, 0x38bdf8, 8, 2.5);
  }

  public triggerSkill(): void {
    if (this.systemOpen || (this.mode !== 'PLAYING' && this.mode !== 'PENALTY')) return;
    if (this.skillCooldown > 0 || this.pMp < 18 || this.pState === 'skill') return;

    const d = this.getDerived();
    this.pMp -= 18;
    this.skillCooldown = this.skillMaxCooldown * d.cooldownMult;
    this.pState = 'skill';
    this.pStateTimer = 0.42;
    this.pInvuln = 0.42;
    this.skillHitsLeft = 3;
    this.skillTickTimer = 0.04;
    this.pvx = this.pFacing * 11.5;

    if (this.save.daily.skills < this.save.daily.skillsTarget) {
      this.save.daily.skills += 1;
      persistSave(this.save);
    }

    soundEngine.playSkill();
    this.addShake(0.18, 0.14);
    this.spawnBurst(this.px, 1.0, this.pz, 0x818cf8, 14, 3.8);
    this.emitHud();
  }

  public triggerShadowBurst(): void {
    if (this.mode === 'EXTRACTING') {
      this.attemptExtraction();
      return;
    }
    if (this.systemOpen || (this.mode !== 'PLAYING' && this.mode !== 'PENALTY')) return;
    if (this.shadows.length === 0 || this.summonCooldown > 0) return;

    const d = this.getDerived();
    this.summonCooldown = this.summonMaxCooldown * d.cooldownMult;
    soundEngine.playArise(true);
    this.addShake(0.24, 0.18);
    this.showBanner('SHADOW COMMAND', 'Shadow Soldiers surge forward', 'violet');

    this.shadows.forEach((sh) => {
      sh.burstTimer = 4.0;
      sh.attackCooldown = 0;
      this.spawnBurst(sh.x, 1.1, sh.z, 0x38bdf8, 16, 4.2);
    });
    this.emitHud();
  }

  public usePotion(): void {
    if (this.systemOpen || (this.mode !== 'PLAYING' && this.mode !== 'PENALTY')) return;
    if (this.save.potions <= 0) return;
    const d = this.getDerived();
    if (this.pHp >= d.maxHp && this.pMp >= d.maxMp) return;

    this.save.potions -= 1;
    const healHp = Math.round(d.maxHp * 0.55);
    const healMp = Math.round(d.maxMp * 0.45);
    this.pHp = Math.min(d.maxHp, this.pHp + healHp);
    this.pMp = Math.min(d.maxMp, this.pMp + healMp);
    soundEngine.playLevelUp();
    this.addFloatingDmg(this.px, 2.2, this.pz, `+${healHp} HP`, 'heal');
    this.spawnBurst(this.px, 1.1, this.pz, 0x34d399, 14, 3.0);
    persistSave(this.save);
    this.emitHud();
  }

  public attemptExtraction(): void {
    if (this.mode !== 'EXTRACTING' || this.extractInProgress || !this.extractBossRef) return;

    const d = this.getDerived();
    const chance = d.extractChance;
    this.extractAttemptsLeft -= 1;
    this.extractInProgress = true;
    this.extractTimer = 1.05;

    const targetShadowId = this.activeGate.shadowUnlock;
    const shadowDef = this.save.shadows.find((s) => s.id === targetShadowId);
    const roll = Math.random();
    const success = roll <= chance || Boolean(shadowDef && !shadowDef.extracted && this.extractAttemptsLeft === 0);

    const bx = this.extractBossRef.x;
    const bz = this.extractBossRef.z;
    this.spawnBurst(bx, 1.5, bz, success ? 0x38bdf8 : 0xef4444, 30, 5.2);
    this.addShake(0.32, success ? 0.25 : 0.14);
    soundEngine.playArise(success);

    if (success) {
      if (shadowDef) {
        shadowDef.extracted = true;
        shadowDef.active = true;
        this.lastExtractedName = `${shadowDef.name} (${shadowDef.title})`;
      } else {
        this.lastExtractedName = `${this.activeGate.bossName} (Empowered)`;
      }
      this.extractBossRef.spriteMat.map = this.sprites.shadows.vaelgor.idle;
      this.extractBossRef.spriteMat.color.setHex(0xffffff);
      this.extractBossRef.spriteMat.needsUpdate = true;

      this.showBanner('ARISE', `${this.lastExtractedName} joined your Shadow Army`, 'violet');
      persistSave(this.save);
      // Finish extraction -> gate clear shortly after
      window.setTimeout(() => {
        if (!this.disposed && this.mode === 'EXTRACTING') {
          this.completeGateClear();
        }
      }, 1550);
    } else if (this.extractAttemptsLeft <= 0) {
      this.showBanner('EXTRACTION FAILED', 'The shadow dissipated into the rift', 'crimson');
      window.setTimeout(() => {
        if (!this.disposed && this.mode === 'EXTRACTING') {
          this.completeGateClear();
        }
      }, 1250);
    } else {
      this.showBanner('RESISTED', `${this.extractAttemptsLeft} attempt(s) left — Try [Q] ARISE again`, 'amber');
    }

    this.emitHud();
  }

  public skipExtraction(): void {
    if (this.mode !== 'EXTRACTING') return;
    this.completeGateClear();
  }

  // =========================================================================
  // INTERNALS
  // =========================================================================
  private getDerived() {
    return computeDerivedStats(this.save.stats, this.save.level, this.save.penaltyDebuffTimer);
  }

  private resetPlayerStatsToFull(): void {
    const d = this.getDerived();
    this.pHp = d.maxHp;
    this.pMp = d.maxMp;
    this.dodgeCooldown = 0;
    this.skillCooldown = 0;
    this.summonCooldown = 0;
    this.pInvuln = 0;
    this.pState = 'idle';
    this.comboStep = 0;
    this.comboCount = 0;
  }

  private clearDynamicEntities(): void {
    this.enemies.forEach((e) => {
      this.entityLayer.remove(e.group);
      e.spriteMat.dispose();
    });
    this.enemies = [];

    this.shadows.forEach((s) => {
      this.entityLayer.remove(s.group);
      s.spriteMat.dispose();
    });
    this.shadows = [];

    this.telegraphs.forEach((t) => {
      this.vfxLayer.remove(t.group);
      t.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
    });
    this.telegraphs = [];

    this.projectiles.forEach((p) => {
      this.vfxLayer.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    });
    this.projectiles = [];

    this.floatingDamages = [];
    this.extractBossRef = null;
  }

  private loadRoom(index: number, spawnEnemies: boolean): void {
    this.clearDynamicEntities();

    if (this.roomHandle) {
      this.scene.remove(this.roomHandle.group);
      this.roomHandle.dispose();
    }

    this.roomIndex = index;
    this.roomCleared = !spawnEnemies;

    // Update atmosphere colors to match gate rank
    const fogHex = this.activeGate.fogColor;
    this.scene.background = new THREE.Color(fogHex);
    (this.scene.fog as THREE.FogExp2).color.setHex(fogHex);
    this.rimLight.color.setHex(this.activeGate.accentHex);
    (this.ambientEmbers.material as THREE.PointsMaterial).color.setHex(this.activeGate.accentHex);

    this.roomHandle = buildDungeonRoom(index, this.activeGate, this.textures, this.isSoftwareGl);
    this.scene.add(this.roomHandle.group);

    this.px = -this.roomHandle.halfWidth + 2.8;
    this.pz = 0.2;
    this.pvx = 0;
    this.pvz = 0;
    this.pFacing = 1;
    this.syncPlayerTransform();
    this.camX = Math.max(-4, Math.min(4, this.px + 2.8));

    if (spawnEnemies) {
      this.rebuildShadowEntities();
      this.spawnRoomWave(index);
      if (index === 2) {
        this.showBanner(
          `${this.activeGate.bossName.toUpperCase()}`,
          `${this.activeGate.bossTitle} · Watch floor telegraphs`,
          'amber'
        );
        soundEngine.playBossTelegraph();
      } else if (index > 0) {
        this.showBanner(`Room ${index + 1} / 3`, ROOM_NAMES[index], 'cyan');
      }
    }
  }

  private loadPenaltyArena(): void {
    this.clearDynamicEntities();
    if (this.roomHandle) {
      this.scene.remove(this.roomHandle.group);
      this.roomHandle.dispose();
    }

    const penFog = 0x26090c;
    this.scene.background = new THREE.Color(penFog);
    (this.scene.fog as THREE.FogExp2).color.setHex(penFog);
    this.rimLight.color.setHex(0xef4444);
    (this.ambientEmbers.material as THREE.PointsMaterial).color.setHex(0xf97316);

    this.roomHandle = buildPenaltyZone(this.textures, this.isSoftwareGl);
    this.scene.add(this.roomHandle.group);

    this.px = 0;
    this.pz = 0.4;
    this.pvx = 0;
    this.pvz = 0;
    this.camX = 0;
    this.syncPlayerTransform();
    this.rebuildShadowEntities();
  }

  private rebuildShadowEntities(): void {
    this.shadows.forEach((s) => {
      this.entityLayer.remove(s.group);
      s.spriteMat.dispose();
    });
    this.shadows = [];

    const active = this.save.shadows.filter((s) => s.extracted && s.active);
    active.forEach((sData, idx) => {
      const group = new THREE.Group();
      const size = sData.role === 'knight' ? 3.5 : sData.role === 'vanguard' ? 2.6 : 2.4;
      const tex =
        sData.role === 'knight'
          ? this.sprites.shadows.vaelgor.idle
          : sData.role === 'vanguard'
            ? this.sprites.shadows.vanguard.idle
            : this.sprites.shadows.arcanist.idle;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.04,
        side: THREE.DoubleSide,
      });
      const spriteMesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      spriteMesh.position.y = size * 0.44;
      group.add(spriteMesh);

      const shadowBlob = new THREE.Mesh(
        new THREE.PlaneGeometry(size * 0.62, size * 0.28),
        new THREE.MeshBasicMaterial({
          map: this.textures.contactShadow,
          transparent: true,
          depthWrite: false,
          opacity: 0.65,
        })
      );
      shadowBlob.rotation.x = -Math.PI / 2;
      shadowBlob.position.y = 0.032;
      group.add(shadowBlob);

      const sx = this.px - 1.6 - idx * 1.1;
      const sz = this.pz + (idx % 2 === 0 ? -1.1 : 1.1);
      group.position.set(sx, 0, sz);
      this.entityLayer.add(group);

      this.shadows.push({
        id: this.nextId++,
        dataId: sData.id,
        name: sData.name,
        role: sData.role,
        x: sx,
        z: sz,
        facing: 1,
        baseDamage: sData.baseDamage,
        group,
        spriteMesh,
        spriteMat: mat,
        shadowBlob,
        attackCooldown: 0.5 + idx * 0.25,
        attackAnim: 0,
        animTime: idx * 1.1,
        burstTimer: 0,
      });
    });
  }

  private spawnRoomWave(roomIndex: number): void {
    const scale = this.activeGate.enemyScale;
    if (roomIndex === 0) {
      this.spawnEnemy('goblin', 2.2, -1.6, scale);
      this.spawnEnemy('goblin', 4.8, 1.4, scale);
      this.spawnEnemy('goblin', 7.4, -0.4, scale);
      this.spawnEnemy('sentinel', 9.0, 0.8, scale);
    } else if (roomIndex === 1) {
      this.spawnEnemy('goblin', 1.8, 1.8, scale);
      this.spawnEnemy('sentinel', 4.6, -1.5, scale);
      this.spawnEnemy('sentinel', 7.4, 1.1, scale);
      this.spawnEnemy('acolyte', 9.5, -0.5, scale);
      this.spawnEnemy('goblin', 6.0, -2.2, scale);
    } else {
      // Room 3: Boss!
      this.spawnEnemy('boss', 5.2, 0, scale);
    }
  }

  private spawnEnemy(kind: EnemyKind | 'boss', x: number, z: number, scale: number): EnemyEntity {
    const isBoss = kind === 'boss';
    let name = 'Ash Goblin';
    let maxHp = Math.round(72 * scale);
    let attackDmg = Math.round(12 * scale);
    let speed = 2.6;
    let spriteW = 2.1;
    let spriteH = 2.1;
    let radius = 0.72;
    let xpReward = Math.round(28 * this.activeGate.xpMultiplier);
    let maxStagger = 100;

    if (kind === 'sentinel') {
      name = 'Crypt Sentinel';
      maxHp = Math.round(135 * scale);
      attackDmg = Math.round(20 * scale);
      speed = 1.95;
      spriteW = 2.65;
      spriteH = 2.65;
      radius = 0.9;
      xpReward = Math.round(48 * this.activeGate.xpMultiplier);
    } else if (kind === 'acolyte') {
      name = 'Void Acolyte';
      maxHp = Math.round(88 * scale);
      attackDmg = Math.round(18 * scale);
      speed = 1.6;
      spriteW = 2.35;
      spriteH = 2.65;
      radius = 0.75;
      xpReward = Math.round(52 * this.activeGate.xpMultiplier);
    } else if (kind === 'centipede') {
      name = 'Penalty Horror';
      maxHp = Math.round(120 * Math.max(1, this.save.level * 0.25 + 0.8));
      attackDmg = Math.round(17 * Math.max(1, this.save.level * 0.2 + 0.85));
      speed = 3.25;
      spriteW = 2.7;
      spriteH = 2.35;
      radius = 0.95;
      xpReward = 22;
    } else if (isBoss) {
      name = this.activeGate.bossName;
      maxHp = Math.round(440 * scale);
      attackDmg = Math.round(28 * scale);
      speed = 2.45;
      spriteW = 4.9;
      spriteH = 4.9;
      radius = 1.45;
      maxStagger = 120;
      xpReward = Math.round(185 * this.activeGate.xpMultiplier);
    }

    const group = new THREE.Group();
    const initialTex = isBoss ? this.sprites.boss.idle : this.sprites.enemies[kind].idle;
    const mat = new THREE.MeshBasicMaterial({
      map: initialTex,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
    });
    const spriteMesh = new THREE.Mesh(new THREE.PlaneGeometry(spriteW, spriteH), mat);
    spriteMesh.position.y = spriteH * 0.44;
    group.add(spriteMesh);

    const shadowBlob = new THREE.Mesh(
      new THREE.PlaneGeometry(spriteW * 0.62, spriteW * 0.28),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: isBoss ? 0.82 : 0.65,
      })
    );
    shadowBlob.rotation.x = -Math.PI / 2;
    shadowBlob.position.y = 0.03;
    group.add(shadowBlob);

    group.position.set(x, 0, z);
    this.entityLayer.add(group);

    const entity: EnemyEntity = {
      id: this.nextId++,
      kind,
      name,
      isBoss,
      x,
      z,
      vx: 0,
      vz: 0,
      facing: -1,
      hp: maxHp,
      maxHp,
      stagger: maxStagger,
      maxStagger,
      staggerTimer: 0,
      attackDmg,
      speed,
      radius,
      spriteW,
      spriteH,
      group,
      spriteMesh,
      spriteMat: mat,
      shadowBlob,
      state: 'chase',
      stateTimer: 0.4 + Math.random() * 0.6,
      attackCooldown: isBoss ? 1.1 : 0.8 + Math.random() * 0.8,
      hitFlash: 0,
      animTime: Math.random() * 5,
      bossPattern: 'cleave',
      bossPatternIdx: 0,
      enraged: false,
      chargeDir: -1,
      chargeHitPlayer: false,
      xpReward,
    };

    this.enemies.push(entity);
    return entity;
  }

  private addTelegraph(opts: {
    kind: 'circle' | 'rect';
    x: number;
    z: number;
    radius?: number;
    width?: number;
    depth?: number;
    dir?: number;
    duration: number;
    damage: number;
    color?: number;
    onResolve?: () => void;
  }): void {
    const color = opts.color ?? 0xef4444;
    const g = new THREE.Group();
    g.position.set(opts.x, 0.04, opts.z);

    let fillMesh: THREE.Mesh;
    if (opts.kind === 'circle') {
      const r = opts.radius ?? 2.6;
      const outer = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.14, r, 36),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
        })
      );
      outer.rotation.x = -Math.PI / 2;
      g.add(outer);

      fillMesh = new THREE.Mesh(
        new THREE.CircleGeometry(r, 36),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      );
      fillMesh.rotation.x = -Math.PI / 2;
      fillMesh.scale.setScalar(0.1);
      g.add(fillMesh);
    } else {
      const w = opts.width ?? 6.5;
      const d = opts.depth ?? 2.0;
      const border = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      );
      border.rotation.x = -Math.PI / 2;
      g.add(border);

      fillMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.56,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
        })
      );
      fillMesh.rotation.x = -Math.PI / 2;
      fillMesh.scale.set(0.05, 1, 1);
      g.add(fillMesh);
    }

    this.vfxLayer.add(g);
    this.telegraphs.push({
      group: g,
      fillMesh,
      kind: opts.kind,
      x: opts.x,
      z: opts.z,
      radius: opts.radius ?? 2.6,
      width: opts.width ?? 6.5,
      depth: opts.depth ?? 2.0,
      dir: opts.dir ?? 1,
      timer: 0,
      duration: opts.duration,
      damage: opts.damage,
      resolved: false,
      color,
      onResolve: opts.onResolve,
    });
  }

  private spawnProjectile(x: number, z: number, vx: number, vz: number, damage: number, fromShadow: boolean): void {
    const color = fromShadow ? 0x38bdf8 : 0xc084fc;
    const mesh = new THREE.Mesh(
      this.projGeo,
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.set(x, 1.15, z);
    this.vfxLayer.add(mesh);
    this.projectiles.push({
      mesh,
      x,
      z,
      vx,
      vz,
      damage,
      life: 2.8,
      fromShadow,
      radius: 0.45,
    });
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speed: number): void {
    const cap = this.isSoftwareGl ? Math.min(count, 10) : count;
    for (let i = 0; i < cap; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.emberTexture,
        color: colorHex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      const size = 0.16 + Math.random() * 0.24;
      sprite.scale.setScalar(size);
      sprite.position.set(x, y, z);
      this.vfxLayer.add(sprite);

      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        mesh: sprite,
        vx: Math.cos(angle) * spd,
        vy: 1.4 + Math.random() * speed * 0.9,
        vz: Math.sin(angle) * spd * 0.65,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.34,
        size0: size,
        gravity: 7.5,
      });
    }
  }

  private spawnAfterimage(): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.playerMat.map,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(this.planeGeo1, mat);
    m.scale.set(2.55 * this.pFacing, 2.55, 1);
    m.position.set(this.px, 1.15, this.pz - 0.04);
    this.vfxLayer.add(m);
    this.afterimages.push({ mesh: m, life: 0, maxLife: 0.24 });
  }

  private addFloatingDmg(wx: number, wy: number, wz: number, text: string, kind: FloatingDamage['kind']): void {
    this.floatingDamages.push({
      id: this.nextId++,
      wx: wx + (Math.random() - 0.5) * 0.55,
      wy,
      wz,
      text,
      kind,
      life: 0,
      maxLife: 0.85,
    });
  }

  private showBanner(title: string, subtitle: string | undefined, tone: BannerMessage['tone']): void {
    this.banner = { id: this.nextId++, title, subtitle, tone, timer: 2.2 };
  }

  private addShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private readMoveInput(): { ix: number; iz: number } {
    let ix = 0;
    let iz = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;
    return { ix, iz };
  }

  private damageEnemy(enemy: EnemyEntity, rawDamage: number, source: 'player' | 'shadow', isHeavy = false, canCrit = true): void {
    if (enemy.state === 'dead' || enemy.state === 'kneel') return;
    const d = this.getDerived();
    let dmg = rawDamage;
    let isCrit = false;

    if (canCrit && source === 'player' && Math.random() < d.critChance) {
      isCrit = true;
      dmg = Math.round(dmg * d.critMult);
    }

    // Staggered boss takes bonus punish damage!
    if (enemy.isBoss && enemy.staggerTimer > 0) {
      dmg = Math.round(dmg * 1.45);
      isCrit = true;
    }

    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hitFlash = 0.14;

    if (source === 'player') {
      this.comboCount += 1;
      this.comboDisplayTimer = 2.6;
      soundEngine.playHit(isCrit, isHeavy);
      if (isCrit || isHeavy) {
        this.hitstopTimer = isHeavy ? 0.055 : 0.036;
        this.addShake(isHeavy ? 0.16 : 0.09, isHeavy ? 0.14 : 0.08);
      }
      // Subtle MP regen on melee hits keeps combat flowing
      this.pMp = Math.min(d.maxMp, this.pMp + 2.5);
    }

    this.addFloatingDmg(
      enemy.x,
      enemy.isBoss ? 3.5 : 2.1,
      enemy.z,
      isCrit ? `${dmg}!` : `${dmg}`,
      source === 'shadow' ? 'shadow' : isCrit ? 'crit' : 'normal'
    );
    this.spawnBurst(enemy.x, enemy.isBoss ? 1.8 : 1.0, enemy.z, source === 'shadow' ? 0x818cf8 : isCrit ? 0xfbbf24 : 0x38bdf8, isCrit ? 12 : 6, 3.2);

    // Boss stagger buildup
    if (enemy.isBoss && enemy.staggerTimer <= 0) {
      enemy.stagger = Math.max(0, enemy.stagger - (isHeavy ? 24 : 11));
      if (enemy.stagger <= 0) {
        enemy.staggerTimer = 2.6;
        enemy.state = 'hurt';
        enemy.stateTimer = 2.6;
        this.showBanner('STAGGERED', 'Critical punish window!', 'amber');
        this.addShake(0.28, 0.22);
      }
    }

    // Enrage transition at 50% HP
    if (enemy.isBoss && !enemy.enraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.enraged = true;
      this.showBanner(`${enemy.name.toUpperCase()} ENRAGED`, 'Attack speed increased · Beware triple rings', 'crimson');
      soundEngine.playBossTelegraph();
      this.spawnBurst(enemy.x, 1.8, enemy.z, 0xef4444, 24, 5.0);
    }

    // Knockback on normal enemies
    if (!enemy.isBoss && source === 'player') {
      enemy.vx = this.pFacing * (isHeavy ? 4.8 : 2.6);
      if (enemy.state !== 'windup' && enemy.state !== 'attack') {
        enemy.state = 'hurt';
        enemy.stateTimer = 0.2;
      }
    }

    if (enemy.hp <= 0) {
      this.handleEnemyDeath(enemy);
    }
  }

  private damagePlayer(rawDmg: number): void {
    if (this.pInvuln > 0 || this.mode === 'EXTRACTING' || this.mode === 'GAME_OVER') return;
    const d = this.getDerived();
    const reduced = Math.max(4, Math.round(rawDmg * (1 - d.defense)));
    this.pHp = Math.max(0, this.pHp - reduced);
    this.pInvuln = 0.55;
    this.pHitFlash = 0.22;
    this.comboCount = 0;

    soundEngine.playPlayerHurt();
    this.addShake(0.22, 0.18);
    this.addFloatingDmg(this.px, 2.3, this.pz, `-${reduced}`, 'player');
    this.spawnBurst(this.px, 1.0, this.pz, 0xef4444, 10, 3.0);

    if (this.pHp <= 0) {
      if (this.mode === 'PENALTY') {
        this.save.penaltyDebuffTimer = 2;
        persistSave(this.save);
        this.showBanner('PENALTY FAILED', '-10% Max HP & ATK for next 2 gates', 'crimson');
      }
      this.mode = 'GAME_OVER';
      this.emitHud();
    }
  }

  private grantXp(amount: number): void {
    this.save.xp += amount;
    this.xpEarnedThisRun += amount;
    let leveled = false;
    while (this.save.xp >= xpForLevel(this.save.level)) {
      this.save.xp -= xpForLevel(this.save.level);
      this.save.level += 1;
      this.save.statPoints += 4;
      leveled = true;
    }
    if (leveled) {
      const d = this.getDerived();
      this.pHp = d.maxHp;
      this.pMp = d.maxMp;
      soundEngine.playLevelUp();
      this.showBanner(`LEVEL UP · LV ${this.save.level}`, '+4 Stat Points available in System [Tab]', 'cyan');
      this.spawnBurst(this.px, 1.2, this.pz, 0x38bdf8, 28, 4.8);
    }
    persistSave(this.save);
  }

  private handleEnemyDeath(enemy: EnemyEntity): void {
    this.killsThisRun += 1;
    this.save.totalKills += 1;
    if (this.save.daily.kills < this.save.daily.killsTarget) {
      this.save.daily.kills += 1;
    }
    this.grantXp(enemy.xpReward);

    if (enemy.isBoss) {
      // Enter dramatic Shadow Extraction phase!
      enemy.state = 'kneel';
      enemy.hp = 0;
      this.extractBossRef = enemy;
      this.extractAttemptsLeft = 3;
      this.extractInProgress = false;
      this.mode = 'EXTRACTING';

      // Clear remaining telegraphs & projectiles
      this.telegraphs.forEach((t) => {
        this.vfxLayer.remove(t.group);
      });
      this.telegraphs = [];
      this.projectiles.forEach((p) => this.vfxLayer.remove(p.mesh));
      this.projectiles = [];

      this.spawnBurst(enemy.x, 1.6, enemy.z, 0x38bdf8, 26, 4.4);
      soundEngine.playBossSlam();
      this.addShake(0.35, 0.25);
      this.showBanner('BOSS DEFEATED', 'Press [Q] near the fallen boss to ARISE', 'violet');
      this.emitHud();
      return;
    }

    enemy.state = 'dead';
    this.spawnBurst(enemy.x, 0.9, enemy.z, 0xf59e0b, 14, 3.5);
    this.entityLayer.remove(enemy.group);
    enemy.spriteMat.dispose();
    this.enemies = this.enemies.filter((e) => e.id !== enemy.id);

    // Check room clear
    if (this.mode === 'PLAYING' && this.enemies.length === 0 && !this.roomCleared) {
      this.roomCleared = true;
      if (this.roomHandle?.exitPortalCore) {
        this.roomHandle.exitPortalCore.visible = true;
      }
      soundEngine.playLevelUp();
      this.showBanner('ROOM CLEARED', 'Walk right into the Gate Portal →', 'cyan');
    }
  }

  private completeGateClear(): void {
    this.mode = 'GATE_CLEAR';
    this.save.clears += 1;
    if (this.save.daily.gatesCleared < this.save.daily.gatesTarget) {
      this.save.daily.gatesCleared += 1;
    }
    if (this.save.penaltyDebuffTimer > 0) {
      this.save.penaltyDebuffTimer -= 1;
    }
    this.save.potions += 1;

    // Unlock next gate rank!
    const currentIdx = GATE_DEFINITIONS.findIndex((g) => g.rank === this.activeGate.rank);
    if (currentIdx >= 0 && currentIdx === this.save.unlockedRankIndex && this.save.unlockedRankIndex < GATE_DEFINITIONS.length - 1) {
      this.save.unlockedRankIndex += 1;
      const nextGate = GATE_DEFINITIONS[this.save.unlockedRankIndex];
      this.showBanner(`${nextGate.rank}-RANK GATE UNLOCKED`, `${nextGate.name} is now accessible`, 'amber');
    }

    if (this.save.bestClearSeconds === null || this.elapsedSeconds < this.save.bestClearSeconds) {
      this.save.bestClearSeconds = Math.round(this.elapsedSeconds);
    }

    persistSave(this.save);
    this.emitHud();
  }

  // =========================================================================
  // GAME LOOP
  // =========================================================================
  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.clockElapsed += rawDt;

    // Update ambient room animation (braziers, portals, embers) even on Title/System
    this.updateEnvironment(rawDt);

    if (!this.systemOpen) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= rawDt;
      } else {
        this.updateSimulation(rawDt);
      }
    }

    this.updateCamera(rawDt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += rawDt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    this.scheduleNextTick();
  };

  private updateEnvironment(dt: number): void {
    if (this.roomHandle) {
      this.roomHandle.braziers.forEach((b) => {
        const flicker = Math.sin(this.clockElapsed * 11 + b.phase) * 0.14 + Math.cos(this.clockElapsed * 17 + b.phase) * 0.08;
        b.flame.scale.set(1 + flicker * 0.5, 1 + flicker * 0.85, 1 + flicker * 0.5);
        b.light.intensity = b.baseIntensity * (1 + flicker * 0.45);
      });
      if (this.roomHandle.portalCore) {
        this.roomHandle.portalCore.rotation.z += dt * 0.7;
      }
      if (this.roomHandle.exitPortalCore && this.roomHandle.exitPortalCore.visible) {
        this.roomHandle.exitPortalCore.rotation.z -= dt * 1.1;
      }
      if (this.roomHandle.sigilMesh) {
        this.roomHandle.sigilMesh.rotation.z += dt * 0.08;
      }
    }

    // Drift ambient embers
    const posAttr = this.ambientEmbers.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + dt * (0.28 + (i % 5) * 0.06);
      const x = this.emberBasePos[i * 3] + Math.sin(this.clockElapsed * 0.8 + i) * 0.45;
      if (y > 5.8) y = 0.2;
      posAttr.setXYZ(i, x, y, posAttr.getZ(i));
    }
    posAttr.needsUpdate = true;

    // Banner timer
    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }

    // Update particles & afterimages
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.vfxLayer.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const t = 1 - p.life / p.maxLife;
      (p.mesh.material as THREE.SpriteMaterial).opacity = t;
      p.mesh.scale.setScalar(p.size0 * (0.4 + 0.6 * t));
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.life += dt;
      if (a.life >= a.maxLife) {
        this.vfxLayer.remove(a.mesh);
        (a.mesh.material as THREE.Material).dispose();
        this.afterimages.splice(i, 1);
        continue;
      }
      (a.mesh.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - a.life / a.maxLife);
    }

    // Floating damage timer
    for (let i = this.floatingDamages.length - 1; i >= 0; i--) {
      const fd = this.floatingDamages[i];
      fd.life += dt;
      if (fd.life >= fd.maxLife) this.floatingDamages.splice(i, 1);
    }
  }

  private updateSimulation(dt: number): void {
    // Gentle idle animation on Title screen
    if (this.mode === 'TITLE') {
      this.pAnimTime += dt;
      this.playerMat.map = this.sprites.hunter.idle;
      this.playerSprite.scale.set(1, 1 + Math.sin(this.pAnimTime * 2.8) * 0.02, 1);
      return;
    }

    if (this.mode === 'EXTRACTING') {
      if (this.extractInProgress) {
        this.extractTimer -= dt;
        if (this.extractTimer <= 0) this.extractInProgress = false;
      }
      // Rising dark-cyan extraction wisps from fallen boss
      if (this.extractBossRef && Math.random() < 0.35) {
        this.spawnBurst(this.extractBossRef.x, 0.7, this.extractBossRef.z, 0x38bdf8, 1, 1.8);
      }
      this.playerMat.map = this.sprites.hunter.idle;
      this.syncPlayerTransform();
      return;
    }

    if (this.mode !== 'PLAYING' && this.mode !== 'PENALTY') return;

    const d = this.getDerived();
    this.elapsedSeconds += dt;

    // Passive MP regeneration
    this.pMp = Math.min(d.maxMp, this.pMp + dt * (2.6 + this.save.stats.int * 0.16));

    // Cooldowns
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.summonCooldown > 0) this.summonCooldown = Math.max(0, this.summonCooldown - dt);
    if (this.pInvuln > 0) this.pInvuln = Math.max(0, this.pInvuln - dt);
    if (this.pHitFlash > 0) this.pHitFlash = Math.max(0, this.pHitFlash - dt);
    if (this.comboDisplayTimer > 0) {
      this.comboDisplayTimer -= dt;
      if (this.comboDisplayTimer <= 0) this.comboCount = 0;
    }
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0 && this.pState !== 'attack') this.comboStep = 0;
    }

    // Penalty Zone timer & spawning
    if (this.mode === 'PENALTY') {
      this.penaltyTimeLeft = Math.max(0, this.penaltyTimeLeft - dt);
      this.penaltySpawnTimer -= dt;
      if (this.penaltySpawnTimer <= 0 && this.enemies.length < 4) {
        const side = Math.random() > 0.5 ? 1 : -1;
        this.spawnEnemy('centipede', side * 10.2, (Math.random() - 0.5) * 6.4, 1);
        this.penaltySpawnTimer = 3.6;
      }
      if (this.penaltyTimeLeft <= 0) {
        this.mode = 'PENALTY_CLEAR';
        this.save.penaltySurvived += 1;
        this.save.penaltyDebuffTimer = 0;
        this.save.statPoints += 2;
        this.save.potions += 1;
        this.grantXp(110);
        soundEngine.playLevelUp();
        this.showBanner('PENALTY CLEARED', '+2 Stat Points · +1 Elixir · +110 XP', 'cyan');
        this.emitHud();
        return;
      }
    }

    this.updatePlayer(dt, d.moveSpeed, d.attack);
    this.updateEnemies(dt);
    this.updateShadows(dt, d.shadowDamageMult);
    this.updateTelegraphs(dt);
    this.updateProjectiles(dt);

    // Room exit portal trigger
    if (
      this.mode === 'PLAYING' &&
      this.roomCleared &&
      this.roomIndex < 2 &&
      this.roomHandle &&
      this.px >= this.roomHandle.halfWidth - 1.2
    ) {
      this.loadRoom(this.roomIndex + 1, true);
    }
  }

  private updatePlayer(dt: number, moveSpeed: number, attackStat: number): void {
    const hw = (this.roomHandle?.halfWidth ?? 11) - 0.8;
    const hd = (this.roomHandle?.halfDepth ?? 4.2) - 0.5;
    this.pAnimTime += dt;

    if (this.pState === 'dodge') {
      this.pStateTimer -= dt;
      this.px += this.dodgeDirX * 15.2 * dt;
      this.pz += this.dodgeDirZ * 10.2 * dt;
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.045;
        this.spawnAfterimage();
      }
      if (this.pStateTimer <= 0) this.pState = 'idle';
    } else if (this.pState === 'skill') {
      this.pStateTimer -= dt;
      this.px += this.pFacing * 9.5 * dt;
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.055;
        this.spawnAfterimage();
      }
      this.skillTickTimer -= dt;
      if (this.skillHitsLeft > 0 && this.skillTickTimer <= 0) {
        this.skillHitsLeft -= 1;
        this.skillTickTimer = 0.1;
        this.enemies.forEach((en) => {
          const dx = en.x - this.px;
          const dz = Math.abs(en.z - this.pz);
          if (Math.abs(dx) < 3.4 && dz < 2.2) {
            this.damageEnemy(en, Math.round(attackStat * 0.95), 'player', this.skillHitsLeft === 0, true);
          }
        });
      }
      if (this.pStateTimer <= 0) this.pState = 'idle';
    } else if (this.pState === 'attack') {
      this.pStateTimer -= dt;
      this.px += this.pvx * dt;
      this.pvx *= Math.pow(0.08, dt);

      if (!this.pAttackHitDone && this.pStateTimer <= (this.comboStep === 2 ? 0.2 : 0.14)) {
        this.pAttackHitDone = true;
        const reach = this.comboStep === 2 ? 3.2 : 2.65;
        const dmgMult = this.comboStep === 2 ? 1.5 : this.comboStep === 1 ? 1.15 : 1.0;
        this.enemies.forEach((en) => {
          const dx = (en.x - this.px) * this.pFacing;
          const dz = Math.abs(en.z - this.pz);
          if (dx >= -0.9 && dx <= reach + en.radius * 0.65 && dz <= 1.75) {
            this.damageEnemy(en, Math.round(attackStat * dmgMult), 'player', this.comboStep === 2, true);
          }
        });
      }

      if (this.pStateTimer <= 0) {
        this.comboStep = (this.comboStep + 1) % 3;
        if (this.comboBuffer) {
          this.comboBuffer = false;
          this.pState = 'idle';
          this.triggerAttack();
        } else {
          this.pState = 'idle';
        }
      }
    } else {
      const { ix, iz } = this.readMoveInput();
      if (ix !== 0 || iz !== 0) {
        const len = Math.hypot(ix, iz);
        this.px += (ix / len) * moveSpeed * dt;
        this.pz += (iz / len) * moveSpeed * 0.72 * dt;
        if (ix !== 0) this.pFacing = ix > 0 ? 1 : -1;
        this.pState = 'run';
      } else {
        this.pState = 'idle';
      }
    }

    // Clamp to room bounds
    this.px = Math.max(-hw, Math.min(hw, this.px));
    this.pz = Math.max(-hd, Math.min(hd, this.pz));

    // Pose selection
    let pose: HunterPose = 'idle';
    if (this.pState === 'run') pose = Math.floor(this.pAnimTime * 9) % 2 === 0 ? 'run1' : 'run2';
    else if (this.pState === 'attack') pose = this.comboStep === 0 ? 'atk1' : this.comboStep === 1 ? 'atk2' : 'atk3';
    else if (this.pState === 'dodge') pose = 'dodge';
    else if (this.pState === 'skill') pose = 'skill';
    else if (this.pHitFlash > 0.08) pose = 'hurt';

    this.playerMat.map = this.sprites.hunter[pose];
    this.playerMat.color.setHex(this.pHitFlash > 0 ? 0xff7777 : this.pInvuln > 0 && this.pState !== 'dodge' && this.pState !== 'skill' ? 0xbae6fd : 0xffffff);
    this.syncPlayerTransform();
  }

  private syncPlayerTransform(): void {
    this.playerGroup.position.set(this.px, 0, this.pz);
    this.playerSprite.scale.x = this.pFacing;
    const breath = this.pState === 'idle' ? 1 + Math.sin(this.pAnimTime * 3.1) * 0.018 : 1;
    this.playerSprite.scale.y = breath;
    this.playerSprite.renderOrder = Math.round((this.pz + 20) * 10);
  }

  private updateEnemies(dt: number): void {
    const hw = (this.roomHandle?.halfWidth ?? 11) - 0.8;
    const hd = (this.roomHandle?.halfDepth ?? 4.2) - 0.5;

    for (const en of this.enemies) {
      en.animTime += dt;
      if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - dt);
      if (en.attackCooldown > 0) en.attackCooldown = Math.max(0, en.attackCooldown - dt);
      if (en.staggerTimer > 0) {
        en.staggerTimer -= dt;
        if (en.staggerTimer <= 0) en.stagger = en.maxStagger;
      }

      // Apply knockback decay
      en.x += en.vx * dt;
      en.z += en.vz * dt;
      en.vx *= Math.pow(0.05, dt);
      en.vz *= Math.pow(0.05, dt);

      const dx = this.px - en.x;
      const dz = this.pz - en.z;
      const dist = Math.hypot(dx, dz);

      if (en.isBoss) {
        this.updateBossAi(en, dt, dx, dz, dist, hw, hd);
      } else {
        this.updateRegularEnemyAi(en, dt, dx, dz, dist);
      }

      en.x = Math.max(-hw, Math.min(hw, en.x));
      en.z = Math.max(-hd, Math.min(hd, en.z));
      en.group.position.set(en.x, 0, en.z);
      en.spriteMesh.scale.x = en.facing;
      en.spriteMesh.renderOrder = Math.round((en.z + 20) * 10);
      en.spriteMat.color.setHex(en.hitFlash > 0 ? 0xffb4b4 : en.isBoss && en.enraged ? 0xffdddd : 0xffffff);
    }
  }

  private updateRegularEnemyAi(en: EnemyEntity, dt: number, dx: number, dz: number, dist: number): void {
    const kind = en.kind as EnemyKind;
    let pose: EnemyPose = 'idle';

    if (en.state === 'hurt') {
      en.stateTimer -= dt;
      pose = 'hurt';
      if (en.stateTimer <= 0) en.state = 'chase';
    } else if (en.state === 'windup') {
      en.stateTimer -= dt;
      pose = 'windup';
      if (en.stateTimer <= 0) {
        en.state = 'attack';
        en.stateTimer = 0.24;
        if (kind === 'acolyte') {
          const d = Math.hypot(dx, dz) || 1;
          this.spawnProjectile(en.x + en.facing * 0.6, en.z, (dx / d) * 6.8, (dz / d) * 4.8, en.attackDmg, false);
        } else if (dist < 2.25) {
          this.damagePlayer(en.attackDmg);
        }
      }
    } else if (en.state === 'attack') {
      en.stateTimer -= dt;
      pose = 'attack';
      if (en.stateTimer <= 0) {
        en.state = 'chase';
        en.attackCooldown = kind === 'acolyte' ? 2.4 : kind === 'sentinel' ? 1.8 : 1.35;
      }
    } else {
      // Chase
      en.facing = dx >= 0 ? 1 : -1;
      const desiredRange = kind === 'acolyte' ? 6.2 : 1.75;
      if (dist > desiredRange) {
        const inv = 1 / (dist || 1);
        en.x += dx * inv * en.speed * dt;
        en.z += dz * inv * en.speed * 0.72 * dt;
        pose = Math.floor(en.animTime * 6) % 2 === 0 ? 'walk' : 'idle';
      } else if (en.attackCooldown <= 0) {
        en.state = 'windup';
        en.stateTimer = kind === 'sentinel' ? 0.52 : kind === 'acolyte' ? 0.6 : 0.36;
        if (kind === 'sentinel') {
          this.addTelegraph({
            kind: 'circle',
            x: en.x + en.facing * 1.1,
            z: en.z,
            radius: 1.75,
            duration: 0.5,
            damage: 0, // hit resolved by attack frame
          });
        }
      }
    }

    en.spriteMat.map = this.sprites.enemies[kind][pose];
  }

  private updateBossAi(en: EnemyEntity, dt: number, dx: number, dz: number, dist: number, hw: number, hd: number): void {
    let pose: BossPose = 'idle';

    if (en.staggerTimer > 0) {
      pose = 'kneel';
    } else if (en.state === 'windup') {
      en.stateTimer -= dt;
      if (en.bossPattern === 'cleave') pose = 'windupCleave';
      else if (en.bossPattern === 'slam' || en.bossPattern === 'nova') pose = 'windupSlam';
      else pose = 'charge';

      if (en.stateTimer <= 0) {
        en.state = 'attack';
        if (en.bossPattern === 'cleave') {
          en.stateTimer = 0.34;
          soundEngine.playBossSlam();
          this.addShake(0.26, 0.2);
        } else if (en.bossPattern === 'slam') {
          en.stateTimer = 0.38;
          soundEngine.playBossSlam();
          this.addShake(0.32, 0.25);
        } else if (en.bossPattern === 'charge') {
          en.stateTimer = 0.58;
          en.chargeHitPlayer = false;
          soundEngine.playBossTelegraph();
        } else {
          en.stateTimer = 0.42;
          soundEngine.playBossSlam();
        }
      }
    } else if (en.state === 'attack') {
      en.stateTimer -= dt;
      if (en.bossPattern === 'cleave') pose = 'cleave';
      else if (en.bossPattern === 'slam' || en.bossPattern === 'nova') pose = 'slam';
      else {
        pose = 'charge';
        en.x += en.chargeDir * (en.enraged ? 16.5 : 13.8) * dt;
        if (Math.random() < 0.5) this.spawnBurst(en.x, 0.8, en.z, 0xef4444, 1, 2.2);
        if (!en.chargeHitPlayer && Math.abs(this.px - en.x) < 1.8 && Math.abs(this.pz - en.z) < 1.6) {
          en.chargeHitPlayer = true;
          this.damagePlayer(Math.round(en.attackDmg * 1.15));
        }
      }
      if (en.stateTimer <= 0) {
        en.state = 'chase';
        en.attackCooldown = en.enraged ? 1.15 : 1.75;
      }
    } else {
      en.facing = dx >= 0 ? 1 : -1;
      if (en.attackCooldown <= 0) {
        const patterns: Array<'cleave' | 'slam' | 'charge' | 'nova'> = en.enraged
          ? ['cleave', 'nova', 'charge', 'slam']
          : ['cleave', 'slam', 'charge'];
        en.bossPattern = patterns[en.bossPatternIdx % patterns.length];
        en.bossPatternIdx += 1;
        en.state = 'windup';
        soundEngine.playBossTelegraph();

        if (en.bossPattern === 'cleave') {
          const dur = en.enraged ? 0.68 : 0.85;
          en.stateTimer = dur;
          const cx = en.x + en.facing * 2.8;
          this.addTelegraph({
            kind: 'rect',
            x: cx,
            z: en.z,
            width: 5.8,
            depth: 2.35,
            dir: en.facing,
            duration: dur,
            damage: Math.round(en.attackDmg * 1.1),
          });
        } else if (en.bossPattern === 'slam') {
          const dur = en.enraged ? 0.72 : 0.9;
          en.stateTimer = dur;
          this.addTelegraph({
            kind: 'circle',
            x: en.x,
            z: en.z,
            radius: 3.7,
            duration: dur,
            damage: Math.round(en.attackDmg * 1.25),
          });
        } else if (en.bossPattern === 'charge') {
          const dur = en.enraged ? 0.62 : 0.78;
          en.stateTimer = dur;
          en.chargeDir = en.facing;
          this.addTelegraph({
            kind: 'rect',
            x: en.x + en.chargeDir * 5.6,
            z: en.z,
            width: 11.4,
            depth: 1.9,
            dir: en.chargeDir,
            duration: dur,
            damage: 0, // charge collision deals hit during dash
          });
        } else {
          // Phase 2 Ashen Nova: triple staggered rings targeting player!
          en.stateTimer = 0.72;
          for (let i = 0; i < 3; i++) {
            const ox = Math.max(-hw + 2, Math.min(hw - 2, this.px + (i - 1) * 3.1));
            const oz = Math.max(-hd + 1, Math.min(hd - 1, this.pz + (i === 1 ? 0 : (Math.random() - 0.5) * 2.2)));
            this.addTelegraph({
              kind: 'circle',
              x: ox,
              z: oz,
              radius: 2.35,
              duration: 0.78 + i * 0.28,
              damage: en.attackDmg,
            });
          }
        }
      } else if (dist > 2.6) {
        const inv = 1 / (dist || 1);
        en.x += dx * inv * en.speed * dt;
        en.z += dz * inv * en.speed * 0.65 * dt;
        pose = Math.floor(en.animTime * 5) % 2 === 0 ? 'walk' : 'idle';
      }
    }

    en.spriteMat.map = this.sprites.boss[pose];
  }

  private updateShadows(dt: number, shadowMult: number): void {
    const alive = this.enemies.filter((e) => e.state !== 'dead' && e.state !== 'kneel');

    this.shadows.forEach((sh, idx) => {
      sh.animTime += dt;
      if (sh.attackCooldown > 0) sh.attackCooldown -= dt;
      if (sh.attackAnim > 0) sh.attackAnim -= dt;
      if (sh.burstTimer > 0) sh.burstTimer -= dt;

      const boosted = sh.burstTimer > 0 ? 1.45 : 1.0;

      if (alive.length > 0) {
        // Pick closest enemy
        let target = alive[0];
        let bestD = Infinity;
        for (const e of alive) {
          const dd = Math.hypot(e.x - sh.x, e.z - sh.z);
          if (dd < bestD) {
            bestD = dd;
            target = e;
          }
        }
        const dx = target.x - sh.x;
        const dz = target.z - sh.z;
        sh.facing = dx >= 0 ? 1 : -1;
        const desiredRange = sh.role === 'caster' ? 5.6 : 1.9;

        if (bestD > desiredRange) {
          const inv = 1 / (bestD || 1);
          const spd = (sh.role === 'knight' ? 4.8 : 4.2) * boosted;
          sh.x += dx * inv * spd * dt;
          sh.z += dz * inv * spd * 0.72 * dt;
        } else if (sh.attackCooldown <= 0) {
          sh.attackCooldown = (sh.role === 'knight' ? 1.25 : 1.55) / boosted;
          sh.attackAnim = 0.28;
          const dmg = Math.round(sh.baseDamage * shadowMult * boosted);
          if (sh.role === 'caster') {
            const inv = 1 / (bestD || 1);
            this.spawnProjectile(sh.x + sh.facing * 0.7, sh.z, dx * inv * 9.5, dz * inv * 7.2, dmg, true);
          } else {
            this.damageEnemy(target, dmg, 'shadow', false, false);
          }
          this.spawnBurst(sh.x + sh.facing * 0.8, 1.1, sh.z, 0x38bdf8, 5, 2.0);
        }
      } else {
        // Follow calmly behind hunter
        const fx = this.px - this.pFacing * (1.7 + idx * 1.1);
        const fz = this.pz + (idx % 2 === 0 ? -0.95 : 0.95);
        sh.x += (fx - sh.x) * Math.min(1, dt * 3.8);
        sh.z += (fz - sh.z) * Math.min(1, dt * 3.8);
        sh.facing = this.pFacing;
      }

      const isAtk = sh.attackAnim > 0;
      sh.spriteMat.map =
        sh.role === 'knight'
          ? this.sprites.shadows.vaelgor[isAtk ? 'attack' : 'idle']
          : sh.role === 'vanguard'
            ? this.sprites.shadows.vanguard[isAtk ? 'attack' : 'idle']
            : this.sprites.shadows.arcanist[isAtk ? 'attack' : 'idle'];

      sh.group.position.set(sh.x, 0, sh.z);
      sh.spriteMesh.scale.x = sh.facing;
      sh.spriteMesh.renderOrder = Math.round((sh.z + 20) * 10);
    });
  }

  private updateTelegraphs(dt: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.timer += dt;
      const pct = Math.min(1, t.timer / t.duration);

      if (t.kind === 'circle') {
        t.fillMesh.scale.setScalar(0.1 + 0.9 * pct);
      } else {
        t.fillMesh.scale.set(Math.max(0.05, pct), 1, 1);
      }

      if (t.timer >= t.duration && !t.resolved) {
        t.resolved = true;
        if (t.damage > 0) {
          let hit = false;
          if (t.kind === 'circle') {
            if (Math.hypot(this.px - t.x, this.pz - t.z) <= t.radius) hit = true;
          } else {
            if (
              Math.abs(this.px - t.x) <= t.width * 0.5 &&
              Math.abs(this.pz - t.z) <= t.depth * 0.5
            ) {
              hit = true;
            }
          }
          if (hit) this.damagePlayer(t.damage);
          this.spawnBurst(t.x, 0.35, t.z, t.color, 14, 4.2);
          soundEngine.playBossSlam();
          this.addShake(0.16, 0.14);
        }
        t.onResolve?.();
        this.vfxLayer.remove(t.group);
        t.group.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry.dispose();
            (m.material as THREE.Material).dispose();
          }
        });
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, 1.15, p.z);

      let hit = false;
      if (p.fromShadow) {
        for (const en of this.enemies) {
          if (en.state === 'dead' || en.state === 'kneel') continue;
          if (Math.hypot(p.x - en.x, p.z - en.z) <= en.radius + p.radius) {
            this.damageEnemy(en, p.damage, 'shadow', false, false);
            hit = true;
            break;
          }
        }
      } else {
        if (Math.hypot(p.x - this.px, p.z - this.pz) <= 0.8 + p.radius) {
          this.damagePlayer(p.damage);
          hit = true;
        }
      }

      if (hit || p.life <= 0) {
        this.spawnBurst(p.x, 1.1, p.z, p.fromShadow ? 0x38bdf8 : 0xc084fc, 6, 2.2);
        this.vfxLayer.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    let targetX = this.px;
    let targetY = 5.35;
    let targetZ = 12.8;
    let lookY = 1.15;

    if (this.mode === 'TITLE') {
      targetX = -1.6 + Math.sin(this.clockElapsed * 0.25) * 0.8;
      targetY = 4.9;
      targetZ = 12.6;
      lookY = 1.45;
    } else if (this.mode === 'EXTRACTING' && this.extractBossRef) {
      targetX = (this.px + this.extractBossRef.x) * 0.5;
      targetY = 4.0;
      targetZ = 9.4;
      lookY = 1.5;
    } else {
      const bound = Math.max(0, (this.roomHandle?.halfWidth ?? 11) - 6.8);
      targetX = Math.max(-bound, Math.min(bound, this.px * 0.72 + (this.pFacing * 1.1)));
    }

    this.camX = THREE.MathUtils.damp(this.camX, targetX, 4.6, dt);
    this.camY = THREE.MathUtils.damp(this.camY, targetY, 4.2, dt);
    this.camZ = THREE.MathUtils.damp(this.camZ, targetZ, 4.2, dt);

    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
    }

    this.camera.position.set(this.camX + sx, this.camY + sy, this.camZ);
    this.camera.lookAt(this.camX + sx * 0.5, lookY, 0);
  }

  private projectToScreen(wx: number, wy: number, wz: number): { x: number; y: number } {
    _projVec.set(wx, wy, wz);
    _projVec.project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return {
      x: (_projVec.x * 0.5 + 0.5) * w,
      y: (-_projVec.y * 0.5 + 0.5) * h,
    };
  }

  private emitHud(): void {
    const derived = this.getDerived();
    const boss = this.enemies.find((e) => e.isBoss);

    const floatingDamages: FloatingDamage[] = this.floatingDamages.map((fd) => {
      const p = this.projectToScreen(fd.wx, fd.wy, fd.wz);
      return { id: fd.id, x: p.x, y: p.y, text: fd.text, kind: fd.kind };
    });

    const enemyBars: EnemyHudBar[] = this.enemies
      .filter((e) => !e.isBoss && e.hp < e.maxHp && e.state !== 'dead')
      .map((e) => {
        const p = this.projectToScreen(e.x, e.spriteH + 0.35, e.z);
        return { id: e.id, x: p.x, y: p.y, hp: e.hp, maxHp: e.maxHp, name: e.name, isBoss: false };
      });

    const shadowTags: ShadowHudTag[] = this.shadows.map((s) => {
      const p = this.projectToScreen(s.x, s.role === 'knight' ? 3.5 : 2.55, s.z);
      return { id: s.id, x: p.x, y: p.y, name: s.name };
    });

    let arisePrompt: ArisePromptPos | null = null;
    if (this.mode === 'EXTRACTING' && this.extractBossRef) {
      const p = this.projectToScreen(this.extractBossRef.x, 3.6, this.extractBossRef.z);
      arisePrompt = {
        x: p.x,
        y: p.y,
        attemptsLeft: this.extractAttemptsLeft,
        maxAttempts: 3,
        chancePct: Math.round(derived.extractChance * 100),
        targetName: this.extractBossRef.name,
        extracting: this.extractInProgress,
      };
    }

    const snap: HudSnapshot = {
      mode: this.mode,
      hp: Math.round(this.pHp),
      maxHp: derived.maxHp,
      mp: Math.round(this.pMp),
      maxMp: derived.maxMp,
      potions: this.save.potions,
      roomIndex: this.roomIndex,
      roomTotal: 3,
      roomCleared: this.roomCleared,
      roomName: this.mode === 'PENALTY' ? 'Penalty Zone' : ROOM_NAMES[this.roomIndex] ?? 'Crypt',
      gateRank: this.activeGate.rank,
      gateName: this.activeGate.name,
      enemiesRemaining: this.enemies.length,
      comboCount: this.comboCount,
      comboTimer: this.comboDisplayTimer,
      dodgeCooldown: this.dodgeCooldown,
      dodgeMaxCooldown: this.dodgeMaxCooldown * derived.cooldownMult,
      skillCooldown: this.skillCooldown,
      skillMaxCooldown: this.skillMaxCooldown * derived.cooldownMult,
      summonCooldown: this.summonCooldown,
      summonMaxCooldown: this.summonMaxCooldown * derived.cooldownMult,
      activeShadowCount: this.shadows.length,
      extractedShadowCount: this.save.shadows.filter((s) => s.extracted).length,
      boss: boss
        ? {
            name: boss.name,
            title: this.activeGate.bossTitle,
            hp: boss.hp,
            maxHp: boss.maxHp,
            stagger: boss.stagger,
            maxStagger: boss.maxStagger,
            enraged: boss.enraged,
            staggered: boss.staggerTimer > 0,
          }
        : null,
      penaltyTimeLeft: this.penaltyTimeLeft,
      penaltyDuration: this.penaltyDuration,
      elapsedSeconds: this.elapsedSeconds,
      killsThisRun: this.killsThisRun,
      xpEarnedThisRun: this.xpEarnedThisRun,
      floatingDamages,
      enemyBars,
      shadowTags,
      arisePrompt,
      banner: this.banner ? { id: this.banner.id, title: this.banner.title, subtitle: this.banner.subtitle, tone: this.banner.tone } : null,
      systemOpen: this.systemOpen,
      muted: soundEngine.muted,
      lastExtractedName: this.lastExtractedName,
      penaltyFailedDebuff: this.save.penaltyDebuffTimer > 0,
      canProceedPortal: this.mode === 'PLAYING' && this.roomCleared && this.roomIndex < 2,
      save: {
        ...this.save,
        stats: { ...this.save.stats },
        daily: { ...this.save.daily },
        shadows: this.save.shadows.map((s) => ({ ...s })),
      },
      derived,
    };

    // Keep unused color reference silenced if lint complains
    void _tmpColor;

    this.onHudUpdate(snap);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.clearDynamicEntities();
    if (this.roomHandle) this.roomHandle.dispose();
    this.textures.dispose();
    this.sprites.dispose();
    this.planeGeo1.dispose();
    this.projGeo.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
