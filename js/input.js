((LS) => {
  'use strict';

  /**
   * Unified pointer + keyboard input manager mapped to virtual 1280x720 coordinates.
   */
  class InputManager {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {number} virtualWidth
     * @param {number} virtualHeight
     */
    constructor(canvas, virtualWidth, virtualHeight) {
      this.canvas = canvas;
      this.virtualWidth = virtualWidth;
      this.virtualHeight = virtualHeight;

      this.pointer = {
        x: virtualWidth * 0.5,
        y: virtualHeight * 0.5,
        type: 'mouse',
        down: false,
        justPressed: false,
        justReleased: false,
        moved: false,
        inside: false
      };

      this.wheelDelta = 0;
      this._pendingDown = false;
      this._pendingUp = false;
      this._pendingMove = false;
      this._pendingWheel = 0;
      this._keysDown = new Set();
      this._keysJustPressed = new Set();
      this._boundHandlers = {};

      this._attach();
    }

    _toVirtualCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return { x: this.pointer.x, y: this.pointer.y };
      }

      const normX = (clientX - rect.left) / rect.width;
      const normY = (clientY - rect.top) / rect.height;

      return {
        x: Math.max(0, Math.min(this.virtualWidth, normX * this.virtualWidth)),
        y: Math.max(0, Math.min(this.virtualHeight, normY * this.virtualHeight))
      };
    }

    _attach() {
      this._boundHandlers.pointerMove = (e) => {
        if (e.pointerType) this.pointer.type = e.pointerType;
        const pos = this._toVirtualCoords(e.clientX, e.clientY);
        if (Math.abs(pos.x - this.pointer.x) > 0.25 || Math.abs(pos.y - this.pointer.y) > 0.25) {
          this._pendingMove = true;
        }
        this.pointer.x = pos.x;
        this.pointer.y = pos.y;
        this.pointer.inside = true;
      };

      this._boundHandlers.pointerDown = (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType !== 'touch') return;
        if (e.pointerType) this.pointer.type = e.pointerType;
        const pos = this._toVirtualCoords(e.clientX, e.clientY);
        this.pointer.x = pos.x;
        this.pointer.y = pos.y;
        this.pointer.inside = true;
        this.pointer.down = true;
        this._pendingDown = true;
      };

      this._boundHandlers.pointerUp = (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType !== 'touch') return;
        if (e.pointerType) this.pointer.type = e.pointerType;
        const pos = this._toVirtualCoords(e.clientX, e.clientY);
        this.pointer.x = pos.x;
        this.pointer.y = pos.y;
        if (this.pointer.down) {
          this._pendingUp = true;
        }
        this.pointer.down = false;
      };

      this._boundHandlers.pointerLeave = () => {
        this.pointer.inside = false;
        this.pointer.down = false;
      };

      this._boundHandlers.pointerCancel = () => {
        this.pointer.inside = false;
        this.pointer.down = false;
        this._pendingUp = false;
      };

      this._boundHandlers.touchPrevent = (e) => {
        if (e.cancelable) {
          e.preventDefault();
        }
      };

      this._boundHandlers.keyDown = (e) => {
        const code = e.code;
        if (
          code === 'Space' ||
          code === 'ArrowUp' ||
          code === 'ArrowDown' ||
          code === 'ArrowLeft' ||
          code === 'ArrowRight'
        ) {
          e.preventDefault();
        }
        if (!this._keysDown.has(code)) {
          this._keysJustPressed.add(code);
        }
        this._keysDown.add(code);
      };

      this._boundHandlers.keyUp = (e) => {
        this._keysDown.delete(e.code);
      };

      this._boundHandlers.blur = () => {
        this._keysDown.clear();
        this._keysJustPressed.clear();
        this.pointer.down = false;
      };

      this._boundHandlers.wheel = (e) => {
        this._pendingWheel += e.deltaY;
      };

      this.canvas.addEventListener('pointermove', this._boundHandlers.pointerMove);
      this.canvas.addEventListener('pointerdown', this._boundHandlers.pointerDown);
      window.addEventListener('pointerup', this._boundHandlers.pointerUp);
      this.canvas.addEventListener('pointerleave', this._boundHandlers.pointerLeave);
      this.canvas.addEventListener('pointercancel', this._boundHandlers.pointerCancel);
      this.canvas.addEventListener('touchstart', this._boundHandlers.touchPrevent, { passive: false });
      this.canvas.addEventListener('touchmove', this._boundHandlers.touchPrevent, { passive: false });
      this.canvas.addEventListener('wheel', this._boundHandlers.wheel, { passive: true });
      window.addEventListener('keydown', this._boundHandlers.keyDown);
      window.addEventListener('keyup', this._boundHandlers.keyUp);
      window.addEventListener('blur', this._boundHandlers.blur);
    }

    /**
     * Latch per-frame edge triggers at the start of an update tick.
     */
    beginFrame() {
      this.pointer.justPressed = this._pendingDown;
      this.pointer.justReleased = this._pendingUp;
      this.pointer.moved = this._pendingMove;
      this.wheelDelta = this._pendingWheel;
      this._pendingDown = false;
      this._pendingUp = false;
      this._pendingMove = false;
      this._pendingWheel = 0;
    }

    /**
     * Clear single-frame edge triggers at the end of a frame.
     */
    endFrame() {
      this.pointer.justPressed = false;
      this.pointer.justReleased = false;
      this.pointer.moved = false;
      this.wheelDelta = 0;
      this._keysJustPressed.clear();
    }

    isKeyDown(code) {
      return this._keysDown.has(code);
    }

    wasKeyPressed(code) {
      return this._keysJustPressed.has(code);
    }

    /**
     * Check whether the virtual pointer sits inside a rectangular region.
     */
    isPointerInRect(x, y, w, h) {
      return (
        this.pointer.x >= x &&
        this.pointer.x <= x + w &&
        this.pointer.y >= y &&
        this.pointer.y <= y + h
      );
    }

    /**
     * Check whether the virtual pointer sits inside a circular region.
     */
    isPointerInCircle(cx, cy, r) {
      const dx = this.pointer.x - cx;
      const dy = this.pointer.y - cy;
      return dx * dx + dy * dy <= r * r;
    }

    destroy() {
      this.canvas.removeEventListener('pointermove', this._boundHandlers.pointerMove);
      this.canvas.removeEventListener('pointerdown', this._boundHandlers.pointerDown);
      window.removeEventListener('pointerup', this._boundHandlers.pointerUp);
      this.canvas.removeEventListener('pointerleave', this._boundHandlers.pointerLeave);
      this.canvas.removeEventListener('pointercancel', this._boundHandlers.pointerCancel);
      this.canvas.removeEventListener('touchstart', this._boundHandlers.touchPrevent);
      this.canvas.removeEventListener('touchmove', this._boundHandlers.touchPrevent);
      this.canvas.removeEventListener('wheel', this._boundHandlers.wheel);
      window.removeEventListener('keydown', this._boundHandlers.keyDown);
      window.removeEventListener('keyup', this._boundHandlers.keyUp);
      window.removeEventListener('blur', this._boundHandlers.blur);
    }
  }

  LS.InputManager = InputManager;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
