((LS) => {
  'use strict';

  /**
   * Shuttle-Weft Spectroscope Gameplay System.
   * Implements:
   * - Controllable light emitter with Mouse & Keyboard angle aiming
   * - Launches animated spectral light bands across the loom chamber
   * - Movable Shuttle-Weft Spectroscope along the horizontal weft rail (A/D, ←/→, or drag)
   * - Prismatic refraction & dispersion into colored spectral rays
   * - Top Absorption Line Indicators (Fraunhofer gaps) that ignite when matched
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

      // Top Absorption Spectrum Bar
      this.spectrumBar = {
        x: 180,
        y: 100,
        w: 920,
        h: 38,
        slotPositions: [0.12, 0.31, 0.5, 0.69, 0.88]
      };

      // Controllable Light Emitter (Bottom Center)
      this.emitter = {
        x: 640,
        y: 594,
        angle: -Math.PI * 0.5, // Straight up (-90 deg)
        minAngle: -Math.PI + 0.3, // -162.8 deg
        maxAngle: -0.3, // -17.2 deg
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
        prismTilt: 0, // -0.45..+0.45 rad
        dragging: false,
        pulse: 0
      };

      this.bands = []; // Active flying light bands
      this.sparks = []; // Impact / resonance particles
      this.matchedBands = new Set();
      this.levelCompleted = false;
      this.statusText = '';
      this.statusTimer = 0;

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

    enter(game) {
      const lvl = game.getCurrentLevel();
      this.time = 0;
      this.bands = [];
      this.sparks = [];
      this.matchedBands = new Set();
      this.levelCompleted = game.isLevelCompleted(lvl.number);

      if (this.levelCompleted) {
        for (const bIdx of this._getRequiredBands(lvl)) {
          this.matchedBands.add(bIdx);
        }
      }

      this.emitter.angle = -Math.PI * 0.5;
      this.emitter.cooldown = 0;
      this.emitter.recoil = 0;
      this.shuttle.x = 640;
      this.shuttle.vx = 0;
      this.shuttle.prismTilt = 0;
      this.shuttle.dragging = false;
      this.shuttle.pulse = 0;

      const reqNames = this._getRequiredBands(lvl)
        .map((i) => `${LS.CONFIG.SPECTRAL_BANDS[i].wavelengthNm}nm`)
        .join(', ');
      this._setStatus(
        this.levelCompleted
          ? `Level ${lvl.number} woven! Experiment freely or advance to the next chapter.`
          : `Aim with Mouse or ↑/↓ · Slide Shuttle with A/D (←/→) · Match absorption lines (${reqNames})`
      );
    }

    _getRequiredBands(lvl) {
      return Array.isArray(lvl.requiredBands) && lvl.requiredBands.length > 0
        ? lvl.requiredBands
        : [lvl.targetBandIndex];
    }

    getProgressRatio(game) {
      const lvl = game.getCurrentLevel();
      if (this.levelCompleted || game.isLevelCompleted(lvl.number)) return 1;
      const req = this._getRequiredBands(lvl);
      return Math.max(0, Math.min(1, this.matchedBands.size / req.length));
    }

    _getSlotX(bandIndex) {
      const t = this.spectrumBar.slotPositions[bandIndex] ?? 0.5;
      return this.spectrumBar.x + t * this.spectrumBar.w;
    }

    _setStatus(text, duration = 6.0) {
      this.statusText = text;
      this.statusTimer = duration;
    }

    update(game, dt) {
      this.time += dt;
      if (this.statusTimer > 0) {
        this.statusTimer = Math.max(0, this.statusTimer - dt);
      }
      if (this.emitter.cooldown > 0) {
        this.emitter.cooldown = Math.max(0, this.emitter.cooldown - dt);
      }
      if (this.emitter.recoil > 0) {
        this.emitter.recoil = Math.max(0, this.emitter.recoil - dt * 5);
      }
      if (this.shuttle.pulse > 0) {
        this.shuttle.pulse = Math.max(0, this.shuttle.pulse - dt * 3);
      }

      const input = game.input;

      // 1. Reusable HUD Update first
      const hudResult = game.hud.update(game, dt, {
        allowCycleBand: true,
        onCycleBand: (idx) => {
          const b = LS.CONFIG.SPECTRAL_BANDS[idx];
          this._setStatus(`Emitter tuned to ${b.name} (${b.wavelengthNm} nm).`, 3.2);
        }
      });
      if (hudResult.consumed) {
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

      // 4. Shuttle-Weft Spectroscope Movement (A/D, ArrowLeft/ArrowRight, or Rail Drag)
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

      // Pointer drag on shuttle or weft rail
      const overShuttle = input.isPointerInRect(
        this.shuttle.x - this.shuttle.w * 0.5 - 12,
        this.shuttle.y - this.shuttle.h * 0.5 - 12,
        this.shuttle.w + 24,
        this.shuttle.h + 24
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

      // 5. Emitter Aiming (Keyboard ↑/↓ or W/S, plus smooth Mouse tracking)
      let aimKeyDir = 0;
      if (input.isKeyDown('ArrowUp') || input.isKeyDown('KeyW')) aimKeyDir -= 1;
      if (input.isKeyDown('ArrowDown') || input.isKeyDown('KeyS')) aimKeyDir += 1;
      if (aimKeyDir !== 0) {
        this.emitter.angle = Math.max(
          this.emitter.minAngle,
          Math.min(this.emitter.maxAngle, this.emitter.angle + aimKeyDir * 1.65 * dt)
        );
      } else if (
        input.pointer.moved &&
        input.pointer.inside &&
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

      // 6. Bottom Dock Hover & Click Handling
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

      this.loftBtn.hoverT += ((hoverLoft ? 1 : 0) - this.loftBtn.hoverT) * Math.min(1, dt * 10);
      this.launchBtn.hoverT += ((hoverLaunch ? 1 : 0) - this.launchBtn.hoverT) * Math.min(1, dt * 10);
      this.nextBtn.hoverT += ((hoverNext ? 1 : 0) - this.nextBtn.hoverT) * Math.min(1, dt * 10);

      let hoveredSwatch = -1;
      for (const sw of this.swatchRects) {
        const over = input.isPointerInRect(sw.x, sw.y, sw.w, sw.h);
        sw.hoverT += ((over ? 1 : 0) - sw.hoverT) * Math.min(1, dt * 10);
        if (over) hoveredSwatch = sw.index;
      }

      const clickable = Boolean(
        hudResult.hovered || overShuttle || hoverLoft || hoverLaunch || hoverNext || hoveredSwatch !== -1
      );
      game.setCursor(this.shuttle.dragging ? 'grabbing' : overShuttle ? 'grab' : clickable ? 'pointer' : 'crosshair');

      // Keyboard Launch
      if (input.wasKeyPressed('Space')) {
        this._launchLightBand(game);
      }

      // Pointer Clicks
      if (input.pointer.justPressed) {
        if (hoverLoft) {
          game.audio.playShuttleClick();
          game.states.change('loft');
          return;
        }
        if (hoverLaunch) {
          this._launchLightBand(game);
          return;
        }
        if (hoverNext) {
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
        if (hoveredSwatch !== -1) {
          this._selectBand(game, hoveredSwatch);
          return;
        }
        if (overShuttle) {
          this.shuttle.dragging = true;
          return;
        }
        if (input.pointer.y > 70 && input.pointer.y < 646) {
          this._launchLightBand(game);
        }
      }

      // 7. Update Flying Light Bands & Particles
      this._updateBands(game, dt);
      this._updateSparks(dt);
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
        bounces: 0,
        trail: [{ x: sx, y: sy }],
        alive: true
      });

      this.emitter.cooldown = 0.18;
      this.emitter.recoil = 1;
      game.recordAttempt();
      game.audio.playSpectralChime(bandIdx, 0.09);
      this._spawnSparks(sx, sy, LS.CONFIG.SPECTRAL_BANDS[bandIdx].color, 7);
    }

    _updateBands(game, dt) {
      const subSteps = 3;
      const stepDt = dt / subSteps;

      for (const b of this.bands) {
        if (!b.alive) continue;

        for (let s = 0; s < subSteps; s += 1) {
          if (!b.alive) break;
          const prevY = b.y;
          b.x += b.vx * stepDt;
          b.y += b.vy * stepDt;

          // Left / Right Loom Frame Upright Reflection
          if (b.x <= this.bounds.left) {
            b.x = this.bounds.left;
            b.vx = Math.abs(b.vx);
            b.bounces += 1;
            this._spawnSparks(b.x, b.y, LS.CONFIG.SPECTRAL_BANDS[b.bandIndex].color, 6);
            game.audio.playShuttleClick();
          } else if (b.x >= this.bounds.right) {
            b.x = this.bounds.right;
            b.vx = -Math.abs(b.vx);
            b.bounces += 1;
            this._spawnSparks(b.x, b.y, LS.CONFIG.SPECTRAL_BANDS[b.bandIndex].color, 6);
            game.audio.playShuttleClick();
          }

          // Shuttle-Weft Spectroscope Prism Interception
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

            const color = LS.CONFIG.SPECTRAL_BANDS[b.bandIndex].color;
            this._spawnSparks(b.x, b.y, color, 14);
            game.audio.playSpectralChime(b.bandIndex, 0.11);
          }

          // Absorption Spectrum Bar Arrival
          if (b.y <= this.spectrumBar.y + this.spectrumBar.h) {
            this._handleSpectrumHit(game, b);
            b.alive = false;
            break;
          }

          if (b.bounces > 5 || b.y > this.bounds.bottom + 20) {
            b.alive = false;
            break;
          }
        }

        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 18) {
          b.trail.shift();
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
      const required = this._getRequiredBands(lvl);
      const emittedBand = LS.CONFIG.SPECTRAL_BANDS[bandObj.bandIndex];

      // Check proximity to each required absorption line slot
      for (const reqIdx of required) {
        const slotX = this._getSlotX(reqIdx);
        if (Math.abs(bandObj.x - slotX) <= 30) {
          if (reqIdx === bandObj.bandIndex) {
            const firstMatch = !this.matchedBands.has(reqIdx);
            this.matchedBands.add(reqIdx);
            this._spawnSparks(slotX, this.spectrumBar.y + 19, emittedBand.color, 22);
            game.audio.playSpectralChime(reqIdx, 0.15);

            if (firstMatch) {
              game.session.score += 150 + (bandObj.refracted ? 50 : 0);
              game._saveProgress();
            }

            // Check full chapter completion
            const allMatched = required.every((idx) => this.matchedBands.has(idx));
            if (allMatched && !this.levelCompleted) {
              this.levelCompleted = true;
              game.completeLevel(lvl.number);
              this._setStatus(
                `Level ${lvl.number}: ${lvl.title} Woven! Next chapter unlocked.`,
                8.0
              );
            } else {
              this._setStatus(
                `Matched ${emittedBand.name} (${emittedBand.wavelengthNm} nm) absorption line!`,
                3.5
              );
            }
            return;
          }

          const targetBand = LS.CONFIG.SPECTRAL_BANDS[reqIdx];
          this._spawnSparks(bandObj.x, this.spectrumBar.y + 19, '#ff6b8b', 8);
          this._setStatus(
            `Wrong wavelength for ${targetBand.wavelengthNm} nm gap — switch to ${targetBand.name} (Key ${reqIdx + 1}).`,
            3.5
          );
          return;
        }
      }

      this._spawnSparks(bandObj.x, this.spectrumBar.y + 19, emittedBand.color, 7);
    }

    _spawnSparks(x, y, color, count) {
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
        const speed = 45 + Math.random() * 140;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          color,
          size: 1.8 + Math.random() * 2.2
        });
      }
    }

    _updateSparks(dt) {
      for (const s of this.sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.94;
        s.vy *= 0.94;
        s.life -= dt;
      }
      this.sparks = this.sparks.filter((s) => s.life > 0);
    }

    /**
     * Compute a live dotted preview ray from emitter -> shuttle -> spectrum bar.
     */
    _computeAimPreview(activeBandIndex) {
      const points = [];
      let x = this.emitter.x + Math.cos(this.emitter.angle) * 28;
      let y = this.emitter.y + Math.sin(this.emitter.angle) * 28;
      let vx = Math.cos(this.emitter.angle);
      let vy = Math.sin(this.emitter.angle);
      let refracted = false;

      points.push({ x, y });

      const stepSize = 8;
      for (let i = 0; i < 110; i += 1) {
        const prevY = y;
        x += vx * stepSize;
        y += vy * stepSize;

        if (x <= this.bounds.left) {
          x = this.bounds.left;
          vx = Math.abs(vx);
          points.push({ x, y });
        } else if (x >= this.bounds.right) {
          x = this.bounds.right;
          vx = -Math.abs(vx);
          points.push({ x, y });
        }

        if (
          !refracted &&
          vy < 0 &&
          prevY >= this.shuttle.y &&
          y <= this.shuttle.y &&
          Math.abs(x - this.shuttle.x) <= this.shuttle.w * 0.5
        ) {
          refracted = true;
          points.push({ x, y: this.shuttle.y });
          const hitOffset = (x - this.shuttle.x) / (this.shuttle.w * 0.5);
          const dispersionOffset = (activeBandIndex - 2) * 0.08;
          const exitAngle =
            -Math.PI * 0.5 + this.shuttle.prismTilt + hitOffset * 0.34 + dispersionOffset;
          vx = Math.cos(exitAngle);
          vy = Math.sin(exitAngle);
          y = this.shuttle.y - 2;
        }

        if (y <= this.spectrumBar.y + this.spectrumBar.h) {
          points.push({ x, y: this.spectrumBar.y + this.spectrumBar.h });
          break;
        }
      }

      if (points[points.length - 1].y > this.spectrumBar.y + this.spectrumBar.h) {
        points.push({ x, y });
      }
      return { points, refracted };
    }

    render(game, ctx) {
      const P = LS.CONFIG.PALETTE;
      const lvl = game.getCurrentLevel();
      const activeBand = LS.CONFIG.SPECTRAL_BANDS[game.session.activeBandIndex];

      // 1. Fantasy Weaving Loft behind framed chamber
      game.loft.render(ctx, game.session.activeBandIndex, null);
      ctx.fillStyle = 'rgba(5, 9, 20, 0.8)';
      ctx.fillRect(0, 0, this.width, this.height);

      // 2. Loom Chamber Frame
      this._renderPlayfieldFrame(ctx);

      // 3. Top Absorption Spectrum Bar & Line Indicators
      this._renderAbsorptionSpectrum(ctx, lvl);

      // 4. Matched Harmonic Threads connecting Shuttle Rail to Ignited Absorption Lines
      this._renderMatchedWeaveThreads(ctx, lvl);

      // 5. Dotted Aim Preview Ray
      this._renderAimPreview(ctx, activeBand, game.session.activeBandIndex);

      // 6. Horizontal Weft Rail & Shuttle-Weft Spectroscope
      this._renderWeftRailAndShuttle(ctx, activeBand);

      // 7. Controllable Light Emitter Turret
      this._renderLightEmitter(ctx, activeBand);

      // 8. Flying Light Bands & Impact Sparks
      this._renderFlyingBands(ctx);
      this._renderSparks(ctx);

      // 9. Reusable In-Game HUD
      game.hud.render(game, ctx);

      // 10. Bottom Spectral Swatch & Control Dock
      this._renderBottomDock(game, ctx, activeBand);
    }

    _renderPlayfieldFrame(ctx) {
      const P = LS.CONFIG.PALETTE;
      ctx.save();
      this._roundRectPath(ctx, 64, 80, 1152, 562, 14);
      ctx.fillStyle = 'rgba(7, 13, 30, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.44)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Subtle warp & weft loom grid
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.05)';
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

      // Left & Right Reflective Brass/Oak Loom Uprights
      for (const wallX of [this.bounds.left - 8, this.bounds.right]) {
        const g = ctx.createLinearGradient(wallX, 0, wallX + 8, 0);
        g.addColorStop(0, '#6a4b1f');
        g.addColorStop(0.5, P.antiqueGoldLight);
        g.addColorStop(1, '#583d16');
        ctx.fillStyle = g;
        ctx.fillRect(wallX, 94, 8, 536);
      }
      ctx.restore();
    }

    _renderAbsorptionSpectrum(ctx, lvl) {
      const P = LS.CONFIG.PALETTE;
      const sb = this.spectrumBar;
      const required = this._getRequiredBands(lvl);

      ctx.save();
      // Brass housing around spectrum bar
      this._roundRectPath(ctx, sb.x - 10, sb.y - 8, sb.w + 20, sb.h + 16, 10);
      ctx.fillStyle = '#091229';
      ctx.fill();
      ctx.strokeStyle = P.antiqueGold;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Continuous spectral emission gradient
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

      // Render Fraunhofer Absorption Line Indicators
      for (const bandIdx of required) {
        const band = LS.CONFIG.SPECTRAL_BANDS[bandIdx];
        const sx = this._getSlotX(bandIdx);
        const matched = this.matchedBands.has(bandIdx);
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 4 + bandIdx);

        if (!matched) {
          // Dark Absorption Gap Slit
          ctx.fillStyle = '#040814';
          ctx.fillRect(sx - 9, sb.y - 2, 18, sb.h + 4);

          ctx.strokeStyle = band.color;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx - 10, sb.y - 3, 20, sb.h + 6);

          // Animated top/bottom target chevrons
          ctx.fillStyle = P.antiqueGoldLight;
          ctx.beginPath();
          ctx.moveTo(sx, sb.y - 1);
          ctx.lineTo(sx - 6, sb.y - 9);
          ctx.lineTo(sx + 6, sb.y - 9);
          ctx.closePath();
          ctx.fill();
        } else {
          // Matched glowing resonance seal
          ctx.shadowColor = band.color;
          ctx.shadowBlur = 16;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx - 5, sb.y - 3, 10, sb.h + 6);
          ctx.shadowBlur = 0;

          ctx.strokeStyle = P.antiqueGoldLight;
          ctx.lineWidth = 2;
          ctx.strokeRect(sx - 11, sb.y - 4, 22, sb.h + 8);
        }

        // Wavelength tag beneath each absorption indicator
        ctx.fillStyle = matched ? P.antiqueGoldLight : 'rgba(6, 11, 26, 0.9)';
        this._roundRectPath(ctx, sx - 28, sb.y + sb.h + 8, 56, 18, 9);
        ctx.fill();
        ctx.strokeStyle = matched ? P.antiqueGoldLight : band.color;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 10.5px ${LS.CONFIG.FONTS.mono}`;
        ctx.fillStyle = matched ? '#081024' : band.color;
        ctx.fillText(
          matched ? `✓ ${band.wavelengthNm}` : `${band.wavelengthNm}nm`,
          sx,
          sb.y + sb.h + 17.5
        );
      }

      ctx.restore();
    }

    _renderMatchedWeaveThreads(ctx, lvl) {
      const required = this._getRequiredBands(lvl);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const bandIdx of required) {
        if (!this.matchedBands.has(bandIdx)) continue;
        const band = LS.CONFIG.SPECTRAL_BANDS[bandIdx];
        const sx = this._getSlotX(bandIdx);
        const wave = Math.sin(this.time * 2.5 + bandIdx) * 4;

        ctx.strokeStyle = band.glow.replace('0.45', '0.32');
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, this.spectrumBar.y + this.spectrumBar.h + 26);
        ctx.quadraticCurveTo(sx + wave, 250, sx, this.shuttle.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderAimPreview(ctx, activeBand, activeBandIndex) {
      const { points } = this._computeAimPreview(activeBandIndex);
      if (points.length < 2) return;

      ctx.save();
      ctx.strokeStyle = activeBand.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -(this.time * 36) % 14;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // End reticle dot
      const last = points[points.length - 1];
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = activeBand.color;
      ctx.beginPath();
      ctx.arc(last.x, last.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderWeftRailAndShuttle(ctx, activeBand) {
      const P = LS.CONFIG.PALETTE;
      const sh = this.shuttle;

      ctx.save();
      // Horizontal Weft Rail
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.38)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.bounds.left, sh.y);
      ctx.lineTo(this.bounds.right, sh.y);
      ctx.stroke();

      // Rail end stops
      for (const rx of [sh.minX - sh.w * 0.5, sh.maxX + sh.w * 0.5]) {
        ctx.fillStyle = P.antiqueGold;
        ctx.fillRect(rx - 3, sh.y - 10, 6, 20);
      }

      // Shuttle-Weft Spectroscope Carriage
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

      // Boat-shaped antique brass shuttle hull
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

      // Central Dispersive Crystal Prism (tilts with prismTilt)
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

      // Glowing core dot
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

      // Semicircular Brass Protractor Degree Arc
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

      // Rotating Emitter Barrel
      ctx.save();
      ctx.rotate(em.angle);
      ctx.translate(-recoilOffset, 0);

      ctx.fillStyle = '#182b58';
      ctx.strokeStyle = P.antiqueGoldLight;
      ctx.lineWidth = 2;
      this._roundRectPath(ctx, -10, -11, 42, 22, 6);
      ctx.fill();
      ctx.stroke();

      // Glowing emitter nozzle tip
      ctx.fillStyle = activeBand.color;
      ctx.beginPath();
      ctx.arc(32, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Turret Base Dome
      ctx.fillStyle = '#0d1834';
      ctx.strokeStyle = P.antiqueGoldLight;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Angle & Prism Tilt Readouts flanking turret cleanly
      const angleDeg = Math.round((-em.angle * 180) / Math.PI);
      const tiltDeg = Math.round((this.shuttle.prismTilt * 180) / Math.PI);
      ctx.font = `600 11px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.textAlign = 'right';
      ctx.fillText(`AIM ${angleDeg}°`, -62, 0);
      ctx.textAlign = 'left';
      ctx.fillStyle = P.mutedText;
      ctx.fillText(`PRISM ${tiltDeg >= 0 ? `+${tiltDeg}` : tiltDeg}° [Q/E]`, 62, 0);
      ctx.restore();
    }

    _renderFlyingBands(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const b of this.bands) {
        const band = LS.CONFIG.SPECTRAL_BANDS[b.bandIndex];
        if (b.trail.length > 1) {
          ctx.strokeStyle = band.color;
          ctx.lineWidth = b.refracted ? 4.5 : 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(b.trail[0].x, b.trail[0].y);
          for (let i = 1; i < b.trail.length; i += 1) {
            ctx.lineTo(b.trail[i].x, b.trail[i].y);
          }
          ctx.stroke();

          // Bright white core along trail
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        if (b.alive) {
          const glow = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 16);
          glow.addColorStop(0, '#ffffff');
          glow.addColorStop(0.4, band.color);
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 16, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    _renderSparks(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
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

      // Status Toast floating cleanly below spectrum tags without obscuring emitter or shuttle
      if (this.statusTimer > 0 && this.statusText) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.statusTimer * 1.5);
        this._roundRectPath(ctx, 290, 174, 700, 30, 8);
        ctx.fillStyle = 'rgba(8, 15, 36, 0.78)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 175, 90, 0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `400 12.5px ${LS.CONFIG.FONTS.ui}`;
        ctx.fillStyle = P.ivory;
        ctx.fillText(this.statusText, 640, 189.5);
        ctx.restore();
      }

      // Left Button: Return to Weaving Loft
      this._drawDockButton(ctx, this.loftBtn, P.antiqueGoldLight, false);

      // 5 Spectral Swatch Buttons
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

      // Launch & Next Chapter Buttons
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
