import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Privacy Policy",
  description:
    "Privacy Policy for JobMailer AI — data collection, Gmail API usage, storage, and user rights.",
};

export default function PrivacyPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft size={15} />
          Back
        </Link>
        <Link
          href="/terms"
          className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Terms of Service →
        </Link>
      </div>

      <header className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          Privacy Policy
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Effective Date: December 26, 2026 · JobMailer AI (
          https://jobmailer.erprabhat.in)
        </p>
      </header>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5 text-sm text-[var(--text-secondary)] leading-relaxed">
        <p>
          This Privacy Policy explains how{" "}
          <strong className="text-[var(--text-primary)]">JobMailer AI</strong>{" "}
          (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;), operated
          at{" "}
          <span className="text-[var(--text-primary)]">
            https://jobmailer.erprabhat.in
          </span>
          , collects, uses, stores, and protects your information when you use
          our web application and optional Model Context Protocol (MCP)
          integration.
        </p>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            1. Information We Collect
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong className="text-[var(--text-primary)]">
                Google Account Information:
              </strong>{" "}
              When you sign in with Google OAuth, we collect your Google user
              ID, name, email address, and profile picture URL to create and
              authenticate your account.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Gmail OAuth Tokens &amp; Scopes:
              </strong>{" "}
              With your explicit consent, we request{" "}
              <code>gmail.send</code> (to send job application emails and
              replies on your behalf) and optionally{" "}
              <code>gmail.readonly</code> (to check for replies on threads you
              sent through JobMailer AI).
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Application &amp; Outreach Data:
              </strong>{" "}
              Job descriptions, recruiter email addresses, email subjects and
              bodies, uploaded PDF resumes, saved portfolio/resume links, and
              tracking events (pixel opens, link clicks, and synced thread
              replies) that you create or trigger.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Optional User Configuration:
              </strong>{" "}
              Sender display name, AI provider selection, and encrypted API keys
              if you choose to supply your own AI provider key.
            </li>
          </ul>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            2. How We Use Your Information
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Authenticate your session and connect your Gmail account to send
              only the job application emails and follow-ups you explicitly
              initiate or schedule.
            </li>
            <li>
              Sync incoming replies for email threads sent via JobMailer AI so
              you can view application status (Hot, Warm, Cold) in your tracker.
            </li>
            <li>
              Match your uploaded resumes or saved links to job descriptions and
              draft application emails using the configured AI provider.
            </li>
            <li>
              Provide authenticated access to your own outreach data through
              your connected MCP client when you authorize one.
            </li>
          </ul>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            3. Google API Services User Data Policy (Limited Use)
          </h2>
          <p>
            JobMailer AI&apos;s use and transfer to any other app of information
            received from Google APIs will adhere to the{" "}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noreferrer"
              className="text-[var(--accent)] hover:underline"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              We only use Gmail access to provide user-facing email sending and
              application-thread reply tracking features.
            </li>
            <li>
              We never sell Google user data, use Gmail data for serving
              advertisements, or transfer Gmail data to third parties except as
              necessary to provide the user-requested feature (such as sending
              your email via Gmail) or comply with applicable law.
            </li>
            <li>
              We do not use Google Workspace / Gmail data to train generalized
              AI or machine-learning models.
            </li>
          </ul>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            4. Data Storage, Security &amp; Retention
          </h2>
          <p>
            OAuth refresh tokens and optional user-supplied API keys are
            encrypted at rest before storage. All traffic between your browser
            and JobMailer AI is transmitted over HTTPS. We retain your data only
            as long as your account is active or as needed to provide the
            service.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            5. Your Rights, Revocation &amp; Data Deletion
          </h2>
          <p>
            You may revoke JobMailer AI&apos;s access to your Google account at
            any time via{" "}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noreferrer"
              className="text-[var(--accent)] hover:underline"
            >
              Google Account Permissions
            </a>
            . You may also delete individual applications, resumes, and links
            directly inside your dashboard, or request full deletion of your
            account and stored data by contacting us.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            6. Contact Information
          </h2>
          <p>
            For privacy questions or data deletion requests regarding JobMailer
            AI (
            <span className="text-[var(--text-primary)]">
              https://jobmailer.erprabhat.in
            </span>
            ), please contact the developer via the support email listed on the
            Google OAuth consent screen.
          </p>
        </div>
      </section>
    </main>
  );
}
