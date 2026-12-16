"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  RotateCcw,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { Badge, Button, Card, ContentOriginBadge, Spinner } from "@/components/ui/Primitives";
import { useApp } from "@/components/providers/Providers";

export default function MandatoryExamPage({ params }) {
  const { batchId } = use(params);
  const { showToast } = useApp();
  const [examData, setExamData] = useState(null);
  const [answers, setAnswers] = useState({});
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  async function loadFreshExam() {
    setLoading(true);
    setResult(null);
    setAnswers({});
    setSeconds(0);
    const res = await fetch("/api/exams/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId }),
    });
    const d = await res.json();
    setExamData(d);
    setLoading(false);
  }

  useEffect(() => {
    loadFreshExam();
  }, [batchId]);

  useEffect(() => {
    if (loading || result) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [loading, result]);

  async function handleSubmit() {
    if (!examData?.questions) return;
    setSubmitting(true);
    const res = await fetch("/api/exams/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        batchId,
        questionsSnapshot: examData.questions,
        answers,
        timeTakenSeconds: seconds,
      }),
    });
    const out = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      showToast(out.error || "Submission failed", "error");
      return;
    }
    setResult(out);
    showToast(
      out.attempt.passed
        ? `Passed! Scored ${out.attempt.obtainedMarks}/10`
        : `Scored ${out.attempt.obtainedMarks}/10 — review missed words & retake!`,
      out.attempt.passed ? "success" : "info"
    );
  }

  if (loading) return <Spinner label="Generating randomized 10-mark examination..." />;
  if (!examData?.questions) {
    return (
      <Card className="p-8 text-center">
        <p className="font-semibold">Batch examination could not be loaded.</p>
      </Card>
    );
  }

  const answeredCount = Object.keys(answers).length;
  const formattedTime = `${Math.floor(seconds / 60)}m ${seconds % 60}s`;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          href={`/learn/${batchId}`}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-emerald-600"
        >
          <ArrowLeft className="w-4 h-4" /> Back to 20-Word Session
        </Link>
        <div className="flex items-center gap-2">
          <Badge color="blue">
            <Clock className="w-3.5 h-3.5" /> {formattedTime}
          </Badge>
          <Badge color="slate">
            {answeredCount}/{examData.questions.length} Answered
          </Badge>
        </div>
      </div>

      <Card className="p-6 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <ContentOriginBadge kind="model_practice" />
          <Badge color="emerald">10 Questions • 10 Marks • Pass ≥ 6</Badge>
          <Badge color="slate">Mix: 30% Easy / 50% Medium / 20% Hard</Badge>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold">
          {examData.exam?.title || `Mandatory 10-Mark Exam (${batchId})`}
        </h1>
        <p className="text-xs text-slate-500">
          Every 20-word batch requires passing this randomized 10-mark examination. Wrong answers
          are automatically queued into your SM-2 Spaced Repetition deck.
        </p>
      </Card>

      {/* Instant Exam Results Summary */}
      {result && (
        <Card
          className={`p-6 border-2 space-y-4 ${
            result.attempt.passed
              ? "border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20"
              : "border-amber-400 bg-amber-50/40 dark:bg-amber-950/20"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Award
                  className={`w-6 h-6 ${
                    result.attempt.passed ? "text-emerald-600" : "text-amber-600"
                  }`}
                />
                <h2 className="text-xl font-bold">
                  {result.attempt.passed
                    ? "Congratulations! Batch Passed & Unlocked"
                    : "Revision Needed — Retake to Pass (≥ 6/10)"}
                </h2>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Obtained Marks: <strong>{result.attempt.obtainedMarks} / 10</strong> • Correct:{" "}
                <strong>{result.attempt.correctCount}</strong> • Incorrect:{" "}
                <strong>{result.attempt.incorrectCount}</strong> • Accuracy:{" "}
                <strong>{result.attempt.accuracyPercent}%</strong> • Time Taken:{" "}
                <strong>{result.attempt.timeTakenSeconds}s</strong>
              </p>
            </div>
            <Button onClick={loadFreshExam} variant="academic">
              <RotateCcw className="w-4 h-4" /> Retake New Randomized Exam
            </Button>
          </div>

          {result.missedWords?.length > 0 && (
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <p className="text-xs font-bold uppercase text-rose-600 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Words That Need Revision (Auto-added to SM-2
                Queue):
              </p>
              <div className="flex flex-wrap gap-2">
                {result.missedWords.map((mw) => (
                  <Link key={mw.contentId} href={`/vocab/${mw.contentId}`}>
                    <Badge color="rose">
                      {mw.headword} ({mw.originalContent?.bengaliMeaning})
                    </Badge>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Questions List */}
      <div className="space-y-4">
        {examData.questions.map((q, idx) => {
          const picked = answers[q.qid];
          const isEvaluated = Boolean(result);
          const isRight =
            isEvaluated && String(picked || "").toLowerCase() === q.correctAnswer.toLowerCase();

          return (
            <Card key={q.qid} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge color="blue">Q.{idx + 1} (1 Mark)</Badge>
                  <Badge color="slate">{q.questionType.replace(/_/g, " ")}</Badge>
                  <Badge
                    color={
                      q.difficulty === "hard"
                        ? "rose"
                        : q.difficulty === "easy"
                        ? "emerald"
                        : "amber"
                    }
                  >
                    {q.difficulty}
                  </Badge>
                </div>
                {isEvaluated && (
                  <Badge color={isRight ? "emerald" : "rose"}>
                    {isRight ? "Correct (+1)" : `Incorrect (Ans: ${q.correctAnswer.toUpperCase()})`}
                  </Badge>
                )}
              </div>

              <p className="text-base font-semibold font-bengali">{q.prompt}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt) => {
                  const selected = picked === opt.key;
                  const isCorrectOpt = opt.key === q.correctAnswer;
                  let cls =
                    "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70";
                  if (isEvaluated) {
                    if (isCorrectOpt) {
                      cls =
                        "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 font-semibold text-emerald-800 dark:text-emerald-200";
                    } else if (selected && !isCorrectOpt) {
                      cls =
                        "border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200";
                    }
                  } else if (selected) {
                    cls =
                      "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 font-semibold";
                  }

                  return (
                    <button
                      key={opt.key}
                      disabled={isEvaluated}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.qid]: opt.key }))}
                      className={`text-left px-3.5 py-2.5 rounded-xl border text-sm flex items-center justify-between transition font-bengali ${cls}`}
                    >
                      <span>
                        <span className="uppercase font-bold mr-2">{opt.key})</span>
                        {opt.text}
                      </span>
                      {isEvaluated && isCorrectOpt && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      {isEvaluated && selected && !isCorrectOpt && (
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isEvaluated && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1">
                  <p className="text-slate-700 dark:text-slate-200">{q.explanationEn}</p>
                  <p className="font-bengali text-slate-600 dark:text-slate-400">{q.explanationBn}</p>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {!result && (
        <div className="flex justify-end pb-4">
          <Button
            size="lg"
            variant="primary"
            disabled={submitting}
            onClick={handleSubmit}
          >
            <Award className="w-5 h-5" />
            {submitting
              ? "Evaluating..."
              : `Submit 10-Mark Exam (${answeredCount}/${examData.questions.length} answered)`}
          </Button>
        </div>
      )}
    </div>
  );
}
