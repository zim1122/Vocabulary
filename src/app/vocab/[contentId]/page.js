"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Bookmark, CheckCircle2, RotateCcw, AlertTriangle, Volume2, ExternalLink, Copy } from "lucide-react";
import { Badge, Button, Card, ContentOriginBadge, Spinner, speakEnglishWord } from "@/components/ui/Primitives";
import { useApp } from "@/components/providers/Providers";

export default function VocabFullPage({ params }) {
  const { contentId } = use(params);
  const { showToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/vocab/${contentId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [contentId]);

  async function markStatus(status) {
    const res = await fetch("/api/revision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vocabContentId: contentId, status }),
    });
    if (res.ok) {
      setData((prev) => ({ ...prev, userRevision: { ...(prev?.userRevision || {}), status } }));
      showToast(`Status updated to ${status.replace("_", " ")}`, "success");
    }
  }

  async function toggleBm() {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vocabContentId: contentId, action: "toggle" }),
    });
    const out = await res.json();
    if (res.ok) setData((prev) => ({ ...prev, isBookmarked: out.bookmarked }));
  }

  if (loading) return <Spinner label="Loading vocabulary entry..." />;
  if (!data?.entry) {
    return (
      <Card className="p-8 text-center">
        <p className="font-semibold">Vocabulary entry not found.</p>
      </Card>
    );
  }

  const { entry, connectedPyqs = [], userRevision, isBookmarked } = data;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          href={entry.isAdditionalExamVocab ? "/additional-vocab" : `/chapters/${entry.chapterId}`}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-emerald-600"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Chapter
        </Link>
        {entry.batchId && (
          <Link href={`/learn/${entry.batchId}`}>
            <Button size="sm" variant="primary">
              Open 20-Word Batch Session
            </Button>
          </Link>
        )}
      </div>

      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge color="slate">{entry.contentId}</Badge>
          <Badge color={entry.isAdditionalExamVocab ? "violet" : "blue"}>
            {entry.isAdditionalExamVocab
              ? "Additional Exam Vocabulary – Not in Original Book"
              : `PDF Page ${entry.originalContent.pdfPage} • Book Page ${entry.originalContent.bookPage}`}
          </Badge>
          <Badge color="slate">{entry.enrichment?.partOfSpeech}</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold">{entry.headword}</h1>
          {entry.enrichment?.ipa && (
            <span className="font-mono text-base text-slate-500">{entry.enrichment.ipa}</span>
          )}
          <button
            onClick={() => speakEnglishWord(entry.headword)}
            className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600"
          >
            <Volume2 className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={userRevision?.status === "learned" ? "primary" : "outline"}
            onClick={() => markStatus("learned")}
          >
            <CheckCircle2 className="w-4 h-4" /> Learned
          </Button>
          <Button
            size="sm"
            variant={userRevision?.status === "need_revision" ? "academic" : "outline"}
            onClick={() => markStatus("need_revision")}
          >
            <RotateCcw className="w-4 h-4" /> Need Revision
          </Button>
          <Button
            size="sm"
            variant={userRevision?.status === "difficult" ? "danger" : "outline"}
            onClick={() => markStatus("difficult")}
          >
            <AlertTriangle className="w-4 h-4" /> Difficult
          </Button>
          <Button size="sm" variant={isBookmarked ? "primary" : "secondary"} onClick={toggleBm}>
            <Bookmark className="w-4 h-4" /> {isBookmarked ? "Bookmarked" : "Bookmark"}
          </Button>
        </div>
      </Card>

      {/* Original Book Section */}
      <Card className="p-6 border-2 border-blue-200 dark:border-blue-900 bg-blue-50/30 dark:bg-blue-950/20 space-y-3">
        <div className="flex justify-between flex-wrap gap-2">
          <ContentOriginBadge kind="original_book" />
          <span className="text-xs text-slate-500">{entry.originalContent.originalExamHeading}</span>
        </div>
        <p className="font-bengali text-lg font-semibold">
          {entry.originalContent.bengaliMeaning || "—"}
        </p>
        {entry.originalContent.englishNote && (
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Book Note: {entry.originalContent.englishNote}
          </p>
        )}
        {entry.originalContent.rawBulletText && (
          <p className="text-xs p-3 rounded-xl bg-white dark:bg-slate-900 border border-blue-100 dark:border-blue-900 font-bengali">
            {entry.originalContent.rawBulletText}
          </p>
        )}
        {entry.duplicateRefs?.length > 0 && (
          <div className="pt-2 space-y-1">
            <p className="text-xs font-semibold flex items-center gap-1 text-slate-600 dark:text-slate-400">
              <Copy className="w-3.5 h-3.5" /> Also appears in:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {entry.duplicateRefs.map((r) => (
                <Link key={r.contentId} href={`/vocab/${r.contentId}`}>
                  <Badge color="slate">
                    {r.originalExamHeading} (PDF p.{r.pdfPage})
                  </Badge>
                </Link>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Additional Learning Enrichment */}
      <Card className="p-6 border-2 border-violet-200 dark:border-violet-900 bg-violet-50/20 dark:bg-violet-950/15 space-y-4">
        <ContentOriginBadge kind="additional_learning" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">English Definition</p>
            <p className="mt-1">{entry.enrichment?.englishDefinition}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">
              Word Family, Synonyms & Antonyms
            </p>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {(entry.enrichment?.wordFamily || []).map((w) => (
                <Badge key={w}>{w}</Badge>
              ))}
              {(entry.enrichment?.synonyms || []).map((s) => (
                <Badge key={s} color="emerald">
                  = {s}
                </Badge>
              ))}
              {(entry.enrichment?.antonyms || []).map((a) => (
                <Badge key={a} color="rose">
                  ≠ {a}
                </Badge>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">
              Example & Bengali Translation
            </p>
            <p className="mt-1 italic">&ldquo;{entry.enrichment?.exampleSentence}&rdquo;</p>
            <p className="mt-1 font-bengali text-xs text-slate-600 dark:text-slate-400">
              {entry.enrichment?.exampleBengaliTranslation}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">
              Memory Trick & Common Usage
            </p>
            <p className="mt-1 font-bengali text-xs">{entry.enrichment?.mnemonic}</p>
            <p className="mt-1 text-xs text-slate-500">{entry.enrichment?.commonUsage}</p>
          </div>
        </div>
      </Card>

      {/* Connected PYQs */}
      <Card className="p-6 space-y-3">
        <h2 className="text-base font-bold">
          Connected Previous Government & Bank Job Questions ({connectedPyqs.length})
        </h2>
        {connectedPyqs.length === 0 ? (
          <p className="text-sm text-slate-500">No linked MCQ entries yet.</p>
        ) : (
          connectedPyqs.map((pyq) => (
            <div
              key={pyq.pyqId}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <ContentOriginBadge kind={pyq.verificationStatus} />
                  <Badge color="slate">
                    {pyq.examName} ({pyq.examYear})
                  </Badge>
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
              <p className="text-xs font-bengali text-slate-600 dark:text-slate-300">
                <strong>Ans ({pyq.correctAnswer}):</strong> {pyq.explanationBn || pyq.explanation}
              </p>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
