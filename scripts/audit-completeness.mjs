import fs from "node:fs";
import path from "node:path";

const DB_DIR = "d:\\4_1\\bd-vocab-platform\\data\\db";

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(DB_DIR, name), "utf8"));
}

function main() {
  const books = readJson("books.json");
  const chapters = readJson("chapters.json");
  const vocabulary = readJson("vocabulary.json");
  const batches = readJson("batches.json");
  const examinations = readJson("examinations.json");
  const questions = readJson("questions.json");
  const pyqs = readJson("previousYearQuestions.json");
  const sources = readJson("sources.json");
  const contentAudit = readJson("contentAudit.json");

  const book1Vocab = vocabulary.filter((v) => !v.isAdditionalExamVocab);
  const addVocab = vocabulary.filter((v) => v.isAdditionalExamVocab);
  const p1Chapters = chapters.filter((c) => c.partType === "word_list");
  const book1P2Chapters = chapters.filter(
    (c) => c.partType === "questions_solutions" && c.bookId === "book-1-bank-vocab-recent"
  );
  const book2P2Chapters = chapters.filter(
    (c) => c.partType === "questions_solutions" && c.bookId === "book-2-bank-vocab-recent"
  );
  const book3P2Chapters = chapters.filter(
    (c) => c.partType === "questions_solutions" && c.bookId === "book-3-bank-vocab-recent"
  );

  const totalP1Sections = p1Chapters.reduce((acc, c) => acc + c.sectionCount, 0);
  const totalBook1P2Exams = book1P2Chapters.reduce((acc, c) => acc + c.sectionCount, 0);
  const totalBook2P2Exams = book2P2Chapters.reduce((acc, c) => acc + c.sectionCount, 0);
  const totalBook3P2Exams = book3P2Chapters.reduce((acc, c) => acc + c.sectionCount, 0);

  const b1Questions = questions.filter((q) => q.bookId === "book-1-bank-vocab-recent");
  const b2Questions = questions.filter((q) => q.bookId === "book-2-bank-vocab-recent");
  const b3Questions = questions.filter((q) => q.bookId === "book-3-bank-vocab-recent");

  // Check 59 PDF pages in audit per book (Book 1 + Book 2 + Book 3 = 177 total)
  const b1PageSet = new Set(
    contentAudit.filter((a) => a.bookId === "book-1-bank-vocab-recent").map((a) => a.pdfPage)
  );
  const b2PageSet = new Set(
    contentAudit.filter((a) => a.bookId === "book-2-bank-vocab-recent").map((a) => a.pdfPage)
  );
  const b3PageSet = new Set(
    contentAudit.filter((a) => a.bookId === "book-3-bank-vocab-recent").map((a) => a.pdfPage)
  );
  const missingPages = [];
  for (let p = 1; p <= 59; p++) {
    if (!b1PageSet.has(p)) missingPages.push(`book1:p.${p}`);
    if (!b2PageSet.has(p)) missingPages.push(`book2:p.${p}`);
    if (!b3PageSet.has(p)) missingPages.push(`book3:p.${p}`);
  }
  const unverifiedPages = contentAudit.filter((a) => a.verificationStatus !== "verified");

  // Check zero placeholders in vocabulary
  const placeholderRegex = /\b(?:placeholder|sample definition|tbd|lorem ipsum)\b|^pending$/i;
  const badEnrich = vocabulary.filter(
    (v) =>
      !v.enrichment?.englishDefinition ||
      !v.enrichment?.exampleSentence ||
      !v.enrichment?.exampleBengaliTranslation ||
      !v.enrichment?.mnemonic ||
      !v.enrichment?.ipa ||
      placeholderRegex.test(v.enrichment.englishDefinition) ||
      placeholderRegex.test(v.enrichment.exampleSentence)
  );

  // Check all non-remainder batches have strictly 20 words and valid exam
  const examByBatch = new Map(examinations.map((e) => [e.batchId, e]));
  const badBatches = batches.filter(
    (b) => (!b.isRemainderBatch && b.totalWords !== 20) || !examByBatch.has(b.batchId)
  );

  // Check all external PYQs have non-empty sourceUrl and valid status
  const extPyqs = pyqs.filter((p) => !p.isFromOriginalBook);
  const badPyqs = extPyqs.filter(
    (p) => !p.sourceUrl || !["verified", "unverified", "model"].includes(p.verificationStatus)
  );

  // Check Book 1 Q numbers 1..368 + dup 320/321
  const qNums = new Set(b1Questions.map((q) => Number(q.originalNumber)));
  const missingQNums = [];
  for (let n = 1; n <= 368; n++) {
    if (!qNums.has(n)) missingQNums.push(n);
  }

  console.log("=== COMPLETENESS & QUALITY AUDIT ===");
  console.log(`Books: ${books.length}`);
  console.log(`PDF Pages audited: ${contentAudit.length}/177 (missing: ${missingPages.length}, unverified: ${unverifiedPages.length})`);
  console.log(`Part 1 Exam Sections: ${totalP1Sections}/184`);
  console.log(`Book 1 Vocabulary Entries: ${book1Vocab.length}`);
  console.log(`Additional Exam Vocab (Not in Original Book): ${addVocab.length}`);
  console.log(`Book 1 Part 2 Exam Sets: ${totalBook1P2Exams}/47 | Questions: ${b1Questions.length}/370 (missing Q#: ${missingQNums.length})`);
  console.log(`Book 2 Part 2 Exam Sets: ${totalBook2P2Exams}/72 | Questions: ${b2Questions.length}/637`);
  console.log(`Book 3 Part 2 Exam Sets: ${totalBook3P2Exams}/65 | Questions: ${b3Questions.length}/579`);
  console.log(`Combined Book Questions: ${questions.length}/1586`);
  console.log(`Batches: ${batches.length} | Invalid/unpaired batches: ${badBatches.length}`);
  console.log(`Missing/Placeholder Enrichments: ${badEnrich.length}`);
  console.log(`PYQs total: ${pyqs.length} (Book: ${questions.length}, External: ${extPyqs.length}) | Invalid External PYQs: ${badPyqs.length}`);
  console.log(`Sources: ${sources.length}`);

  if (
    missingPages.length ||
    unverifiedPages.length ||
    totalP1Sections !== 184 ||
    totalBook1P2Exams !== 47 ||
    b1Questions.length !== 370 ||
    totalBook2P2Exams !== 72 ||
    b2Questions.length !== 637 ||
    totalBook3P2Exams !== 65 ||
    b3Questions.length !== 579 ||
    missingQNums.length ||
    badBatches.length ||
    badEnrich.length ||
    badPyqs.length
  ) {
    console.error("AUDIT FAILED!");
    if (badEnrich.length) console.error("Sample bad enrich:", badEnrich.slice(0, 5).map((x) => x.headword));
    process.exit(1);
  }
  console.log("100% CONTENT COMPLETENESS AUDIT PASSED!");
}

main();
