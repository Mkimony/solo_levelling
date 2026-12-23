import React from 'react';
import { ArrowRight, FlaskConical, Menu, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleSystem: () => void;
  onToggleMute: () => void;
  onAttack: () => void;
  onDodge: () => void;
  onSkill: () => void;
  onShadowBurst: () => void;
  onUsePotion: () => void;
  onAttemptExtract: () => void;
  onSkipExtract: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onToggleSystem,
  onToggleMute,
  onAttack,
  onDodge,
  onSkill,
  onShadowBurst,
  onUsePotion,
  onAttemptExtract,
  onSkipExtract,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100));

  const dodgeReadyPct = hud.dodgeMaxCooldown > 0 ? (hud.dodgeCooldown / hud.dodgeMaxCooldown) * 100 : 0;
  const skillReadyPct = hud.skillMaxCooldown > 0 ? (hud.skillCooldown / hud.skillMaxCooldown) * 100 : 0;
  const summonReadyPct = hud.summonMaxCooldown > 0 ? (hud.summonCooldown / hud.summonMaxCooldown) * 100 : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* World-projected Shadow Soldier micro tags */}
      {hud.shadowTags.map((tag) => (
        <div
          key={tag.id}
          className="absolute -translate-x-1/2 -translate-y-full text-[11px] font-semibold tracking-wide text-indigo-300"
          style={{
            left: tag.x,
            top: tag.y,
            textShadow: '0 1px 6px rgba(0,0,0,0.95)',
          }}
        >
          {tag.name}
        </div>
      ))}

      {/* World-projected Enemy micro HP bars */}
      {hud.enemyBars.map((bar) => (
        <div
          key={bar.id}
          className="absolute -translate-x-1/2 -translate-y-full"
          style={{ left: bar.x, top: bar.y }}
        >
          <div className="h-1.5 w-14 overflow-hidden rounded-sm bg-slate-950/90 ring-1 ring-white/15">
            <div
              className="h-full bg-rose-500"
              style={{ width: `${Math.max(0, (bar.hp / bar.maxHp) * 100)}%` }}
            />
          </div>
        </div>
      ))}

      {/* Floating Damage Numbers */}
      {hud.floatingDamages.map((fd) => (
        <div
          key={fd.id}
          className={`anim-dmg font-display absolute font-extrabold tracking-tight ${
            fd.kind === 'crit'
              ? 'text-2xl text-amber-300'
              : fd.kind === 'player'
                ? 'text-xl text-rose-400'
                : fd.kind === 'shadow'
                  ? 'text-lg text-indigo-300'
                  : fd.kind === 'heal'
                    ? 'text-lg text-emerald-300'
                    : 'text-lg text-white'
          }`}
          style={{
            left: fd.x,
            top: fd.y,
            textShadow: '0 2px 8px rgba(0,0,0,0.95)',
          }}
        >
          {fd.text}
        </div>
      ))}

      {/* Diegetic ARISE Shadow Extraction Prompt */}
      {hud.arisePrompt && (
        <div
          className="pointer-events-auto absolute -translate-x-1/2 -translate-y-full"
          style={{ left: hud.arisePrompt.x, top: hud.arisePrompt.y }}
        >
          <div className="relative flex flex-col items-center">
            <button
              onClick={onAttemptExtract}
              disabled={hud.arisePrompt.extracting}
              className="flex items-center gap-2 whitespace-nowrap rounded-md border px-5 py-2.5 font-display text-sm font-bold tracking-widest text-white shadow-2xl transition-transform hover:scale-105 active:scale-95 disabled:opacity-60"
              style={{
                backgroundColor: 'rgba(15, 23, 52, 0.94)',
                borderColor: 'rgba(56, 189, 248, 0.78)',
                boxShadow: '0 0 28px rgba(56, 189, 248, 0.38)',
              }}
            >
              <Sparkles className="h-4 w-4 text-sky-300" />
              [Q] ARISE
            </button>
            <div className="mt-1.5 text-center text-xs font-medium text-sky-100" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.95)' }}>
              {hud.arisePrompt.chancePct}% success · {hud.arisePrompt.attemptsLeft}/{hud.arisePrompt.maxAttempts} attempts
            </div>
            <button
              onClick={onSkipExtract}
              className="mt-1 text-[11px] text-slate-300 underline-offset-2 hover:text-white hover:underline"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.9)' }}
            >
              Skip extraction
            </button>
          </div>
        </div>
      )}

      {/* Top-Left: Hunter Status Bar */}
      <div
        className="absolute left-5 top-5 w-64 rounded-md border px-3.5 py-2.5"
        style={{
          backgroundColor: 'rgba(7, 11, 22, 0.86)',
          borderColor: 'rgba(56, 189, 248, 0.28)',
        }}
      >
        <div className="mb-1.5 flex items-baseline justify-between">
          <span className="font-display text-sm font-bold text-white">Kael Vance</span>
          <span className="font-mono-num text-[11px] text-sky-300">
            Lv {hud.save.level} · {hud.gateRank}-Rank
          </span>
        </div>

        {/* HP */}
        <div className="flex items-center gap-2">
          <span className="w-6 text-[10px] font-bold text-rose-300">HP</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-sm bg-slate-900 ring-1 ring-white/10">
            <div
              className="h-full bg-rose-500 transition-[width] duration-100"
              style={{ width: `${hpPct}%` }}
            />
          </div>
          <span className="font-mono-num w-14 text-right text-[11px] text-slate-200">
            {hud.hp}/{hud.maxHp}
          </span>
        </div>

        {/* MP */}
        <div className="mt-1.5 flex items-center gap-2">
          <span className="w-6 text-[10px] font-bold text-sky-300">MP</span>
          <div className="h-2 flex-1 overflow-hidden rounded-sm bg-slate-900 ring-1 ring-white/10">
            <div
              className="h-full bg-sky-400 transition-[width] duration-100"
              style={{ width: `${mpPct}%` }}
            />
          </div>
          <span className="font-mono-num w-14 text-right text-[11px] text-slate-300">
            {hud.mp}/{hud.maxMp}
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
          <span>
            Shadows: <strong className="font-mono-num text-indigo-300">{hud.activeShadowCount}</strong>
          </span>
          {hud.comboCount >= 2 && (
            <span className="font-display font-bold text-amber-300">
              {hud.comboCount} HIT
            </span>
          )}
          {hud.penaltyFailedDebuff && (
            <span className="font-medium text-rose-400">-10% Penalty</span>
          )}
        </div>
      </div>

      {/* Top-Center: Boss Bar OR Penalty Zone Timer */}
      {hud.boss && (
        <div className="absolute left-1/2 top-5 w-[min(460px,54vw)] -translate-x-1/2">
          <div className="mb-1 flex items-baseline justify-between px-0.5">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-sm font-bold text-white" style={{ textShadow: '0 1px 6px #000' }}>
                {hud.boss.name}
              </span>
              <span className="text-[11px] text-slate-300" style={{ textShadow: '0 1px 4px #000' }}>
                {hud.boss.title}
                {hud.boss.enraged ? ' · Enraged' : ''}
              </span>
            </div>
            <span className="font-mono-num text-xs text-rose-200" style={{ textShadow: '0 1px 4px #000' }}>
              {hud.boss.hp} / {hud.boss.maxHp}
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-sm bg-slate-950/90 ring-1 ring-rose-500/45">
            <div
              className="h-full bg-rose-600 transition-[width] duration-75"
              style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
            />
          </div>
          {/* Stagger / Posture Bar */}
          <div className="mt-1 flex items-center gap-2">
            <div className="h-1 flex-1 overflow-hidden rounded-sm bg-slate-950/85">
              <div
                className={`h-full transition-[width] duration-75 ${hud.boss.staggered ? 'bg-amber-300' : 'bg-amber-500/80'}`}
                style={{ width: `${Math.max(0, (hud.boss.stagger / hud.boss.maxStagger) * 100)}%` }}
              />
            </div>
            <span className="text-[10px] font-semibold text-amber-300" style={{ textShadow: '0 1px 4px #000' }}>
              {hud.boss.staggered ? 'STAGGERED' : 'POSTURE'}
            </span>
          </div>
        </div>
      )}

      {hud.mode === 'PENALTY' && (
        <div
          className="absolute left-1/2 top-5 -translate-x-1/2 rounded-md border px-5 py-2 text-center"
          style={{
            backgroundColor: 'rgba(32, 8, 12, 0.9)',
            borderColor: 'rgba(244, 63, 94, 0.6)',
          }}
        >
          <div className="text-[11px] font-semibold tracking-wider text-rose-300">
            PENALTY ZONE · SURVIVE
          </div>
          <div className="font-mono-num font-display text-2xl font-bold text-white">
            {hud.penaltyTimeLeft.toFixed(1)}s
          </div>
        </div>
      )}

      {/* Top-Right: Room Progress & System / Mute Buttons */}
      <div className="pointer-events-auto absolute right-5 top-5 flex items-center gap-2">
        <div
          className="hidden rounded-md border px-3 py-1.5 text-right sm:block"
          style={{
            backgroundColor: 'rgba(7, 11, 22, 0.86)',
            borderColor: 'rgba(148, 163, 184, 0.2)',
          }}
        >
          <div className="font-display text-xs font-bold text-white">
            {hud.mode === 'PENALTY' ? 'Crimson Wastes' : hud.roomName}
          </div>
          <div className="font-mono-num text-[11px] text-slate-400">
            {hud.mode === 'PENALTY'
              ? `${hud.enemiesRemaining} Hostile`
              : `Room ${hud.roomIndex + 1}/${hud.roomTotal} · ${hud.roomCleared ? 'Cleared' : `${hud.enemiesRemaining} Left`}`}
          </div>
        </div>

        <button
          onClick={onToggleSystem}
          className="flex h-10 items-center gap-2 whitespace-nowrap rounded-md border px-3.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/20"
          style={{
            backgroundColor: 'rgba(7, 11, 22, 0.9)',
            borderColor: hud.save.statPoints > 0 ? 'rgba(251, 191, 36, 0.7)' : 'rgba(56, 189, 248, 0.38)',
          }}
        >
          <Menu className="h-3.5 w-3.5" />
          <span>System [Tab]</span>
          {hud.save.statPoints > 0 && (
            <span className="font-mono-num text-amber-300">+{hud.save.statPoints}</span>
          )}
        </button>

        <button
          onClick={onToggleMute}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          className="flex h-10 w-10 items-center justify-center rounded-md border text-slate-200 transition-colors hover:bg-slate-800"
          style={{
            backgroundColor: 'rgba(7, 11, 22, 0.9)',
            borderColor: 'rgba(148, 163, 184, 0.25)',
          }}
        >
          {hud.muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-sky-300" />}
        </button>
      </div>

      {/* Room Clear Right-Portal Arrow Prompt */}
      {hud.canProceedPortal && (
        <div
          className="absolute right-6 top-1/2 flex -translate-y-1/2 items-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold text-sky-100"
          style={{
            backgroundColor: 'rgba(7, 16, 36, 0.92)',
            borderColor: 'rgba(56, 189, 248, 0.65)',
          }}
        >
          <span>Next Room</span>
          <ArrowRight className="h-4 w-4 text-sky-300" />
        </div>
      )}

      {/* Center Announcement Banner */}
      {hud.banner && (
        <div
          key={hud.banner.id}
          className="anim-banner absolute left-1/2 top-[22%] -translate-x-1/2 text-center"
        >
          <div
            className={`font-display text-3xl font-extrabold tracking-widest sm:text-4xl ${
              hud.banner.tone === 'crimson'
                ? 'text-rose-400'
                : hud.banner.tone === 'amber'
                  ? 'text-amber-300'
                  : hud.banner.tone === 'violet'
                    ? 'text-indigo-300'
                    : 'text-sky-300'
            }`}
            style={{ textShadow: '0 4px 24px rgba(0,0,0,0.95)' }}
          >
            {hud.banner.title}
          </div>
          {hud.banner.subtitle && (
            <div
              className="mt-1 text-xs font-medium tracking-wide text-slate-100 sm:text-sm"
              style={{ textShadow: '0 2px 12px rgba(0,0,0,0.95)' }}
            >
              {hud.banner.subtitle}
            </div>
          )}
        </div>
      )}

      {/* Bottom-Center Compact Action Dock */}
      {(hud.mode === 'PLAYING' || hud.mode === 'PENALTY') && (
        <div
          className="pointer-events-auto absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-md border p-1.5"
          style={{
            backgroundColor: 'rgba(7, 11, 22, 0.88)',
            borderColor: 'rgba(148, 163, 184, 0.22)',
          }}
        >
          <button
            onClick={onAttack}
            className="flex h-11 flex-col items-center justify-center rounded bg-slate-900/90 px-3.5 text-slate-100 transition-colors hover:bg-slate-800"
          >
            <span className="font-mono-num text-[10px] text-sky-300">J / Click</span>
            <span className="whitespace-nowrap text-[11px] font-semibold">Combo</span>
          </button>

          <button
            onClick={onDodge}
            className="relative flex h-11 flex-col items-center justify-center overflow-hidden rounded bg-slate-900/90 px-3.5 text-slate-100 transition-colors hover:bg-slate-800"
          >
            {dodgeReadyPct > 0 && (
              <div
                className="absolute inset-x-0 bottom-0 bg-slate-950/75"
                style={{ height: `${dodgeReadyPct}%` }}
              />
            )}
            <span className="relative font-mono-num text-[10px] text-sky-300">Space</span>
            <span className="relative whitespace-nowrap text-[11px] font-semibold">Step</span>
          </button>

          <button
            onClick={onSkill}
            disabled={hud.mp < 18}
            className="relative flex h-11 flex-col items-center justify-center overflow-hidden rounded border border-indigo-400/35 bg-indigo-950/60 px-3.5 text-indigo-100 transition-colors hover:bg-indigo-900/60 disabled:opacity-45"
          >
            {skillReadyPct > 0 && (
              <div
                className="absolute inset-x-0 bottom-0 bg-slate-950/80"
                style={{ height: `${skillReadyPct}%` }}
              />
            )}
            <span className="relative font-mono-num text-[10px] text-sky-200">E · 18 MP</span>
            <span className="relative whitespace-nowrap text-[11px] font-semibold">Phantom Fang</span>
          </button>

          <button
            onClick={onShadowBurst}
            disabled={hud.activeShadowCount === 0}
            className="relative flex h-11 flex-col items-center justify-center overflow-hidden rounded border border-sky-400/35 bg-sky-950/55 px-3.5 text-sky-100 transition-colors hover:bg-sky-900/55 disabled:opacity-40"
          >
            {summonReadyPct > 0 && (
              <div
                className="absolute inset-x-0 bottom-0 bg-slate-950/80"
                style={{ height: `${summonReadyPct}%` }}
              />
            )}
            <span className="relative font-mono-num text-[10px] text-sky-300">Q</span>
            <span className="relative whitespace-nowrap text-[11px] font-semibold">
              {hud.activeShadowCount > 0 ? 'Surge' : 'No Shade'}
            </span>
          </button>

          <button
            onClick={onUsePotion}
            disabled={hud.potions <= 0}
            className="flex h-11 items-center gap-1.5 rounded bg-slate-900/90 px-3 text-emerald-200 transition-colors hover:bg-slate-800 disabled:opacity-40"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <div className="flex flex-col items-start leading-tight">
              <span className="font-mono-num text-[10px] text-emerald-300">H · ×{hud.potions}</span>
              <span className="whitespace-nowrap text-[11px] font-semibold">Elixir</span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};
