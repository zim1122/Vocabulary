import mongoose from "mongoose";

const ExaminationSchema = new mongoose.Schema(
  {
    examId: { type: String, required: true, unique: true, index: true },
    batchId: { type: String, required: true, unique: true, index: true },
    chapterId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    totalMarks: { type: Number, default: 10 },
    totalQuestions: { type: Number, default: 10 },
    difficultyMix: {
      easy: { type: Number, default: 3 },
      medium: { type: Number, default: 5 },
      hard: { type: Number, default: 2 },
    },
    passingMarks: { type: Number, default: 6 },
    mandatoryToCompleteBatch: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.Examination || mongoose.model("Examination", ExaminationSchema);
