"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Volume2,
  Eye,
  Play,
  Award,
  CheckCircle2,
  Layers,
  ShieldAlert,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ContentOriginBadge,
  EmptyState,
  ProgressBar,
  Spinner,
  speakEnglishWord,
} from "@/components/ui/Primitives";
import { VocabDetailModal } from "@/components/vocab/VocabDetailModal";

export default function AdditionalExamVocabPage() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [activeVocabId, setActiveVocabId] = useState(null);

  function loadData(targetPage = page) {
    setLoading(true);
    fetch(`/api/additional-vocab?page=${targetPage}&limit=40`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadData(page);
  }, [page]);

  if (loading && !data) {
    return <Spinner label="Loading Additional Exam Vocabulary..." />;
  }

  if (!data?.chapter) {
    return (
      <EmptyState
        icon={Sparkles}
        title="Additional Exam Vocabulary Not Initialized"
        description="Run the canonical database builder to initialize high-yield 2020–2026 exam words not present in Book 1."
      />
    );
  }

  const { chapter, words = [], pagination } = data;
  const batches = chapter.batches || [];

  return (
    <div className="space-y-6">
      {/* Strict Separation Header */}
      <Card className="p-6 border-l-4 border-l-violet-500 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <ContentOriginBadge kind="additional_learning" />
            <Badge color="violet">Strict Isolation from Original Book</Badge>
          </div>
          <Badge color="slate">
            {chapter.wordCount} Words • {batches.length} Batches (20 words/batch)
          </Badge>
        </div>

        <h1 className="text-2xl font-bold">
          Additional Exam Vocabulary – Not in Original Book
        </h1>
        <p className="font-bengali text-sm text-slate-600 dark:text-slate-300">
          {chapter.bengaliSubtitle ||
            "বিসিএস, সরকারি চাকরি এবং সরকারি ও বেসরকারি ব্যাংক নিয়োগ পরীক্ষায় আগত গুরুত্বপূর্ণ অতিরিক্ত শব্দভাণ্ডার (মূল বইয়ের বাইরে)।"}
        </p>

        <div className="rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800/70 p-3 text-xs text-violet-900 dark:text-violet-200 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            These vocabulary items appeared in recent Bangladesh Government, BCS, and Bank recruitment
            examinations (2020–2026) and were absent from Book 1. They are stored strictly in a dedicated
            section so the original book&apos;s exact order and word inventory remain 100% untouched.
          </span>
        </div>
      </Card>

      {/* 20-Word Batches with Mandatory 10-Mark Exam */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-violet-600" />
          <h2 className="text-lg font-bold">20-Word Learning Batches & Mandatory 10-Mark Exams</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {batches.map((b) => {
            const pct = b.totalWords > 0 ? Math.round(((b.learnedInBatch || 0) / b.totalWords) * 100) : 0;
            return (
              <Card key={b.batchId} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-base">{b.title}</span>
                    {b.passed ? (
                      <Badge color="emerald">
                        <CheckCircle2 className="w-3 h-3" /> Passed ({b.bestScore}/10)
                      </Badge>
                    ) : (
                      <Badge color="amber">Exam Required (≥ 6/10)</Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Words {b.startWordIndex}–{b.endWordIndex} ({b.totalWords} words) • Attempts:{" "}
                    {b.attemptsCount || 0} • Best Score: {b.bestScore ?? 0}/10
                  </p>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>Batch Mastery</span>
                      <span>
                        {b.learnedInBatch || 0}/{b.totalWords} ({pct}%)
                      </span>
                    </div>
                    <ProgressBar value={b.learnedInBatch || 0} max={b.totalWords || 20} color="violet" />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link href={`/learn/${b.batchId}`} className="flex-1 min-w-[140px]">
                    <Button variant="primary" size="sm" className="w-full">
                      <Play className="w-3.5 h-3.5" /> Study 20 Words
                    </Button>
                  </Link>
                  <Link href={`/exam/${b.batchId}`} className="flex-1 min-w-[140px]">
                    <Button variant={b.passed ? "outline" : "academic"} size="sm" className="w-full">
                      <Award className="w-3.5 h-3.5" /> {b.passed ? "Retake 10-Mark Exam" : "Take 10-Mark Exam"}
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Word Cards Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-bold">All Additional Exam Words ({pagination?.total || words.length})</h2>
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center gap-2 text-sm">
              <Button
                variant="outline"
                size="xs"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <span className="text-xs text-slate-500">
                Page {pagination.page} / {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="xs"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {words.map((w) => {
            const oc = w.originalContent || {};
            const en = w.enrichment || {};
            const syns = en.synonyms || [];
            const ants = en.antonyms || [];
            return (
              <Card key={w.contentId} className="p-5 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <Badge color="violet">Not in Original Book</Badge>
                        {oc.originalExamHeading && (
                          <Badge color="slate">{oc.originalExamHeading}</Badge>
                        )}
                        {en.partOfSpeech && <Badge color="slate">{en.partOfSpeech}</Badge>}
                      </div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                          {w.headword}
                        </h3>
                        <button
                          type="button"
                          onClick={() => speakEnglishWord(w.headword)}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-slate-600 dark:text-slate-300"
                          title="Pronounce word"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        {en.ipa && <span className="text-xs font-mono text-slate-500">{en.ipa}</span>}
                      </div>
                    </div>

                    {w.userStatus && w.userStatus !== "unseen" && (
                      <Badge
                        color={
                          w.userStatus === "learned"
                            ? "emerald"
                            : w.userStatus === "difficult"
                            ? "rose"
                            : "amber"
                        }
                      >
                        {w.userStatus.replace("_", " ")}
                      </Badge>
                    )}
                  </div>

                  <p className="font-bengali text-base font-medium text-emerald-700 dark:text-emerald-300">
                    {oc.bengaliMeaning || en.bengaliMeaningClean}
                  </p>
                  {en.englishDefinition && (
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {en.englishDefinition}
                    </p>
                  )}

                  {(syns.length > 0 || ants.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 pt-1 text-xs">
                      {syns.slice(0, 4).map((s) => (
                        <span
                          key={`s-${s}`}
                          className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50"
                        >
                          Syn: {s}
                        </span>
                      ))}
                      {ants.slice(0, 3).map((a) => (
                        <span
                          key={`a-${a}`}
                          className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/50"
                        >
                          Ant: {a}
                        </span>
                      ))}
                    </div>
                  )}

                  {en.exampleSentence && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs space-y-1">
                      <p className="text-slate-700 dark:text-slate-200 italic">
                        &ldquo;{en.exampleSentence}&rdquo;
                      </p>
                      {en.exampleBengaliTranslation && (
                        <p className="font-bengali text-slate-500 dark:text-slate-400">
                          {en.exampleBengaliTranslation}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-xs text-slate-500">
                    {w.linkedPyqIds?.length || 0} linked PYQ(s)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => setActiveVocabId(w.contentId)}
                    >
                      <Eye className="w-3.5 h-3.5" /> Quick Profile
                    </Button>
                    <Link href={`/vocab/${w.contentId}`}>
                      <Button variant="secondary" size="xs">
                        Full Page
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {activeVocabId && (
        <VocabDetailModal
          contentId={activeVocabId}
          onClose={() => setActiveVocabId(null)}
          onStatusChanged={() => loadData(page)}
        />
      )}
    </div>
  );
}
