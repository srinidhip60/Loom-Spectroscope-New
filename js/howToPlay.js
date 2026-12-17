((LS) => {
  'use strict';

  /**
   * Illustrated How to Play tutorial screen for Loom Spectroscope.
   * Presents 5 live animated mechanic diagrams (Launch Light Bands,
   * Shuttle-Weft Spectroscope, Angled Bumper Walls, Absorption Lines,
   * Tangled Warp Threads), a Keyboard & Mouse controls guide,
   * plus Start Adventure, Skip Tutorial, and Back navigation.
   */
  class HowToPlayView {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;
      this.returnTo = 'title';
      this.hoveredCard = -1;

      this._backdropCanvas = document.createElement('canvas');
      this._backdropCanvas.width = width;
      this._backdropCanvas.height = height;
      this._bakeBackdrop();

      this._particles = this._createParticles(32);
      this._cards = this._createCards();

      this._backBtn = {
        id: 'back',
        label: '← Main Menu',
        x: 52,
        y: 36,
        w: 168,
        h: 40,
        hoverT: 0,
        sheen: -0.4
      };
      this._skipBtn = {
        id: 'skip',
        label: 'Skip Tutorial →',
        x: 1060,
        y: 36,
        w: 168,
        h: 40,
        hoverT: 0,
        sheen: -0.4
      };
      this._startBtn = {
        id: 'start',
        label: 'Start Adventure',
        x: 465,
        y: 616,
        w: 350,
        h: 52,
        hoverT: 0,
        sheen: -0.4,
        primary: true
      };
    }

    _createCards() {
      const colW = 376;
      const rowH = 230;
      const gapX = 24;
      const gapY = 20;
      const startX = 52;
      const startY = 108;

      const specs = [
        {
          id: 'launch',
          num: '01',
          title: 'LAUNCH LIGHT BANDS',
          lines: [
            'Aim toward any prism node with your Mouse',
            'or ↑/↓ keys, then Left Click or press Space',
            'to project a luminous spectral light band.'
          ]
        },
        {
          id: 'shuttle',
          num: '02',
          title: 'SHUTTLE-WEFT SPECTROSCOPE',
          lines: [
            'Slide the shuttle-weft spectroscope along',
            'the loom rail using Mouse or A/D (←/→)',
            'to intercept, split, and guide refracted rays.'
          ]
        },
        {
          id: 'bumpers',
          num: '03',
          title: 'ANGLED BUMPER WALLS',
          lines: [
            'Redirect light bands around obstacles by',
            'banking rays off angled brass bumper walls',
            'into hard-to-reach tapestry seals.'
          ]
        },
        {
          id: 'absorption',
          num: '04',
          title: 'MATCH ABSORPTION LINES',
          lines: [
            'Tune wavelengths (keys 1–5 or prism dial)',
            'so emitted light fills every dark absorption',
            'gap line on the target spectral lock.'
          ]
        },
        {
          id: 'tangled',
          num: '05',
          title: 'AVOID TANGLED WARP THREADS',
          lines: [
            'Steer clear of frayed, knotted warp threads—',
            'tangled indigo/crimson knots scatter your',
            'beam and break harmonic resonance.'
          ]
        },
        {
          id: 'controls',
          num: '06',
          title: 'KEYBOARD & MOUSE CONTROLS',
          lines: []
        }
      ];

      return specs.map((spec, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        return {
          ...spec,
          index: idx,
          x: startX + col * (colW + gapX),
          y: startY + row * (rowH + gapY),
          w: colW,
          h: rowH,
          hoverT: 0,
          sheen: -0.4
        };
      });
    }

    _createParticles(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        const rx = Math.abs(Math.sin(i * 17.73) * 43758.54) % 1;
        const ry = Math.abs(Math.cos(i * 29.41) * 19283.17) % 1;
        list.push({
          x: 45 + rx * (this.width - 90),
          y: 40 + ry * (this.height - 80),
          vy: -(6 + (i % 5) * 2.2),
          vx: (i % 2 === 0 ? 1 : -1) * (2 + (i % 3) * 1.2),
          radius: 1.0 + (i % 3) * 0.6,
          alpha: 0.16 + (i % 4) * 0.08,
          phase: i * 0.75,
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

      const bg = ctx.createRadialGradient(W * 0.5, H * 0.22, 60, W * 0.5, H * 0.55, 840);
      bg.addColorStop(0, '#13234a');
      bg.addColorStop(0.55, P.navyDeep);
      bg.addColorStop(1, P.navyAbyss);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle woven jacquard lines
      ctx.save();
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.032)';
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

      // Antique Gold Double Border
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(20, 20, W - 40, H - 40);
      ctx.strokeStyle = 'rgba(212, 175, 90, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(28, 28, W - 56, H - 56);
      ctx.restore();
    }

    enter(game, params = {}) {
      this.returnTo = params.returnTo || 'title';
      this.hoveredCard = -1;
      this._backBtn.label = this.returnTo === 'pause' ? '← Back to Pause' : '← Main Menu';

      for (const card of this._cards) {
        card.hoverT = 0;
        card.sheen = -0.4;
      }
      for (const btn of [this._backBtn, this._skipBtn, this._startBtn]) {
        btn.hoverT = 0;
        btn.sheen = -0.4;
      }
    }

    update(game, dt) {
      this.time += dt;
      this._updateParticles(game, dt);

      const input = game.input;

      if (input.wasKeyPressed('Escape') || input.wasKeyPressed('Backspace')) {
        game.audio.playShuttleClick();
        game.states.change(this.returnTo);
        return;
      }

      if (input.wasKeyPressed('KeyS')) {
        this._skipTutorial(game);
        return;
      }

      if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space')) {
        this._startAdventure(game);
        return;
      }

      // Hover detection for cards
      let nextCard = -1;
      for (let i = 0; i < this._cards.length; i += 1) {
        const c = this._cards[i];
        if (input.isPointerInRect(c.x, c.y, c.w, c.h)) {
          nextCard = i;
          break;
        }
      }
      if (nextCard !== -1 && nextCard !== this.hoveredCard) {
        this._cards[nextCard].sheen = -0.35;
        game.audio.playMenuHover();
      }
      this.hoveredCard = nextCard;

      for (let i = 0; i < this._cards.length; i += 1) {
        const c = this._cards[i];
        const over = i === this.hoveredCard;
        c.hoverT += ((over ? 1 : 0) - c.hoverT) * Math.min(1, dt * 10);
        if (over && c.sheen < 1.35) {
          c.sheen += dt * 1.4;
        } else if (!over) {
          c.sheen = -0.35;
        }
      }

      // Hover detection for action buttons
      const hoverBack = input.isPointerInRect(this._backBtn.x, this._backBtn.y, this._backBtn.w, this._backBtn.h);
      const hoverSkip = input.isPointerInRect(this._skipBtn.x, this._skipBtn.y, this._skipBtn.w, this._skipBtn.h);
      const hoverStart = input.isPointerInRect(this._startBtn.x, this._startBtn.y, this._startBtn.w, this._startBtn.h);

      this._animateBtn(this._backBtn, hoverBack, dt);
      this._animateBtn(this._skipBtn, hoverSkip, dt);
      this._animateBtn(this._startBtn, hoverStart, dt);

      game.setCursor(
        hoverBack || hoverSkip || hoverStart || this.hoveredCard !== -1 ? 'pointer' : 'default'
      );

      if (input.pointer.justPressed) {
        if (hoverBack) {
          game.audio.playShuttleClick();
          game.states.change(this.returnTo);
        } else if (hoverSkip) {
          this._skipTutorial(game);
        } else if (hoverStart) {
          this._startAdventure(game);
        } else if (this.hoveredCard !== -1) {
          game.audio.playSpectralChime(this.hoveredCard % LS.CONFIG.SPECTRAL_BANDS.length, 0.08);
        }
      }
    }

    _skipTutorial(game) {
      game.audio.playShuttleClick();
      game.states.change('levelSelect');
    }

    _startAdventure(game) {
      const targetLvl = game.isLevelUnlocked(game.session.currentLevelNumber)
        ? game.session.currentLevelNumber
        : 1;
      game.startLevel(targetLvl);
    }

    _animateBtn(btn, hovered, dt) {
      btn.hoverT += ((hovered ? 1 : 0) - btn.hoverT) * Math.min(1, dt * 10);
      if (hovered && btn.sheen < 1.35) {
        btn.sheen += dt * 1.45;
      } else if (!hovered) {
        btn.sheen = -0.35;
      }
    }

    _updateParticles(game, dt) {
      const limit = game.session.reducedParticles ? 12 : this._particles.length;
      for (let i = 0; i < limit; i += 1) {
        const p = this._particles[i];
        p.x += p.vx * dt + Math.sin(this.time * 0.8 + p.phase) * 3.5 * dt;
        p.y += p.vy * dt;
        if (p.y < 30) p.y = this.height - 32;
        if (p.x < 32) p.x = this.width - 32;
        if (p.x > this.width - 32) p.x = 32;
      }
    }

    render(game, ctx) {
      ctx.drawImage(this._backdropCanvas, 0, 0);
      this._renderParticles(ctx, game);
      this._renderHeader(ctx);

      for (const card of this._cards) {
        this._renderTutorialCard(ctx, card);
      }

      this._drawButton(ctx, this._backBtn, false);
      this._drawButton(ctx, this._skipBtn, false);
      this._drawButton(ctx, this._startBtn, true);

      // Subtle footer shortcut hint
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = `400 12px ${LS.CONFIG.FONTS.ui}`;
      ctx.fillStyle = 'rgba(195, 203, 224, 0.68)';
      ctx.fillText(
        'Enter / Space: Start Adventure   ·   S: Skip to Chapters   ·   Esc: Return',
        this.width * 0.5,
        686
      );
      ctx.restore();
    }

    _renderParticles(ctx, game) {
      const limit = game.session.reducedParticles ? 12 : this._particles.length;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < limit; i += 1) {
        const p = this._particles[i];
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 2 + p.phase);
        const r = p.radius * 4;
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

    _renderHeader(ctx) {
      const cx = this.width * 0.5;
      const P = LS.CONFIG.PALETTE;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.font = `700 30px ${LS.CONFIG.FONTS.display}`;
      ctx.shadowColor = 'rgba(229, 189, 103, 0.34)';
      ctx.shadowBlur = 16;
      ctx.fillText('HOW TO PLAY · WEAVER’S GUIDE', cx, 56);
      ctx.shadowBlur = 0;

      ctx.fillStyle = P.mutedText;
      ctx.font = `italic 15px ${LS.CONFIG.FONTS.display}`;
      ctx.fillText('Master spectral light projection, shuttle guidance, and harmonic weaving', cx, 82);
      ctx.restore();
    }

    _renderTutorialCard(ctx, card) {
      const P = LS.CONFIG.PALETTE;
      const t = card.hoverT;
      const lift = -t * 3;
      const scale = 1 + t * 0.015;
      const cx = card.x + card.w * 0.5;
      const cy = card.y + card.h * 0.5 + lift;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      const x = -card.w * 0.5;
      const y = -card.h * 0.5;
      const w = card.w;
      const h = card.h;

      if (t > 0.04) {
        ctx.shadowColor = `rgba(246, 223, 157, ${(0.28 * t).toFixed(3)})`;
        ctx.shadowBlur = 18;
      }

      // Dark Navy Card Surface
      this._roundRectPath(ctx, x, y, w, h, 12);
      const grad = ctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, t > 0.2 ? '#162956' : '#101f42');
      grad.addColorStop(1, t > 0.2 ? '#0b142d' : '#081024');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Sheen sweep
      if (t > 0.05 && card.sheen > -0.3 && card.sheen < 1.3) {
        ctx.save();
        this._roundRectPath(ctx, x, y, w, h, 12);
        ctx.clip();
        const sx = x + card.sheen * w;
        const sg = ctx.createLinearGradient(sx - 50, y, sx + 50, y + h);
        sg.addColorStop(0, 'rgba(255, 244, 204, 0)');
        sg.addColorStop(0.5, `rgba(255, 244, 204, ${(0.12 * t).toFixed(3)})`);
        sg.addColorStop(1, 'rgba(255, 244, 204, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }

      ctx.strokeStyle = t > 0.2 ? P.antiqueGoldLight : 'rgba(212, 175, 90, 0.42)';
      ctx.lineWidth = t > 0.2 ? 1.8 : 1.2;
      this._roundRectPath(ctx, x, y, w, h, 12);
      ctx.stroke();

      // Card Header
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 12px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = P.antiqueGold;
      ctx.fillText(card.num, x + 18, y + 23);

      ctx.font = `700 14px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.fillText(card.title, x + 44, y + 23);

      if (card.id === 'controls') {
        this._renderControlsContent(ctx, x, y, w, h);
      } else {
        // Animated Illustration Frame
        const ix = x + 16;
        const iy = y + 40;
        const iw = w - 32;
        const ih = 112;

        ctx.save();
        this._roundRectPath(ctx, ix, iy, iw, ih, 8);
        ctx.fillStyle = '#050a18';
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 175, 90, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.clip();

        this._renderMechanicIllustration(ctx, card.id, ix, iy, iw, ih, t);
        ctx.restore();

        // Explanation Lines
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.font = `400 12.5px ${LS.CONFIG.FONTS.ui}`;
        ctx.fillStyle = P.ivory;
        for (let i = 0; i < card.lines.length; i += 1) {
          ctx.fillText(card.lines[i], 0, y + 174 + i * 18);
        }
      }

      ctx.restore();
    }

    _renderMechanicIllustration(ctx, id, ix, iy, iw, ih, hoverT) {
      const P = LS.CONFIG.PALETTE;
      const speed = 1 + hoverT * 0.6;
      const t = this.time * speed;

      // Subtle dark grid inside mini viewport
      ctx.strokeStyle = 'rgba(90, 130, 210, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = ix + 24; gx < ix + iw; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, iy);
        ctx.lineTo(gx, iy + ih);
        ctx.stroke();
      }
      for (let gy = iy + 24; gy < iy + ih; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(ix, gy);
        ctx.lineTo(ix + iw, gy);
        ctx.stroke();
      }

      if (id === 'launch') {
        // 1. Launch Light Bands: Emitter prism + oscillating aim guide + travelling spectrum pulse
        const ex = ix + 44;
        const ey = iy + ih * 0.54;
        const aimAngle = Math.sin(t * 1.3) * 0.28;
        const tx = ix + iw - 36;
        const ty = ey + Math.tan(aimAngle) * (tx - ex);

        // Aim guide arc
        ctx.strokeStyle = 'rgba(246, 223, 157, 0.32)';
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        // Launched light band beam
        const beamPhase = (t * 0.85) % 1;
        const beamGrad = ctx.createLinearGradient(ex, ey, tx, ty);
        beamGrad.addColorStop(0, '#f6df9d');
        beamGrad.addColorStop(0.5, '#59c3ff');
        beamGrad.addColorStop(1, '#b785ff');
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex + (tx - ex) * Math.min(1, beamPhase * 1.35), ey + (ty - ey) * Math.min(1, beamPhase * 1.35));
        ctx.stroke();

        // Moving photon orb
        const px = ex + (tx - ex) * beamPhase;
        const py = ey + (ty - ey) * beamPhase;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Prism Emitter on left
        ctx.fillStyle = 'rgba(114, 230, 255, 0.28)';
        ctx.strokeStyle = P.antiqueGoldLight;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(ex + 12, ey);
        ctx.lineTo(ex - 12, ey - 16);
        ctx.lineTo(ex - 12, ey + 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Target Seal on right
        ctx.strokeStyle = P.antiqueGold;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(tx, ty, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#72e6ff';
        ctx.beginPath();
        ctx.arc(tx, ty, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'shuttle') {
        // 2. Shuttle-Weft Spectroscope sliding along rail, splitting incoming ray
        const railY = iy + ih - 24;
        const sx = ix + iw * 0.5 + Math.sin(t * 1.25) * 86;

        // Loom Rail
        ctx.strokeStyle = 'rgba(212, 175, 90, 0.48)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(ix + 22, railY);
        ctx.lineTo(ix + iw - 22, railY);
        ctx.stroke();

        // Incoming light beam from top-left toward shuttle prism
        const srcX = ix + 48;
        const srcY = iy + 16;
        ctx.strokeStyle = P.antiqueGoldLight;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(srcX, srcY);
        ctx.lineTo(sx, railY - 12);
        ctx.stroke();

        // Refracted split threads shooting upward-right from shuttle
        const splitColors = ['#ff5d7a', '#5ce6a0', '#59c3ff'];
        for (let i = 0; i < splitColors.length; i += 1) {
          ctx.strokeStyle = splitColors[i];
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.moveTo(sx, railY - 12);
          ctx.lineTo(sx + 58 + i * 24, iy + 14);
          ctx.stroke();
        }

        // Brass Shuttle-Weft Spectroscope body
        ctx.fillStyle = '#192d5c';
        ctx.strokeStyle = P.antiqueGoldLight;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(sx - 24, railY - 4);
        ctx.quadraticCurveTo(sx, railY - 22, sx + 24, railY - 4);
        ctx.quadraticCurveTo(sx, railY + 8, sx - 24, railY - 4);
        ctx.fill();
        ctx.stroke();

        // Crystal prism core on shuttle
        ctx.fillStyle = '#72e6ff';
        ctx.beginPath();
        ctx.arc(sx, railY - 10, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'bumpers') {
        // 3. Angled Bumper Walls: Ray bounces cleanly off two 45-degree brass bumpers
        const p0 = { x: ix + 28, y: iy + 28 };
        const b1 = { x: ix + 132, y: iy + 84 };
        const b2 = { x: ix + 224, y: iy + 28 };
        const pEnd = { x: ix + iw - 30, y: iy + 76 };

        // Ray path
        ctx.strokeStyle = '#59c3ff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(b1.x, b1.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.lineTo(pEnd.x, pEnd.y);
        ctx.stroke();

        // Animated light pulse traveling along the bounce path
        const seg = (t * 0.9) % 3;
        const pts = [p0, b1, b2, pEnd];
        const idx = Math.floor(seg);
        const frac = seg - idx;
        const pulseX = pts[idx].x + (pts[idx + 1].x - pts[idx].x) * frac;
        const pulseY = pts[idx].y + (pts[idx + 1].y - pts[idx].y) * frac;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pulseX, pulseY, 4.2, 0, Math.PI * 2);
        ctx.fill();

        // Angled Bumper Wall 1 (bottom-left reflector)
        ctx.strokeStyle = P.antiqueGoldLight;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b1.x - 18, b1.y + 8);
        ctx.lineTo(b1.x + 18, b1.y - 6);
        ctx.stroke();

        // Angled Bumper Wall 2 (top-right reflector)
        ctx.beginPath();
        ctx.moveTo(b2.x - 18, b2.y - 8);
        ctx.lineTo(b2.x + 18, b2.y + 8);
        ctx.stroke();
        ctx.lineCap = 'butt';

        // Target Node
        ctx.strokeStyle = P.antiqueGoldLight;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pEnd.x, pEnd.y, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = P.antiqueGoldLight;
        ctx.beginPath();
        ctx.arc(pEnd.x, pEnd.y, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'absorption') {
        // 4. Match Absorption Lines: Spectrum bar + dark notch gaps + sliding alignment cursor
        const barX = ix + 30;
        const barY = iy + 36;
        const barW = iw - 60;
        const barH = 26;

        const specGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        specGrad.addColorStop(0, '#ff5d7a');
        specGrad.addColorStop(0.25, '#ffbe55');
        specGrad.addColorStop(0.5, '#5ce6a0');
        specGrad.addColorStop(0.75, '#59c3ff');
        specGrad.addColorStop(1, '#b785ff');
        ctx.fillStyle = specGrad;
        this._roundRectPath(ctx, barX, barY, barW, barH, 5);
        ctx.fill();

        // Dark absorption lines
        const notchOffsets = [0.24, 0.56, 0.78];
        const cursorNorm = 0.5 + 0.34 * Math.sin(t * 1.15);
        const cursorX = barX + cursorNorm * barW;
        let matchedAny = false;

        for (const n of notchOffsets) {
          const nx = barX + n * barW;
          const isMatched = Math.abs(cursorX - nx) < 13;
          if (isMatched) matchedAny = true;

          ctx.fillStyle = isMatched ? '#ffffff' : '#050914';
          ctx.fillRect(nx - 3, barY - 2, 6, barH + 4);

          if (isMatched) {
            ctx.strokeStyle = P.antiqueGoldLight;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(nx - 5, barY - 4, 10, barH + 8);
          }
        }

        // Tuning Reticle Needle
        ctx.strokeStyle = matchedAny ? P.antiqueGoldLight : '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cursorX, barY - 12);
        ctx.lineTo(cursorX, barY + barH + 12);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = `600 11px ${LS.CONFIG.FONTS.mono}`;
        ctx.fillStyle = matchedAny ? P.antiqueGoldLight : P.mutedText;
        ctx.fillText(
          matchedAny ? '✓ ABSORPTION LINE MATCHED' : 'ALIGNING SPECTRAL BAND...',
          ix + iw * 0.5,
          iy + ih - 14
        );
      } else if (id === 'tangled') {
        // 5. Avoid Tangled Warp Threads: Knotted warning cluster + fizzled beam vs clean bypass
        const kx = ix + iw * 0.5;
        const ky = iy + ih * 0.52;

        // Clean golden beam arcing safely over the tangle
        ctx.strokeStyle = P.antiqueGoldLight;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ix + 24, ky + 14);
        ctx.quadraticCurveTo(kx, iy + 10, ix + iw - 24, ky - 10);
        ctx.stroke();

        // Interrupted crimson ray hitting the tangled knot and scattering
        ctx.strokeStyle = '#ff5d7a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(ix + 24, ky + 22);
        ctx.lineTo(kx - 16, ky + 8);
        ctx.stroke();

        // Scatter sparks
        for (let s = 0; s < 5; s += 1) {
          const a = -0.8 + s * 0.4 + Math.sin(t * 4 + s) * 0.15;
          ctx.strokeStyle = 'rgba(255, 93, 122, 0.75)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(kx - 12, ky + 8);
          ctx.lineTo(kx - 12 - Math.cos(a) * 14, ky + 8 + Math.sin(a) * 14);
          ctx.stroke();
        }

        // Tangled Knotted Warp Threads in center
        ctx.strokeStyle = '#ff5d7a';
        ctx.lineWidth = 2;
        for (let k = 0; k < 4; k += 1) {
          const off = (k - 1.5) * 6;
          ctx.beginPath();
          ctx.moveTo(kx - 28, ky + off);
          ctx.bezierCurveTo(kx - 8, ky - 22 + off, kx + 10, ky + 24 - off, kx + 28, ky - off);
          ctx.stroke();
        }

        // Subtle warning diamond
        ctx.fillStyle = 'rgba(255, 93, 122, 0.22)';
        ctx.strokeStyle = '#ff5d7a';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(kx, ky, 22 + Math.sin(t * 3.5) * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    _renderControlsContent(ctx, x, y, w, h) {
      const P = LS.CONFIG.PALETTE;
      const rows = [
        { key: 'Mouse / ↑ ↓', action: 'Aim spectral light band' },
        { key: 'Click / Space', action: 'Launch beam & interact' },
        { key: 'A / D  or  ← / →', action: 'Move shuttle spectroscope' },
        { key: 'Keys  1 – 5', action: 'Match absorption wavelength' },
        { key: 'S  /  Esc / P', action: 'Spectroscope view / Pause' }
      ];

      ctx.save();
      let ry = y + 54;
      for (const row of rows) {
        // Keycap Pill
        this._roundRectPath(ctx, x + 20, ry, 128, 26, 6);
        ctx.fillStyle = 'rgba(22, 38, 82, 0.9)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 175, 90, 0.52)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `600 11px ${LS.CONFIG.FONTS.mono}`;
        ctx.fillStyle = P.antiqueGoldLight;
        ctx.fillText(row.key, x + 84, ry + 13.5);

        // Action description
        ctx.textAlign = 'left';
        ctx.font = `400 12.5px ${LS.CONFIG.FONTS.ui}`;
        ctx.fillStyle = P.ivory;
        ctx.fillText(row.action, x + 162, ry + 13.5);

        ry += 33;
      }
      ctx.restore();
    }

    _drawButton(ctx, btn, primary) {
      const P = LS.CONFIG.PALETTE;
      const t = btn.hoverT;
      const scale = 1 + t * 0.025;
      const cx = btn.x + btn.w * 0.5;
      const cy = btn.y + btn.h * 0.5 - t * 1.5;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      const x = -btn.w * 0.5;
      const y = -btn.h * 0.5;

      if (primary) {
        const pulse = 0.16 + 0.07 * Math.sin(this.time * 2.4);
        ctx.shadowColor = `rgba(246, 223, 157, ${Math.max(pulse, t * 0.42).toFixed(3)})`;
        ctx.shadowBlur = 14 + t * 12;
      } else if (t > 0.05) {
        ctx.shadowColor = `rgba(246, 223, 157, ${(0.28 * t).toFixed(3)})`;
        ctx.shadowBlur = 12;
      }

      this._roundRectPath(ctx, x, y, btn.w, btn.h, 10);
      const grad = ctx.createLinearGradient(0, y, 0, y + btn.h);
      if (primary) {
        grad.addColorStop(0, t > 0.2 ? '#20366c' : '#172854');
        grad.addColorStop(1, t > 0.2 ? '#111f42' : '#0b142c');
      } else {
        grad.addColorStop(0, t > 0.2 ? '#182b56' : '#0e1934');
        grad.addColorStop(1, t > 0.2 ? '#0d1835' : '#081022');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.shadowBlur = 0;

      if (t > 0.04 && btn.sheen > -0.3 && btn.sheen < 1.3) {
        ctx.save();
        this._roundRectPath(ctx, x, y, btn.w, btn.h, 10);
        ctx.clip();
        const sx = x + btn.sheen * btn.w;
        const sg = ctx.createLinearGradient(sx - 45, y, sx + 45, y + btn.h);
        sg.addColorStop(0, 'rgba(255, 244, 204, 0)');
        sg.addColorStop(0.5, `rgba(255, 244, 204, ${(0.2 * t).toFixed(3)})`);
        sg.addColorStop(1, 'rgba(255, 244, 204, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(x, y, btn.w, btn.h);
        ctx.restore();
      }

      ctx.strokeStyle = primary || t > 0.2 ? P.antiqueGoldLight : 'rgba(212, 175, 90, 0.5)';
      ctx.lineWidth = primary ? 1.8 + t * 0.5 : 1.3 + t * 0.5;
      this._roundRectPath(ctx, x, y, btn.w, btn.h, 10);
      ctx.stroke();

      if (primary) {
        ctx.strokeStyle = `rgba(246, 223, 157, ${(0.16 + t * 0.24).toFixed(3)})`;
        ctx.lineWidth = 1;
        this._roundRectPath(ctx, x + 4, y + 4, btn.w - 8, btn.h - 8, 7);
        ctx.stroke();
      }

      ctx.font = `${primary ? 700 : 600} ${primary ? 18 : 14}px ${LS.CONFIG.FONTS.display}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = primary ? P.antiqueGoldLight : P.ivory;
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

  LS.HowToPlayView = HowToPlayView;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
