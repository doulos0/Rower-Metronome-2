# Erg Metronome (Concept2 Rowing Pacer)

A visual rowing metronome built with React, TypeScript, and HTML5 Canvas that animates a stick figure rowing a Concept2 RowErg in proper form across **22–36 SPM**. Designed for high visibility during a workout and installable directly as a standalone offline app (PWA) on Android/Pixel phones and desktop browsers.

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

## Installing on a Pixel / Android Phone

Erg Metronome is configured as an installable **Progressive Web App (PWA)**—no APK sideloading or USB debugging required. It includes an Android adaptive maskable icon, Workbox offline precaching, safe-area standalone layout, and automatic Screen Wake Lock while rowing.

### Steps to Install
1. **Open the deployed HTTPS URL** in **Chrome** on your Pixel / Android phone.
   > **Offline tip:** Make sure to install from a **deployed/production build** (e.g., your deployed app URL or static host) rather than the temporary `vite` dev server so the Workbox service worker precaches the full production bundle for 100% offline / airplane-mode use.
2. Tap the in-app **Install** button in the top-right header, **or** tap Chrome's **⋮** menu → **Install app** (or **Add to Home screen** → **Install**).
3. Confirm when Android prompts to install **Erg Pacer**.
4. Launch **Erg Pacer** from your home screen or app drawer.

### What You Get on Pixel / Android
- **Full-screen standalone mode**: Launches without browser address bars or navigation chrome.
- **100% offline playback**: All kinematics, Canvas rendering, and controls run locally once cached—works in airplane mode or basements without Wi‑Fi.
- **Screen Wake Lock**: Automatically keeps the display awake while the metronome is running and releases it when paused.
- **Portrait & Landscape support**: Automatically adapts layout and safe-area margins when rotating your phone.

### Uninstalling
Long-press the **Erg Pacer** icon on your Pixel home screen or app drawer and tap **Uninstall** (or remove it under **Settings → Apps**).

### Testing the Production PWA Build Locally
```bash
npm run build
npm run preview
```


## Architecture

- [`src/kinematics.ts`](src/kinematics.ts) — Stroke cadence engine, Concept2 geometry, 2-bone IK solver, harmonic-eased sequential rowing kinematics (**Legs → Body → Arms** on drive; **Arms → Body → Legs** on recovery), and flywheel spin physics.
- [`src/ergRenderer.ts`](src/ergRenderer.ts) — HTML5 Canvas 2D renderer for the Concept2 RowErg, stick figure, handle path, and stroke phase bar.
- [`src/App.tsx`](src/App.tsx) — Responsive React UI designed for both landscape desktop monitors and compact phone screens.
- [`src/PWAInstallButton.tsx`](src/PWAInstallButton.tsx) & [`src/usePWAInstall.ts`](src/usePWAInstall.ts) — In-app install prompt (`beforeinstallprompt`) and guided Android/Pixel/iOS install modal.
- [`src/useWakeLock.ts`](src/useWakeLock.ts) — Screen Wake Lock hook keeping the display awake while rowing.

## Build & Typecheck

```bash
npm run lint
npm run build
```
