import mongoose from "mongoose";

const QuestionSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true, unique: true, index: true },
    bookId: { type: String, required: true, index: true },
    chapterId: { type: String, required: true, index: true },
    examIndex: { type: String, default: "" },
    originalExamHeading: { type: String, required: true },
    normalizedExamName: { type: String, required: true, index: true },
    organization: { type: String, required: true, index: true },
    position: { type: String, default: "" },
    examYear: { type: Number, index: true },
    bankType: { type: String, default: "govt_bank" },
    originalNumber: { type: String, required: true },
    sequenceIndex: { type: Number, required: true },
    pdfPage: { type: Number, required: true },
    bookPage: { type: String, required: true },
    solutionPdfPage: { type: Number, required: true },
    direction: { type: String, default: "" },
    prompt: { type: String, required: true },
    targetWord: { type: String, default: "", index: true },
    questionType: { type: String, default: "vocabulary" },
    options: [
      {
        key: { type: String, required: true },
        text: { type: String, required: true },
      },
    ],
    originalBookAnswer: { type: String, required: true },
    editorialNote: { type: String, default: "" },
    solutionTable: [
      {
        word: String,
        meaning: String,
        synonym: String,
      },
    ],
    solutionExplanation: { type: String, default: "" },
    linkedVocabIds: [{ type: String, index: true }],
    verificationCategory: {
      type: String,
      enum: ["verified_pyq", "unverified_pyq", "model_practice"],
      default: "verified_pyq",
    },
  },
  { timestamps: true }
);

export default mongoose.models.Question || mongoose.model("Question", QuestionSchema);
