import { NextRequest, NextResponse } from "next/server";
import { getGoogleAuthUrl } from "@/lib/gmail";

function getRequestOrigin(req: NextRequest): string {
  const fwdHost = req.headers.get("x-forwarded-host");
  const fwdProto = req.headers.get("x-forwarded-proto") || "https";
  if (fwdHost) {
    return `${fwdProto}://${fwdHost.split(",")[0].trim()}`;
  }
  return req.nextUrl.origin;
}

export async function GET(req: NextRequest) {
  try {
    const modeParam = req.nextUrl.searchParams.get("mode");
    const mode = modeParam === "send_only" ? "send_only" : "full";
    const nextPath = req.nextUrl.searchParams.get("next") || "/dashboard";
    const state = Buffer.from(JSON.stringify({ mode, next: nextPath })).toString(
      "base64url"
    );
    const origin = getRequestOrigin(req);
    const url = getGoogleAuthUrl(mode, state, origin);
    return NextResponse.redirect(url);
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "OAuth configuration error",
      },
      { status: 500 }
    );
  }
}
