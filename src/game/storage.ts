import { GateRank, SaveState, ShadowSoldierData } from './types';

const STORAGE_KEY = 'ashen_gate_save_v1';

export function createInitialShadows(): ShadowSoldierData[] {
  return [
    {
      id: 'vaelgor',
      name: 'Vaelgor',
      title: 'Ashen Knight',
      rank: 'E',
      extracted: false,
      active: true,
      baseDamage: 18,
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
      baseDamage: 15,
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
      baseDamage: 22,
      role: 'caster',
      sourceGate: 'C',
    },
  ];
}

export function createDefaultSave(): SaveState {
  return {
    level: 1,
    xp: 0,
    statPoints: 5, // Give 5 starting points so player can immediately experience allocation!
    stats: {
      str: 10,
      agi: 10,
      vit: 10,
      int: 8,
      per: 8,
    },
    potions: 3,
    unlockedRankIndex: 0,
    selectedRank: 'E',
    clears: 0,
    bestClearSeconds: null,
    penaltyDebuffTimer: 0,
    daily: {
      kills: 0,
      killsTarget: 10,
      skills: 0,
      skillsTarget: 3,
      gatesCleared: 0,
      gatesTarget: 1,
      rewardClaimed: false,
      day: 1,
    },
    shadows: createInitialShadows(),
    totalKills: 0,
    penaltySurvived: 0,
  };
}

export function loadSave(): SaveState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const defaults = createDefaultSave();
    const validRank: GateRank =
      parsed.selectedRank === 'E' ||
      parsed.selectedRank === 'D' ||
      parsed.selectedRank === 'C' ||
      parsed.selectedRank === 'B'
        ? parsed.selectedRank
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
      stats: {
        ...defaults.stats,
        ...(parsed.stats ?? {}),
      },
      daily: {
        ...defaults.daily,
        ...(parsed.daily ?? {}),
      },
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
  } catch {
    // Ignore
  }
  return createDefaultSave();
}
