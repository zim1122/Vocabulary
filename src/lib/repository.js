import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { connectMongoIfConfigured } from "./db.js";
import { hashPassword } from "./auth.js";
import { calculateSM2, isDueForReview } from "./sm2.js";
import {
  User,
  Book,
  Chapter,
  Vocabulary,
  VocabularyBatch,
  Question,
  Examination,
  ExamAttempt,
  PreviousYearQuestion,
  Bookmark,
  RevisionRecord,
  UserProgress,
  Source,
  ContentAudit,
} from "../models/index.js";

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
);
const DB_DIR = path.join(process.cwd(), "data", "db");
const DB_OVERLAY_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "bd-vocab-platform", "db-overlay")
  : DB_DIR;
const RUNTIME_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "bd-vocab-platform", "runtime")
  : path.join(process.cwd(), "data", "runtime");

// Static DB cache (invalidated when admin edits static files)
let staticCache = null;

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpPath, filePath);
}

function readStaticDbFile(basePath, filename, fallback) {
  if (IS_SERVERLESS) {
    const overlayPath = path.join(DB_OVERLAY_DIR, filename);
    if (fs.existsSync(overlayPath)) {
      return readJsonSafe(overlayPath, fallback);
    }
  }
  return readJsonSafe(basePath, fallback);
}

function loadStaticDb() {
  if (staticCache) return staticCache;
  staticCache = {
    books: readStaticDbFile(path.join(DB_DIR, "books.json"), "books.json", []),
    chapters: readStaticDbFile(path.join(DB_DIR, "chapters.json"), "chapters.json", []),
    vocabulary: readStaticDbFile(path.join(DB_DIR, "vocabulary.json"), "vocabulary.json", []),
    batches: readStaticDbFile(path.join(DB_DIR, "batches.json"), "batches.json", []),
    examinations: readStaticDbFile(path.join(DB_DIR, "examinations.json"), "examinations.json", []),
    questions: readStaticDbFile(path.join(DB_DIR, "questions.json"), "questions.json", []),
    previousYearQuestions: readStaticDbFile(
      path.join(DB_DIR, "previousYearQuestions.json"),
      "previousYearQuestions.json",
      []
    ),
    sources: readStaticDbFile(path.join(DB_DIR, "sources.json"), "sources.json", []),
    contentAudit: readStaticDbFile(path.join(DB_DIR, "contentAudit.json"), "contentAudit.json", []),
  };
  return staticCache;
}

function invalidateStaticCache() {
  staticCache = null;
}

function getRuntimePath(name) {
  return path.join(RUNTIME_DIR, `${name}.json`);
}

function ensureRuntimeSeeded() {
  fs.mkdirSync(RUNTIME_DIR, { recursive: true });
  const usersPath = getRuntimePath("users");
  if (!fs.existsSync(usersPath)) {
    // Synchronous bcrypt via async-safe precomputed or lazy init; use simple async seed separately
    writeJsonAtomic(usersPath, []);
  }
  for (const col of ["examAttempts", "bookmarks", "revisionRecords", "userProgress"]) {
    const p = getRuntimePath(col);
    if (!fs.existsSync(p)) writeJsonAtomic(p, []);
  }
}

async function ensureDefaultUsersLocal() {
  ensureRuntimeSeeded();
  const usersPath = getRuntimePath("users");
  const users = readJsonSafe(usersPath, []);
  if (users.length === 0) {
    const today = new Date().toISOString().slice(0, 10);
    const learnerHash = await hashPassword("learner123");
    const adminHash = await hashPassword("admin123");
    const seeded = [
      {
        userId: "user-demo-learner",
        name: "Demo Candidate",
        email: "learner@bdvocab.app",
        passwordHash: learnerHash,
        role: "learner",
        studyStreak: 1,
        lastActiveDate: today,
        preferences: { theme: "light", dailyGoalWords: 20, showAdditionalEnrichment: true },
        createdAt: new Date().toISOString(),
      },
      {
        userId: "user-admin",
        name: "Platform Admin",
        email: "admin@bdvocab.app",
        passwordHash: adminHash,
        role: "admin",
        studyStreak: 1,
        lastActiveDate: today,
        preferences: { theme: "light", dailyGoalWords: 20, showAdditionalEnrichment: true },
        createdAt: new Date().toISOString(),
      },
    ];
    writeJsonAtomic(usersPath, seeded);

    const progPath = getRuntimePath("userProgress");
    const prog = readJsonSafe(progPath, []);
    if (!prog.some((p) => p.userId === "user-demo-learner")) {
      prog.push({
        userId: "user-demo-learner",
        completedBatchIds: [],
        completedChapterIds: [],
        streakDays: 1,
        lastStudyDate: today,
        studyDates: [today],
        pyqsPracticedIds: [],
        pyqsCorrectIds: [],
        totalWordsLearned: 0,
        totalExamsAttempted: 0,
        averageExamScore: 0,
        overallAccuracy: 0,
      });
      writeJsonAtomic(progPath, prog);
    }
    return seeded;
  }
  return users;
}

function normalizeStr(s) {
  return String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
}

// =====================================================================
// AUTH & USER OPERATIONS
// =====================================================================

export async function findUserByEmail(email) {
  const normEmail = String(email || "").toLowerCase().trim();
  const mongo = await connectMongoIfConfigured();
  if (mongo) {
    return User.findOne({ email: normEmail }).lean();
  }
  const users = await ensureDefaultUsersLocal();
  return users.find((u) => u.email === normEmail) || null;
}

export async function findUserById(userId) {
  const mongo = await connectMongoIfConfigured();
  if (mongo) {
    return User.findOne({ userId }).lean();
  }
  const users = await ensureDefaultUsersLocal();
  return users.find((u) => u.userId === userId) || null;
}

export async function createUserAccount({ name, email, passwordHash }) {
  const normEmail = String(email || "").toLowerCase().trim();
  const userId = `user-${crypto.randomUUID().slice(0, 8)}`;
  const today = new Date().toISOString().slice(0, 10);
  const userDoc = {
    userId,
    name: String(name || "").trim(),
    email: normEmail,
    passwordHash,
    role: "learner",
    studyStreak: 1,
    lastActiveDate: today,
    preferences: { theme: "light", dailyGoalWords: 20, showAdditionalEnrichment: true },
    createdAt: new Date().toISOString(),
  };

  const mongo = await connectMongoIfConfigured();
  if (mongo) {
    await User.create(userDoc);
    await UserProgress.create({ userId, streakDays: 1, lastStudyDate: today, studyDates: [today] });
    return userDoc;
  }

  const users = await ensureDefaultUsersLocal();
  if (users.some((u) => u.email === normEmail)) {
    throw new Error("Email is already registered");
  }
  users.push(userDoc);
  writeJsonAtomic(getRuntimePath("users"), users);

  const prog = readJsonSafe(getRuntimePath("userProgress"), []);
  prog.push({
    userId,
    completedBatchIds: [],
    completedChapterIds: [],
    streakDays: 1,
    lastStudyDate: today,
    studyDates: [today],
    pyqsPracticedIds: [],
    pyqsCorrectIds: [],
    totalWordsLearned: 0,
    totalExamsAttempted: 0,
    averageExamScore: 0,
    overallAccuracy: 0,
  });
  writeJsonAtomic(getRuntimePath("userProgress"), prog);
  return userDoc;
}

// =====================================================================
// READ-HEAVY CATALOG DATA (Books, Chapters, Vocab, Questions, PYQs)
// =====================================================================

async function getCollection(name) {
  const mongo = await connectMongoIfConfigured();
  const db = loadStaticDb();
  if (!mongo) {
    if (name in db) return db[name];
    ensureRuntimeSeeded();
    return readJsonSafe(getRuntimePath(name), []);
  }
  const models = {
    books: Book,
    chapters: Chapter,
    vocabulary: Vocabulary,
    batches: VocabularyBatch,
    examinations: Examination,
    questions: Question,
    previousYearQuestions: PreviousYearQuestion,
    sources: Source,
    contentAudit: ContentAudit,
    examAttempts: ExamAttempt,
    bookmarks: Bookmark,
    revisionRecords: RevisionRecord,
    userProgress: UserProgress,
  };
  return models[name].find().lean();
}

export async function getBooks() {
  return getCollection("books");
}

export async function createBookRecord(bookPayload) {
  const mongo = await connectMongoIfConfigured();
  if (mongo) {
    const doc = await Book.create(bookPayload);
    return doc.toObject();
  }
  const db = loadStaticDb();
  db.books.push(bookPayload);
  writeJsonAtomic(path.join(DB_OVERLAY_DIR, "books.json"), db.books);
  invalidateStaticCache();
  return bookPayload;
}

export async function getChaptersOverview(userId = "user-demo-learner") {
  const [chapters, batches, progressList, attempts, revRecords] = await Promise.all([
    getCollection("chapters"),
    getCollection("batches"),
    getCollection("userProgress"),
    getCollection("examAttempts"),
    getCollection("revisionRecords"),
  ]);

  const userProg = progressList.find((p) => p.userId === userId) || { completedBatchIds: [] };
  const userAttempts = attempts.filter((a) => a.userId === userId);
  const userRevs = revRecords.filter((r) => r.userId === userId);
  const learnedSet = new Set(userRevs.filter((r) => r.status === "learned").map((r) => r.vocabContentId));

  const sorted = [...chapters].sort((a, b) => a.sequence - b.sequence);
  return sorted.map((ch) => {
    const chBatches = batches
      .filter((b) => b.chapterId === ch.chapterId)
      .sort((a, b) => a.batchNumber - b.batchNumber)
      .map((b) => {
        const bAttempts = userAttempts.filter((a) => a.batchId === b.batchId);
        const bestScore = bAttempts.reduce((m, a) => Math.max(m, a.obtainedMarks || 0), 0);
        const passed = (userProg.completedBatchIds || []).includes(b.batchId);
        const learnedInBatch = (b.wordIds || []).filter((id) => learnedSet.has(id)).length;
        return {
          ...b,
          passed,
          attemptsCount: bAttempts.length,
          bestScore,
          learnedInBatch,
        };
      });

    const completedBatchesCount = chBatches.filter((b) => b.passed).length;
    return {
      ...ch,
      batchesCount: chBatches.length,
      completedBatchesCount,
      batches: chBatches,
    };
  });
}

export async function getChapterDetail(chapterId, userId = "user-demo-learner", page = 1, limit = 40) {
  const chapters = await getChaptersOverview(userId);
  const chapter = chapters.find((c) => c.chapterId === chapterId);
  if (!chapter) return null;

  if (chapter.partType === "questions_solutions") {
    const allQs = await getCollection("questions");
    const chQs = allQs
      .filter((q) => q.chapterId === chapterId)
      .sort((a, b) => a.sequenceIndex - b.sequenceIndex);
    const total = chQs.length;
    const start = (page - 1) * limit;
    return {
      chapter,
      questions: chQs.slice(start, start + limit),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  const allVocab = await getCollection("vocabulary");
  const revRecords = (await getCollection("revisionRecords")).filter((r) => r.userId === userId);
  const bookmarks = (await getCollection("bookmarks")).filter((b) => b.userId === userId);
  const revById = new Map(revRecords.map((r) => [r.vocabContentId, r]));
  const bmSet = new Set(bookmarks.map((b) => b.vocabContentId));

  const chVocab = allVocab
    .filter((v) => v.chapterId === chapterId)
    .sort((a, b) => a.sequenceIndex - b.sequenceIndex)
    .map((v) => ({
      ...v,
      userStatus: revById.get(v.contentId)?.status || "unseen",
      isBookmarked: bmSet.has(v.contentId),
    }));

  const total = chVocab.length;
  const start = (page - 1) * limit;
  return {
    chapter,
    words: chVocab.slice(start, start + limit),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getVocabDetail(contentId, userId = "user-demo-learner") {
  const [allVocab, allPyqs, allQuestions, revRecords, bookmarks] = await Promise.all([
    getCollection("vocabulary"),
    getCollection("previousYearQuestions"),
    getCollection("questions"),
    getCollection("revisionRecords"),
    getCollection("bookmarks"),
  ]);

  const entry = allVocab.find((v) => v.contentId === contentId);
  if (!entry) return null;

  const pyqMap = new Map(allPyqs.map((p) => [p.pyqId, p]));
  const qMap = new Map(allQuestions.map((q) => [q.questionId, q]));

  const connectedPyqs = (entry.linkedPyqIds || []).map((id) => pyqMap.get(id)).filter(Boolean);
  const connectedBookQuestions = (entry.linkedBookQuestionIds || [])
    .map((id) => qMap.get(id))
    .filter(Boolean);

  const userRev = revRecords.find((r) => r.userId === userId && r.vocabContentId === contentId) || null;
  const isBookmarked = bookmarks.some((b) => b.userId === userId && b.vocabContentId === contentId);

  return {
    entry,
    connectedPyqs,
    connectedBookQuestions,
    userRevision: userRev,
    isBookmarked,
  };
}

export async function getBatchWithWords(batchId, userId = "user-demo-learner") {
  const [batches, exams, allVocab, allPyqs, revRecords, bookmarks, attempts, progressList] =
    await Promise.all([
      getCollection("batches"),
      getCollection("examinations"),
      getCollection("vocabulary"),
      getCollection("previousYearQuestions"),
      getCollection("revisionRecords"),
      getCollection("bookmarks"),
      getCollection("examAttempts"),
      getCollection("userProgress"),
    ]);

  const batch = batches.find((b) => b.batchId === batchId);
  if (!batch) return null;

  const exam = exams.find((e) => e.batchId === batchId) || null;
  const vocabMap = new Map(allVocab.map((v) => [v.contentId, v]));
  const pyqMap = new Map(allPyqs.map((p) => [p.pyqId, p]));
  const userRevs = new Map(
    revRecords.filter((r) => r.userId === userId).map((r) => [r.vocabContentId, r])
  );
  const bmSet = new Set(
    bookmarks.filter((b) => b.userId === userId).map((b) => b.vocabContentId)
  );

  const words = (batch.wordIds || [])
    .map((id) => vocabMap.get(id))
    .filter(Boolean)
    .map((v) => ({
      ...v,
      userStatus: userRevs.get(v.contentId)?.status || "unseen",
      isBookmarked: bmSet.has(v.contentId),
      connectedPyqs: (v.linkedPyqIds || []).map((pid) => pyqMap.get(pid)).filter(Boolean),
    }));

  const userProg = progressList.find((p) => p.userId === userId) || { completedBatchIds: [] };
  const batchAttempts = attempts
    .filter((a) => a.userId === userId && a.batchId === batchId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return {
    batch,
    exam,
    words,
    passed: (userProg.completedBatchIds || []).includes(batchId),
    attempts: batchAttempts,
    poolWords: allVocab.filter((v) => v.chapterId === batch.chapterId).slice(0, 60),
  };
}

export async function getBookQuestions({ chapterId, examIndex, search, page = 1, limit = 25 }) {
  const [questions, chapters] = await Promise.all([
    getCollection("questions"),
    getCollection("chapters"),
  ]);

  let filtered = [...questions].sort((a, b) => a.sequenceIndex - b.sequenceIndex);
  if (chapterId) filtered = filtered.filter((q) => q.chapterId === chapterId);
  if (examIndex) filtered = filtered.filter((q) => q.examIndex === examIndex);
  if (search) {
    const s = normalizeStr(search);
    filtered = filtered.filter(
      (q) =>
        normalizeStr(q.prompt).includes(s) ||
        normalizeStr(q.targetWord).includes(s) ||
        normalizeStr(q.originalExamHeading).includes(s) ||
        normalizeStr(q.solutionExplanation).includes(s) ||
        (q.solutionTable || []).some(
          (r) => normalizeStr(r.word).includes(s) || normalizeStr(r.meaning).includes(s)
        )
    );
  }

  const total = filtered.length;
  const start = (page - 1) * limit;
  const p2Chapters = chapters.filter((c) => c.partType === "questions_solutions");

  return {
    questions: filtered.slice(start, start + limit),
    chapters: p2Chapters,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getPyqs({
  category,
  subCategory,
  gradeLevel,
  verificationStatus,
  yearFrom,
  onlyRecent,
  isFromOriginalBook,
  search,
  page = 1,
  limit = 25,
}) {
  const [pyqs, sources] = await Promise.all([
    getCollection("previousYearQuestions"),
    getCollection("sources"),
  ]);
  const sourceMap = new Map(sources.map((s) => [s.sourceId, s]));

  let filtered = [...pyqs];
  if (category && category !== "all") {
    filtered = filtered.filter((p) => p.category === category);
  }
  if (subCategory && subCategory !== "all") {
    filtered = filtered.filter((p) => p.subCategory === subCategory);
  }
  if (gradeLevel && gradeLevel !== "all") {
    filtered = filtered.filter((p) => p.gradeLevel === gradeLevel);
  }
  if (verificationStatus && verificationStatus !== "all") {
    filtered = filtered.filter((p) => p.verificationStatus === verificationStatus);
  }
  if (onlyRecent === "true" || onlyRecent === true) {
    filtered = filtered.filter((p) => (p.examYear || 0) >= 2020);
  } else if (yearFrom) {
    filtered = filtered.filter((p) => (p.examYear || 0) >= Number(yearFrom));
  }
  if (isFromOriginalBook === "true") {
    filtered = filtered.filter((p) => p.isFromOriginalBook);
  } else if (isFromOriginalBook === "false") {
    filtered = filtered.filter((p) => !p.isFromOriginalBook);
  }
  if (search) {
    const s = normalizeStr(search);
    filtered = filtered.filter(
      (p) =>
        normalizeStr(p.vocabularyWord).includes(s) ||
        normalizeStr(p.prompt).includes(s) ||
        normalizeStr(p.examName).includes(s) ||
        normalizeStr(p.organization).includes(s) ||
        String(p.examYear || "").includes(s) ||
        (p.synonyms || []).some((syn) => normalizeStr(syn).includes(s)) ||
        (p.antonyms || []).some((ant) => normalizeStr(ant).includes(s))
    );
  }

  // Sort external 2020-2026 questions first by year desc, then book questions
  filtered.sort((a, b) => (b.examYear || 0) - (a.examYear || 0));

  const total = filtered.length;
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit).map((p) => ({
    ...p,
    sourceMeta: sourceMap.get(p.sourceId) || null,
  }));

  const stats = {
    totalAll: pyqs.length,
    verifiedCount: pyqs.filter((p) => p.verificationStatus === "verified").length,
    unverifiedCount: pyqs.filter((p) => p.verificationStatus === "unverified").length,
    modelCount: pyqs.filter((p) => p.verificationStatus === "model").length,
    recent2020Plus: pyqs.filter((p) => (p.examYear || 0) >= 2020 && p.verificationStatus !== "model").length,
  };

  return {
    items,
    stats,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function recordPyqPractice(userId, pyqId, isCorrect) {
  const mongo = await connectMongoIfConfigured();
  const today = new Date().toISOString().slice(0, 10);

  if (mongo) {
    const update = {
      $addToSet: { pyqsPracticedIds: pyqId, studyDates: today },
      $set: { lastStudyDate: today },
    };
    if (isCorrect) update.$addToSet.pyqsCorrectIds = pyqId;
    await UserProgress.updateOne({ userId }, update, { upsert: true });
    return { ok: true };
  }

  ensureRuntimeSeeded();
  const progPath = getRuntimePath("userProgress");
  const all = readJsonSafe(progPath, []);
  let prog = all.find((p) => p.userId === userId);
  if (!prog) {
    prog = {
      userId,
      completedBatchIds: [],
      completedChapterIds: [],
      streakDays: 1,
      lastStudyDate: today,
      studyDates: [today],
      pyqsPracticedIds: [],
      pyqsCorrectIds: [],
      totalWordsLearned: 0,
      totalExamsAttempted: 0,
      averageExamScore: 0,
      overallAccuracy: 0,
    };
    all.push(prog);
  }
  if (!prog.pyqsPracticedIds.includes(pyqId)) prog.pyqsPracticedIds.push(pyqId);
  if (isCorrect && !prog.pyqsCorrectIds.includes(pyqId)) prog.pyqsCorrectIds.push(pyqId);
  if (!prog.studyDates.includes(today)) {
    prog.studyDates.push(today);
    prog.streakDays = prog.studyDates.length;
  }
  prog.lastStudyDate = today;
  writeJsonAtomic(progPath, all);
  return { ok: true };
}

// =====================================================================
// GLOBAL SEARCH & MULTI-FACET FILTER
// =====================================================================

export async function globalSearch({
  q = "",
  chapterId = "all",
  filter = "all",
  userId = "user-demo-learner",
  page = 1,
  limit = 25,
}) {
  const [allVocab, allPyqs, revRecords] = await Promise.all([
    getCollection("vocabulary"),
    getCollection("previousYearQuestions"),
    getCollection("revisionRecords"),
  ]);

  const pyqMap = new Map(allPyqs.map((p) => [p.pyqId, p]));
  const userRevMap = new Map(
    revRecords.filter((r) => r.userId === userId).map((r) => [r.vocabContentId, r])
  );

  const term = normalizeStr(q);

  let vocabMatches = allVocab.map((v) => {
    const linked = (v.linkedPyqIds || []).map((id) => pyqMap.get(id)).filter(Boolean);
    const rev = userRevMap.get(v.contentId);
    return {
      ...v,
      userStatus: rev?.status || "unseen",
      _linkedPyqs: linked,
    };
  });

  if (chapterId && chapterId !== "all") {
    vocabMatches = vocabMatches.filter((v) => v.chapterId === chapterId);
  }

  // Facet filters
  if (filter === "govt_job") {
    vocabMatches = vocabMatches.filter((v) =>
      v._linkedPyqs.some((p) => p.category === "govt_job")
    );
  } else if (filter === "govt_bank") {
    vocabMatches = vocabMatches.filter(
      (v) =>
        v.originalContent?.bankType === "govt_bank" ||
        v._linkedPyqs.some((p) => p.category === "govt_bank")
    );
  } else if (filter === "private_bank") {
    vocabMatches = vocabMatches.filter(
      (v) =>
        v.originalContent?.bankType === "private_bank" ||
        v._linkedPyqs.some((p) => p.category === "private_bank")
    );
  } else if (filter === "bcs") {
    vocabMatches = vocabMatches.filter((v) => v._linkedPyqs.some((p) => p.subCategory === "bcs"));
  } else if (filter === "9th_grade") {
    vocabMatches = vocabMatches.filter((v) =>
      v._linkedPyqs.some((p) => p.gradeLevel === "9th_grade")
    );
  } else if (filter === "10th_grade") {
    vocabMatches = vocabMatches.filter((v) =>
      v._linkedPyqs.some((p) => p.gradeLevel === "10th_grade")
    );
  } else if (filter === "recent") {
    vocabMatches = vocabMatches.filter((v) =>
      v._linkedPyqs.some((p) => (p.examYear || 0) >= 2020)
    );
  } else if (filter === "verified") {
    vocabMatches = vocabMatches.filter((v) =>
      v._linkedPyqs.some((p) => p.verificationStatus === "verified")
    );
  } else if (filter === "unverified") {
    vocabMatches = vocabMatches.filter((v) =>
      v._linkedPyqs.some((p) => p.verificationStatus === "unverified")
    );
  } else if (filter === "has_synonyms") {
    vocabMatches = vocabMatches.filter(
      (v) =>
        (v.originalContent?.synonymsFromBook?.length || 0) + (v.enrichment?.synonyms?.length || 0) > 0
    );
  } else if (filter === "has_antonyms") {
    vocabMatches = vocabMatches.filter(
      (v) =>
        (v.originalContent?.antonymsFromBook?.length || 0) + (v.enrichment?.antonyms?.length || 0) > 0
    );
  } else if (filter === "difficult") {
    vocabMatches = vocabMatches.filter(
      (v) => v.userStatus === "difficult" || v.enrichment?.difficulty === "hard"
    );
  }

  if (term) {
    vocabMatches = vocabMatches.filter((v) => {
      const oc = v.originalContent || {};
      const en = v.enrichment || {};
      const allSyns = [...(oc.synonymsFromBook || []), ...(en.synonyms || [])];
      const allAnts = [...(oc.antonymsFromBook || []), ...(en.antonyms || [])];
      return (
        normalizeStr(v.headword).includes(term) ||
        normalizeStr(oc.bengaliMeaning).includes(term) ||
        normalizeStr(en.bengaliMeaningClean).includes(term) ||
        normalizeStr(en.englishDefinition).includes(term) ||
        normalizeStr(oc.originalExamHeading).includes(term) ||
        normalizeStr(oc.organization).includes(term) ||
        String(oc.examYear || "").includes(term) ||
        allSyns.some((s) => normalizeStr(s).includes(term)) ||
        allAnts.some((a) => normalizeStr(a).includes(term)) ||
        (en.topicTags || []).some((t) => normalizeStr(t).includes(term)) ||
        v._linkedPyqs.some(
          (p) =>
            normalizeStr(p.examName).includes(term) ||
            normalizeStr(p.organization).includes(term) ||
            String(p.examYear || "").includes(term)
        )
      );
    });
  }

  const totalVocab = vocabMatches.length;
  const start = (page - 1) * limit;
  const pagedVocab = vocabMatches.slice(start, start + limit).map(({ _linkedPyqs, ...rest }) => ({
    ...rest,
    linkedPyqCount: _linkedPyqs.length,
  }));

  // Also search PYQs matching query/filter for combined visibility
  let pyqResults = allPyqs;
  if (filter === "govt_job") pyqResults = pyqResults.filter((p) => p.category === "govt_job");
  else if (filter === "govt_bank") pyqResults = pyqResults.filter((p) => p.category === "govt_bank");
  else if (filter === "private_bank") pyqResults = pyqResults.filter((p) => p.category === "private_bank");
  else if (filter === "bcs") pyqResults = pyqResults.filter((p) => p.subCategory === "bcs");
  else if (filter === "9th_grade") pyqResults = pyqResults.filter((p) => p.gradeLevel === "9th_grade");
  else if (filter === "10th_grade") pyqResults = pyqResults.filter((p) => p.gradeLevel === "10th_grade");
  else if (filter === "recent") pyqResults = pyqResults.filter((p) => (p.examYear || 0) >= 2020);
  else if (filter === "verified") pyqResults = pyqResults.filter((p) => p.verificationStatus === "verified");
  else if (filter === "unverified") pyqResults = pyqResults.filter((p) => p.verificationStatus === "unverified");

  if (term) {
    pyqResults = pyqResults.filter(
      (p) =>
        normalizeStr(p.vocabularyWord).includes(term) ||
        normalizeStr(p.prompt).includes(term) ||
        normalizeStr(p.examName).includes(term) ||
        normalizeStr(p.organization).includes(term) ||
        String(p.examYear || "").includes(term) ||
        (p.synonyms || []).some((s) => normalizeStr(s).includes(term)) ||
        (p.antonyms || []).some((a) => normalizeStr(a).includes(term))
    );
  }

  return {
    vocabResults: pagedVocab,
    pyqResults: pyqResults.slice(0, 20),
    totalPyqMatches: pyqResults.length,
    pagination: { page, limit, total: totalVocab, totalPages: Math.max(1, Math.ceil(totalVocab / limit)) },
  };
}

// =====================================================================
// EXAMS, SM-2 REVISION, BOOKMARKS & USER PROGRESS
// =====================================================================

export async function saveExamAttemptAndProgress({
  userId,
  batchId,
  examId,
  chapterId,
  questionsSnapshot,
  answers,
  timeTakenSeconds,
}) {
  let correctCount = 0;
  const missedWordIds = [];

  for (const q of questionsSnapshot) {
    const userAns = String(answers?.[q.qid] || "").trim().toLowerCase();
    const expected = String(q.correctAnswer || "").trim().toLowerCase();
    if (userAns && userAns === expected) {
      correctCount += 1;
    } else if (q.vocabContentId && !missedWordIds.includes(q.vocabContentId)) {
      missedWordIds.push(q.vocabContentId);
    }
  }

  const totalMarks = questionsSnapshot.length || 10;
  const incorrectCount = totalMarks - correctCount;
  const accuracyPercent = Math.round((correctCount / totalMarks) * 100);
  const passed = correctCount >= 6;
  const attemptId = `att-${crypto.randomUUID().slice(0, 10)}`;
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);

  const attemptDoc = {
    attemptId,
    userId,
    batchId,
    examId,
    chapterId,
    questionsSnapshot,
    answers,
    obtainedMarks: correctCount,
    totalMarks,
    correctCount,
    incorrectCount,
    accuracyPercent,
    timeTakenSeconds: Number(timeTakenSeconds) || 0,
    passed,
    missedWordIds,
    createdAt: nowIso,
  };

  const [chapters, batches] = await Promise.all([
    getCollection("chapters"),
    getCollection("batches"),
  ]);

  const mongo = await connectMongoIfConfigured();
  if (mongo) {
    await ExamAttempt.create(attemptDoc);

    // Auto-queue missed words in SM-2 RevisionRecords
    for (const vid of missedWordIds) {
      const prev = await RevisionRecord.findOne({ userId, vocabContentId: vid }).lean();
      const sm2 = calculateSM2(prev || {}, 0, "exam_mistake");
      await RevisionRecord.updateOne(
        { userId, vocabContentId: vid },
        {
          $setOnInsert: { recordId: `rev-${crypto.randomUUID().slice(0, 10)}`, userId, vocabContentId: vid },
          $set: {
            status: sm2.status,
            easinessFactor: sm2.easinessFactor,
            intervalDays: sm2.intervalDays,
            repetitions: sm2.repetitions,
            nextReviewDate: sm2.nextReviewDate,
            incorrectCount: sm2.incorrectCount,
            correctCount: sm2.correctCount,
            lastReviewedAt: sm2.lastReviewedAt,
          },
          $push: { reviewHistory: sm2.historyItem },
        },
        { upsert: true }
      );
    }

    const allUserAttempts = await ExamAttempt.find({ userId }).lean();
    const totalExams = allUserAttempts.length;
    const avgScore =
      Math.round((allUserAttempts.reduce((s, a) => s + a.obtainedMarks, 0) / totalExams) * 10) / 10;
    const avgAcc = Math.round(allUserAttempts.reduce((s, a) => s + a.accuracyPercent, 0) / totalExams);
    const learnedCount = await RevisionRecord.countDocuments({ userId, status: "learned" });

    const prevProg = (await UserProgress.findOne({ userId }).lean()) || { completedBatchIds: [] };
    const completedBatchSet = new Set(prevProg.completedBatchIds || []);
    if (passed) completedBatchSet.add(batchId);

    const completedChapters = chapters
      .filter((ch) => {
        const chBatches = batches.filter((b) => b.chapterId === ch.chapterId);
        return chBatches.length > 0 && chBatches.every((b) => completedBatchSet.has(b.batchId));
      })
      .map((c) => c.chapterId);

    await UserProgress.updateOne(
      { userId },
      {
        $addToSet: { studyDates: today },
        $set: {
          completedBatchIds: Array.from(completedBatchSet),
          completedChapterIds: completedChapters,
          lastStudyDate: today,
          totalWordsLearned: learnedCount,
          totalExamsAttempted: totalExams,
          averageExamScore: avgScore,
          overallAccuracy: avgAcc,
        },
      },
      { upsert: true }
    );

    return attemptDoc;
  }

  // Local JSON persistence
  ensureRuntimeSeeded();
  const attemptsPath = getRuntimePath("examAttempts");
  const allAttempts = readJsonSafe(attemptsPath, []);
  allAttempts.push(attemptDoc);
  writeJsonAtomic(attemptsPath, allAttempts);

  const revPath = getRuntimePath("revisionRecords");
  const allRevs = readJsonSafe(revPath, []);
  for (const vid of missedWordIds) {
    const idx = allRevs.findIndex((r) => r.userId === userId && r.vocabContentId === vid);
    const prev = idx >= 0 ? allRevs[idx] : { recordId: `rev-${crypto.randomUUID().slice(0, 10)}`, userId, vocabContentId: vid, reviewHistory: [] };
    const sm2 = calculateSM2(prev, 0, "exam_mistake");
    const updated = {
      ...prev,
      status: sm2.status,
      easinessFactor: sm2.easinessFactor,
      intervalDays: sm2.intervalDays,
      repetitions: sm2.repetitions,
      nextReviewDate: sm2.nextReviewDate,
      incorrectCount: sm2.incorrectCount,
      correctCount: sm2.correctCount,
      lastReviewedAt: sm2.lastReviewedAt,
      reviewHistory: [...(prev.reviewHistory || []), sm2.historyItem],
    };
    if (idx >= 0) allRevs[idx] = updated;
    else allRevs.push(updated);
  }
  writeJsonAtomic(revPath, allRevs);

  const progPath = getRuntimePath("userProgress");
  const allProgs = readJsonSafe(progPath, []);
  let pIdx = allProgs.findIndex((p) => p.userId === userId);
  if (pIdx < 0) {
    allProgs.push({
      userId,
      completedBatchIds: [],
      completedChapterIds: [],
      streakDays: 1,
      lastStudyDate: today,
      studyDates: [today],
      pyqsPracticedIds: [],
      pyqsCorrectIds: [],
      totalWordsLearned: 0,
      totalExamsAttempted: 0,
      averageExamScore: 0,
      overallAccuracy: 0,
    });
    pIdx = allProgs.length - 1;
  }
  const prog = allProgs[pIdx];
  const completedSet = new Set(prog.completedBatchIds || []);
  if (passed) completedSet.add(batchId);
  prog.completedBatchIds = Array.from(completedSet);
  prog.completedChapterIds = chapters
    .filter((ch) => {
      const chBatches = batches.filter((b) => b.chapterId === ch.chapterId);
      return chBatches.length > 0 && chBatches.every((b) => completedSet.has(b.batchId));
    })
    .map((c) => c.chapterId);

  if (!prog.studyDates.includes(today)) prog.studyDates.push(today);
  prog.streakDays = prog.studyDates.length;
  prog.lastStudyDate = today;

  const userAtts = allAttempts.filter((a) => a.userId === userId);
  prog.totalExamsAttempted = userAtts.length;
  prog.averageExamScore =
    Math.round((userAtts.reduce((s, a) => s + a.obtainedMarks, 0) / userAtts.length) * 10) / 10;
  prog.overallAccuracy = Math.round(
    userAtts.reduce((s, a) => s + a.accuracyPercent, 0) / userAtts.length
  );
  prog.totalWordsLearned = allRevs.filter((r) => r.userId === userId && r.status === "learned").length;

  writeJsonAtomic(progPath, allProgs);
  return attemptDoc;
}

export async function getExamAttempts(userId, batchId = null) {
  const attempts = await getCollection("examAttempts");
  return attempts
    .filter((a) => a.userId === userId && (!batchId || a.batchId === batchId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function setWordLearningStatus(userId, vocabContentId, status) {
  const qualityMap = { learned: 4, need_revision: 3, difficult: 2 };
  const quality = qualityMap[status] ?? 4;
  return submitSm2Review(userId, vocabContentId, quality, "learning_status", status);
}

export async function submitSm2Review(userId, vocabContentId, quality, source = "revision", explicitStatus = null) {
  const mongo = await connectMongoIfConfigured();
  const today = new Date().toISOString().slice(0, 10);

  if (mongo) {
    const prev = await RevisionRecord.findOne({ userId, vocabContentId }).lean();
    const sm2 = calculateSM2(prev || {}, quality, source);
    const finalStatus = explicitStatus || sm2.status;
    await RevisionRecord.updateOne(
      { userId, vocabContentId },
      {
        $setOnInsert: { recordId: `rev-${crypto.randomUUID().slice(0, 10)}`, userId, vocabContentId },
        $set: {
          status: finalStatus,
          easinessFactor: sm2.easinessFactor,
          intervalDays: sm2.intervalDays,
          repetitions: sm2.repetitions,
          nextReviewDate: sm2.nextReviewDate,
          incorrectCount: sm2.incorrectCount,
          correctCount: sm2.correctCount,
          lastReviewedAt: sm2.lastReviewedAt,
        },
        $push: { reviewHistory: sm2.historyItem },
      },
      { upsert: true }
    );
    const learnedCount = await RevisionRecord.countDocuments({ userId, status: "learned" });
    await UserProgress.updateOne(
      { userId },
      { $addToSet: { studyDates: today }, $set: { lastStudyDate: today, totalWordsLearned: learnedCount } },
      { upsert: true }
    );
    return { ...sm2, status: finalStatus };
  }

  ensureRuntimeSeeded();
  const revPath = getRuntimePath("revisionRecords");
  const allRevs = readJsonSafe(revPath, []);
  const idx = allRevs.findIndex((r) => r.userId === userId && r.vocabContentId === vocabContentId);
  const prev =
    idx >= 0
      ? allRevs[idx]
      : { recordId: `rev-${crypto.randomUUID().slice(0, 10)}`, userId, vocabContentId, reviewHistory: [] };
  const sm2 = calculateSM2(prev, quality, source);
  const finalStatus = explicitStatus || sm2.status;
  const updated = {
    ...prev,
    status: finalStatus,
    easinessFactor: sm2.easinessFactor,
    intervalDays: sm2.intervalDays,
    repetitions: sm2.repetitions,
    nextReviewDate: sm2.nextReviewDate,
    incorrectCount: sm2.incorrectCount,
    correctCount: sm2.correctCount,
    lastReviewedAt: sm2.lastReviewedAt,
    reviewHistory: [...(prev.reviewHistory || []), sm2.historyItem],
  };
  if (idx >= 0) allRevs[idx] = updated;
  else allRevs.push(updated);
  writeJsonAtomic(revPath, allRevs);

  const progPath = getRuntimePath("userProgress");
  const allProgs = readJsonSafe(progPath, []);
  let prog = allProgs.find((p) => p.userId === userId);
  if (!prog) {
    prog = {
      userId,
      completedBatchIds: [],
      completedChapterIds: [],
      streakDays: 1,
      lastStudyDate: today,
      studyDates: [today],
      pyqsPracticedIds: [],
      pyqsCorrectIds: [],
      totalWordsLearned: 0,
      totalExamsAttempted: 0,
      averageExamScore: 0,
      overallAccuracy: 0,
    };
    allProgs.push(prog);
  }
  if (!prog.studyDates.includes(today)) prog.studyDates.push(today);
  prog.streakDays = prog.studyDates.length;
  prog.lastStudyDate = today;
  prog.totalWordsLearned = allRevs.filter((r) => r.userId === userId && r.status === "learned").length;
  writeJsonAtomic(progPath, allProgs);
  return updated;
}

export async function toggleBookmark(userId, vocabContentId, action = "toggle", note = "") {
  const mongo = await connectMongoIfConfigured();
  if (mongo) {
    const existing = await Bookmark.findOne({ userId, vocabContentId }).lean();
    if (action === "remove" || (action === "toggle" && existing)) {
      await Bookmark.deleteOne({ userId, vocabContentId });
      return { bookmarked: false };
    }
    await Bookmark.updateOne(
      { userId, vocabContentId },
      { $setOnInsert: { bookmarkId: `bm-${crypto.randomUUID().slice(0, 8)}`, userId, vocabContentId }, $set: { note } },
      { upsert: true }
    );
    return { bookmarked: true };
  }

  ensureRuntimeSeeded();
  const bmPath = getRuntimePath("bookmarks");
  const all = readJsonSafe(bmPath, []);
  const idx = all.findIndex((b) => b.userId === userId && b.vocabContentId === vocabContentId);
  if (action === "remove" || (action === "toggle" && idx >= 0)) {
    if (idx >= 0) all.splice(idx, 1);
    writeJsonAtomic(bmPath, all);
    return { bookmarked: false };
  }
  if (idx < 0) {
    all.push({
      bookmarkId: `bm-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      vocabContentId,
      note,
      createdAt: new Date().toISOString(),
    });
  } else {
    all[idx].note = note;
  }
  writeJsonAtomic(bmPath, all);
  return { bookmarked: true };
}

export async function getRevisionHub(userId = "user-demo-learner") {
  const [allVocab, revRecords, bookmarks, attempts] = await Promise.all([
    getCollection("vocabulary"),
    getCollection("revisionRecords"),
    getCollection("bookmarks"),
    getCollection("examAttempts"),
  ]);

  const vocabMap = new Map(allVocab.map((v) => [v.contentId, v]));
  const userRevs = revRecords.filter((r) => r.userId === userId);
  const userBookmarks = bookmarks.filter((b) => b.userId === userId);
  const userAttempts = attempts
    .filter((a) => a.userId === userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const now = new Date();
  const dueToday = userRevs
    .filter((r) => isDueForReview(r, now) || r.status === "need_revision" || r.status === "difficult")
    .sort((a, b) => (b.incorrectCount || 0) - (a.incorrectCount || 0) || (a.easinessFactor || 2.5) - (b.easinessFactor || 2.5))
    .map((r) => ({ ...r, word: vocabMap.get(r.vocabContentId) }))
    .filter((x) => x.word);

  const difficultWords = userRevs
    .filter((r) => r.status === "difficult" || (r.incorrectCount || 0) >= 2)
    .map((r) => ({ ...r, word: vocabMap.get(r.vocabContentId) }))
    .filter((x) => x.word);

  const incorrectAnswers = userRevs
    .filter((r) => (r.incorrectCount || 0) > 0)
    .sort((a, b) => (b.incorrectCount || 0) - (a.incorrectCount || 0))
    .map((r) => ({ ...r, word: vocabMap.get(r.vocabContentId) }))
    .filter((x) => x.word);

  const bookmarkedWords = userBookmarks
    .map((b) => ({ ...b, word: vocabMap.get(b.vocabContentId) }))
    .filter((x) => x.word);

  // Weak vocabulary topics computed from incorrect counts
  const topicErrors = new Map();
  for (const r of incorrectAnswers) {
    const tags = r.word?.enrichment?.topicTags || ["General"];
    for (const t of tags) {
      topicErrors.set(t, (topicErrors.get(t) || 0) + (r.incorrectCount || 1));
    }
  }
  const weakTopics = Array.from(topicErrors.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([topic, mistakes]) => ({ topic, mistakes }));

  const history = userRevs
    .flatMap((r) =>
      (r.reviewHistory || []).map((h) => ({
        ...h,
        vocabContentId: r.vocabContentId,
        headword: vocabMap.get(r.vocabContentId)?.headword || r.vocabContentId,
      }))
    )
    .sort((a, b) => new Date(b.reviewedAt) - new Date(a.reviewedAt))
    .slice(0, 60);

  return {
    dueToday,
    difficultWords,
    incorrectAnswers,
    bookmarkedWords,
    weakTopics,
    history,
    pastAttempts: userAttempts,
  };
}

// =====================================================================
// PERSONALIZED DASHBOARD (All 12 KPIs + Charts)
// =====================================================================

export async function getDashboardData(userId = "user-demo-learner") {
  const [books, chapters, allVocab, batches, revRecords, attempts, progressList, contentAudit] =
    await Promise.all([
      getCollection("books"),
      getChaptersOverview(userId),
      getCollection("vocabulary"),
      getCollection("batches"),
      getCollection("revisionRecords"),
      getCollection("examAttempts"),
      getCollection("userProgress"),
      getCollection("contentAudit"),
    ]);

  const bookVocab = allVocab.filter((v) => !v.isAdditionalExamVocab);
  const bookBatches = batches.filter((b) => !b.isAdditionalExamVocab);
  const userProg = progressList.find((p) => p.userId === userId) || {
    completedBatchIds: [],
    completedChapterIds: [],
    streakDays: 0,
    pyqsPracticedIds: [],
    averageExamScore: 0,
    overallAccuracy: 0,
  };
  const userRevs = revRecords.filter((r) => r.userId === userId);
  const userAttempts = attempts
    .filter((a) => a.userId === userId)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  const wordsLearned = userRevs.filter((r) => r.status === "learned").length;
  const wordsRemaining = Math.max(0, bookVocab.length - wordsLearned);
  const completedChaptersCount = chapters.filter(
    (c) => c.partType === "word_list" && c.batchesCount > 0 && c.completedBatchesCount === c.batchesCount
  ).length;
  const completedBatchesCount = (userProg.completedBatchIds || []).filter((id) =>
    bookBatches.some((b) => b.batchId === id)
  ).length;

  const now = new Date();
  const revisionDueToday = userRevs.filter(
    (r) => isDueForReview(r, now) || r.status === "need_revision" || r.status === "difficult"
  ).length;

  // Weakest topics
  const vocabMap = new Map(allVocab.map((v) => [v.contentId, v]));
  const topicErrors = new Map();
  for (const r of userRevs) {
    if ((r.incorrectCount || 0) > 0 || r.status === "difficult") {
      const w = vocabMap.get(r.vocabContentId);
      const tags = w?.enrichment?.topicTags || ["Bank Exam Core"];
      for (const t of tags) {
        topicErrors.set(t, (topicErrors.get(t) || 0) + (r.incorrectCount || 1));
      }
    }
  }
  const weakestTopics = Array.from(topicErrors.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([topic, count]) => ({ topic, count }));

  // Next recommended incomplete batch
  const completedSet = new Set(userProg.completedBatchIds || []);
  const nextBatch =
    bookBatches.find((b) => !completedSet.has(b.batchId)) || bookBatches[0] || null;

  // Chart data
  const chapterProgressChart = chapters
    .filter((c) => c.partType === "word_list")
    .map((c) => ({
      name: `Ch ${c.sequence}`,
      yearRange: c.yearRange,
      totalWords: c.wordCount,
      batchesTotal: c.batchesCount,
      batchesDone: c.completedBatchesCount,
    }));

  const examTrendChart = userAttempts.slice(-10).map((a, idx) => ({
    attempt: `#${idx + 1}`,
    score: a.obtainedMarks,
    accuracy: a.accuracyPercent,
  }));

  const masteryDonut = [
    { name: "Learned", value: wordsLearned },
    { name: "Need Revision", value: userRevs.filter((r) => r.status === "need_revision").length },
    { name: "Difficult", value: userRevs.filter((r) => r.status === "difficult").length },
    { name: "Unseen", value: Math.max(0, bookVocab.length - userRevs.length) },
  ];

  const verifiedPages = contentAudit.filter((p) => p.verificationStatus === "verified").length;
  const totalPages = contentAudit.length || 59;

  return {
    book: books[0] || null,
    kpis: {
      totalBookWords: bookVocab.length,
      wordsLearned,
      wordsRemaining,
      chaptersCompleted: completedChaptersCount,
      totalWordChapters: chapters.filter((c) => c.partType === "word_list").length,
      batchesCompleted: completedBatchesCount,
      totalBatches: bookBatches.length,
      examsAttempted: userAttempts.length,
      averageExamScore: userProg.averageExamScore || 0,
      overallAccuracy: userProg.overallAccuracy || 0,
      weakestTopics,
      dailyStudyStreak: userProg.streakDays || 0,
      revisionDueToday,
      pyqsPracticed: (userProg.pyqsPracticedIds || []).length,
    },
    nextBatch,
    charts: {
      chapterProgressChart,
      examTrendChart,
      masteryDonut,
    },
    auditSummary: {
      verifiedPages,
      totalPages,
      percentComplete: Math.round((verifiedPages / totalPages) * 100),
    },
  };
}

// =====================================================================
// CONTENT COMPLETENESS AUDIT & ADMIN PANEL OPERATIONS
// =====================================================================

export async function getAuditOverview() {
  const [books, chapters, allVocab, questions, pyqs, contentAudit, sources] = await Promise.all([
    getCollection("books"),
    getCollection("chapters"),
    getCollection("vocabulary"),
    getCollection("questions"),
    getCollection("previousYearQuestions"),
    getCollection("contentAudit"),
    getCollection("sources"),
  ]);

  const bookVocab = allVocab.filter((v) => !v.isAdditionalExamVocab);
  const addVocab = allVocab.filter((v) => v.isAdditionalExamVocab);
  const sortedAudit = [...contentAudit].sort(
    (a, b) => String(a.bookId || "").localeCompare(String(b.bookId || "")) || a.pdfPage - b.pdfPage
  );

  const totalPdfPages = sortedAudit.length;
  const pagesVerified = sortedAudit.filter((p) => p.verificationStatus === "verified").length;
  const pagesPending = totalPdfPages - pagesVerified;
  const totalOriginalWords = sortedAudit.reduce((s, p) => s + (p.expectedWords || 0), 0);
  const totalExtractedWords = bookVocab.length;
  const missingEntries = Math.max(0, totalOriginalWords - totalExtractedWords);
  const totalOriginalQuestions = sortedAudit.reduce((s, p) => s + (p.expectedQuestions || 0), 0);
  const totalExtractedQuestions = questions.length;
  const missingQuestions = Math.max(0, totalOriginalQuestions - totalExtractedQuestions);
  const duplicateVocabCount = bookVocab.filter((v) => (v.duplicateRefs || []).length > 0).length;
  const unverifiedPyqsCount = pyqs.filter((p) => p.verificationStatus === "unverified").length;

  const is100PercentVerified =
    totalPdfPages > 0 &&
    pagesPending === 0 &&
    missingEntries === 0 &&
    missingQuestions === 0;

  return {
    summary: {
      booksCount: books.length,
      chaptersCount: chapters.length,
      totalPdfPages,
      pagesProcessed: pagesVerified,
      pagesMissing: pagesPending,
      totalOriginalWords,
      totalExtractedWords,
      missingEntries,
      totalOriginalQuestions,
      totalExtractedQuestions,
      missingQuestions,
      duplicateEntries: duplicateVocabCount,
      additionalExamVocabCount: addVocab.length,
      totalPyqsCount: pyqs.length,
      unverifiedPyqsCount,
      sourcesCount: sources.length,
      completionPercentage: is100PercentVerified
        ? 100
        : Math.min(99, Math.round((pagesVerified / Math.max(1, totalPdfPages)) * 100)),
    },
    pages: sortedAudit,
    books,
  };
}

export async function updatePageAudit(pdfPage, updates, actor = "admin", auditId = null) {
  const mongo = await connectMongoIfConfigured();
  const targetKey = auditId || `audit-p${String(pdfPage).padStart(2, "0")}`;
  const trailEntry = {
    timestamp: new Date().toISOString(),
    actor,
    action: "page_audit_updated",
    targetId: targetKey,
    details: JSON.stringify(updates),
  };

  if (mongo) {
    const query = auditId ? { auditId } : { pdfPage: Number(pdfPage) };
    await ContentAudit.updateOne(query, { $set: updates, $push: { auditTrail: trailEntry } });
    return ContentAudit.findOne(query).lean();
  }

  const db = loadStaticDb();
  const idx = db.contentAudit.findIndex((p) =>
    auditId ? p.auditId === auditId : p.pdfPage === Number(pdfPage)
  );
  if (idx < 0) return null;
  db.contentAudit[idx] = {
    ...db.contentAudit[idx],
    ...updates,
    auditTrail: [...(db.contentAudit[idx].auditTrail || []), trailEntry],
  };
  writeJsonAtomic(path.join(DB_OVERLAY_DIR, "contentAudit.json"), db.contentAudit);
  invalidateStaticCache();
  return db.contentAudit[idx];
}

export async function adminUpdateVocab(contentId, updates, actor = "admin") {
  const mongo = await connectMongoIfConfigured();
  const nowIso = new Date().toISOString();

  if (mongo) {
    const existing = await Vocabulary.findOne({ contentId }).lean();
    if (!existing) return null;
    const mergedDoc = {
      ...existing,
      headword: updates.headword ?? existing.headword,
      normalizedHeadword: normalizeStr(updates.headword ?? existing.headword),
      originalContent: { ...existing.originalContent, ...(updates.originalContent || {}) },
      enrichment: { ...existing.enrichment, ...(updates.enrichment || {}) },
    };
    await Vocabulary.updateOne({ contentId }, { $set: mergedDoc });
    if (existing.originalContent?.pdfPage) {
      await ContentAudit.updateOne(
        { pdfPage: existing.originalContent.pdfPage },
        {
          $push: {
            auditTrail: {
              timestamp: nowIso,
              actor,
              action: "vocab_edited",
              targetId: contentId,
              details: `Edited ${mergedDoc.headword}`,
            },
          },
        }
      );
    }
    return mergedDoc;
  }

  const db = loadStaticDb();
  const idx = db.vocabulary.findIndex((v) => v.contentId === contentId);
  if (idx < 0) return null;
  const existing = db.vocabulary[idx];
  const mergedDoc = {
    ...existing,
    headword: updates.headword ?? existing.headword,
    normalizedHeadword: normalizeStr(updates.headword ?? existing.headword),
    originalContent: { ...existing.originalContent, ...(updates.originalContent || {}) },
    enrichment: { ...existing.enrichment, ...(updates.enrichment || {}) },
  };
  db.vocabulary[idx] = mergedDoc;
  writeJsonAtomic(path.join(DB_OVERLAY_DIR, "vocabulary.json"), db.vocabulary);

  if (existing.originalContent?.pdfPage) {
    const aIdx = db.contentAudit.findIndex((a) => a.pdfPage === existing.originalContent.pdfPage);
    if (aIdx >= 0) {
      db.contentAudit[aIdx].auditTrail = [
        ...(db.contentAudit[aIdx].auditTrail || []),
        {
          timestamp: nowIso,
          actor,
          action: "vocab_edited",
          targetId: contentId,
          details: `Edited ${mergedDoc.headword} (OCR/meaning correction)`,
        },
      ];
      writeJsonAtomic(path.join(DB_OVERLAY_DIR, "contentAudit.json"), db.contentAudit);
    }
  }
  invalidateStaticCache();
  return mergedDoc;
}

export async function adminBulkImportVocab(items = [], actor = "admin") {
  const db = loadStaticDb();
  const existingNorms = new Set(db.vocabulary.map((v) => v.normalizedHeadword));
  let inserted = 0;
  let skippedDuplicates = 0;
  const createdIds = [];

  for (const raw of items) {
    const hw = String(raw.headword || "").trim();
    if (!hw) continue;
    const norm = normalizeStr(hw);
    if (existingNorms.has(norm) && !raw.allowDuplicate) {
      skippedDuplicates += 1;
      continue;
    }

    const contentId = `imp-w-${crypto.randomUUID().slice(0, 8)}`;
    const newDoc = {
      contentId,
      bookId: raw.bookId || "additional-exam-vocab",
      chapterId: raw.chapterId || "ch-additional-exam",
      batchId: raw.batchId || "",
      sectionId: "sec-imported",
      sequenceIndex: db.vocabulary.length + inserted + 1,
      headword: hw,
      normalizedHeadword: norm,
      isAdditionalExamVocab: raw.isAdditionalExamVocab !== false,
      originalContent: {
        sectionNumber: "IMP",
        originalExamHeading: raw.originalExamHeading || "Admin Bulk Import",
        normalizedExamName: raw.originalExamHeading || "Admin Bulk Import",
        organization: raw.organization || "Admin Verified",
        position: raw.position || "",
        examYear: raw.examYear || 2026,
        bankType: raw.bankType || "mixed",
        pdfPage: raw.pdfPage || null,
        bookPage: raw.bookPage || "Imported",
        rawBulletText: raw.rawBulletText || `${hw} – ${raw.bengaliMeaning || ""}`,
        bengaliMeaning: raw.bengaliMeaning || "",
        englishNote: "",
        synonymsFromBook: [],
        antonymsFromBook: [],
        relatedWords: [],
        entryType: "word",
        editorialNote: `Imported by ${actor}`,
      },
      enrichment: {
        englishDefinition: raw.englishDefinition || "",
        bengaliMeaningClean: "",
        partOfSpeech: raw.partOfSpeech || "Vocabulary",
        ipa: raw.ipa || "",
        wordFamily: raw.wordFamily || [],
        synonyms: raw.synonyms || [],
        antonyms: raw.antonyms || [],
        exampleSentence: raw.exampleSentence || "",
        exampleBengaliTranslation: raw.exampleBengaliTranslation || "",
        mnemonic: raw.mnemonic || "",
        commonUsage: raw.commonUsage || "",
        difficulty: raw.difficulty || "medium",
        topicTags: raw.topicTags || ["Admin Imported"],
      },
      duplicateGroupKey: norm,
      duplicateRefs: [],
      linkedBookQuestionIds: [],
      linkedPyqIds: [],
    };

    const mongo = await connectMongoIfConfigured();
    if (mongo) {
      await Vocabulary.create(newDoc);
    } else {
      db.vocabulary.push(newDoc);
    }
    existingNorms.add(norm);
    inserted += 1;
    createdIds.push(contentId);
  }

  if (!await connectMongoIfConfigured()) {
    writeJsonAtomic(path.join(DB_OVERLAY_DIR, "vocabulary.json"), db.vocabulary);
    invalidateStaticCache();
  }

  return { inserted, skippedDuplicates, createdIds };
}

export async function adminCreateOrUpdatePyq(payload) {
  const mongo = await connectMongoIfConfigured();
  const pyqId = payload.pyqId || `ext-adm-${crypto.randomUUID().slice(0, 8)}`;
  const doc = {
    ...payload,
    pyqId,
    normalizedWord: normalizeStr(payload.vocabularyWord),
    linkedVocabIds: payload.linkedVocabIds || [],
    isFromOriginalBook: Boolean(payload.isFromOriginalBook),
  };

  if (mongo) {
    await PreviousYearQuestion.updateOne({ pyqId }, { $set: doc }, { upsert: true });
    return doc;
  }

  const db = loadStaticDb();
  const idx = db.previousYearQuestions.findIndex((p) => p.pyqId === pyqId);
  if (idx >= 0) db.previousYearQuestions[idx] = { ...db.previousYearQuestions[idx], ...doc };
  else db.previousYearQuestions.unshift(doc);
  writeJsonAtomic(path.join(DB_OVERLAY_DIR, "previousYearQuestions.json"), db.previousYearQuestions);
  invalidateStaticCache();
  return doc;
}

export async function getSources() {
  return getCollection("sources");
}

export async function createSource(sourcePayload) {
  const doc = {
    sourceId: sourcePayload.sourceId || `src-${crypto.randomUUID().slice(0, 8)}`,
    ...sourcePayload,
  };
  const mongo = await connectMongoIfConfigured();
  if (mongo) {
    await Source.create(doc);
    return doc;
  }
  const db = loadStaticDb();
  db.sources.push(doc);
  writeJsonAtomic(path.join(DB_OVERLAY_DIR, "sources.json"), db.sources);
  invalidateStaticCache();
  return doc;
}

export async function getDuplicateGroups() {
  const allVocab = await getCollection("vocabulary");
  const groups = new Map();
  for (const v of allVocab) {
    if (v.isAdditionalExamVocab) continue;
    if (!groups.has(v.normalizedHeadword)) groups.set(v.normalizedHeadword, []);
    groups.get(v.normalizedHeadword).push({
      contentId: v.contentId,
      headword: v.headword,
      bengaliMeaning: v.originalContent?.bengaliMeaning,
      originalExamHeading: v.originalContent?.originalExamHeading,
      pdfPage: v.originalContent?.pdfPage,
      bookPage: v.originalContent?.bookPage,
    });
  }
  return Array.from(groups.entries())
    .filter(([, list]) => list.length > 1)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([key, occurrences]) => ({ key, count: occurrences.length, occurrences }));
}
