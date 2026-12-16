"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Landmark,
  Search,
  ExternalLink,
  CheckCircle2,
  XCircle,
  BookOpen,
  RotateCcw,
  Filter,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ContentOriginBadge,
  EmptyState,
  Spinner,
} from "@/components/ui/Primitives";
import { VocabDetailModal } from "@/components/vocab/VocabDetailModal";
import { useApp } from "@/components/providers/Providers";

export default function PyqsPage() {
  const { showToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [subCategory, setSubCategory] = useState("all");
  const [gradeLevel, setGradeLevel] = useState("all");
  const [verificationStatus, setVerificationStatus] = useState("all");
  const [onlyRecent, setOnlyRecent] = useState(false);
  const [isFromOriginalBook, setIsFromOriginalBook] = useState("");
  const [page, setPage] = useState(1);

  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [activeVocabId, setActiveVocabId] = useState(null);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({
      category,
      subCategory,
      gradeLevel,
      verificationStatus,
      page: String(page),
      limit: "20",
    });
    if (onlyRecent) params.set("onlyRecent", "true");
    if (isFromOriginalBook) params.set("isFromOriginalBook", isFromOriginalBook);
    if (search.trim()) params.set("search", search.trim());

    fetch(`/api/pyqs?${params.toString()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [category, subCategory, gradeLevel, verificationStatus, onlyRecent, isFromOriginalBook, search, page]);

  async function handleOptionPick(pyq, key) {
    if (selectedAnswers[pyq.pyqId]) return;
    const isCorrect = key === pyq.correctAnswer;
    setSelectedAnswers((prev) => ({ ...prev, [pyq.pyqId]: key }));
    try {
      await fetch("/api/pyqs/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pyqId: pyq.pyqId, isCorrect }),
      });
    } catch {
      // ignore network hiccup on metric log
    }
    showToast(
      isCorrect ? "Correct answer! Recorded to PYQ practice tracker." : `Incorrect — correct option is (${pyq.correctAnswer}).`,
      isCorrect ? "success" : "info"
    );
  }

  function resetFilters() {
    setSearch("");
    setCategory("all");
    setSubCategory("all");
    setGradeLevel("all");
    setVerificationStatus("all");
    setOnlyRecent(false);
    setIsFromOriginalBook("");
    setPage(1);
  }

  const stats = data?.stats;
  const items = data?.items || [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      {/* Header & Verification Discipline */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <ContentOriginBadge kind="verified_pyq" />
              <ContentOriginBadge kind="unverified_pyq" />
              <ContentOriginBadge kind="model_practice" />
            </div>
            <h1 className="text-2xl font-bold pt-1">
              Bangladesh Government & Bank Exam PYQ Database
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Combined verified 2020–2026 Bangladesh Government (BCS, BPSC Non-Cadre, 9th/10th Grade,
              Ministries, Directorates), Government Bank & Private Bank recruitment questions plus Book 1
              archive links. Unverified & model items are strictly badged separately and never fabricated.
            </p>
          </div>
        </div>

        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-xs text-slate-500">Total Database Questions</p>
              <p className="text-xl font-bold mt-0.5">{stats.totalAll}</p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
              <p className="text-xs text-emerald-700 dark:text-emerald-300">Verified PYQs</p>
              <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                {stats.verifiedCount}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60">
              <p className="text-xs text-amber-700 dark:text-amber-300">Unverified Reports</p>
              <p className="text-xl font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                {stats.unverifiedCount}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60">
              <p className="text-xs text-blue-700 dark:text-blue-300">2020–2026 Recent</p>
              <p className="text-xl font-bold text-blue-700 dark:text-blue-300 mt-0.5">
                {stats.recent2020Plus}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-xs text-slate-500">Model / Practice</p>
              <p className="text-xl font-bold mt-0.5">{stats.modelCount}</p>
            </div>
          </div>
        )}

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search word, question, organization, year..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          >
            <option value="all">All Tracks</option>
            <option value="govt_job">Government Jobs</option>
            <option value="govt_bank">Government Banks</option>
            <option value="private_bank">Private Banks</option>
          </select>

          <select
            value={subCategory}
            onChange={(e) => {
              setSubCategory(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          >
            <option value="all">All Institutions</option>
            <option value="bcs">BCS Preliminary</option>
            <option value="bangladesh_bank">Bangladesh Bank</option>
            <option value="combined_bank">Combined Banks (BSc)</option>
            <option value="ministry_directorate">Ministries & Directorates</option>
            <option value="ntrca_directorate">NTRCA / Directorate</option>
            <option value="primary_directorate">Primary / DPE</option>
            <option value="dbbl">Dutch-Bangla Bank (DBBL)</option>
            <option value="city_bank">The City Bank</option>
          </select>

          <select
            value={gradeLevel}
            onChange={(e) => {
              setGradeLevel(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          >
            <option value="all">All Grades / Posts</option>
            <option value="9th_grade">9th Grade</option>
            <option value="10th_grade">10th Grade</option>
            <option value="entry_officer">Bank Officer / PO / MTO</option>
            <option value="13th_grade">13th Grade / Non-Cadre</option>
          </select>

          <select
            value={verificationStatus}
            onChange={(e) => {
              setVerificationStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          >
            <option value="all">All Verification Types</option>
            <option value="verified">A. Verified PYQs Only</option>
            <option value="unverified">B. Unverified PYQs Only</option>
            <option value="model">C. Model / Practice Only</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none font-medium">
              <input
                type="checkbox"
                checked={onlyRecent}
                onChange={(e) => {
                  setOnlyRecent(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Prioritize 2020–2026 Recent Exams Only
            </label>

            <select
              value={isFromOriginalBook}
              onChange={(e) => {
                setIsFromOriginalBook(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="">Source: External + Book 1</option>
              <option value="false">External 2020–2026 Exams Only</option>
              <option value="true">Linked From Original Book 1 Only</option>
            </select>
          </div>

          <Button variant="ghost" size="xs" onClick={resetFilters}>
            <RotateCcw className="w-3.5 h-3.5" /> Reset Filters
          </Button>
        </div>
      </Card>

      {/* Results List */}
      {loading ? (
        <Spinner label="Loading previous-year questions..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="No PYQs Match Selected Filters"
          description="Try widening your verification status, grade level, or year range."
          action={
            <Button variant="outline" size="sm" onClick={resetFilters}>
              Clear All Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((pyq) => {
            const picked = selectedAnswers[pyq.pyqId];
            const revealed = Boolean(picked);
            const originKind =
              pyq.verificationStatus === "verified"
                ? "verified_pyq"
                : pyq.verificationStatus === "unverified"
                ? "unverified_pyq"
                : "model_practice";

            return (
              <Card key={pyq.pyqId} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ContentOriginBadge kind={originKind} />
                    {pyq.isFromOriginalBook && <ContentOriginBadge kind="original_book" />}
                    <Badge color="blue">{pyq.examName}</Badge>
                    <Badge color="slate">
                      {pyq.organization} • {pyq.examYear || "Archive"}
                    </Badge>
                    {pyq.jobPosition && <Badge color="slate">{pyq.jobPosition}</Badge>}
                  </div>
                  <Badge color="violet">Target Word: {pyq.vocabularyWord}</Badge>
                </div>

                <div>
                  {pyq.direction && (
                    <p className="text-xs italic text-slate-500 mb-1">{pyq.direction}</p>
                  )}
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {pyq.prompt}
                  </h3>
                </div>

                {/* Interactive Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(pyq.options || []).map((opt) => {
                    const isCorrectOpt = opt.key === pyq.correctAnswer;
                    const isPickedOpt = opt.key === picked;
                    let cls =
                      "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-emerald-400";
                    if (revealed) {
                      if (isCorrectOpt) {
                        cls =
                          "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-100 font-semibold";
                      } else if (isPickedOpt) {
                        cls =
                          "border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-100";
                      } else {
                        cls = "border-slate-200 dark:border-slate-800 opacity-65";
                      }
                    }

                    return (
                      <button
                        key={opt.key}
                        type="button"
                        disabled={revealed}
                        onClick={() => handleOptionPick(pyq, opt.key)}
                        className={`text-left px-3.5 py-2.5 rounded-xl border text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                      >
                        <span>
                          <span className="font-bold mr-1.5">({opt.key})</span>
                          {opt.text}
                        </span>
                        {revealed && isCorrectOpt && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        {revealed && isPickedOpt && !isCorrectOpt && (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation & Source Footer */}
                {revealed && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-4 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                    <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                      Correct Answer: ({pyq.correctAnswer})
                    </p>
                    {pyq.explanation && (
                      <p className="text-slate-700 dark:text-slate-200">{pyq.explanation}</p>
                    )}
                    {pyq.explanationBn && (
                      <p className="font-bengali text-slate-600 dark:text-slate-300">
                        {pyq.explanationBn}
                      </p>
                    )}
                    {(pyq.synonyms?.length > 0 || pyq.antonyms?.length > 0) && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {pyq.synonyms?.map((s) => (
                          <Badge key={`s-${s}`} color="emerald">
                            Syn: {s}
                          </Badge>
                        ))}
                        {pyq.antonyms?.map((a) => (
                          <Badge key={`a-${a}`} color="rose">
                            Ant: {a}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-3">
                    {pyq.sourceMeta?.name && <span>Source: {pyq.sourceMeta.name}</span>}
                    {pyq.sourceUrl &&
                      pyq.sourceUrl !== "model-generated" &&
                      pyq.sourceUrl.startsWith("http") && (
                        <a
                          href={pyq.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-medium"
                        >
                          <ExternalLink className="w-3 h-3" /> Open Exam Source URL
                        </a>
                      )}
                    {pyq.multipleAppearances?.length > 0 && (
                      <span>Also appeared in {pyq.multipleAppearances.length} other exam(s)</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {pyq.linkedVocabIds?.[0] ? (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => setActiveVocabId(pyq.linkedVocabIds[0])}
                      >
                        <BookOpen className="w-3.5 h-3.5" /> Inspect Book/Vocab Card
                      </Button>
                    ) : (
                      <Link href={`/search?q=${encodeURIComponent(pyq.vocabularyWord)}`}>
                        <Button variant="outline" size="xs">
                          <Filter className="w-3.5 h-3.5" /> Search Word
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous Page
          </Button>
          <span className="text-sm text-slate-500">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} questions)
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next Page
          </Button>
        </div>
      )}

      {activeVocabId && (
        <VocabDetailModal contentId={activeVocabId} onClose={() => setActiveVocabId(null)} />
      )}
    </div>
  );
}
