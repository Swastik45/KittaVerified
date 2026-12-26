/**
 * Procedural Web Audio API soundscape for Kathmandu Valley 3D.
 * Zero external MP3 files required — instant startup, zero network failures.
 * Includes:
 * - Soft Himalayan pentatonic bansuri melody & warm ambient pad
 * - Daytime bird chirps (fade out smoothly at night)
 * - Proximity-reactive Bagmati river water ambience & swim swoosh
 * - Stride-synced footsteps (road/stone vs grass vs swim stroke)
 * - Jump whoosh, landing thud & golden token singing-bowl chime
 */
export class ValleyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private riverGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private padOscA: OscillatorNode | null = null;
  private padOscB: OscillatorNode | null = null;
  private muted = false;
  private started = false;
  private stepAccum = 0;
  private birdTimer = 1.8;
  private fluteTimer = 1.2;
  private wasGrounded = true;

  private readonly pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

  start(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.65;
    master.connect(ctx.destination);
    this.masterGain = master;

    // 1) Warm ambient Himalayan drone pad (C3 + G3 fifth)
    const musicGain = ctx.createGain();
    musicGain.gain.value = 0.08;
    const musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 460;
    musicFilter.connect(musicGain);
    musicGain.connect(master);
    this.musicGain = musicGain;

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = 130.81; // C3
    oscA.connect(musicFilter);
    oscA.start();

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.value = 196.0; // G3
    oscB.connect(musicFilter);
    oscB.start();
    this.padOscA = oscA;
    this.padOscB = oscB;

    // 2) Continuous flowing Bagmati river noise (bandpass filtered)
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish noise
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    const riverSrc = ctx.createBufferSource();
    riverSrc.buffer = noiseBuffer;
    riverSrc.loop = true;

    const riverFilter = ctx.createBiquadFilter();
    riverFilter.type = 'bandpass';
    riverFilter.frequency.value = 580;
    riverFilter.Q.value = 0.85;

    const riverGain = ctx.createGain();
    riverGain.gain.value = 0.02;
    riverSrc.connect(riverFilter);
    riverFilter.connect(riverGain);
    riverGain.connect(master);
    riverSrc.start();
    this.riverGain = riverGain;

    this.started = true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.06);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.14);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playLand(isWater = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isWater ? 140 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(isWater ? 60 : 42, now + 0.12);
    g.gain.setValueAtTime(isWater ? 0.14 : 0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playTokenChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      g.gain.setValueAtTime(0.11, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.55);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.58);
    });
  }

  private playFootstep(onBridge: boolean, isSwimming: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = onBridge ? 'triangle' : 'sine';
    const baseFreq = isSwimming ? 165 : onBridge ? 170 : 88;
    const jitter = (Math.random() - 0.5) * 18;
    osc.frequency.setValueAtTime(baseFreq + jitter, now);
    osc.frequency.exponentialRampToValueAtTime(isSwimming ? 95 : 44, now + (isSwimming ? 0.12 : 0.07));
    g.gain.setValueAtTime(isSwimming ? 0.07 : onBridge ? 0.065 : 0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isSwimming ? 0.13 : 0.08));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isSwimming ? 0.14 : 0.09));
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = Math.random() > 0.45 ? 2 : 1;
    const base = 2700 + Math.random() * 1400;
    for (let i = 0; i < notes; i++) {
      const start = now + i * 0.14;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, start);
      osc.frequency.exponentialRampToValueAtTime(base * (1.28 + Math.random() * 0.25), start + 0.06);
      osc.frequency.exponentialRampToValueAtTime(base * 0.92, start + 0.11);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.028, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.13);
    }
  }

  private playFluteNote(nightFactor: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freq =
      this.pentatonic[Math.floor(Math.random() * this.pentatonic.length)] *
      (nightFactor > 0.55 ? 0.5 : 1.0);
    const dur = 1.6 + Math.random() * 1.4;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  update(
    delta: number,
    speed: number,
    grounded: boolean,
    isSwimming: boolean,
    onBridge: boolean,
    nearRiverFactor: number,
    nightFactor: number
  ): void {
    if (!this.started || !this.ctx || !this.riverGain || !this.musicGain) return;

    // Detect landing event
    if (!this.wasGrounded && grounded) {
      this.playLand(isSwimming);
    }
    this.wasGrounded = grounded;

    // Proximity-reactive river sound
    const targetRiverVol = isSwimming ? 0.24 : 0.018 + nearRiverFactor * 0.16;
    this.riverGain.gain.setTargetAtTime(targetRiverVol, this.ctx.currentTime, 0.2);

    // Subtle music swell at night
    this.musicGain.gain.setTargetAtTime(nightFactor > 0.5 ? 0.11 : 0.075, this.ctx.currentTime, 0.4);

    // Stride-synced footsteps
    if ((grounded || isSwimming) && speed > 1.2) {
      const interval = isSwimming ? 0.58 : speed > 12 ? 0.26 : 0.38;
      this.stepAccum += delta;
      if (this.stepAccum >= interval) {
        this.stepAccum = 0;
        this.playFootstep(onBridge, isSwimming);
      }
    } else {
      this.stepAccum = 0;
    }

    // Daytime bird chirps
    if (nightFactor < 0.55) {
      this.birdTimer -= delta;
      if (this.birdTimer <= 0) {
        this.playBirdChirp();
        this.birdTimer = 2.2 + Math.random() * 4.2;
      }
    }

    // Soft Himalayan flute melody notes
    this.fluteTimer -= delta;
    if (this.fluteTimer <= 0) {
      this.playFluteNote(nightFactor);
      this.fluteTimer = 2.4 + Math.random() * 3.0;
    }
  }

  dispose(): void {
    try {
      this.padOscA?.stop();
      this.padOscB?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore audio teardown errors
    }
    this.ctx = null;
    this.started = false;
  }
}
