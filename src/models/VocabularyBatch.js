import mongoose from "mongoose";

const VocabularyBatchSchema = new mongoose.Schema(
  {
    batchId: { type: String, required: true, unique: true, index: true },
    bookId: { type: String, required: true, index: true },
    chapterId: { type: String, required: true, index: true },
    batchNumber: { type: Number, required: true },
    title: { type: String, required: true },
    isAdditionalExamVocab: { type: Boolean, default: false, index: true },
    wordRangeStart: { type: Number, required: true },
    wordRangeEnd: { type: Number, required: true },
    wordIds: [{ type: String }],
    totalWords: { type: Number, required: true },
    mandatoryExamRequired: { type: Boolean, default: true },
    examId: { type: String, required: true },
  },
  { timestamps: true }
);

VocabularyBatchSchema.index({ chapterId: 1, batchNumber: 1 });

export default mongoose.models.VocabularyBatch || mongoose.model("VocabularyBatch", VocabularyBatchSchema);
