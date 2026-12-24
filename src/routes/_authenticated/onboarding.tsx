import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { upsertProfile, setHealthConditions } from "@/lib/session.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/onboarding")({
  component: Onboarding,
});

const CONDS = [
  { code: "knee", label: "Knee sensitivity" },
  { code: "back", label: "Back sensitivity" },
  { code: "shoulder", label: "Shoulder sensitivity" },
  { code: "hypertension", label: "Hypertension" },
  { code: "pregnancy", label: "Pregnancy" },
] as const;

// ── Conversion helpers ───────────────────────────────────────────────────────
function cmToFtIn(cm: number): { ft: number; inches: number } {
  const totalInches = cm / 2.54;
  const ft = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches % 12);
  return { ft, inches };
}

function ftInToCm(ft: number, inches: number): number {
  return Math.round((ft * 12 + inches) * 2.54);
}

function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [weight, setWeight] = useState("");

  // height is always stored as cm string internally
  const [height, setHeight] = useState("");
  // toggle unit
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">("cm");
  // ft/in display fields
  const [heightFt, setHeightFt] = useState("");
  const [heightIn, setHeightIn] = useState("");

  const [level, setLevel] = useState("beginner");
  const [conditions, setConditions] = useState<string[]>([]);
  const [customNotes, setCustomNotes] = useState("");
  const upFn = upsertProfile;
  const hcFn = setHealthConditions;

  // Switch unit and convert current value
  function switchUnit(unit: "cm" | "ft") {
    if (unit === heightUnit) return;
    if (unit === "ft") {
      // cm → ft·in
      const cmVal = parseFloat(height);
      if (!isNaN(cmVal) && cmVal > 0) {
        const { ft, inches } = cmToFtIn(cmVal);
        setHeightFt(String(ft));
        setHeightIn(String(inches));
      } else {
        setHeightFt("");
        setHeightIn("");
      }
    } else {
      // ft·in → cm
      const ft = parseFloat(heightFt) || 0;
      const inches = parseFloat(heightIn) || 0;
      if (ft > 0 || inches > 0) {
        setHeight(String(ftInToCm(ft, inches)));
      } else {
        setHeight("");
      }
    }
    setHeightUnit(unit);
  }

  // Sync ft·in inputs back to cm whenever either field changes
  function onFtChange(val: string) {
    setHeightFt(val);
    const ft = parseFloat(val) || 0;
    const inches = parseFloat(heightIn) || 0;
    if (ft > 0 || inches > 0) setHeight(String(ftInToCm(ft, inches)));
    else setHeight("");
  }

  function onInChange(val: string) {
    setHeightIn(val);
    const ft = parseFloat(heightFt) || 0;
    const inches = parseFloat(val) || 0;
    if (ft > 0 || inches > 0) setHeight(String(ftInToCm(ft, inches)));
    else setHeight("");
  }

  const finish = useMutation({
    mutationFn: async () => {
      await upFn({
        data: {
          display_name: name || "Athlete",
          age: age ? Number(age) : null,
          weight_kg: weight ? Number(weight) : null,
          height_cm: height ? Number(height) : null,
          fitness_level: level as never,
          onboarded: true,
        },
      });
      await hcFn({ data: { conditions: conditions as never[], customNotes } });
    },
    onSuccess: () => navigate({ to: "/dashboard" }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted p-4">
      <Card className="w-full max-w-sm p-6 space-y-4">
        <div className="text-center">
          <div className="text-3xl">🧘‍♂️</div>
          <h1 className="text-xl font-bold">Welcome to PoseFit</h1>
          <p className="text-xs text-muted-foreground">Step {step + 1} of 3</p>
        </div>

        {step === 0 && (
          <>
            <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex" /></Field>
            <Field label="Age"><Input type="number" value={age} onChange={(e) => setAge(e.target.value)} /></Field>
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
            <Button onClick={() => setStep(1)} className="w-full">Next</Button>
          </>
        )}

        {step === 1 && (
          <>
            <p className="text-sm text-muted-foreground">Used to estimate calories burned.</p>

            {/* Height field with cm / ft toggle */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Height</Label>
                {/* Unit toggle pill */}
                <div className="flex items-center gap-0.5 p-0.5 rounded-full bg-muted text-xs font-semibold">
                  {(["cm", "ft"] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => switchUnit(u)}
                      className={`px-3 py-1 rounded-full transition-all ${
                        heightUnit === u
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {u === "ft" ? "ft / in" : "cm"}
                    </button>
                  ))}
                </div>
              </div>

              {heightUnit === "cm" ? (
                <Input
                  id="height-cm"
                  type="number"
                  min={50}
                  max={250}
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  placeholder="e.g. 175"
                />
              ) : (
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <Input
                      id="height-ft"
                      type="number"
                      min={1}
                      max={8}
                      value={heightFt}
                      onChange={(e) => onFtChange(e.target.value)}
                      placeholder="5"
                      className="pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">
                      ft
                    </span>
                  </div>
                  <div className="flex-1 relative">
                    <Input
                      id="height-in"
                      type="number"
                      min={0}
                      max={11}
                      value={heightIn}
                      onChange={(e) => onInChange(e.target.value)}
                      placeholder="9"
                      className="pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">
                      in
                    </span>
                  </div>
                </div>
              )}

              {/* Live conversion hint */}
              {height && (
                <p className="text-[11px] text-muted-foreground text-right">
                  {heightUnit === "cm"
                    ? (() => { const { ft, inches } = cmToFtIn(Number(height)); return `≈ ${ft}′ ${inches}″`; })()
                    : `≈ ${height} cm`}
                </p>
              )}
            </div>

            <Field label="Weight (kg)"><Input type="number" value={weight} onChange={(e) => setWeight(e.target.value)} /></Field>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(0)} className="flex-1">Back</Button>
              <Button onClick={() => setStep(2)} className="flex-1">Next</Button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <p className="text-sm">Any joints or conditions we should protect?</p>
            <div className="space-y-2">
              {CONDS.map((c) => (
                <label key={c.code} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={conditions.includes(c.code)}
                    onCheckedChange={() =>
                      setConditions((p) => (p.includes(c.code) ? p.filter((x) => x !== c.code) : [...p, c.code]))
                    }
                  />
                  {c.label}
                </label>
              ))}
            </div>

            <div className="space-y-1 pt-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                Or type custom injury / condition:
              </Label>
              <Input
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="e.g. Leg fracture, Wrist pain, Back strain"
                className="h-10 text-xs"
              />
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)} className="flex-1">Back</Button>
              <Button onClick={() => finish.mutate()} disabled={finish.isPending} className="flex-1">
                {finish.isPending ? "…" : "Finish"}
              </Button>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setConditions([]);
                setCustomNotes("");
                finish.mutate();
              }}
              disabled={finish.isPending}
              className="w-full text-muted-foreground"
            >
              Skip for now
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
