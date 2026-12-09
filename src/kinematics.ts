export const MIN_SPM = 22.0;
export const MAX_SPM = 36.0;
export const DEFAULT_SPM = 24.0;

/**
 * 2D point in Concept2 erg-space coordinates (1.0 unit ≈ 1 cm).
 * Origin `(0, 0)` is centered horizontally on the machine at the top of the monorail.
 * `+x` points right (toward the flywheel), `-y` points up.
 */
export interface Vec2f {
  x: number;
  y: number;
}

export function vec2(x: number, y: number): Vec2f {
  return { x, y };
}

export function vecSub(a: Vec2f, b: Vec2f): Vec2f {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function vecAdd(a: Vec2f, b: Vec2f): Vec2f {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function vecScale(v: Vec2f, s: number): Vec2f {
  return { x: v.x * s, y: v.y * s };
}

export function vecLength(v: Vec2f): number {
  return Math.hypot(v.x, v.y);
}

export function vecDistance(a: Vec2f, b: Vec2f): number {
  return vecLength(vecSub(a, b));
}

/** Fixed Concept2 RowErg (Model D) geometry in erg-space units (~cm). */
export interface ErgGeometry {
  railLeftX: number;
  railRightX: number;
  railY: number;
  floorY: number;
  flywheelCenter: Vec2f;
  flywheelRadius: number;
  chainExit: Vec2f;
  pm5Base: Vec2f;
  pm5Top: Vec2f;
  footAnkle: Vec2f;
  footHeel: Vec2f;
  footToe: Vec2f;
  seatCatchX: number;
  seatFinishX: number;
}

export function defaultErgGeometry(): ErgGeometry {
  const footAnkle = vec2(20.0, 10.0);
  return {
    railLeftX: -120.0,
    railRightX: 56.0,
    railY: 0.0,
    floorY: 36.0,
    flywheelCenter: vec2(98.0, -10.0),
    flywheelRadius: 23.0,
    chainExit: vec2(76.0, -27.0),
    pm5Base: vec2(75.0, -27.0),
    pm5Top: vec2(62.0, -66.0),
    footAnkle,
    footHeel: vec2(13.0, 17.0),
    footToe: vec2(29.0, -3.0),
    // Seat positions tuned for vertical shins at catch and flat legs with tiny athletic micro-bend at finish.
    seatCatchX: footAnkle.x - 35.5,
    seatFinishX: footAnkle.x - 84.0,
  };
}

export enum StrokePhase {
  Drive = 'Drive',
  Recovery = 'Recovery',
}

export function strokePhaseLabel(phase: StrokePhase): string {
  return phase === StrokePhase.Drive ? 'DRIVE' : 'RECOVERY';
}

export enum SubPhase {
  DriveLegs = 'DriveLegs',
  DriveBody = 'DriveBody',
  DriveArms = 'DriveArms',
  RecoveryArms = 'RecoveryArms',
  RecoveryBody = 'RecoveryBody',
  RecoveryLegs = 'RecoveryLegs',
}

export function subPhaseLabel(subPhase: SubPhase): string {
  switch (subPhase) {
    case SubPhase.DriveLegs:
      return 'LEGS';
    case SubPhase.DriveBody:
      return 'BODY';
    case SubPhase.DriveArms:
      return 'ARMS';
    case SubPhase.RecoveryArms:
      return 'ARMS AWAY';
    case SubPhase.RecoveryBody:
      return 'BODY OVER';
    case SubPhase.RecoveryLegs:
      return 'SLIDE UP';
  }
}

/** Normalized joint progression values for a single instant in the stroke. */
export interface StrokeKinematics {
  /** 0.0 = compressed at catch (vertical shins), 1.0 = extended at finish. */
  legs: number;
  /** 0.0 = hinged forward (~1 o'clock), 1.0 = leaned back (~11 o'clock). */
  body: number;
  /** 0.0 = arms fully straight, 1.0 = handle drawn to lower ribs. */
  arms: number;
  /** Fraction of the full stroke spent on the drive (~0.33 at 22 SPM -> ~0.41 at 36 SPM). */
  driveFraction: number;
  /** Progress within the current phase (0.0..=1.0). */
  phaseProgress: number;
  phase: StrokePhase;
  subPhase: SubPhase;
}

/** Solved stick-figure skeleton & erg moving parts in erg-space coordinates. */
export interface RowerPose {
  seatX: number;
  hip: Vec2f;
  knee: Vec2f;
  foot: Vec2f;
  shoulder: Vec2f;
  neck: Vec2f;
  head: Vec2f;
  headRadius: number;
  elbow: Vec2f;
  handle: Vec2f;
  kinematics: StrokeKinematics;
  /** Normalized intensity (0..1) of the catch beat pulse right after phase wraps to 0. */
  catchPulse: number;
}

export function clamp(x: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, x));
}

export function remEuclid(a: number, b: number): number {
  return ((a % b) + b) % b;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

/** Quintic C2-continuous easing (zero velocity and zero acceleration at endpoints). */
export function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

/**
 * Harmonic-blended ease for organic human limb motion:
 * combines sine-bell smoothness (low peak velocity/acceleration) with quintic soft entry/exit.
 */
export function naturalEase(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  const sine = 0.5 - 0.5 * Math.cos(Math.PI * t);
  const quintic = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  return 0.65 * sine + 0.35 * quintic;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * 2-bone inverse kinematics solver in 2D screen/erg coordinates (`+y` down).
 * `bendDir = -1.0` bends upward (knee), `+1.0` bends downward/back (elbow).
 */
export function solve2BoneIk(
  root: Vec2f,
  target: Vec2f,
  l1: number,
  l2: number,
  bendDir: number,
): Vec2f {
  const delta = vecSub(target, root);
  const minDist = Math.abs(l1 - l2) + 0.001;
  const maxDist = l1 + l2 - 0.001;
  const dist = clamp(vecLength(delta), minDist, maxDist);
  const baseAngle = Math.atan2(delta.y, delta.x);
  const cosAlpha = clamp(
    (l1 * l1 + dist * dist - l2 * l2) / (2.0 * l1 * dist),
    -1.0,
    1.0,
  );
  const alpha = Math.acos(cosAlpha);
  const jointAngle = baseAngle + bendDir * alpha;
  return vec2(
    root.x + l1 * Math.cos(jointAngle),
    root.y + l1 * Math.sin(jointAngle),
  );
}

/** Stateful metronome clock and flywheel spin integrator. */
export class MetronomeEngine {
  spm = DEFAULT_SPM;
  running = true;
  /** Normalized stroke cycle in `[0.0, 1.0)`. `0.0` is the Catch. */
  phase = 0.0;
  /** Flywheel visual rotation angle in radians. */
  flywheelAngle = 0.0;
  /** Flywheel visual angular velocity in rad/s. */
  flywheelOmega = 6.0;
  /** Completed stroke count since start/reset. */
  strokeCount = 0;
  /** Elapsed active rowing time in seconds. */
  elapsedSecs = 0.0;
  geometry: ErgGeometry = defaultErgGeometry();

  setSpm(spm: number): void {
    this.spm = Math.round(clamp(spm, MIN_SPM, MAX_SPM));
  }

  adjustSpm(delta: number): void {
    this.setSpm(this.spm + delta);
  }

  reset(): void {
    this.phase = 0.0;
    this.strokeCount = 0;
    this.elapsedSecs = 0.0;
    this.flywheelOmega = 6.0;
  }

  /**
   * Drive fraction scales naturally with stroke rate:
   * ~1:2.0 ratio (drive = 0.333) at 22 SPM, tightening to ~1:1.45 (drive = 0.408) at 36 SPM.
   */
  static driveFractionForSpm(spm: number): number {
    const t = clamp((spm - MIN_SPM) / (MAX_SPM - MIN_SPM), 0.0, 1.0);
    return lerp(0.333, 0.408, t);
  }

  /** Returns the recovery-to-drive ratio (e.g. `2.0` for `1 : 2.0`). */
  recoveryRatio(): number {
    const d = MetronomeEngine.driveFractionForSpm(this.spm);
    return (1.0 - d) / d;
  }

  /** Advance the metronome clock and flywheel spin by `dt` seconds. */
  advance(dt: number): void {
    if (!this.running || dt <= 0.0) {
      return;
    }
    const clampedDt = Math.min(dt, 0.1);
    this.elapsedSecs += clampedDt;

    const strokesPerSec = this.spm / 60.0;
    const nextPhase = this.phase + clampedDt * strokesPerSec;
    if (nextPhase >= 1.0) {
      this.strokeCount += Math.floor(nextPhase);
    }
    this.phase = remEuclid(nextPhase, 1.0);

    // Simple visual flywheel physics: accelerates on drive, coasts with aerodynamic drag on recovery.
    const kin = this.computeKinematics(this.phase);
    const rateScale =
      0.85 + 0.35 * clamp((this.spm - MIN_SPM) / (MAX_SPM - MIN_SPM), 0.0, 1.0);
    if (kin.phase === StrokePhase.Drive) {
      const powerEnvelope = Math.sin(Math.PI * kin.phaseProgress);
      const targetOmega = (11.0 + 13.0 * powerEnvelope) * rateScale;
      this.flywheelOmega +=
        (targetOmega - this.flywheelOmega) * Math.min(clampedDt * 9.0, 1.0);
    } else {
      // Air resistance slows the flywheel gradually during recovery.
      const drag = 0.032 * this.flywheelOmega * this.flywheelOmega;
      this.flywheelOmega = Math.max(
        this.flywheelOmega - drag * clampedDt,
        4.5 * rateScale,
      );
    }
    this.flywheelAngle =
      (this.flywheelAngle + this.flywheelOmega * clampedDt) % (2.0 * Math.PI);
  }

  /** Compute normalized limb progression for a given stroke phase in `[0.0, 1.0)`. */
  computeKinematics(rawPhase: number): StrokeKinematics {
    const phase = remEuclid(rawPhase, 1.0);
    const driveFraction = MetronomeEngine.driveFractionForSpm(this.spm);

    if (phase < driveFraction) {
      const u = clamp(phase / driveFraction, 0.0, 1.0);
      // Drive: fluid Legs -> Body -> Arms with low-jerk harmonic overlap.
      // Arms stay completely straight through the early leg drive; hip opens smoothly
      // out of the leg push and eases all the way into layback as the arms finish.
      const legs = naturalEase(0.0, 0.68, u);
      const body = naturalEase(0.16, 0.95, u);
      const arms = naturalEase(0.56, 1.0, u);

      let subPhase: SubPhase;
      if (u < 0.38) {
        subPhase = SubPhase.DriveLegs;
      } else if (u < 0.7) {
        subPhase = SubPhase.DriveBody;
      } else {
        subPhase = SubPhase.DriveArms;
      }

      return {
        legs,
        body,
        arms,
        driveFraction,
        phaseProgress: u,
        phase: StrokePhase.Drive,
        subPhase,
      };
    } else {
      const v = clamp((phase - driveFraction) / (1.0 - driveFraction), 0.0, 1.0);
      // Recovery: fluid Arms -> Body -> Legs with zero robotic stop-and-go.
      // Hands rebound smoothly clear of the knees before the slide begins;
      // hip rocks forward smoothly and settles the final few degrees naturally into the catch.
      const arms = 1.0 - naturalEase(0.0, 0.28, v);
      const rockMain = naturalEase(0.08, 0.6, v);
      const rockSettle = naturalEase(0.4, 0.98, v);
      const body = 1.0 - (0.88 * rockMain + 0.12 * rockSettle);

      // Smooth controlled slide with gentle deceleration into the catch (no stall or rush).
      const slideRaw = clamp((v - 0.42) / 0.58, 0.0, 1.0);
      const slideShaped = 1.0 - Math.pow(1.0 - slideRaw, 1.15);
      const legs = 1.0 - naturalEase(0.0, 1.0, slideShaped);

      let subPhase: SubPhase;
      if (v < 0.24) {
        subPhase = SubPhase.RecoveryArms;
      } else if (v < 0.46) {
        subPhase = SubPhase.RecoveryBody;
      } else {
        subPhase = SubPhase.RecoveryLegs;
      }

      return {
        legs,
        body,
        arms,
        driveFraction,
        phaseProgress: v,
        phase: StrokePhase.Recovery,
        subPhase,
      };
    }
  }

  /** Solve the complete stick figure pose at the current phase. */
  currentPose(): RowerPose {
    return this.poseAt(this.phase);
  }

  /** Solve the complete stick figure pose at an arbitrary stroke phase in `[0.0, 1.0)`. */
  poseAt(rawPhase: number): RowerPose {
    const phase = remEuclid(rawPhase, 1.0);
    const kin = this.computeKinematics(phase);
    const g = this.geometry;

    // 1. Sliding seat & hip (with subtle organic pelvic roll on the seat pad)
    const seatX = lerp(g.seatCatchX, g.seatFinishX, kin.legs);
    const pelvisRollX = lerp(0.8, -0.8, kin.body);
    const hip = vec2(seatX + pelvisRollX, g.railY - 6.0);

    // 2. Legs (2-bone IK, knee bends upward: bendDir = -1.0)
    const thighLen = 44.0;
    const shinLen = 42.0;
    const foot = g.footAnkle;
    const knee = solve2BoneIk(hip, foot, thighLen, shinLen, -1.0);

    // 3. Torso (hinges smoothly from +27 deg forward at catch to -20 deg back at finish)
    const torsoDeg = lerp(27.0, -20.0, kin.body);
    const torsoRad = (torsoDeg * Math.PI) / 180.0;
    const torsoLen = 50.0;
    const shoulder = vec2(
      hip.x + torsoLen * Math.sin(torsoRad),
      hip.y - torsoLen * Math.cos(torsoRad),
    );

    // Neck & head stay naturally level and forward-gazing toward the PM5 monitor
    const headRad = ((torsoDeg * 0.3 + 2.5) * Math.PI) / 180.0;
    const neck = vec2(
      shoulder.x + 5.5 * Math.sin(headRad),
      shoulder.y - 5.5 * Math.cos(headRad),
    );
    const headRadius = 10.0;
    const head = vec2(
      shoulder.x + 15.5 * Math.sin(headRad),
      shoulder.y - 15.5 * Math.cos(headRad),
    );

    // 4. Handle path: horizontal on drive, silky elliptical tap-down dip during recovery
    const driveHandleY = g.chainExit.y; // -27.0: dead level with chain exit!
    const recoveryDip =
      kin.phase === StrokePhase.Recovery
        ? 4.5 *
          smootherstep(0.0, 0.2, kin.phaseProgress) *
          (1.0 - smootherstep(0.72, 1.0, kin.phaseProgress))
        : 0.0;
    const handleY = driveHandleY + recoveryDip;

    // Straight-arm reach guarantees arms stay 100% taut when `arms == 0.0`
    const straightUpper = 29.5;
    const straightForearm = 28.5;
    const straightArmLen = straightUpper + straightForearm; // 58.0

    const dySh = handleY - shoulder.y;
    const maxReachX = Math.sqrt(
      Math.max(straightArmLen * straightArmLen - dySh * dySh, 1.0),
    );
    const handleXExtended = shoulder.x + maxReachX;

    // At finish (`arms == 1.0`), handle meets lower ribs cleanly in front of torso
    const ribsT = clamp((handleY - hip.y) / (shoulder.y - hip.y), 0.0, 1.0);
    const torsoXAtHandle = lerp(hip.x, shoulder.x, ribsT);
    const handleXFinish = torsoXAtHandle + 6.5;

    const handle = vec2(lerp(handleXExtended, handleXFinish, kin.arms), handleY);

    // Gentle 2D foreshortening of upper arm/forearm during arm draw represents elbows
    // abducting slightly outside the ribcage, keeping the forearms level with the chain.
    const upperArmLen = lerp(straightUpper, 25.0, kin.arms);
    const forearmLen = lerp(straightForearm, 25.0, kin.arms);
    const elbow = solve2BoneIk(shoulder, handle, upperArmLen, forearmLen, 1.0);

    // Catch beat pulse: crisp visual flash right at the start of each drive
    const catchPulse =
      phase < 0.12 ? 1.0 - smoothstep(0.0, 0.12, phase) : 0.0;

    return {
      seatX,
      hip,
      knee,
      foot,
      shoulder,
      neck,
      head,
      headRadius,
      elbow,
      handle,
      kinematics: kin,
      catchPulse,
    };
  }

  /** Sample the full closed handle path for subtle visual reference. */
  sampleHandlePath(samples: number): Vec2f[] {
    const pts: Vec2f[] = [];
    for (let i = 0; i < samples; i++) {
      pts.push(this.poseAt(i / samples).handle);
    }
    return pts;
  }
}
