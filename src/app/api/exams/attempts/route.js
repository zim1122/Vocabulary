import { NextResponse } from "next/server";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { getExamAttempts } from "@/lib/repository";

export async function GET(req) {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const { searchParams } = new URL(req.url);
    const batchId = searchParams.get("batchId") || null;
    const attempts = await getExamAttempts(session.userId, batchId);
    return NextResponse.json({ attempts });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
