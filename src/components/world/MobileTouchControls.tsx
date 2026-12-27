'use client';

import { useRef, useState } from 'react';
import { ArrowUp, Zap } from 'lucide-react';
import type { TouchInputState } from './valleyTypes';

interface MobileTouchControlsProps {
  onTouchInput: (input: Partial<TouchInputState>) => void;
  onJump: () => void;
}

export default function MobileTouchControls({
  onTouchInput,
  onJump,
}: MobileTouchControlsProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const activeIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

  const maxR = 38;

  const updateStick = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onTouchInput({
      moveX: dx / maxR,
      moveY: -dy / maxR,
    });
  };

  const handleStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (activeIdRef.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    activeIdRef.current = t.identifier;
    updateStick(t.clientX, t.clientY);
  };

  const handleMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (activeIdRef.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === activeIdRef.current) {
        updateStick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const handleEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeIdRef.current) {
        activeIdRef.current = null;
        setKnob({ x: 0, y: 0 });
        onTouchInput({ moveX: 0, moveY: 0 });
        break;
      }
    }
  };

  const toggleSprint = (e: React.TouchEvent | React.MouseEvent) => {
    e.stopPropagation();
    setSprinting((prev) => {
      const next = !prev;
      onTouchInput({ sprinting: next });
      return next;
    });
  };

  const handleJump = (e: React.TouchEvent | React.MouseEvent) => {
    e.stopPropagation();
    onJump();
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(3.5rem,calc(env(safe-area-inset-bottom)+3rem))] z-40 flex items-end justify-between px-3 md:hidden">
      {/* Virtual Thumbstick */}
      <div
        ref={baseRef}
        onTouchStart={handleStart}
        onTouchMove={handleMove}
        onTouchEnd={handleEnd}
        onTouchCancel={handleEnd}
        className="pointer-events-auto relative h-20 w-20 rounded-full bg-black/35 backdrop-blur-md border border-[#f3cb68]/40 flex items-center justify-center touch-none shadow-lg"
        aria-label="Movement joystick"
      >
        <div
          className="h-9 w-9 rounded-full bg-[#f3cb68]/80 border border-white/60 shadow-md transition-transform duration-75"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Run + Jump Action Buttons */}
      <div className="pointer-events-auto flex flex-col gap-2">
        <button
          type="button"
          onTouchStart={toggleSprint}
          className={`h-10 w-10 rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg transition-colors ${
            sprinting
              ? 'bg-[#f3cb68] border-white text-[#0b1e14]'
              : 'bg-black/40 border-white/25 text-white'
          }`}
          aria-label="Toggle sprint"
        >
          <Zap size={16} />
        </button>
        <button
          type="button"
          onTouchStart={handleJump}
          className="h-11 w-11 rounded-full bg-black/45 backdrop-blur-md border border-[#f3cb68]/50 text-[#ffe8a3] flex items-center justify-center shadow-lg active:scale-95"
          aria-label="Jump"
        >
          <ArrowUp size={18} />
        </button>
      </div>
    </div>
  );
}
