# Erg Metronome (Concept2 Rowing Pacer)

A visual rowing metronome built with React, TypeScript, and HTML5 Canvas that animates a stick figure rowing a Concept2 RowErg in proper form across **22–36 SPM**. Designed for high visibility during a workout on desktop and mobile screens.

## Running Locally

```bash
npm install
npm run dev
```

The development server runs on `http://0.0.0.0:3000`.

### Controls
- **Preset buttons (`22`–`36`)**, **`-1` / `+1`**, or **slider**: Adjust stroke rate between 22 and 36 SPM.
- **`START` / `PAUSE`** (or `Space`): Pause or resume the metronome.
- **`RESET`** (or `R`): Reset stroke phase to the Catch and zero the stroke counter/timer.
- **`↑` / `→` / `+`** and **`↓` / `←` / `-`**: Step SPM up or down by 1.
- **`Path: ON/OFF`**: Toggle the elliptical handle-path reference dots.

## Architecture

- [`src/kinematics.ts`](src/kinematics.ts) — Stroke cadence engine, Concept2 geometry, 2-bone IK solver, sequential rowing kinematics (**Legs → Body → Arms** on drive; **Arms → Body → Legs** on recovery), and flywheel spin physics.
- [`src/ergRenderer.ts`](src/ergRenderer.ts) — HTML5 Canvas 2D renderer for the Concept2 RowErg, stick figure, handle path, and stroke phase bar.
- [`src/App.tsx`](src/App.tsx) — Responsive React UI designed for both landscape desktop monitors and compact phone screens.

## Build & Typecheck

```bash
npm run lint
npm run build
```
