import mongoose from "mongoose";

const UserProgressSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    completedBatchIds: [{ type: String }],
    completedChapterIds: [{ type: String }],
    streakDays: { type: Number, default: 0 },
    lastStudyDate: { type: String, default: "" },
    studyDates: [{ type: String }],
    pyqsPracticedIds: [{ type: String }],
    pyqsCorrectIds: [{ type: String }],
    totalWordsLearned: { type: Number, default: 0 },
    totalExamsAttempted: { type: Number, default: 0 },
    averageExamScore: { type: Number, default: 0 },
    overallAccuracy: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.models.UserProgress || mongoose.model("UserProgress", UserProgressSchema);
