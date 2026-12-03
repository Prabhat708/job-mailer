import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { savedLinks } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const body = await req.json();
    const name = String(body.name || "").trim().toLowerCase();
    if (!name) {
      return NextResponse.json({ error: "Link name is required." }, { status: 400 });
    }

    const db = getDb();
    const [target] = await db
      .select()
      .from(savedLinks)
      .where(and(eq(savedLinks.userId, user.id), eq(savedLinks.name, name)))
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: "Link not found." }, { status: 404 });
    }

    await db
      .update(savedLinks)
      .set({ isDefault: false })
      .where(eq(savedLinks.userId, user.id));

    await db
      .update(savedLinks)
      .set({ isDefault: true, updatedAt: new Date() })
      .where(eq(savedLinks.id, target.id));

    const links = await db
      .select()
      .from(savedLinks)
      .where(eq(savedLinks.userId, user.id))
      .orderBy(desc(savedLinks.isDefault), desc(savedLinks.updatedAt));

    return NextResponse.json({
      success: true,
      default_link_name: target.name,
      link: target.url,
      links,
    });
  } catch (err) {
    return handleApiError(err, "Failed to set default link");
  }
}
