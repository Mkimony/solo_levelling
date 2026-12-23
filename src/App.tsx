import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Swords } from 'lucide-react';
import { GameHud } from './components/GameHud';
import { SystemWindow } from './components/SystemWindow';
import { AshenGateEngine } from './game/engine';
import { GateRank, HudSnapshot, ShadowId, StatKey } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AshenGateEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new AshenGateEngine(
      el,
      (snap) => setHud(snap),
      () => setContextLost(true)
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hud || hud.mode === 'TITLE' || hud.systemOpen) return;
    if (e.button === 0 || e.button === 2) {
      engineRef.current?.pointerAttack(e.button);
    }
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#060911]"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className="h-full w-full"
        onMouseDown={handleCanvasMouseDown}
      />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060911] p-6 text-center">
          <h1 className="font-display text-2xl font-bold text-white">Graphics Context Interrupted</h1>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            The 3D viewport was temporarily suspended by the browser. Reload to restore your hunter save.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400"
          >
            Reload Game
          </button>
        </div>
      )}

      {/* Title Screen Overlay (Live 3D dungeon visible behind!) */}
      {hud && hud.mode === 'TITLE' && (
        <div
          className="fixed inset-0 z-30 flex flex-col justify-between p-8 sm:p-12"
          style={{
            background:
              'linear-gradient(90deg, rgba(5,8,18,0.88) 0%, rgba(5,8,18,0.42) 52%, rgba(5,8,18,0.18) 100%)',
          }}
        >
          {/* Quiet Top Wordmark */}
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-bold tracking-[0.22em] text-sky-300">
              ASHEN GATE
            </span>
            <span className="text-xs text-slate-300">
              {hud.save.clears > 0
                ? `Lv ${hud.save.level} · ${hud.extractedShadowCount} Shadow${hud.extractedShadowCount === 1 ? '' : 's'} Extracted`
                : '2.5D Action RPG Slice'}
            </span>
          </div>

          {/* Left-Anchored Hero Title Block */}
          <div className="max-w-lg">
            <h1 className="font-display text-5xl font-extrabold leading-[1.02] tracking-tight text-white sm:text-6xl" style={{ textWrap: 'balance' }}>
              Enter the Gate. Extract the Dead.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-200 sm:text-base">
              Fight through three lit 3D chambers as Kael Vance, read boss floor telegraphs,
              allocate stats in the System window, survive the Penalty Zone, and press{' '}
              <strong className="text-sky-300">ARISE</strong> to fight beside your own Shadow Army.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={() => engineRef.current?.startGate(hud.save.selectedRank)}
                className="flex items-center gap-2 whitespace-nowrap rounded-md bg-sky-400 px-6 py-3 font-display text-sm font-bold tracking-wide text-slate-950 transition-colors hover:bg-sky-300"
              >
                <Swords className="h-4 w-4" />
                Enter {hud.save.selectedRank}-Rank Gate
              </button>

              <button
                onClick={() => engineRef.current?.toggleSystem()}
                className="whitespace-nowrap rounded-md border border-sky-300/40 px-5 py-3 text-sm font-semibold text-sky-100 transition-colors hover:bg-sky-500/15"
                style={{ backgroundColor: 'rgba(9, 14, 28, 0.72)' }}
              >
                System{hud.save.statPoints > 0 ? ` (+${hud.save.statPoints})` : ''}
              </button>
            </div>
          </div>

          {/* Clean Bottom Controls Key Line */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-300">
            <span><strong className="font-mono-num text-white">WASD</strong> Move</span>
            <span><strong className="font-mono-num text-white">J / Click</strong> Combo</span>
            <span><strong className="font-mono-num text-white">Space</strong> Dodge</span>
            <span><strong className="font-mono-num text-white">E</strong> Phantom Fang</span>
            <span><strong className="font-mono-num text-white">Q</strong> Arise / Surge</span>
            <span><strong className="font-mono-num text-white">Tab</strong> System</span>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {hud && hud.mode !== 'TITLE' && (
        <GameHud
          hud={hud}
          onToggleSystem={() => engineRef.current?.toggleSystem()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onAttack={() => engineRef.current?.triggerAttack()}
          onDodge={() => engineRef.current?.triggerDodge()}
          onSkill={() => engineRef.current?.triggerSkill()}
          onShadowBurst={() => engineRef.current?.triggerShadowBurst()}
          onUsePotion={() => engineRef.current?.usePotion()}
          onAttemptExtract={() => engineRef.current?.attemptExtraction()}
          onSkipExtract={() => engineRef.current?.skipExtraction()}
        />
      )}

      {/* Gate Clear Summary Modal */}
      {hud && hud.mode === 'GATE_CLEAR' && !hud.systemOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(4, 7, 16, 0.72)' }}
        >
          <div
            className="anim-system w-full max-w-md rounded-lg border p-6 text-center"
            style={{
              backgroundColor: 'rgba(9, 14, 28, 0.96)',
              borderColor: 'rgba(56, 189, 248, 0.45)',
            }}
          >
            <div className="text-xs font-semibold tracking-widest text-sky-300">
              {hud.gateRank}-RANK GATE CLEARED
            </div>
            <h2 className="mt-1 font-display text-3xl font-extrabold text-white">
              {hud.gateName}
            </h2>

            <div className="my-5 grid grid-cols-3 gap-3 border-y border-slate-800 py-4 text-center">
              <div>
                <div className="text-[11px] text-slate-400">Clear Time</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-white">
                  {Math.round(hud.elapsedSeconds)}s
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">XP Earned</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-sky-300">
                  +{hud.xpEarnedThisRun}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Kills</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-white">
                  {hud.killsThisRun}
                </div>
              </div>
            </div>

            {hud.lastExtractedName && (
              <p className="mb-4 text-xs font-medium text-indigo-300">
                Shadow Extracted: <strong className="text-white">{hud.lastExtractedName}</strong> — It will fight beside you on your next run.
              </p>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                onClick={() => engineRef.current?.toggleSystem()}
                className="flex-1 rounded border border-sky-400/45 bg-sky-500/15 py-2.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                Open System{hud.save.statPoints > 0 ? ` (+${hud.save.statPoints})` : ''}
              </button>
              <button
                onClick={() => engineRef.current?.startGate(hud.save.selectedRank)}
                className="flex-1 rounded bg-sky-400 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
              >
                Replay Gate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Penalty Zone Cleared Modal */}
      {hud && hud.mode === 'PENALTY_CLEAR' && !hud.systemOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(4, 7, 16, 0.72)' }}
        >
          <div
            className="anim-system w-full max-w-md rounded-lg border p-6 text-center"
            style={{
              backgroundColor: 'rgba(12, 16, 30, 0.96)',
              borderColor: 'rgba(52, 211, 153, 0.48)',
            }}
          >
            <div className="text-xs font-semibold tracking-widest text-emerald-300">
              PENALTY SURVIVED
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
              Returned to the Dungeon
            </h2>
            <p className="mt-2 text-xs text-slate-300">
              You survived the Crimson Wastes. Earned +2 Stat Points, +1 Elixir, and +110 XP.
            </p>
            <div className="mt-6 flex gap-2.5">
              <button
                onClick={() => engineRef.current?.toggleSystem()}
                className="flex-1 rounded border border-sky-400/45 bg-sky-500/15 py-2.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                System Window
              </button>
              <button
                onClick={() => engineRef.current?.startGate(hud.save.selectedRank)}
                className="flex-1 rounded bg-emerald-400 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-300"
              >
                Enter Gate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {hud && hud.mode === 'GAME_OVER' && !hud.systemOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(16, 4, 8, 0.76)' }}
        >
          <div
            className="anim-system w-full max-w-md rounded-lg border p-6 text-center"
            style={{
              backgroundColor: 'rgba(18, 10, 16, 0.96)',
              borderColor: 'rgba(244, 63, 94, 0.5)',
            }}
          >
            <div className="text-xs font-semibold tracking-widest text-rose-400">
              HUNTER DOWN
            </div>
            <h2 className="mt-1 font-display text-3xl font-extrabold text-white">
              Defeated
            </h2>
            <p className="mt-2 text-xs text-slate-300">
              Your level, XP, allocated stats, and extracted Shadow Soldiers remain saved.
            </p>
            <div className="mt-6 flex gap-2.5">
              <button
                onClick={() => engineRef.current?.toggleSystem()}
                className="flex-1 rounded border border-slate-700 bg-slate-800/80 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Allocate Stats
              </button>
              <button
                onClick={() => engineRef.current?.startGate(hud.save.selectedRank)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded bg-rose-500 py-2.5 text-xs font-bold text-white hover:bg-rose-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry Gate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* System Window Overlay */}
      {hud && hud.systemOpen && (
        <SystemWindow
          hud={hud}
          onClose={() => engineRef.current?.toggleSystem()}
          onAllocateStat={(stat: StatKey) => engineRef.current?.allocateStat(stat)}
          onResetStats={() => engineRef.current?.resetStats()}
          onClaimDaily={() => engineRef.current?.claimDailyReward()}
          onSkipDayPenalty={() => engineRef.current?.skipDayPenalty()}
          onToggleShadow={(id: ShadowId) => engineRef.current?.toggleShadowActive(id)}
          onSelectGate={(rank: GateRank) => engineRef.current?.selectGateRank(rank)}
          onEnterGate={(rank: GateRank) => engineRef.current?.startGate(rank)}
          onWipeSave={() => engineRef.current?.wipeSave()}
        />
      )}
    </div>
  );
}
