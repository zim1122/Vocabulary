import { NextResponse } from "next/server";
import { getBooks } from "@/lib/repository";

export async function GET() {
  try {
    const books = await getBooks();
    return NextResponse.json({ books });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
