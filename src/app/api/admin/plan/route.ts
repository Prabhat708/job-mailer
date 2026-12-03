import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { verifyAdminBasicAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const auth = verifyAdminBasicAuth(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const googleSub = String(body.google_sub || "").trim();
    const plan = body.plan === "pro" ? "pro" : "free";
    const months = Math.max(1, Number(body.months || 1));

    if (!googleSub) {
      return NextResponse.json(
        { error: "google_sub is required" },
        { status: 400 }
      );
    }

    const now = new Date();
    const endsAt =
      plan === "pro"
        ? new Date(now.getTime() + months * 30 * 24 * 60 * 60 * 1000)
        : null;

    const db = getDb();
    await db
      .update(users)
      .set({
        plan,
        subscribedAt: plan === "pro" ? now : null,
        subscriptionEndsAt: endsAt,
      })
      .where(eq(users.googleSub, googleSub));

    return NextResponse.json({ ok: true, plan, subscription_ends_at: endsAt });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Plan update failed" },
      { status: 500 }
    );
  }
}
