"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Flame,
  Link2,
  LogOut,
  Mail,
  MailCheck,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import McpConnectTab from "./McpConnectTab";
import {
  ApplicationStatusPill,
  CopyButton,
  HeroFigure,
  Meter,
  SignalBadge,
  StatTile,
} from "./StatusBadges";

type Tab = "apply" | "tracker" | "resumes" | "mcp" | "settings";

interface ResumeItem {
  id: number;
  label: string;
  filename: string;
  extractedText: string;
  createdAt: string;
}

interface SavedLinkItem {
  id: number;
  name: string;
  url: string;
  description: string | null;
  isDefault: boolean;
  updatedAt: string;
}

interface ApplicationSummary {
  id: number;
  company: string;
  role: string;
  recruiterName: string | null;
  recruiterEmail: string;
  selectedResumeId: number | null;
  resumeLabel: string | null;
  linkId: number | null;
  linkName: string | null;
  attachmentMode: string;
  subject: string;
  status: string;
  sendError: string | null;
  aiProviderUsed: string | null;
  sentAt: string | null;
  createdAt: string;
  openCount: number;
  pixelOpenCount: number;
  linkClickCount: number;
  replyCount: number;
  signal: "hot" | "warm" | "cold" | null;
  signalHeadline: string | null;
  signalAction: string | null;
}

interface ApplicationDetail {
  id: number;
  company: string;
  role: string;
  recruiterName: string | null;
  recruiterEmail: string;
  jdText: string;
  selectedResumeId: number | null;
  linkId: number | null;
  attachmentMode: string;
  sourceUrl: string | null;
  matchReason: string | null;
  subject: string;
  body: string;
  status: string;
  sendError?: string | null;
  aiProviderUsed: string | null;
}

interface OpenEventItem {
  id: number;
  eventType: string;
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
  gmailScopeMode: "full" | "send_only";
  aiProvider: string;
  aiModel: string;
  aiBaseUrl: string;
  hasApiKey: boolean;
  senderName: string;
  senderPhone: string;
  senderLinkedin: string;
  senderGithub: string;
  senderPortfolio: string;
  reasonForJobChange: string;
  extraData: Record<string, unknown>;
}

interface StatsState {
  email: string;
  name: string | null;
  plan: string;
  total_sent: number;
  total_failed: number;
  total_opens: number;
  opened_sends: number;
  sent_last_24h: number;
  daily_limit: number | null;
  remaining_today: number | null;
  free_email_limit: number;
  free_remaining: number | null;
  queued_jobs: number;
  companies: number;
}

const PROVIDER_DEFAULTS: Record<string, string> = {
  gemini: "gemini-3.5-flash-lite",
  openai: "gpt-4o-mini",
  groq: "llama-3.2-90b-vision-preview",
  openrouter: "google/gemini-2.0-flash-exp:free",
  ollama: "llama3.2-vision",
  custom: "",
};

const STANDARD_EXTRA_KEYS = new Set([
  "city",
  "expected_ctc",
  "current_ctc",
  "notice_period",
  "experience",
]);

const createEmptyDraft = (
  defaultResumeId: number | null = null,
  defaultLinkId: number | null = null
): ApplicationDetail => ({
  id: 0,
  company: "",
  role: "",
  recruiterName: null,
  recruiterEmail: "",
  jdText: "",
  selectedResumeId: defaultResumeId,
  linkId: defaultLinkId,
  attachmentMode: defaultResumeId ? "pdf" : defaultLinkId ? "link" : "none",
  sourceUrl: "",
  matchReason: null,
  subject: "",
  body: "",
  status: "draft",
  aiProviderUsed: "manual",
});

export default function Dashboard() {
  const [tab, setTab] = useState<Tab>("apply");
  const [resumes, setResumes] = useState<ResumeItem[]>([]);
  const [links, setLinks] = useState<SavedLinkItem[]>([]);
  const [applications, setApplications] = useState<ApplicationSummary[]>([]);
  const [stats, setStats] = useState<StatsState | null>(null);
  const [settings, setSettings] = useState<SettingsState>({
    gmailConnected: false,
    gmailEmail: null,
    gmailScopeMode: "full",
    aiProvider: "gemini",
    aiModel: "gemini-3.5-flash-lite",
    aiBaseUrl: "",
    hasApiKey: false,
    senderName: "",
    senderPhone: "",
    senderLinkedin: "",
    senderGithub: "",
    senderPortfolio: "",
    reasonForJobChange: "",
    extraData: {},
  });

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Apply & Draft
  const [jdText, setJdText] = useState("");
  const [jdImage, setJdImage] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [parsing, setParsing] = useState(false);
  const [draft, setDraft] = useState<ApplicationDetail>(() =>
    createEmptyDraft(null, null)
  );
  const [savingDraft, setSavingDraft] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [verifyNote, setVerifyNote] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Tracker & Batch
  const [signalFilter, setSignalFilter] = useState<
    "all" | "hot" | "warm" | "cold"
  >("all");
  const [selectedBatchIds, setSelectedBatchIds] = useState<number[]>([]);
  const [batching, setBatching] = useState(false);
  const [processingQueue, setProcessingQueue] = useState(false);
  const [retryingId, setRetryingId] = useState<number | null>(null);
  const [selectedApp, setSelectedApp] = useState<ApplicationDetail | null>(null);
  const [openEvents, setOpenEvents] = useState<OpenEventItem[]>([]);
  const [messages, setMessages] = useState<ThreadMessageItem[]>([]);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Resumes & Links
  const [resumeLabel, setResumeLabel] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [uploadingResume, setUploadingResume] = useState(false);

  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkDesc, setLinkDesc] = useState("");
  const [linkDefault, setLinkDefault] = useState(true);
  const [savingLink, setSavingLink] = useState(false);

  // Settings & Extended Profile
  const [aiProvider, setAiProvider] = useState("gemini");
  const [aiModel, setAiModel] = useState("gemini-3.5-flash-lite");
  const [aiBaseUrl, setAiBaseUrl] = useState("");
  const [aiApiKey, setAiApiKey] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const [senderName, setSenderName] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [senderLinkedin, setSenderLinkedin] = useState("");
  const [senderGithub, setSenderGithub] = useState("");
  const [senderPortfolio, setSenderPortfolio] = useState("");
  const [reasonForJobChange, setReasonForJobChange] = useState("");
  const [city, setCity] = useState("");
  const [expectedCtc, setExpectedCtc] = useState("");
  const [currentCtc, setCurrentCtc] = useState("");
  const [noticePeriod, setNoticePeriod] = useState("");
  const [experience, setExperience] = useState("");
  const [customFields, setCustomFields] = useState<
    Array<{ key: string; value: string }>
  >([]);
  const [savingProfile, setSavingProfile] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [resRes, linkRes, appRes, setRes, statsRes] = await Promise.all([
        fetch("/api/resumes"),
        fetch("/api/links"),
        fetch("/api/applications"),
        fetch("/api/settings"),
        fetch("/api/stats"),
      ]);

      let defaultResId: number | null = null;
      let defaultLinkId: number | null = null;

      if (resRes.ok) {
        const data = await resRes.json();
        const loaded: ResumeItem[] = data.resumes || [];
        setResumes(loaded);
        if (loaded.length > 0) defaultResId = loaded[0].id;
      }

      if (linkRes.ok) {
        const data = await linkRes.json();
        const loadedLinks: SavedLinkItem[] = data.links || [];
        setLinks(loadedLinks);
        const def = loadedLinks.find((l) => l.isDefault) || loadedLinks[0];
        if (def) defaultLinkId = def.id;
      }

      if (defaultResId || defaultLinkId) {
        setDraft((prev) =>
          prev.id === 0 && !prev.selectedResumeId && !prev.linkId
            ? {
                ...prev,
                selectedResumeId: defaultResId,
                linkId: defaultLinkId,
                attachmentMode: defaultResId ? "pdf" : "link",
              }
            : prev
        );
      }

      if (appRes.ok) {
        const data = await appRes.json();
        setApplications(data.applications || []);
      }

      if (statsRes.ok) {
        setStats(await statsRes.json());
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
        setSenderGithub(data.senderGithub || "");
        setSenderPortfolio(data.senderPortfolio || "");
        setReasonForJobChange(data.reasonForJobChange || "");

        const ed = data.extraData || {};
        setCity(String(ed.city ?? ""));
        setExpectedCtc(String(ed.expected_ctc ?? ""));
        setCurrentCtc(String(ed.current_ctc ?? ""));
        setNoticePeriod(String(ed.notice_period ?? ""));
        setExperience(String(ed.experience ?? ""));
        setCustomFields(
          Object.entries(ed)
            .filter(([k]) => !STANDARD_EXTRA_KEYS.has(k))
            .map(([key, value]) => ({ key, value: String(value ?? "") }))
        );
      }
    } catch {
      // ignore initial error
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const gmailErr = params.get("gmail_error");
    const gmailOk = params.get("gmail_connected");
    if (gmailErr) {
      setBanner({ type: "error", text: `Gmail connection failed: ${gmailErr}` });
    } else if (gmailOk === "1") {
      setBanner({ type: "success", text: "Google account & Gmail connected!" });
    }
    loadAll();
  }, [loadAll]);

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  async function handleParseAndDraft(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setVerifyNote(null);
    setParsing(true);
    try {
      const fd = new FormData();
      if (jdText.trim()) fd.append("jdText", jdText);
      if (jdImage) fd.append("image", jdImage);
      if (sourceUrl.trim()) fd.append("sourceUrl", sourceUrl.trim());
      fd.append("attachmentMode", draft.attachmentMode || "pdf");

      const res = await fetch("/api/applications/parse-and-draft", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to parse JD");

      setDraft(data.application);
      if (data.duplicateWarning) {
        setBanner({
          type: "error",
          text: `Draft created, but note: you already emailed ${data.application.recruiterEmail} (${data.duplicateWarning.status}).`,
        });
      } else {
        setBanner({
          type: "success",
          text: "Draft generated! Verify the email, review, and click Send.",
        });
      }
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

  async function handleVerifyEmail() {
    if (!draft.recruiterEmail.trim()) return;
    setVerifyingEmail(true);
    setVerifyNote(null);
    try {
      const res = await fetch("/api/verify-emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: draft.recruiterEmail.trim(),
          company: draft.company,
          source_url: draft.sourceUrl || sourceUrl,
        }),
      });
      const data = await res.json();
      const first = data.results?.[0];
      if (!first) return;
      if (!first.ok) {
        setVerifyNote({
          ok: false,
          text: first.reasons?.join("; ") || "Domain cannot receive mail",
        });
      } else if (first.duplicate) {
        setVerifyNote({
          ok: false,
          text: `${first.detail} — Warning: already emailed (${first.duplicate.status})`,
        });
      } else {
        setVerifyNote({
          ok: true,
          text: `${first.detail}${first.warnings?.length ? ` · ${first.warnings[0]}` : ""}`,
        });
      }
    } catch {
      setVerifyNote({ ok: false, text: "Could not verify email right now." });
    } finally {
      setVerifyingEmail(false);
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
            linkId: draft.linkId,
            attachmentMode: draft.attachmentMode,
            sourceUrl: draft.sourceUrl || sourceUrl,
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
    const id = await handleSaveDraft();
    if (!id) return;
    setSendingEmail(true);
    try {
      const res = await fetch(`/api/applications/${id}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowDuplicate: false }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Send failed");

      setBanner({
        type: "success",
        text: `Sent to ${data.application.recruiterEmail}!`,
      });
      setJdText("");
      setJdImage(null);
      setSourceUrl("");
      setVerifyNote(null);
      setDraft(createEmptyDraft(resumes[0]?.id ?? null, links[0]?.id ?? null));
      await loadAll();
      setTab("tracker");
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Send failed",
      });
    } finally {
      setSendingEmail(false);
    }
  }

  async function handleDeleteApplication(id: number) {
    const res = await fetch(`/api/applications/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSelectedBatchIds((prev) => prev.filter((x) => x !== id));
      if (selectedApp?.id === id) setSelectedApp(null);
      await loadAll();
    }
  }

  async function handleBulkDeleteDrafts() {
    if (selectedBatchIds.length === 0) return;
    await Promise.all(
      selectedBatchIds.map((id) =>
        fetch(`/api/applications/${id}`, { method: "DELETE" })
      )
    );
    setSelectedBatchIds([]);
    setBanner({
      type: "success",
      text: "Selected item(s) removed.",
    });
    await loadAll();
  }

  async function handleRetryApplication(id: number) {
    setRetryingId(id);
    setBanner(null);
    try {
      const res = await fetch(`/api/applications/${id}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowDuplicate: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Resend failed");
      setBanner({
        type: "success",
        text: `Resent to ${data.application.recruiterEmail}!`,
      });
      if (selectedApp?.id === id) {
        setSelectedApp(data.application);
      }
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Resend failed",
      });
    } finally {
      setRetryingId(null);
    }
  }

  async function handleBatchQueue() {
    if (selectedBatchIds.length === 0) return;
    setBatching(true);
    setBanner(null);
    try {
      const res = await fetch("/api/applications/batch-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationIds: selectedBatchIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Batch enqueue failed");

      setSelectedBatchIds([]);
      setBanner({
        type: "success",
        text: `Queued ${data.queuedCount} applications with ${data.delaySeconds}s paced delay.${
          data.skipped?.length ? ` (${data.skipped.length} skipped)` : ""
        }`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Batch enqueue failed",
      });
    } finally {
      setBatching(false);
    }
  }

  async function handleProcessQueueNow() {
    setProcessingQueue(true);
    setBanner(null);
    try {
      const res = await fetch("/api/queue/process", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Queue run failed");
      setBanner({
        type: "success",
        text: `Processed ${data.processed} queued jobs (${data.sent} sent, ${data.failed} failed).`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Queue run failed",
      });
    } finally {
      setProcessingQueue(false);
    }
  }

  async function openApplicationDetail(id: number) {
    const res = await fetch(`/api/applications/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    setSelectedApp(data.application);
    setOpenEvents(data.openEvents || []);
    setMessages(data.messages || []);
    setReplyText("");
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
        text: `Synced ${data.syncedApplications} threads — ${data.newRepliesCount} new replies.`,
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

  async function handleSendReply(e: React.FormEvent) {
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
      await openApplicationDetail(selectedApp.id);
      setBanner({ type: "success", text: "Reply sent!" });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Reply failed",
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
      fd.append("label", resumeLabel.trim());
      const res = await fetch("/api/resumes", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setResumeLabel("");
      setResumeFile(null);
      setBanner({ type: "success", text: `Uploaded "${data.resume.label}".` });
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

  async function handleSaveLink(e: React.FormEvent) {
    e.preventDefault();
    if (!linkUrl.trim()) return;
    setSavingLink(true);
    setBanner(null);
    try {
      const res = await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: linkName.trim() || "default",
          url: linkUrl.trim(),
          description: linkDesc.trim() || null,
          makeDefault: linkDefault,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save link");
      setLinkName("");
      setLinkUrl("");
      setLinkDesc("");
      setBanner({ type: "success", text: "Public resume link verified & saved." });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save link",
      });
    } finally {
      setSavingLink(false);
    }
  }

  async function handleSetDefaultLink(name: string) {
    await fetch("/api/links/default", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    await loadAll();
  }

  async function handleDeleteLink(name: string) {
    await fetch("/api/links", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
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
          aiApiKey: aiApiKey.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save AI settings");
      setAiApiKey("");
      setBanner({ type: "success", text: "AI provider settings saved!" });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Save failed",
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setBanner(null);
    const extraData: Record<string, string> = {};
    if (city.trim()) extraData.city = city.trim();
    if (expectedCtc.trim()) extraData.expected_ctc = expectedCtc.trim();
    if (currentCtc.trim()) extraData.current_ctc = currentCtc.trim();
    if (noticePeriod.trim()) extraData.notice_period = noticePeriod.trim();
    if (experience.trim()) extraData.experience = experience.trim();
    for (const cf of customFields) {
      const k = cf.key.trim().toLowerCase().replace(/\s+/g, "_");
      if (k && cf.value.trim()) extraData[k] = cf.value.trim();
    }

    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "profile",
          senderName,
          senderPhone,
          senderLinkedin,
          senderGithub,
          senderPortfolio,
          reasonForJobChange,
          extraData,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save profile");
      setBanner({ type: "success", text: "Candidate profile saved!" });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Save failed",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  const filteredApps = applications.filter((a) =>
    signalFilter === "all" ? true : a.signal === signalFilter
  );

  const navTabs: { id: Tab; label: string; icon: typeof Sparkles }[] = [
    { id: "apply", label: "Apply", icon: Sparkles },
    { id: "tracker", label: `Tracker (${applications.length})`, icon: Briefcase },
    {
      id: "resumes",
      label: `Resumes & Links (${resumes.length + links.length})`,
      icon: FileText,
    },
    { id: "mcp", label: "MCP Connect", icon: Bot },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 glass border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="grid place-items-center w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shrink-0 shadow-sm">
              <MailCheck size={16} />
            </span>
            <span className="font-semibold tracking-tight truncate">
              JobMailer AI
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/docs"
              className="hidden md:inline-block text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2.5 py-1.5"
            >
              Docs
            </Link>
            <ThemeToggle />
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium hover:border-[var(--border-strong)] transition-colors"
            >
              <LogOut size={13} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        {/* Top Metrics */}
        {stats && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <HeroFigure
              label="Applications sent"
              value={stats.total_sent.toLocaleString()}
              note={`${stats.companies} ${stats.companies === 1 ? "company" : "companies"} reached`}
            />
            <Meter
              label="Today's Gmail quota"
              used={stats.sent_last_24h}
              total={stats.daily_limit ?? 80}
            />
            <StatTile
              label="Opens & link clicks"
              value={stats.total_opens.toLocaleString()}
              note={`${stats.opened_sends} sends opened`}
            />
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Remaining today
                </p>
                <p className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight">
                  {`${stats.remaining_today ?? stats.daily_limit ?? 80} / ${stats.daily_limit ?? 80}`}
                </p>
              </div>
              {stats.queued_jobs > 0 ? (
                <button
                  onClick={handleProcessQueueNow}
                  disabled={processingQueue}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline disabled:opacity-50"
                >
                  <RefreshCw
                    size={12}
                    className={processingQueue ? "animate-spin" : ""}
                  />
                  {processingQueue
                    ? "Processing..."
                    : `Process ${stats.queued_jobs} queued`}
                </button>
              ) : (
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                  Free up to daily Gmail limit
                </p>
              )}
            </div>
          </section>
        )}

        {/* Banner */}
        {banner && (
          <div
            role="alert"
            className="rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3"
            style={{
              borderColor:
                banner.type === "error"
                  ? "var(--critical)"
                  : "var(--good)",
              background: "var(--surface)",
              color:
                banner.type === "error"
                  ? "var(--critical)"
                  : "var(--good-text)",
            }}
          >
            <span>{banner.text}</span>
            <button
              onClick={() => setBanner(null)}
              className="text-xs underline opacity-80"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Responsive Scrollable Tab Bar */}
        <nav
          aria-label="Dashboard sections"
          className="scroll-x flex items-center gap-1.5 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface)]"
        >
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--text-primary)] text-[var(--plane)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-2)]"
                }`}
              >
                <Icon size={15} />
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* TAB 1: APPLY & DRAFT */}
        {tab === "apply" && (
          <div className="grid lg:grid-cols-2 gap-6 items-start">
            <form
              onSubmit={handleParseAndDraft}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4 shadow-[var(--shadow-sm)]"
            >
              <h2 className="text-base sm:text-lg font-semibold">
                1. Paste Job Description or Screenshot
              </h2>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Job Description / Prompt Instructions
                </label>
                <textarea
                  rows={7}
                  placeholder="Paste JD text here (or include instructions like 'keep under 80 words')..."
                  value={jdText}
                  onChange={(e) => setJdText(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--plane)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    JD Screenshot (Optional)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setJdImage(e.target.files?.[0] || null)}
                    className="w-full text-xs text-[var(--text-secondary)] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[var(--border)] file:bg-[var(--surface-2)] file:text-xs file:font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Job URL (Auto-fetch JD, Optional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://company.com/careers/..."
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={parsing}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-50"
              >
                <Sparkles size={15} />
                {parsing ? "Extracting & Drafting..." : "Parse JD & Match Resume"}
              </button>
            </form>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4 shadow-[var(--shadow-sm)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-semibold">
                  2. Review, Verify &amp; Send
                </h2>
                {draft.matchReason && (
                  <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                    AI Matched
                  </span>
                )}
              </div>

              {draft.matchReason && (
                <p className="text-xs rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-[var(--text-secondary)]">
                  <strong>Why this resume:</strong> {draft.matchReason}
                </p>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Company
                  </span>
                  <input
                    type="text"
                    value={draft.company}
                    onChange={(e) =>
                      setDraft({ ...draft, company: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Role
                  </span>
                  <input
                    type="text"
                    value={draft.role}
                    onChange={(e) =>
                      setDraft({ ...draft, role: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                  />
                </label>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Recruiter Email
                  </span>
                  <button
                    type="button"
                    onClick={handleVerifyEmail}
                    disabled={verifyingEmail || !draft.recruiterEmail.trim()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline disabled:opacity-40"
                  >
                    <ShieldCheck size={12} />
                    {verifyingEmail ? "Checking MX..." : "Verify MX & Duplicate"}
                  </button>
                </div>
                <input
                  type="email"
                  placeholder="hr@company.com"
                  value={draft.recruiterEmail}
                  onChange={(e) => {
                    setVerifyNote(null);
                    setDraft({ ...draft, recruiterEmail: e.target.value });
                  }}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                />
                {verifyNote && (
                  <p
                    className="mt-1.5 text-xs"
                    style={{
                      color: verifyNote.ok
                        ? "var(--good-text)"
                        : "var(--critical)",
                    }}
                  >
                    {verifyNote.ok ? "✓ " : "✕ "}
                    {verifyNote.text}
                  </p>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Attachment Mode
                  </span>
                  <select
                    value={draft.attachmentMode}
                    onChange={(e) =>
                      setDraft({ ...draft, attachmentMode: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  >
                    <option value="pdf">Attach PDF Resume</option>
                    <option value="link">Append Tracked Link</option>
                    <option value="both">Both PDF + Tracked Link</option>
                    <option value="none">No Attachment</option>
                  </select>
                </label>

                {(draft.attachmentMode === "pdf" ||
                  draft.attachmentMode === "both") && (
                  <label className="block">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      PDF Resume
                    </span>
                    <select
                      value={draft.selectedResumeId ?? ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          selectedResumeId: e.target.value
                            ? Number(e.target.value)
                            : null,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                    >
                      <option value="">None</option>
                      {resumes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label} ({r.filename})
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {(draft.attachmentMode === "link" ||
                  draft.attachmentMode === "both") && (
                  <label className="block">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      Tracked Link
                    </span>
                    <select
                      value={draft.linkId ?? ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          linkId: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                    >
                      <option value="">Default saved link</option>
                      {links.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Subject
                </span>
                <input
                  type="text"
                  value={draft.subject}
                  onChange={(e) =>
                    setDraft({ ...draft, subject: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Email Body
                </span>
                <textarea
                  rows={8}
                  value={draft.body}
                  onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--plane)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                />
              </label>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={savingDraft}
                  className="px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-xs sm:text-sm font-medium hover:border-[var(--border-strong)] transition-colors disabled:opacity-50"
                >
                  {savingDraft ? "Saving..." : "Save Draft"}
                </button>
                <button
                  type="button"
                  onClick={handleSendDraft}
                  disabled={sendingEmail}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--text-primary)] text-[var(--plane)] text-xs sm:text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  <Send size={14} />
                  {sendingEmail ? "Sending via Gmail..." : "Send Now"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TRACKER & SIGNALS */}
        {tab === "tracker" && (
          <div className="space-y-6">
            {/* Follow-Up Signals Spotlight Banner */}
            <div className="relative overflow-hidden rounded-2xl border border-[var(--accent)]/20 bg-gradient-to-br from-[var(--accent-glow)] via-[var(--surface)] to-[var(--surface)] p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="grid place-items-center w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
                    <Eye size={19} />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold tracking-tight">
                      Follow-Up Signals &amp; Thread Tracker
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Combines pixel opens, tracked link clicks, bounces, and Gmail replies.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                  <span className="px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] tabular">
                    🔥 {applications.filter((a) => a.signal === "hot").length} Hot
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] tabular">
                    👁 {applications.filter((a) => a.signal === "warm").length} Warm
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] tabular">
                    ❄ {applications.filter((a) => a.signal === "cold").length} Cold
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(["all", "hot", "warm", "cold"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setSignalFilter(f)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      signalFilter === f
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {f === "hot" && <Flame size={12} />}
                    {f === "warm" && <Eye size={12} />}
                    {f === "all" ? "All" : f.charAt(0).toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedBatchIds.length > 0 && (
                  <>
                    <button
                      onClick={handleBatchQueue}
                      disabled={batching}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
                    >
                      <Send size={13} />
                      {batching
                        ? "Queueing..."
                        : `Queue Batch (${selectedBatchIds.length})`}
                    </button>
                    <button
                      onClick={handleBulkDeleteDrafts}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--critical)]/40 bg-[var(--surface)] text-[var(--critical)] text-xs font-medium hover:bg-[var(--surface-2)]"
                    >
                      <Trash2 size={13} />
                      Delete ({selectedBatchIds.length})
                    </button>
                  </>
                )}
                <button
                  onClick={handleSyncReplies}
                  disabled={syncing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-medium hover:border-[var(--border-strong)] disabled:opacity-50"
                >
                  <RefreshCw size={13} className={syncing ? "animate-spin" : ""} />
                  {syncing ? "Syncing..." : "Sync Gmail Replies"}
                </button>
              </div>
            </div>

            {/* Mobile Cards */}
            <ul className="sm:hidden space-y-3">
              {filteredApps.map((app) => (
                <li
                  key={app.id}
                  onClick={() => openApplicationDetail(app.id)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">{app.company}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {app.role}
                      </p>
                    </div>
                    <ApplicationStatusPill status={app.status} />
                  </div>
                  <p className="text-xs text-[var(--text-muted)] break-all">
                    {app.recruiterEmail || "No email"}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                      <SignalBadge signal={app.signal} />
                      <span className="text-xs text-[var(--text-muted)] tabular">
                        {app.openCount} opens · {app.replyCount} replies
                      </span>
                    </div>
                    {(app.status === "draft" ||
                      app.status === "failed" ||
                      app.status === "bounced") && (
                      <div
                        className="flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {(app.status === "failed" ||
                          app.status === "bounced") && (
                          <button
                            type="button"
                            disabled={retryingId === app.id}
                            onClick={() => handleRetryApplication(app.id)}
                            className="p-1 text-[var(--accent)] hover:opacity-80 disabled:opacity-40"
                            title="Resend email"
                            aria-label={`Resend ${app.company}`}
                          >
                            <RefreshCw
                              size={13}
                              className={
                                retryingId === app.id ? "animate-spin" : ""
                              }
                            />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteApplication(app.id)}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--critical)]"
                          title="Delete"
                          aria-label={`Delete ${app.company}`}
                        >
                          <Trash2 size={13} />
                        </button>
                        {(app.status === "draft" ||
                          app.status === "failed") && (
                          <input
                            type="checkbox"
                            checked={selectedBatchIds.includes(app.id)}
                            onChange={(e) => {
                              setSelectedBatchIds((prev) =>
                                e.target.checked
                                  ? [...prev, app.id]
                                  : prev.filter((x) => x !== app.id)
                              );
                            }}
                            aria-label={`Select ${app.company} for batch`}
                          />
                        )}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {/* Desktop Table */}
            <div className="hidden sm:block scroll-x rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)]">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[var(--surface-2)] text-xs text-[var(--text-secondary)]">
                    <th className="px-3 py-3 text-left w-8">Batch</th>
                    <th className="px-4 py-3 text-left font-semibold">Company &amp; Role</th>
                    <th className="px-4 py-3 text-left font-semibold">Recruiter</th>
                    <th className="px-4 py-3 text-left font-semibold">Status</th>
                    <th className="px-4 py-3 text-left font-semibold">Signal</th>
                    <th className="px-4 py-3 text-right font-semibold">Opens</th>
                    <th className="px-4 py-3 text-right font-semibold">Replies</th>
                    <th className="px-3 py-3 text-right font-semibold w-20">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApps.map((app) => (
                    <tr
                      key={app.id}
                      onClick={() => openApplicationDetail(app.id)}
                      className="border-t border-[var(--border)] hover:bg-[var(--surface-2)]/60 cursor-pointer transition-colors"
                    >
                      <td
                        className="px-3 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {(app.status === "draft" ||
                          app.status === "failed") && (
                          <input
                            type="checkbox"
                            checked={selectedBatchIds.includes(app.id)}
                            onChange={(e) => {
                              setSelectedBatchIds((prev) =>
                                e.target.checked
                                  ? [...prev, app.id]
                                  : prev.filter((x) => x !== app.id)
                              );
                            }}
                            aria-label={`Select ${app.company} for batch`}
                          />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{app.company}</p>
                        <p className="text-xs text-[var(--text-muted)]">{app.role}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                        {app.recruiterEmail || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <ApplicationStatusPill status={app.status} />
                      </td>
                      <td className="px-4 py-3">
                        <SignalBadge signal={app.signal} />
                      </td>
                      <td className="px-4 py-3 text-right tabular text-xs">
                        {app.openCount}
                        {app.linkClickCount > 0 && (
                          <span className="text-[var(--text-muted)] ml-1">
                            ({app.linkClickCount} link)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular text-xs">
                        {app.replyCount}
                      </td>
                      <td
                        className="px-3 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          {(app.status === "failed" ||
                            app.status === "bounced") && (
                            <button
                              type="button"
                              disabled={retryingId === app.id}
                              onClick={() => handleRetryApplication(app.id)}
                              className="p-1.5 rounded-lg text-[var(--accent)] hover:bg-[var(--surface-2)] transition-colors disabled:opacity-40"
                              title="Resend email"
                              aria-label={`Resend ${app.company}`}
                            >
                              <RefreshCw
                                size={14}
                                className={
                                  retryingId === app.id ? "animate-spin" : ""
                                }
                              />
                            </button>
                          )}
                          {(app.status === "draft" ||
                            app.status === "failed" ||
                            app.status === "bounced") && (
                            <button
                              type="button"
                              onClick={() => handleDeleteApplication(app.id)}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--critical)] hover:bg-[var(--surface-2)] transition-colors"
                              title="Delete"
                              aria-label={`Delete ${app.company}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredApps.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-10 text-center text-sm text-[var(--text-muted)]"
                      >
                        No applications match this filter yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Thread & Open Detail Panel */}
            {selectedApp && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-5 shadow-[var(--shadow-md)]">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="text-lg font-semibold">
                      {selectedApp.role} at {selectedApp.company}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {selectedApp.recruiterEmail} · Mode:{" "}
                      {selectedApp.attachmentMode}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {(selectedApp.status === "failed" ||
                      selectedApp.status === "bounced" ||
                      selectedApp.status === "draft") && (
                      <>
                        <button
                          type="button"
                          disabled={retryingId === selectedApp.id}
                          onClick={() => handleRetryApplication(selectedApp.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
                        >
                          <RefreshCw
                            size={12}
                            className={
                              retryingId === selectedApp.id
                                ? "animate-spin"
                                : ""
                            }
                          />
                          {retryingId === selectedApp.id
                            ? "Sending..."
                            : "Resend Email"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteApplication(selectedApp.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--critical)]/40 text-[var(--critical)] text-xs font-medium hover:bg-[var(--surface-2)]"
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => setSelectedApp(null)}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] px-2 py-1"
                    >
                      Close
                    </button>
                  </div>
                </div>

                {selectedApp.sendError && (
                  <div className="rounded-xl border border-[var(--critical)]/30 bg-[var(--surface-2)] px-4 py-3 text-xs text-[var(--critical)]">
                    <strong>Send Error:</strong> {selectedApp.sendError}
                  </div>
                )}

                {openEvents.length > 0 && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
                    <p className="text-xs font-semibold mb-2">
                      Open Events ({openEvents.length})
                    </p>
                    <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                      {openEvents.slice(0, 6).map((ev) => (
                        <li key={ev.id}>
                          • <strong>{ev.eventType === "link_click" ? "Link Click" : "Pixel Open"}</strong>{" "}
                          — {new Date(ev.openedAt).toLocaleString()}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-3">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--plane)] p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold uppercase tracking-wide">
                          {m.sender === "me"
                            ? "You"
                            : m.sender === "system_bounce"
                              ? "Bounce Notice"
                              : `Recruiter (${m.fromEmail || ""})`}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          {new Date(m.receivedAt).toLocaleString()}
                        </span>
                      </div>
                      {m.replyCategory && (
                        <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                          Category: {m.replyCategory}
                        </span>
                      )}
                      <p className="text-sm whitespace-pre-wrap text-[var(--text-secondary)]">
                        {m.bodyText}
                      </p>
                      {m.aiSuggestedReplies && m.aiSuggestedReplies.length > 0 && (
                        <div className="pt-2 space-y-2">
                          <p className="text-xs font-semibold text-[var(--accent)]">
                            AI Suggested Replies (click to use):
                          </p>
                          <div className="grid sm:grid-cols-2 gap-2">
                            {m.aiSuggestedReplies.map((sug, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setReplyText(sug)}
                                className="text-left rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] transition-colors"
                              >
                                {sug}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {selectedApp.status !== "draft" && (
                  <form onSubmit={handleSendReply} className="space-y-2.5">
                    <textarea
                      rows={3}
                      placeholder="Write a reply in this Gmail thread..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--plane)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="submit"
                      disabled={sendingReply || !replyText.trim()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
                    >
                      <MessageSquare size={13} />
                      {sendingReply ? "Sending Reply..." : "Send In-Thread Reply"}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: RESUMES & SAVED LINKS */}
        {tab === "resumes" && (
          <div className="grid lg:grid-cols-2 gap-6 items-start">
            {/* PDF Resumes */}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4 shadow-[var(--shadow-sm)]">
              <div className="flex items-center gap-2">
                <FileText size={17} className="text-[var(--accent)]" />
                <h2 className="text-base sm:text-lg font-semibold">
                  Uploaded PDF Resumes
                </h2>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Text is extracted automatically with <code>unpdf</code> for AI matching, and the PDF is attached directly when sending.
              </p>

              <form onSubmit={handleUploadResume} className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--plane)] p-4">
                <input
                  type="text"
                  placeholder="Label (e.g. Backend Engineer)"
                  value={resumeLabel}
                  onChange={(e) => setResumeLabel(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                />
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  required
                  onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-[var(--text-secondary)] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[var(--border)] file:bg-[var(--surface-2)] file:text-xs file:font-medium"
                />
                <button
                  type="submit"
                  disabled={uploadingResume || !resumeFile}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--text-primary)] text-[var(--plane)] text-xs font-medium hover:opacity-90 disabled:opacity-50"
                >
                  <Upload size={13} />
                  {uploadingResume ? "Uploading..." : "Upload PDF"}
                </button>
              </form>

              <ul className="space-y-2.5">
                {resumes.map((r) => (
                  <li
                    key={r.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--plane)] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{r.label}</p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {r.filename}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDeleteResume(r.id)}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--critical)]"
                      aria-label={`Delete ${r.label}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {/* Saved Public Links */}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4 shadow-[var(--shadow-sm)]">
              <div className="flex items-center gap-2">
                <Link2 size={17} className="text-[var(--accent)]" />
                <h2 className="text-base sm:text-lg font-semibold">
                  Tracked Resume &amp; Portfolio Links
                </h2>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Every URL is verified to be publicly accessible before saving, and wrapped with click tracking when emailed.
              </p>

              <form onSubmit={handleSaveLink} className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--plane)] p-4">
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Name (e.g. backend)"
                    value={linkName}
                    onChange={(e) => setLinkName(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  />
                  <input
                    type="url"
                    required
                    placeholder="https://drive.google.com/file/d/..."
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Description (e.g. Backend: Go, Postgres, Kafka)"
                  value={linkDesc}
                  onChange={(e) => setLinkDesc(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                />
                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={linkDefault}
                    onChange={(e) => setLinkDefault(e.target.checked)}
                  />
                  Make default link
                </label>
                <div>
                  <button
                    type="submit"
                    disabled={savingLink}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
                  >
                    <Plus size={13} />
                    {savingLink ? "Verifying URL..." : "Verify & Save Link"}
                  </button>
                </div>
              </form>

              <ul className="space-y-2.5">
                {links.map((l) => (
                  <li
                    key={l.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--plane)] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{l.name}</span>
                        {l.isDefault && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--surface-2)]">
                            <Star size={10} className="text-amber-500 fill-amber-500" />
                            default
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <CopyButton value={l.url} />
                        {!l.isDefault && (
                          <button
                            onClick={() => handleSetDefaultLink(l.name)}
                            className="text-xs text-[var(--accent)] hover:underline"
                          >
                            Set default
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteLink(l.name)}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--critical)]"
                          aria-label={`Delete ${l.name}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-xs text-[var(--accent)] hover:underline inline-flex items-center gap-1 break-all"
                    >
                      {l.url}
                      <ExternalLink size={11} />
                    </a>
                    {l.description && (
                      <p className="text-xs text-[var(--text-muted)]">
                        {l.description}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {/* TAB 4: MCP CONNECT */}
        {tab === "mcp" && <McpConnectTab />}

        {/* TAB 5: SETTINGS & EXTENDED PROFILE */}
        {tab === "settings" && (
          <div className="grid lg:grid-cols-2 gap-6 items-start">
            <div className="space-y-6">
              {/* Gmail Connection */}
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-3 shadow-[var(--shadow-sm)]">
                <h2 className="text-base sm:text-lg font-semibold">
                  Gmail Connection
                </h2>
                <div className="flex items-center gap-2 text-sm">
                  {settings.gmailConnected ? (
                    <span className="inline-flex items-center gap-1.5 text-[var(--good-text)] font-medium">
                      <CheckCircle2 size={15} />
                      Connected ({settings.gmailEmail}) ·{" "}
                      {settings.gmailScopeMode === "send_only"
                        ? "Send-Only"
                        : "Full Sync"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[var(--warning)] font-medium">
                      <AlertTriangle size={15} />
                      Not connected
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href="/api/auth/google?mode=full"
                    className="px-3.5 py-2 rounded-xl bg-[var(--text-primary)] text-[var(--plane)] text-xs font-medium hover:opacity-90"
                  >
                    Connect Full Sync (Send + Replies)
                  </a>
                  <a
                    href="/api/auth/google?mode=send_only"
                    className="px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--plane)] text-xs font-medium hover:border-[var(--border-strong)]"
                  >
                    Connect Send-Only
                  </a>
                </div>
              </section>

              {/* AI Provider */}
              <form
                onSubmit={handleSaveSettings}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-3 shadow-[var(--shadow-sm)]"
              >
                <h2 className="text-base sm:text-lg font-semibold">
                  AI Provider Configuration
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      Provider
                    </span>
                    <select
                      value={aiProvider}
                      onChange={(e) => {
                        const p = e.target.value;
                        setAiProvider(p);
                        if (PROVIDER_DEFAULTS[p]) setAiModel(PROVIDER_DEFAULTS[p]);
                      }}
                      className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                    >
                      <option value="gemini">Gemini</option>
                      <option value="openai">OpenAI</option>
                      <option value="groq">Groq</option>
                      <option value="openrouter">OpenRouter</option>
                      <option value="ollama">Ollama</option>
                      <option value="custom">Custom OpenAI-Compatible</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      Model
                    </span>
                    <input
                      type="text"
                      value={aiModel}
                      onChange={(e) => setAiModel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    API Key {settings.hasApiKey ? "(leave blank to keep existing)" : ""}
                  </span>
                  <input
                    type="password"
                    placeholder="sk-... or AIza..."
                    value={aiApiKey}
                    onChange={(e) => setAiApiKey(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  />
                </label>
                {(aiProvider === "ollama" || aiProvider === "custom") && (
                  <label className="block">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      Base URL
                    </span>
                    <input
                      type="url"
                      placeholder="http://localhost:11434/v1"
                      value={aiBaseUrl}
                      onChange={(e) => setAiBaseUrl(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                    />
                  </label>
                )}
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {savingSettings ? "Saving..." : "Save AI Settings"}
                </button>
              </form>
            </div>

            {/* Extended Job-Seeker Profile */}
            <form
              onSubmit={handleSaveProfile}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-3 shadow-[var(--shadow-sm)]"
            >
              <h2 className="text-base sm:text-lg font-semibold">
                Job-Seeker Profile &amp; AI Context
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Used automatically in email sign-offs, built-in AI drafts, and MCP <code>get_my_profile</code>.
              </p>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Full Name
                  </span>
                  <input
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Phone
                  </span>
                  <input
                    type="text"
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    LinkedIn URL
                  </span>
                  <input
                    type="url"
                    value={senderLinkedin}
                    onChange={(e) => setSenderLinkedin(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    GitHub URL
                  </span>
                  <input
                    type="url"
                    value={senderGithub}
                    onChange={(e) => setSenderGithub(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Portfolio URL
                </span>
                <input
                  type="url"
                  value={senderPortfolio}
                  onChange={(e) => setSenderPortfolio(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Reason for Job Change
                </span>
                <textarea
                  rows={2}
                  value={reasonForJobChange}
                  onChange={(e) => setReasonForJobChange(e.target.value)}
                  placeholder="Looking for high-ownership engineering roles..."
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--plane)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                />
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  placeholder="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--plane)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                />
                <input
                  type="text"
                  placeholder="Experience"
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--plane)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                />
                <input
                  type="text"
                  placeholder="Notice Period"
                  value={noticePeriod}
                  onChange={(e) => setNoticePeriod(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--plane)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                />
                <input
                  type="text"
                  placeholder="Current CTC"
                  value={currentCtc}
                  onChange={(e) => setCurrentCtc(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--plane)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                />
                <input
                  type="text"
                  placeholder="Expected CTC"
                  value={expectedCtc}
                  onChange={(e) => setExpectedCtc(e.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--plane)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                />
              </div>

              {customFields.map((cf, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Field"
                    value={cf.key}
                    onChange={(e) => {
                      const next = [...customFields];
                      next[idx] = { ...next[idx], key: e.target.value };
                      setCustomFields(next);
                    }}
                    className="w-1/2 rounded-lg border border-[var(--border)] bg-[var(--plane)] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Value"
                    value={cf.value}
                    onChange={(e) => {
                      const next = [...customFields];
                      next[idx] = { ...next[idx], value: e.target.value };
                      setCustomFields(next);
                    }}
                    className="w-1/2 rounded-lg border border-[var(--border)] bg-[var(--plane)] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCustomFields((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="p-1 text-[var(--text-muted)] hover:text-[var(--critical)]"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setCustomFields((prev) => [...prev, { key: "", value: "" }])
                  }
                  className="inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline"
                >
                  <Plus size={12} />
                  Add custom field
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-4 py-2 rounded-xl bg-[var(--text-primary)] text-[var(--plane)] text-xs font-medium hover:opacity-90 disabled:opacity-50"
                >
                  {savingProfile ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
