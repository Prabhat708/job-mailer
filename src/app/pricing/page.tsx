import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";

export const metadata = {
  title: "Free Access",
  description:
    "JobMailer AI is free to use up to your daily Gmail sending quota.",
};

const included = [
  "Unlimited emails up to your daily Gmail quota (80/day paced)",
  "Built-in AI JD parser & PDF resume matching",
  "MX verification & duplicate-send guard",
  "Pixel + link-redirect open tracking & Hot/Warm/Cold signals",
  "Full Gmail reply sync & AI-suggested replies",
  "Remote MCP server access for Claude, ChatGPT, and Cursor",
];

export default function PricingPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-20 space-y-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft size={15} />
        Back
      </Link>

      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight">
          Free for all users
        </h1>
        <p className="mt-4 text-[var(--text-secondary)]">
          No paid upgrade required. Send emails directly from your Gmail up to your safe daily Gmail quota (80/day).
        </p>
      </div>

      <div className="max-w-lg mx-auto rounded-3xl border border-[var(--accent)] bg-[var(--surface)] p-8 ring-1 ring-[var(--accent)] shadow-[var(--shadow-md)]">
        <h2 className="text-xl font-semibold">Free Plan</h2>
        <div className="mt-4 mb-6">
          <span className="text-4xl font-bold">$0</span>
          <span className="text-sm text-[var(--text-muted)] ml-1">
            / up to Gmail daily quota
          </span>
        </div>
        <ul className="space-y-3 mb-8">
          {included.map((f) => (
            <li key={f} className="flex items-start gap-2.5 text-sm">
              <Check size={16} className="text-[var(--accent)] shrink-0 mt-0.5" />
              <span className="text-[var(--text-secondary)]">{f}</span>
            </li>
          ))}
        </ul>
        <a
          href="/api/auth/google?mode=full"
          className="block text-center py-2.5 px-4 rounded-xl text-sm font-medium bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
        >
          Sign in with Google
        </a>
      </div>
    </main>
  );
}
