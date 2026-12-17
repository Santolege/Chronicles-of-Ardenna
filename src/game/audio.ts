/**
 * Procedural Orchestral Web Audio Soundtrack, 4-Bus Independent Mixer,
 * Multi-Layered Spatial Soundscape & Surface-Aware Tactical SFX Engine (Stage 5.12).
 *
 * 100% procedural Web Audio synthesis — zero external servers, zero paid APIs.
 * Independent gain buses:
 *   - Master (`master`)
 *   - Music (`music`): chamber strings, brass horn swells, martial timpani/snare
 *   - Interface (`ui`): parchment page turns, wax stamps, trophy chimes
 *   - Environment (`ambient`): spatial wind, foliage, birds, river, sea waves, rain,
 *     urban murmur, creaking wood, industrial machinery/steam & bronze bells
 *   - Effects (`sfx`): spatial gunfire, surface footsteps, cloth rustle, tank tracks,
 *     repairs, battle shouts & fanfares
 */

import {
  DEFAULT_AUDIO_SETTINGS,
  SpatialSoundscapeController,
  clampAudioSettings,
  computeSpatialAudioGainAndPan,
  loadAudioSettings,
  saveAudioSettings,
  type AudioSettings,
  type FootstepSurfaceType,
  type Vec3Like,
} from './soundscape';
import type { BattleState } from './types';
import type { MapArtId } from './three/mapLandmarks';

export {
  DEFAULT_AUDIO_SETTINGS,
  clampAudioSettings,
  loadAudioSettings,
  saveAudioSettings,
  type AudioSettings,
  type FootstepSurfaceType,
};

type MusicMode = 'silent' | 'chronicle' | 'battle';

class TacticalAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private settings: AudioSettings = loadAudioSettings();
  private muted = false;
  private paused = false;
  private mode: MusicMode = 'silent';
  private stepTimer: number | null = null;
  private beatIndex = 0;

  private soundscape = new SpatialSoundscapeController();
  private cachedShortNoise: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.uiGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.uiGain.connect(this.masterGain);
      this.ambientGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyBusGains(true);
      this.soundscape.attach(this.ctx, this.ambientGain);
      this.buildShortNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildShortNoiseBuffer(ctx: AudioContext): void {
    const len = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = Math.random() * 2 - 1;
    }
    this.cachedShortNoise = buf;
  }

  private applyBusGains(immediate = false): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.uiGain || !this.ambientGain || !this.sfxGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const setGain = (node: GainNode, val: number) => {
      if (immediate) {
        node.gain.setValueAtTime(val, now);
      } else {
        node.gain.setTargetAtTime(val, now, 0.04);
      }
    };

    const masterVal = this.muted || this.paused ? 0 : this.settings.master * 0.85;
    setGain(this.masterGain, masterVal);
    setGain(this.musicGain, this.settings.music * 0.45);
    setGain(this.uiGain, this.settings.ui * 0.78);
    setGain(this.ambientGain, this.settings.ambient * 0.72);
    setGain(this.sfxGain, this.settings.sfx * 0.82);
  }

  public unlock(): void {
    this.ensureContext();
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public setSettings(next: Partial<AudioSettings>): AudioSettings {
    this.settings = clampAudioSettings({ ...this.settings, ...next });
    saveAudioSettings(this.settings);
    this.applyBusGains(false);
    return { ...this.settings };
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.applyBusGains(false);
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.applyBusGains(false);
  }

  // --- Spatial Soundscape Lifecycle ---

  public configureBattleSoundscape(
    battle: Pick<BattleState, 'missionId' | 'width' | 'height' | 'theme' | 'weather' | 'obstacles'>,
    mapArtId: MapArtId,
    nightFactor = 0,
  ): void {
    this.soundscape.configureForBattle(battle, mapArtId, nightFactor);
    if (this.ctx && this.ambientGain) {
      this.soundscape.attach(this.ctx, this.ambientGain);
    }
  }

  public updateSpatialListener(
    dt: number,
    listenerPos: Vec3Like,
    listenerForward: Vec3Like,
    listenerRight: Vec3Like,
    isIndoors = false,
  ): void {
    this.soundscape.update(
      dt,
      listenerPos,
      listenerForward,
      listenerRight,
      isIndoors,
      this.muted,
      this.paused,
    );
  }

  public stopBattleSoundscape(): void {
    this.soundscape.stop();
  }

  public getSoundscapeSummary() {
    return this.soundscape.getDebugSummary();
  }

  /**
   * Helper: routes a one-shot SFX node through spatial panning & smooth distance
   * attenuation when a 3D world position is supplied.
   */
  private createSpatialSfxBus(
    worldPos?: Vec3Like,
    refDist = 12,
    maxDist = 105,
  ): { input: AudioNode; gainScale: number } | null {
    if (!this.ctx || !this.sfxGain) return null;
    if (!worldPos) {
      return { input: this.sfxGain, gainScale: 1.0 };
    }
    const listener = this.soundscape.getListenerState();
    const sp = computeSpatialAudioGainAndPan(
      worldPos,
      listener.pos,
      listener.fwd,
      listener.right,
      refDist,
      maxDist,
      1.15,
    );
    if (sp.gain <= 0.015) return null;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = sp.lowpassHz;
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = sp.pan;
    const gain = this.ctx.createGain();
    gain.gain.value = sp.gain;

    filter.connect(panner);
    panner.connect(gain);
    gain.connect(this.sfxGain);
    return { input: filter, gainScale: sp.gain };
  }

  // --- Procedural Orchestral Soundtrack ---

  public setMusicMode(nextMode: MusicMode): void {
    if (this.mode === nextMode) return;
    this.mode = nextMode;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (nextMode === 'silent') return;

    this.beatIndex = 0;
    const tempoMs = nextMode === 'battle' ? 375 : 540;
    this.stepTimer = window.setInterval(() => {
      if (this.muted || this.paused || this.settings.music <= 0.005 || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      this.scheduleBeat();
    }, tempoMs);
  }

  private scheduleBeat(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const now = ctx.currentTime;
    const b = this.beatIndex++;

    if (this.mode === 'chronicle') {
      const bassRoots = [146.83, 146.83, 116.54, 130.81, 146.83, 110.0, 116.54, 130.81];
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
      const bar = Math.floor(b / 4) % 8;
      const step = b % 4;
      const roots = [146.83, 146.83, 130.81, 130.81, 116.54, 130.81, 110.0, 146.83];
      const root = roots[bar];

      if (step === 0) {
        this.playTimpani(root * 0.5, 0.25, now);
      } else if (step === 2) {
        this.playTimpani(root * 0.75, 0.16, now);
      }
      if (step === 1 || step === 3) {
        this.playSnareTick(0.06, now);
      }

      const ostinatoMult = step === 0 ? 1 : step === 2 ? 1.5 : 1.189;
      this.playStaccatoString(root * ostinatoMult, 0.18, 0.12, now);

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

  // --- Interface (UI) SFX ---

  public playPageTurn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.uiGain || this.muted || this.settings.ui <= 0.005) return;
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
    gain.connect(this.uiGain);
    src.start(now);
  }

  public playStamp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.uiGain || this.muted || this.settings.ui <= 0.005) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.08);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.uiGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playTrophyUnlock(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.uiGain || this.muted || this.settings.ui <= 0.005) return;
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
      gain.connect(this.uiGain!);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  // --- Gameplay & Spatial Foley SFX (Footsteps, Cloth Rustle, Tank Tracks, Combat) ---

  public playFootstep(
    surface: FootstepSurfaceType,
    worldPos?: Vec3Like,
    intensity = 1.0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.cachedShortNoise || this.muted || this.paused || this.settings.sfx <= 0.005) {
      return;
    }
    const bus = this.createSpatialSfxBus(worldPos, 7.5, 42);
    if (!bus) return;

    const now = ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;
    const vol = Math.min(1.2, Math.max(0.25, intensity));

    // Noise burst component (surface texture grit/crunch/splash)
    const src = ctx.createBufferSource();
    src.buffer = this.cachedShortNoise;
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    let dur = 0.075;
    let bodyFreq = 115;
    let bodyGain = 0.12;
    let noiseGain = 0.18;

    switch (surface) {
      case 'cobble':
        bp.type = 'bandpass';
        bp.frequency.value = 1850 * pitchJitter;
        bp.Q.value = 1.8;
        dur = 0.055;
        bodyFreq = 165 * pitchJitter;
        bodyGain = 0.15;
        noiseGain = 0.2;
        break;
      case 'stone':
        bp.type = 'bandpass';
        bp.frequency.value = 1450 * pitchJitter;
        bp.Q.value = 1.4;
        dur = 0.065;
        bodyFreq = 140 * pitchJitter;
        bodyGain = 0.17;
        noiseGain = 0.18;
        break;
      case 'grass':
        bp.type = 'bandpass';
        bp.frequency.value = 2600 * pitchJitter;
        bp.Q.value = 0.9;
        dur = 0.095;
        bodyFreq = 85 * pitchJitter;
        bodyGain = 0.08;
        noiseGain = 0.16;
        break;
      case 'dirt':
        bp.type = 'bandpass';
        bp.frequency.value = 1150 * pitchJitter;
        bp.Q.value = 1.0;
        dur = 0.085;
        bodyFreq = 98 * pitchJitter;
        bodyGain = 0.11;
        noiseGain = 0.2;
        break;
      case 'snow':
        // Crisp high-mid crystalline snow crunch!
        bp.type = 'bandpass';
        bp.frequency.value = 2150 * pitchJitter;
        bp.Q.value = 2.4;
        dur = 0.11;
        bodyFreq = 92 * pitchJitter;
        bodyGain = 0.07;
        noiseGain = 0.26;
        break;
      case 'wood':
        // Hollow wooden plank knock
        bp.type = 'bandpass';
        bp.frequency.value = 620 * pitchJitter;
        bp.Q.value = 3.2;
        dur = 0.07;
        bodyFreq = 195 * pitchJitter;
        bodyGain = 0.24;
        noiseGain = 0.14;
        break;
      case 'metal':
        // Crisp metallic ring on factory catwalk / airship deck
        bp.type = 'bandpass';
        bp.frequency.value = 3100 * pitchJitter;
        bp.Q.value = 4.5;
        dur = 0.09;
        bodyFreq = 260 * pitchJitter;
        bodyGain = 0.2;
        noiseGain = 0.22;
        break;
      case 'water':
        // Wet splashy step on rain puddle / shallow brook
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1600 * pitchJitter, now);
        bp.frequency.exponentialRampToValueAtTime(3600 * pitchJitter, now + 0.12);
        bp.Q.value = 1.2;
        dur = 0.14;
        bodyFreq = 120 * pitchJitter;
        bodyGain = 0.08;
        noiseGain = 0.28;
        break;
    }

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(noiseGain * vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(bus.input);
    src.start(now, Math.random() * 0.2, dur + 0.02);

    // Heel thud / resonant body impulse
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = surface === 'metal' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(bodyFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, bodyFreq * 0.48), now + dur);
    og.gain.setValueAtTime(bodyGain * vol, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(og);
    og.connect(bus.input);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playClothRustle(worldPos?: Vec3Like, intensity = 0.7): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.cachedShortNoise || this.muted || this.paused || this.settings.sfx <= 0.005) {
      return;
    }
    const bus = this.createSpatialSfxBus(worldPos, 6.0, 28);
    if (!bus) return;

    const now = ctx.currentTime;
    const dur = 0.12 + Math.random() * 0.05;
    const src = ctx.createBufferSource();
    src.buffer = this.cachedShortNoise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2400 + Math.random() * 700, now);
    hp.frequency.linearRampToValueAtTime(3400 + Math.random() * 500, now + dur);
    hp.Q.value = 1.6;

    const g = ctx.createGain();
    const vol = Math.min(1.0, Math.max(0.15, intensity)) * 0.085;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(hp);
    hp.connect(g);
    g.connect(bus.input);
    src.start(now, Math.random() * 0.2, dur + 0.02);
  }

  public playTankTrackStep(worldPos?: Vec3Like, intensity = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.cachedShortNoise || this.muted || this.paused || this.settings.sfx <= 0.005) {
      return;
    }
    const bus = this.createSpatialSfxBus(worldPos, 14, 72);
    if (!bus) return;

    const now = ctx.currentTime;
    const vol = Math.min(1.2, Math.max(0.3, intensity));

    // Metallic track link clank
    const src = ctx.createBufferSource();
    src.buffer = this.cachedShortNoise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 920 + Math.random() * 240;
    bp.Q.value = 3.0;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.14 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(bus.input);
    src.start(now, Math.random() * 0.2, 0.11);

    // Diesel engine / heavy hull low rumble pulse
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58 + Math.random() * 12, now);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 160;
    og.gain.setValueAtTime(0.16 * vol, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(lp);
    lp.connect(og);
    og.connect(bus.input);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playGunshot(heavy: boolean, worldPos?: Vec3Like): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted || this.settings.sfx <= 0.005) return;
    const bus = this.createSpatialSfxBus(worldPos, heavy ? 28 : 18, heavy ? 160 : 120);
    if (!bus) return;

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
    gain.connect(bus.input);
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
      sg.connect(bus.input);
      sub.start(now);
      sub.stop(now + 0.38);
    }
  }

  public playPotentialChime(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted || this.settings.sfx <= 0.005) return;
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
    if (!ctx || !this.sfxGain || this.muted || this.settings.sfx <= 0.005) return;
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
    if (!ctx || !this.sfxGain || this.muted || this.settings.sfx <= 0.005) return;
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
    if (!ctx || !this.sfxGain || this.muted || this.settings.sfx <= 0.005) return;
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
}

export const audioEngine = new TacticalAudioEngine();
