import { useRef, useState } from 'react';
import { ArrowUp, Shield } from 'lucide-react';

interface TouchControlsProps {
  onAxes: (x: number, y: number) => void;
  onBlock: (active: boolean) => void;
  onJump: () => void;
  onPunch: () => void;
  onKick: () => void;
}

const JOYSTICK_RADIUS = 46;

export function TouchControls({
  onAxes,
  onBlock,
  onJump,
  onPunch,
  onKick,
}: TouchControlsProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const [blockActive, setBlockActive] = useState(false);

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > JOYSTICK_RADIUS) {
      dx = (dx / dist) * JOYSTICK_RADIUS;
      dy = (dy / dist) * JOYSTICK_RADIUS;
    }

    setKnob({ x: dx, y: dy, active: true });
    onAxes(dx / JOYSTICK_RADIUS, dy / JOYSTICK_RADIUS);
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onAxes(0, 0);
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between px-4 pb-4 sm:px-7 sm:pb-6">
      {/* Left: Virtual Analog Joystick */}
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          joyPointerId.current = e.pointerId;
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoystick();
        }}
        onPointerCancel={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoystick();
        }}
        className="pointer-events-auto relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#1a1116]/45 border-2 border-[#f7e2c4]/35 flex items-center justify-center touch-none"
        aria-label="Joystick gerak"
      >
        {/* Crosshair subtle notches */}
        <div className="absolute inset-x-3 h-[1px] bg-[#f7e2c4]/15" />
        <div className="absolute inset-y-3 w-[1px] bg-[#f7e2c4]/15" />

        {/* Thumb knob */}
        <div
          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 shadow-[0_4px_12px_rgba(0,0,0,0.45)] transition-colors ${
            knob.active
              ? 'bg-[#6db4ff]/85 border-[#eef6ff]'
              : 'bg-[#f5dfc1]/35 border-[#fff3de]/55'
          }`}
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
      </div>

      {/* Right: Action Buttons Cluster (Lompat, Pukul, Tendang, Blok) */}
      <div className="pointer-events-auto grid grid-cols-2 gap-2.5 sm:gap-3 items-center touch-none">
        {/* Lompat */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onJump();
          }}
          className="w-15 h-15 sm:w-16 sm:h-16 rounded-full bg-[#243247]/78 border-2 border-[#8ec5ff]/60 text-[#eef6ff] flex flex-col items-center justify-center active:scale-95 active:bg-[#3f72b5]/90 transition-transform shadow-[0_4px_12px_rgba(0,0,0,0.4)] cursor-pointer"
        >
          <ArrowUp className="w-5 h-5 stroke-[2.5]" />
          <span className="font-display text-[11px] font-bold tracking-wider leading-none mt-0.5">
            LOMPAT
          </span>
        </button>

        {/* Blok (Hold) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setBlockActive(true);
            onBlock(true);
          }}
          onPointerUp={() => {
            setBlockActive(false);
            onBlock(false);
          }}
          onPointerCancel={() => {
            setBlockActive(false);
            onBlock(false);
          }}
          className={`w-15 h-15 sm:w-16 sm:h-16 rounded-full border-2 flex flex-col items-center justify-center transition-transform shadow-[0_4px_12px_rgba(0,0,0,0.4)] cursor-pointer ${
            blockActive
              ? 'bg-[#5c8fb8]/95 border-[#ffffff] scale-95 text-white'
              : 'bg-[#2a2733]/78 border-[#cbd5e1]/55 text-[#f1f5f9]'
          }`}
        >
          <Shield className="w-5 h-5 stroke-[2.4]" />
          <span className="font-display text-[11px] font-bold tracking-wider leading-none mt-0.5">
            BLOK
          </span>
        </button>

        {/* Pukul */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onPunch();
          }}
          className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-[#b56b26]/85 border-2 border-[#ffd48a]/75 text-[#fff7e8] flex flex-col items-center justify-center active:scale-95 active:bg-[#d9842e] transition-transform shadow-[0_4px_14px_rgba(0,0,0,0.45)] cursor-pointer"
        >
          <span className="font-display text-base sm:text-lg font-extrabold tracking-wide leading-none">
            PUKUL
          </span>
          <span className="text-[10px] font-semibold text-[#ffe8bd]/90 leading-none mt-1">
            40
          </span>
        </button>

        {/* Tendang */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onKick();
          }}
          className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-[#a62d36]/88 border-2 border-[#ff9d95]/75 text-[#fff4f2] flex flex-col items-center justify-center active:scale-95 active:bg-[#cc3944] transition-transform shadow-[0_4px_14px_rgba(0,0,0,0.45)] cursor-pointer"
        >
          <span className="font-display text-base sm:text-lg font-extrabold tracking-wide leading-none">
            TENDANG
          </span>
          <span className="text-[10px] font-semibold text-[#ffd1cc]/90 leading-none mt-1">
            70
          </span>
        </button>
      </div>
    </div>
  );
}
