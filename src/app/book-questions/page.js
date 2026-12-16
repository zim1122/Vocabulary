"use client";

import { useEffect, useState } from "react";
import { Search, CheckCircle2, XCircle, Eye, EyeOff } from "lucide-react";
import { Badge, Button, Card, ContentOriginBadge, Spinner, getBookShortLabel } from "@/components/ui/Primitives";

export default function BookQuestionsPage() {
  const [data, setData] = useState(null);
  const [chapterId, setChapterId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [revealed, setRevealed] = useState({});

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: "20",
    });
    if (chapterId) params.set("chapterId", chapterId);
    if (search) params.set("search", search);

    fetch(`/api/book-questions?${params.toString()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [chapterId, search, page]);

  function handleSelect(qid, key) {
    setSelectedAnswers((prev) => ({ ...prev, [qid]: key }));
    setRevealed((prev) => ({ ...prev, [qid]: true }));
  }

  return (
    <div className="space-y-6">
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <ContentOriginBadge kind="original_book" />
            <h1 className="text-2xl font-bold mt-2">
              Original Book Solved Questions & Written Exercises ({data?.pagination?.total ?? "..."} Items)
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Complete PDF #1, #2 &amp; #3 Solutions Archive (Q.01 through Q.1589 across printed pp. 1–299)
              including duplicate question numbers, written sentence-making sets, and cross-references preserved
              verbatim with original S: tables and Bengali explanations.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search question stem, word, exam name, or বাংলা ব্যাখ্যা..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-emerald-500"
            />
          </div>
          <select
            value={chapterId}
            onChange={(e) => {
              setChapterId(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          >
            <option value="">All Solved Book Chapters ({(data?.chapters || []).length} Chapters)</option>
            {(data?.chapters || []).map((c) => (
              <option key={c.chapterId} value={c.chapterId}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading ? (
        <Spinner label="Loading Part 2 Questions & Solutions..." />
      ) : (
        <div className="space-y-4">
          {(data?.questions || []).map((q) => {
            const chosen = selectedAnswers[q.questionId];
            const isShown = revealed[q.questionId];
            const correctKey = String(q.originalBookAnswer || "").toLowerCase();

            return (
              <Card key={q.questionId} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge color="blue">
                      Q.{q.originalNumber} ({q.questionId})
                    </Badge>
                    <Badge color="violet">
                      {getBookShortLabel(q.bookId)}
                    </Badge>
                    <Badge color="slate">{q.originalExamHeading}</Badge>
                    <Badge color="slate">
                      PDF p.{q.pdfPage} • Book p.{q.bookPage}
                    </Badge>
                    {(q.options || []).length === 0 && (
                      <Badge color="amber">
                        {q.questionType === "cross_reference_note" ? "Exam Cross-Reference" : "Written Exercise"}
                      </Badge>
                    )}
                  </div>
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() =>
                      setRevealed((prev) => ({ ...prev, [q.questionId]: !prev[q.questionId] }))
                    }
                  >
                    {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {isShown ? "Hide S:" : "Show S:"}
                  </Button>
                </div>

                {q.direction && (
                  <p className="text-xs italic text-slate-500 dark:text-slate-400">{q.direction}</p>
                )}
                <p className="text-base font-semibold">{q.prompt}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(q.options || []).map((opt) => {
                    const ok = opt.key.toLowerCase();
                    const isSelected = chosen === ok;
                    const isCorrectOpt = ok === correctKey;
                    let cls =
                      "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70";
                    if (isShown) {
                      if (isCorrectOpt) {
                        cls =
                          "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 font-semibold";
                      } else if (isSelected && !isCorrectOpt) {
                        cls =
                          "border-rose-400 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200";
                      }
                    }

                    return (
                      <button
                        key={opt.key}
                        onClick={() => handleSelect(q.questionId, ok)}
                        className={`text-left px-3.5 py-2 rounded-xl border text-sm flex items-center justify-between transition ${cls}`}
                      >
                        <span>
                          <span className="uppercase font-semibold mr-2">{opt.key})</span>
                          {opt.text}
                        </span>
                        {isShown && isCorrectOpt && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        {isShown && isSelected && !isCorrectOpt && (
                          <XCircle className="w-4 h-4 text-rose-500" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {isShown && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-600">
                        {q.originalBookAnswer
                          ? `Original Book Answer: ${q.originalBookAnswer}`
                          : "Original Book Written Solution & Meanings"}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Solution PDF p.{q.solutionPdfPage}
                      </span>
                    </div>

                    {q.solutionTable?.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.solutionTable.map((row, idx) => (
                          <div
                            key={idx}
                            className="text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 font-bengali"
                          >
                            <strong>{row.word}</strong> — {row.meaning}
                            {row.synonym ? ` (${row.synonym})` : ""}
                          </div>
                        ))}
                      </div>
                    )}

                    {q.solutionExplanation && (
                      <p className="text-xs font-bengali leading-relaxed text-slate-700 dark:text-slate-200">
                        {q.solutionExplanation}
                      </p>
                    )}

                    {q.editorialNote && (
                      <p className="text-xs text-amber-600 dark:text-amber-400">
                        Editorial Note: {q.editorialNote}
                      </p>
                    )}
                  </div>
                )}
              </Card>
            );
          })}

          {data?.pagination?.totalPages > 1 && (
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
                Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{" "}
                total questions)
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
