import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { resumes } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await context.params;
    const resumeId = Number(id);
    if (!Number.isInteger(resumeId)) {
      return NextResponse.json({ error: "Invalid resume ID" }, { status: 400 });
    }

    const db = getDb();
    await db
      .delete(resumes)
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, user.id)));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, "Failed to delete resume");
  }
}
