import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { visitors } from "@/db/schema";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || null;
    const path = typeof body.path === "string" ? body.path : "/";
    const playedVideo = Boolean(body.played_video);

    const db = getDb();
    const [existing] = await db
      .select()
      .from(visitors)
      .where(eq(visitors.ip, ip))
      .limit(1);

    if (existing) {
      await db
        .update(visitors)
        .set({
          path,
          userAgent: userAgent || existing.userAgent,
          visitCount: existing.visitCount + 1,
          playedVideo: existing.playedVideo || playedVideo,
          lastSeen: new Date(),
        })
        .where(eq(visitors.id, existing.id));
      return NextResponse.json({ ok: true });
    }

    let geo: {
      country?: string;
      regionName?: string;
      city?: string;
      org?: string;
    } = {};

    if (ip !== "127.0.0.1" && ip !== "::1") {
      try {
        const res = await fetch(
          `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=country,regionName,city,org`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (res.ok) {
          geo = await res.json();
        }
      } catch {
        // Ignore geolocation lookup failure
      }
    }

    await db.insert(visitors).values({
      ip,
      country: geo.country || null,
      region: geo.regionName || null,
      city: geo.city || null,
      org: geo.org || null,
      path,
      userAgent,
      visitCount: 1,
      playedVideo,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
