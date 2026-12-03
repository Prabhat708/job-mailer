"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { HeroFigure, StatTile } from "@/components/StatusBadges";

type Overview = {
  users: number;
  subscribed: number;
  sent: number;
  failed: number;
  sent_24h: number;
};

type AdminUser = {
  google_sub: string;
  email: string;
  name: string | null;
  plan: string;
  subscription_ends_at: string | null;
  sent: number;
  failed: number;
  sent_24h: number;
  last_sent_at: string | null;
};

type Visitor = {
  ip: string;
  country: string | null;
  region: string | null;
  city: string | null;
  org: string | null;
  path: string | null;
  visit_count: number;
  first_seen: string;
  last_seen: string;
};

type VisitorsData = {
  visitors: Visitor[];
  unique_ips: number;
  total_hits: number;
  page: number;
  pages: number;
};

const CREDS_KEY = "jm_admin";

async function adminGet(path: string, creds: string) {
  const res = await fetch(path, {
    headers: { Authorization: `Basic ${creds}` },
    cache: "no-store",
  });
  if (res.status === 401) throw new Error("unauthorized");
  if (res.status === 503) throw new Error("Admin is not configured on this server.");
  if (!res.ok) throw new Error(`Server returned ${res.status}`);
  return res.json();
}

export default function AdminPage() {
  const [creds, setCreds] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setCreds(sessionStorage.getItem(CREDS_KEY));
    setChecked(true);
  }, []);

  if (!checked) return null;

  return creds ? (
    <AdminPanel
      creds={creds}
      onLogout={() => {
        sessionStorage.removeItem(CREDS_KEY);
        setCreds(null);
      }}
    />
  ) : (
    <AdminLogin
      onLogin={(c) => {
        sessionStorage.setItem(CREDS_KEY, c);
        setCreds(c);
      }}
    />
  );
}

function AdminLogin({ onLogin }: { onLogin: (creds: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const candidate = btoa(`${email.trim()}:${password}`);
    try {
      await adminGet("/api/admin/overview", candidate);
      onLogin(candidate);
    } catch (err) {
      setError(
        err instanceof Error && err.message === "unauthorized"
          ? "Wrong email or password."
          : err instanceof Error
            ? err.message
            : "Could not reach server."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-[80vh] grid place-items-center px-6 py-20">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-semibold">Admin</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Sign in to manage JobMailer AI users &amp; plans.
          </p>
        </div>

        <form
          onSubmit={submit}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 shadow-[var(--shadow-sm)]"
        >
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Admin Email
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Password
            </span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
          </label>

          {error && (
            <p role="alert" className="text-xs text-[var(--critical)]">
              ✕ {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--text-primary)] text-[var(--plane)] text-sm font-medium hover:opacity-90 disabled:opacity-50"
          >
            <ShieldCheck size={15} />
            {busy ? "Checking..." : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}

function AdminPanel({
  creds,
  onLogout,
}: {
  creds: string;
  onLogout: () => void;
}) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [visitors, setVisitors] = useState<VisitorsData | null>(null);
  const [vpage, setVpage] = useState(1);
  const [tab, setTab] = useState<"users" | "visitors">("users");
  const [error, setError] = useState<string | null>(null);
  const [busySub, setBusySub] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [o, u] = await Promise.all([
        adminGet("/api/admin/overview", creds),
        adminGet("/api/admin/users", creds),
      ]);
      setOverview(o);
      setUsers(u.users || []);
    } catch (err) {
      if (err instanceof Error && err.message === "unauthorized") return onLogout();
      setError(err instanceof Error ? err.message : "Failed to load admin data.");
    }
  }, [creds, onLogout]);

  const loadVisitors = useCallback(async () => {
    try {
      setVisitors(await adminGet(`/api/admin/visitors?page=${vpage}`, creds));
    } catch (err) {
      if (err instanceof Error && err.message === "unauthorized") return onLogout();
    }
  }, [creds, vpage, onLogout]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadVisitors();
  }, [loadVisitors]);

  async function changePlan(google_sub: string, plan: "free" | "pro") {
    setBusySub(google_sub);
    try {
      const res = await fetch("/api/admin/plan", {
        method: "POST",
        headers: {
          Authorization: `Basic ${creds}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ google_sub, plan, months: 1 }),
      });
      if (res.status === 401) return onLogout();
      await load();
    } finally {
      setBusySub(null);
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold">Admin</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage users, plans, and site visitors.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              load();
              loadVisitors();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-medium"
          >
            <RefreshCw size={13} />
            Refresh
          </button>
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-medium"
          >
            <LogOut size={13} />
            Sign out
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-[var(--critical)]">✕ {error}</p>}

      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <HeroFigure
            label="Emails sent"
            value={overview.sent.toLocaleString()}
            note={`${overview.sent_24h} in last 24h`}
          />
          <StatTile label="Users" value={overview.users.toLocaleString()} />
          <StatTile label="Pro Users" value={overview.subscribed.toLocaleString()} />
          <StatTile label="Last 24h" value={overview.sent_24h.toLocaleString()} />
          <StatTile label="Failed" value={overview.failed.toLocaleString()} />
        </div>
      )}

      <div className="inline-flex gap-1 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <button
          onClick={() => setTab("users")}
          className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
            tab === "users"
              ? "bg-[var(--text-primary)] text-[var(--plane)]"
              : "text-[var(--text-secondary)]"
          }`}
        >
          Users ({users.length})
        </button>
        <button
          onClick={() => setTab("visitors")}
          className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
            tab === "visitors"
              ? "bg-[var(--text-primary)] text-[var(--plane)]"
              : "text-[var(--text-secondary)]"
          }`}
        >
          Visitors ({visitors?.unique_ips ?? 0})
        </button>
      </div>

      {tab === "users" ? (
        <div className="scroll-x rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[var(--surface-2)] text-xs text-[var(--text-secondary)]">
                <th className="px-4 py-3 text-left font-semibold">User</th>
                <th className="px-4 py-3 text-left font-semibold">Plan</th>
                <th className="px-4 py-3 text-right font-semibold">Sent</th>
                <th className="px-4 py-3 text-right font-semibold">Failed</th>
                <th className="px-4 py-3 text-right font-semibold">24h</th>
                <th className="px-4 py-3 text-left font-semibold">Last Sent</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.google_sub} className="border-t border-[var(--border)]">
                  <td className="px-4 py-3">
                    <p className="font-medium">{u.name || u.email}</p>
                    <p className="text-xs text-[var(--text-muted)]">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.plan}
                      disabled={busySub === u.google_sub}
                      onChange={(e) =>
                        changePlan(u.google_sub, e.target.value as "free" | "pro")
                      }
                      className="rounded-lg border border-[var(--border)] bg-[var(--plane)] px-2 py-1 text-xs"
                    >
                      <option value="free">Free</option>
                      <option value="pro">Pro</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right tabular">{u.sent}</td>
                  <td className="px-4 py-3 text-right tabular">{u.failed}</td>
                  <td className="px-4 py-3 text-right tabular">{u.sent_24h}</td>
                  <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                    {u.last_sent_at
                      ? new Date(u.last_sent_at).toLocaleDateString()
                      : "never"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="scroll-x rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[var(--surface-2)] text-xs text-[var(--text-secondary)]">
                  <th className="px-4 py-3 text-left font-semibold">Location</th>
                  <th className="px-4 py-3 text-left font-semibold">IP</th>
                  <th className="px-4 py-3 text-right font-semibold">Visits</th>
                  <th className="px-4 py-3 text-left font-semibold">Last Page</th>
                  <th className="px-4 py-3 text-left font-semibold">Last Seen</th>
                </tr>
              </thead>
              <tbody>
                {(visitors?.visitors || []).map((v) => (
                  <tr key={v.ip} className="border-t border-[var(--border)]">
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <MapPin size={12} />
                        {[v.city, v.country].filter(Boolean).join(", ") || "Unknown"}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular text-xs">{v.ip}</td>
                    <td className="px-4 py-3 text-right tabular">{v.visit_count}</td>
                    <td className="px-4 py-3 text-xs">{v.path || "/"}</td>
                    <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                      {new Date(v.last_seen).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visitors && visitors.pages > 1 && (
            <div className="flex items-center justify-between text-xs">
              <span>
                Page {visitors.page} of {visitors.pages}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setVpage((p) => Math.max(1, p - 1))}
                  disabled={visitors.page <= 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] disabled:opacity-40"
                >
                  <ChevronLeft size={13} /> Prev
                </button>
                <button
                  onClick={() => setVpage((p) => Math.min(visitors.pages, p + 1))}
                  disabled={visitors.page >= visitors.pages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] disabled:opacity-40"
                >
                  Next <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
