import mongoose from "mongoose";

const PreviousYearQuestionSchema = new mongoose.Schema(
  {
    pyqId: { type: String, required: true, unique: true, index: true },
    prompt: { type: String, required: true },
    direction: { type: String, default: "" },
    options: [
      {
        key: { type: String, required: true },
        text: { type: String, required: true },
      },
    ],
    correctAnswer: { type: String, required: true },
    explanation: { type: String, default: "" },
    explanationBn: { type: String, default: "" },
    vocabularyWord: { type: String, required: true, index: true },
    normalizedWord: { type: String, required: true, index: true },
    synonyms: [{ type: String }],
    antonyms: [{ type: String }],
    questionType: { type: String, default: "vocabulary" },
    examName: { type: String, required: true, index: true },
    organization: { type: String, required: true, index: true },
    jobPosition: { type: String, default: "" },
    examYear: { type: Number, index: true },
    category: {
      type: String,
      enum: ["govt_job", "govt_bank", "private_bank"],
      required: true,
      index: true,
    },
    subCategory: { type: String, default: "", index: true },
    gradeLevel: { type: String, default: "", index: true },
    sourceUrl: { type: String, default: "" },
    sourceId: { type: String, default: "" },
    verificationStatus: {
      type: String,
      enum: ["verified", "unverified", "model"],
      required: true,
      index: true,
    },
    multipleAppearances: [
      {
        examName: String,
        organization: String,
        jobPosition: String,
        year: Number,
        sourceUrl: String,
      },
    ],
    linkedVocabIds: [{ type: String, index: true }],
    isFromOriginalBook: { type: Boolean, default: false, index: true },
    originalBookRef: {
      bookId: String,
      questionId: String,
      pdfPage: Number,
      bookPage: String,
      originalNumber: String,
    },
  },
  { timestamps: true }
);

PreviousYearQuestionSchema.index({ examYear: -1, category: 1, verificationStatus: 1 });

export default mongoose.models.PreviousYearQuestion ||
  mongoose.model("PreviousYearQuestion", PreviousYearQuestionSchema);
