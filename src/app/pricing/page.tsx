import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";

export const metadata = {
  title: "Pricing",
  description: "Start free with 5 successful emails, or upgrade to Pro for unlimited sends up to Gmail's daily limits.",
};

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    features: [
      "5 successful emails total",
      "Built-in AI JD parser & PDF matching",
      "MX verification & duplicate guard",
      "Pixel + link-redirect open tracking",
      "Remote MCP server access",
    ],
    cta: "Get Started",
    href: "/api/auth/google?mode=full",
    primary: false,
  },
  {
    name: "Pro",
    price: "$5",
    period: "per month",
    features: [
      "Unlimited emails (up to Gmail limits)",
      "Queue-based paced batch sending",
      "Full Gmail reply sync & AI reply drafts",
      "Hot / Warm / Cold follow-up signals",
      "Priority support",
    ],
    cta: "Start Free & Upgrade",
    href: "/api/auth/google?mode=full",
    primary: true,
  },
];

export default function PricingPage() {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-20 space-y-12">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft size={15} />
        Back
      </Link>

      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight">
          Simple, transparent pricing
        </h1>
        <p className="mt-4 text-[var(--text-secondary)]">
          Start with 5 free successful emails. Bounces or failed sends do not count against your free allowance.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
        {plans.map((p) => (
          <div
            key={p.name}
            className={`rounded-3xl border p-8 flex flex-col ${
              p.primary
                ? "border-[var(--accent)] bg-[var(--surface)] ring-1 ring-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--surface)]"
            }`}
          >
            <h2 className="text-xl font-semibold">{p.name}</h2>
            <div className="mt-4 mb-6">
              <span className="text-4xl font-bold">{p.price}</span>
              <span className="text-sm text-[var(--text-muted)] ml-1">
                /{p.period}
              </span>
            </div>
            <ul className="space-y-3 flex-1 mb-8">
              {p.features.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm">
                  <Check size={16} className="text-[var(--accent)] shrink-0 mt-0.5" />
                  <span className="text-[var(--text-secondary)]">{f}</span>
                </li>
              ))}
            </ul>
            <a
              href={p.href}
              className={`block text-center py-2.5 px-4 rounded-xl text-sm font-medium ${
                p.primary
                  ? "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
                  : "bg-[var(--surface-2)] text-[var(--text-primary)]"
              }`}
            >
              {p.cta}
            </a>
          </div>
        ))}
      </div>
    </main>
  );
}
