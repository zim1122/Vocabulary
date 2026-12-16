import { NextResponse } from "next/server";
import { z } from "zod";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { getRevisionHub, setWordLearningStatus, submitSm2Review } from "@/lib/repository";

export async function GET() {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const hub = await getRevisionHub(session.userId);
    return NextResponse.json(hub);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

const RevisionActionSchema = z.object({
  vocabContentId: z.string().min(1),
  status: z.enum(["learned", "need_revision", "difficult"]).optional(),
  quality: z.number().min(0).max(5).optional(),
  source: z.string().optional(),
});

export async function POST(req) {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const body = await req.json();
    const parsed = RevisionActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid revision update" },
        { status: 400 }
      );
    }

    if (parsed.data.status) {
      const record = await setWordLearningStatus(
        session.userId,
        parsed.data.vocabContentId,
        parsed.data.status
      );
      return NextResponse.json({ record });
    }

    const record = await submitSm2Review(
      session.userId,
      parsed.data.vocabContentId,
      parsed.data.quality ?? 4,
      parsed.data.source || "revision"
    );
    return NextResponse.json({ record });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
