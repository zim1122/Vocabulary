import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { adminBulkImportVocab } from "@/lib/repository";

const ImportItemSchema = z.object({
  headword: z.string().min(1),
  bengaliMeaning: z.string().optional().default(""),
  englishDefinition: z.string().optional().default(""),
  partOfSpeech: z.string().optional().default("Vocabulary"),
  ipa: z.string().optional().default(""),
  synonyms: z.array(z.string()).optional().default([]),
  antonyms: z.array(z.string()).optional().default([]),
  exampleSentence: z.string().optional().default(""),
  exampleBengaliTranslation: z.string().optional().default(""),
  mnemonic: z.string().optional().default(""),
  commonUsage: z.string().optional().default(""),
  difficulty: z.enum(["easy", "medium", "hard"]).optional().default("medium"),
  allowDuplicate: z.boolean().optional().default(false),
});

function parseCsvRows(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const obj = {};
    headers.forEach((h, idx) => {
      const val = cols[idx] || "";
      if (h === "synonyms" || h === "antonyms") {
        obj[h] = val ? val.split(";").map((s) => s.trim()).filter(Boolean) : [];
      } else {
        obj[h] = val;
      }
    });
    return obj;
  });
}

export async function POST(req) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    const body = await req.json();
    let rawItems = [];
    if (Array.isArray(body?.items)) {
      rawItems = body.items;
    } else if (typeof body?.csvText === "string") {
      rawItems = parseCsvRows(body.csvText);
    } else {
      return NextResponse.json({ error: "Provide either items[] JSON or csvText" }, { status: 400 });
    }

    const validated = [];
    for (const item of rawItems) {
      const parsed = ImportItemSchema.safeParse(item);
      if (parsed.success) validated.push(parsed.data);
    }
    if (validated.length === 0) {
      return NextResponse.json({ error: "No valid vocabulary rows found in import payload" }, { status: 400 });
    }

    const result = await adminBulkImportVocab(validated, session.email);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
