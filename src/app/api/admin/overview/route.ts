import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, users } from "@/db/schema";
import { verifyAdminBasicAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = verifyAdminBasicAuth(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const db = getDb();
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [userCounts] = await db
      .select({
        users: sql<number>`count(*)::int`,
        subscribed: sql<number>`count(*) filter (where ${users.plan} = 'pro')::int`,
      })
      .from(users);

    const [appCounts] = await db
      .select({
        sent: sql<number>`count(*) filter (where ${applications.status} in ('sent', 'opened', 'replied'))::int`,
        failed: sql<number>`count(*) filter (where ${applications.status} in ('failed', 'bounced'))::int`,
        sent_24h: sql<number>`count(*) filter (where ${applications.status} in ('sent', 'opened', 'replied') and ${applications.sentAt} >= ${since})::int`,
      })
      .from(applications);

    return NextResponse.json({
      users: userCounts?.users ?? 0,
      subscribed: userCounts?.subscribed ?? 0,
      sent: appCounts?.sent ?? 0,
      failed: appCounts?.failed ?? 0,
      sent_24h: appCounts?.sent_24h ?? 0,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin overview failed" },
      { status: 500 }
    );
  }
}
