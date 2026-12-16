import { NextResponse } from "next/server";
import { getPublicSessionFallback, getSessionUser } from "@/lib/auth";
import { findUserById } from "@/lib/repository";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      user: getPublicSessionFallback(),
    });
  }
  const user = await findUserById(session.userId);
  return NextResponse.json({
    authenticated: true,
    user: user
      ? { userId: user.userId, name: user.name, email: user.email, role: user.role }
      : session,
  });
}
