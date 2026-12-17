((LS) => {
  'use strict';

  /**
   * Reusable, persistent Settings overlay panel for Loom Spectroscope.
   * Accessible from Main Menu, Pause Menu, In-Game HUD, or via keyboard [O].
   * Controls Sound Effects, Ambient Music, Master/SFX/Music Volumes,
   * Fullscreen, Tapestry Particles, Telemetry, and two-step Reset Progress.
   */
  class SettingsPanel {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.isVisible = false;
      this.progress = 0;
      this.target = 0;
      this.confirmingReset = false;
      this.noticeText = '';
      this.noticeTimer = 0;
      this._draggingSlider = null;

      this.panelRect = { x: 240, y: 76, w: 800, h: 568 };
      this.closeBtn = {
        x: 520,
        y: 578,
        w: 240,
        h: 44,
        label: 'Save & Close',
        hoverT: 0,
        sheen: -0.4
      };

      this._widgets = this._createWidgets();
    }

    _createWidgets() {
      const lx = 290;
      const cx = 604;
      const fullW = 386;
      const h = 36;

      return {
        labelX: lx,
        soundToggle: { x: cx, y: 184, w: 158, h, hoverT: 0 },
        soundSlider: { x: cx + 172, y: 184, w: 214, h, hoverT: 0 },

        musicToggle: { x: cx, y: 236, w: 158, h, hoverT: 0 },
        musicSlider: { x: cx + 172, y: 236, w: 214, h, hoverT: 0 },

        masterMinus: { x: cx, y: 288, w: 36, h, hoverT: 0 },
        masterSlider: { x: cx + 44, y: 288, w: 250, h, hoverT: 0 },
        masterPlus: { x: cx + 302, y: 288, w: 36, h, hoverT: 0 },
        masterReadoutX: cx + 368,

        fullscreenToggle: { x: cx, y: 340, w: fullW, h, hoverT: 0 },
        particlesToggle: { x: cx, y: 392, w: fullW, h, hoverT: 0 },
        telemetryToggle: { x: cx, y: 444, w: fullW, h, hoverT: 0 },

        resetBtn: { x: cx, y: 496, w: fullW, h, hoverT: 0 },
        resetConfirmBtn: { x: cx, y: 496, w: 218, h, hoverT: 0 },
        resetCancelBtn: { x: cx + 230, y: 496, w: 156, h, hoverT: 0 }
      };
    }

    isOpen() {
      return this.isVisible;
    }

    isActiveOrAnimating() {
      return this.isVisible || this.progress > 0.01;
    }

    open() {
      this.isVisible = true;
      this.target = 1;
      this.confirmingReset = false;
      this._draggingSlider = null;
    }

    close() {
      this.isVisible = false;
      this.target = 0;
      this.confirmingReset = false;
      this._draggingSlider = null;
    }

    toggle() {
      if (this.isVisible) this.close();
      else this.open();
    }

    _showNotice(msg) {
      this.noticeText = msg;
      this.noticeTimer = 3.2;
    }

    update(game, dt) {
      this.progress += (this.target - this.progress) * Math.min(1, dt * 12);
      if (this.noticeTimer > 0) {
        this.noticeTimer = Math.max(0, this.noticeTimer - dt);
      }

      if (!this.isVisible) {
        if (this.progress < 0.01) this.progress = 0;
        return false;
      }

      const input = game.input;

      if (input.wasKeyPressed('Escape') || input.wasKeyPressed('KeyO') || input.wasKeyPressed('Comma')) {
        game.audio.playShuttleClick();
        this.close();
        return true;
      }

      const w = this._widgets;
      const hoverables = [
        w.soundToggle,
        w.soundSlider,
        w.musicToggle,
        w.musicSlider,
        w.masterMinus,
        w.masterSlider,
        w.masterPlus,
        w.fullscreenToggle,
        w.particlesToggle,
        w.telemetryToggle
      ];

      if (this.confirmingReset) {
        hoverables.push(w.resetConfirmBtn, w.resetCancelBtn);
      } else {
        hoverables.push(w.resetBtn);
      }

      let anyHover = false;
      for (const item of hoverables) {
        const over = input.isPointerInRect(item.x, item.y, item.w, item.h);
        item.hoverT += ((over ? 1 : 0) - item.hoverT) * Math.min(1, dt * 10);
        if (over) anyHover = true;
      }

      const hoverClose = input.isPointerInRect(
        this.closeBtn.x,
        this.closeBtn.y,
        this.closeBtn.w,
        this.closeBtn.h
      );
      this.closeBtn.hoverT += ((hoverClose ? 1 : 0) - this.closeBtn.hoverT) * Math.min(1, dt * 10);
      if (hoverClose && this.closeBtn.sheen < 1.35) {
        this.closeBtn.sheen += dt * 1.45;
      } else if (!hoverClose) {
        this.closeBtn.sheen = -0.35;
      }
      if (hoverClose) anyHover = true;

      game.setCursor(anyHover || this._draggingSlider ? 'pointer' : 'default');

      // Handle active slider dragging
      if (this._draggingSlider && input.pointer.down) {
        this._applySliderPointer(game, this._draggingSlider, input.pointer.x);
        return true;
      }
      if (this._draggingSlider && !input.pointer.down) {
        if (this._draggingSlider === 'sound' || this._draggingSlider === 'master') {
          game.audio.playSpectralChime(game.session.activeBandIndex, 0.08);
        }
        game.saveSettings();
        this._draggingSlider = null;
        return true;
      }

      if (input.pointer.justPressed) {
        // Sound toggle
        if (input.isPointerInRect(w.soundToggle.x, w.soundToggle.y, w.soundToggle.w, w.soundToggle.h)) {
          game.audio.toggleSound();
          game.saveSettings();
          game.syncDomControls();
          return true;
        }
        // Sound slider
        if (input.isPointerInRect(w.soundSlider.x, w.soundSlider.y, w.soundSlider.w, w.soundSlider.h)) {
          this._draggingSlider = 'sound';
          this._applySliderPointer(game, 'sound', input.pointer.x);
          return true;
        }
        // Music toggle
        if (input.isPointerInRect(w.musicToggle.x, w.musicToggle.y, w.musicToggle.w, w.musicToggle.h)) {
          game.audio.toggleMusic();
          game.audio.playShuttleClick();
          game.saveSettings();
          game.syncDomControls();
          return true;
        }
        // Music slider
        if (input.isPointerInRect(w.musicSlider.x, w.musicSlider.y, w.musicSlider.w, w.musicSlider.h)) {
          this._draggingSlider = 'music';
          this._applySliderPointer(game, 'music', input.pointer.x);
          return true;
        }
        // Master Volume - / + / Slider
        if (input.isPointerInRect(w.masterMinus.x, w.masterMinus.y, w.masterMinus.w, w.masterMinus.h)) {
          game.audio.setMasterVolume(Math.round((game.audio.masterVolume - 0.1) * 10) / 10);
          game.audio.playSpectralChime(game.session.activeBandIndex, 0.08);
          game.saveSettings();
          return true;
        }
        if (input.isPointerInRect(w.masterPlus.x, w.masterPlus.y, w.masterPlus.w, w.masterPlus.h)) {
          game.audio.setMasterVolume(Math.round((game.audio.masterVolume + 0.1) * 10) / 10);
          game.audio.playSpectralChime(game.session.activeBandIndex, 0.08);
          game.saveSettings();
          return true;
        }
        if (input.isPointerInRect(w.masterSlider.x, w.masterSlider.y, w.masterSlider.w, w.masterSlider.h)) {
          this._draggingSlider = 'master';
          this._applySliderPointer(game, 'master', input.pointer.x);
          return true;
        }
        // Fullscreen
        if (
          input.isPointerInRect(
            w.fullscreenToggle.x,
            w.fullscreenToggle.y,
            w.fullscreenToggle.w,
            w.fullscreenToggle.h
          )
        ) {
          game.audio.playShuttleClick();
          game.toggleFullscreen();
          return true;
        }
        // Particles
        if (
          input.isPointerInRect(
            w.particlesToggle.x,
            w.particlesToggle.y,
            w.particlesToggle.w,
            w.particlesToggle.h
          )
        ) {
          game.session.reducedParticles = !game.session.reducedParticles;
          game.audio.playShuttleClick();
          game.saveSettings();
          return true;
        }
        // Telemetry
        if (
          input.isPointerInRect(
            w.telemetryToggle.x,
            w.telemetryToggle.y,
            w.telemetryToggle.w,
            w.telemetryToggle.h
          )
        ) {
          game.showTelemetry = !game.showTelemetry;
          game.audio.playShuttleClick();
          game.saveSettings();
          game.syncDomControls();
          return true;
        }
        // Reset Progress (Two-Step Confirmation)
        if (!this.confirmingReset) {
          if (input.isPointerInRect(w.resetBtn.x, w.resetBtn.y, w.resetBtn.w, w.resetBtn.h)) {
            this.confirmingReset = true;
            game.audio.playShuttleClick();
            this._showNotice('Click "Confirm Reset" to clear unlocked chapters, score, and attempts.');
            return true;
          }
        } else {
          if (
            input.isPointerInRect(
              w.resetConfirmBtn.x,
              w.resetConfirmBtn.y,
              w.resetConfirmBtn.w,
              w.resetConfirmBtn.h
            )
          ) {
            game.resetProgress();
            this.confirmingReset = false;
            game.audio.playShuttleClick();
            this._showNotice('Progress reset: Level 1 unlocked, score & attempts cleared.');
            if (game.states.currentName === 'levelSelect') {
              game.levelSelect.enter(game);
            }
            return true;
          }
          if (
            input.isPointerInRect(
              w.resetCancelBtn.x,
              w.resetCancelBtn.y,
              w.resetCancelBtn.w,
              w.resetCancelBtn.h
            )
          ) {
            this.confirmingReset = false;
            game.audio.playShuttleClick();
            this.noticeTimer = 0;
            return true;
          }
        }

        // Close button or outside panel click
        const pr = this.panelRect;
        const clickedOutside = !input.isPointerInRect(pr.x, pr.y, pr.w, pr.h);
        if (hoverClose || clickedOutside) {
          game.audio.playShuttleClick();
          game.saveSettings();
          this.close();
          return true;
        }
      }

      return true;
    }

    _applySliderPointer(game, which, pointerX) {
      const w = this._widgets;
      const rect =
        which === 'sound'
          ? w.soundSlider
          : which === 'music'
            ? w.musicSlider
            : w.masterSlider;

      const pad = 10;
      const raw = (pointerX - (rect.x + pad)) / Math.max(1, rect.w - pad * 2);
      const clamped = Math.max(0, Math.min(1, Math.round(raw * 20) / 20));

      if (which === 'sound') {
        game.audio.setSoundVolume(clamped);
      } else if (which === 'music') {
        game.audio.setMusicVolume(clamped);
      } else {
        game.audio.setMasterVolume(clamped);
      }
    }

    render(game, ctx) {
      if (!this.isActiveOrAnimating()) return;

      const P = LS.CONFIG.PALETTE;
      const ease = 1 - Math.pow(1 - this.progress, 3);
      const pr = this.panelRect;
      const cx = pr.x + pr.w * 0.5;
      const cy = pr.y + pr.h * 0.5;

      ctx.save();
      ctx.fillStyle = `rgba(4, 7, 18, ${(0.8 * ease).toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.globalAlpha = ease;
      ctx.translate(cx, cy);
      ctx.scale(0.94 + 0.06 * ease, 0.94 + 0.06 * ease);
      ctx.translate(-cx, -cy);

      // Modal Surface
      this._roundRectPath(ctx, pr.x, pr.y, pr.w, pr.h, 16);
      const bgGrad = ctx.createLinearGradient(pr.x, pr.y, pr.x, pr.y + pr.h);
      bgGrad.addColorStop(0, '#101d3f');
      bgGrad.addColorStop(1, '#070e22');
      ctx.fillStyle = bgGrad;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
      ctx.shadowBlur = 36;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = P.antiqueGold;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(246, 223, 157, 0.2)';
      ctx.lineWidth = 1;
      this._roundRectPath(ctx, pr.x + 8, pr.y + 8, pr.w - 16, pr.h - 16, 12);
      ctx.stroke();

      // Header
      ctx.textAlign = 'center';
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.font = `700 28px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText('SETTINGS', cx, pr.y + 46);

      ctx.fillStyle = P.mutedText;
      ctx.font = `italic 13px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText(
        'Saved automatically · Shortcuts: [O] Settings · [M] Sound · [B] Music · [F] Fullscreen',
        cx,
        pr.y + 70
      );

      ctx.strokeStyle = 'rgba(212, 175, 90, 0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pr.x + 52, pr.y + 86);
      ctx.lineTo(pr.x + pr.w - 52, pr.y + 86);
      ctx.stroke();

      // Row Labels
      const w = this._widgets;
      const rows = [
        { label: 'Sound Effects (SFX)', y: 184 },
        { label: 'Ambient Music', y: 236 },
        { label: 'Master Volume', y: 288 },
        { label: 'Display Mode', y: 340 },
        { label: 'Tapestry Particles', y: 392 },
        { label: 'Engine Telemetry', y: 444 },
        { label: 'Progress & Save Data', y: 496 }
      ];

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `600 15px ${LS.CONFIG.FONTS.display}`;
      for (const row of rows) {
        ctx.fillStyle = P.ivory;
        ctx.fillText(row.label, w.labelX, row.y + 18);
      }

      // 1. Sound Toggle + SFX Volume Slider
      this._drawPill(
        ctx,
        w.soundToggle,
        game.audio.soundEnabled ? 'Sound: On  [M]' : 'Sound: Off  [M]',
        game.audio.soundEnabled
      );
      this._drawSlider(ctx, w.soundSlider, game.audio.soundVolume, 'SFX');

      // 2. Music Toggle + Music Volume Slider
      this._drawPill(
        ctx,
        w.musicToggle,
        game.audio.musicEnabled ? 'Music: On  [B]' : 'Music: Off  [B]',
        game.audio.musicEnabled
      );
      this._drawSlider(ctx, w.musicSlider, game.audio.musicVolume, 'MUS');

      // 3. Master Volume (- / Slider / + / %)
      this._drawPill(ctx, w.masterMinus, '−', true);
      this._drawSlider(ctx, w.masterSlider, game.audio.masterVolume, null);
      this._drawPill(ctx, w.masterPlus, '+', true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 13px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.fillText(`${Math.round(game.audio.masterVolume * 100)}%`, w.masterReadoutX, 288 + 18);

      // 4. Fullscreen Toggle
      const isFullscreen = Boolean(document.fullscreenElement);
      this._drawPill(
        ctx,
        w.fullscreenToggle,
        isFullscreen ? 'Exit Fullscreen  [F]' : 'Enter Fullscreen  [F]',
        isFullscreen
      );

      // 5. Particles Toggle
      this._drawPill(
        ctx,
        w.particlesToggle,
        game.session.reducedParticles ? 'Reduced Motion' : 'Full Atmospheric Particles',
        !game.session.reducedParticles
      );

      // 6. Telemetry Toggle
      this._drawPill(
        ctx,
        w.telemetryToggle,
        game.showTelemetry ? 'Telemetry: Visible  [F3]' : 'Telemetry: Hidden  [F3]',
        game.showTelemetry
      );

      // 7. Reset Progress (single button or inline confirmation)
      if (!this.confirmingReset) {
        this._drawPill(ctx, w.resetBtn, 'Reset All Progress', false, 'rgba(255, 110, 130, 0.55)');
      } else {
        this._drawPill(ctx, w.resetConfirmBtn, 'Confirm Reset?', true, '#ff6b8b');
        this._drawPill(ctx, w.resetCancelBtn, 'Cancel', false);
      }

      // Notice Line
      if (this.noticeTimer > 0 && this.noticeText) {
        ctx.textAlign = 'center';
        ctx.font = `400 12.5px ${LS.CONFIG.FONTS.ui}`;
        ctx.fillStyle = P.antiqueGoldLight;
        ctx.fillText(this.noticeText, cx, pr.y + 478);
      }

      // Save & Close Button
      this._drawCloseButton(ctx, this.closeBtn);
      ctx.restore();
    }

    _drawPill(ctx, rect, label, active, accentOverride = null) {
      const P = LS.CONFIG.PALETTE;
      const h = rect.hoverT || 0;

      ctx.save();
      this._roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fillStyle = active ? 'rgba(28, 49, 96, 0.9)' : 'rgba(12, 21, 44, 0.88)';
      ctx.fill();

      ctx.strokeStyle =
        accentOverride && (h > 0.2 || active)
          ? accentOverride
          : h > 0.2
            ? P.antiqueGoldLight
            : active
              ? 'rgba(212, 175, 90, 0.72)'
              : 'rgba(212, 175, 90, 0.34)';
      ctx.lineWidth = h > 0.2 ? 1.6 : 1.2;
      ctx.stroke();

      ctx.font = `500 13.5px ${LS.CONFIG.FONTS.ui}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = active ? P.antiqueGoldLight : P.ivory;
      ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
      ctx.restore();
    }

    _drawSlider(ctx, rect, value, tag) {
      const P = LS.CONFIG.PALETTE;
      const h = rect.hoverT || 0;
      const pad = 12;
      const trackX = rect.x + pad;
      const trackW = rect.w - pad * 2;
      const trackY = rect.y + rect.h * 0.5;
      const fillW = Math.max(0, Math.min(1, value)) * trackW;

      ctx.save();
      this._roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fillStyle = 'rgba(10, 18, 40, 0.86)';
      ctx.fill();
      ctx.strokeStyle = h > 0.2 ? P.antiqueGoldLight : 'rgba(212, 175, 90, 0.3)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Track background
      this._roundRectPath(ctx, trackX, trackY - 3, trackW, 6, 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fill();

      // Filled bar
      if (fillW > 2) {
        this._roundRectPath(ctx, trackX, trackY - 3, fillW, 6, 3);
        const grad = ctx.createLinearGradient(trackX, 0, trackX + trackW, 0);
        grad.addColorStop(0, '#d4af5a');
        grad.addColorStop(1, '#f6df9d');
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // Handle knob
      const kx = trackX + fillW;
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.beginPath();
      ctx.arc(kx, trackY, h > 0.2 ? 7 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#081024';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (tag) {
        ctx.font = `600 9.5px ${LS.CONFIG.FONTS.mono}`;
        ctx.fillStyle = 'rgba(174, 183, 207, 0.65)';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText(`${tag} ${Math.round(value * 100)}%`, rect.x + rect.w - 8, rect.y + 3);
      }

      ctx.restore();
    }

    _drawCloseButton(ctx, btn) {
      const P = LS.CONFIG.PALETTE;
      const t = btn.hoverT;
      const cx = btn.x + btn.w * 0.5;
      const cy = btn.y + btn.h * 0.5 - t * 1.5;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1 + t * 0.025, 1 + t * 0.025);

      const x = -btn.w * 0.5;
      const y = -btn.h * 0.5;

      this._roundRectPath(ctx, x, y, btn.w, btn.h, 10);
      const grad = ctx.createLinearGradient(0, y, 0, y + btn.h);
      grad.addColorStop(0, t > 0.2 ? '#1f3469' : '#15254b');
      grad.addColorStop(1, t > 0.2 ? '#111f42' : '#0a132a');
      ctx.fillStyle = grad;
      ctx.fill();

      if (t > 0.04 && btn.sheen > -0.3 && btn.sheen < 1.3) {
        ctx.save();
        this._roundRectPath(ctx, x, y, btn.w, btn.h, 10);
        ctx.clip();
        const sx = x + btn.sheen * btn.w;
        const sg = ctx.createLinearGradient(sx - 40, y, sx + 40, y + btn.h);
        sg.addColorStop(0, 'rgba(255, 244, 204, 0)');
        sg.addColorStop(0.5, `rgba(255, 244, 204, ${(0.2 * t).toFixed(3)})`);
        sg.addColorStop(1, 'rgba(255, 244, 204, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(x, y, btn.w, btn.h);
        ctx.restore();
      }

      ctx.strokeStyle = t > 0.2 ? P.antiqueGoldLight : 'rgba(212, 175, 90, 0.58)';
      ctx.lineWidth = 1.6;
      this._roundRectPath(ctx, x, y, btn.w, btn.h, 10);
      ctx.stroke();

      ctx.font = `600 16px ${LS.CONFIG.FONTS.display}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.fillText(btn.label, 0, 1);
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

  LS.SettingsPanel = SettingsPanel;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
