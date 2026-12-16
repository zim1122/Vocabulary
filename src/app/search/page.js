"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search as SearchIcon,
  Volume2,
  Eye,
  BookOpen,
  Landmark,
  ExternalLink,
  CheckCircle2,
  SlidersHorizontal,
} from "lucide-react";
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

const FACET_FILTERS = [
  { key: "all", label: "All Vocabulary" },
  { key: "govt_job", label: "Government Jobs" },
  { key: "govt_bank", label: "Government Banks" },
  { key: "private_bank", label: "Private Banks" },
  { key: "bcs", label: "BCS" },
  { key: "9th_grade", label: "9th Grade" },
  { key: "10th_grade", label: "10th Grade" },
  { key: "recent", label: "Recent Questions (2020+)" },
  { key: "verified", label: "Verified Questions" },
  { key: "unverified", label: "Unverified Questions" },
  { key: "has_synonyms", label: "Synonyms" },
  { key: "has_antonyms", label: "Antonyms" },
  { key: "difficult", label: "Difficult Words" },
];

function SearchPageInner() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") || "";
  const initialFilter = searchParams.get("filter") || "all";

  const [queryInput, setQueryInput] = useState(initialQ);
  const [appliedQuery, setAppliedQuery] = useState(initialQ);
  const [filter, setFilter] = useState(initialFilter);
  const [chapterId, setChapterId] = useState("all");
  const [chapters, setChapters] = useState([]);
  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState("vocab");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [activeVocabId, setActiveVocabId] = useState(null);

  useEffect(() => {
    setQueryInput(initialQ);
    setAppliedQuery(initialQ);
    setPage(1);
  }, [initialQ]);

  useEffect(() => {
    fetch("/api/chapters", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setChapters(d?.chapters || []))
      .catch(() => {});
  }, []);

  function fetchResults(targetPage = page) {
    setLoading(true);
    const params = new URLSearchParams({
      q: appliedQuery,
      chapterId,
      filter,
      page: String(targetPage),
      limit: "25",
    });
    fetch(`/api/search?${params.toString()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    fetchResults(page);
  }, [appliedQuery, chapterId, filter, page]);

  function handleSubmit(e) {
    e.preventDefault();
    setPage(1);
    setAppliedQuery(queryInput.trim());
  }

  const vocabResults = data?.vocabResults || [];
  const pyqResults = data?.pyqResults || [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      {/* Search Header & Filters */}
      <Card className="p-6 space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Global Search & Multi-Facet Filter</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search across all original Book 1 words, Additional Exam Vocabulary, Bengali meanings,
            synonyms, antonyms, chapters, organizations, exam names, and years.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search English word, বাংলা অর্থ, synonym, antonym, BCS, Sonali Bank, 2024..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={chapterId}
            onChange={(e) => {
              setChapterId(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          >
            <option value="all">All Chapters & Sections</option>
            {chapters
              .filter((c) => c.partType !== "questions_solutions")
              .map((c) => (
                <option key={c.chapterId} value={c.chapterId}>
                  {c.title}
                </option>
              ))}
          </select>

          <Button type="submit" variant="primary" size="md">
            <SearchIcon className="w-4 h-4" /> Search
          </Button>
        </form>

        {/* Facet Filter Chips */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <SlidersHorizontal className="w-3.5 h-3.5" /> Exam & Content Facet Filters
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FACET_FILTERS.map((f) => {
              const active = filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    setFilter(f.key);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Result Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button
            variant={activeTab === "vocab" ? "primary" : "outline"}
            size="sm"
            onClick={() => setActiveTab("vocab")}
          >
            <BookOpen className="w-4 h-4" /> Vocabulary Matches ({pagination?.total ?? vocabResults.length})
          </Button>
          <Button
            variant={activeTab === "pyqs" ? "academic" : "outline"}
            size="sm"
            onClick={() => setActiveTab("pyqs")}
          >
            <Landmark className="w-4 h-4" /> Matching Questions ({data?.totalPyqMatches ?? pyqResults.length})
          </Button>
        </div>

        {activeTab === "vocab" && pagination && pagination.totalPages > 1 && (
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
              Page {pagination.page} / {pagination.totalPages} ({pagination.total} results)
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

      {loading ? (
        <Spinner label="Searching vocabulary & question bank..." />
      ) : activeTab === "vocab" ? (
        vocabResults.length === 0 ? (
          <EmptyState
            icon={SearchIcon}
            title="No Matching Vocabulary Found"
            description="Try a broader keyword or reset one of the exam category / grade filters."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQueryInput("");
                  setAppliedQuery("");
                  setFilter("all");
                  setChapterId("all");
                  setPage(1);
                }}
              >
                Reset Search & Filters
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {vocabResults.map((w) => {
              const oc = w.originalContent || {};
              const en = w.enrichment || {};
              const allSyns = [...new Set([...(oc.synonymsFromBook || []), ...(en.synonyms || [])])];
              const allAnts = [...new Set([...(oc.antonymsFromBook || []), ...(en.antonyms || [])])];

              return (
                <Card key={w.contentId} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ContentOriginBadge
                        kind={w.isAdditionalExamVocab ? "additional_learning" : "original_book"}
                      />
                      <Badge color="slate">{w.contentId}</Badge>
                      {!w.isAdditionalExamVocab && oc.pdfPage && (
                        <Badge color="slate">
                          PDF p.{oc.pdfPage} • Book p.{oc.bookPage}
                        </Badge>
                      )}
                      {oc.originalExamHeading && (
                        <Badge color="blue">{oc.originalExamHeading}</Badge>
                      )}
                      {w.linkedPyqCount > 0 && (
                        <Badge color="emerald">
                          <CheckCircle2 className="w-3 h-3" /> {w.linkedPyqCount} PYQ Linked
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold">{w.headword}</h3>
                      <button
                        type="button"
                        onClick={() => speakEnglishWord(w.headword)}
                        className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 text-slate-600"
                        title="Listen to pronunciation"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      {en.ipa && <span className="text-xs font-mono text-slate-500">{en.ipa}</span>}
                      {en.partOfSpeech && <Badge color="slate">{en.partOfSpeech}</Badge>}
                    </div>

                    <p className="font-bengali text-sm font-medium text-emerald-700 dark:text-emerald-300">
                      {oc.bengaliMeaning || en.bengaliMeaningClean}
                    </p>
                    {en.englishDefinition && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {en.englishDefinition}
                      </p>
                    )}

                    {(allSyns.length > 0 || allAnts.length > 0) && (
                      <div className="flex flex-wrap gap-1.5 text-[11px] pt-1">
                        {allSyns.slice(0, 4).map((s) => (
                          <span key={`syn-${s}`} className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                            Syn: {s}
                          </span>
                        ))}
                        {allAnts.slice(0, 3).map((a) => (
                          <span key={`ant-${a}`} className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
                            Ant: {a}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button variant="outline" size="xs" onClick={() => setActiveVocabId(w.contentId)}>
                      <Eye className="w-3.5 h-3.5" /> Quick View
                    </Button>
                    <Link href={`/vocab/${w.contentId}`}>
                      <Button variant="primary" size="xs">Full Entry</Button>
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : pyqResults.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="No Matching Questions Found"
          description="Try another vocabulary word, organization, or exam year."
        />
      ) : (
        <div className="space-y-3">
          {pyqResults.map((p) => {
            const originKind =
              p.verificationStatus === "verified"
                ? "verified_pyq"
                : p.verificationStatus === "unverified"
                ? "unverified_pyq"
                : "model_practice";
            return (
              <Card key={p.pyqId} className="p-5 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <ContentOriginBadge kind={originKind} />
                  <Badge color="blue">{p.examName}</Badge>
                  <Badge color="slate">{p.organization} ({p.examYear})</Badge>
                  <Badge color="violet">Word: {p.vocabularyWord}</Badge>
                </div>
                <p className="font-medium text-sm text-slate-900 dark:text-slate-100">{p.prompt}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  {(p.options || []).map((o) => (
                    <div
                      key={o.key}
                      className={`px-3 py-1.5 rounded-lg border ${
                        o.key === p.correctAnswer
                          ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 font-semibold"
                          : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      ({o.key}) {o.text}
                    </div>
                  ))}
                </div>
                {(p.explanation || p.explanationBn) && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-lg">
                    {p.explanation} {p.explanationBn ? `— ${p.explanationBn}` : ""}
                  </p>
                )}
                {p.sourceUrl && p.sourceUrl !== "model-generated" && p.sourceUrl.startsWith("http") && (
                  <a
                    href={p.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" /> Verified Reference Source
                  </a>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {activeVocabId && (
        <VocabDetailModal
          contentId={activeVocabId}
          onClose={() => setActiveVocabId(null)}
          onStatusChanged={() => fetchResults(page)}
        />
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<Spinner label="Loading global search..." />}>
      <SearchPageInner />
    </Suspense>
  );
}
