import { resolveMx } from "dns/promises";

export interface EmailCandidateInput {
  email: string;
  company?: string;
  source_url?: string;
}

export interface EmailVerificationResult {
  email: string;
  ok: boolean;
  detail?: string;
  reasons: string[];
  warnings: string[];
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function verifyEmailCandidate(
  candidate: EmailCandidateInput
): Promise<EmailVerificationResult> {
  const email = String(candidate.email || "").trim().toLowerCase();
  const reasons: string[] = [];
  const warnings: string[] = [];

  if (!EMAIL_REGEX.test(email)) {
    return {
      email,
      ok: false,
      reasons: ["Invalid email syntax"],
      warnings,
    };
  }

  const domain = email.split("@")[1];
  if (!candidate.source_url?.trim()) {
    warnings.push(
      "No source_url provided — verify this address was found on a real page rather than guessed from a naming pattern."
    );
  }

  if (
    email.startsWith("noreply@") ||
    email.startsWith("no-reply@") ||
    email.startsWith("donotreply@")
  ) {
    warnings.push("Address looks like an unmonitored no-reply mailbox.");
  }

  try {
    const mx = await resolveMx(domain);
    if (!mx || mx.length === 0) {
      reasons.push(`${domain}: no MX records found`);
      return { email, ok: false, reasons, warnings };
    }
    const sorted = [...mx].sort((a, b) => a.priority - b.priority);
    return {
      email,
      ok: true,
      detail: `MX: ${sorted[0].exchange}`,
      reasons,
      warnings,
    };
  } catch {
    reasons.push(`${domain}: domain does not exist or has no mail server`);
    return { email, ok: false, reasons, warnings };
  }
}

export async function verifyEmailCandidates(
  candidates: EmailCandidateInput[]
): Promise<{
  checked: number;
  usable: number;
  rejected: number;
  results: EmailVerificationResult[];
}> {
  const results = await Promise.all(
    candidates.map((c) => verifyEmailCandidate(c))
  );
  const usable = results.filter((r) => r.ok).length;
  return {
    checked: results.length,
    usable,
    rejected: results.length - usable,
    results,
  };
}
