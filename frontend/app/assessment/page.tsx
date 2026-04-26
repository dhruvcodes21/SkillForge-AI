"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Bot, CheckCircle2, Loader2, MessageSquareText, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { createFinalReport, replyAIAssessment, saveReportHistory, scoreAnswer } from "@/lib/api";
import {
  clearAssessmentSession,
  getAssessmentSession,
  saveLocalReport,
  setAssessmentSession,
  setCurrentReport
} from "@/lib/assessment-store";
import type { AnswerRecord, AssessmentSession } from "@/lib/types";

export default function AssessmentPage() {
  const router = useRouter();
  const [session, setSession] = useState<AssessmentSession | null>(null);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSession(getAssessmentSession());
  }, []);

  const aiMode = Boolean(session?.aiEnabled);
  const currentIndex = aiMode ? session?.aiQuestionCount ?? 0 : session?.answers.length ?? 0;
  const total = aiMode ? session?.aiTotalQuestions ?? 7 : session?.questions.length ?? 0;
  const currentQuestion = aiMode ? undefined : session?.questions[currentIndex];
  const progress = total ? Math.round((currentIndex / total) * 100) : 0;

  const transcript = useMemo(() => {
    if (!session) return [];
    if (session.aiEnabled) {
      return (session.aiDisplayMessages ?? []).map((message) => ({
        role: message.role === "user" ? ("candidate" as const) : ("ai" as const),
        text: message.content,
        skill: message.role === "user" ? "Candidate" : "SkillForge AI"
      }));
    }
    return session.answers.flatMap((record) => [
      { role: "ai" as const, text: record.question.prompt, skill: record.question.skill },
      { role: "candidate" as const, text: record.answer, skill: record.question.skill, score: record.score.score }
    ]);
  }, [session]);

  const submitAnswer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session) return;
    setError("");
    setBusy(true);

    try {
      if (session.aiEnabled) {
        const userMessage = { role: "user", content: answer };
        const pendingSession: AssessmentSession = {
          ...session,
          aiMessages: [...(session.aiMessages ?? []), userMessage],
          aiDisplayMessages: [...(session.aiDisplayMessages ?? []), userMessage]
        };
        setSession(pendingSession);
        setAssessmentSession(pendingSession);
        setAnswer("");

        const response = await replyAIAssessment({
          candidate_name: pendingSession.candidateName,
          mode: pendingSession.mode,
          system_prompt: pendingSession.aiSystemPrompt ?? "",
          messages: pendingSession.aiMessages ?? [],
          question_count: pendingSession.aiQuestionCount ?? 0,
          resume_evidence_score: pendingSession.resumeEvidenceScore,
          project_score: pendingSession.projectScore,
          job_skills: pendingSession.jobSkills,
          resume_skills: pendingSession.resumeSkills,
          job_description: pendingSession.jdText
        });

        const nextSession: AssessmentSession = {
          ...pendingSession,
          aiProvider: response.provider,
          aiMessages: response.messages,
          aiDisplayMessages: [...(pendingSession.aiDisplayMessages ?? []), ...response.display_messages],
          aiQuestionCount: response.question_count,
          aiTotalQuestions: response.total_questions,
          aiFallbackReason: response.fallback_reason
        };

        if (response.complete && response.report) {
          setCurrentReport(response.report);
          saveLocalReport(response.report);
          clearAssessmentSession();
          saveReportHistory(response.report).catch(() => undefined);
          router.push("/dashboard");
          return;
        }

        setSession(nextSession);
        setAssessmentSession(nextSession);
        return;
      }

      if (!currentQuestion) return;
      const scored = await scoreAnswer({
        question_id: currentQuestion.id,
        skill: currentQuestion.skill,
        prompt: currentQuestion.prompt,
        answer,
        expected_signals: currentQuestion.expected_signals
      });

      const record: AnswerRecord = {
        question: currentQuestion,
        answer,
        score: scored
      };
      const nextSession = {
        ...session,
        answers: [...session.answers, record]
      };
      setSession(nextSession);
      setAssessmentSession(nextSession);
      setAnswer("");

      if (nextSession.answers.length === nextSession.questions.length) {
        const report = await createFinalReport({
          candidate_name: nextSession.candidateName,
          mode: nextSession.mode,
          resume_evidence_score: nextSession.resumeEvidenceScore,
          project_score: nextSession.projectScore,
          job_skills: nextSession.jobSkills,
          resume_skills: nextSession.resumeSkills,
          answers: nextSession.answers
        });
        setCurrentReport(report);
        saveLocalReport(report);
        clearAssessmentSession();
        saveReportHistory(report).catch(() => undefined);
        router.push("/dashboard");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to score answer.");
    } finally {
      setBusy(false);
    }
  };

  if (!session) {
    return (
      <section className="container flex min-h-[72vh] items-center justify-center py-12">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>No active assessment</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">Start from the landing page with a resume and job description.</p>
            <Button asChild>
              <Link href="/">Start Assessment</Link>
            </Button>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="container grid gap-6 py-8 lg:grid-cols-[280px_1fr]">
      <aside className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Assessment</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-medium">
                  {currentIndex}/{total}
                </span>
              </div>
              <Progress value={progress} />
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Mode</span>
                <Badge variant="secondary">{session.mode}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Engine</span>
                <Badge variant={session.aiEnabled ? "success" : "warning"}>
                  {session.aiEnabled ? "AI live" : "Fallback"}
                </Badge>
              </div>
              {session.aiFallbackReason ? (
                <p className="rounded-lg border bg-muted/35 p-3 text-xs leading-5 text-muted-foreground">
                  {session.aiFallbackReason}
                </p>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Resume</span>
                <span className="truncate font-medium">{session.resumeFileName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Resume evidence</span>
                <span className="font-medium">{session.resumeEvidenceScore}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Project signal</span>
                <span className="font-medium">{session.projectScore}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Role skills</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {session.jobSkills.slice(0, 10).map((skill) => (
              <Badge key={skill} variant="outline">
                {skill}
              </Badge>
            ))}
          </CardContent>
        </Card>
      </aside>

      <div className="min-w-0">
        <Card className="overflow-hidden">
          <CardHeader className="border-b bg-muted/35">
            <CardTitle className="flex items-center gap-2">
              <MessageSquareText className="h-5 w-5 text-primary" />
              Skill interview
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="h-[56vh] min-h-[440px] space-y-4 overflow-y-auto p-5">
              <AnimatePresence initial={false}>
                {transcript.map((message, index) => (
                  <motion.div
                    key={`${message.role}-${index}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={message.role === "candidate" ? "ml-auto max-w-[85%]" : "mr-auto max-w-[85%]"}
                  >
                    <div
                      className={
                        message.role === "candidate"
                          ? "rounded-lg bg-primary px-4 py-3 text-primary-foreground"
                          : "rounded-lg border bg-background px-4 py-3"
                      }
                    >
                      <div className="mb-2 flex items-center gap-2 text-xs opacity-80">
                        {message.role === "candidate" ? <UserRound className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
                        <span>{message.role === "candidate" ? "Candidate" : message.skill}</span>
                        {typeof (message as { score?: unknown }).score === "number" ? (
                          <span>{(message as unknown as { score: number }).score}/100</span>
                        ) : null}
                      </div>
                      <p className="whitespace-pre-wrap text-sm leading-6">{message.text}</p>
                    </div>
                  </motion.div>
                ))}

                {!aiMode && currentQuestion ? (
                  <motion.div
                    key={currentQuestion.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mr-auto max-w-[85%]"
                  >
                    <div className="rounded-lg border bg-background px-4 py-3 shadow-sm">
                      <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                        <Bot className="h-3.5 w-3.5" />
                        <span>{currentQuestion.skill}</span>
                      </div>
                      <p className="text-sm leading-6">{currentQuestion.prompt}</p>
                    </div>
                  </motion.div>
                ) : !aiMode ? (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Final report is being prepared.
                  </motion.div>
                ) : null}
                {aiMode && busy ? (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mr-auto max-w-[85%]">
                    <div className="rounded-lg border bg-background px-4 py-3 shadow-sm">
                      <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                        <Bot className="h-3.5 w-3.5" />
                        <span>SkillForge AI</span>
                      </div>
                      <p className="text-sm leading-6">Reviewing your answer and adapting the next question...</p>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            <form onSubmit={submitAnswer} className="border-t bg-background p-4">
              <Textarea
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder="Type your answer with a concrete example, trade-offs, validation, and measurable impact..."
                className="min-h-[120px]"
                disabled={busy || (!aiMode && !currentQuestion)}
              />
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {error ? <p className="text-sm text-destructive">{error}</p> : <p className="text-sm text-muted-foreground">Question {Math.min(currentIndex + 1, total)} of {total}</p>}
                <Button type="submit" disabled={busy || (!aiMode && !currentQuestion) || answer.trim().length < 8}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                  Submit answer
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
