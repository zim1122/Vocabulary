import { NextResponse } from "next/server";
import { getBookQuestions } from "@/lib/repository";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const data = await getBookQuestions({
      chapterId: searchParams.get("chapterId") || "",
      examIndex: searchParams.get("examIndex") || "",
      search: searchParams.get("search") || "",
      page: Math.max(1, Number(searchParams.get("page")) || 1),
      limit: Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 25)),
    });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
