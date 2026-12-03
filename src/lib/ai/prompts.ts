import {
  JDExtraction,
  ResumeCandidate,
  SenderProfile,
  ThreadMessageInput,
} from "./types";

function formatSenderSignOff(profile?: SenderProfile): string {
  if (!profile) return "";
  const lines = [
    profile.name?.trim(),
    profile.phone?.trim() ? `Phone: ${profile.phone.trim()}` : "",
    profile.linkedin?.trim() ? `LinkedIn: ${profile.linkedin.trim()}` : "",
    profile.github?.trim() ? `GitHub: ${profile.github.trim()}` : "",
    profile.portfolio?.trim() ? `Portfolio: ${profile.portfolio.trim()}` : "",
  ].filter(Boolean);

  const contextLines: string[] = [];
  if (profile.reasonForJobChange?.trim()) {
    contextLines.push(
      `Candidate Reason for Job Change: ${profile.reasonForJobChange.trim()}`
    );
  }
  if (profile.extraData && Object.keys(profile.extraData).length > 0) {
    contextLines.push(
      `Candidate Extra Background Metadata: ${JSON.stringify(profile.extraData)}`
    );
  }

  const signOff =
    lines.length > 0
      ? `\nStored Sender Sign-Off Details (use these exact details after "Best regards,"):\n${lines.join("\n")}`
      : "";
  const context =
    contextLines.length > 0 ? `\n${contextLines.join("\n")}` : "";

  return `${signOff}${context}`;
}

export function parseJsonLoose(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

export function buildExtractJDPrompt(text?: string): string {
  return [
    "You are an expert job-application parser.",
    "Extract structured details from the provided job description (text and/or screenshot image).",
    "Return ONLY valid JSON with these exact keys:",
    `- "company": string (company name, or "Unknown Company" if missing)`,
    `- "role": string (job title/role)`,
    `- "recruiterName": string | null (name of recruiter/hiring contact if present, else null)`,
    `- "recruiterEmail": string | null (exact email address to apply to if present, else null)`,
    `- "jdSummary": string (concise 2-4 sentence summary of the role and core stack)`,
    `- "requirements": string[] (up to 8 key skills or requirements)`,
    text ? `\nJob Description Text:\n${text}` : "",
  ].join("\n");
}

export function buildMatchAndDraftPrompt(input: {
  jd: JDExtraction;
  rawJdText: string;
  resumes: ResumeCandidate[];
  senderProfile?: SenderProfile;
}): string {
  const resumeBlock = input.resumes
    .map(
      (r) =>
        `--- RESUME ID ${r.id} (${r.label} / ${r.filename}) ---\n${r.extractedText.slice(0, 6000)}`
    )
    .join("\n\n");

  const signOffBlock = formatSenderSignOff(input.senderProfile);

  return [
    "You are an expert career coach and cold-email writer.",
    "Given a job description and a list of the candidate's resumes:",
    "1. Pick the single best-matching resume ID.",
    "2. Explain briefly (1-2 sentences) why that resume fits best.",
    "3. Write a concise, natural, personalized application email (default 120-180 words, unless the Original JD Text includes user instructions such as 'short mail', 'under 60 words', '3-4 lines', or specific tone/points—always follow the user's explicit length or style instructions over the default). Tailor it to the JD and highlight relevant experience from the chosen resume. End with 'Best regards,' followed by the stored sender sign-off details if provided; never invent placeholders like [Your Name] or [Phone].",
    "Return ONLY valid JSON with these exact keys:",
    `- "selectedResumeId": number (must be one of: ${input.resumes.map((r) => r.id).join(", ")})`,
    `- "matchReason": string`,
    `- "subject": string`,
    `- "body": string (plain text with line breaks, no markdown)`,
    signOffBlock,
    `\nParsed JD:\n${JSON.stringify(input.jd, null, 2)}`,
    input.rawJdText ? `\nOriginal JD Text:\n${input.rawJdText.slice(0, 4000)}` : "",
    `\nCandidate Resumes:\n${resumeBlock}`,
  ].join("\n");
}

export function buildSuggestReplyPrompt(input: {
  company: string;
  role: string;
  jdText: string;
  resumeText: string;
  thread: ThreadMessageInput[];
  senderProfile?: SenderProfile;
}): string {
  const threadBlock = input.thread
    .map((m) => `[${m.sender.toUpperCase()} at ${m.receivedAt}]:\n${m.bodyText}`)
    .join("\n\n---\n\n");

  const signOffBlock = formatSenderSignOff(input.senderProfile);

  return [
    "You are helping a job candidate respond to a recruiter's email reply.",
    "Classify the latest recruiter reply and generate 2 concise, ready-to-send follow-up email drafts. End each draft with 'Best regards,' and the stored sender sign-off details if provided.",
    "Return ONLY valid JSON with these exact keys:",
    `- "replyCategory": one of "interview_invite" | "follow_up_question" | "rejection" | "other"`,
    `- "summary": string (1-sentence summary of what the recruiter said)`,
    `- "suggestedReplies": string[] (array of 2 distinct, polite, concise reply bodies ready to send)`,
    signOffBlock,
    `\nRole: ${input.role} at ${input.company}`,
    `\nJD Context:\n${input.jdText.slice(0, 2500)}`,
    `\nCandidate Resume Excerpt:\n${input.resumeText.slice(0, 2500)}`,
    `\nEmail Thread:\n${threadBlock}`,
  ].join("\n");
}
