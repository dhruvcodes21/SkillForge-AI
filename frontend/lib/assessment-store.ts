"use client";

import type { AssessmentSession, FinalReport, HistoryItem } from "@/lib/types";

const SESSION_KEY = "skillforge:active-session";
const REPORT_KEY = "skillforge:current-report";
const HISTORY_KEY = "skillforge:local-history";

function hasWindow() {
  return typeof window !== "undefined";
}

export function setAssessmentSession(session: AssessmentSession) {
  if (!hasWindow()) return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function getAssessmentSession(): AssessmentSession | null {
  if (!hasWindow()) return null;
  return readJson<AssessmentSession>(SESSION_KEY);
}

export function clearAssessmentSession() {
  if (!hasWindow()) return;
  window.localStorage.removeItem(SESSION_KEY);
}

export function setCurrentReport(report: FinalReport) {
  if (!hasWindow()) return;
  window.localStorage.setItem(REPORT_KEY, JSON.stringify(report));
}

export function getCurrentReport(): FinalReport | null {
  if (!hasWindow()) return null;
  return readJson<FinalReport>(REPORT_KEY);
}

export function saveLocalReport(report: FinalReport) {
  if (!hasWindow()) return;
  const existing = listLocalReports().filter((item) => item.id !== report.id);
  const next: HistoryItem = {
    id: report.id,
    created_at: report.created_at,
    mode: report.mode,
    candidate_name: report.candidate_name,
    readiness_score: report.readiness_score,
    report
  };
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify([next, ...existing].slice(0, 20)));
}

export function listLocalReports(): HistoryItem[] {
  if (!hasWindow()) return [];
  return readJson<HistoryItem[]>(HISTORY_KEY) ?? [];
}

function readJson<T>(key: string): T | null {
  try {
    const value = window.localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}
