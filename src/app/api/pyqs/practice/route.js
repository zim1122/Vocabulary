import { NextResponse } from "next/server";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { recordPyqPractice } from "@/lib/repository";

export async function POST(req) {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const body = await req.json();
    if (!body?.pyqId) {
      return NextResponse.json({ error: "pyqId is required" }, { status: 400 });
    }
    const res = await recordPyqPractice(session.userId, body.pyqId, Boolean(body.isCorrect));
    return NextResponse.json(res);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
