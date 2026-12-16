import { NextResponse } from "next/server";
import { getPyqs } from "@/lib/repository";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const data = await getPyqs({
      category: searchParams.get("category") || "all",
      subCategory: searchParams.get("subCategory") || "all",
      gradeLevel: searchParams.get("gradeLevel") || "all",
      verificationStatus: searchParams.get("verificationStatus") || "all",
      yearFrom: searchParams.get("yearFrom") || "",
      onlyRecent: searchParams.get("onlyRecent") || "",
      isFromOriginalBook: searchParams.get("isFromOriginalBook") || "",
      search: searchParams.get("search") || "",
      page: Math.max(1, Number(searchParams.get("page")) || 1),
      limit: Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 25)),
    });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
