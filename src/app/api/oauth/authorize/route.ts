import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { oauthClients, oauthCodes } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const clientId = params.get("client_id") || "";
  const redirectUri = params.get("redirect_uri") || "";
  const state = params.get("state") || "";
  const codeChallenge = params.get("code_challenge") || "";
  const codeChallengeMethod = params.get("code_challenge_method") || "S256";
  const scope = params.get("scope") || "mcp:tools";

  if (!clientId || !redirectUri || !codeChallenge) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Missing required OAuth parameters" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [client] = await db
    .select()
    .from(oauthClients)
    .where(eq(oauthClients.clientId, clientId))
    .limit(1);

  if (!client || !client.redirectUris.includes(redirectUri)) {
    return NextResponse.json(
      { error: "invalid_client", error_description: "Unknown client_id or redirect_uri" },
      { status: 400 }
    );
  }

  const user = await getCurrentUser(req);
  if (!user) {
    const baseUrl = (process.env.APP_BASE_URL || "http://localhost:3000").replace(
      /\/$/,
      ""
    );
    const returnTo = `/authorize?${params.toString()}`;
    return NextResponse.redirect(
      `${baseUrl}/api/auth/google?mode=full&next=${encodeURIComponent(returnTo)}`
    );
  }

  const code = crypto.randomBytes(24).toString("hex");
  await db.insert(oauthCodes).values({
    code,
    clientId,
    userId: user.id,
    redirectUri,
    codeChallenge,
    codeChallengeMethod,
    scope,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  });

  const target = new URL(redirectUri);
  target.searchParams.set("code", code);
  if (state) target.searchParams.set("state", state);

  return NextResponse.redirect(target.toString());
}
