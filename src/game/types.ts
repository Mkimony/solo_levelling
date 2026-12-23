export type GateRank = 'E' | 'D' | 'C' | 'B';

export type StatKey = 'str' | 'agi' | 'vit' | 'int' | 'per';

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

export type ShadowId = 'vaelgor' | 'vanguard' | 'arcanist';

export interface ShadowSoldierData {
  id: ShadowId;
  name: string;
  title: string;
  rank: GateRank;
  extracted: boolean;
  active: boolean;
  baseDamage: number;
  role: 'knight' | 'vanguard' | 'caster';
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
  fogColor: number;
  accentColor: string;
  accentHex: number;
  torchHex: number;
  portalHex: number;
  shadowUnlock: ShadowId;
  floorTint: string;
}

export interface SaveState {
  level: number;
  xp: number;
  statPoints: number;
  stats: HunterStats;
  potions: number;
  unlockedRankIndex: number;
  selectedRank: GateRank;
  clears: number;
  bestClearSeconds: number | null;
  penaltyDebuffTimer: number; // runs remaining with -10% max HP if failed penalty
  daily: DailyQuestState;
  shadows: ShadowSoldierData[];
  totalKills: number;
  penaltySurvived: number;
}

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
  kind: 'normal' | 'crit' | 'player' | 'shadow' | 'heal' | 'status';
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
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  potions: number;
  roomIndex: number; // 0, 1, 2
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

export const GATE_DEFINITIONS: GateDefinition[] = [
  {
    rank: 'E',
    name: 'Ashen Crypt',
    subtitle: 'Abandoned subway fault — cold blue mana trace',
    bossName: 'Vaelgor',
    bossTitle: 'The Ashen Warden',
    recommendedLevel: 1,
    enemyScale: 1.0,
    xpMultiplier: 1.0,
    fogColor: 0x0b1020,
    accentColor: '#38BDF8',
    accentHex: 0x38bdf8,
    torchHex: 0xf59e0b,
    portalHex: 0x38bdf8,
    shadowUnlock: 'vaelgor',
    floorTint: '#202636',
  },
  {
    rank: 'D',
    name: 'Ember Vault',
    subtitle: 'Collapsed foundry chamber — heavy armor signatures',
    bossName: 'Kaelith',
    bossTitle: 'Cinder Executioner',
    recommendedLevel: 3,
    enemyScale: 1.48,
    xpMultiplier: 1.55,
    fogColor: 0x160e12,
    accentColor: '#F59E0B',
    accentHex: 0xf59e0b,
    torchHex: 0xfb923c,
    portalHex: 0xf59e0b,
    shadowUnlock: 'vanguard',
    floorTint: '#2a2224',
  },
  {
    rank: 'C',
    name: 'Jade Ossuary',
    subtitle: 'Flooded reliquary — high caster density',
    bossName: 'Morvath',
    bossTitle: 'Hollow Prelate',
    recommendedLevel: 6,
    enemyScale: 2.05,
    xpMultiplier: 2.25,
    fogColor: 0x071718,
    accentColor: '#34D399',
    accentHex: 0x34d399,
    torchHex: 0x2dd4bf,
    portalHex: 0x10b981,
    shadowUnlock: 'arcanist',
    floorTint: '#1a2928',
  },
  {
    rank: 'B',
    name: 'Crimson Spire',
    subtitle: 'Red-shift anomaly — sovereign threat level',
    bossName: 'Vaelgor Prime',
    bossTitle: 'Sovereign of Cinders',
    recommendedLevel: 9,
    enemyScale: 2.85,
    xpMultiplier: 3.3,
    fogColor: 0x190910,
    accentColor: '#F43F5E',
    accentHex: 0xf43f5e,
    torchHex: 0xf43f5e,
    portalHex: 0xe11d48,
    shadowUnlock: 'vaelgor',
    floorTint: '#2a1820',
  },
];

export const ROOM_NAMES = [
  'Entrance Crypt',
  'Sunken Reliquary',
  'Throne of Ashes',
];

export function xpForLevel(level: number): number {
  return Math.round(90 + (level - 1) * 55 + Math.pow(level - 1, 1.35) * 18);
}

export function computeDerivedStats(
  stats: HunterStats,
  level: number,
  penaltyDebuffRuns: number
): DerivedStats {
  const debuff = penaltyDebuffRuns > 0 ? 0.9 : 1;
  const maxHp = Math.round((110 + stats.vit * 16 + (level - 1) * 12) * debuff);
  const maxMp = Math.round(50 + stats.int * 10 + (level - 1) * 4);
  const attack = Math.round((15 + stats.str * 3.1 + (level - 1) * 2.2) * debuff);
  const critChance = Math.min(0.65, 0.08 + stats.agi * 0.012 + stats.per * 0.01);
  const critMult = 1.55 + stats.per * 0.035;
  const moveSpeed = Math.min(9.4, 5.8 + stats.agi * 0.14);
  const cooldownMult = Math.max(0.58, 1 - stats.agi * 0.018);
  const defense = Math.min(0.52, stats.vit * 0.016);
  const shadowDamageMult = 1 + stats.int * 0.09;
  const extractChance = Math.min(0.96, 0.58 + stats.int * 0.025 + stats.per * 0.025);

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
