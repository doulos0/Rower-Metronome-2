import {
  MetronomeEngine,
  RowerPose,
  StrokePhase,
  Vec2f,
  clamp,
  vec2,
} from './kinematics';

export const BG_COLOR = 'rgb(16, 19, 24)';
export const DRIVE_COLOR = 'rgb(0, 226, 152)';
export const RECOVERY_COLOR = 'rgb(82, 158, 255)';
export const FIGURE_RECOVERY_COLOR = 'rgb(238, 243, 250)';

/** Coordinate mapper from Concept2 erg-space (~cm) to screen pixels. */
class ErgTransform {
  origin: Vec2f;
  scale: number;

  constructor(width: number, height: number) {
    // Erg spans x in [-126, +126] (252 cm) and y in [-96, +42] (138 cm).
    this.scale = Math.min(width / 264.0, height / 146.0);
    // Center horizontally; shift y-origin so y=0 (monorail) sits comfortably in the lower third.
    this.origin = vec2(width * 0.5, height * 0.5 + 26.0 * this.scale);
  }

  pt(p: Vec2f): Vec2f {
    return vec2(
      this.origin.x + p.x * this.scale,
      this.origin.y + p.y * this.scale,
    );
  }

  xy(x: number, y: number): Vec2f {
    return this.pt(vec2(x, y));
  }

  len(v: number): number {
    return v * this.scale;
  }
}

function drawLine(
  ctx: CanvasRenderingContext2D,
  a: Vec2f,
  b: Vec2f,
  width: number,
  color: string,
): void {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function drawCircleFilled(
  ctx: CanvasRenderingContext2D,
  center: Vec2f,
  radius: number,
  color: string,
): void {
  if (radius <= 0) return;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawCircleStroke(
  ctx: CanvasRenderingContext2D,
  center: Vec2f,
  radius: number,
  width: number,
  color: string,
): void {
  if (radius <= 0) return;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  points: Vec2f[],
  fillColor: string,
  strokeWidth: number,
  strokeColor: string,
): void {
  if (points.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = strokeColor;
  ctx.stroke();
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** Paint the Concept2 RowErg and animated stick-figure rower inside the canvas. */
export function paintErgScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  engine: MetronomeEngine,
  pose: RowerPose,
  handlePath: Vec2f[] | null,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, width, height);

  if (width <= 0 || height <= 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const tf = new ErgTransform(width, height);

  paintFloor(ctx, tf, engine);
  paintConcept2(ctx, tf, engine, pose);

  if (handlePath) {
    paintHandlePath(ctx, tf, handlePath);
  }

  paintChainAndSeat(ctx, tf, engine, pose);
  paintStickFigure(ctx, tf, pose);

  ctx.restore();
}

function paintFloor(
  ctx: CanvasRenderingContext2D,
  tf: ErgTransform,
  engine: MetronomeEngine,
): void {
  const g = engine.geometry;
  const floorLeft = tf.xy(g.railLeftX - 10.0, g.floorY);
  const floorRight = tf.xy(
    g.flywheelCenter.x + g.flywheelRadius + 10.0,
    g.floorY,
  );
  drawLine(
    ctx,
    floorLeft,
    floorRight,
    Math.max(tf.len(1.4), 1.0),
    'rgb(42, 48, 58)',
  );
}

function paintConcept2(
  ctx: CanvasRenderingContext2D,
  tf: ErgTransform,
  engine: MetronomeEngine,
  pose: RowerPose,
): void {
  const g = engine.geometry;
  const frameDark = 'rgb(76, 84, 96)';
  const frameMid = 'rgb(112, 122, 136)';
  const railSilver = 'rgb(168, 178, 192)';
  const railHighlight = 'rgb(208, 216, 228)';

  // --- Rear support leg & rubber foot ---
  const rearTop = tf.xy(g.railLeftX + 12.0, g.railY + 2.0);
  const rearFoot = tf.xy(g.railLeftX + 3.0, g.floorY - 1.5);
  drawLine(ctx, rearTop, rearFoot, tf.len(4.0), frameMid);
  drawLine(
    ctx,
    tf.xy(g.railLeftX - 2.0, g.floorY - 1.5),
    tf.xy(g.railLeftX + 9.0, g.floorY - 1.5),
    tf.len(3.5),
    'rgb(52, 58, 68)',
  );

  // --- Front Concept2 swept legs & caster wheel ---
  const neckJoint = tf.xy(g.railRightX + 6.0, g.railY + 3.0);
  const frontLegMid = tf.xy(g.flywheelCenter.x - 10.0, g.floorY - 16.0);
  const frontFoot = tf.xy(g.flywheelCenter.x + 8.0, g.floorY - 2.0);
  drawLine(ctx, neckJoint, frontLegMid, tf.len(4.2), frameMid);
  drawLine(ctx, frontLegMid, frontFoot, tf.len(4.2), frameMid);

  // Secondary diagonal brace to front-inner rubber foot
  const innerFrontFoot = tf.xy(g.railRightX - 2.0, g.floorY - 1.5);
  drawLine(ctx, neckJoint, innerFrontFoot, tf.len(3.6), frameDark);
  drawLine(
    ctx,
    tf.xy(g.railRightX - 7.0, g.floorY - 1.5),
    tf.xy(g.railRightX + 3.0, g.floorY - 1.5),
    tf.len(3.5),
    'rgb(52, 58, 68)',
  );

  // Front rubber foot & caster wheel
  drawLine(
    ctx,
    tf.xy(g.flywheelCenter.x + 2.0, g.floorY - 1.5),
    tf.xy(g.flywheelCenter.x + 14.0, g.floorY - 1.5),
    tf.len(3.5),
    'rgb(52, 58, 68)',
  );
  drawCircleFilled(
    ctx,
    tf.xy(g.flywheelCenter.x + 16.0, g.floorY - 4.0),
    tf.len(3.6),
    'rgb(66, 74, 86)',
  );

  // --- Front neck / chain housing connecting rail to flywheel ---
  const neckPoly = [
    tf.xy(g.railRightX - 4.0, g.railY - 1.0),
    tf.xy(g.chainExit.x, g.chainExit.y - 2.0),
    tf.xy(g.flywheelCenter.x - 4.0, g.flywheelCenter.y - 14.0),
    tf.xy(g.flywheelCenter.x - 4.0, g.flywheelCenter.y + 10.0),
    tf.xy(g.railRightX + 4.0, g.railY + 8.0),
  ];
  drawPolygon(ctx, neckPoly, 'rgb(40, 46, 56)', tf.len(1.8), frameDark);

  // --- Monorail ---
  const railL = tf.xy(g.railLeftX, g.railY + 2.0);
  const railR = tf.xy(g.railRightX + 6.0, g.railY + 2.0);
  drawLine(ctx, railL, railR, tf.len(5.5), frameDark);
  // Metallic aluminum slide track on top
  drawLine(
    ctx,
    tf.xy(g.railLeftX, g.railY),
    tf.xy(g.railRightX + 2.0, g.railY),
    tf.len(2.4),
    railSilver,
  );
  drawLine(
    ctx,
    tf.xy(g.railLeftX + 2.0, g.railY - 0.8),
    tf.xy(g.railRightX, g.railY - 0.8),
    Math.max(tf.len(0.9), 1.0),
    railHighlight,
  );

  // --- Flywheel housing & live spinning fan blades ---
  const fwCenter = tf.pt(g.flywheelCenter);
  const fwR = tf.len(g.flywheelRadius);

  // Outer dark cage body
  drawCircleFilled(ctx, fwCenter, fwR, 'rgb(28, 33, 42)');
  // Inner perforated vent ring
  drawCircleStroke(ctx, fwCenter, fwR * 0.78, tf.len(1.2), 'rgb(56, 64, 78)');

  // Rotating fan spokes (8 blades)
  const spokeCount = 8;
  const spokeColor =
    pose.kinematics.phase === StrokePhase.Drive
      ? 'rgb(82, 138, 122)'
      : 'rgb(68, 78, 92)';
  for (let i = 0; i < spokeCount; i++) {
    const angle = engine.flywheelAngle + i * ((2.0 * Math.PI) / spokeCount);
    const inner = vec2(
      fwCenter.x + fwR * 0.24 * Math.cos(angle),
      fwCenter.y + fwR * 0.24 * Math.sin(angle),
    );
    const outer = vec2(
      fwCenter.x + fwR * 0.88 * Math.cos(angle),
      fwCenter.y + fwR * 0.88 * Math.sin(angle),
    );
    drawLine(ctx, inner, outer, tf.len(2.0), spokeColor);
  }

  // Outer cage rim & center hub
  drawCircleStroke(ctx, fwCenter, fwR, tf.len(3.4), frameMid);
  drawCircleFilled(ctx, fwCenter, fwR * 0.28, 'rgb(52, 60, 72)');
  drawCircleStroke(ctx, fwCenter, fwR * 0.28, tf.len(1.5), railSilver);
  drawCircleFilled(ctx, fwCenter, fwR * 0.1, 'rgb(130, 140, 156)');

  // --- PM5 Monitor arm & tilted screen ---
  const pm5Base = tf.pt(g.pm5Base);
  const pm5Top = tf.pt(g.pm5Top);
  drawLine(ctx, pm5Base, pm5Top, tf.len(3.4), frameMid);

  // PM5 rectangular bezel angled toward the rower
  const dirLen = Math.hypot(-0.36, -0.93);
  const pm5Dir = vec2(-0.36 / dirLen, -0.93 / dirLen);
  const pm5Norm = vec2(-pm5Dir.y, pm5Dir.x);
  const halfH = tf.len(9.5);
  const thickness = tf.len(3.2);
  const p1 = vec2(pm5Top.x - pm5Dir.x * halfH, pm5Top.y - pm5Dir.y * halfH);
  const p2 = vec2(pm5Top.x + pm5Dir.x * halfH, pm5Top.y + pm5Dir.y * halfH);
  const p3 = vec2(p2.x + pm5Norm.x * thickness, p2.y + pm5Norm.y * thickness);
  const p4 = vec2(p1.x + pm5Norm.x * thickness, p1.y + pm5Norm.y * thickness);
  drawPolygon(ctx, [p1, p2, p3, p4], 'rgb(54, 62, 74)', tf.len(1.4), railSilver);

  // Subtle glowing screen edge on the rower-facing side of the PM5
  const screenGlow =
    pose.kinematics.phase === StrokePhase.Drive
      ? 'rgba(0, 226, 152, 0.784)'
      : 'rgba(82, 158, 255, 0.627)';
  drawLine(
    ctx,
    vec2(
      pm5Top.x - pm5Dir.x * (halfH * 0.72),
      pm5Top.y - pm5Dir.y * (halfH * 0.72),
    ),
    vec2(
      pm5Top.x + pm5Dir.x * (halfH * 0.72),
      pm5Top.y + pm5Dir.y * (halfH * 0.72),
    ),
    tf.len(1.8),
    screenGlow,
  );

  // --- Foot stretcher & foot strap ---
  const heel = tf.pt(g.footHeel);
  const toe = tf.pt(g.footToe);
  // Support bracket from rail to footplate
  drawLine(
    ctx,
    tf.xy(g.footHeel.x + 4.0, g.railY + 2.0),
    heel,
    tf.len(3.0),
    frameDark,
  );
  drawLine(
    ctx,
    tf.xy(g.footToe.x + 2.0, g.railY + 2.0),
    toe,
    tf.len(3.0),
    frameDark,
  );
  // Angled footplate
  drawLine(ctx, heel, toe, tf.len(4.0), frameMid);
  // Heel cup lip
  drawLine(
    ctx,
    heel,
    tf.xy(g.footHeel.x - 4.0, g.footHeel.y - 3.0),
    tf.len(3.0),
    railSilver,
  );
  // Foot strap crossing the instep
  const strapMid = tf.xy(
    (g.footHeel.x + g.footToe.x) * 0.5 + 1.0,
    (g.footHeel.y + g.footToe.y) * 0.5 - 2.0,
  );
  drawLine(
    ctx,
    vec2(strapMid.x - tf.len(4.5), strapMid.y - tf.len(3.0)),
    vec2(strapMid.x + tf.len(3.5), strapMid.y + tf.len(3.0)),
    tf.len(2.4),
    'rgb(190, 198, 210)',
  );
}

function paintHandlePath(
  ctx: CanvasRenderingContext2D,
  tf: ErgTransform,
  pts: Vec2f[],
): void {
  const dotColor = 'rgba(120, 136, 158, 0.204)';
  const r = Math.max(tf.len(1.0), 1.0);
  for (let i = 0; i < pts.length; i += 2) {
    drawCircleFilled(ctx, tf.pt(pts[i]), r, dotColor);
  }
}

function paintChainAndSeat(
  ctx: CanvasRenderingContext2D,
  tf: ErgTransform,
  engine: MetronomeEngine,
  pose: RowerPose,
): void {
  const g = engine.geometry;

  // Sliding seat carriage & contoured seat pad
  const seatLeft = tf.xy(pose.seatX - 10.0, g.railY - 3.5);
  const seatRight = tf.xy(pose.seatX + 10.0, g.railY - 3.5);
  // Rollers under seat
  drawCircleFilled(
    ctx,
    tf.xy(pose.seatX - 6.0, g.railY - 0.5),
    tf.len(2.0),
    'rgb(110, 120, 134)',
  );
  drawCircleFilled(
    ctx,
    tf.xy(pose.seatX + 6.0, g.railY - 0.5),
    tf.len(2.0),
    'rgb(110, 120, 134)',
  );
  drawLine(ctx, seatLeft, seatRight, tf.len(4.8), 'rgb(200, 208, 220)');

  // Chain from flywheel exit to handle
  const chainStart = tf.pt(g.chainExit);
  const handlePos = tf.pt(pose.handle);
  const isDrive = pose.kinematics.phase === StrokePhase.Drive;
  const chainColor = isDrive ? 'rgb(218, 226, 238)' : 'rgb(142, 152, 166)';
  const chainWidth = isDrive
    ? Math.max(tf.len(2.0), 1.5)
    : Math.max(tf.len(1.5), 1.2);
  drawLine(ctx, chainStart, handlePos, chainWidth, chainColor);

  // Catch beat visual pulse ring at handle
  if (pose.catchPulse > 0.01) {
    const ringR = tf.len(6.0 + (1.0 - pose.catchPulse) * 16.0);
    const alpha = (pose.catchPulse * 190.0) / 255.0;
    drawCircleStroke(
      ctx,
      handlePos,
      ringR,
      tf.len(2.4),
      `rgba(0, 226, 152, ${alpha.toFixed(3)})`,
    );
  }
}

function paintStickFigure(
  ctx: CanvasRenderingContext2D,
  tf: ErgTransform,
  pose: RowerPose,
): void {
  const bodyColor =
    pose.kinematics.phase === StrokePhase.Drive
      ? DRIVE_COLOR
      : FIGURE_RECOVERY_COLOR;

  const hip = tf.pt(pose.hip);
  const knee = tf.pt(pose.knee);
  const foot = tf.pt(pose.foot);
  const shoulder = tf.pt(pose.shoulder);
  const neck = tf.pt(pose.neck);
  const head = tf.pt(pose.head);
  const elbow = tf.pt(pose.elbow);
  const handle = tf.pt(pose.handle);

  const legW = tf.len(5.8);
  const torsoW = tf.len(6.8);
  const armW = tf.len(4.8);

  // Subtle shoe/foot segment along the foot stretcher
  const footToeTip = tf.xy(pose.foot.x + 6.5, pose.foot.y - 7.5);
  const footHeelTip = tf.xy(pose.foot.x - 4.5, pose.foot.y + 5.5);
  drawLine(ctx, footHeelTip, footToeTip, tf.len(4.4), bodyColor);

  // Legs (thigh + shin) with smooth rounded joints
  drawLine(ctx, hip, knee, legW, bodyColor);
  drawLine(ctx, knee, foot, legW * 0.9, bodyColor);
  drawCircleFilled(ctx, knee, legW * 0.5, bodyColor);
  drawCircleFilled(ctx, foot, legW * 0.42, bodyColor);

  // Torso (subtle organic spine contour: relaxed reach at catch, tall open chest at finish) & neck
  const spineDx = shoulder.x - hip.x;
  const spineDy = shoulder.y - hip.y;
  const spineLen = Math.hypot(spineDx, spineDy) || 1;
  // Normal pointing toward the rower's back (-x when upright)
  const backNx = spineDy / spineLen;
  const backNy = -spineDx / spineLen;
  const spineArch = tf.len(2.4 + (0.6 - 2.4) * pose.kinematics.body);
  const spineCtrl = vec2(
    (hip.x + shoulder.x) * 0.5 + backNx * spineArch,
    (hip.y + shoulder.y) * 0.5 + backNy * spineArch,
  );
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.quadraticCurveTo(spineCtrl.x, spineCtrl.y, shoulder.x, shoulder.y);
  ctx.lineWidth = torsoW;
  ctx.strokeStyle = bodyColor;
  ctx.stroke();

  drawLine(ctx, shoulder, neck, armW * 0.85, bodyColor);
  drawCircleFilled(ctx, hip, torsoW * 0.52, bodyColor);
  drawCircleFilled(ctx, shoulder, torsoW * 0.5, bodyColor);

  // Head
  drawCircleFilled(ctx, head, tf.len(pose.headRadius), bodyColor);

  // Arms (upper arm + forearm) drawn on top so the pull past the ribs reads cleanly
  drawLine(ctx, shoulder, elbow, armW, bodyColor);
  drawLine(ctx, elbow, handle, armW * 0.92, bodyColor);
  drawCircleFilled(ctx, elbow, armW * 0.5, bodyColor);

  // Erg handle grip & hand dot
  drawLine(
    ctx,
    vec2(handle.x, handle.y - tf.len(3.8)),
    vec2(handle.x, handle.y + tf.len(3.8)),
    tf.len(3.2),
    'rgb(245, 195, 70)',
  );
  drawCircleFilled(ctx, handle, armW * 0.52, bodyColor);
}

/** Paint a high-visibility stroke cycle bar (DRIVE | RECOVERY) with moving playhead. */
export function paintPhaseBar(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  phase: number,
  driveFraction: number,
  catchPulse: number,
): void {
  ctx.clearRect(0, 0, width, height);
  if (width <= 24 || height <= 0) return;

  ctx.save();
  ctx.lineCap = 'round';

  const padX = 10.0;
  const trackLeft = padX;
  const trackRight = width - padX;
  const trackW = Math.max(1.0, trackRight - trackLeft);
  const trackH = Math.min(10.0, height * 0.45);
  const trackY = height * 0.5;
  const trackTop = trackY - trackH * 0.5;
  const radius = trackH * 0.5;

  // Clipped track body
  ctx.save();
  roundedRectPath(ctx, trackLeft, trackTop, trackW, trackH, radius);
  ctx.fillStyle = 'rgb(32, 37, 46)';
  ctx.fill();
  ctx.clip();

  const splitX = trackLeft + trackW * driveFraction;

  // Drive zone segment
  ctx.fillStyle = 'rgba(0, 226, 152, 0.294)';
  ctx.fillRect(trackLeft, trackTop, splitX - trackLeft, trackH);

  // Recovery zone segment
  ctx.fillStyle = 'rgba(82, 158, 255, 0.227)';
  ctx.fillRect(splitX, trackTop, trackRight - splitX, trackH);

  // Active filled progress within current phase
  const headX = trackLeft + trackW * clamp(phase, 0.0, 1.0);
  if (phase < driveFraction) {
    ctx.fillStyle = DRIVE_COLOR;
    ctx.fillRect(trackLeft, trackTop, Math.max(0, headX - trackLeft), trackH);
  } else {
    ctx.fillStyle = RECOVERY_COLOR;
    ctx.fillRect(splitX, trackTop, Math.max(0, headX - splitX), trackH);
  }
  ctx.restore();

  // Finish divider tick
  drawLine(
    ctx,
    vec2(splitX, trackTop - 3.0),
    vec2(splitX, trackTop + trackH + 3.0),
    2.0,
    'rgb(180, 190, 206)',
  );

  // Border outline
  roundedRectPath(ctx, trackLeft, trackTop, trackW, trackH, radius);
  ctx.lineWidth = 1.0;
  ctx.strokeStyle = 'rgb(64, 72, 86)';
  ctx.stroke();

  // Playhead puck
  const puckColor =
    phase < driveFraction ? 'rgb(255, 255, 255)' : 'rgb(220, 236, 255)';
  drawCircleFilled(ctx, vec2(headX, trackY), trackH * 0.72, puckColor);

  // Subtle catch beat flash at left edge
  if (catchPulse > 0.01) {
    const alpha = (catchPulse * 220.0) / 255.0;
    drawCircleFilled(
      ctx,
      vec2(trackLeft, trackY),
      trackH * (0.8 + (1.0 - catchPulse) * 1.1),
      `rgba(0, 226, 152, ${alpha.toFixed(3)})`,
    );
  }

  ctx.restore();
}
