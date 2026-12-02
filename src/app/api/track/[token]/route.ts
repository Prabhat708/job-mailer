import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, openEvents } from "@/db/schema";

const TRANSPARENT_PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const cleanToken = token.replace(/\.png$/i, "");

  try {
    const db = getDb();
    const [app] = await db
      .select()
      .from(applications)
      .where(eq(applications.trackingToken, cleanToken))
      .limit(1);

    if (app) {
      const userAgent = req.headers.get("user-agent") || null;
      const ipAddress =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

      await db.insert(openEvents).values({
        applicationId: app.id,
        userAgent,
        ipAddress,
      });

      if (app.status === "sent") {
        await db
          .update(applications)
          .set({ status: "opened" })
          .where(eq(applications.id, app.id));
      }
    }
  } catch {
    // Always return the tracking pixel even if logging fails
  }

  return new NextResponse(TRANSPARENT_PNG_1X1, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  });
}
