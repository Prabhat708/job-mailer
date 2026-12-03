import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, threadMessages } from "@/db/schema";
import { sendGmailMessage } from "@/lib/gmail";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

export async function POST(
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

    const { bodyText } = await req.json();
    if (!bodyText || !String(bodyText).trim()) {
      return NextResponse.json(
        { error: "Reply body cannot be empty" },
        { status: 400 }
      );
    }

    const db = getDb();
    const [app] = await db
      .select()
      .from(applications)
      .where(and(eq(applications.id, appId), eq(applications.userId, user.id)))
      .limit(1);

    if (!app || !app.gmailThreadId) {
      return NextResponse.json(
        { error: "Sent application thread not found" },
        { status: 404 }
      );
    }

    const replySubject = app.subject.toLowerCase().startsWith("re:")
      ? app.subject
      : `Re: ${app.subject}`;

    const sent = await sendGmailMessage({
      userId: user.id,
      to: app.recruiterEmail,
      subject: replySubject,
      bodyText: String(bodyText).trim(),
      threadId: app.gmailThreadId,
    });

    if (sent.id) {
      await db
        .insert(threadMessages)
        .values({
          applicationId: appId,
          gmailMessageId: sent.id,
          sender: "me",
          subject: replySubject,
          bodyText: String(bodyText).trim(),
          receivedAt: new Date(),
        })
        .onConflictDoNothing();
    }

    return NextResponse.json({ ok: true, gmailMessageId: sent.id });
  } catch (err) {
    return handleApiError(err, "Failed to send reply");
  }
}
