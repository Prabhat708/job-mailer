export type FollowUpSignal = "hot" | "warm" | "cold";

export interface SignalSummary {
  signal: FollowUpSignal;
  headline: string;
  action: string;
  priority: number;
}

export function classifyFollowUpSignal(params: {
  company: string;
  openCount: number;
  lastOpenedAt: Date | string | null;
  sentAt: Date | string | null;
}): SignalSummary {
  const { company, openCount, lastOpenedAt, sentAt } = params;
  const now = Date.now();
  const lastOpenMs = lastOpenedAt ? new Date(lastOpenedAt).getTime() : null;
  const sentMs = sentAt ? new Date(sentAt).getTime() : null;
  const hoursSinceOpen = lastOpenMs ? (now - lastOpenMs) / (1000 * 60 * 60) : null;
  const daysSinceSent = sentMs ? (now - sentMs) / (1000 * 60 * 60 * 24) : 0;

  if (openCount >= 3 || (openCount >= 2 && hoursSinceOpen !== null && hoursSinceOpen <= 48)) {
    return {
      signal: "hot",
      headline: `${company} opened your application ${openCount} times`,
      action: "Strong interest — following up now is well timed.",
      priority: 3,
    };
  }

  if (openCount >= 1 && (hoursSinceOpen === null || hoursSinceOpen <= 72)) {
    return {
      signal: "warm",
      headline: `${company} opened ${openCount === 1 ? "once" : `${openCount} times`}`,
      action: "Recently looked. A short, polite nudge is fair.",
      priority: 2,
    };
  }

  if (daysSinceSent >= 3 && openCount === 0) {
    return {
      signal: "cold",
      headline: `${company} — sent ${Math.round(daysSinceSent)}d ago, never opened`,
      action: "Check the address, or try a new subject line.",
      priority: 1,
    };
  }

  return {
    signal: "cold",
    headline: openCount > 0 ? `${company} opened earlier` : `${company} — awaiting open`,
    action: "Give it a little more time before following up.",
    priority: 0,
  };
}
