/**
 * SM-2 Spaced Repetition Algorithm implementation.
 * Quality scale:
 *   0 - Complete blackout / exam wrong
 *   2 - Incorrect / difficult (need revision)
 *   3 - Hard recall
 *   4 - Good recall
 *   5 - Easy / effortless recall
 */
export function calculateSM2(prevRecord = {}, quality = 4, source = "revision") {
  const prevEF = typeof prevRecord.easinessFactor === "number" ? prevRecord.easinessFactor : 2.5;
  const prevReps = typeof prevRecord.repetitions === "number" ? prevRecord.repetitions : 0;
  const prevInterval = typeof prevRecord.intervalDays === "number" ? prevRecord.intervalDays : 1;
  const prevIncorrect = typeof prevRecord.incorrectCount === "number" ? prevRecord.incorrectCount : 0;
  const prevCorrect = typeof prevRecord.correctCount === "number" ? prevRecord.correctCount : 0;

  let repetitions = prevReps;
  let intervalDays = prevInterval;
  let incorrectCount = prevIncorrect;
  let correctCount = prevCorrect;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
    incorrectCount += 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(prevInterval * prevEF);
    }
    repetitions += 1;
    correctCount += 1;
  }

  let easinessFactor = prevEF + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (easinessFactor < 1.3) easinessFactor = 1.3;
  easinessFactor = Math.round(easinessFactor * 100) / 100;

  // Automatically prioritize words answered incorrectly multiple times
  if (quality < 3 && incorrectCount >= 2) {
    intervalDays = 0;
  }

  const now = new Date();
  const nextDate = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  const nextReviewDate = nextDate.toISOString();

  let status = prevRecord.status || "unseen";
  if (quality <= 2) {
    status = incorrectCount >= 2 ? "difficult" : "need_revision";
  } else if (quality === 3) {
    status = "need_revision";
  } else {
    status = "learned";
  }

  const historyItem = {
    reviewedAt: now.toISOString(),
    quality,
    source,
    newIntervalDays: intervalDays,
  };

  return {
    status,
    easinessFactor,
    intervalDays,
    repetitions,
    nextReviewDate,
    incorrectCount,
    correctCount,
    lastReviewedAt: now.toISOString(),
    historyItem,
  };
}

export function isDueForReview(record, now = new Date()) {
  if (!record || !record.nextReviewDate) return false;
  return new Date(record.nextReviewDate) <= now;
}
