((LS) => {
  'use strict';

  /**
   * Elegant Level Selection screen featuring 5 unique chapter cards,
   * locked/unlocked progression, difficulty pips, per-card & global progress
   * indicators, and smooth selection/hover/shake animations.
   */
  class LevelSelectView {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;
      this.selectedIndex = 0;
      this.hoveredIndex = -1;
      this.statusMessage = '';
      this.statusTimer = 0;

      this._backdropCanvas = document.createElement('canvas');
      this._backdropCanvas.width = width;
      this._backdropCanvas.height = height;
      this._bakeBackdrop();

      this._particles = this._createParticles(36);
      this._cards = this._createCardRects();

      this._backBtn = {
        id: 'back',
        label: '← Main Menu',
        x: 66,
        y: 626,
        w: 210,
        h: 46,
        hoverT: 0,
        sheen: -0.4
      };
      this._playBtn = {
        id: 'enter',
        label: 'Enter Level 1',
        x: 490,
        y: 622,
        w: 300,
        h: 52,
        hoverT: 0,
        sheen: -0.4,
        primary: true
      };
      this._resetBtn = {
        id: 'reset',
        label: 'Reset Progress',
        x: 1004,
        y: 626,
        w: 210,
        h: 46,
        hoverT: 0,
        sheen: -0.4
      };
      this._endingBtn = {
        id: 'ending',
        label: '★ Grand Ending',
        x: 812,
        y: 626,
        w: 176,
        h: 46,
        hoverT: 0,
        sheen: -0.4
      };
      this._badgesBtn = {
        id: 'badges',
        label: '★ Badges (0/6)',
        x: 1018,
        y: 34,
        w: 204,
        h: 38,
        hoverT: 0,
        sheen: -0.4
      };
      this._badgesCloseBtn = {
        id: 'badgesClose',
        label: 'Close Badges [Esc]',
        x: 520,
        y: 572,
        w: 240,
        h: 44,
        hoverT: 0,
        sheen: -0.4
      };
      this.showBadgesModal = false;
      this._mapBar = { x: 350, y: 90, w: 580 };
    }

    _createCardRects() {
      const levels = LS.CONFIG.LEVELS;
      const cardW = 212;
      const cardH = 370;
      const gap = 22;
      const totalW = levels.length * cardW + (levels.length - 1) * gap;
      const startX = (this.width - totalW) * 0.5;
      const y = 160;

      return levels.map((lvl, idx) => ({
        level: lvl,
        index: idx,
        x: startX + idx * (cardW + gap),
        y,
        w: cardW,
        h: cardH,
        hoverT: 0,
        selectT: idx === 0 ? 1 : 0,
        shakeT: 0,
        sheen: -0.4
      }));
    }

    _createParticles(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        const rx = Math.abs(Math.sin(i * 23.17) * 43758.54) % 1;
        const ry = Math.abs(Math.cos(i * 37.91) * 19283.17) % 1;
        list.push({
          x: 50 + rx * (this.width - 100),
          y: 40 + ry * (this.height - 80),
          vy: -(7 + (i % 5) * 2.5),
          vx: (i % 2 === 0 ? 1 : -1) * (2.5 + (i % 3) * 1.4),
          radius: 1.0 + (i % 3) * 0.65,
          alpha: 0.18 + (i % 4) * 0.1,
          phase: i * 0.9,
          isGold: i % 3 !== 0
        });
      }
      return list;
    }

    _bakeBackdrop() {
      const ctx = this._backdropCanvas.getContext('2d');
      const W = this.width;
      const H = this.height;
      const P = LS.CONFIG.PALETTE;

      const bg = ctx.createRadialGradient(W * 0.5, H * 0.25, 50, W * 0.5, H * 0.55, 820);
      bg.addColorStop(0, '#122146');
      bg.addColorStop(0.52, P.navyDeep);
      bg.addColorStop(1, P.navyAbyss);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle woven lattice
      ctx.save();
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.035)';
      ctx.lineWidth = 1;
      for (let x = -H; x < W + H; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + H, H);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x, H);
        ctx.lineTo(x + H, 0);
        ctx.stroke();
      }

      // Outer Antique Gold Frame
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(22, 22, W - 44, H - 44);
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.15)';
      ctx.lineWidth = 1;
      ctx.strokeRect(30, 30, W - 60, H - 60);
      ctx.restore();
    }

    enter(game) {
      this.hoveredIndex = -1;
      this.statusMessage = '';
      this.statusTimer = 0;
      this.showBadgesModal = false;

      // Ensure selectedIndex points to a valid unlocked level (prefer currentLevelNumber)
      const currentIdx = Math.max(0, Math.min(this._cards.length - 1, (game.session.currentLevelNumber || 1) - 1));
      this.selectedIndex = game.isLevelUnlocked(currentIdx + 1) ? currentIdx : 0;

      for (let i = 0; i < this._cards.length; i += 1) {
        this._cards[i].selectT = i === this.selectedIndex ? 1 : 0;
        this._cards[i].hoverT = 0;
        this._cards[i].shakeT = 0;
      }
    }

    update(game, dt) {
      this.time += dt;
      this._updateParticles(game, dt);

      if (this.statusTimer > 0) {
        this.statusTimer = Math.max(0, this.statusTimer - dt);
      }

      const input = game.input;

      // Badges Showcase Modal intercepts input while open
      if (this.showBadgesModal) {
        const hoverClose = input.isPointerInRect(
          this._badgesCloseBtn.x,
          this._badgesCloseBtn.y,
          this._badgesCloseBtn.w,
          this._badgesCloseBtn.h
        );
        this._animateBtn(this._badgesCloseBtn, hoverClose, dt);
        game.setCursor(hoverClose ? 'pointer' : 'default');
        if (input.wasKeyPressed('Escape') || input.wasKeyPressed('Enter')) {
          game.audio.playShuttleClick();
          this.showBadgesModal = false;
          return;
        }
        if (input.pointer.justPressed) {
          const outside = !input.isPointerInRect(240, 96, 800, 536);
          if (hoverClose || outside) {
            game.audio.playShuttleClick();
            this.showBadgesModal = false;
          }
        }
        return;
      }

      // Escape returns to Main Menu
      if (input.wasKeyPressed('Escape') || input.wasKeyPressed('Backspace')) {
        game.audio.playShuttleClick();
        game.states.change('title');
        return;
      }

      // Keyboard Left / Right card selection
      if (input.wasKeyPressed('ArrowRight') || input.wasKeyPressed('KeyD')) {
        this._moveSelection(game, 1);
      } else if (input.wasKeyPressed('ArrowLeft') || input.wasKeyPressed('KeyA')) {
        this._moveSelection(game, -1);
      }

      // Number keys 1-5 select card directly
      for (let i = 0; i < this._cards.length; i += 1) {
        if (input.wasKeyPressed(`Digit${i + 1}`)) {
          this._selectCard(game, i);
        }
      }

      // Hit-test the 5 Progress Map nodes & 5 cards
      let hoveredMapNode = -1;
      for (let i = 0; i < 5; i += 1) {
        const nx = this._mapBar.x + (i / 4) * this._mapBar.w;
        if (input.isPointerInRect(nx - 26, this._mapBar.y - 22, 52, 46)) {
          hoveredMapNode = i;
          break;
        }
      }

      let nextHovered = -1;
      for (let i = 0; i < this._cards.length; i += 1) {
        const card = this._cards[i];
        const over = input.isPointerInRect(card.x, card.y - 12, card.w, card.h + 16);
        if (over) {
          nextHovered = i;
        }
      }
      if (nextHovered !== -1 && nextHovered !== this.hoveredIndex) {
        this._cards[nextHovered].sheen = -0.35;
        game.audio.playMenuHover();
      }
      this.hoveredIndex = nextHovered;

      // Animate per-card transitions
      for (let i = 0; i < this._cards.length; i += 1) {
        const card = this._cards[i];
        const isHovered = this.hoveredIndex === i || hoveredMapNode === i;
        const isSelected = this.selectedIndex === i;

        card.hoverT += ((isHovered ? 1 : 0) - card.hoverT) * Math.min(1, dt * 10);
        card.selectT += ((isSelected ? 1 : 0) - card.selectT) * Math.min(1, dt * 10);
        if (card.shakeT > 0) {
          card.shakeT = Math.max(0, card.shakeT - dt * 2.4);
        }
        if ((isHovered || isSelected) && card.sheen < 1.35) {
          card.sheen += dt * 1.35;
        } else if (!isHovered && !isSelected) {
          card.sheen = -0.35;
        }
      }

      // Hit-test footer buttons
      const hasProgress = game.session.unlockedLevelMax > 1 || game.session.completedLevels.size > 0;
      const showEnding = game.isLevelCompleted(LS.CONFIG.LEVELS.length);
      const hoverBack = input.isPointerInRect(this._backBtn.x, this._backBtn.y, this._backBtn.w, this._backBtn.h);
      const hoverPlay = input.isPointerInRect(this._playBtn.x, this._playBtn.y, this._playBtn.w, this._playBtn.h);
      const hoverReset =
        hasProgress &&
        input.isPointerInRect(this._resetBtn.x, this._resetBtn.y, this._resetBtn.w, this._resetBtn.h);
      const hoverEnding =
        showEnding &&
        input.isPointerInRect(this._endingBtn.x, this._endingBtn.y, this._endingBtn.w, this._endingBtn.h);
      const hoverBadges = input.isPointerInRect(
        this._badgesBtn.x,
        this._badgesBtn.y,
        this._badgesBtn.w,
        this._badgesBtn.h
      );

      this._animateBtn(this._backBtn, hoverBack, dt);
      this._animateBtn(this._playBtn, hoverPlay, dt);
      this._animateBtn(this._resetBtn, hoverReset, dt);
      this._animateBtn(this._endingBtn, hoverEnding, dt);
      this._animateBtn(this._badgesBtn, hoverBadges, dt);

      game.setCursor(
        this.hoveredIndex !== -1 || hoveredMapNode !== -1 || hoverBack || hoverPlay || hoverReset || hoverEnding || hoverBadges
          ? 'pointer'
          : 'default'
      );

      // Keyboard Enter / Space launches selected level
      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space')) {
        this._launchOrShake(game, this.selectedIndex);
        return;
      }

      // Pointer clicks
      if (input.pointer.justPressed) {
        if (hoverBadges) {
          game.audio.playShuttleClick();
          this.showBadgesModal = true;
          return;
        }
        if (hoverBack) {
          game.audio.playShuttleClick();
          game.states.change('title');
          return;
        }
        if (hoverPlay) {
          this._launchOrShake(game, this.selectedIndex);
          return;
        }
        if (hoverEnding) {
          game.audio.playSpectralChime(4, 0.12);
          game.states.change('ending');
          return;
        }
        if (hoverReset) {
          game.resetProgress();
          this.selectedIndex = 0;
          game.audio.playShuttleClick();
          this._showStatus('Progress cleared. Level 1: The First Spectrum is unlocked.');
          return;
        }
        if (hoveredMapNode !== -1) {
          if (this.selectedIndex === hoveredMapNode) {
            this._launchOrShake(game, hoveredMapNode);
          } else {
            this._selectCard(game, hoveredMapNode);
            const mapLvl = this._cards[hoveredMapNode].level;
            if (!game.isLevelUnlocked(mapLvl.number)) {
              this._cards[hoveredMapNode].shakeT = 1;
              this._showStatus(`Level ${mapLvl.number} is locked — complete Level ${mapLvl.number - 1} to unlock.`);
            }
          }
          return;
        }
        if (this.hoveredIndex !== -1) {
          const clickedCard = this._cards[this.hoveredIndex];
          if (this.selectedIndex === this.hoveredIndex) {
            this._launchOrShake(game, this.hoveredIndex);
          } else {
            this._selectCard(game, this.hoveredIndex);
            if (!game.isLevelUnlocked(clickedCard.level.number)) {
              clickedCard.shakeT = 1;
              this._showStatus(
                `Level ${clickedCard.level.number} is locked — weave Level ${clickedCard.level.number - 1} first.`
              );
            }
          }
        }
      }
    }

    _animateBtn(btn, hovered, dt) {
      btn.hoverT += ((hovered ? 1 : 0) - btn.hoverT) * Math.min(1, dt * 10);
      if (hovered && btn.sheen < 1.35) {
        btn.sheen += dt * 1.45;
      } else if (!hovered) {
        btn.sheen = -0.35;
      }
    }

    _moveSelection(game, delta) {
      const len = this._cards.length;
      const next = (this.selectedIndex + delta + len) % len;
      this._selectCard(game, next);
    }

    _selectCard(game, index) {
      if (this.selectedIndex !== index) {
        this.selectedIndex = index;
        this._cards[index].sheen = -0.35;
        game.audio.playMenuHover();
      }
    }

    _launchOrShake(game, index) {
      const card = this._cards[index];
      const lvl = card.level;
      if (game.isLevelUnlocked(lvl.number)) {
        game.startLevel(lvl.number);
      } else {
        card.shakeT = 1;
        game.audio.playShuttleClick();
        this._showStatus(`Level ${lvl.number} is locked — complete Level ${lvl.number - 1} to unlock.`);
      }
    }

    _showStatus(msg) {
      this.statusMessage = msg;
      this.statusTimer = 3.5;
    }

    _updateParticles(game, dt) {
      const limit = game.session.reducedParticles ? 14 : this._particles.length;
      for (let i = 0; i < limit; i += 1) {
        const p = this._particles[i];
        p.x += p.vx * dt + Math.sin(this.time * 0.8 + p.phase) * 4 * dt;
        p.y += p.vy * dt;
        if (p.y < 32) p.y = this.height - 34;
        if (p.x < 36) p.x = this.width - 36;
        if (p.x > this.width - 36) p.x = 36;
      }
    }

    render(game, ctx) {
      ctx.drawImage(this._backdropCanvas, 0, 0);
      this._renderParticles(ctx, game);
      this._renderHeaderAndGlobalProgress(game, ctx);

      // Render unselected cards first, then selected card on top for crisp elevation overlap
      for (let i = 0; i < this._cards.length; i += 1) {
        if (i !== this.selectedIndex) {
          this._renderLevelCard(game, ctx, this._cards[i]);
        }
      }
      this._renderLevelCard(game, ctx, this._cards[this.selectedIndex]);

      this._renderSelectedSynopsisBar(game, ctx);
      this._renderActionBar(game, ctx);

      if (this.showBadgesModal) {
        this._renderBadgesModal(game, ctx);
      }
    }

    _renderParticles(ctx, game) {
      const limit = game.session.reducedParticles ? 14 : this._particles.length;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < limit; i += 1) {
        const p = this._particles[i];
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.1 + p.phase);
        const r = p.radius * 4.2;
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        if (p.isGold) {
          grad.addColorStop(0, `rgba(255, 232, 168, ${(p.alpha * pulse * 1.2).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(212, 175, 90, 0)');
        } else {
          grad.addColorStop(0, `rgba(140, 200, 255, ${(p.alpha * pulse).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(90, 150, 255, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderHeaderAndGlobalProgress(game, ctx) {
      const cx = this.width * 0.5;
      const P = LS.CONFIG.PALETTE;
      const completedCount = game.session.completedLevels.size;
      const unlockedCount = game.session.unlockedLevelMax;
      const totalStars = game.getTotalStars();
      const totalHighScore = game.getSavedTotalScore();

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.font = `700 30px ${LS.CONFIG.FONTS.display}`;
      ctx.shadowColor = 'rgba(229, 189, 103, 0.32)';
      ctx.shadowBlur = 16;
      ctx.fillText('CHAPTER SELECTION · PROGRESS MAP', cx, 48);
      ctx.shadowBlur = 0;

      // Interactive 5-Chapter Loom Progress Map
      const barW = this._mapBar.w;
      const barX = this._mapBar.x;
      const barY = this._mapBar.y;

      // Background constellation track
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.24)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(barX, barY);
      ctx.lineTo(barX + barW, barY);
      ctx.stroke();

      // Lit spectral bridge along unlocked/completed segments
      const progressSteps = Math.max(0, unlockedCount - 1);
      if (progressSteps > 0 || completedCount > 0) {
        const fillRatio = Math.max(0, Math.min(1, Math.max(progressSteps, completedCount) / 4));
        const progGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        progGrad.addColorStop(0, '#ff5d7a');
        progGrad.addColorStop(0.28, '#ffbe55');
        progGrad.addColorStop(0.54, '#5ce6a0');
        progGrad.addColorStop(0.78, '#59c3ff');
        progGrad.addColorStop(1, '#b785ff');
        ctx.strokeStyle = progGrad;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(barX, barY);
        ctx.lineTo(barX + barW * fillRatio, barY);
        ctx.stroke();
      }

      // 5 Interactive Chapter Map Nodes + Earned Mini-Stars
      for (let i = 0; i < 5; i += 1) {
        const lvl = LS.CONFIG.LEVELS[i];
        const lvlNum = lvl.number;
        const band = LS.CONFIG.SPECTRAL_BANDS[lvl.targetBandIndex];
        const nx = barX + (i / 4) * barW;
        const unlocked = game.isLevelUnlocked(lvlNum);
        const completed = game.isLevelCompleted(lvlNum);
        const selected = this.selectedIndex === i;
        const stars = game.getLevelStars(lvlNum);

        if (selected) {
          ctx.fillStyle = band.glow.replace('0.45', '0.32');
          ctx.beginPath();
          ctx.arc(nx, barY, 17, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(nx, barY, selected ? 11.5 : 9.5, 0, Math.PI * 2);
        ctx.fillStyle = completed ? P.antiqueGoldLight : unlocked ? '#1b3166' : '#091022';
        ctx.fill();

        ctx.lineWidth = selected ? 2.2 : 1.4;
        ctx.strokeStyle = completed
          ? '#ffffff'
          : unlocked
            ? band.color
            : 'rgba(174, 183, 207, 0.32)';
        ctx.stroke();

        ctx.font = `700 9.5px ${LS.CONFIG.FONTS.mono}`;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = completed ? '#071024' : unlocked ? P.ivory : 'rgba(174, 183, 207, 0.5)';
        ctx.fillText(`0${lvlNum}`, nx, barY + 0.5);

        // Mini star trio below each map node
        for (let s = 0; s < 3; s += 1) {
          this._drawMiniStar(ctx, nx + (s - 1) * 9.5, barY + 20, 3.8, s < stars, P);
        }
      }

      ctx.font = `500 12.5px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.mutedText;
      ctx.fillText(
        `${unlockedCount}/5 UNLOCKED  ·  ${completedCount}/5 WOVEN  ·  ${totalStars}/15 ★  ·  BEST SCORE: ${totalHighScore}`,
        cx,
        136
      );
      ctx.restore();
    }

    _renderLevelCard(game, ctx, card) {
      const P = LS.CONFIG.PALETTE;
      const lvl = card.level;
      const band = LS.CONFIG.SPECTRAL_BANDS[lvl.targetBandIndex];
      const unlocked = game.isLevelUnlocked(lvl.number);
      const completed = game.isLevelCompleted(lvl.number);
      const isSelected = this.selectedIndex === card.index;

      const lift = -(card.selectT * 11 + card.hoverT * 5);
      const scale = 1 + card.selectT * 0.038 + card.hoverT * 0.015;
      const shakeX = card.shakeT > 0 ? Math.sin(card.shakeT * Math.PI * 6) * 7 * card.shakeT : 0;

      const cx = card.x + card.w * 0.5 + shakeX;
      const cy = card.y + card.h * 0.5 + lift;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      const x = -card.w * 0.5;
      const y = -card.h * 0.5;
      const w = card.w;
      const h = card.h;

      // Outer Glow for Selected / Unlocked Hover
      if (unlocked && (card.selectT > 0.05 || card.hoverT > 0.05)) {
        const glowStrength = Math.max(card.selectT * 0.42, card.hoverT * 0.25);
        ctx.shadowColor = isSelected ? band.glow : `rgba(246, 223, 157, ${glowStrength.toFixed(3)})`;
        ctx.shadowBlur = 16 + card.selectT * 16;
      }

      // Card Surface Fill
      this._roundRectPath(ctx, x, y, w, h, 14);
      const cardGrad = ctx.createLinearGradient(0, y, 0, y + h);
      if (!unlocked) {
        cardGrad.addColorStop(0, '#0a1226');
        cardGrad.addColorStop(1, '#060b18');
      } else if (isSelected) {
        cardGrad.addColorStop(0, '#192d5e');
        cardGrad.addColorStop(1, '#0c1633');
      } else {
        cardGrad.addColorStop(0, '#122147');
        cardGrad.addColorStop(1, '#091128');
      }
      ctx.fillStyle = cardGrad;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Diagonal Sheen Sweep on Hover / Selection
      const activeT = Math.max(card.hoverT, card.selectT * 0.7);
      if (unlocked && activeT > 0.05 && card.sheen > -0.3 && card.sheen < 1.3) {
        ctx.save();
        this._roundRectPath(ctx, x, y, w, h, 14);
        ctx.clip();
        const sx = x + card.sheen * w;
        const sheenGrad = ctx.createLinearGradient(sx - 45, y, sx + 45, y + h);
        sheenGrad.addColorStop(0, 'rgba(255, 244, 204, 0)');
        sheenGrad.addColorStop(0.5, `rgba(255, 244, 204, ${(0.16 * activeT).toFixed(3)})`);
        sheenGrad.addColorStop(1, 'rgba(255, 244, 204, 0)');
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }

      // Card Border
      ctx.lineWidth = isSelected ? 2.2 : 1.4;
      if (!unlocked) {
        ctx.strokeStyle = isSelected ? 'rgba(174, 183, 207, 0.55)' : 'rgba(120, 134, 168, 0.25)';
      } else if (completed) {
        ctx.strokeStyle = P.antiqueGoldLight;
      } else {
        ctx.strokeStyle = isSelected ? P.antiqueGoldLight : 'rgba(212, 175, 90, 0.48)';
      }
      this._roundRectPath(ctx, x, y, w, h, 14);
      ctx.stroke();

      // Inner Hairline Trim
      ctx.strokeStyle = unlocked
        ? `rgba(246, 223, 157, ${(0.12 + card.selectT * 0.25).toFixed(3)})`
        : 'rgba(120, 134, 168, 0.1)';
      ctx.lineWidth = 1;
      this._roundRectPath(ctx, x + 7, y + 7, w - 14, h - 14, 10);
      ctx.stroke();

      // 1. Level Number Header
      ctx.textAlign = 'center';
      ctx.font = `600 12px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = unlocked ? P.antiqueGoldLight : 'rgba(174, 183, 207, 0.48)';
      ctx.fillText(`LEVEL 0${lvl.number}`, 0, y + 28);

      // Divider micro-line
      ctx.strokeStyle = unlocked ? 'rgba(212, 175, 90, 0.32)' : 'rgba(120, 134, 168, 0.18)';
      ctx.beginPath();
      ctx.moveTo(-42, y + 40);
      ctx.lineTo(42, y + 40);
      ctx.stroke();

      // 2. Unique Level Icon (dimmed + padlock if locked)
      const iconCy = y + 102;
      this._renderLevelIcon(ctx, lvl.icon, 0, iconCy, band, unlocked, isSelected);
      if (!unlocked) {
        this._renderPadlockBadge(ctx, 0, iconCy);
      }

      // 3. Level Name (clean wrapped lines)
      ctx.font = `700 17px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = unlocked ? P.ivory : 'rgba(174, 183, 207, 0.55)';
      this._drawWrappedCenteredText(ctx, lvl.title, 0, y + 174, w - 30, 22);

      // 4. Difficulty Label & Pips
      ctx.font = `500 12px ${LS.CONFIG.FONTS.ui}`;
      ctx.fillStyle = unlocked ? P.antiqueGold : 'rgba(150, 162, 192, 0.45)';
      ctx.fillText(`Difficulty: ${lvl.difficulty}`, 0, y + 225);

      const pipGap = 16;
      const pipStartX = -((5 - 1) * pipGap) * 0.5;
      for (let p = 0; p < 5; p += 1) {
        const px = pipStartX + p * pipGap;
        const py = y + 244;
        const filled = p < lvl.difficultyLevel;
        ctx.beginPath();
        ctx.moveTo(px, py - 5);
        ctx.lineTo(px + 5, py);
        ctx.lineTo(px, py + 5);
        ctx.lineTo(px - 5, py);
        ctx.closePath();

        if (filled) {
          ctx.fillStyle = unlocked ? band.color : 'rgba(140, 152, 184, 0.35)';
          ctx.fill();
        } else {
          ctx.strokeStyle = unlocked ? 'rgba(212, 175, 90, 0.35)' : 'rgba(120, 134, 168, 0.2)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // 4b. Earned Performance Stars + Highest Score
      const stars = game.getLevelStars(lvl.number);
      const bestScore = game.getLevelHighScore(lvl.number);
      for (let s = 0; s < 3; s += 1) {
        this._drawMiniStar(ctx, (s - 1) * 20, y + 271, 7.2, s < stars && unlocked, P);
      }
      ctx.font = `600 11px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = completed
        ? '#72e6ff'
        : unlocked
          ? P.mutedText
          : 'rgba(150, 162, 192, 0.38)';
      ctx.fillText(
        bestScore > 0 ? `BEST SCORE: ${bestScore}` : unlocked ? 'HIGH: UNRECORDED' : 'CLEAR PREV. CHAPTER',
        0,
        y + 294
      );

      // 5. Card Progress Bar & Lock/Unlock/Replay Status Pill
      const progW = 148;
      const progY = y + 311;
      this._roundRectPath(ctx, -progW * 0.5, progY, progW, 6, 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();

      if (completed) {
        this._roundRectPath(ctx, -progW * 0.5, progY, progW, 6, 3);
        ctx.fillStyle = P.antiqueGoldLight;
        ctx.fill();
      } else if (unlocked) {
        this._roundRectPath(ctx, -progW * 0.5, progY, 22, 6, 3);
        ctx.fillStyle = band.color;
        ctx.fill();
      }

      // Status Badge
      const pillW = 136;
      const pillH = 26;
      const pillY = y + 329;
      this._roundRectPath(ctx, -pillW * 0.5, pillY, pillW, pillH, 13);
      if (!unlocked) {
        ctx.fillStyle = 'rgba(12, 18, 36, 0.9)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(140, 152, 184, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = 'rgba(174, 183, 207, 0.58)';
        ctx.font = `600 11px ${LS.CONFIG.FONTS.mono}`;
        ctx.textBaseline = 'middle';
        ctx.fillText('LOCKED', 0, pillY + pillH * 0.5 + 0.5);
      } else if (completed) {
        ctx.fillStyle = 'rgba(212, 175, 90, 0.22)';
        ctx.fill();
        ctx.strokeStyle = P.antiqueGoldLight;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = P.antiqueGoldLight;
        ctx.font = `600 11px ${LS.CONFIG.FONTS.mono}`;
        ctx.textBaseline = 'middle';
        ctx.fillText(`✓ REPLAY · ${stars}/3★`, 0, pillY + pillH * 0.5 + 0.5);
      } else {
        ctx.fillStyle = isSelected ? 'rgba(28, 52, 102, 0.95)' : 'rgba(18, 32, 68, 0.88)';
        ctx.fill();
        ctx.strokeStyle = isSelected ? band.color : 'rgba(212, 175, 90, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = P.ivory;
        ctx.font = `600 11px ${LS.CONFIG.FONTS.mono}`;
        ctx.textBaseline = 'middle';
        ctx.fillText(isSelected ? 'READY · PLAY' : 'UNLOCKED', 0, pillY + pillH * 0.5 + 0.5);
      }

      ctx.restore();
    }

    _renderLevelIcon(ctx, iconType, cx, cy, band, unlocked, isSelected) {
      const P = LS.CONFIG.PALETTE;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = unlocked ? 1 : 0.24;

      // Halo & subtle rotating astrolabe ring
      if (unlocked) {
        const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 50);
        halo.addColorStop(0, band.glow.replace('0.45', isSelected ? '0.35' : '0.18'));
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, 50, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.rotate(this.time * (isSelected ? 0.45 : 0.14));
      ctx.strokeStyle = unlocked ? 'rgba(212, 175, 90, 0.42)' : 'rgba(150, 162, 192, 0.3)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      if (iconType === 'prism') {
        // Level 1: The First Spectrum — Prism splitting beam into spectral rays
        ctx.strokeStyle = P.antiqueGoldLight;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-34, 6);
        ctx.lineTo(-10, -2);
        ctx.stroke();

        const rays = ['#ff5d7a', '#ffbe55', '#5ce6a0', '#59c3ff', '#b785ff'];
        for (let i = 0; i < rays.length; i += 1) {
          ctx.strokeStyle = rays[i];
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(8, -2);
          ctx.lineTo(34, -14 + i * 7);
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(200, 240, 255, 0.25)';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(22, 18);
        ctx.lineTo(-22, 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (iconType === 'crystal') {
        // Level 2: Crystal Rebounds — Twin faceted mirrors + bouncing light ray
        ctx.strokeStyle = band.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-30, -18);
        ctx.lineTo(-10, 14);
        ctx.lineTo(14, -14);
        ctx.lineTo(30, 16);
        ctx.stroke();

        for (const [dx, dy] of [[-12, 14], [14, -14]]) {
          ctx.fillStyle = 'rgba(246, 223, 157, 0.25)';
          ctx.strokeStyle = P.antiqueGoldLight;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(dx, dy - 12);
          ctx.lineTo(dx + 9, dy);
          ctx.lineTo(dx, dy + 12);
          ctx.lineTo(dx - 9, dy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (iconType === 'warp') {
        // Level 3: Tangled Warp — Interlaced harmonic threads & central shuttle
        for (let i = -1; i <= 1; i += 1) {
          ctx.strokeStyle = i === 0 ? band.color : P.antiqueGoldLight;
          ctx.lineWidth = i === 0 ? 2.2 : 1.5;
          ctx.beginPath();
          ctx.moveTo(-28, i * 11);
          ctx.bezierCurveTo(-10, -24 + i * 8, 10, 24 + i * 8, 28, i * 11);
          ctx.stroke();
        }
        ctx.fillStyle = P.antiqueGoldLight;
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 5.5, -0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (iconType === 'elements') {
        // Level 4: Elemental Resonance — Four-point compass & elemental orbs
        ctx.strokeStyle = P.antiqueGoldLight;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.stroke();

        const elemColors = ['#ff5d7a', '#59c3ff', '#5ce6a0', '#ffbe55'];
        for (let i = 0; i < 4; i += 1) {
          const a = (i * Math.PI) / 2 - Math.PI / 2;
          const ox = Math.cos(a) * 22;
          const oy = Math.sin(a) * 22;
          ctx.fillStyle = elemColors[i];
          ctx.beginPath();
          ctx.arc(ox, oy, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fill();
      } else if (iconType === 'spectroscope') {
        // Level 5: The Grand Spectroscope — Ornate astrolabe rings & crown prism
        ctx.strokeStyle = P.antiqueGoldLight;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 27, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = band.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(183, 133, 255, 0.36)';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(14, 11);
        ctx.lineTo(-14, 11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }

    _renderPadlockBadge(ctx, cx, cy) {
      const P = LS.CONFIG.PALETTE;
      ctx.save();
      ctx.translate(cx, cy);

      // Dark shield backing
      ctx.fillStyle = 'rgba(6, 10, 23, 0.86)';
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Shackle
      ctx.strokeStyle = P.antiqueGold;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -4, 6.5, Math.PI, 0, false);
      ctx.stroke();

      // Lock body
      this._roundRectPath(ctx, -9, -2, 18, 13, 3);
      ctx.fillStyle = P.antiqueGold;
      ctx.fill();

      // Keyhole
      ctx.fillStyle = '#091022';
      ctx.beginPath();
      ctx.arc(0, 4.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderSelectedSynopsisBar(game, ctx) {
      const card = this._cards[this.selectedIndex];
      const lvl = card.level;
      const unlocked = game.isLevelUnlocked(lvl.number);
      const band = LS.CONFIG.SPECTRAL_BANDS[lvl.targetBandIndex];
      const P = LS.CONFIG.PALETTE;

      const bx = 140;
      const by = 548;
      const bw = 1000;
      const bh = 54;

      ctx.save();
      this._roundRectPath(ctx, bx, by, bw, bh, 10);
      ctx.fillStyle = 'rgba(10, 18, 40, 0.86)';
      ctx.fill();
      ctx.strokeStyle = unlocked ? 'rgba(212, 175, 90, 0.42)' : 'rgba(120, 134, 168, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (this.statusTimer > 0 && this.statusMessage) {
        ctx.font = `500 14px ${LS.CONFIG.FONTS.ui}`;
        ctx.fillStyle = P.antiqueGoldLight;
        ctx.fillText(this.statusMessage, this.width * 0.5, by + bh * 0.5);
      } else {
        ctx.font = `italic 15px ${LS.CONFIG.FONTS.display}`;
        ctx.fillStyle = unlocked ? P.ivory : P.mutedText;
        const prefix = unlocked
          ? `Level ${lvl.number}: ${lvl.title} (${band.name} · ${band.wavelengthNm} nm) — `
          : `Level ${lvl.number}: ${lvl.title} (Locked) — `;
        ctx.fillText(`${prefix}${lvl.description}`, this.width * 0.5, by + bh * 0.5);
      }
      ctx.restore();
    }

    _renderActionBar(game, ctx) {
      const selectedLvl = this._cards[this.selectedIndex].level;
      const unlocked = game.isLevelUnlocked(selectedLvl.number);
      const completed = game.isLevelCompleted(selectedLvl.number);
      const hasProgress = game.session.unlockedLevelMax > 1 || game.session.completedLevels.size > 0;
      const showEnding = game.isLevelCompleted(LS.CONFIG.LEVELS.length);

      this._playBtn.label = !unlocked
        ? `Level ${selectedLvl.number} Locked`
        : completed
          ? `Replay Level ${selectedLvl.number}`
          : `Enter Level ${selectedLvl.number}`;

      this._drawFooterButton(ctx, this._backBtn, true, false);
      this._drawFooterButton(ctx, this._playBtn, unlocked, true);
      if (showEnding) {
        this._drawFooterButton(ctx, this._endingBtn, true, false);
      }
      const totalBadges = (LS.CONFIG.ACHIEVEMENTS || []).length;
      this._badgesBtn.label = `★ Badges (${game.getUnlockedAchievementsCount()}/${totalBadges})`;
      this._drawFooterButton(ctx, this._badgesBtn, true, false);
      this._drawFooterButton(ctx, this._resetBtn, hasProgress, false);
    }

    _renderBadgesModal(game, ctx) {
      const P = LS.CONFIG.PALETTE;
      const list = LS.CONFIG.ACHIEVEMENTS || [];
      const unlockedCount = game.getUnlockedAchievementsCount();

      ctx.save();
      ctx.fillStyle = 'rgba(4, 7, 18, 0.8)';
      ctx.fillRect(0, 0, this.width, this.height);

      const mx = 240;
      const my = 96;
      const mw = 800;
      const mh = 536;

      this._roundRectPath(ctx, mx, my, mw, mh, 16);
      const bg = ctx.createLinearGradient(mx, my, mx, my + mh);
      bg.addColorStop(0, '#13244f');
      bg.addColorStop(1, '#080f24');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = P.antiqueGoldLight;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.font = `700 26px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText('ACHIEVEMENT BADGES', this.width * 0.5, my + 40);

      ctx.font = `500 12.5px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = '#72e6ff';
      ctx.fillText(`${unlockedCount} OF ${list.length} BADGES EARNED · SAVED AUTOMATICALLY`, this.width * 0.5, my + 68);

      const cols = 2;
      const cellW = 354;
      const cellH = 104;
      const gapX = 24;
      const gapY = 18;
      const startX = mx + (mw - (cellW * cols + gapX)) * 0.5;
      const startY = my + 98;

      for (let i = 0; i < list.length; i += 1) {
        const badge = list[i];
        const unlocked = game.hasAchievement(badge.id);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const bx = startX + col * (cellW + gapX);
        const by = startY + row * (cellH + gapY);

        this._roundRectPath(ctx, bx, by, cellW, cellH, 12);
        ctx.fillStyle = unlocked ? 'rgba(20, 36, 78, 0.92)' : 'rgba(9, 14, 30, 0.78)';
        ctx.fill();
        ctx.strokeStyle = unlocked ? badge.color : 'rgba(140, 152, 184, 0.25)';
        ctx.lineWidth = unlocked ? 1.8 : 1;
        ctx.stroke();

        // Badge Seal Circle
        const cx = bx + 38;
        const cy = by + cellH * 0.5;
        ctx.fillStyle = unlocked ? badge.color : 'rgba(24, 32, 58, 0.85)';
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = unlocked ? '#ffffff' : 'rgba(140, 152, 184, 0.32)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = unlocked ? '#071024' : 'rgba(174, 183, 207, 0.45)';
        ctx.font = `700 16px ${LS.CONFIG.FONTS.mono}`;
        ctx.textAlign = 'center';
        ctx.fillText(unlocked ? '★' : '🔒', cx, cy + 1);

        // Text Details
        ctx.textAlign = 'left';
        ctx.font = `700 15px ${LS.CONFIG.FONTS.display}`;
        ctx.fillStyle = unlocked ? P.antiqueGoldLight : 'rgba(174, 183, 207, 0.6)';
        ctx.fillText(badge.title, bx + 72, by + 33);

        ctx.font = `400 12.5px ${LS.CONFIG.FONTS.ui}`;
        ctx.fillStyle = unlocked ? P.ivory : 'rgba(150, 162, 192, 0.5)';
        ctx.fillText(badge.description, bx + 72, by + 58, cellW - 86);

        ctx.font = `600 10px ${LS.CONFIG.FONTS.mono}`;
        ctx.fillStyle = unlocked ? '#5ce6a0' : 'rgba(150, 162, 192, 0.42)';
        ctx.fillText(unlocked ? '✓ UNLOCKED' : 'LOCKED', bx + 72, by + 82);
      }
      ctx.restore();

      this._drawFooterButton(ctx, this._badgesCloseBtn, true, true);
    }

    _drawMiniStar(ctx, cx, cy, r, lit, P) {
      ctx.save();
      ctx.translate(cx, cy);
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
      ctx.fillStyle = lit ? P.antiqueGoldLight : 'rgba(20, 32, 64, 0.72)';
      ctx.fill();
      ctx.strokeStyle = lit ? '#ffffff' : 'rgba(212, 175, 90, 0.34)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    _drawFooterButton(ctx, btn, enabled, primary) {
      const P = LS.CONFIG.PALETTE;
      const t = enabled ? btn.hoverT : 0;
      const scale = 1 + t * 0.024;
      const cx = btn.x + btn.w * 0.5;
      const cy = btn.y + btn.h * 0.5 - t * 1.5;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.globalAlpha = enabled ? 1 : 0.45;

      const x = -btn.w * 0.5;
      const y = -btn.h * 0.5;

      if (primary && enabled && t > 0.05) {
        ctx.shadowColor = `rgba(246, 223, 157, ${(0.36 * t).toFixed(3)})`;
        ctx.shadowBlur = 16;
      }

      this._roundRectPath(ctx, x, y, btn.w, btn.h, 10);
      const grad = ctx.createLinearGradient(0, y, 0, y + btn.h);
      if (primary && enabled) {
        grad.addColorStop(0, t > 0.2 ? '#1e3366' : '#16274f');
        grad.addColorStop(1, t > 0.2 ? '#111f40' : '#0b142c');
      } else {
        grad.addColorStop(0, t > 0.2 ? '#17284f' : '#0e1934');
        grad.addColorStop(1, t > 0.2 ? '#0d1732' : '#081022');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.shadowBlur = 0;

      if (enabled && t > 0.04 && btn.sheen > -0.3 && btn.sheen < 1.3) {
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

      ctx.strokeStyle =
        enabled && (t > 0.2 || primary)
          ? P.antiqueGoldLight
          : 'rgba(212, 175, 90, 0.44)';
      ctx.lineWidth = primary ? 1.8 : 1.3;
      this._roundRectPath(ctx, x, y, btn.w, btn.h, 10);
      ctx.stroke();

      ctx.font = `${primary ? 700 : 600} 16px ${LS.CONFIG.FONTS.display}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = primary && enabled ? P.antiqueGoldLight : P.ivory;
      ctx.fillText(btn.label, 0, 1);
      ctx.restore();
    }

    _drawWrappedCenteredText(ctx, text, cx, startY, maxWidth, lineHeight) {
      const words = text.split(' ');
      const lines = [];
      let current = '';

      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && current) {
          lines.push(current);
          current = word;
        } else {
          current = test;
        }
      }
      if (current) lines.push(current);

      const offsetY = lines.length === 1 ? 8 : 0;
      for (let i = 0; i < lines.length; i += 1) {
        ctx.fillText(lines[i], cx, startY + offsetY + i * lineHeight);
      }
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

  LS.LevelSelectView = LevelSelectView;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
