import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getAuditOverview, updatePageAudit } from "@/lib/repository";

export async function GET() {
  try {
    const data = await getAuditOverview();
    return NextResponse.json(data);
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
    if (!body?.pdfPage) {
      return NextResponse.json({ error: "pdfPage is required" }, { status: 400 });
    }
    const updated = await updatePageAudit(
      body.pdfPage,
      body.updates || {},
      session.email,
      body.auditId || null
    );
    if (!updated) {
      return NextResponse.json({ error: "Audit page not found" }, { status: 404 });
    }
    return NextResponse.json({ page: updated });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
