import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { getDb } from "@/db";
import { appSettings } from "@/db/schema";
import { encryptSecret } from "@/lib/crypto";
import { getOAuth2Client } from "@/lib/gmail";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const baseUrl = (process.env.APP_BASE_URL || "http://localhost:3000").replace(
    /\/$/,
    ""
  );

  if (!code) {
    return NextResponse.redirect(`${baseUrl}/?gmail_error=missing_code`);
  }

  try {
    const oauth2Client = getOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);
    if (!tokens.refresh_token) {
      return NextResponse.redirect(
        `${baseUrl}/?gmail_error=no_refresh_token`
      );
    }

    oauth2Client.setCredentials(tokens);
    const gmail = google.gmail({ version: "v1", auth: oauth2Client });
    const profile = await gmail.users.getProfile({ userId: "me" });
    const gmailEmail = profile.data.emailAddress || null;

    const db = getDb();
    await db
      .insert(appSettings)
      .values({
        id: 1,
        gmailEmail,
        gmailRefreshTokenEnc: encryptSecret(tokens.refresh_token),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: appSettings.id,
        set: {
          gmailEmail,
          gmailRefreshTokenEnc: encryptSecret(tokens.refresh_token),
          updatedAt: new Date(),
        },
      });

    return NextResponse.redirect(`${baseUrl}/?gmail_connected=1`);
  } catch (err) {
    const msg = encodeURIComponent(
      err instanceof Error ? err.message : "oauth_failed"
    );
    return NextResponse.redirect(`${baseUrl}/?gmail_error=${msg}`);
  }
}
