import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { sessionsQuery, profileQuery } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Flame, Trophy, Dumbbell, Timer } from "lucide-react";
import { ProgressReportDialog } from "@/components/ProgressReportDialog";

export const Route = createFileRoute("/_authenticated/progress")({
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(sessionsQuery());
    context.queryClient.ensureQueryData(profileQuery());
  },
  component: ProgressPage,
});

function ProgressPage() {
  const { data: sessions } = useSuspenseQuery(sessionsQuery());
  const { data: profile } = useSuspenseQuery(profileQuery());

  const byDay = new Map<string, { day: string; reps: number; cals: number; sessions: number; formSum: number }>();
  for (const s of sessions) {
    const day = new Date(s.started_at).toISOString().slice(0, 10);
    const cur = byDay.get(day) ?? { day: day.slice(5), reps: 0, cals: 0, sessions: 0, formSum: 0 };
    cur.reps += s.total_reps ?? 0;
    cur.cals += Number(s.total_calories ?? 0);
    cur.sessions += 1;
    cur.formSum += Number(s.avg_form_score ?? 0);
    byDay.set(day, cur);
  }
  const chartData = Array.from(byDay.values()).slice(-14);
  const totals = {
    reps: sessions.reduce((s, r) => s + (r.total_reps ?? 0), 0),
    cals: Math.round(sessions.reduce((s, r) => s + Number(r.total_calories ?? 0), 0)),
    workouts: sessions.length,
    minutes: Math.round(sessions.reduce((s, r) => s + (r.duration_seconds ?? 0), 0) / 60),
    avgForm: sessions.length > 0 ? Math.round(sessions.reduce((s, r) => s + Number(r.avg_form_score ?? 0), 0) / sessions.length) : 0,
  };
  const maxReps = Math.max(1, ...chartData.map((d) => d.reps));

  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 pt-10 space-y-5">
        <header className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Analytics</p>
          <h1 className="text-3xl font-display font-bold">Your <span className="text-gradient-primary">progress</span></h1>
        </header>

        <div className="rounded-3xl bg-gradient-primary text-primary-foreground p-5 glow-primary relative overflow-hidden">
          <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/25 blur-2xl" />
          <div className="relative">
            <div className="text-[11px] uppercase tracking-wider text-primary-foreground/85">Lifetime form</div>
            <div className="text-6xl font-display font-bold leading-none mt-1">{totals.avgForm}%</div>
            <div className="mt-3 text-sm text-primary-foreground/85">
              {totals.avgForm >= 80 ? "Elite technique. Keep it dialled." : totals.avgForm >= 60 ? "Solid form — refine the tough reps." : "Focus on tempo and depth."}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Stat icon={<Dumbbell className="h-4 w-4" />} label="Total reps" value={totals.reps.toString()} />
          <Stat icon={<Trophy className="h-4 w-4" />} label="Workouts" value={totals.workouts.toString()} />
          <Stat icon={<Flame className="h-4 w-4" />} label="Calories" value={totals.cals.toString()} />
          <Stat icon={<Timer className="h-4 w-4" />} label="Minutes" value={totals.minutes.toString()} />
        </div>

        {chartData.length > 0 ? (
          <div className="surface-card p-4">
            <h2 className="font-display font-semibold mb-3">Reps · last 14 days</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={26} />
                  <Tooltip cursor={{ fill: "var(--surface-2)" }} contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="reps" radius={[8, 8, 0, 0]}>
                    {chartData.map((d, i) => (
                      <Cell key={i} fill={d.reps === maxReps ? "var(--primary)" : "var(--primary-glow)"} fillOpacity={d.reps === maxReps ? 1 : 0.55} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="surface-card p-8 text-center text-sm text-muted-foreground">
            Complete a workout to unlock analytics.
          </div>
        )}

        <ProgressReportDialog sessions={sessions} displayName={profile?.display_name ?? ""} />
      </div>
    </AppShell>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="surface-card p-4">
      <div className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-muted-foreground">
        {icon}{label}
      </div>
      <div className="mt-1 text-2xl font-display font-bold">{value}</div>
    </div>
  );
}
