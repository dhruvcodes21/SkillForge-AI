import type {
  AnswerRecord,
  AnswerScoringResponse,
  AssessmentReplyResponse,
  AssessmentStartResponse,
  AppMode,
  FinalReport,
  HistoryItem,
  JDExtractResponse,
  Question,
  ResumeParseResponse
} from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...init?.headers
    }
  });

  if (!response.ok) {
    let message = "Request failed.";
    try {
      const body = await response.json();
      message = body.detail || body.message || message;
    } catch {
      message = response.statusText || message;
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export async function parseResume(file: File) {
  const form = new FormData();
  form.append("file", file);
  return request<ResumeParseResponse>("/api/resume/parse", {
    method: "POST",
    body: form
  });
}

export async function extractJobDescription(job_description: string) {
  return request<JDExtractResponse>("/api/jd/extract", {
    method: "POST",
    body: JSON.stringify({ job_description })
  });
}

export async function generateQuestions(input: {
  resume_text: string;
  resume_skills: string[];
  job_skills: string[];
  mode: AppMode;
}) {
  return request<{ questions: Question[] }>("/api/questions/generate", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function startAIAssessment(input: {
  candidate_name?: string | null;
  mode: AppMode;
  resume_text: string;
  job_description: string;
  resume_skills: string[];
  job_skills: string[];
  resume_evidence_score: number;
  project_score: number;
}) {
  return request<AssessmentStartResponse>("/api/assessment/start", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function replyAIAssessment(input: {
  candidate_name?: string | null;
  mode: AppMode;
  system_prompt: string;
  messages: { role: string; content: string }[];
  question_count: number;
  resume_evidence_score: number;
  project_score: number;
  job_skills: string[];
  resume_skills: string[];
  job_description: string;
}) {
  return request<AssessmentReplyResponse>("/api/assessment/reply", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function scoreAnswer(input: {
  question_id: string;
  skill: string;
  prompt: string;
  answer: string;
  expected_signals: string[];
}) {
  return request<AnswerScoringResponse>("/api/answers/score", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function createFinalReport(input: {
  candidate_name?: string | null;
  mode: AppMode;
  resume_evidence_score: number;
  project_score: number;
  job_skills: string[];
  resume_skills: string[];
  answers: AnswerRecord[];
}) {
  return request<FinalReport>("/api/report/final", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function saveReportHistory(report: FinalReport) {
  return request<HistoryItem>("/api/history", {
    method: "POST",
    body: JSON.stringify({
      report,
      mode: report.mode,
      candidate_name: report.candidate_name ?? null
    })
  });
}

export async function getReportHistory() {
  return request<{ items: HistoryItem[] }>("/api/history", {
    method: "GET"
  });
}
