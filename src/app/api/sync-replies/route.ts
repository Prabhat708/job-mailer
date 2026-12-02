import { NextRequest, NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { appSettings, applications, resumes, threadMessages } from "@/db/schema";
import { fetchThreadMessages, ParsedGmailMessage } from "@/lib/gmail";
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

async function runSync() {
  const db = getDb();
  const activeApps = await db
    .select()
    .from(applications)
    .where(inArray(applications.status, ["sent", "opened", "replied"]));

  let newRepliesCount = 0;

  for (const app of activeApps) {
    if (!app.gmailThreadId) continue;

    const gmailMessages = await fetchThreadMessages(app.gmailThreadId);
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
          .from(appSettings)
          .where(eq(appSettings.id, 1))
          .limit(1);

        const ai = await getAIProvider("default");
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
                portfolio: settings.senderPortfolio,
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

  return { syncedApplications: activeApps.length, newRepliesCount };
}

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  const querySecret = req.nextUrl.searchParams.get("secret");

  if (
    cronSecret &&
    authHeader !== `Bearer ${cronSecret}` &&
    querySecret !== cronSecret
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await runSync();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const result = await runSync();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}
