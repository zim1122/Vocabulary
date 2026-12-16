import mongoose from "mongoose";

const BookSchema = new mongoose.Schema(
  {
    bookId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    subtitle: { type: String, default: "" },
    publisher: { type: String, default: "Recent Publication" },
    collectedFromUrl: { type: String, default: "" },
    footerSource: { type: String, default: "" },
    totalPdfPages: { type: Number, required: true },
    totalPrintedPages: { type: Number, required: true },
    totalChapters: { type: Number, default: 0 },
    totalWords: { type: Number, default: 0 },
    totalQuestions: { type: Number, default: 0 },
    isPrimaryUploadedBook: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ["verified_complete", "pending_extraction", "in_review"],
      default: "verified_complete",
    },
    pdfFilePath: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.models.Book || mongoose.model("Book", BookSchema);
