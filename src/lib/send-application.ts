import crypto from "crypto";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  applications,
  resumes,
  savedLinks,
  threadMessages,
  UserRow,
} from "@/db/schema";
import { sendGmailMessage } from "@/lib/gmail";
import { checkUserQuota, findDuplicateApplication } from "@/lib/limits";

export async function sendApplicationForUser(params: {
  user: UserRow;
  applicationId: number;
  allowDuplicate?: boolean;
}): Promise<{
  ok: boolean;
  error?: string;
  messageId?: string;
  threadId?: string;
  application?: typeof applications.$inferSelect;
}> {
  const { user, applicationId, allowDuplicate = false } = params;
  const db = getDb();

  const [app] = await db
    .select()
    .from(applications)
    .where(
      and(eq(applications.id, applicationId), eq(applications.userId, user.id))
    )
    .limit(1);

  if (!app) {
    return { ok: false, error: "Application not found." };
  }

  if (!app.recruiterEmail || !app.recruiterEmail.includes("@")) {
    return {
      ok: false,
      error: "Valid recruiter email is required before sending.",
    };
  }

  const quota = await checkUserQuota(user);
  if (!quota.allowed) {
    return { ok: false, error: quota.reason || "Sending quota reached." };
  }

  if (!allowDuplicate) {
    const dup = await findDuplicateApplication(user.id, app.recruiterEmail);
    if (dup && dup.id !== app.id) {
      return {
        ok: false,
        error: `Already emailed ${app.recruiterEmail} (${dup.company}, status: ${dup.status}).`,
      };
    }
  }

  const baseUrl = (process.env.APP_BASE_URL || "http://localhost:3000").replace(
    /\/$/,
    ""
  );
  const mode = app.attachmentMode || "pdf";

  let attachment: { filename: string; base64Data: string } | undefined;
  if ((mode === "pdf" || mode === "both") && app.selectedResumeId) {
    const [resume] = await db
      .select()
      .from(resumes)
      .where(
        and(eq(resumes.id, app.selectedResumeId), eq(resumes.userId, user.id))
      )
      .limit(1);
    if (resume) {
      attachment = {
        filename: resume.filename,
        base64Data: resume.fileData,
      };
    }
  }

  let trackedLink: { url: string; label?: string } | undefined;
  let linkClickToken = app.linkClickToken;
  let resolvedLinkId = app.linkId;

  if (mode === "link" || mode === "both") {
    let targetLink = null;
    if (resolvedLinkId) {
      const [found] = await db
        .select()
        .from(savedLinks)
        .where(
          and(eq(savedLinks.id, resolvedLinkId), eq(savedLinks.userId, user.id))
        )
        .limit(1);
      targetLink = found ?? null;
    } else {
      const [def] = await db
        .select()
        .from(savedLinks)
        .where(
          and(eq(savedLinks.userId, user.id), eq(savedLinks.isDefault, true))
        )
        .limit(1);
      targetLink = def ?? null;
      if (targetLink) resolvedLinkId = targetLink.id;
    }

    if (targetLink) {
      if (!linkClickToken) {
        linkClickToken = crypto.randomBytes(16).toString("hex");
      }
      trackedLink = {
        url: `${baseUrl}/api/go/${linkClickToken}`,
        label: `Resume (${targetLink.name})`,
      };
    } else if (mode === "link") {
      return {
        ok: false,
        error:
          "Attachment mode is set to tracked link, but no saved link was found.",
      };
    }
  }

  const trackingPixelUrl = `${baseUrl}/api/track/${app.trackingToken}`;

  try {
    const sent = await sendGmailMessage({
      userId: user.id,
      to: app.recruiterEmail,
      subject: app.subject,
      bodyText: app.body,
      trackingPixelUrl,
      trackedLink,
      attachment,
    });

    const [updated] = await db
      .update(applications)
      .set({
        linkId: resolvedLinkId,
        linkClickToken,
        gmailMessageId: sent.id,
        gmailThreadId: sent.threadId,
        status: "sent",
        sendError: null,
        sentAt: new Date(),
      })
      .where(eq(applications.id, app.id))
      .returning();

    if (sent.id) {
      await db
        .insert(threadMessages)
        .values({
          applicationId: app.id,
          gmailMessageId: sent.id,
          sender: "me",
          subject: app.subject,
          bodyText: app.body,
          receivedAt: new Date(),
        })
        .onConflictDoNothing();
    }

    return {
      ok: true,
      messageId: sent.id,
      threadId: sent.threadId,
      application: updated,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send email";
    await db
      .update(applications)
      .set({
        status: "failed",
        sendError: message,
      })
      .where(eq(applications.id, app.id));
    return { ok: false, error: message };
  }
}
