import { NextRequest, NextResponse } from "next/server";
import { desc, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { visitors } from "@/db/schema";
import { verifyAdminBasicAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = verifyAdminBasicAuth(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || 1));
    const limit = 25;
    const offset = (page - 1) * limit;
    const db = getDb();

    const rows = await db
      .select({
        ip: visitors.ip,
        country: visitors.country,
        region: visitors.region,
        city: visitors.city,
        org: visitors.org,
        path: visitors.path,
        user_agent: visitors.userAgent,
        visit_count: visitors.visitCount,
        played_video: visitors.playedVideo,
        first_seen: visitors.firstSeen,
        last_seen: visitors.lastSeen,
      })
      .from(visitors)
      .orderBy(desc(visitors.lastSeen))
      .limit(limit)
      .offset(offset);

    const [totals] = await db
      .select({
        unique_ips: sql<number>`count(*)::int`,
        total_hits: sql<number>`coalesce(sum(${visitors.visitCount}), 0)::int`,
      })
      .from(visitors);

    const total = totals?.unique_ips ?? 0;
    return NextResponse.json({
      visitors: rows,
      total,
      unique_ips: total,
      total_hits: totals?.total_hits ?? 0,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load visitors" },
      { status: 500 }
    );
  }
}
