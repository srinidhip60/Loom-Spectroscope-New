((LS) => {
  'use strict';

  /**
   * Main game bootstrap and engine controller for Loom Spectroscope.
   * Coordinates responsive HiDPI Canvas scaling, requestAnimationFrame loop,
   * state management, assets, input, and HUD controls.
   */
  class LoomSpectroscopeGame {
    constructor(canvas) {
      if (!canvas) {
        throw new Error('Canvas element #game-canvas not found.');
      }

      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      if (!this.ctx) {
        throw new Error('Unable to initialize 2D rendering context.');
      }

      this.virtualWidth = LS.CONFIG.VIRTUAL_WIDTH;
      this.virtualHeight = LS.CONFIG.VIRTUAL_HEIGHT;
      this.dpr = 1;
      this.scaleX = 1;
      this.scaleY = 1;

      this.session = {
        activeBandIndex: 3, // Start attuned to Skyline Strand (480 nm)
        reducedParticles: false,
        currentLevelNumber: 1,
        unlockedLevelMax: 1,
        completedLevels: new Set()
      };
      this._storageKey = 'loom_spectroscope_progress_v1';
      this._loadProgress();

      this.assets = new LS.AssetManager();
      this.assets.registerImage('crest', 'assets/images/spectroscope-crest.svg');
      this.assets.registerImage('spool', 'assets/images/spectral-spool.svg');

      this.audio = new LS.AudioEngine();
      this.input = new LS.InputManager(this.canvas, this.virtualWidth, this.virtualHeight);
      this.mainMenu = new LS.MainMenuView(this.virtualWidth, this.virtualHeight);
      this.levelSelect = new LS.LevelSelectView(this.virtualWidth, this.virtualHeight);
      this.howToPlay = new LS.HowToPlayView(this.virtualWidth, this.virtualHeight);
      this.loft = new LS.LoftBackground(this.virtualWidth, this.virtualHeight);

      this.states = new LS.StateManager(this);
      this.states.register('boot', new LS.STATES.BootState());
      this.states.register('title', new LS.STATES.TitleState());
      this.states.register('levelSelect', new LS.STATES.LevelSelectState());
      this.states.register('howToPlay', new LS.STATES.HowToPlayState());
      this.states.register('loft', new LS.STATES.LoftState());
      this.states.register('spectroscope', new LS.STATES.SpectroscopeState());
      this.states.register('pause', new LS.STATES.PauseState());

      this.showTelemetry = false;
      this.metrics = {
        fps: 60,
        frameTimeMs: 16.6,
        _accumTime: 0,
        _accumFrames: 0
      };

      this._rafId = null;
      this._lastTimestamp = 0;
      this._running = false;
      this._currentCursor = 'default';

      this._handleResize = this._resizeCanvas.bind(this);
      this._handleFrame = this._loop.bind(this);

      this._bindResponsiveScaling();
      this._bindDomControls();
    }

    _bindResponsiveScaling() {
      this._resizeCanvas();
      window.addEventListener('resize', this._handleResize);

      if (typeof ResizeObserver === 'function' && this.canvas.parentElement) {
        this._resizeObserver = new ResizeObserver(this._handleResize);
        this._resizeObserver.observe(this.canvas.parentElement);
      }
    }

    _resizeCanvas() {
      const rect = this.canvas.getBoundingClientRect();
      const cssWidth = Math.max(320, Math.round(rect.width || this.virtualWidth));
      const cssHeight = Math.max(180, Math.round(rect.height || this.virtualHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, LS.CONFIG.MAX_DPR);

      const pixelWidth = Math.round(cssWidth * dpr);
      const pixelHeight = Math.round(cssHeight * dpr);

      if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
        this.canvas.width = pixelWidth;
        this.canvas.height = pixelHeight;
      }

      this.dpr = dpr;
      this.scaleX = pixelWidth / this.virtualWidth;
      this.scaleY = pixelHeight / this.virtualHeight;
    }

    _bindDomControls() {
      const audioBtn = document.getElementById('btn-audio');
      const debugBtn = document.getElementById('btn-debug');
      const fullscreenBtn = document.getElementById('btn-fullscreen');

      if (audioBtn) {
        audioBtn.addEventListener('click', () => {
          this.audio.toggle();
          this.syncDomControls();
        });
      }

      if (debugBtn) {
        debugBtn.addEventListener('click', () => {
          this.showTelemetry = !this.showTelemetry;
          this.syncDomControls();
        });
      }

      if (fullscreenBtn) {
        fullscreenBtn.addEventListener('click', () => {
          this.toggleFullscreen();
        });
      }

      this.syncDomControls();
    }

    syncDomControls() {
      const audioBtn = document.getElementById('btn-audio');
      const debugBtn = document.getElementById('btn-debug');

      if (audioBtn) {
        audioBtn.textContent = this.audio.enabled ? 'Audio: On' : 'Audio: Off';
        audioBtn.setAttribute('aria-pressed', String(this.audio.enabled));
      }

      if (debugBtn) {
        debugBtn.setAttribute('aria-pressed', String(this.showTelemetry));
      }
    }

    _loadProgress() {
      try {
        const raw = window.localStorage.getItem(this._storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (typeof parsed.unlockedLevelMax === 'number') {
          this.session.unlockedLevelMax = Math.max(
            1,
            Math.min(LS.CONFIG.LEVELS.length, parsed.unlockedLevelMax)
          );
        }
        if (Array.isArray(parsed.completedLevels)) {
          this.session.completedLevels = new Set(
            parsed.completedLevels.filter(
              (n) => typeof n === 'number' && n >= 1 && n <= LS.CONFIG.LEVELS.length
            )
          );
        }
      } catch (_err) {
        // Ignore storage errors in restricted contexts
      }
    }

    _saveProgress() {
      try {
        const payload = {
          unlockedLevelMax: this.session.unlockedLevelMax,
          completedLevels: Array.from(this.session.completedLevels)
        };
        window.localStorage.setItem(this._storageKey, JSON.stringify(payload));
      } catch (_err) {
        // Ignore storage errors in restricted contexts
      }
    }

    getCurrentLevel() {
      const idx = Math.max(
        0,
        Math.min(LS.CONFIG.LEVELS.length - 1, (this.session.currentLevelNumber || 1) - 1)
      );
      return LS.CONFIG.LEVELS[idx];
    }

    isLevelUnlocked(levelNumber) {
      return levelNumber >= 1 && levelNumber <= this.session.unlockedLevelMax;
    }

    isLevelCompleted(levelNumber) {
      return this.session.completedLevels.has(levelNumber);
    }

    startLevel(levelNumber) {
      if (!this.isLevelUnlocked(levelNumber)) return;
      this.session.currentLevelNumber = levelNumber;
      const lvl = this.getCurrentLevel();
      const bandCount = LS.CONFIG.SPECTRAL_BANDS.length;
      if (!this.isLevelCompleted(levelNumber)) {
        this.session.activeBandIndex = (lvl.targetBandIndex + 2) % bandCount;
      } else {
        this.session.activeBandIndex = lvl.targetBandIndex;
      }
      this.audio.playSpectralChime(this.session.activeBandIndex, 0.12);
      this.states.change('loft');
    }

    completeLevel(levelNumber) {
      this.session.completedLevels.add(levelNumber);
      if (levelNumber >= this.session.unlockedLevelMax) {
        this.session.unlockedLevelMax = Math.min(LS.CONFIG.LEVELS.length, levelNumber + 1);
      }
      this._saveProgress();
    }

    resetProgress() {
      this.session.currentLevelNumber = 1;
      this.session.unlockedLevelMax = 1;
      this.session.completedLevels.clear();
      this._saveProgress();
    }

    toggleFullscreen() {
      const shell = document.querySelector('.stage-shell') || this.canvas;
      if (!document.fullscreenElement) {
        if (shell.requestFullscreen) {
          shell.requestFullscreen().catch(() => {});
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }

    setCursor(cursor) {
      if (this._currentCursor !== cursor) {
        this._currentCursor = cursor;
        this.canvas.style.cursor = cursor;
      }
    }

    start() {
      if (this._running) return;
      this._running = true;
      this.states.change('boot');
      this._lastTimestamp = performance.now();
      this._rafId = window.requestAnimationFrame(this._handleFrame);
    }

    stop() {
      this._running = false;
      if (this._rafId !== null) {
        window.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
    }

    _loop(timestamp) {
      if (!this._running) return;

      const rawDt = (timestamp - this._lastTimestamp) / 1000;
      this._lastTimestamp = timestamp;
      const dt = Math.max(0, Math.min(LS.CONFIG.MAX_DT, rawDt));

      this._updateMetrics(rawDt);
      this._update(dt);
      this._render();

      this._rafId = window.requestAnimationFrame(this._handleFrame);
    }

    _updateMetrics(rawDt) {
      this.metrics._accumTime += rawDt;
      this.metrics._accumFrames += 1;
      if (this.metrics._accumTime >= 0.5) {
        this.metrics.fps = Math.round(this.metrics._accumFrames / this.metrics._accumTime);
        this.metrics.frameTimeMs = Number(((this.metrics._accumTime / this.metrics._accumFrames) * 1000).toFixed(1));
        this.metrics._accumTime = 0;
        this.metrics._accumFrames = 0;
      }
    }

    _update(dt) {
      this.input.beginFrame();

      // Global shortcut keys
      const allowKeyD =
        this.states.currentName === 'title' ||
        this.states.currentName === 'loft' ||
        this.states.currentName === 'pause';
      if (this.input.wasKeyPressed('F3') || (allowKeyD && this.input.wasKeyPressed('KeyD'))) {
        this.showTelemetry = !this.showTelemetry;
        this.syncDomControls();
      }
      if (this.input.wasKeyPressed('KeyM')) {
        this.audio.toggle();
        this.syncDomControls();
      }
      if (this.input.wasKeyPressed('KeyF')) {
        this.toggleFullscreen();
      }

      this.states.update(dt);
      this.input.endFrame();
    }

    _render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);
      ctx.clearRect(0, 0, this.virtualWidth, this.virtualHeight);

      this.states.render(ctx);

      if (this.showTelemetry) {
        this._renderTelemetry(ctx);
      }
      ctx.restore();
    }

    _renderTelemetry(ctx) {
      const lines = [
        `State: ${this.states.currentName}`,
        `FPS: ${this.metrics.fps} (${this.metrics.frameTimeMs} ms)`,
        `Canvas: ${this.canvas.width}x${this.canvas.height} (DPR ${this.dpr})`,
        `Pointer: ${Math.round(this.input.pointer.x)}, ${Math.round(this.input.pointer.y)}`
      ];

      ctx.save();
      ctx.fillStyle = 'rgba(10, 8, 22, 0.84)';
      ctx.strokeStyle = 'rgba(114, 230, 255, 0.5)';
      ctx.lineWidth = 1;
      ctx.fillRect(18, 594, 290, 96);
      ctx.strokeRect(18, 594, 290, 96);

      ctx.font = `500 12px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = '#9ef3ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (let i = 0; i < lines.length; i += 1) {
        ctx.fillText(lines[i], 30, 606 + i * 20);
      }
      ctx.restore();
    }
  }

  LS.LoomSpectroscopeGame = LoomSpectroscopeGame;

  window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas');
    const game = new LoomSpectroscopeGame(canvas);
    LS.instance = game;
    game.start();
  });
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
