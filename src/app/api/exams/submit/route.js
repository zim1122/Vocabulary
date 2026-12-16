import { NextResponse } from "next/server";
import { z } from "zod";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { getBatchWithWords, saveExamAttemptAndProgress } from "@/lib/repository";

const SubmitSchema = z.object({
  batchId: z.string().min(1),
  questionsSnapshot: z.array(z.any()).min(1).max(20),
  answers: z.record(z.string()).default({}),
  timeTakenSeconds: z.number().min(0).default(0),
});

export async function POST(req) {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const body = await req.json();
    const parsed = SubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid exam submission" },
        { status: 400 }
      );
    }

    const batchData = await getBatchWithWords(parsed.data.batchId, session.userId);
    if (!batchData) {
      return NextResponse.json({ error: "Batch not found" }, { status: 404 });
    }

    const attempt = await saveExamAttemptAndProgress({
      userId: session.userId,
      batchId: batchData.batch.batchId,
      examId: batchData.exam?.examId || `exam-${batchData.batch.batchId}`,
      chapterId: batchData.batch.chapterId,
      questionsSnapshot: parsed.data.questionsSnapshot,
      answers: parsed.data.answers,
      timeTakenSeconds: parsed.data.timeTakenSeconds,
    });

    const wordMap = new Map(batchData.words.map((w) => [w.contentId, w]));
    const missedWords = attempt.missedWordIds.map((id) => wordMap.get(id)).filter(Boolean);

    return NextResponse.json({ attempt, missedWords });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
