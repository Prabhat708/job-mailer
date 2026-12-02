import { NextResponse } from "next/server";
import { getGoogleAuthUrl } from "@/lib/gmail";

export async function GET() {
  try {
    const url = getGoogleAuthUrl();
    return NextResponse.redirect(url);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "OAuth configuration error" },
      { status: 500 }
    );
  }
}
