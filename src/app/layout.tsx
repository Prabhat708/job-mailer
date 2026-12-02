import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JobMailer AI — Smart Application & Recruiter Tracker",
  description:
    "Parse JDs, pick your best resume, send via personal Gmail, track opens & replies, and switch AI providers anytime.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
