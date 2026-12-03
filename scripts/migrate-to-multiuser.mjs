import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.join(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const m = line.match(/^\s*DATABASE_URL\s*=\s*(.+)\s*$/);
      if (m) {
        return m[1].trim().replace(/^["']|["']$/g, "");
      }
    }
  }
  throw new Error("DATABASE_URL not found in environment or .env");
}

async function main() {
  const databaseUrl = loadDatabaseUrl();
  const pool = new Pool({ connectionString: databaseUrl });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        google_sub TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL UNIQUE,
        name TEXT,
        picture TEXT,
        plan TEXT NOT NULL DEFAULT 'free',
        subscribed_at TIMESTAMP,
        subscription_ends_at TIMESTAMP,
        daily_limit INTEGER NOT NULL DEFAULT 80,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS user_settings (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        gmail_email TEXT,
        gmail_refresh_token_enc TEXT,
        gmail_scope_mode TEXT NOT NULL DEFAULT 'full',
        active_ai_provider TEXT,
        active_ai_model TEXT,
        active_ai_base_url TEXT,
        active_ai_api_key_enc TEXT,
        sender_name TEXT,
        sender_phone TEXT,
        sender_linkedin TEXT,
        sender_github TEXT,
        sender_portfolio TEXT,
        reason_for_job_change TEXT,
        extra_data JSONB,
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS saved_links (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        url TEXT NOT NULL,
        description TEXT,
        is_default BOOLEAN NOT NULL DEFAULT FALSE,
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS saved_links_user_name_idx ON saved_links(user_id, name);
    `);

    // Read existing app_settings if it exists
    const appSettingsRes = await client.query(`
      SELECT to_regclass('public.app_settings') AS tbl;
    `);
    let legacySettings = null;
    if (appSettingsRes.rows[0]?.tbl) {
      const res = await client.query(`SELECT * FROM app_settings LIMIT 1;`);
      legacySettings = res.rows[0] || null;
    }

    const email =
      legacySettings?.gmail_email?.trim() || "owner@jobmailer.local";
    const googleSub = `legacy_${email}`;

    // Upsert owner user
    const userRes = await client.query(
      `
      INSERT INTO users (google_sub, email, name, plan)
      VALUES ($1, $2, $3, 'free')
      ON CONFLICT (email) DO UPDATE SET name = COALESCE(users.name, EXCLUDED.name)
      RETURNING id;
      `,
      [googleSub, email, legacySettings?.sender_name || null]
    );
    const ownerUserId = userRes.rows[0].id;

    // Copy app_settings -> user_settings
    if (legacySettings) {
      await client.query(
        `
        INSERT INTO user_settings (
          user_id, gmail_email, gmail_refresh_token_enc, gmail_scope_mode,
          active_ai_provider, active_ai_model, active_ai_base_url, active_ai_api_key_enc,
          sender_name, sender_phone, sender_linkedin, sender_portfolio, updated_at
        )
        VALUES ($1, $2, $3, 'full', $4, $5, $6, $7, $8, $9, $10, $11, NOW())
        ON CONFLICT (user_id) DO NOTHING;
        `,
        [
          ownerUserId,
          legacySettings.gmail_email,
          legacySettings.gmail_refresh_token_enc,
          legacySettings.active_ai_provider,
          legacySettings.active_ai_model,
          legacySettings.active_ai_base_url,
          legacySettings.active_ai_api_key_enc,
          legacySettings.sender_name,
          legacySettings.sender_phone,
          legacySettings.sender_linkedin,
          legacySettings.sender_portfolio,
        ]
      );
    } else {
      await client.query(
        `INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING;`,
        [ownerUserId]
      );
    }

    // Backfill resumes.user_id
    await client.query(`
      ALTER TABLE resumes ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
    `);
    await client.query(`UPDATE resumes SET user_id = $1 WHERE user_id IS NULL;`, [
      ownerUserId,
    ]);
    await client.query(`ALTER TABLE resumes ALTER COLUMN user_id SET NOT NULL;`);

    // Backfill applications.user_id and new columns
    await client.query(`
      ALTER TABLE applications ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
      ALTER TABLE applications ADD COLUMN IF NOT EXISTS link_id INTEGER REFERENCES saved_links(id) ON DELETE SET NULL;
      ALTER TABLE applications ADD COLUMN IF NOT EXISTS attachment_mode TEXT NOT NULL DEFAULT 'pdf';
      ALTER TABLE applications ADD COLUMN IF NOT EXISTS source_url TEXT;
      ALTER TABLE applications ADD COLUMN IF NOT EXISTS link_click_token TEXT UNIQUE;
      ALTER TABLE applications ADD COLUMN IF NOT EXISTS send_error TEXT;
    `);
    await client.query(
      `UPDATE applications SET user_id = $1 WHERE user_id IS NULL;`,
      [ownerUserId]
    );
    await client.query(
      `ALTER TABLE applications ALTER COLUMN user_id SET NOT NULL;`
    );

    // Add event_type to open_events
    await client.query(`
      ALTER TABLE open_events ADD COLUMN IF NOT EXISTS event_type TEXT NOT NULL DEFAULT 'pixel';
    `);

    // Drop legacy app_settings now that it's migrated
    await client.query(`DROP TABLE IF EXISTS app_settings;`);

    await client.query("COMMIT");
    console.log(
      `Migration complete! Migrated existing data to user_id=${ownerUserId} (${email}).`
    );
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
