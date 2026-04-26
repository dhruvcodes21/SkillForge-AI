from __future__ import annotations

import re
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from io import BytesIO

from .models import (
    AnswerScoringResponse,
    FinalReportRequest,
    FinalReportResponse,
    GapItem,
    JDExtractResponse,
    Question,
    SkillScore,
    SkillSignal,
    WeightedBreakdown,
)

try:
    from pypdf import PdfReader
except Exception:  # pragma: no cover - app can still boot without PDF parsing.
    PdfReader = None


SKILL_LIBRARY: dict[str, dict[str, list[str]]] = {
    "Frontend": {
        "React": ["react", "jsx", "tsx", "hooks", "redux", "next.js", "nextjs"],
        "Next.js": ["next.js", "nextjs", "app router", "server components", "vercel"],
        "TypeScript": ["typescript", "type-safe", "interfaces", "generics"],
        "Tailwind": ["tailwind", "shadcn", "radix", "design system"],
    },
    "Backend": {
        "Python": ["python", "pydantic", "pytest"],
        "FastAPI": ["fastapi", "uvicorn", "starlette"],
        "Node.js": ["node", "express", "nestjs", "npm"],
        "API Design": ["rest", "graphql", "openapi", "rate limit", "pagination"],
    },
    "Data": {
        "SQL": ["sql", "postgres", "mysql", "query optimization", "indexing"],
        "Supabase": ["supabase", "row level security", "rls", "realtime"],
        "Analytics": ["analytics", "dashboard", "metrics", "cohort", "funnel"],
        "Data Visualization": ["recharts", "d3", "chart", "visualization"],
    },
    "AI": {
        "Machine Learning": ["machine learning", "ml", "model", "classification", "regression"],
        "NLP": ["nlp", "language model", "embedding", "rag", "prompt"],
        "Evaluation": ["evaluation", "scoring", "rubric", "benchmark", "precision", "recall"],
    },
    "Platform": {
        "Cloud": ["aws", "gcp", "azure", "cloud", "serverless"],
        "DevOps": ["docker", "ci/cd", "github actions", "kubernetes", "terraform"],
        "Security": ["security", "auth", "oauth", "jwt", "encryption", "compliance"],
        "Testing": ["testing", "unit test", "integration test", "e2e", "playwright"],
    },
    "Product": {
        "System Design": ["system design", "architecture", "scalability", "distributed"],
        "Communication": ["stakeholder", "communication", "documentation", "mentoring"],
        "Product Thinking": ["product", "user research", "roadmap", "prioritization"],
    },
}

QUESTION_TEMPLATES = {
    "React": "Walk through how you would design a reusable React component for a complex hiring workflow, including state, validation, and error handling.",
    "Next.js": "Explain how you would structure a production Next.js app that needs authenticated dashboards, server data, and fast page loads.",
    "TypeScript": "Describe a time TypeScript prevented a production bug or how you would model a risky data contract with types.",
    "Tailwind": "How would you build a consistent UI system with Tailwind while keeping components reusable and accessible?",
    "Python": "Explain how you would design a Python service that processes untrusted resume uploads safely and reliably.",
    "FastAPI": "How would you build and validate a FastAPI endpoint for scoring assessment answers at scale?",
    "Node.js": "Describe how you would debug latency and memory issues in a Node.js API.",
    "API Design": "Design an API contract for saving and retrieving assessment history. Include validation, versioning, and failure modes.",
    "SQL": "Given a dashboard with assessment history, how would you design the SQL schema and indexes for fast recruiter queries?",
    "Supabase": "How would you use Supabase securely for report history, including server-side writes and access control?",
    "Analytics": "Which metrics would you track to know whether this assessment platform improves hiring signal quality?",
    "Data Visualization": "How would you choose and validate chart types for skill scores, gaps, and readiness trends?",
    "Machine Learning": "Explain how you would evaluate whether an AI scoring model is fair, reliable, and resistant to prompt gaming.",
    "NLP": "How would you extract skills from resumes and job descriptions while reducing false positives?",
    "Evaluation": "Design a scoring rubric for a candidate answer and explain how you would calibrate it across roles.",
    "Cloud": "Describe a deployment plan for this platform with reliability, observability, and rollback strategy.",
    "DevOps": "How would you set up CI/CD so frontend, backend, and assessment logic can ship safely?",
    "Security": "What are the main security risks in a resume assessment app and how would you mitigate them?",
    "Testing": "What tests would you write for the assessment flow, from resume upload to final report export?",
    "System Design": "Design the end-to-end architecture for adaptive hiring assessments with persistent reports and recruiter review.",
    "Communication": "How would you explain an assessment score to a hiring manager without overstating what it proves?",
    "Product Thinking": "What product trade-offs would you consider when balancing candidate experience and recruiter signal quality?",
}

DEFAULT_SKILLS = ["React", "Python", "SQL", "System Design", "Communication", "Testing"]


def extract_pdf_text(contents: bytes) -> str:
    if PdfReader is None:
        return ""
    try:
        reader = PdfReader(BytesIO(contents))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(page for page in pages if page.strip()).strip()
    except Exception:
        return ""


def infer_candidate_name(text: str) -> str | None:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    for line in lines[:8]:
        if 2 <= len(line.split()) <= 4 and not any(char.isdigit() for char in line):
            if not re.search(r"resume|curriculum|email|phone|linkedin", line, re.I):
                return line[:80]
    return None


def extract_skill_signals(text: str) -> list[SkillSignal]:
    normalized = text.lower()
    signals: list[SkillSignal] = []
    for category, skills in SKILL_LIBRARY.items():
        for skill, keywords in skills.items():
            count = 0
            for keyword in keywords:
                count += len(re.findall(rf"\b{re.escape(keyword.lower())}\b", normalized))
            if count:
                signals.append(SkillSignal(name=skill, category=category, evidence_count=count))
    signals.sort(key=lambda item: item.evidence_count, reverse=True)
    return signals


def project_signals(text: str) -> list[str]:
    signals: list[str] = []
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if re.search(r"\b(project|built|launched|deployed|github|portfolio|case study|capstone)\b", line, re.I):
            signals.append(line[:220])
        if len(signals) >= 6:
            break
    return signals


def score_resume_evidence(text: str, skills: list[SkillSignal]) -> int:
    length_score = min(25, len(text.split()) // 40)
    skill_score = min(45, sum(min(signal.evidence_count, 4) for signal in skills) * 3)
    impact_score = 0
    impact_score += 10 if re.search(r"\b\d+%|\b\d+x|\b\d+\s?(users|requests|revenue|latency|hours)\b", text, re.I) else 0
    impact_score += 10 if re.search(r"\b(led|owned|designed|architected|optimized|reduced|improved)\b", text, re.I) else 0
    return clamp(length_score + skill_score + impact_score, 0, 100)


def score_projects(text: str, signals: list[str]) -> int:
    base = min(55, len(signals) * 12)
    deployment = 15 if re.search(r"\b(deployed|production|launched|live|users)\b", text, re.I) else 0
    source = 15 if re.search(r"\b(github|repo|open source|portfolio)\b", text, re.I) else 0
    measurable = 15 if re.search(r"\b\d+%|\b\d+x|\b\d+\s?(users|requests|ms|seconds)\b", text, re.I) else 0
    return clamp(base + deployment + source + measurable, 0, 100)


def extract_jd(job_description: str) -> JDExtractResponse:
    skills = extract_skill_signals(job_description)
    if not skills:
        skills = [
            SkillSignal(name=skill, category=find_category(skill), evidence_count=1)
            for skill in DEFAULT_SKILLS
        ]

    seniority = "mid-level"
    if re.search(r"\b(senior|staff|principal|lead|architect)\b", job_description, re.I):
        seniority = "senior"
    elif re.search(r"\b(intern|junior|entry|graduate)\b", job_description, re.I):
        seniority = "junior"

    focus_areas = [skill.name for skill in skills[:5]]
    return JDExtractResponse(skills=skills[:12], seniority=seniority, focus_areas=focus_areas)


def generate_questions(resume_skills: list[str], job_skills: list[str], mode: str) -> list[Question]:
    ordered: list[str] = []
    for skill in [*job_skills, *resume_skills, *DEFAULT_SKILLS]:
        if skill not in ordered:
            ordered.append(skill)
    limit = 8 if mode == "recruiter" else 6
    questions: list[Question] = []
    for skill in ordered[:limit]:
        prompt = QUESTION_TEMPLATES.get(
            skill,
            f"Describe a real project or work sample where you used {skill}. What decisions did you make and how did you validate the outcome?",
        )
        questions.append(
            Question(
                id=f"q_{uuid.uuid4().hex[:10]}",
                skill=skill,
                prompt=prompt,
                expected_signals=expected_signals_for(skill),
            )
        )
    return questions


def score_answer(question_id: str, skill: str, answer: str, expected_signals: list[str]) -> AnswerScoringResponse:
    normalized = answer.lower()
    word_count = len(re.findall(r"\w+", answer))
    evidence: list[str] = []

    depth = min(30, word_count // 4)
    if word_count >= 80:
        evidence.append("Gives a detailed, multi-step answer")
    elif word_count >= 35:
        evidence.append("Gives a workable explanation")

    signal_hits = [signal for signal in expected_signals if signal.lower() in normalized]
    signal_score = min(30, len(signal_hits) * 8)
    evidence.extend([f"Mentions {signal}" for signal in signal_hits[:3]])

    applied_terms = [
        "trade-off",
        "validated",
        "tested",
        "measured",
        "users",
        "latency",
        "security",
        "failure",
        "rollback",
        "metric",
        "edge case",
        "monitoring",
    ]
    applied_hits = [term for term in applied_terms if term in normalized]
    applied_score = min(25, len(applied_hits) * 5)
    if applied_hits:
        evidence.append("Connects the answer to real-world delivery concerns")

    specificity = 15 if re.search(r"\b\d+%|\b\d+x|\b\d+\s?(users|requests|ms|days|weeks)\b", answer, re.I) else 0
    if specificity:
        evidence.append("Uses measurable details")

    score = clamp(15 + depth + signal_score + applied_score + specificity, 0, 100)
    if score >= 82:
        feedback = "Strong answer with clear evidence, practical judgment, and enough specificity to support hiring signal."
    elif score >= 65:
        feedback = "Solid answer. Add more measurable outcomes and edge-case reasoning to make the signal stronger."
    else:
        feedback = "Thin answer. Include a concrete example, trade-offs, validation steps, and measurable impact."

    return AnswerScoringResponse(
        question_id=question_id,
        skill=skill,
        score=score,
        feedback=feedback,
        evidence=evidence or ["Answer captured for rubric scoring"],
    )


def build_final_report(request: FinalReportRequest) -> FinalReportResponse:
    assessment_score = average([record.score.score for record in request.answers])
    readiness = round(
        request.resume_evidence_score * 0.2
        + assessment_score * 0.6
        + request.project_score * 0.2
    )

    skill_scores = build_skill_scores(request)
    gaps = build_gaps(request.job_skills, skill_scores)
    strengths = [score.skill for score in skill_scores if score.score >= 80][:5]
    weaknesses = [score.skill for score in skill_scores if score.score < 65][:5]

    if not strengths and skill_scores:
        strengths = [skill_scores[0].skill]
    if not weaknesses and gaps:
        weaknesses = [gap.skill for gap in gaps[:3]]

    summary = summarize(readiness, strengths, weaknesses)
    now = datetime.now(timezone.utc).isoformat()

    return FinalReportResponse(
        id=f"report_{uuid.uuid4().hex[:12]}",
        created_at=now,
        candidate_name=request.candidate_name,
        mode=request.mode,
        readiness_score=clamp(readiness, 0, 100),
        assessment_score=assessment_score,
        resume_evidence_score=request.resume_evidence_score,
        project_score=request.project_score,
        weighted_breakdown=WeightedBreakdown(
            resume_evidence=round(request.resume_evidence_score * 0.2),
            assessment_answers=round(assessment_score * 0.6),
            projects=round(request.project_score * 0.2),
        ),
        skill_scores=skill_scores,
        gap_analysis=gaps,
        strengths=strengths,
        weaknesses=weaknesses,
        summary=summary,
    )


def build_skill_scores(request: FinalReportRequest) -> list[SkillScore]:
    by_skill: dict[str, list[int]] = defaultdict(list)
    for record in request.answers:
        by_skill[record.question.skill].append(record.score.score)

    resume_set = set(request.resume_skills)
    all_skills = list(dict.fromkeys([*request.job_skills, *request.resume_skills, *by_skill.keys()]))
    if not all_skills:
        all_skills = DEFAULT_SKILLS

    scores: list[SkillScore] = []
    for skill in all_skills[:10]:
        answer_score = average(by_skill.get(skill, []))
        if answer_score == 0:
            answer_score = 52 if skill in resume_set else 38
        evidence_bonus = 8 if skill in resume_set else 0
        scores.append(SkillScore(skill=skill, score=clamp(answer_score + evidence_bonus, 0, 100)))
    scores.sort(key=lambda item: item.score, reverse=True)
    return scores


def build_gaps(job_skills: list[str], skill_scores: list[SkillScore]) -> list[GapItem]:
    score_map = {item.skill: item.score for item in skill_scores}
    focus = job_skills or [item.skill for item in skill_scores[:6]]
    gaps: list[GapItem] = []
    for skill in focus:
        score = score_map.get(skill, 35)
        if score < 75:
            gaps.append(
                GapItem(
                    skill=skill,
                    current_score=score,
                    target_score=75,
                    recommendation=f"Build one applied {skill} project, document trade-offs, and practice explaining validation metrics.",
                )
            )
    gaps.sort(key=lambda item: item.current_score)
    return gaps[:6]


def expected_signals_for(skill: str) -> list[str]:
    category = find_category(skill)
    base = ["trade-off", "validated", "tested", "metric"]
    if category == "Frontend":
        return [*base, "accessibility", "state", "component", "performance"]
    if category == "Backend":
        return [*base, "schema", "endpoint", "latency", "failure"]
    if category == "Data":
        return [*base, "query", "model", "dashboard", "index"]
    if category == "AI":
        return [*base, "evaluation", "dataset", "bias", "precision"]
    if category == "Platform":
        return [*base, "monitoring", "rollback", "security", "deployment"]
    return [*base, "stakeholder", "scope", "decision", "impact"]


def find_category(skill_name: str) -> str:
    for category, skills in SKILL_LIBRARY.items():
        if skill_name in skills:
            return category
    return "General"


def average(values: list[int]) -> int:
    if not values:
        return 0
    return round(sum(values) / len(values))


def clamp(value: int | float, lower: int, upper: int) -> int:
    return int(max(lower, min(upper, round(value))))


def summarize(readiness: int, strengths: list[str], weaknesses: list[str]) -> str:
    if readiness >= 82:
        posture = "High hiring readiness with strong applied evidence."
    elif readiness >= 68:
        posture = "Promising readiness with a few skill gaps to validate."
    else:
        posture = "Needs more proof before moving to a high-stakes hiring decision."

    strength_text = ", ".join(strengths[:3]) if strengths else "core fundamentals"
    weakness_text = ", ".join(weaknesses[:3]) if weaknesses else "role-specific depth"
    return f"{posture} Strongest signals: {strength_text}. Validate next: {weakness_text}."
