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
        activeBandIndex: 1, // Start attuned to Saffron Weft (590 nm) for Level 1
        reducedParticles: false,
        currentLevelNumber: 1,
        unlockedLevelMax: 1,
        completedLevels: new Set(),
        levelStars: {},
        levelHighScores: {},
        bestTimes: {},
        unlockedAchievements: new Set(),
        achievementToasts: [],
        score: 0,
        attempts: 0,
        levelAttempts: 0,
        levelElapsedSec: 0,
        levelMismatches: 0,
        levelWarpHits: 0,
        levelResonancePoints: 0,
        maxAttempts: 6,
        attemptsRemaining: 6,
        lastVictoryBreakdown: null
      };
      this._storageKey = 'loom_spectroscope_progress_v1';
      this._settingsKey = 'loom_spectroscope_settings_v1';

      this.assets = new LS.AssetManager();
      this.assets.registerImage('crest', 'assets/images/spectroscope-crest.svg');
      this.assets.registerImage('spool', 'assets/images/spectral-spool.svg');

      this.audio = new LS.AudioEngine();
      this.input = new LS.InputManager(this.canvas, this.virtualWidth, this.virtualHeight);
      this.mainMenu = new LS.MainMenuView(this.virtualWidth, this.virtualHeight);
      this.levelSelect = new LS.LevelSelectView(this.virtualWidth, this.virtualHeight);
      this.howToPlay = new LS.HowToPlayView(this.virtualWidth, this.virtualHeight);
      this.settingsPanel = new LS.SettingsPanel(this.virtualWidth, this.virtualHeight);
      this.hud = new LS.GameHUD(this.virtualWidth);
      this.spectroscopeSystem = new LS.SpectroscopeSystem(this.virtualWidth, this.virtualHeight);
      this.grandEnding = new LS.GrandEndingView(this.virtualWidth, this.virtualHeight);
      this.loft = new LS.LoftBackground(this.virtualWidth, this.virtualHeight);

      this.showTelemetry = false;
      this._loadProgress();
      this._loadSettings();

      this.states = new LS.StateManager(this);
      this.states.register('boot', new LS.STATES.BootState());
      this.states.register('title', new LS.STATES.TitleState());
      this.states.register('levelSelect', new LS.STATES.LevelSelectState());
      this.states.register('howToPlay', new LS.STATES.HowToPlayState());
      this.states.register('loft', new LS.STATES.LoftState());
      this.states.register('spectroscope', new LS.STATES.SpectroscopeState());
      this.states.register('pause', new LS.STATES.PauseState());
      this.states.register('ending', new LS.STATES.EndingState());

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
      const musicBtn = document.getElementById('btn-music');
      const settingsBtn = document.getElementById('btn-settings');
      const debugBtn = document.getElementById('btn-debug');
      const fullscreenBtn = document.getElementById('btn-fullscreen');

      if (audioBtn) {
        audioBtn.addEventListener('click', () => {
          this.audio.toggleSound();
          this.saveSettings();
          this.syncDomControls();
          audioBtn.blur();
          this.canvas.focus();
        });
      }

      if (musicBtn) {
        musicBtn.addEventListener('click', () => {
          this.audio.toggleMusic();
          this.saveSettings();
          this.syncDomControls();
          musicBtn.blur();
          this.canvas.focus();
        });
      }

      if (settingsBtn) {
        settingsBtn.addEventListener('click', () => {
          this.audio.unlock();
          this.audio.playShuttleClick();
          this.settingsPanel.toggle();
          settingsBtn.blur();
          this.canvas.focus();
        });
      }

      if (debugBtn) {
        debugBtn.addEventListener('click', () => {
          this.showTelemetry = !this.showTelemetry;
          this.saveSettings();
          this.syncDomControls();
          debugBtn.blur();
          this.canvas.focus();
        });
      }

      if (fullscreenBtn) {
        fullscreenBtn.addEventListener('click', () => {
          this.toggleFullscreen();
          fullscreenBtn.blur();
          this.canvas.focus();
        });
      }

      this.syncDomControls();
    }

    syncDomControls() {
      const audioBtn = document.getElementById('btn-audio');
      const musicBtn = document.getElementById('btn-music');
      const debugBtn = document.getElementById('btn-debug');

      if (audioBtn) {
        audioBtn.textContent = this.audio.soundEnabled ? 'Sound: On' : 'Sound: Off';
        audioBtn.setAttribute('aria-pressed', String(this.audio.soundEnabled));
      }

      if (musicBtn) {
        musicBtn.textContent = this.audio.musicEnabled ? 'Music: On' : 'Music: Off';
        musicBtn.setAttribute('aria-pressed', String(this.audio.musicEnabled));
      }

      if (debugBtn) {
        debugBtn.setAttribute('aria-pressed', String(this.showTelemetry));
      }
    }

    _loadSettings() {
      try {
        const raw = window.localStorage.getItem(this._settingsKey);
        if (!raw) return;
        const parsed = JSON.parse(raw);

        if (typeof parsed.masterVolume === 'number') {
          this.audio.setMasterVolume(parsed.masterVolume);
        }
        if (typeof parsed.soundVolume === 'number') {
          this.audio.setSoundVolume(parsed.soundVolume);
        }
        if (typeof parsed.musicVolume === 'number') {
          this.audio.setMusicVolume(parsed.musicVolume);
        }
        if (typeof parsed.soundEnabled === 'boolean') {
          this.audio.soundEnabled = parsed.soundEnabled;
        }
        if (typeof parsed.musicEnabled === 'boolean') {
          this.audio.setMusicEnabled(parsed.musicEnabled, true);
        }
        if (typeof parsed.reducedParticles === 'boolean') {
          this.session.reducedParticles = parsed.reducedParticles;
        }
        if (typeof parsed.showTelemetry === 'boolean') {
          this.showTelemetry = parsed.showTelemetry;
        }
      } catch (_err) {
        // Ignore storage errors in restricted contexts
      }
    }

    saveSettings() {
      try {
        const payload = {
          soundEnabled: this.audio.soundEnabled,
          musicEnabled: this.audio.musicEnabled,
          masterVolume: this.audio.masterVolume,
          soundVolume: this.audio.soundVolume,
          musicVolume: this.audio.musicVolume,
          reducedParticles: this.session.reducedParticles,
          showTelemetry: this.showTelemetry
        };
        window.localStorage.setItem(this._settingsKey, JSON.stringify(payload));
      } catch (_err) {
        // Ignore storage errors in restricted contexts
      }
    }

    _loadProgress() {
      try {
        const raw = window.localStorage.getItem(this._storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.completedLevels)) {
          this.session.completedLevels = new Set(
            parsed.completedLevels.filter(
              (n) => typeof n === 'number' && n >= 1 && n <= LS.CONFIG.LEVELS.length
            )
          );
        }
        // Sequential unlock rule: Level 1 always unlocked; Level N+1 requires Level N completed
        let sequentialMax = 1;
        while (
          sequentialMax < LS.CONFIG.LEVELS.length &&
          this.session.completedLevels.has(sequentialMax)
        ) {
          sequentialMax += 1;
        }
        if (typeof parsed.unlockedLevelMax === 'number') {
          this.session.unlockedLevelMax = Math.max(
            1,
            Math.min(sequentialMax, Math.floor(parsed.unlockedLevelMax))
          );
          if (this.session.completedLevels.has(sequentialMax - 1)) {
            this.session.unlockedLevelMax = sequentialMax;
          }
        } else {
          this.session.unlockedLevelMax = sequentialMax;
        }

        if (parsed.levelStars && typeof parsed.levelStars === 'object') {
          for (const lvl of LS.CONFIG.LEVELS) {
            const val = Number(parsed.levelStars[lvl.number]);
            if (Number.isFinite(val) && val >= 0) {
              this.session.levelStars[lvl.number] = Math.max(0, Math.min(3, Math.floor(val)));
            }
          }
        }

        if (parsed.levelHighScores && typeof parsed.levelHighScores === 'object') {
          for (const lvl of LS.CONFIG.LEVELS) {
            const val = Number(parsed.levelHighScores[lvl.number]);
            if (Number.isFinite(val) && val >= 0) {
              this.session.levelHighScores[lvl.number] = Math.floor(val);
            }
          }
        }

        if (parsed.bestTimes && typeof parsed.bestTimes === 'object') {
          for (const lvl of LS.CONFIG.LEVELS) {
            const val = Number(parsed.bestTimes[lvl.number]);
            if (Number.isFinite(val) && val > 0) {
              this.session.bestTimes[lvl.number] = Math.round(val);
            }
          }
        }

        if (Array.isArray(parsed.achievements)) {
          const validIds = new Set((LS.CONFIG.ACHIEVEMENTS || []).map((a) => a.id));
          this.session.unlockedAchievements = new Set(
            parsed.achievements.filter((id) => typeof id === 'string' && validIds.has(id))
          );
        }

        if (typeof parsed.currentLevelNumber === 'number') {
          const restored = Math.max(1, Math.min(this.session.unlockedLevelMax, Math.floor(parsed.currentLevelNumber)));
          this.session.currentLevelNumber = restored;
          const restoredLvl = this.getCurrentLevel();
          this.session.maxAttempts = restoredLvl.maxAttempts || 6;
          this.session.attemptsRemaining = this.session.maxAttempts;
          this.session.activeBandIndex = restoredLvl.targetBandIndex;
        }

        const highScoreSum = this.getSavedTotalScore();
        if (highScoreSum > 0) {
          this.session.score = highScoreSum;
        } else if (typeof parsed.score === 'number' && parsed.score >= 0) {
          this.session.score = Math.floor(parsed.score);
        }
        if (typeof parsed.attempts === 'number' && parsed.attempts >= 0) {
          this.session.attempts = Math.floor(parsed.attempts);
        }
      } catch (_err) {
        // Ignore storage errors in restricted contexts
      }
    }

    _saveProgress() {
      try {
        const highScoreSum = this.getSavedTotalScore();
        const persistedScore = highScoreSum > 0 || this.session.completedLevels.size > 0
          ? highScoreSum
          : this.session.score;
        const payload = {
          currentLevelNumber: this.session.currentLevelNumber,
          unlockedLevelMax: this.session.unlockedLevelMax,
          completedLevels: Array.from(this.session.completedLevels).sort((a, b) => a - b),
          levelStars: this.session.levelStars,
          levelHighScores: this.session.levelHighScores,
          bestTimes: this.session.bestTimes,
          achievements: Array.from(this.session.unlockedAchievements),
          score: persistedScore,
          attempts: this.session.attempts
        };
        window.localStorage.setItem(this._storageKey, JSON.stringify(payload));
      } catch (_err) {
        // Ignore storage errors in restricted contexts
      }
    }

    hasAchievement(id) {
      return this.session.unlockedAchievements.has(id);
    }

    getUnlockedAchievementsCount() {
      return this.session.unlockedAchievements.size;
    }

    getBestTime(levelNumber) {
      return this.session.bestTimes[levelNumber] || 0;
    }

    unlockAchievement(id) {
      if (this.session.unlockedAchievements.has(id)) return false;
      const def = (LS.CONFIG.ACHIEVEMENTS || []).find((a) => a.id === id);
      if (!def) return false;
      this.session.unlockedAchievements.add(id);
      this.session.achievementToasts.push({
        badge: def,
        timer: 4.2,
        maxTimer: 4.2
      });
      if (this.audio && typeof this.audio.playAchievement === 'function') {
        this.audio.playAchievement();
      }
      this._saveProgress();
      return true;
    }

    getLevelStars(levelNumber) {
      return this.session.levelStars[levelNumber] || 0;
    }

    getLevelHighScore(levelNumber) {
      return this.session.levelHighScores[levelNumber] || 0;
    }

    getTotalStars() {
      let total = 0;
      for (const lvl of LS.CONFIG.LEVELS) {
        total += this.getLevelStars(lvl.number);
      }
      return total;
    }

    getSavedTotalScore() {
      let total = 0;
      for (const lvl of LS.CONFIG.LEVELS) {
        total += this.getLevelHighScore(lvl.number);
      }
      return total;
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

    recordAttempt() {
      this.session.attempts += 1;
      this.session.levelAttempts += 1;
      this._saveProgress();
    }

    loseAttempt() {
      this.session.attemptsRemaining = Math.max(0, this.session.attemptsRemaining - 1);
      return this.session.attemptsRemaining;
    }

    getLevelProgressRatio() {
      const lvl = this.getCurrentLevel();
      if (this.spectroscopeSystem && this.states.currentName === 'spectroscope') {
        return this.spectroscopeSystem.getProgressRatio(this);
      }
      if (this.isLevelCompleted(lvl.number)) return 1.0;
      if (this.session.activeBandIndex === lvl.targetBandIndex) return 0.5;
      if (this.session.levelAttempts > 0) return 0.25;
      return 0.05;
    }

    startLevel(levelNumber) {
      if (!this.isLevelUnlocked(levelNumber)) return;
      this.session.currentLevelNumber = levelNumber;
      this.session.levelAttempts = 0;
      this.session.levelElapsedSec = 0;
      this.session.levelMismatches = 0;
      this.session.levelWarpHits = 0;
      this.session.levelResonancePoints = 0;
      this.session.lastVictoryBreakdown = null;
      this.session.score = this.getSavedTotalScore();
      const lvl = this.getCurrentLevel();
      this.session.maxAttempts = lvl.maxAttempts || 6;
      this.session.attemptsRemaining = this.session.maxAttempts;
      this.session.activeBandIndex = lvl.targetBandIndex;
      this._saveProgress();
      this.audio.playSpectralChime(this.session.activeBandIndex, 0.12);
      this.states.change('spectroscope');
    }

    addLevelResonancePoints(points) {
      if (points <= 0) return;
      this.session.levelResonancePoints += points;
      const lvl = this.getCurrentLevel();
      if (!this.isLevelCompleted(lvl.number)) {
        this.session.score = this.getSavedTotalScore() + this.session.levelResonancePoints;
      }
    }

    completeLevel(levelNumber) {
      const firstTime = !this.session.completedLevels.has(levelNumber);
      this.session.completedLevels.add(levelNumber);
      if (levelNumber >= this.session.unlockedLevelMax) {
        this.session.unlockedLevelMax = Math.min(LS.CONFIG.LEVELS.length, levelNumber + 1);
      }

      const maxAtt = this.session.maxAttempts || 6;
      const remAtt = this.session.attemptsRemaining;
      const baseBonus = 250 * levelNumber;
      const attemptsBonus = remAtt * 60;
      const efficiencyBonus = Math.max(50, 260 - this.session.levelAttempts * 15);
      const elapsedSec = Math.max(1, Math.round(this.session.levelElapsedSec || 1));
      const parSec = 25 + levelNumber * 18;
      const timeBonus = Math.max(30, Math.round(220 - Math.max(0, elapsedSec - 10) * (160 / parSec)));
      const resonancePoints = this.session.levelResonancePoints;
      const completionBonus = baseBonus + attemptsBonus + efficiencyBonus + timeBonus;
      const totalLevelScore = resonancePoints + completionBonus;

      const lvl = LS.CONFIG.LEVELS.find((l) => l.number === levelNumber);
      const minRequiredShots =
        lvl && Array.isArray(lvl.locks)
          ? lvl.locks.reduce(
              (sum, lk) => sum + (Array.isArray(lk.comboBands) ? lk.comboBands.length : Math.max(1, lk.requiredHits || 1)),
              0
            )
          : 6;
      const threeStarShotCap = Math.max(6, minRequiredShots + 1);

      // 3 stars: full attempts left & within par shots; 2 stars: >= half attempts left; else 1 star
      const stars =
        remAtt === maxAtt && this.session.levelAttempts <= threeStarShotCap
          ? 3
          : remAtt >= Math.ceil(maxAtt * 0.5)
            ? 2
            : 1;

      const prevBestScore = this.getLevelHighScore(levelNumber);
      const prevBestStars = this.getLevelStars(levelNumber);
      const prevBestTime = this.getBestTime(levelNumber);
      const isNewBest = totalLevelScore > prevBestScore;

      this.session.levelHighScores[levelNumber] = Math.max(prevBestScore, totalLevelScore);
      this.session.levelStars[levelNumber] = Math.max(prevBestStars, stars);
      this.session.bestTimes[levelNumber] =
        prevBestTime > 0 ? Math.min(prevBestTime, elapsedSec) : elapsedSec;
      this.session.score = this.getSavedTotalScore();

      // Check & award milestone / performance achievement badges
      const newlyUnlockedBadges = [];
      const tryUnlock = (badgeId) => {
        if (this.unlockAchievement(badgeId)) newlyUnlockedBadges.push(badgeId);
      };
      if (levelNumber === 1) tryUnlock('first_spectrum');
      if (this.session.levelMismatches === 0 && this.session.levelWarpHits === 0) {
        tryUnlock('precision_weaver');
      }
      if (stars === 3) tryUnlock('perfect_attunement');
      if (levelNumber === 4) tryUnlock('resonance_adept');
      if (this.session.completedLevels.size >= LS.CONFIG.LEVELS.length) {
        tryUnlock('grand_master');
      }

      this.session.lastVictoryBreakdown = {
        levelNumber,
        resonancePoints,
        baseBonus,
        attemptsBonus,
        efficiencyBonus,
        timeBonus,
        completionSeconds: elapsedSec,
        bestTime: this.session.bestTimes[levelNumber],
        totalLevelScore,
        bestScore: this.session.levelHighScores[levelNumber],
        isNewBest,
        stars,
        bestStars: this.session.levelStars[levelNumber],
        shotsFired: this.session.levelAttempts,
        attemptsRemaining: remAtt,
        maxAttempts: maxAtt,
        newlyUnlockedBadges,
        isReplay: !firstTime
      };

      this._saveProgress();
      return this.session.lastVictoryBreakdown;
    }

    resetProgress() {
      this.session.currentLevelNumber = 1;
      this.session.unlockedLevelMax = 1;
      this.session.completedLevels.clear();
      this.session.levelStars = {};
      this.session.levelHighScores = {};
      this.session.bestTimes = {};
      this.session.unlockedAchievements.clear();
      this.session.achievementToasts = [];
      this.session.score = 0;
      this.session.attempts = 0;
      this.session.levelAttempts = 0;
      this.session.levelElapsedSec = 0;
      this.session.levelMismatches = 0;
      this.session.levelWarpHits = 0;
      this.session.levelResonancePoints = 0;
      this.session.lastVictoryBreakdown = null;
      this.session.maxAttempts = LS.CONFIG.LEVELS[0].maxAttempts || 6;
      this.session.attemptsRemaining = this.session.maxAttempts;
      this.session.activeBandIndex = LS.CONFIG.LEVELS[0].targetBandIndex;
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

      if (this.input.pointer.justPressed || this.input.wasKeyPressed('Space') || this.input.wasKeyPressed('Enter')) {
        this.audio.unlock();
      }

      // Global shortcut keys
      const allowKeyD =
        this.states.currentName === 'title' ||
        this.states.currentName === 'loft' ||
        this.states.currentName === 'pause';
      if (this.input.wasKeyPressed('F3') || (allowKeyD && this.input.wasKeyPressed('KeyD'))) {
        this.showTelemetry = !this.showTelemetry;
        this.saveSettings();
        this.syncDomControls();
      }
      if (this.input.wasKeyPressed('KeyM')) {
        this.audio.toggleSound();
        this.saveSettings();
        this.syncDomControls();
      }
      if (this.input.wasKeyPressed('KeyB')) {
        this.audio.toggleMusic();
        this.saveSettings();
        this.syncDomControls();
      }
      if (this.input.wasKeyPressed('KeyF')) {
        this.toggleFullscreen();
      }
      if (
        !this.settingsPanel.isOpen() &&
        (this.input.wasKeyPressed('KeyO') || this.input.wasKeyPressed('Comma')) &&
        this.states.currentName !== 'boot'
      ) {
        this.audio.unlock();
        this.audio.playShuttleClick();
        this.settingsPanel.open();
        this.input.endFrame();
        return;
      }

      // Settings panel intercepts input while open
      const blockedBySettings = this.settingsPanel.update(this, dt);
      if (!blockedBySettings) {
        this.states.update(dt);
      }

      if (this.session.achievementToasts.length > 0) {
        for (const t of this.session.achievementToasts) {
          t.timer -= dt;
        }
        this.session.achievementToasts = this.session.achievementToasts.filter((t) => t.timer > 0);
      }

      this.input.endFrame();
    }

    _render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);
      ctx.clearRect(0, 0, this.virtualWidth, this.virtualHeight);

      this.states.render(ctx);
      this.settingsPanel.render(this, ctx);
      this._renderAchievementToasts(ctx);

      if (this.showTelemetry) {
        this._renderTelemetry(ctx);
      }
      ctx.restore();
    }

    _renderAchievementToasts(ctx) {
      if (!this.session.achievementToasts || this.session.achievementToasts.length === 0) return;
      const P = LS.CONFIG.PALETTE;
      const toast = this.session.achievementToasts[0];
      const b = toast.badge;
      const progress = 1 - toast.timer / toast.maxTimer;
      const alpha = progress < 0.12 ? progress / 0.12 : progress > 0.85 ? (1 - progress) / 0.15 : 1;

      const w = 340;
      const h = 58;
      const x = (this.virtualWidth - w) * 0.5;
      const y = 76;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = 'rgba(10, 18, 42, 0.94)';
      ctx.strokeStyle = b.color || P.antiqueGoldLight;
      ctx.lineWidth = 1.6;
      const r = 12;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = b.color || P.antiqueGoldLight;
      ctx.beginPath();
      ctx.arc(x + 28, y + h * 0.5, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#071024';
      ctx.font = `700 12px ${LS.CONFIG.FONTS.mono}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', x + 28, y + h * 0.5 + 0.5);

      ctx.textAlign = 'left';
      ctx.font = `700 10px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.fillText('ACHIEVEMENT UNLOCKED', x + 48, y + 19);

      ctx.font = `600 13.5px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = P.ivory;
      ctx.fillText(b.title, x + 48, y + 39);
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
