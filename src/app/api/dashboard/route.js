import { NextResponse } from "next/server";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { getDashboardData } from "@/lib/repository";

export async function GET() {
  try {
    const session = (await getSessionUser()) || getPublicSessionFallback();
    const data = await getDashboardData(session.userId);
    return NextResponse.json({ ...data, user: session });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
