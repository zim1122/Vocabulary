import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createSource, getSources } from "@/lib/repository";

const SourceSchema = z.object({
  name: z.string().min(2),
  url: z.string().min(4),
  publisher: z.string().optional().default(""),
  type: z.enum(["book_pdf", "govt_portal", "exam_archive", "editorial_reference"]).default("exam_archive"),
  reliability: z.enum(["high", "medium", "unverified"]).default("high"),
  notes: z.string().optional().default(""),
});

export async function GET() {
  try {
    const sources = await getSources();
    return NextResponse.json({ sources });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const body = await req.json();
    const parsed = SourceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid source data" },
        { status: 400 }
      );
    }
    const source = await createSource({ ...parsed.data, verifiedBy: session.email });
    return NextResponse.json({ source }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
