import { NextResponse } from "next/server";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { getBatchWithWords } from "@/lib/repository";
import { generateTenMarkExam } from "@/lib/examGenerator";

export async function POST(req) {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const body = await req.json();
    const batchId = body?.batchId;
    if (!batchId) {
      return NextResponse.json({ error: "batchId is required" }, { status: 400 });
    }
    const batchData = await getBatchWithWords(batchId, session.userId);
    if (!batchData) {
      return NextResponse.json({ error: "Batch not found" }, { status: 404 });
    }
    const questions = generateTenMarkExam(batchData.words, batchData.poolWords);
    return NextResponse.json({
      exam: batchData.exam,
      batch: batchData.batch,
      questions,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
