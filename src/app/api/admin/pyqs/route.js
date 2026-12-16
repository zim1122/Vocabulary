import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { adminCreateOrUpdatePyq, getPyqs } from "@/lib/repository";

const PyqSchema = z.object({
  pyqId: z.string().optional(),
  prompt: z.string().min(5),
  options: z.array(z.object({ key: z.string(), text: z.string() })).min(2),
  correctAnswer: z.string().min(1),
  explanation: z.string().optional().default(""),
  explanationBn: z.string().optional().default(""),
  vocabularyWord: z.string().min(1),
  examName: z.string().min(2),
  organization: z.string().min(2),
  jobPosition: z.string().optional().default(""),
  examYear: z.number().int().min(1990).max(2030),
  category: z.enum(["govt_job", "govt_bank", "private_bank"]),
  subCategory: z.string().optional().default(""),
  gradeLevel: z.string().optional().default("9th_grade"),
  sourceUrl: z.string().min(1),
  sourceId: z.string().optional().default(""),
  verificationStatus: z.enum(["verified", "unverified", "model"]),
});

export async function GET(req) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const data = await getPyqs({
      verificationStatus: searchParams.get("verificationStatus") || "all",
      search: searchParams.get("search") || "",
      page: Math.max(1, Number(searchParams.get("page")) || 1),
      limit: 30,
    });
    return NextResponse.json(data);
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
    const parsed = PyqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid PYQ payload" },
        { status: 400 }
      );
    }
    const saved = await adminCreateOrUpdatePyq(parsed.data);
    return NextResponse.json({ pyq: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const body = await req.json();
    if (!body?.pyqId) {
      return NextResponse.json({ error: "pyqId is required" }, { status: 400 });
    }
    const updated = await adminCreateOrUpdatePyq(body);
    return NextResponse.json({ pyq: updated });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
