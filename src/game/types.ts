export type GateRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export type StatKey = 'str' | 'agi' | 'vit' | 'int' | 'per';

export type ItemSlot = 'weapon' | 'armor' | 'ring';

export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'monarch';

export type WeaponVisual = 'iron_daggers' | 'frost_fangs' | 'ember_blades' | 'jade_reavers' | 'void_greatsword' | 'monarch_twins';

export interface GearItem {
  id: string;
  name: string;
  slot: ItemSlot;
  rarity: ItemRarity;
  desc: string;
  cost: number;
  weaponVisual?: WeaponVisual;
  bonusAtk: number;
  bonusHp: number;
  bonusMp: number;
  bonusCrit: number; // 0..0.3
  bonusDef: number;  // 0..0.2
}

export interface HunterStats {
  str: number;
  agi: number;
  vit: number;
  int: number;
  per: number;
}

export interface DerivedStats {
  maxHp: number;
  maxMp: number;
  attack: number;
  critChance: number;
  critMult: number;
  moveSpeed: number;
  cooldownMult: number;
  defense: number;
  shadowDamageMult: number;
  extractChance: number;
}

export interface DailyQuestState {
  kills: number;
  killsTarget: number;
  skills: number;
  skillsTarget: number;
  gatesCleared: number;
  gatesTarget: number;
  rewardClaimed: boolean;
  day: number;
}

export type ShadowId = 'vaelgor' | 'vanguard' | 'arcanist' | 'reaper' | 'colossus';

export interface ShadowSoldierData {
  id: ShadowId;
  name: string;
  title: string;
  rank: GateRank;
  extracted: boolean;
  active: boolean;
  baseDamage: number;
  role: 'knight' | 'vanguard' | 'caster' | 'reaper' | 'colossus';
  sourceGate: GateRank;
}

export interface GateDefinition {
  rank: GateRank;
  name: string;
  subtitle: string;
  bossName: string;
  bossTitle: string;
  recommendedLevel: number;
  enemyScale: number;
  xpMultiplier: number;
  goldMultiplier: number;
  fogColor: number;
  accentColor: string;
  accentHex: number;
  torchHex: number;
  portalHex: number;
  shadowUnlock: ShadowId;
  floorTint: string;
  rooms: number;
}

export interface GameSettings {
  muted: boolean;
  cameraShake: boolean;
  showDamageNumbers: boolean;
}

export interface SaveState {
  level: number;
  xp: number;
  gold: number;
  statPoints: number;
  stats: HunterStats;
  potions: number;
  unlockedRankIndex: number;
  selectedRank: GateRank;
  clears: number;
  gateClears: Record<GateRank, number>;
  bestClearSeconds: number | null;
  penaltyDebuffTimer: number;
  daily: DailyQuestState;
  shadows: ShadowSoldierData[];
  ownedGearIds: string[];
  equipped: {
    weapon: string;
    armor: string;
    ring: string;
  };
  gearLevels: Record<string, number>;
  settings: GameSettings;
  totalKills: number;
  penaltySurvived: number;
}

export type MenuScreen = 'home' | 'gates' | 'hunter' | 'shadows' | 'daily' | 'settings';

export type GameMode =
  | 'TITLE'
  | 'PLAYING'
  | 'PENALTY'
  | 'EXTRACTING'
  | 'GATE_CLEAR'
  | 'PENALTY_CLEAR'
  | 'GAME_OVER';

export interface FloatingDamage {
  id: number;
  x: number;
  y: number;
  text: string;
  kind: 'normal' | 'crit' | 'player' | 'shadow' | 'heal' | 'gold' | 'status';
}

export interface EnemyHudBar {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  name: string;
  isBoss: boolean;
}

export interface ShadowHudTag {
  id: number;
  x: number;
  y: number;
  name: string;
}

export interface ArisePromptPos {
  x: number;
  y: number;
  attemptsLeft: number;
  maxAttempts: number;
  chancePct: number;
  targetName: string;
  extracting: boolean;
}

export interface BannerMessage {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'cyan' | 'amber' | 'crimson' | 'violet';
}

export interface HudSnapshot {
  mode: GameMode;
  menuScreen: MenuScreen;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  gold: number;
  potions: number;
  roomIndex: number;
  roomTotal: number;
  roomCleared: boolean;
  roomName: string;
  gateRank: GateRank;
  gateName: string;
  enemiesRemaining: number;
  comboCount: number;
  comboTimer: number;
  dodgeCooldown: number;
  dodgeMaxCooldown: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  novaCooldown: number;
  novaMaxCooldown: number;
  authCooldown: number;
  authMaxCooldown: number;
  summonCooldown: number;
  summonMaxCooldown: number;
  activeShadowCount: number;
  extractedShadowCount: number;
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    stagger: number;
    maxStagger: number;
    enraged: boolean;
    staggered: boolean;
  } | null;
  penaltyTimeLeft: number;
  penaltyDuration: number;
  elapsedSeconds: number;
  killsThisRun: number;
  xpEarnedThisRun: number;
  goldEarnedThisRun: number;
  droppedItemName: string | null;
  floatingDamages: FloatingDamage[];
  enemyBars: EnemyHudBar[];
  shadowTags: ShadowHudTag[];
  arisePrompt: ArisePromptPos | null;
  banner: BannerMessage | null;
  systemOpen: boolean;
  muted: boolean;
  lastExtractedName: string | null;
  penaltyFailedDebuff: boolean;
  canProceedPortal: boolean;
  save: SaveState;
  derived: DerivedStats;
}

export const GEAR_CATALOG: GearItem[] = [
  // Weapons (visually change Kael's 3D held weapon!)
  {
    id: 'w_iron',
    name: 'Hunter Issue Daggers',
    slot: 'weapon',
    rarity: 'common',
    desc: 'Balanced steel twin blades issued to E-Rank awakeners.',
    cost: 0,
    weaponVisual: 'iron_daggers',
    bonusAtk: 6,
    bonusHp: 0,
    bonusMp: 0,
    bonusCrit: 0.02,
    bonusDef: 0,
  },
  {
    id: 'w_frost',
    name: 'Frost Fang Twins',
    slot: 'weapon',
    rarity: 'rare',
    desc: 'Crystalline mana-forged daggers that bite through stone armor.',
    cost: 160,
    weaponVisual: 'frost_fangs',
    bonusAtk: 16,
    bonusHp: 0,
    bonusMp: 15,
    bonusCrit: 0.06,
    bonusDef: 0,
  },
  {
    id: 'w_ember',
    name: 'Cinderedge Blades',
    slot: 'weapon',
    rarity: 'epic',
    desc: 'Forged in the Ember Vault. High crit rate and searing arc trails.',
    cost: 340,
    weaponVisual: 'ember_blades',
    bonusAtk: 28,
    bonusHp: 20,
    bonusMp: 0,
    bonusCrit: 0.09,
    bonusDef: 0,
  },
  {
    id: 'w_jade',
    name: 'Jade Ossuary Reavers',
    slot: 'weapon',
    rarity: 'epic',
    desc: 'Twin venom-tinted sabers channeling deep mana resonance.',
    cost: 560,
    weaponVisual: 'jade_reavers',
    bonusAtk: 38,
    bonusHp: 0,
    bonusMp: 35,
    bonusCrit: 0.11,
    bonusDef: 0,
  },
  {
    id: 'w_void',
    name: 'Abyssal Greatsword',
    slot: 'weapon',
    rarity: 'legendary',
    desc: 'Heavy sovereign blade that carves huge shockwaves through ranks.',
    cost: 880,
    weaponVisual: 'void_greatsword',
    bonusAtk: 56,
    bonusHp: 45,
    bonusMp: 20,
    bonusCrit: 0.12,
    bonusDef: 0.04,
  },
  {
    id: 'w_monarch',
    name: 'Nightfall Monarch Twins',
    slot: 'weapon',
    rarity: 'monarch',
    desc: 'Relic blades forged from fallen monarchs. Pure shadow lethality.',
    cost: 1400,
    weaponVisual: 'monarch_twins',
    bonusAtk: 82,
    bonusHp: 60,
    bonusMp: 50,
    bonusCrit: 0.18,
    bonusDef: 0.05,
  },

  // Armor
  {
    id: 'a_coat',
    name: 'Obsidian Trenchcoat',
    slot: 'armor',
    rarity: 'common',
    desc: 'Lightweight reinforced coat suited for agile dungeon skirmishes.',
    cost: 0,
    bonusAtk: 0,
    bonusHp: 30,
    bonusMp: 10,
    bonusCrit: 0,
    bonusDef: 0.03,
  },
  {
    id: 'a_warden',
    name: 'Ashen Warden Plate',
    slot: 'armor',
    rarity: 'rare',
    desc: 'Blackened lamellar plates salvaged from gate guardians.',
    cost: 190,
    bonusAtk: 4,
    bonusHp: 75,
    bonusMp: 0,
    bonusCrit: 0,
    bonusDef: 0.08,
  },
  {
    id: 'a_aegis',
    name: 'Astral Mantle',
    slot: 'armor',
    rarity: 'epic',
    desc: 'Weave of condensed mana that bolsters Vitality and spell pool.',
    cost: 420,
    bonusAtk: 8,
    bonusHp: 120,
    bonusMp: 40,
    bonusCrit: 0.02,
    bonusDef: 0.12,
  },
  {
    id: 'a_sovereign',
    name: 'Sovereign Shroud',
    slot: 'armor',
    rarity: 'monarch',
    desc: 'Living armor woven from shadow essence.',
    cost: 1050,
    bonusAtk: 18,
    bonusHp: 220,
    bonusMp: 65,
    bonusCrit: 0.06,
    bonusDef: 0.17,
  },

  // Rings
  {
    id: 'r_band',
    name: 'Cracked Mana Band',
    slot: 'ring',
    rarity: 'common',
    desc: 'Faintly humming ring that steadies basic spell channeling.',
    cost: 0,
    bonusAtk: 2,
    bonusHp: 10,
    bonusMp: 12,
    bonusCrit: 0.01,
    bonusDef: 0,
  },
  {
    id: 'r_blood',
    name: 'Crimson Signet',
    slot: 'ring',
    rarity: 'rare',
    desc: 'Sharpens precision strikes during high combo chains.',
    cost: 210,
    bonusAtk: 10,
    bonusHp: 25,
    bonusMp: 0,
    bonusCrit: 0.07,
    bonusDef: 0,
  },
  {
    id: 'r_oracle',
    name: 'Void Oracle Eye',
    slot: 'ring',
    rarity: 'epic',
    desc: 'Widens mana reserves and amplifies shadow legion potency.',
    cost: 480,
    bonusAtk: 14,
    bonusHp: 30,
    bonusMp: 55,
    bonusCrit: 0.05,
    bonusDef: 0.03,
  },
  {
    id: 'r_crown',
    name: 'Eclipse Seal',
    slot: 'ring',
    rarity: 'legendary',
    desc: 'Ancient ring worn by gate architects.',
    cost: 920,
    bonusAtk: 24,
    bonusHp: 70,
    bonusMp: 65,
    bonusCrit: 0.1,
    bonusDef: 0.05,
  },
];

export const RARITY_COLOR: Record<ItemRarity, string> = {
  common: '#94a3b8',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#f59e0b',
  monarch: '#f43f5e',
};

export const GATE_DEFINITIONS: GateDefinition[] = [
  {
    rank: 'E',
    name: 'Ashen Crypt',
    subtitle: 'Abandoned subway fault — cold cyan mana trace',
    bossName: 'Vaelgor',
    bossTitle: 'The Ashen Warden',
    recommendedLevel: 1,
    enemyScale: 1.0,
    xpMultiplier: 1.0,
    goldMultiplier: 1.0,
    fogColor: 0x0b1020,
    accentColor: '#38BDF8',
    accentHex: 0x38bdf8,
    torchHex: 0xf59e0b,
    portalHex: 0x38bdf8,
    shadowUnlock: 'vaelgor',
    floorTint: '#253048',
    rooms: 4,
  },
  {
    rank: 'D',
    name: 'Ember Vault',
    subtitle: 'Collapsed foundry depths — armored vanguard units',
    bossName: 'Kaelith',
    bossTitle: 'Cinder Executioner',
    recommendedLevel: 3,
    enemyScale: 1.5,
    xpMultiplier: 1.6,
    goldMultiplier: 1.55,
    fogColor: 0x1a0e10,
    accentColor: '#F59E0B',
    accentHex: 0xf59e0b,
    torchHex: 0xfb923c,
    portalHex: 0xf59e0b,
    shadowUnlock: 'vanguard',
    floorTint: '#362724',
    rooms: 4,
  },
  {
    rank: 'C',
    name: 'Jade Ossuary',
    subtitle: 'Flooded reliquary — dense caster covens',
    bossName: 'Morvath',
    bossTitle: 'Hollow Prelate',
    recommendedLevel: 6,
    enemyScale: 2.1,
    xpMultiplier: 2.35,
    goldMultiplier: 2.25,
    fogColor: 0x071a1a,
    accentColor: '#34D399',
    accentHex: 0x34d399,
    torchHex: 0x2dd4bf,
    portalHex: 0x10b981,
    shadowUnlock: 'arcanist',
    floorTint: '#1f3332',
    rooms: 4,
  },
  {
    rank: 'B',
    name: 'Crimson Spire',
    subtitle: 'Red-shift anomaly — bloodfang stalkers & horrors',
    bossName: 'Severyn',
    bossTitle: 'Bloodfang Marshal',
    recommendedLevel: 9,
    enemyScale: 2.85,
    xpMultiplier: 3.3,
    goldMultiplier: 3.1,
    fogColor: 0x1c0910,
    accentColor: '#F43F5E',
    accentHex: 0xf43f5e,
    torchHex: 0xf43f5e,
    portalHex: 0xe11d48,
    shadowUnlock: 'reaper',
    floorTint: '#361b25',
    rooms: 4,
  },
  {
    rank: 'A',
    name: 'Obsidian Sanctum',
    subtitle: 'Collapsed cathedral rift — royal guard regiment',
    bossName: 'Drakhar',
    bossTitle: 'Rift Tyrant',
    recommendedLevel: 13,
    enemyScale: 3.75,
    xpMultiplier: 4.6,
    goldMultiplier: 4.2,
    fogColor: 0x120a24,
    accentColor: '#A855F7',
    accentHex: 0xa855f7,
    torchHex: 0xc084fc,
    portalHex: 0x9333ea,
    shadowUnlock: 'colossus',
    floorTint: '#2b1e3d',
    rooms: 4,
  },
  {
    rank: 'S',
    name: 'Monarch Citadel',
    subtitle: 'Apex red gate — sovereign throne of ashes',
    bossName: 'Vaelgor Prime',
    bossTitle: 'Monarch of Cinders',
    recommendedLevel: 18,
    enemyScale: 5.0,
    xpMultiplier: 6.5,
    goldMultiplier: 6.0,
    fogColor: 0x0a0d1c,
    accentColor: '#FBBF24',
    accentHex: 0xfbbf24,
    torchHex: 0x38bdf8,
    portalHex: 0xfbbf24,
    shadowUnlock: 'colossus',
    floorTint: '#262b3d',
    rooms: 4,
  },
];

export const ROOM_NAMES = [
  'Outer Gatehouse',
  'Sunken Reliquary',
  'Elite Sanctum',
  'Throne of Ashes',
];

export function xpForLevel(level: number): number {
  return Math.round(90 + (level - 1) * 58 + Math.pow(level - 1, 1.35) * 18);
}

export function getGearById(id: string): GearItem {
  return GEAR_CATALOG.find((g) => g.id === id) ?? GEAR_CATALOG[0];
}

export function getGearUpgradeCost(item: GearItem, currentLv: number): number {
  return Math.round((80 + item.cost * 0.35) * (1 + currentLv * 0.65));
}

export function computeGearBonus(save: SaveState) {
  let atk = 0;
  let hp = 0;
  let mp = 0;
  let crit = 0;
  let def = 0;
  (['weapon', 'armor', 'ring'] as ItemSlot[]).forEach((slot) => {
    const id = save.equipped[slot];
    const item = getGearById(id);
    const lv = save.gearLevels[id] ?? 0;
    const mult = 1 + lv * 0.18;
    atk += Math.round(item.bonusAtk * mult);
    hp += Math.round(item.bonusHp * mult);
    mp += Math.round(item.bonusMp * mult);
    crit += item.bonusCrit * (1 + lv * 0.08);
    def += item.bonusDef * (1 + lv * 0.1);
  });
  return { atk, hp, mp, crit, def };
}

export function computeDerivedStats(
  stats: HunterStats,
  level: number,
  penaltyDebuffRuns: number,
  save?: SaveState
): DerivedStats {
  const gear = save ? computeGearBonus(save) : { atk: 0, hp: 0, mp: 0, crit: 0, def: 0 };
  const debuff = penaltyDebuffRuns > 0 ? 0.9 : 1;
  const maxHp = Math.round((115 + stats.vit * 16 + (level - 1) * 12 + gear.hp) * debuff);
  const maxMp = Math.round(60 + stats.int * 10 + (level - 1) * 4 + gear.mp);
  const attack = Math.round((14 + stats.str * 3.1 + (level - 1) * 2.2 + gear.atk) * debuff);
  const critChance = Math.min(0.75, 0.08 + stats.agi * 0.012 + stats.per * 0.01 + gear.crit);
  const critMult = 1.55 + stats.per * 0.035;
  const moveSpeed = Math.min(10.0, 6.0 + stats.agi * 0.14);
  const cooldownMult = Math.max(0.55, 1 - stats.agi * 0.018);
  const defense = Math.min(0.65, stats.vit * 0.015 + gear.def);
  const shadowDamageMult = 1 + stats.int * 0.095;
  const extractChance = Math.min(0.96, 0.6 + stats.int * 0.025 + stats.per * 0.025);

  return {
    maxHp,
    maxMp,
    attack,
    critChance,
    critMult,
    moveSpeed,
    cooldownMult,
    defense,
    shadowDamageMult,
    extractChance,
  };
}

export function getHunterRankLabel(level: number, clears: number): GateRank {
  if (level >= 16 || clears >= 8) return 'S';
  if (level >= 12 || clears >= 6) return 'A';
  if (level >= 8 || clears >= 4) return 'B';
  if (level >= 5 || clears >= 2) return 'C';
  if (level >= 3 || clears >= 1) return 'D';
  return 'E';
}
