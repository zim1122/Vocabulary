import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createBookRecord } from "@/lib/repository";

export async function POST(req) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const title = String(formData.get("title") || "").trim();
    const publisher = String(formData.get("publisher") || "Uploaded Book").trim();
    const totalPdfPages = Number(formData.get("totalPdfPages")) || 0;

    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "PDF file is required" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const isServerless = Boolean(
      process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
    );
    const uploadsDir = isServerless
      ? path.join(os.tmpdir(), "bd-vocab-platform", "uploads")
      : path.join(process.cwd(), "uploads");
    fs.mkdirSync(uploadsDir, { recursive: true });
    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const destPath = path.join(uploadsDir, safeName);
    fs.writeFileSync(destPath, buffer);

    const bookId = `book-${crypto.randomUUID().slice(0, 8)}`;
    const record = await createBookRecord({
      bookId,
      title: title || file.name.replace(/\.pdf$/i, ""),
      subtitle: "Pending complete page-by-page extraction & verification",
      publisher,
      collectedFromUrl: "",
      footerSource: "",
      totalPdfPages: totalPdfPages || 1,
      totalPrintedPages: totalPdfPages || 1,
      totalChapters: 0,
      totalWords: 0,
      totalQuestions: 0,
      isPrimaryUploadedBook: false,
      status: "pending_extraction",
      pdfFilePath: `uploads/${safeName}`,
    });

    return NextResponse.json({ book: record }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
