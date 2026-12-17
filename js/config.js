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
    }),

    LEVELS: Object.freeze([
      {
        number: 1,
        id: 'first-spectrum',
        title: 'The First Spectrum',
        difficulty: 'Initiate',
        difficultyLevel: 1,
        icon: 'prism',
        targetBandIndex: 3, // Skyline Strand (480 nm)
        requiredBands: [3],
        description: 'Part the dusk beams through the attic prism to awaken the first warp thread.'
      },
      {
        number: 2,
        id: 'crystal-rebounds',
        title: 'Crystal Rebounds',
        difficulty: 'Apprentice',
        difficultyLevel: 2,
        icon: 'crystal',
        targetBandIndex: 1, // Saffron Weft (590 nm)
        requiredBands: [1, 3],
        description: 'Reflect refracted amber rays across twin quartz mirrors to bridge the frame.'
      },
      {
        number: 3,
        id: 'tangled-warp',
        title: 'Tangled Warp',
        difficulty: 'Weaver',
        difficultyLevel: 3,
        icon: 'warp',
        targetBandIndex: 2, // Moss Filament (530 nm)
        requiredBands: [2, 4],
        description: 'Unlace crossed viridian filaments without snapping the ancient tension cords.'
      },
      {
        number: 4,
        id: 'elemental-resonance',
        title: 'Elemental Resonance',
        difficulty: 'Adept',
        difficultyLevel: 4,
        icon: 'elements',
        targetBandIndex: 0, // Ember Warp (650 nm)
        requiredBands: [0, 1, 2],
        description: 'Harmonize ember, tide, and gale wavelengths into a single living chord.'
      },
      {
        number: 5,
        id: 'grand-spectroscope',
        title: 'The Grand Spectroscope',
        difficulty: 'Master',
        difficultyLevel: 5,
        icon: 'spectroscope',
        targetBandIndex: 4, // Astral Silk (415 nm)
        requiredBands: [0, 2, 3, 4],
        description: 'Align the astral astrolabe to weave the final celestial tapestry.'
      }
    ])
  });
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
