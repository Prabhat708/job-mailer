import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";
import { verifyEmailCandidates } from "@/lib/verify-email";
import { findDuplicateApplication } from "@/lib/limits";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const body = await req.json();
    const candidates = Array.isArray(body.candidates)
      ? body.candidates
      : body.email
        ? [{ email: body.email, company: body.company, source_url: body.source_url }]
        : [];

    if (candidates.length === 0) {
      return NextResponse.json(
        { error: "Provide at least one email candidate." },
        { status: 400 }
      );
    }

    const verification = await verifyEmailCandidates(candidates);
    const resultsWithDup = await Promise.all(
      verification.results.map(async (r) => {
        const dup = await findDuplicateApplication(user.id, r.email);
        return {
          ...r,
          duplicate: dup
            ? {
                id: dup.id,
                company: dup.company,
                status: dup.status,
                sentAt: dup.sentAt,
              }
            : null,
        };
      })
    );

    return NextResponse.json({
      ...verification,
      results: resultsWithDup,
    });
  } catch (err) {
    return handleApiError(err, "Failed to verify emails");
  }
}
