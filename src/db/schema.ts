import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  googleSub: text("google_sub").notNull().unique(),
  email: text("email").notNull().unique(),
  name: text("name"),
  picture: text("picture"),
  plan: text("plan").notNull().default("free"),
  subscribedAt: timestamp("subscribed_at"),
  subscriptionEndsAt: timestamp("subscription_ends_at"),
  dailyLimit: integer("daily_limit").notNull().default(80),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userSettings = pgTable("user_settings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  gmailEmail: text("gmail_email"),
  gmailRefreshTokenEnc: text("gmail_refresh_token_enc"),
  gmailScopeMode: text("gmail_scope_mode").notNull().default("full"),
  activeAiProvider: text("active_ai_provider"),
  activeAiModel: text("active_ai_model"),
  activeAiBaseUrl: text("active_ai_base_url"),
  activeAiApiKeyEnc: text("active_ai_api_key_enc"),
  senderName: text("sender_name"),
  senderPhone: text("sender_phone"),
  senderLinkedin: text("sender_linkedin"),
  senderGithub: text("sender_github"),
  senderPortfolio: text("sender_portfolio"),
  reasonForJobChange: text("reason_for_job_change"),
  extraData: jsonb("extra_data").$type<Record<string, unknown>>(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const resumes = pgTable("resumes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  label: text("label").notNull(),
  filename: text("filename").notNull(),
  fileData: text("file_data").notNull(),
  extractedText: text("extracted_text").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const savedLinks = pgTable(
  "saved_links",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
    url: text("url").notNull(),
    description: text("description"),
    isDefault: boolean("is_default").notNull().default(false),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("saved_links_user_name_idx").on(table.userId, table.name),
  ]
);

export const applications = pgTable("applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  company: text("company").notNull(),
  role: text("role").notNull(),
  recruiterName: text("recruiter_name"),
  recruiterEmail: text("recruiter_email").notNull(),
  jdText: text("jd_text").notNull(),
  selectedResumeId: integer("selected_resume_id").references(() => resumes.id, {
    onDelete: "set null",
  }),
  linkId: integer("link_id").references(() => savedLinks.id, {
    onDelete: "set null",
  }),
  attachmentMode: text("attachment_mode").notNull().default("pdf"),
  sourceUrl: text("source_url"),
  matchReason: text("match_reason"),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  gmailThreadId: text("gmail_thread_id"),
  gmailMessageId: text("gmail_message_id"),
  trackingToken: text("tracking_token").notNull().unique(),
  linkClickToken: text("link_click_token").unique(),
  status: text("status").notNull().default("draft"),
  sendError: text("send_error"),
  aiProviderUsed: text("ai_provider_used"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const openEvents = pgTable("open_events", {
  id: serial("id").primaryKey(),
  applicationId: integer("application_id")
    .references(() => applications.id, { onDelete: "cascade" })
    .notNull(),
  eventType: text("event_type").notNull().default("pixel"),
  openedAt: timestamp("opened_at").defaultNow().notNull(),
  userAgent: text("user_agent"),
  ipAddress: text("ip_address"),
});

export const threadMessages = pgTable("thread_messages", {
  id: serial("id").primaryKey(),
  applicationId: integer("application_id")
    .references(() => applications.id, { onDelete: "cascade" })
    .notNull(),
  gmailMessageId: text("gmail_message_id").notNull().unique(),
  sender: text("sender").notNull(),
  fromEmail: text("from_email"),
  subject: text("subject"),
  bodyText: text("body_text").notNull(),
  receivedAt: timestamp("received_at").defaultNow().notNull(),
  aiSuggestedReplies: jsonb("ai_suggested_replies").$type<string[]>(),
  replyCategory: text("reply_category"),
});

export const emailJobs = pgTable("email_jobs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  applicationId: integer("application_id")
    .references(() => applications.id, { onDelete: "cascade" })
    .notNull(),
  batchId: text("batch_id").notNull(),
  status: text("status").notNull().default("pending"),
  scheduledAt: timestamp("scheduled_at").defaultNow().notNull(),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  processedAt: timestamp("processed_at"),
});

export const visitors = pgTable("visitors", {
  id: serial("id").primaryKey(),
  ip: text("ip").notNull().unique(),
  country: text("country"),
  region: text("region"),
  city: text("city"),
  org: text("org"),
  path: text("path"),
  userAgent: text("user_agent"),
  visitCount: integer("visit_count").notNull().default(1),
  playedVideo: boolean("played_video").notNull().default(false),
  firstSeen: timestamp("first_seen").defaultNow().notNull(),
  lastSeen: timestamp("last_seen").defaultNow().notNull(),
});

export const oauthClients = pgTable("oauth_clients", {
  clientId: text("client_id").primaryKey(),
  clientSecret: text("client_secret"),
  clientName: text("client_name"),
  redirectUris: jsonb("redirect_uris").$type<string[]>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const oauthCodes = pgTable("oauth_codes", {
  code: text("code").primaryKey(),
  clientId: text("client_id").notNull(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  redirectUri: text("redirect_uri").notNull(),
  codeChallenge: text("code_challenge").notNull(),
  codeChallengeMethod: text("code_challenge_method").notNull().default("S256"),
  scope: text("scope"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const oauthTokens = pgTable("oauth_tokens", {
  token: text("token").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  clientId: text("client_id").notNull(),
  scope: text("scope"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type UserRow = typeof users.$inferSelect;
export type UserSettingsRow = typeof userSettings.$inferSelect;
export type ResumeRow = typeof resumes.$inferSelect;
export type SavedLinkRow = typeof savedLinks.$inferSelect;
export type ApplicationRow = typeof applications.$inferSelect;
export type OpenEventRow = typeof openEvents.$inferSelect;
export type ThreadMessageRow = typeof threadMessages.$inferSelect;
export type EmailJobRow = typeof emailJobs.$inferSelect;
export type VisitorRow = typeof visitors.$inferSelect;
