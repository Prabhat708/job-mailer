import { GoogleGenAI, Part } from "@google/genai";
import {
  AIConfig,
  AIProvider,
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

export class GeminiProvider implements AIProvider {
  readonly name: string;
  private client: GoogleGenAI;
  private model: string;

  constructor(config: AIConfig) {
    this.name = `gemini:${config.model}`;
    this.model = config.model || "gemini-3.5-flash-lite";
    this.client = new GoogleGenAI({ apiKey: config.apiKey });
  }

  async extractJD(input: {
    text?: string;
    imageBase64?: string;
    mimeType?: string;
  }): Promise<JDExtraction> {
    const parts: Part[] = [{ text: buildExtractJDPrompt(input.text) }];
    if (input.imageBase64) {
      parts.push({
        inlineData: {
          data: input.imageBase64,
          mimeType: input.mimeType || "image/png",
        },
      });
    }

    const res = await this.client.models.generateContent({
      model: this.model,
      contents: [{ role: "user", parts }],
      config: { responseMimeType: "application/json" },
    });

    const raw = res.text || "{}";
    return JDExtractionSchema.parse(parseJsonLoose(raw));
  }

  async matchResumeAndDraft(input: {
    jd: JDExtraction;
    rawJdText: string;
    resumes: ResumeCandidate[];
    senderProfile?: SenderProfile;
  }): Promise<ResumeMatchDraft> {
    const res = await this.client.models.generateContent({
      model: this.model,
      contents: buildMatchAndDraftPrompt(input),
      config: { responseMimeType: "application/json" },
    });

    const raw = res.text || "{}";
    return ResumeMatchDraftSchema.parse(parseJsonLoose(raw));
  }

  async suggestNextReply(input: {
    company: string;
    role: string;
    jdText: string;
    resumeText: string;
    thread: ThreadMessageInput[];
    senderProfile?: SenderProfile;
  }): Promise<NextReplySuggestion> {
    const res = await this.client.models.generateContent({
      model: this.model,
      contents: buildSuggestReplyPrompt(input),
      config: { responseMimeType: "application/json" },
    });

    const raw = res.text || "{}";
    return NextReplySuggestionSchema.parse(parseJsonLoose(raw));
  }
}
