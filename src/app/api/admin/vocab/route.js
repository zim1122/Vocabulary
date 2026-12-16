import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { adminUpdateVocab, getDuplicateGroups, globalSearch } from "@/lib/repository";

export async function GET(req) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    if (searchParams.get("duplicates") === "true") {
      const duplicates = await getDuplicateGroups();
      return NextResponse.json({ duplicates: duplicates.slice(0, 120), totalGroups: duplicates.length });
    }
    const res = await globalSearch({
      q: searchParams.get("q") || "",
      chapterId: searchParams.get("chapterId") || "all",
      page: Math.max(1, Number(searchParams.get("page")) || 1),
      limit: Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 25)),
      userId: session.userId,
    });
    return NextResponse.json({ items: res.vocabResults, pagination: res.pagination });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

const PatchVocabSchema = z.object({
  contentId: z.string().min(1),
  headword: z.string().min(1).optional(),
  originalContent: z.record(z.any()).optional(),
  enrichment: z.record(z.any()).optional(),
});

export async function PATCH(req) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const body = await req.json();
    const parsed = PatchVocabSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }
    const updated = await adminUpdateVocab(
      parsed.data.contentId,
      {
        headword: parsed.data.headword,
        originalContent: parsed.data.originalContent,
        enrichment: parsed.data.enrichment,
      },
      session.email
    );
    if (!updated) {
      return NextResponse.json({ error: "Vocabulary entry not found" }, { status: 404 });
    }
    return NextResponse.json({ item: updated });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
