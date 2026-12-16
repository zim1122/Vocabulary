import { NextResponse } from "next/server";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { getChapterDetail } from "@/lib/repository";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 40));
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const detail = await getChapterDetail("ch-additional-exam", session.userId, page, limit);
    if (!detail) {
      return NextResponse.json({ error: "Additional vocabulary module not initialized" }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
