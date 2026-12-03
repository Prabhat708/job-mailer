"use client";

import { useEffect, useState } from "react";
import { Terminal } from "lucide-react";
import { CopyButton } from "./StatusBadges";

export default function McpConnectTab() {
  const [origin, setOrigin] = useState("https://your-app.vercel.app");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const mcpUrl = `${origin}/mcp`;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--shadow-sm)]">
        <div className="flex items-center gap-2.5">
          <span className="grid place-items-center w-9 h-9 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <Terminal size={18} />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-semibold">
              Connect Your AI Assistant via MCP
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Add this Streamable HTTP URL to Claude, ChatGPT, Cursor, VS Code, or Windsurf.
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              MCP Connector URL
            </span>
            <CopyButton value={mcpUrl} />
          </div>
          <code className="block text-sm font-mono scroll-x whitespace-nowrap text-[var(--text-primary)]">
            {mcpUrl}
          </code>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--plane)] p-4">
            <h3 className="text-sm font-semibold">Claude / ChatGPT</h3>
            <ol className="mt-2 space-y-1.5 text-xs text-[var(--text-secondary)] list-decimal pl-4">
              <li>Open Settings → Connectors → Add custom connector.</li>
              <li>Paste the MCP URL above and choose OAuth.</li>
              <li>Sign in with Google when prompted to authorize.</li>
            </ol>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--plane)] p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Claude Code CLI</h3>
              <CopyButton
                value={`claude mcp add --transport http jobmailer ${mcpUrl}`}
              />
            </div>
            <pre className="mt-2 scroll-x rounded-lg bg-[var(--surface-2)] p-2.5 text-xs font-mono">
              {`claude mcp add --transport http jobmailer ${mcpUrl}`}
            </pre>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--plane)] p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">VS Code (.vscode/mcp.json)</h3>
              <CopyButton
                value={JSON.stringify(
                  { servers: { jobmailer: { type: "http", url: mcpUrl } } },
                  null,
                  2
                )}
              />
            </div>
            <pre className="mt-2 scroll-x rounded-lg bg-[var(--surface-2)] p-2.5 text-xs font-mono">
              {JSON.stringify(
                { servers: { jobmailer: { type: "http", url: mcpUrl } } },
                null,
                2
              )}
            </pre>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--plane)] p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Antigravity / Cursor (mcp-remote)</h3>
              <CopyButton
                value={JSON.stringify(
                  {
                    mcpServers: {
                      jobmailer: {
                        command: "npx",
                        args: ["mcp-remote", mcpUrl],
                      },
                    },
                  },
                  null,
                  2
                )}
              />
            </div>
            <pre className="mt-2 scroll-x rounded-lg bg-[var(--surface-2)] p-2.5 text-xs font-mono">
              {JSON.stringify(
                {
                  mcpServers: {
                    jobmailer: {
                      command: "npx",
                      args: ["mcp-remote", mcpUrl],
                    },
                  },
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
