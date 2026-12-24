import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Share2, FileText } from "lucide-react";
import { toast } from "sonner";
import jsPDF from "jspdf";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { downloadPdfReport, isNativeApp } from "@/lib/pdfDownloader";

type Session = {
  started_at: string;
  total_reps: number | null;
  total_calories: number | string | null;
  duration_seconds: number | null;
  avg_form_score: number | string | null;
  exercises?: { name?: string | null; slug?: string | null } | null;
};

type Props = {
  sessions: Session[];
  displayName: string;
};

export function ProgressReportDialog({ sessions, displayName }: Props) {
  const [open, setOpen] = useState(false);

  const report = useMemo(() => {
    const totalReps = sessions.reduce((s, r) => s + (r.total_reps ?? 0), 0);
    const totalCals = Math.round(sessions.reduce((s, r) => s + Number(r.total_calories ?? 0), 0));
    const totalMin = Math.round(sessions.reduce((s, r) => s + (r.duration_seconds ?? 0), 0) / 60);
    const workouts = sessions.length;
    const avgForm = workouts
      ? Math.round(sessions.reduce((s, r) => s + Number(r.avg_form_score ?? 0), 0) / workouts)
      : 0;
    const dates = sessions.map((s) => new Date(s.started_at).toISOString().slice(0, 10));
    const uniqueDays = new Set(dates).size;
    const first = sessions.length ? new Date(sessions[sessions.length - 1].started_at) : null;
    const last = sessions.length ? new Date(sessions[0].started_at) : null;

    // Streak
    const daySet = new Set(dates);
    let streak = 0;
    const cursor = new Date();
    while (daySet.has(cursor.toISOString().slice(0, 10))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }

    // Per exercise breakdown
    const byEx = new Map<string, { reps: number; sessions: number; formSum: number }>();
    for (const s of sessions) {
      const key = s.exercises?.name ?? s.exercises?.slug ?? "Workout";
      const cur = byEx.get(key) ?? { reps: 0, sessions: 0, formSum: 0 };
      cur.reps += s.total_reps ?? 0;
      cur.sessions += 1;
      cur.formSum += Number(s.avg_form_score ?? 0);
      byEx.set(key, cur);
    }
    const perExercise = Array.from(byEx.entries())
      .map(([slug, v]) => ({
        slug,
        reps: v.reps,
        sessions: v.sessions,
        avgForm: v.sessions ? Math.round(v.formSum / v.sessions) : 0,
      }))
      .sort((a, b) => b.reps - a.reps);

    return {
      totalReps,
      totalCals,
      totalMin,
      workouts,
      avgForm,
      uniqueDays,
      streak,
      first,
      last,
      perExercise,
    };
  }, [sessions]);

  const generatedAt = new Date().toLocaleString();

  const buildPdf = () => {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const margin = 48;
    let y = margin;

    // Header band
    doc.setFillColor(15, 22, 20);
    doc.rect(0, 0, pageW, 110, "F");
    doc.setTextColor(163, 230, 53);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.text("PoseFit — Progress Report", margin, 55);
    doc.setTextColor(220, 220, 220);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.text(`Name: ${displayName || "You"}`, margin, 78);
    doc.text(`Generated: ${generatedAt}`, margin, 94);

    y = 150;
    doc.setTextColor(20, 20, 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("Lifetime totals", margin, y);
    y += 8;
    doc.setDrawColor(200);
    doc.line(margin, y, pageW - margin, y);
    y += 20;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    const rows: [string, string][] = [
      ["Workouts completed", `${report.workouts}`],
      ["Total reps", `${report.totalReps}`],
      ["Calories burned", `${report.totalCals}`],
      ["Minutes trained", `${report.totalMin}`],
      ["Average form score", `${report.avgForm}%`],
      ["Active days", `${report.uniqueDays}`],
      ["Current streak", `${report.streak} day${report.streak === 1 ? "" : "s"}`],
      [
        "Training window",
        report.first && report.last
          ? `${report.first.toISOString().slice(0, 10)} → ${report.last.toISOString().slice(0, 10)}`
          : "—",
      ],
    ];
    for (const [k, v] of rows) {
      doc.setTextColor(90);
      doc.text(k, margin, y);
      doc.setTextColor(20);
      doc.text(v, pageW - margin, y, { align: "right" });
      y += 20;
    }

    y += 16;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(20);
    doc.text("Per exercise", margin, y);
    y += 8;
    doc.line(margin, y, pageW - margin, y);
    y += 20;

    if (report.perExercise.length === 0) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(11);
      doc.setTextColor(120);
      doc.text("No exercises logged yet.", margin, y);
    } else {
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(90);
      doc.text("Exercise", margin, y);
      doc.text("Sessions", pageW - margin - 180, y, { align: "right" });
      doc.text("Reps", pageW - margin - 90, y, { align: "right" });
      doc.text("Avg form", pageW - margin, y, { align: "right" });
      y += 16;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(20);
      for (const ex of report.perExercise) {
        if (y > 780) {
          doc.addPage();
          y = margin;
        }
        doc.text(prettySlug(ex.slug), margin, y);
        doc.text(`${ex.sessions}`, pageW - margin - 180, y, { align: "right" });
        doc.text(`${ex.reps}`, pageW - margin - 90, y, { align: "right" });
        doc.text(`${ex.avgForm}%`, pageW - margin, y, { align: "right" });
        y += 18;
      }
    }

    // Footer
    doc.setFontSize(9);
    doc.setTextColor(140);
    doc.text("PoseFit · AI Fitness Trainer", margin, 820);
    return doc;
  };

  const onDownload = async () => {
    try {
      const doc = buildPdf();
      const fileName = `posefit-progress-${new Date().toISOString().slice(0, 10)}.pdf`;
      const result = await downloadPdfReport(doc, fileName);
      toast.success(result.message || "Progress report PDF downloaded!");
    } catch (err: unknown) {
      console.error("PDF download error:", err);
      toast.error("Could not save PDF. Please try the Share button.");
    }
  };



  const onShare = async () => {
    try {
      const doc = buildPdf();
      const fileName = `posefit-progress-${new Date().toISOString().slice(0, 10)}.pdf`;

      if (isNativeApp()) {
        const dataUri = doc.output("datauristring");
        const base64Data = dataUri.split(",")[1];

        await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
        });

        const fileResult = await Filesystem.getUri({
          path: fileName,
          directory: Directory.Cache,
        });

        await Share.share({
          url: fileResult.uri,
          title: "My PoseFit Progress",
          text: `${report.workouts} workouts · ${report.totalReps} reps · ${report.avgForm}% avg form score!`,
        });
      } else {
        const blob = doc.output("blob");
        const file = new File([blob], fileName, { type: "application/pdf" });
        const nav = navigator as Navigator & {
          canShare?: (data: { files: File[] }) => boolean;
          share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>;
        };
        if (nav.canShare?.({ files: [file] }) && nav.share) {
          await nav.share({
            files: [file],
            title: "My PoseFit progress",
            text: `${report.workouts} workouts · ${report.totalReps} reps · ${report.avgForm}% avg form score!`,
          });
        } else {
          const url = URL.createObjectURL(blob);
          window.open(url, "_blank");
          toast.success("Report opened in new tab");
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      console.error("PDF share error:", err);
      toast.error("Could not share progress report");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full h-11 rounded-2xl bg-gradient-primary text-primary-foreground font-display font-semibold glow-primary">
          <FileText className="h-4 w-4 mr-2" />
          Get progress report
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Your progress report</DialogTitle>
        </DialogHeader>

        <div className="rounded-2xl border border-border bg-surface p-4 space-y-4 max-h-[55vh] overflow-y-auto">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Name</div>
            <div className="font-display font-semibold">{displayName || "You"}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">Generated {generatedAt}</div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-sm">
            <Row label="Workouts" value={`${report.workouts}`} />
            <Row label="Total reps" value={`${report.totalReps}`} />
            <Row label="Calories" value={`${report.totalCals}`} />
            <Row label="Minutes" value={`${report.totalMin}`} />
            <Row label="Avg form" value={`${report.avgForm}%`} />
            <Row label="Active days" value={`${report.uniqueDays}`} />
            <Row label="Streak" value={`${report.streak}d`} />
          </div>

          {report.perExercise.length > 0 && (
            <div>
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground mb-2">Per exercise</div>
              <div className="space-y-1.5">
                {report.perExercise.map((ex) => (
                  <div key={ex.slug} className="flex items-center justify-between text-xs">
                    <span className="text-foreground">{prettySlug(ex.slug)}</span>
                    <span className="text-muted-foreground">
                      {ex.sessions}× · {ex.reps} reps · {ex.avgForm}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2">
          <Button variant="outline" className="rounded-xl h-11" onClick={onShare}>
            <Share2 className="h-4 w-4 mr-2" /> Share
          </Button>
          <Button className="rounded-xl h-11 bg-gradient-primary text-primary-foreground glow-primary" onClick={onDownload}>
            <Download className="h-4 w-4 mr-2" />
            {isNativeApp() ? "Save PDF" : "Download PDF"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface-2 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-display font-semibold text-base">{value}</div>
    </div>
  );
}

function prettySlug(slug: string) {
  return slug.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
