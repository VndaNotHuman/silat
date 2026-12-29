import { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { Hud } from './components/Hud';
import { TouchControls } from './components/TouchControls';
import { FightingEngine } from './game/engine';
import {
  DIFFICULTY_LABELS,
  MAX_HP,
  WINS_NEEDED,
  type Difficulty,
  type HudSnapshot,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'MENU',
  previousPhase: 'MENU',
  difficulty: 'normal',
  playerHp: MAX_HP,
  playerDisplayHp: MAX_HP,
  botHp: MAX_HP,
  botDisplayHp: MAX_HP,
  maxHp: MAX_HP,
  timer: 90,
  roundNumber: 1,
  playerWins: 0,
  botWins: 0,
  winsNeeded: WINS_NEEDED,
  bannerText: '',
  bannerSub: '',
  bannerId: 0,
  winner: null,
  playerCombo: 0,
  botCombo: 0,
  muted: false,
  spritesLoaded: false,
  loadProgress: 0,
  stats: {
    playerHits: 0,
    botHits: 0,
    playerBlocked: 0,
    damageDealt: 0,
    maxCombo: 0,
  },
};

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FightingEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FightingEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const showActiveHud =
    hud.phase === 'ROUND_INTRO' ||
    hud.phase === 'FIGHTING' ||
    hud.phase === 'ROUND_OVER' ||
    hud.phase === 'PAUSED';

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#18131a] touch-none select-none">
      {/* Isolated Full-Viewport Game Canvas */}
      <div className="absolute inset-0">
        <canvas ref={canvasRef} className="block w-full h-full pixel-art" />
      </div>

      {/* MENU OVERLAY: Frameless Title Lockup over live Sunset Dojo arena */}
      {hud.phase === 'MENU' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between items-center py-6 px-4 sm:py-9">
          {/* Subtle top-right audio toggle */}
          <div className="w-full max-w-6xl flex justify-end">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              aria-label={hud.muted ? 'Nyalakan suara' : 'Bisukan suara'}
              className="pointer-events-auto w-10 h-10 flex items-center justify-center rounded-md bg-[#1f161c]/70 border border-[#f5dfc1]/30 text-[#fff4e4] hover:bg-[#33242d] transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Center-Upper Title Lockup + Difficulty + CTA */}
          <div className="pointer-events-auto flex flex-col items-center text-center max-w-xl -mt-12 sm:-mt-20">
            {/* Bespoke inline SVG Title Lockup */}
            <svg
              viewBox="0 0 540 120"
              className="w-[300px] sm:w-[440px] h-auto drop-shadow-[0_6px_0_rgba(24,12,18,0.88)]"
              role="img"
              aria-label="Duel Bayang"
            >
              <defs>
                <linearGradient id="titleGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fff7e6" />
                  <stop offset="60%" stopColor="#f8cf8e" />
                  <stop offset="100%" stopColor="#e28e54" />
                </linearGradient>
              </defs>
              {/* Subtle horizontal sword slash accent line */}
              <polygon points="44,104 496,101 478,107 62,107" fill="#c94b41" opacity="0.92" />
              <text
                x="270"
                y="84"
                textAnchor="middle"
                fill="url(#titleGrad)"
                stroke="#1c0f15"
                strokeWidth="8"
                paintOrder="stroke"
                style={{
                  fontFamily: '"Barlow Condensed", sans-serif',
                  fontWeight: 800,
                  fontSize: '86px',
                  letterSpacing: '6px',
                }}
              >
                DUEL BAYANG
              </text>
            </svg>

            <p className="mt-1 text-xs sm:text-sm font-semibold tracking-[0.22em] text-[#fce8cb]/95 drop-shadow-[0_2px_3px_rgba(0,0,0,0.85)]">
              PERTARUNGAN 1 VS 1 · MENANG 2 RONDE
            </p>

            {/* 3-Tier Bot Difficulty Selector */}
            <div className="mt-5 flex items-center gap-1 p-1 rounded-lg bg-[#1d1318]/80 border border-[#f5dfc1]/30">
              {DIFFICULTIES.map((diff) => {
                const active = hud.difficulty === diff;
                return (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => engineRef.current?.setDifficulty(diff)}
                    className={`px-4 py-1.5 text-xs sm:text-sm font-bold tracking-wide rounded-md transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#e6a453] text-[#1c1116] shadow-sm'
                        : 'text-[#f3dec2]/85 hover:text-white'
                    }`}
                  >
                    {DIFFICULTY_LABELS[diff]}
                  </button>
                );
              })}
            </div>

            {/* Single Primary Start CTA */}
            <button
              type="button"
              disabled={!hud.spritesLoaded}
              onClick={() => engineRef.current?.startMatch()}
              className="mt-4 inline-flex items-center gap-2.5 px-9 py-3 rounded-lg bg-[#c9383c] hover:bg-[#dc4448] active:scale-96 disabled:opacity-60 text-[#fff6eb] font-display text-2xl sm:text-3xl font-extrabold tracking-widest border-2 border-[#ffb39f]/70 shadow-[0_6px_0_#591418,0_12px_24px_rgba(0,0,0,0.45)] transition-all cursor-pointer whitespace-nowrap"
            >
              <Play className="w-6 h-6 fill-current" />
              {hud.spritesLoaded
                ? 'MULAI'
                : `MEMUAT ${Math.round(hud.loadProgress * 100)}%`}
            </button>
          </div>

          {/* Single Flat Control Hint Line */}
          <div className="text-[11px] sm:text-xs font-medium tracking-wide text-[#f9e8d2]/90 drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)] text-center px-3">
            A/D Gerak · S Jongkok · W/Spasi Lompat · J Pukul · K Tendang · L Blok · Atau Joystick Layar
          </div>
        </div>
      )}

      {/* ACTIVE FIGHT HUD */}
      {showActiveHud && (
        <Hud
          hud={hud}
          onPause={() => engineRef.current?.togglePause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {/* ON-SCREEN LANDSCAPE TOUCH CONTROLS */}
      {hud.phase === 'FIGHTING' && (
        <TouchControls
          onAxes={(x, y) => engineRef.current?.setTouchAxes(x, y)}
          onBlock={(active) => engineRef.current?.setTouchBlock(active)}
          onJump={() => engineRef.current?.triggerJump()}
          onPunch={() => engineRef.current?.triggerPunch()}
          onKick={() => engineRef.current?.triggerKick()}
        />
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'PAUSED' && (
        <div className="absolute inset-0 bg-[#140d12]/65 flex items-center justify-center p-4">
          <div className="animate-modal-enter w-full max-w-xs bg-[#261a20] border border-[#f5dfc1]/35 rounded-xl p-6 text-center shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
            <h2 className="font-display text-4xl font-extrabold tracking-wider text-[#fff4e4]">
              JEDA
            </h2>
            <p className="mt-1 text-xs text-[#e8cfaf]/80">
              Ronde {hud.roundNumber} · Bot {DIFFICULTY_LABELS[hud.difficulty]}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="w-full py-2.5 rounded-lg bg-[#e6a453] hover:bg-[#f0b467] text-[#1c1116] font-display text-xl font-extrabold tracking-wider transition-colors cursor-pointer"
              >
                LANJUTKAN
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startMatch()}
                className="w-full py-2.5 rounded-lg bg-[#382730] hover:bg-[#4a3440] text-[#fff4e4] font-display text-lg font-bold tracking-wider border border-[#f5dfc1]/20 transition-colors cursor-pointer"
              >
                ULANGI PERTANDINGAN
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="w-full py-2 rounded-lg text-[#e8cfaf]/85 hover:text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Menu Utama
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT MODAL */}
      {hud.phase === 'MATCH_OVER' && (
        <div className="absolute inset-0 bg-[#140d12]/72 flex items-center justify-center p-4">
          <div className="animate-modal-enter w-full max-w-sm bg-[#24181f] border border-[#f5dfc1]/40 rounded-xl p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.68)]">
            <div className="flex justify-center mb-2">
              <Trophy
                className={`w-10 h-10 ${
                  hud.winner === 'player' ? 'text-[#ffd166]' : 'text-[#ef6b6b]'
                }`}
              />
            </div>
            <h2
              className={`font-display text-5xl font-extrabold tracking-wider leading-none ${
                hud.winner === 'player' ? 'text-[#ffe08a]' : 'text-[#ff8a80]'
              }`}
            >
              {hud.winner === 'player' ? 'MENANG!' : 'KALAH'}
            </h2>
            <p className="mt-1.5 text-sm font-semibold text-[#f3dec2]/90 tabular-nums">
              Skor Ronde {hud.playerWins} – {hud.botWins} · {DIFFICULTY_LABELS[hud.difficulty]}
            </p>

            {/* Concise Match Stats */}
            <div className="mt-5 grid grid-cols-3 gap-2 border-y border-[#f5dfc1]/15 py-3.5 text-center">
              <div>
                <div className="font-display text-2xl font-bold text-[#fff4e4] tabular-nums">
                  {hud.stats.damageDealt}
                </div>
                <div className="text-[11px] text-[#e5cba8]/75">Damage</div>
              </div>
              <div>
                <div className="font-display text-2xl font-bold text-[#fff4e4] tabular-nums">
                  {hud.stats.maxCombo}
                </div>
                <div className="text-[11px] text-[#e5cba8]/75">Kombo Maks</div>
              </div>
              <div>
                <div className="font-display text-2xl font-bold text-[#fff4e4] tabular-nums">
                  {hud.stats.playerBlocked}
                </div>
                <div className="text-[11px] text-[#e5cba8]/75">Blok</div>
              </div>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="flex-1 py-2.5 rounded-lg bg-[#382730] hover:bg-[#4a3440] text-[#fff4e4] font-display text-lg font-bold tracking-wider border border-[#f5dfc1]/20 transition-colors cursor-pointer"
              >
                MENU
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startMatch()}
                className="flex-[1.5] inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#c9383c] hover:bg-[#dc4448] text-[#fff6eb] font-display text-xl font-extrabold tracking-wider shadow-[0_4px_0_#591418] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                MAIN LAGI
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
