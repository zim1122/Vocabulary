import { NextResponse } from "next/server";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { getBatchWithWords } from "@/lib/repository";

export async function GET(req, { params }) {
  try {
    const { batchId } = await params;
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const data = await getBatchWithWords(batchId, session.userId);
    if (!data) {
      return NextResponse.json({ error: "Batch not found" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
