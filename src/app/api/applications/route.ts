import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { desc, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, openEvents, resumes, threadMessages } from "@/db/schema";

export async function GET() {
  try {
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
        subject: applications.subject,
        status: applications.status,
        aiProviderUsed: applications.aiProviderUsed,
        sentAt: applications.sentAt,
        createdAt: applications.createdAt,
        openCount: sql<number>`(SELECT count(*)::int FROM ${openEvents} WHERE ${openEvents.applicationId} = ${applications.id})`,
        replyCount: sql<number>`(SELECT count(*)::int FROM ${threadMessages} WHERE ${threadMessages.applicationId} = ${applications.id} AND ${threadMessages.sender} = 'recruiter')`,
      })
      .from(applications)
      .leftJoin(resumes, sql`${applications.selectedResumeId} = ${resumes.id}`)
      .orderBy(desc(applications.createdAt));

    return NextResponse.json({ applications: rows });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load applications",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = getDb();
    const trackingToken = crypto.randomBytes(16).toString("hex");

    const [created] = await db
      .insert(applications)
      .values({
        company: String(body.company || "").trim() || "Unknown Company",
        role: String(body.role || "").trim() || "Application",
        recruiterName: body.recruiterName ? String(body.recruiterName).trim() : null,
        recruiterEmail: String(body.recruiterEmail || "").trim(),
        jdText: String(body.jdText || "").trim(),
        selectedResumeId: body.selectedResumeId
          ? Number(body.selectedResumeId)
          : null,
        subject: String(body.subject || "").trim(),
        body: String(body.body || ""),
        trackingToken,
        status: "draft",
        aiProviderUsed: "manual",
      })
      .returning();

    return NextResponse.json({ application: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to create draft",
      },
      { status: 500 }
    );
  }
}
