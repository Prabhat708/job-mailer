import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";
import { sendApplicationForUser } from "@/lib/send-application";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(req);
    const { id } = await context.params;
    const appId = Number(id);
    if (!Number.isInteger(appId)) {
      return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
    }

    let allowDuplicate = false;
    try {
      const body = await req.json();
      allowDuplicate = Boolean(body?.allowDuplicate);
    } catch {
      // empty body is fine
    }

    const result = await sendApplicationForUser({
      user,
      applicationId: appId,
      allowDuplicate,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ application: result.application });
  } catch (err) {
    return handleApiError(err, "Failed to send email");
  }
}
