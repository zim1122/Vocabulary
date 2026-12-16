"use client";

import { useEffect, useState } from "react";
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  FileText,
  BookOpen,
  History,
} from "lucide-react";
import { Badge, Button, Card, ProgressBar, Spinner, getBookShortLabel } from "@/components/ui/Primitives";

export default function AuditPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [partFilter, setPartFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedPage, setExpandedPage] = useState(null);

  useEffect(() => {
    fetch("/api/audit", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data?.summary) {
    return <Spinner label="Running Page-by-Page Content Completeness Audit..." />;
  }

  const { summary, pages = [], books = [] } = data;
  const filteredPages = pages.filter((p) => {
    if (partFilter === "cover" && p.part !== "Cover") return false;
    if (partFilter === "part1" && !String(p.part || "").startsWith("Part 1")) return false;
    if (partFilter === "part2" && !String(p.part || "").startsWith("Part 2")) return false;
    if (statusFilter !== "all" && p.verificationStatus !== statusFilter) return false;
    return true;
  });

  const isComplete = summary.completionPercentage === 100;

  return (
    <div className="space-y-6">
      {/* Integrity Gate Hero */}
      <Card
        className={`p-6 border-l-4 ${
          isComplete ? "border-l-emerald-500" : "border-l-amber-500"
        } space-y-4`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge color={isComplete ? "emerald" : "amber"}>
                {isComplete ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" /> 100% Verified Coverage
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" /> Verification In Progress (
                    {summary.completionPercentage}%)
                  </>
                )}
              </Badge>
              <Badge color="blue">{summary.booksCount} Registered Book(s)</Badge>
            </div>
            <h1 className="text-2xl font-bold mt-2">
              Content Completeness Audit — PDF vs. Website Database
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Page-by-page verification matrix across all {summary.totalPdfPages} PDF pages comparing
              original printed vocabulary entries, Part 2 MCQs, tables, notes, duplicate references,
              and verification audit trails. 100% completion is locked unless every page & item passes.
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span>Overall Book Verification Progress</span>
            <span>
              {summary.pagesProcessed}/{summary.totalPdfPages} PDF Pages ({summary.completionPercentage}%)
            </span>
          </div>
          <ProgressBar
            value={summary.completionPercentage}
            max={100}
            color={isComplete ? "emerald" : "amber"}
          />
        </div>
      </Card>

      {/* Comparison Matrix Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
            <FileText className="w-5 h-5" />
            <h2 className="font-bold">PDF Pages Audit</h2>
          </div>
          <div className="space-y-1.5 text-sm">
            <Row label="Total PDF Pages" value={summary.totalPdfPages} />
            <Row label="Pages Processed & Verified" value={summary.pagesProcessed} highlight="emerald" />
            <Row label="Pages Missing / Pending" value={summary.pagesMissing} highlight={summary.pagesMissing > 0 ? "rose" : "emerald"} />
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
            <BookOpen className="w-5 h-5" />
            <h2 className="font-bold">Book Vocabulary Entries</h2>
          </div>
          <div className="space-y-1.5 text-sm">
            <Row label="Total Original Entries" value={summary.totalOriginalWords} />
            <Row label="Total Extracted Entries" value={summary.totalExtractedWords} highlight="emerald" />
            <Row label="Missing Book Entries" value={summary.missingEntries} highlight={summary.missingEntries > 0 ? "rose" : "emerald"} />
            <Row label="Preserved Duplicate Refs" value={summary.duplicateEntries} />
            <Row label="Additional Exam Vocab (Isolated)" value={summary.additionalExamVocabCount} />
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-violet-600 dark:text-violet-400">
            <ShieldCheck className="w-5 h-5" />
            <h2 className="font-bold">Questions & Sources</h2>
          </div>
          <div className="space-y-1.5 text-sm">
            <Row label="Total Original Book MCQs" value={summary.totalOriginalQuestions} />
            <Row label="Total Extracted Book MCQs" value={summary.totalExtractedQuestions} highlight="emerald" />
            <Row label="Missing Questions" value={summary.missingQuestions} highlight={summary.missingQuestions > 0 ? "rose" : "emerald"} />
            <Row label="External + Book PYQs Linked" value={summary.totalPyqsCount} />
            <Row label="Unverified PYQs Flagged" value={summary.unverifiedPyqsCount} />
            <Row label="Registered Sources" value={summary.sourcesCount} />
          </div>
        </Card>
      </div>

      {/* Registered Books Inventory */}
      <Card className="p-5 space-y-3">
        <h2 className="font-bold text-base">Registered PDF Books & Extraction Queue</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {books.map((b) => (
            <div
              key={b.bookId}
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">{b.title}</span>
                <Badge color={b.status === "verified" || b.status === "verified_complete" ? "emerald" : "amber"}>
                  {b.status}
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                Publisher: {b.publisher || "—"} • PDF Pages: {b.totalPdfPages} • Printed Pages:{" "}
                {b.totalPrintedPages} • Words: {b.totalWords} • Questions: {b.totalQuestions}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* 59-Page Table */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-lg">
            Page-by-Page Extraction Matrix ({filteredPages.length} of {pages.length} pages)
          </h2>
          <div className="flex flex-wrap gap-2">
            <select
              value={partFilter}
              onChange={(e) => setPartFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="all">All Book Parts</option>
              <option value="cover">Cover Page</option>
              <option value="part1">Part 1 (Word Lists)</option>
              <option value="part2">Part 2 (MCQ Solutions)</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="all">All Verification States</option>
              <option value="verified">Verified Only</option>
              <option value="unverified">Unverified</option>
              <option value="incomplete">Incomplete</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">PDF Page</th>
                <th className="py-2 pr-3">Book Pages</th>
                <th className="py-2 pr-3">Part</th>
                <th className="py-2 pr-3">Words (Ext/Exp)</th>
                <th className="py-2 pr-3">MCQs (Ext/Exp)</th>
                <th className="py-2 pr-3">Tables</th>
                <th className="py-2 pr-3">Notes</th>
                <th className="py-2 pr-3">Dups</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Summary & Trail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPages.map((p) => (
                <tr key={p.auditId || `${p.bookId}-${p.pdfPage}`} className="align-top">
                  <td className="py-2.5 pr-3 font-bold">
                    <span className="text-[10px] text-slate-400 block">
                      {getBookShortLabel(p.bookId)}
                    </span>
                    p.{p.pdfPage}
                  </td>
                  <td className="py-2.5 pr-3">{(p.bookPages || []).join(", ") || "—"}</td>
                  <td className="py-2.5 pr-3 uppercase text-[11px]">{p.part}</td>
                  <td className="py-2.5 pr-3">
                    {p.extractedWords} / {p.expectedWords}
                  </td>
                  <td className="py-2.5 pr-3">
                    {p.extractedQuestions} / {p.expectedQuestions}
                  </td>
                  <td className="py-2.5 pr-3">{p.tablesCount}</td>
                  <td className="py-2.5 pr-3">{p.notesCount}</td>
                  <td className="py-2.5 pr-3">{p.duplicateCount}</td>
                  <td className="py-2.5 pr-3">
                    <Badge color={p.verificationStatus === "verified" ? "emerald" : "amber"}>
                      {p.verificationStatus}
                    </Badge>
                  </td>
                  <td className="py-2.5 pr-3 space-y-1 max-w-sm">
                    <p className="text-slate-600 dark:text-slate-300">{p.pageSummary}</p>
                    {p.auditTrail?.length > 0 && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() =>
                          setExpandedPage(expandedPage === p.pdfPage ? null : p.pdfPage)
                        }
                      >
                        <History className="w-3 h-3" /> {p.auditTrail.length} Audit Log(s)
                      </Button>
                    )}
                    {expandedPage === p.pdfPage && (
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800 space-y-1 text-[11px]">
                        {p.auditTrail.map((log, i) => (
                          <div key={i}>
                            <span className="font-semibold">{log.action}</span> by {log.actor} —{" "}
                            {log.details}
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Row({ label, value, highlight = "slate" }) {
  const cls =
    highlight === "emerald"
      ? "text-emerald-600 dark:text-emerald-400 font-bold"
      : highlight === "rose"
      ? "text-rose-600 dark:text-rose-400 font-bold"
      : "font-semibold";
  return (
    <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800/70 last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className={cls}>{value}</span>
    </div>
  );
}
