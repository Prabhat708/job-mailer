import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, openEvents, threadMessages } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await context.params;
    const appId = Number(id);
    if (!Number.isInteger(appId)) {
      return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
    }

    const db = getDb();
    const [app] = await db
      .select()
      .from(applications)
      .where(and(eq(applications.id, appId), eq(applications.userId, user.id)))
      .limit(1);

    if (!app) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    const opens = await db
      .select()
      .from(openEvents)
      .where(eq(openEvents.applicationId, appId))
      .orderBy(desc(openEvents.openedAt));

    const messages = await db
      .select()
      .from(threadMessages)
      .where(eq(threadMessages.applicationId, appId))
      .orderBy(asc(threadMessages.receivedAt));

    return NextResponse.json({ application: app, openEvents: opens, messages });
  } catch (err) {
    return handleApiError(err, "Failed to load application");
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await context.params;
    const appId = Number(id);
    if (!Number.isInteger(appId)) {
      return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
    }

    const body = await req.json();
    const db = getDb();
    const [updated] = await db
      .update(applications)
      .set({
        company: body.company,
        role: body.role,
        recruiterName: body.recruiterName ?? null,
        recruiterEmail: body.recruiterEmail,
        selectedResumeId:
          body.selectedResumeId !== undefined
            ? body.selectedResumeId
              ? Number(body.selectedResumeId)
              : null
            : undefined,
        linkId:
          body.linkId !== undefined
            ? body.linkId
              ? Number(body.linkId)
              : null
            : undefined,
        attachmentMode:
          body.attachmentMode !== undefined ? body.attachmentMode : undefined,
        sourceUrl: body.sourceUrl !== undefined ? body.sourceUrl : undefined,
        subject: body.subject,
        body: body.body,
      })
      .where(and(eq(applications.id, appId), eq(applications.userId, user.id)))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    return NextResponse.json({ application: updated });
  } catch (err) {
    return handleApiError(err, "Failed to update application");
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await context.params;
    const appId = Number(id);
    if (!Number.isInteger(appId)) {
      return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
    }

    const db = getDb();
    await db
      .delete(applications)
      .where(and(eq(applications.id, appId), eq(applications.userId, user.id)));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, "Failed to delete application");
  }
}
