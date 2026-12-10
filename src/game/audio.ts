/**
 * Procedural Orchestral Web Audio Soundtrack & Tactical SFX Engine
 * Synthesizes Valkyria Chronicles-inspired chamber strings, brass horn swells,
 * martial snare/timpani cadence, and weight-scaled gunfire/explosions without external audio files.
 */

type MusicMode = 'silent' | 'chronicle' | 'battle';

class TacticalAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private paused = false;
  private mode: MusicMode = 'silent';
  private stepTimer: number | null = null;
  private beatIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.musicGain.gain.value = 0.24;
      this.sfxGain.gain.value = 0.55;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute || this.paused ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted || paused ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public setMusicMode(nextMode: MusicMode): void {
    if (this.mode === nextMode) return;
    this.mode = nextMode;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (nextMode === 'silent') return;

    this.beatIndex = 0;
    const tempoMs = nextMode === 'battle' ? 375 : 540; // ~160 eighth-notes / ~111 contemplative waltz
    this.stepTimer = window.setInterval(() => {
      if (this.muted || this.paused || !this.ctx || this.ctx.state !== 'running') return;
      this.scheduleBeat();
    }, tempoMs);
  }

  private scheduleBeat(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const now = ctx.currentTime;
    const b = this.beatIndex++;

    if (this.mode === 'chronicle') {
      // Melancholic D-minor European chamber march (strings + French horn melody)
      const bassRoots = [146.83, 146.83, 116.54, 130.81, 146.83, 110.0, 116.54, 130.81]; // D3, Bb2, C3, A2
      const bar = Math.floor(b / 4) % bassRoots.length;
      const stepInBar = b % 4;

      if (stepInBar === 0) {
        this.playStringPad(bassRoots[bar], 2.0, 0.22, now);
        this.playStringPad(bassRoots[bar] * 1.5, 1.9, 0.12, now);
      }

      const melody: (number | null)[] = [
        440.0, null, 523.25, 493.88,
        440.0, 392.0, 349.23, null,
        329.63, null, 392.0, 440.0,
        349.23, 329.63, 293.66, null,
        587.33, null, 523.25, 440.0,
        466.16, 440.0, 392.0, null,
        349.23, 392.0, 440.0, 523.25,
        440.0, null, 293.66, null,
      ];
      const note = melody[b % melody.length];
      if (note) {
        this.playHornNote(note, 0.65, 0.16, now);
      }
    } else if (this.mode === 'battle') {
      // Driving military tactical march: timpani + staccato strings + heroic brass
      const bar = Math.floor(b / 4) % 8;
      const step = b % 4;
      const roots = [146.83, 146.83, 130.81, 130.81, 116.54, 130.81, 110.0, 146.83];
      const root = roots[bar];

      // Martial timpani & brushed snare pulse
      if (step === 0) {
        this.playTimpani(root * 0.5, 0.25, now);
      } else if (step === 2) {
        this.playTimpani(root * 0.75, 0.16, now);
      }
      if (step === 1 || step === 3) {
        this.playSnareTick(0.06, now);
      }

      // Staccato rhythmic strings
      const ostinatoMult = step === 0 ? 1 : step === 2 ? 1.5 : 1.189;
      this.playStaccatoString(root * ostinatoMult, 0.18, 0.12, now);

      // Heroic brass horn phrase
      const brassPhrase: (number | null)[] = [
        293.66, null, 349.23, 440.0,
        440.0, null, 392.0, null,
        349.23, null, 392.0, 440.0,
        523.25, null, 440.0, null,
        466.16, null, 440.0, 392.0,
        349.23, null, 392.0, null,
        329.63, null, 392.0, 440.0,
        587.33, null, null, null,
      ];
      const bNote = brassPhrase[b % brassPhrase.length];
      if (bNote) {
        this.playHornNote(bNote, 0.52, 0.18, now);
      }
    }
  }

  private playStringPad(freq: number, dur: number, vol: number, start: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain!);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private playStaccatoString(freq: number, dur: number, vol: number, start: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain!);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  private playHornNote(freq: number, dur: number, vol: number, start: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(980, start);
    filter.frequency.exponentialRampToValueAtTime(420, start + dur);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain!);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private playTimpani(freq: number, vol: number, start: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.25, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(42, freq), start + 0.22);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
    osc.connect(gain);
    gain.connect(this.musicGain!);
    osc.start(start);
    osc.stop(start + 0.36);
  }

  private playSnareTick(vol: number, start: number): void {
    const ctx = this.ctx!;
    const bufferSize = Math.floor(ctx.sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain!);
    noise.start(start);
  }

  // --- Tactical & UI SFX ---

  public playPageTurn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.14);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env * 0.35;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.linearRampToValueAtTime(2400, now + 0.12);
    const gain = ctx.createGain();
    gain.gain.value = 0.25;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  public playStamp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.08);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playGunshot(heavy: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const dur = heavy ? 0.36 : 0.14;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * (heavy ? 0.28 : 0.18)));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(heavy ? 650 : 2100, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.65 : 0.36, now);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);

    if (heavy) {
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.34);
      sg.gain.setValueAtTime(0.6, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      sub.connect(sg);
      sg.connect(this.sfxGain);
      sub.start(now);
      sub.stop(now + 0.38);
    }
  }

  public playPotentialChime(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.linearRampToValueAtTime(0.24, now + idx * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.38);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.4);
    });
  }

  public playRepair(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    [392.0, 523.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.22, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.32);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.34);
    });
  }

  public playFanfare(victory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const notes = victory ? [293.66, 369.99, 440.0, 587.33] : [293.66, 261.63, 233.08, 196.0];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      const t = now + idx * 0.16;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }
  public playBattleShoutAccent(isArdenna: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const freqs = isArdenna ? [440, 659.25] : [311.13, 233.08];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * (isArdenna ? 1.12 : 0.92), t + 0.14);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playTrophyUnlock(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
      const t = now + idx * 0.085;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(idx === notes.length - 1 ? 0.22 : 0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (idx === notes.length - 1 ? 0.72 : 0.32));
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }
}

export const audioEngine = new TacticalAudioEngine();
