import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";
import { syncRepliesForUser } from "@/lib/sync-replies";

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
    const db = getDb();
    const eligibleUsers = await db
      .select({ userId: userSettings.userId })
      .from(userSettings)
      .where(
        and(
          eq(userSettings.gmailScopeMode, "full"),
          isNotNull(userSettings.gmailRefreshTokenEnc)
        )
      );

    let totalSynced = 0;
    let totalReplies = 0;
    for (const u of eligibleUsers) {
      try {
        const res = await syncRepliesForUser(u.userId);
        totalSynced += res.syncedApplications;
        totalReplies += res.newRepliesCount;
      } catch {
        // Continue syncing other users if one user's token was revoked
      }
    }

    return NextResponse.json({
      usersSynced: eligibleUsers.length,
      syncedApplications: totalSynced,
      newRepliesCount: totalReplies,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const result = await syncRepliesForUser(user.id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err, "Sync failed");
  }
}
