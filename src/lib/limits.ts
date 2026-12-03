import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, UserRow } from "@/db/schema";

export const LIMITS = {
  perDay: Number(process.env.DAILY_EMAIL_LIMIT || 80),
  perBatch: 25,
  defaultDelaySeconds: Number(process.env.EMAIL_DELAY_SECONDS || 5),
};

export interface QuotaStatus {
  allowed: boolean;
  reason?: string;
  plan: string;
  totalSent: number;
  totalFailed: number;
  sentLast24h: number;
  dailyLimit: number;
  remainingToday: number;
  freeLimit: number | null;
  freeRemaining: number | null;
}

export async function checkUserQuota(user: UserRow): Promise<QuotaStatus> {
  const db = getDb();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [counts] = await db
    .select({
      totalSent: sql<number>`count(*) filter (where ${applications.status} in ('sent', 'opened', 'replied'))::int`,
      totalFailed: sql<number>`count(*) filter (where ${applications.status} in ('failed', 'bounced'))::int`,
      sentLast24h: sql<number>`count(*) filter (where ${applications.status} in ('sent', 'opened', 'replied', 'queued') and ${applications.sentAt} >= ${since})::int`,
    })
    .from(applications)
    .where(eq(applications.userId, user.id));

  const totalSent = counts?.totalSent ?? 0;
  const totalFailed = counts?.totalFailed ?? 0;
  const sentLast24h = counts?.sentLast24h ?? 0;
  const dailyLimit = user.dailyLimit || LIMITS.perDay;
  const remainingToday = Math.max(0, dailyLimit - sentLast24h);

  if (remainingToday <= 0) {
    return {
      allowed: false,
      reason: `Daily limit of ${dailyLimit} emails in 24 hours reached to protect your Gmail quota.`,
      plan: "free",
      totalSent,
      totalFailed,
      sentLast24h,
      dailyLimit,
      remainingToday: 0,
      freeLimit: null,
      freeRemaining: null,
    };
  }

  return {
    allowed: true,
    plan: "free",
    totalSent,
    totalFailed,
    sentLast24h,
    dailyLimit,
    remainingToday,
    freeLimit: null,
    freeRemaining: null,
  };
}

export async function findDuplicateApplication(
  userId: number,
  recruiterEmail: string
): Promise<{ id: number; company: string; status: string; sentAt: Date | null } | null> {
  const email = recruiterEmail.trim().toLowerCase();
  if (!email) return null;
  const db = getDb();
  const [existing] = await db
    .select({
      id: applications.id,
      company: applications.company,
      status: applications.status,
      sentAt: applications.sentAt,
    })
    .from(applications)
    .where(
      and(
        eq(applications.userId, userId),
        sql`lower(${applications.recruiterEmail}) = ${email}`,
        inArray(applications.status, ["queued", "sent", "opened", "replied"])
      )
    )
    .limit(1);

  return existing ?? null;
}

export async function getSentCountSince(
  userId: number,
  since: Date
): Promise<number> {
  const db = getDb();
  const [row] = await db
    .select({
      count: sql<number>`count(*)::int`,
    })
    .from(applications)
    .where(
      and(
        eq(applications.userId, userId),
        inArray(applications.status, ["sent", "opened", "replied", "queued"]),
        gte(applications.sentAt, since)
      )
    );
  return row?.count ?? 0;
}
