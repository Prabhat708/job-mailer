import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { checkUserQuota } from "@/lib/limits";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ user: null }, { status: 401 });
    }
    const quota = await checkUserQuota(user);
    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        picture: user.picture,
        plan: quota.plan,
        subscribedAt: user.subscribedAt,
        subscriptionEndsAt: user.subscriptionEndsAt,
      },
      quota,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Auth check failed" },
      { status: 500 }
    );
  }
}
