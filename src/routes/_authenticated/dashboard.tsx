import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { profileQuery, sessionsQuery, exercisesQuery, activeProgramQuery, healthConditionsQuery } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { visualFor } from "@/lib/exercise-visuals";
import { Bell, Flame, Target, Trophy, Calendar, Zap, ArrowUpRight, Play, Timer, TrendingUp, X, Sparkles } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMemo, useState, useEffect } from "react";
import { AIChatBot } from "@/components/AIChatBot";
import { ThirtyDayBeginnerChallenge } from "@/components/ThirtyDayBeginnerChallenge";
import posefitMark from "@/assets/posefit-mark.png";
import { POSEFIT_LOGO_DATA_URI } from "@/lib/logoData";

export const Route = createFileRoute("/_authenticated/dashboard")({
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(profileQuery());
    context.queryClient.ensureQueryData(sessionsQuery());
    context.queryClient.ensureQueryData(exercisesQuery());
    context.queryClient.ensureQueryData(activeProgramQuery());
    context.queryClient.ensureQueryData(healthConditionsQuery());
  },
  component: Dashboard,
});

interface Notif {
  id: string;
  icon: React.ReactNode;
  title: string;
  body: string;
}

function Dashboard() {
  const qc = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQuery());
  const { data: sessions } = useSuspenseQuery(sessionsQuery());
  const { data: exercises } = useSuspenseQuery(exercisesQuery());
  const { data: activeProgram } = useSuspenseQuery(activeProgramQuery());
  const { data: healthConds } = useSuspenseQuery(healthConditionsQuery());

  const conditions = useMemo(() => healthConds.map((c) => c.condition), [healthConds]);
  const customNotes = useMemo(() => healthConds.find((c) => c.notes)?.notes || "", [healthConds]);




  const totalReps = sessions.reduce((s, r) => s + (r.total_reps ?? 0), 0);
  const totalCals = Math.round(sessions.reduce((s, r) => s + Number(r.total_calories ?? 0), 0));
  const avgForm = sessions.length ? Math.round(sessions.reduce((s, r) => s + Number(r.avg_form_score ?? 0), 0) / sessions.length) : 0;
  const streak = computeStreak(sessions.map((s) => s.started_at));

  // Smart AI recommendation engine based on user performance & workout history
  const recommendation = useMemo(() => {
    if (!exercises || exercises.length === 0) return null;

    const recentMap = new Map<string, { count: number; lastScore: number; lastDate: Date }>();
    const categoryCount = new Map<string, number>();

    for (const s of sessions) {
      const slug = s.exercises?.slug;
      const cat = s.exercises?.category?.toLowerCase();
      if (slug) {
        const cur = recentMap.get(slug) ?? { count: 0, lastScore: Number(s.avg_form_score ?? 0), lastDate: new Date(s.started_at) };
        cur.count += 1;
        cur.lastScore = Number(s.avg_form_score ?? 0);
        if (!recentMap.has(slug)) recentMap.set(slug, cur);
      }
      if (cat) {
        categoryCount.set(cat, (categoryCount.get(cat) ?? 0) + 1);
      }
    }

    // 1. Identify exercise that needs technique improvement (< 75% form score)
    const lowFormEx = exercises.find((e) => {
      const stats = recentMap.get(e.slug);
      return stats && stats.lastScore > 0 && stats.lastScore < 75;
    });

    if (lowFormEx) {
      const stats = recentMap.get(lowFormEx.slug)!;
      return {
        exercise: lowFormEx,
        reason: `Technique Refinement (${Math.round(stats.lastScore)}% recent form)`,
        subtitle: `Refine your ${lowFormEx.name} depth and tempo for a 90%+ form score.`,
        badge: "Form Focus",
      };
    }

    // 2. Target muscle balance (least trained category)
    const allCategories = ["legs", "core", "chest", "arms", "shoulders", "cardio", "back"];
    const leastTrainedCat = allCategories.sort((a, b) => (categoryCount.get(a) ?? 0) - (categoryCount.get(b) ?? 0))[0];

    const balancedEx = exercises.find((e) => e.category.toLowerCase() === leastTrainedCat);
    if (balancedEx) {
      return {
        exercise: balancedEx,
        reason: `Muscle Balance (${balancedEx.category})`,
        subtitle: `Target your ${balancedEx.category} today to maintain balanced body symmetry.`,
        badge: "Smart Match",
      };
    }

    // 3. Default fallback
    const fallbackEx = exercises[0];
    return {
      exercise: fallbackEx,
      reason: "Daily AI Form Workout",
      subtitle: `Build strength with real-time AI posture coaching.`,
      badge: "AI Recommended",
    };
  }, [exercises, sessions]);

  // Notifications state (persisted dismissals)
  const ALL_NOTIFS: Notif[] = [
    {
      id: "n1",
      icon: <Flame className="h-3.5 w-3.5 text-primary" />,
      title: "Keep your streak alive",
      body: "Move for 5 minutes today to hold your streak.",
    },
    {
      id: "n2",
      icon: <Trophy className="h-3.5 w-3.5 text-primary" />,
      title: "New achievement unlocked",
      body: "Tap to view your latest badges.",
    },
  ];
  const DISMISS_KEY = "posefit.notifs.dismissed";
  const [dismissed, setDismissed] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem(DISMISS_KEY) ?? "[]");
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(DISMISS_KEY, JSON.stringify(dismissed));
    } catch {
      /* noop */
    }
  }, [dismissed]);
  const notifs = ALL_NOTIFS.filter((n) => !dismissed.includes(n.id));
  const dismissOne = (id: string) => setDismissed((prev) => (prev.includes(id) ? prev : [...prev, id]));
  const clearAll = () => setDismissed(ALL_NOTIFS.map((n) => n.id));

  // Calculate today's workout duration from completed sessions
  const todaySessions = useMemo(() => {
    const todayStr = new Date().toDateString();
    return sessions.filter((s) => new Date(s.started_at).toDateString() === todayStr);
  }, [sessions]);

  const todaySecs = useMemo(() => {
    return todaySessions.reduce((sum, s) => {
      const dur = Number(s.duration_seconds || 0);
      if (dur < 15 && (s.total_reps ?? 0) > 0) {
        return sum + Math.max(15, (s.total_reps ?? 1) * 3);
      }
      return sum + dur;
    }, 0);
  }, [todaySessions]);

  const todayMin = Math.round(todaySecs / 60);

  // Today ring
  const goal = 30;
  const pct = Math.min(100, Math.round((todayMin / goal) * 100));
  const R = 49;
  const CIRC = 2 * Math.PI * R;
  const dash = (pct / 100) * CIRC;
  const angle = (pct / 100) * 2 * Math.PI - Math.PI / 2;
  const dotX = 60 + R * Math.cos(angle);
  const dotY = 60 + R * Math.sin(angle);

  // Program info
  let programLine: { dayNum: number; kcal: number; minutes: number; doneCount: number; totalKcal: number } | null = null;
  if (activeProgram) {
    const startDate = new Date(activeProgram.program.start_date);
    const daysSinceStart = Math.floor((Date.now() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const currentDayNum = Math.min(30, Math.max(1, daysSinceStart + 1));
    const today = activeProgram.days.find((d) => d.day_num === currentDayNum);
    const doneCount = activeProgram.days.filter((d) => d.completed_at).length;
    const totalKcal = activeProgram.days.reduce((s, d) => s + Number(d.actual_kcal || 0), 0);
    programLine = {
      dayNum: currentDayNum,
      kcal: Number(today?.est_kcal ?? 0),
      minutes: Number(today?.est_minutes ?? 0),
      doneCount,
      totalKcal,
    };
  }

  return (
    <AppShell>
        <div className="w-full max-w-md mx-auto px-4 space-y-4 pt-5 pb-24">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="h-12 w-12 rounded-full bg-black grid place-items-center border border-primary/40"
              style={{ boxShadow: "0 0 20px -3px color-mix(in oklab, var(--primary) 55%, transparent)" }}
            >
              <img src={POSEFIT_LOGO_DATA_URI || posefitMark} alt="PoseFit" className="h-7 w-7 object-contain" />
            </div>
            <div className="leading-tight">
              <p className="text-[10px] uppercase text-white/40 tracking-[0.22em]">Good to see you</p>
              <p className="font-bold text-[17px] mt-0.5">{profile?.display_name ?? "Athlete"}</p>
            </div>
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <button
                aria-label="Notifications"
                className="relative h-10 w-10 rounded-full bg-white/[0.04] border border-white/10 grid place-items-center hover:bg-white/[0.08] transition-colors"
              >
                <Bell className="h-[18px] w-[18px] text-white/85" />
                {notifs.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-primary text-black text-[10px] font-bold grid place-items-center leading-none">
                    {notifs.length}
                  </span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={8}
              className="w-72 rounded-2xl border-white/10 bg-black/95 backdrop-blur p-0"
            >
              <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between">
                <p className="font-bold text-xs">Notifications</p>
                <span className="text-[9px] uppercase tracking-wider text-primary font-bold">
                  {notifs.length} {notifs.length === 1 ? "new" : "new"}
                </span>
              </div>

              {notifs.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-xs text-white/60 font-semibold">You're all caught up</p>
                  <p className="text-[11px] text-white/40 mt-0.5">No new notifications.</p>
                </div>
              ) : (
                <ul className="divide-y divide-white/5 max-h-72 overflow-y-auto">
                  {notifs.map((n) => (
                    <li key={n.id} className="group relative p-2.5 pr-8 flex gap-2.5">
                      <span className="h-7 w-7 shrink-0 rounded-full bg-primary/15 grid place-items-center">
                        {n.icon}
                      </span>
                      <div className="text-[11px] min-w-0 flex-1">
                        <p className="font-semibold truncate">{n.title}</p>
                        <p className="text-white/50 mt-0.5 leading-snug">{n.body}</p>
                      </div>
                      <button
                        aria-label="Dismiss notification"
                        onClick={() => dismissOne(n.id)}
                        className="absolute top-2 right-2 h-5 w-5 rounded-full grid place-items-center text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <button
                onClick={clearAll}
                disabled={notifs.length === 0}
                className="w-full text-center text-[11px] font-bold text-white/70 hover:text-white hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed py-2.5 border-t border-white/10 rounded-b-2xl transition-colors"
              >
                Clear all
              </button>
            </PopoverContent>
          </Popover>
        </header>

        {/* Today Card */}
        <div className="relative rounded-[28px] p-4 bg-gradient-to-br from-card/90 to-card/60 border border-border flex items-center gap-4 overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full"
            style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--primary) 22%, transparent), transparent 70%)" }}
          />
          <div className="relative h-[112px] w-[112px] shrink-0 rounded-full bg-[var(--daily-ring-bg)]">
            <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
              <circle cx="60" cy="60" r={R} stroke="var(--daily-ring-track)" strokeWidth="10" fill="none" />
              <circle
                cx="60" cy="60" r={R}
                stroke="var(--daily-ring-fill)" strokeWidth="10" fill="none"
                strokeDasharray={`${dash} ${CIRC}`}
                strokeLinecap="round"
              />
            </svg>
            <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full pointer-events-none">
              <circle cx={dotX} cy={dotY} r="5.5" fill="var(--daily-ring-fill)" style={{ filter: "drop-shadow(0 0 10px color-mix(in oklab, var(--daily-ring-fill) 85%, transparent))" }} />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <div className="font-display font-bold text-[28px] leading-none tracking-tight text-foreground">
                  {pct}<span className="text-[14px] font-semibold ml-0.5">%</span>
                </div>
                <div className="text-[8px] tracking-[0.2em] text-muted-foreground mt-1.5 font-bold">OF DAILY</div>
              </div>
            </div>
          </div>

          <div className="flex-1 min-w-0 relative">
            <div className="inline-flex items-center gap-1 rounded-full bg-primary/15 border border-primary/30 px-2.5 py-1 text-primary font-bold text-[10px] uppercase tracking-[0.14em] mb-2">
              <Zap className="h-3 w-3 fill-primary" /> Today
            </div>
            <div className="font-display font-bold text-[19px] leading-tight">
              {todayMin} of {goal}<span className="text-white/50 font-normal"> min moved</span>
            </div>
            <div className="text-[12px] text-white/55 leading-snug mt-1">Hit your ring with one more session.</div>
          </div>
        </div>

        {/* Stats Grid 2x2 */}
        <div className="grid grid-cols-2 gap-2.5">
          <StatTile icon={<Flame className="h-3 w-3 text-black" />} iconBg="bg-primary" label={"\u00a0STREAK"} value={"\u00a0" + streak} />
          <StatTile icon={<Target className="h-3 w-3 text-white/70" />} iconBg="bg-white/10" label="REPS" value={String(totalReps)} />
          <StatTile icon={<Flame className="h-3 w-3 text-white/70" />} iconBg="bg-white/10" label={"\u00a0CALS"} value={"\u00a0" + totalCals} />
          <StatTile icon={<Trophy className="h-3 w-3 text-white/70" />} iconBg="bg-white/10" label="FORM" value={`${avgForm}%`} />
        </div>


        {/* PoseFit AI Fitness & Diet Coach Chatbot */}
        <AIChatBot
          displayName={profile?.display_name ?? "Athlete"}
          weightKg={profile?.weight_kg ? Number(profile.weight_kg) : undefined}
          heightCm={profile?.height_cm ? Number(profile.height_cm) : undefined}
          fitnessLevel={profile?.fitness_level ?? "beginner"}
          conditions={[...conditions, ...(customNotes ? [customNotes] : [])]}
          activeProgramTitle={activeProgram?.program?.goal ?? undefined}
        />

        {/* 30-Day Beginner Challenge (Sequential Lock Progression) */}
        <ThirtyDayBeginnerChallenge
          activeProgramData={activeProgram}
          weightKg={profile?.weight_kg ? Number(profile.weight_kg) : undefined}
        />

        {/* Recommended for you (Performance & History Driven) */}
        {recommendation && (
          <section>
            <div className="flex justify-between items-end mb-3">
              <div>
                <div className="text-primary font-bold text-[10px] uppercase tracking-[0.2em] flex items-center gap-1">
                  <Sparkles className="h-3 w-3 fill-primary" /> {recommendation.badge}
                </div>
                <h2 className="font-display font-bold text-xl">Recommended for you</h2>
              </div>
              <Link to="/exercises" className="text-xs text-primary font-bold">Browse all</Link>
            </div>

            <Link
              to="/workout/$slug"
              params={{ slug: recommendation.exercise.slug }}
              className="relative block rounded-3xl overflow-hidden border border-primary/30 bg-card aspect-[16/10] group glow-primary transition-transform active:scale-[0.98]"
            >
              <img
                src={visualFor(recommendation.exercise.slug, recommendation.exercise.category).image}
                alt={recommendation.exercise.name}
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-black/30" />

              <div className="absolute top-3 left-3 flex items-center gap-1.5">
                <span className="rounded-full bg-primary text-black text-[9px] font-bold uppercase tracking-wider px-2.5 py-1 flex items-center gap-1">
                  <Sparkles className="h-2.5 w-2.5 fill-black" /> {recommendation.badge}
                </span>
                <span className="rounded-full bg-black/70 backdrop-blur text-white text-[10px] font-semibold px-2.5 py-1 capitalize border border-white/10">
                  {recommendation.exercise.difficulty}
                </span>
              </div>

              <div className="absolute inset-x-3.5 bottom-3.5 space-y-1">
                <div className="text-primary text-[10px] font-bold uppercase tracking-[0.2em]">
                  {recommendation.reason}
                </div>
                <div className="font-display font-bold text-2xl leading-tight truncate text-white">
                  {recommendation.exercise.name}
                </div>
                <p className="text-xs text-white/80 line-clamp-1 leading-snug">
                  {recommendation.subtitle}
                </p>
                <div className="pt-1.5 flex items-center gap-3 text-white/80 text-[11px]">
                  <span className="inline-flex items-center gap-1">
                    <Timer className="h-3 w-3 text-primary" /> {recommendation.exercise.default_sets}×{recommendation.exercise.is_static ? `${recommendation.exercise.default_reps}s` : recommendation.exercise.default_reps}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <TrendingUp className="h-3 w-3 text-primary" /> MET {Number(recommendation.exercise.met).toFixed(1)}
                  </span>
                </div>
              </div>

              <div
                className="absolute bottom-3.5 right-3.5 h-12 w-12 rounded-full bg-primary grid place-items-center glow-primary"
              >
                <Play className="h-5 w-5 text-black fill-black ml-0.5" />
              </div>
            </Link>
          </section>
        )}

        {/* Recent */}
        {sessions.length > 0 && (
          <section>
            <div className="flex justify-between items-end mb-3">
              <h2 className="font-display font-bold text-xl">Recent</h2>
              <Link to="/history" className="text-xs text-primary font-bold">History</Link>
            </div>
            <div className="space-y-2.5">
              {sessions.slice(0, 3).map((s) => (
                <Link
                  key={s.id}
                  to="/history/$sessionId"
                  params={{ sessionId: s.id }}
                  className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center gap-3 hover:border-primary/40 transition-colors"
                >
                  <img
                    src={visualFor(s.exercises?.slug ?? "", s.exercises?.category).image}
                    alt={s.exercises?.name ?? ""}
                    loading="lazy"
                    decoding="async"
                    className="h-10 w-10 rounded-full object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm truncate">{s.exercises?.name}</div>
                    <div className="text-[10px] text-white/50 mt-0.5">
                      {new Date(s.started_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {s.total_reps ?? 0} reps
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-primary font-bold text-sm leading-none">
                      {Math.round(Number(s.avg_form_score ?? 0))}%
                    </div>
                    <div className="text-[9px] text-white/50 mt-1">form</div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}

function StatTile({
  icon,
  iconBg,
  label,
  value,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
}) {
  return (
    <div className="px-3.5 py-3 rounded-2xl bg-white/[0.03] border border-white/10">
      <div className={`h-6 w-6 rounded-full grid place-items-center mb-2.5 ${iconBg}`}>{icon}</div>
      <div className="font-display font-bold text-[17px] leading-none mb-1.5">{value}</div>
      <div className="text-[8px] text-white/40 tracking-[0.2em] font-bold">{label}</div>
    </div>
  );
}

function computeStreak(dates: string[]): number {
  if (dates.length === 0) return 0;
  const days = new Set(dates.map((d) => new Date(d).toDateString()));
  let streak = 0;
  const cur = new Date();
  while (days.has(cur.toDateString())) {
    streak++;
    cur.setDate(cur.getDate() - 1);
  }
  return streak;
}
