import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { sessionDetailQuery } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { ChevronLeft, Timer, Trophy, Flame, Target } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Area, AreaChart } from "recharts";
import { visualFor } from "@/lib/exercise-visuals";

export const Route = createFileRoute("/_authenticated/history/$sessionId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(sessionDetailQuery(params.sessionId)),
  component: SessionDetail,
});

function SessionDetail() {
  const { sessionId } = Route.useParams();
  const { data } = useSuspenseQuery(sessionDetailQuery(sessionId));
  const { session, reps } = data;
  const chartData = reps.map((r) => ({ rep: r.rep_number, score: Number(r.form_score) }));
  const v = visualFor(session.exercises?.slug ?? "", session.exercises?.category);
  const faultCounts = reps.reduce<Record<string, number>>((acc, r) => {
    for (const f of r.faults ?? []) acc[f] = (acc[f] ?? 0) + 1;
    return acc;
  }, {});
  const topFaults = Object.entries(faultCounts).sort((a, b) => b[1] - a[1]).slice(0, 3);

  return (
    <AppShell>
      <div className="mx-auto max-w-md">
        <div className={`relative ${v.gradient}`}>
          <div className="relative aspect-[4/3] w-full overflow-hidden">
            {v.video ? (
              <video
                src={v.video}
                autoPlay
                loop
                muted
                playsInline
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : v.image ? (
              <img src={v.image} alt={session.exercises?.name ?? ""} className="absolute inset-0 h-full w-full object-cover" />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/10 to-background" />
            <div className="absolute inset-x-0 top-0 p-4">
              <Link to="/history" className="inline-flex items-center gap-1 rounded-full bg-black/50 backdrop-blur px-3 py-1.5 text-xs font-semibold text-white">
                <ChevronLeft className="h-4 w-4" /> Back
              </Link>
            </div>
            <div className="absolute inset-x-0 bottom-0 p-4">
              <div className="text-[11px] uppercase tracking-[0.2em] text-white/90 drop-shadow">{new Date(session.started_at).toLocaleString()}</div>
              <h1 className="text-3xl font-display font-bold text-white drop-shadow-lg">{session.exercises?.name ?? "Workout"}</h1>
            </div>
          </div>
        </div>

        <div className="px-4 pt-4 pb-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Stat icon={<Target className="h-4 w-4" />} label="Reps" value={`${session.total_reps}`} />
            <Stat icon={<Trophy className="h-4 w-4" />} label="Avg form" value={`${Math.round(Number(session.avg_form_score))}%`} highlight />
            <Stat icon={<Flame className="h-4 w-4" />} label="Calories" value={`${Math.round(Number(session.total_calories))}`} />
            <Stat icon={<Timer className="h-4 w-4" />} label="Duration" value={formatDur(session.duration_seconds ?? 0)} />
          </div>


          {chartData.length > 1 && (
            <div className="surface-card p-4">
              <h2 className="font-display font-semibold mb-3">Form per rep</h2>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="formGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.6} />
                        <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="rep" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={26} />
                    <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }} />
                    <Area type="monotone" dataKey="score" stroke="var(--primary)" strokeWidth={2} fill="url(#formGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {topFaults.length > 0 && (
            <div className="surface-card p-4 space-y-2">
              <h2 className="font-display font-semibold">Focus areas</h2>
              <div className="space-y-1.5">
                {topFaults.map(([code, n]) => (
                  <div key={code} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{faultLabel(code)}</span>
                    <span className="rounded-full bg-destructive/15 text-destructive px-2 py-0.5 text-xs font-semibold">{n}×</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ icon, label, value, highlight }: { icon: React.ReactNode; label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl p-3 ${highlight ? "bg-gradient-primary text-primary-foreground glow-primary" : "surface-card"}`}>
      <div className={`flex items-center gap-1 text-[11px] uppercase tracking-wider ${highlight ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
        {icon}{label}
      </div>
      <div className="mt-0.5 text-2xl font-display font-bold">{value}</div>
    </div>
  );
}

function formatDur(s: number) {
  const m = Math.floor(s / 60), r = s % 60;
  return `${m}m ${r}s`;
}

function faultLabel(code: string): string {
  const map: Record<string, string> = {
    "back-lean": "Keep chest up",
    "hip-sag": "Straighten body",
    "shallow": "Go deeper",
    "not-overhead": "Press fully overhead",
    "body-line": "Straighten body",
    "not-visible": "Frame yourself",
  };
  return map[code] ?? code;
}
