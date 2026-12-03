import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { oauthCodes, oauthTokens } from "@/db/schema";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let body: Record<string, string> = {};
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const text = await req.text();
      body = Object.fromEntries(new URLSearchParams(text).entries());
    } else {
      body = await req.json();
    }

    const grantType = body.grant_type;
    const code = body.code;
    const redirectUri = body.redirect_uri;
    const clientId = body.client_id;
    const codeVerifier = body.code_verifier;

    if (grantType !== "authorization_code" || !code || !codeVerifier) {
      return NextResponse.json(
        { error: "invalid_request" },
        { status: 400 }
      );
    }

    const db = getDb();
    const [authCode] = await db
      .select()
      .from(oauthCodes)
      .where(eq(oauthCodes.code, code))
      .limit(1);

    if (
      !authCode ||
      authCode.expiresAt < new Date() ||
      (clientId && authCode.clientId !== clientId) ||
      (redirectUri && authCode.redirectUri !== redirectUri)
    ) {
      return NextResponse.json({ error: "invalid_grant" }, { status: 400 });
    }

    const expectedChallenge = crypto
      .createHash("sha256")
      .update(codeVerifier)
      .digest("base64url");

    if (expectedChallenge !== authCode.codeChallenge) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "PKCE verification failed" },
        { status: 400 }
      );
    }

    await db.delete(oauthCodes).where(eq(oauthCodes.code, code));

    const rawToken = `jmt_${crypto.randomBytes(32).toString("hex")}`;
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const ttlSeconds = 60 * 60 * 24 * 30; // 30 days

    await db.insert(oauthTokens).values({
      token: tokenHash,
      userId: authCode.userId,
      clientId: authCode.clientId,
      scope: authCode.scope,
      expiresAt: new Date(Date.now() + ttlSeconds * 1000),
    });

    return NextResponse.json({
      access_token: rawToken,
      token_type: "Bearer",
      expires_in: ttlSeconds,
      scope: authCode.scope || "mcp:tools",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "server_error",
        error_description: err instanceof Error ? err.message : "Token exchange failed",
      },
      { status: 500 }
    );
  }
}
