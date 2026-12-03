import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings, users } from "@/db/schema";
import { encryptSecret } from "@/lib/crypto";
import { getOAuth2Client } from "@/lib/gmail";
import { setSessionCookie } from "@/lib/auth";

function getRequestOrigin(req: NextRequest): string {
  const fwdHost = req.headers.get("x-forwarded-host");
  const fwdProto = req.headers.get("x-forwarded-proto") || "https";
  if (fwdHost) {
    return `${fwdProto}://${fwdHost.split(",")[0].trim()}`;
  }
  return req.nextUrl.origin;
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const stateParam = req.nextUrl.searchParams.get("state");
  const baseUrl = (
    getRequestOrigin(req) ||
    process.env.APP_BASE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  let mode: "full" | "send_only" = "full";
  let nextPath = "/dashboard";
  if (stateParam) {
    try {
      const parsed = JSON.parse(
        Buffer.from(stateParam, "base64url").toString("utf8")
      ) as { mode?: string; next?: string };
      if (parsed.mode === "send_only") mode = "send_only";
      if (parsed.next && parsed.next.startsWith("/")) nextPath = parsed.next;
    } catch {
      // ignore invalid state
    }
  }

  if (!code) {
    return NextResponse.redirect(`${baseUrl}${nextPath}?gmail_error=missing_code`);
  }

  try {
    const oauth2Client = getOAuth2Client(`${baseUrl}/api/auth/google/callback`);
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
    const userInfo = await oauth2.userinfo.get();
    const googleSub = userInfo.data.id;
    const email = userInfo.data.email;

    if (!googleSub || !email) {
      return NextResponse.redirect(
        `${baseUrl}${nextPath}?gmail_error=missing_google_profile`
      );
    }

    const db = getDb();
    const [existingUser] = await db
      .select()
      .from(users)
      .where(or(eq(users.googleSub, googleSub), eq(users.email, email)))
      .limit(1);

    let userId: number;
    if (existingUser) {
      await db
        .update(users)
        .set({
          googleSub,
          email,
          name: userInfo.data.name || existingUser.name,
          picture: userInfo.data.picture || existingUser.picture,
        })
        .where(eq(users.id, existingUser.id));
      userId = existingUser.id;
    } else {
      const [inserted] = await db
        .insert(users)
        .values({
          googleSub,
          email,
          name: userInfo.data.name || null,
          picture: userInfo.data.picture || null,
          plan: "free",
        })
        .returning({ id: users.id });
      userId = inserted.id;
    }

    const [existingSettings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);

    const encRefresh = tokens.refresh_token
      ? encryptSecret(tokens.refresh_token)
      : existingSettings?.gmailRefreshTokenEnc || null;

    if (existingSettings) {
      await db
        .update(userSettings)
        .set({
          gmailEmail: email,
          gmailRefreshTokenEnc: encRefresh,
          gmailScopeMode: mode,
          senderName: existingSettings.senderName || userInfo.data.name || null,
          updatedAt: new Date(),
        })
        .where(eq(userSettings.userId, userId));
    } else {
      await db.insert(userSettings).values({
        userId,
        gmailEmail: email,
        gmailRefreshTokenEnc: encRefresh,
        gmailScopeMode: mode,
        senderName: userInfo.data.name || null,
        updatedAt: new Date(),
      });
    }

    const res = NextResponse.redirect(`${baseUrl}${nextPath}?gmail_connected=1`);
    setSessionCookie(res, userId);
    return res;
  } catch (err) {
    const msg = encodeURIComponent(
      err instanceof Error ? err.message : "oauth_failed"
    );
    return NextResponse.redirect(`${baseUrl}${nextPath}?gmail_error=${msg}`);
  }
}
