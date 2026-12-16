import mongoose from "mongoose";

const ContentAuditSchema = new mongoose.Schema(
  {
    auditId: { type: String, required: true, unique: true, index: true },
    bookId: { type: String, required: true, index: true },
    pdfPage: { type: Number, required: true },
    bookPages: [{ type: String }],
    part: { type: String, default: "" },
    extractionStatus: {
      type: String,
      enum: ["verified", "pending", "needs_review"],
      default: "verified",
    },
    expectedWords: { type: Number, default: 0 },
    extractedWords: { type: Number, default: 0 },
    expectedQuestions: { type: Number, default: 0 },
    extractedQuestions: { type: Number, default: 0 },
    tablesCount: { type: Number, default: 0 },
    notesCount: { type: Number, default: 0 },
    duplicateCount: { type: Number, default: 0 },
    verificationStatus: {
      type: String,
      enum: ["verified", "unverified", "incomplete"],
      default: "verified",
    },
    pageSummary: { type: String, default: "" },
    auditTrail: [
      {
        timestamp: String,
        actor: String,
        action: String,
        targetId: String,
        details: String,
      },
    ],
  },
  { timestamps: true }
);

ContentAuditSchema.index({ bookId: 1, pdfPage: 1 }, { unique: true });

export default mongoose.models.ContentAudit || mongoose.model("ContentAudit", ContentAuditSchema);
