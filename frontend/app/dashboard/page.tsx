"use client";

import { ArrowRight, Award, BookOpenCheck, BrainCircuit, CheckCircle2, FileText, Gauge, Sparkles, Target, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ExportReportButton } from "@/components/export-report";
import { MetricCard } from "@/components/metric-card";
import { ScoreBreakdown } from "@/components/score-breakdown";
import { SkillRadar } from "@/components/skill-radar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentReport } from "@/lib/assessment-store";
import { sampleReport } from "@/lib/sample-data";
import type { FinalReport } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
  const [report, setReport] = useState<FinalReport>(sampleReport);

  useEffect(() => {
    setReport(getCurrentReport() ?? sampleReport);
  }, []);

  return (
    <section className="container space-y-6 py-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Badge variant="secondary" className="mb-3 gap-2">
            <Award className="h-3.5 w-3.5" />
            {report.ai_generated ? "AI final report" : "Final report"}
          </Badge>
          <h1 className="text-3xl font-semibold tracking-normal">Results Dashboard</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{report.summary}</p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <ExportReportButton report={report} />
          <Button asChild variant="outline">
            <Link href="/roadmap">
              <BookOpenCheck className="h-4 w-4" />
              Roadmap
            </Link>
          </Button>
        </div>
      </div>

      <div id="report-print-area" className="space-y-6 rounded-lg bg-background p-1">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Hiring readiness" value={`${report.readiness_score}%`} icon={Gauge} tone="blue" helper={readinessLabel(report.readiness_score)} />
          <MetricCard label="Assessment answers" value={`${report.assessment_score}%`} icon={BrainCircuit} tone="cyan" helper="60% weight" />
          <MetricCard label="Resume evidence" value={`${report.resume_evidence_score}%`} icon={FileText} tone="emerald" helper="20% weight" />
          <MetricCard label={report.verdict ? "Hiring verdict" : "Project signal"} value={report.verdict ?? `${report.project_score}%`} icon={TrendingUp} tone="amber" helper={report.verdict ? "AI verdict" : "20% weight"} />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Card>
            <CardHeader>
              <CardTitle>Skill radar</CardTitle>
            </CardHeader>
            <CardContent>
              <SkillRadar scores={report.skill_scores} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Weighted score</CardTitle>
            </CardHeader>
            <CardContent>
              <ScoreBreakdown breakdown={report.weighted_breakdown} />
              <div className="mt-6 rounded-lg border bg-muted/35 p-4">
                <p className="text-sm font-medium">Scoring logic</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Resume evidence contributes 20%, assessment answers 60%, and project proof 20% to the final readiness score.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <Card>
            <CardHeader>
              <CardTitle>Skill scores</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {report.skill_scores.map((skill) => (
                <div key={skill.skill} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{skill.skill}</span>
                    <span className={cn("font-semibold", scoreColor(skill.score))}>{skill.score}</span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary">
                    <div className="h-2 rounded-full bg-primary" style={{ width: `${skill.score}%` }} />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Gap analysis</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {report.gap_analysis.length ? (
                report.gap_analysis.map((gap) => (
                  <div key={gap.skill} className="rounded-lg border bg-background p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Target className="h-4 w-4 text-primary" />
                        <span className="font-medium">{gap.skill}</span>
                      </div>
                      <Badge variant={gap.current_score >= 65 ? "warning" : "outline"}>
                        {gap.current_score}/{gap.target_score}
                      </Badge>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{gap.recommendation}</p>
                  </div>
                ))
              ) : (
                <div className="rounded-lg border bg-background p-4 text-sm text-muted-foreground">No critical role gaps detected.</div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <SignalCard title="Strengths" icon={CheckCircle2} items={report.strengths} tone="emerald" />
          <SignalCard title="Weaknesses" icon={Target} items={report.weaknesses} tone="amber" />
        </div>

        {report.adjacent_skills?.length ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                Adjacent skills to acquire
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {report.adjacent_skills.map((skill) => (
                <div key={skill} className="rounded-lg border bg-background p-3 text-sm font-medium">
                  {skill}
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </div>

      <div className="flex justify-end no-print">
        <Button asChild>
          <Link href="/roadmap">
            Build learning roadmap
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </section>
  );
}

function SignalCard({
  title,
  icon: Icon,
  items,
  tone
}: {
  title: string;
  icon: typeof CheckCircle2;
  items: string[];
  tone: "emerald" | "amber";
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className={cn("h-5 w-5", tone === "emerald" ? "text-emerald-500" : "text-amber-500")} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        {items.length ? (
          items.map((item) => (
            <div key={item} className="rounded-lg border bg-background p-3 text-sm font-medium">
              {item}
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">No signal captured yet.</p>
        )}
      </CardContent>
    </Card>
  );
}

function scoreColor(score: number) {
  if (score >= 80) return "text-emerald-600 dark:text-emerald-400";
  if (score >= 65) return "text-amber-600 dark:text-amber-400";
  return "text-destructive";
}

function readinessLabel(score: number) {
  if (score >= 82) return "Strong fit";
  if (score >= 68) return "Promising";
  return "Needs proof";
}
