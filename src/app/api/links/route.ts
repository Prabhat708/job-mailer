import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { savedLinks } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";
import { verifyPublicUrl } from "@/lib/links";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const db = getDb();
    const links = await db
      .select()
      .from(savedLinks)
      .where(eq(savedLinks.userId, user.id))
      .orderBy(desc(savedLinks.isDefault), desc(savedLinks.updatedAt));

    const def = links.find((l) => l.isDefault) || links[0] || null;
    return NextResponse.json({
      default_link_name: def?.name ?? null,
      link: def?.url ?? null,
      links,
    });
  } catch (err) {
    return handleApiError(err, "Failed to load links");
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const body = await req.json();
    const url = String(body.url || body.link || "").trim();
    const name =
      String(body.name || "default")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-") || "default";
    const description = body.description
      ? String(body.description).trim()
      : null;
    const makeDefault = Boolean(body.makeDefault ?? body.make_default ?? false);

    if (!url) {
      return NextResponse.json({ error: "URL is required." }, { status: 400 });
    }

    const check = await verifyPublicUrl(url);
    if (!check.ok) {
      return NextResponse.json(
        { error: check.error || "Link is not publicly accessible." },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = await db
      .select()
      .from(savedLinks)
      .where(eq(savedLinks.userId, user.id));

    const shouldBeDefault = makeDefault || existing.length === 0;
    if (shouldBeDefault) {
      await db
        .update(savedLinks)
        .set({ isDefault: false })
        .where(eq(savedLinks.userId, user.id));
    }

    await db
      .insert(savedLinks)
      .values({
        userId: user.id,
        name,
        url,
        description,
        isDefault: shouldBeDefault,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [savedLinks.userId, savedLinks.name],
        set: {
          url,
          description,
          isDefault: shouldBeDefault,
          updatedAt: new Date(),
        },
      });

    const links = await db
      .select()
      .from(savedLinks)
      .where(eq(savedLinks.userId, user.id))
      .orderBy(desc(savedLinks.isDefault), desc(savedLinks.updatedAt));
    const def = links.find((l) => l.isDefault) || links[0] || null;

    return NextResponse.json({
      success: true,
      default_link_name: def?.name ?? null,
      link: def?.url ?? null,
      links,
    });
  } catch (err) {
    return handleApiError(err, "Failed to save link");
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const body = await req.json();
    const name = String(body.name || "").trim().toLowerCase();
    if (!name) {
      return NextResponse.json({ error: "Link name is required." }, { status: 400 });
    }

    const db = getDb();
    await db
      .delete(savedLinks)
      .where(and(eq(savedLinks.userId, user.id), eq(savedLinks.name, name)));

    const remaining = await db
      .select()
      .from(savedLinks)
      .where(eq(savedLinks.userId, user.id))
      .orderBy(desc(savedLinks.updatedAt));

    if (remaining.length > 0 && !remaining.some((l) => l.isDefault)) {
      await db
        .update(savedLinks)
        .set({ isDefault: true })
        .where(eq(savedLinks.id, remaining[0].id));
      remaining[0].isDefault = true;
    }

    const def = remaining.find((l) => l.isDefault) || remaining[0] || null;
    return NextResponse.json({
      success: true,
      default_link_name: def?.name ?? null,
      link: def?.url ?? null,
      links: remaining,
    });
  } catch (err) {
    return handleApiError(err, "Failed to delete link");
  }
}
