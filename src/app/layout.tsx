import type { Metadata } from "next";
import "./globals.css";
import VisitTracker from "@/components/VisitTracker";

export const metadata: Metadata = {
  title: {
    default: "JobMailer AI — Smart Application, MCP & Recruiter Tracker",
    template: "%s | JobMailer AI",
  },
  description:
    "Parse JDs, match your best resume or tracked link, verify recruiter emails, send paced batches via Gmail or MCP, and track opens & replies with AI.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme');if(t)document.documentElement.setAttribute('data-theme',t)}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen antialiased">
        <VisitTracker />
        {children}
      </body>
    </html>
  );
}
