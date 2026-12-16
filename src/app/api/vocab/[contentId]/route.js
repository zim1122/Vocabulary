import { NextResponse } from "next/server";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { getVocabDetail } from "@/lib/repository";

export async function GET(req, { params }) {
  try {
    const { contentId } = await params;
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const data = await getVocabDetail(contentId, session.userId);
    if (!data) {
      return NextResponse.json({ error: "Vocabulary entry not found" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
