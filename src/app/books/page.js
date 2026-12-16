"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  FileQuestion,
  Layers,
  Lock,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { Badge, Button, Card, ProgressBar, Spinner } from "@/components/ui/Primitives";

export default function BooksPage() {
  const [books, setBooks] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/books", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/chapters", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([b, c]) => {
        setBooks(b.books || []);
        setChapters(c.chapters || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner label="Loading Original Book Chapters & 20-Word Batches..." />;

  const book1 = books[0];
  const wordChapters = chapters.filter((c) => c.partType === "word_list");
  const qaChapters = chapters.filter((c) => c.partType === "questions_solutions");
  const addChapter = chapters.find((c) => c.partType === "additional_exam_vocab");

  return (
    <div className="space-y-8">
      {/* Book Metadata Header */}
      <Card className="p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Badge color="blue">Original Book Sequence Preserved 100%</Badge>
              <Badge color="emerald">
                {book1?.totalPdfPages || 59} PDF Pages ({book1?.totalPrintedPages || 115} Printed Pages)
              </Badge>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              {book1?.title || "Bank Vocabulary — Question Word List"}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {book1?.publisher} • {book1?.totalWords} Vocabulary Entries •{" "}
              {book1?.totalQuestions} Solved Bank Questions
            </p>
          </div>
          <Link href="/audit">
            <Button variant="outline" size="sm">
              View {books.reduce((s, b) => s + (b.totalPdfPages || 0), 0)}-Page Audit
            </Button>
          </Link>
        </div>

        {books.length > 1 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 uppercase mb-2">
              Additional Registered Books ({books.length - 1})
            </p>
            <div className="flex flex-wrap gap-2">
              {books.slice(1).map((b) => (
                <Badge
                  key={b.bookId}
                  color={b.status === "verified_complete" || b.status === "verified" ? "emerald" : "amber"}
                >
                  {b.title} • {b.totalQuestions} Questions ({b.totalPdfPages} PDF pp.) • {b.status}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Part 1: Chapters 1-9 Word Lists */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-emerald-600" /> Part 1: Question Word List (Chapters
              1–9)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              PDF pp. 2–27 (Printed i-1–51) • Divided sequentially into mandatory 20-word learning
              batches & 10-mark examinations
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {wordChapters.map((ch) => {
            const pct =
              ch.batchesCount > 0
                ? Math.round((ch.completedBatchesCount / ch.batchesCount) * 100)
                : 0;
            return (
              <Card key={ch.chapterId} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge color="blue">{ch.yearRange}</Badge>
                    <span className="text-xs text-slate-500">
                      {ch.pdfPageRange} ({ch.bookPageRange})
                    </span>
                  </div>
                  <h3 className="font-bold text-base leading-snug">{ch.title}</h3>
                  <p className="font-bengali text-xs text-slate-500 dark:text-slate-400">
                    {ch.bengaliSubtitle}
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>
                      <strong>{ch.wordCount}</strong> words • <strong>{ch.sectionCount}</strong>{" "}
                      bank exams
                    </span>
                    <span>
                      <strong>{ch.completedBatchesCount}</strong>/{ch.batchesCount} batches passed
                    </span>
                  </div>
                  <ProgressBar value={pct} max={100} />

                  <div className="flex gap-2 pt-1">
                    <Link href={`/chapters/${ch.chapterId}`} className="flex-1">
                      <Button variant="primary" size="sm" className="w-full">
                        Open Chapter <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </Link>
                    {ch.batches?.[0] && (
                      <Link href={`/learn/${ch.batches[0].batchId}`}>
                        <Button variant="secondary" size="sm">
                          <Layers className="w-3.5 h-3.5" /> Study
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Part 2: Chapters 10-12 Questions & Solutions */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <FileQuestion className="w-5 h-5 text-blue-600" /> Part 2: Vocabulary Questions &
            Solutions (Chapters 10–{9 + qaChapters.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            PDF #1, #2 &amp; #3 (Printed pp. 1–299) • Combined {books.reduce((s, b) => s + (b.totalQuestions || 0), 0)}{" "}
            Original Book Questions &amp; Exercises (Q.01–Q.1589)
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {qaChapters.map((ch) => (
            <Card key={ch.chapterId} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <Badge color="blue">{ch.yearRange}</Badge>
                <span className="text-xs text-slate-500">{ch.pdfPageRange}</span>
              </div>
              <h3 className="font-bold text-base">{ch.title}</h3>
              <p className="font-bengali text-xs text-slate-500 dark:text-slate-400">
                {ch.bengaliSubtitle}
              </p>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                <strong>{ch.sectionCount}</strong> Exam Papers • <strong>{ch.questionCount}</strong>{" "}
                Solved MCQs
              </div>
              <div className="flex gap-2">
                <Link href={`/chapters/${ch.chapterId}`} className="flex-1">
                  <Button variant="academic" size="sm" className="w-full">
                    Read Chapter
                  </Button>
                </Link>
                <Link href={`/book-questions?chapterId=${ch.chapterId}`}>
                  <Button variant="outline" size="sm">
                    Practice
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Separate Module: Additional Exam Vocabulary */}
      {addChapter && (
        <Card className="p-5 border-2 border-violet-200 dark:border-violet-900 bg-violet-50/30 dark:bg-violet-950/15">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge color="violet">
                  <Sparkles className="w-3 h-3" /> Separate From Original Book
                </Badge>
                <Badge color="slate">{addChapter.wordCount} Words</Badge>
              </div>
              <h3 className="text-lg font-bold">{addChapter.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                High-frequency 2020–2026 BCS, 9th/10th Grade Govt & Bank exam words NOT present in
                Book 1 — organized into {addChapter.batchesCount} separate 20-word batches.
              </p>
            </div>
            <Link href="/additional-vocab">
              <Button variant="primary" size="md">
                Open Additional Vocab <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
