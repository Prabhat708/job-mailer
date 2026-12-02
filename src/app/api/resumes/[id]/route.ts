import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { resumes } from "@/db/schema";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const resumeId = Number(id);
    if (!Number.isInteger(resumeId)) {
      return NextResponse.json({ error: "Invalid resume ID" }, { status: 400 });
    }

    const db = getDb();
    await db.delete(resumes).where(eq(resumes.id, resumeId));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete resume" },
      { status: 500 }
    );
  }
}
