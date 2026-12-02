import OpenAI from "openai";
import type { ChatCompletionContentPart } from "openai/resources/chat/completions";
import {
  AIConfig,
  AIProvider,
  AIProviderName,
  JDExtraction,
  JDExtractionSchema,
  NextReplySuggestion,
  NextReplySuggestionSchema,
  ResumeCandidate,
  ResumeMatchDraft,
  ResumeMatchDraftSchema,
  SenderProfile,
  ThreadMessageInput,
} from "./types";
import {
  buildExtractJDPrompt,
  buildMatchAndDraftPrompt,
  buildSuggestReplyPrompt,
  parseJsonLoose,
} from "./prompts";

const PROVIDER_BASE_URLS: Partial<Record<AIProviderName, string>> = {
  groq: "https://api.groq.com/openai/v1",
  openrouter: "https://openrouter.ai/api/v1",
  ollama: "http://localhost:11434/v1",
};

export class OpenAICompatibleProvider implements AIProvider {
  readonly name: string;
  private client: OpenAI;
  private model: string;

  constructor(config: AIConfig) {
    this.name = `${config.provider}:${config.model}`;
    this.model = config.model;
    const baseURL = config.baseUrl || PROVIDER_BASE_URLS[config.provider];
    this.client = new OpenAI({
      apiKey: config.apiKey || "ollama",
      baseURL,
    });
  }

  private async completeJson(
    content: string | ChatCompletionContentPart[]
  ): Promise<unknown> {
    const res = await this.client.chat.completions.create({
      model: this.model,
      messages: [{ role: "user", content }],
      temperature: 0.3,
    });
    const raw = res.choices[0]?.message?.content || "{}";
    return parseJsonLoose(raw);
  }

  async extractJD(input: {
    text?: string;
    imageBase64?: string;
    mimeType?: string;
  }): Promise<JDExtraction> {
    const prompt = buildExtractJDPrompt(input.text);
    const content: ChatCompletionContentPart[] = [{ type: "text", text: prompt }];

    if (input.imageBase64) {
      const mime = input.mimeType || "image/png";
      content.push({
        type: "image_url",
        image_url: { url: `data:${mime};base64,${input.imageBase64}` },
      });
    }

    const parsed = await this.completeJson(content);
    return JDExtractionSchema.parse(parsed);
  }

  async matchResumeAndDraft(input: {
    jd: JDExtraction;
    rawJdText: string;
    resumes: ResumeCandidate[];
    senderProfile?: SenderProfile;
  }): Promise<ResumeMatchDraft> {
    const parsed = await this.completeJson(buildMatchAndDraftPrompt(input));
    return ResumeMatchDraftSchema.parse(parsed);
  }

  async suggestNextReply(input: {
    company: string;
    role: string;
    jdText: string;
    resumeText: string;
    thread: ThreadMessageInput[];
    senderProfile?: SenderProfile;
  }): Promise<NextReplySuggestion> {
    const parsed = await this.completeJson(buildSuggestReplyPrompt(input));
    return NextReplySuggestionSchema.parse(parsed);
  }
}
