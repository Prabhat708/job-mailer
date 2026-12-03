import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import McpConnectTab from "@/components/McpConnectTab";

export const metadata = {
  title: "Documentation",
  description: "How to connect JobMailer AI via MCP and use its built-in AI & Gmail tools.",
};

export default function DocsPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft size={15} />
          Back
        </Link>
        <Link
          href="/dashboard"
          className="text-sm font-medium text-[var(--accent)] hover:underline"
        >
          Open Dashboard →
        </Link>
      </div>

      <div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          Documentation
        </h1>
        <p className="mt-3 text-[var(--text-secondary)] leading-relaxed">
          JobMailer AI works both as a standalone web app (with built-in Gemini, OpenAI, Groq, OpenRouter, or Ollama) and as a remote Streamable HTTP MCP server at <code>/mcp</code>.
        </p>
      </div>

      <McpConnectTab />

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <h2 className="text-lg font-semibold">Available MCP Tools</h2>
        <ul className="grid sm:grid-cols-2 gap-2.5 text-xs text-[var(--text-secondary)]">
          <li><code>get_my_profile</code> — Profile, links, PDFs, &amp; quota</li>
          <li><code>update_profile</code> — LinkedIn, GitHub, reason, extra JSON</li>
          <li><code>save_link</code> — Save &amp; verify public resume URL</li>
          <li><code>list_saved_links</code> — List saved links &amp; PDFs</li>
          <li><code>set_default_link</code> — Change default link</li>
          <li><code>delete_link</code> — Remove saved link</li>
          <li><code>verify_hr_emails</code> — DNS MX &amp; pattern check</li>
          <li><code>send_application</code> — Send 1 application email</li>
          <li><code>send_applications</code> — Queue up to 25 (5s gap)</li>
          <li><code>get_sent_history</code> — Prevent duplicate sends</li>
          <li><code>get_my_stats</code> — Counts &amp; daily limits</li>
          <li><code>get_link_activity</code> — Hot / Warm / Cold signals</li>
          <li><code>sync_replies</code> — Sync Gmail replies &amp; bounces</li>
        </ul>
      </section>
    </main>
  );
}
