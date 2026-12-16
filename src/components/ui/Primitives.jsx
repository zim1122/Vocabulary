"use client";

import {
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  FlaskConical,
  AlertTriangle,
} from "lucide-react";

export function Card({ children, className = "", ...props }) {
  return (
    <div
      className={`rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  disabled = false,
  ...props
}) {
  const variants = {
    primary:
      "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm disabled:opacity-50",
    secondary:
      "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 disabled:opacity-50",
    outline:
      "border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 disabled:opacity-50",
    academic:
      "bg-blue-600 hover:bg-blue-700 text-white shadow-sm disabled:opacity-50",
    danger:
      "bg-rose-600 hover:bg-rose-700 text-white shadow-sm disabled:opacity-50",
    ghost:
      "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-50",
  };
  const sizes = {
    xs: "px-2.5 py-1 text-xs rounded-lg",
    sm: "px-3 py-1.5 text-xs rounded-xl",
    md: "px-4 py-2 text-sm rounded-xl",
    lg: "px-5 py-2.5 text-base rounded-xl",
  };
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-colors cursor-pointer disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({ children, color = "slate", className = "" }) {
  const map = {
    slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700",
    emerald: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800",
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800",
    rose: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800",
    violet: "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 border-violet-200 dark:border-violet-800",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${map[color] || map.slate} ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * Distinct Visual Indicator Badges required by specification:
 * - original_book
 * - additional_learning
 * - verified_pyq
 * - unverified_pyq
 * - model_practice
 */
export function ContentOriginBadge({ kind }) {
  switch (kind) {
    case "original_book":
      return (
        <Badge color="blue">
          <BookOpen className="w-3 h-3" /> Original Book Content
        </Badge>
      );
    case "additional_learning":
      return (
        <Badge color="violet">
          <Sparkles className="w-3 h-3" /> Additional Learning
        </Badge>
      );
    case "verified":
    case "verified_pyq":
      return (
        <Badge color="emerald">
          <CheckCircle2 className="w-3 h-3" /> Verified PYQ
        </Badge>
      );
    case "unverified":
    case "unverified_pyq":
      return (
        <Badge color="amber">
          <AlertTriangle className="w-3 h-3" /> Unverified PYQ
        </Badge>
      );
    case "model":
    case "model_practice":
      return (
        <Badge color="slate">
          <FlaskConical className="w-3 h-3" /> Model / Practice
        </Badge>
      );
    default:
      return (
        <Badge color="slate">
          <HelpCircle className="w-3 h-3" /> {kind}
        </Badge>
      );
  }
}

export function ProgressBar({ value = 0, max = 100, color = "emerald", className = "" }) {
  const pct = Math.min(100, Math.max(0, max > 0 ? Math.round((value / max) * 100) : 0));
  const colors = {
    emerald: "bg-emerald-500",
    blue: "bg-blue-500",
    amber: "bg-amber-500",
    violet: "bg-violet-500",
    rose: "bg-rose-500",
  };
  return (
    <div className={`w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ${colors[color] || colors.emerald}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Spinner({ label = "Loading..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 gap-3 text-slate-500 dark:text-slate-400">
      <div className="w-8 h-8 rounded-full border-3 border-emerald-500/30 border-t-emerald-500 animate-spin" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon = BookOpen, title, description, action = null }) {
  return (
    <Card className="p-8 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      {description && (
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}

export function getBookShortLabel(bookId) {
  if (bookId === "book-1-bank-vocab-recent") return "PDF #1";
  if (bookId === "book-2-bank-vocab-recent") return "PDF #2";
  if (bookId === "book-3-bank-vocab-recent") return "PDF #3";
  if (bookId === "book-4-bank-vocab-recent") return "PDF #4";
  return bookId || "Book";
}

export function speakEnglishWord(text) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "en-US";
  utter.rate = 0.92;
  window.speechSynthesis.speak(utter);
}
