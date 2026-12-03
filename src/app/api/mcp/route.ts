import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  applications,
  emailJobs,
  openEvents,
  resumes,
  savedLinks,
  userSettings,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { checkUserQuota, findDuplicateApplication, LIMITS } from "@/lib/limits";
import { verifyPublicUrl } from "@/lib/links";
import { verifyEmailCandidates } from "@/lib/verify-email";
import { sendApplicationForUser } from "@/lib/send-application";
import { classifyFollowUpSignal } from "@/lib/signals";
import { syncRepliesForUser } from "@/lib/sync-replies";

const TOOL_DEFINITIONS = [
  {
    name: "get_my_profile",
    description:
      "Fetch your job-seeker profile, saved resume links, uploaded PDFs, LinkedIn, GitHub, reason for job change, extra metadata, plan, and remaining quota. Call this first.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "update_profile",
    description:
      "Update your candidate outreach profile: linkedin_url, github_url, reason_for_job_change, phone, portfolio, and extra_data JSON.",
    inputSchema: {
      type: "object",
      properties: {
        linkedin_url: { type: "string" },
        github_url: { type: "string" },
        portfolio_url: { type: "string" },
        phone: { type: "string" },
        reason_for_job_change: { type: "string" },
        extra_data: { type: "object" },
      },
    },
  },
  {
    name: "save_link",
    description:
      "Save a publicly accessible resume or portfolio URL (verifies reachability) with a name and description.",
    inputSchema: {
      type: "object",
      properties: {
        link: { type: "string" },
        name: { type: "string" },
        description: { type: "string" },
        make_default: { type: "boolean" },
      },
      required: ["link"],
    },
  },
  {
    name: "list_saved_links",
    description: "List all saved resume links and uploaded PDF resumes.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "set_default_link",
    description: "Set which saved link is used by default.",
    inputSchema: {
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
    },
  },
  {
    name: "delete_link",
    description: "Delete a saved link by name.",
    inputSchema: {
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
    },
  },
  {
    name: "verify_hr_emails",
    description:
      "Advisory MX record & pattern check for candidate email addresses before sending.",
    inputSchema: {
      type: "object",
      properties: {
        candidates: {
          type: "array",
          items: {
            type: "object",
            properties: {
              email: { type: "string" },
              company: { type: "string" },
              source_url: { type: "string" },
            },
            required: ["email"],
          },
        },
      },
      required: ["candidates"],
    },
  },
  {
    name: "send_application",
    description:
      "Send one personalized job application email from your Gmail. Irreversible. Supports attaching an uploaded PDF resume and/or appending a tracked saved link.",
    inputSchema: {
      type: "object",
      properties: {
        to: { type: "string" },
        subject: { type: "string" },
        body: { type: "string" },
        company: { type: "string" },
        role: { type: "string" },
        source_url: { type: "string" },
        link_name: { type: "string" },
        resume_id: { type: "number" },
        include_link: { type: "boolean" },
      },
      required: ["to", "subject", "body"],
    },
  },
  {
    name: "send_applications",
    description:
      "Queue a batch of up to 25 job application emails for paced delivery (5s gap, 80/day cap, duplicate prevention).",
    inputSchema: {
      type: "object",
      properties: {
        applications: {
          type: "array",
          items: {
            type: "object",
            properties: {
              to: { type: "string" },
              subject: { type: "string" },
              body: { type: "string" },
              company: { type: "string" },
              role: { type: "string" },
              source_url: { type: "string" },
              link_name: { type: "string" },
              resume_id: { type: "number" },
            },
            required: ["to", "subject", "body"],
          },
        },
        delay_seconds: { type: "number" },
        include_link: { type: "boolean" },
      },
      required: ["applications"],
    },
  },
  {
    name: "get_sent_history",
    description: "Retrieve your recent sent emails to avoid duplicate sends.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "number" } },
    },
  },
  {
    name: "get_my_stats",
    description: "Return account stats, send counts, quota, and recent sends.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_link_activity",
    description:
      "Return Hot/Warm/Cold follow-up signals based on open tracking.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "number" } },
    },
  },
  {
    name: "sync_replies",
    description:
      "Sync Gmail threads for recruiter replies and bounce notifications.",
    inputSchema: { type: "object", properties: {} },
  },
];

function jsonRpcResult(id: unknown, result: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id, result });
}

function jsonRpcError(id: unknown, code: number, message: string) {
  return NextResponse.json({ jsonrpc: "2.0", id, error: { code, message } });
}

export async function POST(req: NextRequest) {
  const baseUrl = (process.env.APP_BASE_URL || "http://localhost:3000").replace(
    /\/$/,
    ""
  );
  const user = await getCurrentUser(req);
  if (!user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      {
        status: 401,
        headers: {
          "WWW-Authenticate": `Bearer resource_metadata="${baseUrl}/.well-known/oauth-protected-resource/mcp"`,
        },
      }
    );
  }

  let body: { id?: unknown; method?: string; params?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return jsonRpcError(null, -32700, "Parse error");
  }

  const { id = null, method, params = {} } = body;

  if (method === "initialize") {
    return jsonRpcResult(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "job-mailer-mcp", version: "1.0.0" },
    });
  }

  if (method === "notifications/initialized") {
    return NextResponse.json({ ok: true });
  }

  if (method === "tools/list") {
    return jsonRpcResult(id, { tools: TOOL_DEFINITIONS });
  }

  if (method !== "tools/call") {
    return jsonRpcError(id, -32601, `Method not found: ${method}`);
  }

  const toolName = String(params.name || "");
  const args = (params.arguments || {}) as Record<string, unknown>;
  const db = getDb();

  try {
    let payload: unknown;

    switch (toolName) {
      case "get_my_profile": {
        const [settings] = await db
          .select()
          .from(userSettings)
          .where(eq(userSettings.userId, user.id))
          .limit(1);
        const links = await db
          .select()
          .from(savedLinks)
          .where(eq(savedLinks.userId, user.id))
          .orderBy(desc(savedLinks.isDefault));
        const pdfs = await db
          .select({
            id: resumes.id,
            label: resumes.label,
            filename: resumes.filename,
          })
          .from(resumes)
          .where(eq(resumes.userId, user.id));
        const quota = await checkUserQuota(user);
        const def = links.find((l) => l.isDefault) || links[0] || null;
        payload = {
          email: user.email,
          name: settings?.senderName || user.name,
          link: def?.url ?? null,
          default_link_name: def?.name ?? null,
          links,
          uploaded_resumes: pdfs,
          linkedin_url: settings?.senderLinkedin ?? null,
          github_url: settings?.senderGithub ?? null,
          portfolio_url: settings?.senderPortfolio ?? null,
          reason_for_job_change: settings?.reasonForJobChange ?? null,
          extra_data: settings?.extraData ?? null,
          plan: quota.plan,
          total_sent: quota.totalSent,
          free_remaining: quota.freeRemaining,
          sent_last_24h: quota.sentLast24h,
          daily_limit: quota.dailyLimit,
          remaining_today: quota.remainingToday,
        };
        break;
      }

      case "update_profile": {
        const [existing] = await db
          .select()
          .from(userSettings)
          .where(eq(userSettings.userId, user.id))
          .limit(1);

        await db
          .insert(userSettings)
          .values({
            userId: user.id,
            senderLinkedin:
              (args.linkedin_url as string | undefined) ??
              existing?.senderLinkedin ??
              null,
            senderGithub:
              (args.github_url as string | undefined) ??
              existing?.senderGithub ??
              null,
            senderPortfolio:
              (args.portfolio_url as string | undefined) ??
              existing?.senderPortfolio ??
              null,
            senderPhone:
              (args.phone as string | undefined) ??
              existing?.senderPhone ??
              null,
            reasonForJobChange:
              (args.reason_for_job_change as string | undefined) ??
              existing?.reasonForJobChange ??
              null,
            extraData:
              (args.extra_data as Record<string, unknown> | undefined) ??
              existing?.extraData ??
              null,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: userSettings.userId,
            set: {
              senderLinkedin:
                (args.linkedin_url as string | undefined) ??
                existing?.senderLinkedin ??
                null,
              senderGithub:
                (args.github_url as string | undefined) ??
                existing?.senderGithub ??
                null,
              senderPortfolio:
                (args.portfolio_url as string | undefined) ??
                existing?.senderPortfolio ??
                null,
              senderPhone:
                (args.phone as string | undefined) ??
                existing?.senderPhone ??
                null,
              reasonForJobChange:
                (args.reason_for_job_change as string | undefined) ??
                existing?.reasonForJobChange ??
                null,
              extraData:
                (args.extra_data as Record<string, unknown> | undefined) ??
                existing?.extraData ??
                null,
              updatedAt: new Date(),
            },
          });
        payload = { success: true };
        break;
      }

      case "save_link": {
        const link = String(args.link || "").trim();
        const name = String(args.name || "default")
          .trim()
          .toLowerCase();
        const description = args.description
          ? String(args.description).trim()
          : null;
        const makeDefault = Boolean(args.make_default);
        const check = await verifyPublicUrl(link);
        if (!check.ok) {
          payload = { success: false, error: check.error };
          break;
        }
        const existing = await db
          .select()
          .from(savedLinks)
          .where(eq(savedLinks.userId, user.id));
        const isDef = makeDefault || existing.length === 0;
        if (isDef) {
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
            url: link,
            description,
            isDefault: isDef,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [savedLinks.userId, savedLinks.name],
            set: { url: link, description, isDefault: isDef, updatedAt: new Date() },
          });
        payload = { success: true, name, link, is_default: isDef };
        break;
      }

      case "list_saved_links": {
        const links = await db
          .select()
          .from(savedLinks)
          .where(eq(savedLinks.userId, user.id));
        const pdfs = await db
          .select({
            id: resumes.id,
            label: resumes.label,
            filename: resumes.filename,
          })
          .from(resumes)
          .where(eq(resumes.userId, user.id));
        const def = links.find((l) => l.isDefault) || links[0] || null;
        payload = {
          default_link_name: def?.name ?? null,
          default_link: def?.url ?? null,
          links,
          uploaded_resumes: pdfs,
        };
        break;
      }

      case "set_default_link": {
        const name = String(args.name || "").trim().toLowerCase();
        await db
          .update(savedLinks)
          .set({ isDefault: false })
          .where(eq(savedLinks.userId, user.id));
        await db
          .update(savedLinks)
          .set({ isDefault: true })
          .where(
            and(eq(savedLinks.userId, user.id), eq(savedLinks.name, name))
          );
        payload = { success: true, default_link_name: name };
        break;
      }

      case "delete_link": {
        const name = String(args.name || "").trim().toLowerCase();
        await db
          .delete(savedLinks)
          .where(
            and(eq(savedLinks.userId, user.id), eq(savedLinks.name, name))
          );
        payload = { success: true, deleted: name };
        break;
      }

      case "verify_hr_emails": {
        const candidates = Array.isArray(args.candidates)
          ? (args.candidates as Array<{
              email: string;
              company?: string;
              source_url?: string;
            }>)
          : [];
        payload = await verifyEmailCandidates(candidates);
        break;
      }

      case "send_application": {
        const to = String(args.to || "").trim();
        const subject = String(args.subject || "").trim();
        const bodyText = String(args.body || "");
        const company = String(args.company || "Unknown Company").trim();
        const role = String(args.role || "Application").trim();
        const includeLink = args.include_link !== false;

        let linkId: number | null = null;
        if (args.link_name) {
          const [l] = await db
            .select()
            .from(savedLinks)
            .where(
              and(
                eq(savedLinks.userId, user.id),
                eq(savedLinks.name, String(args.link_name).toLowerCase())
              )
            )
            .limit(1);
          if (l) linkId = l.id;
        }

        const resumeId = args.resume_id ? Number(args.resume_id) : null;
        const attachmentMode =
          resumeId && includeLink
            ? "both"
            : resumeId
              ? "pdf"
              : includeLink
                ? "link"
                : "none";

        const [created] = await db
          .insert(applications)
          .values({
            userId: user.id,
            company,
            role,
            recruiterEmail: to,
            jdText: "",
            selectedResumeId: resumeId,
            linkId,
            attachmentMode,
            sourceUrl: args.source_url ? String(args.source_url) : null,
            subject,
            body: bodyText,
            trackingToken: crypto.randomBytes(16).toString("hex"),
            linkClickToken: crypto.randomBytes(16).toString("hex"),
            status: "draft",
            aiProviderUsed: "mcp",
          })
          .returning();

        const res = await sendApplicationForUser({
          user,
          applicationId: created.id,
        });
        payload = res.ok
          ? {
              success: true,
              to,
              subject,
              message_id: res.messageId,
              application_id: created.id,
            }
          : { success: false, error: res.error };
        break;
      }

      case "send_applications": {
        const list = Array.isArray(args.applications)
          ? (args.applications as Array<Record<string, unknown>>)
          : [];
        if (list.length > LIMITS.perBatch) {
          payload = {
            success: false,
            error: `Max ${LIMITS.perBatch} applications per batch.`,
          };
          break;
        }
        const delaySeconds = Math.max(
          1,
          Number(args.delay_seconds || LIMITS.defaultDelaySeconds)
        );
        const includeLink = args.include_link !== false;
        const batchId = crypto.randomBytes(8).toString("hex");
        const baseTime = Date.now();
        let queued = 0;
        const skipped: Array<{ to: string; reason: string }> = [];

        for (const item of list) {
          const to = String(item.to || "").trim();
          const dup = await findDuplicateApplication(user.id, to);
          if (dup) {
            skipped.push({ to, reason: `already emailed (${dup.status})` });
            continue;
          }
          const resumeId = item.resume_id ? Number(item.resume_id) : null;
          const [created] = await db
            .insert(applications)
            .values({
              userId: user.id,
              company: String(item.company || "Unknown Company").trim(),
              role: String(item.role || "Application").trim(),
              recruiterEmail: to,
              jdText: "",
              selectedResumeId: resumeId,
              attachmentMode:
                resumeId && includeLink
                  ? "both"
                  : resumeId
                    ? "pdf"
                    : includeLink
                      ? "link"
                      : "none",
              sourceUrl: item.source_url ? String(item.source_url) : null,
              subject: String(item.subject || "").trim(),
              body: String(item.body || ""),
              trackingToken: crypto.randomBytes(16).toString("hex"),
              linkClickToken: crypto.randomBytes(16).toString("hex"),
              status: "queued",
              aiProviderUsed: "mcp",
            })
            .returning();

          await db.insert(emailJobs).values({
            userId: user.id,
            applicationId: created.id,
            batchId,
            status: "pending",
            scheduledAt: new Date(baseTime + queued * delaySeconds * 1000),
          });
          queued++;
        }

        payload = {
          success: true,
          batch_id: batchId,
          queued,
          skipped,
          delay_seconds: delaySeconds,
        };
        break;
      }

      case "get_sent_history": {
        const limit = Math.min(100, Math.max(1, Number(args.limit || 20)));
        const entries = await db
          .select({
            id: applications.id,
            to_email: applications.recruiterEmail,
            company: applications.company,
            role: applications.role,
            status: applications.status,
            message_id: applications.gmailMessageId,
            sent_at: applications.sentAt,
          })
          .from(applications)
          .where(eq(applications.userId, user.id))
          .orderBy(desc(applications.sentAt))
          .limit(limit);
        const quota = await checkUserQuota(user);
        payload = {
          sent_last_24h: quota.sentLast24h,
          daily_limit: quota.dailyLimit,
          entries,
        };
        break;
      }

      case "get_my_stats": {
        payload = await checkUserQuota(user);
        break;
      }

      case "get_link_activity": {
        const limit = Math.min(100, Math.max(1, Number(args.limit || 50)));
        const rows = await db
          .select({
            id: applications.id,
            company: applications.company,
            to_email: applications.recruiterEmail,
            sent_at: applications.sentAt,
            open_count: sql<number>`(SELECT count(*)::int FROM ${openEvents} WHERE ${openEvents.applicationId} = ${applications.id})`,
            last_opened_at: sql<string | null>`(SELECT max(${openEvents.openedAt}) FROM ${openEvents} WHERE ${openEvents.applicationId} = ${applications.id})`,
          })
          .from(applications)
          .where(eq(applications.userId, user.id))
          .orderBy(desc(applications.sentAt))
          .limit(limit);

        const signals = rows.map((r) => ({
          company: r.company,
          to_email: r.to_email,
          open_count: r.open_count,
          ...classifyFollowUpSignal({
            company: r.company,
            openCount: r.open_count,
            lastOpenedAt: r.last_opened_at,
            sentAt: r.sent_at,
          }),
        }));
        payload = {
          counts: {
            hot: signals.filter((s) => s.signal === "hot").length,
            warm: signals.filter((s) => s.signal === "warm").length,
            cold: signals.filter((s) => s.signal === "cold").length,
          },
          signals,
        };
        break;
      }

      case "sync_replies": {
        payload = await syncRepliesForUser(user.id);
        break;
      }

      default:
        return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
    }

    return jsonRpcResult(id, {
      content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    });
  } catch (err) {
    return jsonRpcError(
      id,
      -32000,
      err instanceof Error ? err.message : "Tool execution failed"
    );
  }
}
