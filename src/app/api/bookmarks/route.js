import { NextResponse } from "next/server";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { getRevisionHub, toggleBookmark } from "@/lib/repository";

export async function GET() {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const hub = await getRevisionHub(session.userId);
    return NextResponse.json({ bookmarks: hub.bookmarkedWords });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const body = await req.json();
    if (!body?.vocabContentId) {
      return NextResponse.json({ error: "vocabContentId is required" }, { status: 400 });
    }
    const res = await toggleBookmark(
      session.userId,
      body.vocabContentId,
      body.action || "toggle",
      body.note || ""
    );
    return NextResponse.json(res);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const { searchParams } = new URL(req.url);
    const vocabContentId = searchParams.get("vocabContentId");
    if (!vocabContentId) {
      return NextResponse.json({ error: "vocabContentId is required" }, { status: 400 });
    }
    const res = await toggleBookmark(session.userId, vocabContentId, "remove");
    return NextResponse.json(res);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
