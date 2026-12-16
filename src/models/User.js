import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["learner", "admin"], default: "learner", index: true },
    studyStreak: { type: Number, default: 0 },
    lastActiveDate: { type: String, default: "" },
    preferences: {
      theme: { type: String, enum: ["light", "dark"], default: "light" },
      dailyGoalWords: { type: Number, default: 20 },
      showAdditionalEnrichment: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", UserSchema);
