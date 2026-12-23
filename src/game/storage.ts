import { GateRank, SaveState, ShadowSoldierData } from './types';

const STORAGE_KEY = 'ashen_gate_save_v2';

export function createInitialShadows(): ShadowSoldierData[] {
  return [
    {
      id: 'vaelgor',
      name: 'Vaelgor',
      title: 'Ashen Knight',
      rank: 'E',
      extracted: false,
      active: true,
      baseDamage: 19,
      role: 'knight',
      sourceGate: 'E',
    },
    {
      id: 'vanguard',
      name: 'Crypt Vanguard',
      title: 'Iron Halberdier',
      rank: 'D',
      extracted: false,
      active: true,
      baseDamage: 24,
      role: 'vanguard',
      sourceGate: 'D',
    },
    {
      id: 'arcanist',
      name: 'Hollow Arcanist',
      title: 'Void Weaver',
      rank: 'C',
      extracted: false,
      active: true,
      baseDamage: 30,
      role: 'caster',
      sourceGate: 'C',
    },
    {
      id: 'reaper',
      name: 'Bloodfang',
      title: 'Crimson Assassin',
      rank: 'B',
      extracted: false,
      active: true,
      baseDamage: 40,
      role: 'reaper',
      sourceGate: 'B',
    },
    {
      id: 'colossus',
      name: 'Drakhar',
      title: 'Rift Colossus',
      rank: 'A',
      extracted: false,
      active: true,
      baseDamage: 56,
      role: 'colossus',
      sourceGate: 'A',
    },
  ];
}

export function createDefaultSave(): SaveState {
  return {
    level: 1,
    xp: 0,
    gold: 200, // Start with enough gold to test forging / buying gear
    statPoints: 6,
    stats: {
      str: 10,
      agi: 10,
      vit: 10,
      int: 8,
      per: 8,
    },
    potions: 4,
    unlockedRankIndex: 0,
    selectedRank: 'E',
    clears: 0,
    gateClears: { E: 0, D: 0, C: 0, B: 0, A: 0, S: 0 },
    bestClearSeconds: null,
    penaltyDebuffTimer: 0,
    daily: {
      kills: 0,
      killsTarget: 12,
      skills: 0,
      skillsTarget: 4,
      gatesCleared: 0,
      gatesTarget: 1,
      rewardClaimed: false,
      day: 1,
    },
    shadows: createInitialShadows(),
    ownedGearIds: ['w_iron', 'a_coat', 'r_band'],
    equipped: {
      weapon: 'w_iron',
      armor: 'a_coat',
      ring: 'r_band',
    },
    gearLevels: {
      w_iron: 0,
      a_coat: 0,
      r_band: 0,
    },
    settings: {
      muted: false,
      cameraShake: true,
      showDamageNumbers: true,
    },
    totalKills: 0,
    penaltySurvived: 0,
  };
}

export function loadSave(): SaveState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem('ashen_gate_save_v1');
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const defaults = createDefaultSave();
    const validRanks: GateRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
    const validRank: GateRank = validRanks.includes(parsed.selectedRank as GateRank)
      ? (parsed.selectedRank as GateRank)
      : 'E';

    const mergedShadows = defaults.shadows.map((base) => {
      const found = parsed.shadows?.find((s) => s.id === base.id);
      return found
        ? {
            ...base,
            extracted: Boolean(found.extracted),
            active: found.active !== undefined ? Boolean(found.active) : true,
          }
        : base;
    });

    return {
      ...defaults,
      ...parsed,
      selectedRank: validRank,
      stats: { ...defaults.stats, ...(parsed.stats ?? {}) },
      daily: { ...defaults.daily, ...(parsed.daily ?? {}) },
      gateClears: { ...defaults.gateClears, ...(parsed.gateClears ?? {}) },
      equipped: { ...defaults.equipped, ...(parsed.equipped ?? {}) },
      gearLevels: { ...defaults.gearLevels, ...(parsed.gearLevels ?? {}) },
      ownedGearIds:
        Array.isArray(parsed.ownedGearIds) && parsed.ownedGearIds.length > 0
          ? Array.from(new Set([...defaults.ownedGearIds, ...parsed.ownedGearIds]))
          : defaults.ownedGearIds,
      settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
      shadows: mergedShadows,
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(save: SaveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSave(): SaveState {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem('ashen_gate_save_v1');
  } catch {
    // Ignore
  }
  return createDefaultSave();
}
