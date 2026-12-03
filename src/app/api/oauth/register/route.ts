import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { oauthClients } from "@/db/schema";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const redirectUris: string[] = Array.isArray(body.redirect_uris)
      ? body.redirect_uris.map(String)
      : [];

    if (redirectUris.length === 0) {
      return NextResponse.json(
        { error: "invalid_client_metadata", error_description: "redirect_uris is required" },
        { status: 400 }
      );
    }

    const clientId = `jm_${crypto.randomBytes(12).toString("hex")}`;
    const clientName = body.client_name ? String(body.client_name) : "MCP Client";

    const db = getDb();
    await db.insert(oauthClients).values({
      clientId,
      clientName,
      redirectUris,
    });

    return NextResponse.json(
      {
        client_id: clientId,
        client_name: clientName,
        redirect_uris: redirectUris,
        token_endpoint_auth_method: "none",
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: "server_error",
        error_description: err instanceof Error ? err.message : "DCR failed",
      },
      { status: 500 }
    );
  }
}
