((LS) => {
  'use strict';

  /**
   * Tangled Warp Thread obstacle manager for Loom Spectroscope.
   * Visually distinct from rigid gold/cyan reflective bumper walls:
   * - Animated writhing crimson/magenta/violet knotted threads
   * - Pulsing hazard aura, rotating danger reticle & warning triangle
   * - Continuous swept collision detection against moving rays & aim preview
   * - Failure burst particles, shockwave ring & floating penalty popup on impact
   */
  class TangledWarpManager {
    constructor() {
      this.warps = [];
      this.particles = [];
      this.rings = [];
      this.popups = [];
      this.time = 0;
    }

    loadForLevel(lvl) {
      this.particles = [];
      this.rings = [];
      this.popups = [];
      this.time = 0;

      const specs = Array.isArray(lvl.tangledWarps) ? lvl.tangledWarps : [];
      this.warps = specs.map((spec, idx) => ({
        id: `warp-${idx}`,
        baseX1: spec.x1,
        baseY1: spec.y1,
        baseX2: spec.x2,
        baseY2: spec.y2,
        x1: spec.x1,
        y1: spec.y1,
        x2: spec.x2,
        y2: spec.y2,
        cx: (spec.x1 + spec.x2) * 0.5,
        cy: (spec.y1 + spec.y2) * 0.5,
        swayAmp: spec.swayAmp || 9,
        moveAmp: spec.moveAmp || 0,
        moveAxis: spec.moveAxis || 'y',
        speed: spec.speed || 1.2,
        pattern: spec.pattern || 'sine',
        phase: idx * 1.35,
        radius: 10,
        knotRadius: 17,
        minX: (spec.x1 < spec.x2 ? spec.x1 : spec.x2) - 19,
        maxX: (spec.x1 > spec.x2 ? spec.x1 : spec.x2) + 19,
        minY: (spec.y1 < spec.y2 ? spec.y1 : spec.y2) - 19,
        maxY: (spec.y1 > spec.y2 ? spec.y1 : spec.y2) + 19,
        hitFlash: 0,
        previewTargeted: false
      }));
    }

    update(dt) {
      this.time += dt;

      for (const w of this.warps) {
        w.previewTargeted = false;
        if (w.hitFlash > 0) {
          w.hitFlash = Math.max(0, w.hitFlash - dt * 2.2);
        }

        let shift = 0;
        if (w.moveAmp > 0) {
          const arg = this.time * w.speed + w.phase;
          if (w.pattern === 'pingpong') {
            // Smooth linear-feel predictable triangle oscillation (-1 to +1)
            const tri = (2 / Math.PI) * Math.asin(Math.sin(arg));
            shift = tri * w.moveAmp;
          } else {
            shift = Math.sin(arg) * w.moveAmp;
          }
        }
        const dx = w.moveAxis === 'x' ? shift : 0;
        const dy = w.moveAxis === 'y' ? shift : 0;

        w.x1 = w.baseX1 + dx;
        w.y1 = w.baseY1 + dy;
        w.x2 = w.baseX2 + dx;
        w.y2 = w.baseY2 + dy;
        w.cx = (w.x1 + w.x2) * 0.5;
        w.cy = (w.y1 + w.y2) * 0.5;
        const pad = w.knotRadius + 2;
        w.minX = (w.x1 < w.x2 ? w.x1 : w.x2) - pad;
        w.maxX = (w.x1 > w.x2 ? w.x1 : w.x2) + pad;
        w.minY = (w.y1 < w.y2 ? w.y1 : w.y2) - pad;
        w.maxY = (w.y1 > w.y2 ? w.y1 : w.y2) + pad;
      }

      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.life -= dt;
      }
      this.particles = this.particles.filter((p) => p.life > 0);

      for (const r of this.rings) {
        r.life -= dt;
        const progress = 1 - Math.max(0, r.life / r.maxLife);
        r.radius = 8 + (r.maxRadius - 8) * progress;
      }
      this.rings = this.rings.filter((r) => r.life > 0);

      for (const pop of this.popups) {
        pop.y += pop.vy * dt;
        pop.life -= dt;
      }
      this.popups = this.popups.filter((pop) => pop.life > 0);
    }

    /**
     * Continuous swept collision detection against all tangled warp capsules & central knots.
     * @returns {{ warp: object, t: number, hx: number, hy: number }|null}
     */
    findNearestHit(ox, oy, dx, dy) {
      let best = null;
      const stepLenSq = dx * dx + dy * dy;
      if (stepLenSq < 1e-8) return null;

      const ex = ox + dx;
      const ey = oy + dy;
      const rayMinX = ox < ex ? ox : ex;
      const rayMaxX = ox > ex ? ox : ex;
      const rayMinY = oy < ey ? oy : ey;
      const rayMaxY = oy > ey ? oy : ey;

      for (let idx = 0; idx < this.warps.length; idx += 1) {
        const w = this.warps[idx];
        // O(1) AABB broad-phase cull
        if (rayMaxX < w.minX || rayMinX > w.maxX || rayMaxY < w.minY || rayMinY > w.maxY) {
          continue;
        }

        const segDx = w.x2 - w.x1;
        const segDy = w.y2 - w.y1;
        const segLen = Math.hypot(segDx, segDy) || 1;
        const nx = -segDy / segLen;
        const ny = segDx / segLen;

        // 1. Check if ray origin already inside capsule
        const distOrig = this._pointToSegmentDist(ox, oy, w.x1, w.y1, w.x2, w.y2);
        if (distOrig <= w.radius) {
          return { warp: w, t: 0, hx: ox, hy: oy };
        }

        // 2. Offset face intersections on both sides of the thread
        const faceDot = dx * nx + dy * ny;
        const fnx = faceDot <= 0 ? nx : -nx;
        const fny = faceDot <= 0 ? ny : -ny;

        const ax = w.x1 + fnx * w.radius;
        const ay = w.y1 + fny * w.radius;
        const denom = dx * segDy - dy * segDx;
        if (Math.abs(denom) > 1e-7) {
          const qpx = ax - ox;
          const qpy = ay - oy;
          const t = (qpx * segDy - qpy * segDx) / denom;
          const u = (qpx * dy - qpy * dx) / denom;
          if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
            if (!best || t < best.t) {
              best = { warp: w, t, hx: ox + dx * t, hy: oy + dy * t };
            }
          }
        }

        // 3. Central tangled knot sphere & anchor endcaps (zero array allocation)
        for (let s = 0; s < 3; s += 1) {
          const sx = s === 0 ? w.cx : s === 1 ? w.x1 : w.x2;
          const sy = s === 0 ? w.cy : s === 1 ? w.y1 : w.y2;
          const sr = s === 0 ? w.knotRadius : w.radius;
          const fx = ox - sx;
          const fy = oy - sy;
          const bCoef = 2 * (fx * dx + fy * dy);
          const cCoef = fx * fx + fy * fy - sr * sr;
          if (cCoef <= 0) {
            return { warp: w, t: 0, hx: ox, hy: oy };
          }
          const disc = bCoef * bCoef - 4 * stepLenSq * cCoef;
          if (disc >= 0) {
            const t = (-bCoef - Math.sqrt(disc)) / (2 * stepLenSq);
            if (t >= 0 && t <= 1 && (!best || t < best.t)) {
              best = { warp: w, t, hx: ox + dx * t, hy: oy + dy * t };
            }
          }
        }
      }

      return best;
    }

    _pointToSegmentDist(px, py, x1, y1, x2, y2) {
      const vx = x2 - x1;
      const vy = y2 - y1;
      const lenSq = vx * vx + vy * vy || 1;
      const u = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
      const cx = x1 + u * vx;
      const cy = y1 + u * vy;
      return Math.hypot(px - cx, py - cy);
    }

    triggerFailureEffect(warp, hx, hy, bandColor) {
      warp.hitFlash = 1.0;

      // Crimson + spectral severed-thread spark burst
      const colors = ['#ff3b6b', '#ff8aa8', '#b74dff', bandColor];
      for (let i = 0; i < 24; i += 1) {
        const angle = (i / 24) * Math.PI * 2 + Math.random() * 0.4;
        const speed = 55 + Math.random() * 175;
        this.particles.push({
          x: hx,
          y: hy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.4 + Math.random() * 0.4,
          maxLife: 0.8,
          color: colors[i % colors.length],
          size: 2.0 + Math.random() * 2.5
        });
      }

      this.rings.push({
        x: hx,
        y: hy,
        radius: 8,
        maxRadius: 54,
        life: 0.52,
        maxLife: 0.52,
        color: '#ff3b6b'
      });

      this.popups.push({
        x: hx,
        y: hy - 14,
        vy: -26,
        text: '-1 ATTEMPT · TANGLED!',
        color: '#ff6b8b',
        life: 1.35,
        maxLife: 1.35
      });
    }

    render(ctx) {
      for (const w of this.warps) {
        if (w.moveAmp > 0) {
          this._renderPatrolTrack(ctx, w);
        }
      }
      for (const w of this.warps) {
        this._renderWarpObstacle(ctx, w);
      }

      // Collision Rings & Sparks
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const r of this.rings) {
        const alpha = Math.max(0, r.life / r.maxLife);
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3 * alpha + 0.8;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Floating Failure Popups
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 11px ${LS.CONFIG.FONTS.mono}`;
      for (const pop of this.popups) {
        const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.6);
        ctx.globalAlpha = alpha;
        const tw = ctx.measureText(pop.text).width + 16;
        this._roundRectPath(ctx, pop.x - tw * 0.5, pop.y - 10, tw, 20, 6);
        ctx.fillStyle = 'rgba(28, 6, 18, 0.9)';
        ctx.fill();
        ctx.strokeStyle = pop.color;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#ffd5df';
        ctx.fillText(pop.text, pop.x, pop.y + 0.5);
      }
      ctx.restore();
    }

    _renderPatrolTrack(ctx, w) {
      const baseCx = (w.baseX1 + w.baseX2) * 0.5;
      const baseCy = (w.baseY1 + w.baseY2) * 0.5;
      const sx = w.moveAxis === 'x' ? w.moveAmp : 0;
      const sy = w.moveAxis === 'y' ? w.moveAmp : 0;

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 77, 121, 0.24)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(baseCx - sx, baseCy - sy);
      ctx.lineTo(baseCx + sx, baseCy + sy);
      ctx.stroke();
      ctx.setLineDash([]);

      for (const sign of [-1, 1]) {
        ctx.fillStyle = 'rgba(255, 77, 121, 0.45)';
        ctx.beginPath();
        ctx.arc(baseCx + sx * sign, baseCy + sy * sign, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderWarpObstacle(ctx, w) {
      const dx = w.x2 - w.x1;
      const dy = w.y2 - w.y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * (w.previewTargeted ? 9 : 4.2) + w.phase);

      ctx.save();

      // 0. Expanding Sonar Warning Animation when moving or preview-targeted
      if (w.moveAmp > 0 || w.previewTargeted) {
        const waveCycle = (this.time * (w.previewTargeted ? 2.1 : 0.95) + w.phase) % 1;
        const warnR = 17 + waveCycle * (w.previewTargeted ? 28 : 20);
        const warnAlpha = (1 - waveCycle) * (w.previewTargeted ? 0.55 : 0.24);
        ctx.strokeStyle = w.previewTargeted
          ? `rgba(255, 224, 102, ${warnAlpha.toFixed(3)})`
          : `rgba(255, 59, 107, ${warnAlpha.toFixed(3)})`;
        ctx.lineWidth = w.previewTargeted ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.arc(w.cx, w.cy, warnR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 1. Menacing crimson hazard aura behind the tangled knot
      const auraR = 32 + pulse * 6 + w.hitFlash * 16;
      const aura = ctx.createRadialGradient(w.cx, w.cy, 4, w.cx, w.cy, auraR);
      aura.addColorStop(0, `rgba(255, 59, 107, ${(0.34 + 0.2 * pulse + 0.4 * w.hitFlash).toFixed(3)})`);
      aura.addColorStop(1, 'rgba(255, 40, 90, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(w.cx, w.cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Three Animated Writhing Tangled Threads
      const strandSpecs = [
        { color: '#ff3b6b', width: 2.6, freq: 3.0, phaseOff: 0, ampScale: 1.0 },
        { color: '#d63384', width: 2.0, freq: 4.5, phaseOff: 2.1, ampScale: 0.85 },
        { color: '#9c27b0', width: 1.8, freq: 6.0, phaseOff: 4.2, ampScale: 0.7 }
      ];
      const steps = 16;
      for (const st of strandSpecs) {
        ctx.strokeStyle = w.hitFlash > 0.2 ? '#ffffff' : st.color;
        ctx.lineWidth = st.width + w.hitFlash * 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= steps; i += 1) {
          const u = i / steps;
          const envelope = Math.sin(u * Math.PI); // Taper to zero at anchor pegs
          const wave =
            Math.sin(u * Math.PI * st.freq + this.time * 5.2 + w.phase + st.phaseOff) *
            w.swayAmp *
            st.ampScale *
            envelope;
          const px = w.x1 + dx * u + nx * wave;
          const py = w.y1 + dy * u + ny * wave;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // 3. Dark Thorn-Iron Anchor Pegs at endpoints (clearly non-brass!)
      for (const [ax, ay] of [[w.x1, w.y1], [w.x2, w.y2]]) {
        ctx.fillStyle = '#250c1d';
        ctx.strokeStyle = '#ff4d79';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ax, ay, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 4. Rotating Dashed Warning Reticle & Hazard Triangle at Knot Center
      ctx.save();
      ctx.translate(w.cx, w.cy);
      ctx.rotate(-this.time * (w.previewTargeted ? 2.4 : 0.9));
      ctx.strokeStyle = w.previewTargeted || w.hitFlash > 0.1
        ? '#ffffff'
        : `rgba(255, 85, 125, ${(0.55 + 0.35 * pulse).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Warning Badge Triangle (!)
      ctx.save();
      ctx.translate(w.cx, w.cy);
      ctx.fillStyle = '#290918';
      ctx.strokeStyle = w.previewTargeted ? '#ffe066' : '#ff4d79';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(9.5, 7);
      ctx.lineTo(-9.5, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = w.previewTargeted ? '#ffe066' : '#ff8aa8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 10px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillText('!', 0, 1.5);
      ctx.restore();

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

  LS.TangledWarpManager = TangledWarpManager;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
