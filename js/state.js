((LS) => {
  'use strict';

  /**
   * Finite State Machine managing game screens and puzzle modes.
   */
  class StateManager {
    constructor(game) {
      this.game = game;
      this.states = new Map();
      this.current = null;
      this.currentName = null;
    }

    register(name, stateInstance) {
      this.states.set(name, stateInstance);
    }

    change(name, params = {}) {
      const next = this.states.get(name);
      if (!next) {
        throw new Error(`Unknown game state: "${name}"`);
      }
      if (this.current && typeof this.current.exit === 'function') {
        this.current.exit(this.game, name);
      }
      this.current = next;
      this.currentName = name;
      if (typeof this.current.enter === 'function') {
        this.current.enter(this.game, params);
      }
    }

    update(dt) {
      if (this.current && typeof this.current.update === 'function') {
        this.current.update(this.game, dt);
      }
    }

    render(ctx) {
      if (this.current && typeof this.current.render === 'function') {
        this.current.render(this.game, ctx);
      }
    }
  }

  /* ------------------------------------------------------------------------
     Shared Canvas UI Helpers
     ------------------------------------------------------------------------ */
  function roundRectPath(ctx, x, y, w, h, r) {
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

  function drawGlassPanel(ctx, x, y, w, h, borderColor = 'rgba(243, 210, 134, 0.42)') {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 14);
    ctx.fillStyle = 'rgba(14, 11, 28, 0.84)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = borderColor;
    ctx.stroke();
    ctx.restore();
  }

  function drawButton(ctx, rect, label, hovered, accentColor = '#f6d889') {
    ctx.save();
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rect.h * 0.5);

    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    if (hovered) {
      grad.addColorStop(0, 'rgba(65, 48, 108, 0.96)');
      grad.addColorStop(1, 'rgba(34, 24, 64, 0.96)');
    } else {
      grad.addColorStop(0, 'rgba(38, 28, 68, 0.9)');
      grad.addColorStop(1, 'rgba(20, 15, 40, 0.92)');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = hovered ? 2 : 1.4;
    ctx.strokeStyle = hovered ? accentColor : 'rgba(243, 210, 134, 0.45)';
    ctx.stroke();

    ctx.font = `600 17px ${LS.CONFIG.FONTS.display}`;
    ctx.fillStyle = hovered ? '#ffffff' : LS.CONFIG.PALETTE.ivory;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 1);
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     State 1: Boot / Asset Preloading
     ------------------------------------------------------------------------ */
  class BootState {
    enter(game) {
      this.elapsed = 0;
      this.ready = false;

      game.assets.loadAll().then(() => {
        this.ready = true;
      });
    }

    update(game, dt) {
      this.elapsed += dt;
      if (this.ready && this.elapsed >= 0.35) {
        game.states.change('title');
      }
    }

    render(game, ctx) {
      const W = LS.CONFIG.VIRTUAL_WIDTH;
      const H = LS.CONFIG.VIRTUAL_HEIGHT;
      const progress = game.assets.getProgress();

      ctx.fillStyle = LS.CONFIG.PALETTE.navyAbyss;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.translate(W * 0.5, H * 0.5 - 24);
      ctx.rotate(this.elapsed * 2.2);
      ctx.strokeStyle = LS.CONFIG.PALETTE.antiqueGoldLight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();

      ctx.font = `500 16px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = LS.CONFIG.PALETTE.antiqueGold;
      ctx.textAlign = 'center';
      ctx.fillText(
        `Attuning Loom Spectroscope... ${Math.round(progress.ratio * 100)}%`,
        W * 0.5,
        H * 0.5 + 34
      );
    }
  }

  /* ------------------------------------------------------------------------
     State 2: Premium Main Menu with Animated Tapestry & Sub-Panels
     ------------------------------------------------------------------------ */
  class TitleState {
    enter(game) {
      game.mainMenu.reset();
      game.setCursor('default');
    }

    update(game, dt) {
      game.mainMenu.update(game, dt);
    }

    render(game, ctx) {
      game.mainMenu.render(game, ctx);
    }
  }

  /* ------------------------------------------------------------------------
     State 2b: Level Selection Screen (5 Chapter Cards)
     ------------------------------------------------------------------------ */
  class LevelSelectState {
    enter(game) {
      game.levelSelect.enter(game);
      game.setCursor('default');
    }

    update(game, dt) {
      game.levelSelect.update(game, dt);
    }

    render(game, ctx) {
      game.levelSelect.render(game, ctx);
    }
  }

  /* ------------------------------------------------------------------------
     State 2c: Illustrated How to Play Tutorial Screen
     ------------------------------------------------------------------------ */
  class HowToPlayState {
    enter(game, params) {
      game.howToPlay.enter(game, params);
      game.setCursor('default');
    }

    update(game, dt) {
      game.howToPlay.update(game, dt);
    }

    render(game, ctx) {
      game.howToPlay.render(game, ctx);
    }
  }

  /* ------------------------------------------------------------------------
     State 3: Main Weaving Loft Exploration Hub
     ------------------------------------------------------------------------ */
  class LoftState {
    enter(game) {
      this.hoveredHotspot = null;
      this.hoveredBadge = false;
      this.hoveredChapters = false;
      this.hoveredPause = false;
      this.badgeRect = { x: 24, y: 20, w: 286, h: 46 };
      this.chaptersRect = { x: 1018, y: 20, w: 122, h: 42 };
      this.pauseRect = { x: 1152, y: 20, w: 104, h: 42 };

      const lvl = game.getCurrentLevel();
      const targetBand = LS.CONFIG.SPECTRAL_BANDS[lvl.targetBandIndex];
      this.toastText = game.isLevelCompleted(lvl.number)
        ? `Level ${lvl.number}: ${lvl.title} woven — explore freely or select another chapter.`
        : `Level ${lvl.number}: ${lvl.title} — attune the Brass Spectroscope to ${targetBand.name} (${targetBand.wavelengthNm} nm).`;
      this.toastTimer = 6.5;
    }

    update(game, dt) {
      game.loft.update(dt);
      if (this.toastTimer > 0) {
        this.toastTimer = Math.max(0, this.toastTimer - dt);
      }

      const input = game.input;

      // Keyboard shortcuts
      if (input.wasKeyPressed('Escape') || input.wasKeyPressed('KeyP')) {
        game.states.change('pause', { returnTo: 'loft' });
        return;
      }
      if (input.wasKeyPressed('KeyS')) {
        game.audio.playSpectralChime(game.session.activeBandIndex);
        game.states.change('spectroscope');
        return;
      }

      // Number keys 1-5 tune spectral band directly
      for (let i = 0; i < 5; i += 1) {
        if (input.wasKeyPressed(`Digit${i + 1}`)) {
          this._selectBand(game, i);
        }
      }

      // UI HUD Hit Testing
      this.hoveredBadge = input.isPointerInRect(
        this.badgeRect.x,
        this.badgeRect.y,
        this.badgeRect.w,
        this.badgeRect.h
      );
      this.hoveredChapters = input.isPointerInRect(
        this.chaptersRect.x,
        this.chaptersRect.y,
        this.chaptersRect.w,
        this.chaptersRect.h
      );
      this.hoveredPause = input.isPointerInRect(
        this.pauseRect.x,
        this.pauseRect.y,
        this.pauseRect.w,
        this.pauseRect.h
      );

      // Loft Hotspot Hit Testing
      this.hoveredHotspot = null;
      if (!this.hoveredBadge && !this.hoveredChapters && !this.hoveredPause) {
        const spots = game.loft.getHotspots();
        for (const spot of spots) {
          if (input.isPointerInRect(spot.x, spot.y, spot.w, spot.h)) {
            this.hoveredHotspot = spot;
            break;
          }
        }
      }

      const clickable = Boolean(
        this.hoveredBadge || this.hoveredChapters || this.hoveredPause || this.hoveredHotspot
      );
      game.setCursor(clickable ? 'pointer' : 'default');

      if (input.pointer.justPressed) {
        if (this.hoveredChapters) {
          game.audio.playShuttleClick();
          game.states.change('levelSelect');
          return;
        }
        if (this.hoveredPause) {
          game.audio.playShuttleClick();
          game.states.change('pause', { returnTo: 'loft' });
          return;
        }
        if (this.hoveredBadge) {
          const next = (game.session.activeBandIndex + 1) % LS.CONFIG.SPECTRAL_BANDS.length;
          this._selectBand(game, next);
          return;
        }
        if (this.hoveredHotspot) {
          this._activateHotspot(game, this.hoveredHotspot);
        }
      }
    }

    _selectBand(game, index) {
      game.session.activeBandIndex = index;
      const band = LS.CONFIG.SPECTRAL_BANDS[index];
      game.audio.playSpectralChime(index);
      this._showToast(`Warp attuned to ${band.name} (${band.wavelengthNm} nm).`);
    }

    _activateHotspot(game, spot) {
      if (spot.id === 'spectroscope') {
        game.audio.playSpectralChime(game.session.activeBandIndex);
        game.states.change('spectroscope');
      } else if (spot.id === 'loom') {
        const next = (game.session.activeBandIndex + 1) % LS.CONFIG.SPECTRAL_BANDS.length;
        game.session.activeBandIndex = next;
        const band = LS.CONFIG.SPECTRAL_BANDS[next];
        game.audio.playShuttleClick();
        game.audio.playSpectralChime(next, 0.08);
        this._showToast(`Shuttle passes through ${band.name} warp threads (${band.wavelengthNm} nm).`);
      } else if (spot.id === 'shelves') {
        game.audio.playSpectralChime(2, 0.09);
        this._showToast('Luminous starlight spools hum quietly at dusk frequencies.');
      } else if (spot.id === 'skylight') {
        game.audio.playSpectralChime(4, 0.09);
        this._showToast('Moonlight refracts through stained-glass prism panes into the loft.');
      }
    }

    _showToast(message) {
      this.toastText = message;
      this.toastTimer = 4.2;
    }

    render(game, ctx) {
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const activeBand = bands[game.session.activeBandIndex];

      game.loft.render(
        ctx,
        game.session.activeBandIndex,
        this.hoveredHotspot ? this.hoveredHotspot.id : null
      );

      // Top-Left Active Wavelength Pill
      drawGlassPanel(
        ctx,
        this.badgeRect.x,
        this.badgeRect.y,
        this.badgeRect.w,
        this.badgeRect.h,
        this.hoveredBadge ? activeBand.color : 'rgba(243, 210, 134, 0.35)'
      );
      ctx.save();
      ctx.fillStyle = activeBand.color;
      ctx.beginPath();
      ctx.arc(this.badgeRect.x + 24, this.badgeRect.y + 23, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = `600 14px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = LS.CONFIG.PALETTE.ivory;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `${activeBand.name} · ${activeBand.wavelengthNm} nm`,
        this.badgeRect.x + 42,
        this.badgeRect.y + 23
      );
      ctx.restore();

      // Top-Center Chapter Ribbon
      const lvl = game.getCurrentLevel();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = `600 15px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = 'rgba(246, 216, 137, 0.92)';
      ctx.fillText(`LEVEL 0${lvl.number} · ${lvl.title.toUpperCase()}`, 640, 42);
      ctx.restore();

      // Top-Right Chapters & Pause Buttons
      drawButton(ctx, this.chaptersRect, 'Chapters', this.hoveredChapters, activeBand.color);
      drawButton(ctx, this.pauseRect, 'Pause', this.hoveredPause, activeBand.color);

      // Hovered Hotspot Floating Label
      if (this.hoveredHotspot) {
        this._renderHotspotTooltip(ctx, this.hoveredHotspot, activeBand);
      }

      // Bottom Subtle Narrative / Status Toast
      if (this.toastTimer > 0 && this.toastText) {
        const alpha = Math.min(1, this.toastTimer * 1.5);
        ctx.save();
        ctx.globalAlpha = alpha;
        drawGlassPanel(ctx, 310, 650, 660, 44, 'rgba(243, 210, 134, 0.32)');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `400 14px ${LS.CONFIG.FONTS.ui}`;
        ctx.fillStyle = LS.CONFIG.PALETTE.ivory;
        ctx.fillText(this.toastText, 640, 672);
        ctx.restore();
      }
    }

    _renderHotspotTooltip(ctx, spot, activeBand) {
      const boxW = 246;
      const boxH = 54;
      const bx = Math.max(20, Math.min(1280 - boxW - 20, spot.anchorX - boxW * 0.5));
      const by = Math.max(76, spot.anchorY - boxH - 8);

      drawGlassPanel(ctx, bx, by, boxW, boxH, activeBand.color);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = LS.CONFIG.PALETTE.brassBright;
      ctx.font = `600 15px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText(spot.title, bx + boxW * 0.5, by + 21);

      ctx.fillStyle = LS.CONFIG.PALETTE.mutedText;
      ctx.font = `400 12px ${LS.CONFIG.FONTS.ui}`;
      ctx.fillText(spot.subtitle, bx + boxW * 0.5, by + 40);
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------------
     State 4: Brass Spectroscope Calibration View (Puzzle Mechanics Foundation)
     ------------------------------------------------------------------------ */
  class SpectroscopeState {
    enter(game) {
      this.time = 0;
      this.dialAngle = (game.session.activeBandIndex / LS.CONFIG.SPECTRAL_BANDS.length) * Math.PI * 2;
      this.targetAngle = this.dialAngle;
      this.backBtn = { x: 40, y: 26, w: 186, h: 42 };
      this.weaveBtn = { x: 490, y: 568, w: 300, h: 44 };
      this.hoveredBack = false;
      this.hoveredWeave = false;
      this.hoveredBandIdx = -1;
      this.nodePositions = this._computeNodePositions();
    }

    _computeNodePositions() {
      const cx = 640;
      const cy = 355;
      const radius = 218;
      const count = LS.CONFIG.SPECTRAL_BANDS.length;
      const list = [];
      for (let i = 0; i < count; i += 1) {
        const angle = -Math.PI * 0.5 + (i / count) * Math.PI * 2;
        list.push({
          index: i,
          x: cx + Math.cos(angle) * radius,
          y: cy + Math.sin(angle) * radius
        });
      }
      return list;
    }

    update(game, dt) {
      this.time += dt;
      game.loft.update(dt * 0.6);

      const input = game.input;
      if (input.wasKeyPressed('Escape') || input.wasKeyPressed('Backspace')) {
        game.audio.playShuttleClick();
        game.states.change('loft');
        return;
      }

      const count = LS.CONFIG.SPECTRAL_BANDS.length;
      if (input.wasKeyPressed('ArrowRight') || input.wasKeyPressed('KeyD')) {
        this._setBand(game, (game.session.activeBandIndex + 1) % count);
      } else if (input.wasKeyPressed('ArrowLeft') || input.wasKeyPressed('KeyA')) {
        this._setBand(game, (game.session.activeBandIndex - 1 + count) % count);
      }

      for (let i = 0; i < count; i += 1) {
        if (input.wasKeyPressed(`Digit${i + 1}`)) {
          this._setBand(game, i);
        }
      }

      this.hoveredBack = input.isPointerInRect(
        this.backBtn.x,
        this.backBtn.y,
        this.backBtn.w,
        this.backBtn.h
      );

      const currentLvl = game.getCurrentLevel();
      const isAligned = game.session.activeBandIndex === currentLvl.targetBandIndex;
      const alreadyWoven = game.isLevelCompleted(currentLvl.number);
      this.hoveredWeave =
        isAligned &&
        input.isPointerInRect(this.weaveBtn.x, this.weaveBtn.y, this.weaveBtn.w, this.weaveBtn.h);

      this.hoveredBandIdx = -1;
      for (const node of this.nodePositions) {
        if (input.isPointerInCircle(node.x, node.y, 32)) {
          this.hoveredBandIdx = node.index;
          break;
        }
      }

      game.setCursor(
        this.hoveredBack || this.hoveredWeave || this.hoveredBandIdx !== -1 ? 'pointer' : 'default'
      );

      if (input.pointer.justPressed) {
        if (this.hoveredBack) {
          game.audio.playShuttleClick();
          game.states.change('loft');
          return;
        }
        if (this.hoveredWeave) {
          if (!alreadyWoven) {
            game.completeLevel(currentLvl.number);
          }
          game.audio.playSpectralChime(currentLvl.targetBandIndex, 0.14);
          game.states.change('levelSelect');
          return;
        }
        if (this.hoveredBandIdx !== -1) {
          this._setBand(game, this.hoveredBandIdx);
        }
      }

      // Smooth angular interpolation toward target prism angle
      this.dialAngle += (this.targetAngle - this.dialAngle) * Math.min(1, dt * 8);
    }

    _setBand(game, index) {
      game.session.activeBandIndex = index;
      this.targetAngle = (index / LS.CONFIG.SPECTRAL_BANDS.length) * Math.PI * 2;
      game.audio.playSpectralChime(index);
    }

    render(game, ctx) {
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const activeBand = bands[game.session.activeBandIndex];

      // Dimmed loft beneath lens
      game.loft.render(ctx, game.session.activeBandIndex, null);
      ctx.fillStyle = 'rgba(8, 6, 18, 0.78)';
      ctx.fillRect(0, 0, LS.CONFIG.VIRTUAL_WIDTH, LS.CONFIG.VIRTUAL_HEIGHT);

      const cx = 640;
      const cy = 355;

      // Central Lens Aperture
      ctx.save();
      const lensGlow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 195);
      lensGlow.addColorStop(0, activeBand.glow);
      lensGlow.addColorStop(0.65, 'rgba(20, 16, 44, 0.85)');
      lensGlow.addColorStop(1, 'rgba(10, 8, 22, 0.96)');
      ctx.fillStyle = lensGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, 172, 0, Math.PI * 2);
      ctx.fill();

      // Brass Outer Bezel
      ctx.strokeStyle = LS.CONFIG.PALETTE.brassMid;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, 176, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = LS.CONFIG.PALETTE.brassBright;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(cx, cy, 162, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Rotating Crystal Triangle & Revealed Spectral Constellation inside lens
      ctx.translate(cx, cy);
      ctx.rotate(this.dialAngle + Math.sin(this.time * 1.4) * 0.04);

      ctx.strokeStyle = activeBand.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const sides = 3 + game.session.activeBandIndex;
      for (let i = 0; i <= sides; i += 1) {
        const a = (i / sides) * Math.PI * 2 - Math.PI * 0.5;
        const r = 84;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Inner Prism Core
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.lineTo(38, 28);
      ctx.lineTo(-38, 28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // 5 Clickable Wavelength Nodes around the Spectroscope Ring
      for (const node of this.nodePositions) {
        const b = bands[node.index];
        const isSelected = node.index === game.session.activeBandIndex;
        const isHovered = node.index === this.hoveredBandIdx;

        ctx.save();
        ctx.fillStyle = isSelected ? b.color : 'rgba(24, 18, 46, 0.92)';
        ctx.strokeStyle = isSelected || isHovered ? '#ffffff' : b.color;
        ctx.lineWidth = isSelected ? 3 : 2;
        ctx.beginPath();
        ctx.arc(node.x, node.y, isSelected ? 26 : 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = `600 12px ${LS.CONFIG.FONTS.mono}`;
        ctx.fillStyle = isSelected ? '#120d22' : LS.CONFIG.PALETTE.ivory;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${b.wavelengthNm}`, node.x, node.y);
        ctx.restore();
      }

      // Header & Active Rune Readout
      const currentLvl = game.getCurrentLevel();
      const targetBand = bands[currentLvl.targetBandIndex];
      const isAligned = game.session.activeBandIndex === currentLvl.targetBandIndex;
      const alreadyWoven = game.isLevelCompleted(currentLvl.number);

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = LS.CONFIG.PALETTE.brassBright;
      ctx.font = `700 26px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText(`BRASS SPECTROSCOPE · LEVEL 0${currentLvl.number}`, 640, 46);

      ctx.fillStyle = isAligned ? LS.CONFIG.PALETTE.antiqueGoldLight : LS.CONFIG.PALETTE.mutedText;
      ctx.font = `400 14px ${LS.CONFIG.FONTS.ui}`;
      ctx.fillText(
        isAligned
          ? `Resonance Aligned: ${targetBand.name} (${targetBand.wavelengthNm} nm)`
          : `Chapter Goal: Attune Prism to ${targetBand.name} (${targetBand.wavelengthNm} nm)`,
        640,
        74
      );

      ctx.fillStyle = activeBand.color;
      ctx.font = `600 19px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText(`${activeBand.name} (${activeBand.wavelengthNm} nm) — ${activeBand.rune}`, 640, 646);

      ctx.fillStyle = LS.CONFIG.PALETTE.mutedText;
      ctx.font = `400 14px ${LS.CONFIG.FONTS.ui}`;
      ctx.fillText('Click any wavelength node or use Arrow Keys / 1–5 to attune the prism', 640, 678);
      ctx.restore();

      if (isAligned) {
        drawButton(
          ctx,
          this.weaveBtn,
          alreadyWoven ? 'Return to Chapters ✓' : `Weave Level 0${currentLvl.number} Seal`,
          this.hoveredWeave,
          LS.CONFIG.PALETTE.antiqueGoldLight
        );
      }

      drawButton(ctx, this.backBtn, '← Return to Loft', this.hoveredBack, activeBand.color);
    }
  }

  /* ------------------------------------------------------------------------
     State 5: Pause Modal State
     ------------------------------------------------------------------------ */
  class PauseState {
    enter(game, params) {
      this.returnTo = params.returnTo || 'loft';
      this.resumeBtn = { x: 495, y: 266, w: 290, h: 44 };
      this.chaptersBtn = { x: 495, y: 320, w: 290, h: 44 };
      this.howToBtn = { x: 495, y: 374, w: 290, h: 44 };
      this.titleBtn = { x: 495, y: 428, w: 290, h: 44 };
      this.hoveredResume = false;
      this.hoveredChapters = false;
      this.hoveredHowTo = false;
      this.hoveredTitle = false;
    }

    update(game, dt) {
      game.loft.update(dt * 0.25);

      const input = game.input;
      if (input.wasKeyPressed('Escape') || input.wasKeyPressed('KeyP')) {
        game.audio.playShuttleClick();
        game.states.change(this.returnTo);
        return;
      }

      this.hoveredResume = input.isPointerInRect(
        this.resumeBtn.x,
        this.resumeBtn.y,
        this.resumeBtn.w,
        this.resumeBtn.h
      );
      this.hoveredChapters = input.isPointerInRect(
        this.chaptersBtn.x,
        this.chaptersBtn.y,
        this.chaptersBtn.w,
        this.chaptersBtn.h
      );
      this.hoveredHowTo = input.isPointerInRect(
        this.howToBtn.x,
        this.howToBtn.y,
        this.howToBtn.w,
        this.howToBtn.h
      );
      this.hoveredTitle = input.isPointerInRect(
        this.titleBtn.x,
        this.titleBtn.y,
        this.titleBtn.w,
        this.titleBtn.h
      );
      game.setCursor(
        this.hoveredResume || this.hoveredChapters || this.hoveredHowTo || this.hoveredTitle
          ? 'pointer'
          : 'default'
      );

      if (input.pointer.justPressed) {
        if (this.hoveredResume) {
          game.audio.playShuttleClick();
          game.states.change(this.returnTo);
        } else if (this.hoveredChapters) {
          game.audio.playShuttleClick();
          game.states.change('levelSelect');
        } else if (this.hoveredHowTo) {
          game.audio.playShuttleClick();
          game.states.change('howToPlay', { returnTo: 'pause' });
        } else if (this.hoveredTitle) {
          game.audio.playShuttleClick();
          game.states.change('title');
        }
      }
    }

    render(game, ctx) {
      const activeBand = LS.CONFIG.SPECTRAL_BANDS[game.session.activeBandIndex];
      game.loft.render(ctx, game.session.activeBandIndex, null);

      ctx.fillStyle = 'rgba(8, 6, 18, 0.72)';
      ctx.fillRect(0, 0, LS.CONFIG.VIRTUAL_WIDTH, LS.CONFIG.VIRTUAL_HEIGHT);

      drawGlassPanel(ctx, 415, 162, 450, 386, 'rgba(243, 210, 134, 0.5)');

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = LS.CONFIG.PALETTE.brassBright;
      ctx.font = `700 32px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText('LOFT PAUSED', 640, 220);

      ctx.fillStyle = LS.CONFIG.PALETTE.mutedText;
      ctx.font = `400 13px ${LS.CONFIG.FONTS.ui}`;
      ctx.fillText('Shortcuts: [1–5] Tune Wavelength · [S] Spectroscope · [D] Telemetry', 640, 512);
      ctx.restore();

      drawButton(ctx, this.resumeBtn, 'Resume Exploration', this.hoveredResume, activeBand.color);
      drawButton(ctx, this.chaptersBtn, 'Chapter Selection', this.hoveredChapters, activeBand.color);
      drawButton(ctx, this.howToBtn, 'How to Play', this.hoveredHowTo, activeBand.color);
      drawButton(ctx, this.titleBtn, 'Return to Main Menu', this.hoveredTitle, activeBand.color);
    }
  }

  LS.StateManager = StateManager;
  LS.STATES = {
    BootState,
    TitleState,
    LevelSelectState,
    HowToPlayState,
    LoftState,
    SpectroscopeState,
    PauseState
  };
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
