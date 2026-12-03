import { NextRequest, NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, savedLinks, users, userSettings } from "@/db/schema";
import { verifyAdminBasicAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = verifyAdminBasicAuth(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const db = getDb();
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const rows = await db
      .select({
        google_sub: users.googleSub,
        email: users.email,
        name: users.name,
        plan: users.plan,
        subscribed_at: users.subscribedAt,
        subscription_ends_at: users.subscriptionEndsAt,
        created_at: users.createdAt,
        linkedin_url: userSettings.senderLinkedin,
        github_url: userSettings.senderGithub,
        reason_for_job_change: userSettings.reasonForJobChange,
        link: sql<string | null>`(SELECT ${savedLinks.url} FROM ${savedLinks} WHERE ${savedLinks.userId} = ${users.id} AND ${savedLinks.isDefault} = true LIMIT 1)`,
        sent: sql<number>`(SELECT count(*)::int FROM ${applications} WHERE ${applications.userId} = ${users.id} AND ${applications.status} in ('sent', 'opened', 'replied'))`,
        failed: sql<number>`(SELECT count(*)::int FROM ${applications} WHERE ${applications.userId} = ${users.id} AND ${applications.status} in ('failed', 'bounced'))`,
        sent_24h: sql<number>`(SELECT count(*)::int FROM ${applications} WHERE ${applications.userId} = ${users.id} AND ${applications.status} in ('sent', 'opened', 'replied') AND ${applications.sentAt} >= ${since})`,
        last_sent_at: sql<string | null>`(SELECT max(${applications.sentAt}) FROM ${applications} WHERE ${applications.userId} = ${users.id})`,
      })
      .from(users)
      .leftJoin(userSettings, eq(userSettings.userId, users.id))
      .orderBy(desc(users.createdAt));

    return NextResponse.json({ users: rows });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load users" },
      { status: 500 }
    );
  }
}
