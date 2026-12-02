import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, resumes, threadMessages } from "@/db/schema";
import { sendGmailMessage } from "@/lib/gmail";

export async function POST(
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
    if (!app.recruiterEmail || !app.recruiterEmail.includes("@")) {
      return NextResponse.json(
        { error: "Valid recruiter email is required before sending." },
        { status: 400 }
      );
    }

    let attachment: { filename: string; base64Data: string } | undefined;
    if (app.selectedResumeId) {
      const [resume] = await db
        .select()
        .from(resumes)
        .where(eq(resumes.id, app.selectedResumeId))
        .limit(1);
      if (resume) {
        attachment = {
          filename: resume.filename,
          base64Data: resume.fileData,
        };
      }
    }

    const baseUrl = (process.env.APP_BASE_URL || "http://localhost:3000").replace(
      /\/$/,
      ""
    );
    const trackingPixelUrl = `${baseUrl}/api/track/${app.trackingToken}`;

    const sent = await sendGmailMessage({
      to: app.recruiterEmail,
      subject: app.subject,
      bodyText: app.body,
      trackingPixelUrl,
      attachment,
    });

    const [updated] = await db
      .update(applications)
      .set({
        gmailMessageId: sent.id,
        gmailThreadId: sent.threadId,
        status: "sent",
        sentAt: new Date(),
      })
      .where(eq(applications.id, appId))
      .returning();

    if (sent.id) {
      await db
        .insert(threadMessages)
        .values({
          applicationId: appId,
          gmailMessageId: sent.id,
          sender: "me",
          subject: app.subject,
          bodyText: app.body,
          receivedAt: new Date(),
        })
        .onConflictDoNothing();
    }

    return NextResponse.json({ application: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send email" },
      { status: 500 }
    );
  }
}
