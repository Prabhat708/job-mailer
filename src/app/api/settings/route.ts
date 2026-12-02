import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appSettings } from "@/db/schema";
import { encryptSecret } from "@/lib/crypto";
import { getActiveAIConfig } from "@/lib/ai";

export async function GET() {
  try {
    const db = getDb();
    const [settings] = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.id, 1))
      .limit(1);

    const activeAi = await getActiveAIConfig("default");

    return NextResponse.json({
      gmailConnected: Boolean(settings?.gmailRefreshTokenEnc),
      gmailEmail: settings?.gmailEmail || null,
      aiProvider: activeAi.provider,
      aiModel: activeAi.model,
      aiBaseUrl: activeAi.baseUrl || "",
      hasApiKey: Boolean(activeAi.apiKey),
      senderName: settings?.senderName || "",
      senderPhone: settings?.senderPhone || "",
      senderLinkedin: settings?.senderLinkedin || "",
      senderPortfolio: settings?.senderPortfolio || "",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = getDb();
    const [existing] = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.id, 1))
      .limit(1);

    const isProfileUpdate = body.mode === "profile";
    const provider = isProfileUpdate
      ? existing?.activeAiProvider || null
      : String(body.aiProvider || "gemini").trim();
    const model = isProfileUpdate
      ? existing?.activeAiModel || null
      : String(body.aiModel || "gemini-3.5-flash-lite").trim();
    const baseUrl = isProfileUpdate
      ? existing?.activeAiBaseUrl || null
      : String(body.aiBaseUrl || "").trim() || null;
    const apiKey = isProfileUpdate ? "" : String(body.aiApiKey || "").trim();

    const apiKeyEnc = apiKey
      ? encryptSecret(apiKey)
      : existing?.activeAiApiKeyEnc || null;

    const senderName =
      body.senderName !== undefined
        ? String(body.senderName).trim() || null
        : existing?.senderName || null;
    const senderPhone =
      body.senderPhone !== undefined
        ? String(body.senderPhone).trim() || null
        : existing?.senderPhone || null;
    const senderLinkedin =
      body.senderLinkedin !== undefined
        ? String(body.senderLinkedin).trim() || null
        : existing?.senderLinkedin || null;
    const senderPortfolio =
      body.senderPortfolio !== undefined
        ? String(body.senderPortfolio).trim() || null
        : existing?.senderPortfolio || null;

    await db
      .insert(appSettings)
      .values({
        id: 1,
        activeAiProvider: provider,
        activeAiModel: model,
        activeAiBaseUrl: baseUrl,
        activeAiApiKeyEnc: apiKeyEnc,
        senderName,
        senderPhone,
        senderLinkedin,
        senderPortfolio,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: appSettings.id,
        set: {
          activeAiProvider: provider,
          activeAiModel: model,
          activeAiBaseUrl: baseUrl,
          activeAiApiKeyEnc: apiKeyEnc,
          senderName,
          senderPhone,
          senderLinkedin,
          senderPortfolio,
          updatedAt: new Date(),
        },
      });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
