import mongoose from "mongoose";

const ChapterSchema = new mongoose.Schema(
  {
    chapterId: { type: String, required: true, unique: true, index: true },
    bookId: { type: String, required: true, index: true },
    sequence: { type: Number, required: true, index: true },
    title: { type: String, required: true },
    bengaliSubtitle: { type: String, default: "" },
    partType: {
      type: String,
      enum: ["word_list", "questions_solutions", "additional_exam_vocab"],
      required: true,
      index: true,
    },
    yearRange: { type: String, default: "" },
    pdfPageRange: { type: String, default: "" },
    bookPageRange: { type: String, default: "" },
    sectionCount: { type: Number, default: 0 },
    wordCount: { type: Number, default: 0 },
    questionCount: { type: Number, default: 0 },
    batchIds: [{ type: String }],
    sectionsMeta: [
      {
        sectionId: String,
        sectionNumber: String,
        originalHeading: String,
        normalizedExamName: String,
        organization: String,
        position: String,
        year: Number,
        bankType: String,
        pdfPages: [Number],
        bookPages: [String],
        entryCount: Number,
      },
    ],
  },
  { timestamps: true }
);

ChapterSchema.index({ bookId: 1, sequence: 1 });

export default mongoose.models.Chapter || mongoose.model("Chapter", ChapterSchema);
