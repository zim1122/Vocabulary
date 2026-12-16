import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import {
  User,
  Book,
  Chapter,
  Vocabulary,
  VocabularyBatch,
  Question,
  Examination,
  PreviousYearQuestion,
  Source,
  ContentAudit,
  UserProgress,
} from "../src/models/index.js";

const DB_DIR = path.join(process.cwd(), "data", "db");

function readDbJson(filename) {
  return JSON.parse(fs.readFileSync(path.join(DB_DIR, filename), "utf8"));
}

async function main() {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/bd_vocab_platform";
  console.log(`Connecting to MongoDB: ${uri}`);
  await mongoose.connect(uri);

  const books = readDbJson("books.json");
  const chapters = readDbJson("chapters.json");
  const vocabulary = readDbJson("vocabulary.json");
  const batches = readDbJson("batches.json");
  const examinations = readDbJson("examinations.json");
  const questions = readDbJson("questions.json");
  const pyqs = readDbJson("previousYearQuestions.json");
  const sources = readDbJson("sources.json");
  const contentAudit = readDbJson("contentAudit.json");

  await Book.bulkWrite(books.map((b) => ({ updateOne: { filter: { bookId: b.bookId }, update: { $set: b }, upsert: true } })));
  await Chapter.bulkWrite(chapters.map((c) => ({ updateOne: { filter: { chapterId: c.chapterId }, update: { $set: c }, upsert: true } })));
  await Vocabulary.bulkWrite(vocabulary.map((v) => ({ updateOne: { filter: { contentId: v.contentId }, update: { $set: v }, upsert: true } })));
  await VocabularyBatch.bulkWrite(batches.map((b) => ({ updateOne: { filter: { batchId: b.batchId }, update: { $set: b }, upsert: true } })));
  await Examination.bulkWrite(examinations.map((e) => ({ updateOne: { filter: { examId: e.examId }, update: { $set: e }, upsert: true } })));
  await Question.bulkWrite(questions.map((q) => ({ updateOne: { filter: { questionId: q.questionId }, update: { $set: q }, upsert: true } })));
  await PreviousYearQuestion.bulkWrite(pyqs.map((p) => ({ updateOne: { filter: { pyqId: p.pyqId }, update: { $set: p }, upsert: true } })));
  await Source.bulkWrite(sources.map((s) => ({ updateOne: { filter: { sourceId: s.sourceId }, update: { $set: s }, upsert: true } })));
  await ContentAudit.bulkWrite(contentAudit.map((a) => ({ updateOne: { filter: { auditId: a.auditId }, update: { $set: a }, upsert: true } })));

  // Seed default learner & admin users
  const learnerHash = await bcrypt.hash("learner123", 10);
  const adminHash = await bcrypt.hash("admin123", 10);

  await User.updateOne(
    { email: "learner@bdvocab.app" },
    {
      $setOnInsert: {
        userId: "user-demo-learner",
        name: "Demo Candidate",
        email: "learner@bdvocab.app",
        passwordHash: learnerHash,
        role: "learner",
        studyStreak: 1,
        lastActiveDate: new Date().toISOString().slice(0, 10),
      },
    },
    { upsert: true }
  );

  await User.updateOne(
    { email: "admin@bdvocab.app" },
    {
      $setOnInsert: {
        userId: "user-admin",
        name: "Platform Admin",
        email: "admin@bdvocab.app",
        passwordHash: adminHash,
        role: "admin",
        studyStreak: 1,
        lastActiveDate: new Date().toISOString().slice(0, 10),
      },
    },
    { upsert: true }
  );

  await UserProgress.updateOne(
    { userId: "user-demo-learner" },
    { $setOnInsert: { userId: "user-demo-learner", streakDays: 1, lastStudyDate: new Date().toISOString().slice(0, 10) } },
    { upsert: true }
  );

  console.log("MongoDB seed complete across all collections!");
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("MongoDB seed failed:", err);
  process.exit(1);
});
