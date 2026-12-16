import mongoose from "mongoose";

const BookmarkSchema = new mongoose.Schema(
  {
    bookmarkId: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    vocabContentId: { type: String, required: true, index: true },
    note: { type: String, default: "" },
  },
  { timestamps: true }
);

BookmarkSchema.index({ userId: 1, vocabContentId: 1 }, { unique: true });

export default mongoose.models.Bookmark || mongoose.model("Bookmark", BookmarkSchema);
