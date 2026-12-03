import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, openEvents, savedLinks } from "@/db/schema";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const fallback = (process.env.APP_BASE_URL || "http://localhost:3000").replace(
    /\/$/,
    ""
  );

  try {
    const db = getDb();
    const [app] = await db
      .select()
      .from(applications)
      .where(eq(applications.linkClickToken, token))
      .limit(1);

    if (!app) {
      return NextResponse.redirect(fallback);
    }

    let targetUrl = fallback;
    if (app.linkId) {
      const [link] = await db
        .select()
        .from(savedLinks)
        .where(eq(savedLinks.id, app.linkId))
        .limit(1);
      if (link?.url) targetUrl = link.url;
    }

    const userAgent = req.headers.get("user-agent") || null;
    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

    await db.insert(openEvents).values({
      applicationId: app.id,
      eventType: "link_click",
      userAgent,
      ipAddress,
    });

    if (app.status === "sent") {
      await db
        .update(applications)
        .set({ status: "opened" })
        .where(eq(applications.id, app.id));
    }

    return NextResponse.redirect(targetUrl, { status: 302 });
  } catch {
    return NextResponse.redirect(fallback);
  }
}
