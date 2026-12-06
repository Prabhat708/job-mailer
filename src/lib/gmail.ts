import { google, gmail_v1 } from "googleapis";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { userSettings } from "@/db/schema";
import { decryptSecret } from "@/lib/crypto";

export const FULL_GMAIL_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.readonly",
];

export const SEND_ONLY_GMAIL_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.send",
];

export function getOAuth2Client(redirectUri?: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const baseUrl = (process.env.APP_BASE_URL || "http://localhost:3000").replace(
    /\/$/,
    ""
  );

  if (!clientId || !clientSecret) {
    throw new Error(
      "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured."
    );
  }

  return new google.auth.OAuth2(
    clientId,
    clientSecret,
    redirectUri || `${baseUrl}/api/auth/google/callback`
  );
}

export function getGoogleAuthUrl(
  mode: "full" | "send_only" = "full",
  state?: string,
  origin?: string
): string {
  const redirectUri = origin
    ? `${origin.replace(/\/$/, "")}/api/auth/google/callback`
    : undefined;
  const oauth2Client = getOAuth2Client(redirectUri);
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: mode === "send_only" ? SEND_ONLY_GMAIL_SCOPES : FULL_GMAIL_SCOPES,
    state,
  });
}

export async function getAuthenticatedGmail(userId: number): Promise<{
  gmail: gmail_v1.Gmail;
  userEmail: string;
  senderName: string;
}> {
  const db = getDb();
  const [settings] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);

  if (!settings?.gmailRefreshTokenEnc) {
    throw new Error("Gmail is not connected. Connect your Gmail in Settings.");
  }

  const refreshToken = decryptSecret(settings.gmailRefreshTokenEnc);
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({ refresh_token: refreshToken });

  const gmail = google.gmail({ version: "v1", auth: oauth2Client });
  let userEmail = settings.gmailEmail || "";
  if (!userEmail) {
    const profile = await gmail.users.getProfile({ userId: "me" });
    userEmail = profile.data.emailAddress || "";
  }

  return {
    gmail,
    userEmail,
    senderName: settings.senderName?.trim() || "",
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br/>");
}

function encodeBase64Url(str: string): string {
  return Buffer.from(str, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function sendGmailMessage(params: {
  userId: number;
  to: string;
  subject: string;
  bodyText: string;
  trackingPixelUrl?: string;
  trackedLink?: { url: string; label?: string };
  attachment?: {
    filename: string;
    base64Data: string;
    mimeType?: string;
  };
  threadId?: string;
  inReplyToMessageId?: string;
}): Promise<{ id: string; threadId: string }> {
  const { gmail, userEmail, senderName } = await getAuthenticatedGmail(
    params.userId
  );

  const mixedBoundary = `mixed_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const altBoundary = `alt_${Date.now()}_${Math.random().toString(36).slice(2)}`;

  const plainBody = params.trackedLink
    ? `${params.bodyText.trimEnd()}\n\n${params.trackedLink.label || "Resume"}: ${params.trackedLink.url}`
    : params.bodyText;

  const linkHtml = params.trackedLink
    ? `<p style="margin-top:16px;"><strong>${escapeHtml(params.trackedLink.label || "Resume")}:</strong> <a href="${params.trackedLink.url}">${params.trackedLink.url}</a></p>`
    : "";

  const pixelHtml = params.trackingPixelUrl
    ? `<img src="${params.trackingPixelUrl}" width="1" height="1" alt="" style="display:none;" />`
    : "";

  const htmlBody = `<div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.5; color: #111;">${escapeHtml(
    params.bodyText
  )}${linkHtml}${pixelHtml}</div>`;

  const fromHeader = senderName
    ? `From: =?UTF-8?B?${Buffer.from(senderName, "utf8").toString("base64")}?= <${userEmail}>`
    : `From: ${userEmail}`;

  const headers = [
    fromHeader,
    `To: ${params.to}`,
    `Subject: =?UTF-8?B?${Buffer.from(params.subject, "utf8").toString("base64")}?=`,
    "MIME-Version: 1.0",
  ];

  if (params.inReplyToMessageId) {
    headers.push(`In-Reply-To: ${params.inReplyToMessageId}`);
    headers.push(`References: ${params.inReplyToMessageId}`);
  }

  const altPart = [
    `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
    "",
    `--${altBoundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(plainBody, "utf8").toString("base64"),
    "",
    `--${altBoundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(htmlBody, "utf8").toString("base64"),
    "",
    `--${altBoundary}--`,
  ].join("\r\n");

  let rawMessage: string;
  if (params.attachment) {
    const mimeType = params.attachment.mimeType || "application/pdf";
    const wrappedBase64 =
      params.attachment.base64Data.match(/.{1,76}/g)?.join("\r\n") ||
      params.attachment.base64Data;

    rawMessage = [
      ...headers,
      `Content-Type: multipart/mixed; boundary="${mixedBoundary}"`,
      "",
      `--${mixedBoundary}`,
      altPart,
      "",
      `--${mixedBoundary}`,
      `Content-Type: ${mimeType}; name="${params.attachment.filename}"`,
      "Content-Transfer-Encoding: base64",
      `Content-Disposition: attachment; filename="${params.attachment.filename}"`,
      "",
      wrappedBase64,
      "",
      `--${mixedBoundary}--`,
    ].join("\r\n");
  } else {
    rawMessage = [...headers, altPart].join("\r\n");
  }

  const res = await gmail.users.messages.send({
    userId: "me",
    requestBody: {
      raw: encodeBase64Url(rawMessage),
      threadId: params.threadId,
    },
  });

  return {
    id: res.data.id || "",
    threadId: res.data.threadId || params.threadId || "",
  };
}

function decodeBodyData(data?: string | null): string {
  if (!data) return "";
  const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(normalized, "base64").toString("utf8");
}

function extractTextFromPayload(
  payload?: gmail_v1.Schema$MessagePart
): string {
  if (!payload) return "";

  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return decodeBodyData(payload.body.data);
  }

  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === "text/plain" && part.body?.data) {
        return decodeBodyData(part.body.data);
      }
    }
    for (const part of payload.parts) {
      const nested = extractTextFromPayload(part);
      if (nested) return nested;
    }
  }

  if (payload.body?.data) {
    return decodeBodyData(payload.body.data)
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  return "";
}

export interface ParsedGmailMessage {
  gmailMessageId: string;
  rfcMessageId: string;
  fromEmail: string;
  subject: string;
  bodyText: string;
  receivedAt: Date;
  isFromMe: boolean;
}

export async function listRecentIncomingThreadIds(
  userId: number,
  days = 30
): Promise<Set<string>> {
  const { gmail } = await getAuthenticatedGmail(userId);
  const res = await gmail.users.messages.list({
    userId: "me",
    q: `-from:me newer_than:${days}d`,
    maxResults: 200,
  });
  const ids = new Set<string>();
  for (const m of res.data.messages || []) {
    if (m.threadId) ids.add(m.threadId);
  }
  return ids;
}

export async function fetchThreadMessages(
  userId: number,
  threadId: string
): Promise<ParsedGmailMessage[]> {
  const { gmail, userEmail } = await getAuthenticatedGmail(userId);
  const thread = await gmail.users.threads.get({
    userId: "me",
    id: threadId,
    format: "full",
  });

  const messages = thread.data.messages || [];
  return messages.map((msg) => {
    const hdrs = msg.payload?.headers || [];
    const getHeader = (name: string) =>
      hdrs.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ||
      "";

    const from = getHeader("From");
    const emailMatch = from.match(/<([^>]+)>/);
    const fromEmail = (emailMatch ? emailMatch[1] : from).trim().toLowerCase();
    const isFromMe =
      Boolean(userEmail) && fromEmail === userEmail.trim().toLowerCase();

    return {
      gmailMessageId: msg.id || "",
      rfcMessageId: getHeader("Message-ID"),
      fromEmail,
      subject: getHeader("Subject"),
      bodyText: extractTextFromPayload(msg.payload).trim(),
      receivedAt: msg.internalDate
        ? new Date(Number(msg.internalDate))
        : new Date(),
      isFromMe,
    };
  });
}
