((LS) => {
  'use strict';

  /**
   * Procedural Web Audio API sound synthesizer for loom chimes and UI feedback.
   * Starts muted by default and unlocks safely on user interaction.
   */
  class AudioEngine {
    constructor() {
      this.enabled = false;
      this.masterVolume = 0.85;
      this.ctx = null;
    }

    setMasterVolume(volume) {
      this.masterVolume = Math.max(0.1, Math.min(1, Number(volume) || 0.85));
      return this.masterVolume;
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

    setEnabled(next) {
      this.enabled = Boolean(next);
      if (this.enabled) {
        this._ensureContext();
        this.playSpectralChime(3, 0.08);
      }
      return this.enabled;
    }

    toggle() {
      return this.setEnabled(!this.enabled);
    }

    /**
     * Play a crystalline harmonic tone tuned to a spectral band index.
     * @param {number} bandIndex
     * @param {number} [volume=0.11]
     */
    playSpectralChime(bandIndex, volume = 0.11) {
      if (!this.enabled) return;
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

      const effectiveVol = Math.max(0.001, volume * this.masterVolume);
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
     * Play a soft wooden loom shuttle click.
     */
    playShuttleClick() {
      if (!this.enabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.08);

      const effectiveVol = Math.max(0.001, 0.09 * this.masterVolume);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(effectiveVol, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    /**
     * Play a delicate antique-bell tick when hovering or focusing menu buttons.
     */
    playMenuHover() {
      if (!this.enabled) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.05);

      const vol = Math.max(0.001, 0.032 * this.masterVolume);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  }

  LS.AudioEngine = AudioEngine;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
