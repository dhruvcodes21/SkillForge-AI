"use client";

import { Clock3, Database, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getReportHistory } from "@/lib/api";
import { listLocalReports, setCurrentReport } from "@/lib/assessment-store";
import type { HistoryItem } from "@/lib/types";

export default function HistoryPage() {
  const router = useRouter();
  const [remote, setRemote] = useState<HistoryItem[]>([]);
  const [local, setLocal] = useState<HistoryItem[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    setLocal(listLocalReports());
    getReportHistory()
      .then((response) => setRemote(response.items))
      .catch(() => setError("Supabase history is unavailable in this environment."));
  }, []);

  const items = useMemo(() => {
    const map = new Map<string, HistoryItem>();
    [...remote, ...local].forEach((item) => map.set(item.id, item));
    return Array.from(map.values()).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [local, remote]);

  const restore = (item: HistoryItem) => {
    setCurrentReport(item.report);
    router.push("/dashboard");
  };

  return (
    <section className="container space-y-6 py-8">
      <div className="flex flex-col gap-2">
        <Badge variant="secondary" className="w-fit gap-2">
          <Database className="h-3.5 w-3.5" />
          Saved history
        </Badge>
        <h1 className="text-3xl font-semibold tracking-normal">Assessment History</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">Saved reports from Supabase and the browser session.</p>
      </div>

      {error ? <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">{error}</p> : null}

      {items.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="truncate text-base">{item.candidate_name || "Assessment report"}</CardTitle>
                  <Badge variant={item.mode === "recruiter" ? "secondary" : "outline"}>{item.mode}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border bg-muted/35 p-3">
                  <span className="text-sm text-muted-foreground">Readiness</span>
                  <span className="text-2xl font-semibold">{item.readiness_score ?? item.report.readiness_score}%</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock3 className="h-4 w-4" />
                  {new Intl.DateTimeFormat(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit"
                  }).format(new Date(item.created_at))}
                </div>
                <Button type="button" variant="outline" className="w-full" onClick={() => restore(item)}>
                  <RotateCcw className="h-4 w-4" />
                  Restore report
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>No saved reports yet</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">Complete an assessment to save the first report.</p>
            <Button asChild>
              <Link href="/">Start Assessment</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
