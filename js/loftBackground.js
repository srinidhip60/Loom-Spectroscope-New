((LS) => {
  'use strict';

  /**
   * Procedural Fantasy Weaving Loft renderer.
   * Caches static architectural woodwork, skylight framing, shelves, and furniture
   * onto an offscreen canvas while animating light shafts, dust motes, warp threads,
   * shuttle motion, lanterns, and the brass spectroscope prism each frame.
   */
  class LoftBackground {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;

      this._staticCanvas = document.createElement('canvas');
      this._staticCanvas.width = width;
      this._staticCanvas.height = height;
      this._staticCtx = this._staticCanvas.getContext('2d');

      this._stars = this._createStars(56);
      this._motes = this._createMotes(54);
      this._hotspots = this._defineHotspots();

      this._bakeStaticLoft();
    }

    _defineHotspots() {
      return [
        {
          id: 'loom',
          title: 'Celestial Loom',
          subtitle: 'Click to weave & resonate active thread',
          x: 185,
          y: 255,
          w: 270,
          h: 310,
          anchorX: 320,
          anchorY: 245
        },
        {
          id: 'spectroscope',
          title: 'Brass Spectroscope',
          subtitle: 'Click to attune prism wavelength',
          x: 695,
          y: 335,
          w: 195,
          h: 155,
          anchorX: 792,
          anchorY: 324
        },
        {
          id: 'skylight',
          title: 'Starlit Skylight',
          subtitle: 'Observe the astral prism alignment',
          x: 505,
          y: 90,
          w: 270,
          h: 270,
          anchorX: 640,
          anchorY: 82
        },
        {
          id: 'shelves',
          title: 'Spool & Dye Cabinet',
          subtitle: 'Inspect luminous starlight spools',
          x: 1005,
          y: 245,
          w: 195,
          h: 300,
          anchorX: 1102,
          anchorY: 235
        }
      ];
    }

    getHotspots() {
      return this._hotspots;
    }

    _createStars(count) {
      const stars = [];
      for (let i = 0; i < count; i += 1) {
        // Deterministic pseudo-random distribution inside skylight bounds
        const seed1 = Math.sin(i * 12.9898) * 43758.5453;
        const seed2 = Math.sin(i * 78.233) * 24634.6345;
        const rx = seed1 - Math.floor(seed1);
        const ry = seed2 - Math.floor(seed2);
        stars.push({
          x: 505 + rx * 270,
          y: 92 + ry * 245,
          radius: 0.7 + (i % 3) * 0.55,
          phase: i * 0.9,
          speed: 1.2 + (i % 5) * 0.45
        });
      }
      return stars;
    }

    _createMotes(count) {
      const motes = [];
      for (let i = 0; i < count; i += 1) {
        const rx = Math.abs(Math.sin(i * 31.7)) % 1;
        const ry = Math.abs(Math.cos(i * 17.3)) % 1;
        motes.push({
          x: 140 + rx * 1000,
          y: 120 + ry * 540,
          vx: (i % 2 === 0 ? 1 : -1) * (4 + (i % 5) * 1.8),
          vy: -(6 + (i % 4) * 2.4),
          size: 1.1 + (i % 4) * 0.75,
          alpha: 0.25 + (i % 5) * 0.12,
          phase: i * 0.7,
          bandIndex: i % LS.CONFIG.SPECTRAL_BANDS.length
        });
      }
      return motes;
    }

    _bakeStaticLoft() {
      const ctx = this._staticCtx;
      const W = this.width;
      const H = this.height;
      const P = LS.CONFIG.PALETTE;

      ctx.clearRect(0, 0, W, H);

      // 1. Pitched Loft Walls & Ceiling Background
      const wallGrad = ctx.createLinearGradient(0, 0, 0, 540);
      wallGrad.addColorStop(0, '#120e24');
      wallGrad.addColorStop(0.45, '#1d1636');
      wallGrad.addColorStop(1, '#2a1d3e');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle plaster / stone warmth around center skylight
      const ambientGlow = ctx.createRadialGradient(640, 260, 40, 640, 290, 580);
      ambientGlow.addColorStop(0, 'rgba(98, 128, 214, 0.22)');
      ambientGlow.addColorStop(0.55, 'rgba(72, 48, 110, 0.14)');
      ambientGlow.addColorStop(1, 'rgba(12, 10, 24, 0)');
      ctx.fillStyle = ambientGlow;
      ctx.fillRect(0, 0, W, 560);

      // Pitched attic roof dark triangles (top-left & top-right eaves)
      ctx.fillStyle = '#0e0a1a';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(640, 0);
      ctx.lineTo(640, 24);
      ctx.lineTo(0, 232);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(1280, 0);
      ctx.lineTo(640, 0);
      ctx.lineTo(640, 24);
      ctx.lineTo(1280, 232);
      ctx.closePath();
      ctx.fill();

      // 2. Arched Skylight Exterior Sky & Stone/Wood Frame
      this._drawStaticSkylight(ctx);

      // 3. Wooden Floorboards & Perspective Planks
      this._drawStaticFloor(ctx, P);

      // 4. Timber Beams, Trusses & Posts
      this._drawStaticTimber(ctx, P);

      // 5. Hanging Celestial Tapestries
      this._drawStaticTapestry(ctx, 130, 248, 86, 178, '#7a3b69', '#f2c777');
      this._drawStaticTapestry(ctx, 1064, 248, 86, 178, '#305478', '#8ce0ff');

      // 6. Grand Celestial Loom Frame (warp threads & shuttle animated separately)
      this._drawStaticLoomFrame(ctx, P);

      // 7. Spectroscope Oak Workbench & Parchment Chart
      this._drawStaticWorkbench(ctx, P);

      // 8. Spool & Dye Apothecary Cabinet
      this._drawStaticShelves(ctx, P);

      // 9. Hanging Brass Lantern Housings
      this._drawLanternHousing(ctx, 295, 224);
      this._drawLanternHousing(ctx, 985, 224);
    }

    _drawStaticSkylight(ctx) {
      const cx = 640;
      const left = 505;
      const right = 775;
      const archSpringY = 205;
      const bottom = 372;
      const radius = (right - left) / 2;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(left, bottom);
      ctx.lineTo(left, archSpringY);
      ctx.arc(cx, archSpringY, radius, Math.PI, 0, false);
      ctx.lineTo(right, bottom);
      ctx.closePath();
      ctx.clip();

      // Night sky gradient outside
      const skyGrad = ctx.createLinearGradient(0, 70, 0, bottom);
      skyGrad.addColorStop(0, '#070a1c');
      skyGrad.addColorStop(0.55, '#131d47');
      skyGrad.addColorStop(1, '#26346d');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(left, 65, right - left, bottom - 65);

      // Distant mountain silhouette at bottom of window
      ctx.fillStyle = '#0e1433';
      ctx.beginPath();
      ctx.moveTo(left, bottom);
      ctx.lineTo(540, 336);
      ctx.lineTo(590, 350);
      ctx.lineTo(652, 324);
      ctx.lineTo(715, 348);
      ctx.lineTo(right, 332);
      ctx.lineTo(right, bottom);
      ctx.closePath();
      ctx.fill();

      // Crescent Moon
      ctx.fillStyle = '#f8ebc2';
      ctx.beginPath();
      ctx.arc(696, 152, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10183c';
      ctx.beginPath();
      ctx.arc(705, 146, 19, 0, Math.PI * 2);
      ctx.fill();

      // Subtle stained glass prism panes in upper arch corners
      const glassPanes = [
        { x: 515, y: 165, w: 34, h: 38, color: 'rgba(255, 93, 122, 0.24)' },
        { x: 731, y: 165, w: 34, h: 38, color: 'rgba(183, 133, 255, 0.24)' },
        { x: 552, y: 102, w: 42, h: 42, color: 'rgba(255, 190, 85, 0.2)' },
        { x: 686, y: 102, w: 42, h: 42, color: 'rgba(89, 195, 255, 0.2)' }
      ];
      for (const pane of glassPanes) {
        ctx.fillStyle = pane.color;
        ctx.fillRect(pane.x, pane.y, pane.w, pane.h);
      }

      ctx.restore();

      // Ornate timber/stone arch casing & mullions
      ctx.save();
      ctx.strokeStyle = '#332018';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(left, bottom);
      ctx.lineTo(left, archSpringY);
      ctx.arc(cx, archSpringY, radius, Math.PI, 0, false);
      ctx.lineTo(right, bottom);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = '#6c462b';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Mullion grid
      ctx.strokeStyle = '#3c251b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, 72);
      ctx.lineTo(cx, bottom);
      ctx.moveTo(left + 64, 102);
      ctx.lineTo(left + 64, bottom);
      ctx.moveTo(right - 64, 102);
      ctx.lineTo(right - 64, bottom);
      ctx.moveTo(left, 205);
      ctx.lineTo(right, 205);
      ctx.moveTo(left, 290);
      ctx.lineTo(right, 290);
      ctx.stroke();

      // Window sill
      ctx.fillStyle = '#472b1d';
      ctx.fillRect(left - 14, bottom - 4, right - left + 28, 16);
      ctx.fillStyle = '#7b4d31';
      ctx.fillRect(left - 14, bottom - 4, right - left + 28, 3);
      ctx.restore();
    }

    _drawStaticFloor(ctx, P) {
      const floorY = 516;
      const floorGrad = ctx.createLinearGradient(0, floorY, 0, this.height);
      floorGrad.addColorStop(0, '#1f1312');
      floorGrad.addColorStop(0.35, '#2e1b16');
      floorGrad.addColorStop(1, '#180f12');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, floorY, this.width, this.height - floorY);

      // Perspective floorboards
      ctx.save();
      ctx.strokeStyle = 'rgba(10, 6, 8, 0.55)';
      ctx.lineWidth = 1.6;
      const plankCount = 18;
      for (let i = 0; i <= plankCount; i += 1) {
        const t = i / plankCount;
        const topX = 120 + t * 1040;
        const botX = -220 + t * 1720;
        ctx.beginPath();
        ctx.moveTo(topX, floorY);
        ctx.lineTo(botX, this.height);
        ctx.stroke();
      }
      // Horizontal plank joints
      for (const y of [550, 594, 648]) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
        ctx.stroke();
      }
      ctx.restore();

      // Woven Astral Rug beneath the Loom & Workbench
      ctx.save();
      ctx.translate(580, 616);
      ctx.scale(1, 0.34);

      const rugGrad = ctx.createRadialGradient(0, 0, 30, 0, 0, 360);
      rugGrad.addColorStop(0, '#3e2354');
      rugGrad.addColorStop(0.68, '#2b183d');
      rugGrad.addColorStop(1, '#1e102c');
      ctx.fillStyle = rugGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 360, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(243, 210, 134, 0.45)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 336, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(114, 230, 255, 0.28)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 255, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Baseboard trim
      ctx.fillStyle = P.woodDark;
      ctx.fillRect(0, floorY - 12, this.width, 14);
      ctx.fillStyle = 'rgba(255, 210, 160, 0.1)';
      ctx.fillRect(0, floorY - 12, this.width, 2);
    }

    _drawStaticTimber(ctx, P) {
      // Sloped Rafters
      ctx.save();
      ctx.strokeStyle = P.woodMid;
      ctx.lineWidth = 24;
      ctx.lineCap = 'square';
      ctx.beginPath();
      ctx.moveTo(-10, 232);
      ctx.lineTo(640, 22);
      ctx.lineTo(1290, 232);
      ctx.stroke();

      // Highlight edge on rafters
      ctx.strokeStyle = 'rgba(165, 105, 65, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 242);
      ctx.lineTo(640, 32);
      ctx.lineTo(1280, 242);
      ctx.stroke();

      // Main horizontal tie-beam
      const beamGrad = ctx.createLinearGradient(0, 206, 0, 232);
      beamGrad.addColorStop(0, '#5a3621');
      beamGrad.addColorStop(0.5, '#3b2216');
      beamGrad.addColorStop(1, '#24140d');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 206, this.width, 26);

      // Vertical timber posts flanking the room
      for (const px of [72, 1184]) {
        const postGrad = ctx.createLinearGradient(px, 0, px + 26, 0);
        postGrad.addColorStop(0, '#2a1811');
        postGrad.addColorStop(0.5, '#543220');
        postGrad.addColorStop(1, '#24140d');
        ctx.fillStyle = postGrad;
        ctx.fillRect(px, 195, 26, 330);

        // Diagonal knee braces
        ctx.strokeStyle = '#3b2216';
        ctx.lineWidth = 14;
        ctx.beginPath();
        if (px < 640) {
          ctx.moveTo(px + 20, 290);
          ctx.lineTo(px + 95, 225);
        } else {
          ctx.moveTo(px + 6, 290);
          ctx.lineTo(px - 69, 225);
        }
        ctx.stroke();
      }

      // Vertical King Post above skylight
      ctx.fillStyle = '#3c2317';
      ctx.fillRect(628, 22, 24, 52);
      ctx.restore();
    }

    _drawStaticTapestry(ctx, x, y, w, h, mainColor, accentColor) {
      ctx.save();
      // Hanging rod
      ctx.fillStyle = '#9e7034';
      ctx.fillRect(x - 8, y, w + 16, 6);

      // Cloth body
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, mainColor);
      grad.addColorStop(1, '#1d132e');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y + 6);
      ctx.lineTo(x + w, y + 6);
      ctx.lineTo(x + w, y + h - 18);
      ctx.lineTo(x + w * 0.5, y + h);
      ctx.lineTo(x, y + h - 18);
      ctx.closePath();
      ctx.fill();

      // Gold border & diamond star motif
      ctx.strokeStyle = accentColor;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 8, y + 16, w - 16, h - 42);

      const cx = x + w * 0.5;
      const cy = y + h * 0.44;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 26);
      ctx.lineTo(cx + 16, cy);
      ctx.lineTo(cx, cy + 26);
      ctx.lineTo(cx - 16, cy);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fillStyle = accentColor;
      ctx.fill();
      ctx.restore();
    }

    _drawStaticLoomFrame(ctx, P) {
      const left = 195;
      const right = 445;
      const top = 262;
      const bottom = 560;

      ctx.save();
      // Soft floor shadow beneath loom
      ctx.fillStyle = 'rgba(6, 4, 14, 0.55)';
      ctx.beginPath();
      ctx.ellipse(320, 562, 142, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Left & Right Heavy Oak Uprights
      for (const ux of [left, right - 18]) {
        const g = ctx.createLinearGradient(ux, 0, ux + 18, 0);
        g.addColorStop(0, '#361f14');
        g.addColorStop(0.5, '#6d4128');
        g.addColorStop(1, '#2b180f');
        ctx.fillStyle = g;
        ctx.fillRect(ux, top, 18, bottom - top);

        // Carved brass finial cap
        ctx.fillStyle = P.brassMid;
        ctx.beginPath();
        ctx.arc(ux + 9, top - 6, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = P.brassBright;
        ctx.beginPath();
        ctx.arc(ux + 7, top - 8, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Top Castle Crossbeam & Lower Breast Beam
      ctx.fillStyle = '#53301d';
      ctx.fillRect(left - 8, top + 12, right - left + 16, 16);
      ctx.fillRect(left - 6, bottom - 48, right - left + 12, 16);
      ctx.fillRect(left + 12, bottom - 18, right - left - 24, 10);

      // Woven Iridescent Tapestry on Lower Half of Loom
      const clothTop = 408;
      const clothHeight = 104;
      const clothGrad = ctx.createLinearGradient(left + 28, clothTop, left + 28, clothTop + clothHeight);
      clothGrad.addColorStop(0, '#4d2b63');
      clothGrad.addColorStop(0.35, '#893f6d');
      clothGrad.addColorStop(0.7, '#c2705a');
      clothGrad.addColorStop(1, '#31234d');
      ctx.fillStyle = clothGrad;
      ctx.fillRect(left + 28, clothTop, right - left - 56, clothHeight);

      // Woven horizontal pattern bands
      ctx.strokeStyle = 'rgba(246, 216, 137, 0.45)';
      ctx.lineWidth = 2;
      for (let py = clothTop + 14; py < clothTop + clothHeight; py += 18) {
        ctx.beginPath();
        ctx.moveTo(left + 28, py);
        ctx.lineTo(right - 28, py);
        ctx.stroke();
      }

      // Wooden Reed / Beater Bar
      ctx.fillStyle = '#7b492c';
      ctx.fillRect(left + 14, 342, right - left - 28, 12);
      ctx.fillStyle = 'rgba(255, 226, 175, 0.25)';
      ctx.fillRect(left + 14, 342, right - left - 28, 2);

      // Treadle Pedals at bottom
      ctx.fillStyle = '#3b2114';
      for (let i = 0; i < 4; i += 1) {
        ctx.fillRect(272 + i * 24, bottom - 14, 16, 18);
      }

      ctx.restore();
    }

    _drawStaticWorkbench(ctx, P) {
      const tx = 648;
      const ty = 434;
      const tw = 278;

      ctx.save();
      // Floor shadow
      ctx.fillStyle = 'rgba(6, 4, 14, 0.52)';
      ctx.beginPath();
      ctx.ellipse(tx + tw / 2, 566, 148, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Table legs
      ctx.fillStyle = '#2d1a11';
      ctx.fillRect(tx + 18, ty + 14, 16, 118);
      ctx.fillRect(tx + tw - 34, ty + 14, 16, 118);
      ctx.fillRect(tx + 26, ty + 88, tw - 52, 10);

      // Oak Tabletop
      const topGrad = ctx.createLinearGradient(0, ty, 0, ty + 20);
      topGrad.addColorStop(0, '#78482c');
      topGrad.addColorStop(1, '#442617');
      ctx.fillStyle = topGrad;
      ctx.fillRect(tx, ty, tw, 18);
      ctx.fillStyle = 'rgba(255, 220, 175, 0.22)';
      ctx.fillRect(tx, ty, tw, 2);

      // Unrolled Parchment Spectral Chart on Table
      ctx.fillStyle = P.parchment;
      ctx.beginPath();
      ctx.moveTo(tx + 26, ty + 4);
      ctx.lineTo(tx + 160, ty - 4);
      ctx.lineTo(tx + 172, ty + 10);
      ctx.lineTo(tx + 20, ty + 12);
      ctx.closePath();
      ctx.fill();

      // Stacked Leather Tomes on Right Side of Workbench
      ctx.fillStyle = '#5c2437';
      ctx.fillRect(tx + 206, ty - 14, 52, 14);
      ctx.fillStyle = '#284562';
      ctx.fillRect(tx + 212, ty - 26, 44, 12);
      ctx.fillStyle = P.brassMid;
      ctx.fillRect(tx + 214, ty - 20, 10, 2);

      // Brass Spectroscope Pedestal Base (rings & prism drawn dynamically)
      ctx.fillStyle = P.brassDark;
      ctx.beginPath();
      ctx.moveTo(758, ty);
      ctx.lineTo(826, ty);
      ctx.lineTo(812, ty - 14);
      ctx.lineTo(772, ty - 14);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = P.brassMid;
      ctx.fillRect(786, ty - 44, 12, 30);
      ctx.restore();
    }

    _drawStaticShelves(ctx, P) {
      const sx = 1005;
      const sy = 250;
      const sw = 188;
      const sh = 294;

      ctx.save();
      // Cabinet frame
      ctx.fillStyle = '#24140f';
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = '#5a3622';
      ctx.lineWidth = 8;
      ctx.strokeRect(sx, sy, sw, sh);

      // Shelf dividers
      const shelfYs = [sy + 72, sy + 144, sy + 216];
      ctx.fillStyle = '#4c2c1b';
      for (const y of shelfYs) {
        ctx.fillRect(sx + 4, y, sw - 8, 9);
      }

      // Luminous Thread Spools along top 2 shelves
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      for (let i = 0; i < 5; i += 1) {
        const bx = sx + 22 + i * 32;
        const by = sy + 32;
        ctx.fillStyle = '#6c4228';
        ctx.fillRect(bx, by, 20, 4);
        ctx.fillRect(bx, by + 34, 20, 4);
        ctx.fillStyle = bands[i].color;
        ctx.fillRect(bx + 3, by + 4, 14, 30);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(bx + 5, by + 4, 4, 30);
      }

      // Glass Dye Flasks on middle shelf
      const flaskColors = ['#ff5d7a', '#ffbe55', '#5ce6a0', '#59c3ff'];
      for (let i = 0; i < flaskColors.length; i += 1) {
        const fx = sx + 30 + i * 38;
        const fy = sy + 114;
        ctx.fillStyle = flaskColors[i];
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(fx + 8, fy + 16, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(220, 245, 255, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(fx + 8, fy + 16, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#a37145';
        ctx.fillRect(fx + 4, fy - 4, 8, 6);
      }

      // Rolled Tapestry Bolts on lower shelf
      const boltColors = ['#6b3e6e', '#3a5d7c', '#7c4c34'];
      for (let i = 0; i < boltColors.length; i += 1) {
        const rx = sx + 22;
        const ry = sy + 164 + i * 16;
        ctx.fillStyle = boltColors[i];
        ctx.fillRect(rx, ry, 132, 12);
        ctx.fillStyle = P.brassBright;
        ctx.beginPath();
        ctx.arc(rx + 132, ry + 6, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawLanternHousing(ctx, x, y) {
      ctx.save();
      ctx.strokeStyle = '#704d21';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 36);
      ctx.stroke();

      ctx.fillStyle = '#5a3d19';
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 42);
      ctx.lineTo(x + 14, y + 42);
      ctx.lineTo(x + 8, y + 34);
      ctx.lineTo(x - 8, y + 34);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffe1a1';
      ctx.fillRect(x - 8, y + 42, 16, 22);
      ctx.strokeStyle = '#4a3113';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 8, y + 42, 16, 22);
      ctx.restore();
    }

    update(dt) {
      this.time += dt;

      for (const m of this._motes) {
        m.x += m.vx * dt + Math.sin(this.time * 0.9 + m.phase) * 4 * dt;
        m.y += m.vy * dt;
        if (m.y < 85) {
          m.y = 665;
        }
        if (m.x < 100) m.x = 1180;
        if (m.x > 1180) m.x = 100;
      }
    }

    /**
     * Render static cached loft + animated lights, threads, spectroscope, and motes.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} activeBandIndex
     * @param {string|null} hoveredHotspotId
     */
    render(ctx, activeBandIndex = 3, hoveredHotspotId = null, theme = 'loft') {
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      const activeBand = bands[((activeBandIndex % bands.length) + bands.length) % bands.length];

      // 1. Blit pre-baked loft architecture
      ctx.drawImage(this._staticCanvas, 0, 0);

      // Optional Crystal or Grand-themed Loft Atmosphere (Levels 2 & 5)
      if (theme === 'crystal') {
        this._renderCrystalLoftAtmosphere(ctx);
      } else if (theme === 'grand') {
        this._renderGrandLoftAtmosphere(ctx);
      }

      // 2. Twinkling skylight stars
      this._renderSkylightStars(ctx);

      // 3. Volumetric prismatic sun/moonbeams streaming across the loft
      this._renderLightShafts(ctx, activeBand);

      // 4. Lantern warm flickering pools
      this._renderLanternGlow(ctx, 295, 277, 0);
      this._renderLanternGlow(ctx, 985, 277, 2.2);

      // 5. Shimmering Celestial Loom warp threads & hovering shuttle
      this._renderAnimatedLoomThreads(ctx, activeBand, hoveredHotspotId === 'loom');

      // 6. Animated Brass Spectroscope Prism & Refracted Spectrum Fan
      this._renderAnimatedSpectroscope(ctx, activeBand, hoveredHotspotId === 'spectroscope');

      // 7. Drifting Luminous Dust Motes
      this._renderDustMotes(ctx, bands);

      // 8. Subtle hotspot focus outline when hovered
      if (hoveredHotspotId) {
        const spot = this._hotspots.find((h) => h.id === hoveredHotspotId);
        if (spot) {
          this._renderHotspotHighlight(ctx, spot, activeBand);
        }
      }
    }

    _renderGrandLoftAtmosphere(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Celestial observatory sapphire & imperial gold radiance
      const wash = ctx.createRadialGradient(640, 260, 40, 640, 320, 680);
      wash.addColorStop(0, 'rgba(246, 223, 157, 0.18)');
      wash.addColorStop(0.45, 'rgba(104, 184, 255, 0.12)');
      wash.addColorStop(1, 'rgba(28, 18, 64, 0.05)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, this.width, this.height);

      // Symmetrical gilded prism shafts descending from the skylight zenith
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      for (let i = 0; i < bands.length; i += 1) {
        const offset = (i - 2) * 145;
        ctx.fillStyle = bands[i].color;
        ctx.globalAlpha = 0.055 + 0.02 * Math.sin(this.time * 1.4 + i);
        ctx.beginPath();
        ctx.moveTo(640 + offset * 0.25, 0);
        ctx.lineTo(640 + offset * 0.25 + 34, 0);
        ctx.lineTo(640 + offset * 1.15 + 70, 680);
        ctx.lineTo(640 + offset * 1.15 - 40, 680);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _renderSkylightStars(ctx) {
      ctx.save();
      for (const s of this._stars) {
        const alpha = 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(this.time * s.speed + s.phase));
        ctx.fillStyle = `rgba(232, 242, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderCrystalLoftAtmosphere(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Cool sapphire-amethyst crystal wash across the loft
      const wash = ctx.createRadialGradient(640, 290, 40, 640, 320, 640);
      wash.addColorStop(0, 'rgba(114, 230, 255, 0.14)');
      wash.addColorStop(0.6, 'rgba(183, 133, 255, 0.10)');
      wash.addColorStop(1, 'rgba(20, 40, 90, 0.04)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, this.width, this.height);

      // Faceted quartz crystal clusters framing the left & right timber posts
      const spires = [
        [72, 510, 28, 125, '#72e6ff'],
        [98, 514, 22, 92, '#b785ff'],
        [1180, 510, -28, 130, '#72e6ff'],
        [1156, 514, -22, 96, '#b785ff']
      ];
      for (const [bx, by, w, h, color] of spires) {
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + w * 0.45, by - h);
        ctx.lineTo(bx + w, by - h * 0.22);
        ctx.lineTo(bx + w * 0.7, by);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(220, 248, 255, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderLightShafts(ctx, activeBand) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const shimmer = 0.085 + 0.025 * Math.sin(this.time * 0.9);
      const drift1 = Math.sin(this.time * 0.36) * 20;
      const drift2 = Math.cos(this.time * 0.28) * 16;

      const beam1 = ctx.createLinearGradient(560 + drift1 * 0.4, 140, 290 + drift1, 620);
      beam1.addColorStop(0, `rgba(145, 210, 255, ${(shimmer * 1.4).toFixed(3)})`);
      beam1.addColorStop(0.55, activeBand.glow.replace('0.45', (shimmer * 0.9).toFixed(3)));
      beam1.addColorStop(1, 'rgba(120, 180, 255, 0)');

      ctx.fillStyle = beam1;
      ctx.beginPath();
      ctx.moveTo(525 + drift1 * 0.3, 160);
      ctx.lineTo(635 + drift1 * 0.3, 160);
      ctx.lineTo(470 + drift1, 670);
      ctx.lineTo(185 + drift1, 640);
      ctx.closePath();
      ctx.fill();

      const beam2 = ctx.createLinearGradient(670 + drift2 * 0.4, 160, 860 + drift2, 580);
      beam2.addColorStop(0, `rgba(255, 224, 165, ${(shimmer * 1.15).toFixed(3)})`);
      beam2.addColorStop(1, 'rgba(255, 210, 150, 0)');

      ctx.fillStyle = beam2;
      ctx.beginPath();
      ctx.moveTo(645 + drift2 * 0.3, 165);
      ctx.lineTo(755 + drift2 * 0.3, 165);
      ctx.lineTo(955 + drift2, 595);
      ctx.lineTo(720 + drift2, 600);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    _renderLanternGlow(ctx, x, y, phase) {
      const flicker = 1 + 0.08 * Math.sin(this.time * 5.2 + phase) + 0.04 * Math.cos(this.time * 11.7 + phase);
      const radius = 128 * flicker;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const grad = ctx.createRadialGradient(x, y, 4, x, y, radius);
      grad.addColorStop(0, 'rgba(255, 232, 168, 0.52)');
      grad.addColorStop(0.35, 'rgba(255, 174, 82, 0.22)');
      grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderAnimatedLoomThreads(ctx, activeBand, hovered) {
      const leftX = 224;
      const rightX = 416;
      const topY = 290;
      const botY = 408;
      const threadCount = 17;

      ctx.save();
      for (let i = 0; i < threadCount; i += 1) {
        const t = i / (threadCount - 1);
        const x = leftX + t * (rightX - leftX);
        const wave = Math.sin(this.time * 2.4 + i * 0.55) * (hovered ? 2.6 : 1.1);
        const isHighlighted = i % 4 === 2;

        ctx.strokeStyle = isHighlighted ? activeBand.color : 'rgba(236, 224, 255, 0.45)';
        ctx.globalAlpha = isHighlighted ? 0.86 : 0.46;
        ctx.lineWidth = isHighlighted ? 1.8 : 1.05;
        ctx.beginPath();
        ctx.moveTo(x, topY);
        ctx.quadraticCurveTo(x + wave, (topY + botY) * 0.5, x, botY);
        ctx.stroke();

        // Delicate traveling light bead gliding along active warp strands
        if (isHighlighted) {
          const prog = (this.time * 0.55 + i * 0.19) % 1;
          const inv = 1 - prog;
          const bx = inv * inv * x + 2 * inv * prog * (x + wave) + prog * prog * x;
          const by = topY + (botY - topY) * prog;
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Gliding spectral shuttle
      const shuttleX = 320 + Math.sin(this.time * 1.15) * 76;
      const shuttleY = 382 + Math.cos(this.time * 2.3) * 3;
      ctx.globalAlpha = 1;

      // Glow behind shuttle
      const glow = ctx.createRadialGradient(shuttleX, shuttleY, 2, shuttleX, shuttleY, 28);
      glow.addColorStop(0, activeBand.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(shuttleX, shuttleY, 28, 0, Math.PI * 2);
      ctx.fill();

      // Boat-shaped wooden shuttle
      ctx.fillStyle = '#8b5431';
      ctx.beginPath();
      ctx.moveTo(shuttleX - 24, shuttleY);
      ctx.quadraticCurveTo(shuttleX, shuttleY - 10, shuttleX + 24, shuttleY);
      ctx.quadraticCurveTo(shuttleX, shuttleY + 10, shuttleX - 24, shuttleY);
      ctx.fill();
      ctx.fillStyle = activeBand.color;
      ctx.fillRect(shuttleX - 9, shuttleY - 3, 18, 6);

      ctx.restore();
    }

    _renderAnimatedSpectroscope(ctx, activeBand, hovered) {
      const cx = 792;
      const cy = 374;

      ctx.save();
      // Refracted rainbow fan projected to the left onto the parchment chart
      ctx.globalCompositeOperation = 'screen';
      const bands = LS.CONFIG.SPECTRAL_BANDS;
      for (let i = 0; i < bands.length; i += 1) {
        const b = bands[i];
        const spread = (i - 2) * 14;
        const isCurrent = b.id === activeBand.id;
        ctx.fillStyle = b.color;
        ctx.globalAlpha = isCurrent ? 0.34 : 0.12;
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy);
        ctx.lineTo(668, cy + 46 + spread);
        ctx.lineTo(668, cy + 56 + spread);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      // Rotating Outer Brass Astrolabe Ring
      ctx.translate(cx, cy);
      ctx.rotate(this.time * (hovered ? 0.75 : 0.25));
      ctx.strokeStyle = hovered ? '#ffe6a3' : LS.CONFIG.PALETTE.brassMid;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = LS.CONFIG.PALETTE.brassBright;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cardinal brass ticks
      ctx.fillStyle = LS.CONFIG.PALETTE.brassBright;
      for (let k = 0; k < 4; k += 1) {
        const a = (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 34, Math.sin(a) * 34, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Central crystal prism (counter-rotating slightly)
      ctx.rotate(-this.time * 0.4);
      const prismGrad = ctx.createLinearGradient(-14, -18, 14, 18);
      prismGrad.addColorStop(0, '#eefbff');
      prismGrad.addColorStop(0.5, activeBand.color);
      prismGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = prismGrad;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(16, 13);
      ctx.lineTo(-16, 13);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }

    _renderDustMotes(ctx, bands) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const m of this._motes) {
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 2.1 + m.phase);
        const color = bands[m.bandIndex].color;
        ctx.globalAlpha = m.alpha * pulse;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderHotspotHighlight(ctx, spot, activeBand) {
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 4.5);
      ctx.save();
      ctx.strokeStyle = activeBand.color;
      ctx.globalAlpha = 0.55 * pulse;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      this._roundRectPath(ctx, spot.x, spot.y, spot.w, spot.h, 12);
      ctx.stroke();
      ctx.restore();
    }

    _roundRectPath(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  }

  LS.LoftBackground = LoftBackground;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
