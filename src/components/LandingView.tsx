"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Clock,
  Eye,
  FileText,
  Flame,
  Layers,
  MailCheck,
  MailX,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle";

const features = [
  {
    icon: Sparkles,
    title: "Built-in AI + Vision",
    body: "Paste a JD or drop a job screenshot. Matches your best PDF resume or link and drafts a tailored email.",
  },
  {
    icon: Bot,
    title: "Remote MCP Server",
    body: "Connect Claude, ChatGPT, Cursor, or VS Code to /mcp and apply right from your AI chat.",
  },
  {
    icon: Eye,
    title: "Dual Open Tracking",
    body: "Combines pixel opens and tracked resume link clicks into Hot, Warm, and Cold follow-up signals.",
  },
  {
    icon: MessageSquare,
    title: "Reply Sync & AI Drafts",
    body: "Detects bounces, syncs recruiter replies from Gmail, and drafts 2 ready-to-send responses.",
  },
  {
    icon: ShieldCheck,
    title: "MX & Duplicate Guard",
    body: "Verifies recipient mail servers before sending and blocks accidental duplicate emails.",
  },
  {
    icon: Layers,
    title: "Paced Queue Batches",
    body: "Queue up to 25 applications at a time with a 5-second paced gap to protect your Gmail reputation.",
  },
];

const signalDemo = [
  {
    company: "Acme Corp",
    badge: "Hot",
    color: "var(--critical)",
    icon: Flame,
    detail: "opened 4 times · 18m ago",
    action: "Follow up now — you're top of mind",
  },
  {
    company: "Initech",
    badge: "Warm",
    color: "var(--warning)",
    icon: Eye,
    detail: "opened once · 3h ago",
    action: "Recently viewed — send a short nudge",
  },
  {
    company: "Beta Labs",
    badge: "Cold",
    color: "var(--text-muted)",
    icon: MailX,
    detail: "sent 4 days ago · unopened",
    action: "Verify address or try a sharper subject",
  },
];

export default function LandingView({
  errorMessage,
}: {
  errorMessage?: string | null;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 glass border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight"
          >
            <span className="grid place-items-center w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
              <MailCheck size={16} />
            </span>
            <span>JobMailer AI</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/docs"
              className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2.5 py-1.5 transition-colors"
            >
              Docs
            </Link>
            <Link
              href="/pricing"
              className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2.5 py-1.5 transition-colors"
            >
              Pricing
            </Link>
            <ThemeToggle />
            <a
              href="/api/auth/google?mode=full"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[var(--text-primary)] text-[var(--plane)] text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Sign in
              <ArrowRight size={14} />
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero with Aurora */}
        <section className="relative isolate overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
          >
            <span className="aurora-blob aurora-1" />
            <span className="aurora-blob aurora-2" />
            <span className="aurora-blob aurora-3" />
            <div className="aurora-veil" />
          </div>

          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-24">
            {errorMessage && (
              <div
                role="alert"
                className="mb-8 rounded-xl border border-[var(--critical)]/30 bg-[var(--surface)] px-4 py-3 text-sm text-[var(--critical)]"
              >
                ✕ {errorMessage}
              </div>
            )}

            <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] shadow-[var(--shadow-sm)]">
                  <Sparkles size={12} className="text-[var(--accent)]" />
                  Built-in AI + Remote MCP + Gmail Thread Sync
                </span>

                <h1 className="mt-6 text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.05]">
                  Apply smarter.
                  <br />
                  <span className="bg-gradient-to-r from-blue-600 via-indigo-500 to-violet-500 bg-clip-text text-transparent">
                    Track every open &amp; reply.
                  </span>
                </h1>

                <p className="mt-5 text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-xl">
                  Parse job descriptions or screenshots with AI, attach your best
                  PDF resume or tracked link, verify recruiter emails, and send
                  paced batches from your own Gmail—via the web dashboard or MCP.
                </p>

                <div className="mt-8 flex flex-col sm:flex-row flex-wrap gap-3">
                  <a
                    href="/api/auth/google?mode=full"
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-[var(--text-primary)] text-[var(--plane)] font-medium text-sm hover:opacity-90 transition-opacity shadow-[var(--shadow-md)]"
                  >
                    <GoogleMark />
                    Sign in with Google (Full Sync)
                  </a>
                  <a
                    href="/api/auth/google?mode=send_only"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] font-medium text-sm hover:border-[var(--border-strong)] transition-colors shadow-[var(--shadow-sm)]"
                  >
                    <FileText size={15} />
                    Connect Send-Only
                  </a>
                  <Link
                    href="/docs"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-[var(--text-secondary)] font-medium text-sm hover:text-[var(--text-primary)] transition-colors"
                  >
                    MCP Setup
                    <ArrowRight size={14} />
                  </Link>
                </div>

                <p className="mt-4 text-xs text-[var(--text-muted)]">
                  Full Sync enables reply tracking, bounce detection, and AI reply drafts. Send-Only never reads your inbox.
                </p>
              </div>

              {/* Right Column: Terminal + Signal Preview */}
              <div className="lg:col-span-5 space-y-4">
                <div
                  className="rounded-2xl overflow-hidden border border-[var(--border)] shadow-[var(--shadow-lg)]"
                  style={{ background: "var(--terminal-bg)" }}
                >
                  <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-white/[0.08]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                    <span className="ml-2 text-[11px] font-mono text-white/40">
                      mcp — connect
                    </span>
                  </div>
                  <div
                    className="p-4 font-mono text-xs leading-relaxed space-y-1"
                    style={{ color: "var(--terminal-ink)" }}
                  >
                    <p>$ claude mcp add --transport http jobmailer \</p>
                    <p className="text-white/50 pl-4">https://your-app.vercel.app/mcp</p>
                    <p className="text-emerald-400 pt-1">✓ Connected via OAuth 2.1</p>
                    <p className="text-white/60">
                      Ready: parse JD, match PDF, verify MX &amp; send.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-lg)] overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      Live Follow-Up Signals
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] flex items-center gap-1">
                      <Clock size={10} />
                      Pixel + Link Clicks
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--border)]">
                    {signalDemo.map((row) => {
                      const Icon = row.icon;
                      return (
                        <div key={row.company} className="px-4 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-sm">
                              {row.company}
                            </span>
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--surface-2)]"
                              style={{ color: row.color }}
                            >
                              <Icon size={10} />
                              {row.badge}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            {row.detail}
                          </p>
                          <p className="mt-1 text-xs font-medium text-[var(--accent)]">
                            → {row.action}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 border-t border-[var(--border)]">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              Everything you need for high-response outreach
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[var(--text-secondary)]">
              Use the built-in AI dashboard or drive everything from Claude, ChatGPT, and Cursor.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 transition-all"
              >
                <span className="grid place-items-center w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                  <f.icon size={18} />
                </span>
                <h3 className="mt-4 font-semibold text-base">{f.title}</h3>
                <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {f.body}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <span>JobMailer AI — Multi-User Application &amp; MCP Platform</span>
          <div className="flex items-center gap-5">
            <Link href="/docs" className="hover:text-[var(--text-primary)]">
              Docs
            </Link>
            <Link href="/pricing" className="hover:text-[var(--text-primary)]">
              Pricing
            </Link>
            <Link href="/privacy" className="hover:text-[var(--text-primary)]">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[var(--text-primary)]">
              Terms
            </Link>
            <Link href="/admin" className="hover:text-[var(--text-primary)]">
              Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="15" height="15" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
