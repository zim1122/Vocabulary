import mongoose from "mongoose";

const VocabularySchema = new mongoose.Schema(
  {
    contentId: { type: String, required: true, unique: true, index: true },
    bookId: { type: String, required: true, index: true },
    chapterId: { type: String, required: true, index: true },
    batchId: { type: String, default: "", index: true },
    sectionId: { type: String, default: "", index: true },
    sequenceIndex: { type: Number, required: true, index: true },
    headword: { type: String, required: true, index: true },
    normalizedHeadword: { type: String, required: true, index: true },
    isAdditionalExamVocab: { type: Boolean, default: false, index: true },
    originalContent: {
      sectionNumber: { type: String, default: "" },
      originalExamHeading: { type: String, default: "" },
      normalizedExamName: { type: String, default: "" },
      organization: { type: String, default: "" },
      position: { type: String, default: "" },
      examYear: { type: Number, default: null },
      bankType: { type: String, default: "" },
      pdfPage: { type: Number, default: null },
      bookPage: { type: String, default: "" },
      rawBulletText: { type: String, default: "" },
      bengaliMeaning: { type: String, default: "", index: true },
      englishNote: { type: String, default: "" },
      synonymsFromBook: [{ type: String }],
      antonymsFromBook: [{ type: String }],
      entryType: { type: String, default: "word" },
    },
    enrichment: {
      englishDefinition: { type: String, default: "" },
      partOfSpeech: { type: String, default: "" },
      ipa: { type: String, default: "" },
      wordFamily: [{ type: String }],
      synonyms: [{ type: String }],
      antonyms: [{ type: String }],
      exampleSentence: { type: String, default: "" },
      exampleBengaliTranslation: { type: String, default: "" },
      mnemonic: { type: String, default: "" },
      commonUsage: { type: String, default: "" },
      difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
      topicTags: [{ type: String }],
    },
    duplicateGroupKey: { type: String, default: "", index: true },
    duplicateRefs: [
      {
        contentId: String,
        originalExamHeading: String,
        pdfPage: Number,
        bookPage: String,
      },
    ],
    linkedBookQuestionIds: [{ type: String }],
    linkedPyqIds: [{ type: String }],
  },
  { timestamps: true }
);

VocabularySchema.index({ "enrichment.synonyms": 1 });
VocabularySchema.index({ "enrichment.antonyms": 1 });
VocabularySchema.index({ "originalContent.synonymsFromBook": 1 });
VocabularySchema.index({ "originalContent.antonymsFromBook": 1 });

export default mongoose.models.Vocabulary || mongoose.model("Vocabulary", VocabularySchema);
