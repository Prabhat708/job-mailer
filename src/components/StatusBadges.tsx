"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Flame,
  MailX,
  MessageSquare,
  Send,
  XCircle,
} from "lucide-react";

export function CopyButton({
  value,
  label = "Copy",
}: {
  value: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {copied ? "Copied" : label}
    </button>
  );
}

export function HeroFigure({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--accent)]/25 bg-gradient-to-br from-[var(--accent-glow)] via-[var(--surface)] to-[var(--surface)] p-5 sm:p-6 shadow-[var(--shadow-sm)]">
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
        {label}
      </p>
      <p className="mt-2 text-4xl sm:text-5xl font-semibold tracking-tight leading-none text-[var(--text-primary)]">
        {value}
      </p>
      {note && (
        <p className="mt-2.5 text-xs text-[var(--text-secondary)]">{note}</p>
      )}
    </div>
  );
}

export function StatTile({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]">
      <p className="text-xs font-medium text-[var(--text-secondary)]">{label}</p>
      <p className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
        {value}
      </p>
      {note && (
        <p className="mt-1.5 text-xs text-[var(--text-muted)]">{note}</p>
      )}
    </div>
  );
}

export function Meter({
  label,
  used,
  total,
}: {
  label: string;
  used: number;
  total: number;
}) {
  const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0;
  const fill =
    pct >= 100
      ? "var(--critical)"
      : pct >= 80
        ? "var(--warning)"
        : "var(--accent)";

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </p>
        <p className="text-xs tabular font-semibold text-[var(--text-primary)]">
          {used} / {total}
        </p>
      </div>
      <div
        className="mt-3 h-2 rounded-full overflow-hidden"
        style={{ background: "var(--accent-track)" }}
        role="meter"
        aria-valuenow={used}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={label}
      >
        <div
          className="h-full rounded-full transition-[width]"
          style={{ width: `${pct}%`, background: fill }}
        />
      </div>
      <p className="mt-2 text-xs text-[var(--text-muted)]">
        {Math.max(0, total - used)} left today
      </p>
    </div>
  );
}

export function ApplicationStatusPill({ status }: { status: string }) {
  const map: Record<
    string,
    { label: string; icon: typeof Send; color: string; bg: string }
  > = {
    draft: {
      label: "Draft",
      icon: Clock,
      color: "var(--text-secondary)",
      bg: "var(--surface-2)",
    },
    queued: {
      label: "Queued",
      icon: Clock,
      color: "var(--warning)",
      bg: "rgba(217, 119, 6, 0.12)",
    },
    sent: {
      label: "Sent",
      icon: CheckCircle2,
      color: "var(--accent)",
      bg: "var(--accent-soft)",
    },
    opened: {
      label: "Opened",
      icon: Eye,
      color: "var(--good-text)",
      bg: "rgba(12, 163, 12, 0.12)",
    },
    replied: {
      label: "Replied",
      icon: MessageSquare,
      color: "var(--good-text)",
      bg: "rgba(12, 163, 12, 0.16)",
    },
    bounced: {
      label: "Bounced",
      icon: AlertTriangle,
      color: "var(--critical)",
      bg: "rgba(208, 59, 59, 0.12)",
    },
    failed: {
      label: "Failed",
      icon: XCircle,
      color: "var(--critical)",
      bg: "rgba(208, 59, 59, 0.12)",
    },
  };

  const cfg = map[status] || map.draft;
  const Icon = cfg.icon;

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap"
      style={{ background: cfg.bg, color: cfg.color }}
    >
      <Icon size={12} />
      {cfg.label}
    </span>
  );
}

export function SignalBadge({
  signal,
}: {
  signal: "hot" | "warm" | "cold" | null | undefined;
}) {
  if (!signal) return null;
  const cfg =
    signal === "hot"
      ? { icon: Flame, label: "Hot", color: "var(--critical)" }
      : signal === "warm"
        ? { icon: Eye, label: "Warm", color: "var(--warning)" }
        : { icon: MailX, label: "Cold", color: "var(--text-muted)" };

  const Icon = cfg.icon;
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--surface-2)] whitespace-nowrap"
      style={{ color: cfg.color }}
    >
      <Icon size={11} />
      {cfg.label}
    </span>
  );
}
