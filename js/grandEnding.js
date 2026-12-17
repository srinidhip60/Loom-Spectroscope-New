((LS) => {
  'use strict';

  /**
   * Special Ending Sequence for completing Level 5: The Grand Spectroscope.
   * Celebrates weaving all 5 spectral bands into the Grand Celestial Tapestry.
   */
  class GrandEndingView {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;
      this._motes = this._createMotes(72);

      this._buttons = [
        { id: 'replay', label: 'Replay Finale [R]', x: 244, y: 616, w: 224, h: 46, hoverT: 0, primary: false },
        { id: 'chapters', label: 'Chapters', x: 528, y: 616, w: 224, h: 46, hoverT: 0, primary: false },
        { id: 'menu', label: 'Main Menu [Enter]', x: 812, y: 614, w: 224, h: 50, hoverT: 0, primary: true }
      ];
    }

    _createMotes(count) {
      const motes = [];
      for (let i = 0; i < count; i += 1) {
        const s1 = Math.abs(Math.sin(i * 19.37) * 43758.54) % 1;
        const s2 = Math.abs(Math.cos(i * 41.13) * 19283.17) % 1;
        motes.push({
          x: 60 + s1 * (this.width - 120),
          y: 40 + s2 * (this.height - 80),
          vx: (i % 2 === 0 ? 1 : -1) * (4 + (i % 5) * 1.4),
          vy: -(8 + (i % 6) * 2.5),
          size: 1.2 + (i % 4) * 0.7,
          alpha: 0.28 + (i % 5) * 0.12,
          phase: i * 0.8,
          bandIndex: i % LS.CONFIG.SPECTRAL_BANDS.length
        });
      }
      return motes;
    }

    enter() {
      this.time = 0;
      for (const btn of this._buttons) {
        btn.hoverT = 0;
      }
    }

    update(game, dt) {
      this.time += dt;

      for (const m of this._motes) {
        m.x += m.vx * dt + Math.sin(this.time + m.phase) * 5 * dt;
        m.y += m.vy * dt;
        if (m.y < 16) m.y = this.height - 16;
        if (m.x < 16) m.x = this.width - 16;
        if (m.x > this.width - 16) m.x = 16;
      }

      const input = game.input;
      let hoveredAny = false;
      for (const btn of this._buttons) {
        const hovered = input.isPointerInRect(btn.x, btn.y, btn.w, btn.h);
        if (hovered) hoveredAny = true;
        btn.hoverT += ((hovered ? 1 : 0) - btn.hoverT) * Math.min(1, dt * 10);

        if (hovered && input.pointer.justPressed) {
          this._activateButton(game, btn.id);
          return;
        }
      }

      game.setCursor(hoveredAny ? 'pointer' : 'default');

      if (input.wasKeyPressed('KeyR')) {
        game.startLevel(LS.CONFIG.LEVELS.length);
      } else if (input.wasKeyPressed('Enter') || input.wasKeyPressed('Space') || input.wasKeyPressed('Escape')) {
        game.audio.playShuttleClick();
        game.states.change('title');
      }
    }

    _activateButton(game, id) {
      if (id === 'replay') {
        game.startLevel(LS.CONFIG.LEVELS.length);
      } else if (id === 'chapters') {
        game.audio.playShuttleClick();
        game.states.change('levelSelect');
      } else {
        game.audio.playShuttleClick();
        game.states.change('title');
      }
    }

    render(game, ctx) {
      const P = LS.CONFIG.PALETTE;
      const W = this.width;
      const H = this.height;
      const fade = Math.min(1, this.time * 0.9);

      // 1. Deep Imperial Starlight Canvas
      const sky = ctx.createRadialGradient(W * 0.5, 190, 40, W * 0.5, H * 0.5, 760);
      sky.addColorStop(0, '#1c2b66');
      sky.addColorStop(0.45, '#0b1433');
      sky.addColorStop(1, '#040814');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // 2. Woven Celestial Spectral Tapestry Curtains
      this._renderWovenTapestry(ctx);

      // 3. Drifting Spectral Stardust Motes
      this._renderMotes(ctx);

      // 4. Master Spectroscope Emblem (Upper-Center Rotating Seal)
      this._renderMasterSeal(ctx, P);

      // 5. Epilogue Stanzas & Mastery Plaque
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const eyebrowAlpha = Math.min(1, Math.max(0, (this.time - 0.15) * 1.4));
      ctx.globalAlpha = eyebrowAlpha;
      ctx.font = `700 12px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = '#72e6ff';
      ctx.fillText('EPILOGUE  ·  ALL FIVE CHAPTERS MASTERED', W * 0.5, 250);

      const titleAlpha = Math.min(1, Math.max(0, (this.time - 0.35) * 1.3));
      ctx.globalAlpha = titleAlpha;
      ctx.shadowColor = 'rgba(246, 223, 157, 0.72)';
      ctx.shadowBlur = 24;
      ctx.font = `700 42px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = P.antiqueGoldLight;
      ctx.fillText('THE GRAND TAPESTRY IS WOVEN', W * 0.5, 292);
      ctx.shadowBlur = 0;

      const verseAlpha = Math.min(1, Math.max(0, (this.time - 0.75) * 1.1));
      ctx.globalAlpha = verseAlpha;
      ctx.font = `italic 17px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = P.ivory;
      const lines = [
        'Through ember prism, crystal rebound, and tangled warp alike,',
        'every scattered wavelength has returned to its harmonic seat.',
        'The Grand Spectroscope shines eternal above the Starlit Weaving Loft.'
      ];
      for (let i = 0; i < lines.length; i += 1) {
        ctx.fillText(lines[i], W * 0.5, 342 + i * 26);
      }

      // 6. Campaign Mastery Plaque
      const cardAlpha = Math.min(1, Math.max(0, (this.time - 1.1) * 1.2));
      ctx.globalAlpha = cardAlpha;
      const px = 310;
      const py = 442;
      const pw = 660;
      const ph = 142;

      this._roundRectPath(ctx, px, py, pw, ph, 14);
      const cardBg = ctx.createLinearGradient(px, py, px, py + ph);
      cardBg.addColorStop(0, 'rgba(18, 33, 74, 0.92)');
      cardBg.addColorStop(1, 'rgba(7, 13, 32, 0.94)');
      ctx.fillStyle = cardBg;
      ctx.fill();
      ctx.strokeStyle = P.antiqueGoldLight;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const stats = [
        { label: 'FINAL ADVENTURE SCORE', value: String(game.session.score), color: P.antiqueGoldLight },
        { label: 'CHAPTERS WOVEN', value: `${game.session.completedLevels.size} / ${LS.CONFIG.LEVELS.length}`, color: '#72e6ff' },
        { label: 'BADGES EARNED', value: `${game.getUnlockedAchievementsCount()} / ${(LS.CONFIG.ACHIEVEMENTS || []).length}`, color: '#ffbe55' },
        { label: 'MASTER RANK', value: 'Grand Weaver', color: '#5ce6a0' }
      ];
      const colW = pw / stats.length;
      for (let i = 0; i < stats.length; i += 1) {
        const sx = px + colW * (i + 0.5);
        if (i > 0) {
          ctx.strokeStyle = 'rgba(212, 175, 90, 0.25)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px + colW * i, py + 24);
          ctx.lineTo(px + colW * i, py + ph - 24);
          ctx.stroke();
        }
        ctx.font = `600 10.5px ${LS.CONFIG.FONTS.mono}`;
        ctx.fillStyle = P.mutedText;
        ctx.fillText(stats[i].label, sx, py + 44);

        ctx.font = `700 21px ${LS.CONFIG.FONTS.display}`;
        ctx.fillStyle = stats[i].color;
        ctx.fillText(stats[i].value, sx, py + 88);
      }
      ctx.restore();

      // 7. Interactive Navigation Buttons
      for (const btn of this._buttons) {
        this._renderButton(ctx, btn, P);
      }
    }

    _renderWovenTapestry(ctx) {
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (let i = 0; i < bands.length; i += 1) {
        const b = bands[i];
        const baseY = 92 + i * 28;
        ctx.strokeStyle = b.color;
        ctx.globalAlpha = 0.2;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 0; x <= this.width; x += 24) {
          const wave = Math.sin(x * 0.008 + this.time * 1.1 + i * 0.9) * 26;
          const arch = Math.cos(((x - 640) / 640) * Math.PI * 0.5) * -32;
          const y = baseY + wave + arch;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderMotes(ctx) {
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const m of this._motes) {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.2 + m.phase);
        ctx.globalAlpha = m.alpha * pulse;
        ctx.fillStyle = bands[m.bandIndex].color;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderMasterSeal(ctx, P) {
      const cx = this.width * 0.5;
      const cy = 128;
      const bands = LS.CONFIG.SPECTRAL_BANDS;

      ctx.save();
      ctx.translate(cx, cy);

      const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 108);
      halo.addColorStop(0, 'rgba(255, 250, 224, 0.72)');
      halo.addColorStop(0.42, 'rgba(246, 223, 157, 0.28)');
      halo.addColorStop(1, 'rgba(114, 230, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 108, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(this.time * 0.35);
      ctx.strokeStyle = P.antiqueGoldLight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.stroke();

      // 5 spectral gems & connecting pentagram chord lines
      ctx.strokeStyle = 'rgba(246, 223, 157, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 5; i += 1) {
        const a = ((i * 2) % 5) * ((Math.PI * 2) / 5) - Math.PI * 0.5;
        const px = Math.cos(a) * 62;
        const py = Math.sin(a) * 62;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      for (let i = 0; i < bands.length; i += 1) {
        const a = (i * Math.PI * 2) / bands.length - Math.PI * 0.5;
        const gx = Math.cos(a) * 62;
        const gy = Math.sin(a) * 62;
        ctx.fillStyle = bands[i].color;
        ctx.beginPath();
        ctx.arc(gx, gy, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(gx, gy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Rotating inner prism diamond
      ctx.save();
      ctx.rotate(-this.time * 0.55);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(18, 0);
      ctx.lineTo(0, 24);
      ctx.lineTo(-18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    _renderButton(ctx, btn, P) {
      const t = btn.hoverT;
      ctx.save();
      this._roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, 10);
      const grad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
      if (btn.primary) {
        grad.addColorStop(0, t > 0.2 ? '#f6df9d' : '#d4af5a');
        grad.addColorStop(1, t > 0.2 ? '#d4af5a' : '#a88235');
      } else {
        grad.addColorStop(0, t > 0.2 ? '#1e356d' : '#101d42');
        grad.addColorStop(1, t > 0.2 ? '#101d42' : '#081024');
      }
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = btn.primary || t > 0.2 ? P.antiqueGoldLight : 'rgba(212, 175, 90, 0.5)';
      ctx.lineWidth = btn.primary || t > 0.2 ? 2 : 1.3;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 15px ${LS.CONFIG.FONTS.display}`;
      ctx.fillStyle = btn.primary ? '#071024' : P.ivory;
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

  LS.GrandEndingView = GrandEndingView;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
