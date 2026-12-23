import React, { useState } from 'react';
import {
  ChevronRight,
  Coins,
  FlaskConical,
  Lock,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  GATE_DEFINITIONS,
  GateRank,
  GEAR_CATALOG,
  getGearUpgradeCost,
  getHunterRankLabel,
  HudSnapshot,
  ItemSlot,
  MenuScreen,
  RARITY_COLOR,
  SaveState,
  ShadowId,
  StatKey,
  xpForLevel,
} from '../game/types';

interface MainMenuProps {
  hud: HudSnapshot;
  onSelectScreen: (screen: MenuScreen) => void;
  onEnterGate: (rank?: GateRank) => void;
  onSelectGate: (rank: GateRank) => void;
  onAllocateStat: (stat: StatKey) => void;
  onResetStats: () => void;
  onBuyOrEquip: (itemId: string) => void;
  onUpgradeGear: (itemId: string) => void;
  onBuyPotion: () => void;
  onClaimDaily: () => void;
  onSkipDayPenalty: () => void;
  onToggleShadow: (id: ShadowId) => void;
  onUpdateSettings: (patch: Partial<SaveState['settings']>) => void;
  onWipeSave: () => void;
}

const STAT_ROWS: Array<{ key: StatKey; label: string; effect: string }> = [
  { key: 'str', label: 'STR', effect: 'Melee & skill damage' },
  { key: 'agi', label: 'AGI', effect: 'Speed, crit & cooldowns' },
  { key: 'vit', label: 'VIT', effect: 'Max HP & mitigation' },
  { key: 'int', label: 'INT', effect: 'Max MP, shadow DMG & ARISE %' },
  { key: 'per', label: 'PER', effect: 'Crit mult & ARISE %' },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  hud,
  onSelectScreen,
  onEnterGate,
  onSelectGate,
  onAllocateStat,
  onResetStats,
  onBuyOrEquip,
  onUpgradeGear,
  onBuyPotion,
  onClaimDaily,
  onSkipDayPenalty,
  onToggleShadow,
  onUpdateSettings,
  onWipeSave,
}) => {
  const [hunterSubTab, setHunterSubTab] = useState<'stats' | 'armory'>('stats');
  const [gearFilter, setGearFilter] = useState<ItemSlot>('weapon');

  const { save, derived, menuScreen } = hud;
  const hunterRank = getHunterRankLabel(save.level, save.clears);
  const xpNeeded = xpForLevel(save.level);
  const xpPct = Math.min(100, Math.round((save.xp / xpNeeded) * 100));

  const dailyReady =
    !save.daily.rewardClaimed &&
    save.daily.kills >= save.daily.killsTarget &&
    save.daily.skills >= save.daily.skillsTarget &&
    save.daily.gatesCleared >= save.daily.gatesTarget;

  const navItems: Array<{ id: MenuScreen; label: string; meta?: string }> = [
    { id: 'home', label: 'Overview' },
    { id: 'gates', label: 'Gates', meta: `${save.unlockedRankIndex + 1}/6` },
    {
      id: 'hunter',
      label: 'Hunter & Gear',
      meta: save.statPoints > 0 ? `+${save.statPoints} pts` : undefined,
    },
    { id: 'shadows', label: 'Shadow Army', meta: `${hud.extractedShadowCount}/5` },
    { id: 'daily', label: 'Daily Quest', meta: dailyReady ? 'Claim' : `Day ${save.daily.day}` },
    { id: 'settings', label: 'Settings' },
  ];

  const filteredGear = GEAR_CATALOG.filter((g) => g.slot === gearFilter);

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-6 sm:p-10"
      style={{
        background:
          menuScreen === 'home'
            ? 'linear-gradient(90deg, rgba(4,7,16,0.9) 0%, rgba(4,7,16,0.52) 48%, rgba(4,7,16,0.12) 100%)'
            : 'linear-gradient(90deg, rgba(4,7,16,0.94) 0%, rgba(4,7,16,0.72) 56%, rgba(4,7,16,0.15) 100%)',
      }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <button
            onClick={() => onSelectScreen('home')}
            className="font-display text-sm font-extrabold tracking-[0.26em] text-sky-300 transition-colors hover:text-sky-200 whitespace-nowrap"
          >
            ASHEN GATE
          </button>

          {menuScreen !== 'home' && (
            <nav className="hidden items-center gap-5 md:flex">
              {navItems.slice(1).map((item) => (
                <button
                  key={item.id}
                  onClick={() => onSelectScreen(item.id)}
                  className={`whitespace-nowrap text-xs font-semibold transition-colors ${
                    menuScreen === item.id
                      ? 'text-white underline decoration-sky-400 decoration-2 underline-offset-8'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-300">
          <span className="font-mono-num flex items-center gap-1.5 text-amber-300">
            <Coins className="h-3.5 w-3.5" />
            {save.gold}
          </span>
          <span className="hidden text-slate-500 sm:inline">·</span>
          <span className="hidden whitespace-nowrap sm:inline">
            Lv {save.level} · {hunterRank}-Rank
          </span>
          <button
            onClick={() => onUpdateSettings({ muted: !save.settings.muted })}
            aria-label={save.settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-8 w-8 items-center justify-center rounded border border-slate-700/80 bg-slate-950/75 text-slate-300 hover:border-sky-400/50 hover:text-white"
          >
            {save.settings.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-sky-300" />}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="my-auto flex min-h-0 flex-1 items-center py-6">
        {menuScreen === 'home' && (
          <div className="w-full max-w-md">
            <h1
              className="font-display text-5xl font-extrabold leading-[1.0] tracking-tight text-white sm:text-6xl"
              style={{ textWrap: 'balance' }}
            >
              Ashen Gate
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              3D dungeon action RPG. Clear six ranked gates, forge sovereign blades,
              survive the Penalty Zone, and command your Shadow Army.
            </p>

            {/* Primary CTA */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={() => onEnterGate(save.selectedRank)}
                className="flex items-center gap-2 whitespace-nowrap rounded-md bg-sky-400 px-6 py-3 font-display text-sm font-bold tracking-wide text-slate-950 transition-colors hover:bg-sky-300"
              >
                <Swords className="h-4 w-4" />
                Enter {save.selectedRank}-Rank Gate
              </button>
              <button
                onClick={onSkipDayPenalty}
                className="whitespace-nowrap rounded-md border border-rose-500/45 bg-rose-950/45 px-4 py-3 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-900/50"
              >
                Penalty Zone
              </button>
            </div>

            {/* Clean Vertical Menu Navigation */}
            <div className="mt-8 divide-y divide-slate-800/80 border-y border-slate-800/80">
              {navItems.slice(1).map((item) => (
                <button
                  key={item.id}
                  onClick={() => onSelectScreen(item.id)}
                  className="group flex w-full items-center justify-between py-3 text-left transition-colors hover:text-sky-200"
                >
                  <span className="font-display text-sm font-semibold tracking-wide text-slate-100 group-hover:text-sky-300">
                    {item.label}
                  </span>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    {item.meta && (
                      <span className={item.meta.startsWith('+') || item.meta === 'Claim' ? 'font-semibold text-amber-300' : 'font-mono-num'}>
                        {item.meta}
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-300" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {menuScreen === 'gates' && (
          <div className="w-full max-w-2xl rounded-lg border p-6" style={{ backgroundColor: 'rgba(8, 12, 24, 0.92)', borderColor: 'rgba(56,189,248,0.28)' }}>
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="font-display text-2xl font-bold text-white">Ranked Gates</h2>
              <span className="text-xs text-slate-400">4 chambers per gate · Boss &amp; ARISE extraction</span>
            </div>

            <div className="max-h-[58vh] space-y-2.5 overflow-y-auto pr-1">
              {GATE_DEFINITIONS.map((gate, idx) => {
                const unlocked = idx <= save.unlockedRankIndex;
                const selected = gate.rank === save.selectedRank;
                const clears = save.gateClears[gate.rank] ?? 0;
                return (
                  <div
                    key={gate.rank}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-md border p-4"
                    style={{
                      backgroundColor: selected ? 'rgba(15, 23, 42, 0.92)' : 'rgba(6, 10, 20, 0.72)',
                      borderColor: selected ? gate.accentColor : 'rgba(51, 65, 85, 0.55)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="font-display font-bold" style={{ color: unlocked ? gate.accentColor : '#64748b' }}>
                          {gate.rank}-Rank
                        </span>
                        <span>·</span>
                        <span>Rec. Lv {gate.recommendedLevel}</span>
                        <span>·</span>
                        <span>Boss: {gate.bossName}</span>
                        {clears > 0 && (
                          <>
                            <span>·</span>
                            <span className="font-mono-num text-emerald-300">{clears} Clear{clears === 1 ? '' : 's'}</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-0.5 font-display text-base font-bold text-white">{gate.name}</h3>
                      <p className="text-xs text-slate-400">{gate.subtitle}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {unlocked ? (
                        <>
                          {!selected && (
                            <button
                              onClick={() => onSelectGate(gate.rank)}
                              className="whitespace-nowrap rounded border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                            >
                              Preview
                            </button>
                          )}
                          <button
                            onClick={() => onEnterGate(gate.rank)}
                            className="flex items-center gap-1.5 whitespace-nowrap rounded px-4 py-2 text-xs font-bold text-slate-950 hover:opacity-90"
                            style={{ backgroundColor: gate.accentColor }}
                          >
                            <Swords className="h-3.5 w-3.5" />
                            Enter
                          </button>
                        </>
                      ) : (
                        <span className="flex items-center gap-1.5 text-xs text-slate-500">
                          <Lock className="h-3.5 w-3.5" /> Clear {GATE_DEFINITIONS[idx - 1]?.rank}-Rank
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {menuScreen === 'hunter' && (
          <div className="w-full max-w-xl rounded-lg border p-6" style={{ backgroundColor: 'rgba(8, 12, 24, 0.92)', borderColor: 'rgba(56,189,248,0.3)' }}>
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-white">Kael Vance</h2>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                  <span>Lv {save.level}</span>
                  <span>·</span>
                  <span>{hunterRank}-Rank Hunter</span>
                  <span>·</span>
                  <span className="font-mono-num text-sky-300">XP {save.xp}/{xpNeeded}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 rounded bg-slate-950 p-1">
                <button
                  onClick={() => setHunterSubTab('stats')}
                  className={`rounded px-3 py-1.5 text-xs font-semibold ${hunterSubTab === 'stats' ? 'bg-sky-500/20 text-sky-200' : 'text-slate-400 hover:text-white'}`}
                >
                  Stats{save.statPoints > 0 ? ` (+${save.statPoints})` : ''}
                </button>
                <button
                  onClick={() => setHunterSubTab('armory')}
                  className={`rounded px-3 py-1.5 text-xs font-semibold ${hunterSubTab === 'armory' ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:text-white'}`}
                >
                  Armory
                </button>
              </div>
            </div>

            {hunterSubTab === 'stats' ? (
              <div>
                <div className="mb-3 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                  <div className="h-full bg-sky-400" style={{ width: `${xpPct}%` }} />
                </div>

                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-slate-300">Attributes</span>
                  <span className="font-mono-num font-semibold text-amber-300">
                    Unspent Points: {save.statPoints}
                  </span>
                </div>

                <div className="divide-y divide-slate-800 border-y border-slate-800">
                  {STAT_ROWS.map((s) => (
                    <div key={s.key} className="flex items-center justify-between py-2.5">
                      <div>
                        <span className="font-display text-sm font-bold text-white">{s.label}</span>
                        <span className="ml-2 text-xs text-slate-400">{s.effect}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-num w-8 text-right text-sm font-bold text-sky-200">
                          {save.stats[s.key]}
                        </span>
                        <button
                          onClick={() => onAllocateStat(s.key)}
                          disabled={save.statPoints <= 0}
                          aria-label={`Increase ${s.label}`}
                          className="flex h-7 w-7 items-center justify-center rounded border border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
                  <div className="rounded bg-slate-950/70 p-2.5">
                    <div className="text-slate-400">ATK</div>
                    <div className="font-mono-num mt-0.5 text-base font-bold text-white">{derived.attack}</div>
                  </div>
                  <div className="rounded bg-slate-950/70 p-2.5">
                    <div className="text-slate-400">Max HP / MP</div>
                    <div className="font-mono-num mt-0.5 text-base font-bold text-sky-300">{derived.maxHp}/{derived.maxMp}</div>
                  </div>
                  <div className="rounded bg-slate-950/70 p-2.5">
                    <div className="text-slate-400">Crit / ARISE</div>
                    <div className="font-mono-num mt-0.5 text-base font-bold text-amber-300">
                      {Math.round(derived.critChance * 100)}% / {Math.round(derived.extractChance * 100)}%
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <button
                    onClick={onResetStats}
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-sky-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset Points
                  </button>
                  <button
                    onClick={() => onEnterGate(save.selectedRank)}
                    className="rounded bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300"
                  >
                    Enter {save.selectedRank}-Rank Gate
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 rounded bg-slate-950 p-1">
                    {(['weapon', 'armor', 'ring'] as ItemSlot[]).map((slot) => (
                      <button
                        key={slot}
                        onClick={() => setGearFilter(slot)}
                        className={`rounded px-3 py-1 text-xs font-semibold capitalize ${
                          gearFilter === slot ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {slot}s
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={onBuyPotion}
                    disabled={save.gold < 45}
                    className="flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/50 disabled:opacity-40"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    Buy Elixir (45g) · ×{save.potions}
                  </button>
                </div>

                <div className="max-h-[46vh] space-y-2 overflow-y-auto pr-1">
                  {filteredGear.map((item) => {
                    const owned = save.ownedGearIds.includes(item.id);
                    const equipped = save.equipped[item.slot] === item.id;
                    const lv = save.gearLevels[item.id] ?? 0;
                    const upgradeCost = getGearUpgradeCost(item, lv);
                    const rColor = RARITY_COLOR[item.rarity];
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3.5"
                        style={{
                          backgroundColor: equipped ? 'rgba(15, 23, 42, 0.92)' : 'rgba(6, 10, 20, 0.72)',
                          borderColor: equipped ? rColor : 'rgba(51, 65, 85, 0.5)',
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-display font-bold text-white">
                              {item.name}
                              {lv > 0 ? ` +${lv}` : ''}
                            </span>
                            <span className="capitalize text-[11px]" style={{ color: rColor }}>
                              {item.rarity}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">{item.desc}</p>
                          <div className="font-mono-num mt-1 text-[11px] text-slate-300">
                            {item.bonusAtk > 0 ? `+${Math.round(item.bonusAtk * (1 + lv * 0.18))} ATK  ` : ''}
                            {item.bonusHp > 0 ? `+${Math.round(item.bonusHp * (1 + lv * 0.18))} HP  ` : ''}
                            {item.bonusMp > 0 ? `+${Math.round(item.bonusMp * (1 + lv * 0.18))} MP  ` : ''}
                            {item.bonusCrit > 0 ? `+${Math.round(item.bonusCrit * 100)}% Crit  ` : ''}
                            {item.bonusDef > 0 ? `+${Math.round(item.bonusDef * 100)}% Def` : ''}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {owned && lv < 5 && (
                            <button
                              onClick={() => onUpgradeGear(item.id)}
                              disabled={save.gold < upgradeCost}
                              className="whitespace-nowrap rounded border border-amber-500/45 bg-amber-950/35 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-900/45 disabled:opacity-35"
                            >
                              Upgrade ({upgradeCost}g)
                            </button>
                          )}
                          <button
                            onClick={() => onBuyOrEquip(item.id)}
                            disabled={!owned && save.gold < item.cost}
                            className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-semibold ${
                              equipped
                                ? 'bg-slate-800 text-sky-300'
                                : owned
                                  ? 'bg-sky-500/25 text-sky-100 hover:bg-sky-500/40'
                                  : 'bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-35'
                            }`}
                          >
                            {equipped ? 'Equipped' : owned ? 'Equip' : `Buy (${item.cost}g)`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {menuScreen === 'shadows' && (
          <div className="w-full max-w-2xl rounded-lg border p-6" style={{ backgroundColor: 'rgba(8, 12, 24, 0.92)', borderColor: 'rgba(129,140,248,0.35)' }}>
            <div className="mb-4 flex items-baseline justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Shadow Army</h2>
                <p className="text-xs text-slate-400">
                  Deployed shadows flank you in every gate and stand beside you at the Shrine.
                </p>
              </div>
              <span className="font-mono-num text-xs text-indigo-300">
                INT Power: {derived.shadowDamageMult.toFixed(2)}×
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {save.shadows.map((sh) => {
                const Icon = sh.role === 'knight' || sh.role === 'colossus' ? Skull : sh.role === 'vanguard' ? Shield : Sparkles;
                return (
                  <div
                    key={sh.id}
                    className="flex flex-col justify-between rounded-md border p-4"
                    style={{
                      backgroundColor: sh.extracted ? 'rgba(17, 24, 52, 0.86)' : 'rgba(9, 13, 24, 0.65)',
                      borderColor: sh.extracted && sh.active ? 'rgba(129,140,248,0.62)' : 'rgba(51,65,85,0.55)',
                    }}
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                        <span>{sh.rank}-Rank Shade</span>
                        <Icon className={`h-4 w-4 ${sh.extracted ? 'text-indigo-300' : 'text-slate-600'}`} />
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        {sh.extracted ? sh.name : 'Unextracted'}
                      </h3>
                      <p className="text-xs text-slate-400">{sh.title}</p>
                      <div className="mt-2.5 text-xs text-slate-300">
                        {sh.extracted ? (
                          <span className="font-mono-num">
                            {Math.round(sh.baseDamage * derived.shadowDamageMult)} DMG / hit
                          </span>
                        ) : (
                          <span>Extract from {sh.sourceGate}-Rank Gate boss</span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4">
                      {sh.extracted ? (
                        <button
                          onClick={() => onToggleShadow(sh.id)}
                          className={`w-full rounded py-1.5 text-xs font-semibold ${
                            sh.active
                              ? 'bg-indigo-500/25 text-indigo-100 ring-1 ring-inset ring-indigo-400/50 hover:bg-indigo-500/35'
                              : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {sh.active ? 'Deployed' : 'Standby'}
                        </button>
                      ) : (
                        <div className="flex items-center justify-center gap-1.5 rounded bg-slate-900 py-1.5 text-xs text-slate-500">
                          <Lock className="h-3 w-3" /> Locked
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {menuScreen === 'daily' && (
          <div className="w-full max-w-lg rounded-lg border p-6" style={{ backgroundColor: 'rgba(8, 12, 24, 0.92)', borderColor: 'rgba(56,189,248,0.3)' }}>
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="font-display text-2xl font-bold text-white">Day {save.daily.day} Quest</h2>
              <span className="font-mono-num text-xs text-slate-400">Survived: {save.penaltySurvived}</span>
            </div>

            <div className="space-y-3 border-y border-slate-800 py-4">
              {[
                { label: 'Defeat gate monsters', cur: save.daily.kills, tgt: save.daily.killsTarget },
                { label: 'Cast combat skills (E / R / F)', cur: save.daily.skills, tgt: save.daily.skillsTarget },
                { label: 'Clear any ranked Gate', cur: save.daily.gatesCleared, tgt: save.daily.gatesTarget },
              ].map((q) => {
                const pct = Math.min(100, Math.round((q.cur / q.tgt) * 100));
                const done = q.cur >= q.tgt;
                return (
                  <div key={q.label}>
                    <div className="flex justify-between text-xs">
                      <span className={done ? 'font-semibold text-sky-300' : 'text-slate-200'}>{q.label}</span>
                      <span className="font-mono-num text-slate-400">{Math.min(q.cur, q.tgt)} / {q.tgt}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                      <div className={`h-full ${done ? 'bg-emerald-400' : 'bg-sky-400'}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="mt-4 text-xs text-slate-300">
              Rewards: <strong className="text-amber-300">+5 Stat Points</strong> · <strong className="text-amber-200">+180 Gold</strong> · <strong className="text-emerald-300">+2 Elixirs</strong>
            </p>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                onClick={onSkipDayPenalty}
                className="flex-1 whitespace-nowrap rounded border border-rose-500/45 bg-rose-950/45 px-4 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/50"
              >
                Skip Day (Penalty Zone)
              </button>
              <button
                onClick={onClaimDaily}
                disabled={!dailyReady}
                className="flex-1 whitespace-nowrap rounded bg-sky-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-300 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
              >
                {save.daily.rewardClaimed ? 'Claimed' : 'Claim Reward'}
              </button>
            </div>
          </div>
        )}

        {menuScreen === 'settings' && (
          <div className="w-full max-w-lg rounded-lg border p-6" style={{ backgroundColor: 'rgba(8, 12, 24, 0.92)', borderColor: 'rgba(148,163,184,0.28)' }}>
            <div className="mb-4 flex items-center gap-2">
              <Settings className="h-5 w-5 text-sky-300" />
              <h2 className="font-display text-2xl font-bold text-white">Settings</h2>
            </div>

            <div className="divide-y divide-slate-800 border-y border-slate-800">
              {[
                {
                  label: 'Audio Effects',
                  desc: 'Procedural combat hits, boss horns, and ARISE synth',
                  active: !save.settings.muted,
                  toggle: () => onUpdateSettings({ muted: !save.settings.muted }),
                },
                {
                  label: 'Camera Shake',
                  desc: 'Screen punch on crits, skills, and boss slams',
                  active: save.settings.cameraShake,
                  toggle: () => onUpdateSettings({ cameraShake: !save.settings.cameraShake }),
                },
                {
                  label: 'Floating Damage Numbers',
                  desc: 'Display world-projected hit numbers during combat',
                  active: save.settings.showDamageNumbers,
                  toggle: () => onUpdateSettings({ showDamageNumbers: !save.settings.showDamageNumbers }),
                },
              ].map((opt) => (
                <div key={opt.label} className="flex items-center justify-between py-3.5">
                  <div>
                    <div className="text-sm font-semibold text-white">{opt.label}</div>
                    <div className="text-xs text-slate-400">{opt.desc}</div>
                  </div>
                  <button
                    onClick={opt.toggle}
                    className={`rounded px-3.5 py-1.5 text-xs font-semibold ${
                      opt.active
                        ? 'bg-sky-500/25 text-sky-200 ring-1 ring-inset ring-sky-400/50'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {opt.active ? 'On' : 'Off'}
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded bg-slate-950/70 p-3.5 text-xs text-slate-300">
              <div className="mb-1.5 font-semibold text-white">Controls</div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                <span><strong className="font-mono-num text-sky-300">WASD</strong> Move</span>
                <span><strong className="font-mono-num text-sky-300">J / Click</strong> 4-Hit Combo</span>
                <span><strong className="font-mono-num text-sky-300">Space</strong> Shadow Step</span>
                <span><strong className="font-mono-num text-sky-300">E / R-Click</strong> Phantom Fang</span>
                <span><strong className="font-mono-num text-sky-300">R</strong> Mutilation Nova</span>
                <span><strong className="font-mono-num text-sky-300">F</strong> Ruler&apos;s Authority</span>
                <span><strong className="font-mono-num text-sky-300">Q</strong> Arise / Surge</span>
                <span><strong className="font-mono-num text-sky-300">H / Tab</strong> Elixir / System</span>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                onClick={onWipeSave}
                className="rounded border border-rose-500/40 bg-rose-950/35 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-900/45"
              >
                Reset Hunter Save
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Clean Bottom Key Hint Line */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span><strong className="font-mono-num text-slate-200">WASD</strong> Move</span>
          <span><strong className="font-mono-num text-slate-200">J</strong> Combo</span>
          <span><strong className="font-mono-num text-slate-200">E / R / F</strong> Skills</span>
          <span><strong className="font-mono-num text-slate-200">Q</strong> Arise / Surge</span>
          <span><strong className="font-mono-num text-slate-200">Tab</strong> System</span>
        </div>
        <div className="font-mono-num text-slate-400">
          {save.totalKills} Slain · {save.clears} Gates Cleared
        </div>
      </div>
    </div>
  );
};
