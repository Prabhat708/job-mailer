import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { applications, resumes, savedLinks, userSettings } from "@/db/schema";
import { getAIProvider } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";
import { findDuplicateApplication } from "@/lib/limits";

async function fetchJobPageText(url: string): Promise<string> {
  const parsed = new URL(url);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Job URL must start with http:// or https://");
  }

  const res = await fetch(parsed.toString(), {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(9000),
  });

  if (!res.ok) {
    throw new Error(
      `Could not fetch job URL (HTTP ${res.status}). Paste the JD text or upload a screenshot instead.`
    );
  }

  const html = await res.text();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length < 80) {
    throw new Error(
      "This job page returned very little readable text (it may require login or block bots). Please paste the JD text or upload a screenshot."
    );
  }

  return text.slice(0, 8000);
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const formData = await req.formData();
    let jdText = String(formData.get("jdText") || "").trim();
    const imageFile = formData.get("image") as File | null;
    const attachmentMode = String(formData.get("attachmentMode") || "pdf");
    const sourceUrl = String(formData.get("sourceUrl") || "").trim() || null;

    if (!jdText && !imageFile && !sourceUrl) {
      return NextResponse.json(
        { error: "Provide JD text, a job URL, or upload a JD screenshot." },
        { status: 400 }
      );
    }

    if (sourceUrl && !jdText && !imageFile) {
      try {
        jdText = await fetchJobPageText(sourceUrl);
      } catch (err) {
        return NextResponse.json(
          {
            error:
              err instanceof Error
                ? err.message
                : "Could not read job URL. Please paste the JD text or upload a screenshot.",
          },
          { status: 400 }
        );
      }
    }

    const db = getDb();
    const allResumes = await db
      .select({
        id: resumes.id,
        label: resumes.label,
        filename: resumes.filename,
        extractedText: resumes.extractedText,
      })
      .from(resumes)
      .where(eq(resumes.userId, user.id));

    const userLinks = await db
      .select()
      .from(savedLinks)
      .where(eq(savedLinks.userId, user.id));

    if (allResumes.length === 0 && userLinks.length === 0) {
      return NextResponse.json(
        {
          error:
            "Please upload at least one PDF resume or save a resume link before generating an email.",
        },
        { status: 400 }
      );
    }

    let imageBase64: string | undefined;
    let mimeType: string | undefined;
    if (imageFile && imageFile.size > 0) {
      const buf = Buffer.from(await imageFile.arrayBuffer());
      imageBase64 = buf.toString("base64");
      mimeType = imageFile.type || "image/png";
    }

    const visionProvider = await getAIProvider(
      imageBase64 ? "vision" : "default",
      user.id
    );
    const jd = await visionProvider.extractJD({
      text: jdText || undefined,
      imageBase64,
      mimeType,
    });

    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, user.id))
      .limit(1);

    const draftProvider = await getAIProvider("default", user.id);
    const rawJdText =
      jdText ||
      `${jd.role} at ${jd.company}\n${jd.jdSummary}\n${jd.requirements.join("\n")}`;

    const resumeCandidates =
      allResumes.length > 0
        ? allResumes
        : userLinks.map((l) => ({
            id: l.id,
            label: l.name,
            filename: l.url,
            extractedText: l.description || l.url,
          }));

    const draft = await draftProvider.matchResumeAndDraft({
      jd,
      rawJdText,
      resumes: resumeCandidates,
      senderProfile: settings
        ? {
            name: settings.senderName || user.name,
            phone: settings.senderPhone,
            linkedin: settings.senderLinkedin,
            github: settings.senderGithub,
            portfolio: settings.senderPortfolio,
            reasonForJobChange: settings.reasonForJobChange,
            extraData: settings.extraData,
          }
        : { name: user.name },
    });

    const validResume =
      allResumes.length > 0
        ? allResumes.find((r) => r.id === draft.selectedResumeId) ||
          allResumes[0]
        : null;

    const defaultLink =
      userLinks.find((l) => l.isDefault) || userLinks[0] || null;

    const duplicate = jd.recruiterEmail
      ? await findDuplicateApplication(user.id, jd.recruiterEmail)
      : null;

    const trackingToken = crypto.randomBytes(16).toString("hex");
    const linkClickToken = crypto.randomBytes(16).toString("hex");

    const [created] = await db
      .insert(applications)
      .values({
        userId: user.id,
        company: jd.company,
        role: jd.role,
        recruiterName: jd.recruiterName,
        recruiterEmail: jd.recruiterEmail || "",
        jdText: rawJdText,
        selectedResumeId: validResume ? validResume.id : null,
        linkId: defaultLink ? defaultLink.id : null,
        attachmentMode:
          validResume && attachmentMode
            ? attachmentMode
            : defaultLink
              ? "link"
              : "none",
        sourceUrl,
        matchReason: draft.matchReason,
        subject: draft.subject,
        body: draft.body,
        trackingToken,
        linkClickToken,
        status: "draft",
        aiProviderUsed: draftProvider.name,
      })
      .returning();

    return NextResponse.json(
      { application: created, jd, duplicateWarning: duplicate },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err, "Failed to parse JD and generate draft");
  }
}
