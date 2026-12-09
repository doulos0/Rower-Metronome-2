import { useCallback, useEffect, useRef, useState } from 'react';
import { paintErgScene, paintPhaseBar } from './ergRenderer';
import {
  DEFAULT_SPM,
  MAX_SPM,
  MIN_SPM,
  MetronomeEngine,
  StrokePhase,
  SubPhase,
  Vec2f,
  strokePhaseLabel,
  subPhaseLabel,
} from './kinematics';
import { PWAInstallButton } from './PWAInstallButton';
import { useWakeLock } from './useWakeLock';

const PRESET_SPMS = [22, 24, 26, 28, 30, 32, 34, 36];

function formatElapsed(secs: number): string {
  const total = Math.floor(secs);
  const mins = Math.floor(total / 60);
  const remSecs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(remSecs).padStart(2, '0')}`;
}

interface HudState {
  phase: StrokePhase;
  subPhase: SubPhase;
  strokeCount: number;
  elapsedWholeSecs: number;
}

export default function App() {
  const engineRef = useRef<MetronomeEngine | null>(null);
  if (engineRef.current === null) {
    engineRef.current = new MetronomeEngine();
  }

  const cachedPathRef = useRef<{ spm: number; points: Vec2f[] }>({
    spm: DEFAULT_SPM,
    points: engineRef.current.sampleHandlePath(64),
  });

  const sceneCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneContainerRef = useRef<HTMLDivElement | null>(null);
  const barCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const barContainerRef = useRef<HTMLDivElement | null>(null);

  const [spm, setSpmState] = useState<number>(DEFAULT_SPM);
  const [running, setRunningState] = useState<boolean>(true);
  const [showHandlePath, setShowHandlePath] = useState<boolean>(true);
  const showHandlePathRef = useRef<boolean>(true);

  // Keep Android/Pixel screen awake during active workouts
  useWakeLock(running);

  const [hud, setHud] = useState<HudState>(() => {
    const pose = engineRef.current!.currentPose();
    return {
      phase: pose.kinematics.phase,
      subPhase: pose.kinematics.subPhase,
      strokeCount: 0,
      elapsedWholeSecs: 0,
    };
  });

  const drawFrame = useCallback(() => {
    const engine = engineRef.current!;
    const pose = engine.currentPose();

    if (Math.abs(cachedPathRef.current.spm - engine.spm) > 0.01) {
      cachedPathRef.current = {
        spm: engine.spm,
        points: engine.sampleHandlePath(64),
      };
    }

    const sceneCanvas = sceneCanvasRef.current;
    if (sceneCanvas) {
      const ctx = sceneCanvas.getContext('2d');
      if (ctx) {
        const dpr = window.devicePixelRatio || 1;
        const cssW = sceneCanvas.width / dpr;
        const cssH = sceneCanvas.height / dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        paintErgScene(
          ctx,
          cssW,
          cssH,
          engine,
          pose,
          showHandlePathRef.current ? cachedPathRef.current.points : null,
        );
      }
    }

    const barCanvas = barCanvasRef.current;
    if (barCanvas) {
      const ctx = barCanvas.getContext('2d');
      if (ctx) {
        const dpr = window.devicePixelRatio || 1;
        const cssW = barCanvas.width / dpr;
        const cssH = barCanvas.height / dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        paintPhaseBar(
          ctx,
          cssW,
          cssH,
          engine.phase,
          pose.kinematics.driveFraction,
          pose.catchPulse,
        );
      }
    }

    const wholeSecs = Math.floor(engine.elapsedSecs);
    setHud((prev) => {
      if (
        prev.phase === pose.kinematics.phase &&
        prev.subPhase === pose.kinematics.subPhase &&
        prev.strokeCount === engine.strokeCount &&
        prev.elapsedWholeSecs === wholeSecs
      ) {
        return prev;
      }
      return {
        phase: pose.kinematics.phase,
        subPhase: pose.kinematics.subPhase,
        strokeCount: engine.strokeCount,
        elapsedWholeSecs: wholeSecs,
      };
    });
  }, []);

  const applySpm = useCallback(
    (nextSpm: number) => {
      const engine = engineRef.current!;
      engine.setSpm(nextSpm);
      setSpmState(engine.spm);
      drawFrame();
    },
    [drawFrame],
  );

  const stepSpm = useCallback(
    (delta: number) => {
      const engine = engineRef.current!;
      engine.adjustSpm(delta);
      setSpmState(engine.spm);
      drawFrame();
    },
    [drawFrame],
  );

  const toggleRunning = useCallback(() => {
    const engine = engineRef.current!;
    engine.running = !engine.running;
    setRunningState(engine.running);
    drawFrame();
  }, [drawFrame]);

  const handleReset = useCallback(() => {
    const engine = engineRef.current!;
    engine.reset();
    drawFrame();
  }, [drawFrame]);

  const toggleHandlePath = useCallback(() => {
    setShowHandlePath((prev) => {
      const next = !prev;
      showHandlePathRef.current = next;
      return next;
    });
  }, []);

  // Redraw immediately when path toggle changes (important while paused)
  useEffect(() => {
    drawFrame();
  }, [showHandlePath, drawFrame]);

  // Keep both canvases crisp on container resize / DPR changes
  useEffect(() => {
    const syncCanvasSize = (
      container: HTMLDivElement | null,
      canvas: HTMLCanvasElement | null,
    ) => {
      if (!container || !canvas) return;
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const handleResize = () => {
      syncCanvasSize(sceneContainerRef.current, sceneCanvasRef.current);
      syncCanvasSize(barContainerRef.current, barCanvasRef.current);
      drawFrame();
    };

    handleResize();

    const observer = new ResizeObserver(handleResize);
    if (sceneContainerRef.current) observer.observe(sceneContainerRef.current);
    if (barContainerRef.current) observer.observe(barContainerRef.current);
    window.addEventListener('resize', handleResize);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [drawFrame]);

  // Main requestAnimationFrame metronome loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const engine = engineRef.current!;
      if (engine.running) {
        engine.advance(dt);
        drawFrame();
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [drawFrame]);

  // Keyboard shortcuts matching desktop app: Space, Arrow keys / +/-, R
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isSliderFocused =
        document.activeElement instanceof HTMLInputElement &&
        document.activeElement.type === 'range';

      if (e.code === 'Space') {
        e.preventDefault();
        toggleRunning();
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
        return;
      }

      if (
        e.key === '+' ||
        e.key === '=' ||
        (!isSliderFocused && (e.key === 'ArrowUp' || e.key === 'ArrowRight'))
      ) {
        e.preventDefault();
        stepSpm(1);
        return;
      }

      if (
        e.key === '-' ||
        e.key === '_' ||
        (!isSliderFocused && (e.key === 'ArrowDown' || e.key === 'ArrowLeft'))
      ) {
        e.preventDefault();
        stepSpm(-1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleRunning, handleReset, stepSpm]);

  const driveFraction = MetronomeEngine.driveFractionForSpm(spm);
  const recoveryRatio = ((1.0 - driveFraction) / driveFraction).toFixed(1);
  const isDrive = hud.phase === StrokePhase.Drive;
  const elapsedFormatted = formatElapsed(hud.elapsedWholeSecs);

  return (
    <main className="safe-area-shell flex h-dvh w-screen flex-col bg-[#101318] text-white select-none">
      {/* 1. Top Telemetry & Phase Header */}
      <header className="flex shrink-0 items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center">
          {/* Big SPM readout */}
          <div className="flex items-center gap-1.5 min-[560px]:gap-2">
            <span className="text-[40px] leading-none font-bold tracking-tight text-white tabular-nums min-[440px]:text-[46px] min-[560px]:text-[56px]">
              {spm.toFixed(0)}
            </span>
            <div className="flex flex-col pt-0.5 min-[560px]:pt-2">
              <span className="text-[14px] leading-tight font-bold text-[#9ca8ba] min-[440px]:text-[16px] min-[560px]:text-[20px]">
                SPM
              </span>
              <span className="text-[12px] leading-tight text-[#707c8e] tabular-nums min-[440px]:text-[13px]">
                1 : {recoveryRatio}
              </span>
            </div>
          </div>

          {/* Phase badge & active form cue */}
          <div
            className={`ml-2 flex min-w-[96px] flex-col rounded-[10px] border-[1.5px] px-[10px] py-[5px] min-[440px]:ml-3 min-[440px]:min-w-[114px] min-[440px]:px-[12px] min-[440px]:py-[6px] min-[560px]:ml-7 min-[560px]:min-w-[148px] min-[560px]:px-[14px] ${
              isDrive
                ? 'border-[#00e298] bg-[#00e298]/[0.11]'
                : 'border-[#529eff] bg-[#529eff]/[0.11]'
            }`}
          >
            <span
              className={`text-[16px] leading-tight font-bold min-[440px]:text-[19px] min-[560px]:text-[24px] ${
                isDrive ? 'text-[#00e298]' : 'text-[#529eff]'
              }`}
            >
              {strokePhaseLabel(hud.phase)}
            </span>
            <span className="text-[11px] leading-tight font-bold text-[#c8d4e4] min-[440px]:text-[12px]">
              {subPhaseLabel(hud.subPhase)}
            </span>
          </div>
        </div>

        {/* Right-aligned session counters, install action & guide toggle */}
        <div className="flex shrink-0 items-center gap-1.5 min-[560px]:gap-3">
          <div className="hidden flex-col items-end min-[560px]:flex">
            <span className="text-[15px] text-[#b4c0d2] tabular-nums">
              {elapsedFormatted} &nbsp;•&nbsp; {hud.strokeCount} strokes
            </span>
            <span className="text-[11.5px] text-[#647082]">
              Space: Pause &nbsp;•&nbsp; ↑/↓: SPM &nbsp;•&nbsp; R: Reset
            </span>
          </div>

          <PWAInstallButton />

          <button
            type="button"
            onClick={toggleHandlePath}
            className={`h-[34px] w-[70px] shrink-0 cursor-pointer rounded-[8px] bg-[#1c212a] text-[12px] font-medium transition-colors hover:bg-[#252c38] min-[440px]:w-[78px] min-[440px]:text-[13px] min-[560px]:w-[84px] ${
              showHandlePath ? 'text-[#d2e0f0]' : 'text-[#788496]'
            }`}
          >
            {showHandlePath ? 'Path: ON' : 'Path: OFF'}
          </button>
        </div>
      </header>

      {/* 2. Concept2 + Stick Figure Canvas */}
      <div
        ref={sceneContainerRef}
        className="relative mt-[6px] min-h-[170px] w-full flex-1 overflow-hidden"
      >
        <canvas
          ref={sceneCanvasRef}
          className="block h-full w-full"
          aria-label="Animated Concept2 rowing machine and stick-figure rower"
        />
      </div>

      {/* 3. Stroke Phase Progress Bar */}
      <div ref={barContainerRef} className="h-[22px] w-full shrink-0">
        <canvas
          ref={barCanvasRef}
          className="block h-full w-full"
          aria-label="Stroke cycle drive and recovery progress bar"
        />
      </div>

      {/* Compact session counters */}
      <div className="mt-1 flex shrink-0 items-center min-[560px]:hidden">
        <span className="text-[14px] text-[#a5b2c4] tabular-nums">
          {elapsedFormatted} &nbsp;•&nbsp; {hud.strokeCount} strokes
        </span>
      </div>

      {/* 4. Quick SPM Preset Buttons (2x4 on compact, 1x8 on desktop) */}
      <div className="mt-2 grid shrink-0 grid-cols-4 gap-2 min-[560px]:grid-cols-8">
        {PRESET_SPMS.map((preset) => {
          const active = Math.abs(spm - preset) < 0.5;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => applySpm(preset)}
              className={`h-[46px] cursor-pointer rounded-[10px] text-[18px] font-bold transition-colors min-[560px]:h-[36px] min-[560px]:text-[16px] ${
                active
                  ? 'bg-[#00e298] text-[#0c1216]'
                  : 'bg-[#1e242e] text-[#c8d2e2] hover:bg-[#272f3c]'
              }`}
            >
              {preset}
            </button>
          );
        })}
      </div>

      {/* 5. Primary Controls (Large Tap Targets for Desktop & Phone) */}
      <div className="mt-[10px] flex shrink-0 flex-col gap-[10px] min-[560px]:flex-row min-[560px]:items-center">
        {/* Stepper + Slider Row */}
        <div className="flex flex-1 items-center gap-[10px]">
          <button
            type="button"
            onClick={() => stepSpm(-1)}
            disabled={spm <= MIN_SPM}
            className="h-[52px] w-[64px] shrink-0 cursor-pointer rounded-[10px] bg-[#262d3a] text-[22px] font-bold text-white transition-colors hover:bg-[#313a4b] disabled:cursor-not-allowed disabled:opacity-45 min-[560px]:h-[50px] min-[560px]:w-[58px]"
            aria-label="Decrease SPM by 1"
          >
            -1
          </button>

          <input
            type="range"
            min={MIN_SPM}
            max={MAX_SPM}
            step={1}
            value={spm}
            onChange={(e) => applySpm(Number(e.target.value))}
            className="erg-slider h-[36px] min-w-[80px] flex-1"
            aria-label="Stroke rate in strokes per minute"
          />

          <button
            type="button"
            onClick={() => stepSpm(1)}
            disabled={spm >= MAX_SPM}
            className="h-[52px] w-[64px] shrink-0 cursor-pointer rounded-[10px] bg-[#262d3a] text-[22px] font-bold text-white transition-colors hover:bg-[#313a4b] disabled:cursor-not-allowed disabled:opacity-45 min-[560px]:h-[50px] min-[560px]:w-[58px]"
            aria-label="Increase SPM by 1"
          >
            +1
          </button>
        </div>

        {/* Start/Pause + Reset Row */}
        <div className="flex shrink-0 items-center gap-[10px]">
          <button
            type="button"
            onClick={toggleRunning}
            className={`h-[56px] flex-[64] cursor-pointer rounded-[12px] text-[20px] font-bold transition-colors min-[560px]:h-[50px] min-[560px]:w-[104px] min-[560px]:flex-none min-[560px]:rounded-[10px] min-[560px]:text-[18px] ${
              running
                ? 'bg-[#eba834] text-[#101216] hover:bg-[#f2b64d]'
                : 'bg-[#00e298] text-[#0c1216] hover:bg-[#19f0a8]'
            }`}
          >
            {running ? 'PAUSE' : 'START'}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="h-[56px] flex-[36] cursor-pointer rounded-[12px] bg-[#262d3a] text-[17px] font-bold text-[#cdd6e4] transition-colors hover:bg-[#313a4b] min-[560px]:h-[50px] min-[560px]:w-[76px] min-[560px]:flex-none min-[560px]:rounded-[10px] min-[560px]:text-[15px]"
          >
            RESET
          </button>
        </div>
      </div>
    </main>
  );
}
