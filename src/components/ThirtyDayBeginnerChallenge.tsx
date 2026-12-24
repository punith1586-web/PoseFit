import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, Link } from "@tanstack/react-router";
import { createProgram, cancelProgram } from "@/lib/programs.functions";
import { visualFor } from "@/lib/exercise-visuals";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Trophy,
  Lock,
  CheckCircle2,
  Play,
  Sparkles,
  Flame,
  Clock,
  ChevronRight,
  RotateCcw,
  ShieldCheck,
  Dumbbell,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import type { Goal } from "@/lib/program/generate";

interface PlannedExercise {
  slug: string;
  name: string;
  category: string;
  sets: number;
  reps: number;
  is_static: boolean;
  est_seconds: number;
  est_kcal: number;
}

interface PlannedDay {
  id: string;
  day_num: number;
  is_rest: boolean;
  exercises: PlannedExercise[];
  est_kcal: number;
  est_minutes: number;
  completed_at: string | null;
  completed_indices?: number[];
}

interface ActiveProgramData {
  program: {
    id: string;
    kind: string;
    goal: string | null;
    start_date: string;
  };
  days: PlannedDay[];
}

interface Props {
  activeProgramData: ActiveProgramData | null;
  weightKg?: number;
}

const PREFERENCES: { id: Goal; title: string; subtitle: string; icon: any }[] = [
  { id: "build-strength", title: "Build Strength", subtitle: "Progressive muscle tone & core stability", icon: Dumbbell },
  { id: "lose-weight", title: "Weight Loss / Fat Burn", subtitle: "High calorie burn & cardio conditioning", icon: Flame },
  { id: "general-fitness", title: "Increase Stamina & Fitness", subtitle: "Full-body endurance & mobility", icon: Zap },
];

export function ThirtyDayBeginnerChallenge({ activeProgramData }: Props) {
  const qc = useQueryClient();
  const navigate = useNavigate();

  // Dialog modal open state (for both setup & active 30-day challenge grid)
  const [challengeModalOpen, setChallengeModalOpen] = useState(false);

  // Setup state when starting fresh
  const [selectedGoal, setSelectedGoal] = useState<Goal>("general-fitness");
  const [minutes, setMinutes] = useState<number>(30);

  // Program creation mutation
  const createMut = useMutation({
    mutationFn: () =>
      createProgram({
        data: {
          kind: "beginner",
          goal: selectedGoal,
          minutesPerDay: minutes,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["active-program"] });
      toast.success("30-Day Beginner Challenge Initialized! Day 1 Unlocked 🎉");
    },
    onError: (e: Error) => toast.error(e.message || "Could not start challenge"),
  });

  // Reset challenge mutation
  const resetMut = useMutation({
    mutationFn: () => cancelProgram(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["active-program"] });
      toast.success("Challenge reset. Pick a preference to start fresh!");
    },
  });

  // Helper: check if a specific day is completed
  const isDayCompleted = (dNum: number, days: PlannedDay[]) => {
    const row = days.find((d) => d.day_num === dNum);
    return !!row?.completed_at;
  };

  // Strict Sequential Unlock Logic:
  // Day 1 is ALWAYS unlocked.
  // Day N (N > 1) is UNLOCKED if and only if Day N - 1 is completed!
  const isDayUnlocked = (dNum: number, days: PlannedDay[]) => {
    if (dNum === 1) return true;
    return isDayCompleted(dNum - 1, days);
  };

  // Find the first active unlocked incomplete day
  const getActiveDayNum = (days: PlannedDay[]) => {
    for (let i = 1; i <= 30; i++) {
      if (!isDayCompleted(i, days)) return i;
    }
    return 30; // All days done
  };

  // ── IF NO active challenge is present ──────────────────────────────────────
  if (!activeProgramData) {
    return (
      <>
        <section
          onClick={() => setChallengeModalOpen(true)}
          className="cursor-pointer rounded-3xl border border-primary/30 bg-gradient-to-r from-black/90 via-card/95 to-black p-4 shadow-xl relative overflow-hidden flex items-center justify-between gap-3 hover:border-primary/60 transition-all active:scale-[0.98]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-11 w-11 rounded-2xl bg-gradient-primary text-black grid place-items-center shrink-0 glow-primary">
              <Trophy className="h-5 w-5 fill-current" />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                <Sparkles className="h-2.5 w-2.5 fill-primary" /> 30-Day Challenge
              </div>
              <h3 className="font-display font-bold text-base text-white truncate">
                30-Day Beginner Challenge
              </h3>
              <p className="text-[11px] text-white/50 truncate">
                Sequential daily workouts · 🔒 Day-by-day unlock
              </p>
            </div>
          </div>

          <Button
            onClick={(e) => {
              e.stopPropagation();
              setChallengeModalOpen(true);
            }}
            className="shrink-0 rounded-2xl bg-gradient-primary text-black font-display font-bold text-xs glow-primary active:scale-95"
          >
            Start <ChevronRight className="h-4 w-4 ml-0.5" />
          </Button>
        </section>

        {/* Setup Modal Dialog */}
        <Dialog open={challengeModalOpen} onOpenChange={setChallengeModalOpen}>
          <DialogContent
            onClick={(e) => e.stopPropagation()}
            className="max-w-md bg-black/95 border-white/15 text-white backdrop-blur-2xl"
          >
            <DialogHeader className="space-y-1 text-left pr-10">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 border border-primary/30 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-primary w-max">
                <Sparkles className="h-3 w-3 fill-primary" /> Setup Your Challenge
              </div>
              <DialogTitle className="font-display font-bold text-xl text-white">
                30-Day Beginner Challenge
              </DialogTitle>
              <DialogDescription className="text-xs text-white/60">
                Choose your workout preference and daily time to unlock Day 1.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 pt-2">
              {/* Preference Selector */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/50">
                  Select Your Goal
                </label>
                <div className="grid gap-2">
                  {PREFERENCES.map((p) => {
                    const Icon = p.icon;
                    const active = selectedGoal === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedGoal(p.id)}
                        className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-all active:scale-[0.98] ${
                          active
                            ? "border-primary bg-primary/15 glow-primary"
                            : "border-white/10 bg-white/[0.03] hover:border-white/20"
                        }`}
                      >
                        <div
                          className={`h-8 w-8 rounded-xl grid place-items-center shrink-0 ${
                            active ? "bg-primary text-black" : "bg-white/10 text-white/70"
                          }`}
                        >
                          <Icon className="h-4 w-4 fill-current" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-xs text-white">{p.title}</div>
                          <div className="text-[10px] text-white/50 truncate mt-0.5">{p.subtitle}</div>
                        </div>
                        {active && <ShieldCheck className="h-4 w-4 text-primary shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Daily Time Choice */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/50">
                  Daily Workout Time
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[15, 30, 45].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMinutes(m)}
                      className={`rounded-2xl border py-2.5 text-xs font-bold transition-all flex items-center justify-center gap-1.5 active:scale-95 ${
                        minutes === m
                          ? "border-primary bg-primary text-black shadow-lg"
                          : "border-white/10 bg-white/[0.03] text-white/70"
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" /> {m} min/day
                    </button>
                  ))}
                </div>
              </div>

              {/* Unlock Button */}
              <Button
                onClick={() => createMut.mutate()}
                disabled={createMut.isPending}
                className="w-full h-12 rounded-2xl bg-gradient-primary text-black font-display font-bold text-sm glow-primary transition-transform active:scale-95 mt-2"
              >
                {createMut.isPending ? "Generating 30 Days…" : "Unlock Day 1 & Start Challenge 🚀"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // ── ACTIVE Challenge is present! Render COMPACT HOME BANNER + FULL MODAL ──
  const { program, days } = activeProgramData;
  const activeDayNum = getActiveDayNum(days);
  const activeDayRow = days.find((d) => d.day_num === activeDayNum);
  const completedCount = days.filter((d) => d.completed_at).length;
  const pct = Math.round((completedCount / 30) * 100);

  const goalLabel = (program.goal ?? "general-fitness").replace(/-/g, " ").toUpperCase();
  const dayExercises = (activeDayRow?.exercises as unknown as PlannedExercise[]) ?? [];

  return (
    <>
      {/* Compact Banner Card on Home Screen */}
      <section className="rounded-3xl border border-primary/30 bg-gradient-to-r from-black/90 via-card/95 to-black p-4 shadow-xl relative overflow-hidden">
        <div
          onClick={() => setChallengeModalOpen(true)}
          className="cursor-pointer flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-11 w-11 rounded-2xl bg-gradient-primary text-black grid place-items-center shrink-0 glow-primary">
              <Trophy className="h-5 w-5 fill-current" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                <Sparkles className="h-2.5 w-2.5 fill-primary" /> Day {activeDayNum} of 30
              </div>
              <h3 className="font-display font-bold text-base text-white truncate">
                30-Day Beginner Challenge
              </h3>
              <div className="flex items-center gap-2 text-[11px] text-white/50">
                <span>{completedCount}/30 completed ({pct}%)</span>
              </div>
            </div>
          </div>

          <Button
            onClick={(e) => {
              e.stopPropagation();
              setChallengeModalOpen(true);
            }}
            className="shrink-0 rounded-2xl bg-gradient-primary text-black font-display font-bold text-xs glow-primary active:scale-95"
          >
            View Challenge <ChevronRight className="h-4 w-4 ml-0.5" />
          </Button>
        </div>

        {/* Mini Progress Bar on Home Banner */}
        <div className="mt-2.5 h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-primary rounded-full transition-all duration-500 shadow-[0_0_8px_var(--primary)]"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      {/* Full 30-Day Challenge Hub Modal (Opened on Click) */}
      <Dialog open={challengeModalOpen} onOpenChange={setChallengeModalOpen}>
        <DialogContent
          onClick={(e) => e.stopPropagation()}
          className="max-w-md max-h-[85vh] overflow-y-auto bg-black/95 border-white/15 text-white backdrop-blur-2xl p-5 space-y-4"
        >
          <DialogHeader className="border-b border-white/10 pb-3 text-left pr-10">
            <div className="flex items-center justify-between">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/20 text-primary text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5">
                  <Trophy className="h-3 w-3" /> 30-Day Beginner Challenge
                </span>
                <DialogTitle className="font-display font-bold text-xl mt-1 text-white">
                  Day {activeDayNum} of 30 <span className="text-white/40 text-sm font-normal">({completedCount}/30 done)</span>
                </DialogTitle>
              </div>

              <button
                onClick={() => resetMut.mutate()}
                title="Reset Challenge Preference"
                disabled={resetMut.isPending}
                className="text-[11px] text-white/50 hover:text-white inline-flex items-center gap-1 transition-colors bg-white/5 px-2.5 py-1.5 rounded-xl border border-white/10"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
          </DialogHeader>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-white/60 font-semibold">
              <span>Goal: {goalLabel}</span>
              <span>{pct}% Completed</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-primary rounded-full transition-all duration-500 shadow-[0_0_12px_var(--primary)]"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Today's Unlocked Day Card */}
          {activeDayRow && (
            <div className="rounded-2xl border border-primary/40 bg-primary/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                    UNLOCKED & READY
                  </div>
                  <h3 className="font-display font-bold text-lg text-white">
                    {activeDayRow.is_rest ? "🧘 Rest & Recovery Day" : `Day ${activeDayNum} Workout`}
                  </h3>
                </div>
                {!activeDayRow.is_rest && (
                  <span className="text-xs text-white/70 font-semibold flex items-center gap-1 bg-black/40 px-2.5 py-1 rounded-full border border-white/10">
                    <Clock className="h-3 w-3 text-primary" /> {activeDayRow.est_minutes} min · {Number(activeDayRow.est_kcal).toFixed(0)} kcal
                  </span>
                )}
              </div>

              {activeDayRow.is_rest ? (
                <p className="text-xs text-white/70">
                  Today is your active recovery day. Go for a light walk, do mobility stretches, hydrate, and prepare for Day {activeDayNum + 1}!
                </p>
              ) : (
                <div className="space-y-2.5">
                  <div className="text-[11px] text-white/60 font-medium">
                    {dayExercises.length} Exercises Planned with Real-Time AI Form Coaching
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {dayExercises.map((ex, idx) => {
                      const v = visualFor(ex.slug, ex.category);
                      const repsText = ex.is_static
                        ? `${ex.est_seconds || 30}s hold`
                        : `${ex.reps || 12} reps`;

                      return (
                        <div
                          key={idx}
                          className="rounded-2xl bg-black/60 border border-white/10 p-2 flex items-center gap-2.5 overflow-hidden hover:border-primary/40 transition-colors"
                        >
                          <img
                            src={v.image}
                            alt={ex.name}
                            loading="lazy"
                            className="h-10 w-10 rounded-xl object-cover shrink-0 bg-white/5 border border-white/10"
                          />
                          <div className="min-w-0 flex-1">
                            <div
                              className="font-semibold text-xs text-white truncate leading-tight"
                              title={ex.name}
                            >
                              {ex.name}
                            </div>
                            <div className="text-[10px] text-primary font-bold mt-0.5">
                              {repsText}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <Link
                to="/program/day/$day"
                params={{ day: String(activeDayNum) }}
                onClick={() => setChallengeModalOpen(false)}
                className="inline-flex items-center justify-center gap-2 w-full h-11 rounded-2xl bg-gradient-primary text-black font-display font-bold text-xs glow-primary transition-transform active:scale-95"
              >
                <Play className="h-3.5 w-3.5 fill-current" /> {activeDayRow.is_rest ? "Complete Rest Day" : "Start Day " + activeDayNum + " Workout"}
              </Link>
            </div>
          )}

          {/* 30-Day Sequential Grid */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white/60">
                All 30 Days Roadmap
              </h4>
              <span className="text-[10px] text-primary font-semibold">Sequential Unlock</span>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {Array.from({ length: 30 }, (_, i) => i + 1).map((dNum) => {
                const unlocked = isDayUnlocked(dNum, days);
                const completed = isDayCompleted(dNum, days);
                const isCurrent = dNum === activeDayNum;

                return (
                  <button
                    key={dNum}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      if (unlocked) {
                        setChallengeModalOpen(false);
                        navigate({ to: "/program/day/$day", params: { day: String(dNum) } });
                      }
                    }}
                    className={`h-12 rounded-xl flex flex-col items-center justify-center transition-all ${
                      completed
                        ? "bg-primary/20 text-primary border border-primary/40 font-bold"
                        : isCurrent
                        ? "bg-primary text-black font-extrabold shadow-lg shadow-primary/30 ring-2 ring-primary"
                        : unlocked
                        ? "bg-white/10 text-white hover:bg-white/20 border border-white/10"
                        : "bg-white/[0.02] text-white/30 border border-white/5 cursor-not-allowed opacity-50"
                    }`}
                  >
                    {completed ? (
                      <>
                        <span className="text-[10px] font-bold">{dNum}</span>
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary mt-0.5" />
                      </>
                    ) : !unlocked ? (
                      <>
                        <span className="text-[10px] font-bold text-white/30">{dNum}</span>
                        <Lock className="h-3.5 w-3.5 text-white/30 mt-0.5" />
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-bold">{dNum}</span>
                        {isCurrent && <span className="text-[8px] font-bold uppercase tracking-widest mt-0.5">Today</span>}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
