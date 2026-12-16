"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Volume2,
  X,
  ExternalLink,
  Copy,
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ContentOriginBadge,
  Spinner,
  speakEnglishWord,
} from "@/components/ui/Primitives";
import { useApp } from "@/components/providers/Providers";

export function VocabDetailModal({ contentId, onClose, onStatusChanged }) {
  const { showToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!contentId) return;
    setLoading(true);
    fetch(`/api/vocab/${contentId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [contentId]);

  async function handleStatus(status) {
    const res = await fetch("/api/revision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vocabContentId: contentId, status }),
    });
    if (res.ok) {
      setData((prev) => ({
        ...prev,
        userRevision: { ...(prev?.userRevision || {}), status },
      }));
      showToast(`Marked "${data?.entry?.headword}" as ${status.replace("_", " ")}`, "success");
      onStatusChanged?.(contentId, status);
    }
  }

  async function handleBookmark() {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vocabContentId: contentId, action: "toggle" }),
    });
    const out = await res.json();
    if (res.ok) {
      setData((prev) => ({ ...prev, isBookmarked: out.bookmarked }));
      showToast(out.bookmarked ? "Added to Bookmarks" : "Removed from Bookmarks", "info");
    }
  }

  if (!contentId) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto p-5 sm:p-7 relative">
        <button
          onClick={onClose}
          className="sticky float-right top-0 p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {loading || !data?.entry ? (
          <Spinner label="Loading complete vocabulary profile..." />
        ) : (
          <div className="space-y-6">
            {/* Header */}
            <div className="space-y-2 pr-10">
              <div className="flex flex-wrap items-center gap-2">
                <Badge color="slate">{data.entry.contentId}</Badge>
                <Badge color={data.entry.isAdditionalExamVocab ? "violet" : "blue"}>
                  {data.entry.isAdditionalExamVocab
                    ? "Additional Exam Vocabulary (Not in Book)"
                    : `PDF p.${data.entry.originalContent.pdfPage} • Book p.${data.entry.originalContent.bookPage}`}
                </Badge>
                <Badge color="slate">{data.entry.enrichment?.partOfSpeech}</Badge>
                <Badge
                  color={
                    data.entry.enrichment?.difficulty === "hard"
                      ? "rose"
                      : data.entry.enrichment?.difficulty === "easy"
                      ? "emerald"
                      : "amber"
                  }
                >
                  {data.entry.enrichment?.difficulty || "medium"}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-2xl sm:text-3xl font-bold">{data.entry.headword}</h2>
                {data.entry.enrichment?.ipa && (
                  <span className="font-mono text-sm text-slate-500 dark:text-slate-400">
                    {data.entry.enrichment.ipa}
                  </span>
                )}
                <button
                  onClick={() => speakEnglishWord(data.entry.headword)}
                  className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 hover:bg-emerald-100"
                  title="Listen pronunciation"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  size="xs"
                  variant={data.userRevision?.status === "learned" ? "primary" : "outline"}
                  onClick={() => handleStatus("learned")}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Learned
                </Button>
                <Button
                  size="xs"
                  variant={data.userRevision?.status === "need_revision" ? "academic" : "outline"}
                  onClick={() => handleStatus("need_revision")}
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Need Revision
                </Button>
                <Button
                  size="xs"
                  variant={data.userRevision?.status === "difficult" ? "danger" : "outline"}
                  onClick={() => handleStatus("difficult")}
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Difficult
                </Button>
                <Button
                  size="xs"
                  variant={data.isBookmarked ? "primary" : "secondary"}
                  onClick={handleBookmark}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  {data.isBookmarked ? "Bookmarked" : "Bookmark"}
                </Button>
                <Link href={`/vocab/${data.entry.contentId}`} className="ml-auto">
                  <Button size="xs" variant="ghost">
                    Full Page <ExternalLink className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </div>

            {/* Section 1: STRICTLY SEPARATED Original Book Content */}
            <div className="rounded-2xl border-2 border-blue-200 dark:border-blue-900/70 bg-blue-50/40 dark:bg-blue-950/20 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <ContentOriginBadge kind="original_book" />
                <span className="text-xs text-slate-600 dark:text-slate-400">
                  {data.entry.originalContent.originalExamHeading}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase">
                    Original Bengali Meaning
                  </p>
                  <p className="font-bengali text-base font-semibold mt-0.5">
                    {data.entry.originalContent.bengaliMeaning || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase">
                    Original Book Note / Synonyms / Antonyms
                  </p>
                  <p className="mt-0.5 text-slate-700 dark:text-slate-300">
                    {data.entry.originalContent.englishNote || "—"}
                  </p>
                  {(data.entry.originalContent.synonymsFromBook?.length > 0 ||
                    data.entry.originalContent.antonymsFromBook?.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {data.entry.originalContent.synonymsFromBook.map((s) => (
                        <Badge key={s} color="blue">
                          Syn: {s}
                        </Badge>
                      ))}
                      {data.entry.originalContent.antonymsFromBook.map((a) => (
                        <Badge key={a} color="rose">
                          Ant: {a}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {data.entry.originalContent.rawBulletText && (
                <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-blue-100 dark:border-blue-900/50 text-xs font-bengali">
                  <span className="font-semibold text-blue-700 dark:text-blue-400 mr-2">
                    Verbatim Book Line:
                  </span>
                  {data.entry.originalContent.rawBulletText}
                </div>
              )}

              {data.entry.originalContent.editorialNote && (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  Note: {data.entry.originalContent.editorialNote}
                </p>
              )}

              {data.entry.duplicateRefs?.length > 0 && (
                <div className="pt-2 border-t border-blue-200/70 dark:border-blue-900/50">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mb-1.5">
                    <Copy className="w-3.5 h-3.5" /> Repeated in {data.entry.duplicateRefs.length} other
                    original book exam(s) (preserved separately):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {data.entry.duplicateRefs.map((ref) => (
                      <Badge key={ref.contentId} color="slate">
                        {ref.originalExamHeading} (PDF p.{ref.pdfPage})
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: STRICTLY SEPARATED Additional Learning Enrichment */}
            <div className="rounded-2xl border-2 border-violet-200 dark:border-violet-900/60 bg-violet-50/30 dark:bg-violet-950/15 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <ContentOriginBadge kind="additional_learning" />
                <div className="flex gap-1.5">
                  {(data.entry.enrichment?.topicTags || []).map((t) => (
                    <Badge key={t} color="violet">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase">English Definition</p>
                  <p className="mt-1 text-slate-800 dark:text-slate-200">
                    {data.entry.enrichment?.englishDefinition}
                  </p>
                  {data.entry.enrichment?.bengaliMeaningClean && (
                    <p className="mt-1.5 text-xs font-bengali text-violet-700 dark:text-violet-300">
                      বাংলা সহায়ক অর্থ: {data.entry.enrichment.bengaliMeaningClean}
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase">
                    Word Family & Relations
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {(data.entry.enrichment?.wordFamily || []).map((wf) => (
                      <Badge key={wf} color="slate">
                        {wf}
                      </Badge>
                    ))}
                    {(data.entry.enrichment?.synonyms || []).map((s) => (
                      <Badge key={s} color="emerald">
                        = {s}
                      </Badge>
                    ))}
                    {(data.entry.enrichment?.antonyms || []).map((a) => (
                      <Badge key={a} color="rose">
                        ≠ {a}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-violet-900/40">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Example & Bengali</p>
                  <p className="mt-1 italic text-slate-800 dark:text-slate-200">
                    &ldquo;{data.entry.enrichment?.exampleSentence}&rdquo;
                  </p>
                  <p className="mt-1 font-bengali text-xs text-slate-600 dark:text-slate-400">
                    {data.entry.enrichment?.exampleBengaliTranslation}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-violet-900/40 space-y-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">
                      Memory Trick / Mnemonic
                    </p>
                    <p className="mt-0.5 font-bengali text-xs text-slate-700 dark:text-slate-300">
                      {data.entry.enrichment?.mnemonic}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Common Usage</p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {data.entry.enrichment?.commonUsage}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Connected Government & Bank PYQs */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Connected Previous-Year Government & Bank Questions ({data.connectedPyqs.length})
              </h3>
              {data.connectedPyqs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No direct MCQ match linked yet — see Original Book Section {data.entry.originalContent.sectionNumber} above for exam reference.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.connectedPyqs.map((pyq) => (
                    <div
                      key={pyq.pyqId}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <ContentOriginBadge kind={pyq.verificationStatus} />
                          <Badge color="slate">
                            {pyq.examName} ({pyq.examYear})
                          </Badge>
                          <Badge color="slate">{pyq.organization}</Badge>
                        </div>
                        {pyq.sourceUrl && (
                          <a
                            href={pyq.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-emerald-600 hover:underline inline-flex items-center gap-1"
                          >
                            Source <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <p className="text-sm font-medium">{pyq.prompt}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                        {(pyq.options || []).map((opt) => {
                          const isCorrect =
                            opt.key.toUpperCase() === String(pyq.correctAnswer).toUpperCase();
                          return (
                            <div
                              key={opt.key}
                              className={`px-2.5 py-1.5 rounded-lg border ${
                                isCorrect
                                  ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 font-semibold text-emerald-800 dark:text-emerald-200"
                                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                              }`}
                            >
                              <span className="uppercase mr-1.5">{opt.key})</span>
                              {opt.text}
                            </div>
                          );
                        })}
                      </div>
                      {(pyq.explanation || pyq.explanationBn) && (
                        <p className="text-xs font-bengali text-slate-600 dark:text-slate-300 pt-1">
                          <strong>Answer ({pyq.correctAnswer}):</strong> {pyq.explanationBn || pyq.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
