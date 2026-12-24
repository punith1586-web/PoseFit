import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { exercisesQuery, healthConditionsQuery } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { useMemo, useState, useEffect, useRef } from "react";
import { Search, ChevronRight, ShieldAlert, Lock, AlertTriangle } from "lucide-react";
import { visualFor } from "@/lib/exercise-visuals";
import { evaluateExerciseSafety, type ExerciseData } from "@/lib/healthSafety";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/exercises/")({
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(exercisesQuery());
    context.queryClient.ensureQueryData(healthConditionsQuery());
  },
  component: ExercisesPage,
});

const FILTERS = ["all", "legs", "chest", "arms", "shoulders", "core", "cardio"] as const;
type Filter = (typeof FILTERS)[number];

function ExercisesPage() {
  const navigate = useNavigate();
  const { data: exercises } = useSuspenseQuery(exercisesQuery());
  const { data: healthConds } = useSuspenseQuery(healthConditionsQuery());

  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const inputRef = useRef<HTMLInputElement>(null);

  // Dialog state for locked exercise tap
  const [restrictedEx, setRestrictedEx] = useState<{ ex: ExerciseData; reason: string } | null>(null);

  const presetConditions = useMemo(() => healthConds.map((c) => c.condition), [healthConds]);
  const customNotes = useMemo(() => healthConds.find((c) => c.notes)?.notes || "", [healthConds]);

  useEffect(() => {
    const scrollToTop = () => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      const mainEl = document.querySelector("main");
      if (mainEl) mainEl.scrollTop = 0;
    };

    const t1 = requestAnimationFrame(scrollToTop);
    const t2 = setTimeout(() => {
      scrollToTop();
      if (document.activeElement === inputRef.current) {
        inputRef.current?.blur();
      }
    }, 100);
    return () => {
      cancelAnimationFrame(t1);
      clearTimeout(t2);
    };
  }, []);

  const filtered = useMemo(() => {
    return exercises.filter((e) => {
      const matchQ = !q || e.name.toLowerCase().includes(q.toLowerCase()) || e.category.toLowerCase().includes(q.toLowerCase());
      const matchF = filter === "all" || e.category.toLowerCase() === filter;
      return matchQ && matchF;
    });
  }, [exercises, q, filter]);

  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 pt-10 pb-24 space-y-5">
        <header className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Library</p>
          <h1 className="text-3xl font-display font-bold">
            Choose an <span className="text-gradient-primary">exercise</span>
          </h1>
        </header>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search squats, planks…"
            tabIndex={-1}
            onFocus={() => {
              if (inputRef.current) inputRef.current.removeAttribute("tabindex");
            }}
            className="w-full h-12 rounded-2xl bg-surface border border-border pl-10 pr-4 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/60"
          />
        </div>

        <div className="-mx-4 flex gap-2 overflow-x-auto scrollbar-none px-4">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                filter === f
                  ? "bg-gradient-primary text-primary-foreground glow-primary"
                  : "bg-surface border border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          {filtered.map((ex) => {
            const v = visualFor(ex.slug, ex.category);
            const safety = evaluateExerciseSafety(
              { slug: ex.slug, name: ex.name, category: ex.category, target_muscles: ex.target_muscles ?? [] },
              presetConditions,
              customNotes
            );

            if (safety.isRestricted) {
              return (
                <div
                  key={ex.id}
                  onClick={() => setRestrictedEx({ ex, reason: safety.reason })}
                  className="group relative rounded-2xl border-2 border-red-500/80 bg-red-950/20 overflow-hidden cursor-pointer transition-all hover:scale-[1.02] shadow-lg shadow-red-950/30"
                >
                  <div className="relative h-32">
                    <img
                      src={v.image}
                      alt={ex.name}
                      loading="lazy"
                      width={512}
                      height={512}
                      className="absolute inset-0 h-full w-full object-cover grayscale opacity-50"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-red-950 via-black/80 to-transparent" />

                    <span className="absolute top-2 right-2 rounded-full bg-red-600 text-white font-bold text-[9px] uppercase px-2 py-0.5 flex items-center gap-1 shadow-md">
                      <Lock className="h-2.5 w-2.5" /> Restricted
                    </span>

                    <div className="absolute inset-x-2.5 bottom-2">
                      <div className="text-[10px] uppercase tracking-wider text-red-400 font-bold flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> {ex.category}
                      </div>
                      <div className="font-display font-bold text-sm text-white truncate">{ex.name}</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-3 py-2 text-[10px] text-red-300/80 bg-red-950/50 font-medium">
                    <span>Injury Risk Flagged</span>
                    <ShieldAlert className="h-3.5 w-3.5 text-red-400" />
                  </div>
                </div>
              );
            }

            return (
              <button
                key={ex.id}
                onClick={() => navigate({ to: "/workout/$slug", params: { slug: ex.slug } })}
                className="group relative rounded-2xl card-3d overflow-hidden text-left hover:-translate-y-0.5 transition"
              >
                <div className="relative h-32">
                  <img
                    src={v.image}
                    alt={ex.name}
                    loading="lazy"
                    width={512}
                    height={512}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                  <span className="absolute top-2 right-2 rounded-full bg-black/60 backdrop-blur border border-white/10 text-[9px] font-bold uppercase tracking-wider text-white px-2 py-0.5 capitalize">
                    {ex.difficulty}
                  </span>
                  <div className="absolute inset-x-2.5 bottom-2">
                    <div className="text-[10px] uppercase tracking-wider text-primary font-bold">{ex.category}</div>
                    <div className="font-display font-bold text-sm text-white truncate">{ex.name}</div>
                  </div>
                </div>
                <div className="flex items-center justify-between px-3 py-2 text-[11px] text-white/60">
                  <span>{ex.default_sets}×{ex.is_static ? `${ex.default_reps}s` : ex.default_reps}</span>
                  <ChevronRight className="h-3.5 w-3.5 opacity-70 group-hover:translate-x-0.5 transition" />
                </div>
              </button>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div className="text-center py-16 text-sm text-muted-foreground">No matches. Try a different filter.</div>
        )}

        {/* RESTRICTED EXERCISE SAFETY ALERT DIALOG */}
        <Dialog open={!!restrictedEx} onOpenChange={() => setRestrictedEx(null)}>
          <DialogContent className="max-w-md bg-black/95 border-red-500/50 text-white backdrop-blur-2xl p-6 space-y-4">
            <DialogHeader className="space-y-2 text-left">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 border border-red-500/40 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-red-400 w-max">
                <ShieldAlert className="h-3.5 w-3.5 fill-red-500" /> Health Safety Protection
              </div>
              <DialogTitle className="font-display font-bold text-xl text-red-400">
                Exercise Restricted: {restrictedEx?.ex.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-white/80 leading-relaxed pt-1">
                {restrictedEx?.reason}
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-2xl border border-red-500/30 bg-red-950/30 p-3.5 text-xs text-red-200 leading-relaxed">
              ⚠️ PoseFit's AI Safety Engine has locked this exercise to prevent joint strain or reinjury. Please choose a safe exercise from another category.
            </div>

            <DialogFooter>
              <Button
                onClick={() => setRestrictedEx(null)}
                className="w-full h-11 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                Choose Another Exercise
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
