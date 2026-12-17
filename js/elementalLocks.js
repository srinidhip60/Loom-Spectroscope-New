((LS) => {
  'use strict';

  /**
   * Reusable Elemental Lock & Absorption Line Matching System for all 5 levels.
   * Manages per-level lock requirements, strict spectral wavelength matching,
   * glowing vector elemental symbols, floating feedback popups, particles,
   * and unlock starburst animations.
   */
  class ElementalLockManager {
    constructor() {
      this.locks = [];
      this.popups = [];
      this.particles = [];
      this.unlockRings = [];
      this.allUnlocked = false;
      this.chapterCelebrateTimer = 0;
    }

    /**
     * Initialize locks for the given level config.
     * @param {object} lvl
     * @param {boolean} alreadyCompleted
     * @param {object} spectrumBar
     */
    loadForLevel(lvl, alreadyCompleted, spectrumBar) {
      this.popups = [];
      this.particles = [];
      this.unlockRings = [];
      this.chapterCelebrateTimer = 0;

      const lockSpecs =
        Array.isArray(lvl.locks) && lvl.locks.length > 0
          ? lvl.locks
          : (lvl.requiredBands || [lvl.targetBandIndex]).map((bIdx) => ({
              bandIndex: bIdx,
              requiredHits: 1
            }));

      this.locks = lockSpecs.map((spec) => {
        const band = LS.CONFIG.SPECTRAL_BANDS[spec.bandIndex];
        const t = spectrumBar.slotPositions[spec.bandIndex] ?? 0.5;
        const x = spectrumBar.x + t * spectrumBar.w;
        const comboBands =
          Array.isArray(spec.comboBands) && spec.comboBands.length > 0
            ? spec.comboBands.slice()
            : null;
        const requiredHits = comboBands ? comboBands.length : Math.max(1, spec.requiredHits || 1);
        const hits = alreadyCompleted ? requiredHits : 0;

        return {
          bandIndex: spec.bandIndex,
          band,
          comboBands,
          matchedCombo: new Set(alreadyCompleted && comboBands ? comboBands : []),
          x,
          slotY: spectrumBar.y,
          slotH: spectrumBar.h,
          medallionY: spectrumBar.y + spectrumBar.h + 28,
          requiredHits,
          minRebounds: Math.max(1, spec.minRebounds || 1),
          hits,
          unlocked: alreadyCompleted,
          displayCharge: alreadyCompleted ? 1 : 0,
          matchFlash: 0,
          rejectFlash: 0,
          shake: 0,
          unlockAnim: alreadyCompleted ? 1 : 0,
          unlockPulse: 0
        };
      });

      this.allUnlocked = Boolean(alreadyCompleted);
    }

    getProgressRatio() {
      if (this.locks.length === 0) return 0;
      let totalReq = 0;
      let totalHits = 0;
      for (const lock of this.locks) {
        totalReq += lock.requiredHits;
        totalHits += Math.min(lock.requiredHits, lock.hits);
      }
      return totalReq > 0 ? totalHits / totalReq : 0;
    }

    /**
     * Evaluate a light band arriving at the top spectrum bar.
     * Enforces indirect angled-bumper rebound and strict spectral band matching.
     * @returns {{ handled: boolean, statusText: string|null, newlyCompleted: boolean, points: number }}
     */
    evaluateRayHit(game, bandObj, spectrumBar) {
      const emittedBand = LS.CONFIG.SPECTRAL_BANDS[bandObj.bandIndex];

      // 1. Direct light paths cannot activate elemental locks
      if (bandObj.bumperBounces < 1) {
        this._spawnPopup(
          Math.max(spectrumBar.x + 70, Math.min(spectrumBar.x + spectrumBar.w - 70, bandObj.x)),
          spectrumBar.y + spectrumBar.h + 20,
          'DIRECT BLOCKED',
          '#ff6b8b'
        );
        return {
          handled: true,
          blockedDirect: true,
          statusText: 'Direct path blocked! Rebound rays off an angled bumper wall first.',
          newlyCompleted: false,
          points: 0
        };
      }

      // 2. Check proximity to each elemental lock on this level
      for (const lock of this.locks) {
        if (Math.abs(bandObj.x - lock.x) <= 34) {
          const isCombo = Boolean(lock.comboBands);
          const acceptsBand = isCombo
            ? lock.comboBands.includes(bandObj.bandIndex)
            : lock.bandIndex === bandObj.bandIndex;

          if (acceptsBand) {
            if (lock.unlocked) {
              lock.matchFlash = 0.7;
              game.audio.playSpectralChime(bandObj.bandIndex, 0.1);
              this._spawnPopup(lock.x, lock.medallionY + 34, `${lock.band.element.toUpperCase()} RESONATING`, lock.band.color);
              return {
                handled: true,
                blockedDirect: false,
                statusText: `${lock.band.element} Lock is already harmonized.`,
                newlyCompleted: false,
                points: 0
              };
            }

            // Level-specific completion condition: multi-rebound crystal seal check
            if (bandObj.bumperBounces < lock.minRebounds) {
              lock.rejectFlash = 0.85;
              lock.shake = 0.8;
              this._spawnBurst(lock.x, lock.medallionY, '#72e6ff', 12, false);
              this._spawnPopup(
                lock.x,
                lock.medallionY + 34,
                `NEEDS ${lock.minRebounds}× REBOUND`,
                '#72e6ff'
              );
              game.audio.playMismatch();
              return {
                handled: true,
                blockedDirect: false,
                statusText: `${lock.band.element} Seal requires ${lock.minRebounds}+ angled bumper rebounds (hit ${bandObj.bumperBounces}×)!`,
                newlyCompleted: false,
                points: 0
              };
            }

            // For combination locks, check if this specific wavelength in the combo was already matched
            if (isCombo && lock.matchedCombo.has(bandObj.bandIndex)) {
              const missingIdx = lock.comboBands.find((idx) => !lock.matchedCombo.has(idx));
              const missingBand = LS.CONFIG.SPECTRAL_BANDS[missingIdx];
              lock.matchFlash = 0.55;
              game.audio.playSpectralChime(bandObj.bandIndex, 0.08);
              this._spawnPopup(
                lock.x,
                lock.medallionY + 34,
                `${emittedBand.wavelengthNm} READY · NEEDS ${missingBand.wavelengthNm}`,
                missingBand.color
              );
              return {
                handled: true,
                blockedDirect: false,
                statusText: `${emittedBand.element} (${emittedBand.wavelengthNm}nm) already bound — now match ${missingBand.element} (${missingBand.wavelengthNm}nm, Key ${missingIdx + 1})!`,
                newlyCompleted: false,
                points: 0
              };
            }

            if (isCombo) {
              lock.matchedCombo.add(bandObj.bandIndex);
              lock.hits = lock.matchedCombo.size;
            } else {
              lock.hits = Math.min(lock.requiredHits, lock.hits + 1);
            }
            lock.matchFlash = 1.0;

            const reboundBonus = Math.min(3, bandObj.bumperBounces - 1) * 60;
            const refractionBonus = bandObj.refracted ? 50 : 0;
            let points = 150 + reboundBonus + refractionBonus;

            if (lock.hits >= lock.requiredHits) {
              lock.unlocked = true;
              lock.unlockPulse = 1.0;
              lock.unlockAnim = 0.01;
              points += isCombo ? 150 : 100;

              this._spawnBurst(lock.x, lock.medallionY, lock.band.color, 28, true);
              this._spawnBurst(lock.x, lock.slotY + lock.slotH * 0.5, LS.CONFIG.PALETTE.antiqueGoldLight, 14, false);
              this._spawnPopup(
                lock.x,
                lock.medallionY + 34,
                `✓ ${lock.band.element.toUpperCase()} UNLOCKED (+${points})`,
                LS.CONFIG.PALETTE.antiqueGoldLight
              );
              game.audio.playLockUnlock(lock.bandIndex);

              const nowAllUnlocked = this.locks.every((l) => l.unlocked);
              let newlyCompleted = false;
              if (nowAllUnlocked && !this.allUnlocked) {
                this.allUnlocked = true;
                this.chapterCelebrateTimer = 1.6;
                newlyCompleted = true;
                game.audio.playChapterComplete();
              }

              return {
                handled: true,
                blockedDirect: false,
                statusText: newlyCompleted
                  ? `All Elemental Locks harmonized! Resonance achieved!`
                  : `${lock.band.element} Lock unlocked via ${bandObj.bumperBounces}× rebound!`,
                newlyCompleted,
                bumperBounces: bandObj.bumperBounces,
                mismatch: false,
                points
              };
            }

            // Partial harmonic or combo charge
            this._spawnBurst(lock.x, lock.medallionY, emittedBand.color, 14, true);
            const missingIdx = isCombo
              ? lock.comboBands.find((idx) => !lock.matchedCombo.has(idx))
              : lock.bandIndex;
            const missingBand = LS.CONFIG.SPECTRAL_BANDS[missingIdx];
            this._spawnPopup(
              lock.x,
              lock.medallionY + 34,
              isCombo
                ? `+${emittedBand.wavelengthNm} (${lock.hits}/${lock.requiredHits}) · NEXT ${missingBand.wavelengthNm}`
                : `${lock.band.element.toUpperCase()} ${lock.hits}/${lock.requiredHits} (+${points})`,
              emittedBand.color
            );
            game.audio.playLockMatch(bandObj.bandIndex, lock.hits / lock.requiredHits);

            return {
              handled: true,
              blockedDirect: false,
              statusText: isCombo
                ? `${emittedBand.element} (${emittedBand.wavelengthNm}nm) bound (${lock.hits}/${lock.requiredHits})! Next match ${missingBand.element} (${missingBand.wavelengthNm}nm, Key ${missingIdx + 1}).`
                : `${lock.band.element} Lock charged (${lock.hits}/${lock.requiredHits}) — strike once more with ${lock.band.wavelengthNm} nm!`,
              newlyCompleted: false,
              bumperBounces: bandObj.bumperBounces,
              mismatch: false,
              points
            };
          }

          // Mismatched wavelength!
          const neededText = isCombo
            ? lock.comboBands
                .filter((idx) => !lock.matchedCombo.has(idx))
                .map((idx) => LS.CONFIG.SPECTRAL_BANDS[idx].wavelengthNm)
                .join('/')
            : String(lock.band.wavelengthNm);

          lock.rejectFlash = 1.0;
          lock.shake = 1.0;
          this._spawnBurst(lock.x, lock.medallionY, '#ff6b8b', 12, false);
          this._spawnPopup(lock.x, lock.medallionY + 34, `✕ NEEDS ${neededText}nm`, '#ff6b8b');
          game.audio.playMismatch();

          return {
            handled: true,
            blockedDirect: false,
            statusText: `Wavelength mismatch (${emittedBand.wavelengthNm} nm) — lock requires ${neededText} nm.`,
            newlyCompleted: false,
            bumperBounces: bandObj.bumperBounces,
            mismatch: true,
            points: 0
          };
        }
      }

      // Hit spectrum bar outside any lock
      this._spawnBurst(bandObj.x, spectrumBar.y + spectrumBar.h * 0.5, emittedBand.color, 7, false);
      return {
        handled: false,
        blockedDirect: false,
        statusText: null,
        newlyCompleted: false,
        points: 0
      };
    }

    _spawnPopup(x, y, text, color) {
      this.popups.push({
        x,
        y,
        vy: 18,
        text,
        color,
        life: 1.5,
        maxLife: 1.5
      });
    }

    _spawnBurst(x, y, color, count, withRing) {
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const speed = 40 + Math.random() * 145;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.45 + Math.random() * 0.45,
          maxLife: 0.9,
          color,
          size: 1.8 + Math.random() * 2.4
        });
      }
      if (withRing) {
        this.unlockRings.push({
          x,
          y,
          radius: 10,
          maxRadius: 58,
          life: 0.65,
          maxLife: 0.65,
          color
        });
      }
    }

    update(dt) {
      if (this.chapterCelebrateTimer > 0) {
        this.chapterCelebrateTimer = Math.max(0, this.chapterCelebrateTimer - dt);
      }

      for (const lock of this.locks) {
        const targetCharge = lock.hits / lock.requiredHits;
        lock.displayCharge += (targetCharge - lock.displayCharge) * Math.min(1, dt * 8);

        if (lock.matchFlash > 0) lock.matchFlash = Math.max(0, lock.matchFlash - dt * 2.4);
        if (lock.rejectFlash > 0) lock.rejectFlash = Math.max(0, lock.rejectFlash - dt * 2.6);
        if (lock.shake > 0) lock.shake = Math.max(0, lock.shake - dt * 3.0);
        if (lock.unlockPulse > 0) lock.unlockPulse = Math.max(0, lock.unlockPulse - dt * 1.3);
        if (lock.unlocked && lock.unlockAnim < 1) {
          lock.unlockAnim = Math.min(1, lock.unlockAnim + dt * 1.5);
        }
      }

      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
      }
      this.particles = this.particles.filter((p) => p.life > 0);

      for (const r of this.unlockRings) {
        r.life -= dt;
        const progress = 1 - Math.max(0, r.life / r.maxLife);
        r.radius = 10 + (r.maxRadius - 10) * progress;
      }
      this.unlockRings = this.unlockRings.filter((r) => r.life > 0);

      for (const pop of this.popups) {
        pop.y += pop.vy * dt;
        pop.life -= dt;
      }
      this.popups = this.popups.filter((pop) => pop.life > 0);
    }

    render(ctx, time) {
      const P = LS.CONFIG.PALETTE;

      // 1. Absorption Line Signatures inside the Spectrum Bar + Elemental Medallions
      for (const lock of this.locks) {
        this._renderAbsorptionSlot(ctx, lock, time);
        this._renderElementalMedallion(ctx, lock, time, P);
      }

      // 2. Expanding Unlock Rings & Particles
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const r of this.unlockRings) {
        const alpha = Math.max(0, r.life / r.maxLife);
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.6 * alpha + 0.8;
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

      // 3. Floating Match / Unlock / Mismatch Feedback Popups
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 11px ${LS.CONFIG.FONTS.mono}`;
      for (const pop of this.popups) {
        const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.6);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(5, 9, 20, 0.85)';
        const textW = ctx.measureText(pop.text).width + 16;
        this._roundRectPath(ctx, pop.x - textW * 0.5, pop.y - 10, textW, 20, 6);
        ctx.fill();
        ctx.strokeStyle = pop.color;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y + 0.5);
      }
      ctx.restore();
    }

    _renderAbsorptionSlot(ctx, lock, time) {
      const P = LS.CONFIG.PALETTE;
      const band = lock.band;
      const slotW = 36;
      const sx = lock.x - slotW * 0.5;
      const sy = lock.slotY;
      const sh = lock.slotH;

      ctx.save();
      // Framed absorption window on spectrum bar
      ctx.fillStyle = lock.unlocked ? 'rgba(255, 255, 255, 0.16)' : 'rgba(4, 7, 18, 0.55)';
      ctx.fillRect(sx, sy, slotW, sh);

      // Unique Fraunhofer absorption line barcode pattern for this element / combination
      if (lock.comboBands) {
        const subW = slotW / lock.comboBands.length;
        for (let c = 0; c < lock.comboBands.length; c += 1) {
          const cIdx = lock.comboBands[c];
          const cBand = LS.CONFIG.SPECTRAL_BANDS[cIdx];
          const cMatched = lock.matchedCombo.has(cIdx);
          const subX = sx + c * subW;

          ctx.fillStyle = cMatched ? cBand.glow.replace('0.45', '0.35') : 'rgba(4, 7, 18, 0.5)';
          ctx.fillRect(subX, sy, subW, sh);

          const cLines = cBand.absorptionLines || [0.35, 0.65];
          const lineCount = lock.comboBands.length >= 3 ? 1 : Math.min(2, cLines.length);
          for (let i = 0; i < lineCount; i += 1) {
            const lx = lock.comboBands.length >= 3
              ? subX + subW * 0.5
              : subX + ((i + 0.6) / 2.2) * subW;
            if (cMatched) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(lx - 1.5, sy - 1, 3, sh + 2);
            } else {
              ctx.fillStyle = '#02050e';
              ctx.fillRect(lx - 1.8, sy - 1, 3.6, sh + 2);
            }
          }
          if (c > 0) {
            ctx.fillStyle = 'rgba(212, 175, 90, 0.35)';
            ctx.fillRect(subX - 0.5, sy, 1, sh);
          }
        }
      } else {
        const lines = band.absorptionLines || [0.3, 0.7];
        for (let i = 0; i < lines.length; i += 1) {
          const lx = sx + lines[i] * slotW;
          if (lock.unlocked) {
            ctx.shadowColor = band.color;
            ctx.shadowBlur = 12;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(lx - 1.5, sy - 2, 3, sh + 4);
            ctx.shadowBlur = 0;
          } else {
            ctx.fillStyle = '#030611';
            ctx.fillRect(lx - 2, sy - 1, 4, sh + 2);
          }
        }
      }

      // Slot border & top chevron
      ctx.strokeStyle = lock.unlocked ? P.antiqueGoldLight : band.color;
      ctx.lineWidth = lock.unlocked ? 2 : 1.5;
      ctx.strokeRect(sx, sy - 1, slotW, sh + 2);

      if (!lock.unlocked) {
        const bob = Math.sin(time * 4 + lock.bandIndex) * 1.5;
        ctx.fillStyle = P.antiqueGoldLight;
        ctx.beginPath();
        ctx.moveTo(lock.x, sy - 2 + bob);
        ctx.lineTo(lock.x - 5.5, sy - 9 + bob);
        ctx.lineTo(lock.x + 5.5, sy - 9 + bob);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _renderElementalMedallion(ctx, lock, time, P) {
      const shakeX = lock.shake > 0 ? Math.sin(lock.shake * Math.PI * 7) * 5 * lock.shake : 0;
      const cx = lock.x + shakeX;
      const cy = lock.medallionY;
      const r = 18;
      const band = lock.band;

      ctx.save();
      ctx.translate(cx, cy);

      // Unlock Starburst Rays when unlocked
      if (lock.unlocked) {
        const pulseScale = 1 + lock.unlockPulse * 0.35;
        ctx.save();
        ctx.rotate(time * 0.55);
        ctx.scale(pulseScale, pulseScale);
        ctx.strokeStyle = `rgba(246, 223, 157, ${(0.28 + lock.unlockPulse * 0.55).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 8; k += 1) {
          const a = (k / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (r + 2), Math.sin(a) * (r + 2));
          ctx.lineTo(Math.cos(a) * (r + 9 + lock.unlockPulse * 6), Math.sin(a) * (r + 9 + lock.unlockPulse * 6));
          ctx.stroke();
        }
        ctx.restore();
      }

      // Medallion Glow Halo & Breathing Orbital Rune Ring
      const breathe = 0.5 + 0.5 * Math.sin(time * 2.8 + lock.bandIndex * 1.4);
      if (lock.unlocked || lock.matchFlash > 0.05 || lock.rejectFlash > 0.05) {
        ctx.shadowColor = lock.rejectFlash > 0.1 ? '#ff4d6d' : band.color;
        ctx.shadowBlur = lock.unlocked ? 16 + breathe * 6 : 16 * Math.max(lock.matchFlash, lock.rejectFlash);
      } else {
        ctx.save();
        ctx.rotate(time * 0.32 + lock.bandIndex);
        ctx.strokeStyle = band.glow.replace('0.45', (0.14 + breathe * 0.16).toFixed(2));
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, r + 4.5 + breathe * 1.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Dark Navy Seal Body
      ctx.fillStyle = lock.rejectFlash > 0.2 ? '#341022' : lock.unlocked ? '#172b5c' : '#081024';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Base Rim (faceted octagon aura if minRebounds >= 2)
      ctx.strokeStyle =
        lock.rejectFlash > 0.2
          ? '#ff6b8b'
          : lock.minRebounds >= 2 && !lock.unlocked
            ? '#72e6ff'
            : 'rgba(212, 175, 90, 0.38)';
      ctx.lineWidth = lock.minRebounds >= 2 && !lock.unlocked ? 2.2 : 2;
      ctx.stroke();

      if (lock.minRebounds >= 2 && !lock.unlocked) {
        ctx.save();
        ctx.rotate(time * 0.4);
        ctx.strokeStyle = 'rgba(114, 230, 255, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i <= 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          const cr = r + 5;
          if (i === 0) ctx.moveTo(Math.cos(a) * cr, Math.sin(a) * cr);
          else ctx.lineTo(Math.cos(a) * cr, Math.sin(a) * cr);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Radial Charge Progress Arc
      if (lock.displayCharge > 0.01) {
        ctx.strokeStyle = lock.unlocked ? P.antiqueGoldLight : band.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r + 1.5, -Math.PI * 0.5, -Math.PI * 0.5 + lock.displayCharge * Math.PI * 2);
        ctx.stroke();
      }

      // Unique Glowing Elemental Symbol inside Seal
      this._drawElementalSymbol(ctx, band.symbol, band.color, lock.unlocked, time);

      // Wavelength + Requirement Tag beneath Medallion
      const tagText = lock.unlocked
        ? `✓ ${band.wavelengthNm}`
        : lock.comboBands
          ? lock.comboBands.length >= 3
            ? `${lock.minRebounds}×·${lock.comboBands.map((idx) => idx + 1).join('+')}`
            : lock.comboBands.map((idx) => LS.CONFIG.SPECTRAL_BANDS[idx].wavelengthNm).join('+')
          : lock.minRebounds >= 2
            ? `${lock.minRebounds}× · ${band.wavelengthNm}`
            : lock.requiredHits > 1
              ? `${band.wavelengthNm} · ${lock.hits}/${lock.requiredHits}`
              : `${band.wavelengthNm}nm`;

      const pillW = lock.comboBands && !lock.unlocked ? (lock.comboBands.length >= 3 ? 86 : 76) : 62;
      ctx.fillStyle = lock.unlocked ? P.antiqueGoldLight : 'rgba(5, 10, 24, 0.92)';
      this._roundRectPath(ctx, -pillW * 0.5, r + 5, pillW, 17, 8.5);
      ctx.fill();
      ctx.strokeStyle = lock.unlocked ? P.antiqueGoldLight : band.color;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${lock.comboBands && !lock.unlocked ? '9.5' : '10'}px ${LS.CONFIG.FONTS.mono}`;
      ctx.fillStyle = lock.unlocked ? '#071024' : band.color;
      ctx.fillText(tagText, 0, r + 14);

      // Combination Lock Color Pips above/beside tag
      if (lock.comboBands && !lock.unlocked) {
        const pipY = r + 29;
        for (let c = 0; c < lock.comboBands.length; c += 1) {
          const cIdx = lock.comboBands[c];
          const cBand = LS.CONFIG.SPECTRAL_BANDS[cIdx];
          const px = (c - (lock.comboBands.length - 1) * 0.5) * 16;
          const matched = lock.matchedCombo.has(cIdx);
          ctx.fillStyle = matched ? cBand.color : 'rgba(8, 16, 36, 0.9)';
          ctx.strokeStyle = cBand.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, pipY, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _drawElementalSymbol(ctx, symbol, color, unlocked, time) {
      ctx.save();
      const pulse = 1 + Math.sin(time * 3.4) * (unlocked ? 0.07 : 0.035);
      ctx.strokeStyle = unlocked ? '#ffffff' : color;
      ctx.fillStyle = unlocked ? color : 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (symbol === 'flame') {
        ctx.scale(pulse, 1 + Math.cos(time * 5.2) * 0.06);
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.bezierCurveTo(7, -4, 8, 5, 0, 10);
        ctx.bezierCurveTo(-8, 5, -7, -4, 0, -10);
        ctx.fill();
        ctx.stroke();
      } else if (symbol === 'sun') {
        ctx.scale(pulse, pulse);
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2 + time * (unlocked ? 0.75 : 0.25);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7);
          ctx.lineTo(Math.cos(a) * 10.5, Math.sin(a) * 10.5);
          ctx.stroke();
        }
      } else if (symbol === 'leaf') {
        ctx.rotate(Math.sin(time * 2.1) * (unlocked ? 0.12 : 0.06));
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.quadraticCurveTo(9, -3, 0, 10);
        ctx.quadraticCurveTo(-9, -3, 0, -10);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(0, 10);
        ctx.stroke();
      } else if (symbol === 'wave') {
        const phase = Math.sin(time * 3.8) * 1.4;
        for (const dy of [-3, 3.5]) {
          ctx.beginPath();
          ctx.moveTo(-9, dy);
          ctx.bezierCurveTo(-4, dy - 4.5 + phase, 0, dy + 4.5 - phase, 9, dy);
          ctx.stroke();
        }
      } else if (symbol === 'star') {
        ctx.rotate(unlocked ? time * 0.45 : Math.sin(time * 1.4) * 0.08);
        ctx.scale(pulse, pulse);
        ctx.beginPath();
        for (let i = 0; i < 8; i += 1) {
          const rad = i % 2 === 0 ? 10 : 3.8;
          const a = (i / 8) * Math.PI * 2 - Math.PI * 0.5;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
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

  LS.ElementalLockManager = ElementalLockManager;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
