"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Settings,
  Upload,
  Edit3,
  Landmark,
  Copy,
  FileSpreadsheet,
  ShieldCheck,
  Lock,
  Plus,
  Save,
} from "lucide-react";
import { Badge, Button, Card, ContentOriginBadge, Spinner, getBookShortLabel } from "@/components/ui/Primitives";
import { useApp } from "@/components/providers/Providers";

const ADMIN_TABS = [
  { key: "vocab", label: "OCR & Vocab Editor", icon: Edit3 },
  { key: "upload", label: "Upload PDF Books (#2–#4)", icon: Upload },
  { key: "pyqs", label: "PYQ & Source Manager", icon: Landmark },
  { key: "import", label: "Bulk JSON / CSV Import", icon: FileSpreadsheet },
  { key: "duplicates", label: "Duplicate Reviewer", icon: Copy },
  { key: "audit", label: "Page Audit Controls", icon: ShieldCheck },
];

export default function AdminStudioPage() {
  const { user, authLoading, showToast } = useApp();
  const [tab, setTab] = useState("vocab");

  if (authLoading) {
    return <Spinner label="Verifying administrator session..." />;
  }

  if (!user || user.role !== "admin") {
    return (
      <Card className="p-8 max-w-xl mx-auto text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 mx-auto flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold">Administrator Authentication Required</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          To edit extracted OCR entries, verify previous-year exam sources, upload PDF books #2–#4,
          bulk import JSON/CSV, or update page verification statuses, sign in with an Admin account
          (Demo Admin: <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">admin@bdvocab.app</code> /{" "}
          <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">admin123</code>).
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/login">
            <Button variant="primary" size="md">Sign In as Admin</Button>
          </Link>
          <Link href="/audit">
            <Button variant="outline" size="md">View Public Coverage Audit</Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge color="violet">Admin Content Studio • {user.email}</Badge>
            <h1 className="text-2xl font-bold mt-2">
              Content Management, OCR Repair & Verification Control Center
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Manage all books, inspect extracted Book 1 entries, fix OCR errors with automatic audit
              trails, verify exam sources, import JSON/CSV batches, and upload your next 3 PDFs.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          {ADMIN_TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-violet-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </Card>

      {tab === "vocab" && <AdminVocabEditor showToast={showToast} />}
      {tab === "upload" && <AdminPdfUploader showToast={showToast} />}
      {tab === "pyqs" && <AdminPyqSourceManager showToast={showToast} />}
      {tab === "import" && <AdminBulkImporter showToast={showToast} />}
      {tab === "duplicates" && <AdminDuplicateReviewer />}
      {tab === "audit" && <AdminPageAuditControl showToast={showToast} />}
    </div>
  );
}

function AdminVocabEditor({ showToast }) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  function loadVocab(q = query) {
    setLoading(true);
    fetch(`/api/admin/vocab?q=${encodeURIComponent(q)}&limit=20`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setItems(d?.items || []))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadVocab("");
  }, []);

  function openEdit(w) {
    setEditing({
      contentId: w.contentId,
      headword: w.headword,
      bengaliMeaning: w.originalContent?.bengaliMeaning || "",
      rawBulletText: w.originalContent?.rawBulletText || "",
      englishDefinition: w.enrichment?.englishDefinition || "",
      synonymsText: (w.enrichment?.synonyms || []).join(", "),
      antonymsText: (w.enrichment?.antonyms || []).join(", "),
      exampleSentence: w.enrichment?.exampleSentence || "",
      exampleBengaliTranslation: w.enrichment?.exampleBengaliTranslation || "",
      mnemonic: w.enrichment?.mnemonic || "",
      originalItem: w,
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const orig = editing.originalItem;
      const res = await fetch("/api/admin/vocab", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentId: editing.contentId,
          headword: editing.headword.trim(),
          originalContent: {
            ...(orig.originalContent || {}),
            bengaliMeaning: editing.bengaliMeaning.trim(),
            rawBulletText: editing.rawBulletText.trim(),
          },
          enrichment: {
            ...(orig.enrichment || {}),
            englishDefinition: editing.englishDefinition.trim(),
            synonyms: editing.synonymsText
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            antonyms: editing.antonymsText
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            exampleSentence: editing.exampleSentence.trim(),
            exampleBengaliTranslation: editing.exampleBengaliTranslation.trim(),
            mnemonic: editing.mnemonic.trim(),
          },
        }),
      });
      if (res.ok) {
        showToast(`Saved OCR/vocabulary update for ${editing.headword} (audit logged).`, "success");
        setEditing(null);
        loadVocab(query);
      } else {
        const err = await res.json();
        showToast(err?.error || "Update failed", "error");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadVocab(query);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter vocabulary by headword, ID (e.g. b1-w0001), or Bengali meaning..."
            className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          />
          <Button type="submit" variant="primary" size="sm">Filter</Button>
        </form>

        {loading ? (
          <Spinner label="Loading vocabulary entries..." />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((w) => (
              <div key={w.contentId} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge color="slate">{w.contentId}</Badge>
                    <span className="font-bold">{w.headword}</span>
                    {w.originalContent?.pdfPage && (
                      <span className="text-xs text-slate-500">PDF p.{w.originalContent.pdfPage}</span>
                    )}
                  </div>
                  <p className="font-bengali text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {w.originalContent?.bengaliMeaning}
                  </p>
                </div>
                <Button variant="outline" size="xs" onClick={() => openEdit(w)}>
                  <Edit3 className="w-3.5 h-3.5" /> Edit OCR / Learning Fields
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {editing && (
        <Card className="p-6 border-2 border-violet-500/40 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Editing {editing.contentId}</h3>
            <Button variant="ghost" size="xs" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
          <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <label className="space-y-1">
              <span className="text-xs text-slate-500">English Headword</span>
              <input
                value={editing.headword}
                onChange={(e) => setEditing({ ...editing, headword: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-slate-500">Original Book Bengali Meaning</span>
              <input
                value={editing.bengaliMeaning}
                onChange={(e) => setEditing({ ...editing, bengaliMeaning: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bengali"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs text-slate-500">Raw Original PDF Bullet Line</span>
              <input
                value={editing.rawBulletText}
                onChange={(e) => setEditing({ ...editing, rawBulletText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs text-slate-500">English Definition</span>
              <input
                value={editing.englishDefinition}
                onChange={(e) => setEditing({ ...editing, englishDefinition: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-slate-500">Synonyms (comma separated)</span>
              <input
                value={editing.synonymsText}
                onChange={(e) => setEditing({ ...editing, synonymsText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-slate-500">Antonyms (comma separated)</span>
              <input
                value={editing.antonymsText}
                onChange={(e) => setEditing({ ...editing, antonymsText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs text-slate-500">Example Sentence</span>
              <input
                value={editing.exampleSentence}
                onChange={(e) => setEditing({ ...editing, exampleSentence: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs text-slate-500">Bengali Translation of Example</span>
              <input
                value={editing.exampleBengaliTranslation}
                onChange={(e) => setEditing({ ...editing, exampleBengaliTranslation: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bengali"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs text-slate-500">Memory Trick / Mnemonic</span>
              <input
                value={editing.mnemonic}
                onChange={(e) => setEditing({ ...editing, mnemonic: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </label>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" variant="primary" disabled={saving}>
                <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Changes & Log Audit"}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}

function AdminPdfUploader({ showToast }) {
  const [books, setBooks] = useState([]);
  const [title, setTitle] = useState("");
  const [publisher, setPublisher] = useState("");
  const [totalPdfPages, setTotalPdfPages] = useState("");
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  function loadBooks() {
    fetch("/api/books", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setBooks(d?.books || []));
  }

  useEffect(() => {
    loadBooks();
  }, []);

  async function handleUpload(e) {
    e.preventDefault();
    if (!file) {
      showToast("Select a PDF file first", "error");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", title);
      fd.append("publisher", publisher || "Uploaded Exam Book");
      fd.append("totalPdfPages", totalPdfPages || "1");
      const res = await fetch("/api/admin/upload-pdf", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok) {
        showToast(`Uploaded "${data.book.title}" as pending_extraction`, "success");
        setTitle("");
        setPublisher("");
        setTotalPdfPages("");
        setFile(null);
        loadBooks();
      } else {
        showToast(data?.error || "Upload failed", "error");
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card className="p-6 space-y-4">
        <h2 className="font-bold text-lg">Upload New Vocabulary PDF Book (Ready for PDFs #2–#4)</h2>
        <form onSubmit={handleUpload} className="space-y-3 text-sm">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Book Title (e.g., Saifur's Vocabulary / Bank Vocabulary Part 2)"
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
          <input
            type="text"
            value={publisher}
            onChange={(e) => setPublisher(e.target.value)}
            placeholder="Publisher / Author"
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
          <input
            type="number"
            value={totalPdfPages}
            onChange={(e) => setTotalPdfPages(e.target.value)}
            placeholder="Total PDF Pages"
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="w-full text-xs"
          />
          <Button type="submit" variant="primary" disabled={uploading}>
            <Upload className="w-4 h-4" /> {uploading ? "Uploading..." : "Register PDF Book"}
          </Button>
        </form>
      </Card>

      <Card className="p-6 space-y-3">
        <h2 className="font-bold text-lg">Registered Books ({books.length})</h2>
        <div className="space-y-2.5">
          {books.map((b) => (
            <div
              key={b.bookId}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">{b.title}</span>
                <Badge color={b.status === "verified" || b.status === "verified_complete" ? "emerald" : "amber"}>{b.status}</Badge>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                ID: {b.bookId} • Pages: {b.totalPdfPages} • Words: {b.totalWords}
              </p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function AdminPyqSourceManager({ showToast }) {
  const [pyqs, setPyqs] = useState([]);
  const [sources, setSources] = useState([]);
  const [newSource, setNewSource] = useState({ name: "", url: "", publisher: "" });
  const [newPyq, setNewPyq] = useState({
    vocabularyWord: "",
    prompt: "",
    optionA: "",
    optionB: "",
    optionC: "",
    optionD: "",
    correctAnswer: "A",
    examName: "",
    organization: "",
    examYear: 2025,
    category: "govt_job",
    gradeLevel: "9th_grade",
    sourceUrl: "",
    verificationStatus: "verified",
  });

  function loadAll() {
    fetch("/api/admin/pyqs", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setPyqs(d?.items || []));
    fetch("/api/admin/sources", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSources(d?.sources || []));
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function addSource(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newSource),
    });
    if (res.ok) {
      showToast("Source registered", "success");
      setNewSource({ name: "", url: "", publisher: "" });
      loadAll();
    } else {
      const err = await res.json();
      showToast(err?.error || "Source error", "error");
    }
  }

  async function addPyq(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/pyqs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vocabularyWord: newPyq.vocabularyWord,
        prompt: newPyq.prompt,
        options: [
          { key: "A", text: newPyq.optionA },
          { key: "B", text: newPyq.optionB },
          { key: "C", text: newPyq.optionC },
          { key: "D", text: newPyq.optionD },
        ],
        correctAnswer: newPyq.correctAnswer,
        examName: newPyq.examName,
        organization: newPyq.organization,
        examYear: Number(newPyq.examYear),
        category: newPyq.category,
        gradeLevel: newPyq.gradeLevel,
        sourceUrl: newPyq.sourceUrl,
        verificationStatus: newPyq.verificationStatus,
      }),
    });
    if (res.ok) {
      showToast("PYQ saved cleanly", "success");
      loadAll();
    } else {
      const err = await res.json();
      showToast(err?.error || "PYQ validation failed", "error");
    }
  }

  async function toggleStatus(p, nextStatus) {
    const res = await fetch("/api/admin/pyqs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...p, verificationStatus: nextStatus }),
    });
    if (res.ok) {
      showToast(`Marked ${p.pyqId} as ${nextStatus}`, "success");
      loadAll();
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <h3 className="font-bold">Add Verified Exam PYQ</h3>
          <form onSubmit={addPyq} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <input
              placeholder="Vocabulary Word"
              value={newPyq.vocabularyWord}
              onChange={(e) => setNewPyq({ ...newPyq, vocabularyWord: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Exam Name (e.g. 46th BCS Preliminary)"
              value={newPyq.examName}
              onChange={(e) => setNewPyq({ ...newPyq, examName: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Question Prompt"
              value={newPyq.prompt}
              onChange={(e) => setNewPyq({ ...newPyq, prompt: e.target.value })}
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Option A"
              value={newPyq.optionA}
              onChange={(e) => setNewPyq({ ...newPyq, optionA: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Option B"
              value={newPyq.optionB}
              onChange={(e) => setNewPyq({ ...newPyq, optionB: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Option C"
              value={newPyq.optionC}
              onChange={(e) => setNewPyq({ ...newPyq, optionC: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Option D"
              value={newPyq.optionD}
              onChange={(e) => setNewPyq({ ...newPyq, optionD: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Organization (e.g. BPSC / Bangladesh Bank)"
              value={newPyq.organization}
              onChange={(e) => setNewPyq({ ...newPyq, organization: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Source URL"
              value={newPyq.sourceUrl}
              onChange={(e) => setNewPyq({ ...newPyq, sourceUrl: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <select
              value={newPyq.correctAnswer}
              onChange={(e) => setNewPyq({ ...newPyq, correctAnswer: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="A">Correct: A</option>
              <option value="B">Correct: B</option>
              <option value="C">Correct: C</option>
              <option value="D">Correct: D</option>
            </select>
            <select
              value={newPyq.verificationStatus}
              onChange={(e) => setNewPyq({ ...newPyq, verificationStatus: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="verified">verified</option>
              <option value="unverified">unverified</option>
              <option value="model">model</option>
            </select>
            <div className="sm:col-span-2">
              <Button type="submit" variant="primary" size="sm">
                <Plus className="w-3.5 h-3.5" /> Add PYQ Question
              </Button>
            </div>
          </form>
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="font-bold">Verified Sources Registry ({sources.length})</h3>
          <form onSubmit={addSource} className="grid grid-cols-1 gap-2 text-xs">
            <input
              placeholder="Source Title"
              value={newSource.name}
              onChange={(e) => setNewSource({ ...newSource, name: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Source URL (https://...)"
              value={newSource.url}
              onChange={(e) => setNewSource({ ...newSource, url: e.target.value })}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <Button type="submit" variant="academic" size="xs">Register Verified Source</Button>
          </form>
          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {sources.map((s) => (
              <div key={s.sourceId} className="py-2">
                <p className="font-semibold">{s.name}</p>
                <p className="text-slate-500 truncate">{s.url}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-5 space-y-3">
        <h3 className="font-bold">Manage Verification Queue ({pyqs.length})</h3>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {pyqs.map((p) => (
            <div key={p.pyqId} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ContentOriginBadge
                    kind={
                      p.verificationStatus === "verified"
                        ? "verified_pyq"
                        : p.verificationStatus === "unverified"
                        ? "unverified_pyq"
                        : "model_practice"
                    }
                  />
                  <span className="font-semibold">{p.vocabularyWord}</span>
                  <span className="text-slate-500">• {p.examName} ({p.examYear})</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">{p.prompt}</p>
              </div>
              <div className="flex gap-1.5">
                {p.verificationStatus !== "verified" && (
                  <Button variant="primary" size="xs" onClick={() => toggleStatus(p, "verified")}>
                    Mark Verified
                  </Button>
                )}
                {p.verificationStatus !== "unverified" && (
                  <Button variant="outline" size="xs" onClick={() => toggleStatus(p, "unverified")}>
                    Mark Unverified
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function AdminBulkImporter({ showToast }) {
  const [mode, setMode] = useState("json");
  const [payloadText, setPayloadText] = useState(
    '[\n  {\n    "headword": "Sagacious",\n    "bengaliMeaning": "বিচক্ষণ, দূরদর্শী",\n    "englishDefinition": "Having acute mental discernment and keen practical sense.",\n    "partOfSpeech": "Adjective",\n    "synonyms": ["wise", "shrewd"],\n    "antonyms": ["foolish", "naive"],\n    "exampleSentence": "A sagacious central banker anticipates inflationary pressures.",\n    "exampleBengaliTranslation": "একজন বিচক্ষণ কেন্দ্রীয় ব্যাংকার মুদ্রাস্ফীতির চাপ আগে থেকেই অনুমান করেন।",\n    "mnemonic": "Sage-like wise decisions."\n  }\n]'
  );
  const [result, setResult] = useState(null);

  async function handleImport() {
    try {
      const body =
        mode === "json" ? { items: JSON.parse(payloadText) } : { csvText: payloadText };
      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const out = await res.json();
      if (res.ok) {
        setResult(out);
        showToast(`Imported ${out.inserted} entries (${out.skippedDuplicates} duplicates skipped).`, "success");
      } else {
        showToast(out?.error || "Import error", "error");
      }
    } catch (err) {
      showToast(`Invalid ${mode.toUpperCase()} syntax: ${err.message}`, "error");
    }
  }

  return (
    <Card className="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-lg">Bulk Import Vocabulary via JSON or CSV</h2>
        <div className="flex gap-2">
          <Button
            variant={mode === "json" ? "primary" : "outline"}
            size="xs"
            onClick={() => setMode("json")}
          >
            JSON Array
          </Button>
          <Button
            variant={mode === "csv" ? "primary" : "outline"}
            size="xs"
            onClick={() => {
              setMode("csv");
              setPayloadText(
                "headword,bengaliMeaning,englishDefinition,partOfSpeech,synonyms,antonyms,exampleSentence,exampleBengaliTranslation,mnemonic\n"
              );
            }}
          >
            CSV Text
          </Button>
        </div>
      </div>

      <textarea
        rows={10}
        value={payloadText}
        onChange={(e) => setPayloadText(e.target.value)}
        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs"
      />

      <div className="flex items-center justify-between">
        <Button variant="primary" size="sm" onClick={handleImport}>
          <FileSpreadsheet className="w-4 h-4" /> Execute Duplicate-Safe Import
        </Button>
        {result && (
          <Badge color="emerald">
            Inserted: {result.inserted} • Skipped Duplicates: {result.skippedDuplicates}
          </Badge>
        )}
      </div>
    </Card>
  );
}

function AdminDuplicateReviewer() {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch("/api/admin/vocab?duplicates=true", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d));
  }, []);

  if (!data) return <Spinner label="Scanning preserved duplicate references..." />;

  return (
    <Card className="p-6 space-y-4">
      <div>
        <h2 className="font-bold text-lg">
          Duplicate Vocabulary Groups ({data.totalGroups} words appearing across multiple exams)
        </h2>
        <p className="text-xs text-slate-500">
          Every repetition in the original book is intentionally preserved with its original section,
          PDF page, and book page reference so no educational occurrence is lost.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto">
        {(data.duplicates || []).map((grp) => (
          <div
            key={grp.key}
            className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">{grp.key}</span>
              <Badge color="blue">{grp.count} occurrences</Badge>
            </div>
            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              {grp.occurrences.map((occ) => (
                <div key={occ.contentId} className="flex justify-between gap-2">
                  <span>
                    {occ.contentId} • {occ.originalExamHeading}
                  </span>
                  <span className="text-slate-500 shrink-0">
                    PDF p.{occ.pdfPage} ({occ.bookPage})
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function AdminPageAuditControl({ showToast }) {
  const [pages, setPages] = useState([]);

  function loadAudit() {
    fetch("/api/audit", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setPages(d?.pages || []));
  }

  useEffect(() => {
    loadAudit();
  }, []);

  async function setStatus(p, verificationStatus) {
    const res = await fetch("/api/audit", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        auditId: p.auditId,
        pdfPage: p.pdfPage,
        updates: { verificationStatus },
      }),
    });
    if (res.ok) {
      showToast(`${getBookShortLabel(p.bookId)} p.${p.pdfPage} marked ${verificationStatus}`, "success");
      loadAudit();
    }
  }

  return (
    <Card className="p-6 space-y-3">
      <h2 className="font-bold text-lg">Admin Page-by-Page Verification Controls</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[540px] overflow-y-auto">
        {pages.map((p) => (
          <div
            key={p.auditId || `${p.bookId}-${p.pdfPage}`}
            className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs"
          >
            <div>
              <p className="font-bold">
                {getBookShortLabel(p.bookId)} p.{p.pdfPage} ({p.part})
              </p>
              <p className="text-slate-500">
                W: {p.extractedWords}/{p.expectedWords} • Q: {p.extractedQuestions}/{p.expectedQuestions}
              </p>
            </div>
            <Button
              variant={p.verificationStatus === "verified" ? "outline" : "primary"}
              size="xs"
              onClick={() =>
                setStatus(p, p.verificationStatus === "verified" ? "incomplete" : "verified")
              }
            >
              {p.verificationStatus}
            </Button>
          </div>
        ))}
      </div>
    </Card>
  );
}
