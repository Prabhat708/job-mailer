import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { extractText } from "unpdf";
import { getDb } from "@/db";
import { resumes } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const db = getDb();
    const rows = await db
      .select({
        id: resumes.id,
        label: resumes.label,
        filename: resumes.filename,
        extractedText: resumes.extractedText,
        createdAt: resumes.createdAt,
      })
      .from(resumes)
      .where(eq(resumes.userId, user.id))
      .orderBy(desc(resumes.createdAt));

    return NextResponse.json({ resumes: rows });
  } catch (err) {
    return handleApiError(err, "Failed to load resumes");
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const label = String(formData.get("label") || "").trim();

    if (!file) {
      return NextResponse.json({ error: "PDF file is required" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const uint8Copy = new Uint8Array(arrayBuffer.slice(0));
    const { text } = await extractText(uint8Copy, { mergePages: true });
    const extractedText = (text || "").trim();

    if (!extractedText) {
      return NextResponse.json(
        {
          error:
            "Could not extract text from this PDF. Please upload a text-based PDF (not a scanned image).",
        },
        { status: 400 }
      );
    }

    const db = getDb();
    const [inserted] = await db
      .insert(resumes)
      .values({
        userId: user.id,
        label: label || file.name.replace(/\.pdf$/i, ""),
        filename: file.name,
        fileData: base64Data,
        extractedText,
      })
      .returning({
        id: resumes.id,
        label: resumes.label,
        filename: resumes.filename,
        extractedText: resumes.extractedText,
        createdAt: resumes.createdAt,
      });

    return NextResponse.json({ resume: inserted }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "Failed to upload resume");
  }
}
