"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  RotateCcw,
  Volume2,
  Bookmark,
  AlertTriangle,
  CheckCircle2,
  Award,
  Clock,
  Sparkles,
  BookOpen,
  History,
  BarChart3,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Badge,
  Button,
  Card,
  ContentOriginBadge,
  EmptyState,
  Spinner,
  speakEnglishWord,
} from "@/components/ui/Primitives";
import { VocabDetailModal } from "@/components/vocab/VocabDetailModal";
import { useApp } from "@/components/providers/Providers";

const TABS = [
  { key: "due", label: "SM-2 Due Today" },
  { key: "difficult", label: "Difficult Words" },
  { key: "incorrect", label: "Incorrect Answers" },
  { key: "bookmarks", label: "Bookmarked" },
  { key: "weak", label: "Weak Topics" },
  { key: "history", label: "Revision History" },
  { key: "attempts", label: "Past Exam Attempts" },
];

export default function RevisionPage() {
  const { showToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("due");
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeVocabId, setActiveVocabId] = useState(null);

  function loadHub() {
    setLoading(true);
    fetch("/api/revision", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setCardIdx(0);
        setFlipped(false);
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadHub();
  }, []);

  async function handleSm2Rate(vocabContentId, quality) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/revision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vocabContentId, quality, source: "revision" }),
      });
      if (res.ok) {
        const out = await res.json();
        showToast(
          `SM-2 updated! Next interval: ${out?.record?.intervalDays ?? 1} day(s).`,
          quality >= 4 ? "success" : "info"
        );
        loadHub();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(vocabContentId, status) {
    const res = await fetch("/api/revision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vocabContentId, status }),
    });
    if (res.ok) {
      showToast(`Status updated to ${status.replace("_", " ")}`, "success");
      loadHub();
    }
  }

  async function handleRemoveBookmark(vocabContentId) {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vocabContentId, action: "toggle" }),
    });
    if (res.ok) {
      showToast("Bookmark removed", "info");
      loadHub();
    }
  }

  if (loading && !data) {
    return <Spinner label="Loading SM-2 Spaced Repetition Hub..." />;
  }

  const dueToday = data?.dueToday || [];
  const difficultWords = data?.difficultWords || [];
  const incorrectAnswers = data?.incorrectAnswers || [];
  const bookmarkedWords = data?.bookmarkedWords || [];
  const weakTopics = data?.weakTopics || [];
  const history = data?.history || [];
  const pastAttempts = data?.pastAttempts || [];

  const currentCard = dueToday[cardIdx] || null;
  const cw = currentCard?.word;

  return (
    <div className="space-y-3">
      {/* Header Summary */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold">
                Revision, Bookmarks & Weak Vocabulary Hub
              </h1>
              <Badge color="emerald">SM-2 Engine</Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatically prioritizes words missed in mandatory 10-mark exams and tracks your
              SM-2 memory intervals, difficulty tags, bookmarks, and past exam results.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadHub}>
            <RotateCcw className="w-4 h-4" /> Refresh Queue
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="px-3 py-2 flex items-center justify-between rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60">
            <p className="text-xs text-amber-700 dark:text-amber-300">Revision Due Today</p>
            <p className="text-lg font-bold text-amber-700 dark:text-amber-300">{dueToday.length}</p>
          </div>
          <div className="px-3 py-2 flex items-center justify-between rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60">
            <p className="text-xs text-rose-700 dark:text-rose-300">Difficult / Missed</p>
            <p className="text-lg font-bold text-rose-700 dark:text-rose-300">
              {difficultWords.length}
            </p>
          </div>
          <div className="px-3 py-2 flex items-center justify-between rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60">
            <p className="text-xs text-blue-700 dark:text-blue-300">Bookmarked Cards</p>
            <p className="text-lg font-bold text-blue-700 dark:text-blue-300">
              {bookmarkedWords.length}
            </p>
          </div>
          <div className="px-3 py-2 flex items-center justify-between rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
            <p className="text-xs text-emerald-700 dark:text-emerald-300">Exam Attempts</p>
            <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
              {pastAttempts.length}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          {TABS.map((t) => {
            const countMap = {
              due: dueToday.length,
              difficult: difficultWords.length,
              incorrect: incorrectAnswers.length,
              bookmarks: bookmarkedWords.length,
              weak: weakTopics.length,
              history: history.length,
              attempts: pastAttempts.length,
            };
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {t.label} ({countMap[t.key]})
              </button>
            );
          })}
        </div>
      </Card>

      {/* TAB 1: SM-2 Due Today Flashcard Reviewer */}
      {tab === "due" && (
        <div className="space-y-4">
          {dueToday.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="Zero Cards Due Right Now!"
              description="Great consistency! Study a new 20-word batch or take a 10-mark exam to populate your SM-2 review queue."
              action={
                <Link href="/books">
                  <Button variant="primary" size="sm">Browse Chapters</Button>
                </Link>
              }
            />
          ) : (
            <>
              {cw && (
                <Card className="p-4 sm:p-5 space-y-3 border-2 border-emerald-500/30">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge color="emerald">
                        Card {cardIdx + 1} of {dueToday.length}
                      </Badge>
                      <ContentOriginBadge
                        kind={cw.isAdditionalExamVocab ? "additional_learning" : "original_book"}
                      />
                      {currentCard.incorrectCount > 0 && (
                        <Badge color="rose">
                          <AlertTriangle className="w-3 h-3" /> Missed {currentCard.incorrectCount}x in Exams
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-slate-500">
                      EF: {Number(currentCard.easinessFactor || 2.5).toFixed(2)} • Interval:{" "}
                      {currentCard.intervalDays || 0}d • Reps: {currentCard.repetitions || 0}
                    </span>
                  </div>

                  <div
                    onClick={() => setFlipped((f) => !f)}
                    className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-5 sm:p-6 text-center space-y-3 cursor-pointer select-none min-h-[195px] flex flex-col items-center justify-center"
                  >
                    <div className="flex items-center justify-center gap-3">
                      <h2 className="text-2xl sm:text-3xl font-extrabold">{cw.headword}</h2>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakEnglishWord(cw.headword);
                        }}
                        className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500"
                        title="Listen"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                    </div>
                    {cw.enrichment?.ipa && (
                      <p className="text-sm font-mono text-slate-500">
                        {cw.enrichment.ipa} • {cw.enrichment.partOfSpeech}
                      </p>
                    )}

                    {!flipped ? (
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium pt-4">
                        Click card to flip & reveal Bengali meaning, English definition, synonyms & mnemonic
                      </p>
                    ) : (
                      <div className="w-full max-w-2xl text-left space-y-3 pt-4 border-t border-slate-200 dark:border-slate-700">
                        <p className="font-bengali text-lg font-bold text-emerald-700 dark:text-emerald-300 text-center">
                          {cw.originalContent?.bengaliMeaning || cw.enrichment?.bengaliMeaningClean}
                        </p>
                        <p className="text-sm text-slate-700 dark:text-slate-200 text-center">
                          {cw.enrichment?.englishDefinition}
                        </p>
                        {(cw.enrichment?.synonyms?.length > 0 || cw.enrichment?.antonyms?.length > 0) && (
                          <div className="flex flex-wrap justify-center gap-1.5 text-xs">
                            {cw.enrichment?.synonyms?.slice(0, 5).map((s) => (
                              <Badge key={`s-${s}`} color="emerald">Syn: {s}</Badge>
                            ))}
                            {cw.enrichment?.antonyms?.slice(0, 4).map((a) => (
                              <Badge key={`a-${a}`} color="rose">Ant: {a}</Badge>
                            ))}
                          </div>
                        )}
                        {cw.enrichment?.exampleSentence && (
                          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 text-xs space-y-1">
                            <p className="italic">&ldquo;{cw.enrichment.exampleSentence}&rdquo;</p>
                            {cw.enrichment?.exampleBengaliTranslation && (
                              <p className="font-bengali text-slate-500">
                                {cw.enrichment.exampleBengaliTranslation}
                              </p>
                            )}
                          </div>
                        )}
                        {cw.enrichment?.mnemonic && (
                          <p className="text-xs text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/40 p-2.5 rounded-lg">
                            <strong>Memory Trick:</strong> {cw.enrichment.mnemonic}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* SM-2 Rating Controls */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={submitting}
                        onClick={() => handleSm2Rate(cw.contentId, 0)}
                      >
                        Again (0)
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={submitting}
                        onClick={() => handleSm2Rate(cw.contentId, 2)}
                      >
                        Hard (2)
                      </Button>
                      <Button
                        variant="academic"
                        size="sm"
                        disabled={submitting}
                        onClick={() => handleSm2Rate(cw.contentId, 4)}
                      >
                        Good (4)
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={submitting}
                        onClick={() => handleSm2Rate(cw.contentId, 5)}
                      >
                        Easy (5)
                      </Button>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="xs" onClick={() => setFlipped((f) => !f)}>
                        {flipped ? "Hide Back" : "Reveal Answer"}
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => setCardIdx((i) => (i + 1) % dueToday.length)}
                      >
                        Skip Next →
                      </Button>
                    </div>
                  </div>
                </Card>
              )}

              {/* Queue list */}
              <Card className="p-5 space-y-3">
                <h3 className="font-semibold text-sm">All Due Cards ({dueToday.length})</h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {dueToday.map((item, idx) => (
                    <div
                      key={item.vocabContentId}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <span className="font-semibold mr-2">{item.word?.headword}</span>
                        <span className="font-bengali text-xs text-slate-500">
                          {item.word?.originalContent?.bengaliMeaning ||
                            item.word?.enrichment?.bengaliMeaningClean}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.incorrectCount > 0 && (
                          <Badge color="rose">Missed {item.incorrectCount}x</Badge>
                        )}
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setCardIdx(idx);
                            setFlipped(false);
                          }}
                        >
                          Practice
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setActiveVocabId(item.vocabContentId)}
                        >
                          Profile
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </div>
      )}

      {/* TAB 2: Difficult Words */}
      {tab === "difficult" && (
        <WordRevisionList
          items={difficultWords}
          emptyTitle="No Difficult Words Marked Yet"
          emptyDesc="Flag challenging words as 'Difficult' during a 20-word session or when reviewing missed exam answers."
          onInspect={setActiveVocabId}
          onMarkStatus={handleStatusChange}
        />
      )}

      {/* TAB 3: Incorrect Answers */}
      {tab === "incorrect" && (
        <WordRevisionList
          items={incorrectAnswers}
          emptyTitle="No Incorrect Exam Answers Logged"
          emptyDesc="Words you miss during mandatory 10-mark examinations appear here automatically sorted by mistake frequency."
          onInspect={setActiveVocabId}
          onMarkStatus={handleStatusChange}
          showMistakeCount
        />
      )}

      {/* TAB 4: Bookmarks */}
      {tab === "bookmarks" && (
        <Card className="p-5">
          {bookmarkedWords.length === 0 ? (
            <EmptyState
              icon={Bookmark}
              title="No Bookmarked Vocabulary Yet"
              description="Click the Bookmark icon on any vocabulary card to save high-priority exam words here."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {bookmarkedWords.map((b) => (
                <div
                  key={b.bookmarkId || b.vocabContentId}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{b.word?.headword}</span>
                      <Badge color="slate">{b.vocabContentId}</Badge>
                    </div>
                    <p className="font-bengali text-sm text-emerald-700 dark:text-emerald-300">
                      {b.word?.originalContent?.bengaliMeaning ||
                        b.word?.enrichment?.bengaliMeaningClean}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => setActiveVocabId(b.vocabContentId)}
                    >
                      View Details
                    </Button>
                    <Button
                      variant="danger"
                      size="xs"
                      onClick={() => handleRemoveBookmark(b.vocabContentId)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 5: Weak Topics */}
      {tab === "weak" && (
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-rose-600" />
            <h2 className="font-bold text-lg">Weak Vocabulary Topics Detection</h2>
          </div>
          {weakTopics.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No Weak Topics Detected Yet"
              description="Complete 10-mark batch exams or review sessions so the system can map topic accuracy."
            />
          ) : (
            <>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weakTopics.slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="mistakes" fill="#e11d48" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {weakTopics.map((wt) => (
                  <div
                    key={wt.topic}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between"
                  >
                    <div>
                      <p className="font-semibold text-sm">{wt.topic}</p>
                      <p className="text-xs text-rose-600">{wt.mistakes} mistake(s)</p>
                    </div>
                    <Link href={`/search?q=${encodeURIComponent(wt.topic)}`}>
                      <Button variant="outline" size="xs">Practice</Button>
                    </Link>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      )}

      {/* TAB 6: Revision History */}
      {tab === "history" && (
        <Card className="p-5">
          {history.length === 0 ? (
            <EmptyState
              icon={History}
              title="No Revision History Recorded Yet"
              description="Your SM-2 spaced repetition review ratings will appear chronologically here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Word</th>
                    <th className="py-2 pr-4">SM-2 Quality</th>
                    <th className="py-2 pr-4">Source</th>
                    <th className="py-2 pr-4">New Interval</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {history.map((h, i) => (
                    <tr key={`${h.vocabContentId}-${i}`}>
                      <td className="py-2.5 pr-4 text-xs text-slate-500">
                        {h.reviewedAt ? new Date(h.reviewedAt).toLocaleString() : "—"}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold">
                        <button
                          type="button"
                          onClick={() => setActiveVocabId(h.vocabContentId)}
                          className="hover:text-emerald-600 underline decoration-dotted cursor-pointer"
                        >
                          {h.headword}
                        </button>
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge color={h.quality >= 4 ? "emerald" : h.quality >= 2 ? "amber" : "rose"}>
                          Q={h.quality}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 text-xs">{h.source || "revision"}</td>
                      <td className="py-2.5 pr-4 text-xs">{h.newIntervalDays ?? 1} day(s)</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* TAB 7: Past Exam Attempts */}
      {tab === "attempts" && (
        <div className="space-y-3">
          {pastAttempts.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No Mandatory 10-Mark Exams Attempted Yet"
              description="Complete a 20-word batch and take its mandatory 10-mark exam to track scores over time."
            />
          ) : (
            pastAttempts.map((a) => (
              <Card key={a.attemptId} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge color={a.passed ? "emerald" : "rose"}>
                      {a.passed ? "Passed" : "Needs Revision"}
                    </Badge>
                    <Badge color="blue">Batch: {a.batchId}</Badge>
                    <span className="text-xs text-slate-500">
                      {a.createdAt ? new Date(a.createdAt).toLocaleString() : ""}
                    </span>
                  </div>
                  <p className="text-base font-bold">
                    Score: {a.obtainedMarks} / {a.totalMarks || 10} ({a.accuracyPercent}% Accuracy)
                  </p>
                  <p className="text-xs text-slate-500 flex items-center gap-3">
                    <span>Correct: {a.correctCount}</span>
                    <span>Incorrect: {a.incorrectCount}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {a.timeTakenSeconds || 0}s
                    </span>
                  </p>
                </div>
                <Link href={`/exam/${a.batchId}`}>
                  <Button variant="outline" size="sm">Retake Batch Exam</Button>
                </Link>
              </Card>
            ))
          )}
        </div>
      )}

      {activeVocabId && (
        <VocabDetailModal
          contentId={activeVocabId}
          onClose={() => setActiveVocabId(null)}
          onStatusChanged={loadHub}
        />
      )}
    </div>
  );
}

function WordRevisionList({
  items,
  emptyTitle,
  emptyDesc,
  onInspect,
  onMarkStatus,
  showMistakeCount = false,
}) {
  if (!items || items.length === 0) {
    return <EmptyState icon={BookOpen} title={emptyTitle} description={emptyDesc} />;
  }
  return (
    <Card className="p-5 divide-y divide-slate-100 dark:divide-slate-800">
      {items.map((item) => (
        <div
          key={item.vocabContentId}
          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-base">{item.word?.headword}</span>
              <Badge color="slate">{item.vocabContentId}</Badge>
              {showMistakeCount && (
                <Badge color="rose">Missed {item.incorrectCount} time(s)</Badge>
              )}
              <Badge color={item.status === "learned" ? "emerald" : item.status === "difficult" ? "rose" : "amber"}>
                {(item.status || "need_revision").replace("_", " ")}
              </Badge>
            </div>
            <p className="font-bengali text-sm text-emerald-700 dark:text-emerald-300">
              {item.word?.originalContent?.bengaliMeaning || item.word?.enrichment?.bengaliMeaningClean}
            </p>
            <p className="text-xs text-slate-500">{item.word?.enrichment?.englishDefinition}</p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <Button variant="outline" size="xs" onClick={() => onInspect(item.vocabContentId)}>
              Inspect
            </Button>
            <Button
              variant="primary"
              size="xs"
              onClick={() => onMarkStatus(item.vocabContentId, "learned")}
            >
              Mark Learned
            </Button>
          </div>
        </div>
      ))}
    </Card>
  );
}
