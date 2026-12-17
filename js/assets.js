((LS) => {
  'use strict';

  /**
   * Lightweight asset registry and preloader with graceful fallbacks.
   */
  class AssetManager {
    constructor() {
      this.manifest = [];
      this.images = new Map();
      this.loadedCount = 0;
      this.totalCount = 0;
      this.errors = [];
    }

    /**
     * Queue an image asset to preload.
     * @param {string} key
     * @param {string} src
     */
    registerImage(key, src) {
      this.manifest.push({ type: 'image', key, src });
      this.totalCount = this.manifest.length;
    }

    /**
     * Preload all queued assets. Never rejects so the game can always boot cleanly.
     * @returns {Promise<void>}
     */
    async loadAll() {
      if (this.manifest.length === 0) {
        return;
      }

      const tasks = this.manifest.map((entry) => {
        if (entry.type === 'image') {
          return this._loadImage(entry.key, entry.src);
        }
        return Promise.resolve();
      });

      await Promise.all(tasks);
    }

    _loadImage(key, src) {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(key, img);
          this.loadedCount += 1;
          resolve();
        };
        img.onerror = () => {
          this.errors.push(src);
          this.loadedCount += 1;
          resolve();
        };
        img.src = src;
      });
    }

    /**
     * Retrieve a loaded image or null if unavailable.
     * @param {string} key
     * @returns {HTMLImageElement|null}
     */
    getImage(key) {
      return this.images.get(key) || null;
    }

    getProgress() {
      return {
        loaded: this.loadedCount,
        total: this.totalCount,
        ratio: this.totalCount === 0 ? 1 : this.loadedCount / this.totalCount
      };
    }
  }

  LS.AssetManager = AssetManager;
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
