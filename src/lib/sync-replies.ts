import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  applications,
  resumes,
  threadMessages,
  userSettings,
} from "@/db/schema";
import {
  fetchThreadMessages,
  listRecentIncomingThreadIds,
  ParsedGmailMessage,
} from "@/lib/gmail";
import { getAIProvider } from "@/lib/ai";

function isBounceMessage(msg: ParsedGmailMessage): boolean {
  const from = (msg.fromEmail || "").toLowerCase();
  const subject = (msg.subject || "").toLowerCase();
  const body = (msg.bodyText || "").toLowerCase();

  if (from.includes("mailer-daemon") || from.includes("postmaster")) {
    return true;
  }

  return (
    subject.includes("delivery status notification") ||
    subject.includes("undelivered mail") ||
    subject.includes("mail delivery failed") ||
    body.includes("address not found") ||
    body.includes("user unknown") ||
    body.includes("does not exist")
  );
}

export async function syncRepliesForUser(userId: number) {
  const db = getDb();
  const activeApps = await db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.userId, userId),
        inArray(applications.status, ["sent", "opened", "replied"])
      )
    );

  let newRepliesCount = 0;
  let rateLimited = false;

  // 1 cheap messages.list call (5 quota units) finds which threads actually
  // received incoming mail/bounces in the last 30 days instead of fetching every thread.
  const incomingThreadIds = await listRecentIncomingThreadIds(userId, 30);
  const threadsToSync = activeApps.filter(
    (app) => app.gmailThreadId && incomingThreadIds.has(app.gmailThreadId)
  );

  for (const app of threadsToSync) {
    if (!app.gmailThreadId) continue;

    let gmailMessages: ParsedGmailMessage[];
    try {
      gmailMessages = await fetchThreadMessages(userId, app.gmailThreadId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (/quota|rateLimitExceeded|429/i.test(msg)) {
        rateLimited = true;
        break;
      }
      throw err;
    }

    // Small pause between thread fetches to stay well below per-minute burst limits
    await new Promise((r) => setTimeout(r, 150));
    const existingRows = await db
      .select({ gmailMessageId: threadMessages.gmailMessageId })
      .from(threadMessages)
      .where(eq(threadMessages.applicationId, app.id));

    const existingIds = new Set(existingRows.map((r) => r.gmailMessageId));
    const newlyReceived = gmailMessages.filter(
      (m) => m.gmailMessageId && !existingIds.has(m.gmailMessageId)
    );

    if (newlyReceived.length === 0) continue;

    let hasRecruiterReply = false;
    let hasBounce = false;
    for (const msg of newlyReceived) {
      const bounced = !msg.isFromMe && isBounceMessage(msg);
      const senderType = msg.isFromMe
        ? "me"
        : bounced
          ? "system_bounce"
          : "recruiter";

      await db
        .insert(threadMessages)
        .values({
          applicationId: app.id,
          gmailMessageId: msg.gmailMessageId,
          sender: senderType,
          fromEmail: msg.fromEmail,
          subject: msg.subject,
          bodyText: msg.bodyText || "(empty message)",
          receivedAt: msg.receivedAt,
        })
        .onConflictDoNothing();

      if (bounced) {
        hasBounce = true;
      } else if (!msg.isFromMe) {
        hasRecruiterReply = true;
        newRepliesCount++;
      }
    }

    if (hasBounce && !hasRecruiterReply) {
      await db
        .update(applications)
        .set({ status: "bounced" })
        .where(eq(applications.id, app.id));
    }

    if (hasRecruiterReply) {
      await db
        .update(applications)
        .set({ status: "replied" })
        .where(eq(applications.id, app.id));

      const fullThread = await db
        .select()
        .from(threadMessages)
        .where(eq(threadMessages.applicationId, app.id))
        .orderBy(asc(threadMessages.receivedAt));

      let resumeText = "";
      if (app.selectedResumeId) {
        const [resRow] = await db
          .select({ extractedText: resumes.extractedText })
          .from(resumes)
          .where(eq(resumes.id, app.selectedResumeId))
          .limit(1);
        resumeText = resRow?.extractedText || "";
      }

      try {
        const [settings] = await db
          .select()
          .from(userSettings)
          .where(eq(userSettings.userId, userId))
          .limit(1);

        const ai = await getAIProvider("default", userId);
        const suggestion = await ai.suggestNextReply({
          company: app.company,
          role: app.role,
          jdText: app.jdText,
          resumeText,
          thread: fullThread.map((t) => ({
            sender: t.sender,
            bodyText: t.bodyText,
            receivedAt: t.receivedAt.toISOString(),
          })),
          senderProfile: settings
            ? {
                name: settings.senderName,
                phone: settings.senderPhone,
                linkedin: settings.senderLinkedin,
                github: settings.senderGithub,
                portfolio: settings.senderPortfolio,
                reasonForJobChange: settings.reasonForJobChange,
                extraData: settings.extraData,
              }
            : undefined,
        });

        const latestRecruiterMsg = [...fullThread]
          .reverse()
          .find((t) => t.sender === "recruiter");

        if (latestRecruiterMsg) {
          await db
            .update(threadMessages)
            .set({
              replyCategory: suggestion.replyCategory,
              aiSuggestedReplies: suggestion.suggestedReplies,
            })
            .where(eq(threadMessages.id, latestRecruiterMsg.id));
        }
      } catch {
        // Don't fail the whole sync if AI suggestion generation fails
      }
    }
  }

  return {
    syncedApplications: threadsToSync.length,
    newRepliesCount,
    rateLimited,
  };
}
