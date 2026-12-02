# JobMailer AI

Personal AI job application assistant & recruiter tracker built with **Next.js**, **PostgreSQL (Drizzle ORM)**, **Gmail API**, and a **pluggable AI provider layer** (Gemini, OpenAI/ChatGPT, Groq, OpenRouter, Ollama).

## Local Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Fill in `DATABASE_URL` (from Neon or Supabase free PostgreSQL), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY`, `CRON_SECRET`, and your initial `AI_API_KEY`.
3. Push the database schema:
   ```bash
   npm run db:push
   ```
4. Start the dev server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000`, go to **Settings**, connect your **Personal Gmail**, and upload 2–3 PDFs in **Resumes**.

## Free Hosting (Vercel + Neon/Supabase + cron-job.org)

1. Push this repo to GitHub and import it into **Vercel** (Hobby Plan, \$0/mo).
2. Add all environment variables from `.env.example` in Vercel Project Settings, setting `APP_BASE_URL` to your `https://<app>.vercel.app` URL.
3. Add `https://<app>.vercel.app/api/auth/google/callback` to your Google Cloud Console OAuth Redirect URIs.
4. On **cron-job.org** (free), create a job every 10–15 minutes targeting:
   `https://<app>.vercel.app/api/sync-replies?secret=<YOUR_CRON_SECRET>`
