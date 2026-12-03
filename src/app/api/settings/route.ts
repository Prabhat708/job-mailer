import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { encryptSecret } from "@/lib/crypto";
import { getActiveAIConfig } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const db = getDb();
    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, user.id))
      .limit(1);

    const activeAi = await getActiveAIConfig("default", user.id);

    return NextResponse.json({
      gmailConnected: Boolean(settings?.gmailRefreshTokenEnc),
      gmailEmail: settings?.gmailEmail || user.email,
      gmailScopeMode: settings?.gmailScopeMode || "full",
      aiProvider: activeAi.provider,
      aiModel: activeAi.model,
      aiBaseUrl: activeAi.baseUrl || "",
      hasApiKey: Boolean(activeAi.apiKey),
      senderName: settings?.senderName || user.name || "",
      senderPhone: settings?.senderPhone || "",
      senderLinkedin: settings?.senderLinkedin || "",
      senderGithub: settings?.senderGithub || "",
      senderPortfolio: settings?.senderPortfolio || "",
      reasonForJobChange: settings?.reasonForJobChange || "",
      extraData: settings?.extraData || {},
    });
  } catch (err) {
    return handleApiError(err, "Failed to load settings");
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const body = await req.json();
    const db = getDb();
    const [existing] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, user.id))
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
    const senderGithub =
      body.senderGithub !== undefined
        ? String(body.senderGithub).trim() || null
        : existing?.senderGithub || null;
    const senderPortfolio =
      body.senderPortfolio !== undefined
        ? String(body.senderPortfolio).trim() || null
        : existing?.senderPortfolio || null;
    const reasonForJobChange =
      body.reasonForJobChange !== undefined
        ? String(body.reasonForJobChange).trim() || null
        : existing?.reasonForJobChange || null;
    const extraData =
      body.extraData !== undefined
        ? (body.extraData as Record<string, unknown> | null)
        : existing?.extraData || null;

    await db
      .insert(userSettings)
      .values({
        userId: user.id,
        activeAiProvider: provider,
        activeAiModel: model,
        activeAiBaseUrl: baseUrl,
        activeAiApiKeyEnc: apiKeyEnc,
        senderName,
        senderPhone,
        senderLinkedin,
        senderGithub,
        senderPortfolio,
        reasonForJobChange,
        extraData,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: {
          activeAiProvider: provider,
          activeAiModel: model,
          activeAiBaseUrl: baseUrl,
          activeAiApiKeyEnc: apiKeyEnc,
          senderName,
          senderPhone,
          senderLinkedin,
          senderGithub,
          senderPortfolio,
          reasonForJobChange,
          extraData,
          updatedAt: new Date(),
        },
      });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, "Failed to save settings");
  }
}
