import { NextResponse } from "next/server";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { globalSearch } from "@/lib/repository";

export async function GET(req) {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const { searchParams } = new URL(req.url);
    const data = await globalSearch({
      q: searchParams.get("q") || "",
      chapterId: searchParams.get("chapterId") || "all",
      filter: searchParams.get("filter") || "all",
      userId: session.userId,
      page: Math.max(1, Number(searchParams.get("page")) || 1),
      limit: Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 25)),
    });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
