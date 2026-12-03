import { z } from "zod";

export type AIProviderName =
  | "gemini"
  | "openai"
  | "groq"
  | "openrouter"
  | "ollama"
  | "custom";

export interface AIConfig {
  provider: AIProviderName;
  model: string;
  apiKey: string;
  baseUrl?: string;
}

export const JDExtractionSchema = z.object({
  company: z.string().default("Unknown Company"),
  role: z.string().default("Software Role"),
  recruiterName: z.string().nullable().default(null),
  recruiterEmail: z.string().nullable().default(null),
  jdSummary: z.string(),
  requirements: z.array(z.string()).default([]),
});

export type JDExtraction = z.infer<typeof JDExtractionSchema>;

export const ResumeMatchDraftSchema = z.object({
  selectedResumeId: z.number(),
  matchReason: z.string(),
  subject: z.string(),
  body: z.string(),
});

export type ResumeMatchDraft = z.infer<typeof ResumeMatchDraftSchema>;

export const NextReplySuggestionSchema = z.object({
  replyCategory: z
    .enum(["interview_invite", "follow_up_question", "rejection", "other"])
    .default("other"),
  summary: z.string(),
  suggestedReplies: z.array(z.string()).min(1).max(3),
});

export type NextReplySuggestion = z.infer<typeof NextReplySuggestionSchema>;

export interface ResumeCandidate {
  id: number;
  label: string;
  filename: string;
  extractedText: string;
}

export interface ThreadMessageInput {
  sender: string;
  bodyText: string;
  receivedAt: string;
}

export interface SenderProfile {
  name?: string | null;
  phone?: string | null;
  linkedin?: string | null;
  github?: string | null;
  portfolio?: string | null;
  reasonForJobChange?: string | null;
  extraData?: Record<string, unknown> | null;
}

export interface AIProvider {
  readonly name: string;
  extractJD(input: {
    text?: string;
    imageBase64?: string;
    mimeType?: string;
  }): Promise<JDExtraction>;

  matchResumeAndDraft(input: {
    jd: JDExtraction;
    rawJdText: string;
    resumes: ResumeCandidate[];
    senderProfile?: SenderProfile;
  }): Promise<ResumeMatchDraft>;

  suggestNextReply(input: {
    company: string;
    role: string;
    jdText: string;
    resumeText: string;
    thread: ThreadMessageInput[];
    senderProfile?: SenderProfile;
  }): Promise<NextReplySuggestion>;
}
