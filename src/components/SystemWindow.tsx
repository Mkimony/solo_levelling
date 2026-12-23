import React, { useState } from 'react';
import { Flame, Lock, Plus, RotateCcw, Shield, Skull, Swords, X } from 'lucide-react';
import {
  GATE_DEFINITIONS,
  GateRank,
  HudSnapshot,
  ShadowId,
  StatKey,
  xpForLevel,
} from '../game/types';

type SystemTab = 'status' | 'daily' | 'shadows' | 'gates';

interface SystemWindowProps {
  hud: HudSnapshot;
  initialTab?: SystemTab;
  onClose: () => void;
  onAllocateStat: (stat: StatKey) => void;
  onResetStats: () => void;
  onClaimDaily: () => void;
  onSkipDayPenalty: () => void;
  onToggleShadow: (id: ShadowId) => void;
  onSelectGate: (rank: GateRank) => void;
  onEnterGate: (rank: GateRank) => void;
  onWipeSave: () => void;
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
  initialTab = 'status',
  onClose,
  onAllocateStat,
  onResetStats,
  onClaimDaily,
  onSkipDayPenalty,
  onToggleShadow,
  onSelectGate,
  onEnterGate,
  onWipeSave,
}) => {
  const [tab, setTab] = useState<SystemTab>(initialTab);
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
        className="anim-system w-full max-w-[760px] overflow-hidden rounded-lg border text-slate-100 shadow-2xl"
        style={{
          backgroundColor: 'rgba(9, 14, 28, 0.96)',
          borderColor: 'rgba(56, 189, 248, 0.36)',
          boxShadow: '0 0 0 1px rgba(56,189,248,0.12), 0 24px 64px rgba(0,0,0,0.72)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'rgba(56, 189, 248, 0.2)' }}
        >
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold tracking-wide text-sky-300">
              System Window
            </h2>
            <span className="text-xs text-slate-400">
              Lv {save.level}
              <span className="mx-1.5 text-slate-600">·</span>
              {hud.gateRank}-Rank Hunter
              <span className="mx-1.5 text-slate-600">·</span>
              {save.clears} Clear{save.clears === 1 ? '' : 's'}
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close System Window"
            className="flex h-8 w-8 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div
          className="flex items-center gap-1 border-b px-6 py-2"
          style={{ borderColor: 'rgba(148, 163, 184, 0.14)', backgroundColor: 'rgba(6, 10, 20, 0.65)' }}
        >
          {(
            [
              { id: 'status', label: save.statPoints > 0 ? `Status (+${save.statPoints})` : 'Status' },
              { id: 'daily', label: dailyReady ? 'Daily Quest (!)' : 'Daily Quest' },
              { id: 'shadows', label: `Shadow Army (${hud.extractedShadowCount}/3)` },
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

        {/* Tab Content */}
        <div className="max-h-[70vh] overflow-y-auto p-6">
          {tab === 'status' && (
            <div className="grid gap-6 md:grid-cols-2">
              {/* Left: Vital Summary & Allocation */}
              <div>
                <div className="mb-4">
                  <div className="flex items-baseline justify-between">
                    <span className="font-display text-xl font-bold text-white">Kael Vance</span>
                    <span className="font-mono-num text-xs text-sky-300">
                      XP {save.xp} / {xpNeeded}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded bg-slate-800">
                    <div
                      className="h-full bg-sky-400 transition-transform"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                  {save.penaltyDebuffTimer > 0 && (
                    <p className="mt-2 text-xs font-medium text-rose-400">
                      Penalty Warning: -10% Max HP &amp; ATK ({save.penaltyDebuffTimer} gate{save.penaltyDebuffTimer === 1 ? '' : 's'} remaining)
                    </p>
                  )}
                </div>

                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">Core Attributes</span>
                  <span className="font-mono-num text-xs font-semibold text-amber-300">
                    Available Points: {save.statPoints}
                  </span>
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
                          aria-label={`Increase ${s.label}`}
                          className="flex h-7 w-7 items-center justify-center rounded border border-sky-400/40 bg-sky-500/15 text-sky-200 transition-colors hover:bg-sky-500/30 disabled:cursor-not-allowed disabled:border-slate-700 disabled:bg-slate-900 disabled:text-slate-600"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <button
                    onClick={onResetStats}
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-sky-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Points
                  </button>
                  <button
                    onClick={onWipeSave}
                    className="text-xs font-medium text-slate-500 transition-colors hover:text-rose-400"
                  >
                    New Hunter
                  </button>
                </div>
              </div>

              {/* Right: Derived Combat Metrics */}
              <div className="flex flex-col justify-between rounded-md border border-slate-800 bg-slate-950/60 p-4">
                <div>
                  <h3 className="mb-3 font-display text-sm font-bold text-slate-200">
                    Combat Readout
                  </h3>
                  <dl className="space-y-2.5 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-slate-400">HP / MP</dt>
                      <dd className="font-mono-num text-white">
                        {hud.hp}/{derived.maxHp} · {hud.mp}/{derived.maxMp}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Attack Power</dt>
                      <dd className="font-mono-num text-white">{derived.attack}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Crit Chance / Mult</dt>
                      <dd className="font-mono-num text-amber-300">
                        {Math.round(derived.critChance * 100)}% · {derived.critMult.toFixed(2)}×
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Defense Mitigation</dt>
                      <dd className="font-mono-num text-white">{Math.round(derived.defense * 100)}%</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Skill Cooldown Rate</dt>
                      <dd className="font-mono-num text-white">{Math.round(derived.cooldownMult * 100)}%</dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-800 pt-2.5">
                      <dt className="text-slate-400">Shadow Army DMG</dt>
                      <dd className="font-mono-num text-indigo-300">{derived.shadowDamageMult.toFixed(2)}×</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">ARISE Success Rate</dt>
                      <dd className="font-mono-num text-sky-300">{Math.round(derived.extractChance * 100)}%</dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-800 pt-2.5">
                      <dt className="text-slate-400">Elixirs Carried</dt>
                      <dd className="font-mono-num text-emerald-300">{save.potions}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-400">Best Gate Clear</dt>
                      <dd className="font-mono-num text-white">
                        {save.bestClearSeconds !== null ? `${save.bestClearSeconds}s` : '—'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <p className="mt-4 text-xs leading-relaxed text-slate-400">
                  Tip: Investing in INT &amp; PER raises your Shadow Extraction chance and boosts autonomous soldier damage.
                </p>
              </div>
            </div>
          )}

          {tab === 'daily' && (
            <div className="space-y-5">
              <div className="flex items-baseline justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Day {save.daily.day} Training Directive
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Complete all objectives for bonus stat points and elixirs. Skipping triggers the Penalty Zone.
                  </p>
                </div>
                <span className="font-mono-num text-xs text-slate-400">
                  Survived: {save.penaltySurvived}
                </span>
              </div>

              <div className="space-y-3 border-y border-slate-800 py-4">
                {[
                  {
                    label: 'Defeat dungeon monsters',
                    cur: save.daily.kills,
                    tgt: save.daily.killsTarget,
                  },
                  {
                    label: 'Unleash Phantom Fang [E]',
                    cur: save.daily.skills,
                    tgt: save.daily.skillsTarget,
                  },
                  {
                    label: 'Clear any ranked Gate',
                    cur: save.daily.gatesCleared,
                    tgt: save.daily.gatesTarget,
                  },
                ].map((q) => {
                  const pct = Math.min(100, Math.round((q.cur / q.tgt) * 100));
                  const done = q.cur >= q.tgt;
                  return (
                    <div key={q.label}>
                      <div className="flex justify-between text-xs">
                        <span className={done ? 'font-semibold text-sky-300' : 'text-slate-200'}>
                          {q.label}
                        </span>
                        <span className="font-mono-num text-slate-400">
                          {Math.min(q.cur, q.tgt)} / {q.tgt}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                        <div
                          className={`h-full ${done ? 'bg-emerald-400' : 'bg-sky-400'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-300">
                  Reward: <span className="font-semibold text-amber-300">+4 Stat Points</span> ·{' '}
                  <span className="font-semibold text-emerald-300">+2 Elixirs</span> · Full Recovery
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={onSkipDayPenalty}
                    className="whitespace-nowrap rounded border border-rose-500/45 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25"
                  >
                    Skip Day (Penalty Zone)
                  </button>
                  <button
                    onClick={onClaimDaily}
                    disabled={!dailyReady}
                    className="whitespace-nowrap rounded bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    {save.daily.rewardClaimed ? 'Claimed' : 'Claim Reward'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'shadows' && (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between">
                <p className="text-xs text-slate-400">
                  Active shadows spawn beside you inside Gates and surge forward when you press <strong className="text-sky-300">[Q]</strong>.
                </p>
                <span className="font-mono-num text-xs text-indigo-300">
                  Damage Mult: {derived.shadowDamageMult.toFixed(2)}×
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                {save.shadows.map((sh) => {
                  const Icon = sh.role === 'knight' ? Skull : sh.role === 'vanguard' ? Shield : Flame;
                  return (
                    <div
                      key={sh.id}
                      className="flex flex-col justify-between rounded-md border p-4"
                      style={{
                        backgroundColor: sh.extracted ? 'rgba(17, 24, 48, 0.85)' : 'rgba(12, 16, 28, 0.6)',
                        borderColor: sh.extracted
                          ? sh.active
                            ? 'rgba(129, 140, 248, 0.55)'
                            : 'rgba(148, 163, 184, 0.25)'
                          : 'rgba(51, 65, 85, 0.5)',
                      }}
                    >
                      <div>
                        <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                          <span>{sh.rank}-Rank Shade</span>
                          <Icon className={`h-4 w-4 ${sh.extracted ? 'text-indigo-300' : 'text-slate-600'}`} />
                        </div>
                        <h4 className="font-display text-base font-bold text-white">
                          {sh.extracted ? sh.name : 'Unextracted'}
                        </h4>
                        <p className="text-xs text-slate-400">{sh.title}</p>
                        <div className="mt-3 text-xs text-slate-300">
                          {sh.extracted ? (
                            <span className="font-mono-num">
                              Power: {Math.round(sh.baseDamage * derived.shadowDamageMult)} / hit
                            </span>
                          ) : (
                            <span>Clear {sh.sourceGate}-Rank Gate &amp; press [Q] ARISE</span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4">
                        {sh.extracted ? (
                          <button
                            onClick={() => onToggleShadow(sh.id)}
                            className={`w-full rounded py-1.5 text-xs font-semibold transition-colors ${
                              sh.active
                                ? 'bg-indigo-500/25 text-indigo-200 ring-1 ring-inset ring-indigo-400/50 hover:bg-indigo-500/35'
                                : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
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

          {tab === 'gates' && (
            <div className="space-y-3">
              {GATE_DEFINITIONS.map((gate, idx) => {
                const unlocked = idx <= save.unlockedRankIndex;
                const selected = gate.rank === save.selectedRank;
                return (
                  <div
                    key={gate.rank}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-md border p-4 transition-colors"
                    style={{
                      backgroundColor: selected ? 'rgba(15, 23, 42, 0.92)' : 'rgba(9, 13, 24, 0.65)',
                      borderColor: selected ? gate.accentColor : 'rgba(51, 65, 85, 0.55)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="font-display font-bold" style={{ color: unlocked ? gate.accentColor : '#64748b' }}>
                          {gate.rank}-Rank
                        </span>
                        <span>·</span>
                        <span>Rec. Lv {gate.recommendedLevel}</span>
                        <span>·</span>
                        <span>Boss: {gate.bossName}</span>
                      </div>
                      <h4 className="mt-0.5 font-display text-base font-bold text-white">
                        {gate.name}
                      </h4>
                      <p className="text-xs text-slate-400">{gate.subtitle}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {unlocked ? (
                        <>
                          {!selected && (
                            <button
                              onClick={() => onSelectGate(gate.rank)}
                              className="whitespace-nowrap rounded border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                            >
                              Select
                            </button>
                          )}
                          <button
                            onClick={() => onEnterGate(gate.rank)}
                            className="flex items-center gap-1.5 whitespace-nowrap rounded px-4 py-1.5 text-xs font-semibold text-slate-950 transition-opacity hover:opacity-90"
                            style={{ backgroundColor: gate.accentColor }}
                          >
                            <Swords className="h-3.5 w-3.5" />
                            Enter Gate
                          </button>
                        </>
                      ) : (
                        <span className="flex items-center gap-1.5 text-xs text-slate-500">
                          <Lock className="h-3.5 w-3.5" /> Clear {GATE_DEFINITIONS[idx - 1]?.rank}-Rank first
                        </span>
                      )}
                    </div>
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
