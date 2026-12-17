((LS) => {
  'use strict';

  /**
   * Reusable in-game HUD for Loom Spectroscope.
   * Displays Current Level, Wavelength badge, Score, Attempts,
   * Chapter Progress Indicator, and Chapters / Settings / Pause actions
   * in a consistent Dark Navy & Antique Gold glass aesthetic.
   */
  class GameHUD {
    constructor(width) {
      this.width = width;
      this.displayProgress = 0;

      this.levelRect = { x: 20, y: 14, w: 306, h: 52, hoverT: 0 };
      this.statsRect = { x: 342, y: 14, w: 548, h: 52 };

      this.chaptersBtn = { id: 'chapters', label: 'Chapters', x: 906, y: 17, w: 108, h: 46, hoverT: 0 };
      this.settingsBtn = { id: 'settings', label: 'Settings', x: 1024, y: 17, w: 112, h: 46, hoverT: 0 };
      this.pauseBtn = { id: 'pause', label: 'Pause', x: 1146, y: 17, w: 114, h: 46, hoverT: 0 };
    }

    /**
     * Update HUD hover animations and handle clicks.
     * @param {object} game
     * @param {number} dt
     * @param {object} [options]
     * @param {boolean} [options.allowCycleBand=true]
     * @param {function} [options.onCycleBand]
     * @returns {{ consumed: boolean, hovered: boolean }}
     */
    update(game, dt, options = {}) {
      const interactive = options.interactive !== false;
      const allowCycleBand = interactive && options.allowCycleBand !== false;
      const targetProgress = game.getLevelProgressRatio();
      this.displayProgress += (targetProgress - this.displayProgress) * Math.min(1, dt * 8);

      const input = game.input;
      const hoverLevel =
        allowCycleBand &&
        input.isPointerInRect(this.levelRect.x, this.levelRect.y, this.levelRect.w, this.levelRect.h);
      const hoverChapters =
        interactive &&
        input.isPointerInRect(
          this.chaptersBtn.x,
          this.chaptersBtn.y,
          this.chaptersBtn.w,
          this.chaptersBtn.h
        );
      const hoverSettings =
        interactive &&
        input.isPointerInRect(
          this.settingsBtn.x,
          this.settingsBtn.y,
          this.settingsBtn.w,
          this.settingsBtn.h
        );
      const hoverPause =
        interactive &&
        input.isPointerInRect(
          this.pauseBtn.x,
          this.pauseBtn.y,
          this.pauseBtn.w,
          this.pauseBtn.h
        );

      this.levelRect.hoverT += ((hoverLevel ? 1 : 0) - this.levelRect.hoverT) * Math.min(1, dt * 10);
      this.chaptersBtn.hoverT += ((hoverChapters ? 1 : 0) - this.chaptersBtn.hoverT) * Math.min(1, dt * 10);
      this.settingsBtn.hoverT += ((hoverSettings ? 1 : 0) - this.settingsBtn.hoverT) * Math.min(1, dt * 10);
      this.pauseBtn.hoverT += ((hoverPause ? 1 : 0) - this.pauseBtn.hoverT) * Math.min(1, dt * 10);

      const hovered = Boolean(hoverLevel || hoverChapters || hoverSettings || hoverPause);

      if (input.pointer.justPressed) {
        if (hoverChapters) {
          game.audio.playShuttleClick();
          game.states.change('levelSelect');
          return { consumed: true, hovered: true };
        }
        if (hoverSettings) {
          game.audio.playShuttleClick();
          game.settingsPanel.open();
          return { consumed: true, hovered: true };
        }
        if (hoverPause) {
          game.audio.playShuttleClick();
          game.states.change('pause', { returnTo: game.states.currentName });
          return { consumed: true, hovered: true };
        }
        if (hoverLevel) {
          const next = (game.session.activeBandIndex + 1) % LS.CONFIG.SPECTRAL_BANDS.length;
          game.session.activeBandIndex = next;
          game.recordAttempt();
          game.audio.playSpectralChime(next, 0.1);
          if (typeof options.onCycleBand === 'function') {
            options.onCycleBand(next);
          }
          return { consumed: true, hovered: true };
        }
      }

      return { consumed: false, hovered };
    }

    render(game, ctx) {
      const P = LS.CONFIG.PALETTE;
      const lvl = game.getCurrentLevel();
      const activeBand = LS.CONFIG.SPECTRAL_BANDS[game.session.activeBandIndex];

      // 1. Left Pill: Current Level & Active Spectral Band
      this._drawGlassBox(
        ctx,
        this.levelRect.x,
        this.levelRect.y,
        this.levelRect.w,
        this.levelRect.h,
        this.levelRect.hoverT > 0.2 ? activeBand.color : 'rgba(212, 175, 90, 0.45)'
      );

      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 11px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.fillText(`LEVEL 0${lvl.number} · ${lvl.title.toUpperCase()}`, this.levelRect.x + 16, 30);

      ctx.fillStyle = activeBand.color;
      ctx.beginPath();
      ctx.arc(this.levelRect.x + 22, 49, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = `500 12.5px ${LS.CONFIG.FONTS.ui}`;
      ctx.fillStyle = P.ivory;
      ctx.fillText(`${activeBand.name} · ${activeBand.wavelengthNm} nm`, this.levelRect.x + 35, 49.5);
      ctx.restore();

      // 2. Center Status Pill: Score, Attempts, Progress Indicator
      const s = this.statsRect;
      this._drawGlassBox(ctx, s.x, s.y, s.w, s.h, 'rgba(212, 175, 90, 0.42)');

      ctx.save();
      // Score
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `600 9.5px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.mutedText;
      ctx.fillText('SCORE', s.x + 18, 28);

      ctx.font = `700 16px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.fillText(String(game.session.score).padStart(4, '0'), s.x + 18, 48);

      // Divider 1
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x + 114, s.y + 10);
      ctx.lineTo(s.x + 114, s.y + s.h - 10);
      ctx.stroke();

      // Attempts Remaining
      const rem = game.session.attemptsRemaining;
      const maxAtt = game.session.maxAttempts || 6;
      ctx.font = `600 9.5px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.mutedText;
      ctx.fillText('ATTEMPTS LEFT', s.x + 128, 28);

      ctx.font = `700 16px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = rem <= 1 ? '#ff6b8b' : rem <= 2 ? '#ffbe55' : P.ivory;
      ctx.fillText(`${rem} / ${maxAtt}`, s.x + 128, 48);

      // Divider 2
      ctx.beginPath();
      ctx.moveTo(s.x + 226, s.y + 10);
      ctx.lineTo(s.x + 226, s.y + s.h - 10);
      ctx.stroke();

      // Progress Indicator
      const barX = s.x + 244;
      const barW = 286;
      const pct = Math.round(this.displayProgress * 100);
      const isWoven = game.isLevelCompleted(lvl.number);

      ctx.font = `600 9.5px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.mutedText;
      ctx.fillText('CHAPTER PROGRESS', barX, 27);

      ctx.textAlign = 'right';
      ctx.fillStyle = isWoven ? P.antiqueGoldLight : activeBand.color;
      ctx.fillText(isWoven ? '100% · WOVEN' : `${pct}%`, barX + barW, 27);

      // Progress Track
      this._roundRectPath(ctx, barX, 41, barW, 8, 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fill();

      const fillW = Math.max(0, Math.min(barW, barW * this.displayProgress));
      if (fillW > 2) {
        this._roundRectPath(ctx, barX, 41, fillW, 8, 4);
        const pGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        pGrad.addColorStop(0, P.antiqueGold);
        pGrad.addColorStop(1, isWoven ? P.antiqueGoldLight : activeBand.color);
        ctx.fillStyle = pGrad;
        ctx.fill();
      }
      ctx.restore();

      // 3. Right Action Buttons
      this._drawActionButton(ctx, this.chaptersBtn, activeBand.color);
      this._drawActionButton(ctx, this.settingsBtn, P.antiqueGoldLight);
      this._drawActionButton(ctx, this.pauseBtn, P.antiqueGoldLight);
    }

    _drawGlassBox(ctx, x, y, w, h, borderColor) {
      ctx.save();
      this._roundRectPath(ctx, x, y, w, h, 10);
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, 'rgba(13, 22, 48, 0.9)');
      grad.addColorStop(1, 'rgba(7, 13, 30, 0.92)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = borderColor;
      ctx.stroke();
      ctx.restore();
    }

    _drawActionButton(ctx, btn, accentColor) {
      const P = LS.CONFIG.PALETTE;
      const t = btn.hoverT;
      ctx.save();
      this._roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, 10);
      const grad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
      grad.addColorStop(0, t > 0.2 ? '#1a2f62' : '#0f1c3e');
      grad.addColorStop(1, t > 0.2 ? '#0e1a3a' : '#081024');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = t > 0.2 ? 1.8 : 1.3;
      ctx.strokeStyle = t > 0.2 ? accentColor : 'rgba(212, 175, 90, 0.45)';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 14px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = t > 0.2 ? '#ffffff' : P.ivory;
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

  LS.GameHUD = GameHUD;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
