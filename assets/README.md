# Loom Spectroscope — Assets Directory

Organized asset structure for the 2D HTML5 Canvas adventure puzzle game **Loom Spectroscope**.

## Directory Layout

- `images/` — Vector emblems, UI crests, spritesheets, and decorative decals (`.svg`, `.png`, `.webp`).
- `audio/` — Ambient weaving-loft soundscapes, loom shuttle foley, and harmonic prism chimes (`.ogg`, `.mp3`, `.wav`).
- `data/` — Level definitions, spectral wavelength tables, and narrative codex entries (`.json`).
- `fonts/` — Custom display and serif webfont files (`.woff2`) when bundled locally.

> **Note:** The foundational build renders the fantasy weaving loft background and harmonic audio procedurally via HTML5 Canvas 2D and Web Audio API, while preloading vector emblems from `images/` with graceful fallbacks so the game runs cleanly both over `http(s)://` and local `file://`.
