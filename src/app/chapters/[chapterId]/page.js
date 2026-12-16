"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Layers,
  Play,
  Award,
  Volume2,
  Eye,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ContentOriginBadge,
  ProgressBar,
  Spinner,
  speakEnglishWord,
} from "@/components/ui/Primitives";
import { VocabDetailModal } from "@/components/vocab/VocabDetailModal";

export default function ChapterDetailPage({ params }) {
  const { chapterId } = use(params);
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [activeVocabId, setActiveVocabId] = useState(null);
  const [selectedSection, setSelectedSection] = useState("all");

  useEffect(() => {
    setLoading(true);
    fetch(`/api/chapters/${chapterId}?page=${page}&limit=40`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [chapterId, page]);

  if (loading) return <Spinner label="Loading chapter contents..." />;
  if (!data?.chapter) {
    return (
      <Card className="p-8 text-center">
        <p className="font-semibold">Chapter not found.</p>
        <Link href="/books" className="text-emerald-600 text-sm underline mt-2 inline-block">
          Back to Books
        </Link>
      </Card>
    );
  }

  const { chapter, words = [], questions = [], pagination } = data;
  const visibleWords =
    selectedSection === "all"
      ? words
      : words.filter((w) => w.sectionId === selectedSection);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link href="/books" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-emerald-600">
          <ArrowLeft className="w-4 h-4" /> Back to All Chapters
        </Link>
        <div className="flex gap-2">
          <Badge color="blue">{chapter.pdfPageRange}</Badge>
          <Badge color="slate">{chapter.bookPageRange}</Badge>
        </div>
      </div>

      <Card className="p-6 space-y-2">
        <h1 className="text-xl sm:text-2xl font-bold">{chapter.title}</h1>
        <p className="font-bengali text-sm text-slate-500 dark:text-slate-400">
          {chapter.bengaliSubtitle}
        </p>
        <p className="text-xs text-slate-500">
          Exact Original Book Sequence • {chapter.sectionCount} Exam Sections •{" "}
          {chapter.partType === "questions_solutions"
            ? `${chapter.questionCount} Solved MCQs`
            : `${chapter.wordCount} Vocabulary Entries in ${chapter.batchesCount} Sequential 20-Word Batches`}
        </p>
      </Card>

      {/* 20-Word Sequential Batches & Mandatory 10-Mark Exam Gate */}
      {chapter.batches?.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-600" /> 20-Word Batches & Mandatory 10-Mark
            Examinations
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {chapter.batches.map((b) => (
              <Card
                key={b.batchId}
                className={`p-4 space-y-3 ${
                  b.passed
                    ? "border-emerald-300 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/15"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm">{b.title}</span>
                  {b.passed ? (
                    <Badge color="emerald">
                      <CheckCircle2 className="w-3 h-3" /> Passed ({b.bestScore}/10)
                    </Badge>
                  ) : (
                    <Badge color="amber">
                      <Lock className="w-3 h-3" /> Exam Required
                    </Badge>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>
                      Learned: {b.learnedInBatch}/{b.totalWords}
                    </span>
                    <span>Attempts: {b.attemptsCount}</span>
                  </div>
                  <ProgressBar value={b.learnedInBatch} max={b.totalWords} />
                </div>

                <div className="flex gap-2">
                  <Link href={`/learn/${b.batchId}`} className="flex-1">
                    <Button size="sm" variant="primary" className="w-full">
                      <Play className="w-3.5 h-3.5" /> Learn (10 Modes)
                    </Button>
                  </Link>
                  <Link href={`/exam/${b.batchId}`}>
                    <Button size="sm" variant={b.passed ? "outline" : "academic"}>
                      <Award className="w-3.5 h-3.5" /> 10-Mark Exam
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Original Book Exam Sections List (Part 1) */}
      {chapter.partType !== "questions_solutions" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">
              Chapter Vocabulary ({pagination.total} entries)
            </h2>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="text-xs px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
            >
              <option value="all">All Exam Sections on This Page</option>
              {(chapter.sectionsMeta || []).map((s) => (
                <option key={s.sectionId} value={s.sectionId}>
                  {s.sectionNumber}: {s.originalHeading} ({s.entryCount})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleWords.map((w) => (
              <Card
                key={w.contentId}
                className="p-4 flex flex-col justify-between gap-2 hover:border-emerald-300 dark:hover:border-emerald-700 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-base">{w.headword}</span>
                      {w.enrichment?.ipa && (
                        <span className="text-xs font-mono text-slate-400">{w.enrichment.ipa}</span>
                      )}
                      <button
                        onClick={() => speakEnglishWord(w.headword)}
                        className="text-emerald-600 hover:text-emerald-700"
                        title="Pronounce"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="font-bengali text-sm text-slate-700 dark:text-slate-200 mt-0.5">
                      {w.originalContent.bengaliMeaning || w.enrichment?.englishDefinition}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <Badge color="blue">p.{w.originalContent.pdfPage}</Badge>
                    {w.userStatus !== "unseen" && (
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
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span className="truncate max-w-[70%]">
                    {w.originalContent.originalExamHeading}
                  </span>
                  <button
                    onClick={() => setActiveVocabId(w.contentId)}
                    className="inline-flex items-center gap-1 text-emerald-600 font-semibold hover:underline shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" /> Details
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Part 2 Chapter Questions */}
      {chapter.partType === "questions_solutions" && (
        <div className="space-y-3">
          {questions.map((q) => (
            <Card key={q.questionId} className="p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <ContentOriginBadge kind="original_book" />
                  <Badge color="slate">
                    Q.{q.originalNumber} • {q.originalExamHeading}
                  </Badge>
                  <Badge color="blue">
                    PDF p.{q.pdfPage} • Book p.{q.bookPage}
                  </Badge>
                </div>
                <Badge color="emerald">Ans: {q.originalBookAnswer}</Badge>
              </div>
              {q.direction && <p className="text-xs italic text-slate-500">{q.direction}</p>}
              <p className="text-sm font-semibold">{q.prompt}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                {(q.options || []).map((o) => (
                  <div
                    key={o.key}
                    className={`px-3 py-1.5 rounded-lg border ${
                      o.key.toUpperCase() === q.originalBookAnswer
                        ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 font-semibold"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <span className="uppercase mr-1.5">{o.key})</span>
                    {o.text}
                  </div>
                ))}
              </div>
              {q.solutionTable?.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2">
                  {q.solutionTable.map((row, idx) => (
                    <div
                      key={idx}
                      className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 font-bengali"
                    >
                      <strong>{row.word}</strong> — {row.meaning}
                      {row.synonym ? ` (${row.synonym})` : ""}
                    </div>
                  ))}
                </div>
              )}
              {q.solutionExplanation && (
                <p className="text-xs font-bengali text-slate-600 dark:text-slate-300">
                  <strong>S:</strong> {q.solutionExplanation}
                </p>
              )}
              {q.editorialNote && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Editorial Note: {q.editorialNote}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-xs font-medium text-slate-500">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}

      {activeVocabId && (
        <VocabDetailModal
          contentId={activeVocabId}
          onClose={() => setActiveVocabId(null)}
          onStatusChanged={(id, status) => {
            setData((prev) => ({
              ...prev,
              words: prev.words?.map((w) => (w.contentId === id ? { ...w, userStatus: status } : w)),
            }));
          }}
        />
      )}
    </div>
  );
}
