import { NextResponse } from "next/server";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { getChaptersOverview } from "@/lib/repository";

export async function GET() {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const chapters = await getChaptersOverview(session.userId);
    return NextResponse.json({ chapters });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
