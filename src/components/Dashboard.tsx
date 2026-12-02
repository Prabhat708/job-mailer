"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  Eye,
  FileText,
  Mail,
  MessageSquare,
  RefreshCw,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";

type Tab = "apply" | "tracker" | "resumes" | "settings";

interface ResumeItem {
  id: number;
  label: string;
  filename: string;
  extractedText: string;
  createdAt: string;
}

interface ApplicationSummary {
  id: number;
  company: string;
  role: string;
  recruiterName: string | null;
  recruiterEmail: string;
  selectedResumeId: number | null;
  resumeLabel: string | null;
  subject: string;
  status: string;
  aiProviderUsed: string | null;
  sentAt: string | null;
  createdAt: string;
  openCount: number;
  replyCount: number;
}

interface ApplicationDetail {
  id: number;
  company: string;
  role: string;
  recruiterName: string | null;
  recruiterEmail: string;
  jdText: string;
  selectedResumeId: number | null;
  matchReason: string | null;
  subject: string;
  body: string;
  status: string;
  aiProviderUsed: string | null;
}

interface OpenEventItem {
  id: number;
  openedAt: string;
  userAgent: string | null;
}

interface ThreadMessageItem {
  id: number;
  sender: string;
  fromEmail: string | null;
  bodyText: string;
  receivedAt: string;
  replyCategory: string | null;
  aiSuggestedReplies: string[] | null;
}

interface SettingsState {
  gmailConnected: boolean;
  gmailEmail: string | null;
  aiProvider: string;
  aiModel: string;
  aiBaseUrl: string;
  hasApiKey: boolean;
  senderName: string;
  senderPhone: string;
  senderLinkedin: string;
  senderPortfolio: string;
}

const PROVIDER_DEFAULTS: Record<string, string> = {
  gemini: "gemini-3.5-flash-lite",
  openai: "gpt-4o-mini",
  groq: "llama-3.2-90b-vision-preview",
  openrouter: "google/gemini-2.0-flash-exp:free",
  ollama: "llama3.2-vision",
  custom: "",
};

const createEmptyDraft = (
  defaultResumeId: number | null = null
): ApplicationDetail => ({
  id: 0,
  company: "",
  role: "",
  recruiterName: null,
  recruiterEmail: "",
  jdText: "",
  selectedResumeId: defaultResumeId,
  matchReason: null,
  subject: "",
  body: "",
  status: "draft",
  aiProviderUsed: "manual",
});

export default function Dashboard() {
  const [tab, setTab] = useState<Tab>("apply");
  const [resumes, setResumes] = useState<ResumeItem[]>([]);
  const [applications, setApplications] = useState<ApplicationSummary[]>([]);
  const [settings, setSettings] = useState<SettingsState>({
    gmailConnected: false,
    gmailEmail: null,
    aiProvider: "gemini",
    aiModel: "gemini-3.5-flash-lite",
    aiBaseUrl: "",
    hasApiKey: false,
    senderName: "",
    senderPhone: "",
    senderLinkedin: "",
    senderPortfolio: "",
  });

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // New Application / Draft state
  const [jdText, setJdText] = useState("");
  const [jdImage, setJdImage] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [draft, setDraft] = useState<ApplicationDetail>(() =>
    createEmptyDraft(null)
  );
  const [savingDraft, setSavingDraft] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  // Tracker Detail state
  const [selectedApp, setSelectedApp] = useState<ApplicationDetail | null>(null);
  const [openEvents, setOpenEvents] = useState<OpenEventItem[]>([]);
  const [messages, setMessages] = useState<ThreadMessageItem[]>([]);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Resume Upload state
  const [resumeLabel, setResumeLabel] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [uploadingResume, setUploadingResume] = useState(false);

  // Settings Form state
  const [aiProvider, setAiProvider] = useState("gemini");
  const [aiModel, setAiModel] = useState("gemini-3.5-flash-lite");
  const [aiBaseUrl, setAiBaseUrl] = useState("");
  const [aiApiKey, setAiApiKey] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [senderName, setSenderName] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [senderLinkedin, setSenderLinkedin] = useState("");
  const [senderPortfolio, setSenderPortfolio] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [resRes, appRes, setRes] = await Promise.all([
        fetch("/api/resumes"),
        fetch("/api/applications"),
        fetch("/api/settings"),
      ]);
      if (resRes.ok) {
        const data = await resRes.json();
        const loadedResumes: ResumeItem[] = data.resumes || [];
        setResumes(loadedResumes);
        if (loadedResumes.length > 0) {
          setDraft((prev) =>
            prev.id === 0 && !prev.selectedResumeId
              ? { ...prev, selectedResumeId: loadedResumes[0].id }
              : prev
          );
        }
      }
      if (appRes.ok) {
        const data = await appRes.json();
        setApplications(data.applications || []);
      }
      if (setRes.ok) {
        const data: SettingsState = await setRes.json();
        setSettings(data);
        setAiProvider(data.aiProvider);
        setAiModel(data.aiModel);
        setAiBaseUrl(data.aiBaseUrl || "");
        setSenderName(data.senderName || "");
        setSenderPhone(data.senderPhone || "");
        setSenderLinkedin(data.senderLinkedin || "");
        setSenderPortfolio(data.senderPortfolio || "");
      }
    } catch {
      // Ignore initial load errors before DB is configured
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const gmailErr = params.get("gmail_error");
    const gmailOk = params.get("gmail_connected");
    if (gmailErr) {
      setBanner({
        type: "error",
        text: `Gmail connection failed: ${gmailErr}`,
      });
    } else if (gmailOk === "1") {
      setBanner({
        type: "success",
        text: "Personal Gmail connected successfully!",
      });
    }
    loadAll();
  }, [loadAll]);

  async function handleParseAndDraft(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setParsing(true);
    try {
      const fd = new FormData();
      if (jdText.trim()) fd.append("jdText", jdText);
      if (jdImage) fd.append("image", jdImage);

      const res = await fetch("/api/applications/parse-and-draft", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to parse JD");

      setDraft(data.application);
      setBanner({
        type: "success",
        text: "Draft generated! Review, edit if needed, and click Send.",
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to generate draft",
      });
    } finally {
      setParsing(false);
    }
  }

  async function handleSaveDraft(): Promise<number | null> {
    setSavingDraft(true);
    try {
      const isNew = draft.id === 0;
      const res = await fetch(
        isNew ? "/api/applications" : `/api/applications/${draft.id}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            company: draft.company,
            role: draft.role,
            recruiterName: draft.recruiterName,
            recruiterEmail: draft.recruiterEmail,
            jdText: jdText || draft.jdText,
            selectedResumeId: draft.selectedResumeId,
            subject: draft.subject,
            body: draft.body,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save draft");
      setDraft(data.application);
      await loadAll();
      return data.application.id as number;
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Save failed",
      });
      return null;
    } finally {
      setSavingDraft(false);
    }
  }

  async function handleSendDraft() {
    setBanner(null);
    const savedId = await handleSaveDraft();
    if (!savedId) return;

    setSendingEmail(true);
    try {
      const res = await fetch(`/api/applications/${savedId}/send`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send email");

      setDraft(createEmptyDraft(resumes[0]?.id ?? null));
      setJdText("");
      setJdImage(null);
      setBanner({
        type: "success",
        text: `Email sent to ${data.application.recruiterEmail}!`,
      });
      setTab("tracker");
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to send email",
      });
    } finally {
      setSendingEmail(false);
    }
  }

  async function openApplicationDetail(id: number) {
    try {
      const res = await fetch(`/api/applications/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSelectedApp(data.application);
      setOpenEvents(data.openEvents || []);
      setMessages(data.messages || []);
      setReplyText("");
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load details",
      });
    }
  }

  async function handleSyncReplies() {
    setSyncing(true);
    setBanner(null);
    try {
      const res = await fetch("/api/sync-replies", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sync failed");
      setBanner({
        type: "success",
        text: `Synced ${data.syncedApplications} active threads (${data.newRepliesCount} new recruiter replies).`,
      });
      await loadAll();
      if (selectedApp) await openApplicationDetail(selectedApp.id);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Sync failed",
      });
    } finally {
      setSyncing(false);
    }
  }

  async function handleSendFollowUpReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedApp || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch(`/api/applications/${selectedApp.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bodyText: replyText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send reply");
      setReplyText("");
      setBanner({ type: "success", text: "Follow-up reply sent!" });
      await openApplicationDetail(selectedApp.id);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to send reply",
      });
    } finally {
      setSendingReply(false);
    }
  }

  async function handleUploadResume(e: React.FormEvent) {
    e.preventDefault();
    if (!resumeFile) return;
    setUploadingResume(true);
    setBanner(null);
    try {
      const fd = new FormData();
      fd.append("file", resumeFile);
      fd.append("label", resumeLabel);
      const res = await fetch("/api/resumes", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setResumeLabel("");
      setResumeFile(null);
      setBanner({ type: "success", text: "Resume uploaded and parsed!" });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Upload failed",
      });
    } finally {
      setUploadingResume(false);
    }
  }

  async function handleDeleteResume(id: number) {
    await fetch(`/api/resumes/${id}`, { method: "DELETE" });
    await loadAll();
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setBanner(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aiProvider,
          aiModel,
          aiBaseUrl,
          aiApiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      setAiApiKey("");
      setBanner({ type: "success", text: "AI provider settings saved!" });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save settings",
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setBanner(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "profile",
          senderName,
          senderPhone,
          senderLinkedin,
          senderPortfolio,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save signature");
      setBanner({
        type: "success",
        text: "Signature details saved! Future AI drafts will use them.",
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save signature",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      draft: "bg-slate-100 text-slate-700",
      sent: "bg-blue-100 text-blue-700",
      opened: "bg-amber-100 text-amber-800",
      replied: "bg-emerald-100 text-emerald-800",
      bounced: "bg-rose-100 text-rose-800",
    };
    return map[status] || "bg-slate-100 text-slate-700";
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Sparkles className="h-6 w-6 text-indigo-600" />
            JobMailer AI
          </h1>
          <p className="text-sm text-slate-500">
            Active AI:{" "}
            <span className="font-medium text-slate-700">
              {settings.aiProvider} / {settings.aiModel}
            </span>{" "}
            • Gmail:{" "}
            <span className="font-medium text-slate-700">
              {settings.gmailConnected
                ? settings.gmailEmail || "Connected"
                : "Not Connected"}
            </span>
          </p>
        </div>

        <nav className="flex flex-wrap gap-2">
          {(
            [
              ["apply", "New Application", Briefcase],
              ["tracker", "Tracker", Mail],
              ["resumes", `Resumes (${resumes.length})`, FileText],
              ["settings", "Settings", Settings],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                tab === id
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      {banner && (
        <div
          className={`mb-6 rounded-lg border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {banner.text}
        </div>
      )}

      {tab === "apply" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleParseAndDraft}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="mb-4 text-lg font-semibold">
              1. Paste JD or Upload Screenshot
            </h2>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Job Description Text
            </label>
            <textarea
              rows={8}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste the job description and recruiter email here..."
              className="mb-4 w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-indigo-500 focus:outline-none"
            />

            <label className="mb-2 block text-sm font-medium text-slate-700">
              Or Upload JD Image / Screenshot
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setJdImage(e.target.files?.[0] || null)}
              className="mb-5 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
            />

            <button
              type="submit"
              disabled={parsing || (!jdText.trim() && !jdImage)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {parsing ? "Analyzing JD & Drafting..." : "Parse JD & Draft Email"}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">2. Preview, Edit & Send</h2>
              <button
                type="button"
                onClick={() => setDraft(createEmptyDraft(resumes[0]?.id ?? null))}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Clear / New Blank
              </button>
            </div>
            <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Company
                    </label>
                    <input
                      value={draft.company}
                      onChange={(e) =>
                        setDraft({ ...draft, company: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Role
                    </label>
                    <input
                      value={draft.role}
                      onChange={(e) =>
                        setDraft({ ...draft, role: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Recruiter Email
                  </label>
                  <input
                    type="email"
                    value={draft.recruiterEmail}
                    onChange={(e) =>
                      setDraft({ ...draft, recruiterEmail: e.target.value })
                    }
                    placeholder="recruiter@company.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Selected Resume (You can override)
                  </label>
                  <select
                    value={draft.selectedResumeId || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        selectedResumeId: e.target.value
                          ? Number(e.target.value)
                          : null,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  >
                    <option value="">No resume attached</option>
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label} ({r.filename})
                      </option>
                    ))}
                  </select>
                  {draft.matchReason && (
                    <p className="mt-1 text-xs text-indigo-700">
                      AI Reason: {draft.matchReason}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Subject
                  </label>
                  <input
                    value={draft.subject}
                    onChange={(e) =>
                      setDraft({ ...draft, subject: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Email Body
                  </label>
                  <textarea
                    rows={8}
                    value={draft.body}
                    onChange={(e) =>
                      setDraft({ ...draft, body: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 p-3 text-sm"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    disabled={savingDraft}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {savingDraft ? "Saving..." : "Save Draft"}
                  </button>
                  <button
                    type="button"
                    onClick={handleSendDraft}
                    disabled={sendingEmail || !settings.gmailConnected}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {sendingEmail
                      ? "Sending..."
                      : settings.gmailConnected
                      ? "Send via Gmail"
                      : "Connect Gmail in Settings First"}
                  </button>
                </div>
              </div>
          </div>
        </div>
      )}

      {tab === "tracker" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Sent & Tracked Applications</h2>
              <button
                onClick={handleSyncReplies}
                disabled={syncing}
                className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
                />
                {syncing ? "Syncing..." : "Sync Replies"}
              </button>
            </div>

            {applications.length === 0 ? (
              <p className="text-sm text-slate-500">
                No applications yet. Create one in the New Application tab.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {applications.map((app) => (
                  <div
                    key={app.id}
                    onClick={() => openApplicationDetail(app.id)}
                    className={`cursor-pointer rounded-lg p-3 transition hover:bg-slate-50 ${
                      selectedApp?.id === app.id ? "bg-indigo-50/60" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {app.role} — {app.company}
                        </p>
                        <p className="text-xs text-slate-500">
                          To: {app.recruiterEmail || "(missing)"} • Resume:{" "}
                          {app.resumeLabel || "None"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${statusBadge(
                            app.status
                          )}`}
                        >
                          {app.status}
                        </span>
                        {app.openCount > 0 && (
                          <span className="flex items-center gap-1 text-xs text-amber-700">
                            <Eye className="h-3.5 w-3.5" /> {app.openCount}
                          </span>
                        )}
                        {app.replyCount > 0 && (
                          <span className="flex items-center gap-1 text-xs text-emerald-700">
                            <MessageSquare className="h-3.5 w-3.5" />{" "}
                            {app.replyCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-lg font-semibold">Thread & Insights</h2>
            {!selectedApp ? (
              <p className="text-sm text-slate-500">
                Select an application to view open timestamps, recruiter replies,
                and AI-suggested next replies.
              </p>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="font-semibold text-slate-900">
                    {selectedApp.role}
                  </p>
                  <p className="text-xs text-slate-500">
                    {selectedApp.company} • {selectedApp.recruiterEmail}
                  </p>
                </div>

                <div>
                  <p className="mb-1 text-xs font-semibold uppercase text-slate-500">
                    Open Events ({openEvents.length})
                  </p>
                  {openEvents.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Not opened yet (or images blocked).
                    </p>
                  ) : (
                    <ul className="space-y-1 text-xs text-slate-600">
                      {openEvents.slice(0, 5).map((ev) => (
                        <li key={ev.id}>
                          • {new Date(ev.openedAt).toLocaleString()}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
                    Conversation
                  </p>
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-lg p-2.5 text-xs ${
                          m.sender === "me"
                            ? "bg-indigo-50 text-slate-800"
                            : m.sender === "system_bounce"
                            ? "border border-rose-200 bg-rose-50 text-rose-900"
                            : "border border-emerald-200 bg-emerald-50 text-slate-900"
                        }`}
                      >
                        <div className="mb-1 flex justify-between font-semibold">
                          <span>
                            {m.sender === "me"
                              ? "You"
                              : m.sender === "system_bounce"
                              ? "Delivery Failed (Bounce)"
                              : "Recruiter"}
                            {m.replyCategory ? ` (${m.replyCategory})` : ""}
                          </span>
                          <span className="font-normal text-slate-500">
                            {new Date(m.receivedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap">{m.bodyText}</p>

                        {m.aiSuggestedReplies &&
                          m.aiSuggestedReplies.length > 0 && (
                            <div className="mt-2 space-y-1.5 border-t border-emerald-200 pt-2">
                              <p className="font-semibold text-emerald-800">
                                AI Suggested Next Replies:
                              </p>
                              {m.aiSuggestedReplies.map((sug, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setReplyText(sug)}
                                  className="block w-full rounded border border-emerald-300 bg-white p-2 text-left text-xs hover:bg-emerald-100"
                                >
                                  {sug}
                                </button>
                              ))}
                            </div>
                          )}
                      </div>
                    ))}
                  </div>
                </div>

                {selectedApp.status !== "draft" && (
                  <form onSubmit={handleSendFollowUpReply} className="space-y-2">
                    <textarea
                      rows={4}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write or click an AI-suggested reply above..."
                      className="w-full rounded-lg border border-slate-300 p-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={sendingReply || !replyText.trim()}
                      className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {sendingReply ? "Sending..." : "Send Reply on Thread"}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "resumes" && (
        <div className="grid gap-6 md:grid-cols-2">
          <form
            onSubmit={handleUploadResume}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="mb-4 text-lg font-semibold">Upload Resume (PDF)</h2>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Label (e.g. Full-Stack, Backend, AI Engineer)
            </label>
            <input
              value={resumeLabel}
              onChange={(e) => setResumeLabel(e.target.value)}
              placeholder="Full-Stack Developer"
              className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <label className="mb-1 block text-sm font-medium text-slate-700">
              PDF File
            </label>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
              className="mb-5 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-indigo-700"
            />
            <button
              type="submit"
              disabled={uploadingResume || !resumeFile}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {uploadingResume ? "Uploading & Parsing..." : "Upload Resume"}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold">
              Saved Resumes ({resumes.length})
            </h2>
            {resumes.length === 0 ? (
              <p className="text-sm text-slate-500">
                Upload 2–3 tailored resumes so the AI can pick the best one per
                JD.
              </p>
            ) : (
              <div className="space-y-3">
                {resumes.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{r.label}</p>
                      <p className="text-xs text-slate-500">
                        {r.filename} • {r.extractedText.length} chars extracted
                      </p>
                    </div>
                    <button
                      onClick={() => handleDeleteResume(r.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete resume"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-2 text-lg font-semibold">Personal Gmail OAuth</h2>
            <p className="mb-4 text-sm text-slate-500">
              Connect your personal Gmail to send applications directly and
              detect recruiter replies.
            </p>
            {settings.gmailConnected ? (
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <CheckCircle2 className="h-5 w-5" />
                Connected as <strong>{settings.gmailEmail}</strong>
              </div>
            ) : null}
            <a
              href="/api/auth/google"
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Mail className="h-4 w-4" />
              {settings.gmailConnected ? "Reconnect Gmail" : "Connect Gmail"}
            </a>
          </div>

          <form
            onSubmit={handleSaveSettings}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="mb-2 text-lg font-semibold">
              Switch AI Provider Anytime
            </h2>
            <p className="mb-4 text-sm text-slate-500">
              Switch between Gemini, ChatGPT, Groq, OpenRouter, or Ollama
              without changing any code.
            </p>

            <label className="mb-1 block text-xs font-medium text-slate-600">
              Provider
            </label>
            <select
              value={aiProvider}
              onChange={(e) => {
                const p = e.target.value;
                setAiProvider(p);
                if (PROVIDER_DEFAULTS[p]) setAiModel(PROVIDER_DEFAULTS[p]);
              }}
              className="mb-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI (ChatGPT)</option>
              <option value="groq">Groq (Free Tier Available)</option>
              <option value="openrouter">OpenRouter (Free Models)</option>
              <option value="ollama">Ollama (Local Free)</option>
              <option value="custom">Custom OpenAI-Compatible</option>
            </select>

            <label className="mb-1 block text-xs font-medium text-slate-600">
              Model Name
            </label>
            <input
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              placeholder="gemini-3.5-flash-lite"
              className="mb-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />

            {(aiProvider === "custom" || aiProvider === "ollama") && (
              <>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Base URL
                </label>
                <input
                  value={aiBaseUrl}
                  onChange={(e) => setAiBaseUrl(e.target.value)}
                  placeholder="http://localhost:11434/v1"
                  className="mb-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </>
            )}

            <label className="mb-1 block text-xs font-medium text-slate-600">
              API Key{" "}
              {settings.hasApiKey ? "(already saved — leave blank to keep)" : ""}
            </label>
            <input
              type="password"
              value={aiApiKey}
              onChange={(e) => setAiApiKey(e.target.value)}
              placeholder="Paste new API key..."
              className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />

            <button
              type="submit"
              disabled={savingSettings}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingSettings ? "Saving..." : "Save AI Provider"}
            </button>
          </form>

          <form
            onSubmit={handleSaveProfile}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:col-span-2"
          >
            <h2 className="mb-2 text-lg font-semibold">
              My Signature / Sign-Off Details
            </h2>
            <p className="mb-4 text-sm text-slate-500">
              Stored once and automatically included under &ldquo;Best regards,&rdquo; in
              AI-generated emails and follow-up replies.
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Full Name
                </label>
                <input
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Prabhat Kumar"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Phone Number
                </label>
                <input
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  LinkedIn URL
                </label>
                <input
                  value={senderLinkedin}
                  onChange={(e) => setSenderLinkedin(e.target.value)}
                  placeholder="https://linkedin.com/in/yourprofile"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Portfolio / GitHub URL
                </label>
                <input
                  value={senderPortfolio}
                  onChange={(e) => setSenderPortfolio(e.target.value)}
                  placeholder="https://github.com/yourhandle"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="mt-4 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {savingProfile ? "Saving..." : "Save Signature Details"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
