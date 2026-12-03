import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { emailJobs, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { sendApplicationForUser } from "@/lib/send-application";

async function processQueue(userIdFilter?: number, maxJobs = 10) {
  const db = getDb();
  const now = new Date();

  const whereClause = userIdFilter
    ? and(
        eq(emailJobs.status, "pending"),
        eq(emailJobs.userId, userIdFilter),
        lte(emailJobs.scheduledAt, now)
      )
    : and(eq(emailJobs.status, "pending"), lte(emailJobs.scheduledAt, now));

  const dueJobs = await db
    .select()
    .from(emailJobs)
    .where(whereClause)
    .orderBy(asc(emailJobs.scheduledAt))
    .limit(maxJobs);

  let sent = 0;
  let failed = 0;

  for (const job of dueJobs) {
    await db
      .update(emailJobs)
      .set({ status: "processing", attempts: job.attempts + 1 })
      .where(eq(emailJobs.id, job.id));

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, job.userId))
      .limit(1);

    if (!user) {
      await db
        .update(emailJobs)
        .set({
          status: "failed",
          lastError: "User not found",
          processedAt: new Date(),
        })
        .where(eq(emailJobs.id, job.id));
      failed++;
      continue;
    }

    const res = await sendApplicationForUser({
      user,
      applicationId: job.applicationId,
    });

    if (res.ok) {
      await db
        .update(emailJobs)
        .set({ status: "sent", processedAt: new Date() })
        .where(eq(emailJobs.id, job.id));
      sent++;
    } else {
      await db
        .update(emailJobs)
        .set({
          status: "failed",
          lastError: res.error || "Send failed",
          processedAt: new Date(),
        })
        .where(eq(emailJobs.id, job.id));
      failed++;
    }
  }

  return { processed: dueJobs.length, sent, failed };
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
    const result = await processQueue(undefined, 25);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Queue processing failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const result = await processQueue(user.id, 10);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Queue processing failed" },
      { status: 500 }
    );
  }
}
