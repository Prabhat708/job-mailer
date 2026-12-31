import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Terms of Service",
  description: "Terms of Service for using JobMailer AI.",
};

export default function TermsPage() {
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
          href="/privacy"
          className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Privacy Policy →
        </Link>
      </div>

      <header className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          Terms of Service
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Last updated: December 26, 2026
        </p>
      </header>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          1. Acceptance of Terms
        </h2>
        <p>
          By accessing or using JobMailer AI at{" "}
          <span className="text-[var(--text-primary)]">
            jobmailer.erprabhat.in
          </span>
          , you agree to these Terms of Service and to comply with Google&apos;s
          Gmail policies and applicable anti-spam laws.
        </p>

        <h2 className="text-base font-semibold text-[var(--text-primary)] pt-2">
          2. Acceptable Use
        </h2>
        <p>
          JobMailer AI is intended for legitimate job applications and direct
          recruiter outreach. You are responsible for all emails sent from your
          connected Gmail account and must not use the service for unsolicited
          bulk spam, phishing, or unlawful activity.
        </p>

        <h2 className="text-base font-semibold text-[var(--text-primary)] pt-2">
          3. Third-Party Services
        </h2>
        <p>
          Sending and reply tracking rely on your Google Gmail account and
          configured AI providers. Availability and daily sending limits are
          subject to Google&apos;s API quotas and policies.
        </p>

        <h2 className="text-base font-semibold text-[var(--text-primary)] pt-2">
          4. Disclaimer &amp; Termination
        </h2>
        <p>
          The service is provided &ldquo;as is&rdquo; without warranties of any
          kind. You may stop using the service and revoke Gmail access at any
          time.
        </p>
      </section>
    </main>
  );
}
