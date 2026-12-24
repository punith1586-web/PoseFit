import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { healthConditionsQuery, profileQuery } from "@/lib/queries";
import { upsertProfile, setHealthConditions } from "@/lib/session.functions";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { useState } from "react";
import { toast } from "sonner";
import { Trophy, Settings as SettingsIcon, LogOut, HeartPulse, MessageSquareHeart, Mail, Copy, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const CONDITIONS = [
  { code: "knee", label: "Knee sensitivity" },
  { code: "back", label: "Back sensitivity" },
  { code: "shoulder", label: "Shoulder sensitivity" },
  { code: "hypertension", label: "Hypertension" },
  { code: "pregnancy", label: "Pregnancy" },
] as const;

export const Route = createFileRoute("/_authenticated/profile")({
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(profileQuery());
    context.queryClient.ensureQueryData(healthConditionsQuery());
  },
  component: ProfilePage,
});

function ProfilePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQuery());
  const { data: cond } = useSuspenseQuery(healthConditionsQuery());

  const [name, setName] = useState(profile?.display_name ?? "");
  const [age, setAge] = useState<string>(profile?.age?.toString() ?? "");
  const [sex, setSex] = useState<string>(profile?.sex ?? "prefer_not_to_say");
  const [heightCm, setHeightCm] = useState<string>(profile?.height_cm?.toString() ?? "");
  const [weightKg, setWeightKg] = useState<string>(profile?.weight_kg?.toString() ?? "");
  const [level, setLevel] = useState<string>(profile?.fitness_level ?? "beginner");
  const [conditions, setConditions] = useState<string[]>(cond.map((c) => c.condition));
  const [customNotes, setCustomNotes] = useState<string>(cond.find((c) => c.notes)?.notes || "");

  const upFn = upsertProfile;
  const hcFn = setHealthConditions;

  const save = useMutation({
    mutationFn: async () => {
      await upFn({
        data: {
          display_name: name,
          age: age ? Number(age) : null,
          sex: sex as never,
          height_cm: heightCm ? Number(heightCm) : null,
          weight_kg: weightKg ? Number(weightKg) : null,
          fitness_level: level as never,
        },
      });
      await hcFn({ data: { conditions: conditions as never[], customNotes } });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["health-conditions"] });
      toast.success("Profile saved");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Save failed"),
  });

  const toggle = (c: string) => {
    setConditions((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 pt-10 pb-20 space-y-5">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Account</p>
            <h1 className="truncate text-3xl font-display font-bold">Profile</h1>
          </div>
          <div className="flex gap-2 shrink-0">
            <Link to="/achievements" className="grid h-10 w-10 place-items-center rounded-xl surface-card hover:border-primary/40">
              <Trophy className="h-5 w-5 text-primary" />
            </Link>
            <Link to="/settings" className="grid h-10 w-10 place-items-center rounded-xl surface-card hover:border-primary/40">
              <SettingsIcon className="h-5 w-5" />
            </Link>
          </div>
        </header>

        <div className="surface-card p-5 flex items-center gap-4">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-primary text-primary-foreground font-display font-bold text-xl glow-primary">
            {(name || "A").split(" ").filter(Boolean).slice(0,2).map(s=>s[0]?.toUpperCase()).join("") || "A"}
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-lg truncate">{name || "Athlete"}</div>
            <div className="text-xs text-muted-foreground capitalize">{level} · {sex.replace(/_/g, " ")}</div>
          </div>
        </div>

        <div className="surface-card p-4 space-y-3">
          <h2 className="font-display font-semibold">Details</h2>
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Age"><Input type="number" value={age} onChange={(e) => setAge(e.target.value)} /></Field>
            <Field label="Sex">
              <Select value={sex} onValueChange={setSex}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                  <SelectItem value="prefer_not_to_say">Prefer not to say</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Height (cm)"><Input type="number" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} /></Field>
            <Field label="Weight (kg)"><Input type="number" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} /></Field>
          </div>
          <Field label="Fitness level">
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="beginner">Beginner</SelectItem>
                <SelectItem value="intermediate">Intermediate</SelectItem>
                <SelectItem value="advanced">Advanced</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div className="surface-card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-primary" />
            <h2 className="font-display font-semibold">Health conditions</h2>
          </div>
          <p className="text-xs text-muted-foreground">We'll adjust form thresholds & lock restricted exercises to protect these areas.</p>
          <div className="space-y-1.5">
            {CONDITIONS.map((c) => (
              <label key={c.code} className="flex items-center gap-2.5 rounded-xl bg-surface-2 px-3 py-2.5 text-sm cursor-pointer hover:bg-surface">
                <Checkbox checked={conditions.includes(c.code)} onCheckedChange={() => toggle(c.code)} />
                {c.label}
              </label>
            ))}
          </div>
          <div className="space-y-1.5 pt-2">
            <Label className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
              Or type custom injuries / conditions:
            </Label>
            <Input
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="e.g. Leg fracture, Wrist sprain, Back strain"
              className="h-10 text-xs"
            />
          </div>
        </div>

        <Button onClick={() => save.mutate()} disabled={save.isPending} className="w-full h-12 rounded-2xl bg-gradient-primary text-primary-foreground glow-primary font-display font-bold">
          {save.isPending ? "Saving…" : "Save changes"}
        </Button>

        <Button onClick={signOut} variant="outline" className="w-full h-12 rounded-2xl border-border bg-surface hover:bg-surface-2">
          <LogOut className="h-4 w-4 mr-2" /> Sign out
        </Button>

        {/* Help & Feedback Section */}
        <HelpFeedbackDialog />
      </div>
    </AppShell>
  );
}

function HelpFeedbackDialog() {
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const targetEmail = import.meta.env.VITE_SUPPORT_EMAIL || "support@posefit.example";

  const handleSend = () => {
    if (!feedback.trim()) {
      toast.error("Please enter your feedback first.");
      return;
    }
    const subject = encodeURIComponent("PoseFit App Feedback & Support");
    const body = encodeURIComponent(feedback.trim());
    window.open(`mailto:${targetEmail}?subject=${subject}&body=${body}`, "_blank");
    toast.success("Feedback draft created in your email app!");
    setFeedback("");
    setOpen(false);
  };

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(targetEmail);
    toast.success(`Copied ${targetEmail} to clipboard!`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full h-12 rounded-2xl border-white/10 bg-surface hover:bg-surface-2 text-foreground font-display font-medium">
          <MessageSquareHeart className="h-4 w-4 mr-2 text-primary" /> Help & Feedback
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md bg-black/95 border-white/15 text-white backdrop-blur-2xl p-5 space-y-4">
        <DialogHeader className="space-y-1 text-left">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 border border-primary/30 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-primary w-max">
            <Mail className="h-3 w-3 fill-primary" /> App Support
          </div>
          <DialogTitle className="font-display font-bold text-xl text-white">
            Help & Feedback
          </DialogTitle>
          <DialogDescription className="text-xs text-white/60">
            Have a suggestion, question, or bug report? We'd love to hear from you!
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 pt-1">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                Support Email
              </div>
              <div className="font-mono text-xs text-white font-semibold truncate mt-0.5">
                {targetEmail}
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyEmail}
              className="shrink-0 h-8 text-[11px] rounded-xl border-white/10 bg-white/5 hover:bg-white/10"
            >
              <Copy className="h-3 w-3 mr-1" /> Copy
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/50">
              Your Feedback or Issue
            </Label>
            <Textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Tell us what you like or what we can improve in PoseFit…"
              rows={4}
              className="rounded-2xl bg-white/5 border-white/15 text-xs text-white placeholder:text-white/40 focus:border-primary focus:ring-primary/60"
            />
          </div>

          <Button
            onClick={handleSend}
            className="w-full h-12 rounded-2xl bg-gradient-primary text-black font-display font-bold text-sm glow-primary transition-transform active:scale-95 mt-2"
          >
            <Send className="h-4 w-4 mr-2" /> Send Feedback to Developer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground uppercase tracking-wider">{label}</Label>
      {children}
    </div>
  );
}
