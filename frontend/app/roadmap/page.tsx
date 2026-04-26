"use client";

import { CalendarDays, Clock, ExternalLink, GraduationCap, Youtube } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { MetricCard } from "@/components/metric-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentReport } from "@/lib/assessment-store";
import { resourceTemplates, sampleReport } from "@/lib/sample-data";
import type { FinalReport } from "@/lib/types";

const weekTemplates = [
  {
    week: "Week 1",
    days: "Days 1-7",
    title: "Skill baseline and fundamentals",
    hours: "6-8 hours",
    tasks: ["Revisit core concepts", "Create a gap notebook", "Answer 10 focused interview prompts"]
  },
  {
    week: "Week 2",
    days: "Days 8-14",
    title: "Applied project sprint",
    hours: "8-10 hours",
    tasks: ["Build a small role-aligned project", "Add tests or validation", "Document architecture decisions"]
  },
  {
    week: "Week 3",
    days: "Days 15-21",
    title: "Production polish",
    hours: "7-9 hours",
    tasks: ["Add metrics and edge-case handling", "Review security and reliability", "Record a short project walkthrough"]
  },
  {
    week: "Week 4",
    days: "Days 22-30",
    title: "Interview readiness",
    hours: "6-8 hours",
    tasks: ["Run mock assessments", "Refine STAR stories", "Publish portfolio notes and source links"]
  }
];

export default function RoadmapPage() {
  const [report, setReport] = useState<FinalReport>(sampleReport);

  useEffect(() => {
    setReport(getCurrentReport() ?? sampleReport);
  }, []);

  const focusSkills = useMemo(() => {
    const gaps = report.gap_analysis.map((gap) => gap.skill);
    const weaknesses = report.weaknesses.filter((skill) => !gaps.includes(skill));
    const adjacent = report.adjacent_skills?.filter((skill) => !gaps.includes(skill) && !weaknesses.includes(skill)) ?? [];
    return [...gaps, ...adjacent, ...weaknesses].slice(0, 4);
  }, [report]);

  const aiWeeks = report.roadmap_weeks ?? [];
  const hasAIPlan = aiWeeks.length > 0;
  const estimatedHours = hasAIPlan
    ? aiWeeks.reduce((sum, week) => sum + week.hours, 0)
    : weekTemplates.reduce((sum, week) => sum + Number(week.hours.split("-")[1].split(" ")[0]), 0);

  return (
    <section className="container space-y-6 py-8">
      <div className="flex flex-col gap-2">
        <Badge variant="secondary" className="w-fit gap-2">
          <CalendarDays className="h-3.5 w-3.5" />
          30-day plan
        </Badge>
        <h1 className="text-3xl font-semibold tracking-normal">Learning Roadmap</h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Focused on {focusSkills.length ? focusSkills.join(", ") : "role-specific practice"} with weekly proof points, adjacent skills, and assessment-ready deliverables.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Plan length" value="30 days" icon={CalendarDays} tone="blue" />
        <MetricCard label="Estimated time" value={`${estimatedHours}h`} icon={Clock} tone="cyan" helper="Flexible schedule" />
        <MetricCard label="Focus skills" value={focusSkills.length || 3} icon={GraduationCap} tone="emerald" helper="From gap analysis" />
      </div>

      <div className="grid gap-5 lg:grid-cols-4">
        {(hasAIPlan ? aiWeeks : weekTemplates).map((week, index) => {
          const skill = focusSkills[index % Math.max(1, focusSkills.length)] ?? "core role skills";
          const hours = typeof week.hours === "number" ? `${week.hours} hours` : week.hours;
          return (
            <Card key={`${week.week}-${week.title}`}>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="outline">{week.week}</Badge>
                  <span className="text-xs text-muted-foreground">{week.days}</span>
                </div>
                <CardTitle className="text-base leading-6">{week.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border bg-muted/35 p-3 text-sm">
                  <span className="text-muted-foreground">Focus: </span>
                  <span className="font-medium">{"focus" in week ? week.focus : skill}</span>
                </div>
                <ul className="space-y-3">
                  {week.tasks.map((task) => (
                    <li key={task} className="flex gap-2 text-sm leading-5">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      <span>{task}</span>
                    </li>
                  ))}
                </ul>
                {"resources" in week && week.resources.length ? (
                  <div className="space-y-2">
                    {week.resources.slice(0, 2).map((resource) => (
                      <a
                        key={`${week.week}-${resource.title}`}
                        href={resource.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs transition-colors hover:bg-accent"
                      >
                        <span className="truncate">{resource.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      </a>
                    ))}
                  </div>
                ) : null}
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  {hours}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recommended resources</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {hasAIPlan ? (
            aiWeeks.flatMap((week) => week.resources).map((resource, index) => (
              <a
                key={`${resource.title}-${index}`}
                href={resource.url}
                target="_blank"
                rel="noreferrer"
                className="group rounded-lg border bg-background p-4 shadow-sm transition-colors hover:bg-accent"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {resource.type === "YouTube" ? <Youtube className="h-4 w-4 text-red-500" /> : <GraduationCap className="h-4 w-4 text-primary" />}
                    <span className="text-sm font-medium">{resource.type}</span>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{resource.free ? "Free resource" : "Paid or trial resource"}</p>
                <p className="mt-1 text-sm font-medium">{resource.title}</p>
              </a>
            ))
          ) : (focusSkills.length ? focusSkills : report.skill_scores.slice(-3).map((item) => item.skill)).flatMap((skill) =>
            resourceTemplates.map((resource) => (
              <a
                key={`${skill}-${resource.type}`}
                href={resource.href(skill)}
                target="_blank"
                rel="noreferrer"
                className="group rounded-lg border bg-background p-4 shadow-sm transition-colors hover:bg-accent"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {resource.type === "YouTube" ? <Youtube className="h-4 w-4 text-red-500" /> : <GraduationCap className="h-4 w-4 text-primary" />}
                    <span className="text-sm font-medium">{resource.type}</span>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{resource.label}</p>
                <p className="mt-1 text-sm font-medium">{skill}</p>
              </a>
            ))
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button asChild variant="outline">
          <a href="/dashboard">Back to results</a>
        </Button>
      </div>
    </section>
  );
}
