import type { FinalReport } from "@/lib/types";

export const sampleReport: FinalReport = {
  id: "sample_report",
  created_at: new Date().toISOString(),
  candidate_name: "Demo Candidate",
  mode: "candidate",
  readiness_score: 78,
  assessment_score: 80,
  resume_evidence_score: 72,
  project_score: 76,
  weighted_breakdown: {
    resume_evidence: 14,
    assessment_answers: 48,
    projects: 15
  },
  skill_scores: [
    { skill: "React", score: 86, source: "assessment" },
    { skill: "FastAPI", score: 78, source: "assessment" },
    { skill: "SQL", score: 72, source: "assessment" },
    { skill: "System Design", score: 69, source: "assessment" },
    { skill: "Testing", score: 82, source: "assessment" },
    { skill: "Security", score: 58, source: "assessment" }
  ],
  gap_analysis: [
    {
      skill: "Security",
      current_score: 58,
      target_score: 75,
      recommendation: "Build one applied Security project, document trade-offs, and practice explaining validation metrics."
    },
    {
      skill: "System Design",
      current_score: 69,
      target_score: 75,
      recommendation: "Build one applied System Design project, document trade-offs, and practice explaining validation metrics."
    }
  ],
  strengths: ["React", "Testing", "FastAPI"],
  weaknesses: ["Security", "System Design"],
  summary: "Promising readiness with a few skill gaps to validate. Strongest signals: React, Testing, FastAPI. Validate next: Security, System Design.",
  verdict: "Consider",
  recruiter_summary: "Promising candidate with credible frontend and API experience; validate security and architecture depth before offer.",
  adjacent_skills: ["Secure API design", "Cloud observability", "System design storytelling"],
  ai_generated: false,
  roadmap_weeks: []
};

export const resourceTemplates = [
  {
    type: "YouTube",
    label: "Targeted walkthroughs",
    href: (skill: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${skill} interview project tutorial`)}`
  },
  {
    type: "Coursera",
    label: "Structured practice",
    href: (skill: string) => `https://www.coursera.org/search?query=${encodeURIComponent(skill)}`
  },
  {
    type: "Free",
    label: "freeCodeCamp practice",
    href: (skill: string) => `https://www.freecodecamp.org/news/search/?query=${encodeURIComponent(skill)}`
  }
];
