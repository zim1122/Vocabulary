import mongoose from "mongoose";

const RevisionRecordSchema = new mongoose.Schema(
  {
    recordId: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    vocabContentId: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ["unseen", "learned", "need_revision", "difficult"],
      default: "unseen",
      index: true,
    },
    easinessFactor: { type: Number, default: 2.5 },
    intervalDays: { type: Number, default: 1 },
    repetitions: { type: Number, default: 0 },
    nextReviewDate: { type: String, default: "", index: true },
    incorrectCount: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    lastReviewedAt: { type: String, default: "" },
    reviewHistory: [
      {
        reviewedAt: String,
        quality: Number,
        source: String,
        newIntervalDays: Number,
      },
    ],
  },
  { timestamps: true }
);

RevisionRecordSchema.index({ userId: 1, vocabContentId: 1 }, { unique: true });

export default mongoose.models.RevisionRecord || mongoose.model("RevisionRecord", RevisionRecordSchema);
