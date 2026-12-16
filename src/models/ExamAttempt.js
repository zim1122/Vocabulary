import mongoose from "mongoose";

const ExamAttemptSchema = new mongoose.Schema(
  {
    attemptId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    batchId: { type: String, required: true, index: true },
    examId: { type: String, required: true, index: true },
    chapterId: { type: String, default: "" },
    questionsSnapshot: [
      {
        qid: String,
        vocabContentId: String,
        headword: String,
        questionType: String,
        difficulty: String,
        prompt: String,
        options: [{ key: String, text: String }],
        correctAnswer: String,
        explanationEn: String,
        explanationBn: String,
      },
    ],
    answers: { type: mongoose.Schema.Types.Mixed, default: {} },
    obtainedMarks: { type: Number, required: true },
    totalMarks: { type: Number, default: 10 },
    correctCount: { type: Number, required: true },
    incorrectCount: { type: Number, required: true },
    accuracyPercent: { type: Number, required: true },
    timeTakenSeconds: { type: Number, default: 0 },
    passed: { type: Boolean, required: true },
    missedWordIds: [{ type: String }],
  },
  { timestamps: true }
);

ExamAttemptSchema.index({ userId: 1, batchId: 1, createdAt: -1 });

export default mongoose.models.ExamAttempt || mongoose.model("ExamAttempt", ExamAttemptSchema);
