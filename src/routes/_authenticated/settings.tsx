import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { settingsQuery } from "@/lib/queries";
import { updateSettings, clearAllHistory } from "@/lib/session.functions";
import { AppShell } from "@/components/AppShell";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  ChevronLeft,
  Volume2,
  Ruler,
  Timer,
  Sparkles,
  Vibrate,
  Sun,
  RefreshCw,
  LogOut,
  Shield,
  Info,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { useLocalPrefs } from "@/lib/local-prefs";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/settings")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery()),
  component: SettingsPage,
});

function SettingsPage() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data: s } = useSuspenseQuery(settingsQuery());
  const upd = updateSettings;
  const clearFn = clearAllHistory;
  const [prefs, setPrefs] = useLocalPrefs();

  const mut = useMutation({
    mutationFn: async (patch: Record<string, unknown>) => upd({ data: patch as never }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings"] });
      toast.success("Saved");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const resetMut = useMutation({
    mutationFn: () => clearFn(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessions"] });
      qc.invalidateQueries({ queryKey: ["achievements"] });
      try {
        localStorage.removeItem("posefit.notifs.readAt");
        localStorage.removeItem("posefit.notifs.dismissed");
      } catch { /* noop */ }
      toast.success("Workout data reset");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Reset failed"),
  });

  const signOut = async () => {
    await supabase.auth.signOut();
    toast.success("Signed out");
    router.navigate({ to: "/auth" });
  };

  const clearLocal = () => {
    setPrefs({
      countdown: 3,
      showSkeleton: true,
      haptics: true,
      keepAwake: true,
      mirror: true,
      restSeconds: 30,
      hideBackground: false,
    });
    toast.success("Coach preferences reset");
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 pt-10 pb-4 space-y-5">
        <Link to="/profile" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-4 w-4" /> Profile
        </Link>
        <header className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Preferences</p>
          <h1 className="text-3xl font-display font-bold">Settings</h1>
        </header>

        <Section icon={<Volume2 className="h-4 w-4" />} title="Voice coaching">
          <Row label="Enable voice cues">
            <Switch checked={s?.voice_enabled ?? true} onCheckedChange={(v) => mut.mutate({ voice_enabled: v })} />
          </Row>
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Voice speed</span>
              <span className="font-mono text-foreground">{Number(s?.voice_rate ?? 1).toFixed(2)}×</span>
            </div>
            <Slider
              value={[Number(s?.voice_rate ?? 1)]}
              min={0.5} max={2} step={0.05}
              onValueCommit={(v) => mut.mutate({ voice_rate: v[0] })}
            />
          </div>
        </Section>

        <Section icon={<Sparkles className="h-4 w-4" />} title="Coach experience">
          <Row label="Show pose skeleton">
            <Switch checked={prefs.showSkeleton} onCheckedChange={(v) => setPrefs({ showSkeleton: v })} />
          </Row>
          <Row label="Mirror front camera">
            <Switch checked={prefs.mirror} onCheckedChange={(v) => setPrefs({ mirror: v })} />
          </Row>
          <Row label="Dim background during workout">
            <Switch checked={prefs.hideBackground} onCheckedChange={(v) => setPrefs({ hideBackground: v })} />
          </Row>
        </Section>

        <Section icon={<Timer className="h-4 w-4" />} title="Timing">
          <Row label="Countdown before start">
            <Select
              value={String(prefs.countdown)}
              onValueChange={(v) => setPrefs({ countdown: Number(v) as 0 | 3 | 5 | 10 })}
            >
              <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="0">Off</SelectItem>
                <SelectItem value="3">3 s</SelectItem>
                <SelectItem value="5">5 s</SelectItem>
                <SelectItem value="10">10 s</SelectItem>
              </SelectContent>
            </Select>
          </Row>
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Rest between sets</span>
              <span className="font-mono text-foreground">{prefs.restSeconds}s</span>
            </div>
            <Slider
              value={[prefs.restSeconds]}
              min={10} max={120} step={5}
              onValueCommit={(v) => setPrefs({ restSeconds: v[0] })}
            />
          </div>
        </Section>

        <Section icon={<Vibrate className="h-4 w-4" />} title="Device">
          <Row label="Haptic feedback on rep">
            <Switch checked={prefs.haptics} onCheckedChange={(v) => setPrefs({ haptics: v })} />
          </Row>
          <Row label={<span className="inline-flex items-center gap-1"><Sun className="h-3.5 w-3.5" /> Keep screen awake</span>}>
            <Switch checked={prefs.keepAwake} onCheckedChange={(v) => setPrefs({ keepAwake: v })} />
          </Row>
        </Section>

        <Section icon={<Ruler className="h-4 w-4" />} title="Units">
          <Row label="Measurement system">
            <Select value={s?.units ?? "metric"} onValueChange={(v) => mut.mutate({ units: v })}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="metric">Metric (kg / cm)</SelectItem>
                <SelectItem value="imperial">Imperial (lb / in)</SelectItem>
              </SelectContent>
            </Select>
          </Row>
        </Section>

        <Section icon={<Shield className="h-4 w-4" />} title="Account">
          <Row label="Reset coach preferences">
            <Button variant="ghost" size="sm" onClick={clearLocal} className="text-xs">
              <RefreshCw className="h-3.5 w-3.5 mr-1" /> Reset
            </Button>
          </Row>
          <Row label="Reset workout data">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" className="text-xs text-rose-400 hover:text-rose-300">
                  <RotateCcw className="h-3.5 w-3.5 mr-1" /> Reset data
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Reset all workout data?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently deletes every session, rep log, and clears notifications. Your profile, health conditions, and achievements-unlocked history stay intact. This cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => resetMut.mutate()}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {resetMut.isPending ? "Resetting…" : "Reset everything"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </Row>
          <Row label="Sign out of PoseFit">
            <Button variant="ghost" size="sm" onClick={signOut} className="text-xs text-rose-400 hover:text-rose-300">
              <LogOut className="h-3.5 w-3.5 mr-1" /> Sign out
            </Button>
          </Row>
        </Section>

        <div className="text-center text-[11px] text-muted-foreground pt-4 space-y-1">
          <div className="inline-flex items-center gap-1"><Info className="h-3 w-3" /> Camera can be flipped anytime during a workout.</div>
          <div>PoseFit v1 · Made for movers</div>
        </div>
      </div>
    </AppShell>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="surface-card p-4 space-y-3">
      <div className="flex items-center gap-2 text-primary">
        {icon}
        <h2 className="font-display font-semibold text-foreground">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function Row({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <div className="text-sm text-muted-foreground min-w-0 truncate">{label}</div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
