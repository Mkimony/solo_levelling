import React, { useState } from 'react';
import { Coins, FlaskConical, Lock, Plus, RotateCcw, Shield, Skull, Sparkles, Swords, X } from 'lucide-react';
import {
  GATE_DEFINITIONS,
  GateRank,
  GEAR_CATALOG,
  getGearUpgradeCost,
  HudSnapshot,
  ItemSlot,
  RARITY_COLOR,
  ShadowId,
  StatKey,
  xpForLevel,
} from '../game/types';

type SystemTab = 'status' | 'armory' | 'daily' | 'shadows' | 'gates';

interface SystemWindowProps {
  hud: HudSnapshot;
  onClose: () => void;
  onReturnToMenu: () => void;
  onAllocateStat: (stat: StatKey) => void;
  onResetStats: () => void;
  onBuyOrEquip: (itemId: string) => void;
  onUpgradeGear: (itemId: string) => void;
  onBuyPotion: () => void;
  onClaimDaily: () => void;
  onSkipDayPenalty: () => void;
  onToggleShadow: (id: ShadowId) => void;
  onEnterGate: (rank: GateRank) => void;
}

const STAT_META: Array<{ key: StatKey; label: string; effect: string }> = [
  { key: 'str', label: 'STR', effect: 'Melee & skill damage' },
  { key: 'agi', label: 'AGI', effect: 'Speed, crit & cooldowns' },
  { key: 'vit', label: 'VIT', effect: 'Max HP & defense' },
  { key: 'int', label: 'INT', effect: 'Max MP, shadow DMG & ARISE %' },
  { key: 'per', label: 'PER', effect: 'Crit multiplier & ARISE %' },
];

export const SystemWindow: React.FC<SystemWindowProps> = ({
  hud,
  onClose,
  onReturnToMenu,
  onAllocateStat,
  onResetStats,
  onBuyOrEquip,
  onUpgradeGear,
  onBuyPotion,
  onClaimDaily,
  onSkipDayPenalty,
  onToggleShadow,
  onEnterGate,
}) => {
  const [tab, setTab] = useState<SystemTab>('status');
  const [gearFilter, setGearFilter] = useState<ItemSlot>('weapon');
  const { save, derived } = hud;
  const xpNeeded = xpForLevel(save.level);
  const xpPct = Math.min(100, Math.round((save.xp / xpNeeded) * 100));

  const dailyReady =
    !save.daily.rewardClaimed &&
    save.daily.kills >= save.daily.killsTarget &&
    save.daily.skills >= save.daily.skillsTarget &&
    save.daily.gatesCleared >= save.daily.gatesTarget;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(3, 6, 14, 0.72)' }}
      onClick={onClose}
    >
      <div
        className="anim-system w-full max-w-[820px] overflow-hidden rounded-lg border text-slate-100 shadow-2xl"
        style={{
          backgroundColor: 'rgba(9, 14, 28, 0.96)',
          borderColor: 'rgba(56, 189, 248, 0.36)',
          boxShadow: '0 0 0 1px rgba(56,189,248,0.12), 0 24px 64px rgba(0,0,0,0.72)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'rgba(56, 189, 248, 0.2)' }}
        >
          <div className="flex items-center gap-4">
            <h2 className="font-display text-lg font-bold tracking-wide text-sky-300">
              System Window
            </h2>
            <span className="font-mono-num flex items-center gap-1 text-xs text-amber-300">
              <Coins className="h-3.5 w-3.5" /> {save.gold}g
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onReturnToMenu}
              className="whitespace-nowrap rounded border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Main Menu
            </button>
            <button
              onClick={onClose}
              aria-label="Close System Window"
              className="flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 border-b px-6 py-2"
          style={{ borderColor: 'rgba(148, 163, 184, 0.14)', backgroundColor: 'rgba(6, 10, 20, 0.65)' }}
        >
          {(
            [
              { id: 'status', label: save.statPoints > 0 ? `Status (+${save.statPoints})` : 'Status' },
              { id: 'armory', label: 'Armory' },
              { id: 'daily', label: dailyReady ? 'Daily Quest (!)' : 'Daily Quest' },
              { id: 'shadows', label: `Shadows (${hud.extractedShadowCount}/5)` },
              { id: 'gates', label: 'Gates' },
            ] as Array<{ id: SystemTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`whitespace-nowrap rounded px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-sky-500/20 text-sky-200 ring-1 ring-inset ring-sky-400/45'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="max-h-[68vh] overflow-y-auto p-6">
          {tab === 'status' && (
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <div className="mb-3 flex items-baseline justify-between">
                  <span className="font-display text-xl font-bold text-white">Kael Vance · Lv {save.level}</span>
                  <span className="font-mono-num text-xs text-sky-300">XP {save.xp}/{xpNeeded}</span>
                </div>
                <div className="mb-4 h-2 w-full overflow-hidden rounded bg-slate-800">
                  <div className="h-full bg-sky-400" style={{ width: `${xpPct}%` }} />
                </div>

                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">Core Attributes</span>
                  <span className="font-mono-num font-semibold text-amber-300">Points: {save.statPoints}</span>
                </div>
                <div className="divide-y divide-slate-800/90 border-y border-slate-800/90">
                  {STAT_META.map((s) => (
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
                          className="flex h-7 w-7 items-center justify-center rounded border border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30 disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  onClick={onResetStats}
                  className="mt-3 flex items-center gap-1.5 text-xs text-slate-400 hover:text-sky-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Points
                </button>
              </div>

              <div className="rounded-md border border-slate-800 bg-slate-950/60 p-4">
                <h3 className="mb-3 font-display text-sm font-bold text-slate-200">Combat Readout</h3>
                <dl className="space-y-2.5 text-xs">
                  <div className="flex justify-between"><dt className="text-slate-400">HP / MP</dt><dd className="font-mono-num text-white">{hud.hp}/{derived.maxHp} · {hud.mp}/{derived.maxMp}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-400">Attack Power</dt><dd className="font-mono-num text-white">{derived.attack}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-400">Crit Chance / Mult</dt><dd className="font-mono-num text-amber-300">{Math.round(derived.critChance * 100)}% · {derived.critMult.toFixed(2)}×</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-400">Defense</dt><dd className="font-mono-num text-white">{Math.round(derived.defense * 100)}%</dd></div>
                  <div className="flex justify-between border-t border-slate-800 pt-2.5"><dt className="text-slate-400">Shadow DMG Mult</dt><dd className="font-mono-num text-indigo-300">{derived.shadowDamageMult.toFixed(2)}×</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-400">ARISE Chance</dt><dd className="font-mono-num text-sky-300">{Math.round(derived.extractChance * 100)}%</dd></div>
                </dl>
              </div>
            </div>
          )}

          {tab === 'armory' && (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded bg-slate-950 p-1">
                  {(['weapon', 'armor', 'ring'] as ItemSlot[]).map((slot) => (
                    <button
                      key={slot}
                      onClick={() => setGearFilter(slot)}
                      className={`rounded px-3 py-1.5 text-xs font-semibold capitalize ${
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
                  <FlaskConical className="h-3.5 w-3.5" /> Buy Elixir (45g) · ×{save.potions}
                </button>
              </div>
              <div className="space-y-2">
                {GEAR_CATALOG.filter((g) => g.slot === gearFilter).map((item) => {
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
                        backgroundColor: equipped ? 'rgba(15, 23, 42, 0.92)' : 'rgba(6, 10, 20, 0.7)',
                        borderColor: equipped ? rColor : 'rgba(51, 65, 85, 0.5)',
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-display font-bold text-white">{item.name}{lv > 0 ? ` +${lv}` : ''}</span>
                          <span className="capitalize" style={{ color: rColor }}>{item.rarity}</span>
                        </div>
                        <p className="text-[11px] text-slate-400">{item.desc}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {owned && lv < 5 && (
                          <button
                            onClick={() => onUpgradeGear(item.id)}
                            disabled={save.gold < upgradeCost}
                            className="rounded border border-amber-500/45 bg-amber-950/35 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 disabled:opacity-35"
                          >
                            +{lv + 1} ({upgradeCost}g)
                          </button>
                        )}
                        <button
                          onClick={() => onBuyOrEquip(item.id)}
                          disabled={!owned && save.gold < item.cost}
                          className={`rounded px-3 py-1.5 text-xs font-semibold ${
                            equipped ? 'bg-slate-800 text-sky-300' : owned ? 'bg-sky-500/25 text-sky-100' : 'bg-amber-400 text-slate-950 disabled:opacity-35'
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

          {tab === 'daily' && (
            <div className="space-y-4">
              <div className="space-y-3 border-y border-slate-800 py-4">
                {[
                  { label: 'Defeat dungeon monsters', cur: save.daily.kills, tgt: save.daily.killsTarget },
                  { label: 'Use skills (E / R / F)', cur: save.daily.skills, tgt: save.daily.skillsTarget },
                  { label: 'Clear any ranked Gate', cur: save.daily.gatesCleared, tgt: save.daily.gatesTarget },
                ].map((q) => {
                  const pct = Math.min(100, Math.round((q.cur / q.tgt) * 100));
                  return (
                    <div key={q.label}>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-200">{q.label}</span>
                        <span className="font-mono-num text-slate-400">{Math.min(q.cur, q.tgt)} / {q.tgt}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                        <div className={`h-full ${q.cur >= q.tgt ? 'bg-emerald-400' : 'bg-sky-400'}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-300">+5 Stat Points · +180 Gold · +2 Elixirs</span>
                <div className="flex gap-2">
                  <button
                    onClick={onSkipDayPenalty}
                    className="rounded border border-rose-500/45 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                  >
                    Skip Day (Penalty Zone)
                  </button>
                  <button
                    onClick={onClaimDaily}
                    disabled={!dailyReady}
                    className="rounded bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    {save.daily.rewardClaimed ? 'Claimed' : 'Claim Reward'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'shadows' && (
            <div className="grid gap-3 md:grid-cols-3">
              {save.shadows.map((sh) => {
                const Icon = sh.role === 'knight' || sh.role === 'colossus' ? Skull : sh.role === 'vanguard' ? Shield : Sparkles;
                return (
                  <div
                    key={sh.id}
                    className="flex flex-col justify-between rounded-md border p-4"
                    style={{
                      backgroundColor: sh.extracted ? 'rgba(17, 24, 48, 0.85)' : 'rgba(12, 16, 28, 0.6)',
                      borderColor: sh.extracted && sh.active ? 'rgba(129, 140, 248, 0.55)' : 'rgba(51, 65, 85, 0.5)',
                    }}
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                        <span>{sh.rank}-Rank Shade</span>
                        <Icon className={`h-4 w-4 ${sh.extracted ? 'text-indigo-300' : 'text-slate-600'}`} />
                      </div>
                      <h4 className="font-display text-base font-bold text-white">{sh.extracted ? sh.name : 'Unextracted'}</h4>
                      <p className="text-xs text-slate-400">{sh.title}</p>
                    </div>
                    <div className="mt-4">
                      {sh.extracted ? (
                        <button
                          onClick={() => onToggleShadow(sh.id)}
                          className={`w-full rounded py-1.5 text-xs font-semibold ${
                            sh.active ? 'bg-indigo-500/25 text-indigo-200 ring-1 ring-inset ring-indigo-400/50' : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {sh.active ? 'Deployed' : 'Standby'}
                        </button>
                      ) : (
                        <div className="flex items-center justify-center gap-1 rounded bg-slate-900 py-1.5 text-xs text-slate-500">
                          <Lock className="h-3 w-3" /> {sh.sourceGate}-Rank Gate
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'gates' && (
            <div className="space-y-2.5">
              {GATE_DEFINITIONS.map((gate, idx) => {
                const unlocked = idx <= save.unlockedRankIndex;
                return (
                  <div
                    key={gate.rank}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3.5"
                    style={{ backgroundColor: 'rgba(9, 13, 24, 0.72)', borderColor: unlocked ? gate.accentColor : 'rgba(51, 65, 85, 0.5)' }}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="font-display font-bold" style={{ color: unlocked ? gate.accentColor : '#64748b' }}>{gate.rank}-Rank</span>
                        <span>·</span>
                        <span>Rec. Lv {gate.recommendedLevel}</span>
                        <span>·</span>
                        <span>Boss: {gate.bossName}</span>
                      </div>
                      <h4 className="font-display text-sm font-bold text-white">{gate.name}</h4>
                    </div>
                    {unlocked ? (
                      <button
                        onClick={() => onEnterGate(gate.rank)}
                        className="flex items-center gap-1.5 rounded px-4 py-1.5 text-xs font-bold text-slate-950"
                        style={{ backgroundColor: gate.accentColor }}
                      >
                        <Swords className="h-3.5 w-3.5" /> Enter Gate
                      </button>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-slate-500">
                        <Lock className="h-3 w-3" /> Locked
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
