((LS) => {
  'use strict';

  /**
   * Shuttle-Weft Spectroscope Gameplay System with Vector-Based Angled Bumper Walls.
   *
   * Core mechanics:
   * - Controllable light emitter with responsive Mouse & Keyboard angle aiming
   * - Launches animated spectral light bands with multi-layered glow trails
   * - Movable Shuttle-Weft Spectroscope along the horizontal weft rail
   * - Exact ray-capsule collision detection & vector reflection off angled bumper walls
   * - Elemental locks (absorption lines) accept ONLY indirect rebounds (bumperBounces >= 1)
   * - Direct light paths are blocked by the lock shield barrier
   */
  class SpectroscopeSystem {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;

      // Playfield & Loom Geometry
      this.bounds = {
        left: 96,
        right: 1184,
        top: 146,
        bottom: 634
      };

      // Top Elemental Absorption Spectrum Bar
      this.spectrumBar = {
        x: 180,
        y: 88,
        w: 920,
        h: 34,
        slotPositions: [0.12, 0.31, 0.5, 0.69, 0.88]
      };
      this.lockManager = new LS.ElementalLockManager();
      this.warpManager = new LS.TangledWarpManager();

      // Controllable Light Emitter (Bottom Center)
      this.emitter = {
        x: 640,
        y: 594,
        angle: -Math.PI * 0.5,
        minAngle: -Math.PI + 0.28,
        maxAngle: -0.28,
        cooldown: 0,
        recoil: 0
      };

      // Shuttle-Weft Spectroscope (Mid-Loom Horizontal Rail)
      this.shuttle = {
        x: 640,
        y: 356,
        w: 118,
        h: 36,
        minX: 168,
        maxX: 1112,
        vx: 0,
        prismTilt: 0,
        dragging: false,
        pulse: 0
      };

      this.bumpers = [];
      this.bands = [];
      this.sparks = [];
      this.rings = [];
      this.levelCompleted = false;

      // Direct-path, hazard failure, resonance & grand finale, shake & victory feedback
      this.shieldFlash = 0;
      this.shieldFlashX = 640;
      this.failureFlash = 0;
      this.shakeTime = 0;
      this.shakeDuration = 0.25;
      this.shakeIntensity = 0;
      this._trailSparkTimer = 0;
      this._maxSparks = 140;
      this._touchAiming = false;
      this._chamberMotes = this._createChamberMotes(26);
      this._victorySparkles = this._createVictorySparkles(20);
      this.outOfAttempts = false;

      // Compact Touch/Mouse Prism Tilt Buttons beside Emitter (clear of ObjectivesCard at x=796)
      this.tiltMinusBtn = { x: 692, y: 583, w: 20, h: 22, hoverT: 0 };
      this.tiltPlusBtn = { x: 772, y: 583, w: 20, h: 22, hoverT: 0 };
      this.resonanceFinale = 0;
      this.resonanceFinaleDuration = 1.9;
      this.grandFinale = 0;
      this.grandFinaleDuration = 3.8;
      this.victoryDelay = -1;
      this.showVictory = false;
      this.victoryAnim = 0;

      for (const modalBtn of [
        this.retryBtn,
        this.failChaptersBtn,
        this.failMenuBtn,
        this.victoryReplayBtn,
        this.victoryNextBtn,
        this.victoryChaptersBtn,
        this.victoryMenuBtn
      ]) {
        modalBtn.hoverT = 0;
      }

      this.statusText = '';
      this.statusTimer = 0;

      // Out-of-Attempts (Level Failure) Modal Buttons
      this.retryBtn = { id: 'retry', label: 'Restart Level [R]', x: 368, y: 406, w: 184, h: 44, hoverT: 0 };
      this.failChaptersBtn = { id: 'chapters', label: 'Chapters', x: 566, y: 406, w: 148, h: 44, hoverT: 0 };
      this.failMenuBtn = { id: 'menu', label: 'Main Menu', x: 728, y: 406, w: 184, h: 44, hoverT: 0 };

      // Level Victory Screen Buttons
      this.victoryReplayBtn = { id: 'vreplay', label: 'Restart [R]', x: 350, y: 498, w: 124, h: 44, hoverT: 0 };
      this.victoryNextBtn = { id: 'vnext', label: 'Next Level →', x: 484, y: 496, w: 186, h: 46, hoverT: 0 };
      this.victoryChaptersBtn = { id: 'vchapters', label: 'Chapters', x: 680, y: 498, w: 118, h: 44, hoverT: 0 };
      this.victoryMenuBtn = { id: 'vmenu', label: 'Main Menu', x: 808, y: 498, w: 122, h: 44, hoverT: 0 };

      // Bottom Control Dock Rects
      this.loftBtn = { id: 'loft', label: '← Weaving Loft [L]', x: 24, y: 656, w: 182, h: 42, hoverT: 0 };
      this.launchBtn = { id: 'launch', label: 'Launch Band [Space]', x: 936, y: 656, w: 184, h: 42, hoverT: 0 };
      this.nextBtn = { id: 'next', label: 'Chapters →', x: 1130, y: 656, w: 126, h: 42, hoverT: 0 };
      this.swatchRects = this._createSwatchRects();
    }

    _createSwatchRects() {
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const w = 132;
      const h = 40;
      const gap = 10;
      const startX = 224;
      const y = 657;
      return bands.map((b, idx) => ({
        index: idx,
        band: b,
        x: startX + idx * (w + gap),
        y,
        w,
        h,
        hoverT: 0
      }));
    }

    _buildBumpersForLevel(lvl) {
      const specs = Array.isArray(lvl.bumpers) ? lvl.bumpers : [];
      return specs.map((spec, idx) => {
        const normalRad = (spec.normalDeg * Math.PI) / 180;
        const nx = Math.cos(normalRad);
        const ny = Math.sin(normalRad);
        const tx = -ny;
        const ty = nx;
        const half = spec.length * 0.5;
        const x1 = spec.cx - tx * half;
        const y1 = spec.cy - ty * half;
        const x2 = spec.cx + tx * half;
        const y2 = spec.cy + ty * half;
        const r = 7;
        return {
          id: `bumper-${idx}`,
          cx: spec.cx,
          cy: spec.cy,
          length: spec.length,
          x1,
          y1,
          x2,
          y2,
          minX: Math.min(x1, x2) - r - 2,
          maxX: Math.max(x1, x2) + r + 2,
          minY: Math.min(y1, y2) - r - 2,
          maxY: Math.max(y1, y2) + r + 2,
          nx,
          ny,
          tx,
          ty,
          radius: r,
          hitGlow: 0,
          lastHitColor: LS.CONFIG.PALETTE.antiqueGoldLight
        };
      });
    }

    enter(game) {
      const lvl = game.getCurrentLevel();
      this.time = 0;
      this.bumpers = this._buildBumpersForLevel(lvl);
      this.bands = [];
      this.sparks = [];
      this.rings = [];
      this.levelCompleted = false;
      this.lockManager.loadForLevel(lvl, false, this.spectrumBar);
      this.warpManager.loadForLevel(lvl);
      this.shieldFlash = 0;
      this.failureFlash = 0;
      this.shakeTime = 0;
      this.shakeIntensity = 0;
      this._trailSparkTimer = 0;
      this._touchAiming = false;
      this.outOfAttempts = false;
      this.resonanceFinale = 0;
      this.grandFinale = 0;
      this.victoryDelay = -1;
      this.showVictory = false;
      this.victoryAnim = 0;

      for (const modalBtn of [
        this.retryBtn,
        this.failChaptersBtn,
        this.failMenuBtn,
        this.victoryReplayBtn,
        this.victoryNextBtn,
        this.victoryChaptersBtn,
        this.victoryMenuBtn
      ]) {
        modalBtn.hoverT = 0;
      }

      this.emitter.angle = -Math.PI * 0.5;
      this.emitter.cooldown = 0;
      this.emitter.recoil = 0;
      this.shuttle.x = 640;
      this.shuttle.vx = 0;
      this.shuttle.prismTilt = 0;
      this.shuttle.dragging = false;
      this.shuttle.pulse = 0;

      const reqNames = this.lockManager.locks
        .map((l) => `${l.band.element} ${l.band.wavelengthNm}nm`)
        .join(', ');
      this._setStatus(
        this.levelCompleted
          ? `Level ${lvl.number} woven! Experiment freely or advance to the next chapter.`
          : `Unlock via angled bumper rebounds: ${reqNames} (direct paths blocked).`
      );
    }

    getProgressRatio(game) {
      const lvl = game.getCurrentLevel();
      if (this.levelCompleted || game.isLevelCompleted(lvl.number)) return 1;
      return this.lockManager.getProgressRatio();
    }

    _setStatus(text, duration = 6.0) {
      this.statusText = text;
      this.statusTimer = duration;
    }

    _createChamberMotes(count) {
      const motes = [];
      for (let i = 0; i < count; i += 1) {
        const s1 = Math.abs(Math.sin(i * 27.13) * 43758.54) % 1;
        const s2 = Math.abs(Math.cos(i * 53.71) * 19283.17) % 1;
        motes.push({
          x: 110 + s1 * 1060,
          y: 155 + s2 * 465,
          vx: (i % 2 === 0 ? 1 : -1) * (3.5 + (i % 4) * 1.6),
          vy: -(5.5 + (i % 5) * 2.1),
          size: 1.0 + (i % 3) * 0.65,
          alpha: 0.14 + (i % 4) * 0.06,
          phase: i * 0.9,
          isGold: i % 3 === 0
        });
      }
      return motes;
    }

    _createVictorySparkles(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2;
        const ring = i % 2 === 0 ? 1 : 0.72;
        list.push({
          angle,
          radiusX: (322 + (i % 3) * 22) * ring,
          radiusY: (242 + (i % 3) * 16) * ring,
          phase: i * 0.75,
          size: 2.2 + (i % 3) * 1.1,
          bandIndex: i % LS.CONFIG.SPECTRAL_BANDS.length
        });
      }
      return list;
    }

    _triggerShake(intensity, duration = 0.22) {
      if (intensity >= this.shakeIntensity || this.shakeTime <= 0.02) {
        this.shakeIntensity = intensity;
        this.shakeDuration = Math.max(0.08, duration);
        this.shakeTime = this.shakeDuration;
      }
    }

    update(game, dt) {
      this.time += dt;
      if (this.statusTimer > 0) this.statusTimer = Math.max(0, this.statusTimer - dt);
      if (this.emitter.cooldown > 0) this.emitter.cooldown = Math.max(0, this.emitter.cooldown - dt);
      if (this.emitter.recoil > 0) this.emitter.recoil = Math.max(0, this.emitter.recoil - dt * 5);
      if (this.shuttle.pulse > 0) this.shuttle.pulse = Math.max(0, this.shuttle.pulse - dt * 3);
      if (this.shieldFlash > 0) this.shieldFlash = Math.max(0, this.shieldFlash - dt * 2.8);
      if (this.failureFlash > 0) this.failureFlash = Math.max(0, this.failureFlash - dt * 2.2);
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

      const moteLimit = game.session.reducedParticles ? 10 : this._chamberMotes.length;
      for (let i = 0; i < moteLimit; i += 1) {
        const m = this._chamberMotes[i];
        m.x += m.vx * dt + Math.sin(this.time * 0.9 + m.phase) * 3.5 * dt;
        m.y += m.vy * dt;
        if (m.y < 150) m.y = 625;
        if (m.x < 102) m.x = 1178;
        if (m.x > 1178) m.x = 102;
      }

      for (const b of this.bumpers) {
        if (b.hitGlow > 0) b.hitGlow = Math.max(0, b.hitGlow - dt * 2.5);
      }

      const input = game.input;
      const isFinishedOrModal = this.showVictory || this.outOfAttempts || this.levelCompleted;

      // 1. Reusable HUD Update (disabled once chapter finishes or modal is open)
      const hudResult = game.hud.update(game, dt, {
        interactive: !isFinishedOrModal,
        allowCycleBand: !isFinishedOrModal,
        onCycleBand: (idx) => {
          const b = LS.CONFIG.SPECTRAL_BANDS[idx];
          this._setStatus(`Emitter tuned to ${b.name} (${b.wavelengthNm} nm).`, 3.2);
        }
      });
      if (hudResult.consumed) return;

      // Elemental Resonance & Grand Spectroscope finale animation timers
      if (this.resonanceFinale > 0) {
        this.resonanceFinale = Math.max(0, this.resonanceFinale - dt);
      }
      if (this.grandFinale > 0) {
        this.grandFinale = Math.max(0, this.grandFinale - dt);
      }

      // Victory countdown after unlocking final elemental lock (gameplay controls locked)
      if (this.victoryDelay > 0) {
        this.victoryDelay -= dt;
        if (this.victoryDelay <= 0) {
          this.victoryDelay = -1;
          this.showVictory = true;
          this.victoryAnim = 0;
          this._spawnVictoryCelebrate(game.getCurrentLevel(), game.session.reducedParticles);
        }
      }
      if (this.showVictory) {
        this.victoryAnim = Math.min(1, this.victoryAnim + dt * 3.5);
        this.warpManager.update(dt * 0.4);
        this.lockManager.update(dt);
        this._updateEffects(dt);

        const lvl = game.getCurrentLevel();
        const isGrandChapter = Boolean(lvl.hasGrandFinale);
        const hasNext = lvl.number < LS.CONFIG.LEVELS.length && game.isLevelUnlocked(lvl.number + 1);
        this.victoryNextBtn.label = hasNext
          ? `Next: Level 0${lvl.number + 1} →`
          : isGrandChapter
            ? 'Grand Ending →'
            : 'Chapters →';

        const hNext = input.isPointerInRect(
          this.victoryNextBtn.x,
          this.victoryNextBtn.y,
          this.victoryNextBtn.w,
          this.victoryNextBtn.h
        );
        const hReplay = input.isPointerInRect(
          this.victoryReplayBtn.x,
          this.victoryReplayBtn.y,
          this.victoryReplayBtn.w,
          this.victoryReplayBtn.h
        );
        const hChap = input.isPointerInRect(
          this.victoryChaptersBtn.x,
          this.victoryChaptersBtn.y,
          this.victoryChaptersBtn.w,
          this.victoryChaptersBtn.h
        );
        const hMenu = input.isPointerInRect(
          this.victoryMenuBtn.x,
          this.victoryMenuBtn.y,
          this.victoryMenuBtn.w,
          this.victoryMenuBtn.h
        );

        this.victoryNextBtn.hoverT += ((hNext ? 1 : 0) - this.victoryNextBtn.hoverT) * Math.min(1, dt * 10);
        this.victoryReplayBtn.hoverT += ((hReplay ? 1 : 0) - this.victoryReplayBtn.hoverT) * Math.min(1, dt * 10);
        this.victoryChaptersBtn.hoverT += ((hChap ? 1 : 0) - this.victoryChaptersBtn.hoverT) * Math.min(1, dt * 10);
        this.victoryMenuBtn.hoverT += ((hMenu ? 1 : 0) - this.victoryMenuBtn.hoverT) * Math.min(1, dt * 10);

        game.setCursor(hNext || hReplay || hChap || hMenu ? 'pointer' : 'default');

        if (input.wasKeyPressed('KeyR')) {
          game.audio.playShuttleClick();
          game.startLevel(lvl.number);
          return;
        }
        if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space')) {
          if (hasNext) game.startLevel(lvl.number + 1);
          else if (isGrandChapter) game.states.change('ending');
          else game.states.change('levelSelect');
          return;
        }
        if (input.wasKeyPressed('Escape')) {
          game.states.change('levelSelect');
          return;
        }
        if (input.pointer.justPressed) {
          if (hNext) {
            if (hasNext) game.startLevel(lvl.number + 1);
            else if (isGrandChapter) {
              game.audio.playSpectralChime(4, 0.14);
              game.states.change('ending');
            } else game.states.change('levelSelect');
          } else if (hReplay) {
            game.startLevel(lvl.number);
          } else if (hChap) {
            game.audio.playShuttleClick();
            game.states.change('levelSelect');
          } else if (hMenu) {
            game.audio.playShuttleClick();
            game.states.change('title');
          }
        }
        return;
      }

      // Lock player controls while finale animation plays before Victory screen
      if (this.levelCompleted) {
        this.warpManager.update(dt * 0.35);
        this.lockManager.update(dt);
        this._updateEffects(dt);
        game.setCursor('default');
        return;
      }

      // If out of attempts (Level Failure), handle Restart / Chapters / Main Menu modal only
      if (this.outOfAttempts) {
        this.warpManager.update(dt);
        this.lockManager.update(dt);
        this._updateEffects(dt);

        const hoverRetry = input.isPointerInRect(
          this.retryBtn.x,
          this.retryBtn.y,
          this.retryBtn.w,
          this.retryBtn.h
        );
        const hoverFailChapters = input.isPointerInRect(
          this.failChaptersBtn.x,
          this.failChaptersBtn.y,
          this.failChaptersBtn.w,
          this.failChaptersBtn.h
        );
        const hoverFailMenu = input.isPointerInRect(
          this.failMenuBtn.x,
          this.failMenuBtn.y,
          this.failMenuBtn.w,
          this.failMenuBtn.h
        );
        this.retryBtn.hoverT += ((hoverRetry ? 1 : 0) - this.retryBtn.hoverT) * Math.min(1, dt * 10);
        this.failChaptersBtn.hoverT +=
          ((hoverFailChapters ? 1 : 0) - this.failChaptersBtn.hoverT) * Math.min(1, dt * 10);
        this.failMenuBtn.hoverT +=
          ((hoverFailMenu ? 1 : 0) - this.failMenuBtn.hoverT) * Math.min(1, dt * 10);

        game.setCursor(hoverRetry || hoverFailChapters || hoverFailMenu ? 'pointer' : 'default');

        if (input.wasKeyPressed('KeyR') || input.wasKeyPressed('Enter') || input.wasKeyPressed('Space')) {
          game.audio.playShuttleClick();
          game.startLevel(game.getCurrentLevel().number);
          return;
        }
        if (input.wasKeyPressed('Escape')) {
          game.states.change('levelSelect');
          return;
        }
        if (input.pointer.justPressed) {
          if (hoverRetry) {
            game.startLevel(game.getCurrentLevel().number);
          } else if (hoverFailChapters) {
            game.audio.playShuttleClick();
            game.states.change('levelSelect');
          } else if (hoverFailMenu) {
            game.audio.playShuttleClick();
            game.states.change('title');
          }
        }
        return;
      }

      // Active Gameplay Instant Restart shortcut [R] & Elapsed Time Tracking
      game.session.levelElapsedSec += dt;
      if (input.wasKeyPressed('KeyR')) {
        game.audio.playShuttleClick();
        game.startLevel(game.getCurrentLevel().number);
        return;
      }

      // 2. Navigation shortcuts
      if (input.wasKeyPressed('Escape') || input.wasKeyPressed('KeyP')) {
        game.audio.playShuttleClick();
        game.states.change('pause', { returnTo: 'spectroscope' });
        return;
      }
      if (input.wasKeyPressed('KeyL')) {
        game.audio.playShuttleClick();
        game.states.change('loft');
        return;
      }
      if (input.wasKeyPressed('KeyR')) {
        game.startLevel(game.getCurrentLevel().number);
        return;
      }

      // 3. Wavelength selection (Keys 1-5 or Mouse Wheel)
      const bandCount = LS.CONFIG.SPECTRAL_BANDS.length;
      for (let i = 0; i < bandCount; i += 1) {
        if (input.wasKeyPressed(`Digit${i + 1}`)) {
          this._selectBand(game, i);
        }
      }
      if (Math.abs(input.wheelDelta) > 2) {
        const dir = input.wheelDelta > 0 ? 1 : -1;
        const nextIdx = (game.session.activeBandIndex + dir + bandCount) % bandCount;
        this._selectBand(game, nextIdx);
      }

      // 4. Shuttle-Weft Spectroscope Movement (A/D, ArrowLeft/ArrowRight, or Drag)
      let shuttleDir = 0;
      if (input.isKeyDown('KeyA') || input.isKeyDown('ArrowLeft')) shuttleDir -= 1;
      if (input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight')) shuttleDir += 1;

      const targetVx = shuttleDir * 520;
      this.shuttle.vx += (targetVx - this.shuttle.vx) * Math.min(1, dt * 16);
      this.shuttle.x = Math.max(
        this.shuttle.minX,
        Math.min(this.shuttle.maxX, this.shuttle.x + this.shuttle.vx * dt)
      );

      // Prism dispersion tilt (Q / E)
      let tiltDir = 0;
      if (input.isKeyDown('KeyQ')) tiltDir -= 1;
      if (input.isKeyDown('KeyE')) tiltDir += 1;
      if (tiltDir !== 0) {
        this.shuttle.prismTilt = Math.max(
          -0.5,
          Math.min(0.5, this.shuttle.prismTilt + tiltDir * 1.2 * dt)
        );
      }

      const isTouch = input.pointer.type === 'touch';
      const grabPadX = isTouch ? 24 : 12;
      const grabPadY = isTouch ? 20 : 12;
      const overShuttle = input.isPointerInRect(
        this.shuttle.x - this.shuttle.w * 0.5 - grabPadX,
        this.shuttle.y - this.shuttle.h * 0.5 - grabPadY,
        this.shuttle.w + grabPadX * 2,
        this.shuttle.h + grabPadY * 2
      );
      if (this.shuttle.dragging) {
        if (input.pointer.down) {
          this.shuttle.x = Math.max(
            this.shuttle.minX,
            Math.min(this.shuttle.maxX, input.pointer.x)
          );
          this.shuttle.vx = 0;
        } else {
          this.shuttle.dragging = false;
        }
      }

      // 5. Emitter Aiming (Keyboard ↑/↓ or W/S, Desktop Mouse Hover, or Touch Aim-Drag)
      let aimKeyDir = 0;
      if (input.isKeyDown('ArrowUp') || input.isKeyDown('KeyW')) aimKeyDir -= 1;
      if (input.isKeyDown('ArrowDown') || input.isKeyDown('KeyS')) aimKeyDir += 1;
      if (aimKeyDir !== 0) {
        this.emitter.angle = Math.max(
          this.emitter.minAngle,
          Math.min(this.emitter.maxAngle, this.emitter.angle + aimKeyDir * 1.65 * dt)
        );
      } else if (
        (input.pointer.moved || this._touchAiming) &&
        (input.pointer.inside || this._touchAiming) &&
        !this.shuttle.dragging &&
        input.pointer.y < this.emitter.y - 12 &&
        input.pointer.y > 72
      ) {
        const dx = input.pointer.x - this.emitter.x;
        const dy = input.pointer.y - this.emitter.y;
        const desired = Math.atan2(dy, dx);
        this.emitter.angle = Math.max(
          this.emitter.minAngle,
          Math.min(this.emitter.maxAngle, desired)
        );
      }

      // 6. Bottom Dock & Tilt Controls Hover & Clicks
      const hoverLoft = input.isPointerInRect(
        this.loftBtn.x,
        this.loftBtn.y,
        this.loftBtn.w,
        this.loftBtn.h
      );
      const hoverLaunch = input.isPointerInRect(
        this.launchBtn.x,
        this.launchBtn.y,
        this.launchBtn.w,
        this.launchBtn.h
      );
      const hoverNext = input.isPointerInRect(
        this.nextBtn.x,
        this.nextBtn.y,
        this.nextBtn.w,
        this.nextBtn.h
      );
      const hoverTiltMinus = input.isPointerInRect(
        this.tiltMinusBtn.x - 4,
        this.tiltMinusBtn.y - 4,
        this.tiltMinusBtn.w + 8,
        this.tiltMinusBtn.h + 8
      );
      const hoverTiltPlus = input.isPointerInRect(
        this.tiltPlusBtn.x - 4,
        this.tiltPlusBtn.y - 4,
        this.tiltPlusBtn.w + 8,
        this.tiltPlusBtn.h + 8
      );

      this.loftBtn.hoverT += ((hoverLoft ? 1 : 0) - this.loftBtn.hoverT) * Math.min(1, dt * 10);
      this.launchBtn.hoverT += ((hoverLaunch ? 1 : 0) - this.launchBtn.hoverT) * Math.min(1, dt * 10);
      this.nextBtn.hoverT += ((hoverNext ? 1 : 0) - this.nextBtn.hoverT) * Math.min(1, dt * 10);
      this.tiltMinusBtn.hoverT += ((hoverTiltMinus ? 1 : 0) - this.tiltMinusBtn.hoverT) * Math.min(1, dt * 10);
      this.tiltPlusBtn.hoverT += ((hoverTiltPlus ? 1 : 0) - this.tiltPlusBtn.hoverT) * Math.min(1, dt * 10);

      let hoveredSwatch = -1;
      for (const sw of this.swatchRects) {
        const over = input.isPointerInRect(sw.x, sw.y, sw.w, sw.h);
        sw.hoverT += ((over ? 1 : 0) - sw.hoverT) * Math.min(1, dt * 10);
        if (over) hoveredSwatch = sw.index;
      }

      const clickable = Boolean(
        hudResult.hovered ||
          overShuttle ||
          hoverLoft ||
          hoverLaunch ||
          hoverNext ||
          hoverTiltMinus ||
          hoverTiltPlus ||
          hoveredSwatch !== -1
      );
      game.setCursor(
        this.shuttle.dragging ? 'grabbing' : overShuttle ? 'grab' : clickable ? 'pointer' : 'crosshair'
      );

      if (input.wasKeyPressed('Space')) {
        this._launchLightBand(game);
      }

      if (input.pointer.justPressed) {
        if (hoverLoft) {
          this._touchAiming = false;
          game.audio.playShuttleClick();
          game.states.change('loft');
          return;
        }
        if (hoverLaunch) {
          this._touchAiming = false;
          this._launchLightBand(game);
          return;
        }
        if (hoverNext) {
          this._touchAiming = false;
          if (this.levelCompleted) {
            const lvl = game.getCurrentLevel();
            if (lvl.number < LS.CONFIG.LEVELS.length && game.isLevelUnlocked(lvl.number + 1)) {
              game.startLevel(lvl.number + 1);
            } else {
              game.states.change('levelSelect');
            }
          } else {
            game.audio.playShuttleClick();
            game.states.change('levelSelect');
          }
          return;
        }
        if (hoverTiltMinus) {
          this._touchAiming = false;
          this.shuttle.prismTilt = Math.max(-0.5, this.shuttle.prismTilt - 0.12);
          game.audio.playShuttleClick();
          return;
        }
        if (hoverTiltPlus) {
          this._touchAiming = false;
          this.shuttle.prismTilt = Math.min(0.5, this.shuttle.prismTilt + 0.12);
          game.audio.playShuttleClick();
          return;
        }
        if (hoveredSwatch !== -1) {
          this._touchAiming = false;
          this._selectBand(game, hoveredSwatch);
          return;
        }
        if (overShuttle) {
          this._touchAiming = false;
          this.shuttle.dragging = true;
          return;
        }
        if (input.pointer.y > 70 && input.pointer.y < 646) {
          if (input.pointer.y < this.emitter.y - 12) {
            const dx = input.pointer.x - this.emitter.x;
            const dy = input.pointer.y - this.emitter.y;
            const desired = Math.atan2(dy, dx);
            this.emitter.angle = Math.max(
              this.emitter.minAngle,
              Math.min(this.emitter.maxAngle, desired)
            );
          }
          if (isTouch) {
            this._touchAiming = true;
          } else {
            this._launchLightBand(game);
          }
        }
      }

      // Release finger after touch-aiming to launch cleanly
      if (this._touchAiming && input.pointer.justReleased) {
        this._touchAiming = false;
        if (!this.shuttle.dragging && input.pointer.y > 70 && input.pointer.y < 646) {
          this._launchLightBand(game);
        }
      }

      // 7. Update Tangled Warps, Flying Light Bands, Lock Animations & Effects
      this.warpManager.update(dt);
      this._updateBands(game, dt);
      this.lockManager.update(dt);
      this._updateEffects(dt);
    }

    _selectBand(game, index) {
      game.session.activeBandIndex = index;
      const b = LS.CONFIG.SPECTRAL_BANDS[index];
      game.audio.playSpectralChime(index, 0.1);
      this._setStatus(`Emitter attuned to ${b.name} (${b.wavelengthNm} nm).`, 3.0);
    }

    _launchLightBand(game) {
      if (this.emitter.cooldown > 0) return;

      const bandIdx = game.session.activeBandIndex;
      const speed = 780;
      const nozzleDist = 28;
      const sx = this.emitter.x + Math.cos(this.emitter.angle) * nozzleDist;
      const sy = this.emitter.y + Math.sin(this.emitter.angle) * nozzleDist;

      this.bands.push({
        x: sx,
        y: sy,
        vx: Math.cos(this.emitter.angle) * speed,
        vy: Math.sin(this.emitter.angle) * speed,
        bandIndex: bandIdx,
        refracted: false,
        bumperBounces: 0,
        bounces: 0,
        lastBumperId: null,
        trail: [{ x: sx, y: sy }],
        alive: true
      });

      this.emitter.cooldown = 0.18;
      this.emitter.recoil = 1;
      game.recordAttempt();
      if (typeof game.audio.playLaunch === 'function') {
        game.audio.playLaunch(bandIdx);
      } else {
        game.audio.playSpectralChime(bandIdx, 0.09);
      }
      this._spawnCollisionEffects(sx, sy, LS.CONFIG.SPECTRAL_BANDS[bandIdx].color, 7, false);
    }

    /* ----------------------------------------------------------------------
       Vector Collision & Reflection Solver (Shared by Gameplay & Aim Preview)
       ---------------------------------------------------------------------- */

    _reflectVector(vx, vy, nx, ny) {
      const dot = vx * nx + vy * ny;
      return {
        rx: vx - 2 * dot * nx,
        ry: vy - 2 * dot * ny
      };
    }

    /**
     * Continuous ray-capsule intersection against all angled bumper walls.
     * Tests both offset reflective side faces and rounded endcaps.
     */
    _findNearestBumperHit(ox, oy, dx, dy, ignoreBumperId) {
      let best = null;
      const ex = ox + dx;
      const ey = oy + dy;
      const rayMinX = ox < ex ? ox : ex;
      const rayMaxX = ox > ex ? ox : ex;
      const rayMinY = oy < ey ? oy : ey;
      const rayMaxY = oy > ey ? oy : ey;
      const a = dx * dx + dy * dy;

      for (let idx = 0; idx < this.bumpers.length; idx += 1) {
        const b = this.bumpers[idx];
        if (b.id === ignoreBumperId) continue;

        // O(1) AABB broad-phase cull
        if (rayMaxX < b.minX || rayMinX > b.maxX || rayMaxY < b.minY || rayMinY > b.maxY) {
          continue;
        }

        const dot = dx * b.nx + dy * b.ny;
        const fnx = dot <= 0 ? b.nx : -b.nx;
        const fny = dot <= 0 ? b.ny : -b.ny;
        const faceDot = dx * fnx + dy * fny;

        // 1. Offset face segment intersection
        if (faceDot < -1e-6) {
          const sx = b.x2 - b.x1;
          const sy = b.y2 - b.y1;
          const ax = b.x1 + fnx * b.radius;
          const ay = b.y1 + fny * b.radius;
          const denom = dx * sy - dy * sx;

          if (Math.abs(denom) > 1e-7) {
            const qpx = ax - ox;
            const qpy = ay - oy;
            const t = (qpx * sy - qpy * sx) / denom;
            const u = (qpx * dy - qpy * dx) / denom;

            if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
              if (!best || t < best.t) {
                best = {
                  bumper: b,
                  t,
                  hx: ox + dx * t,
                  hy: oy + dy * t,
                  nx: fnx,
                  ny: fny
                };
              }
            }
          }
        }

        // 2. Rounded brass endcap intersections (zero array allocation)
        if (a > 1e-8) {
          const rSq = b.radius * b.radius;
          for (let c = 0; c < 2; c += 1) {
            const cx = c === 0 ? b.x1 : b.x2;
            const cy = c === 0 ? b.y1 : b.y2;
            const fx = ox - cx;
            const fy = oy - cy;
            const bCoef = 2 * (fx * dx + fy * dy);
            const cCoef = fx * fx + fy * fy - rSq;
            const disc = bCoef * bCoef - 4 * a * cCoef;
            if (disc >= 0) {
              const t = (-bCoef - Math.sqrt(disc)) / (2 * a);
              if (t >= 0 && t <= 1) {
                const hx = ox + dx * t;
                const hy = oy + dy * t;
                const len = Math.hypot(hx - cx, hy - cy) || 1;
                const enx = (hx - cx) / len;
                const eny = (hy - cy) / len;
                if (dx * enx + dy * eny < 0 && (!best || t < best.t)) {
                  best = { bumper: b, t, hx, hy, nx: enx, ny: eny };
                }
              }
            }
          }
        }
      }

      return best;
    }

    _updateBands(game, dt) {
      const subSteps = 4;
      const stepDt = dt / subSteps;
      this._maxSparks = game.session.reducedParticles ? 60 : 140;
      this._trailSparkTimer += dt;
      const emitTrailSpark = this._trailSparkTimer >= (game.session.reducedParticles ? 0.055 : 0.025);
      if (emitTrailSpark) {
        this._trailSparkTimer = 0;
      }

      for (const b of this.bands) {
        if (!b.alive) continue;
        const bandColor = LS.CONFIG.SPECTRAL_BANDS[b.bandIndex].color;

        for (let s = 0; s < subSteps; s += 1) {
          if (!b.alive) break;

          const prevX = b.x;
          const prevY = b.y;
          const stepDx = b.vx * stepDt;
          const stepDy = b.vy * stepDt;

          // 1. Check Angled Bumper Wall vs Tangled Warp Hazard (nearest hit wins)
          const bumperHit = this._findNearestBumperHit(prevX, prevY, stepDx, stepDy, b.lastBumperId);
          const warpHit = this.warpManager.findNearestHit(prevX, prevY, stepDx, stepDy);

          if (warpHit && (!bumperHit || warpHit.t <= bumperHit.t)) {
            b.trail.push({ x: warpHit.hx, y: warpHit.hy });
            b.alive = false;
            this.failureFlash = 1.0;
            this._triggerShake(9.5, 0.28);
            this.warpManager.triggerFailureEffect(warpHit.warp, warpHit.hx, warpHit.hy, bandColor);
            game.audio.playHazardHit();

            if (!this.levelCompleted) {
              game.session.levelWarpHits += 1;
              const left = game.loseAttempt();
              if (left <= 0) {
                this.outOfAttempts = true;
                if (typeof game.audio.playLevelFailure === 'function') {
                  game.audio.playLevelFailure();
                }
                this._setStatus('Weave severed! All available attempts exhausted — retry chapter.', 8.0);
              } else {
                this._setStatus(
                  `Tangled warp severed your light band! ${left} attempt${left === 1 ? '' : 's'} remaining.`,
                  3.8
                );
              }
            } else {
              this._setStatus('Tangled warp hazard struck!', 2.4);
            }
            break;
          }

          if (bumperHit) {
            b.x = bumperHit.hx + bumperHit.nx * 0.8;
            b.y = bumperHit.hy + bumperHit.ny * 0.8;
            const { rx, ry } = this._reflectVector(b.vx, b.vy, bumperHit.nx, bumperHit.ny);
            b.vx = rx;
            b.vy = ry;
            b.bumperBounces += 1;
            b.bounces += 1;
            b.lastBumperId = bumperHit.bumper.id;

            // Record exact vertex in trail for crisp angled corners
            b.trail.push({ x: bumperHit.hx, y: bumperHit.hy });

            bumperHit.bumper.hitGlow = 1;
            bumperHit.bumper.lastHitColor = bandColor;
            this._spawnReboundBurst(bumperHit.hx, bumperHit.hy, bandColor, b.bumperBounces);
            this._triggerShake(b.bumperBounces >= 2 ? 4.0 : 2.3, 0.14);
            if (typeof game.audio.playReflect === 'function') {
              game.audio.playReflect(b.bandIndex, b.bumperBounces);
            } else {
              game.audio.playSpectralChime(b.bandIndex, 0.09);
            }
            continue;
          }

          b.x += stepDx;
          b.y += stepDy;
          b.lastBumperId = null;

          // 2. Left / Right Loom Frame Upright Reflection
          if (b.x <= this.bounds.left) {
            b.x = this.bounds.left + 0.5;
            b.vx = Math.abs(b.vx);
            b.bounces += 1;
            b.trail.push({ x: this.bounds.left, y: b.y });
            this._spawnCollisionEffects(b.x, b.y, bandColor, 7, false);
            game.audio.playShuttleClick();
          } else if (b.x >= this.bounds.right) {
            b.x = this.bounds.right - 0.5;
            b.vx = -Math.abs(b.vx);
            b.bounces += 1;
            b.trail.push({ x: this.bounds.right, y: b.y });
            this._spawnCollisionEffects(b.x, b.y, bandColor, 7, false);
            game.audio.playShuttleClick();
          }

          // 3. Shuttle-Weft Spectroscope Prism Interception
          if (
            !b.refracted &&
            b.vy < 0 &&
            prevY >= this.shuttle.y &&
            b.y <= this.shuttle.y &&
            Math.abs(b.x - this.shuttle.x) <= this.shuttle.w * 0.5
          ) {
            b.refracted = true;
            this.shuttle.pulse = 1;
            const hitOffset = (b.x - this.shuttle.x) / (this.shuttle.w * 0.5);
            const dispersionOffset = (b.bandIndex - 2) * 0.08;
            const exitAngle =
              -Math.PI * 0.5 + this.shuttle.prismTilt + hitOffset * 0.34 + dispersionOffset;
            const speed = 820;
            b.vx = Math.cos(exitAngle) * speed;
            b.vy = Math.sin(exitAngle) * speed;
            b.y = this.shuttle.y - 2;
            b.trail.push({ x: b.x, y: this.shuttle.y });

            this._spawnCollisionEffects(b.x, b.y, bandColor, 14, true);
            game.audio.playSpectralChime(b.bandIndex, 0.11);
          }

          // 4. Elemental Lock / Spectrum Bar Arrival
          if (b.y <= this.spectrumBar.y + this.spectrumBar.h + 4) {
            this._handleSpectrumHit(game, b);
            b.alive = false;
            break;
          }

          // 5. Bottom floor termination
          if (b.bounces > 8 || b.y >= this.bounds.bottom) {
            this._spawnCollisionEffects(b.x, Math.min(b.y, this.bounds.bottom), bandColor, 6, false);
            b.alive = false;
            break;
          }
        }

        b.trail.push({ x: b.x, y: b.y });
        while (b.trail.length > 28) {
          b.trail.shift();
        }

        if (b.alive && emitTrailSpark && this.sparks.length < this._maxSparks) {
          this.sparks.push({
            x: b.x + (Math.random() - 0.5) * 6,
            y: b.y + (Math.random() - 0.5) * 6,
            vx: -b.vx * 0.08 + (Math.random() - 0.5) * 24,
            vy: -b.vy * 0.08 + (Math.random() - 0.5) * 24,
            life: 0.24 + Math.random() * 0.16,
            maxLife: 0.4,
            color: b.bumperBounces > 0 && Math.random() > 0.65 ? '#f6df9d' : bandColor,
            size: 1.4 + Math.random() * 1.4
          });
        }
      }

      if (this.bands.length > 24) {
        this.bands = this.bands.filter((item) => item.alive);
      } else {
        this.bands = this.bands.filter((item) => item.alive || item.trail.length > 1);
      }
    }

    _handleSpectrumHit(game, bandObj) {
      const lvl = game.getCurrentLevel();
      const result = this.lockManager.evaluateRayHit(game, bandObj, this.spectrumBar);

      if (result.blockedDirect) {
        this.shieldFlash = 1;
        this.shieldFlashX = Math.max(
          this.spectrumBar.x,
          Math.min(this.spectrumBar.x + this.spectrumBar.w, bandObj.x)
        );
        this._triggerShake(4.2, 0.16);
        this._spawnCollisionEffects(bandObj.x, this.spectrumBar.y + this.spectrumBar.h + 4, '#ff6b8b', 14, true);
        game.audio.playShuttleClick();
      }

      if (result.mismatch) {
        game.session.levelMismatches += 1;
      }

      if (result.points > 0) {
        game.addLevelResonancePoints(result.points);
        if (result.bumperBounces >= 2 && typeof game.unlockAchievement === 'function') {
          game.unlockAchievement('crystal_tactician');
        }
      }

      if (result.newlyCompleted && !this.levelCompleted) {
        this.levelCompleted = true;
        game.completeLevel(lvl.number);
        this._triggerShake(lvl.hasGrandFinale ? 11.0 : 7.0, 0.42);
        if (lvl.hasGrandFinale) {
          this.grandFinale = this.grandFinaleDuration;
          this.victoryDelay = 3.85;
          if (game.audio && typeof game.audio.playGrandFinale === 'function') {
            game.audio.playGrandFinale();
          }
        } else if (lvl.hasResonanceFinale) {
          this.resonanceFinale = this.resonanceFinaleDuration;
          this.victoryDelay = 1.95;
          if (game.audio && typeof game.audio.playComboResonance === 'function') {
            game.audio.playComboResonance();
          }
        } else {
          this.victoryDelay = 0.85;
        }
      }

      if (result.statusText) {
        this._setStatus(result.statusText, result.newlyCompleted ? 8.0 : 4.0);
      }
    }

    _spawnReboundBurst(x, y, color, bounceCount) {
      const gold = LS.CONFIG.PALETTE.antiqueGoldLight;
      const count = bounceCount >= 2 ? 20 : 15;
      for (let i = 0; i < count; i += 1) {
        if (this.sparks.length >= this._maxSparks) break;
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.45;
        const speed = 65 + Math.random() * (bounceCount >= 2 ? 190 : 155);
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.34 + Math.random() * 0.34,
          maxLife: 0.68,
          color: i % 3 === 0 ? gold : color,
          size: 1.9 + Math.random() * 2.2
        });
      }
      this.rings.push({
        x,
        y,
        radius: 6,
        maxRadius: bounceCount >= 2 ? 48 : 38,
        life: 0.42,
        maxLife: 0.42,
        color
      });
      if (bounceCount >= 2) {
        this.rings.push({
          x,
          y,
          radius: 4,
          maxRadius: 30,
          life: 0.32,
          maxLife: 0.32,
          color: gold
        });
      }
    }

    _spawnVictoryCelebrate(lvl, reducedParticles) {
      const locks = this.lockManager ? this.lockManager.locks : [];
      const burstPerLock = reducedParticles ? 10 : 20;
      for (const lock of locks) {
        this._spawnCollisionEffects(lock.x, lock.medallionY, lock.band.color, burstPerLock, true);
      }
      const centerColor = lvl && lvl.theme === 'grand' ? '#f6df9d' : '#72e6ff';
      this._spawnCollisionEffects(640, 290, centerColor, reducedParticles ? 12 : 24, true);
    }

    _spawnCollisionEffects(x, y, color, count, withRing) {
      const cap = this._maxSparks || 140;
      for (let i = 0; i < count; i += 1) {
        if (this.sparks.length >= cap) break;
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.55;
        const speed = 50 + Math.random() * 155;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.35 + Math.random() * 0.38,
          maxLife: 0.73,
          color,
          size: 1.8 + Math.random() * 2.4
        });
      }
      if (withRing) {
        this.rings.push({
          x,
          y,
          radius: 6,
          maxRadius: 38,
          life: 0.42,
          maxLife: 0.42,
          color
        });
      }
    }

    _updateEffects(dt) {
      for (const s of this.sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.93;
        s.vy *= 0.93;
        s.life -= dt;
      }
      this.sparks = this.sparks.filter((s) => s.life > 0);

      for (const r of this.rings) {
        r.life -= dt;
        const progress = 1 - Math.max(0, r.life / r.maxLife);
        r.radius = 6 + (r.maxRadius - 6) * progress;
      }
      this.rings = this.rings.filter((r) => r.life > 0);
    }

    /**
     * Exact live preview trajectory using the identical bumper & shuttle reflection solver.
     */
    _computeAimPreview(activeBandIndex) {
      const segments = [];
      const reboundNodes = [];
      let x = this.emitter.x + Math.cos(this.emitter.angle) * 28;
      let y = this.emitter.y + Math.sin(this.emitter.angle) * 28;
      let vx = Math.cos(this.emitter.angle);
      let vy = Math.sin(this.emitter.angle);
      let refracted = false;
      let bumperBounces = 0;
      let lastBumperId = null;

      let currentSegment = { indirect: false, points: [{ x, y }] };
      const stepSize = 8;

      for (let i = 0; i < 140; i += 1) {
        const prevX = x;
        const prevY = y;
        const stepDx = vx * stepSize;
        const stepDy = vy * stepSize;

        const hit = this._findNearestBumperHit(prevX, prevY, stepDx, stepDy, lastBumperId);
        const warpHit = this.warpManager.findNearestHit(prevX, prevY, stepDx, stepDy);

        if (warpHit && (!hit || warpHit.t <= hit.t)) {
          warpHit.warp.previewTargeted = true;
          currentSegment.points.push({ x: warpHit.hx, y: warpHit.hy });
          segments.push(currentSegment);
          return {
            segments,
            reboundNodes,
            hitTop: false,
            hitWarp: true,
            endX: warpHit.hx,
            endY: warpHit.hy,
            validIndirect: false
          };
        }

        if (hit) {
          currentSegment.points.push({ x: hit.hx, y: hit.hy });
          segments.push(currentSegment);

          const { rx, ry } = this._reflectVector(vx, vy, hit.nx, hit.ny);
          vx = rx;
          vy = ry;
          x = hit.hx + hit.nx * 0.8;
          y = hit.hy + hit.ny * 0.8;
          bumperBounces += 1;
          lastBumperId = hit.bumper.id;
          reboundNodes.push({ x: hit.hx, y: hit.hy });

          currentSegment = { indirect: true, points: [{ x: hit.hx, y: hit.hy }] };
          continue;
        }

        x += stepDx;
        y += stepDy;
        lastBumperId = null;

        if (x <= this.bounds.left) {
          x = this.bounds.left + 0.5;
          vx = Math.abs(vx);
          currentSegment.points.push({ x: this.bounds.left, y });
        } else if (x >= this.bounds.right) {
          x = this.bounds.right - 0.5;
          vx = -Math.abs(vx);
          currentSegment.points.push({ x: this.bounds.right, y });
        }

        if (
          !refracted &&
          vy < 0 &&
          prevY >= this.shuttle.y &&
          y <= this.shuttle.y &&
          Math.abs(x - this.shuttle.x) <= this.shuttle.w * 0.5
        ) {
          refracted = true;
          currentSegment.points.push({ x, y: this.shuttle.y });
          const hitOffset = (x - this.shuttle.x) / (this.shuttle.w * 0.5);
          const dispersionOffset = (activeBandIndex - 2) * 0.08;
          const exitAngle =
            -Math.PI * 0.5 + this.shuttle.prismTilt + hitOffset * 0.34 + dispersionOffset;
          vx = Math.cos(exitAngle);
          vy = Math.sin(exitAngle);
          y = this.shuttle.y - 2;
        }

        if (y <= this.spectrumBar.y + this.spectrumBar.h + 4) {
          currentSegment.points.push({ x, y: this.spectrumBar.y + this.spectrumBar.h + 4 });
          segments.push(currentSegment);
          return {
            segments,
            reboundNodes,
            hitTop: true,
            endX: x,
            endY: this.spectrumBar.y + this.spectrumBar.h + 4,
            validIndirect: bumperBounces >= 1,
            reboundCount: bumperBounces
          };
        }

        if (y >= this.bounds.bottom) {
          currentSegment.points.push({ x, y: this.bounds.bottom });
          segments.push(currentSegment);
          return {
            segments,
            reboundNodes,
            hitTop: false,
            endX: x,
            endY: this.bounds.bottom,
            validIndirect: bumperBounces >= 1,
            reboundCount: bumperBounces
          };
        }
      }

      currentSegment.points.push({ x, y });
      segments.push(currentSegment);
      return {
        segments,
        reboundNodes,
        hitTop: false,
        endX: x,
        endY: y,
        validIndirect: bumperBounces >= 1,
        reboundCount: bumperBounces
      };
    }

    render(game, ctx) {
      const lvl = game.getCurrentLevel();
      const activeBand = LS.CONFIG.SPECTRAL_BANDS[game.session.activeBandIndex];

      // 1. Fantasy Weaving Loft behind framed chamber (crystal-themed on Level 2)
      const isCrystal = lvl.theme === 'crystal';
      game.loft.render(ctx, game.session.activeBandIndex, null, lvl.theme || 'loft');
      ctx.fillStyle = isCrystal ? 'rgba(6, 14, 38, 0.74)' : 'rgba(5, 9, 20, 0.8)';
      ctx.fillRect(0, 0, this.width, this.height);

      // Subtle Screen Shake offset on chamber gameplay layers
      ctx.save();
      if (this.shakeTime > 0 && this.shakeIntensity > 0) {
        const decay = this.shakeTime / Math.max(0.05, this.shakeDuration);
        const mag = this.shakeIntensity * decay;
        const sx = Math.sin(this.time * 68) * mag;
        const sy = Math.cos(this.time * 83) * mag * 0.78;
        ctx.translate(sx, sy);
      }

      // 2. Loom Chamber Frame + Floating Chamber Stardust
      this._renderPlayfieldFrame(ctx, lvl, game.session.reducedParticles);

      // 3. Top Absorption Spectrum Bar & Direct-Path Shield Barrier
      this._renderAbsorptionSpectrum(ctx);

      // 4. Matched Harmonic Threads
      this._renderMatchedWeaveThreads(ctx);

      // 5. Dotted Aim Preview Ray (highlighting direct vs indirect rebound paths)
      this._renderAimPreview(ctx, activeBand, game.session.activeBandIndex);

      // 6. Angled Bumper Walls & Tangled Warp Obstacles
      this._renderAngledBumpers(ctx, lvl);
      this.warpManager.render(ctx);

      // 7. Horizontal Weft Rail & Shuttle-Weft Spectroscope
      this._renderWeftRailAndShuttle(ctx, activeBand);

      // 8. Controllable Light Emitter Turret
      this._renderLightEmitter(ctx, activeBand);

      // 9. Flying Light Bands (Glow Trails) & Collision Effects (Rings + Sparks)
      this._renderFlyingBands(ctx);
      this._renderCollisionEffects(ctx);

      // Crimson Failure Vignette Pulse
      if (this.failureFlash > 0.02) {
        this._renderFailureFlash(ctx);
      }

      // Level 4 Elemental Resonance or Level 5 Grand Spectroscope Finale
      if (this.grandFinale > 0.01) {
        this._renderGrandSpectroscopeFinale(ctx, lvl);
      } else if (this.resonanceFinale > 0.01) {
        this._renderElementalResonanceFinale(ctx, lvl);
      }
      ctx.restore();

      // 10. Reusable In-Game HUD & Level Objectives Card
      game.hud.render(game, ctx);
      this._renderObjectivesCard(game, ctx, lvl);

      // 11. Bottom Spectral Swatch & Control Dock
      this._renderBottomDock(game, ctx, activeBand);

      // 12. Out-of-Attempts or Victory Screen Overlay
      if (this.outOfAttempts) {
        this._renderOutOfAttemptsOverlay(ctx, lvl);
      } else if (this.showVictory) {
        this._renderVictoryScreen(game, ctx, lvl);
      }
    }

    _renderPlayfieldFrame(ctx, lvl, reducedParticles = false) {
      const P = LS.CONFIG.PALETTE;
      const isCrystal = lvl && lvl.theme === 'crystal';
      const isTangled = lvl && lvl.theme === 'tangled';
      const isElemental = lvl && lvl.theme === 'elemental';
      const isGrand = lvl && lvl.theme === 'grand';
      ctx.save();
      this._roundRectPath(ctx, 64, 80, 1152, 562, 14);
      if (isCrystal) {
        const cGrad = ctx.createRadialGradient(640, 290, 40, 640, 350, 660);
        cGrad.addColorStop(0, 'rgba(18, 42, 92, 0.72)');
        cGrad.addColorStop(0.55, 'rgba(11, 22, 56, 0.76)');
        cGrad.addColorStop(1, 'rgba(6, 12, 32, 0.82)');
        ctx.fillStyle = cGrad;
      } else if (isTangled) {
        const tGrad = ctx.createRadialGradient(640, 310, 40, 640, 360, 660);
        tGrad.addColorStop(0, 'rgba(38, 14, 48, 0.74)');
        tGrad.addColorStop(0.55, 'rgba(20, 12, 36, 0.78)');
        tGrad.addColorStop(1, 'rgba(10, 6, 20, 0.86)');
        ctx.fillStyle = tGrad;
      } else if (isElemental) {
        const eGrad = ctx.createRadialGradient(640, 310, 40, 640, 350, 660);
        eGrad.addColorStop(0, 'rgba(24, 34, 72, 0.74)');
        eGrad.addColorStop(0.55, 'rgba(14, 20, 48, 0.78)');
        eGrad.addColorStop(1, 'rgba(7, 10, 28, 0.86)');
        ctx.fillStyle = eGrad;
      } else if (isGrand) {
        const gGrad = ctx.createRadialGradient(640, 285, 40, 640, 340, 680);
        gGrad.addColorStop(0, 'rgba(36, 36, 88, 0.72)');
        gGrad.addColorStop(0.5, 'rgba(18, 22, 58, 0.78)');
        gGrad.addColorStop(1, 'rgba(6, 8, 24, 0.88)');
        ctx.fillStyle = gGrad;
      } else {
        ctx.fillStyle = 'rgba(7, 13, 30, 0.72)';
      }
      ctx.fill();
      ctx.strokeStyle = isCrystal
        ? 'rgba(114, 230, 255, 0.52)'
        : isTangled
          ? 'rgba(255, 93, 122, 0.44)'
          : isElemental
            ? 'rgba(243, 212, 131, 0.54)'
            : isGrand
              ? 'rgba(246, 223, 157, 0.68)'
              : 'rgba(212, 175, 90, 0.44)';
      ctx.lineWidth = isGrand ? 2.0 : 1.6;
      ctx.stroke();

      ctx.strokeStyle = isCrystal
        ? 'rgba(114, 230, 255, 0.06)'
        : isTangled
          ? 'rgba(255, 93, 122, 0.055)'
          : isElemental || isGrand
            ? 'rgba(243, 212, 131, 0.065)'
            : 'rgba(212, 175, 90, 0.05)';
      ctx.lineWidth = 1;
      for (let gx = 136; gx < 1160; gx += 64) {
        ctx.beginPath();
        ctx.moveTo(gx, 148);
        ctx.lineTo(gx, 628);
        ctx.stroke();
      }
      for (let gy = 180; gy < 620; gy += 58) {
        ctx.beginPath();
        ctx.moveTo(100, gy);
        ctx.lineTo(1180, gy);
        ctx.stroke();
      }

      // Faceted quartz crystal pillars, tangled webbing, elemental rings, or Grand Master Mechanism
      if (isCrystal) {
        this._renderChamberQuartzClusters(ctx);
      } else if (isTangled) {
        this._renderChamberTangledWebbing(ctx);
      } else if (isElemental) {
        this._renderChamberElementalAura(ctx);
      } else if (isGrand) {
        this._renderChamberGrandLoom(ctx);
      }

      for (const wallX of [this.bounds.left - 8, this.bounds.right]) {
        const g = ctx.createLinearGradient(wallX, 0, wallX + 8, 0);
        if (isCrystal) {
          g.addColorStop(0, '#3a6fa8');
          g.addColorStop(0.5, '#b8f3ff');
          g.addColorStop(1, '#6854a8');
        } else {
          g.addColorStop(0, '#6a4b1f');
          g.addColorStop(0.5, P.antiqueGoldLight);
          g.addColorStop(1, '#583d16');
        }
        ctx.fillStyle = g;
        ctx.fillRect(wallX, 94, 8, 536);
      }

      // Ambient drifting chamber stardust motes
      const mLimit = reducedParticles ? 10 : this._chamberMotes.length;
      const accentHex = isCrystal ? '#72e6ff' : isTangled ? '#ff85a1' : P.antiqueGoldLight;
      for (let i = 0; i < mLimit; i += 1) {
        const m = this._chamberMotes[i];
        const flicker = 0.5 + 0.5 * Math.sin(this.time * 2.1 + m.phase);
        ctx.globalAlpha = m.alpha * flicker;
        ctx.fillStyle = m.isGold ? P.antiqueGoldLight : accentHex;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    _renderChamberQuartzClusters(ctx) {
      const clusters = [
        // Left chamber crystal facets
        { x: 96, y: 196, dx: 24, dy: -36, h: 52, color: 'rgba(114, 230, 255, 0.22)' },
        { x: 96, y: 392, dx: 28, dy: 28, h: 64, color: 'rgba(183, 133, 255, 0.2)' },
        { x: 96, y: 520, dx: 20, dy: -24, h: 42, color: 'rgba(114, 230, 255, 0.18)' },
        // Right chamber crystal facets
        { x: 1184, y: 196, dx: -24, dy: -32, h: 50, color: 'rgba(183, 133, 255, 0.22)' },
        { x: 1184, y: 395, dx: -28, dy: 26, h: 60, color: 'rgba(114, 230, 255, 0.2)' },
        { x: 1184, y: 515, dx: -20, dy: -22, h: 40, color: 'rgba(183, 133, 255, 0.18)' }
      ];

      ctx.save();
      for (const c of clusters) {
        ctx.fillStyle = c.color;
        ctx.strokeStyle = 'rgba(205, 245, 255, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y - c.h * 0.45);
        ctx.lineTo(c.x + c.dx, c.y + c.dy * 0.3);
        ctx.lineTo(c.x, c.y + c.h * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Faint diagonal prismatic caustics
      ctx.globalCompositeOperation = 'screen';
      const shimmer = 0.05 + 0.02 * Math.sin(this.time * 1.4);
      ctx.fillStyle = `rgba(114, 230, 255, ${shimmer.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(140, 148);
      ctx.lineTo(290, 148);
      ctx.lineTo(520, 628);
      ctx.lineTo(360, 628);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _renderChamberTangledWebbing(ctx) {
      ctx.save();
      ctx.strokeStyle = 'rgba(214, 51, 132, 0.16)';
      ctx.lineWidth = 1.2;
      const webLines = [
        [96, 155, 220, 96],
        [96, 200, 280, 96],
        [96, 560, 240, 634],
        [1184, 155, 1060, 96],
        [1184, 200, 1000, 96],
        [1184, 560, 1040, 634]
      ];
      for (const [x1, y1, x2, y2] of webLines) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderAbsorptionSpectrum(ctx) {
      const P = LS.CONFIG.PALETTE;
      const sb = this.spectrumBar;

      ctx.save();
      this._roundRectPath(ctx, sb.x - 10, sb.y - 8, sb.w + 20, sb.h + 16, 10);
      ctx.fillStyle = '#091229';
      ctx.fill();
      ctx.strokeStyle = P.antiqueGold;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const specGrad = ctx.createLinearGradient(sb.x, 0, sb.x + sb.w, 0);
      specGrad.addColorStop(0, '#ff5d7a');
      specGrad.addColorStop(0.28, '#ffbe55');
      specGrad.addColorStop(0.5, '#5ce6a0');
      specGrad.addColorStop(0.72, '#59c3ff');
      specGrad.addColorStop(1, '#b785ff');
      this._roundRectPath(ctx, sb.x, sb.y, sb.w, sb.h, 5);
      ctx.fillStyle = specGrad;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Direct-Path Rejection Barrier beneath spectrum bar
      const shieldY = sb.y + sb.h + 5;
      ctx.strokeStyle =
        this.shieldFlash > 0.05
          ? `rgba(255, 107, 139, ${(0.4 + 0.6 * this.shieldFlash).toFixed(2)})`
          : 'rgba(114, 230, 255, 0.28)';
      ctx.lineWidth = this.shieldFlash > 0.05 ? 2.4 : 1.4;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(sb.x, shieldY);
      ctx.lineTo(sb.x + sb.w, shieldY);
      ctx.stroke();
      ctx.setLineDash([]);

      if (this.shieldFlash > 0.05) {
        const flashGrad = ctx.createRadialGradient(
          this.shieldFlashX,
          shieldY,
          2,
          this.shieldFlashX,
          shieldY,
          56 * (1.2 - 0.2 * this.shieldFlash)
        );
        flashGrad.addColorStop(0, `rgba(255, 107, 139, ${(0.65 * this.shieldFlash).toFixed(3)})`);
        flashGrad.addColorStop(1, 'rgba(255, 107, 139, 0)');
        ctx.fillStyle = flashGrad;
        ctx.beginPath();
        ctx.arc(this.shieldFlashX, shieldY, 56, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Render reusable Elemental Locks, Absorption Line Signatures & Unlock Animations
      this.lockManager.render(ctx, this.time);
    }

    _renderAngledBumpers(ctx, lvl) {
      const P = LS.CONFIG.PALETTE;
      const isCrystal = lvl && (lvl.theme === 'crystal' || lvl.theme === 'grand');
      const isGrand = lvl && lvl.theme === 'grand';

      for (const b of this.bumpers) {
        ctx.save();
        ctx.translate(b.cx, b.cy);
        const angle = Math.atan2(b.ty, b.tx);
        ctx.rotate(angle);

        const half = b.length * 0.5;
        const r = b.radius;

        // Lightweight halo stroke when idle; GPU shadow only during active collision flash
        if (b.hitGlow > 0.02) {
          ctx.shadowColor = b.lastHitColor;
          ctx.shadowBlur = 16 * b.hitGlow + 6;
        } else {
          this._roundRectPath(ctx, -half - 2, -r - 2, b.length + 4, r * 2 + 4, r + 2);
          ctx.strokeStyle = isGrand
            ? 'rgba(246, 223, 157, 0.2)'
            : isCrystal
              ? 'rgba(130, 232, 255, 0.18)'
              : 'rgba(114, 230, 255, 0.12)';
          ctx.lineWidth = 4;
          ctx.stroke();
        }

        // Beveled Bumper Capsule Body
        this._roundRectPath(ctx, -half, -r, b.length, r * 2, r);
        const barGrad = ctx.createLinearGradient(0, -r, 0, r);
        if (isGrand) {
          barGrad.addColorStop(0, b.hitGlow > 0.1 ? '#ffffff' : '#ffeaa8');
          barGrad.addColorStop(0.5, '#2b478f');
          barGrad.addColorStop(1, '#9be8ff');
        } else if (isCrystal) {
          barGrad.addColorStop(0, b.hitGlow > 0.1 ? '#ffffff' : '#b8f4ff');
          barGrad.addColorStop(0.5, '#2b4f9c');
          barGrad.addColorStop(1, '#b785ff');
        } else {
          barGrad.addColorStop(0, b.hitGlow > 0.1 ? '#ffffff' : '#8ce8ff');
          barGrad.addColorStop(0.5, '#1d3670');
          barGrad.addColorStop(1, '#d4af5a');
        }
        ctx.fillStyle = barGrad;
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = b.hitGlow > 0.1
          ? '#ffffff'
          : isGrand
            ? P.antiqueGoldLight
            : isCrystal
              ? '#a6eeff'
              : P.antiqueGoldLight;
        ctx.lineWidth = b.hitGlow > 0.1 ? 2.2 : 1.5;
        ctx.stroke();

        // Crystal facet ticks on crystal-themed bumpers
        if (isCrystal) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.lineWidth = 1;
          for (let fx = -half + 24; fx <= half - 24; fx += 26) {
            ctx.beginPath();
            ctx.moveTo(fx - 5, -r + 1);
            ctx.lineTo(fx + 5, r - 1);
            ctx.stroke();
          }
        }

        // Specular center mirror strip
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-half + 10, 0);
        ctx.lineTo(half - 10, 0);
        ctx.stroke();

        // Brass Endcap Studs
        for (const ex of [-half, half]) {
          ctx.fillStyle = P.antiqueGoldLight;
          ctx.beginPath();
          ctx.arc(ex, 0, r * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0a1226';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    _renderMatchedWeaveThreads(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const lock of this.lockManager.locks) {
        if (!lock.unlocked) continue;
        const band = lock.band;
        const sx = lock.x;
        const sx = lock.x;
        const sy = lock.medallionY + 26;
        const ey = this.shuttle.y;
        const wave = Math.sin(this.time * 2.5 + lock.bandIndex) * 5;
        const cxCtrl = sx + wave;
        const cyCtrl = (sy + ey) * 0.5;

        ctx.strokeStyle = band.glow.replace('0.45', '0.36');
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cxCtrl, cyCtrl, sx, ey);
        ctx.stroke();

        // Harmonic energy bead gliding along unlocked weave filament
        const prog = (this.time * 0.65 + lock.bandIndex * 0.27) % 1;
        const inv = 1 - prog;
        const bx = inv * inv * sx + 2 * inv * prog * cxCtrl + prog * prog * sx;
        const by = inv * inv * ey + 2 * inv * prog * cyCtrl + prog * prog * sy;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderAimPreview(ctx, activeBand, activeBandIndex) {
      const preview = this._computeAimPreview(activeBandIndex);
      if (preview.segments.length === 0) return;

      ctx.save();
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -(this.time * 38) % 14;

      for (const seg of preview.segments) {
        if (seg.points.length < 2) continue;
        ctx.strokeStyle = seg.indirect ? activeBand.color : 'rgba(174, 198, 240, 0.45)';
        ctx.globalAlpha = seg.indirect ? 0.78 : 0.42;
        ctx.lineWidth = seg.indirect ? 2.4 : 1.7;
        ctx.beginPath();
        ctx.moveTo(seg.points[0].x, seg.points[0].y);
        for (let i = 1; i < seg.points.length; i += 1) {
          ctx.lineTo(seg.points[i].x, seg.points[i].y);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Rebound nodes on angled bumpers
      ctx.globalAlpha = 0.9;
      for (const node of preview.reboundNodes) {
        ctx.fillStyle = LS.CONFIG.PALETTE.antiqueGoldLight;
        ctx.beginPath();
        ctx.moveTo(node.x, node.y - 5.5);
        ctx.lineTo(node.x + 5.5, node.y);
        ctx.lineTo(node.x, node.y + 5.5);
        ctx.lineTo(node.x - 5.5, node.y);
        ctx.closePath();
        ctx.fill();
      }

      // End reticle (Indirect Lock Ready vs Direct Blocked vs Tangled Hazard)
      if (preview.hitWarp) {
        ctx.strokeStyle = '#ff4d79';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(preview.endX, preview.endY, 10, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(preview.endX - 6, preview.endY - 6);
        ctx.lineTo(preview.endX + 6, preview.endY + 6);
        ctx.moveTo(preview.endX + 6, preview.endY - 6);
        ctx.lineTo(preview.endX - 6, preview.endY + 6);
        ctx.stroke();
      } else if (preview.hitTop) {
        if (preview.validIndirect) {
          ctx.strokeStyle = preview.reboundCount >= 2 ? '#72e6ff' : LS.CONFIG.PALETTE.antiqueGoldLight;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(preview.endX, preview.endY, 8, 0, Math.PI * 2);
          ctx.stroke();

          if (preview.reboundCount >= 2) {
            ctx.strokeStyle = LS.CONFIG.PALETTE.antiqueGoldLight;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(preview.endX, preview.endY, 12.5, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.fillStyle = activeBand.color;
          ctx.beginPath();
          ctx.arc(preview.endX, preview.endY, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = '#ff6b8b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(preview.endX - 5, preview.endY - 5);
          ctx.lineTo(preview.endX + 5, preview.endY + 5);
          ctx.moveTo(preview.endX + 5, preview.endY - 5);
          ctx.lineTo(preview.endX - 5, preview.endY + 5);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _renderWeftRailAndShuttle(ctx, activeBand) {
      const P = LS.CONFIG.PALETTE;
      const sh = this.shuttle;

      ctx.save();
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.38)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.bounds.left, sh.y);
      ctx.lineTo(this.bounds.right, sh.y);
      ctx.stroke();

      for (const rx of [sh.minX - sh.w * 0.5, sh.maxX + sh.w * 0.5]) {
        ctx.fillStyle = P.antiqueGold;
        ctx.fillRect(rx - 3, sh.y - 10, 6, 20);
      }

      ctx.translate(sh.x, sh.y);

      if (sh.pulse > 0.02) {
        const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 74);
        glow.addColorStop(0, activeBand.glow.replace('0.45', (0.5 * sh.pulse).toFixed(2)));
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 74, 0, Math.PI * 2);
        ctx.fill();
      }

      const hullGrad = ctx.createLinearGradient(0, -18, 0, 18);
      hullGrad.addColorStop(0, '#223a72');
      hullGrad.addColorStop(0.5, '#12224a');
      hullGrad.addColorStop(1, '#091228');
      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = P.antiqueGoldLight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-sh.w * 0.5, 0);
      ctx.quadraticCurveTo(0, -24, sh.w * 0.5, 0);
      ctx.quadraticCurveTo(0, 24, -sh.w * 0.5, 0);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(sh.prismTilt);
      ctx.fillStyle = 'rgba(180, 238, 255, 0.34)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(15, 10);
      ctx.lineTo(-15, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = activeBand.color;
      ctx.beginPath();
      ctx.arc(0, 1, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _renderLightEmitter(ctx, activeBand) {
      const P = LS.CONFIG.PALETTE;
      const em = this.emitter;
      const recoilOffset = em.recoil * 5;

      ctx.save();
      ctx.translate(em.x, em.y);

      ctx.strokeStyle = 'rgba(212, 175, 90, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 48, em.minAngle, em.maxAngle);
      ctx.stroke();

      for (let deg = -150; deg <= -30; deg += 30) {
        const rad = (deg * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * 42, Math.sin(rad) * 42);
        ctx.lineTo(Math.cos(rad) * 52, Math.sin(rad) * 52);
        ctx.stroke();
      }

      ctx.save();
      ctx.rotate(em.angle);
      ctx.translate(-recoilOffset, 0);

      ctx.fillStyle = '#182b58';
      ctx.strokeStyle = P.antiqueGoldLight;
      ctx.lineWidth = 2;
      this._roundRectPath(ctx, -10, -11, 42, 22, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = activeBand.color;
      ctx.beginPath();
      ctx.arc(32, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#0d1834';
      ctx.strokeStyle = P.antiqueGoldLight;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const angleDeg = Math.round((-em.angle * 180) / Math.PI);
      const tiltDeg = Math.round((this.shuttle.prismTilt * 180) / Math.PI);
      ctx.font = `600 11px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`AIM ${angleDeg}°`, -58, 0);

      // Interactive Touch & Mouse Prism Tilt Controls flanking readout
      ctx.textAlign = 'center';
      ctx.fillStyle = P.mutedText;
      ctx.fillText(`TILT ${tiltDeg >= 0 ? `+${tiltDeg}` : tiltDeg}°`, 102, 0);
      ctx.restore();

      for (const [btn, sym] of [
        [this.tiltMinusBtn, '−'],
        [this.tiltPlusBtn, '+']
      ]) {
        ctx.save();
        this._roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, 6);
        ctx.fillStyle = btn.hoverT > 0.2 ? 'rgba(34, 56, 112, 0.96)' : 'rgba(12, 22, 50, 0.88)';
        ctx.fill();
        ctx.strokeStyle = btn.hoverT > 0.2 ? P.antiqueGoldLight : 'rgba(212, 175, 90, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 14px ${LS.CONFIG.FONTS.mono}`;
        ctx.fillStyle = P.antiqueGoldLight;
        ctx.fillText(sym, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5 + 0.5);
        ctx.restore();
      }
    }

    _renderFlyingBands(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const b of this.bands) {
        const band = LS.CONFIG.SPECTRAL_BANDS[b.bandIndex];
        const len = b.trail.length;
        if (len > 1) {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const mid = Math.floor(len * 0.45);

          // 1a. Soft tapering tail half
          if (mid >= 1) {
            ctx.strokeStyle = band.color;
            ctx.globalAlpha = b.bumperBounces > 0 ? 0.14 : 0.08;
            ctx.lineWidth = b.bumperBounces > 0 ? 8 : 6;
            ctx.beginPath();
            ctx.moveTo(b.trail[0].x, b.trail[0].y);
            for (let i = 1; i <= mid; i += 1) {
              ctx.lineTo(b.trail[i].x, b.trail[i].y);
            }
            ctx.stroke();
          }

          // 1b. Luminous front bloom + crisp ribbon + white-hot core
          ctx.strokeStyle = band.color;
          ctx.globalAlpha = b.bumperBounces > 0 ? 0.34 : 0.2;
          ctx.lineWidth = b.bumperBounces > 0 ? 14 : 10;
          ctx.beginPath();
          ctx.moveTo(b.trail[mid].x, b.trail[mid].y);
          for (let i = mid + 1; i < len; i += 1) {
            ctx.lineTo(b.trail[i].x, b.trail[i].y);
          }
          ctx.stroke();

          ctx.globalAlpha = 0.9;
          ctx.lineWidth = b.refracted || b.bumperBounces > 0 ? 4.6 : 3.4;
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        if (b.alive) {
          ctx.globalAlpha = 1;
          const glow = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 21);
          glow.addColorStop(0, '#ffffff');
          glow.addColorStop(0.38, band.color);
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 21, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    _renderCollisionEffects(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const r of this.rings) {
        const alpha = Math.max(0, r.life / r.maxLife);
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.4 * alpha + 0.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (const s of this.sparks) {
        const alpha = Math.max(0, s.life / s.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderBottomDock(game, ctx, activeBand) {
      const P = LS.CONFIG.PALETTE;

      if (this.statusTimer > 0 && this.statusText) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.statusTimer * 1.5);
        this._roundRectPath(ctx, 102, 580, 424, 44, 9);
        ctx.fillStyle = 'rgba(8, 15, 36, 0.86)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 175, 90, 0.42)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `400 11.5px ${LS.CONFIG.FONTS.ui}`;
        ctx.fillStyle = P.ivory;
        this._drawWrappedStatusText(ctx, this.statusText, 314, 602, 398, 15);
        ctx.restore();
      }

      this._drawDockButton(ctx, this.loftBtn, P.antiqueGoldLight, false);

      for (const sw of this.swatchRects) {
        const selected = sw.index === game.session.activeBandIndex;
        const h = sw.hoverT;
        ctx.save();
        this._roundRectPath(ctx, sw.x, sw.y, sw.w, sw.h, 8);
        ctx.fillStyle = selected ? 'rgba(26, 44, 88, 0.96)' : 'rgba(11, 20, 44, 0.9)';
        ctx.fill();
        ctx.strokeStyle = selected || h > 0.2 ? sw.band.color : 'rgba(212, 175, 90, 0.32)';
        ctx.lineWidth = selected ? 2 : 1.2;
        ctx.stroke();

        ctx.fillStyle = sw.band.color;
        ctx.beginPath();
        ctx.arc(sw.x + 16, sw.y + sw.h * 0.5, 5.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = `600 11.5px ${LS.CONFIG.FONTS.mono}`;
        ctx.fillStyle = selected ? '#ffffff' : P.ivory;
        ctx.fillText(`[${sw.index + 1}] ${sw.band.wavelengthNm}nm`, sw.x + 28, sw.y + sw.h * 0.5 + 0.5);
        ctx.restore();
      }

      this._drawDockButton(ctx, this.launchBtn, activeBand.color, true);
      const lvl = game.getCurrentLevel();
      this.nextBtn.label =
        this.levelCompleted && lvl.number < LS.CONFIG.LEVELS.length ? 'Next Level →' : 'Chapters';
      this._drawDockButton(
        ctx,
        this.nextBtn,
        this.levelCompleted ? P.antiqueGoldLight : 'rgba(212, 175, 90, 0.6)',
        this.levelCompleted
      );
    }

    _drawDockButton(ctx, btn, accentColor, highlight) {
      const P = LS.CONFIG.PALETTE;
      const t = btn.hoverT;
      ctx.save();
      this._roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, 9);
      const grad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
      grad.addColorStop(0, t > 0.2 || highlight ? '#1c3165' : '#0f1c3e');
      grad.addColorStop(1, t > 0.2 || highlight ? '#0e1b3c' : '#081024');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = t > 0.2 || highlight ? accentColor : 'rgba(212, 175, 90, 0.45)';
      ctx.lineWidth = t > 0.2 ? 1.8 : 1.3;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 13.5px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = highlight || t > 0.2 ? '#ffffff' : P.ivory;
      ctx.fillText(btn.label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5 + 0.5);
      ctx.restore();
    }

    _drawWrappedStatusText(ctx, text, cx, cy, maxWidth, lineHeight) {
      const words = text.split(' ');
      const lines = [];
      let current = '';
      for (const word of words) {
        const next = current ? `${current} ${word}` : word;
        if (ctx.measureText(next).width > maxWidth && current) {
          lines.push(current);
          current = word;
          if (lines.length === 2) break;
        } else {
          current = next;
        }
      }
      if (current && lines.length < 2) lines.push(current);

      const startY = lines.length === 1 ? cy : cy - lineHeight * 0.5;
      for (let i = 0; i < lines.length; i += 1) {
        ctx.fillText(lines[i], cx, startY + i * lineHeight);
      }
    }

    _renderObjectivesCard(game, ctx, lvl) {
      const P = LS.CONFIG.PALETTE;
      const locks = this.lockManager.locks;
      const unlockedCount = locks.filter((l) => l.unlocked).length;

      const x = 796;
      const y = 532;
      const w = 408;
      const h = 100;

      ctx.save();
      this._roundRectPath(ctx, x, y, w, h, 10);
      ctx.fillStyle = 'rgba(8, 15, 36, 0.86)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Header
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 10.5px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.fillText(`LEVEL 0${lvl.number} OBJECTIVES`, x + 14, y + 16);

      ctx.textAlign = 'right';
      ctx.fillStyle = unlockedCount === locks.length ? P.antiqueGoldLight : P.mutedText;
      ctx.fillText(`${unlockedCount} / ${locks.length} LOCKS`, x + w - 14, y + 16);

      // Compact lock checklist (up to 4 locks in 2 columns if >2, or 1 column if <=2)
      const twoCol = locks.length > 2;
      for (let i = 0; i < locks.length; i += 1) {
        const l = locks[i];
        const col = twoCol ? i % 2 : 0;
        const row = twoCol ? Math.floor(i / 2) : i;
        const lx = x + 16 + col * 196;
        const ly = y + 38 + row * 19;

        ctx.fillStyle = l.unlocked ? P.antiqueGoldLight : l.band.color;
        ctx.beginPath();
        ctx.arc(lx + 4, ly, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.font = `500 11.5px ${LS.CONFIG.FONTS.ui}`;
        ctx.fillStyle = l.unlocked ? P.antiqueGoldLight : P.ivory;
        const reqTag = l.minRebounds >= 2 && !l.unlocked ? `${l.minRebounds}× ` : '';
        const keySpec = l.comboBands
          ? l.comboBands.map((idx) => idx + 1).join('+')
          : String(l.bandIndex + 1);
        const label = twoCol
          ? `${l.band.element} [${keySpec}] ${reqTag}${l.unlocked ? '✓' : `${l.hits}/${l.requiredHits}`}`
          : `${l.band.element} [${keySpec}] ${reqTag}(${l.band.wavelengthNm}nm) ${l.unlocked ? '✓' : `· ${l.hits}/${l.requiredHits}`}`;
        ctx.fillText(label, lx + 14, ly + 0.5);
      }

      // Dynamic Level Coaching Tip
      let tip = 'Bank rays off angled bumpers — direct paths are blocked.';
      if (!this.levelCompleted) {
        const nextLock = locks.find((l) => !l.unlocked);
        if (lvl.number === 1 && nextLock) {
          if (game.session.activeBandIndex !== nextLock.bandIndex) {
            tip = `Tip: Press [${nextLock.bandIndex + 1}] (${nextLock.band.element}) & aim at a bumper!`;
          } else {
            const sideHint = nextLock.bandIndex === 1 ? 'Left' : 'Right';
            tip = `Tip: Aim at ${sideHint} Bumper until ◎ shows, then Click!`;
          }
        } else if (lvl.number === 2 && nextLock) {
          if (nextLock.minRebounds >= 2) {
            tip = `Tip: Select Ember [1], aim at Upper-Right Relay → Upper-Left Prism!`;
          } else if (game.session.activeBandIndex !== nextLock.bandIndex) {
            tip = `Tip: Press [${nextLock.bandIndex + 1}] (${nextLock.band.element}) & aim at a lower bumper!`;
          } else {
            tip = `Tip: Bank ${nextLock.band.element} off the ${nextLock.bandIndex === 1 ? 'Lower-Left' : 'Lower-Right'} Crystal!`;
          }
        } else if (lvl.number === 3 && nextLock) {
          if (nextLock.minRebounds >= 2) {
            tip = `Tip: Time Verdant [3] off Upper-Left Relay → Upper-Right Prism!`;
          } else if (nextLock.bandIndex === 4) {
            tip = `Tip: Wait for the right warp gate to slide left, then bank Astral [5]!`;
          } else {
            tip = `Tip: Select Solaris [2] and bank off the Lower-Left bumper!`;
          }
        } else if (lvl.number === 4 && nextLock) {
          const needIdx = nextLock.comboBands
            ? nextLock.comboBands.find((idx) => !nextLock.matchedCombo.has(idx))
            : nextLock.bandIndex;
          const needBand = LS.CONFIG.SPECTRAL_BANDS[needIdx] || nextLock.band;
          if (nextLock.minRebounds >= 2) {
            if (game.session.activeBandIndex !== needIdx) {
              tip = `Tip: Press [${needIdx + 1}] (${needBand.element}) — Verdant needs 2× relay + center gate!`;
            } else {
              tip = `Tip: Time Center Warp Gate & 2× relay ${needBand.element} into Verdant!`;
            }
          } else if (game.session.activeBandIndex !== needIdx) {
            tip = `Tip: ${nextLock.band.element} Combo needs [${needIdx + 1}] (${needBand.element}) next!`;
          } else {
            const side = nextLock.bandIndex === 0 ? 'Left' : 'Right';
            tip = `Tip: Time ${side} Warp Gate & bank ${needBand.element} into ${nextLock.band.element}!`;
          }
        } else if (lvl.number === 5 && nextLock) {
          const needIdx = nextLock.comboBands
            ? nextLock.comboBands.find((idx) => !nextLock.matchedCombo.has(idx))
            : nextLock.bandIndex;
          const needBand = LS.CONFIG.SPECTRAL_BANDS[needIdx] || nextLock.band;
          if (game.session.activeBandIndex !== needIdx) {
            tip = `Tip: Press [${needIdx + 1}] (${needBand.element}) for ${nextLock.band.element} Seal (${unlockedCount}/4 Master Core)!`;
          } else if (nextLock.bandIndex === 4) {
            tip = `Tip: Bank ${needBand.element} 3× (Upper-Right Crown → Right Wing → Top Relay) into Astral!`;
          } else if (nextLock.minRebounds >= 2) {
            const side = nextLock.bandIndex === 1 ? 'Upper-Left Crown → Left Wing' : 'Upper-Right Crown → Right Wing';
            tip = `Tip: Bank ${needBand.element} 2× (${side}) into ${nextLock.band.element}!`;
          } else {
            tip = `Tip: Time Left Gate & bank ${needBand.element} off Lower-Left Bumper!`;
          }
        }
      }

      ctx.textAlign = 'left';
      ctx.font = `italic 11.5px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = P.antiqueGold;
      ctx.fillText(tip, x + 14, y + h - 14);
      ctx.restore();
    }

    _renderChamberElementalAura(ctx) {
      const cx = 640;
      const cy = 328;
      const rot = this.time * 0.14;

      ctx.save();
      // Soft concentric sacred resonance circles
      ctx.strokeStyle = 'rgba(243, 212, 131, 0.08)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 138, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.setLineDash([7, 9]);
      ctx.strokeStyle = 'rgba(104, 184, 255, 0.09)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, 198, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle 5-point elemental resonance polygon inside the chamber
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const a = ((i * 2) % 5) * ((Math.PI * 2) / 5) - Math.PI / 2;
        const px = Math.cos(a) * 138;
        const py = Math.sin(a) * 138;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      // Faint spectral halo nodes around the outer perimeter
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      for (let i = 0; i < bands.length; i++) {
        const a = -rot * 0.7 + (i * Math.PI * 2) / bands.length - Math.PI / 2;
        const nx = cx + Math.cos(a) * 198;
        const ny = cy + Math.sin(a) * 198;
        ctx.fillStyle = bands[i].glow;
        ctx.globalAlpha = 0.16;
        ctx.beginPath();
        ctx.arc(nx, ny, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(nx, ny, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderElementalResonanceFinale(ctx, lvl) {
      const P = LS.CONFIG.PALETTE;
      const dur = this.resonanceFinaleDuration || 1.9;
      const p = Math.max(0, Math.min(1, 1 - this.resonanceFinale / dur));
      const fade = p < 0.14 ? p / 0.14 : p > 0.86 ? (1 - p) / 0.14 : 1;
      const easeOut = 1 - Math.pow(1 - Math.min(1, p * 1.35), 3);
      const cx = 640;
      const cy = 325;

      ctx.save();
      // 1. Subtle focus wash over playfield
      ctx.fillStyle = `rgba(6, 10, 26, ${0.42 * fade})`;
      ctx.fillRect(64, 80, 1152, 562);

      // 2. Converging harmonic beams from every unlocked lock to resonance center
      const locks = this.lockManager ? this.lockManager.locks : [];
      for (let i = 0; i < locks.length; i++) {
        const lock = locks[i];
        const lx = lock.x;
        const ly = lock.medallionY;
        const grad = ctx.createLinearGradient(lx, ly, cx, cy);
        grad.addColorStop(0, lock.band.hex);
        grad.addColorStop(0.65, lock.band.glow);
        grad.addColorStop(1, P.antiqueGoldLight);

        ctx.save();
        ctx.globalAlpha = 0.82 * fade;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 3 + 2.2 * Math.sin(p * Math.PI * 3);
        ctx.shadowColor = lock.band.hex;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(
          lx + (cx - lx) * easeOut,
          ly + (cy - ly) * easeOut
        );
        ctx.stroke();

        // Travelling energy knot along each beam
        const knotT = (p * 1.8) % 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(lx + (cx - lx) * knotT, ly + (cy - ly) * knotT, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Expanding concentric resonance shockwaves
      for (let w = 0; w < 2; w++) {
        const wp = Math.max(0, Math.min(1, p * 1.25 - w * 0.22));
        if (wp <= 0) continue;
        const r = 24 + wp * 290;
        ctx.save();
        ctx.globalAlpha = (1 - wp) * 0.55;
        ctx.strokeStyle = w === 0 ? P.antiqueGoldLight : '#72e6ff';
        ctx.lineWidth = 2.6 - wp * 1.4;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Rotating sacred elemental pentagram & 5 orbiting orbs
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p * Math.PI * 1.25);
      ctx.globalAlpha = fade;

      const starR = 72 * (0.45 + 0.55 * easeOut);
      const coreGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, starR * 1.35);
      coreGrad.addColorStop(0, 'rgba(255, 248, 224, 0.88)');
      coreGrad.addColorStop(0.35, 'rgba(243, 212, 131, 0.42)');
      coreGrad.addColorStop(0.75, 'rgba(114, 230, 255, 0.14)');
      coreGrad.addColorStop(1, 'rgba(114, 230, 255, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, starR * 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Golden pentagram chord lines
      ctx.strokeStyle = P.antiqueGoldLight;
      ctx.lineWidth = 1.8;
      ctx.shadowColor = P.antiqueGold;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const a = ((i * 2) % 5) * ((Math.PI * 2) / 5) - Math.PI / 2;
        const vx = Math.cos(a) * starR;
        const vy = Math.sin(a) * starR;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.stroke();

      // 5 spectral elemental orbs on the mandala vertices
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      for (let i = 0; i < bands.length; i++) {
        const a = (i * Math.PI * 2) / bands.length - Math.PI / 2;
        const ox = Math.cos(a) * starR;
        const oy = Math.sin(a) * starR;
        ctx.fillStyle = bands[i].hex;
        ctx.shadowColor = bands[i].hex;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(ox, oy, 7.5 * easeOut, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ox, oy, 2.8 * easeOut, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 5. Harmonic Seal Banner
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(243, 212, 131, 0.72)';
      ctx.shadowBlur = 18;
      ctx.font = `700 22px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.fillText('ELEMENTAL RESONANCE HARMONIZED', cx, cy + 108);
      ctx.shadowBlur = 0;
      ctx.font = `500 13px ${LS.CONFIG.FONTS.ui}`;
      ctx.fillStyle = P.ivory;
      ctx.fillText(
        `${lvl ? lvl.title : 'Elemental Resonance'} · All absorption combinations attuned`,
        cx,
        cy + 132
      );
      ctx.restore();

      ctx.restore();
    }

    _renderChamberGrandLoom(ctx) {
      const P = LS.CONFIG.PALETTE;
      const cx = 640;
      const cy = 294;
      const locks = this.lockManager ? this.lockManager.locks : [];
      const unlockedCount = locks.filter((l) => l.unlocked).length;
      const charge = locks.length > 0 ? unlockedCount / locks.length : 0;

      ctx.save();
      // 1. Cathedral archway filigree & astrolabe meridians
      ctx.strokeStyle = 'rgba(246, 223, 157, 0.08)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, 385, 290, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(114, 230, 255, 0.07)';
      ctx.beginPath();
      ctx.arc(cx, cy, 168, 0, Math.PI * 2);
      ctx.stroke();

      // 2. Conduit silk threads from every lock toward the Master Spectroscope Mechanism
      for (let i = 0; i < locks.length; i += 1) {
        const lock = locks[i];
        ctx.save();
        ctx.strokeStyle = lock.unlocked ? lock.band.color : 'rgba(212, 175, 90, 0.14)';
        ctx.globalAlpha = lock.unlocked ? 0.42 : 0.7;
        ctx.lineWidth = lock.unlocked ? 2.2 : 1;
        if (!lock.unlocked) ctx.setLineDash([5, 7]);
        ctx.beginPath();
        ctx.moveTo(lock.x, lock.medallionY + 18);
        ctx.quadraticCurveTo(cx + (lock.x - cx) * 0.45, cy - 35, cx, cy);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Dormant / Charging Master Spectroscope Mechanism in Center Vault
      ctx.save();
      ctx.translate(cx, cy);

      // Progressive outer brass astrolabe gear
      ctx.save();
      ctx.rotate(this.time * (0.12 + charge * 0.55));
      ctx.strokeStyle = charge > 0 ? `rgba(246, 223, 157, ${(0.22 + charge * 0.5).toFixed(2)})` : 'rgba(212, 175, 90, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();

      // 8 brass astrolabe ticks
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 48, Math.sin(a) * 48);
        ctx.lineTo(Math.cos(a) * 61, Math.sin(a) * 61);
        ctx.stroke();
      }
      ctx.restore();

      // 4 Aperture petals opening as each elemental lock is matched
      for (let i = 0; i < 4; i += 1) {
        const lit = i < unlockedCount;
        const a = -Math.PI * 0.75 + (i * Math.PI) * 0.5 + this.time * 0.15;
        const openOffset = lit ? 10 : 0;
        const px = Math.cos(a) * (24 + openOffset);
        const py = Math.sin(a) * (24 + openOffset);
        ctx.fillStyle = lit && locks[i] ? locks[i].band.glow : 'rgba(18, 30, 62, 0.45)';
        ctx.strokeStyle = lit ? P.antiqueGoldLight : 'rgba(212, 175, 90, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Central Master Prism Iris Core
      const coreGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 32);
      coreGlow.addColorStop(0, `rgba(255, 252, 232, ${(0.18 + charge * 0.65).toFixed(2)})`);
      coreGlow.addColorStop(0.55, `rgba(246, 223, 157, ${(0.1 + charge * 0.3).toFixed(2)})`);
      coreGlow.addColorStop(1, 'rgba(114, 230, 255, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = unlockedCount === 4 ? '#ffffff' : 'rgba(246, 223, 157, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(15, 0);
      ctx.lineTo(0, 18);
      ctx.lineTo(-15, 0);
      ctx.closePath();
      ctx.stroke();

      // Master Mechanism readout tag
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 9.5px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = unlockedCount === 4 ? P.antiqueGoldLight : 'rgba(246, 223, 157, 0.52)';
      ctx.fillText(`MASTER CORE ${unlockedCount}/4`, 0, 72);
      ctx.restore();
      ctx.restore();
    }

    _renderGrandSpectroscopeFinale(ctx, lvl) {
      const P = LS.CONFIG.PALETTE;
      const dur = this.grandFinaleDuration || 3.8;
      const p = Math.max(0, Math.min(1, 1 - this.grandFinale / dur));
      const stage1 = Math.min(1, p / 0.38); // 0..1 Master Core Awakening
      const stage2 = Math.max(0, (p - 0.36) / 0.64); // 0..1 Epic Cosmic Expansion
      const easeOut1 = 1 - Math.pow(1 - stage1, 3);
      const easeOut2 = 1 - Math.pow(1 - stage2, 3);
      const cx = 640;
      const cy = 294;

      ctx.save();
      // 1. Theatrical velvet twilight over playfield so prismatic illumination pops
      ctx.fillStyle = `rgba(4, 7, 20, ${0.52 * Math.min(1, p * 4)})`;
      ctx.fillRect(64, 80, 1152, 562);

      // 2. Stage 1+: All 4 Elemental Locks + Spectrum Crown channel energy into the Master Spectroscope
      const locks = this.lockManager ? this.lockManager.locks : [];
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < locks.length; i += 1) {
        const lock = locks[i];
        const grad = ctx.createLinearGradient(lock.x, lock.medallionY, cx, cy);
        grad.addColorStop(0, lock.band.color);
        grad.addColorStop(0.55, lock.band.glow);
        grad.addColorStop(1, '#ffffff');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 4 + 3 * Math.sin(p * Math.PI * 5);
        ctx.beginPath();
        ctx.moveTo(lock.x, lock.medallionY);
        ctx.lineTo(
          lock.x + (cx - lock.x) * easeOut1,
          lock.medallionY + (cy - lock.medallionY) * easeOut1
        );
        ctx.stroke();
      }

      // Vertical Ascension Pillar linking Emitter -> Master Core -> Sky Crown during Stage 2
      if (stage2 > 0.01) {
        const pillarW = (18 + 38 * Math.sin(stage2 * Math.PI)) * easeOut2;
        const pGrad = ctx.createLinearGradient(cx - pillarW, cy, cx + pillarW, cy);
        pGrad.addColorStop(0, 'rgba(114, 230, 255, 0)');
        pGrad.addColorStop(0.25, 'rgba(246, 223, 157, 0.45)');
        pGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.92)');
        pGrad.addColorStop(0.75, 'rgba(246, 223, 157, 0.45)');
        pGrad.addColorStop(1, 'rgba(114, 230, 255, 0)');
        ctx.fillStyle = pGrad;
        ctx.fillRect(cx - pillarW, 82, pillarW * 2, 558 * easeOut2);
      }
      ctx.restore();

      // 3. Stage 2: Three cascading chromatic & gold shockwaves
      for (let w = 0; w < 3; w += 1) {
        const wp = Math.max(0, Math.min(1, stage2 * 1.25 - w * 0.22));
        if (wp <= 0) continue;
        const r = 40 + wp * 520;
        ctx.save();
        ctx.globalAlpha = (1 - wp) * 0.72;
        ctx.strokeStyle = w === 0 ? '#ffffff' : w === 1 ? P.antiqueGoldLight : '#72e6ff';
        ctx.lineWidth = 3.5 - wp * 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Master Spectroscope Astrolabe & Blooming 10-Point Cosmic Mandala
      ctx.save();
      ctx.translate(cx, cy);
      const mandalaR = 76 * easeOut1 + 48 * easeOut2;

      const burstGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, mandalaR * 1.7);
      burstGrad.addColorStop(0, 'rgba(255, 255, 245, 0.96)');
      burstGrad.addColorStop(0.3, 'rgba(246, 223, 157, 0.56)');
      burstGrad.addColorStop(0.68, 'rgba(114, 230, 255, 0.2)');
      burstGrad.addColorStop(1, 'rgba(183, 133, 255, 0)');
      ctx.fillStyle = burstGrad;
      ctx.beginPath();
      ctx.arc(0, 0, mandalaR * 1.7, 0, Math.PI * 2);
      ctx.fill();

      // Counter-rotating gilded astrolabe rings
      ctx.save();
      ctx.rotate(p * Math.PI * 2.4);
      ctx.strokeStyle = P.antiqueGoldLight;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, mandalaR, 0, Math.PI * 2);
      ctx.stroke();

      // 5 spectral woven chords + glowing spectral orbs
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      for (let i = 0; i < bands.length; i += 1) {
        const a1 = (i * Math.PI * 2) / bands.length - Math.PI * 0.5;
        const a2 = (((i + 2) % bands.length) * Math.PI * 2) / bands.length - Math.PI * 0.5;
        ctx.strokeStyle = bands[i].color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a1) * mandalaR, Math.sin(a1) * mandalaR);
        ctx.lineTo(Math.cos(a2) * mandalaR, Math.sin(a2) * mandalaR);
        ctx.stroke();

        ctx.fillStyle = bands[i].color;
        ctx.shadowColor = bands[i].color;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(Math.cos(a1) * mandalaR, Math.sin(a1) * mandalaR, 9 * easeOut1, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(Math.cos(a1) * mandalaR, Math.sin(a1) * mandalaR, 3.2 * easeOut1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Inner blazing crystal prism diamond
      ctx.save();
      ctx.rotate(-p * Math.PI * 1.5);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = P.antiqueGoldLight;
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(22, 0);
      ctx.lineTo(0, 28);
      ctx.lineTo(-22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.restore();

      // 5. Epic Awakening Typography Banner
      if (p > 0.18) {
        const textAlpha = Math.min(1, (p - 0.18) * 3.5);
        ctx.save();
        ctx.globalAlpha = textAlpha;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(246, 223, 157, 0.85)';
        ctx.shadowBlur = 22;
        ctx.font = `700 28px ${LS.CONFIG.FONTS.display}`;
        ctx.fillStyle = '#fff9e6';
        ctx.fillText('THE GRAND SPECTROSCOPE AWAKENS', cx, 472);
        ctx.shadowBlur = 0;
        ctx.font = `italic 15px ${LS.CONFIG.FONTS.display}`;
        ctx.fillStyle = P.antiqueGoldLight;
        ctx.fillText(
          `${lvl ? lvl.title : 'Final Chapter'} · All 5 Spectral Wavelengths Woven into Eternal Harmony`,
          cx,
          504
        );
        ctx.restore();
      }

      ctx.restore();
    }

    _renderVictoryScreen(game, ctx, lvl) {
      const P = LS.CONFIG.PALETTE;
      const ease = 1 - Math.pow(1 - this.victoryAnim, 3);
      const breakdown = game.session.lastVictoryBreakdown || {
        resonancePoints: game.session.levelResonancePoints || 0,
        baseBonus: 250 * lvl.number,
        attemptsBonus: game.session.attemptsRemaining * 60,
        efficiencyBonus: 150,
        totalLevelScore: 250 * lvl.number + game.session.attemptsRemaining * 60 + 150,
        stars: 3,
        shotsFired: game.session.levelAttempts,
        attemptsRemaining: game.session.attemptsRemaining,
        maxAttempts: game.session.maxAttempts,
        isReplay: false
      };

      const px = 330;
      const py = 100;
      const pw = 620;
      const ph = 478;
      const cx = px + pw * 0.5;
      const cy = py + ph * 0.5;

      ctx.save();
      ctx.fillStyle = `rgba(4, 7, 18, ${(0.82 * ease).toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.globalAlpha = ease;
      ctx.translate(cx, cy);
      ctx.scale(0.92 + 0.08 * ease, 0.92 + 0.08 * ease);
      ctx.translate(-cx, -cy);

      // Card surface
      this._roundRectPath(ctx, px, py, pw, ph, 16);
      const bg = ctx.createLinearGradient(px, py, px, py + ph);
      bg.addColorStop(0, '#12224c');
      bg.addColorStop(1, '#070e22');
      ctx.fillStyle = bg;
      ctx.shadowColor = 'rgba(246, 223, 157, 0.25)';
      ctx.shadowBlur = 32;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = P.antiqueGoldLight;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(246, 223, 157, 0.22)';
      ctx.lineWidth = 1;
      this._roundRectPath(ctx, px + 8, py + 8, pw - 16, ph - 16, 12);
      ctx.stroke();

      // 3-Star Rating Row
      for (let i = 0; i < 3; i += 1) {
        const sx = cx + (i - 1) * 52;
        const sy = py + 50 - (i === 1 ? 8 : 0);
        const lit = i < breakdown.stars;
        this._drawVictoryStar(ctx, sx, sy, i === 1 ? 19 : 15, lit, P);
      }

      // Header
      ctx.textAlign = 'center';
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.font = `700 28px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText(`LEVEL 0${lvl.number} COMPLETE`, cx, py + 102);

      ctx.fillStyle = P.ivory;
      ctx.font = `italic 16px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText(`${lvl.title} — All Elemental Locks Harmonized`, cx, py + 130);

      // Score Breakdown Card
      const bx = px + 56;
      const by = py + 154;
      const bw = pw - 112;
      const bh = 196;
      this._roundRectPath(ctx, bx, by, bw, bh, 10);
      ctx.fillStyle = 'rgba(6, 11, 26, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const rows = [
        { label: 'Elemental Locks & Rebounds', value: `+${breakdown.resonancePoints}` },
        { label: `Chapter Clear Base (Level ${lvl.number})`, value: `+${breakdown.baseBonus}` },
        {
          label: `Fewer Hits & Attempts (${breakdown.attemptsRemaining}/${breakdown.maxAttempts} left)`,
          value: `+${breakdown.attemptsBonus}`
        },
        { label: `Weaving Efficiency (${breakdown.shotsFired} shots)`, value: `+${breakdown.efficiencyBonus}` },
        {
          label: `Completion Time (${breakdown.completionSeconds || Math.max(1, Math.round(game.session.levelElapsedSec || 1))}s)`,
          value: `+${breakdown.timeBonus || 0}`
        }
      ];

      let ry = by + 20;
      for (const row of rows) {
        ctx.textAlign = 'left';
        ctx.font = `400 12.5px ${LS.CONFIG.FONTS.ui}`;
        ctx.fillStyle = P.mutedText;
        ctx.fillText(row.label, bx + 20, ry);

        ctx.textAlign = 'right';
        ctx.font = `600 13px ${LS.CONFIG.FONTS.mono}`;
        ctx.fillStyle = P.ivory;
        ctx.fillText(row.value, bx + bw - 20, ry);
        ry += 23;
      }

      // Divider
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.45)';
      ctx.beginPath();
      ctx.moveTo(bx + 18, by + 136);
      ctx.lineTo(bx + bw - 18, by + 136);
      ctx.stroke();

      // Total Level Score & Cumulative Total
      ctx.textAlign = 'left';
      ctx.font = `700 16px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = P.antiqueGoldLight;
      const scoreTitle = breakdown.isReplay
        ? breakdown.isNewBest
          ? 'REPLAY SCORE · NEW BEST!'
          : `REPLAY SCORE (BEST: ${breakdown.bestScore || breakdown.totalLevelScore})`
        : 'LEVEL SCORE EARNED';
      ctx.fillText(scoreTitle, bx + 20, by + 162);

      ctx.textAlign = 'right';
      ctx.font = `700 20px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillText(String(breakdown.totalLevelScore), bx + bw - 20, by + 162);

      ctx.textAlign = 'center';
      ctx.font = `500 12.5px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = '#72e6ff';
      const bestStars = breakdown.bestStars || breakdown.stars;
      const nextText =
        lvl.number < LS.CONFIG.LEVELS.length
          ? `TOTAL SCORE: ${game.session.score}   ·   BEST: ${bestStars}★   ·   LEVEL 0${lvl.number + 1} READY!`
          : `TOTAL SCORE: ${game.session.score}   ·   BEST: ${bestStars}★   ·   ALL CHAPTERS MASTERED!`;
      ctx.fillText(nextText, cx, py + 372);
      ctx.restore();

      // Celebratory orbiting starlight sparkles around the Victory Card
      if (!game.session.reducedParticles) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const sp of this._victorySparkles) {
          const a = sp.angle + this.time * 0.28;
          const sx = cx + Math.cos(a) * sp.radiusX;
          const sy = cy + Math.sin(a) * sp.radiusY;
          const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * 3.4 + sp.phase));
          const band = LS.CONFIG.SPECTRAL_BANDS[sp.bandIndex];
          ctx.globalAlpha = ease * pulse * 0.82;
          ctx.fillStyle = band.color;
          ctx.beginPath();
          ctx.arc(sx, sy, sp.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Action Buttons
      this._drawDockButton(ctx, this.victoryReplayBtn, P.antiqueGold, false);
      this._drawDockButton(ctx, this.victoryNextBtn, P.antiqueGoldLight, true);
      this._drawDockButton(ctx, this.victoryChaptersBtn, P.antiqueGold, false);
      this._drawDockButton(ctx, this.victoryMenuBtn, P.antiqueGold, false);
    }

    _drawVictoryStar(ctx, cx, cy, r, lit, P) {
      ctx.save();
      ctx.translate(cx, cy);
      if (lit) {
        ctx.shadowColor = 'rgba(246, 223, 157, 0.7)';
        ctx.shadowBlur = 14;
      }
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const rad = i % 2 === 0 ? r : r * 0.44;
        const a = (i / 10) * Math.PI * 2 - Math.PI * 0.5;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = lit ? P.antiqueGoldLight : 'rgba(18, 30, 62, 0.75)';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = lit ? '#ffffff' : 'rgba(212, 175, 90, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    _renderFailureFlash(ctx) {
      ctx.save();
      this._roundRectPath(ctx, 64, 80, 1152, 562, 14);
      ctx.strokeStyle = `rgba(255, 59, 107, ${(0.85 * this.failureFlash).toFixed(3)})`;
      ctx.lineWidth = 6 * this.failureFlash + 1;
      ctx.stroke();

      ctx.fillStyle = `rgba(180, 16, 54, ${(0.18 * this.failureFlash).toFixed(3)})`;
      ctx.fill();
      ctx.restore();
    }

    _renderOutOfAttemptsOverlay(ctx, lvl) {
      const P = LS.CONFIG.PALETTE;
      ctx.save();
      ctx.fillStyle = 'rgba(5, 8, 18, 0.8)';
      ctx.fillRect(0, 0, this.width, this.height);

      this._roundRectPath(ctx, 340, 204, 600, 274, 16);
      const bg = ctx.createLinearGradient(340, 204, 340, 478);
      bg.addColorStop(0, '#1c112c');
      bg.addColorStop(1, '#090d1f');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = '#ff4d79';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff6b8b';
      ctx.font = `700 28px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText('LEVEL FAILED · WEAVE SEVERED', 640, 266);

      ctx.fillStyle = P.ivory;
      ctx.font = `400 15px ${LS.CONFIG.FONTS.ui}`;
      ctx.fillText(
        `Level 0${lvl.number}: ${lvl.title} — Tangled warp threads exhausted all attempts.`,
        640,
        314
      );

      ctx.fillStyle = P.mutedText;
      ctx.font = `italic 14px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText('Restart immediately with [R], pick another chapter, or return to the Main Menu.', 640, 350);
      ctx.restore();

      this._drawDockButton(ctx, this.retryBtn, '#ff6b8b', true);
      this._drawDockButton(ctx, this.failChaptersBtn, LS.CONFIG.PALETTE.antiqueGoldLight, false);
      this._drawDockButton(ctx, this.failMenuBtn, LS.CONFIG.PALETTE.antiqueGold, false);
    }

    _roundRectPath(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h - radius);
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      ctx.lineTo(x + radius, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }
  }

  LS.SpectroscopeSystem = SpectroscopeSystem;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
