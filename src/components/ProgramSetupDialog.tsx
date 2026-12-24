import { useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createProgram } from "@/lib/programs.functions";
import { healthConditionsQuery } from "@/lib/queries";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Sparkles, Heart, Target, Clock } from "lucide-react";
import { toast } from "sonner";
import type { ConditionSlug, Goal } from "@/lib/program/generate";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated?: () => void;
}

const GOALS: { value: Goal; label: string; desc: string }[] = [
  { value: "lose-weight", label: "Lose Weight", desc: "Cardio-heavy fat burn" },
  { value: "build-strength", label: "Build Strength", desc: "Compound resistance" },
  { value: "general-fitness", label: "General Fitness", desc: "Balanced routine" },
];

const MINUTE_CHOICES = [15, 30, 45, 60];

export function ProgramSetupDialog({ open, onOpenChange, onCreated }: Props) {
  const qc = useQueryClient();
  const { data: conditions } = useSuspenseQuery(healthConditionsQuery());
  const hasCondition = conditions.length > 0;
  const primaryCondition = (conditions[0]?.condition as ConditionSlug | undefined) ?? undefined;
  const isPregnancy = primaryCondition === "pregnancy";

  const [track, setTrack] = useState<"beginner" | "condition">(hasCondition ? "condition" : "beginner");
  const [goal, setGoal] = useState<Goal>("general-fitness");
  const [minutes, setMinutes] = useState<number>(30);

  // Pregnancy = prescribed plan; lock the track to condition and force 20 min.
  const effectiveTrack = isPregnancy ? "condition" : track;
  const effectiveMinutes = isPregnancy ? 20 : minutes;
  const hideTimePicker = isPregnancy && effectiveTrack === "condition";

  const create = createProgram;
  const mut = useMutation({
    mutationFn: () =>
      create({
        data: {
          kind: effectiveTrack,
          goal: effectiveTrack === "beginner" ? goal : undefined,
          conditionSlug: effectiveTrack === "condition" ? primaryCondition : undefined,
          minutesPerDay: effectiveMinutes,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["active-program"] });
      toast.success("Your 30-day program is ready");
      onOpenChange(false);
      onCreated?.();
    },
    onError: (e: Error) => toast.error(e.message || "Failed to create program"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Start your 30-day plan</DialogTitle>
          <DialogDescription>
            {isPregnancy
              ? "Prenatal-safe plan chosen for you — gentle upright exercises, no supine, prone, or high-impact work. ~20 min a day."
              : hasCondition
                ? "We'll tailor a safe rehab plan to your condition."
                : "Pick a goal and daily time. We'll build the rest."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {hasCondition && !isPregnancy && (
            <div>
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Track</Label>
              <RadioGroup value={track} onValueChange={(v) => setTrack(v as "beginner" | "condition")} className="mt-2 grid grid-cols-2 gap-2">
                <label className={`cursor-pointer rounded-xl border p-3 text-sm ${track === "condition" ? "border-primary bg-primary/10" : "border-border"}`}>
                  <RadioGroupItem value="condition" className="sr-only" />
                  <Heart className="mb-1 h-4 w-4 text-primary" />
                  <div className="font-semibold">Rehab</div>
                  <div className="text-xs text-muted-foreground capitalize">{primaryCondition}</div>
                </label>
                <label className={`cursor-pointer rounded-xl border p-3 text-sm ${track === "beginner" ? "border-primary bg-primary/10" : "border-border"}`}>
                  <RadioGroupItem value="beginner" className="sr-only" />
                  <Sparkles className="mb-1 h-4 w-4 text-primary" />
                  <div className="font-semibold">General</div>
                  <div className="text-xs text-muted-foreground">Beginner plan</div>
                </label>
              </RadioGroup>
            </div>
          )}

          {isPregnancy && (
            <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4 text-sm">
              <div className="flex items-start gap-2">
                <Heart className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                <div>
                  <div className="font-semibold">Prenatal program</div>
                  <ul className="mt-1 text-xs text-muted-foreground space-y-0.5 list-disc pl-4">
                    <li>Upright, low-impact only — no crunches, planks, jumping, or lying-flat work</li>
                    <li>Fixed 20 min/day, 6 sessions + 1 rest per week</li>
                    <li>Gentle strength: glute bridge, wall sit, calf raise, bicep curl, shoulder press</li>
                  </ul>
                  <div className="mt-2 text-[11px] text-muted-foreground">Check with your doctor before starting any prenatal exercise plan.</div>
                </div>
              </div>
            </div>
          )}

          {track === "beginner" && !isPregnancy && (
            <div>
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Your goal</Label>
              <RadioGroup value={goal} onValueChange={(v) => setGoal(v as Goal)} className="mt-2 space-y-2">
                {GOALS.map((g) => (
                  <label key={g.value} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${goal === g.value ? "border-primary bg-primary/10" : "border-border"}`}>
                    <RadioGroupItem value={g.value} />
                    <Target className="h-4 w-4 text-primary" />
                    <div>
                      <div className="text-sm font-semibold">{g.label}</div>
                      <div className="text-xs text-muted-foreground">{g.desc}</div>
                    </div>
                  </label>
                ))}
              </RadioGroup>
            </div>
          )}

          {!hideTimePicker && (
            <div>
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Daily time</Label>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {MINUTE_CHOICES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMinutes(m)}
                    className={`rounded-xl border py-3 text-sm font-semibold ${minutes === m ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
                  >
                    <Clock className="mx-auto mb-1 h-3.5 w-3.5" />
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <Button onClick={() => mut.mutate()} disabled={mut.isPending} className="w-full">
          {mut.isPending ? "Building your plan…" : "Create 30-day plan"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
