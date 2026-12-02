import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, threadMessages } from "@/db/schema";
import { sendGmailMessage } from "@/lib/gmail";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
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
      .where(eq(applications.id, appId))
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
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send reply" },
      { status: 500 }
    );
  }
}
