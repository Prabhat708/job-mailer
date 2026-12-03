import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { decryptSecret } from "@/lib/crypto";
import { GeminiProvider } from "./gemini-provider";
import { OpenAICompatibleProvider } from "./openai-compatible-provider";
import { AIConfig, AIProvider, AIProviderName } from "./types";

export * from "./types";

export async function getActiveAIConfig(
  purpose: "default" | "vision" = "default",
  userId?: number
): Promise<AIConfig> {
  if (purpose === "vision" && process.env.VISION_AI_PROVIDER) {
    return {
      provider: process.env.VISION_AI_PROVIDER as AIProviderName,
      model: process.env.VISION_AI_MODEL || "gemini-3.5-flash-lite",
      apiKey: process.env.VISION_AI_API_KEY || process.env.AI_API_KEY || "",
      baseUrl: process.env.VISION_AI_BASE_URL || undefined,
    };
  }

  if (userId) {
    try {
      const db = getDb();
      const [settings] = await db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, userId))
        .limit(1);

      if (settings?.activeAiProvider && settings?.activeAiModel) {
        const apiKey = settings.activeAiApiKeyEnc
          ? decryptSecret(settings.activeAiApiKeyEnc)
          : process.env.AI_API_KEY || "";
        return {
          provider: settings.activeAiProvider as AIProviderName,
          model: settings.activeAiModel,
          apiKey,
          baseUrl: settings.activeAiBaseUrl || undefined,
        };
      }
    } catch {
      // Fallback to env vars
    }
  }

  return {
    provider: (process.env.AI_PROVIDER as AIProviderName) || "gemini",
    model: process.env.AI_MODEL || "gemini-3.5-flash-lite",
    apiKey: process.env.AI_API_KEY || "",
    baseUrl: process.env.AI_BASE_URL || undefined,
  };
}

export function createAIProvider(config: AIConfig): AIProvider {
  if (!config.apiKey && config.provider !== "ollama") {
    throw new Error(
      `Missing API key for AI provider "${config.provider}". Configure it in Settings or .env.`
    );
  }

  if (config.provider === "gemini") {
    return new GeminiProvider(config);
  }
  return new OpenAICompatibleProvider(config);
}

export async function getAIProvider(
  purpose: "default" | "vision" = "default",
  userId?: number
): Promise<AIProvider> {
  const config = await getActiveAIConfig(purpose, userId);
  return createAIProvider(config);
}
