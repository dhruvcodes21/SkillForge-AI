from __future__ import annotations

import os

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

try:
    from dotenv import load_dotenv
except Exception:  # pragma: no cover - local env files are optional.
    def load_dotenv() -> None:
        return None

from .models import (
    AnswerScoringRequest,
    AnswerScoringResponse,
    AssessmentReplyRequest,
    AssessmentReplyResponse,
    AssessmentStartRequest,
    AssessmentStartResponse,
    FinalReportRequest,
    FinalReportResponse,
    HistoryResponse,
    HistorySaveRequest,
    JDExtractRequest,
    JDExtractResponse,
    QuestionGenerationRequest,
    QuestionGenerationResponse,
    ResumeParseResponse,
)
from .llm_service import continue_assessment, start_assessment
from .services import (
    build_final_report,
    extract_jd,
    extract_pdf_text,
    extract_skill_signals,
    generate_questions,
    infer_candidate_name,
    project_signals,
    score_answer,
    score_projects,
    score_resume_evidence,
)
from .supabase_client import list_history, save_history

load_dotenv()

app = FastAPI(
    title="SkillForge AI API",
    version="1.0.0",
    description="AI-assisted hiring assessment APIs for resume parsing, JD extraction, adaptive questions, answer scoring, and final reports.",
)

origins = [
    origin.strip()
    for origin in os.getenv("FRONTEND_ORIGIN", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/resume/parse", response_model=ResumeParseResponse)
async def parse_resume(file: UploadFile = File(...)) -> ResumeParseResponse:
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a PDF resume.")

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="The uploaded PDF is empty.")

    text = extract_pdf_text(contents)
    if not text:
        text = f"Resume file: {file.filename}. No selectable PDF text was detected."

    skills = extract_skill_signals(text)
    projects = project_signals(text)
    return ResumeParseResponse(
        candidate_name=infer_candidate_name(text),
        text=text,
        skills=skills,
        resume_evidence_score=score_resume_evidence(text, skills),
        project_score=score_projects(text, projects),
        project_signals=projects,
    )


@app.post("/api/jd/extract", response_model=JDExtractResponse)
def extract_job_description(request: JDExtractRequest) -> JDExtractResponse:
    if len(request.job_description.strip()) < 40:
        raise HTTPException(status_code=400, detail="Paste a fuller job description for reliable skill extraction.")
    return extract_jd(request.job_description)


@app.post("/api/questions/generate", response_model=QuestionGenerationResponse)
def generate_assessment_questions(request: QuestionGenerationRequest) -> QuestionGenerationResponse:
    questions = generate_questions(request.resume_skills, request.job_skills, request.mode.value)
    return QuestionGenerationResponse(questions=questions)


@app.post("/api/assessment/start", response_model=AssessmentStartResponse)
async def start_ai_assessment(request: AssessmentStartRequest) -> AssessmentStartResponse:
    if len(request.resume_text.strip()) < 20:
        raise HTTPException(status_code=400, detail="Resume text is too short for an assessment.")
    if len(request.job_description.strip()) < 40:
        raise HTTPException(status_code=400, detail="Paste a fuller job description for reliable assessment.")
    try:
        return await start_assessment(request)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/assessment/reply", response_model=AssessmentReplyResponse)
async def reply_ai_assessment(request: AssessmentReplyRequest) -> AssessmentReplyResponse:
    if not request.messages:
        raise HTTPException(status_code=400, detail="Assessment message history is required.")
    try:
        return await continue_assessment(request)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/answers/score", response_model=AnswerScoringResponse)
def score_assessment_answer(request: AnswerScoringRequest) -> AnswerScoringResponse:
    if len(request.answer.strip()) < 8:
        raise HTTPException(status_code=400, detail="Answer needs a bit more detail to score.")
    return score_answer(
        question_id=request.question_id,
        skill=request.skill,
        answer=request.answer,
        expected_signals=request.expected_signals,
    )


@app.post("/api/report/final", response_model=FinalReportResponse)
def final_report(request: FinalReportRequest) -> FinalReportResponse:
    if not request.answers:
        raise HTTPException(status_code=400, detail="Complete at least one assessment answer before generating a report.")
    return build_final_report(request)


@app.post("/api/history", response_model=dict)
def save_report_history(request: HistorySaveRequest) -> dict:
    return save_history(request.report, request.mode.value, request.candidate_name)


@app.get("/api/history", response_model=HistoryResponse)
def get_report_history() -> HistoryResponse:
    return HistoryResponse(items=list_history())
