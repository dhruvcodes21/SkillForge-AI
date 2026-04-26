from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class AppMode(str, Enum):
    candidate = "candidate"
    recruiter = "recruiter"


class SkillSignal(BaseModel):
    name: str
    category: str
    evidence_count: int = 0


class SkillScore(BaseModel):
    skill: str
    score: int = Field(ge=0, le=100)
    source: str = "assessment"


class GapItem(BaseModel):
    skill: str
    current_score: int = Field(ge=0, le=100)
    target_score: int = Field(default=75, ge=0, le=100)
    recommendation: str


class Question(BaseModel):
    id: str
    skill: str
    prompt: str
    expected_signals: list[str] = Field(default_factory=list)


class ResumeParseResponse(BaseModel):
    candidate_name: str | None = None
    text: str
    skills: list[SkillSignal]
    resume_evidence_score: int = Field(ge=0, le=100)
    project_score: int = Field(ge=0, le=100)
    project_signals: list[str] = Field(default_factory=list)


class JDExtractRequest(BaseModel):
    job_description: str


class JDExtractResponse(BaseModel):
    skills: list[SkillSignal]
    seniority: str
    focus_areas: list[str]


class QuestionGenerationRequest(BaseModel):
    resume_text: str = ""
    resume_skills: list[str] = Field(default_factory=list)
    job_skills: list[str] = Field(default_factory=list)
    mode: AppMode = AppMode.candidate


class QuestionGenerationResponse(BaseModel):
    questions: list[Question]


class AnswerScoringRequest(BaseModel):
    question_id: str
    skill: str
    prompt: str
    answer: str
    expected_signals: list[str] = Field(default_factory=list)


class AnswerScoringResponse(BaseModel):
    question_id: str
    skill: str
    score: int = Field(ge=0, le=100)
    feedback: str
    evidence: list[str] = Field(default_factory=list)


class AnswerRecord(BaseModel):
    question: Question
    answer: str
    score: AnswerScoringResponse


class FinalReportRequest(BaseModel):
    candidate_name: str | None = None
    mode: AppMode = AppMode.candidate
    resume_evidence_score: int = Field(default=0, ge=0, le=100)
    project_score: int = Field(default=0, ge=0, le=100)
    job_skills: list[str] = Field(default_factory=list)
    resume_skills: list[str] = Field(default_factory=list)
    answers: list[AnswerRecord] = Field(default_factory=list)


class WeightedBreakdown(BaseModel):
    resume_evidence: int
    assessment_answers: int
    projects: int


class RoadmapResource(BaseModel):
    title: str
    type: str
    url: str
    free: bool = True


class RoadmapWeek(BaseModel):
    week: int
    title: str
    focus: str
    days: str
    hours: int
    tasks: list[str] = Field(default_factory=list)
    resources: list[RoadmapResource] = Field(default_factory=list)


class FinalReportResponse(BaseModel):
    id: str
    created_at: str
    candidate_name: str | None = None
    mode: AppMode
    readiness_score: int = Field(ge=0, le=100)
    assessment_score: int = Field(ge=0, le=100)
    resume_evidence_score: int = Field(ge=0, le=100)
    project_score: int = Field(ge=0, le=100)
    weighted_breakdown: WeightedBreakdown
    skill_scores: list[SkillScore]
    gap_analysis: list[GapItem]
    strengths: list[str]
    weaknesses: list[str]
    summary: str
    verdict: str | None = None
    recruiter_summary: str | None = None
    adjacent_skills: list[str] = Field(default_factory=list)
    roadmap_weeks: list[RoadmapWeek] = Field(default_factory=list)
    ai_generated: bool = False


class ChatMessage(BaseModel):
    role: str
    content: str


class AssessmentStartRequest(BaseModel):
    candidate_name: str | None = None
    mode: AppMode = AppMode.candidate
    resume_text: str
    job_description: str
    resume_skills: list[str] = Field(default_factory=list)
    job_skills: list[str] = Field(default_factory=list)
    resume_evidence_score: int = Field(default=0, ge=0, le=100)
    project_score: int = Field(default=0, ge=0, le=100)


class AssessmentStartResponse(BaseModel):
    ai_enabled: bool
    provider: str
    system_prompt: str
    messages: list[ChatMessage]
    display_messages: list[ChatMessage]
    question_count: int = 0
    total_questions: int = 7
    fallback_reason: str | None = None


class AssessmentReplyRequest(BaseModel):
    candidate_name: str | None = None
    mode: AppMode = AppMode.candidate
    system_prompt: str
    messages: list[ChatMessage]
    question_count: int = 0
    resume_evidence_score: int = Field(default=0, ge=0, le=100)
    project_score: int = Field(default=0, ge=0, le=100)
    job_skills: list[str] = Field(default_factory=list)
    resume_skills: list[str] = Field(default_factory=list)
    job_description: str = ""


class AssessmentReplyResponse(BaseModel):
    ai_enabled: bool
    provider: str
    reply: str
    messages: list[ChatMessage]
    display_messages: list[ChatMessage]
    question_count: int
    total_questions: int = 7
    complete: bool = False
    report: FinalReportResponse | None = None
    fallback_reason: str | None = None


class HistorySaveRequest(BaseModel):
    report: dict[str, Any]
    mode: AppMode = AppMode.candidate
    candidate_name: str | None = None


class HistoryItem(BaseModel):
    id: str
    created_at: str
    mode: AppMode | str
    candidate_name: str | None = None
    readiness_score: int | None = None
    report: dict[str, Any]


class HistoryResponse(BaseModel):
    items: list[HistoryItem]
