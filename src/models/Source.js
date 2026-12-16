import mongoose from "mongoose";

const SourceSchema = new mongoose.Schema(
  {
    sourceId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    url: { type: String, required: true },
    publisher: { type: String, default: "" },
    type: {
      type: String,
      enum: ["book_pdf", "govt_portal", "exam_archive", "editorial_reference"],
      default: "exam_archive",
    },
    reliability: { type: String, enum: ["high", "medium", "unverified"], default: "high" },
    verifiedBy: { type: String, default: "automated-research" },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.models.Source || mongoose.model("Source", SourceSchema);
