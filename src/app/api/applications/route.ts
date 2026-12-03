import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  applications,
  openEvents,
  resumes,
  savedLinks,
  threadMessages,
} from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";
import { classifyFollowUpSignal } from "@/lib/signals";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const db = getDb();
    const rows = await db
      .select({
        id: applications.id,
        company: applications.company,
        role: applications.role,
        recruiterName: applications.recruiterName,
        recruiterEmail: applications.recruiterEmail,
        selectedResumeId: applications.selectedResumeId,
        resumeLabel: resumes.label,
        linkId: applications.linkId,
        linkName: savedLinks.name,
        attachmentMode: applications.attachmentMode,
        sourceUrl: applications.sourceUrl,
        subject: applications.subject,
        status: applications.status,
        sendError: applications.sendError,
        aiProviderUsed: applications.aiProviderUsed,
        sentAt: applications.sentAt,
        createdAt: applications.createdAt,
        openCount: sql<number>`(SELECT count(*)::int FROM ${openEvents} WHERE ${openEvents.applicationId} = ${applications.id})`,
        pixelOpenCount: sql<number>`(SELECT count(*)::int FROM ${openEvents} WHERE ${openEvents.applicationId} = ${applications.id} AND ${openEvents.eventType} = 'pixel')`,
        linkClickCount: sql<number>`(SELECT count(*)::int FROM ${openEvents} WHERE ${openEvents.applicationId} = ${applications.id} AND ${openEvents.eventType} = 'link_click')`,
        lastOpenedAt: sql<string | null>`(SELECT max(${openEvents.openedAt}) FROM ${openEvents} WHERE ${openEvents.applicationId} = ${applications.id})`,
        replyCount: sql<number>`(SELECT count(*)::int FROM ${threadMessages} WHERE ${threadMessages.applicationId} = ${applications.id} AND ${threadMessages.sender} = 'recruiter')`,
      })
      .from(applications)
      .leftJoin(resumes, sql`${applications.selectedResumeId} = ${resumes.id}`)
      .leftJoin(savedLinks, sql`${applications.linkId} = ${savedLinks.id}`)
      .where(eq(applications.userId, user.id))
      .orderBy(desc(applications.createdAt));

    const enriched = rows.map((r) => {
      const sig =
        r.sentAt || r.openCount > 0
          ? classifyFollowUpSignal({
              company: r.company,
              openCount: r.openCount,
              lastOpenedAt: r.lastOpenedAt,
              sentAt: r.sentAt,
            })
          : null;
      return {
        ...r,
        signal: sig?.signal ?? null,
        signalHeadline: sig?.headline ?? null,
        signalAction: sig?.action ?? null,
      };
    });

    return NextResponse.json({ applications: enriched });
  } catch (err) {
    return handleApiError(err, "Failed to load applications");
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const body = await req.json();
    const db = getDb();
    const trackingToken = crypto.randomBytes(16).toString("hex");
    const linkClickToken = crypto.randomBytes(16).toString("hex");

    const [created] = await db
      .insert(applications)
      .values({
        userId: user.id,
        company: String(body.company || "").trim() || "Unknown Company",
        role: String(body.role || "").trim() || "Application",
        recruiterName: body.recruiterName
          ? String(body.recruiterName).trim()
          : null,
        recruiterEmail: String(body.recruiterEmail || "").trim(),
        jdText: String(body.jdText || "").trim(),
        selectedResumeId: body.selectedResumeId
          ? Number(body.selectedResumeId)
          : null,
        linkId: body.linkId ? Number(body.linkId) : null,
        attachmentMode: String(body.attachmentMode || "pdf"),
        sourceUrl: body.sourceUrl ? String(body.sourceUrl).trim() : null,
        subject: String(body.subject || "").trim(),
        body: String(body.body || ""),
        trackingToken,
        linkClickToken,
        status: "draft",
        aiProviderUsed: "manual",
      })
      .returning();

    return NextResponse.json({ application: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "Failed to create draft");
  }
}
