export type AppMode = "candidate" | "recruiter";

export interface SkillSignal {
  name: string;
  category: string;
  evidence_count: number;
}

export interface Question {
  id: string;
  skill: string;
  prompt: string;
  expected_signals: string[];
}

export interface ResumeParseResponse {
  candidate_name?: string | null;
  text: string;
  skills: SkillSignal[];
  resume_evidence_score: number;
  project_score: number;
  project_signals: string[];
}

export interface JDExtractResponse {
  skills: SkillSignal[];
  seniority: string;
  focus_areas: string[];
}

export interface AnswerScoringResponse {
  question_id: string;
  skill: string;
  score: number;
  feedback: string;
  evidence: string[];
}

export interface AnswerRecord {
  question: Question;
  answer: string;
  score: AnswerScoringResponse;
}

export interface AssessmentSession {
  id: string;
  createdAt: string;
  mode: AppMode;
  resumeFileName: string;
  candidateName?: string | null;
  resumeText: string;
  resumeSkills: string[];
  resumeEvidenceScore: number;
  projectScore: number;
  jdText: string;
  jobSkills: string[];
  questions: Question[];
  answers: AnswerRecord[];
  aiEnabled?: boolean;
  aiProvider?: string;
  aiSystemPrompt?: string;
  aiMessages?: ChatMessage[];
  aiDisplayMessages?: ChatMessage[];
  aiQuestionCount?: number;
  aiTotalQuestions?: number;
  aiFallbackReason?: string | null;
}

export interface SkillScore {
  skill: string;
  score: number;
  source: string;
}

export interface ChatMessage {
  role: "user" | "assistant" | "ai" | "candidate" | string;
  content: string;
}

export interface GapItem {
  skill: string;
  current_score: number;
  target_score: number;
  recommendation: string;
}

export interface WeightedBreakdown {
  resume_evidence: number;
  assessment_answers: number;
  projects: number;
}

export interface RoadmapResource {
  title: string;
  type: string;
  url: string;
  free: boolean;
}

export interface RoadmapWeek {
  week: number;
  title: string;
  focus: string;
  days: string;
  hours: number;
  tasks: string[];
  resources: RoadmapResource[];
}

export interface FinalReport {
  id: string;
  created_at: string;
  candidate_name?: string | null;
  mode: AppMode;
  readiness_score: number;
  assessment_score: number;
  resume_evidence_score: number;
  project_score: number;
  weighted_breakdown: WeightedBreakdown;
  skill_scores: SkillScore[];
  gap_analysis: GapItem[];
  strengths: string[];
  weaknesses: string[];
  summary: string;
  verdict?: string | null;
  recruiter_summary?: string | null;
  adjacent_skills?: string[];
  roadmap_weeks?: RoadmapWeek[];
  ai_generated?: boolean;
}

export interface AssessmentStartResponse {
  ai_enabled: boolean;
  provider: string;
  system_prompt: string;
  messages: ChatMessage[];
  display_messages: ChatMessage[];
  question_count: number;
  total_questions: number;
  fallback_reason?: string | null;
}

export interface AssessmentReplyResponse {
  ai_enabled: boolean;
  provider: string;
  reply: string;
  messages: ChatMessage[];
  display_messages: ChatMessage[];
  question_count: number;
  total_questions: number;
  complete: boolean;
  report?: FinalReport | null;
  fallback_reason?: string | null;
}

export interface HistoryItem {
  id: string;
  created_at: string;
  mode: AppMode | string;
  candidate_name?: string | null;
  readiness_score?: number | null;
  report: FinalReport;
}
