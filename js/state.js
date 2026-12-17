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
      this.transitionT = 0;
      this.transitionDuration = 0.42;
      this.transitionAccent = '#f6df9d';
    }

    register(name, stateInstance) {
      this.states.set(name, stateInstance);
    }

    change(name, params = {}) {
      const next = this.states.get(name);
      if (!next) {
        throw new Error(`Unknown game state: "${name}"`);
      }
      const prevName = this.currentName;
      if (this.current && typeof this.current.exit === 'function') {
        this.current.exit(this.game, name);
      }
      this.current = next;
      this.currentName = name;
      if (typeof this.current.enter === 'function') {
        this.current.enter(this.game, params);
      }

      // Trigger smooth cinematic transition between screens/levels
      if (prevName && prevName !== name) {
        const isPauseHop = name === 'pause' || prevName === 'pause';
        this.transitionDuration = isPauseHop ? 0.18 : name === 'ending' || name === 'spectroscope' ? 0.48 : 0.36;
        this.transitionT = 1.0;
        const activeBand = LS.CONFIG.SPECTRAL_BANDS[this.game.session.activeBandIndex || 0];
        this.transitionAccent = activeBand ? activeBand.color : '#f6df9d';
      }
    }

    update(dt) {
      if (this.transitionT > 0) {
        this.transitionT = Math.max(0, this.transitionT - dt / Math.max(0.1, this.transitionDuration));
      }
      if (this.current && typeof this.current.update === 'function') {
        this.current.update(this.game, dt);
      }
    }

    render(ctx) {
      if (this.current && typeof this.current.render === 'function') {
        this.current.render(this.game, ctx);
      }

      // Lightweight velvet & antique-gold reveal veil during screen/level transitions
      if (this.transitionT > 0.005) {
        const ease = this.transitionT * this.transitionT;
        const W = LS.CONFIG.VIRTUAL_WIDTH;
        const H = LS.CONFIG.VIRTUAL_HEIGHT;
        ctx.save();
        ctx.fillStyle = `rgba(5, 8, 20, ${(ease * 0.88).toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);

        if (this.transitionDuration >= 0.3) {
          const lineY = H * 0.5;
          const halfSpan = (1 - this.transitionT) * (W * 0.5);
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = ease * 0.65;
          ctx.strokeStyle = this.transitionAccent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(W * 0.5 - halfSpan, lineY);
          ctx.lineTo(W * 0.5 + halfSpan, lineY);
          ctx.stroke();
        }
        ctx.restore();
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
    enter(game, params = {}) {
      if (params && params.resume) {
        return;
      }
      this.hoveredHotspot = null;

      const lvl = game.getCurrentLevel();
      const targetBand = LS.CONFIG.SPECTRAL_BANDS[lvl.targetBandIndex];
      this.toastText = game.isLevelCompleted(lvl.number)
        ? `Level ${lvl.number}: ${lvl.title} woven — press [S / Space] or click Brass Spectroscope.`
        : `Level ${lvl.number}: ${lvl.title} — click Brass Spectroscope or press [S / Space] to weave.`;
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
      if (input.wasKeyPressed('KeyS') || input.wasKeyPressed('Space')) {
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

      // Reusable In-Game HUD Update
      const hudResult = game.hud.update(game, dt, {
        allowCycleBand: true,
        onCycleBand: (idx) => {
          const band = LS.CONFIG.SPECTRAL_BANDS[idx];
          this._showToast(`Warp attuned to ${band.name} (${band.wavelengthNm} nm).`);
        }
      });
      if (hudResult.consumed) {
        return;
      }

      // Loft Hotspot Hit Testing
      this.hoveredHotspot = null;
      if (!hudResult.hovered) {
        const spots = game.loft.getHotspots();
        for (const spot of spots) {
          if (input.isPointerInRect(spot.x, spot.y, spot.w, spot.h)) {
            this.hoveredHotspot = spot;
            break;
          }
        }
      }

      game.setCursor(hudResult.hovered || this.hoveredHotspot ? 'pointer' : 'default');

      if (input.pointer.justPressed && this.hoveredHotspot) {
        this._activateHotspot(game, this.hoveredHotspot);
      }
    }

    _selectBand(game, index) {
      game.session.activeBandIndex = index;
      game.recordAttempt();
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
        game.recordAttempt();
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

      const lvl = game.getCurrentLevel();
      game.loft.render(
        ctx,
        game.session.activeBandIndex,
        this.hoveredHotspot ? this.hoveredHotspot.id : null,
        lvl.theme || 'loft'
      );

      // Reusable In-Game HUD
      game.hud.render(game, ctx);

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
     State 4: Interactive Shuttle-Weft Spectroscope Gameplay
     ------------------------------------------------------------------------ */
  class SpectroscopeState {
    enter(game, params = {}) {
      if (params && params.resume) {
        return;
      }
      game.spectroscopeSystem.enter(game);
    }

    update(game, dt) {
      game.loft.update(dt * 0.45);
      game.spectroscopeSystem.update(game, dt);
    }

    render(game, ctx) {
      game.spectroscopeSystem.render(game, ctx);
    }
  }

  /* ------------------------------------------------------------------------
     State 5: Pause Modal State
     ------------------------------------------------------------------------ */
  class PauseState {
    enter(game, params = {}) {
      this.returnTo = (params && params.returnTo) || this.returnTo || 'loft';
      const hasReplay = this.returnTo === 'spectroscope';
      const startY = hasReplay ? 226 : 242;
      const step = 48;
      this.resumeBtn = { x: 495, y: startY, w: 290, h: 40 };
      this.replayBtn = hasReplay ? { x: 495, y: startY + step, w: 290, h: 40 } : null;
      const offset = hasReplay ? step * 2 : step;
      this.chaptersBtn = { x: 495, y: startY + offset, w: 290, h: 40 };
      this.settingsBtn = { x: 495, y: startY + offset + step, w: 290, h: 40 };
      this.howToBtn = { x: 495, y: startY + offset + step * 2, w: 290, h: 40 };
      this.titleBtn = { x: 495, y: startY + offset + step * 3, w: 290, h: 40 };
      this.hoveredResume = false;
      this.hoveredReplay = false;
      this.hoveredChapters = false;
      this.hoveredSettings = false;
      this.hoveredHowTo = false;
      this.hoveredTitle = false;
    }

    update(game, dt) {
      game.loft.update(dt * 0.25);

      const input = game.input;
      if (input.wasKeyPressed('Escape') || input.wasKeyPressed('KeyP')) {
        game.audio.playShuttleClick();
        game.states.change(this.returnTo, { resume: true });
        return;
      }
      if (this.replayBtn && input.wasKeyPressed('KeyR')) {
        game.startLevel(game.getCurrentLevel().number);
        return;
      }

      this.hoveredResume = input.isPointerInRect(
        this.resumeBtn.x,
        this.resumeBtn.y,
        this.resumeBtn.w,
        this.resumeBtn.h
      );
      this.hoveredReplay =
        Boolean(this.replayBtn) &&
        input.isPointerInRect(
          this.replayBtn.x,
          this.replayBtn.y,
          this.replayBtn.w,
          this.replayBtn.h
        );
      this.hoveredChapters = input.isPointerInRect(
        this.chaptersBtn.x,
        this.chaptersBtn.y,
        this.chaptersBtn.w,
        this.chaptersBtn.h
      );
      this.hoveredSettings = input.isPointerInRect(
        this.settingsBtn.x,
        this.settingsBtn.y,
        this.settingsBtn.w,
        this.settingsBtn.h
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
        this.hoveredResume ||
          this.hoveredReplay ||
          this.hoveredChapters ||
          this.hoveredSettings ||
          this.hoveredHowTo ||
          this.hoveredTitle
          ? 'pointer'
          : 'default'
      );

      if (input.pointer.justPressed) {
        if (this.hoveredResume) {
          game.audio.playShuttleClick();
          game.states.change(this.returnTo, { resume: true });
        } else if (this.hoveredReplay) {
          game.startLevel(game.getCurrentLevel().number);
        } else if (this.hoveredChapters) {
          game.audio.playShuttleClick();
          game.states.change('levelSelect');
        } else if (this.hoveredSettings) {
          game.audio.playShuttleClick();
          game.settingsPanel.open();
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
      if (this.returnTo === 'spectroscope') {
        game.spectroscopeSystem.render(game, ctx);
      } else {
        game.loft.render(ctx, game.session.activeBandIndex, null);
      }

      ctx.fillStyle = 'rgba(8, 6, 18, 0.78)';
      ctx.fillRect(0, 0, LS.CONFIG.VIRTUAL_WIDTH, LS.CONFIG.VIRTUAL_HEIGHT);

      const hasReplay = Boolean(this.replayBtn);
      drawGlassPanel(ctx, 415, hasReplay ? 134 : 148, 450, hasReplay ? 452 : 420, 'rgba(243, 210, 134, 0.5)');

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = LS.CONFIG.PALETTE.brassBright;
      ctx.font = `700 30px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText(hasReplay ? 'GAME PAUSED' : 'LOFT PAUSED', 640, hasReplay ? 188 : 204);

      ctx.fillStyle = LS.CONFIG.PALETTE.mutedText;
      ctx.font = `400 13px ${LS.CONFIG.FONTS.ui}`;
      ctx.fillText('Shortcuts: [Esc / P] Resume · [O] Settings · [M] Sound · [F] Fullscreen', 640, hasReplay ? 558 : 532);
      ctx.restore();

      drawButton(ctx, this.resumeBtn, hasReplay ? 'Resume Game [P]' : 'Resume Exploration', this.hoveredResume, activeBand.color);
      if (this.replayBtn) {
        drawButton(ctx, this.replayBtn, 'Replay Current Level [R]', this.hoveredReplay, LS.CONFIG.PALETTE.antiqueGoldLight);
      }
      drawButton(ctx, this.chaptersBtn, 'Chapter Selection', this.hoveredChapters, activeBand.color);
      drawButton(ctx, this.settingsBtn, 'Settings', this.hoveredSettings, activeBand.color);
      drawButton(ctx, this.howToBtn, 'How to Play', this.hoveredHowTo, activeBand.color);
      drawButton(ctx, this.titleBtn, 'Return to Main Menu', this.hoveredTitle, activeBand.color);
    }
  }

  /* ------------------------------------------------------------------------
     State 6: Grand Tapestry Epilogue / Special Ending Sequence
     ------------------------------------------------------------------------ */
  class EndingState {
    enter(game) {
      game.grandEnding.enter(game);
      game.setCursor('default');
    }

    update(game, dt) {
      game.grandEnding.update(game, dt);
    }

    render(game, ctx) {
      game.grandEnding.render(game, ctx);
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
    PauseState,
    EndingState
  };
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
