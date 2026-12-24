// Per-exercise pose analysis rules. Pure functions; no DOM, no network.
// Landmark index reference (MediaPipe Pose 33-point):
// 11 L_SHOULDER 12 R_SHOULDER
// 13 L_ELBOW    14 R_ELBOW
// 15 L_WRIST    16 R_WRIST
// 23 L_HIP      24 R_HIP
// 25 L_KNEE     26 R_KNEE
// 27 L_ANKLE    28 R_ANKLE
// 29 L_HEEL     30 R_HEEL
// 31 L_FOOT_IDX 32 R_FOOT_IDX

export type Point = { x: number; y: number; z?: number; visibility?: number };
export type Landmarks = Point[];

export type Phase = "up" | "down" | "unknown";
export type ConditionCode = "knee" | "back" | "shoulder" | "hypertension" | "pregnancy" | "none";

export interface AnalysisState {
  phase: Phase;
  repCount: number;
  lastRepAt: number;
  goodFormCount: number;
  badFormCount: number;
  scoreSum: number;
  scoreN: number;
  staticGoodMs: number;
  staticLastTick: number;
  // Accuracy helpers
  downFrames: number; // consecutive frames in "down" position (rep confirmation)
  upFrames: number;   // consecutive frames in "up" position
  smoothed: Landmarks | null; // EMA-smoothed landmarks for stability
  rangeReady: boolean; // true only after the user shows the correct start position
  baselineAnkles: { lX: number; rX: number; lY: number; rY: number; lZ: number; rZ: number } | null;
  repQualityFrames: number; // frames tracked during the current rep cycle
  repFaultFrames: number; // red/fault frames during the current rep cycle
  lastCountedScore: number | null;
  lastCountedWasGood: boolean;
}

export interface AnalysisFrame {
  phase: Phase;
  repCompleted: boolean;
  formScore: number; // 0-100
  faults: string[];
  cue?: string;
  primaryAngle?: number;
  faultPoints?: number[];
  faultSegments?: [number, number][];
  halfRepFault?: boolean; // true on the exact frame a fault-carrying rep reaches its bottom (half-way)
}

export interface AnalyzerCtx {
  slug: string;
  conditions: ConditionCode[];
  state: AnalysisState;
  now: number;
  viewLandmarks?: Landmarks; // normalized camera landmarks for frame-edge and direction checks
  worldLandmarks?: Landmarks; // 3D landmarks, when available, for front/back movement checks
}

export function createState(): AnalysisState {
  return {
    phase: "unknown",
    repCount: 0,
    lastRepAt: 0,
    goodFormCount: 0,
    badFormCount: 0,
    scoreSum: 0,
    scoreN: 0,
    staticGoodMs: 0,
    staticLastTick: 0,
    downFrames: 0,
    upFrames: 0,
    smoothed: null,
    rangeReady: false,
    baselineAnkles: null,
    repQualityFrames: 0,
    repFaultFrames: 0,
    lastCountedScore: null,
    lastCountedWasGood: false,
  };
}

// EMA smoothing over landmarks to reduce jitter — improves angle stability.
export function smoothLandmarks(state: AnalysisState, lm: Landmarks, alpha = 0.55): Landmarks {
  const prev = state.smoothed;
  if (!prev || prev.length !== lm.length) {
    state.smoothed = lm.map((p) => ({ ...p }));
    return state.smoothed;
  }
  const out: Landmarks = new Array(lm.length);
  for (let i = 0; i < lm.length; i++) {
    const p = lm[i];
    const q = prev[i];
    const vis = p.visibility ?? 1;
    // Only smooth when both frames have decent visibility; else adopt fresh.
    if (vis < 0.3) { out[i] = q; continue; }
    out[i] = {
      x: alpha * p.x + (1 - alpha) * q.x,
      y: alpha * p.y + (1 - alpha) * q.y,
      z: p.z !== undefined && q.z !== undefined ? alpha * p.z + (1 - alpha) * q.z : p.z,
      visibility: vis,
    };
  }
  state.smoothed = out;
  return out;
}

// --- geometry helpers ---
function angleDeg(a: Point, b: Point, c: Point): number {
  const abx = a.x - b.x, aby = a.y - b.y;
  const cbx = c.x - b.x, cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const magAB = Math.hypot(abx, aby);
  const magCB = Math.hypot(cbx, cby);
  if (magAB === 0 || magCB === 0) return 180;
  const cos = Math.max(-1, Math.min(1, dot / (magAB * magCB)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function visible(p: Point | undefined, min = 0.4): p is Point {
  return !!p && (p.visibility ?? 1) >= min;
}

function avgAngle(a: number | null, b: number | null): number | null {
  if (a === null && b === null) return null;
  if (a === null) return b;
  if (b === null) return a;
  return (a + b) / 2;
}

function safeAngle(lm: Landmarks, a: number, b: number, c: number): number | null {
  const pa = lm[a], pb = lm[b], pc = lm[c];
  if (!visible(pa) || !visible(pb) || !visible(pc)) return null;
  return angleDeg(pa, pb, pc);
}

// Predefined segment sets for common fault regions
const SEG = {
  legs: [[23, 25], [25, 27], [24, 26], [26, 28]] as [number, number][],
  leftLeg: [[23, 25], [25, 27]] as [number, number][],
  rightLeg: [[24, 26], [26, 28]] as [number, number][],
  arms: [[11, 13], [13, 15], [12, 14], [14, 16]] as [number, number][],
  leftArm: [[11, 13], [13, 15]] as [number, number][],
  rightArm: [[12, 14], [14, 16]] as [number, number][],
  torso: [[11, 23], [12, 24]] as [number, number][],
  body: [[11, 23], [23, 27], [12, 24], [24, 28]] as [number, number][],
  hips: [[23, 24], [11, 23], [12, 24]] as [number, number][],
};

// --- shared rep state machine with hysteresis + frame confirmation ---
interface Thresholds {
  upAbove: number;
  downBelow: number;
  minRepMs: number;
  confirmFrames?: number; // consecutive frames required to confirm phase
  startPhase?: Phase; // expected first safe position before reps can be counted
}

function updateRep(
  state: AnalysisState,
  angle: number,
  th: Thresholds,
  now: number,
): { repCompleted: boolean; phase: Phase; startFault: boolean } {
  const confirm = th.confirmFrames ?? 2;
  const startPhase = th.startPhase ?? "up";
  let repCompleted = false;
  let confirmedPhase: Phase | null = null;

  if (angle >= th.upAbove) {
    state.upFrames += 1;
    state.downFrames = 0;
    if (state.upFrames >= confirm) confirmedPhase = "up";
  } else if (angle <= th.downBelow) {
    state.downFrames += 1;
    state.upFrames = 0;
    if (state.downFrames >= confirm) confirmedPhase = "down";
  } else {
    // transitional zone: decay counters slightly to prevent locking
    state.upFrames = Math.max(0, state.upFrames - 1);
    state.downFrames = Math.max(0, state.downFrames - 1);
  }

  if (!confirmedPhase) return { repCompleted, phase: state.phase, startFault: false };

  if (!state.rangeReady) {
    state.phase = confirmedPhase;
    if (confirmedPhase === startPhase) {
      state.rangeReady = true;
      return { repCompleted, phase: state.phase, startFault: false };
    }
    return { repCompleted: false, phase: state.phase, startFault: true };
  }

  if (confirmedPhase === "up" && state.phase === "down" && now - state.lastRepAt > th.minRepMs) {
    repCompleted = true;
    state.lastRepAt = now;
  }
  state.phase = confirmedPhase;
  return { repCompleted, phase: state.phase, startFault: false };
}

function recordScore(state: AnalysisState, score: number) {
  state.scoreSum += score;
  state.scoreN += 1;
}

function markStartFault(
  startFault: boolean,
  faults: string[],
  faultSegments: [number, number][],
  faultPoints: number[],
  segments: [number, number][],
  points: number[],
): number {
  if (!startFault) return 0;
  faults.push("start-position");
  faultSegments.push(...segments);
  faultPoints.push(...points);
  return 35;
}

function countRep(ctx: AnalyzerCtx, score: number) {
  ctx.state.repCount += 1;
  const wasGood = score >= 75;
  if (wasGood) ctx.state.goodFormCount += 1; else ctx.state.badFormCount += 1;
  recordScore(ctx.state, score);
  ctx.state.lastCountedScore = score;
  ctx.state.lastCountedWasGood = wasGood;
}

function undoLastCountedRep(state: AnalysisState) {
  if (state.repCount > 0) state.repCount -= 1;
  if (state.lastCountedScore !== null) {
    state.scoreSum = Math.max(0, state.scoreSum - state.lastCountedScore);
    state.scoreN = Math.max(0, state.scoreN - 1);
    if (state.lastCountedWasGood) state.goodFormCount = Math.max(0, state.goodFormCount - 1);
    else state.badFormCount = Math.max(0, state.badFormCount - 1);
  }
  state.lastCountedScore = null;
}

function notVisibleFrame(state: AnalysisState, cue = "Step into frame"): AnalysisFrame {
  return { phase: state.phase, repCompleted: false, formScore: 0, faults: ["not-visible"], cue };
}

const ESSENTIAL_POINTS: Record<string, number[]> = {
  squat: [11, 12, 23, 24, 25, 26, 27, 28],
  pushup: [11, 12, 13, 14, 15, 16, 23, 24, 27, 28],
  lunge: [11, 12, 23, 24, 25, 26, 27, 28],
  "reverse-lunge": [11, 12, 23, 24, 25, 26, 27, 28],
  "shoulder-press": [11, 12, 13, 14, 15, 16],
  "bicep-curl": [11, 12, 13, 14, 15, 16, 23, 24],
  "jumping-jack": [11, 12, 15, 16, 23, 24, 27, 28],
  "high-knees": [23, 24, 25, 26, 27, 28],
  plank: [11, 12, 13, 14, 23, 24, 27, 28],
  "side-plank": [11, 12, 13, 14, 23, 24, 27, 28],
  "wall-sit": [11, 12, 23, 24, 25, 26, 27, 28],
  superman: [11, 12, 15, 16, 23, 24, 27, 28],
  "glute-bridge": [11, 12, 23, 24, 25, 26],
  crunch: [11, 12, 23, 24, 25, 26],
  "leg-raise": [11, 12, 23, 24, 27, 28],
  "calf-raise": [27, 28, 29, 30, 31, 32],
  "tricep-dip": [11, 12, 13, 14, 15, 16, 23, 24],
  "mountain-climber": [11, 12, 23, 24, 25, 26, 27, 28],
  burpee: [11, 12, 23, 24, 25, 26, 27, 28],
  "squat-jump": [11, 12, 23, 24, 25, 26, 27, 28],
  "russian-twist": [11, 12, 23, 24],
  "bicycle-crunch": [11, 12, 13, 14, 23, 24, 25, 26],
  "sumo-squat": [11, 12, 23, 24, 25, 26, 27, 28],
  "diamond-pushup": [11, 12, 13, 14, 15, 16, 23, 24, 27, 28],
  "skater-jumps": [23, 24, 25, 26, 27, 28],
  "flutter-kicks": [23, 24, 25, 26, 27, 28],
  "shoulder-tap": [11, 12, 13, 14, 15, 16, 23, 24],
  "bird-dog": [11, 12, 13, 14, 23, 24, 25, 26],
};

function frameEdgeFault(lm: Landmarks, slug: string): AnalysisFrame | null {
  const margin = 0.025;
  const points = (ESSENTIAL_POINTS[slug] ?? ESSENTIAL_POINTS.squat).filter((idx) => {
    const p = lm[idx];
    if (!visible(p, 0.45)) return false;
    if (p.x < -0.05 || p.x > 1.05 || p.y < -0.05 || p.y > 1.05) return false;
    return p.x <= margin || p.x >= 1 - margin || p.y <= margin || p.y >= 1 - margin;
  });
  if (points.length === 0) return null;
  const pt = new Set(points);
  const segments = POSE_CONNECTIONS.filter(([a, b]) => pt.has(a) || pt.has(b));
  return {
    phase: "unknown",
    repCompleted: false,
    formScore: 0,
    faults: ["edge-contact"],
    cue: "Move back so your whole body stays in frame",
    faultPoints: points,
    faultSegments: segments,
  };
}

// Condition-based threshold adjustments. Positive delta on downBelow = easier range.
interface CondAdj {
  kneeDown?: number;   // add to downBelow of knee-based reps
  elbowDown?: number;  // add to downBelow of elbow-based reps
  backLeanMin?: number; // subtract from back-angle fault threshold (more permissive)
  hipDown?: number;    // add to downBelow of hip-based reps
  suppressFaults?: string[]; // faults to suppress entirely
  scoreFloor?: number; // never score below this
}

function condAdj(conditions: ConditionCode[], slug: string): CondAdj {
  const adj: CondAdj = { suppressFaults: [] };
  const has = (c: ConditionCode) => conditions.includes(c);
  if (has("knee")) {
    adj.kneeDown = 20;   // 20° shallower knee bend allowed
    adj.suppressFaults!.push("shallow");
  }
  if (has("back")) {
    adj.backLeanMin = 15; // allow more forward lean
    adj.hipDown = 15;
    if (slug === "superman" || slug === "russian-twist") adj.scoreFloor = 60;
    adj.suppressFaults!.push("back-lean");
  }
  if (has("shoulder")) {
    adj.elbowDown = 20;
    adj.suppressFaults!.push("not-overhead");
  }
  if (has("hypertension")) {
    // Avoid full-effort scoring pressure on plyometric-style reps
    adj.scoreFloor = 70;
    adj.suppressFaults!.push("partial");
  }
  if (has("pregnancy")) {
    // Reduce required torso flexion
    adj.suppressFaults!.push("shallow");
    adj.hipDown = 25;
  }
  return adj;
}

function applyCond(faults: string[], adj: CondAdj): string[] {
  const supp = new Set(adj.suppressFaults ?? []);
  return faults.filter((f) => !supp.has(f));
}

// --- exercise analyzers ---

function analyzeSquat(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const kneeSafe = ctx.conditions.includes("knee");
  const backSafe = ctx.conditions.includes("back");
  const lKnee = safeAngle(lm, 23, 25, 27);
  const rKnee = safeAngle(lm, 24, 26, 28);
  const knee = avgAngle(lKnee, rKnee);
  if (knee === null) return notVisibleFrame(ctx.state);

  const th: Thresholds = { upAbove: 160, downBelow: kneeSafe ? 110 : 95, minRepMs: 600 };
  const { repCompleted, phase, startFault } = updateRep(ctx.state, knee, th, ctx.now);

  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 100;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.legs, [25, 26]);

  const backAngle = avgAngle(safeAngle(lm, 11, 23, 25), safeAngle(lm, 12, 24, 26));
  if (backAngle !== null && phase === "down" && backAngle < (backSafe ? 165 : 150)) {
    faults.push("back-lean");
    faultSegments.push(...SEG.torso);
    faultPoints.push(11, 12, 23, 24);
    score -= 25;
  }
  if (phase === "down" && !kneeSafe && knee > 110) {
    faults.push("shallow");
    faultSegments.push(...SEG.legs);
    faultPoints.push(25, 26);
    score -= 15;
  }
  score = Math.max(0, score);

  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Stand tall first, then start the rep";
  else if (faults.includes("back-lean")) cue = "Chest up";
  else if (faults.includes("shallow") && phase === "down") cue = "Go deeper";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;

  if (repCompleted) countRep(ctx, score);
  return { phase, repCompleted, formScore: score, faults, cue, primaryAngle: knee, faultPoints, faultSegments };
}

function analyzePushup(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const shoulderSafe = ctx.conditions.includes("shoulder");
  const elbow = avgAngle(safeAngle(lm, 11, 13, 15), safeAngle(lm, 12, 14, 16));
  if (elbow === null) return notVisibleFrame(ctx.state, "Side-on to camera");
  const th: Thresholds = { upAbove: 160, downBelow: shoulderSafe ? 110 : 90, minRepMs: 700 };
  const { repCompleted, phase, startFault } = updateRep(ctx.state, elbow, th, ctx.now);

  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 100;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.arms, [13, 14]);
  const bodyLine = avgAngle(safeAngle(lm, 11, 23, 27), safeAngle(lm, 12, 24, 28));
  if (bodyLine !== null && bodyLine < 160) {
    faults.push("hip-sag");
    faultSegments.push(...SEG.body);
    faultPoints.push(23, 24);
    score -= 30;
  }
  if (phase === "down" && !shoulderSafe && elbow > 105) {
    faults.push("shallow");
    faultSegments.push(...SEG.arms);
    faultPoints.push(13, 14);
    score -= 10;
  }
  score = Math.max(0, score);

  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Start with arms straight before lowering";
  else if (faults.includes("hip-sag")) cue = "Straighten your body";
  else if (faults.includes("shallow") && phase === "down") cue = "Lower more";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;

  if (repCompleted) countRep(ctx, score);
  return { phase, repCompleted, formScore: score, faults, cue, primaryAngle: elbow, faultPoints, faultSegments };
}

function analyzeLunge(lm: Landmarks, ctx: AnalyzerCtx, reverse = false): AnalysisFrame {
  const kneeSafe = ctx.conditions.includes("knee");
  const lKnee = safeAngle(lm, 23, 25, 27);
  const rKnee = safeAngle(lm, 24, 26, 28);
  if (lKnee === null && rKnee === null) return notVisibleFrame(ctx.state, "Face the camera");
  const front = lKnee !== null && rKnee !== null ? Math.min(lKnee, rKnee) : (lKnee ?? rKnee)!;
  const frontIsLeft = (lKnee ?? 999) <= (rKnee ?? 999);
  const th: Thresholds = { upAbove: 160, downBelow: kneeSafe ? 110 : 100, minRepMs: 800 };
  const { repCompleted, phase, startFault } = updateRep(ctx.state, front, th, ctx.now);
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 100;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.legs, [25, 26]);
  if (phase === "down" && !kneeSafe && front > 115) {
    faults.push("shallow");
    faultSegments.push(...(frontIsLeft ? SEG.leftLeg : SEG.rightLeg));
    faultPoints.push(frontIsLeft ? 25 : 26);
    score -= 15;
  }
  const lAnkle = lm[27], rAnkle = lm[28];
  const directionLm = ctx.worldLandmarks ?? lm;
  const lDirAnkle = directionLm[27], rDirAnkle = directionLm[28];
  if (!ctx.state.baselineAnkles && ctx.state.rangeReady && phase === "up" && visible(lDirAnkle) && visible(rDirAnkle)) {
    ctx.state.baselineAnkles = { lX: lDirAnkle.x, rX: rDirAnkle.x, lY: lDirAnkle.y, rY: rDirAnkle.y, lZ: lDirAnkle.z ?? 0, rZ: rDirAnkle.z ?? 0 };
  }
  if (reverse && phase === "down" && ctx.state.baselineAnkles && visible(lDirAnkle) && visible(rDirAnkle)) {
    const lDx = lDirAnkle.x - ctx.state.baselineAnkles.lX;
    const rDx = rDirAnkle.x - ctx.state.baselineAnkles.rX;
    const lDz = (lDirAnkle.z ?? 0) - ctx.state.baselineAnkles.lZ;
    const rDz = (rDirAnkle.z ?? 0) - ctx.state.baselineAnkles.rZ;
    const lMove = Math.hypot(lDx, (lDirAnkle.y - ctx.state.baselineAnkles.lY), lDz * 1.5);
    const rMove = Math.hypot(rDx, (rDirAnkle.y - ctx.state.baselineAnkles.rY), rDz * 1.5);
    const movingLeft = lMove > rMove;
    const movingDx = movingLeft ? lDx : rDx;
    const movingDz = movingLeft ? lDz : rDz;
    const plantedDx = movingLeft ? rDx : lDx;
    const forwardTowardCamera = movingDz < -0.055;
    const bothFeetSlideSameWay = Math.abs(movingDx) > 0.045 && Math.abs(plantedDx) > 0.025 && Math.sign(movingDx) === Math.sign(plantedDx);
    if (forwardTowardCamera || bothFeetSlideSameWay) {
      faults.push("wrong-direction");
      faultSegments.push(...(movingLeft ? SEG.leftLeg : SEG.rightLeg));
      faultPoints.push(movingLeft ? 27 : 28);
      score -= 25;
    }
  }
  const back = avgAngle(safeAngle(lm, 11, 23, 25), safeAngle(lm, 12, 24, 26));
  if (back !== null && phase === "down" && back < 155) {
    faults.push("back-lean");
    faultSegments.push(...SEG.torso);
    faultPoints.push(11, 12);
    score -= 15;
  }
  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Stand tall first, then step";
  else if (faults.includes("wrong-direction")) cue = "Step back, not forward";
  else if (faults.includes("back-lean")) cue = "Upright torso";
  else if (faults.includes("shallow") && phase === "down") cue = "Bend deeper";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;
  if (repCompleted) countRep(ctx, score);
  return { phase, repCompleted, formScore: score, faults, cue, primaryAngle: front, faultPoints, faultSegments };
}

function analyzeShoulderPress(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const elbow = avgAngle(safeAngle(lm, 11, 13, 15), safeAngle(lm, 12, 14, 16));
  if (elbow === null) return notVisibleFrame(ctx.state);
  const lWristAbove = visible(lm[15]) && visible(lm[11]) ? lm[15].y < lm[11].y : false;
  const rWristAbove = visible(lm[16]) && visible(lm[12]) ? lm[16].y < lm[12].y : false;
  const th: Thresholds = { upAbove: 160, downBelow: 90, minRepMs: 700, startPhase: "down" };
  const { repCompleted, phase, startFault } = updateRep(ctx.state, elbow, th, ctx.now);
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 100;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.arms, [13, 14]);
  if (phase === "up" && !(lWristAbove && rWristAbove)) {
    faults.push("not-overhead");
    faultSegments.push(...SEG.arms);
    faultPoints.push(15, 16);
    score -= 30;
  }
  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Start with elbows down, then press";
  else if (faults.includes("not-overhead")) cue = "Press fully overhead";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;
  if (repCompleted) countRep(ctx, score);
  return { phase, repCompleted, formScore: score, faults, cue, primaryAngle: elbow, faultPoints, faultSegments };
}

function analyzeBicepCurl(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const elbow = avgAngle(safeAngle(lm, 11, 13, 15), safeAngle(lm, 12, 14, 16));
  if (elbow === null) return notVisibleFrame(ctx.state);
  const th: Thresholds = { upAbove: 155, downBelow: 55, minRepMs: 500 };
  const { repCompleted, phase, startFault } = updateRep(ctx.state, elbow, th, ctx.now);
  // Check elbow-drift: elbow should stay near torso (elbow.x near shoulder.x)
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 95;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.arms, [13, 14, 15, 16]);
  const lDrift = visible(lm[13]) && visible(lm[11]) ? Math.abs(lm[13].x - lm[11].x) : 0;
  const rDrift = visible(lm[14]) && visible(lm[12]) ? Math.abs(lm[14].x - lm[12].x) : 0;
  const shoulderW = visible(lm[11]) && visible(lm[12]) ? Math.abs(lm[11].x - lm[12].x) : 0.2;
  if (shoulderW > 0 && Math.max(lDrift, rDrift) > shoulderW * 0.6) {
    faults.push("elbow-drift");
    faultSegments.push(...SEG.arms);
    faultPoints.push(13, 14);
    score -= 20;
  }
  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Lower your hands first, then curl up";
  else if (faults.includes("elbow-drift")) cue = "Elbows tight to your body";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;
  if (repCompleted) countRep(ctx, score);
  return { phase, repCompleted, formScore: score, faults, cue, primaryAngle: elbow, faultPoints, faultSegments };
}

function analyzeJumpingJack(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const lWrist = lm[15], rWrist = lm[16], lShoulder = lm[11], rShoulder = lm[12];
  const lAnkle = lm[27], rAnkle = lm[28];
  if (!visible(lWrist) || !visible(rWrist) || !visible(lShoulder) || !visible(rShoulder) || !visible(lAnkle) || !visible(rAnkle)) {
    return notVisibleFrame(ctx.state);
  }
  const armsUp = lWrist.y < lShoulder.y && rWrist.y < rShoulder.y;
  const feetApart = Math.abs(lAnkle.x - rAnkle.x) > Math.abs(lShoulder.x - rShoulder.x) * 1.3;
  const isOpen = armsUp && feetApart;
  let repCompleted = false;
  let startFault = false;
  if (!ctx.state.rangeReady) {
    ctx.state.phase = isOpen ? "down" : "up";
    if (!isOpen) ctx.state.rangeReady = true;
    else startFault = true;
  } else if (isOpen) {
    if (ctx.state.phase === "up" && ctx.now - ctx.state.lastRepAt > 400) {
      repCompleted = true;
      ctx.state.lastRepAt = ctx.now;
    }
    ctx.state.phase = "down";
  } else {
    ctx.state.phase = "up";
  }
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 95;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, [...SEG.arms, ...SEG.legs], [15, 16, 27, 28]);
  // Partial rep: only arms or only legs
  if (armsUp !== feetApart && (armsUp || feetApart)) {
    faults.push("partial");
    if (!armsUp) { faultSegments.push(...SEG.arms); faultPoints.push(15, 16); }
    if (!feetApart) { faultSegments.push(...SEG.legs); faultPoints.push(27, 28); }
    score = 70;
  }
  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Start closed with arms down and feet together";
  else if (faults.includes("partial")) cue = !armsUp ? "Raise your arms higher" : "Jump feet wider";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;
  if (repCompleted) countRep(ctx, score);
  return { phase: ctx.state.phase, repCompleted, formScore: score, faults, cue, faultPoints, faultSegments };
}

function analyzeHighKnees(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const lHip = lm[23], rHip = lm[24], lKnee = lm[25], rKnee = lm[26];
  if (!visible(lHip) || !visible(rHip) || !visible(lKnee) || !visible(rKnee)) return notVisibleFrame(ctx.state);
  const hipY = (lHip.y + rHip.y) / 2;
  const kneeUpL = lKnee.y < hipY + 0.02;
  const kneeUpR = rKnee.y < hipY + 0.02;
  const isHigh = kneeUpL || kneeUpR;
  let repCompleted = false;
  let startFault = false;
  if (!ctx.state.rangeReady) {
    ctx.state.phase = isHigh ? "down" : "up";
    if (!isHigh) ctx.state.rangeReady = true;
    else startFault = true;
  } else if (isHigh) {
    if (ctx.state.phase === "up" && ctx.now - ctx.state.lastRepAt > 250) {
      repCompleted = true;
      ctx.state.lastRepAt = ctx.now;
    }
    ctx.state.phase = "down";
  } else {
    ctx.state.phase = "up";
  }
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 90;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.legs, [25, 26]);
  // Knees too low
  const highest = Math.min(lKnee.y, rKnee.y);
  if (!isHigh && highest > hipY + 0.15) {
    faults.push("low-knees");
    faultSegments.push(...SEG.legs);
    faultPoints.push(25, 26);
    score = 65;
  }
  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Start with both feet down first";
  else if (faults.includes("low-knees")) cue = "Drive knees higher";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;
  if (repCompleted) countRep(ctx, score);
  return { phase: ctx.state.phase, repCompleted, formScore: score, faults, cue, faultPoints, faultSegments };
}

function staticHold(
  lm: Landmarks,
  ctx: AnalyzerCtx,
  opts: {
    checkAngle: number | null;
    goodMin: number;
    goodMax?: number;
    faultCode: string;
    cue: string;
    segments: [number, number][];
    points: number[];
    minVisibleCue?: string;
  },
): AnalysisFrame {
  if (opts.checkAngle === null) return notVisibleFrame(ctx.state, opts.minVisibleCue ?? "Show your full body");
  const good = opts.checkAngle >= opts.goodMin && (opts.goodMax === undefined || opts.checkAngle <= opts.goodMax);
  const dt = ctx.state.staticLastTick > 0 ? ctx.now - ctx.state.staticLastTick : 0;
  ctx.state.staticLastTick = ctx.now;
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 100;
  if (!good) {
    faults.push(opts.faultCode);
    faultSegments.push(...opts.segments);
    faultPoints.push(...opts.points);
    score = 55;
  } else {
    ctx.state.staticGoodMs += dt;
  }
  const seconds = Math.floor(ctx.state.staticGoodMs / 1000);
  const repCompleted = seconds > ctx.state.repCount;
  if (repCompleted) {
    ctx.state.repCount = seconds;
    recordScore(ctx.state, score);
  }
  return {
    phase: good ? "up" : "down",
    repCompleted,
    formScore: score,
    faults,
    cue: !good ? opts.cue : undefined,
    primaryAngle: opts.checkAngle,
    faultPoints,
    faultSegments,
  };
}

function analyzePlank(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const bodyLine = avgAngle(safeAngle(lm, 11, 23, 27), safeAngle(lm, 12, 24, 28));
  return staticHold(lm, ctx, {
    checkAngle: bodyLine,
    goodMin: 165,
    faultCode: "body-line",
    cue: "Straighten your body",
    segments: SEG.body,
    points: [23, 24],
  });
}

function analyzeSidePlank(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const bodyLine = avgAngle(safeAngle(lm, 11, 23, 27), safeAngle(lm, 12, 24, 28));
  return staticHold(lm, ctx, {
    checkAngle: bodyLine,
    goodMin: 160,
    faultCode: "hip-drop",
    cue: "Lift your hips",
    segments: SEG.body,
    points: [23, 24],
  });
}

function analyzeWallSit(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const knee = avgAngle(safeAngle(lm, 23, 25, 27), safeAngle(lm, 24, 26, 28));
  return staticHold(lm, ctx, {
    checkAngle: knee,
    goodMin: 80,
    goodMax: 110,
    faultCode: "knee-angle",
    cue: "Thighs parallel to floor",
    segments: SEG.legs,
    points: [25, 26],
  });
}

function analyzeSuperman(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  // Wrists and ankles above hip line
  const lWrist = lm[15], rWrist = lm[16], lAnkle = lm[27], rAnkle = lm[28], lHip = lm[23], rHip = lm[24];
  if (!visible(lHip) || !visible(rHip) || !visible(lWrist) || !visible(rWrist) || !visible(lAnkle) || !visible(rAnkle)) {
    return notVisibleFrame(ctx.state);
  }
  const hipY = (lHip.y + rHip.y) / 2;
  const armsUp = (lWrist.y + rWrist.y) / 2 < hipY;
  const legsUp = (lAnkle.y + rAnkle.y) / 2 < hipY + 0.02;
  const isUp = armsUp && legsUp;
  let repCompleted = false;
  let startFault = false;
  if (!ctx.state.rangeReady) {
    ctx.state.phase = isUp ? "up" : "down";
    if (!isUp) ctx.state.rangeReady = true;
    else startFault = true;
  } else if (isUp) {
    if (ctx.state.phase === "down" && ctx.now - ctx.state.lastRepAt > 700) {
      repCompleted = true;
      ctx.state.lastRepAt = ctx.now;
    }
    ctx.state.phase = "up";
  } else {
    ctx.state.phase = "down";
  }
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 95;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, [...SEG.arms, ...SEG.legs], [15, 16, 27, 28]);
  if (ctx.state.phase === "up" && !isUp) {
    if (!armsUp) { faults.push("arms-low"); faultSegments.push(...SEG.arms); faultPoints.push(15, 16); }
    if (!legsUp) { faults.push("legs-low"); faultSegments.push(...SEG.legs); faultPoints.push(27, 28); }
    score = 70;
  }
  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Start relaxed on the floor first";
  else if (faults.includes("arms-low")) cue = "Lift your arms higher";
  else if (faults.includes("legs-low")) cue = "Lift your legs higher";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;
  if (repCompleted) countRep(ctx, score);
  return { phase: ctx.state.phase, repCompleted, formScore: score, faults, cue, faultPoints, faultSegments };
}

function analyzeGluteBridge(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  // Hip angle: shoulder-hip-knee. Up ~170, Down ~120
  const hipAngle = avgAngle(safeAngle(lm, 11, 23, 25), safeAngle(lm, 12, 24, 26));
  if (hipAngle === null) return notVisibleFrame(ctx.state);
  const th: Thresholds = { upAbove: 165, downBelow: 130, minRepMs: 600, startPhase: "down" };
  const { repCompleted, phase, startFault } = updateRep(ctx.state, hipAngle, th, ctx.now);
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 95;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.hips, [23, 24]);
  if (phase === "up" && hipAngle < 160) {
    faults.push("low-hips");
    faultSegments.push(...SEG.hips);
    faultPoints.push(23, 24);
    score = 70;
  }
  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Lower your hips first, then bridge up";
  else if (faults.includes("low-hips")) cue = "Squeeze glutes, hips higher";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;
  if (repCompleted) countRep(ctx, score);
  return { phase, repCompleted, formScore: score, faults, cue, primaryAngle: hipAngle, faultPoints, faultSegments };
}

function analyzeCrunch(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  // Torso angle shoulder-hip-knee: crunched < 100, extended > 150
  const torso = avgAngle(safeAngle(lm, 11, 23, 25), safeAngle(lm, 12, 24, 26));
  if (torso === null) return notVisibleFrame(ctx.state);
  const th: Thresholds = { upAbove: 150, downBelow: 110, minRepMs: 500 };
  // For crunch, "down" = crunched. Rep = go from crunched back to extended.
  const { repCompleted, phase, startFault } = updateRep(ctx.state, torso, th, ctx.now);
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 90;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.torso, [11, 12, 23, 24]);
  if (phase === "down" && torso > 125) {
    faults.push("shallow");
    faultSegments.push(...SEG.torso);
    faultPoints.push(11, 12);
    score = 70;
  }
  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Lie back first, then curl up";
  else if (faults.includes("shallow")) cue = "Curl higher";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;
  if (repCompleted) countRep(ctx, score);
  return { phase, repCompleted, formScore: score, faults, cue, primaryAngle: torso, faultPoints, faultSegments };
}

function analyzeLegRaise(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  // Hip angle shoulder-hip-ankle: legs down ~180, legs up ~90
  const hipAngle = avgAngle(safeAngle(lm, 11, 23, 27), safeAngle(lm, 12, 24, 28));
  if (hipAngle === null) return notVisibleFrame(ctx.state);
  const th: Thresholds = { upAbove: 165, downBelow: 100, minRepMs: 700 };
  const { repCompleted, phase, startFault } = updateRep(ctx.state, hipAngle, th, ctx.now);
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 90;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.legs, [27, 28]);
  if (phase === "down" && hipAngle > 120) {
    faults.push("shallow");
    faultSegments.push(...SEG.legs);
    faultPoints.push(27, 28);
    score = 70;
  }
  const cue = faults.includes("start-position")
    ? "Lower your legs first, then raise them"
    : faults.includes("shallow") ? "Lift legs higher" : (repCompleted ? `${ctx.state.repCount + 1}` : undefined);
  if (repCompleted) countRep(ctx, score);
  return { phase, repCompleted, formScore: score, faults, cue, primaryAngle: hipAngle, faultPoints, faultSegments };
}

function analyzeCalfRaise(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  // Track heel-to-ankle vertical: heel above ankle when raised
  const lHeel = lm[29], rHeel = lm[30], lAnkle = lm[27], rAnkle = lm[28];
  if (!visible(lAnkle) || !visible(rAnkle) || !visible(lHeel) || !visible(rHeel)) return notVisibleFrame(ctx.state);
  const heelLift = ((lAnkle.y - lHeel.y) + (rAnkle.y - rHeel.y)) / 2;
  // Positive means heel is above ankle (raised)
  const raised = heelLift > 0.02;
  let repCompleted = false;
  let startFault = false;
  if (!ctx.state.rangeReady) {
    ctx.state.phase = raised ? "up" : "down";
    if (!raised) ctx.state.rangeReady = true;
    else startFault = true;
  } else if (raised) {
    if (ctx.state.phase === "down" && ctx.now - ctx.state.lastRepAt > 400) {
      repCompleted = true;
      ctx.state.lastRepAt = ctx.now;
    }
    ctx.state.phase = "up";
  } else {
    ctx.state.phase = "down";
  }
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 95;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.legs, [29, 30]);
  if (ctx.state.phase === "up" && heelLift < 0.04) {
    faults.push("low-lift");
    faultSegments.push(...SEG.legs);
    faultPoints.push(27, 28);
    score = 75;
  }
  const cue = faults.includes("start-position")
    ? "Start with heels down first"
    : faults.includes("low-lift") ? "Rise higher on your toes" : (repCompleted ? `${ctx.state.repCount + 1}` : undefined);
  if (repCompleted) countRep(ctx, score);
  return { phase: ctx.state.phase, repCompleted, formScore: score, faults, cue, faultPoints, faultSegments };
}

function analyzeTricepDip(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const elbow = avgAngle(safeAngle(lm, 11, 13, 15), safeAngle(lm, 12, 14, 16));
  if (elbow === null) return notVisibleFrame(ctx.state);
  const th: Thresholds = { upAbove: 160, downBelow: 100, minRepMs: 600 };
  const { repCompleted, phase, startFault } = updateRep(ctx.state, elbow, th, ctx.now);
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 95;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.arms, [13, 14]);
  if (phase === "down" && elbow > 115) {
    faults.push("shallow");
    faultSegments.push(...SEG.arms);
    faultPoints.push(13, 14);
    score = 70;
  }
  const cue = faults.includes("start-position")
    ? "Start with arms straight first"
    : faults.includes("shallow") ? "Lower deeper" : (repCompleted ? `${ctx.state.repCount + 1}` : undefined);
  if (repCompleted) countRep(ctx, score);
  return { phase, repCompleted, formScore: score, faults, cue, primaryAngle: elbow, faultPoints, faultSegments };
}

function analyzeMountainClimber(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const lHip = lm[23], rHip = lm[24], lKnee = lm[25], rKnee = lm[26];
  if (!visible(lHip) || !visible(rHip) || !visible(lKnee) || !visible(rKnee)) return notVisibleFrame(ctx.state);
  // Knee driven toward chest = knee.y noticeably above hip.y (image coords)
  const hipY = (lHip.y + rHip.y) / 2;
  const kneeIn = Math.min(lKnee.y, rKnee.y) < hipY + 0.05;
  let repCompleted = false;
  let startFault = false;
  if (!ctx.state.rangeReady) {
    ctx.state.phase = kneeIn ? "down" : "up";
    if (!kneeIn) ctx.state.rangeReady = true;
    else startFault = true;
  } else if (kneeIn) {
    if (ctx.state.phase === "up" && ctx.now - ctx.state.lastRepAt > 250) {
      repCompleted = true;
      ctx.state.lastRepAt = ctx.now;
    }
    ctx.state.phase = "down";
  } else {
    ctx.state.phase = "up";
  }
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 95;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.legs, [25, 26]);
  const body = avgAngle(safeAngle(lm, 11, 23, 27), safeAngle(lm, 12, 24, 28));
  if (body !== null && body < 155) {
    faults.push("hip-sag");
    faultSegments.push(...SEG.body);
    faultPoints.push(23, 24);
    score = 70;
  }
  const cue = faults.includes("start-position")
    ? "Start in plank with legs back first"
    : faults.includes("hip-sag") ? "Flatten your back" : (repCompleted ? `${ctx.state.repCount + 1}` : undefined);
  if (repCompleted) countRep(ctx, score);
  return { phase: ctx.state.phase, repCompleted, formScore: score, faults, cue, faultPoints, faultSegments };
}

function analyzeBurpee(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  // Simple: count based on hip vertical position cycle (low -> high)
  const lHip = lm[23], rHip = lm[24];
  if (!visible(lHip) || !visible(rHip)) return notVisibleFrame(ctx.state);
  const hipY = (lHip.y + rHip.y) / 2;
  // Down = hips low in frame (large y). Up = hips high (small y).
  const th: Thresholds = { upAbove: 0.55, downBelow: 0.75, minRepMs: 1200 };
  // Reuse rep machine treating hipY as inverted angle: down=high y, up=low y
  // Convert: use (1 - hipY) so up phase corresponds to small y (standing).
  const metric = 1 - hipY;
  const { repCompleted, phase, startFault } = updateRep(ctx.state, metric, { upAbove: 0.55, downBelow: 0.35, minRepMs: 1200 }, ctx.now);
  void th;
  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 90;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.body, [23, 24]);
  if (repCompleted) countRep(ctx, score);
  const cue = faults.includes("start-position") ? "Stand tall first, then start" : (repCompleted ? `${ctx.state.repCount}` : undefined);
  return { phase, repCompleted, formScore: score, faults, cue, faultPoints, faultSegments };
}

function analyzeSquatJump(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  return analyzeSquat(lm, ctx);
}

function analyzeRussianTwist(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const lSh = lm[11], rSh = lm[12], lHip = lm[23], rHip = lm[24];
  if (!visible(lSh) || !visible(rSh) || !visible(lHip) || !visible(rHip)) return notVisibleFrame(ctx.state);
  // Rotation: sign of (shoulder midpoint x - hip midpoint x)
  const rot = ((lSh.x + rSh.x) / 2) - ((lHip.x + rHip.x) / 2);
  const side = rot > 0.03 ? "right" : rot < -0.03 ? "left" : "center";
  let repCompleted = false;
  if (side !== "center") {
    // Count when side flips
    const prev = ctx.state.phase === "up" ? "right" : ctx.state.phase === "down" ? "left" : "center";
    if (prev !== "center" && prev !== side && ctx.now - ctx.state.lastRepAt > 300) {
      repCompleted = true;
      ctx.state.lastRepAt = ctx.now;
    }
    ctx.state.phase = side === "right" ? "up" : "down";
  }
  if (repCompleted) countRep(ctx, 90);
  return { phase: ctx.state.phase, repCompleted, formScore: 90, faults: [], cue: repCompleted ? `${ctx.state.repCount}` : undefined };
}

function analyzeBicycleCrunch(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  // Alternate: left elbow near right knee, then right elbow near left knee
  const lElb = lm[13], rElb = lm[14], lKnee = lm[25], rKnee = lm[26];
  if (!visible(lElb) || !visible(rElb) || !visible(lKnee) || !visible(rKnee)) return notVisibleFrame(ctx.state);
  const dLR = Math.hypot(lElb.x - rKnee.x, lElb.y - rKnee.y);
  const dRL = Math.hypot(rElb.x - lKnee.x, rElb.y - lKnee.y);
  const side = dLR < 0.15 ? "LR" : dRL < 0.15 ? "RL" : null;
  let repCompleted = false;
  if (side) {
    const prev = ctx.state.phase === "up" ? "LR" : ctx.state.phase === "down" ? "RL" : null;
    if (prev && prev !== side && ctx.now - ctx.state.lastRepAt > 400) {
      repCompleted = true;
      ctx.state.lastRepAt = ctx.now;
    }
    ctx.state.phase = side === "LR" ? "up" : "down";
  }
  if (repCompleted) countRep(ctx, 90);
  return { phase: ctx.state.phase, repCompleted, formScore: 90, faults: [], cue: repCompleted ? `${ctx.state.repCount}` : undefined };
}

function analyzeSumoSquat(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const kneeSafe = ctx.conditions.includes("knee");
  const lKnee = safeAngle(lm, 23, 25, 27);
  const rKnee = safeAngle(lm, 24, 26, 28);
  const knee = avgAngle(lKnee, rKnee);
  if (knee === null) return notVisibleFrame(ctx.state);

  const th: Thresholds = { upAbove: 160, downBelow: kneeSafe ? 110 : 95, minRepMs: 600 };
  const { repCompleted, phase, startFault } = updateRep(ctx.state, knee, th, ctx.now);

  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 100;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.legs, [25, 26]);

  const lAnkle = lm[27], rAnkle = lm[28];
  if (lAnkle && rAnkle && visible(lAnkle) && visible(rAnkle)) {
    const width = Math.abs(lAnkle.x - rAnkle.x);
    if (width < 0.25 && phase === "up") {
      faults.push("narrow-stance");
      faultSegments.push(...SEG.legs);
      faultPoints.push(27, 28);
      score -= 15;
    }
  }

  if (phase === "down" && !kneeSafe && knee > 110) {
    faults.push("shallow");
    faultSegments.push(...SEG.legs);
    faultPoints.push(25, 26);
    score -= 15;
  }
  score = Math.max(0, score);

  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Stand in wide sumo stance first";
  else if (faults.includes("narrow-stance")) cue = "Widen your feet for sumo squat";
  else if (faults.includes("shallow") && phase === "down") cue = "Sit deeper";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;

  if (repCompleted) countRep(ctx, score);
  return { phase, repCompleted, formScore: score, faults, cue, primaryAngle: knee, faultPoints, faultSegments };
}

function analyzeDiamondPushup(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const shoulderSafe = ctx.conditions.includes("shoulder");
  const elbow = avgAngle(safeAngle(lm, 11, 13, 15), safeAngle(lm, 12, 14, 16));
  if (elbow === null) return notVisibleFrame(ctx.state, "Side-on to camera");
  const th: Thresholds = { upAbove: 160, downBelow: shoulderSafe ? 110 : 90, minRepMs: 700 };
  const { repCompleted, phase, startFault } = updateRep(ctx.state, elbow, th, ctx.now);

  const faults: string[] = [];
  const faultSegments: [number, number][] = [];
  const faultPoints: number[] = [];
  let score = 100;
  score -= markStartFault(startFault, faults, faultSegments, faultPoints, SEG.arms, [13, 14]);

  const bodyLine = avgAngle(safeAngle(lm, 11, 23, 27), safeAngle(lm, 12, 24, 28));
  if (bodyLine !== null && bodyLine < 160) {
    faults.push("hip-sag");
    faultSegments.push(...SEG.body);
    faultPoints.push(23, 24);
    score -= 25;
  }
  score = Math.max(0, score);

  let cue: string | undefined;
  if (faults.includes("start-position")) cue = "Start in diamond push-up plank";
  else if (faults.includes("hip-sag")) cue = "Keep core tight";
  else if (repCompleted) cue = `${ctx.state.repCount + 1}`;

  if (repCompleted) countRep(ctx, score);
  return { phase, repCompleted, formScore: score, faults, cue, primaryAngle: elbow, faultPoints, faultSegments };
}

function analyzeSkaterJumps(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const lAnkle = lm[27], rAnkle = lm[28];
  if (!visible(lAnkle) || !visible(rAnkle)) return notVisibleFrame(ctx.state);

  const dist = Math.abs(lAnkle.x - rAnkle.x);
  const side = lAnkle.x < rAnkle.x ? "left" : "right";
  let repCompleted = false;

  if (dist > 0.25) {
    const prevSide = ctx.state.phase === "up" ? "left" : ctx.state.phase === "down" ? "right" : null;
    if (prevSide && prevSide !== side && ctx.now - ctx.state.lastRepAt > 400) {
      repCompleted = true;
      ctx.state.lastRepAt = ctx.now;
    }
    ctx.state.phase = side === "left" ? "up" : "down";
  }

  if (repCompleted) countRep(ctx, 95);
  return { phase: ctx.state.phase, repCompleted, formScore: 95, faults: [], cue: repCompleted ? `${ctx.state.repCount}` : undefined };
}

function analyzeFlutterKicks(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const lAnkle = lm[27], rAnkle = lm[28];
  if (!visible(lAnkle) || !visible(rAnkle)) return notVisibleFrame(ctx.state);

  const dy = Math.abs(lAnkle.y - rAnkle.y);
  let repCompleted = false;

  if (dy > 0.08) {
    const activeLeg = lAnkle.y < rAnkle.y ? "left" : "right";
    const prevLeg = ctx.state.phase === "up" ? "left" : ctx.state.phase === "down" ? "right" : null;
    if (prevLeg && prevLeg !== activeLeg && ctx.now - ctx.state.lastRepAt > 350) {
      repCompleted = true;
      ctx.state.lastRepAt = ctx.now;
    }
    ctx.state.phase = activeLeg === "left" ? "up" : "down";
  }

  if (repCompleted) countRep(ctx, 90);
  return { phase: ctx.state.phase, repCompleted, formScore: 90, faults: [], cue: repCompleted ? `${ctx.state.repCount}` : undefined };
}

function analyzeShoulderTap(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const lWrist = lm[15], rWrist = lm[16], lShoulder = lm[11], rShoulder = lm[12];
  if (!visible(lWrist) || !visible(rWrist) || !visible(lShoulder) || !visible(rShoulder)) {
    return notVisibleFrame(ctx.state, "High plank position");
  }

  const dL = Math.hypot(lWrist.x - rShoulder.x, lWrist.y - rShoulder.y);
  const dR = Math.hypot(rWrist.x - lShoulder.x, rWrist.y - lShoulder.y);
  const side = dL < 0.18 ? "left" : dR < 0.18 ? "right" : null;
  let repCompleted = false;

  if (side) {
    const prev = ctx.state.phase === "up" ? "left" : ctx.state.phase === "down" ? "right" : null;
    if (prev && prev !== side && ctx.now - ctx.state.lastRepAt > 400) {
      repCompleted = true;
      ctx.state.lastRepAt = ctx.now;
    }
    ctx.state.phase = side === "left" ? "up" : "down";
  }

  if (repCompleted) countRep(ctx, 95);
  return { phase: ctx.state.phase, repCompleted, formScore: 95, faults: [], cue: repCompleted ? `${ctx.state.repCount}` : undefined };
}

function analyzeBirdDog(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const lWrist = lm[15], rWrist = lm[16], lAnkle = lm[27], rAnkle = lm[28];
  if (!visible(lWrist) || !visible(rWrist) || !visible(lAnkle) || !visible(rAnkle)) {
    return notVisibleFrame(ctx.state);
  }

  const extL = lWrist.y < lm[11].y + 0.1 && rAnkle.y < lm[24].y + 0.15;
  const extR = rWrist.y < lm[12].y + 0.1 && lAnkle.y < lm[23].y + 0.15;
  const side = extL ? "left" : extR ? "right" : null;
  let repCompleted = false;

  if (side) {
    const prev = ctx.state.phase === "up" ? "left" : ctx.state.phase === "down" ? "right" : null;
    if (prev && prev !== side && ctx.now - ctx.state.lastRepAt > 500) {
      repCompleted = true;
      ctx.state.lastRepAt = ctx.now;
    }
    ctx.state.phase = side === "left" ? "up" : "down";
  }

  if (repCompleted) countRep(ctx, 90);
  return { phase: ctx.state.phase, repCompleted, formScore: 90, faults: [], cue: repCompleted ? `${ctx.state.repCount}` : undefined };
}

const MAP: Record<string, (lm: Landmarks, ctx: AnalyzerCtx) => AnalysisFrame> = {
  squat: analyzeSquat,
  pushup: analyzePushup,
  lunge: analyzeLunge,
  "reverse-lunge": (lm, ctx) => analyzeLunge(lm, ctx, true),
  "shoulder-press": analyzeShoulderPress,
  "bicep-curl": analyzeBicepCurl,
  "jumping-jack": analyzeJumpingJack,
  "high-knees": analyzeHighKnees,
  plank: analyzePlank,
  "side-plank": analyzeSidePlank,
  "wall-sit": analyzeWallSit,
  superman: analyzeSuperman,
  "glute-bridge": analyzeGluteBridge,
  crunch: analyzeCrunch,
  "leg-raise": analyzeLegRaise,
  "calf-raise": analyzeCalfRaise,
  "tricep-dip": analyzeTricepDip,
  "mountain-climber": analyzeMountainClimber,
  burpee: analyzeBurpee,
  "squat-jump": analyzeSquatJump,
  "russian-twist": analyzeRussianTwist,
  "bicycle-crunch": analyzeBicycleCrunch,
  "sumo-squat": analyzeSumoSquat,
  "diamond-pushup": analyzeDiamondPushup,
  "skater-jumps": analyzeSkaterJumps,
  "flutter-kicks": analyzeFlutterKicks,
  "shoulder-tap": analyzeShoulderTap,
  "bird-dog": analyzeBirdDog,
};

export function analyzeFrame(lm: Landmarks, ctx: AnalyzerCtx): AnalysisFrame {
  const prevPhase = ctx.state.phase;
  const edgeFault = frameEdgeFault(ctx.viewLandmarks ?? lm, ctx.slug);
  if (edgeFault) {
    ctx.state.repQualityFrames += 1;
    ctx.state.repFaultFrames += 1;
    return { ...edgeFault, phase: ctx.state.phase };
  }
  // Smooth landmarks first to reduce jitter and improve angle accuracy.
  const smoothed = smoothLandmarks(ctx.state, lm);
  const fn = MAP[ctx.slug] ?? analyzeSquat;
  const frame = fn(smoothed, ctx);
  // Post-process: apply condition-based fault suppression and score floors.
  const adj = condAdj(ctx.conditions, ctx.slug);
  const filtered = applyCond(frame.faults, adj);
  const removed = frame.faults.length - filtered.length;
  let score = frame.formScore;
  if (removed > 0) {
    // Reward removed faults since they don't apply to this user
    score = Math.min(100, score + removed * 15);
  }
  if (adj.scoreFloor !== undefined) score = Math.max(adj.scoreFloor, score);
  const realFaults = filtered.filter((f) => f !== "not-visible");
  ctx.state.repQualityFrames += 1;
  if (realFaults.length > 0) ctx.state.repFaultFrames += 1;

  let repCompleted = frame.repCompleted;
  let cue = frame.cue;
  let finalFaults = filtered;
  let finalFaultSegments = filtered.length > 0 ? frame.faultSegments : undefined;
  let finalFaultPoints = filtered.length > 0 ? frame.faultPoints : undefined;

  // Half-rep detection: the moment the user reaches the "down" bottom of the rep
  // (phase flipped from up/unknown → down) is the "half rep" point. If they've
  // been accumulating faults during the descent, flag it so voice can correct
  // BEFORE the rep completes.
  let halfRepFault = false;
  if (prevPhase !== "down" && frame.phase === "down" && ctx.state.repFaultFrames >= 2) {
    halfRepFault = true;
  }

  if (frame.repCompleted) {
    const totalFrames = Math.max(1, ctx.state.repQualityFrames);
    const redFrames = ctx.state.repFaultFrames;
    const sustainedRed = (redFrames >= 5 && redFrames / totalFrames >= 0.33) || redFrames >= 12;
    const badFinish = realFaults.length > 0 && score < 70;
    if (sustainedRed || badFinish) {
      undoLastCountedRep(ctx.state);
      repCompleted = false;
      if (finalFaults.length === 0) finalFaults = ["bad-rep"];
      finalFaultSegments = finalFaultSegments ?? SEG.body;
      finalFaultPoints = finalFaultPoints ?? [23, 24];
      cue = frame.cue && realFaults.length > 0 ? frame.cue : "Fix form before counting";
      score = Math.min(score, 60);
    }
    ctx.state.repQualityFrames = 0;
    ctx.state.repFaultFrames = 0;
    ctx.state.lastCountedScore = null;
  }
  // If we suppressed the fault that produced the cue, drop the cue too.
  const cueStillValid = finalFaults.length > 0 || repCompleted;
  return {
    ...frame,
    repCompleted,
    faults: finalFaults,
    formScore: score,
    cue: cueStillValid ? cue : undefined,
    faultSegments: finalFaults.length > 0 ? finalFaultSegments : undefined,
    faultPoints: finalFaults.length > 0 ? finalFaultPoints : undefined,
    halfRepFault,
  };
}

export const POSE_CONNECTIONS: [number, number][] = [
  [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 12], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
  [27, 31], [28, 32],
];
