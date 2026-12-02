import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, openEvents, threadMessages } from "@/db/schema";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const appId = Number(id);
    if (!Number.isInteger(appId)) {
      return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
    }

    const db = getDb();
    const [app] = await db
      .select()
      .from(applications)
      .where(eq(applications.id, appId))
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
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load application" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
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
            ? Number(body.selectedResumeId)
            : undefined,
        subject: body.subject,
        body: body.body,
      })
      .where(eq(applications.id, appId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    return NextResponse.json({ application: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update application" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const appId = Number(id);
    if (!Number.isInteger(appId)) {
      return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
    }

    const db = getDb();
    await db.delete(applications).where(eq(applications.id, appId));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete application" },
      { status: 500 }
    );
  }
}
