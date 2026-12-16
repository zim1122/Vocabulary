/**
 * Dynamic 10-Mark Mandatory Exam Generator for 20-Word Vocabulary Batches.
 * Rules:
 * - Total Marks: 10 (10 questions x 1 mark each)
 * - Difficulty Mix: Easy 30% (3), Medium 50% (5), Hard 20% (2)
 * - Balanced mixture of all 10 question types:
 *   1. synonym_identification
 *   2. antonym_identification
 *   3. bengali_meaning
 *   4. english_definition
 *   5. fill_in_blanks
 *   6. correct_word_selection
 *   7. sentence_completion
 *   8. parts_of_speech
 *   9. word_family
 *   10. contextual_vocabulary
 * - Randomized question order & randomized MCQ option order on every attempt/retake.
 */

const QUESTION_TYPES = [
  "synonym_identification",
  "antonym_identification",
  "bengali_meaning",
  "english_definition",
  "fill_in_blanks",
  "correct_word_selection",
  "sentence_completion",
  "parts_of_speech",
  "word_family",
  "contextual_vocabulary",
];

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getAllSynonyms(wordDoc) {
  return Array.from(
    new Set([
      ...(wordDoc.originalContent?.synonymsFromBook || []),
      ...(wordDoc.enrichment?.synonyms || []),
    ])
  ).filter((s) => s && s.toLowerCase() !== wordDoc.headword.toLowerCase());
}

function getAllAntonyms(wordDoc) {
  return Array.from(
    new Set([
      ...(wordDoc.originalContent?.antonymsFromBook || []),
      ...(wordDoc.enrichment?.antonyms || []),
    ])
  ).filter((a) => a && a.toLowerCase() !== wordDoc.headword.toLowerCase());
}

function getBengaliMeaning(wordDoc) {
  return (
    wordDoc.originalContent?.bengaliMeaning ||
    wordDoc.enrichment?.exampleBengaliTranslation ||
    "অর্থ"
  )
    .replace(/।\s*$/, "")
    .trim();
}

function getEnglishDef(wordDoc) {
  return (
    wordDoc.enrichment?.englishDefinition ||
    wordDoc.originalContent?.englishNote ||
    `Meaning related to ${wordDoc.headword}`
  ).trim();
}

function pickDistractorWords(targetDoc, poolDocs, count = 3, extractor) {
  const targetVal = extractor(targetDoc).toLowerCase();
  const candidates = shuffle(poolDocs)
    .filter((d) => d.contentId !== targetDoc.contentId)
    .map((d) => extractor(d))
    .filter((val) => val && val.trim() && val.toLowerCase() !== targetVal);

  const unique = [];
  for (const c of candidates) {
    if (!unique.some((u) => u.toLowerCase() === c.toLowerCase())) {
      unique.push(c);
    }
    if (unique.length >= count) break;
  }
  return unique;
}

function buildOptions(correctText, distractorTexts) {
  const allTexts = [correctText, ...distractorTexts.slice(0, 3)];
  while (allTexts.length < 4) {
    allTexts.push(`None of the above (${allTexts.length})`);
  }
  const shuffled = shuffle(allTexts);
  const keys = ["a", "b", "c", "d"];
  let correctKey = "a";
  const options = shuffled.map((text, idx) => {
    const key = keys[idx];
    if (text === correctText) correctKey = key;
    return { key, text };
  });
  return { options, correctKey };
}

function blankOutWordInSentence(sentence, word) {
  if (!sentence || !word) return "";
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`\\b${escaped}[a-zA-Z]*\\b`, "i");
  if (regex.test(sentence)) {
    return sentence.replace(regex, "________");
  }
  return `In the following context, choose the word matching (${word}): ________.`;
}

function createQuestionForWord(wordDoc, poolDocs, qType, difficulty, index) {
  const hw = wordDoc.headword;
  const bn = getBengaliMeaning(wordDoc);
  const enDef = getEnglishDef(wordDoc);
  const syns = getAllSynonyms(wordDoc);
  const ants = getAllAntonyms(wordDoc);
  const pos = wordDoc.enrichment?.partOfSpeech || "vocabulary";
  const family = wordDoc.enrichment?.wordFamily || [];
  const exSent = wordDoc.enrichment?.exampleSentence || "";
  const exBn = wordDoc.enrichment?.exampleBengaliTranslation || "";

  let prompt = "";
  let correctText = "";
  let distractors = [];
  let effectiveType = qType;

  // Fallback gracefully if a word lacks antonyms or word family
  if (effectiveType === "antonym_identification" && ants.length === 0) {
    effectiveType = syns.length > 0 ? "synonym_identification" : "bengali_meaning";
  }
  if (effectiveType === "synonym_identification" && syns.length === 0) {
    effectiveType = "english_definition";
  }
  if (effectiveType === "word_family" && family.length === 0) {
    effectiveType = "correct_word_selection";
  }

  switch (effectiveType) {
    case "synonym_identification": {
      correctText = syns[0];
      distractors = pickDistractorWords(wordDoc, poolDocs, 3, (d) => {
        const s = getAllSynonyms(d);
        return s[0] || d.headword;
      });
      prompt = `Which of the following is closest in meaning (SYNONYM) to '${hw}'?`;
      break;
    }
    case "antonym_identification": {
      correctText = ants[0];
      distractors = pickDistractorWords(wordDoc, poolDocs, 3, (d) => {
        const a = getAllAntonyms(d);
        return a[0] || d.headword;
      });
      prompt = `Choose the word that is most nearly OPPOSITE in meaning (ANTONYM) to '${hw}':`;
      break;
    }
    case "bengali_meaning": {
      correctText = bn;
      distractors = pickDistractorWords(wordDoc, poolDocs, 3, (d) => getBengaliMeaning(d));
      prompt = `'${hw}' শব্দটির সঠিক বাংলা অর্থ কোনটি?`;
      break;
    }
    case "english_definition": {
      correctText = enDef;
      distractors = pickDistractorWords(wordDoc, poolDocs, 3, (d) => getEnglishDef(d));
      prompt = `Select the most accurate English definition for '${hw}':`;
      break;
    }
    case "fill_in_blanks": {
      correctText = hw;
      distractors = pickDistractorWords(wordDoc, poolDocs, 3, (d) => d.headword);
      const blanked = exSent
        ? blankOutWordInSentence(exSent, hw)
        : `The candidate relied on ________ (${bn}) during the project.`;
      prompt = `Fill in the blank with the appropriate word: "${blanked}"`;
      break;
    }
    case "correct_word_selection": {
      correctText = hw;
      distractors = pickDistractorWords(wordDoc, poolDocs, 3, (d) => d.headword);
      prompt = `Which English word matches the meaning "${bn}" (${enDef})?`;
      break;
    }
    case "sentence_completion": {
      correctText = hw;
      distractors = pickDistractorWords(wordDoc, poolDocs, 3, (d) => d.headword);
      const sent = exSent
        ? blankOutWordInSentence(exSent, hw)
        : `In formal administrative reports, ________ best expresses the idea of "${enDef}".`;
      prompt = `Complete the sentence with the most fitting vocabulary choice: "${sent}"`;
      break;
    }
    case "parts_of_speech": {
      const posOptions = ["Noun", "Verb", "Adjective", "Adverb", "Phrasal Verb / Idiom", "Preposition"];
      const normPos =
        pos.toLowerCase().includes("noun")
          ? "Noun"
          : pos.toLowerCase().includes("verb") && !pos.toLowerCase().includes("phrasal")
          ? "Verb"
          : pos.toLowerCase().includes("adj")
          ? "Adjective"
          : pos.toLowerCase().includes("adv")
          ? "Adverb"
          : pos.toLowerCase().includes("phrasal") || pos.toLowerCase().includes("idiom")
          ? "Phrasal Verb / Idiom"
          : "Noun";
      correctText = normPos;
      distractors = shuffle(posOptions.filter((p) => p !== normPos)).slice(0, 3);
      prompt = `Identify the primary grammatical classification (Part of Speech) of '${hw}' in "${exSent || hw}":`;
      break;
    }
    case "word_family": {
      correctText = family[0];
      distractors = pickDistractorWords(wordDoc, poolDocs, 3, (d) => {
        const fam = d.enrichment?.wordFamily || [];
        return fam[0] || d.headword;
      });
      prompt = `Which word belongs to the morphological Word Family of '${hw}'?`;
      break;
    }
    case "contextual_vocabulary":
    default: {
      effectiveType = "contextual_vocabulary";
      correctText = syns[0] || enDef;
      distractors = pickDistractorWords(wordDoc, poolDocs, 3, (d) => {
        const s = getAllSynonyms(d);
        return s[0] || getEnglishDef(d);
      });
      const contextSentence =
        exSent || `The official decision demonstrated remarkable ${hw} in handling the crisis.`;
      prompt = `In the sentence "${contextSentence}", the word '${hw}' most closely conveys:`;
      break;
    }
  }

  const { options, correctKey } = buildOptions(correctText, distractors);

  const explanationEn = `'${hw}' (${pos}) means "${enDef}".${
    syns.length ? ` Synonyms: ${syns.slice(0, 3).join(", ")}.` : ""
  }${ants.length ? ` Antonyms: ${ants.slice(0, 2).join(", ")}.` : ""}`;

  const explanationBn = `'${hw}' শব্দের বাংলা অর্থ: ${bn}।${
    exBn ? ` উদাহরণ অনুবাদ: "${exBn}"` : ""
  }${wordDoc.enrichment?.mnemonic ? ` | মেমরি ট্রিক: ${wordDoc.enrichment.mnemonic}` : ""}`;

  return {
    qid: `q-${index + 1}-${wordDoc.contentId}`,
    vocabContentId: wordDoc.contentId,
    headword: hw,
    questionType: effectiveType,
    difficulty,
    prompt,
    options,
    correctAnswer: correctKey,
    explanationEn,
    explanationBn,
  };
}

/**
 * Generates a fresh randomized 10-question (10-mark) exam for a batch.
 * Difficulty mix: 3 Easy (30%), 5 Medium (50%), 2 Hard (20%).
 */
export function generateTenMarkExam(batchWords, fallbackPoolWords = []) {
  if (!batchWords || batchWords.length === 0) {
    throw new Error("Cannot generate exam from empty batch");
  }

  const poolDocs = [...batchWords, ...fallbackPoolWords];
  const easyWords = shuffle(batchWords.filter((w) => w.enrichment?.difficulty === "easy"));
  const medWords = shuffle(batchWords.filter((w) => (w.enrichment?.difficulty || "medium") === "medium"));
  const hardWords = shuffle(batchWords.filter((w) => w.enrichment?.difficulty === "hard"));

  const selected = [];
  const usedIds = new Set();

  const pickFromBuckets = (primary, targetCount, difficultyLabel) => {
    const picked = [];
    for (const w of primary) {
      if (!usedIds.has(w.contentId)) {
        usedIds.add(w.contentId);
        picked.push({ wordDoc: w, difficulty: difficultyLabel });
        if (picked.length >= targetCount) break;
      }
    }
    if (picked.length < targetCount) {
      for (const w of shuffle(batchWords)) {
        if (!usedIds.has(w.contentId)) {
          usedIds.add(w.contentId);
          picked.push({ wordDoc: w, difficulty: difficultyLabel });
          if (picked.length >= targetCount) break;
        }
      }
    }
    // If batch has fewer than 10 words (only on small trailing remainder batch), allow recycling with different question types
    while (picked.length < targetCount) {
      const w = batchWords[picked.length % batchWords.length];
      picked.push({ wordDoc: w, difficulty: difficultyLabel });
    }
    return picked;
  };

  selected.push(...pickFromBuckets(easyWords, 3, "easy"));
  selected.push(...pickFromBuckets(medWords, 5, "medium"));
  selected.push(...pickFromBuckets(hardWords, 2, "hard"));

  const shuffledTypes = shuffle(QUESTION_TYPES);
  const randomizedPairs = shuffle(
    selected.map((item, idx) => ({
      ...item,
      qType: shuffledTypes[idx % shuffledTypes.length],
    }))
  );

  return randomizedPairs.map((pair, idx) =>
    createQuestionForWord(pair.wordDoc, poolDocs, pair.qType, pair.difficulty, idx)
  );
}
