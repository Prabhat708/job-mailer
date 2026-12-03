import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { oauthTokens, users, UserRow } from "@/db/schema";

export const SESSION_COOKIE = "jm_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export class UnauthorizedError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.TOKEN_ENCRYPTION_KEY ||
    "dev-session-secret-change-in-production"
  );
}

export function createSessionToken(userId: number): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expBuf)
  ) {
    return null;
  }

  try {
    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { uid?: number; exp?: number };
    if (!data.uid || !data.exp || data.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return data.uid;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: NextResponse, userId: number): void {
  const token = createSessionToken(userId);
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(
  req?: NextRequest
): Promise<UserRow | null> {
  const db = getDb();

  // 1. Check Bearer token (MCP OAuth token)
  const authHeader = req?.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const rawToken = authHeader.slice(7).trim();
    if (rawToken) {
      const tokenHash = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");
      const [row] = await db
        .select({ user: users })
        .from(oauthTokens)
        .innerJoin(users, eq(oauthTokens.userId, users.id))
        .where(
          and(
            eq(oauthTokens.token, tokenHash),
            gt(oauthTokens.expiresAt, new Date())
          )
        )
        .limit(1);
      if (row?.user) return row.user;
    }
  }

  // 2. Check signed HTTP-only session cookie
  let cookieToken: string | undefined;
  if (req) {
    cookieToken = req.cookies.get(SESSION_COOKIE)?.value;
  } else {
    const store = await cookies();
    cookieToken = store.get(SESSION_COOKIE)?.value;
  }

  if (!cookieToken) return null;
  const userId = verifySessionToken(cookieToken);
  if (!userId) return null;

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return user ?? null;
}

export async function requireUser(req?: NextRequest): Promise<UserRow> {
  const user = await getCurrentUser(req);
  if (!user) {
    throw new UnauthorizedError("Please sign in with Google to continue.");
  }
  return user;
}

export function verifyAdminBasicAuth(
  req: NextRequest
): { ok: true } | { ok: false; status: 401 | 503; error: string } {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    return {
      ok: false,
      status: 503,
      error: "Admin is not configured on this server.",
    };
  }

  const header = req.headers.get("authorization");
  if (!header?.startsWith("Basic ")) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  try {
    const decoded = Buffer.from(header.slice(6).trim(), "base64").toString(
      "utf8"
    );
    const idx = decoded.indexOf(":");
    if (idx === -1) return { ok: false, status: 401, error: "Unauthorized" };
    const email = decoded.slice(0, idx);
    const password = decoded.slice(idx + 1);
    if (email === adminEmail && password === adminPassword) {
      return { ok: true };
    }
  } catch {
    // ignore decode error
  }
  return { ok: false, status: 401, error: "Unauthorized" };
}
