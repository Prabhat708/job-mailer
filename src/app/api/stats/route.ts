import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  applications,
  emailJobs,
  openEvents,
  savedLinks,
  userSettings,
} from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";
import { checkUserQuota } from "@/lib/limits";
import { classifyFollowUpSignal } from "@/lib/signals";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const db = getDb();

    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, user.id))
      .limit(1);

    const links = await db
      .select()
      .from(savedLinks)
      .where(eq(savedLinks.userId, user.id))
      .orderBy(desc(savedLinks.isDefault), desc(savedLinks.updatedAt));

    const defLink = links.find((l) => l.isDefault) || links[0] || null;
    const quota = await checkUserQuota(user);

    const appRows = await db
      .select({
        id: applications.id,
        to_email: applications.recruiterEmail,
        company: applications.company,
        role: applications.role,
        subject: applications.subject,
        status: applications.status,
        error: applications.sendError,
        sent_at: applications.sentAt,
        created_at: applications.createdAt,
        link_name: savedLinks.name,
        open_count: sql<number>`(SELECT count(*)::int FROM ${openEvents} WHERE ${openEvents.applicationId} = ${applications.id})`,
        first_opened_at: sql<string | null>`(SELECT min(${openEvents.openedAt}) FROM ${openEvents} WHERE ${openEvents.applicationId} = ${applications.id})`,
        last_opened_at: sql<string | null>`(SELECT max(${openEvents.openedAt}) FROM ${openEvents} WHERE ${openEvents.applicationId} = ${applications.id})`,
      })
      .from(applications)
      .leftJoin(savedLinks, eq(applications.linkId, savedLinks.id))
      .where(eq(applications.userId, user.id))
      .orderBy(desc(applications.createdAt));

    const sentRows = appRows.filter(
      (r) => r.status !== "draft" && r.status !== "queued"
    );

    const totalOpens = sentRows.reduce((s, r) => s + (r.open_count || 0), 0);
    const openedSends = sentRows.filter((r) => (r.open_count || 0) > 0).length;

    const companyMap = new Map<
      string,
      {
        company: string;
        total_opens: number;
        opened_sends: number;
        first_opened_at: string | null;
        last_opened_at: string | null;
      }
    >();

    for (const row of sentRows) {
      if (!row.company || row.open_count <= 0) continue;
      const prev = companyMap.get(row.company);
      if (!prev) {
        companyMap.set(row.company, {
          company: row.company,
          total_opens: row.open_count,
          opened_sends: 1,
          first_opened_at: row.first_opened_at,
          last_opened_at: row.last_opened_at,
        });
      } else {
        prev.total_opens += row.open_count;
        prev.opened_sends += 1;
        if (
          row.first_opened_at &&
          (!prev.first_opened_at || row.first_opened_at < prev.first_opened_at)
        ) {
          prev.first_opened_at = row.first_opened_at;
        }
        if (
          row.last_opened_at &&
          (!prev.last_opened_at || row.last_opened_at > prev.last_opened_at)
        ) {
          prev.last_opened_at = row.last_opened_at;
        }
      }
    }

    const company_opens = [...companyMap.values()].sort((a, b) =>
      (b.last_opened_at || "").localeCompare(a.last_opened_at || "")
    );

    const uniqueCompanies = new Set(
      sentRows.map((r) => r.company.trim().toLowerCase()).filter(Boolean)
    ).size;

    const signals = sentRows
      .map((r) => ({
        id: r.id,
        company: r.company,
        role: r.role,
        to_email: r.to_email,
        open_count: r.open_count,
        ...classifyFollowUpSignal({
          company: r.company,
          openCount: r.open_count,
          lastOpenedAt: r.last_opened_at,
          sentAt: r.sent_at,
        }),
      }))
      .sort((a, b) => b.priority - a.priority || b.open_count - a.open_count);

    const [queuedRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(emailJobs)
      .where(
        and(eq(emailJobs.userId, user.id), eq(emailJobs.status, "pending"))
      );

    return NextResponse.json({
      email: user.email,
      name: settings?.senderName || user.name,
      link: defLink?.url ?? null,
      default_link_name: defLink?.name ?? null,
      links: links.map((l) => ({
        id: l.id,
        name: l.name,
        url: l.url,
        description: l.description,
        is_default: l.isDefault,
        updated_at: l.updatedAt,
      })),
      linkedin_url: settings?.senderLinkedin ?? null,
      github_url: settings?.senderGithub ?? null,
      reason_for_job_change: settings?.reasonForJobChange ?? null,
      extra_data: settings?.extraData ?? null,
      plan: quota.plan,
      subscribed_at: user.subscribedAt,
      subscription_ends_at: user.subscriptionEndsAt,
      free_email_limit: quota.freeLimit,
      free_remaining: quota.freeRemaining,
      total_sent: quota.totalSent,
      total_failed: quota.totalFailed,
      total_opens: totalOpens,
      opened_sends: openedSends,
      sent_last_24h: quota.sentLast24h,
      daily_limit: quota.dailyLimit,
      remaining_today: quota.remainingToday,
      queued_jobs: queuedRow?.count ?? 0,
      companies: uniqueCompanies,
      company_opens,
      signals,
      recent: sentRows.slice(0, 20).map((r) => ({
        ...r,
        success: r.status !== "failed" && r.status !== "bounced",
      })),
    });
  } catch (err) {
    return handleApiError(err, "Failed to load stats");
  }
}
