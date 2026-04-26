import type { WeightedBreakdown } from "@/lib/types";

const rows = [
  { key: "resume_evidence", label: "Resume evidence", max: 20 },
  { key: "assessment_answers", label: "Assessment answers", max: 60 },
  { key: "projects", label: "Projects", max: 20 }
] as const;

export function ScoreBreakdown({ breakdown }: { breakdown: WeightedBreakdown }) {
  return (
    <div className="space-y-4">
      {rows.map((row) => {
        const value = breakdown[row.key];
        const width = `${Math.min(100, (value / row.max) * 100)}%`;
        return (
          <div key={row.key} className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{row.label}</span>
              <span className="text-muted-foreground">
                {value}/{row.max}
              </span>
            </div>
            <div className="h-2 rounded-full bg-secondary">
              <div className="h-2 rounded-full bg-primary transition-all" style={{ width }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
