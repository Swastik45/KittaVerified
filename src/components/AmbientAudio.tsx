'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

/**
 * Calm, peaceful procedural Himalayan morning ambience (Web Audio API, zero downloads):
 *   - soft distant stream (gentle low-volume bandpass noise)
 *   - quiet mountain breeze
 *   - natural morning bird chirps (delicate 2–3 note frequency-swept sine calls)
 *   - warm pentatonic bell shimmer
 */
const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];

function createNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = (b0 + b1 + b2 + white * 0.06) * 0.65;
  }
  return buffer;
}

export default function AmbientAudio() {
  const [enabled, setEnabled] = useState(true);
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const birdTimerRef = useRef<number | null>(null);
  const chimeTimerRef = useRef<number | null>(null);
  const userMutedRef = useRef(false);
  const startedRef = useRef(false);

  const stopTimers = () => {
    if (birdTimerRef.current != null) {
      window.clearTimeout(birdTimerRef.current);
      birdTimerRef.current = null;
    }
    if (chimeTimerRef.current != null) {
      window.clearTimeout(chimeTimerRef.current);
      chimeTimerRef.current = null;
    }
  };

  const playBirdCall = (distant = false) => {
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (!ctx || !master || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const notes = 2 + (Math.random() > 0.45 ? 1 : 0);
    const baseFreq = (distant ? 2600 : 2100) + Math.random() * 1200;
    const peak = distant ? 0.075 : 0.16;

    for (let i = 0; i < notes; i++) {
      const start = now + i * (0.12 + Math.random() * 0.09);
      const dur = 0.085 + Math.random() * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      const f0 = baseFreq * (1 + i * 0.09 + (Math.random() - 0.5) * 0.08);
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(
        f0 * (Math.random() > 0.35 ? 1.3 : 0.82),
        start + dur
      );

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.035);

      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + dur + 0.05);
    }

    // Occasional distant bird answering back for a natural valley chorus
    if (!distant && Math.random() > 0.55) {
      window.setTimeout(() => {
        if (!userMutedRef.current) playBirdCall(true);
      }, 480 + Math.random() * 520);
    }
  };

  const scheduleBirds = (first = false) => {
    const delay = first ? 280 : 1200 + Math.random() * 1900;
    birdTimerRef.current = window.setTimeout(() => {
      playBirdCall(false);
      scheduleBirds(false);
    }, delay);
  };

  const playChimeOnce = () => {
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (!ctx || !master || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const count = 2 + (Math.random() > 0.55 ? 1 : 0);
    let idx = Math.floor(Math.random() * PENTATONIC_HZ.length);

    for (let i = 0; i < count; i++) {
      const start = now + i * (0.55 + Math.random() * 0.25);
      const freq = PENTATONIC_HZ[idx];
      idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, idx + (Math.random() > 0.45 ? 1 : -1)));

      // Warm fundamental + delicate harmonic overtone (soft singing-bowl / bell timbre)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const overGain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, start);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, start);
      overGain.gain.value = 0.16;

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.44, start + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 4.1);

      osc1.connect(gain);
      osc2.connect(overGain);
      overGain.connect(gain);
      gain.connect(master);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + 4.0);
      osc2.stop(start + 4.0);
    }
  };

  const scheduleChime = (first = false) => {
    const delay = first ? 450 : 2400 + Math.random() * 1500;
    chimeTimerRef.current = window.setTimeout(() => {
      playChimeOnce();
      scheduleChime(false);
    }, delay);
  };

  const ensureAudio = () => {
    if (ctxRef.current) return ctxRef.current;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);

    const noiseBuffer = createNoiseBuffer(ctx, 4);

    // 1. Soft distant stream
    const riverSource = ctx.createBufferSource();
    riverSource.buffer = noiseBuffer;
    riverSource.loop = true;

    const riverFilter = ctx.createBiquadFilter();
    riverFilter.type = 'bandpass';
    riverFilter.frequency.value = 620;
    riverFilter.Q.value = 0.7;

    const riverLfo = ctx.createOscillator();
    riverLfo.frequency.value = 0.09;
    const riverLfoGain = ctx.createGain();
    riverLfoGain.gain.value = 95;
    riverLfo.connect(riverLfoGain);
    riverLfoGain.connect(riverFilter.frequency);

    const riverGain = ctx.createGain();
    riverGain.gain.value = 0.072;

    // Gentle higher trickle / soft waterfall shimmer
    const fallFilter = ctx.createBiquadFilter();
    fallFilter.type = 'bandpass';
    fallFilter.frequency.value = 1450;
    fallFilter.Q.value = 1.1;
    const fallGain = ctx.createGain();
    fallGain.gain.value = 0.022;
    riverSource.connect(fallFilter);
    fallFilter.connect(fallGain);
    fallGain.connect(master);

    riverSource.connect(riverFilter);
    riverFilter.connect(riverGain);
    riverGain.connect(master);

    // 2. Whisper-quiet valley breeze
    const windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 260;

    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.05;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 65;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.032;

    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);

    riverSource.start();
    riverLfo.start();
    windSource.start();
    windLfo.start();

    ctxRef.current = ctx;
    masterRef.current = master;
    return ctx;
  };

  const startAudio = async () => {
    if (userMutedRef.current) return;
    const ctx = ensureAudio();
    if (!ctx || !masterRef.current) return;
    if (ctx.state === 'suspended') {
      // Call resume synchronously inside user gesture so Safari/Chrome unlock immediately
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    if (ctx.state !== 'running' || userMutedRef.current) return;
    const now = ctx.currentTime;
    masterRef.current.gain.cancelScheduledValues(now);
    masterRef.current.gain.setValueAtTime(Math.max(masterRef.current.gain.value, 0.0001), now);
    masterRef.current.gain.exponentialRampToValueAtTime(0.85, now + 0.55);
    if (!startedRef.current) {
      startedRef.current = true;
      playChimeOnce();
      scheduleBirds(true);
      scheduleChime(false);
    }
    setEnabled(true);
  };

  const handleToggle = async () => {
    if (!enabled) {
      userMutedRef.current = false;
      startedRef.current = false;
      await startAudio();
    } else {
      userMutedRef.current = true;
      startedRef.current = false;
      stopTimers();
      const ctx = ctxRef.current;
      const master = masterRef.current;
      if (ctx && master) {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      }
      setEnabled(false);
    }
  };

  // Start sound ON by default; browser autoplay policies require resuming inside a real user gesture.
  useEffect(() => {
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'touchstart', 'keydown', 'click'];
    const cleanupUnlock = () => {
      events.forEach((ev) => window.removeEventListener(ev, unlock));
    };
    const unlock = () => {
      if (userMutedRef.current) {
        cleanupUnlock();
        return;
      }
      void startAudio().then(() => {
        if (ctxRef.current?.state === 'running') {
          cleanupUnlock();
        }
      });
    };
    // Attempt immediate start (succeeds if browser allows autoplay), otherwise unlock on first gesture
    void startAudio().then(() => {
      if (ctxRef.current?.state === 'running') cleanupUnlock();
    });
    events.forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));
    return () => {
      cleanupUnlock();
      stopTimers();
      const ctx = ctxRef.current;
      ctxRef.current = null;
      masterRef.current = null;
      ctx?.close().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={enabled ? 'Mute peaceful nature sound' : 'Play peaceful nature sound'}
      aria-pressed={enabled}
      className="font-mono text-xs tracking-wider text-neutral-100 hover:text-emerald-300 transition-colors inline-flex items-center gap-1.5 [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]"
    >
      {enabled ? (
        <Volume2 size={14} className="text-emerald-300" />
      ) : (
        <VolumeX size={14} className="text-neutral-300" />
      )}
      <span className="hidden sm:inline">{enabled ? 'Sound on' : 'Sound'}</span>
    </button>
  );
}
