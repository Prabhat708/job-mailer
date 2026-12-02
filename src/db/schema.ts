import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

export const resumes = pgTable("resumes", {
  id: serial("id").primaryKey(),
  label: text("label").notNull(),
  filename: text("filename").notNull(),
  fileData: text("file_data").notNull(),
  extractedText: text("extracted_text").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const applications = pgTable("applications", {
  id: serial("id").primaryKey(),
  company: text("company").notNull(),
  role: text("role").notNull(),
  recruiterName: text("recruiter_name"),
  recruiterEmail: text("recruiter_email").notNull(),
  jdText: text("jd_text").notNull(),
  selectedResumeId: integer("selected_resume_id").references(() => resumes.id, {
    onDelete: "set null",
  }),
  matchReason: text("match_reason"),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  gmailThreadId: text("gmail_thread_id"),
  gmailMessageId: text("gmail_message_id"),
  trackingToken: text("tracking_token").notNull().unique(),
  status: text("status").notNull().default("draft"),
  aiProviderUsed: text("ai_provider_used"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const openEvents = pgTable("open_events", {
  id: serial("id").primaryKey(),
  applicationId: integer("application_id")
    .references(() => applications.id, { onDelete: "cascade" })
    .notNull(),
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

export const appSettings = pgTable("app_settings", {
  id: integer("id").primaryKey().default(1),
  gmailEmail: text("gmail_email"),
  gmailRefreshTokenEnc: text("gmail_refresh_token_enc"),
  activeAiProvider: text("active_ai_provider"),
  activeAiModel: text("active_ai_model"),
  activeAiBaseUrl: text("active_ai_base_url"),
  activeAiApiKeyEnc: text("active_ai_api_key_enc"),
  senderName: text("sender_name"),
  senderPhone: text("sender_phone"),
  senderLinkedin: text("sender_linkedin"),
  senderPortfolio: text("sender_portfolio"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type ResumeRow = typeof resumes.$inferSelect;
export type ApplicationRow = typeof applications.$inferSelect;
export type OpenEventRow = typeof openEvents.$inferSelect;
export type ThreadMessageRow = typeof threadMessages.$inferSelect;
export type AppSettingsRow = typeof appSettings.$inferSelect;
