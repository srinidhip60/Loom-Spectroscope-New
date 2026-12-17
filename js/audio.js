((LS) => {
  'use strict';

  /**
   * Procedural Web Audio API synthesizer for Loom Spectroscope.
   * Supports independent Sound Effects (SFX), Ambient Music pad,
   * Master / SFX / Music volume controls, and safe browser autoplay unlock.
   */
  class AudioEngine {
    constructor() {
      this.soundEnabled = false;
      this.musicEnabled = false;
      this.masterVolume = 0.85;
      this.soundVolume = 0.9;
      this.musicVolume = 0.6;
      this.ctx = null;
      this._musicNodes = null;
    }

    /** Backwards-compatible alias for soundEnabled. */
    get enabled() {
      return this.soundEnabled;
    }

    set enabled(val) {
      this.soundEnabled = Boolean(val);
    }

    _ensureContext() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }

      try {
        this.ctx = new AudioCtx();
      } catch (_err) {
        this.ctx = null;
      }
      return this.ctx;
    }

    /**
     * Called on user interaction to unlock Web Audio and resume ambient music if enabled.
     */
    unlock() {
      const ctx = this._ensureContext();
      if (ctx && this.musicEnabled && !this._musicNodes) {
        this._startMusicPad();
      }
    }

    setSoundEnabled(next) {
      this.soundEnabled = Boolean(next);
      if (this.soundEnabled) {
        this._ensureContext();
        this.playSpectralChime(3, 0.08);
      }
      return this.soundEnabled;
    }

    toggleSound() {
      return this.setSoundEnabled(!this.soundEnabled);
    }

    setEnabled(next) {
      return this.setSoundEnabled(next);
    }

    toggle() {
      return this.toggleSound();
    }

    setMusicEnabled(next, skipUnlock = false) {
      this.musicEnabled = Boolean(next);
      if (this.musicEnabled) {
        if (!skipUnlock) {
          this._ensureContext();
          this._startMusicPad();
        }
      } else {
        this._stopMusicPad();
      }
      return this.musicEnabled;
    }

    toggleMusic() {
      return this.setMusicEnabled(!this.musicEnabled);
    }

    setMasterVolume(volume) {
      this.masterVolume = Math.max(0, Math.min(1, Number(volume)));
      this._updateMusicGain();
      return this.masterVolume;
    }

    setSoundVolume(volume) {
      this.soundVolume = Math.max(0, Math.min(1, Number(volume)));
      return this.soundVolume;
    }

    setMusicVolume(volume) {
      this.musicVolume = Math.max(0, Math.min(1, Number(volume)));
      this._updateMusicGain();
      return this.musicVolume;
    }

    _effectiveSfxGain(baseVolume) {
      return Math.max(0.0001, baseVolume * this.masterVolume * this.soundVolume);
    }

    _effectiveMusicGain() {
      return Math.max(0.0001, 0.055 * this.masterVolume * this.musicVolume);
    }

    _startMusicPad() {
      if (!this.musicEnabled || this._musicNodes) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      try {
        const masterGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, ctx.currentTime);

        const targetGain = this._effectiveMusicGain();
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        masterGain.gain.exponentialRampToValueAtTime(targetGain, ctx.currentTime + 1.2);

        // Warm starlit fifths + ninth chord (A2, E3, B3)
        const freqs = [110.0, 164.81, 246.94];
        const oscs = freqs.map((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f, ctx.currentTime);

          const voiceGain = ctx.createGain();
          voiceGain.gain.setValueAtTime(idx === 0 ? 0.5 : 0.25, ctx.currentTime);
          osc.connect(voiceGain);
          voiceGain.connect(filter);
          osc.start();
          return osc;
        });

        // Slow LFO breathing modulation on filter cutoff
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.14, ctx.currentTime);
        lfoGain.gain.setValueAtTime(160, ctx.currentTime);
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();

        filter.connect(masterGain);
        masterGain.connect(ctx.destination);

        this._musicNodes = { oscs, lfo, masterGain, filter };
      } catch (_err) {
        this._musicNodes = null;
      }
    }

    _updateMusicGain() {
      if (!this._musicNodes || !this.ctx) return;
      const now = this.ctx.currentTime;
      const g = this._musicNodes.masterGain.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(
        this.musicEnabled ? this._effectiveMusicGain() : 0.0001,
        now,
        0.08
      );
    }

    _stopMusicPad() {
      if (!this._musicNodes) return;
      const nodes = this._musicNodes;
      this._musicNodes = null;

      try {
        const now = this.ctx ? this.ctx.currentTime : 0;
        nodes.masterGain.gain.cancelScheduledValues(now);
        nodes.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
        setTimeout(() => {
          try {
            nodes.oscs.forEach((o) => o.stop());
            nodes.lfo.stop();
            nodes.masterGain.disconnect();
          } catch (_e) {
            // Ignore cleanup errors
          }
        }, 280);
      } catch (_err) {
        // Ignore cleanup errors
      }
    }

    /**
     * Play a crystalline harmonic tone tuned to a spectral band index.
     * @param {number} bandIndex
     * @param {number} [volume=0.11]
     */
    playSpectralChime(bandIndex, volume = 0.11) {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const band = bands[((bandIndex % bands.length) + bands.length) % bands.length];
      const now = ctx.currentTime;

      const oscMain = ctx.createOscillator();
      const oscHarmonic = ctx.createOscillator();
      const gain = ctx.createGain();

      oscMain.type = 'sine';
      oscMain.frequency.setValueAtTime(band.freqHz, now);

      oscHarmonic.type = 'triangle';
      oscHarmonic.frequency.setValueAtTime(band.freqHz * 2, now);

      const effectiveVol = this._effectiveSfxGain(volume);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(effectiveVol, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

      const harmonicGain = ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.22, now);

      oscMain.connect(gain);
      oscHarmonic.connect(harmonicGain);
      harmonicGain.connect(gain);
      gain.connect(ctx.destination);

      oscMain.start(now);
      oscHarmonic.start(now);
      oscMain.stop(now + 0.8);
      oscHarmonic.stop(now + 0.8);
    }

    /**
     * Play a crisp spectral prism emission sweep when launching a light band.
     * @param {number} bandIndex
     */
    playLaunch(bandIndex) {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const band = bands[((bandIndex % bands.length) + bands.length) % bands.length];
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(band.freqHz * 0.78, now);
      osc.frequency.exponentialRampToValueAtTime(band.freqHz * 1.18, now + 0.14);

      const vol = this._effectiveSfxGain(0.11);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    /**
     * Play a glassy crystal ping pitched higher on consecutive angled rebounds.
     * @param {number} bandIndex
     * @param {number} [bounceCount=1]
     */
    playReflect(bandIndex, bounceCount = 1) {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const band = bands[((bandIndex % bands.length) + bands.length) % bands.length];
      const now = ctx.currentTime;
      const multiplier = 1 + Math.min(4, Math.max(0, bounceCount - 1)) * 0.15;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(band.freqHz * 1.25 * multiplier, now);
      osc.frequency.exponentialRampToValueAtTime(band.freqHz * 1.5 * multiplier, now + 0.09);

      const vol = this._effectiveSfxGain(0.095);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    /**
     * Play a descending harmonic cadence when all level attempts are exhausted.
     */
    playLevelFailure() {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const notes = [261.63, 220.0, 174.61];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.12;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.88, start + 0.26);

        const vol = this._effectiveSfxGain(0.11);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    }

    /**
     * Play an antique-gold twin chime when unlocking an achievement badge.
     */
    playAchievement() {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const notes = [587.33, 880.0, 1174.66];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        const vol = this._effectiveSfxGain(0.09);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.58);
      });
    }

    /**
     * Play a soft wooden loom shuttle click.
     */
    playShuttleClick() {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.08);

      const effectiveVol = this._effectiveSfxGain(0.09);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(effectiveVol, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    /**
     * Play a delicate antique-bell tick when hovering or focusing UI controls.
     */
    playMenuHover() {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.05);

      const vol = this._effectiveSfxGain(0.032);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    /**
     * Play a rising crystalline chime when a lock absorbs a matching ray.
     */
    playLockMatch(bandIndex, progressRatio = 0.5) {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const band = bands[((bandIndex % bands.length) + bands.length) % bands.length];
      const now = ctx.currentTime;
      const pitchBoost = 1 + progressRatio * 0.25;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(band.freqHz * pitchBoost, now);
      osc.frequency.exponentialRampToValueAtTime(band.freqHz * pitchBoost * 1.5, now + 0.18);

      const vol = this._effectiveSfxGain(0.14);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    }

    /**
     * Play a luminous 3-note triad arpeggio when an elemental lock unlocks.
     */
    playLockUnlock(bandIndex) {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const band = bands[((bandIndex % bands.length) + bands.length) % bands.length];
      const now = ctx.currentTime;
      const ratios = [1, 1.25, 1.5];

      ratios.forEach((ratio, idx) => {
        const start = now + idx * 0.075;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = idx === 2 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(band.freqHz * ratio, start);

        const vol = this._effectiveSfxGain(0.12);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.75);
      });
    }

    /**
     * Play a warm celebratory chord when all elemental locks in a level unlock.
     */
    playChapterComplete() {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const notes = [261.63, 329.63, 392.0, 523.25];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        const vol = this._effectiveSfxGain(0.11);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.15);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1.2);
      });
    }

    /**
     * Play a low muted dissonance when a ray hits the wrong elemental lock.
     */
    playMismatch() {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(98, now + 0.18);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);

      const vol = this._effectiveSfxGain(0.08);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    /**
     * Play a sharp electric snap & dissonant drop when a band strikes a tangled warp.
     */
    playHazardHit() {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(240, now);
      osc1.frequency.exponentialRampToValueAtTime(72, now + 0.28);

      osc2.type = 'square';
      osc2.frequency.setValueAtTime(175, now);
      osc2.frequency.exponentialRampToValueAtTime(58, now + 0.28);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(780, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.28);

      const vol = this._effectiveSfxGain(0.12);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.34);
      osc2.stop(now + 0.34);
    }

    /**
     * Harmonic multi-tone swell for Elemental Resonance (Level 4).
     */
    playComboResonance() {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const now = ctx.currentTime;
      const vol = this._effectiveSfxGain(0.08);
      for (let i = 0; i < bands.length; i += 1) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + i * 0.08;
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(bands[i].freqHz, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol, start + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1.2);
      }
    }

    /**
     * Ascending 5-band crystal arpeggio + grand celestial chord for Level 5 Finale.
     */
    playGrandFinale() {
      if (!this.soundEnabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const now = ctx.currentTime;
      const vol = this._effectiveSfxGain(0.09);

      // Rising 5-wavelength chimes
      for (let i = 0; i < bands.length; i += 1) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + i * 0.14;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bands[i].freqHz, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol, start + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1.6);
      }

      // Warm sustained octave crown chord after Stage 1 -> Stage 2 boom
      const chordFreqs = [261.63, 392.0, 523.25, 659.25, 783.99];
      for (const f of chordFreqs) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + 1.15;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol * 0.72, start + 0.18);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 2.35);
      }
    }
  }

  LS.AudioEngine = AudioEngine;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
