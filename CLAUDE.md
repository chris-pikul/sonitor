# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

The package manager is pnpm (`pnpm-lock.yaml`). Do not use npm or yarn; they would write a second lockfile.

- `pnpm dev`: start the Vite dev server (the service worker is not active in dev)
- `pnpm build`: typecheck, then build to `dist/` including the service worker and manifest
- `pnpm preview`: serve the production build; use this to test offline/PWA behavior
- `pnpm lint`: oxlint (config in `.oxlintrc.json`)
- `pnpm typecheck`: `tsc -b`
- `pnpm test`: run all tests once with Vitest
- `pnpm test:watch`: Vitest in watch mode
- Single test file: `pnpm vitest run src/theory/theory.test.ts`
- Single test by name: `pnpm vitest run -t "spells chords correctly"`

Tests are `src/**/*.test.ts`, colocated with the code, and run in the default Node environment (no DOM). Vitest is configured inside `vite.config.ts`.

`tsconfig.app.json` sets `verbatimModuleSyntax`, `erasableSyntaxOnly`, and `allowImportingTsExtensions`: use `import type` for types, no enums or parameter properties, and include the `.ts`/`.tsx` extension in relative imports.

## What Sonitor is

A web app / PWA toolkit for songwriters and musicians: a set of connected widgets that do the hard math and music theory work. The emphasis is on modes, progressions, and previewing unusual chords.

Planned widgets:

- Circle of fifths
- Keyboard with key finder
- Chords in key, plus a general chord lookup dictionary
- Progression calculator: takes a key and offers a list of progressions, or accepts notation input
- Note frequency finder that accepts intonation (tuning) input

Out of scope: this is not a DAW, and it does not handle lyrics. Song projects (saving a key and progression work together) may come later but are not the current focus; do not build project/persistence features unless asked.

## Tech stack

Vite, TypeScript, React, and raw CSS. Nothing else is assumed.

- No backend and no APIs. Everything computes client-side.
- Raw CSS only: no Tailwind, CSS-in-JS, Sass, or component/UI libraries.
- Must work offline (installable PWA with all assets precached) and must be fast. Treat each new runtime dependency as a cost to justify.

## Visual design rules

The style is clean techno vector: solid lines and geometric shapes, mostly monochrome.

- Dark mode first and only: light on a dark background. Do not add a light theme or `prefers-color-scheme` switching.
- A 7-step grayscale palette is the whole UI palette: `--gray-0` (darkest, page background) to `--gray-6` (lightest) in `src/styles/tokens.css`, defined in OKLCH. Reference tokens everywhere; no ad hoc color values in component CSS.
- Intent colors are tone scales, not single values: `--intent-select-N`, `--intent-positive-N`, `--intent-caution-N`, `--intent-negative-N` with N from 1 to 6. Step N has the same lightness as `--gray-N`, so a tone can replace a gray at the same step (lower steps for disabled or subdued states). There is no unsuffixed `--intent-select`.
- Places that cannot use CSS variables hardcode sRGB hex equivalents of the tokens: `theme-color` in `index.html`, the manifest colors in `vite.config.ts`, and the icons in `public/` (`#0f0e0d` for `--gray-0`, `#a09a96` for `--gray-6`). Update them if those tokens change.
- Solid colors are rare and only signal intent (for example selection, error, active note). Never use color as decoration.
- No gradients of any kind. This also rules out gradient-like effects such as soft shadows and glows; use solid fills and strokes.
- The UI font is Share Tech Mono (`--font-ui`), self-hosted through `@fontsource/share-tech-mono` so it works offline. It has a single weight (400) and only Latin glyphs: do not use bold for emphasis (use the gray scale or size), and check that music symbols such as ♯ ♭ ♮ ° ø render acceptably, since they fall back to another font.
- Spacing and sizing sit on an 8px grid. Use the `--space-N` tokens (N × 8px) or `calc(var(--grid) * N)` for margins, padding, gaps, and component dimensions; no off-grid values such as 4px or 12px. Stroke widths (`--stroke`, `--stroke-bold`) are exempt.
- Draw widgets as vectors (SVG), not raster images.

## Architecture

The app shell (`src/App.tsx`) and the theory library exist; no widgets yet. The points about widgets below are the intended shape.

- Offline support comes from `vite-plugin-pwa` in `vite.config.ts` (generated Workbox service worker, auto-update, manifest defined inline). Everything the app needs must be a bundled or `public/` asset matched by `workbox.globPatterns`; never load fonts, scripts, or data from a CDN.
- All music theory lives in `src/theory/`, a pure TypeScript library with no React, DOM, or audio imports. Widgets are thin views over it and import from `src/theory/index.ts`. Do not put theory logic in components.
- The widgets are meant to be connected: choosing a key in one (circle of fifths, key finder) should drive the others (chords in key, progressions). Shared musical context such as key, mode, and tuning reference belongs in one shared state, not in per-widget copies.

### Theory library (`src/theory/`)

The header comment of `index.ts` lists the modules in dependency order (note, interval, scale, chord, key, roman, progression, frequency). Things that are not obvious from any single file:

- **Spelling is preserved everywhere.** A `Note` is letter + `alter` + optional `octave`; an `Interval` is `steps` (letters spanned) + `semitones`. F# and Gb are different notes. Every spelled note is produced by `transpose` in `interval.ts`; do not build note names from pitch numbers except through `chromaToNote`/`midiToNote`, which are only for input that has no spelling (a keyboard key, a detected frequency).
- **One table drives the staff layout.** `naturalSemitones` in `note.ts` is the only place the whole/half step pattern is written; MIDI numbers, interval sizes, transposition, and roman numerals all call it.
- **Scales and chords are data.** A `ScaleType` or `ChordType` is a named interval list defined in one table (`FAMILIES` in `scale.ts`, `TABLE` in `chord.ts`). Add a scale or chord by adding a row. Modes are computed by rotating a parent scale, never written out.
- **Pitch content is a 12-bit mask** (`chromaMask`, `rotateMask`, `maskContains`). Chord identification and the key finder (`identifyChords`, `findScales`) compare masks, so two chord types must never share the same pitch content; a test enforces this.
- **A key is a `Scale`**; there is no separate key type. `keySignature`, `diatonicChords`, and `circleOfFifths` in `key.ts` all work on scales, so they work on modes too.
- **Roman numerals are relative to the major scale** regardless of mode: the third degree of C minor is `bIII`. A `RomanChord` is an interval above the tonic plus a chord type.
- **Naming:** `parseX(text)` returns `undefined` on bad input (use for user input), `toX(text)` throws (use for literals and tests), `formatX` writes text, `findX` is a lookup that may be empty. Both parser flavours come from one implementation via `strict` in `util.ts`.
- **Text output defaults to ASCII accidentals** (`#`, `b`) because the UI font has no ♯/♭ glyphs; pass `'unicode'` to the `format*` functions to opt in.
- **Tuning is never hardcoded.** Frequency functions take a `Tuning` (A4 reference, temperament ratio table, tonic chroma). A4 keeps the reference pitch in every temperament.
- Tests are in `theory.test.ts`, written as text comparisons (`'C# E G B'`) so failures read as music. Keep comments in this library at the current level: a block comment explaining the idea at the top of each file and section, and inline comments where the arithmetic is not self-evident.
