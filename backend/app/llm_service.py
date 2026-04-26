from __future__ import annotations

import json
import os
import re
import uuid
from datetime import datetime, timezone
from typing import Any

import httpx

from .models import (
    AppMode,
    AssessmentReplyRequest,
    AssessmentReplyResponse,
    AssessmentStartRequest,
    AssessmentStartResponse,
    ChatMessage,
    FinalReportResponse,
    GapItem,
    RoadmapResource,
    RoadmapWeek,
    SkillScore,
    WeightedBreakdown,
)
from .services import average, clamp

TOTAL_QUESTIONS = 7


def anthropic_ready() -> bool:
    return bool(os.getenv("ANTHROPIC_API_KEY"))


def build_system_prompt(request: AssessmentStartRequest) -> str:
    role_view = (
        "Use recruiter-grade evidence language and include hiring risk reasoning."
        if request.mode == AppMode.recruiter
        else "Use candidate-friendly language while preserving honest evaluation."
    )
    return f"""You are SkillForge AI, an expert technical interviewer conducting a structured skills assessment.

RESUME:
{request.resume_text}

JOB DESCRIPTION:
{request.job_description}

MODE:
{request.mode.value}. {role_view}

INSTRUCTIONS:
1. Ask exactly {TOTAL_QUESTIONS} questions, no more and no less.
2. Cover every important required skill in the JD. If there are more required skills than questions, combine related skills in multi-skill scenario questions.
3. Mix difficulty: 2 Easy, 3 Medium, 2 Hard/Behavioral.
4. After each candidate answer: acknowledge briefly in 1-2 sentences, then ask the next question immediately.
5. Format EVERY question exactly like this:
   [Q N/{TOTAL_QUESTIONS} · Skill: <ExactSkillName> · Difficulty: Easy|Medium|Hard|Behavioral]
   <your question here>
6. If an answer is vague or too brief, ask ONE clarifying follow-up. It does not count toward the {TOTAL_QUESTIONS}.
7. After the {TOTAL_QUESTIONS}th counted answer is received, output ONLY JSON wrapped in triple backticks and nothing else:

```json
{{
  "complete": true,
  "verdict": "Strong Yes",
  "skillScores": [
    {{"skill":"React","category":"Frontend","score":72,"benchmark":85,"evidence":"Demonstrated solid hooks usage; missed render optimisation patterns"}}
  ],
  "resumeScore": 65,
  "assessmentScore": 60,
  "projectScore": 68,
  "strengths": ["Specific demonstrated strength with concrete evidence"],
  "weaknesses": ["Specific gap with interview evidence"],
  "adjacentSkills": ["Skill close to their background they can realistically learn in 30 days"],
  "summary": "One honest paragraph assessing overall performance and role fit from the candidate's perspective.",
  "recruiterSummary": "Hiring manager view: one paragraph on hire/pass reasoning, team-readiness, and risk factors."
}}
```

RULES:
- verdict must be exactly one of: "Strong Yes", "Yes", "Consider", "No"
- skillScores must use real skills from the JD and include benchmark values
- Adjacent skills must be close to the candidate's existing knowledge and realistically learnable in 30 days
- assessmentScore is interview performance only, 0-100
- resumeScore reflects resume strength vs. JD requirements, 0-100
- projectScore is based on project mentions in the resume, 0-100
- Never reveal scores mid-assessment
- Adapt difficulty up or down based on answer quality
- Start by confirming you reviewed both the resume and JD, then immediately ask Q1"""


async def start_assessment(request: AssessmentStartRequest) -> AssessmentStartResponse:
    system_prompt = build_system_prompt(request)
    initial = [ChatMessage(role="user", content="Begin the assessment now.")]

    if not anthropic_ready():
        return AssessmentStartResponse(
            ai_enabled=False,
            provider="heuristic-fallback",
            system_prompt=system_prompt,
            messages=initial,
            display_messages=[],
            question_count=0,
            fallback_reason="ANTHROPIC_API_KEY is not set, so SkillForge is using the deterministic fallback flow.",
        )

    reply = await call_anthropic(initial, system_prompt)
    messages = [*initial, ChatMessage(role="assistant", content=reply)]
    return AssessmentStartResponse(
        ai_enabled=True,
        provider="anthropic",
        system_prompt=system_prompt,
        messages=messages,
        display_messages=[ChatMessage(role="assistant", content=reply)],
        question_count=count_questions(reply) or 1,
    )


async def continue_assessment(request: AssessmentReplyRequest) -> AssessmentReplyResponse:
    if not anthropic_ready():
        return AssessmentReplyResponse(
            ai_enabled=False,
            provider="heuristic-fallback",
            reply="ANTHROPIC_API_KEY is not set. Continue with the built-in deterministic assessment.",
            messages=request.messages,
            display_messages=[],
            question_count=request.question_count,
            fallback_reason="ANTHROPIC_API_KEY is not set.",
        )

    reply = await call_anthropic(request.messages, request.system_prompt)
    messages = [*request.messages, ChatMessage(role="assistant", content=reply)]
    parsed = extract_json(reply)

    if parsed and parsed.get("complete"):
        report = await report_from_ai_payload(parsed, request)
        display = strip_json_block(reply) or "Assessment complete. Your report is ready."
        return AssessmentReplyResponse(
            ai_enabled=True,
            provider="anthropic",
            reply=display,
            messages=messages,
            display_messages=[ChatMessage(role="assistant", content=display)],
            question_count=TOTAL_QUESTIONS,
            complete=True,
            report=report,
        )

    question_count = max(request.question_count, count_questions(reply) or request.question_count + 1)
    return AssessmentReplyResponse(
        ai_enabled=True,
        provider="anthropic",
        reply=reply,
        messages=messages,
        display_messages=[ChatMessage(role="assistant", content=reply)],
        question_count=clamp(question_count, 0, TOTAL_QUESTIONS),
    )


async def call_anthropic(messages: list[ChatMessage], system: str, max_tokens: int = 2200) -> str:
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise RuntimeError("ANTHROPIC_API_KEY is not set")

    payload = {
        "model": os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-20250514"),
        "max_tokens": max_tokens,
        "system": system,
        "messages": [message.model_dump() for message in messages],
    }
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(
            "https://api.anthropic.com/v1/messages",
            headers={
                "Content-Type": "application/json",
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
            },
            json=payload,
        )
        data = response.json()
        if response.status_code >= 400:
            detail = data.get("error", {}).get("message") or f"Anthropic API error {response.status_code}"
            raise RuntimeError(detail)
        return "".join(block.get("text", "") for block in data.get("content", []))


async def report_from_ai_payload(payload: dict[str, Any], request: AssessmentReplyRequest) -> FinalReportResponse:
    skill_scores = [
        SkillScore(
            skill=str(item.get("skill", "Skill")),
            score=clamp(int(item.get("score", 0)), 0, 100),
            source="ai-assessment",
        )
        for item in payload.get("skillScores", [])
        if isinstance(item, dict)
    ]
    if not skill_scores:
        skill_scores = [
            SkillScore(skill=skill, score=50 if skill in request.resume_skills else 35, source="ai-assessment")
            for skill in request.job_skills[:8]
        ]

    resume_score = clamp(int(payload.get("resumeScore", request.resume_evidence_score)), 0, 100)
    assessment_score = clamp(int(payload.get("assessmentScore", average([score.score for score in skill_scores]))), 0, 100)
    project_score = clamp(int(payload.get("projectScore", request.project_score)), 0, 100)
    readiness = clamp(resume_score * 0.2 + assessment_score * 0.6 + project_score * 0.2, 0, 100)

    gaps = []
    score_map = {score.skill: score.score for score in skill_scores}
    benchmarks = {
        str(item.get("skill")): clamp(int(item.get("benchmark", 80)), 0, 100)
        for item in payload.get("skillScores", [])
        if isinstance(item, dict) and item.get("skill")
    }
    for skill in request.job_skills or list(score_map):
        current = score_map.get(skill, 35)
        target = benchmarks.get(skill, 80)
        if current < target:
            gaps.append(
                GapItem(
                    skill=skill,
                    current_score=current,
                    target_score=target,
                    recommendation=f"Target {skill} with an adjacent, portfolio-sized project and rehearse evidence using metrics, trade-offs, and validation.",
                )
            )
    gaps.sort(key=lambda gap: gap.current_score)

    adjacent = [str(item) for item in payload.get("adjacentSkills", []) if str(item).strip()]
    report = FinalReportResponse(
        id=f"report_{uuid.uuid4().hex[:12]}",
        created_at=datetime.now(timezone.utc).isoformat(),
        candidate_name=request.candidate_name,
        mode=request.mode,
        readiness_score=readiness,
        assessment_score=assessment_score,
        resume_evidence_score=resume_score,
        project_score=project_score,
        weighted_breakdown=WeightedBreakdown(
            resume_evidence=round(resume_score * 0.2),
            assessment_answers=round(assessment_score * 0.6),
            projects=round(project_score * 0.2),
        ),
        skill_scores=skill_scores,
        gap_analysis=gaps[:8],
        strengths=[str(item) for item in payload.get("strengths", []) if str(item).strip()][:6],
        weaknesses=[str(item) for item in payload.get("weaknesses", []) if str(item).strip()][:6],
        summary=str(payload.get("summary", "AI assessment completed.")),
        verdict=str(payload.get("verdict", "Consider")),
        recruiter_summary=str(payload.get("recruiterSummary", "")) or None,
        adjacent_skills=adjacent,
        ai_generated=True,
    )
    report.roadmap_weeks = await generate_roadmap(report, request.job_description)
    return report


async def generate_roadmap(report: FinalReportResponse, job_description: str) -> list[RoadmapWeek]:
    if not anthropic_ready():
        return fallback_roadmap(report)

    gaps = [gap.skill for gap in report.gap_analysis]
    system = f"""You are SkillForge AI. Generate a highly personalised 4-week learning roadmap.

Candidate background and interview summary: {report.summary}
Critical skill gaps ordered by severity: {", ".join(gaps) or "general improvement"}
Adjacent skills they can realistically acquire: {", ".join(report.adjacent_skills) or "see gaps"}
Role context: {job_description[:900] or "Software Engineering"}

FOCUS ON ADJACENCY: Only include skills close enough to the candidate's current background that they can realistically acquire in 30 days. Avoid fantasy stretch goals.

Return ONLY raw JSON. No markdown. No backticks. Shape:
{{"weeks":[{{"week":1,"title":"Short title","focus":"One-line focus","days":"Days 1-7","hours":12,"tasks":["Concrete task 1","Task 2","Task 3","Task 4"],"resources":[{{"title":"Resource name","type":"YouTube|Course|Platform|Book|Docs","url":"https://real-url.com","free":true}}]}}]}}

Rules:
- Exactly 4 week objects
- Week 1 = biggest gap. Week 4 = portfolio project + mock interviews
- 4 specific, measurable tasks per week
- 3 resources per week with real URLs
- 8-15 hours per week
- Mix free and paid resources"""
    try:
        raw = await call_anthropic([ChatMessage(role="user", content="Generate the roadmap now.")], system, 2400)
        parsed = extract_json(raw) or json.loads(raw)
        weeks = parsed.get("weeks", [])
        if isinstance(weeks, list) and weeks:
            return [normalize_week(item, index + 1) for index, item in enumerate(weeks[:4])]
    except Exception:
        return fallback_roadmap(report)
    return fallback_roadmap(report)


def normalize_week(item: dict[str, Any], week_number: int) -> RoadmapWeek:
    resources = []
    for resource in item.get("resources", [])[:3]:
        if isinstance(resource, dict):
            resources.append(
                RoadmapResource(
                    title=str(resource.get("title", "Resource")),
                    type=str(resource.get("type", "Docs")),
                    url=str(resource.get("url", "https://www.freecodecamp.org/")),
                    free=bool(resource.get("free", True)),
                )
            )
    return RoadmapWeek(
        week=int(item.get("week", week_number)),
        title=str(item.get("title", f"Week {week_number}")),
        focus=str(item.get("focus", "Close the highest priority skill gap")),
        days=str(item.get("days", f"Days {(week_number - 1) * 7 + 1}-{min(30, week_number * 7)}")),
        hours=clamp(int(item.get("hours", 10)), 4, 20),
        tasks=[str(task) for task in item.get("tasks", [])[:4]] or ["Build a focused practice deliverable", "Document decisions", "Validate with tests", "Practice explaining trade-offs"],
        resources=resources or default_resources(item.get("focus", "software engineering")),
    )


def fallback_roadmap(report: FinalReportResponse) -> list[RoadmapWeek]:
    focus = [gap.skill for gap in report.gap_analysis] + report.adjacent_skills + report.weaknesses
    focus = [skill for index, skill in enumerate(focus) if skill and skill not in focus[:index]] or ["role fundamentals"]
    templates = [
        ("Foundations", "Days 1-7", 10, ["Review fundamentals", "Complete one guided lesson", "Write a gap notebook", "Answer 10 interview prompts"]),
        ("Applied Build", "Days 8-14", 12, ["Build a small project", "Add tests", "Measure one quality metric", "Document trade-offs"]),
        ("Production Polish", "Days 15-21", 10, ["Add error handling", "Review security", "Record a walkthrough", "Get peer feedback"]),
        ("Portfolio Proof", "Days 22-30", 9, ["Ship the project", "Run two mock interviews", "Update resume bullets", "Prepare a concise case study"]),
    ]
    weeks = []
    for index, (title, days, hours, tasks) in enumerate(templates, 1):
        skill = focus[(index - 1) % len(focus)]
        weeks.append(
            RoadmapWeek(
                week=index,
                title=title,
                focus=f"{skill}: {tasks[0].lower()}",
                days=days,
                hours=hours,
                tasks=[f"{task} for {skill}" for task in tasks],
                resources=default_resources(skill),
            )
        )
    return weeks


def default_resources(skill: Any) -> list[RoadmapResource]:
    query = re.sub(r"\s+", "+", str(skill).strip() or "software engineering")
    return [
        RoadmapResource(title=f"YouTube practice: {skill}", type="YouTube", url=f"https://www.youtube.com/results?search_query={query}+project+tutorial", free=True),
        RoadmapResource(title=f"Coursera: {skill}", type="Course", url=f"https://www.coursera.org/search?query={query}", free=False),
        RoadmapResource(title=f"freeCodeCamp: {skill}", type="Platform", url=f"https://www.freecodecamp.org/news/search/?query={query}", free=True),
    ]


def extract_json(text: str) -> dict[str, Any] | None:
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    candidates = [fenced.group(1)] if fenced else []
    bare = re.search(r"\{[\s\S]*\}", text)
    if bare:
        candidates.append(bare.group(0))
    for candidate in candidates:
        try:
            return json.loads(candidate.strip())
        except Exception:
            continue
    return None


def strip_json_block(text: str) -> str:
    return re.sub(r"```(?:json)?[\s\S]*?```", "", text).strip()


def count_questions(text: str) -> int:
    matches = re.findall(r"\[Q\s+(\d+)\s*/\s*\d+", text, re.I)
    if matches:
        return max(int(match) for match in matches)
    return 0
