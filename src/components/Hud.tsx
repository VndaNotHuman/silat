import { Pause, Volume2, VolumeX } from 'lucide-react';
import { DIFFICULTY_LABELS, type HudSnapshot } from '../game/types';

interface HudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
}

function RoundPips({ wins, needed, color }: { wins: number; needed: number; color: string }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: needed }).map((_, i) => {
        const filled = i < wins;
        return (
          <span
            key={i}
            className="w-3 h-3 rotate-45 border transition-transform duration-200"
            style={{
              backgroundColor: filled ? color : 'rgba(24, 16, 20, 0.55)',
              borderColor: filled ? '#fff3d6' : 'rgba(255, 240, 220, 0.35)',
              transform: filled ? 'rotate(45deg) scale(1.08)' : 'rotate(45deg)',
            }}
          />
        );
      })}
    </div>
  );
}

export function Hud({ hud, onPause, onToggleMute }: HudProps) {
  const playerPct = Math.max(0, Math.min(100, (hud.playerHp / hud.maxHp) * 100));
  const playerTrailPct = Math.max(0, Math.min(100, (hud.playerDisplayHp / hud.maxHp) * 100));
  const botPct = Math.max(0, Math.min(100, (hud.botHp / hud.maxHp) * 100));
  const botTrailPct = Math.max(0, Math.min(100, (hud.botDisplayHp / hud.maxHp) * 100));
  const lowTime = hud.timer <= 15;

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar: HP Bars + Center Timer */}
      <div className="flex items-start justify-between gap-2 sm:gap-4 w-full max-w-6xl mx-auto">
        {/* Player HP Side */}
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between mb-1 px-0.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-display text-base sm:text-xl font-bold tracking-wide text-[#e8f3ff] truncate drop-shadow-[0_2px_2px_rgba(0,0,0,0.75)]">
                PEMAIN
              </span>
              <RoundPips wins={hud.playerWins} needed={hud.winsNeeded} color="#5ca6ff" />
            </div>
            <span className="font-display text-base sm:text-lg font-bold tabular-nums text-[#fff4e4] drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">
              {hud.playerHp}
            </span>
          </div>
          <div className="relative h-4 sm:h-5 w-full bg-[#1a1116]/85 border border-[#f5dfc1]/35 overflow-hidden skew-x-[-10deg] shadow-[0_3px_10px_rgba(0,0,0,0.45)]">
            {/* Delayed damage trail bar */}
            <div
              className="absolute inset-y-0 left-0 bg-[#ffcf70]"
              style={{ width: `${playerTrailPct}%` }}
            />
            {/* Active HP bar */}
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#2758a8] via-[#4a8be0] to-[#7ec0ff] transition-[width] duration-75"
              style={{ width: `${playerPct}%` }}
            />
            <div className="absolute inset-x-0 top-0 h-[35%] bg-white/20" />
          </div>
          {hud.playerCombo >= 2 && (
            <div className="mt-1.5 font-display text-lg sm:text-2xl font-extrabold tracking-wide text-[#ffe082] drop-shadow-[0_2px_3px_rgba(0,0,0,0.85)]">
              {hud.playerCombo} KOMBO
            </div>
          )}
        </div>

        {/* Center Timer + Ronde */}
        <div className="flex flex-col items-center shrink-0 px-2 sm:px-3">
          <div
            className={`font-display text-3xl sm:text-5xl font-extrabold leading-none tabular-nums drop-shadow-[0_3px_6px_rgba(0,0,0,0.85)] ${
              lowTime ? 'text-[#ff7b6b]' : 'text-[#fff5e4]'
            }`}
          >
            {String(hud.timer).padStart(2, '0')}
          </div>
          <div className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#f7dec0]/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] whitespace-nowrap mt-0.5">
            Ronde {hud.roundNumber} · {DIFFICULTY_LABELS[hud.difficulty]}
          </div>
        </div>

        {/* Bot HP Side */}
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between mb-1 px-0.5">
            <span className="font-display text-base sm:text-lg font-bold tabular-nums text-[#fff4e4] drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">
              {hud.botHp}
            </span>
            <div className="flex items-center gap-2.5 min-w-0">
              <RoundPips wins={hud.botWins} needed={hud.winsNeeded} color="#ef5350" />
              <span className="font-display text-base sm:text-xl font-bold tracking-wide text-[#ffe2de] truncate drop-shadow-[0_2px_2px_rgba(0,0,0,0.75)]">
                BOT
              </span>
            </div>
          </div>
          <div className="relative h-4 sm:h-5 w-full bg-[#1a1116]/85 border border-[#f5dfc1]/35 overflow-hidden skew-x-[10deg] shadow-[0_3px_10px_rgba(0,0,0,0.45)]">
            {/* Delayed damage trail bar (aligned right) */}
            <div
              className="absolute inset-y-0 right-0 bg-[#ffcf70]"
              style={{ width: `${botTrailPct}%` }}
            />
            {/* Active HP bar (aligned right) */}
            <div
              className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#9e202c] via-[#d9414c] to-[#ff7d75] transition-[width] duration-75"
              style={{ width: `${botPct}%` }}
            />
            <div className="absolute inset-x-0 top-0 h-[35%] bg-white/20" />
          </div>
          {hud.botCombo >= 2 && (
            <div className="mt-1.5 text-right font-display text-lg sm:text-2xl font-extrabold tracking-wide text-[#ff9f94] drop-shadow-[0_2px_3px_rgba(0,0,0,0.85)]">
              {hud.botCombo} KOMBO
            </div>
          )}
        </div>

        {/* Utility Buttons (Pause & Mute) */}
        <div className="pointer-events-auto flex flex-col gap-1.5 shrink-0 ml-1">
          <button
            type="button"
            onClick={onPause}
            aria-label="Jeda"
            className="w-9 h-9 flex items-center justify-center rounded-md bg-[#1f161c]/80 border border-[#f5dfc1]/30 text-[#fff4e4] hover:bg-[#33242d] active:scale-95 transition-all cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Nyalakan suara' : 'Bisukan suara'}
            className="w-9 h-9 flex items-center justify-center rounded-md bg-[#1f161c]/80 border border-[#f5dfc1]/30 text-[#fff4e4] hover:bg-[#33242d] active:scale-95 transition-all cursor-pointer"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Round / KO Banner */}
      {(hud.phase === 'ROUND_INTRO' || hud.phase === 'ROUND_OVER' || (hud.phase === 'FIGHTING' && hud.bannerText === 'SERANG!')) &&
        hud.bannerId > 0 && (
          <div
            key={hud.bannerId}
            className="absolute inset-x-0 top-[26%] flex flex-col items-center justify-center animate-banner-pop"
          >
            <div className="font-display text-5xl sm:text-7xl font-extrabold tracking-wider text-[#fff5e2] drop-shadow-[0_5px_0_rgba(32,16,20,0.92)]">
              {hud.bannerText}
            </div>
            {hud.bannerSub && (
              <div className="font-display text-xl sm:text-2xl font-bold tracking-[0.18em] text-[#ffd48a] drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)] mt-1">
                {hud.bannerSub}
              </div>
            )}
          </div>
        )}

      {/* Spacer for bottom touch controls */}
      <div />
    </div>
  );
}
