import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { buildDungeonRoom, buildMenuShrine, buildPenaltyZone, DungeonRoomHandle } from './dungeon3d';
import {
  animateRig,
  ArticulatedRig,
  createBossModel,
  createEnemyModel,
  createHunterModel,
  createShadowModel,
  EnemyModelKind,
  RigPose,
  swapHunterWeapon,
} from './models3d';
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
  GEAR_CATALOG,
  getGearById,
  getGearUpgradeCost,
  HudSnapshot,
  ItemSlot,
  MenuScreen,
  RARITY_COLOR,
  ROOM_NAMES,
  SaveState,
  ShadowHudTag,
  ShadowId,
  StatKey,
  xpForLevel,
} from './types';

const _projVec = new THREE.Vector3();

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

interface LootDrop {
  id: number;
  kind: 'gold' | 'potion' | 'mp' | 'gear';
  value: number;
  itemId?: string;
  x: number;
  z: number;
  group: THREE.Group;
  age: number;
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
  timer: number;
  duration: number;
  damage: number;
  resolved: boolean;
  color: number;
}

interface EnemyEntity {
  id: number;
  kind: EnemyModelKind | 'boss';
  name: string;
  isBoss: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  hp: number;
  maxHp: number;
  stagger: number;
  maxStagger: number;
  staggerTimer: number;
  attackDmg: number;
  speed: number;
  radius: number;
  heightOffset: number;
  rig: ArticulatedRig;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'hurt' | 'kneel' | 'dead';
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
  goldReward: number;
}

interface ShadowEntity {
  id: number;
  dataId: ShadowId;
  name: string;
  role: 'knight' | 'vanguard' | 'caster' | 'reaper' | 'colossus';
  x: number;
  z: number;
  facing: number;
  baseDamage: number;
  rig: ArticulatedRig;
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
  private isSoftwareGl: boolean;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private roomHandle: DungeonRoomHandle | null = null;
  private entityLayer = new THREE.Group();
  private vfxLayer = new THREE.Group();
  private lootLayer = new THREE.Group();

  private ambientEmbers: THREE.Points;
  private emberBasePos: Float32Array;

  // Player 3D Articulated Rig
  private playerRig: ArticulatedRig;
  private px = 1.4;
  private pz = 0;
  private pvx = 0;
  private pvz = 0;
  private pFacing = 1;
  private pRotY = Math.PI * 0.12;
  private pHp = 270;
  private pMp = 140;
  private pInvuln = 0;
  private pHitFlash = 0;
  private pAnimTime = 0;
  private pState: 'idle' | 'run' | 'attack' | 'dodge' | 'skill' | 'nova' | 'auth' = 'idle';
  private pStateTimer = 0;
  private pAttackHitDone = false;
  private comboStep = 0;
  private comboResetTimer = 0;
  private comboBuffer = false;
  private comboCount = 0;
  private comboDisplayTimer = 0;

  private dodgeCooldown = 0;
  private dodgeMaxCooldown = 0.72;
  private dodgeDirX = 1;
  private dodgeDirZ = 0;

  private skillCooldown = 0;
  private skillMaxCooldown = 3.0;
  private skillHitsLeft = 0;
  private skillTickTimer = 0;

  private novaCooldown = 0;
  private novaMaxCooldown = 5.2;
  private novaHitTimer = 0;

  private authCooldown = 0;
  private authMaxCooldown = 6.8;

  private summonCooldown = 0;
  private summonMaxCooldown = 6.0;

  // Game & Menu state
  private save: SaveState;
  private mode: GameMode = 'TITLE';
  private menuScreen: MenuScreen = 'home';
  private systemOpen = false;
  private activeGate: GateDefinition = GATE_DEFINITIONS[0];
  private roomIndex = 0;
  private roomCleared = false;
  private elapsedSeconds = 0;
  private killsThisRun = 0;
  private xpEarnedThisRun = 0;
  private goldEarnedThisRun = 0;
  private droppedItemName: string | null = null;
  private penaltyTimeLeft = 0;
  private penaltyDuration = 25;
  private penaltySpawnTimer = 0;
  private lastExtractedName: string | null = null;

  // Extraction state
  private extractBossRef: EnemyEntity | null = null;
  private extractAttemptsLeft = 3;
  private extractTimer = 0;
  private extractInProgress = false;

  // Entities
  private nextId = 1;
  private enemies: EnemyEntity[] = [];
  private shadows: ShadowEntity[] = [];
  private particles: Particle[] = [];
  private lootDrops: LootDrop[] = [];
  private projectiles: Projectile[] = [];
  private telegraphs: Telegraph[] = [];
  private floatingDamages: FloatingDmgInternal[] = [];
  private banner: (BannerMessage & { timer: number }) | null = null;

  // Camera
  private camX = 0;
  private camY = 4.6;
  private camZ = 12.6;
  private lookX = 0;
  private lookY = 1.4;
  private lookZ = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;

  // Loop
  private keys = new Set<string>();
  private frameId = 0;
  private lastTime = 0;
  private clockElapsed = 0;
  private hudEmitTimer = 0;
  private disposed = false;

  private projGeo = new THREE.SphereGeometry(0.28, 10, 10);
  private coinGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12);

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onContextLost: () => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextLost = onContextLost;

    this.save = loadSave();
    soundEngine.setMuted(this.save.settings.muted);
    this.activeGate =
      GATE_DEFINITIONS.find((g) => g.rank === this.save.selectedRank) ?? GATE_DEFINITIONS[0];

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
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.activeGate.fogColor);
    this.scene.fog = new THREE.FogExp2(this.activeGate.fogColor, 0.028);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 160);
    this.camera.position.set(0, 4.6, 12.6);

    // 3-point warm/cool dungeon lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x88b0ff, 0x161824, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe4be, 2.0);
    this.keyLight.position.set(8, 15, 11);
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

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
    this.rimLight.position.set(-10, 7, -12);
    this.scene.add(this.rimLight);

    this.textures = createDungeonTextures(this.renderer.capabilities.getMaxAnisotropy());

    this.scene.add(this.entityLayer);
    this.scene.add(this.lootLayer);
    this.scene.add(this.vfxLayer);

    // Create articulated 3D Hunter rig with currently equipped weapon!
    const eqWeapon = getGearById(this.save.equipped.weapon);
    this.playerRig = createHunterModel(
      eqWeapon.weaponVisual ?? 'iron_daggers',
      this.textures.contactShadow
    );
    this.entityLayer.add(this.playerRig.root);

    // Ambient floating dust/embers
    const emberCount = 64;
    const pos = new Float32Array(emberCount * 3);
    this.emberBasePos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 28;
      pos[i * 3 + 1] = 0.3 + Math.random() * 5.8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 12;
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
        size: 0.18,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.ambientEmbers);

    this.loadMenuShrine();
    this.resetPlayerStatsToFull();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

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
    this.renderer.setSize(w, heightOrFallback(h));
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
      e.preventDefault();
    }
    soundEngine.unlock();
    if (e.repeat) return;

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

    if (this.mode === 'EXTRACTING' && (code === 'KeyQ' || code === 'Enter')) {
      this.attemptExtraction();
      return;
    }

    if (this.mode === 'PLAYING' || this.mode === 'PENALTY') {
      if (code === 'KeyJ' || code === 'KeyZ') this.triggerAttack();
      else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') this.triggerDodge();
      else if (code === 'KeyE' || code === 'KeyL') this.triggerSkill();
      else if (code === 'KeyR') this.triggerNova();
      else if (code === 'KeyF') this.triggerAuthority();
      else if (code === 'KeyQ') this.triggerShadowBurst();
      else if (code === 'KeyH') this.usePotion();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  // =========================================================================
  // PUBLIC API FOR MAIN MENU, SYSTEM & HUD
  // =========================================================================
  public setMenuScreen(screen: MenuScreen): void {
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    this.menuScreen = screen;
    this.emitHud();
  }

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
    this.goldEarnedThisRun = 0;
    this.droppedItemName = null;
    this.lastExtractedName = null;
    this.resetPlayerStatsToFull();
    this.loadRoom(0, true);
    this.showBanner(`${this.activeGate.rank}-Rank Gate: ${this.activeGate.name}`, `Room 1/4 · ${ROOM_NAMES[0]}`, 'cyan');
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
    this.goldEarnedThisRun = 0;
    this.resetPlayerStatsToFull();
    this.loadPenaltyArena();
    this.showBanner('PENALTY ZONE', 'Daily Quest Skipped — Survive 25 seconds', 'crimson');
    this.emitHud();
  }

  public returnToMainMenu(screen: MenuScreen = 'home'): void {
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    this.systemOpen = false;
    this.mode = 'TITLE';
    this.menuScreen = screen;
    this.loadMenuShrine();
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
    const m = soundEngine.toggleMute();
    this.save.settings.muted = m;
    persistSave(this.save);
    this.emitHud();
  }

  public updateSettings(patch: Partial<SaveState['settings']>): void {
    this.save.settings = { ...this.save.settings, ...patch };
    soundEngine.setMuted(this.save.settings.muted);
    persistSave(this.save);
    this.emitHud();
  }

  public allocateStat(stat: StatKey): void {
    if (this.save.statPoints <= 0) return;
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    const prev = this.getDerived();
    this.save.stats[stat] += 1;
    this.save.statPoints -= 1;
    const next = this.getDerived();
    if (next.maxHp > prev.maxHp) this.pHp += next.maxHp - prev.maxHp;
    if (next.maxMp > prev.maxMp) this.pMp += next.maxMp - prev.maxMp;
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

  public buyOrEquipGear(itemId: string): void {
    const item = getGearById(itemId);
    soundEngine.unlock();
    if (!this.save.ownedGearIds.includes(itemId)) {
      if (this.save.gold < item.cost) return;
      this.save.gold -= item.cost;
      this.save.ownedGearIds.push(itemId);
      this.save.gearLevels[itemId] = 0;
      soundEngine.playForge();
    } else {
      soundEngine.playSystemBlip();
    }
    this.save.equipped[item.slot as ItemSlot] = itemId;
    if (item.slot === 'weapon' && item.weaponVisual) {
      swapHunterWeapon(this.playerRig, item.weaponVisual);
      this.spawnBurst(this.px, 1.3, this.pz, new THREE.Color(RARITY_COLOR[item.rarity]).getHex(), 18, 3.4);
    }
    const d = this.getDerived();
    this.pHp = Math.min(d.maxHp, Math.max(this.pHp, d.maxHp * 0.5));
    persistSave(this.save);
    this.emitHud();
  }

  public upgradeGear(itemId: string): void {
    if (!this.save.ownedGearIds.includes(itemId)) return;
    const curLv = this.save.gearLevels[itemId] ?? 0;
    if (curLv >= 5) return;
    const item = getGearById(itemId);
    const cost = getGearUpgradeCost(item, curLv);
    if (this.save.gold < cost) return;
    soundEngine.unlock();
    soundEngine.playForge();
    this.save.gold -= cost;
    this.save.gearLevels[itemId] = curLv + 1;
    this.spawnBurst(this.px, 1.4, this.pz, 0xfbbf24, 20, 3.8);
    persistSave(this.save);
    this.emitHud();
  }

  public buyPotion(): void {
    if (this.save.gold < 45) return;
    soundEngine.unlock();
    soundEngine.playCoin();
    this.save.gold -= 45;
    this.save.potions += 1;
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
    this.save.statPoints += 5;
    this.save.potions += 2;
    this.save.gold += 180;
    this.resetPlayerStatsToFull();
    persistSave(this.save);
    this.showBanner('DAILY QUEST COMPLETE', '+5 Stat Points · +180 Gold · +2 Elixirs', 'cyan');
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
    this.rebuildShadowEntities(this.mode === 'TITLE');
    this.emitHud();
  }

  public selectGateRank(rank: GateRank): void {
    const idx = GATE_DEFINITIONS.findIndex((g) => g.rank === rank);
    if (idx < 0 || idx > this.save.unlockedRankIndex) return;
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    this.save.selectedRank = rank;
    this.activeGate = GATE_DEFINITIONS[idx];
    if (this.mode === 'TITLE') this.loadMenuShrine();
    persistSave(this.save);
    this.emitHud();
  }

  public wipeSave(): void {
    soundEngine.unlock();
    soundEngine.playSystemBlip();
    this.save = clearSave();
    this.activeGate = GATE_DEFINITIONS[0];
    swapHunterWeapon(this.playerRig, 'iron_daggers');
    this.returnToMainMenu('home');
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

  // =========================================================================
  // COMBAT ACTIONS (4-Hit Combo + 3 Skills + Shadow Surge + Elixir)
  // =========================================================================
  public triggerAttack(): void {
    if (this.systemOpen || (this.mode !== 'PLAYING' && this.mode !== 'PENALTY')) return;
    if (this.pState === 'dodge' || this.pState === 'skill' || this.pState === 'nova' || this.pState === 'auth') return;
    if (this.pState === 'attack') {
      this.comboBuffer = true;
      return;
    }
    this.pState = 'attack';
    this.pStateTimer = this.comboStep === 3 ? 0.34 : this.comboStep === 2 ? 0.25 : 0.2;
    this.pAttackHitDone = false;
    this.comboResetTimer = 0.78;
    this.pvx = this.pFacing * (this.comboStep === 3 ? 6.2 : 3.4);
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
    this.pInvuln = 0.35;
    this.dodgeCooldown = this.dodgeMaxCooldown * d.cooldownMult;
    soundEngine.playDodge();
    this.spawnBurst(this.px, 1.0, this.pz, 0x38bdf8, 10, 2.8);
  }

  public triggerSkill(): void {
    // Phantom Fang [E] — High-impact piercing dash flurry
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
    this.pvx = this.pFacing * 12.2;
    this.incrementSkillDaily();
    soundEngine.playSkill();
    this.addShake(0.18, 0.14);
    this.spawnBurst(this.px, 1.1, this.pz, 0x38bdf8, 14, 4.0);
    this.emitHud();
  }

  public triggerNova(): void {
    // Mutilation Nova [R] — Spinning 360° AoE blade storm
    if (this.systemOpen || (this.mode !== 'PLAYING' && this.mode !== 'PENALTY')) return;
    if (this.novaCooldown > 0 || this.pMp < 26) return;
    const d = this.getDerived();
    this.pMp -= 26;
    this.novaCooldown = this.novaMaxCooldown * d.cooldownMult;
    this.pState = 'nova';
    this.pStateTimer = 0.54;
    this.pInvuln = 0.45;
    this.novaHitTimer = 0.02;
    this.incrementSkillDaily();
    soundEngine.playNova();
    this.addShake(0.24, 0.2);
    this.spawnBurst(this.px, 1.2, this.pz, 0x818cf8, 20, 5.2);
    this.emitHud();
  }

  public triggerAuthority(): void {
    // Ruler's Authority [F] — Telekinetic shockwave blast
    if (this.systemOpen || (this.mode !== 'PLAYING' && this.mode !== 'PENALTY')) return;
    if (this.authCooldown > 0 || this.pMp < 28) return;
    const d = this.getDerived();
    this.pMp -= 28;
    this.authCooldown = this.authMaxCooldown * d.cooldownMult;
    this.pState = 'auth';
    this.pStateTimer = 0.36;
    this.incrementSkillDaily();
    soundEngine.playAuthority();
    this.addShake(0.32, 0.26);
    this.spawnBurst(this.px, 1.4, this.pz, 0xc084fc, 28, 6.2);

    this.enemies.forEach((en) => {
      const dist = Math.hypot(en.x - this.px, en.z - this.pz);
      if (dist <= 6.2) {
        this.damageEnemy(en, Math.round(d.attack * 2.1), 'player', true, true);
        if (!en.isBoss) {
          const inv = 1 / (dist || 1);
          en.vx = ((en.x - this.px) * inv) * 8.5;
          en.vz = ((en.z - this.pz) * inv) * 5.2;
          en.state = 'hurt';
          en.stateTimer = 0.9;
        }
      }
    });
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
    this.showBanner('SHADOW LEGION SURGE', 'All soldiers strike at boosted speed', 'violet');
    this.shadows.forEach((sh) => {
      sh.burstTimer = 4.5;
      sh.attackCooldown = 0;
      this.spawnBurst(sh.x, 1.2, sh.z, 0x38bdf8, 16, 4.4);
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
    this.addFloatingDmg(this.px, 2.3, this.pz, `+${healHp} HP`, 'heal');
    this.spawnBurst(this.px, 1.1, this.pz, 0x34d399, 14, 3.0);
    persistSave(this.save);
    this.emitHud();
  }

  public attemptExtraction(): void {
    if (this.mode !== 'EXTRACTING' || this.extractInProgress || !this.extractBossRef) return;
    const d = this.getDerived();
    this.extractAttemptsLeft -= 1;
    this.extractInProgress = true;
    this.extractTimer = 1.0;

    const targetShadowId = this.activeGate.shadowUnlock;
    const shadowDef = this.save.shadows.find((s) => s.id === targetShadowId);
    const roll = Math.random();
    const success = roll <= d.extractChance || Boolean(shadowDef && !shadowDef.extracted && this.extractAttemptsLeft === 0);

    const bx = this.extractBossRef.x;
    const bz = this.extractBossRef.z;
    this.spawnBurst(bx, 1.6, bz, success ? 0x38bdf8 : 0xef4444, 32, 5.4);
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
      // Visually transform the boss 3D model into a glowing cyan-black Shadow Soldier!
      this.extractBossRef.rig.flashMaterials.forEach((m) => {
        m.color.setHex(0x060a1c);
        m.emissive.setHex(0x38bdf8);
        m.emissiveIntensity = 1.15;
      });
      this.showBanner('ARISE', `${this.lastExtractedName} joined your Shadow Army`, 'violet');
      persistSave(this.save);
      window.setTimeout(() => {
        if (!this.disposed && this.mode === 'EXTRACTING') this.completeGateClear();
      }, 1500);
    } else if (this.extractAttemptsLeft <= 0) {
      this.showBanner('EXTRACTION FAILED', 'The shadow faded into the gate', 'crimson');
      window.setTimeout(() => {
        if (!this.disposed && this.mode === 'EXTRACTING') this.completeGateClear();
      }, 1200);
    } else {
      this.showBanner('RESISTED', `${this.extractAttemptsLeft} attempt(s) left — Press [Q] ARISE`, 'amber');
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
  private incrementSkillDaily(): void {
    if (this.save.daily.skills < this.save.daily.skillsTarget) {
      this.save.daily.skills += 1;
      persistSave(this.save);
    }
  }

  private getDerived() {
    return computeDerivedStats(this.save.stats, this.save.level, this.save.penaltyDebuffTimer, this.save);
  }

  private resetPlayerStatsToFull(): void {
    const d = this.getDerived();
    this.pHp = d.maxHp;
    this.pMp = d.maxMp;
    this.dodgeCooldown = 0;
    this.skillCooldown = 0;
    this.novaCooldown = 0;
    this.authCooldown = 0;
    this.summonCooldown = 0;
    this.pInvuln = 0;
    this.pState = 'idle';
    this.comboStep = 0;
    this.comboCount = 0;
  }

  private clearDynamicEntities(): void {
    this.enemies.forEach((e) => {
      this.entityLayer.remove(e.rig.root);
      e.rig.dispose();
    });
    this.enemies = [];

    this.shadows.forEach((s) => {
      this.entityLayer.remove(s.rig.root);
      s.rig.dispose();
    });
    this.shadows = [];

    this.lootDrops.forEach((l) => {
      this.lootLayer.remove(l.group);
      l.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.geometry !== this.coinGeo) m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
    });
    this.lootDrops = [];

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

  private loadMenuShrine(): void {
    this.clearDynamicEntities();
    if (this.roomHandle) {
      this.scene.remove(this.roomHandle.group);
      this.roomHandle.dispose();
    }
    this.scene.background = new THREE.Color(this.activeGate.fogColor);
    (this.scene.fog as THREE.FogExp2).color.setHex(this.activeGate.fogColor);
    this.rimLight.color.setHex(this.activeGate.accentHex);
    (this.ambientEmbers.material as THREE.PointsMaterial).color.setHex(this.activeGate.accentHex);

    this.roomHandle = buildMenuShrine(this.activeGate, this.textures, this.isSoftwareGl);
    this.scene.add(this.roomHandle.group);

    this.px = 1.4;
    this.pz = 0.2;
    this.pFacing = 1;
    this.pRotY = -0.25;
    this.playerRig.root.position.set(this.px, 0.24, this.pz);
    this.playerRig.root.rotation.y = this.pRotY;
    this.rebuildShadowEntities(true);
  }

  private loadRoom(index: number, spawnEnemies: boolean): void {
    this.clearDynamicEntities();
    if (this.roomHandle) {
      this.scene.remove(this.roomHandle.group);
      this.roomHandle.dispose();
    }
    this.roomIndex = index;
    this.roomCleared = !spawnEnemies;

    this.scene.background = new THREE.Color(this.activeGate.fogColor);
    (this.scene.fog as THREE.FogExp2).color.setHex(this.activeGate.fogColor);
    this.rimLight.color.setHex(this.activeGate.accentHex);
    (this.ambientEmbers.material as THREE.PointsMaterial).color.setHex(this.activeGate.accentHex);

    this.roomHandle = buildDungeonRoom(index, this.activeGate, this.textures, this.isSoftwareGl);
    this.scene.add(this.roomHandle.group);

    this.px = -this.roomHandle.halfWidth + 2.8;
    this.pz = 0.2;
    this.pvx = 0;
    this.pvz = 0;
    this.pFacing = 1;
    this.pRotY = Math.PI / 2;
    this.playerRig.root.position.set(this.px, 0, this.pz);
    this.camX = Math.max(-4, Math.min(4, this.px + 2.8));

    if (spawnEnemies) {
      this.rebuildShadowEntities(false);
      this.spawnRoomWave(index);
      if (index === 3) {
        this.showBanner(
          `${this.activeGate.bossName.toUpperCase()}`,
          `${this.activeGate.bossTitle} · Watch floor telegraphs`,
          'amber'
        );
        soundEngine.playBossTelegraph();
      } else if (index > 0) {
        this.showBanner(`Room ${index + 1} / 4`, ROOM_NAMES[index], 'cyan');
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
    this.playerRig.root.position.set(this.px, 0, this.pz);
    this.rebuildShadowEntities(false);
  }

  private rebuildShadowEntities(isMenuShrine: boolean): void {
    this.shadows.forEach((s) => {
      this.entityLayer.remove(s.rig.root);
      s.rig.dispose();
    });
    this.shadows = [];

    const active = this.save.shadows.filter((s) => s.extracted && s.active);
    active.forEach((sData, idx) => {
      const rig = createShadowModel(sData, this.textures.contactShadow);
      let sx = this.px - 1.6 - idx * 1.1;
      let sz = this.pz + (idx % 2 === 0 ? -1.2 : 1.2);
      let sy = 0;
      if (isMenuShrine) {
        const angle = (idx - (active.length - 1) / 2) * 0.65;
        sx = 1.4 + Math.sin(angle) * 2.9;
        sz = -1.6 - Math.cos(angle) * 0.9;
        sy = 0.24;
        rig.root.rotation.y = -angle * 0.45;
      }
      rig.root.position.set(sx, sy, sz);
      this.entityLayer.add(rig.root);

      this.shadows.push({
        id: this.nextId++,
        dataId: sData.id,
        name: sData.name,
        role: sData.role,
        x: sx,
        z: sz,
        facing: 1,
        baseDamage: sData.baseDamage,
        rig,
        attackCooldown: 0.5 + idx * 0.22,
        attackAnim: 0,
        animTime: idx * 1.1,
        burstTimer: 0,
      });
    });
  }

  private spawnRoomWave(roomIndex: number): void {
    const scale = this.activeGate.enemyScale;
    if (roomIndex === 0) {
      this.spawnEnemy('goblin', 2.4, -1.6, scale);
      this.spawnEnemy('goblin', 5.0, 1.4, scale);
      this.spawnEnemy('goblin', 7.6, -0.3, scale);
      this.spawnEnemy('sentinel', 9.2, 0.9, scale);
    } else if (roomIndex === 1) {
      this.spawnEnemy('goblin', 2.0, 1.9, scale);
      this.spawnEnemy('sentinel', 4.8, -1.5, scale);
      this.spawnEnemy('sentinel', 7.4, 1.2, scale);
      this.spawnEnemy('acolyte', 9.6, -0.4, scale);
      this.spawnEnemy('goblin', 6.2, -2.2, scale);
    } else if (roomIndex === 2) {
      // Elite Sanctum
      this.spawnEnemy('reaper', 3.4, -1.4, scale);
      this.spawnEnemy('sentinel', 5.6, 1.6, scale);
      this.spawnEnemy('reaper', 8.2, 0.2, scale);
      this.spawnEnemy('acolyte', 10.2, -1.8, scale);
      this.spawnEnemy('acolyte', 10.0, 1.8, scale);
    } else {
      this.spawnEnemy('boss', 5.2, 0, scale);
    }
  }

  private spawnEnemy(kind: EnemyModelKind | 'boss', x: number, z: number, scale: number): EnemyEntity {
    const isBoss = kind === 'boss';
    let name = 'Ash Goblin';
    let maxHp = Math.round(75 * scale);
    let attackDmg = Math.round(12 * scale);
    let speed = 2.8;
    let radius = 0.72;
    let heightOffset = 2.0;
    let xpReward = Math.round(32 * this.activeGate.xpMultiplier);
    let goldReward = Math.round(16 * this.activeGate.goldMultiplier);
    let maxStagger = 110;

    if (kind === 'sentinel') {
      name = 'Crypt Sentinel';
      maxHp = Math.round(145 * scale);
      attackDmg = Math.round(20 * scale);
      speed = 2.0;
      radius = 0.9;
      heightOffset = 2.65;
      xpReward = Math.round(52 * this.activeGate.xpMultiplier);
      goldReward = Math.round(26 * this.activeGate.goldMultiplier);
    } else if (kind === 'acolyte') {
      name = 'Void Acolyte';
      maxHp = Math.round(92 * scale);
      attackDmg = Math.round(18 * scale);
      speed = 1.65;
      radius = 0.75;
      heightOffset = 2.65;
      xpReward = Math.round(58 * this.activeGate.xpMultiplier);
      goldReward = Math.round(28 * this.activeGate.goldMultiplier);
    } else if (kind === 'reaper') {
      name = 'Bloodfang Reaper';
      maxHp = Math.round(185 * scale);
      attackDmg = Math.round(24 * scale);
      speed = 3.15;
      radius = 0.85;
      heightOffset = 2.65;
      xpReward = Math.round(72 * this.activeGate.xpMultiplier);
      goldReward = Math.round(38 * this.activeGate.goldMultiplier);
    } else if (kind === 'centipede') {
      name = 'Penalty Horror';
      maxHp = Math.round(125 * Math.max(1, this.save.level * 0.25 + 0.8));
      attackDmg = Math.round(18 * Math.max(1, this.save.level * 0.2 + 0.85));
      speed = 3.4;
      radius = 0.95;
      heightOffset = 1.9;
      xpReward = 26;
      goldReward = 14;
    } else if (isBoss) {
      name = this.activeGate.bossName;
      maxHp = Math.round(520 * scale);
      attackDmg = Math.round(30 * scale);
      speed = 2.55;
      radius = 1.45;
      heightOffset = 4.6;
      maxStagger = 135;
      xpReward = Math.round(240 * this.activeGate.xpMultiplier);
      goldReward = Math.round(140 * this.activeGate.goldMultiplier);
    }

    const rig = isBoss
      ? createBossModel(this.activeGate.accentHex, this.textures.contactShadow, false, 1.0)
      : createEnemyModel(kind, this.textures.contactShadow);
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = -Math.PI / 2;
    this.entityLayer.add(rig.root);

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
      heightOffset,
      rig,
      state: 'chase',
      stateTimer: 0.4 + Math.random() * 0.5,
      attackCooldown: isBoss ? 1.1 : 0.8 + Math.random() * 0.7,
      hitFlash: 0,
      animTime: Math.random() * 5,
      bossPattern: 'cleave',
      bossPatternIdx: 0,
      enraged: false,
      chargeDir: -1,
      chargeHitPlayer: false,
      xpReward,
      goldReward,
    };
    this.enemies.push(entity);
    return entity;
  }

  private spawnLootDrop(kind: LootDrop['kind'], x: number, z: number, value: number, itemId?: string): void {
    const group = new THREE.Group();
    group.position.set(x, 0.45, z);

    if (kind === 'gold') {
      const m = new THREE.Mesh(
        this.coinGeo,
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.65, roughness: 0.2, metalness: 0.92 })
      );
      m.rotation.z = Math.PI / 2;
      group.add(m);
    } else if (kind === 'potion') {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: 0x34d399 })
      );
      group.add(orb);
    } else {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.34, 3.8, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.position.y = 1.6;
      group.add(beam);
      const relic = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.35, 0),
        new THREE.MeshStandardMaterial({ color: 0xe879f9, emissive: 0xa855f7, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.85 })
      );
      group.add(relic);
    }

    this.lootLayer.add(group);
    this.lootDrops.push({ id: this.nextId++, kind, value, itemId, x, z, group, age: 0 });
  }

  private addTelegraph(opts: {
    kind: 'circle' | 'rect';
    x: number;
    z: number;
    radius?: number;
    width?: number;
    depth?: number;
    duration: number;
    damage: number;
    color?: number;
  }): void {
    const color = opts.color ?? 0xef4444;
    const g = new THREE.Group();
    g.position.set(opts.x, 0.045, opts.z);

    let fillMesh: THREE.Mesh;
    if (opts.kind === 'circle') {
      const r = opts.radius ?? 2.6;
      const outer = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.14, r, 36),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })
      );
      outer.rotation.x = -Math.PI / 2;
      g.add(outer);

      fillMesh = new THREE.Mesh(
        new THREE.CircleGeometry(r, 36),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
      );
      fillMesh.rotation.x = -Math.PI / 2;
      fillMesh.scale.setScalar(0.1);
      g.add(fillMesh);
    } else {
      const w = opts.width ?? 6.2;
      const d = opts.depth ?? 2.2;
      const border = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
      );
      border.rotation.x = -Math.PI / 2;
      g.add(border);

      fillMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.56, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })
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
      width: opts.width ?? 6.2,
      depth: opts.depth ?? 2.2,
      timer: 0,
      duration: opts.duration,
      damage: opts.damage,
      resolved: false,
      color,
    });
  }

  private spawnProjectile(x: number, z: number, vx: number, vz: number, damage: number, fromShadow: boolean): void {
    const color = fromShadow ? 0x38bdf8 : 0xc084fc;
    const mesh = new THREE.Mesh(this.projGeo, new THREE.MeshBasicMaterial({ color }));
    mesh.position.set(x, 1.25, z);
    this.vfxLayer.add(mesh);
    this.projectiles.push({ mesh, x, z, vx, vz, damage, life: 2.8, fromShadow, radius: 0.45 });
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speed: number): void {
    const cap = this.isSoftwareGl ? Math.min(count, 9) : count;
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

  private addFloatingDmg(wx: number, wy: number, wz: number, text: string, kind: FloatingDamage['kind']): void {
    if (!this.save.settings.showDamageNumbers && (kind === 'normal' || kind === 'crit' || kind === 'shadow')) return;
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
    if (!this.save.settings.cameraShake) return;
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
        this.hitstopTimer = isHeavy ? 0.05 : 0.032;
        this.addShake(isHeavy ? 0.15 : 0.08, isHeavy ? 0.14 : 0.07);
      }
      this.pMp = Math.min(d.maxMp, this.pMp + 2.8);
    }

    this.addFloatingDmg(
      enemy.x,
      enemy.isBoss ? 3.8 : 2.2,
      enemy.z,
      isCrit ? `${dmg}!` : `${dmg}`,
      source === 'shadow' ? 'shadow' : isCrit ? 'crit' : 'normal'
    );
    this.spawnBurst(enemy.x, enemy.isBoss ? 1.8 : 1.1, enemy.z, source === 'shadow' ? 0x818cf8 : isCrit ? 0xfbbf24 : 0x38bdf8, isCrit ? 12 : 6, 3.2);

    if (enemy.isBoss && enemy.staggerTimer <= 0) {
      enemy.stagger = Math.max(0, enemy.stagger - (isHeavy ? 26 : 11));
      if (enemy.stagger <= 0) {
        enemy.staggerTimer = 2.7;
        enemy.state = 'hurt';
        enemy.stateTimer = 2.7;
        this.showBanner('STAGGERED', 'Critical punish window!', 'amber');
        this.addShake(0.28, 0.22);
      }
    }

    if (enemy.isBoss && !enemy.enraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.enraged = true;
      this.showBanner(`${enemy.name.toUpperCase()} ENRAGED`, 'Faster swings · Triple rings incoming', 'crimson');
      soundEngine.playBossTelegraph();
      this.spawnBurst(enemy.x, 1.9, enemy.z, 0xef4444, 24, 5.2);
    }

    if (!enemy.isBoss && source === 'player') {
      enemy.vx = this.pFacing * (isHeavy ? 4.8 : 2.5);
      if (enemy.state !== 'windup' && enemy.state !== 'attack') {
        enemy.state = 'hurt';
        enemy.stateTimer = 0.2;
      }
    }

    if (enemy.hp <= 0) this.handleEnemyDeath(enemy);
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
    this.addFloatingDmg(this.px, 2.35, this.pz, `-${reduced}`, 'player');
    this.spawnBurst(this.px, 1.1, this.pz, 0xef4444, 10, 3.0);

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
      this.showBanner(`LEVEL UP · LV ${this.save.level}`, '+4 Stat Points in System [Tab]', 'cyan');
      this.spawnBurst(this.px, 1.3, this.pz, 0x38bdf8, 28, 4.8);
    }
    persistSave(this.save);
  }

  private handleEnemyDeath(enemy: EnemyEntity): void {
    this.killsThisRun += 1;
    this.save.totalKills += 1;
    if (this.save.daily.kills < this.save.daily.killsTarget) this.save.daily.kills += 1;
    this.grantXp(enemy.xpReward);

    // Spawn 3D Gold / Potion / Gear loot drops on the dungeon floor!
    this.spawnLootDrop('gold', enemy.x + (Math.random() - 0.5) * 0.6, enemy.z + (Math.random() - 0.5) * 0.5, enemy.goldReward);
    if (Math.random() < 0.22) {
      this.spawnLootDrop('potion', enemy.x + 0.5, enemy.z - 0.3, 1);
    }

    if (enemy.isBoss) {
      // Boss chance to drop an unowned gear piece!
      const unowned = GEAR_CATALOG.filter((g) => !this.save.ownedGearIds.includes(g.id));
      if (unowned.length > 0) {
        const drop = unowned[Math.min(unowned.length - 1, Math.floor(Math.random() * 2))];
        this.spawnLootDrop('gear', enemy.x - 0.9, enemy.z + 0.4, 0, drop.id);
      }

      enemy.state = 'kneel';
      enemy.hp = 0;
      this.extractBossRef = enemy;
      this.extractAttemptsLeft = 3;
      this.extractInProgress = false;
      this.mode = 'EXTRACTING';

      this.telegraphs.forEach((t) => this.vfxLayer.remove(t.group));
      this.telegraphs = [];
      this.projectiles.forEach((p) => this.vfxLayer.remove(p.mesh));
      this.projectiles = [];

      this.spawnBurst(enemy.x, 1.8, enemy.z, 0x38bdf8, 28, 4.6);
      soundEngine.playBossSlam();
      this.addShake(0.35, 0.25);
      this.showBanner('BOSS DEFEATED', 'Press [Q] near the fallen boss to ARISE', 'violet');
      this.emitHud();
      return;
    }

    enemy.state = 'dead';
    this.spawnBurst(enemy.x, 1.0, enemy.z, 0xf59e0b, 14, 3.5);
    this.entityLayer.remove(enemy.rig.root);
    enemy.rig.dispose();
    this.enemies = this.enemies.filter((e) => e.id !== enemy.id);

    if (this.mode === 'PLAYING' && this.enemies.length === 0 && !this.roomCleared) {
      this.roomCleared = true;
      if (this.roomHandle?.exitPortalCore) this.roomHandle.exitPortalCore.visible = true;
      soundEngine.playLevelUp();
      this.showBanner('ROOM CLEARED', 'Walk right into the Gate Portal →', 'cyan');
    }
  }

  private completeGateClear(): void {
    this.mode = 'GATE_CLEAR';
    this.save.clears += 1;
    this.save.gateClears[this.activeGate.rank] = (this.save.gateClears[this.activeGate.rank] ?? 0) + 1;
    if (this.save.daily.gatesCleared < this.save.daily.gatesTarget) this.save.daily.gatesCleared += 1;
    if (this.save.penaltyDebuffTimer > 0) this.save.penaltyDebuffTimer -= 1;
    this.save.potions += 1;

    const currentIdx = GATE_DEFINITIONS.findIndex((g) => g.rank === this.activeGate.rank);
    if (currentIdx >= 0 && currentIdx === this.save.unlockedRankIndex && this.save.unlockedRankIndex < GATE_DEFINITIONS.length - 1) {
      this.save.unlockedRankIndex += 1;
      const nextGate = GATE_DEFINITIONS[this.save.unlockedRankIndex];
      this.showBanner(`${nextGate.rank}-RANK GATE UNLOCKED`, `${nextGate.name} is now open`, 'amber');
    }
    if (this.save.bestClearSeconds === null || this.elapsedSeconds < this.save.bestClearSeconds) {
      this.save.bestClearSeconds = Math.round(this.elapsedSeconds);
    }
    persistSave(this.save);
    this.emitHud();
  }

  // =========================================================================
  // FRAME LOOP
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

    this.updateEnvironment(rawDt);

    if (!this.systemOpen) {
      if (this.hitstopTimer > 0) this.hitstopTimer -= rawDt;
      else this.updateSimulation(rawDt);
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
        const fl = Math.sin(this.clockElapsed * 11 + b.phase) * 0.14 + Math.cos(this.clockElapsed * 17 + b.phase) * 0.08;
        b.flame.scale.set(1 + fl * 0.5, 1 + fl * 0.85, 1 + fl * 0.5);
        b.light.intensity = b.baseIntensity * (1 + fl * 0.45);
      });
      if (this.roomHandle.portalCore) this.roomHandle.portalCore.rotation.z += dt * 0.72;
      if (this.roomHandle.exitPortalCore && this.roomHandle.exitPortalCore.visible) {
        this.roomHandle.exitPortalCore.rotation.z -= dt * 1.1;
      }
      if (this.roomHandle.sigilMesh) this.roomHandle.sigilMesh.rotation.z += dt * 0.09;
    }

    const posAttr = this.ambientEmbers.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + dt * (0.28 + (i % 5) * 0.06);
      const x = this.emberBasePos[i * 3] + Math.sin(this.clockElapsed * 0.8 + i) * 0.45;
      if (y > 6.2) y = 0.25;
      posAttr.setXYZ(i, x, y, posAttr.getZ(i));
    }
    posAttr.needsUpdate = true;

    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }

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

    for (let i = this.floatingDamages.length - 1; i >= 0; i--) {
      const fd = this.floatingDamages[i];
      fd.life += dt;
      if (fd.life >= fd.maxLife) this.floatingDamages.splice(i, 1);
    }
  }

  private updateSimulation(dt: number): void {
    // Animate hero & shadow rigs on the Main Menu Shrine!
    if (this.mode === 'TITLE') {
      this.pAnimTime += dt;
      animateRig(this.playerRig, 'idle', this.pAnimTime);
      const targetRot = this.menuScreen === 'hunter' ? Math.sin(this.clockElapsed * 0.55) * 0.65 : -0.22 + Math.sin(this.clockElapsed * 0.3) * 0.12;
      this.playerRig.root.rotation.y = THREE.MathUtils.damp(this.playerRig.root.rotation.y, targetRot, 3.2, dt);
      this.shadows.forEach((sh) => {
        sh.animTime += dt;
        animateRig(sh.rig, 'idle', sh.animTime);
      });
      return;
    }

    if (this.mode === 'EXTRACTING') {
      if (this.extractInProgress) {
        this.extractTimer -= dt;
        if (this.extractTimer <= 0) this.extractInProgress = false;
      }
      if (this.extractBossRef) {
        animateRig(this.extractBossRef.rig, 'kneel', this.clockElapsed);
        if (Math.random() < 0.38) this.spawnBurst(this.extractBossRef.x, 0.8, this.extractBossRef.z, 0x38bdf8, 1, 1.9);
      }
      animateRig(this.playerRig, 'idle', this.clockElapsed);
      this.updateLoot(dt);
      return;
    }

    if (this.mode !== 'PLAYING' && this.mode !== 'PENALTY') return;

    const d = this.getDerived();
    this.elapsedSeconds += dt;
    this.pMp = Math.min(d.maxMp, this.pMp + dt * (3.0 + this.save.stats.int * 0.18));

    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.novaCooldown > 0) this.novaCooldown = Math.max(0, this.novaCooldown - dt);
    if (this.authCooldown > 0) this.authCooldown = Math.max(0, this.authCooldown - dt);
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
        this.save.gold += 120;
        this.save.potions += 1;
        this.grantXp(130);
        soundEngine.playLevelUp();
        this.showBanner('PENALTY CLEARED', '+2 Stat Points · +120 Gold · +1 Elixir', 'cyan');
        this.emitHud();
        return;
      }
    }

    this.updatePlayer(dt, d.moveSpeed, d.attack);
    this.updateEnemies(dt);
    this.updateShadows(dt, d.shadowDamageMult);
    this.updateLoot(dt);
    this.updateTelegraphs(dt);
    this.updateProjectiles(dt);

    // Room exit portal trigger (rooms 0 -> 1 -> 2 -> 3 boss)
    if (
      this.mode === 'PLAYING' &&
      this.roomCleared &&
      this.roomIndex < 3 &&
      this.roomHandle &&
      this.px >= this.roomHandle.halfWidth - 1.3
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
      this.px += this.dodgeDirX * 15.6 * dt;
      this.pz += this.dodgeDirZ * 10.4 * dt;
      if (Math.random() < 0.55) this.spawnBurst(this.px, 0.9, this.pz, 0x38bdf8, 1, 1.4);
      if (this.pStateTimer <= 0) this.pState = 'idle';
    } else if (this.pState === 'skill') {
      this.pStateTimer -= dt;
      this.px += this.pFacing * 10.4 * dt;
      this.skillTickTimer -= dt;
      if (this.skillHitsLeft > 0 && this.skillTickTimer <= 0) {
        this.skillHitsLeft -= 1;
        this.skillTickTimer = 0.1;
        this.enemies.forEach((en) => {
          if (Math.abs(en.x - this.px) < 3.6 && Math.abs(en.z - this.pz) < 2.4) {
            this.damageEnemy(en, Math.round(attackStat * 1.05), 'player', this.skillHitsLeft === 0, true);
          }
        });
      }
      if (this.pStateTimer <= 0) this.pState = 'idle';
    } else if (this.pState === 'nova') {
      this.pStateTimer -= dt;
      this.novaHitTimer -= dt;
      if (this.novaHitTimer <= 0) {
        this.novaHitTimer = 0.16;
        this.enemies.forEach((en) => {
          if (Math.hypot(en.x - this.px, en.z - this.pz) < 3.85) {
            this.damageEnemy(en, Math.round(attackStat * 0.95), 'player', true, true);
          }
        });
      }
      if (this.pStateTimer <= 0) this.pState = 'idle';
    } else if (this.pState === 'auth') {
      this.pStateTimer -= dt;
      if (this.pStateTimer <= 0) this.pState = 'idle';
    } else if (this.pState === 'attack') {
      this.pStateTimer -= dt;
      this.px += this.pvx * dt;
      this.pvx *= Math.pow(0.08, dt);

      if (!this.pAttackHitDone && this.pStateTimer <= (this.comboStep === 3 ? 0.22 : 0.13)) {
        this.pAttackHitDone = true;
        const reach = this.comboStep === 3 ? 3.55 : 2.85;
        const dmgMult = this.comboStep === 3 ? 1.65 : this.comboStep === 2 ? 1.3 : this.comboStep === 1 ? 1.12 : 1.0;
        this.enemies.forEach((en) => {
          const dx = (en.x - this.px) * this.pFacing;
          const dz = Math.abs(en.z - this.pz);
          if (dx >= -0.9 && dx <= reach + en.radius * 0.65 && dz <= 1.85) {
            this.damageEnemy(en, Math.round(attackStat * dmgMult), 'player', this.comboStep === 3, true);
          }
        });
      }

      if (this.pStateTimer <= 0) {
        this.comboStep = (this.comboStep + 1) % 4;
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

    this.px = Math.max(-hw, Math.min(hw, this.px));
    this.pz = Math.max(-hd, Math.min(hd, this.pz));

    let pose: RigPose = 'idle';
    if (this.pState === 'run') pose = 'run';
    else if (this.pState === 'attack') pose = this.comboStep === 0 ? 'atk1' : this.comboStep === 1 ? 'atk2' : this.comboStep === 2 ? 'atk3' : 'atk4';
    else if (this.pState === 'dodge') pose = 'dodge';
    else if (this.pState === 'skill') pose = 'skill';
    else if (this.pState === 'nova') pose = 'nova';
    else if (this.pState === 'auth') pose = 'auth';
    else if (this.pHitFlash > 0.08) pose = 'hurt';

    animateRig(this.playerRig, pose, this.pAnimTime);
    const targetRotY = this.pFacing > 0 ? Math.PI * 0.45 : -Math.PI * 0.45;
    this.pRotY = THREE.MathUtils.damp(this.pRotY, targetRotY, 16, dt);
    this.playerRig.root.position.set(this.px, 0, this.pz);
    this.playerRig.root.rotation.y = this.pRotY;

    // Hit flash tint
    this.playerRig.flashMaterials.forEach((m, i) => {
      if (this.pHitFlash > 0) {
        m.emissive.setHex(0xef4444);
        m.emissiveIntensity = 0.85;
      } else {
        m.emissive.setHex(this.playerRig.baseColors[i]);
        m.emissiveIntensity = this.playerRig.baseColors[i] ? 0.8 : 0;
      }
    });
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

      en.x += en.vx * dt;
      en.z += en.vz * dt;
      en.vx *= Math.pow(0.05, dt);
      en.vz *= Math.pow(0.05, dt);

      const dx = this.px - en.x;
      const dz = this.pz - en.z;
      const dist = Math.hypot(dx, dz);

      const pose: RigPose = en.isBoss
        ? this.updateBossAi(en, dt, dx, dz, dist, hw, hd)
        : this.updateRegularEnemyAi(en, dt, dx, dz, dist);

      en.x = Math.max(-hw, Math.min(hw, en.x));
      en.z = Math.max(-hd, Math.min(hd, en.z));
      en.rig.root.position.set(en.x, 0, en.z);
      const tRot = en.facing > 0 ? Math.PI * 0.45 : -Math.PI * 0.45;
      en.rig.root.rotation.y = THREE.MathUtils.damp(en.rig.root.rotation.y, tRot, 12, dt);
      animateRig(en.rig, pose, en.animTime);

      en.rig.flashMaterials.forEach((m, i) => {
        if (en.hitFlash > 0) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 0.72;
        } else if (en.isBoss && en.enraged) {
          m.emissive.setHex(0x991b1b);
          m.emissiveIntensity = 0.35;
        } else {
          m.emissive.setHex(en.rig.baseColors[i]);
          m.emissiveIntensity = en.rig.baseColors[i] ? 0.65 : 0;
        }
      });
    }
  }

  private updateRegularEnemyAi(en: EnemyEntity, dt: number, dx: number, dz: number, dist: number): RigPose {
    const kind = en.kind as EnemyModelKind;
    if (en.state === 'hurt') {
      en.stateTimer -= dt;
      if (en.stateTimer <= 0) en.state = 'chase';
      return 'hurt';
    }
    if (en.state === 'windup') {
      en.stateTimer -= dt;
      if (en.stateTimer <= 0) {
        en.state = 'attack';
        en.stateTimer = 0.24;
        if (kind === 'acolyte') {
          const d = Math.hypot(dx, dz) || 1;
          this.spawnProjectile(en.x + en.facing * 0.6, en.z, (dx / d) * 6.8, (dz / d) * 4.8, en.attackDmg, false);
        } else if (dist < 2.4) {
          this.damagePlayer(en.attackDmg);
        }
      }
      return 'windup';
    }
    if (en.state === 'attack') {
      en.stateTimer -= dt;
      if (en.stateTimer <= 0) {
        en.state = 'chase';
        en.attackCooldown = kind === 'acolyte' ? 2.4 : kind === 'sentinel' ? 1.8 : 1.3;
      }
      return 'cleave';
    }
    en.facing = dx >= 0 ? 1 : -1;
    const desiredRange = kind === 'acolyte' ? 6.4 : 1.85;
    if (dist > desiredRange) {
      const inv = 1 / (dist || 1);
      en.x += dx * inv * en.speed * dt;
      en.z += dz * inv * en.speed * 0.72 * dt;
      return 'walk';
    } else if (en.attackCooldown <= 0) {
      en.state = 'windup';
      en.stateTimer = kind === 'sentinel' ? 0.52 : kind === 'acolyte' ? 0.6 : 0.36;
      if (kind === 'sentinel' || kind === 'reaper') {
        this.addTelegraph({ kind: 'circle', x: en.x + en.facing * 1.1, z: en.z, radius: 1.8, duration: 0.48, damage: 0 });
      }
    }
    return 'idle';
  }

  private updateBossAi(en: EnemyEntity, dt: number, dx: number, dz: number, dist: number, hw: number, hd: number): RigPose {
    if (en.staggerTimer > 0) return 'kneel';

    if (en.state === 'windup') {
      en.stateTimer -= dt;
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
      return en.bossPattern === 'cleave' ? 'windupCleave' : en.bossPattern === 'charge' ? 'charge' : 'windupSlam';
    }

    if (en.state === 'attack') {
      en.stateTimer -= dt;
      if (en.bossPattern === 'charge') {
        en.x += en.chargeDir * (en.enraged ? 16.5 : 13.8) * dt;
        if (Math.random() < 0.5) this.spawnBurst(en.x, 0.9, en.z, 0xef4444, 1, 2.2);
        if (!en.chargeHitPlayer && Math.abs(this.px - en.x) < 1.9 && Math.abs(this.pz - en.z) < 1.6) {
          en.chargeHitPlayer = true;
          this.damagePlayer(Math.round(en.attackDmg * 1.15));
        }
      }
      if (en.stateTimer <= 0) {
        en.state = 'chase';
        en.attackCooldown = en.enraged ? 1.15 : 1.75;
      }
      return en.bossPattern === 'cleave' ? 'cleave' : en.bossPattern === 'charge' ? 'charge' : 'slam';
    }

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
        this.addTelegraph({ kind: 'rect', x: en.x + en.facing * 2.9, z: en.z, width: 6.0, depth: 2.4, duration: dur, damage: Math.round(en.attackDmg * 1.1) });
      } else if (en.bossPattern === 'slam') {
        const dur = en.enraged ? 0.72 : 0.9;
        en.stateTimer = dur;
        this.addTelegraph({ kind: 'circle', x: en.x, z: en.z, radius: 3.85, duration: dur, damage: Math.round(en.attackDmg * 1.25) });
      } else if (en.bossPattern === 'charge') {
        const dur = en.enraged ? 0.62 : 0.78;
        en.stateTimer = dur;
        en.chargeDir = en.facing;
        this.addTelegraph({ kind: 'rect', x: en.x + en.chargeDir * 5.6, z: en.z, width: 11.4, depth: 1.9, duration: dur, damage: 0 });
      } else {
        en.stateTimer = 0.72;
        for (let i = 0; i < 3; i++) {
          const ox = Math.max(-hw + 2, Math.min(hw - 2, this.px + (i - 1) * 3.1));
          const oz = Math.max(-hd + 1, Math.min(hd - 1, this.pz + (i === 1 ? 0 : (Math.random() - 0.5) * 2.2)));
          this.addTelegraph({ kind: 'circle', x: ox, z: oz, radius: 2.35, duration: 0.78 + i * 0.28, damage: en.attackDmg });
        }
      }
    } else if (dist > 2.6) {
      const inv = 1 / (dist || 1);
      en.x += dx * inv * en.speed * dt;
      en.z += dz * inv * en.speed * 0.65 * dt;
      return 'walk';
    }
    return 'idle';
  }

  private updateShadows(dt: number, shadowMult: number): void {
    const alive = this.enemies.filter((e) => e.state !== 'dead' && e.state !== 'kneel');

    this.shadows.forEach((sh, idx) => {
      sh.animTime += dt;
      if (sh.attackCooldown > 0) sh.attackCooldown -= dt;
      if (sh.attackAnim > 0) sh.attackAnim -= dt;
      if (sh.burstTimer > 0) sh.burstTimer -= dt;
      const boosted = sh.burstTimer > 0 ? 1.45 : 1.0;

      let moving = false;
      if (alive.length > 0) {
        let target = alive[0];
        let bestD = Infinity;
        for (const e of alive) {
          const dd = Math.hypot(e.x - sh.x, e.z - sh.z);
          if (dd < bestD) { bestD = dd; target = e; }
        }
        const dx = target.x - sh.x;
        const dz = target.z - sh.z;
        sh.facing = dx >= 0 ? 1 : -1;
        const desiredRange = sh.role === 'caster' ? 5.6 : 2.0;

        if (bestD > desiredRange) {
          const inv = 1 / (bestD || 1);
          const spd = (sh.role === 'knight' || sh.role === 'colossus' ? 5.0 : 4.5) * boosted;
          sh.x += dx * inv * spd * dt;
          sh.z += dz * inv * spd * 0.72 * dt;
          moving = true;
        } else if (sh.attackCooldown <= 0) {
          sh.attackCooldown = (sh.role === 'reaper' ? 0.95 : 1.35) / boosted;
          sh.attackAnim = 0.28;
          const dmg = Math.round(sh.baseDamage * shadowMult * boosted);
          if (sh.role === 'caster') {
            const inv = 1 / (bestD || 1);
            this.spawnProjectile(sh.x + sh.facing * 0.7, sh.z, dx * inv * 9.5, dz * inv * 7.2, dmg, true);
          } else {
            this.damageEnemy(target, dmg, 'shadow', false, false);
          }
          this.spawnBurst(sh.x + sh.facing * 0.8, 1.15, sh.z, 0x38bdf8, 5, 2.2);
        }
      } else {
        const fx = this.px - this.pFacing * (1.8 + idx * 1.05);
        const fz = this.pz + (idx % 2 === 0 ? -1.0 : 1.0);
        if (Math.hypot(fx - sh.x, fz - sh.z) > 0.35) moving = true;
        sh.x += (fx - sh.x) * Math.min(1, dt * 4.0);
        sh.z += (fz - sh.z) * Math.min(1, dt * 4.0);
        sh.facing = this.pFacing;
      }

      sh.rig.root.position.set(sh.x, 0, sh.z);
      const tRot = sh.facing > 0 ? Math.PI * 0.45 : -Math.PI * 0.45;
      sh.rig.root.rotation.y = THREE.MathUtils.damp(sh.rig.root.rotation.y, tRot, 12, dt);
      animateRig(sh.rig, sh.attackAnim > 0 ? 'cleave' : moving ? 'walk' : 'idle', sh.animTime);
    });
  }

  private updateLoot(dt: number): void {
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const l = this.lootDrops[i];
      l.age += dt;
      l.group.rotation.y += dt * 2.2;
      l.group.position.y = 0.5 + Math.sin(l.age * 4) * 0.14;

      const dist = Math.hypot(this.px - l.x, this.pz - l.z);
      if (dist < 4.5 && l.age > 0.25) {
        const inv = 1 / (dist || 1);
        l.x += (this.px - l.x) * inv * 8.5 * dt;
        l.z += (this.pz - l.z) * inv * 8.5 * dt;
        l.group.position.x = l.x;
        l.group.position.z = l.z;
      }

      if (dist < 1.15) {
        soundEngine.playCoin();
        if (l.kind === 'gold') {
          this.save.gold += l.value;
          this.goldEarnedThisRun += l.value;
          this.addFloatingDmg(this.px, 2.5, this.pz, `+${l.value}g`, 'gold');
        } else if (l.kind === 'potion') {
          this.save.potions += 1;
          this.addFloatingDmg(this.px, 2.5, this.pz, '+1 Elixir', 'heal');
        } else if (l.kind === 'gear' && l.itemId) {
          if (!this.save.ownedGearIds.includes(l.itemId)) {
            this.save.ownedGearIds.push(l.itemId);
            this.save.gearLevels[l.itemId] = 0;
            const item = getGearById(l.itemId);
            this.droppedItemName = item.name;
            this.showBanner('RELIC FOUND', `${item.name} added to Armory`, 'amber');
          }
        }
        persistSave(this.save);
        this.lootLayer.remove(l.group);
        this.lootDrops.splice(i, 1);
      }
    }
  }

  private updateTelegraphs(dt: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.timer += dt;
      const pct = Math.min(1, t.timer / t.duration);
      if (t.kind === 'circle') t.fillMesh.scale.setScalar(0.1 + 0.9 * pct);
      else t.fillMesh.scale.set(Math.max(0.05, pct), 1, 1);

      if (t.timer >= t.duration && !t.resolved) {
        t.resolved = true;
        if (t.damage > 0) {
          const hit =
            t.kind === 'circle'
              ? Math.hypot(this.px - t.x, this.pz - t.z) <= t.radius
              : Math.abs(this.px - t.x) <= t.width * 0.5 && Math.abs(this.pz - t.z) <= t.depth * 0.5;
          if (hit) this.damagePlayer(t.damage);
          this.spawnBurst(t.x, 0.35, t.z, t.color, 14, 4.2);
          soundEngine.playBossSlam();
          this.addShake(0.16, 0.14);
        }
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
      p.mesh.position.set(p.x, 1.25, p.z);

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
      } else if (Math.hypot(p.x - this.px, p.z - this.pz) <= 0.8 + p.radius) {
        this.damagePlayer(p.damage);
        hit = true;
      }

      if (hit || p.life <= 0) {
        this.spawnBurst(p.x, 1.2, p.z, p.fromShadow ? 0x38bdf8 : 0xc084fc, 6, 2.2);
        this.vfxLayer.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    let tx = this.px;
    let ty = 5.4;
    let tz = 13.0;
    let lx = this.px;
    let ly = 1.2;
    let lz = 0;

    if (this.mode === 'TITLE') {
      if (this.menuScreen === 'hunter') {
        // Dramatic close-up framing Kael Vance on the right side of the menu!
        tx = -0.35;
        ty = 2.45;
        tz = 6.2;
        lx = 0.25;
        ly = 1.55;
        lz = 0.1;
      } else if (this.menuScreen === 'shadows') {
        tx = -0.4;
        ty = 3.8;
        tz = 9.4;
        lx = 0.6;
        ly = 1.6;
        lz = -1.5;
      } else {
        tx = -1.2 + Math.sin(this.clockElapsed * 0.24) * 0.5;
        ty = 3.6;
        tz = 10.6;
        lx = 0.25;
        ly = 1.85;
        lz = -1.2;
      }
    } else if (this.mode === 'EXTRACTING' && this.extractBossRef) {
      tx = (this.px + this.extractBossRef.x) * 0.5;
      ty = 3.9;
      tz = 9.5;
      lx = tx;
      ly = 1.5;
    } else {
      const bound = Math.max(0, (this.roomHandle?.halfWidth ?? 11) - 6.8);
      tx = Math.max(-bound, Math.min(bound, this.px * 0.72 + this.pFacing * 1.1));
      lx = tx;
    }

    this.camX = THREE.MathUtils.damp(this.camX, tx, 4.4, dt);
    this.camY = THREE.MathUtils.damp(this.camY, ty, 4.2, dt);
    this.camZ = THREE.MathUtils.damp(this.camZ, tz, 4.2, dt);
    this.lookX = THREE.MathUtils.damp(this.lookX, lx, 4.4, dt);
    this.lookY = THREE.MathUtils.damp(this.lookY, ly, 4.2, dt);
    this.lookZ = THREE.MathUtils.damp(this.lookZ, lz, 4.2, dt);

    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
    }

    this.camera.position.set(this.camX + sx, this.camY + sy, this.camZ);
    this.camera.lookAt(this.lookX + sx * 0.5, this.lookY, this.lookZ);
  }

  private projectToScreen(wx: number, wy: number, wz: number): { x: number; y: number } {
    _projVec.set(wx, wy, wz);
    _projVec.project(this.camera);
    return {
      x: (_projVec.x * 0.5 + 0.5) * this.container.clientWidth,
      y: (-_projVec.y * 0.5 + 0.5) * this.container.clientHeight,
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
        const p = this.projectToScreen(e.x, e.heightOffset + 0.4, e.z);
        return { id: e.id, x: p.x, y: p.y, hp: e.hp, maxHp: e.maxHp, name: e.name, isBoss: false };
      });

    const shadowTags: ShadowHudTag[] =
      this.mode === 'TITLE'
        ? []
        : this.shadows.map((s) => {
            const p = this.projectToScreen(s.x, s.role === 'knight' || s.role === 'colossus' ? 3.4 : 2.6, s.z);
            return { id: s.id, x: p.x, y: p.y, name: s.name };
          });

    let arisePrompt: ArisePromptPos | null = null;
    if (this.mode === 'EXTRACTING' && this.extractBossRef) {
      const p = this.projectToScreen(this.extractBossRef.x, 3.8, this.extractBossRef.z);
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

    this.onHudUpdate({
      mode: this.mode,
      menuScreen: this.menuScreen,
      hp: Math.round(this.pHp),
      maxHp: derived.maxHp,
      mp: Math.round(this.pMp),
      maxMp: derived.maxMp,
      gold: this.save.gold,
      potions: this.save.potions,
      roomIndex: this.roomIndex,
      roomTotal: 4,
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
      novaCooldown: this.novaCooldown,
      novaMaxCooldown: this.novaMaxCooldown * derived.cooldownMult,
      authCooldown: this.authCooldown,
      authMaxCooldown: this.authMaxCooldown * derived.cooldownMult,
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
      goldEarnedThisRun: this.goldEarnedThisRun,
      droppedItemName: this.droppedItemName,
      floatingDamages,
      enemyBars,
      shadowTags,
      arisePrompt,
      banner: this.banner ? { id: this.banner.id, title: this.banner.title, subtitle: this.banner.subtitle, tone: this.banner.tone } : null,
      systemOpen: this.systemOpen,
      muted: soundEngine.muted,
      lastExtractedName: this.lastExtractedName,
      penaltyFailedDebuff: this.save.penaltyDebuffTimer > 0,
      canProceedPortal: this.mode === 'PLAYING' && this.roomCleared && this.roomIndex < 3,
      save: {
        ...this.save,
        stats: { ...this.save.stats },
        daily: { ...this.save.daily },
        gateClears: { ...this.save.gateClears },
        equipped: { ...this.save.equipped },
        gearLevels: { ...this.save.gearLevels },
        ownedGearIds: [...this.save.ownedGearIds],
        settings: { ...this.save.settings },
        shadows: this.save.shadows.map((s) => ({ ...s })),
      },
      derived,
    });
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
    this.playerRig.dispose();
    this.textures.dispose();
    this.projGeo.dispose();
    this.coinGeo.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function heightOrFallback(h: number): number {
  return Math.max(1, h);
}
