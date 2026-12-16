"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  Landmark,
  Layers,
  Award,
  RotateCcw,
  ShieldCheck,
  Target,
  TrendingUp,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Badge, Button, Card, ProgressBar, Spinner } from "@/components/ui/Primitives";
import { useApp } from "@/components/providers/Providers";

const PIE_COLORS = ["#10b981", "#f59e0b", "#ef4444", "#94a3b8"];

export default function DashboardPage() {
  const { user } = useApp();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  const loadDashboard = () => {
    setLoading(true);
    setError(null);
    fetch("/api/dashboard", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok || d?.error || !d?.kpis) {
          throw new Error(d?.error || `Failed to load dashboard (${r.status})`);
        }
        setData(d);
      })
      .catch((err) => {
        setError(err?.message || "Failed to load dashboard data");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setMounted(true);
    loadDashboard();
  }, []);

  if (loading) {
    return <Spinner label="Loading your Bangladesh Govt & Bank Vocabulary Dashboard..." />;
  }

  if (error || !data?.kpis) {
    return (
      <Card className="p-8 max-w-xl mx-auto text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <div className="space-y-1">
          <h2 className="text-lg font-bold">Could not load dashboard</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {error || "Dashboard data is temporarily unavailable."}
          </p>
        </div>
        <Button onClick={loadDashboard} size="sm">
          Try Again
        </Button>
      </Card>
    );
  }

  const { kpis, nextBatch, charts, auditSummary, book } = data;

  const kpiCards = [
    { label: "Total Book Words", value: kpis.totalBookWords, icon: BookOpen, color: "text-blue-600" },
    { label: "Words Learned", value: kpis.wordsLearned, icon: CheckCircle2, color: "text-emerald-600" },
    { label: "Words Remaining", value: kpis.wordsRemaining, icon: Clock, color: "text-slate-600 dark:text-slate-300" },
    {
      label: "Chapters Completed",
      value: `${kpis.chaptersCompleted} / ${kpis.totalWordChapters}`,
      icon: GraduationCap,
      color: "text-indigo-600",
    },
    {
      label: "20-Word Batches Done",
      value: `${kpis.batchesCompleted} / ${kpis.totalBatches}`,
      icon: Layers,
      color: "text-emerald-600",
    },
    { label: "Exams Attempted", value: kpis.examsAttempted, icon: Award, color: "text-amber-600" },
    { label: "Avg Exam Score", value: `${kpis.averageExamScore} / 10`, icon: TrendingUp, color: "text-emerald-600" },
    { label: "Overall Accuracy", value: `${kpis.overallAccuracy}%`, icon: Target, color: "text-blue-600" },
    { label: "Daily Study Streak", value: `${kpis.dailyStudyStreak} days`, icon: Flame, color: "text-orange-500" },
    { label: "Revision Due Today", value: kpis.revisionDueToday, icon: RotateCcw, color: "text-rose-500" },
    { label: "PYQs Practiced", value: kpis.pyqsPracticed, icon: Landmark, color: "text-violet-600" },
    {
      label: "Book Coverage Audit",
      value: `${auditSummary.verifiedPages}/${auditSummary.totalPages} pp`,
      icon: ShieldCheck,
      color: "text-emerald-600",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <Card className="p-6 bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 text-white border-0">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-semibold backdrop-blur">
                {book?.title || "Bank Vocabulary — Question Word List"}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-xs font-semibold">
                {auditSummary.percentComplete}% PDF Verified ({auditSummary.verifiedPages}/
                {auditSummary.totalPages} pages)
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back, {user?.name || "Candidate"}!
            </h1>
            <p className="text-sm text-emerald-50/90 leading-relaxed">
              Master all <strong>{kpis.totalBookWords}</strong> original book entries across{" "}
              <strong>{kpis.totalBatches}</strong> systematic 20-word batches, pass mandatory
              10-mark exams, and practice verified 2020–2026 BCS, 9th/10th Grade Govt & Bank PYQs.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            {nextBatch && (
              <Link href={`/learn/${nextBatch.batchId}`}>
                <Button className="bg-white text-emerald-700 hover:bg-emerald-50 w-full sm:w-auto font-semibold shadow">
                  Continue {nextBatch.title.split(":")[0]} <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            )}
            <Link href="/revision">
              <Button className="bg-emerald-800/60 hover:bg-emerald-800 text-white border border-white/20 w-full sm:w-auto">
                <RotateCcw className="w-4 h-4" /> Daily Revision ({kpis.revisionDueToday})
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* 12 Dashboard KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {item.label}
                </span>
                <Icon className={`w-4 h-4 ${item.color}`} />
              </div>
              <p className="text-xl font-bold tracking-tight">{item.value}</p>
            </Card>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Chapter-Wise 20-Word Batch Progress</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Completed vs Total 20-word batches across Chapters 1–9 (Original Book Sequence)
              </p>
            </div>
            <Link href="/books">
              <Button variant="outline" size="xs">
                Open Book
              </Button>
            </Link>
          </div>
          <div className="h-64 w-full">
            {mounted && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.chapterProgressChart}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="name" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="batchesTotal" name="Total Batches" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="batchesDone" name="Passed Batches" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-base font-bold">Vocabulary Mastery Distribution</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Status across all {kpis.totalBookWords} Book 1 entries
          </p>
          <div className="h-52 w-full">
            {mounted && (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.masteryDonut}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                  >
                    {charts.masteryDonut.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {charts.masteryDonut.map((d, i) => (
              <div key={d.name} className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: PIE_COLORS[i] }}
                />
                <span className="truncate text-slate-600 dark:text-slate-300">
                  {d.name}: <strong>{d.value}</strong>
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Bottom Row: Exam Trend + Weakest Topics + Quick Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 space-y-3">
          <h2 className="text-base font-bold">Recent 10-Mark Exam Trend</h2>
          {charts.examTrendChart.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No 10-mark batch exams attempted yet.
              </p>
              {nextBatch && (
                <Link href={`/exam/${nextBatch.batchId}`}>
                  <Button size="sm">Take First 10-Mark Exam</Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="h-52 w-full">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={charts.examTrendChart}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="attempt" fontSize={12} />
                    <YAxis domain={[0, 10]} fontSize={12} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="score"
                      name="Score (/10)"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Weakest Vocabulary Topics</h2>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          {kpis.weakestTopics.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              Great start! Weak topics will appear automatically as you take exams and mark difficult
              words.
            </p>
          ) : (
            <div className="space-y-3">
              {kpis.weakestTopics.map((t) => (
                <div key={t.topic} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span>{t.topic}</span>
                    <span className="text-rose-500">{t.count} flag(s)</span>
                  </div>
                  <ProgressBar value={Math.min(100, t.count * 20)} max={100} color="rose" />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-base font-bold">Study Shortcuts & Completeness</h2>
          <div className="space-y-2.5">
            <Link
              href="/book-questions"
              className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <div>
                <p className="text-sm font-semibold">Part 2: 370 Book Q&A</p>
                <p className="text-xs text-slate-500">47 Bank Exams (2001–2011) with S: tables</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400" />
            </Link>
            <Link
              href="/pyqs"
              className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <div>
                <p className="text-sm font-semibold">2020–2026 BD Exam PYQs</p>
                <p className="text-xs text-slate-500">BCS, 9th/10th Grade Govt & Bank Papers</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400" />
            </Link>
            <Link
              href="/additional-vocab"
              className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <div>
                <p className="text-sm font-semibold">Additional Exam Vocabulary</p>
                <p className="text-xs text-slate-500">High-yield words NOT in Original Book</p>
              </div>
              <Badge color="violet">Separate</Badge>
            </Link>
            <Link
              href="/audit"
              className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60"
            >
              <div>
                <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  100% Completeness Audit
                </p>
                <p className="text-xs text-emerald-600/80 dark:text-emerald-400">
                  {auditSummary.verifiedPages}/{auditSummary.totalPages} PDF pages verified
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
