((LS) => {
  'use strict';

  LS.CONFIG = Object.freeze({
    TITLE: 'Loom Spectroscope',
    VERSION: '1.0.0',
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
        element: 'Ember',
        symbol: 'flame',
        wavelengthNm: 650,
        color: '#ff5d7a',
        glow: 'rgba(255, 93, 122, 0.45)',
        freqHz: 261.63,
        rune: 'I · Hearth',
        absorptionLines: [0.26, 0.52, 0.78]
      },
      {
        id: 'amber',
        name: 'Saffron Weft',
        element: 'Solar',
        symbol: 'sun',
        wavelengthNm: 590,
        color: '#ffbe55',
        glow: 'rgba(255, 190, 85, 0.45)',
        freqHz: 293.66,
        rune: 'II · Spindle',
        absorptionLines: [0.3, 0.7]
      },
      {
        id: 'viridian',
        name: 'Moss Filament',
        element: 'Verdant',
        symbol: 'leaf',
        wavelengthNm: 530,
        color: '#5ce6a0',
        glow: 'rgba(92, 230, 160, 0.45)',
        freqHz: 329.63,
        rune: 'III · Verdant',
        absorptionLines: [0.22, 0.5, 0.78]
      },
      {
        id: 'cerulean',
        name: 'Skyline Strand',
        element: 'Tide',
        symbol: 'wave',
        wavelengthNm: 480,
        color: '#59c3ff',
        glow: 'rgba(89, 195, 255, 0.45)',
        freqHz: 392.0,
        rune: 'IV · Zenith',
        absorptionLines: [0.34, 0.66]
      },
      {
        id: 'violet',
        name: 'Astral Silk',
        element: 'Astral',
        symbol: 'star',
        wavelengthNm: 415,
        color: '#b785ff',
        glow: 'rgba(183, 133, 255, 0.45)',
        freqHz: 440.0,
        rune: 'V · Nebula',
        absorptionLines: [0.18, 0.42, 0.62, 0.84]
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
        maxAttempts: 6,
        targetBandIndex: 1, // Start coaching with Solar (590 nm) -> Tide (480 nm)
        requiredBands: [1, 3],
        locks: [
          { bandIndex: 1, requiredHits: 1 },
          { bandIndex: 3, requiredHits: 1 }
        ],
        bumpers: [
          { cx: 360, cy: 435, length: 175, normalDeg: -22 },
          { cx: 920, cy: 435, length: 175, normalDeg: -158 }
        ],
        tangledWarps: [
          { x1: 580, y1: 245, x2: 700, y2: 245, swayAmp: 7, moveAmp: 0, moveAxis: 'y', speed: 1.1 },
          { x1: 590, y1: 455, x2: 690, y2: 455, swayAmp: 7, moveAmp: 0, moveAxis: 'x', speed: 1.1 }
        ],
        objectives: [
          'Select Solar [2] (590nm) & bank off the Left Bumper',
          'Select Tide [4] (480nm) & bank off the Right Bumper',
          'Avoid the central crimson Tangled Warp threads'
        ],
        description: 'Bank Solar and Tide rays off twin angled bumpers while avoiding central tangled warps.'
      },
      {
        number: 2,
        id: 'crystal-rebounds',
        title: 'Crystal Rebounds',
        difficulty: 'Apprentice',
        difficultyLevel: 2,
        icon: 'crystal',
        theme: 'crystal',
        maxAttempts: 6,
        targetBandIndex: 1, // Start on Solar (590 nm)
        requiredBands: [0, 1, 3],
        locks: [
          { bandIndex: 0, requiredHits: 1, minRebounds: 2 }, // Ember requires 2x crystal rebound!
          { bandIndex: 1, requiredHits: 1, minRebounds: 1 },
          { bandIndex: 3, requiredHits: 1, minRebounds: 1 }
        ],
        bumpers: [
          { cx: 350, cy: 445, length: 165, normalDeg: -22 },  // B0: Lower-Left -> Solar (465)
          { cx: 920, cy: 445, length: 165, normalDeg: -159 }, // B1: Lower-Right -> Tide (815)
          { cx: 1020, cy: 270, length: 145, normalDeg: 161 }, // B2: Mid-Right Crystal Relay -> B3
          { cx: 235, cy: 225, length: 155, normalDeg: -29 }   // B3: Upper-Left Prism -> Ember (290)
        ],
        tangledWarps: [
          { x1: 575, y1: 184, x2: 705, y2: 184, swayAmp: 8, moveAmp: 12, moveAxis: 'x', speed: 1.3 },
          { x1: 560, y1: 455, x2: 720, y2: 455, swayAmp: 9, moveAmp: 14, moveAxis: 'y', speed: 1.2 }
        ],
        description: 'Unlock 3 seals: bank Ember [1] across 2 crystal walls (Right Relay → Upper-Left Prism)!'
      },
      {
        number: 3,
        id: 'tangled-warp',
        title: 'Tangled Warp',
        difficulty: 'Weaver',
        difficultyLevel: 3,
        icon: 'warp',
        theme: 'tangled',
        maxAttempts: 7,
        targetBandIndex: 1, // Start on Solar (590 nm)
        requiredBands: [1, 2, 4],
        locks: [
          { bandIndex: 1, requiredHits: 1, minRebounds: 1 }, // Solaris (465) via B0
          { bandIndex: 2, requiredHits: 1, minRebounds: 2 }, // Verdant (640) via B2 -> B3 (2x)
          { bandIndex: 4, requiredHits: 2, minRebounds: 1 }  // Astral (990) via B1 through timed gate
        ],
        bumpers: [
          { cx: 345, cy: 460, length: 135, normalDeg: -22 },  // B0: Lower-Left -> Solaris (465)
          { cx: 935, cy: 452, length: 145, normalDeg: -143 }, // B1: Lower-Right -> Astral (990)
          { cx: 195, cy: 255, length: 145, normalDeg: 16 },   // B2: Upper-Left Relay -> B3
          { cx: 775, cy: 210, length: 145, normalDeg: -166 }  // B3: Upper-Right Prism -> Verdant (640)
        ],
        tangledWarps: [
          { x1: 460, y1: 198, x2: 535, y2: 198, swayAmp: 8, moveAmp: 52, moveAxis: 'y', speed: 1.45, pattern: 'pingpong' },
          { x1: 865, y1: 285, x2: 940, y2: 285, swayAmp: 8, moveAmp: 68, moveAxis: 'x', speed: 1.45, pattern: 'sine' },
          { x1: 565, y1: 472, x2: 715, y2: 472, swayAmp: 9, moveAmp: 28, moveAxis: 'x', speed: 1.25, pattern: 'sine' },
          { x1: 1035, y1: 285, x2: 1125, y2: 285, swayAmp: 7, moveAmp: 0, moveAxis: 'x', speed: 1.0 }
        ],
        description: 'Thread narrow moving warp gates to unlock Solaris, 2× Verdant, and double-charged Astral!'
      },
      {
        number: 4,
        id: 'elemental-resonance',
        title: 'Elemental Resonance',
        difficulty: 'Adept',
        difficultyLevel: 4,
        icon: 'elements',
        theme: 'elemental',
        hasResonanceFinale: true,
        maxAttempts: 6,
        targetBandIndex: 0, // Start on Ember Warp (650 nm)
        requiredBands: [0, 2, 4],
        locks: [
          { bandIndex: 0, comboBands: [0, 1], minRebounds: 1 }, // Ember + Solaris combo
          { bandIndex: 2, comboBands: [2, 3], minRebounds: 2 }, // Verdant + Tide 2x combo
          { bandIndex: 4, comboBands: [4, 0], minRebounds: 1 }  // Astral + Ember combo
        ],
        bumpers: [
          { cx: 335, cy: 455, length: 145, normalDeg: -37 },   // B0: Lower-Left -> Ember Slot (290)
          { cx: 935, cy: 465, length: 135, normalDeg: -144 },  // B1: Lower-Right -> Astral Slot (990)
          { cx: 195, cy: 255, length: 145, normalDeg: 16 },    // B2: Mid-Left Relay -> B3
          { cx: 775, cy: 205, length: 140, normalDeg: -166 },  // B3: Upper-Right Prism -> Verdant Slot (640)
          { cx: 1085, cy: 330, length: 145, normalDeg: 164 },  // B4: Lower-Right Relay -> B5
          { cx: 495, cy: 300, length: 140, normalDeg: -18.5 }  // B5: Mid-Left Prism -> Verdant Slot (640)
        ],
        tangledWarps: [
          { x1: 235, y1: 265, x2: 300, y2: 265, swayAmp: 8, moveAmp: 56, moveAxis: 'x', speed: 1.35, pattern: 'sine' },
          { x1: 980, y1: 265, x2: 1045, y2: 265, swayAmp: 8, moveAmp: 56, moveAxis: 'x', speed: 1.35, pattern: 'sine' },
          { x1: 590, y1: 205, x2: 690, y2: 205, swayAmp: 8, moveAmp: 46, moveAxis: 'y', speed: 1.5, pattern: 'pingpong' },
          { x1: 565, y1: 472, x2: 715, y2: 472, swayAmp: 9, moveAmp: 48, moveAxis: 'x', speed: 1.3, pattern: 'sine' }
        ],
        description: 'Fulfill absorption combinations across all 5 wavelengths to trigger Elemental Resonance!'
      },
      {
        number: 5,
        id: 'grand-spectroscope',
        title: 'The Grand Spectroscope',
        theme: 'grand',
        hasGrandFinale: true,
        difficulty: 'Master',
        difficultyLevel: 5,
        icon: 'spectroscope',
        maxAttempts: 12,
        targetBandIndex: 4, // Astral Silk (415 nm)
        requiredBands: [0, 1, 3, 4],
        locks: [
          { bandIndex: 0, comboBands: [0, 2], minRebounds: 1 }, // Ember + Verdant
          { bandIndex: 1, comboBands: [1, 4], minRebounds: 2 }, // Solaris + Astral (2+ rebounds)
          { bandIndex: 3, comboBands: [3, 0], minRebounds: 2 }, // Tide + Ember (2+ rebounds)
          { bandIndex: 4, comboBands: [4, 2, 1], minRebounds: 2 } // Astral + Verdant + Solaris (2+ / 3x relay)
        ],
        bumpers: [
          { cx: 325, cy: 482, length: 135, normalDeg: -38.0 },
          { cx: 955, cy: 482, length: 135, normalDeg: -140.0 },
          { cx: 205, cy: 295, length: 145, normalDeg: -17.0 },
          { cx: 1075, cy: 295, length: 145, normalDeg: -163.0 },
          { cx: 505, cy: 285, length: 145, normalDeg: 121.0 },
          { cx: 775, cy: 285, length: 145, normalDeg: 59.0 },
          { cx: 738, cy: 176, length: 145, normalDeg: 10.0 },
          { cx: 542, cy: 176, length: 145, normalDeg: 170.0 }
        ],
        tangledWarps: [
          { x1: 235, y1: 192, x2: 315, y2: 192, swayAmp: 8, moveAmp: 58, moveAxis: 'x', speed: 1.35, pattern: 'sine' },
          { x1: 315, y1: 215, x2: 385, y2: 245, swayAmp: 8, moveAmp: 46, moveAxis: 'y', speed: 1.45, pattern: 'pingpong' },
          { x1: 895, y1: 245, x2: 965, y2: 215, swayAmp: 8, moveAmp: 46, moveAxis: 'y', speed: 1.45, pattern: 'pingpong' },
          { x1: 940, y1: 162, x2: 1020, y2: 162, swayAmp: 8, moveAmp: 56, moveAxis: 'x', speed: 1.3, pattern: 'sine' },
          { x1: 585, y1: 438, x2: 695, y2: 438, swayAmp: 9, moveAmp: 52, moveAxis: 'x', speed: 1.55, pattern: 'pingpong' },
          { x1: 590, y1: 230, x2: 690, y2: 230, swayAmp: 8, moveAmp: 38, moveAxis: 'y', speed: 1.65, pattern: 'sine' }
        ],
        description: 'Unlock all four elemental combo seals across 8 grand crystal bumpers to awaken the Master Spectroscope.'
      }
    ]),

    ACHIEVEMENTS: Object.freeze([
      {
        id: 'first_spectrum',
        title: 'First Spectrum',
        description: 'Complete Level 1: The First Spectrum.',
        color: '#ffbe55'
      },
      {
        id: 'crystal_tactician',
        title: 'Crystal Tactician',
        description: 'Land a multi-rebound (2+ bumpers) elemental lock match.',
        color: '#72e6ff'
      },
      {
        id: 'precision_weaver',
        title: 'Precision Weaver',
        description: 'Complete any chapter with zero mismatches and zero warp hits.',
        color: '#5ce6a0'
      },
      {
        id: 'perfect_attunement',
        title: 'Perfect Attunement',
        description: 'Earn a 3-Star mastery rating on any chapter.',
        color: '#f6df9d'
      },
      {
        id: 'resonance_adept',
        title: 'Resonance Adept',
        description: 'Harmonize all combos in Level 4: Elemental Resonance.',
        color: '#ff5d7a'
      },
      {
        id: 'grand_master',
        title: 'Grand Spectroscope Master',
        description: 'Complete all five chapters and awaken the Grand Spectroscope.',
        color: '#b785ff'
      }
    ])
  });
})(window.LoomSpectroscope = window.LoomSpectroscope || {});
