import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { getPoseLandmarker } from "@/lib/pose/mediapipe";
import {
  analyzeFrame,
  createState,
  POSE_CONNECTIONS,
  type AnalysisState,
  type ConditionCode,
  type Landmarks,
} from "@/lib/pose/exercises";
import { speak, silence, getVoiceCueForFault, getRepPhrase, unlockAudio } from "@/lib/pose/voice";
import { startSession, logRepBatch, finishSession } from "@/lib/session.functions";
import { markExerciseComplete } from "@/lib/programs.functions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pause, Play, Square, SwitchCamera, ChevronLeft, Info, X, Camera as CameraIcon } from "lucide-react";
import { toast } from "sonner";
import { visualFor } from "@/lib/exercise-visuals";
import { getLocalPrefs } from "@/lib/local-prefs";

type Exercise = {
  id: string;
  slug: string;
  name: string;
  met: number;
  is_static: boolean;
  default_reps: number;
  default_sets?: number;
  category?: string;
  description?: string;
  tips?: string[];
  target_muscles?: string[];
};

interface ProgramContext {
  programId: string;
  day: number;
  idx: number;
  total: number;
  nextSlug?: string;
  nextName?: string;
}

interface Props {
  exercise: Exercise;
  conditions: ConditionCode[];
  weightKg: number;
  voiceEnabled: boolean;
  voiceRate: number;
  cameraFacing: "user" | "environment";
  programContext?: ProgramContext;
}

interface PendingEvent {
  rep_number: number;
  form_score: number;
  faults: string[];
  ts: string;
}

export function WorkoutSession(props: Props) {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const analysisRef = useRef<AnalysisState>(createState());
  const pendingRef = useRef<PendingEvent[]>([]);
  const sessionIdRef = useRef<string | null>(null);
  const startedAtRef = useRef<number>(performance.now());
  const pausedRef = useRef<boolean>(false);
  const finishedRef = useRef<boolean>(false);
  const lastCueRef = useRef<number>(0);
  const lastFaultRef = useRef<string>("");
  const faultStartRef = useRef<number>(0);
  const lastSpokenFaultRef = useRef<string>("");
  const facingRef = useRef<"user" | "environment">(props.cameraFacing);

  const [status, setStatus] = useState<"intro" | "loading" | "permission" | "ready" | "running" | "paused" | "error" | "countdown">("intro");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [reps, setReps] = useState(0);
  const [formScore, setFormScore] = useState(100);
  const [currentFault, setCurrentFault] = useState<string>("");
  const [elapsed, setElapsed] = useState(0);
  const [showHowTo, setShowHowTo] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">(props.cameraFacing);
  const [countdown, setCountdown] = useState<number>(0);
  const [completedOverlay, setCompletedOverlay] = useState<null | { hasNext: boolean; nextName?: string }>(null);
  const v = visualFor(props.exercise.slug, props.exercise.category);
  const prefsRef = useRef(getLocalPrefs());
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const landmarkerRef = useRef<Awaited<ReturnType<typeof getPoseLandmarker>> | null>(null);
  const lockedAthleteRef = useRef<{ cx: number; cy: number; scale: number; lastSeenMs: number } | null>(null);

  const startFn = startSession;
  const batchFn = logRepBatch;
  const finishFn = finishSession;
  const markExFn = markExerciseComplete;

  // Preload the pose model as soon as the intro screen mounts so it's ready
  // by the time the user taps Start — removes ~1–3s of perceived delay.
  useEffect(() => {
    getPoseLandmarker()
      .then((lm) => { landmarkerRef.current = lm; })
      .catch(() => { /* handled on Start */ });
  }, []);

  // Flush pending events to server every 5s or on 10+ events
  const flushEvents = useCallback(async () => {
    if (!sessionIdRef.current || pendingRef.current.length === 0) return;
    const batch = pendingRef.current.splice(0, pendingRef.current.length);
    try {
      await batchFn({ data: { sessionId: sessionIdRef.current, events: batch } });
    } catch (e) {
      // Restore for retry
      pendingRef.current.unshift(...batch);
      console.error("flush failed", e);
    }
  }, [batchFn]);

  useEffect(() => {
    const t = setInterval(flushEvents, 5000);
    return () => clearInterval(t);
  }, [flushEvents]);

  // Camera setup
  const startCamera = useCallback(async (facing: "user" | "environment") => {
    try {
      // Stop previous stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }

      if (!navigator.mediaDevices) {
        throw new Error("Camera API is not available.");
      }

      if (!navigator.mediaDevices.getUserMedia) {
        throw new Error("getUserMedia is not supported.");
      }

      let permission;

      try {
        permission = await navigator.permissions.query({
          name: "camera" as PermissionName,
        });

        if (permission.state === "denied") {
          throw new Error("Camera permission denied.");
        }
      } catch {
        // Ignore if browser doesn't support Permissions API
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: {
            ideal: facing,
          },
          width: {
            ideal: 1280,
          },
          height: {
            ideal: 720,
          },
        },
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;

        await videoRef.current.play();

        await new Promise(resolve => setTimeout(resolve, 300));
      }

      return true;
    } catch (err) {
      console.error(err);

      const message =
        err instanceof Error
          ? err.message
          : "Unable to access camera.";

      setErrorMsg(message);

      setStatus("error");

      return false;
    }
  }, []);

  const beginWorkout = useCallback(async () => {
    unlockAudio();
    prefsRef.current = getLocalPrefs();
    facingRef.current = facing;
    setStatus("loading");

    // Kick everything off in parallel — model, camera, and server session.
    const modelPromise = getPoseLandmarker().then((lm) => {
      landmarkerRef.current = lm;
      return lm;
    });
    const cameraPromise = startCamera(facingRef.current);
    const sessionPromise = startFn({ data: { exerciseId: props.exercise.id } }).catch((e: unknown) => {
      console.error("start session failed", e);
      return null;
    });

    try {
      await modelPromise;
    } catch {
      setErrorMsg("Failed to load pose model");
      setStatus("error");
      return;
    }

    setStatus("permission");
    const camOk = await cameraPromise;
    await new Promise(resolve => setTimeout(resolve, 300));
    if (!camOk) return;

    // Fire wake lock in the background (non-blocking)
    if (prefsRef.current.keepAwake) {
      (async () => {
        try {
          const wl = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen");
          if (wl) wakeLockRef.current = wl;
        } catch { /* ignore */ }
      })();
    }

    // Countdown runs while the server session request finishes in the background
    const cd = prefsRef.current.countdown;
    if (cd > 0) {
      setStatus("countdown");
      for (let n = cd; n > 0; n--) {
        setCountdown(n);
        if (props.voiceEnabled) speak(String(n), { rate: props.voiceRate, force: true });
        await new Promise((r) => setTimeout(r, 1000));
      }
      setCountdown(0);
    }

    const sessionRes = await sessionPromise;
    if (!sessionRes) {
      toast.error("Couldn't start session. Please retry.");
      setStatus("error");
      return;
    }
    sessionIdRef.current = sessionRes.sessionId;

    startedAtRef.current = performance.now();
    pausedRef.current = false;
    setStatus("running");
    loop();
    if (props.voiceEnabled) speak(`Ready! ${props.exercise.name}. Let's go!`, { rate: props.voiceRate, force: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.exercise.id, props.exercise.name, props.voiceEnabled, props.voiceRate, facing, startCamera, startFn]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      silence();
      wakeLockRef.current?.release().catch(() => undefined);
    };
  }, []);


  // Elapsed timer
  useEffect(() => {
    if (status !== "running") return;
    const t = setInterval(() => {
      setElapsed(Math.floor((performance.now() - startedAtRef.current) / 1000));
    }, 250);
    return () => clearInterval(t);
  }, [status]);

  interface LockedAthlete {
    cx: number;
    cy: number;
    scale: number;
    lastSeenMs: number;
  }

  function computePersonMetrics(lm: Landmarks): { cx: number; cy: number; scale: number; visibility: number } | null {
    const lSh = lm[11], rSh = lm[12], lHip = lm[23], rHip = lm[24];
    if (!lSh || !rSh || !lHip || !rHip) return null;

    const vis = ((lSh.visibility ?? 1) + (rSh.visibility ?? 1) + (lHip.visibility ?? 1) + (rHip.visibility ?? 1)) / 4;
    if (vis < 0.25) return null;

    const cx = (lSh.x + rSh.x + lHip.x + rHip.x) / 4;
    const cy = (lSh.y + rSh.y + lHip.y + rHip.y) / 4;

    const torsoH = Math.hypot((lSh.x + rSh.x) / 2 - (lHip.x + rHip.x) / 2, (lSh.y + rSh.y) / 2 - (lHip.y + rHip.y) / 2);
    const torsoW = Math.hypot(lSh.x - rSh.x, lSh.y - rSh.y);
    const scale = Math.max(0.001, torsoH * torsoW);

    return { cx, cy, scale, visibility: vis };
  }

  function getBestPoseIndex(
    allLandmarks: Landmarks[] | undefined,
    lockedRef: React.MutableRefObject<LockedAthlete | null>,
    nowMs: number
  ): number {
    if (!allLandmarks || allLandmarks.length === 0) return -1;

    const candidates = allLandmarks
      .map((lm, idx) => ({ idx, metrics: computePersonMetrics(lm) }))
      .filter((c): c is { idx: number; metrics: NonNullable<ReturnType<typeof computePersonMetrics>> } => c.metrics !== null);

    if (candidates.length === 0) return 0;

    const locked = lockedRef.current;

    // Initial selection or lock expired (>2.5s lost):
    // Strictly select the person CLOSEST TO CAMERA (largest torso scale & highest landmark visibility)
    if (!locked || nowMs - locked.lastSeenMs > 2500) {
      candidates.sort((a, b) => (b.metrics.scale * b.metrics.visibility) - (a.metrics.scale * a.metrics.visibility));
      const primary = candidates[0];
      lockedRef.current = {
        cx: primary.metrics.cx,
        cy: primary.metrics.cy,
        scale: primary.metrics.scale,
        lastSeenMs: nowMs,
      };
      return primary.idx;
    }

    // Persistent tracking: Filter out background people (scale < 50% of locked primary athlete)
    const validCandidates = candidates.filter((c) => c.metrics.scale >= locked.scale * 0.50);
    const pool = validCandidates.length > 0 ? validCandidates : candidates;

    let bestIdx = pool[0].idx;
    let bestScore = Infinity;
    let bestMetrics = pool[0].metrics;

    for (const c of pool) {
      const dist = Math.hypot(c.metrics.cx - locked.cx, c.metrics.cy - locked.cy);
      const scalePenalty = Math.abs(c.metrics.scale - locked.scale) / (locked.scale + 0.0001);
      const score = dist * 3.0 + scalePenalty * 2.5;

      if (score < bestScore) {
        bestScore = score;
        bestIdx = c.idx;
        bestMetrics = c.metrics;
      }
    }

    // Smoothly update centroid with Exponential Moving Average (EMA)
    const alpha = 0.25;
    lockedRef.current = {
      cx: alpha * bestMetrics.cx + (1 - alpha) * locked.cx,
      cy: alpha * bestMetrics.cy + (1 - alpha) * locked.cy,
      scale: alpha * bestMetrics.scale + (1 - alpha) * locked.scale,
      lastSeenMs: nowMs,
    };

    return bestIdx;
  }

  const loop = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) {
      rafRef.current = requestAnimationFrame(loop);
      return;
    }
    if (pausedRef.current || finishedRef.current) {
      rafRef.current = requestAnimationFrame(loop);
      return;
    }
    const landmarker = landmarkerRef.current;
    if (!landmarker) {
      rafRef.current = requestAnimationFrame(loop);
      return;
    }
    if (
        video.readyState !== HTMLMediaElement.HAVE_ENOUGH_DATA ||
        video.videoWidth === 0 ||
        video.videoHeight === 0
    ) {
        rafRef.current = requestAnimationFrame(loop);
        return;
    }
    const now = performance.now();
    let result;
    try {
      result = landmarker.detectForVideo(video, now);
    } catch {
      rafRef.current = requestAnimationFrame(loop);
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) {
      rafRef.current = requestAnimationFrame(loop);
      return;
    }
    ctx2d.clearRect(0, 0, canvas.width, canvas.height);

    if (result.landmarks && result.landmarks.length > 0) {
      const bestIdx = getBestPoseIndex(result.landmarks as Landmarks[], lockedAthleteRef, now);
      const poseIdx = bestIdx >= 0 ? bestIdx : 0;

      const lm = result.landmarks[poseIdx] as Landmarks;
      const viewLm = result.landmarks[poseIdx] as Landmarks;

      const frame = analyzeFrame(lm, {
        slug: props.exercise.slug,
        conditions: props.conditions,
        state: analysisRef.current,
        now,
        viewLandmarks: viewLm,
        worldLandmarks: result.worldLandmarks?.[poseIdx] as Landmarks | undefined,
      });

      if (prefsRef.current.showSkeleton) {
        drawSkeleton(ctx2d, viewLm, canvas.width, canvas.height, frame.faultSegments, frame.faultPoints);
      }

      if (frame.repCompleted) {
        setReps(analysisRef.current.repCount);
        if (prefsRef.current.haptics && typeof navigator !== "undefined" && "vibrate" in navigator) {
          try { navigator.vibrate?.(40); } catch { /* ignore */ }
        }
        pendingRef.current.push({
          rep_number: analysisRef.current.repCount,
          form_score: frame.formScore,
          faults: frame.faults,
          ts: new Date().toISOString(),
        });
        if (pendingRef.current.length >= 10) flushEvents();
      }

      // ── Voice feedback policy ──────────────────────────────────────────────
      // 1. Rep completed  → motivating phrase with count (highest priority)
      // 2. Half-rep fault → immediate correction cue
      // 3. Sustained fault (≥800ms) → actionable correction, max every 3.5s
      const activeFault = frame.faults.find((f) => f !== "not-visible") ?? "";
      if (props.voiceEnabled) {
        if (frame.repCompleted && now - lastCueRef.current > 350) {
          // Use smart phrase: "10! Halfway!", "One more!" etc.
          const phrase = getRepPhrase(
            analysisRef.current.repCount,
            props.exercise.default_reps ?? 10
          );
          speak(phrase, { rate: props.voiceRate, priority: true });
          lastCueRef.current = now;
          lastSpokenFaultRef.current = "";
        } else if (frame.halfRepFault && activeFault && now - lastCueRef.current > 500) {
          const cue = getVoiceCueForFault(activeFault, frame.cue);
          speak(cue, { rate: props.voiceRate, priority: true });
          lastCueRef.current = now;
          lastSpokenFaultRef.current = activeFault;
        } else if (activeFault && frame.cue) {
          if (activeFault !== lastFaultRef.current) {
            faultStartRef.current = now;
          }
          const sustainedMs = now - faultStartRef.current;
          // 800ms debounce before first cue; 3500ms before repeating same fault
          if (
            sustainedMs >= 800 &&
            (activeFault !== lastSpokenFaultRef.current || now - lastCueRef.current > 3500)
          ) {
            const cue = getVoiceCueForFault(activeFault, frame.cue);
            speak(cue, { rate: props.voiceRate, priority: true });
            lastCueRef.current = now;
            lastSpokenFaultRef.current = activeFault;
          }
        } else {
          faultStartRef.current = now;
          lastSpokenFaultRef.current = "";
        }
      }
      lastFaultRef.current = activeFault;

      setFormScore(frame.formScore);
      setCurrentFault(frame.faults[0] ?? "");
    }
    rafRef.current = requestAnimationFrame(loop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flushEvents, props.conditions, props.exercise.slug, props.voiceEnabled, props.voiceRate]);

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setStatus(pausedRef.current ? "paused" : "running");
  };

  const flipCamera = async () => {
    const next = facingRef.current === "user" ? "environment" : "user";
    facingRef.current = next;
    setFacing(next);
    await startCamera(next);
  };

  const finish = async (abandoned = false) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    cancelAnimationFrame(rafRef.current);
    silence();
    await flushEvents();
    const durationSec = Math.max(0, Math.floor((performance.now() - startedAtRef.current) / 1000));
    const st = analysisRef.current;
    const avg = st.scoreN > 0 ? st.scoreSum / st.scoreN : 0;
    const cals = props.exercise.met * props.weightKg * (durationSec / 3600);
    if (!sessionIdRef.current) {
      if (props.programContext) {
        navigate({ to: "/program/day/$day", params: { day: String(props.programContext.day) } });
      } else {
        navigate({ to: "/dashboard" });
      }
      return;
    }
    try {
      const res = await finishFn({
        data: {
          sessionId: sessionIdRef.current,
          totalReps: st.repCount,
          avgFormScore: Number(avg.toFixed(2)),
          durationSeconds: durationSec,
          caloriesBurned: Number(cals.toFixed(2)),
          abandoned,
        },
      });
      if (res.unlocked.length > 0) {
        toast.success(`🏆 Achievement unlocked: ${res.unlocked.join(", ")}`);
      }
    } catch (e) {
      console.error(e);
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());

    const pc = props.programContext;
    if (pc && !abandoned) {
      try {
        await markExFn({ data: { programId: pc.programId, dayNum: pc.day, index: pc.idx } });
      } catch (e) {
        console.error("markExerciseComplete failed", e);
      }
      try { speak("Exercise complete"); } catch { /* noop */ }
      setCompletedOverlay({ hasNext: !!pc.nextSlug, nextName: pc.nextName });
      return; // stay on page; overlay controls navigation
    }

    // If abandoned during a program workout, go back to the day page
    if (pc && abandoned) {
      navigate({ to: "/program/day/$day", params: { day: String(pc.day) } });
      return;
    }

    navigate({ to: "/history/$sessionId", params: { sessionId: sessionIdRef.current } });
  };

  if (status === "error") {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <Card className="p-6 max-w-sm text-center space-y-3">
          <h2 className="font-semibold">Camera unavailable</h2>
          <p className="text-sm text-muted-foreground">{errorMsg}</p>
          <p className="text-xs text-muted-foreground">Open PoseFit in a real browser tab (not this preview iframe) and grant camera permission.</p>
          <Button onClick={() => navigate({ to: "/exercises" })}>Back</Button>
        </Card>
      </div>
    );
  }

  if (status === "intro") {
    const tips = props.exercise.tips ?? [];
    return (
      <div className="fixed inset-0 bg-black text-white overflow-y-auto">
        <div className="mx-auto max-w-md min-h-full flex flex-col">
          <div className="relative h-[55vh] shrink-0">
            {v.video ? (
              <video src={v.video} autoPlay loop muted playsInline poster={v.image} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <img src={v.image} alt={props.exercise.name} className="absolute inset-0 h-full w-full object-cover" />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black" />
            <button
              onClick={() => {
                if (props.programContext) {
                  navigate({ to: "/program/day/$day", params: { day: String(props.programContext.day) } });
                } else if (window.history.length > 1) {
                  window.history.back();
                } else {
                  navigate({ to: "/exercises" });
                }
              }}
              className="absolute top-4 left-4 grid h-10 w-10 place-items-center rounded-full bg-black/60 backdrop-blur border border-white/10"
              aria-label="Back"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="absolute inset-x-5 bottom-5">
              {props.exercise.category && (
                <div className="text-[11px] uppercase tracking-[0.2em] text-primary font-bold">{props.exercise.category}</div>
              )}
              <h1 className="text-3xl font-display font-bold leading-tight">{props.exercise.name}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="rounded-full bg-white/10 backdrop-blur px-2.5 py-1">
                  {props.exercise.default_sets ?? 3} sets · {props.exercise.is_static ? `${props.exercise.default_reps}s hold` : `${props.exercise.default_reps} reps`}
                </span>
                <span className="rounded-full bg-white/10 backdrop-blur px-2.5 py-1">MET {props.exercise.met.toFixed(1)}</span>
              </div>
            </div>
          </div>

          <div className="flex-1 px-5 pt-5 pb-32 space-y-5">
            {props.exercise.description && (
              <p className="text-sm text-white/70 leading-relaxed">{props.exercise.description}</p>
            )}

            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <div className="grid h-7 w-7 place-items-center rounded-lg bg-primary/15 text-primary">
                  <Info className="h-4 w-4" />
                </div>
                <h2 className="font-display font-bold">How to do it</h2>
              </div>
              <ol className="space-y-2.5">
                {(tips.length ? tips : [
                  "Position yourself in frame so your full body is visible.",
                  "Move through the range of motion in a controlled tempo.",
                  "Breathe: exhale on effort, inhale on release.",
                ]).map((t, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gradient-primary text-primary-foreground text-[11px] font-bold">
                      {i + 1}
                    </span>
                    <span className="text-white/80 leading-relaxed">{t}</span>
                  </li>
                ))}
              </ol>
            </section>

            {props.exercise.target_muscles && props.exercise.target_muscles.length > 0 && (
              <section>
                <h3 className="text-xs uppercase tracking-wider text-white/50 mb-2">Target muscles</h3>
                <div className="flex flex-wrap gap-1.5">
                  {props.exercise.target_muscles.map((m) => (
                    <span key={m} className="text-[11px] rounded-full border border-white/10 bg-white/5 px-2.5 py-1 capitalize">
                      {m}
                    </span>
                  ))}
                </div>
              </section>
            )}

            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <div className="grid h-7 w-7 place-items-center rounded-lg bg-primary/15 text-primary">
                  <Info className="h-4 w-4" />
                </div>
                <h2 className="font-display font-bold">Session details</h2>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <DetailTile label="Sets" value={`${props.exercise.default_sets ?? 3}`} />
                <DetailTile
                  label={props.exercise.is_static ? "Hold" : "Reps"}
                  value={props.exercise.is_static ? `${props.exercise.default_reps}s` : `${props.exercise.default_reps}`}
                />
                <DetailTile label="Rest" value="30–45s" />
                <DetailTile
                  label="Est. burn"
                  value={`${Math.max(1, Math.round((props.exercise.met * props.weightKg * ((props.exercise.default_sets ?? 3) * (props.exercise.is_static ? props.exercise.default_reps : props.exercise.default_reps * 3))) / 3600))} kcal`}
                />
              </div>
              <p className="text-[11px] text-white/50">The AI coach counts reps, tracks form, and cues your tempo in real time.</p>
            </section>


            <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 text-[12px] text-white/70 leading-relaxed">
              Camera turns on when you tap Start. The AI coach counts reps and cues your form in real time.
            </div>
          </div>

          <div className="fixed bottom-0 inset-x-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-black via-black/90 to-transparent">
            <div className="mx-auto max-w-md">
              <Button
                onClick={beginWorkout}
                size="lg"
                className="w-full h-14 rounded-2xl bg-gradient-primary text-primary-foreground glow-primary text-base font-display font-bold"
              >
                <Play className="h-5 w-5 mr-2 fill-current" /> Start workout
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }


  const mirrored = facing === "user" && prefsRef.current.mirror;
  return (
    <div className="fixed inset-0 bg-black text-white">
      <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          disablePictureInPicture
          className={`absolute inset-0 w-full h-full object-cover ${mirrored ? "scale-x-[-1]" : ""}`}
      />
      <canvas ref={canvasRef} className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${mirrored ? "scale-x-[-1]" : ""}`} />
      <div className={`absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/70 ${prefsRef.current.hideBackground ? "backdrop-blur-md" : ""}`} />

      {/* Top overlay */}
      <div className="absolute top-0 inset-x-0 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-white/70">{props.exercise.name}</div>
            <div className="text-2xl font-bold leading-tight">{formatTime(elapsed)}</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setShowHowTo(true); if (!pausedRef.current) togglePause(); }}
              className="rounded-full bg-white/10 p-2 backdrop-blur"
              aria-label="How to"
            >
              <Info className="h-5 w-5" />
            </button>
            <button onClick={flipCamera} className="rounded-full bg-white/10 p-2 backdrop-blur" aria-label="Flip camera">
              <SwitchCamera className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Live demo reference card */}
        <button
          type="button"
          onClick={() => { setShowHowTo(true); if (!pausedRef.current) togglePause(); }}
          className="w-full grid grid-cols-[76px_minmax(0,1fr)] gap-3 rounded-2xl border border-white/15 bg-black/50 backdrop-blur-md p-2 pr-3 text-left shadow-lg"
        >
          <div className="relative h-16 w-[76px] rounded-xl overflow-hidden ring-1 ring-primary/40">
            {v.video ? (
              <video
                src={v.video}
                autoPlay
                loop
                muted
                playsInline
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <img src={v.image} alt={props.exercise.name} className="absolute inset-0 h-full w-full object-cover" />
            )}
            <div className="absolute inset-0 bg-gradient-to-tr from-black/30 to-transparent pointer-events-none" />
            <span className="absolute bottom-1 left-1 rounded-full bg-primary/90 text-primary-foreground text-[9px] font-bold uppercase px-1.5 py-0.5 tracking-wider flex items-center gap-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" /> Demo
            </span>
          </div>
          <div className="min-w-0 self-center">
            <div className="text-[10px] uppercase tracking-wider text-primary font-bold">How to do it</div>
            <div className="text-xs text-white/85 line-clamp-2 leading-snug">
              {(props.exercise.tips ?? [])[0] ?? "Tap to view full instructions"}
            </div>
            <div className="text-[10px] text-white/50 mt-0.5">Tap to expand</div>
          </div>
        </button>
      </div>



      {/* Bottom overlay */}
      <div className="absolute bottom-0 inset-x-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
        <div className="mx-auto max-w-md grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white/10 backdrop-blur px-4 py-3">
            <div className="text-xs text-white/70">{props.exercise.is_static ? "Seconds" : "Reps"}</div>
            <div className="text-3xl font-bold">{reps}</div>
          </div>
          <div className="rounded-xl bg-white/10 backdrop-blur px-4 py-3">
            <div className="text-xs text-white/70">Form</div>
            <div className={`text-3xl font-bold ${formScore >= 75 ? "text-emerald-400" : formScore >= 50 ? "text-amber-400" : "text-rose-400"}`}>{Math.round(formScore)}%</div>
          </div>
        </div>
        {currentFault && (
          <div className="mx-auto max-w-md text-center text-amber-300 font-semibold">
            ⚠ {faultLabel(currentFault)}
          </div>
        )}
        <div className="mx-auto max-w-md flex items-center justify-center gap-3">
          <Button onClick={togglePause} variant="secondary" size="lg" className="flex-1">
            {status === "paused" ? <><Play className="h-5 w-5 mr-1" />Resume</> : <><Pause className="h-5 w-5 mr-1" />Pause</>}
          </Button>
          <Button onClick={() => finish(false)} size="lg" className="flex-1">
            <Square className="h-5 w-5 mr-1" /> Finish
          </Button>
        </div>
      </div>

      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70">
          <div className="text-center space-y-2">
            <div className="animate-pulse text-white/70">Loading AI coach…</div>
          </div>
        </div>
      )}

      {completedOverlay && props.programContext && (
        <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-6">
          <div className="mx-auto max-w-sm w-full rounded-3xl bg-card border border-border p-6 text-center space-y-4">
            <div className="mx-auto h-20 w-20 rounded-full bg-emerald-500/20 grid place-items-center">
              <svg viewBox="0 0 24 24" className="h-12 w-12 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12l5 5L20 6" />
              </svg>
            </div>
            <div>
              <h2 className="font-display font-bold text-xl">Exercise complete!</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {props.programContext.idx + 1} of {props.programContext.total} done
              </p>
            </div>
            {completedOverlay.hasNext ? (
              <>
                <div className="rounded-xl bg-muted/50 p-3 text-left">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Up next</div>
                  <div className="font-display font-bold">{completedOverlay.nextName}</div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => navigate({ to: "/program/day/$day", params: { day: String(props.programContext!.day) } })}>
                    Back to day
                  </Button>
                  <Button className="flex-1" onClick={() => navigate({
                    to: "/workout/$slug",
                    params: { slug: props.programContext!.nextSlug! },
                    search: { program: props.programContext!.programId, day: props.programContext!.day, idx: props.programContext!.idx + 1 },
                    reloadDocument: true,
                  })}>
                    Start next
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm">🎉 All exercises done for Day {props.programContext.day}!</p>
                <Button className="w-full" onClick={() => navigate({ to: "/program/day/$day", params: { day: String(props.programContext!.day) } })}>
                  Finish day
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {status === "countdown" && countdown > 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="text-center">
            <div className="text-[10rem] leading-none font-display font-bold text-primary drop-shadow-[0_0_40px_var(--primary)]">
              {countdown}
            </div>
            <div className="text-white/70 uppercase tracking-[0.3em] text-xs mt-2">Get ready</div>
          </div>
        </div>
      )}

      {showHowTo && (
        <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className="mx-auto max-w-md p-5 pb-24">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-xl">How to do it</h2>
              <button
                onClick={() => setShowHowTo(false)}
                aria-label="Close"
                className="grid h-9 w-9 place-items-center rounded-full bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative rounded-2xl overflow-hidden mb-4 h-48">
              {v.video ? (
                <video src={v.video} autoPlay loop muted playsInline poster={v.image} className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <img src={v.image} alt={props.exercise.name} className="absolute inset-0 h-full w-full object-cover" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              <div className="absolute bottom-3 left-4">
                <div className="text-[10px] uppercase tracking-wider text-primary font-bold">{props.exercise.category}</div>
                <div className="font-display font-bold text-lg">{props.exercise.name}</div>
              </div>
            </div>
            <ol className="space-y-2.5">
              {(props.exercise.tips ?? []).map((t, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gradient-primary text-primary-foreground text-[11px] font-bold">
                    {i + 1}
                  </span>
                  <span className="text-white/85 leading-relaxed">{t}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}


function drawSkeleton(
  ctx: CanvasRenderingContext2D,
  lm: Landmarks,
  w: number,
  h: number,
  faultSegments?: [number, number][],
  faultPoints?: number[],
) {
  const faultKey = new Set((faultSegments ?? []).map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`));
  const faultPtSet = new Set(faultPoints ?? []);

  ctx.lineWidth = 3;
  for (const [a, b] of POSE_CONNECTIONS) {
    const pa = lm[a], pb = lm[b];
    if (!pa || !pb) continue;
    if ((pa.visibility ?? 1) < 0.3 || (pb.visibility ?? 1) < 0.3) continue;
    const isFault = faultKey.has(`${Math.min(a, b)}-${Math.max(a, b)}`);
    ctx.strokeStyle = isFault ? "rgba(239,68,68,0.95)" : "rgba(16,185,129,0.9)";
    ctx.lineWidth = isFault ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(pa.x * w, pa.y * h);
    ctx.lineTo(pb.x * w, pb.y * h);
    ctx.stroke();
  }
  for (let i = 0; i < lm.length; i++) {
    const p = lm[i];
    if (!p || (p.visibility ?? 1) < 0.3) continue;
    const isFault = faultPtSet.has(i);
    ctx.fillStyle = isFault ? "rgba(239,68,68,1)" : "rgba(16,185,129,1)";
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, isFault ? 7 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (isFault) {
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function formatTime(s: number): string {
  const m = Math.floor(s / 60), r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

function faultLabel(code: string): string {
  const map: Record<string, string> = {
    "back-lean": "Keep chest up",
    "hip-sag": "Straighten your body",
    "shallow": "Go deeper",
    "not-overhead": "Press fully overhead",
    "body-line": "Straighten your body",
    "not-visible": "Step into frame",
    "elbow-drift": "Elbows tight to body",
    "partial": "Full range of motion",
    "low-knees": "Drive knees higher",
    "hip-drop": "Lift your hips",
    "knee-angle": "Thighs parallel to floor",
    "arms-low": "Lift arms higher",
    "legs-low": "Lift legs higher",
    "low-hips": "Squeeze glutes, hips up",
    "low-lift": "Rise higher on toes",
    "edge-contact": "Move back into frame",
    "start-position": "Start from the correct position",
    "wrong-direction": "Move the correct direction",
    "bad-rep": "Fix form before counting",
  };
  return map[code] ?? code;
}

function DetailTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
      <div className="text-[10px] uppercase tracking-wider text-white/50">{label}</div>
      <div className="text-base font-display font-bold mt-0.5">{value}</div>
    </div>
  );
}

