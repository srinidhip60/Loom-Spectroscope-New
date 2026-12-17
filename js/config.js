((LS) => {
  'use strict';

  LS.CONFIG = Object.freeze({
    TITLE: 'Loom Spectroscope',
    VERSION: '0.1.0',
    VIRTUAL_WIDTH: 1280,
    VIRTUAL_HEIGHT: 720,
    MAX_DT: 0.05,
    MAX_DPR: 2,

    PALETTE: Object.freeze({
      abyss: '#060a17',
      navyAbyss: '#050914',
      navyDeep: '#0a1226',
      navyPanel: '#0e1934',
      navyElevated: '#16254b',
      indigoDeep: '#151029',
      indigoMid: '#241b44',
      plumShadow: '#2f1e47',
      woodDark: '#231510',
      woodMid: '#43271a',
      woodWarm: '#6b3e26',
      woodHighlight: '#8e5736',
      antiqueGold: '#d4af5a',
      antiqueGoldLight: '#f6df9d',
      antiqueGoldDim: '#85652a',
      antiqueGoldGlow: 'rgba(229, 189, 103, 0.36)',
      brassBright: '#f6d889',
      brassMid: '#c48f3e',
      brassDark: '#69471a',
      lanternGlow: '#ffb95c',
      parchment: '#f4ead2',
      ivory: '#f7f1e3',
      mutedText: '#aeb7cf'
    }),

    SPECTRAL_BANDS: Object.freeze([
      {
        id: 'crimson',
        name: 'Ember Warp',
        wavelengthNm: 650,
        color: '#ff5d7a',
        glow: 'rgba(255, 93, 122, 0.45)',
        freqHz: 261.63,
        rune: 'I · Hearth'
      },
      {
        id: 'amber',
        name: 'Saffron Weft',
        wavelengthNm: 590,
        color: '#ffbe55',
        glow: 'rgba(255, 190, 85, 0.45)',
        freqHz: 293.66,
        rune: 'II · Spindle'
      },
      {
        id: 'viridian',
        name: 'Moss Filament',
        wavelengthNm: 530,
        color: '#5ce6a0',
        glow: 'rgba(92, 230, 160, 0.45)',
        freqHz: 329.63,
        rune: 'III · Verdant'
      },
      {
        id: 'cerulean',
        name: 'Skyline Strand',
        wavelengthNm: 480,
        color: '#59c3ff',
        glow: 'rgba(89, 195, 255, 0.45)',
        freqHz: 392.0,
        rune: 'IV · Zenith'
      },
      {
        id: 'violet',
        name: 'Astral Silk',
        wavelengthNm: 415,
        color: '#b785ff',
        glow: 'rgba(183, 133, 255, 0.45)',
        freqHz: 440.0,
        rune: 'V · Nebula'
      }
    ]),

    FONTS: Object.freeze({
      display: '"Palatino Linotype", "Book Antiqua", Georgia, serif',
      ui: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      mono: 'ui-monospace, "Cascadia Code", Consolas, monospace'
    })
  });
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
