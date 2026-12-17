((LS) => {
  'use strict';

  /**
   * Premium Main Menu renderer & controller for Loom Spectroscope.
   * Features a dark navy & antique gold aesthetic, cached damask tapestry backdrop,
   * animated silk warp/weft ribbons, floating luminous particles, smooth button
   * animations, and interactive How to Play / Settings / Credits panels.
   */
  class MainMenuView {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;
      this.focusedIndex = 0;
      this.lastHoveredId = null;

      // Active sub-panel: null | 'howto' | 'settings' | 'credits'
      this.activePanel = null;
      this.panelProgress = 0;
      this.panelTarget = 0;
      this.closingPanel = null;

      this._backdropCanvas = document.createElement('canvas');
      this._backdropCanvas.width = width;
      this._backdropCanvas.height = height;
      this._bakeBackdrop();

      this._particles = this._createParticles(56);
      this._buttons = this._createButtons();
      this._panelBackBtn = {
        x: 520,
        y: 548,
        w: 240,
        h: 44,
        label: 'Return to Menu',
        primary: false,
        hoverT: 0,
        pressT: 0,
        sheen: -0.4
      };
      this._panelRect = { x: 250, y: 112, w: 780, h: 506 };
      this._settingsWidgets = this._createSettingsWidgets();
    }

    _createButtons() {
      const specs = [
        { id: 'play', label: 'Play Game', primary: true },
        { id: 'howto', label: 'How to Play', primary: false },
        { id: 'settings', label: 'Settings', primary: false },
        { id: 'credits', label: 'Credits', primary: false }
      ];

      const w = 360;
      const h = 50;
      const x = (this.width - w) * 0.5;
      const startY = 346;
      const gap = 16;

      return specs.map((spec, idx) => ({
        id: spec.id,
        label: spec.label,
        primary: spec.primary,
        x,
        y: startY + idx * (h + gap),
        w,
        h,
        hoverT: 0,
        pressT: 0,
        sheen: -0.4
      }));
    }

    _createSettingsWidgets() {
      const rowX = 326;
      const controlX = 684;
      const controlW = 276;
      const rowH = 38;
      return {
        audioToggle: { x: controlX, y: 222, w: controlW, h: rowH, hoverT: 0 },
        volumeSteps: [0.2, 0.4, 0.6, 0.8, 1.0].map((val, idx) => ({
          value: val,
          x: controlX + idx * 56,
          y: 278,
          w: 50,
          h: 34,
          hoverT: 0
        })),
        particlesToggle: { x: controlX, y: 332, w: controlW, h: rowH, hoverT: 0 },
        telemetryToggle: { x: controlX, y: 388, w: controlW, h: rowH, hoverT: 0 },
        bandCycle: { x: controlX, y: 444, w: controlW, h: rowH, hoverT: 0 },
        labelX: rowX
      };
    }

    _createParticles(count) {
      const particles = [];
      for (let i = 0; i < count; i += 1) {
        const s1 = Math.abs(Math.sin(i * 19.37) * 43758.54) % 1;
        const s2 = Math.abs(Math.cos(i * 41.13) * 19283.17) % 1;
        particles.push({
          x: 60 + s1 * (this.width - 120),
          y: 40 + s2 * (this.height - 80),
          vy: -(9 + (i % 6) * 3.2),
          vx: (i % 2 === 0 ? 1 : -1) * (3 + (i % 4) * 1.4),
          radius: 1.1 + (i % 4) * 0.7,
          alpha: 0.22 + (i % 5) * 0.11,
          phase: i * 0.85,
          isGold: i % 3 !== 0
        });
      }
      return particles;
    }

    _bakeBackdrop() {
      const ctx = this._backdropCanvas.getContext('2d');
      const W = this.width;
      const H = this.height;
      const P = LS.CONFIG.PALETTE;

      // Rich Dark Navy Base Gradient
      const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.28, 60, W * 0.5, H * 0.52, 820);
      bgGrad.addColorStop(0, '#132248');
      bgGrad.addColorStop(0.5, P.navyDeep);
      bgGrad.addColorStop(1, P.navyAbyss);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle Woven Jacquard / Damask Lattice Texture
      ctx.save();
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.04)';
      ctx.lineWidth = 1;
      const step = 44;
      for (let x = -H; x < W + H; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + H, H);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x, H);
        ctx.lineTo(x + H, 0);
        ctx.stroke();
      }

      // Subtle vertical silk loom sheen bands on flanks
      const leftFlank = ctx.createLinearGradient(0, 0, 340, 0);
      leftFlank.addColorStop(0, 'rgba(6, 10, 23, 0.65)');
      leftFlank.addColorStop(1, 'rgba(6, 10, 23, 0)');
      ctx.fillStyle = leftFlank;
      ctx.fillRect(0, 0, 340, H);

      const rightFlank = ctx.createLinearGradient(W, 0, W - 340, 0);
      rightFlank.addColorStop(0, 'rgba(6, 10, 23, 0.65)');
      rightFlank.addColorStop(1, 'rgba(6, 10, 23, 0)');
      ctx.fillStyle = rightFlank;
      ctx.fillRect(W - 340, 0, 340, H);

      // Ornate Antique Gold Outer Border Frame
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(22, 22, W - 44, H - 44);

      ctx.strokeStyle = 'rgba(212, 175, 90, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(30, 30, W - 60, H - 60);

      // Corner Filigree L-Brackets & Diamonds
      const corners = [
        [22, 22, 1, 1],
        [W - 22, 22, -1, 1],
        [22, H - 22, 1, -1],
        [W - 22, H - 22, -1, -1]
      ];
      ctx.strokeStyle = P.antiqueGold;
      ctx.lineWidth = 2;
      for (const [cx, cy, sx, sy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + sy * 42);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + sx * 42, cy);
        ctx.stroke();

        // Corner diamond ornament
        const dx = cx + sx * 14;
        const dy = cy + sy * 14;
        ctx.fillStyle = P.antiqueGoldLight;
        ctx.beginPath();
        ctx.moveTo(dx, dy - 4);
        ctx.lineTo(dx + 4, dy);
        ctx.lineTo(dx, dy + 4);
        ctx.lineTo(dx - 4, dy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    reset() {
      this.activePanel = null;
      this.closingPanel = null;
      this.panelProgress = 0;
      this.panelTarget = 0;
      this.focusedIndex = 0;
      this.lastHoveredId = null;
      for (const btn of this._buttons) {
        btn.hoverT = 0;
        btn.pressT = 0;
        btn.sheen = -0.4;
      }
    }

    openPanel(panelId) {
      this.activePanel = panelId;
      this.closingPanel = null;
      this.panelTarget = 1;
    }

    closePanel() {
      if (this.activePanel) {
        this.closingPanel = this.activePanel;
        this.activePanel = null;
        this.panelTarget = 0;
      }
    }

    update(game, dt) {
      this.time += dt;
      this._updateParticles(game, dt);

      // Animate modal panel open/close transition
      this.panelProgress += (this.panelTarget - this.panelProgress) * Math.min(1, dt * 11);
      if (this.panelTarget === 0 && this.panelProgress < 0.02) {
        this.panelProgress = 0;
        this.closingPanel = null;
      }

      const input = game.input;

      if (this.activePanel) {
        this._updateActivePanel(game, dt, input);
        return;
      }

      // Keyboard navigation across the 4 main menu buttons
      if (input.wasKeyPressed('ArrowDown') || input.wasKeyPressed('KeyS')) {
        this.focusedIndex = (this.focusedIndex + 1) % this._buttons.length;
        game.audio.playMenuHover();
      } else if (input.wasKeyPressed('ArrowUp') || input.wasKeyPressed('KeyW')) {
        this.focusedIndex = (this.focusedIndex - 1 + this._buttons.length) % this._buttons.length;
        game.audio.playMenuHover();
      }

      let hoveredButton = null;
      for (let i = 0; i < this._buttons.length; i += 1) {
        const btn = this._buttons[i];
        const isPointerOver = input.isPointerInRect(btn.x, btn.y, btn.w, btn.h);
        if (isPointerOver) {
          hoveredButton = btn;
          if (this.focusedIndex !== i || this.lastHoveredId !== btn.id) {
            this.focusedIndex = i;
            btn.sheen = -0.3;
            game.audio.playMenuHover();
          }
        }

        const isActive = isPointerOver || this.focusedIndex === i;
        const targetHover = isActive ? 1 : 0;
        btn.hoverT += (targetHover - btn.hoverT) * Math.min(1, dt * 10);
        btn.pressT += (0 - btn.pressT) * Math.min(1, dt * 14);

        if (isActive && btn.sheen < 1.35) {
          btn.sheen += dt * 1.45;
        } else if (!isActive) {
          btn.sheen = -0.35;
        }
      }

      this.lastHoveredId = hoveredButton ? hoveredButton.id : null;
      game.setCursor(hoveredButton ? 'pointer' : 'default');

      const activateByPointer = Boolean(hoveredButton && input.pointer.justPressed);
      const activateByKeyboard = input.wasKeyPressed('Enter') || input.wasKeyPressed('Space');

      if (activateByPointer || activateByKeyboard) {
        const targetBtn = activateByPointer ? hoveredButton : this._buttons[this.focusedIndex];
        if (targetBtn) {
          targetBtn.pressT = 1;
          this._handleMenuAction(game, targetBtn.id);
        }
      }
    }

    _handleMenuAction(game, id) {
      if (id === 'play') {
        game.audio.playSpectralChime(game.session.activeBandIndex, 0.12);
        game.states.change('levelSelect');
      } else if (id === 'howto') {
        game.audio.playShuttleClick();
        game.states.change('howToPlay', { returnTo: 'title' });
      } else if (id === 'settings' || id === 'credits') {
        game.audio.playShuttleClick();
        this.openPanel(id);
      }
    }

    _updateActivePanel(game, dt, input) {
      const keyboardBack =
        input.wasKeyPressed('Escape') ||
        input.wasKeyPressed('Backspace') ||
        ((this.activePanel === 'howto' || this.activePanel === 'credits') &&
          (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space')));

      if (keyboardBack) {
        game.audio.playShuttleClick();
        this.closePanel();
        return;
      }

      const back = this._panelBackBtn;
      const hoverBack = input.isPointerInRect(back.x, back.y, back.w, back.h);
      back.hoverT += ((hoverBack ? 1 : 0) - back.hoverT) * Math.min(1, dt * 10);
      if (hoverBack && back.sheen < 1.35) {
        back.sheen += dt * 1.45;
      } else if (!hoverBack) {
        back.sheen = -0.35;
      }

      let anyInteractiveHover = hoverBack;

      if (this.activePanel === 'settings') {
        const w = this._settingsWidgets;
        const toggleButtons = [w.audioToggle, w.particlesToggle, w.telemetryToggle, w.bandCycle];
        for (const ctrl of toggleButtons) {
          const h = input.isPointerInRect(ctrl.x, ctrl.y, ctrl.w, ctrl.h);
          ctrl.hoverT += ((h ? 1 : 0) - ctrl.hoverT) * Math.min(1, dt * 10);
          if (h) anyInteractiveHover = true;
        }
        for (const step of w.volumeSteps) {
          const h = input.isPointerInRect(step.x, step.y, step.w, step.h);
          step.hoverT += ((h ? 1 : 0) - step.hoverT) * Math.min(1, dt * 10);
          if (h) anyInteractiveHover = true;
        }

        if (input.pointer.justPressed) {
          if (input.isPointerInRect(w.audioToggle.x, w.audioToggle.y, w.audioToggle.w, w.audioToggle.h)) {
            game.audio.toggle();
            if (typeof game.syncDomControls === 'function') game.syncDomControls();
            return;
          }
          for (const step of w.volumeSteps) {
            if (input.isPointerInRect(step.x, step.y, step.w, step.h)) {
              game.audio.setMasterVolume(step.value);
              if (game.audio.enabled) {
                game.audio.playSpectralChime(game.session.activeBandIndex, 0.11);
              }
              return;
            }
          }
          if (input.isPointerInRect(w.particlesToggle.x, w.particlesToggle.y, w.particlesToggle.w, w.particlesToggle.h)) {
            game.session.reducedParticles = !game.session.reducedParticles;
            game.audio.playShuttleClick();
            return;
          }
          if (input.isPointerInRect(w.telemetryToggle.x, w.telemetryToggle.y, w.telemetryToggle.w, w.telemetryToggle.h)) {
            game.showTelemetry = !game.showTelemetry;
            if (typeof game.syncDomControls === 'function') game.syncDomControls();
            game.audio.playShuttleClick();
            return;
          }
          if (input.isPointerInRect(w.bandCycle.x, w.bandCycle.y, w.bandCycle.w, w.bandCycle.h)) {
            game.session.activeBandIndex =
              (game.session.activeBandIndex + 1) % LS.CONFIG.SPECTRAL_BANDS.length;
            game.audio.playSpectralChime(game.session.activeBandIndex, 0.11);
            return;
          }
        }
      }

      game.setCursor(anyInteractiveHover ? 'pointer' : 'default');

      if (input.pointer.justPressed) {
        const pr = this._panelRect;
        const clickedOutside = !input.isPointerInRect(pr.x, pr.y, pr.w, pr.h);
        if (hoverBack || clickedOutside) {
          game.audio.playShuttleClick();
          this.closePanel();
        }
      }
    }

    _updateParticles(game, dt) {
      const limit = game.session.reducedParticles ? 18 : this._particles.length;
      for (let i = 0; i < limit; i += 1) {
        const p = this._particles[i];
        p.x += p.vx * dt + Math.sin(this.time * 0.8 + p.phase) * 5 * dt;
        p.y += p.vy * dt;
        if (p.y < 34) {
          p.y = this.height - 36;
        }
        if (p.x < 40) p.x = this.width - 40;
        if (p.x > this.width - 40) p.x = 40;
      }
    }

    render(game, ctx) {
      // 1. Pre-baked Dark Navy Damask Backdrop & Gold Frame
      ctx.drawImage(this._backdropCanvas, 0, 0);

      // 2. Animated Tapestry Background (Warp Threads, Weft Ribbons, Astrolabe)
      this._renderAnimatedTapestry(ctx, game);

      // 3. Subtle Floating Luminous Particles
      this._renderParticles(ctx, game);

      // 4. Title Header, Crest, Ornamental Divider & Subtitle
      this._renderHeader(game, ctx);

      // 5. Four Smoothly Animated Menu Buttons
      for (let i = 0; i < this._buttons.length; i += 1) {
        const btn = this._buttons[i];
        const focused = !this.activePanel && this.focusedIndex === i;
        this._renderMenuButton(ctx, btn, focused);
      }

      // 6. Subtle Footer Navigation Caption
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = `400 12px ${LS.CONFIG.FONTS.ui}`;
      ctx.fillStyle = 'rgba(195, 203, 224, 0.62)';
      ctx.fillText(
        'Mouse or ↑ ↓ + Enter to Navigate   ·   M: Audio   ·   F: Fullscreen   ·   v0.1.0',
        this.width * 0.5,
        668
      );
      ctx.restore();

      // 7. Animated Modal Panel (How to Play / Settings / Credits)
      const panelToShow = this.activePanel || this.closingPanel;
      if (panelToShow && this.panelProgress > 0.01) {
        this._renderModalPanel(game, ctx, panelToShow, this.panelProgress);
      }
    }

    _renderAnimatedTapestry(ctx, game) {
      const W = this.width;
      const H = this.height;
      const activeBand = LS.CONFIG.SPECTRAL_BANDS[game.session.activeBandIndex];

      ctx.save();

      // Slow rotating celestial loom mandala behind the crest
      const mx = W * 0.5;
      const my = 128;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(this.time * 0.07);
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 142, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([4, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, 174, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 134, Math.sin(a) * 134);
        ctx.lineTo(Math.cos(a) * 149, Math.sin(a) * 149);
        ctx.stroke();
      }
      ctx.restore();

      // Shimmering Vertical Tapestry Warp Threads on left & right flanks
      const warpCount = 26;
      for (let i = 0; i < warpCount; i += 1) {
        const isLeft = i < warpCount / 2;
        const localIdx = isLeft ? i : i - warpCount / 2;
        const baseX = isLeft ? 74 + localIdx * 24 : 914 + localIdx * 24;
        const sway = Math.sin(this.time * 0.9 + i * 0.55) * 4;
        const pulse = 0.08 + 0.07 * Math.sin(this.time * 1.4 + i * 0.8);

        ctx.strokeStyle =
          i % 4 === 0
            ? `rgba(246, 223, 157, ${(pulse * 1.4).toFixed(3)})`
            : `rgba(122, 162, 240, ${pulse.toFixed(3)})`;
        ctx.lineWidth = i % 4 === 0 ? 1.4 : 1.0;

        ctx.beginPath();
        ctx.moveTo(baseX, 32);
        ctx.bezierCurveTo(
          baseX + sway,
          H * 0.33,
          baseX - sway,
          H * 0.66,
          baseX,
          H - 32
        );
        ctx.stroke();
      }

      // Flowing Woven Silk Weft Ribbons across the tapestry backdrop
      ctx.globalCompositeOperation = 'screen';
      const ribbonSpecs = [
        { y: 196, amp: 22, freq: 0.0046, speed: 0.55, color: 'rgba(212, 175, 90, 0.14)', width: 2.2 },
        { y: 212, amp: 18, freq: 0.0052, speed: -0.45, color: 'rgba(89, 152, 255, 0.12)', width: 1.6 },
        { y: 492, amp: 24, freq: 0.0042, speed: 0.42, color: 'rgba(212, 175, 90, 0.11)', width: 1.8 },
        { y: 514, amp: 16, freq: 0.0058, speed: -0.38, color: activeBand.glow.replace('0.45', '0.11'), width: 1.4 }
      ];

      for (const r of ribbonSpecs) {
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.width;
        ctx.beginPath();
        for (let x = 32; x <= W - 32; x += 16) {
          const yOffset =
            Math.sin(x * r.freq + this.time * r.speed) * r.amp +
            Math.cos(x * r.freq * 1.9 - this.time * 0.4) * (r.amp * 0.32);
          if (x === 32) ctx.moveTo(x, r.y + yOffset);
          else ctx.lineTo(x, r.y + yOffset);
        }
        ctx.stroke();
      }

      ctx.restore();
    }

    _renderParticles(ctx, game) {
      const limit = game.session.reducedParticles ? 18 : this._particles.length;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < limit; i += 1) {
        const p = this._particles[i];
        const twinkle = 0.5 + 0.5 * Math.sin(this.time * 2.2 + p.phase);
        const alpha = p.alpha * twinkle;
        const glowRadius = p.radius * 4.5;

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowRadius);
        if (p.isGold) {
          grad.addColorStop(0, `rgba(255, 232, 168, ${(alpha * 1.25).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(212, 175, 90, 0)');
        } else {
          grad.addColorStop(0, `rgba(145, 206, 255, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(90, 150, 255, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderHeader(game, ctx) {
      const cx = this.width * 0.5;
      const P = LS.CONFIG.PALETTE;
      const bobY = Math.sin(this.time * 1.5) * 3.5;

      // Soft antique gold radial glow behind emblem
      ctx.save();
      const crestGlow = ctx.createRadialGradient(cx, 126 + bobY, 6, cx, 126 + bobY, 96);
      crestGlow.addColorStop(0, 'rgba(246, 223, 157, 0.25)');
      crestGlow.addColorStop(0.5, 'rgba(89, 145, 240, 0.10)');
      crestGlow.addColorStop(1, 'rgba(5, 9, 20, 0)');
      ctx.fillStyle = crestGlow;
      ctx.beginPath();
      ctx.arc(cx, 126 + bobY, 96, 0, Math.PI * 2);
      ctx.fill();

      const crest = game.assets.getImage('crest');
      if (crest) {
        ctx.drawImage(crest, cx - 48, 78 + bobY, 96, 96);
      } else {
        ctx.strokeStyle = P.antiqueGoldLight;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, 126 + bobY, 38, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Main Game Title with Metallic Antique Gold Gradient & Wide Tracking
      ctx.save();
      ctx.font = `700 50px ${LS.CONFIG.FONTS.display}`;
      const titleGrad = ctx.createLinearGradient(0, 186, 0, 244);
      titleGrad.addColorStop(0, '#fff7dc');
      titleGrad.addColorStop(0.48, '#f0ce78');
      titleGrad.addColorStop(1, '#b58432');

      ctx.shadowColor = 'rgba(229, 189, 103, 0.38)';
      ctx.shadowBlur = 22;
      ctx.fillStyle = titleGrad;
      this._drawTrackedText(ctx, 'LOOM SPECTROSCOPE', cx, 232, 5.5);
      ctx.shadowBlur = 0;

      // Ornamental Gold Divider Line with Central Diamond
      const divY = 258;
      const lineGradLeft = ctx.createLinearGradient(cx - 260, divY, cx - 18, divY);
      lineGradLeft.addColorStop(0, 'rgba(212, 175, 90, 0)');
      lineGradLeft.addColorStop(1, 'rgba(246, 223, 157, 0.85)');
      ctx.strokeStyle = lineGradLeft;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 260, divY);
      ctx.lineTo(cx - 16, divY);
      ctx.stroke();

      const lineGradRight = ctx.createLinearGradient(cx + 18, divY, cx + 260, divY);
      lineGradRight.addColorStop(0, 'rgba(246, 223, 157, 0.85)');
      lineGradRight.addColorStop(1, 'rgba(212, 175, 90, 0)');
      ctx.strokeStyle = lineGradRight;
      ctx.beginPath();
      ctx.moveTo(cx + 16, divY);
      ctx.lineTo(cx + 260, divY);
      ctx.stroke();

      ctx.fillStyle = P.antiqueGoldLight;
      ctx.beginPath();
      ctx.moveTo(cx, divY - 6);
      ctx.lineTo(cx + 7, divY);
      ctx.lineTo(cx, divY + 6);
      ctx.lineTo(cx - 7, divY);
      ctx.closePath();
      ctx.fill();

      // Elegant Subtitle
      ctx.textAlign = 'center';
      ctx.font = `italic 20px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = '#e5ebf8';
      ctx.shadowColor = 'rgba(5, 9, 20, 0.9)';
      ctx.shadowBlur = 10;
      ctx.fillText('Weave Starlight  ·  Attune the Prism  ·  Unravel Memory', cx, 294);
      ctx.restore();
    }

    _drawTrackedText(ctx, text, centerX, y, tracking) {
      const chars = Array.from(text);
      let totalWidth = 0;
      const widths = chars.map((ch) => {
        const w = ctx.measureText(ch).width;
        totalWidth += w;
        return w;
      });
      totalWidth += tracking * Math.max(0, chars.length - 1);

      let cursorX = centerX - totalWidth * 0.5;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      for (let i = 0; i < chars.length; i += 1) {
        ctx.fillText(chars[i], cursorX, y);
        cursorX += widths[i] + tracking;
      }
    }

    _renderMenuButton(ctx, btn, focused) {
      const P = LS.CONFIG.PALETTE;
      const t = btn.hoverT;
      const scale = 1 + t * 0.026 - btn.pressT * 0.016;
      const liftY = -t * 2;

      const cx = btn.x + btn.w * 0.5;
      const cy = btn.y + btn.h * 0.5 + liftY;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      const x = -btn.w * 0.5;
      const y = -btn.h * 0.5;
      const w = btn.w;
      const h = btn.h;

      // Ambient Antique Gold Outer Glow on Hover / Primary Pulse
      const restingGlow = btn.primary ? 0.16 + 0.07 * Math.sin(this.time * 2.4) : 0;
      const glowAlpha = Math.max(restingGlow, t * 0.42);
      if (glowAlpha > 0.01) {
        ctx.shadowColor = `rgba(246, 223, 157, ${glowAlpha.toFixed(3)})`;
        ctx.shadowBlur = 14 + t * 14;
      }

      // Chamfered / Pill Silhouette
      this._roundRectPath(ctx, x, y, w, h, 10);

      const fillGrad = ctx.createLinearGradient(0, y, 0, y + h);
      if (btn.primary) {
        fillGrad.addColorStop(0, t > 0.2 ? '#1e3263' : '#16264d');
        fillGrad.addColorStop(1, t > 0.2 ? '#111e3e' : '#0b142c');
      } else {
        fillGrad.addColorStop(0, t > 0.2 ? '#182952' : '#0f1b38');
        fillGrad.addColorStop(1, t > 0.2 ? '#0e1936' : '#081024');
      }
      ctx.fillStyle = fillGrad;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Travelling Golden Light Sheen inside Button on Hover
      if (t > 0.04 && btn.sheen > -0.3 && btn.sheen < 1.3) {
        ctx.save();
        this._roundRectPath(ctx, x, y, w, h, 10);
        ctx.clip();
        const sheenX = x + btn.sheen * w;
        const sheenGrad = ctx.createLinearGradient(sheenX - 55, y, sheenX + 55, y + h);
        sheenGrad.addColorStop(0, 'rgba(246, 223, 157, 0)');
        sheenGrad.addColorStop(0.5, `rgba(255, 244, 204, ${(0.2 * t).toFixed(3)})`);
        sheenGrad.addColorStop(1, 'rgba(246, 223, 157, 0)');
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }

      // Outer Antique Gold Border
      const borderGrad = ctx.createLinearGradient(x, y, x + w, y + h);
      borderGrad.addColorStop(0, t > 0.3 || btn.primary ? '#f6df9d' : 'rgba(212, 175, 90, 0.58)');
      borderGrad.addColorStop(0.5, t > 0.3 ? '#fff3cf' : 'rgba(212, 175, 90, 0.36)');
      borderGrad.addColorStop(1, t > 0.3 || btn.primary ? '#d4af5a' : 'rgba(212, 175, 90, 0.58)');
      ctx.lineWidth = btn.primary ? 1.8 + t * 0.6 : 1.2 + t * 0.7;
      ctx.strokeStyle = borderGrad;
      this._roundRectPath(ctx, x, y, w, h, 10);
      ctx.stroke();

      // Subtle inner hairline border
      ctx.strokeStyle = `rgba(246, 223, 157, ${(0.12 + t * 0.24).toFixed(3)})`;
      ctx.lineWidth = 1;
      this._roundRectPath(ctx, x + 4, y + 4, w - 8, h - 8, 7);
      ctx.stroke();

      // Side Antique Gold Diamond Flourishes when focused/hovered
      if (t > 0.05 || focused) {
        const diamondAlpha = Math.max(focused ? 0.55 : 0, t);
        ctx.fillStyle = `rgba(246, 223, 157, ${diamondAlpha.toFixed(3)})`;
        for (const dx of [x + 22, x + w - 22]) {
          ctx.beginPath();
          ctx.moveTo(dx, -4.5);
          ctx.lineTo(dx + 4.5, 0);
          ctx.lineTo(dx, 4.5);
          ctx.lineTo(dx - 4.5, 0);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Button Label
      ctx.font = `${btn.primary ? 700 : 600} 18px ${LS.CONFIG.FONTS.display}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = t > 0.35 ? '#fff9e6' : btn.primary ? P.antiqueGoldLight : P.ivory;
      ctx.fillText(btn.label, 0, 1);

      ctx.restore();
    }

    _renderModalPanel(game, ctx, panelId, progress) {
      const ease = 1 - Math.pow(1 - progress, 3);
      const pr = this._panelRect;
      const cx = pr.x + pr.w * 0.5;
      const cy = pr.y + pr.h * 0.5;

      // Backdrop veil
      ctx.save();
      ctx.fillStyle = `rgba(4, 7, 18, ${(0.78 * ease).toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.globalAlpha = ease;
      ctx.translate(cx, cy);
      ctx.scale(0.94 + 0.06 * ease, 0.94 + 0.06 * ease);
      ctx.translate(-cx, -cy);

      // Modal Dark Navy Card
      this._roundRectPath(ctx, pr.x, pr.y, pr.w, pr.h, 16);
      const panelGrad = ctx.createLinearGradient(pr.x, pr.y, pr.x, pr.y + pr.h);
      panelGrad.addColorStop(0, '#101c3d');
      panelGrad.addColorStop(1, '#081024');
      ctx.fillStyle = panelGrad;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 36;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Antique Gold Double Border
      ctx.strokeStyle = LS.CONFIG.PALETTE.antiqueGold;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(246, 223, 157, 0.22)';
      ctx.lineWidth = 1;
      this._roundRectPath(ctx, pr.x + 8, pr.y + 8, pr.w - 16, pr.h - 16, 12);
      ctx.stroke();

      if (panelId === 'howto') {
        this._renderHowToPlayContent(ctx, pr);
      } else if (panelId === 'settings') {
        this._renderSettingsContent(game, ctx, pr);
      } else if (panelId === 'credits') {
        this._renderCreditsContent(ctx, pr);
      }

      // Modal Back / Close Button
      this._renderMenuButton(ctx, this._panelBackBtn, false);
      ctx.restore();
    }

    _renderPanelTitle(ctx, pr, title, subtitle) {
      const cx = pr.x + pr.w * 0.5;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = LS.CONFIG.PALETTE.antiqueGoldLight;
      ctx.font = `700 28px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText(title, cx, pr.y + 52);

      ctx.fillStyle = LS.CONFIG.PALETTE.mutedText;
      ctx.font = `italic 14px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText(subtitle, cx, pr.y + 78);

      // Divider rule
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pr.x + 64, pr.y + 96);
      ctx.lineTo(pr.x + pr.w - 64, pr.y + 96);
      ctx.stroke();
      ctx.restore();
    }

    _renderHowToPlayContent(ctx, pr) {
      this._renderPanelTitle(
        ctx,
        pr,
        'HOW TO PLAY',
        'Master the art of spectral weaving inside the starlit loft'
      );

      const cards = [
        {
          roman: 'I',
          title: 'Explore the Loft',
          body: [
            'Click illuminated objects in the',
            'weaving loft—the Celestial Loom,',
            'Brass Spectroscope, and Cabinet.'
          ]
        },
        {
          roman: 'II',
          title: 'Attune the Prism',
          body: [
            'Open the Brass Spectroscope and',
            'rotate across 5 wavelengths',
            '(415–650 nm) to reveal runes.'
          ]
        },
        {
          roman: 'III',
          title: 'Harmonize Threads',
          body: [
            'Pluck the Loom or press 1–5 to',
            'shift active warp resonance and',
            'illuminate hidden tapestry light.'
          ]
        }
      ];

      const cardW = 212;
      const cardH = 216;
      const startX = pr.x + 48;
      const cardY = pr.y + 124;

      ctx.save();
      for (let i = 0; i < cards.length; i += 1) {
        const c = cards[i];
        const x = startX + i * (cardW + 24);

        this._roundRectPath(ctx, x, cardY, cardW, cardH, 10);
        ctx.fillStyle = 'rgba(18, 32, 66, 0.65)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 175, 90, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Roman badge
        ctx.fillStyle = 'rgba(212, 175, 90, 0.15)';
        ctx.beginPath();
        ctx.arc(x + cardW * 0.5, cardY + 34, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = LS.CONFIG.PALETTE.antiqueGold;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = LS.CONFIG.PALETTE.antiqueGoldLight;
        ctx.font = `700 15px ${LS.CONFIG.FONTS.display}`;
        ctx.fillText(c.roman, x + cardW * 0.5, cardY + 35);

        ctx.font = `600 16px ${LS.CONFIG.FONTS.display}`;
        ctx.fillStyle = LS.CONFIG.PALETTE.ivory;
        ctx.fillText(c.title, x + cardW * 0.5, cardY + 76);

        ctx.font = `400 13px ${LS.CONFIG.FONTS.ui}`;
        ctx.fillStyle = LS.CONFIG.PALETTE.mutedText;
        for (let lineIdx = 0; lineIdx < c.body.length; lineIdx += 1) {
          ctx.fillText(c.body[lineIdx], x + cardW * 0.5, cardY + 114 + lineIdx * 22);
        }
      }

      // Keyboard Controls Strip
      ctx.textAlign = 'center';
      ctx.font = `500 13px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = LS.CONFIG.PALETTE.antiqueGoldLight;
      ctx.fillText(
        '[Click] Interact   ·   [1–5] Wavelength   ·   [S] Spectroscope   ·   [Esc / P] Pause',
        pr.x + pr.w * 0.5,
        pr.y + 394
      );
      ctx.restore();

      this._panelBackBtn.label = 'Return to Menu';
    }

    _renderSettingsContent(game, ctx, pr) {
      this._renderPanelTitle(
        ctx,
        pr,
        'SETTINGS',
        'Adjust audio synthesis, atmospheric particles, and prism defaults'
      );

      const w = this._settingsWidgets;
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const activeBand = bands[game.session.activeBandIndex];

      const rows = [
        { label: 'Harmonic Audio', y: 222 },
        { label: 'Master Volume', y: 278 },
        { label: 'Tapestry Particles', y: 332 },
        { label: 'Telemetry Overlay', y: 388 },
        { label: 'Default Wavelength', y: 444 }
      ];

      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `600 16px ${LS.CONFIG.FONTS.display}`;
      for (const row of rows) {
        ctx.fillStyle = LS.CONFIG.PALETTE.ivory;
        ctx.fillText(row.label, w.labelX, row.y + 19);
      }
      ctx.restore();

      // 1. Audio Toggle
      this._renderSettingPill(
        ctx,
        w.audioToggle,
        game.audio.enabled ? 'Enabled  ·  On' : 'Muted  ·  Off',
        game.audio.enabled
      );

      // 2. Volume Steps
      for (const step of w.volumeSteps) {
        const active = game.audio.masterVolume >= step.value - 0.05;
        const h = step.hoverT;
        ctx.save();
        this._roundRectPath(ctx, step.x, step.y, step.w, step.h, 6);
        ctx.fillStyle = active
          ? 'rgba(212, 175, 90, 0.28)'
          : `rgba(16, 28, 60, ${(0.75 + h * 0.2).toFixed(2)})`;
        ctx.fill();
        ctx.strokeStyle = active || h > 0.2 ? LS.CONFIG.PALETTE.antiqueGoldLight : 'rgba(212, 175, 90, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.font = `600 12px ${LS.CONFIG.FONTS.mono}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = active ? LS.CONFIG.PALETTE.antiqueGoldLight : LS.CONFIG.PALETTE.mutedText;
        ctx.fillText(`${Math.round(step.value * 100)}%`, step.x + step.w * 0.5, step.y + step.h * 0.5);
        ctx.restore();
      }

      // 3. Particles Toggle
      this._renderSettingPill(
        ctx,
        w.particlesToggle,
        game.session.reducedParticles ? 'Reduced Motion' : 'Full Atmospheric',
        !game.session.reducedParticles
      );

      // 4. Telemetry Toggle
      this._renderSettingPill(
        ctx,
        w.telemetryToggle,
        game.showTelemetry ? 'Visible (FPS & State)' : 'Hidden',
        game.showTelemetry
      );

      // 5. Starting Wavelength Cycle
      this._renderSettingPill(
        ctx,
        w.bandCycle,
        `${activeBand.name} (${activeBand.wavelengthNm} nm)`,
        true,
        activeBand.color
      );

      this._panelBackBtn.label = 'Save & Return';
    }

    _renderSettingPill(ctx, rect, label, active, dotColor = null) {
      const h = rect.hoverT;
      ctx.save();
      this._roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fillStyle = active ? 'rgba(28, 48, 94, 0.88)' : 'rgba(13, 22, 48, 0.85)';
      ctx.fill();
      ctx.strokeStyle =
        h > 0.2
          ? LS.CONFIG.PALETTE.antiqueGoldLight
          : active
            ? 'rgba(212, 175, 90, 0.72)'
            : 'rgba(212, 175, 90, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (dotColor) {
        ctx.fillStyle = dotColor;
        ctx.beginPath();
        ctx.arc(rect.x + 22, rect.y + rect.h * 0.5, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.font = `500 14px ${LS.CONFIG.FONTS.ui}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = active ? LS.CONFIG.PALETTE.antiqueGoldLight : LS.CONFIG.PALETTE.ivory;
      ctx.fillText(label, rect.x + rect.w * 0.5 + (dotColor ? 8 : 0), rect.y + rect.h * 0.5);
      ctx.restore();
    }

    _renderCreditsContent(ctx, pr) {
      this._renderPanelTitle(
        ctx,
        pr,
        'CREDITS',
        'Crafted for the Loom Spectroscope Interactive Foundation'
      );

      const cx = pr.x + pr.w * 0.5;
      const entries = [
        { role: 'DESIGN & ARCHITECTURE', credit: 'Loom Spectroscope Studio' },
        { role: 'CANVAS TAPESTRY & LOFT ART', credit: 'Procedural HTML5 2D Graphics Engine' },
        { role: 'SPECTRAL CHIME SYNTHESIS', credit: 'Web Audio API Harmonic Synthesizer' },
        { role: 'EDITION & BUILD', credit: `Midnight Navy & Antique Gold  ·  v${LS.CONFIG.VERSION}` }
      ];

      ctx.save();
      ctx.textAlign = 'center';
      let y = pr.y + 148;
      for (const item of entries) {
        ctx.font = `600 12px ${LS.CONFIG.FONTS.mono}`;
        ctx.fillStyle = LS.CONFIG.PALETTE.antiqueGold;
        ctx.fillText(item.role, cx, y);

        ctx.font = `500 18px ${LS.CONFIG.FONTS.display}`;
        ctx.fillStyle = LS.CONFIG.PALETTE.ivory;
        ctx.fillText(item.credit, cx, y + 26);

        y += 74;
      }
      ctx.restore();

      this._panelBackBtn.label = 'Return to Menu';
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

  LS.MainMenuView = MainMenuView;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
