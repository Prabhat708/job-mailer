import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appSettings, applications, resumes } from "@/db/schema";
import { getAIProvider } from "@/lib/ai";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const jdText = String(formData.get("jdText") || "").trim();
    const imageFile = formData.get("image") as File | null;

    if (!jdText && !imageFile) {
      return NextResponse.json(
        { error: "Provide a JD text or upload a JD screenshot." },
        { status: 400 }
      );
    }

    const db = getDb();
    const allResumes = await db
      .select({
        id: resumes.id,
        label: resumes.label,
        filename: resumes.filename,
        extractedText: resumes.extractedText,
      })
      .from(resumes);

    if (allResumes.length === 0) {
      return NextResponse.json(
        { error: "Please upload at least one resume before generating an email." },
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

    const visionProvider = await getAIProvider(imageBase64 ? "vision" : "default");
    const jd = await visionProvider.extractJD({
      text: jdText || undefined,
      imageBase64,
      mimeType,
    });

    const [settings] = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.id, 1))
      .limit(1);

    const draftProvider = await getAIProvider("default");
    const rawJdText =
      jdText || `${jd.role} at ${jd.company}\n${jd.jdSummary}\n${jd.requirements.join("\n")}`;

    const draft = await draftProvider.matchResumeAndDraft({
      jd,
      rawJdText,
      resumes: allResumes,
      senderProfile: settings
        ? {
            name: settings.senderName,
            phone: settings.senderPhone,
            linkedin: settings.senderLinkedin,
            portfolio: settings.senderPortfolio,
          }
        : undefined,
    });

    const validResume =
      allResumes.find((r) => r.id === draft.selectedResumeId) || allResumes[0];

    const trackingToken = crypto.randomBytes(16).toString("hex");
    const [created] = await db
      .insert(applications)
      .values({
        company: jd.company,
        role: jd.role,
        recruiterName: jd.recruiterName,
        recruiterEmail: jd.recruiterEmail || "",
        jdText: rawJdText,
        selectedResumeId: validResume.id,
        matchReason: draft.matchReason,
        subject: draft.subject,
        body: draft.body,
        trackingToken,
        status: "draft",
        aiProviderUsed: draftProvider.name,
      })
      .returning();

    return NextResponse.json({ application: created, jd }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to parse JD and generate draft",
      },
      { status: 500 }
    );
  }
}
