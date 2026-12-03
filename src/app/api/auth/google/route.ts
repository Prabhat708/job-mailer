import { NextRequest, NextResponse } from "next/server";
import { getGoogleAuthUrl } from "@/lib/gmail";

export async function GET(req: NextRequest) {
  try {
    const modeParam = req.nextUrl.searchParams.get("mode");
    const mode = modeParam === "send_only" ? "send_only" : "full";
    const nextPath = req.nextUrl.searchParams.get("next") || "/dashboard";
    const state = Buffer.from(JSON.stringify({ mode, next: nextPath })).toString(
      "base64url"
    );
    const origin = req.nextUrl.origin;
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
