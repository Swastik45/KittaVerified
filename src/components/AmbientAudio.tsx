'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

/**
 * Procedural peaceful nature ambience using the Web Audio API (zero downloads):
 *   - gentle flowing river (LFO-modulated bandpass noise tuned for laptop/phone speakers)
 *   - soft Himalayan breeze (warm low-pass filtered noise)
 *   - peaceful pentatonic chime harmonics (first note plays right after enabling)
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
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 1.15));
  }
  return buffer;
}

export default function AmbientAudio() {
  const [enabled, setEnabled] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const chimeTimerRef = useRef<number | null>(null);

  const stopChimes = () => {
    if (chimeTimerRef.current != null) {
      window.clearTimeout(chimeTimerRef.current);
      chimeTimerRef.current = null;
    }
  };

  const playChimeOnce = () => {
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (!ctx || !master || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const freq = PENTATONIC_HZ[Math.floor(Math.random() * PENTATONIC_HZ.length)];
    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    harm.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    harm.frequency.setValueAtTime(freq * 2, now);

    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.18;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);

    osc.connect(gain);
    harm.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(master);

    osc.start(now);
    harm.start(now);
    osc.stop(now + 4.0);
    harm.stop(now + 4.0);
  };

  const scheduleChime = (first = false) => {
    const delay = first ? 350 : 4800 + Math.random() * 5200;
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

    // 1. Flowing river — tuned around 720 Hz so laptop/phone speakers carry it cleanly
    const riverSource = ctx.createBufferSource();
    riverSource.buffer = noiseBuffer;
    riverSource.loop = true;

    const riverFilter = ctx.createBiquadFilter();
    riverFilter.type = 'bandpass';
    riverFilter.frequency.value = 720;
    riverFilter.Q.value = 0.55;

    const riverLfo = ctx.createOscillator();
    riverLfo.frequency.value = 0.13;
    const riverLfoGain = ctx.createGain();
    riverLfoGain.gain.value = 180;
    riverLfo.connect(riverLfoGain);
    riverLfoGain.connect(riverFilter.frequency);

    const riverGain = ctx.createGain();
    riverGain.gain.value = 0.42;

    riverSource.connect(riverFilter);
    riverFilter.connect(riverGain);
    riverGain.connect(master);

    // 2. Gentle valley breeze
    const windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 340;

    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.07;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 120;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.28;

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

  const handleToggle = async () => {
    if (!enabled) {
      const ctx = ensureAudio();
      if (!ctx || !masterRef.current) return;
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      masterRef.current.gain.cancelScheduledValues(now);
      masterRef.current.gain.setValueAtTime(Math.max(masterRef.current.gain.value, 0.0001), now);
      masterRef.current.gain.exponentialRampToValueAtTime(0.75, now + 0.65);
      setEnabled(true);
      scheduleChime(true);
    } else {
      stopChimes();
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

  useEffect(() => {
    return () => {
      stopChimes();
      const ctx = ctxRef.current;
      ctxRef.current = null;
      masterRef.current = null;
      ctx?.close().catch(() => {});
    };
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
