"use client";

import { motion } from "framer-motion";
import { ArrowRight, BrainCircuit, ClipboardList, FileText, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

import { RoleToggle } from "@/components/role-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { extractJobDescription, generateQuestions, parseResume, startAIAssessment } from "@/lib/api";
import { setAssessmentSession } from "@/lib/assessment-store";
import { useRoleMode } from "@/lib/use-role-mode";

export default function LandingPage() {
  const router = useRouter();
  const { mode } = useRoleMode();
  const [resume, setResume] = useState<File | null>(null);
  const [jobDescription, setJobDescription] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const startAssessment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!resume) {
      setError("Upload a PDF resume to start.");
      return;
    }

    setLoading(true);
    try {
      const [resumeResult, jdResult] = await Promise.all([
        parseResume(resume),
        extractJobDescription(jobDescription)
      ]);

      const resumeSkills = resumeResult.skills.map((skill) => skill.name);
      const jobSkills = jdResult.skills.map((skill) => skill.name);
      const questionResult = await generateQuestions({
        resume_text: resumeResult.text,
        resume_skills: resumeSkills,
        job_skills: jobSkills,
        mode
      });

      const aiStart = await startAIAssessment({
        candidate_name: resumeResult.candidate_name,
        mode,
        resume_text: resumeResult.text,
        job_description: jobDescription,
        resume_skills: resumeSkills,
        job_skills: jobSkills,
        resume_evidence_score: resumeResult.resume_evidence_score,
        project_score: resumeResult.project_score
      }).catch((err) => ({
        ai_enabled: false,
        provider: "heuristic-fallback",
        system_prompt: "",
        messages: [],
        display_messages: [],
        question_count: 0,
        total_questions: questionResult.questions.length,
        fallback_reason: err instanceof Error ? err.message : "AI assessment unavailable."
      }));

      setAssessmentSession({
        id: makeId(),
        createdAt: new Date().toISOString(),
        mode,
        resumeFileName: resume.name,
        candidateName: resumeResult.candidate_name,
        resumeText: resumeResult.text,
        resumeSkills,
        resumeEvidenceScore: resumeResult.resume_evidence_score,
        projectScore: resumeResult.project_score,
        jdText: jobDescription,
        jobSkills,
        questions: questionResult.questions,
        answers: [],
        aiEnabled: aiStart.ai_enabled,
        aiProvider: aiStart.provider,
        aiSystemPrompt: aiStart.system_prompt,
        aiMessages: aiStart.messages,
        aiDisplayMessages: aiStart.display_messages,
        aiQuestionCount: aiStart.question_count,
        aiTotalQuestions: aiStart.total_questions,
        aiFallbackReason: aiStart.fallback_reason
      });

      router.push("/assessment");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start assessment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="hero-surface relative overflow-hidden">
      <div className="signal-grid absolute inset-0" />
      <section className="container relative grid min-h-[86vh] items-center gap-10 py-10 lg:grid-cols-[1fr_0.92fr]">
        <motion.div
          className="max-w-3xl"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Badge variant="secondary" className="mb-5 gap-2 border-blue-100 bg-white/70 dark:border-blue-900 dark:bg-blue-950/40">
            <Sparkles className="h-3.5 w-3.5" />
            AI-powered skill signal
          </Badge>
          <h1 className="max-w-2xl text-5xl font-semibold tracking-normal text-slate-950 dark:text-white sm:text-6xl">
            SkillForge AI
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600 dark:text-slate-300">
            Evaluate actual candidate skills from resume proof, job context, adaptive Q&A, and project evidence.
          </p>

          <div className="mt-8 grid max-w-xl grid-cols-3 gap-3">
            {[
              ["20%", "Resume"],
              ["60%", "Answers"],
              ["20%", "Projects"]
            ].map(([value, label]) => (
              <div key={label} className="rounded-lg border bg-white/70 p-4 shadow-sm backdrop-blur dark:bg-slate-950/50">
                <p className="text-2xl font-semibold">{value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08 }}
          className="space-y-4"
        >
          <div className="lg:hidden">
            <RoleToggle />
          </div>

          <Card className="glass-panel shadow-soft">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-primary" />
                Start assessment
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form className="space-y-5" onSubmit={startAssessment}>
                <label className="block">
                  <span className="mb-2 flex items-center gap-2 text-sm font-medium">
                    <FileText className="h-4 w-4 text-primary" />
                    Upload resume PDF
                  </span>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(event) => setResume(event.target.files?.[0] ?? null)}
                    className="block w-full cursor-pointer rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-sm file:mr-4 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-foreground"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 flex items-center gap-2 text-sm font-medium">
                    <ClipboardList className="h-4 w-4 text-primary" />
                    Paste job description
                  </span>
                  <Textarea
                    value={jobDescription}
                    onChange={(event) => setJobDescription(event.target.value)}
                    required
                    minLength={40}
                    placeholder="Senior full-stack engineer with React, FastAPI, SQL, cloud deployment, testing, and clear product communication..."
                    className="min-h-[190px]"
                  />
                </label>

                {error ? <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}

                <Button type="submit" size="lg" className="w-full" disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                  Start Assessment
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, label: "Evidence-aware" },
              { icon: BrainCircuit, label: "Adaptive questions" },
              { icon: ClipboardList, label: mode === "recruiter" ? "Recruiter lens" : "Candidate lens" }
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2 rounded-lg border bg-background/80 px-3 py-3 text-sm shadow-sm">
                <item.icon className="h-4 w-4 text-primary" />
                <span className="truncate">{item.label}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      <section className="relative border-t bg-background/80 py-8 backdrop-blur">
        <div className="container grid gap-4 md:grid-cols-4">
          {["Resume parser", "JD skill extraction", "AI question engine", "Final hiring report"].map((item) => (
            <div key={item} className="rounded-lg border bg-card p-4 text-sm font-medium shadow-sm">
              {item}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `session_${Date.now()}`;
}
