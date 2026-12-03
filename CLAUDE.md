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
- `pnpm brand`: re-render the raster icons, favicon.ico and the share image into `public/` with a local Chrome (`brand/render.mjs`; add `--screenshots <dev server URL>` for the manifest's install screenshots)
- `pnpm release`: build and upload `dist/` to Cloudflare by hand (CI normally does this)
- Single test file: `pnpm vitest run src/theory/theory.test.ts`
- Single test by name: `pnpm vitest run -t "spells chords correctly"`

Tests are `src/**/*.test.ts`, colocated with the code, and run in the default Node environment (no DOM). Vitest is configured inside `vite.config.ts`.

`tsconfig.app.json` sets `verbatimModuleSyntax`, `erasableSyntaxOnly`, and `allowImportingTsExtensions`: use `import type` for types, no enums or parameter properties, and include the `.ts`/`.tsx` extension in relative imports.

## What Sonitor is

A web app / PWA toolkit for songwriters and musicians: a set of connected widgets that do the hard math and music theory work. The emphasis is on modes, progressions, and previewing unusual chords.

Planned widgets:

- Circle of fifths
- Instrument panel: piano keyboard and guitar neck, with a key finder
- Chords in key, plus a general chord lookup dictionary
- Progression calculator: takes a key and offers a list of progressions, or accepts notation input
- Note frequency finder that accepts intonation (tuning) input

Out of scope: this is not a DAW, and it does not handle lyrics. Song projects (saving a key and progression work together) may come later but are not the current focus; do not build project/persistence features unless asked.

## Tech stack

Vite, TypeScript, React, and raw CSS. Nothing else is assumed.

- No backend and no APIs. Everything computes client-side.
- Raw CSS only: no Tailwind, CSS-in-JS, Sass, or component/UI libraries. The one UI dependency is `@floating-ui/react`, used only inside `src/components/floating.tsx`.
- Must work offline (installable PWA with all assets precached) and must be fast. Treat each new runtime dependency as a cost to justify.

## Deployment

Published at https://sonitor.music as Cloudflare Workers static assets (no Worker script). `.github/workflows/ci.yml` runs lint, tests, and build on every PR and push, and deploys `main` with `wrangler deploy`. `wrangler.jsonc` holds the domain; `public/_headers` holds the security headers (a same-origin-only Content Security Policy) and cache rules. Setup, rollback, and limits are in `DEPLOYING.md`. Anything that would load from another origin must also be allowed in that CSP, but the tech stack rule above (no CDN, no APIs) means it should not be needed.

## Visual design rules

The style is clean techno vector: solid lines and geometric shapes, mostly monochrome.

- Dark mode first and only: light on a dark background. Do not add a light theme or `prefers-color-scheme` switching.
- A 7-step grayscale palette is the whole UI palette: `--gray-0` (darkest, page background) to `--gray-6` (lightest) in `src/styles/tokens.css`, defined in OKLCH. Reference tokens everywhere; no ad hoc color values in component CSS.
- Intent colors are tone scales, not single values: `--intent-select-N`, `--intent-positive-N`, `--intent-caution-N`, `--intent-negative-N` with N from 1 to 6. Step N has the same lightness as `--gray-N`, so a tone can replace a gray at the same step (lower steps for disabled or subdued states). There is no unsuffixed `--intent-select`.
- Places that cannot use CSS variables hardcode sRGB hex equivalents of the tokens: `theme-color` in `index.html`, the manifest colors in `vite.config.ts`, the SVG icons in `public/` (`#0f0e0d` for `--gray-0`, `#a09a96` for `--gray-6`), and the share image source `brand/og.html` (all seven grays and the select tone). Update them if those tokens change, then run `pnpm brand` to re-render the PNGs and `favicon.ico`.
- Sharing metadata (Open Graph, Twitter card, JSON-LD) is in `index.html` and points at `https://sonitor.music/og-image.png`; the share image is a scene of the app drawn under the same rules (solid strokes, select colour only for active things).
- Solid colors are rare and only signal intent (for example selection, error, active note). Never use color as decoration.
- No gradients of any kind. This also rules out gradient-like effects such as soft shadows and glows; use solid fills and strokes.
- The UI font is Share Tech Mono (`--font-ui`), self-hosted through `@fontsource/share-tech-mono` so it works offline. It has a single weight (400) and only Latin glyphs: do not use bold for emphasis (use the gray scale or size), and check that music symbols such as ♯ ♭ ♮ ° ø render acceptably, since they fall back to another font.
- Spacing and sizing sit on an 8px grid. Use the `--space-N` tokens (N × 8px) or `calc(var(--grid) * N)` for margins, padding, gaps, and component dimensions; no off-grid values such as 4px or 12px. Stroke widths (`--stroke` 1px hairlines, `--stroke-bold` 2px, `--stroke-module` 4px for the heavy rule that separates whole modules such as the app header and the instrument panel) are exempt.
- Icons are inline SVG from the registry in `src/components/icons.ts`: Material Symbols, Sharp style, weight 300, optical size 24, unfilled (Apache 2.0). Add one by copying its path data into that file under a name for what it means in the app; the file's header has the steps and the rules for drawing a matching icon when Material Symbols has none. Render with `Icon` or `IconButton` (which is also the icon toggle, via `pressed`) from `src/components/controls.tsx`. Do not add an icon font or an icon package. Some Material Symbols were renamed (for example `push_pin` is now `keep`); an old name can return a 24-unit file that renders as a speck, which a test in `input.test.ts` catches.
- Draw widgets as vectors (SVG), not raster images.

## Architecture

The app shell (`src/App.tsx`) is a header, a work area, and the instrument panel fixed along the bottom. The instrument panel and the Chord reference (`ChordDock`, docked at the right of the work area, collapsible to a strip, `chordDockOpen` setting; it overlays the rack below 900px) are always present. Everything else is a **tool** the user opens in the **rack**, the scrolling centre of the work area. The instrument panel's option row also hosts small always-on readouts (the chord being held, the frequency of the last note). Every `Panel` (`src/components/Panel.tsx`, styled in `src/styles/panel.css`) is a container-query container. The app header is a panel bar of `Group`s for app-wide context: `ScalePicker`, `TempoControl` (the app-wide `bpm` setting, with tap tempo), `TuningControl` (A4 number field plus a preset menu for reference pitch and temperament), `WorkspaceControl`, and Tools (the launcher button, the key finder button, the command palette button).

### The rack (`src/widgets/rack/`, `src/widgets/registry.ts`)

- **`registry.ts` is the one list of tools**: each has an `id` (saved in settings and workspaces, so never rename one), `title`, `icon`, `category` (the launcher's groups: theory, harmony, instruments, time, sound; empty groups are hidden), a one-line `description`, palette `keywords`, and its panel `component`. It also holds the built-in `WORKSPACES`. The launcher, command palette, rack and workspace menu all read it.
- **Adding a tool**: write its panel under `src/widgets/<name>/` (a component that renders a `Panel`), add an icon to `icons.ts` under a `tool<Name>` key, add a row to `TOOLS`, and add its id to any built-in workspace it belongs in. Nothing else needs to know about it. Tool components must not know about the rack.
- **Layout**: `Rack.tsx` lays out the open tools with `Masonry` (`src/components/Masonry.tsx`): columns at least 480px and never more than there are modules, each module under the shortest column, positioned absolutely so it never remounts when it moves. Modules sit edge to edge, divided by the `--stroke-module` rule (full-height rules between columns, a bottom rule under each module except the last in its column), and widen or gain columns when the dock or instruments collapse. After the last module an Add tile opens the launcher; an empty rack shows the catalog itself; below 640px a sticky strip of tool names jumps to each module.
- **Module controls** come from `ModuleContext` (`src/components/ModuleContext.ts`), which the rack provides around each tool and `Panel` reads: a drag handle, the title as a fold button, a fold button, and a menu to move or close. Folded panels keep their body mounted but hidden, so local state survives. Dragging uses HTML drag and drop between modules (drop before or after by pointer half); the menu covers keyboard and touch.
- **State**: the open tools (`rack`, in order), folded tools (`rackCollapsed`) and saved workspaces (`workspaces`) are settings; anything unknown in them is dropped on read (`knownIds`). Every change goes through `actions.ts` (`openTool`, `closeTool`, `moveTool`, `dropTool`, `applyWorkspace`, ...); the list operations are pure in `model.ts`. Overlay visibility (launcher, palette) is in `src/state/ui.ts`.
- **Overlays** float over the rack inside `.app-modules`, never over the instrument panel: the launcher (`Launcher.tsx`), the key finder, and the command palette (`CommandPalette.tsx`, Cmd/Ctrl K). The launcher and key finder share a corner, so opening one closes the other. Stacking uses `--layer-raised` (sticky strip, drop marker) and `--layer-overlay`.
- **Command palette**: named commands (tools, workspaces, fold or close all, find key, dock, instruments, stop all sound) are matched by word starts (`matchesQuery`), and the typed text is also read as a value by `parseIntents` in `commands.ts`: a tempo, a reference pitch, a scale, or a chord (look up in the reference via `lookUpChord`, whose search text lives in `src/widgets/chords/state.ts`, or play). New tools can add commands in `namedCommands`.

- Offline support comes from `vite-plugin-pwa` in `vite.config.ts` (generated Workbox service worker, auto-update, manifest defined inline). Everything the app needs must be a bundled or `public/` asset matched by `workbox.globPatterns`; never load fonts, scripts, or data from a CDN.
- All music theory lives in `src/theory/`, a pure TypeScript library with no React, DOM, or audio imports. Widgets are thin views over it and import from `src/theory/index.ts`. Do not put theory logic in components.
- Widgets are connected through one shared store, `session` in `src/state/session.ts`: the working `scale`, a `chord` to point out, the `tuning`, the `held` notes, the `lastNote` played (which stays after release), and the `selecting` mode with its `selection`. A widget that wants the instruments to show something sets `scale` or `chord`; a widget that wants to know what is being played reads `held`. Do not keep per-widget copies of these.
- State lives in tiny stores outside React (`createStore`/`useStore` in `src/lib/store.ts`) so the audio engine and input code share it with components. `session` is not saved; `settings` (`src/state/settings.ts`: tempo, instrument, volume, octave, toggles, MIDI device) is persisted to `localStorage` and must hold only JSON values. `useStore` selectors must return a stable reference, so select fields directly.

### Playing notes (`src/input/`, `src/audio/`)

The flow is one direction: input source → `player` → audio engine + `session.held`.

- **`input/player.ts` is the only entry point for playing.** Pointer, computer keyboard, and MIDI all call `noteOn(midi, source)` / `noteOff(midi, source)`. It reference counts by source (a note stops when every source has let go), handles the sustain pedal, computes the frequency from `session.tuning`, and publishes `held`. New inputs (for example a widget that auditions a chord) should call it too rather than the engine.
- **`audio/engine.ts`** owns the single `AudioContext`, created on the first user gesture, and follows `settings` for instrument and volume. It is never called from components.
- **`audio/instruments.ts`** is the sound bank list. Sampled instruments play mp3s from `public/soundfonts/<id>/` (one sample every three semitones, A0 to C8, pitch shifted to the exact frequency, which is also how temperaments apply); synth instruments are oscillators. Adding a sampled instrument is a folder of samples plus one line in `INSTRUMENTS`. Samples are CC BY 3.0 (see `public/soundfonts/NOTICE.md`) and are precached by the service worker, so every bank costs offline storage.
- **`input/computerKeyboard.ts`** uses the Ableton layout by physical key (`event.code`). It ignores key presses while a text field has focus or an open drop-down list contains the target (letters jump to options there).
- **`input/midi.ts`** listens to every MIDI input and filters by the bound device per message.

### Tools

- **Scale panel** reads `session.scale`: notes with degree and interval, step pattern, key signature (diatonic modes only), the other modes sharing its notes (chips that set the scale), and the chords on each degree (triads, sevenths, ninths via `diatonicChords`, seven-note scales only) with roman numerals.
- **Circle of fifths** is an SVG (`geometry.ts` has the ring radii and segment paths). It places a scale by its key signature, so only the major scale's modes light up wedges; their seven chords get numerals computed with `chordToRoman` from the scale's own tonic (so modes read correctly), and the tonic chord's wedge is selected. The pitch ring marks scale notes, held notes, and the marked chord for any scale. Clicking a wedge sets a major or minor key and auditions its triad; "Follow key" rotates the circle.
- **Progression builder** stores the progression as roman numerals in the `progression` setting, so it follows the key; `model.ts` resolves it in `harmonyScale(scale)` (the selected scale if it has seven notes, else major on its tonic, else C major), voices it, and builds the add-chord palette (in key, borrowed from the parallel major or minor, secondary dominants). Typed input may mix numerals and chord symbols (`parseMixedProgression`, which converts chords to numerals in the current key). Cards show `harmonicFunction` and notes outside the key; `cadenceOf` names the ending.
- **Timing calculator** follows the header's `bpm` and its own `meter` setting: note values (straight, dotted, triplet) in ms or Hz (click to copy), reverb pre-delay and decay that fill a note, an ms/beats converter with the nearest note value and sample counts, bar lengths and the tempo that fits bars into a time, and varispeed tempo shifts. The arithmetic is `src/theory/tempo.ts`; tempo always counts quarter notes.
- **Tempo is app-wide**: the `bpm` setting, set only in the header. Widgets read it and may offer a button that sets it (the calculator's Set tempo), but do not keep their own tempo.
- **Playback** goes through `src/input/sequencer.ts`, which reads its steps and step length afresh at every step (so edits apply mid-playback), plays through the player with `pick` off, marks the sounding chord as `session.chord`, and clears it on stop. Voicings come from `voiceLead` in `src/theory/voicing.ts`: a bass note from C2 under upper voices that move by the fewest semitones from the previous chord.
- **Modes** (`src/widgets/modes/`) lists the modes of the working seven-note scale (else C major) brightest first (`modesByBrightness`, `degreeChanges` in `src/theory/chordscale.ts`), on the same tonic or as relatives, marking the degree that changes from the mode above.
- **Chord-scale** (`src/widgets/chordscale/`) lists `chordScales` for a chord: scales on its root holding its tones (the perfect fifth is not required), ranked by avoid notes; chord tones keep the chord's spelling; b9 is a tension on dominants.
- **One-chord tools** (Chord-scale, Chord shapes) take their chord from `ChordField` and `useChordChoice` (`src/widgets/chords/`): the typed symbol, else `session.chord`, else a fallback, so they follow whatever is marked.
- **Reharmonize** (`src/widgets/reharm/`) works on a chord of the stored progression with `reharmonize` (`src/theory/reharm.ts`: relatives, colour, borrowed, tritone substitute, approaches placed before) and writes ideas back as numerals.
- **Transpose** (`src/widgets/transpose/`) moves typed chord symbols to a key (`keyInterval`, spelled for the key) or by semitones (`semitoneInterval` plus `plainSpelling`), and finds capo positions for open shapes (`capoOptions`, `soundingKey` in `src/theory/transposition.ts`).
- **Chord shapes** (`src/widgets/shapes/`) draws `chordShapes` (`src/theory/fingering.ts`: a window search over the neck, root or slash bass lowest, fifth optional, at most four fingers with barres, ranked by ease) for the guitar tuning setting as chord boxes (`ChordDiagram.tsx`).
- **Metronome** (`src/widgets/metronome/`) drives `src/input/metronome.ts`, which schedules clicks ahead on the audio clock (`scheduleClick` in the engine) and reads `bpm`, `meter`, `metronomeSubdivision` and `metronomeAccent` at every click. Closing the tool stops it.
- **Tuner** (`src/widgets/tuner/`) opens the microphone through the engine (`openMicrophone`, `closeMicrophone`; the engine still owns the single AudioContext) only when started, runs `detectPitch` (`src/audio/pitch.ts`, YIN, pure and tested) each frame, and names the note with `nearestNote`, which measures against the session tuning's temperament. `public/_headers` allows `microphone=(self)` for it.
- **Frequency** (`src/widgets/frequency/`) converts notes to Hz and back in the session tuning, with period, wavelength (`wavelength`) and the offset from equal temperament, plus a table of every note from octave 0 to 8.
- Shared panel styles in `panel.css`: `.data-table` with `.cell-button` cells, `.control-row`, `.quiet`, and the chord field. Scales and strums play with `auditionSequence` in `audition.ts`.
- **Chord reference** searches with `searchChords` in `search.ts` (a full symbol with root, a bare symbol, or words from a name) and shows one chord's notes, formula, semitones, stacked intervals, other symbols, inversions, its numeral in the working scale, and the major and minor keys containing it (chips that set the scale).
- Both connect through the session: clicking a chord in the scale panel, or the pin button in the reference, sets `session.chord`, which the instruments mark. Hearing a chord or note goes through `src/input/audition.ts` (`auditionChord`, `auditionNote`), which plays via the player with `pick` off so auditions never count as picked notes in selecting mode.

### Selecting mode and the key finder (`src/widgets/finder/`)

- `session.selecting` puts the whole app in a note-picking mode: while it is on, `player.noteOn` toggles the played note's pitch class in `session.selection` (so pointer, typing, and MIDI all pick notes), and the instruments colour picked notes in every octave (`is-selected`) and stops showing the scale (no dimming, tonic marker, or degrees) until selecting ends. Any tool that needs the user to choose notes should reuse this rather than add its own picking.
- The key finder is an overlay over the rack (`.app-modules` in `App.tsx` is the anchor for such overlays; they must not cover the instrument panel). Its button toggles `selecting`; `search.ts` ranks `findScales` results (exact matches, then scales whose tonic was picked); choosing a result sets `session.scale` and closes the popover.

### Instrument panel (`src/widgets/instrument/`)

- `Instrument.tsx` shows a piano (`Piano.tsx`), a guitar neck (`Fretboard.tsx`), or both stacked, per the `instrumentView` setting; the header's View and Guitar groups choose. A button beside the Instrument title collapses both (`instrumentCollapsed`, saved); only the drawings unmount, so the option row, readouts, typing, and MIDI keep working.
- **Both views share `hooks.ts`.** `useNoteLooks()` reads the session and settings once and describes any MIDI note (pressed, selected, in or out of the shown scale, tonic, chord tone or root, degree, name); `usePointerNotes()` turns pointers on any SVG whose playable shapes carry `data-midi` into `noteOn`/`noteOff` (multi-touch, glissando). A new instrument view should use both rather than read the session itself, so every view marks notes identically. Notes are matched by MIDI number, so a note held anywhere lights every place it appears on the neck.
- `pianoLayout.ts` fits as many whole octaves (C to C, at most C1 to C8) as the width allows, centred on the `octave` setting. Key appearance is driven by classes on each key group: `is-pressed`, `is-selected`, `is-out` (dim display), or `is-lit`/`is-unlit` (fill display), plus `.key-marker` shapes for the tonic and chord tones and `.key-degree` text. Colours are in `instrument.css`.
- `fretboardLayout.ts` lays out the neck: lowest string at the bottom, an open-string column left of the nut, evenly spaced frets (5 to 24, as many as fit). Each spot gets the same state classes (`is-scale`, `is-out`, `is-tonic`, `is-pressed`, `is-selected`) on a marker, chord tones get a ring; colours are in `fretboard.css`, where scale rules use `:where()` so held and picked colours always win.
- The guitar tuning is the `guitarTuning` setting, stored as text (`"E2 A2 D3 G3 B3 E4"`, lowest first); `useGuitarTuning()` parses it with a fallback to standard. Presets and the pure edit helpers (`retuneString`, `addString`, `removeString`, 4 to 9 strings) are in `src/theory/guitar.ts`; `GuitarControls.tsx` has the preset drop-down and the custom tuning dialog.
- Floating elements come from `src/components/floating.tsx` (styled in `src/styles/floating.css`): `Tooltip` for descriptions (never the native `title` attribute; the whole app is wrapped in one `TooltipGroup` so neighbouring tooltips open instantly), `Popover` for panels anchored to a button, and `Dialog` for modals. They render in a portal, so option rows that scroll do not clip them. Stacking uses the `--layer-*` tokens: anything anchored to a control (`--layer-floating`) sits above dialogs (`--layer-dialog`), since controls can live inside a dialog; never hard-code a z-index. `IconButton`, `Toggle` (via `description`), `Switch`, and `Select` already show their label as a tooltip.
- Drop-downs come from `src/components/dropdown.tsx` (styled in `src/styles/dropdown.css`); never use a native `<select>`. `Select` is the everyday form; `Dropdown` is the engine behind it for custom buttons (see `TuningControl`). Options take a `label` and an optional `detail` (what a preset sets, a scale's degrees), and can be grouped into captioned sections. List values are content and are not upper-cased, so flats stay readable.
- Shared option-row controls (buttons, borderless icon buttons, drop-downs, sliders, the slide `Switch`, and `Group`) live in `src/components/controls.tsx` and `src/styles/controls.css`; reuse them in other widgets' headers. Option rows follow a hardware front panel: wrap related controls in a `Group`, which prints a tiny caption above them and draws a hairline divider, rather than putting captions inline. Controls that cannot be used yet are shown disabled, never hidden, so the panel's layout does not shift.

### Theory library (`src/theory/`)

The header comment of `index.ts` lists the modules in dependency order (note, interval, scale, chord, key, roman, progression, frequency, guitar, voicing, tempo, chordscale, transposition, reharm, fingering). Things that are not obvious from any single file:

- **Spelling is preserved everywhere.** A `Note` is letter + `alter` + optional `octave`; an `Interval` is `steps` (letters spanned) + `semitones`. F# and Gb are different notes. Every spelled note is produced by `transpose` in `interval.ts`; do not build note names from pitch numbers except through `chromaToNote`/`midiToNote`, which are only for input that has no spelling (a keyboard key, a detected frequency).
- **One table drives the staff layout.** `naturalSemitones` in `note.ts` is the only place the whole/half step pattern is written; MIDI numbers, interval sizes, transposition, and roman numerals all call it.
- **Scales and chords are data.** A `ScaleType` or `ChordType` is a named interval list defined in one table (`FAMILIES` in `scale.ts`, `TABLE` in `chord.ts`). Add a scale or chord by adding a row. Modes are computed by rotating a parent scale, never written out.
- **Pitch content is a 12-bit mask** (`chromaMask`, `rotateMask`, `maskContains`). Chord identification and the key finder (`identifyChords`, `findScales`) compare masks, so two chord types must never share the same pitch content; a test enforces this.
- **A key is a `Scale`**; there is no separate key type. `keySignature`, `diatonicChords`, and `circleOfFifths` in `key.ts` all work on scales, so they work on modes too.
- **Roman numerals are relative to the major scale** regardless of mode: the third degree of C minor is `bIII`. A `RomanChord` is an interval above the tonic plus a chord type.
- **Naming:** `parseX(text)` returns `undefined` on bad input (use for user input), `toX(text)` throws (use for literals and tests), `formatX` writes text, `findX` is a lookup that may be empty. Both parser flavours come from one implementation via `strict` in `util.ts`.
- **Text output defaults to ASCII accidentals** (`#`, `b`) because the UI font has no ♯/♭ glyphs; pass `'unicode'` to the `format*` functions to opt in.
- **Tuning is never hardcoded.** In the app, `session.tuning` is derived by `src/state/tuning.ts` from the saved `a4` and `temperament` settings and the selected scale's tonic (C with no scale); do not set it directly. Frequency functions take a `Tuning` (A4 reference, temperament ratio table, tonic chroma). A4 keeps the reference pitch in every temperament.
- Tests are in `theory.test.ts`, written as text comparisons (`'C# E G B'`) so failures read as music. Keep comments in this library at the current level: a block comment explaining the idea at the top of each file and section, and inline comments where the arithmetic is not self-evident.
