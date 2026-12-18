"use client";

import { useEffect, useMemo, useState, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  CheckCircle2,
  Lock,
  RotateCcw,
  Volume2,
  AlertTriangle,
  Sparkles,
  BookOpen,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ContentOriginBadge,
  ProgressBar,
  Spinner,
  speakEnglishWord,
} from "@/components/ui/Primitives";
import { useApp } from "@/components/providers/Providers";

const MODES = [
  { id: "flashcards", label: "1. Flashcards" },
  { id: "flip_cards", label: "2. Flip Cards Grid" },
  { id: "learn", label: "3. Learn Mode" },
  { id: "practice", label: "4. Practice Mode" },
  { id: "synonym_matching", label: "5. Synonym Match" },
  { id: "antonym_matching", label: "6. Antonym Match" },
  { id: "fill_blanks", label: "7. Fill in Blanks" },
  { id: "meaning_id", label: "8. Meaning ID" },
  { id: "spelling", label: "9. Spelling Practice" },
  { id: "word_to_meaning", label: "10. Word ↔ Meaning" },
];

function shuffleArr(arr) {
  const c = [...arr];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}

export default function LearnBatchPage({ params }) {
  const { batchId } = use(params);
  const { showToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("flashcards");

  // Flashcard state
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Flip grid state
  const [flippedGridIds, setFlippedGridIds] = useState({});

  // Interactive drill state (Practice / Fill blanks / Meaning ID)
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillSelected, setDrillSelected] = useState(null);
  const [drillScore, setDrillScore] = useState(0);

  // Matching board state (Synonym / Antonym / Word-to-Meaning)
  const [matchLeft, setMatchLeft] = useState(null);
  const [matchedPairs, setMatchedPairs] = useState({});
  const [matchFeedback, setMatchFeedback] = useState("");

  // Spelling state
  const [spellIdx, setSpellIdx] = useState(0);
  const [spellInput, setSpellInput] = useState("");
  const [spellResult, setSpellResult] = useState(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/batches/${batchId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [batchId]);

  const words = data?.words || [];
  const currentCard = words[cardIdx] || null;

  // Build deterministic-ish shuffled options for drills
  const drillQuestions = useMemo(() => {
    if (words.length === 0) return [];
    return words.map((w, idx) => {
      const others = shuffleArr(words.filter((x) => x.contentId !== w.contentId)).slice(0, 3);
      if (mode === "fill_blanks") {
        const sent = w.enrichment?.exampleSentence || `The candidate mastered ${w.headword}.`;
        const escaped = w.headword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const blanked = sent.replace(new RegExp(`\\b${escaped}[a-zA-Z]*\\b`, "i"), "________");
        return {
          word: w,
          prompt:
            blanked === sent
              ? `Fill the blank (${w.originalContent?.bengaliMeaning || w.enrichment?.englishDefinition}): ________`
              : blanked,
          correct: w.headword,
          options: shuffleArr([w.headword, ...others.map((o) => o.headword)]),
        };
      }
      if (mode === "meaning_id") {
        const bn = w.originalContent?.bengaliMeaning || w.enrichment?.englishDefinition;
        return {
          word: w,
          prompt: `Identify the Bengali/core meaning of '${w.headword}':`,
          correct: bn,
          options: shuffleArr([
            bn,
            ...others.map((o) => o.originalContent?.bengaliMeaning || o.enrichment?.englishDefinition),
          ]),
        };
      }
      // Practice Mode mix
      const askSyn = idx % 2 === 0 && (w.enrichment?.synonyms?.[0] || w.originalContent?.synonymsFromBook?.[0]);
      if (askSyn) {
        const syn = w.originalContent?.synonymsFromBook?.[0] || w.enrichment?.synonyms?.[0];
        return {
          word: w,
          prompt: `Choose a close synonym for '${w.headword}':`,
          correct: syn,
          options: shuffleArr([
            syn,
            ...others.map((o) => o.enrichment?.synonyms?.[0] || o.headword),
          ]),
        };
      }
      const def = w.enrichment?.englishDefinition || w.originalContent?.bengaliMeaning;
      return {
        word: w,
        prompt: `Which word means "${def}"?`,
        correct: w.headword,
        options: shuffleArr([w.headword, ...others.map((o) => o.headword)]),
      };
    });
  }, [words, mode]);

  // Matching board pairs
  const matchingData = useMemo(() => {
    if (words.length === 0) return { left: [], right: [] };
    let pool = [];
    if (mode === "synonym_matching") {
      pool = words
        .map((w) => ({
          id: w.contentId,
          left: w.headword,
          right: w.originalContent?.synonymsFromBook?.[0] || w.enrichment?.synonyms?.[0] || "",
        }))
        .filter((x) => x.right);
    } else if (mode === "antonym_matching") {
      pool = words
        .map((w) => ({
          id: w.contentId,
          left: w.headword,
          right: w.originalContent?.antonymsFromBook?.[0] || w.enrichment?.antonyms?.[0] || "",
        }))
        .filter((x) => x.right);
    } else {
      pool = words.map((w) => ({
        id: w.contentId,
        left: w.headword,
        right: w.originalContent?.bengaliMeaning || w.enrichment?.englishDefinition,
      }));
    }
    const subset = pool.slice(0, 8);
    return {
      left: subset.map((x) => ({ id: x.id, label: x.left })),
      right: shuffleArr(subset.map((x) => ({ id: x.id, label: x.right }))),
    };
  }, [words, mode]);

  useEffect(() => {
    setDrillIdx(0);
    setDrillSelected(null);
    setDrillScore(0);
    setMatchLeft(null);
    setMatchedPairs({});
    setMatchFeedback("");
    setSpellIdx(0);
    setSpellInput("");
    setSpellResult(null);
  }, [mode]);

  useEffect(() => {
    function onKey(e) {
      if (mode !== "flashcards" || words.length === 0) return;
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.code === "ArrowRight") {
        setFlipped(false);
        setCardIdx((i) => Math.min(words.length - 1, i + 1));
      } else if (e.code === "ArrowLeft") {
        setFlipped(false);
        setCardIdx((i) => Math.max(0, i - 1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, words.length]);

  async function updateStatus(contentId, status) {
    const res = await fetch("/api/revision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vocabContentId: contentId, status }),
    });
    if (res.ok) {
      setData((prev) => ({
        ...prev,
        words: prev.words.map((w) => (w.contentId === contentId ? { ...w, userStatus: status } : w)),
      }));
      showToast(`Saved as ${status.replace("_", " ")}`, "success");
    }
  }

  async function toggleBm(contentId) {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vocabContentId: contentId, action: "toggle" }),
    });
    const out = await res.json();
    if (res.ok) {
      setData((prev) => ({
        ...prev,
        words: prev.words.map((w) =>
          w.contentId === contentId ? { ...w, isBookmarked: out.bookmarked } : w
        ),
      }));
    }
  }

  function handleMatchRight(rightItem) {
    if (!matchLeft) {
      setMatchFeedback("Select a word on the left column first.");
      return;
    }
    if (matchLeft.id === rightItem.id) {
      setMatchedPairs((prev) => ({ ...prev, [matchLeft.id]: true }));
      setMatchFeedback(`Matched "${matchLeft.label}"!`);
      setMatchLeft(null);
    } else {
      setMatchFeedback(`Not a match for "${matchLeft.label}". Try again!`);
    }
  }

  function checkSpelling(e) {
    e.preventDefault();
    const target = words[spellIdx];
    if (!target) return;
    const cleanInput = spellInput.trim().toLowerCase();
    const cleanTarget = target.headword.trim().toLowerCase();
    setSpellResult(cleanInput === cleanTarget ? "correct" : "wrong");
  }

  if (loading) return <Spinner label="Loading 20-word learning session..." />;
  if (!data?.batch) {
    return (
      <Card className="p-8 text-center">
        <p className="font-semibold">Batch not found.</p>
      </Card>
    );
  }

  const learnedCount = words.filter((w) => w.userStatus === "learned").length;

  return (
    <div className="space-y-3">
      {/* Compact Batch & Mandatory Exam Header */}
      <Card className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <Link
            href={
              data.batch.isAdditionalExamVocab
                ? "/additional-vocab"
                : `/chapters/${data.batch.chapterId}`
            }
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-emerald-600 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Chapter
          </Link>
          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>
          <h1 className="text-base sm:text-lg font-bold truncate">{data.batch.title}</h1>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>
              {learnedCount}/{words.length} Learned
            </span>
            <ProgressBar value={learnedCount} max={words.length} className="w-20 sm:w-28" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {data.passed ? (
            <Badge color="emerald">
              <CheckCircle2 className="w-3.5 h-3.5" /> Passed
            </Badge>
          ) : (
            <Badge color="amber">
              <Lock className="w-3.5 h-3.5" /> Exam ≥ 6/10
            </Badge>
          )}
          <Link href={`/exam/${batchId}`} className="shrink-0">
            <Button variant="academic" size="sm">
              <Award className="w-4 h-4" />
              {data.passed ? "Retake 10-Mark Exam" : "Take 10-Mark Exam"}
            </Button>
          </Link>
        </div>
      </Card>

      {/* 10 Interactive Learning Mode Selector */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition ${
              mode === m.id
                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* MODE 1: FLASHCARDS */}
      {mode === "flashcards" && currentCard && (
        <div className="max-w-4xl mx-auto space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Card {cardIdx + 1} of {words.length} (Press Space to flip, ←/→ to navigate)
            </span>
            <button
              onClick={() => toggleBm(currentCard.contentId)}
              className={`inline-flex items-center gap-1 font-semibold ${
                currentCard.isBookmarked ? "text-emerald-600" : "text-slate-400"
              }`}
            >
              <Bookmark className="w-4 h-4" />{" "}
              {currentCard.isBookmarked ? "Bookmarked" : "Bookmark"}
            </button>
          </div>

          <div
            onClick={() => setFlipped((f) => !f)}
            className="perspective-1000 cursor-pointer select-none"
          >
            <div
              className={`grid w-full transition-transform duration-500 preserve-3d ${
                flipped ? "rotate-y-180" : ""
              }`}
            >
              {/* Front */}
              <Card
                className={`col-start-1 row-start-1 backface-hidden min-h-[240px] p-5 sm:p-6 flex flex-col justify-between ${
                  flipped ? "pointer-events-none" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <ContentOriginBadge
                    kind={currentCard.isAdditionalExamVocab ? "additional_learning" : "original_book"}
                  />
                  <Badge color="slate">{currentCard.enrichment?.partOfSpeech}</Badge>
                </div>

                <div className="text-center space-y-2 my-auto">
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                    {currentCard.headword}
                  </h2>
                  {currentCard.enrichment?.ipa && (
                    <p className="font-mono text-sm text-slate-500">{currentCard.enrichment.ipa}</p>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakEnglishWord(currentCard.headword);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-medium"
                  >
                    <Volume2 className="w-3.5 h-3.5" /> Listen
                  </button>
                </div>

                <p className="text-center text-xs text-slate-400">
                  {currentCard.originalContent?.originalExamHeading} • Click card to reveal meaning
                </p>
              </Card>

              {/* Back */}
              <Card
                className={`col-start-1 row-start-1 backface-hidden rotate-y-180 p-4 sm:p-5 flex flex-col justify-between gap-2.5 ${
                  !flipped ? "pointer-events-none" : ""
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className="font-bold text-lg">{currentCard.headword}</span>
                  <Badge color="blue">
                    {currentCard.isAdditionalExamVocab
                      ? "Exam Vocab"
                      : `PDF p.${currentCard.originalContent?.pdfPage}`}
                  </Badge>
                </div>

                <div className="px-3 py-2 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900">
                  <p className="text-[11px] font-bold uppercase text-blue-700 dark:text-blue-400">
                    Original Book Meaning
                  </p>
                  <p className="font-bengali text-sm sm:text-base font-semibold mt-0.5">
                    {currentCard.originalContent?.bengaliMeaning ||
                      currentCard.enrichment?.englishDefinition}
                  </p>
                </div>

                <p className="text-xs sm:text-sm leading-snug">
                  <span className="text-[11px] text-slate-500 font-semibold uppercase mr-1.5">
                    Definition:
                  </span>
                  {currentCard.enrichment?.englishDefinition}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {(currentCard.enrichment?.synonyms || []).slice(0, 4).map((s) => (
                    <Badge key={s} color="emerald">
                      = {s}
                    </Badge>
                  ))}
                  {(currentCard.enrichment?.antonyms || []).slice(0, 3).map((a) => (
                    <Badge key={a} color="rose">
                      ≠ {a}
                    </Badge>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-0.5">
                    <p className="italic">&ldquo;{currentCard.enrichment?.exampleSentence}&rdquo;</p>
                    <p className="font-bengali text-slate-500">
                      {currentCard.enrichment?.exampleBengaliTranslation}
                    </p>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/70 dark:border-violet-900/60 font-bengali text-violet-800 dark:text-violet-300">
                    <strong>Memory Trick:</strong> {currentCard.enrichment?.mnemonic}
                  </div>
                </div>
              </Card>
            </div>
          </div>

          {/* Card Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={cardIdx === 0}
                onClick={() => {
                  setFlipped(false);
                  setCardIdx((i) => i - 1);
                }}
              >
                <ArrowLeft className="w-4 h-4" /> Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={cardIdx === words.length - 1}
                onClick={() => {
                  setFlipped(false);
                  setCardIdx((i) => i + 1);
                }}
              >
                Next <ArrowRight className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Button
                size="xs"
                variant={currentCard.userStatus === "learned" ? "primary" : "outline"}
                onClick={() => updateStatus(currentCard.contentId, "learned")}
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Learned
              </Button>
              <Button
                size="xs"
                variant={currentCard.userStatus === "need_revision" ? "academic" : "outline"}
                onClick={() => updateStatus(currentCard.contentId, "need_revision")}
              >
                <RotateCcw className="w-3.5 h-3.5" /> Need Revision
              </Button>
              <Button
                size="xs"
                variant={currentCard.userStatus === "difficult" ? "danger" : "outline"}
                onClick={() => updateStatus(currentCard.contentId, "difficult")}
              >
                <AlertTriangle className="w-3.5 h-3.5" /> Difficult
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: FLIP CARDS GRID */}
      {mode === "flip_cards" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {words.map((w, i) => {
            const isFlipped = Boolean(flippedGridIds[w.contentId]);
            return (
              <Card
                key={w.contentId}
                onClick={() =>
                  setFlippedGridIds((prev) => ({ ...prev, [w.contentId]: !prev[w.contentId] }))
                }
                className={`p-3.5 min-h-[145px] cursor-pointer flex flex-col justify-between transition ${
                  isFlipped
                    ? "bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800"
                    : "hover:border-emerald-300"
                }`}
              >
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>#{i + 1}</span>
                  <span>{isFlipped ? "Meaning" : "Tap to flip"}</span>
                </div>
                {!isFlipped ? (
                  <div className="text-center my-auto space-y-1">
                    <p className="font-bold text-lg">{w.headword}</p>
                    <p className="font-mono text-xs text-slate-400">{w.enrichment?.ipa}</p>
                  </div>
                ) : (
                  <div className="my-auto space-y-1.5 text-xs">
                    <p className="font-bengali font-semibold text-sm text-emerald-700 dark:text-emerald-300">
                      {w.originalContent?.bengaliMeaning || w.enrichment?.englishDefinition}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">
                      {w.enrichment?.englishDefinition}
                    </p>
                  </div>
                )}
                <div className="flex justify-between items-center text-[11px] text-slate-400">
                  <span>{w.enrichment?.partOfSpeech}</span>
                  <span>{w.userStatus}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* MODE 3: LEARN MODE (Full Structured List with PYQs) */}
      {mode === "learn" && (
        <div className="space-y-4">
          {words.map((w, i) => (
            <Card key={w.contentId} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge color="slate">Word #{i + 1}</Badge>
                    <h3 className="text-xl font-bold">{w.headword}</h3>
                    <span className="font-mono text-xs text-slate-400">{w.enrichment?.ipa}</span>
                    <button
                      onClick={() => speakEnglishWord(w.headword)}
                      className="text-emerald-600"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="font-bengali text-base font-semibold text-blue-700 dark:text-blue-300 mt-1">
                    {w.originalContent?.bengaliMeaning}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="xs"
                    variant={w.userStatus === "learned" ? "primary" : "outline"}
                    onClick={() => updateStatus(w.contentId, "learned")}
                  >
                    Learned
                  </Button>
                  <Button
                    size="xs"
                    variant={w.userStatus === "need_revision" ? "academic" : "outline"}
                    onClick={() => updateStatus(w.contentId, "need_revision")}
                  >
                    Revision
                  </Button>
                  <Button
                    size="xs"
                    variant={w.userStatus === "difficult" ? "danger" : "outline"}
                    onClick={() => updateStatus(w.contentId, "difficult")}
                  >
                    Difficult
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
                  <p className="font-semibold text-slate-500 uppercase">English Definition & Forms</p>
                  <p className="text-sm text-slate-800 dark:text-slate-200">
                    {w.enrichment?.englishDefinition}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {(w.enrichment?.synonyms || []).slice(0, 4).map((s) => (
                      <Badge key={s} color="emerald">
                        Syn: {s}
                      </Badge>
                    ))}
                    {(w.enrichment?.antonyms || []).slice(0, 3).map((a) => (
                      <Badge key={a} color="rose">
                        Ant: {a}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
                  <p className="font-semibold text-slate-500 uppercase">Example & Memory Trick</p>
                  <p className="italic text-slate-700 dark:text-slate-200">
                    &ldquo;{w.enrichment?.exampleSentence}&rdquo;
                  </p>
                  <p className="font-bengali text-slate-500">
                    {w.enrichment?.exampleBengaliTranslation}
                  </p>
                  <p className="font-bengali text-violet-700 dark:text-violet-300 pt-1">
                    <strong>Trick:</strong> {w.enrichment?.mnemonic}
                  </p>
                </div>
              </div>

              {w.connectedPyqs?.length > 0 && (
                <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 text-xs">
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    PYQ ({w.connectedPyqs[0].examName}, {w.connectedPyqs[0].examYear}):
                  </span>{" "}
                  {w.connectedPyqs[0].prompt} (Ans: <strong>{w.connectedPyqs[0].correctAnswer}</strong>)
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* MODES 4, 7, 8: INTERACTIVE MCQ DRILLS (Practice / Fill Blanks / Meaning ID) */}
      {(mode === "practice" || mode === "fill_blanks" || mode === "meaning_id") &&
        drillQuestions[drillIdx] && (
          <Card className="max-w-2xl mx-auto p-6 space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Question {drillIdx + 1} of {drillQuestions.length}
              </span>
              <span>
                Score: <strong>{drillScore}</strong>
              </span>
            </div>

            <h3 className="text-lg font-bold leading-snug">{drillQuestions[drillIdx].prompt}</h3>

            <div className="space-y-2">
              {drillQuestions[drillIdx].options.map((opt) => {
                const isPicked = drillSelected === opt;
                const isCorrect = opt === drillQuestions[drillIdx].correct;
                let cls = "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800";
                if (drillSelected) {
                  if (isCorrect)
                    cls =
                      "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 font-semibold";
                  else if (isPicked)
                    cls =
                      "border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200";
                }
                return (
                  <button
                    key={opt}
                    disabled={Boolean(drillSelected)}
                    onClick={() => {
                      setDrillSelected(opt);
                      if (opt === drillQuestions[drillIdx].correct) setDrillScore((s) => s + 1);
                    }}
                    className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition font-bengali ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {drillSelected && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bengali text-slate-600 dark:text-slate-300">
                  <strong>{drillQuestions[drillIdx].word.headword}:</strong>{" "}
                  {drillQuestions[drillIdx].word.enrichment?.mnemonic}
                </p>
                {drillIdx < drillQuestions.length - 1 ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setDrillSelected(null);
                      setDrillIdx((i) => i + 1);
                    }}
                  >
                    Next <ArrowRight className="w-4 h-4" />
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setDrillIdx(0);
                      setDrillSelected(null);
                      setDrillScore(0);
                    }}
                  >
                    Restart Drill
                  </Button>
                )}
              </div>
            )}
          </Card>
        )}

      {/* MODES 5, 6, 10: MATCHING BOARDS */}
      {(mode === "synonym_matching" ||
        mode === "antonym_matching" ||
        mode === "word_to_meaning") && (
        <Card className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-base">
                {mode === "synonym_matching"
                  ? "Synonym Matching Board"
                  : mode === "antonym_matching"
                  ? "Antonym Matching Board"
                  : "Word-to-Meaning Matching Board"}
              </h3>
              <p className="text-xs text-slate-500">
                Click a word on the left, then click its matching pair on the right. Matched:{" "}
                {Object.keys(matchedPairs).length}/{matchingData.left.length}
              </p>
            </div>
            {matchFeedback && <Badge color="emerald">{matchFeedback}</Badge>}
          </div>

          {matchingData.left.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Not enough antonym pairs in this batch; try Word ↔ Meaning or Synonym Matching!
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                {matchingData.left.map((item) => {
                  const done = matchedPairs[item.id];
                  const selected = matchLeft?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      disabled={done}
                      onClick={() => setMatchLeft(item)}
                      className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm font-semibold transition ${
                        done
                          ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 text-emerald-700 opacity-60"
                          : selected
                          ? "border-blue-500 bg-blue-50 dark:bg-blue-950/60"
                          : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                {matchingData.right.map((item) => {
                  const done = matchedPairs[item.id];
                  return (
                    <button
                      key={item.id}
                      disabled={done}
                      onClick={() => handleMatchRight(item)}
                      className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm font-bengali transition ${
                        done
                          ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 text-emerald-700 opacity-60"
                          : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* MODE 9: SPELLING PRACTICE */}
      {mode === "spelling" && words[spellIdx] && (
        <Card className="max-w-xl mx-auto p-6 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Spelling {spellIdx + 1} of {words.length}
            </span>
            <button
              type="button"
              onClick={() => speakEnglishWord(words[spellIdx].headword)}
              className="inline-flex items-center gap-1 text-emerald-600 font-semibold"
            >
              <Volume2 className="w-4 h-4" /> Pronounce Word
            </button>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1">
            <p className="font-bengali text-base font-semibold">
              {words[spellIdx].originalContent?.bengaliMeaning}
            </p>
            <p className="text-xs text-slate-500">
              Hint: {words[spellIdx].enrichment?.englishDefinition}
            </p>
          </div>

          <form onSubmit={checkSpelling} className="flex gap-2">
            <input
              type="text"
              value={spellInput}
              onChange={(e) => {
                setSpellInput(e.target.value);
                setSpellResult(null);
              }}
              placeholder="Type exact English word or phrase..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-emerald-500"
            />
            <Button type="submit">Check</Button>
          </form>

          {spellResult && (
            <div
              className={`p-3 rounded-xl text-sm flex items-center justify-between ${
                spellResult === "correct"
                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                  : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
              }`}
            >
              <span>
                {spellResult === "correct"
                  ? `Correct! "${words[spellIdx].headword}"`
                  : `Incorrect. Correct spelling: "${words[spellIdx].headword}"`}
              </span>
              <Button
                size="xs"
                variant="outline"
                onClick={() => {
                  setSpellIdx((i) => (i + 1) % words.length);
                  setSpellInput("");
                  setSpellResult(null);
                }}
              >
                Next Word
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
