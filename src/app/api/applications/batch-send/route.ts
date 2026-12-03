import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, emailJobs } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";
import {
  checkUserQuota,
  findDuplicateApplication,
  LIMITS,
} from "@/lib/limits";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const body = await req.json();
    const ids: number[] = Array.isArray(body.applicationIds)
      ? body.applicationIds.map(Number).filter(Number.isInteger)
      : [];
    const delaySeconds = Math.max(
      1,
      Number(body.delaySeconds || LIMITS.defaultDelaySeconds)
    );
    const allowDuplicate = Boolean(body.allowDuplicate);

    if (ids.length === 0) {
      return NextResponse.json(
        { error: "Provide at least one application ID." },
        { status: 400 }
      );
    }

    if (ids.length > LIMITS.perBatch) {
      return NextResponse.json(
        {
          error: `Batch size cannot exceed ${LIMITS.perBatch} applications per call.`,
        },
        { status: 400 }
      );
    }

    const quota = await checkUserQuota(user);
    if (!quota.allowed) {
      return NextResponse.json(
        { error: quota.reason || "Quota limit reached." },
        { status: 400 }
      );
    }

    const db = getDb();
    const rows = await db
      .select()
      .from(applications)
      .where(and(eq(applications.userId, user.id), inArray(applications.id, ids)));

    const batchId = crypto.randomBytes(8).toString("hex");
    const skipped: Array<{ id: number; to: string; reason: string }> = [];
    const queued: number[] = [];
    const baseTime = Date.now();

    let availableSlots =
      quota.remainingToday !== null
        ? Math.min(
            quota.remainingToday,
            quota.freeRemaining !== null ? quota.freeRemaining : LIMITS.perBatch
          )
        : LIMITS.perBatch;

    for (const app of rows) {
      if (!app.recruiterEmail || !app.recruiterEmail.includes("@")) {
        skipped.push({
          id: app.id,
          to: app.recruiterEmail || "",
          reason: "missing valid recruiter email",
        });
        continue;
      }

      if (!allowDuplicate) {
        const dup = await findDuplicateApplication(user.id, app.recruiterEmail);
        if (dup && dup.id !== app.id) {
          skipped.push({
            id: app.id,
            to: app.recruiterEmail,
            reason: `already emailed (${dup.status})`,
          });
          continue;
        }
      }

      if (availableSlots <= 0) {
        skipped.push({
          id: app.id,
          to: app.recruiterEmail,
          reason: "quota or daily limit reached",
        });
        continue;
      }

      const scheduledAt = new Date(
        baseTime + queued.length * delaySeconds * 1000
      );

      await db.insert(emailJobs).values({
        userId: user.id,
        applicationId: app.id,
        batchId,
        status: "pending",
        scheduledAt,
      });

      await db
        .update(applications)
        .set({ status: "queued" })
        .where(eq(applications.id, app.id));

      queued.push(app.id);
      availableSlots--;
    }

    return NextResponse.json({
      ok: true,
      batchId,
      queuedCount: queued.length,
      queuedIds: queued,
      skipped,
      delaySeconds,
    });
  } catch (err) {
    return handleApiError(err, "Failed to enqueue batch");
  }
}
