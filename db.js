import dns from 'dns/promises';
import pg from 'pg';
import 'dotenv/config';
import {
  hashPassword,
  verifyPassword,
  encryptSecret,
  decryptSecret,
  maskSecret,
  isUnchangedSecret,
} from './tenantCrypto.js';
import {
  normalizeBusinessCategory,
  businessTypeFromCategory,
  assertValidPhone,
  normalizeOptionalEmail,
  normalizePlanPackage,
} from './tenantCatalog.js';
import {
  resolveCountry,
  tenantPhoneContext,
  normalizePhoneForCountry,
  normalizeStoredPhone,
  phoneVariantsForCountry,
} from './countries.js';
import { normalizeQuickReplies } from './quickReplies.js';
import { TENANT_KEY_PROVIDERS, normalizeAiProvider } from './aiConfigStore.js';
import {
  DEFAULT_REMINDER_TZ,
  DEFAULT_REMINDER_TEMPLATE,
  computeInitialRemindAt,
  computeNextRemindAt,
  currentPeriod,
  dueDateForDayOfMonth,
  localDateString,
  parseOptionalDueDate,
} from './reminderSchedule.js';

const { Pool } = pg;

function buildDatabaseUrl() {
  const raw = process.env.DATABASE_URL || '';
  if (!raw) return '';

  try {
    // eslint-disable-next-line no-new
    new URL(raw);
    return raw;
  } catch {
    const match = raw.match(/^(postgres(?:ql)?:\/\/)([^:]+):(.+)@([^/]+)(\/.*)?$/);
    if (!match) return raw;
    const [, protocol, user, password, host, pathPart = '/postgres'] = match;
    return `${protocol}${user}:${encodeURIComponent(password)}@${host}${pathPart}`;
  }
}

const connectionString = buildDatabaseUrl();
let poolPromise = null;
let initDbPromise = null;

function isConcurrentDdlRace(err) {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return (
    (code === '23505' && /pg_type_typename_nsp_index/i.test(msg)) ||
    code === '42710' ||
    code === '42P07' ||
    code === '42723' ||
    /already exists/i.test(msg) ||
    /duplicate key value violates unique constraint "pg_type_typename_nsp_index"/i.test(msg)
  );
}

async function ddlQuery(pool, sql, params) {
  let last;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      return await pool.query(sql, params);
    } catch (err) {
      last = err;
      if (!isConcurrentDdlRace(err)) throw err;
      const wait = 80 * (attempt + 1);
      console.warn(
        `DDL race (${err.code || 'n/a'}): ${String(err.message || err).split('\n')[0]} — retry ${attempt + 1} in ${wait}ms`
      );
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  throw last;
}

async function createPool() {
  if (!connectionString) return null;

  const parsed = new URL(connectionString);
  let host = parsed.hostname;

  try {
    const lookup = await dns.lookup(host, { family: 4 });
    host = lookup.address;
    console.log(`🗄️  Supabase host resolved to IPv4 ${host}`);
  } catch (err) {
    console.warn('IPv4 DNS lookup failed, using hostname as-is:', err.message);
  }

  return new Pool({
    host,
    port: Number(parsed.port || 5432),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: decodeURIComponent((parsed.pathname || '/postgres').replace(/^\//, '')) || 'postgres',
    ssl: { rejectUnauthorized: false },
    max: 5,
  });
}

export async function getPool() {
  if (!connectionString) return null;
  if (!poolPromise) poolPromise = createPool();
  return poolPromise;
}

export async function initDatabase() {
  if (!initDbPromise) {
    initDbPromise = initDatabaseOnce().catch((err) => {
      initDbPromise = null;
      throw err;
    });
  }
  return initDbPromise;
}

async function initDatabaseOnce() {
  const pool = await getPool();
  if (!pool) {
    console.warn('⚠️  DATABASE_URL not set — website scrape demo DB features disabled');
    return false;
  }

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS website_knowledge (
      id BIGSERIAL PRIMARY KEY,
      url TEXT NOT NULL UNIQUE,
      title TEXT,
      content TEXT NOT NULL,
      content_length INTEGER DEFAULT 0,
      word_count INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS website_knowledge_updated_at_idx
    ON website_knowledge (updated_at DESC);
  `);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS token_usage (
      id BIGSERIAL PRIMARY KEY,
      jid TEXT,
      phone TEXT,
      provider TEXT,
      model TEXT,
      prompt_token_count INTEGER DEFAULT 0,
      candidates_token_count INTEGER DEFAULT 0,
      total_token_count INTEGER DEFAULT 0,
      source TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS token_usage_phone_idx
    ON token_usage (phone, created_at DESC);
  `);

  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS token_usage_jid_idx
    ON token_usage (jid, created_at DESC);
  `);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS user_sessions (
      jid TEXT PRIMARY KEY,
      phone TEXT,
      tracked BOOLEAN NOT NULL DEFAULT FALSE,
      automation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      vilasa_active BOOLEAN NOT NULL DEFAULT FALSE,
      lead_intake JSONB,
      last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await ddlQuery(pool, `ALTER TABLE user_sessions ADD COLUMN IF NOT EXISTS is_paused BOOLEAN NOT NULL DEFAULT FALSE;`);
  await ddlQuery(pool, `ALTER TABLE user_sessions ADD COLUMN IF NOT EXISTS paused_until TIMESTAMPTZ;`);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS baileys_auth (
      id TEXT NOT NULL,
      value JSONB NOT NULL,
      tenant_id UUID,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await ddlQuery(pool, `CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS tenants (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      business_name TEXT NOT NULL,
      business_type TEXT NOT NULL DEFAULT 'it_services',
      gemini_api_key TEXT,
      groq_api_key TEXT,
      token_quota INTEGER NOT NULL DEFAULT 50000,
      tokens_used INTEGER NOT NULL DEFAULT 0,
      is_platform BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await ddlQuery(pool, `ALTER TABLE token_usage ADD COLUMN IF NOT EXISTS tenant_id UUID;`);
  await ddlQuery(pool, `ALTER TABLE token_usage ADD COLUMN IF NOT EXISTS billing_source TEXT;`);
  await ddlQuery(pool, `ALTER TABLE baileys_auth ADD COLUMN IF NOT EXISTS tenant_id UUID;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;`);
  await ddlQuery(pool, 
    `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS quota_reset_at TIMESTAMPTZ NOT NULL DEFAULT NOW();`
  );
  await ddlQuery(pool, 
    `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '30 days');`
  );
  await ddlQuery(pool, 
    `UPDATE tenants SET quota_reset_at = COALESCE(quota_reset_at, created_at, NOW()) WHERE quota_reset_at IS NULL;`
  );
  await ddlQuery(pool, 
    `UPDATE tenants SET plan_expires_at = NULL WHERE is_platform = TRUE;`
  );
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS linked_whatsapp TEXT;`);
  await ddlQuery(pool, 
    `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS message_quota INTEGER NOT NULL DEFAULT 1000;`
  );
  await ddlQuery(pool, 
    `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS messages_used INTEGER NOT NULL DEFAULT 0;`
  );
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS business_description TEXT;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS knowledge_text TEXT;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS knowledge_file_path TEXT;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS alert_phone TEXT;`);
  await ddlQuery(pool, 
    `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS ai_provider TEXT NOT NULL DEFAULT 'deepseek';`
  );
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS ai_model TEXT;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS custom_api_key TEXT;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS ai_provider_keys JSONB NOT NULL DEFAULT '{}'::jsonb;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS phone TEXT;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS business_category TEXT;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS quick_replies JSONB;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS whatsapp_enabled BOOLEAN;`);
  await ddlQuery(pool, `
    UPDATE tenants
    SET whatsapp_enabled = TRUE
    WHERE whatsapp_enabled IS NULL
      AND (
        COALESCE(is_platform, FALSE) = TRUE
        OR NULLIF(linked_whatsapp, '') IS NOT NULL
      )
  `);
  await ddlQuery(pool, `
    UPDATE tenants
    SET whatsapp_enabled = FALSE
    WHERE whatsapp_enabled IS NULL
  `);
  await ddlQuery(pool, 
    `ALTER TABLE tenants ALTER COLUMN whatsapp_enabled SET DEFAULT FALSE`
  );
  await ddlQuery(pool, 
    `ALTER TABLE tenants ALTER COLUMN whatsapp_enabled SET NOT NULL`
  );
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS bulk_enabled BOOLEAN;`);
  await ddlQuery(pool, `
    UPDATE tenants
    SET bulk_enabled = FALSE
    WHERE bulk_enabled IS NULL
  `);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN bulk_enabled SET DEFAULT FALSE`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN bulk_enabled SET NOT NULL`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS whatsapp_fetch_enabled BOOLEAN;`);
  await ddlQuery(pool, `
    UPDATE tenants
    SET whatsapp_fetch_enabled = FALSE
    WHERE whatsapp_fetch_enabled IS NULL
  `);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN whatsapp_fetch_enabled SET DEFAULT FALSE`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN whatsapp_fetch_enabled SET NOT NULL`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS bot_mute_enabled BOOLEAN;`);
  await ddlQuery(pool, `
    UPDATE tenants
    SET bot_mute_enabled = FALSE
    WHERE bot_mute_enabled IS NULL
  `);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN bot_mute_enabled SET DEFAULT FALSE`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN bot_mute_enabled SET NOT NULL`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS setup_ai_enabled BOOLEAN;`);
  await ddlQuery(pool, `
    UPDATE tenants
    SET setup_ai_enabled = TRUE
    WHERE setup_ai_enabled IS NULL
  `);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN setup_ai_enabled SET DEFAULT FALSE`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN setup_ai_enabled SET NOT NULL`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS leads_enabled BOOLEAN;`);
  await ddlQuery(pool, `
    UPDATE tenants
    SET leads_enabled = TRUE
    WHERE leads_enabled IS NULL
  `);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN leads_enabled SET DEFAULT FALSE`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN leads_enabled SET NOT NULL`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS country TEXT;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS dial_code TEXT;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS timezone TEXT;`);
  await ddlQuery(pool, `
    UPDATE tenants
    SET country = COALESCE(NULLIF(country, ''), 'IN'),
        dial_code = COALESCE(NULLIF(dial_code, ''), '+91'),
        timezone = COALESCE(NULLIF(timezone, ''), 'Asia/Kolkata')
    WHERE country IS NULL OR dial_code IS NULL OR timezone IS NULL
      OR country = '' OR dial_code = '' OR timezone = ''
  `);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN country SET DEFAULT 'IN'`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN dial_code SET DEFAULT '+91'`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN timezone SET DEFAULT 'Asia/Kolkata'`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN country SET NOT NULL`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN dial_code SET NOT NULL`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN timezone SET NOT NULL`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS warm_daily_limit INTEGER NOT NULL DEFAULT 45;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS cold_daily_limit INTEGER NOT NULL DEFAULT 10;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS warm_sent_today INTEGER NOT NULL DEFAULT 0;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS cold_sent_today INTEGER NOT NULL DEFAULT 0;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS bulk_counter_date TEXT;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS bulk_window_start_hour INTEGER NOT NULL DEFAULT 10;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS bulk_window_end_hour INTEGER NOT NULL DEFAULT 18;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS bulk_cooldown_days INTEGER NOT NULL DEFAULT 7;`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS requested_plan TEXT NOT NULL DEFAULT 'trial';`);
  await ddlQuery(pool, `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS reminders_enabled BOOLEAN;`);
  await ddlQuery(pool, `
    UPDATE tenants
    SET reminders_enabled = FALSE
    WHERE reminders_enabled IS NULL
  `);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN reminders_enabled SET DEFAULT FALSE`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN reminders_enabled SET NOT NULL`);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN email DROP NOT NULL;`);
  await ddlQuery(pool, `
    UPDATE tenants
    SET phone = COALESCE(
      NULLIF(phone, ''),
      NULLIF(regexp_replace(COALESCE(linked_whatsapp, ''), '\\D', '', 'g'), ''),
      'pending-' || substring(id::text, 1, 8)
    )
    WHERE phone IS NULL OR phone = '';
  `);
  await ddlQuery(pool, `
    UPDATE tenants
    SET business_category = CASE
      WHEN business_type = 'real_estate' THEN 'real_estate'
      ELSE COALESCE(NULLIF(business_category, ''), 'general')
    END
    WHERE business_category IS NULL OR business_category = '';
  `);
  await ddlQuery(pool, `ALTER TABLE tenants ALTER COLUMN phone SET NOT NULL;`);
  await ddlQuery(pool, 
    `CREATE UNIQUE INDEX IF NOT EXISTS tenants_phone_uidx ON tenants (phone);`
  );
  await ddlQuery(pool, `ALTER TABLE tenants DROP CONSTRAINT IF EXISTS tenants_email_key;`);
  await ddlQuery(pool, 
    `CREATE UNIQUE INDEX IF NOT EXISTS tenants_email_uidx ON tenants (email) WHERE email IS NOT NULL AND email <> '';`
  );

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS tenant_leads (
      id BIGSERIAL PRIMARY KEY,
      tenant_id UUID NOT NULL,
      customer_phone TEXT,
      customer_name TEXT,
      lead_details JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS tenant_leads_tenant_idx
    ON tenant_leads (tenant_id, created_at DESC);
  `);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS tenant_muted_contacts (
      id BIGSERIAL PRIMARY KEY,
      tenant_id UUID NOT NULL,
      phone TEXT NOT NULL,
      name TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, phone)
    );
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS tenant_muted_contacts_tenant_idx
    ON tenant_muted_contacts (tenant_id, created_at DESC);
  `);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS reminder_accounts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id UUID NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      account_type TEXT NOT NULL,
      template TEXT NOT NULL,
      schedule_kind TEXT NOT NULL,
      day_of_month SMALLINT,
      interval_days SMALLINT,
      installment_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
      max_reminders_per_cycle INTEGER NOT NULL DEFAULT 8,
      skip_if_muted BOOLEAN NOT NULL DEFAULT TRUE,
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      quiet_hours_start TIME NOT NULL DEFAULT TIME '21:00',
      quiet_hours_end TIME NOT NULL DEFAULT TIME '08:00',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT reminder_accounts_type_chk
        CHECK (account_type IN ('recurring', 'udhaar')),
      CONSTRAINT reminder_accounts_schedule_kind_chk
        CHECK (schedule_kind IN ('day_of_month', 'interval_days')),
      CONSTRAINT reminder_accounts_schedule_xor_chk
        CHECK (
          (schedule_kind = 'day_of_month'
            AND day_of_month BETWEEN 1 AND 31
            AND interval_days IS NULL)
          OR
          (schedule_kind = 'interval_days'
            AND interval_days BETWEEN 1 AND 90
            AND day_of_month IS NULL)
        ),
      CONSTRAINT reminder_accounts_cap_chk
        CHECK (max_reminders_per_cycle BETWEEN 0 AND 60)
    );
  `);
  await ddlQuery(pool, `ALTER TABLE reminder_accounts ADD COLUMN IF NOT EXISTS due_date DATE;`);
  await ddlQuery(pool, `
    CREATE UNIQUE INDEX IF NOT EXISTS reminder_accounts_tenant_phone_type_uidx
    ON reminder_accounts (tenant_id, phone, account_type);
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS reminder_accounts_tenant_idx
    ON reminder_accounts (tenant_id, is_active, created_at DESC);
  `);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS reminder_cycles (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id UUID NOT NULL,
      account_id UUID NOT NULL REFERENCES reminder_accounts(id) ON DELETE CASCADE,
      period_start DATE,
      period_end DATE,
      due_date DATE NOT NULL,
      total_amount NUMERIC(12,2) NOT NULL,
      remaining_amount NUMERIC(12,2) NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'pending',
      next_remind_at TIMESTAMPTZ,
      reminders_sent_count INTEGER NOT NULL DEFAULT 0,
      last_reminded_at TIMESTAMPTZ,
      paid_at TIMESTAMPTZ,
      cancelled_at TIMESTAMPTZ,
      claimed_at TIMESTAMPTZ,
      claimed_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT reminder_cycles_status_chk
        CHECK (status IN ('pending', 'partial', 'paid', 'cancelled')),
      CONSTRAINT reminder_cycles_amounts_chk
        CHECK (
          total_amount >= 0
          AND remaining_amount >= 0
          AND remaining_amount <= total_amount
        )
    );
  `);
  await ddlQuery(pool, `
    CREATE UNIQUE INDEX IF NOT EXISTS reminder_cycles_recurring_period_uidx
    ON reminder_cycles (account_id, period_start)
    WHERE period_start IS NOT NULL;
  `);
  await ddlQuery(pool, `
    CREATE UNIQUE INDEX IF NOT EXISTS reminder_cycles_open_udhaar_uidx
    ON reminder_cycles (account_id)
    WHERE status IN ('pending', 'partial') AND period_start IS NULL;
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS reminder_cycles_due_idx
    ON reminder_cycles (tenant_id, next_remind_at)
    WHERE status IN ('pending', 'partial') AND next_remind_at IS NOT NULL;
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS reminder_cycles_account_idx
    ON reminder_cycles (account_id, created_at DESC);
  `);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS reminder_payments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id UUID NOT NULL,
      account_id UUID NOT NULL REFERENCES reminder_accounts(id) ON DELETE CASCADE,
      cycle_id UUID NOT NULL REFERENCES reminder_cycles(id) ON DELETE CASCADE,
      amount NUMERIC(12,2) NOT NULL,
      method TEXT,
      note TEXT,
      remaining_after NUMERIC(12,2) NOT NULL,
      status_after TEXT NOT NULL,
      recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT reminder_payments_amount_chk CHECK (amount > 0),
      CONSTRAINT reminder_payments_status_chk
        CHECK (status_after IN ('pending', 'partial', 'paid', 'cancelled'))
    );
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS reminder_payments_cycle_idx
    ON reminder_payments (cycle_id, recorded_at DESC);
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS reminder_payments_tenant_idx
    ON reminder_payments (tenant_id, recorded_at DESC);
  `);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS reminder_send_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id UUID NOT NULL,
      account_id UUID NOT NULL REFERENCES reminder_accounts(id) ON DELETE CASCADE,
      cycle_id UUID NOT NULL REFERENCES reminder_cycles(id) ON DELETE CASCADE,
      scheduled_slot DATE NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      skip_reason TEXT,
      error TEXT,
      message_preview TEXT,
      queued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      finished_at TIMESTAMPTZ,
      CONSTRAINT reminder_send_logs_status_chk
        CHECK (status IN ('queued', 'sent', 'failed', 'skipped'))
    );
  `);
  await ddlQuery(pool, `
    CREATE UNIQUE INDEX IF NOT EXISTS reminder_send_logs_slot_uidx
    ON reminder_send_logs (cycle_id, scheduled_slot);
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS reminder_send_logs_tenant_idx
    ON reminder_send_logs (tenant_id, queued_at DESC);
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS reminder_send_logs_cycle_idx
    ON reminder_send_logs (cycle_id, queued_at DESC);
  `);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS tenant_outbound_locks (
      tenant_id UUID PRIMARY KEY,
      owner TEXT NOT NULL,
      kind TEXT NOT NULL,
      locked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL
    );
  `);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS message_logs (
      id BIGSERIAL PRIMARY KEY,
      tenant_id UUID,
      jid TEXT,
      phone TEXT,
      direction TEXT NOT NULL DEFAULT 'out',
      source TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS message_logs_tenant_idx
    ON message_logs (tenant_id, created_at DESC);
  `);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS bulk_campaigns (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id UUID NOT NULL,
      status TEXT NOT NULL DEFAULT 'running',
      summary TEXT,
      template_preview TEXT,
      total INTEGER NOT NULL DEFAULT 0,
      sent INTEGER NOT NULL DEFAULT 0,
      failed INTEGER NOT NULL DEFAULT 0,
      cancelled INTEGER NOT NULL DEFAULT 0,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      finished_at TIMESTAMPTZ
    );
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS bulk_campaigns_tenant_idx
    ON bulk_campaigns (tenant_id, started_at DESC);
  `);
  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS bulk_campaign_recipients (
      id BIGSERIAL PRIMARY KEY,
      campaign_id UUID NOT NULL REFERENCES bulk_campaigns(id) ON DELETE CASCADE,
      tenant_id UUID NOT NULL,
      phone TEXT NOT NULL,
      name TEXT,
      status TEXT NOT NULL DEFAULT 'queued',
      error TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS bulk_campaign_recipients_campaign_idx
    ON bulk_campaign_recipients (campaign_id, id);
  `);
  await ddlQuery(pool, `ALTER TABLE bulk_campaigns ADD COLUMN IF NOT EXISTS template TEXT;`);
  await ddlQuery(pool, `ALTER TABLE bulk_campaigns ADD COLUMN IF NOT EXISTS next_run_at TIMESTAMPTZ;`);
  await ddlQuery(pool, `ALTER TABLE bulk_campaigns ADD COLUMN IF NOT EXISTS pause_reason TEXT;`);
  await ddlQuery(pool, `ALTER TABLE bulk_campaigns ADD COLUMN IF NOT EXISTS heartbeat_at TIMESTAMPTZ;`);
  await ddlQuery(pool, `ALTER TABLE bulk_campaigns ADD COLUMN IF NOT EXISTS warm_total INTEGER NOT NULL DEFAULT 0;`);
  await ddlQuery(pool, `ALTER TABLE bulk_campaigns ADD COLUMN IF NOT EXISTS cold_total INTEGER NOT NULL DEFAULT 0;`);
  await ddlQuery(pool, `ALTER TABLE bulk_campaigns ADD COLUMN IF NOT EXISTS skipped INTEGER NOT NULL DEFAULT 0;`);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS bulk_campaigns_status_idx
    ON bulk_campaigns (status, next_run_at);
  `);
  await ddlQuery(pool, `ALTER TABLE bulk_campaign_recipients ADD COLUMN IF NOT EXISTS bucket TEXT NOT NULL DEFAULT 'cold';`);
  await ddlQuery(pool, `ALTER TABLE bulk_campaign_recipients ADD COLUMN IF NOT EXISTS position INTEGER;`);
  await ddlQuery(pool, `ALTER TABLE bulk_campaign_recipients ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ;`);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS bulk_campaign_recipients_queue_idx
    ON bulk_campaign_recipients (campaign_id, status, bucket, position);
  `);
  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS bulk_campaign_recipients_tenant_phone_idx
    ON bulk_campaign_recipients (tenant_id, phone, status);
  `);

  await ddlQuery(pool, `
    CREATE INDEX IF NOT EXISTS token_usage_tenant_idx
    ON token_usage (tenant_id, created_at DESC);
  `);

  await migrateBaileysAuthPrimaryKey(pool);

  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS whatsapp_instance_locks (
      tenant_id UUID PRIMARY KEY,
      instance_id TEXT NOT NULL,
      heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await ddlQuery(pool, `
    CREATE TABLE IF NOT EXISTS bot_host_locks (
      host TEXT PRIMARY KEY,
      instance_id TEXT NOT NULL,
      pid INTEGER,
      heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  console.log('✅ PostgreSQL ready (tenants, tenant_leads, token_usage, user_sessions, baileys_auth)');
  try {
    await ensurePlatformTenant();
  } catch (err) {
    console.warn('Platform tenant init skipped:', err?.message || err);
  }
  return true;
}

async function migrateBaileysAuthPrimaryKey(pool) {
  await ddlQuery(pool, `
    DO $$
    DECLARE
      pk_name TEXT;
    BEGIN
      SELECT c.conname INTO pk_name
      FROM pg_constraint c
      JOIN pg_class t ON c.conrelid = t.oid
      WHERE t.relname = 'baileys_auth' AND c.contype = 'p'
      LIMIT 1;
      IF pk_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE baileys_auth DROP CONSTRAINT %I', pk_name);
      END IF;
    END $$;
  `);
  await ddlQuery(pool, `
    CREATE UNIQUE INDEX IF NOT EXISTS baileys_auth_tenant_key_uidx
    ON baileys_auth (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'), id);
  `);
}

export async function upsertWebsiteKnowledge({ url, title, content }) {
  const pool = await getPool();
  if (!pool) throw new Error('Database is not configured (DATABASE_URL missing)');

  const cleaned = String(content || '').trim();
  if (!cleaned) throw new Error('No readable content extracted from URL');

  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
  const contentLength = cleaned.length;

  const result = await pool.query(
    `
    INSERT INTO website_knowledge (url, title, content, content_length, word_count, updated_at)
    VALUES ($1, $2, $3, $4, $5, NOW())
    ON CONFLICT (url)
    DO UPDATE SET
      title = EXCLUDED.title,
      content = EXCLUDED.content,
      content_length = EXCLUDED.content_length,
      word_count = EXCLUDED.word_count,
      updated_at = NOW()
    RETURNING id, url, title, content_length, word_count, created_at, updated_at;
    `,
    [url, title || null, cleaned, contentLength, wordCount]
  );

  return result.rows[0];
}

export async function listWebsiteKnowledge(limit = 20) {
  const pool = await getPool();
  if (!pool) return [];
  const result = await pool.query(
    `
    SELECT id, url, title, content_length, word_count, created_at, updated_at,
           LEFT(content, 280) AS preview
    FROM website_knowledge
    ORDER BY updated_at DESC
    LIMIT $1
    `,
    [limit]
  );
  return result.rows;
}

export async function getLatestWebsiteKnowledge(limit = 3) {
  const pool = await getPool();
  if (!pool) return [];
  const result = await pool.query(
    `
    SELECT id, url, title, content, content_length, word_count, updated_at
    FROM website_knowledge
    ORDER BY updated_at DESC
    LIMIT $1
    `,
    [limit]
  );
  return result.rows;
}

export async function getWebsiteKnowledgeByUrl(url) {
  const pool = await getPool();
  if (!pool) return null;
  const result = await pool.query(
    `SELECT id, url, title, content, content_length, word_count, updated_at
     FROM website_knowledge WHERE url = $1 LIMIT 1`,
    [url]
  );
  return result.rows[0] || null;
}

export async function buildWebsiteKnowledgeContext(maxChars = 12000) {
  const rows = await getLatestWebsiteKnowledge(5);
  if (!rows.length) return '';

  let used = 0;
  const blocks = [];

  for (const row of rows) {
    const header = `Source: ${row.title || 'Untitled'} (${row.url})`;
    const remaining = maxChars - used - header.length - 20;
    if (remaining <= 200) break;
    const body = String(row.content || '').slice(0, remaining);
    blocks.push(`${header}\n${body}`);
    used += header.length + body.length;
  }

  return blocks.join('\n\n-----\n\n');
}

export function phoneFromJid(jid) {
  const raw = String(jid || '');
  const user = raw.split('@')[0] || '';
  return user.replace(/:\d+$/, '') || null;
}

export async function logTokenUsage({
  jid = null,
  phone = null,
  provider = null,
  model = null,
  promptTokenCount = 0,
  candidatesTokenCount = 0,
  totalTokenCount = 0,
  source = 'whatsapp',
  tenantId = null,
  billingSource = null,
} = {}) {
  const pool = await getPool();
  if (!pool) return null;

  const resolvedPhone = phone || phoneFromJid(jid);
  const result = await pool.query(
    `
    INSERT INTO token_usage
      (jid, phone, provider, model, prompt_token_count, candidates_token_count, total_token_count, source, tenant_id, billing_source)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING id, created_at;
    `,
    [
      jid,
      resolvedPhone,
      provider,
      model,
      Number(promptTokenCount) || 0,
      Number(candidatesTokenCount) || 0,
      Number(totalTokenCount) || 0,
      source,
      tenantId,
      billingSource,
    ]
  );
  return result.rows[0];
}

export async function getTokenUsageSummary({ jid = null, phone = null, tenantId = null } = {}) {
  const pool = await getPool();
  if (!pool) return null;

  const resolvedPhone = phone || phoneFromJid(jid);
  const result = await pool.query(
    `
    SELECT
      COUNT(*)::int AS calls,
      COALESCE(SUM(prompt_token_count), 0)::int AS prompt_tokens,
      COALESCE(SUM(candidates_token_count), 0)::int AS reply_tokens,
      COALESCE(SUM(total_token_count), 0)::int AS total_tokens,
      MAX(created_at) AS last_used_at
    FROM token_usage
    WHERE
      ($3::uuid IS NOT NULL AND tenant_id = $3)
      OR ($3::uuid IS NULL AND (
        ($1::text IS NOT NULL AND jid = $1)
        OR ($2::text IS NOT NULL AND phone = $2)
      ));
    `,
    [jid || null, resolvedPhone || null, tenantId || null]
  );

  return {
    jid: jid || null,
    phone: resolvedPhone || null,
    ...(result.rows[0] || {
      calls: 0,
      prompt_tokens: 0,
      reply_tokens: 0,
      total_tokens: 0,
      last_used_at: null,
    }),
  };
}

export async function upsertUserSession(session) {
  const pool = await getPool();
  if (!pool || !session?.jid) return null;

  await pool.query(
    `
    INSERT INTO user_sessions
      (jid, phone, tracked, automation_enabled, vilasa_active, lead_intake, is_paused, paused_until, last_seen, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, NOW(), NOW())
    ON CONFLICT (jid)
    DO UPDATE SET
      phone = EXCLUDED.phone,
      tracked = EXCLUDED.tracked,
      automation_enabled = EXCLUDED.automation_enabled,
      vilasa_active = EXCLUDED.vilasa_active,
      lead_intake = EXCLUDED.lead_intake,
      is_paused = EXCLUDED.is_paused,
      paused_until = EXCLUDED.paused_until,
      last_seen = NOW(),
      updated_at = NOW();
    `,
    [
      session.jid,
      session.phone || phoneFromJid(session.jid),
      Boolean(session.tracked),
      session.automationEnabled !== false,
      Boolean(session.vilasaActive),
      JSON.stringify(session.leadIntake || null),
      Boolean(session.isPaused),
      session.pausedUntil
        ? new Date(session.pausedUntil).toISOString()
        : null,
    ]
  );
  return true;
}

export async function loadUserSession(jid) {
  const pool = await getPool();
  if (!pool || !jid) return null;
  const result = await pool.query(`SELECT * FROM user_sessions WHERE jid = $1 LIMIT 1`, [jid]);
  return result.rows[0] || null;
}

export async function listTenantIdsWithBaileysCreds() {
  const pool = await getPool();
  if (!pool) return [];
  const result = await pool.query(`
    SELECT t.id::text AS tenant_id
    FROM tenants t
    WHERE COALESCE(t.is_active, TRUE) = TRUE
      AND (
        NULLIF(t.linked_whatsapp, '') IS NOT NULL
        OR EXISTS (
          SELECT 1 FROM baileys_auth a
          WHERE a.tenant_id = t.id AND a.id = 'creds'
        )
      )
  `);
  return result.rows.map((row) => row.tenant_id).filter(Boolean);
}

export async function baileysAuthRead(id, tenantId = null) {
  const pool = await getPool();
  if (!pool) return null;
  const result = await pool.query(
    `SELECT value FROM baileys_auth WHERE id = $1 AND tenant_id IS NOT DISTINCT FROM $2::uuid LIMIT 1`,
    [id, tenantId]
  );
  return result.rows[0]?.value ?? null;
}

export async function baileysAuthWrite(id, value, tenantId = null) {
  const pool = await getPool();
  if (!pool) return false;
  const payload = JSON.stringify(value);
  const updated = await pool.query(
    `UPDATE baileys_auth
     SET value = $2::jsonb, updated_at = NOW()
     WHERE id = $1 AND tenant_id IS NOT DISTINCT FROM $3::uuid`,
    [id, payload, tenantId]
  );
  if (updated.rowCount) return true;
  try {
    await pool.query(
      `
      INSERT INTO baileys_auth (id, value, tenant_id, updated_at)
      VALUES ($1, $2::jsonb, $3, NOW());
      `,
      [id, payload, tenantId]
    );
  } catch (err) {
    if (err?.code !== '23505') throw err;
    await pool.query(
      `UPDATE baileys_auth
       SET value = $2::jsonb, updated_at = NOW()
       WHERE id = $1 AND tenant_id IS NOT DISTINCT FROM $3::uuid`,
      [id, payload, tenantId]
    );
  }
  return true;
}

export async function tryAcquireWhatsAppLock(tenantId, instanceId, { steal = false } = {}) {
  const pool = await getPool();
  if (!pool || !tenantId || !instanceId) return true;
  if (steal) {
    await pool.query(
      `
      INSERT INTO whatsapp_instance_locks (tenant_id, instance_id, heartbeat_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (tenant_id) DO UPDATE
        SET instance_id = EXCLUDED.instance_id, heartbeat_at = NOW()
      `,
      [tenantId, instanceId]
    );
    return true;
  }
  const result = await pool.query(
    `
    INSERT INTO whatsapp_instance_locks (tenant_id, instance_id, heartbeat_at)
    VALUES ($1, $2, NOW())
    ON CONFLICT (tenant_id) DO UPDATE
      SET instance_id = EXCLUDED.instance_id, heartbeat_at = NOW()
      WHERE whatsapp_instance_locks.instance_id = EXCLUDED.instance_id
         OR whatsapp_instance_locks.heartbeat_at < NOW() - INTERVAL '45 seconds'
    RETURNING instance_id
    `,
    [tenantId, instanceId]
  );
  return result.rows[0]?.instance_id === instanceId;
}

export async function heartbeatWhatsAppLock(tenantId, instanceId) {
  const pool = await getPool();
  if (!pool || !tenantId || !instanceId) return;
  await pool.query(
    `UPDATE whatsapp_instance_locks SET heartbeat_at = NOW()
     WHERE tenant_id = $1 AND instance_id = $2`,
    [tenantId, instanceId]
  );
}

export async function releaseWhatsAppLock(tenantId, instanceId) {
  const pool = await getPool();
  if (!pool || !tenantId || !instanceId) return;
  await pool.query(
    `DELETE FROM whatsapp_instance_locks WHERE tenant_id = $1 AND instance_id = $2`,
    [tenantId, instanceId]
  );
}

export async function clearStaleWhatsAppLocks({ hostname = null, maxAgeSeconds = 20 } = {}) {
  const pool = await getPool();
  if (!pool) return 0;
  const stale = await pool.query(
    `DELETE FROM whatsapp_instance_locks WHERE heartbeat_at < NOW() - ($1::int * INTERVAL '1 second')`,
    [Math.max(5, Number(maxAgeSeconds) || 20)]
  );
  let hostGone = 0;
  if (hostname) {
    const dropped = await pool.query(
      `DELETE FROM whatsapp_instance_locks WHERE instance_id LIKE $1`,
      [`${hostname}:%`]
    );
    hostGone = dropped.rowCount || 0;
  }
  return (stale.rowCount || 0) + hostGone;
}

export async function claimHostRuntime(hostname, instanceId, pid) {
  const pool = await getPool();
  if (!pool || !hostname) return true;
  await pool.query(
    `DELETE FROM bot_host_locks WHERE heartbeat_at < NOW() - INTERVAL '20 seconds'`
  );
  const result = await pool.query(
    `
    INSERT INTO bot_host_locks (host, instance_id, pid, heartbeat_at)
    VALUES ($1, $2, $3, NOW())
    ON CONFLICT (host) DO UPDATE
      SET instance_id = EXCLUDED.instance_id,
          pid = EXCLUDED.pid,
          heartbeat_at = NOW()
      WHERE bot_host_locks.instance_id = EXCLUDED.instance_id
         OR bot_host_locks.heartbeat_at < NOW() - INTERVAL '20 seconds'
    RETURNING instance_id, pid
    `,
    [hostname, instanceId, pid]
  );
  const row = result.rows[0];
  if (row?.instance_id === instanceId) return true;
  console.warn(
    `⏸️ Another Node process already owns WhatsApp on host ${hostname} (pid ${row?.pid || 'unknown'}). Skipping sockets here.`
  );
  return false;
}

export async function heartbeatHostRuntime(hostname, instanceId) {
  const pool = await getPool();
  if (!pool || !hostname || !instanceId) return;
  await pool.query(
    `UPDATE bot_host_locks SET heartbeat_at = NOW() WHERE host = $1 AND instance_id = $2`,
    [hostname, instanceId]
  );
}

export async function releaseHostRuntime(hostname, instanceId) {
  const pool = await getPool();
  if (!pool || !hostname || !instanceId) return;
  await pool.query(`DELETE FROM bot_host_locks WHERE host = $1 AND instance_id = $2`, [
    hostname,
    instanceId,
  ]);
}

export async function baileysAuthRemove(id, tenantId = null) {
  const pool = await getPool();
  if (!pool) return false;
  await pool.query(`DELETE FROM baileys_auth WHERE id = $1 AND tenant_id IS NOT DISTINCT FROM $2::uuid`, [
    id,
    tenantId,
  ]);
  return true;
}

export async function baileysAuthClearAll(tenantId = null) {
  const pool = await getPool();
  if (!pool) return false;
  if (tenantId) {
    await pool.query(`DELETE FROM baileys_auth WHERE tenant_id = $1`, [tenantId]);
  } else {
    await pool.query(`DELETE FROM baileys_auth`);
  }
  return true;
}

function whatsappStatusLabel(row) {
  if (!row) return 'pending_activation';
  if (row.is_platform || row.whatsapp_enabled === true) return 'activated';
  return 'pending_activation';
}

export function isWhatsAppEnabled(tenant) {
  if (!tenant) return false;
  if (tenant.is_platform) return true;
  return tenant.whatsapp_enabled === true;
}

export function canLinkWhatsApp(tenant) {
  return Boolean(tenant) && isTenantPlanActive(tenant) && isWhatsAppEnabled(tenant);
}

export function pendingWhatsAppQrPayload(extra = {}) {
  return {
    connectionStatus: 'pending_activation',
    qrDataUrl: null,
    hasQr: false,
    connected: false,
    scanning: false,
    pendingActivation: true,
    whatsapp_enabled: false,
    displayStatus: 'Pending admin activation',
    error: 'WhatsApp QR is pending admin activation.',
    ...extra,
  };
}

function publicTenant(row) {
  if (!row) return null;
  const gemini = decryptSecret(row.gemini_api_key);
  const groq = decryptSecret(row.groq_api_key);
  return {
    id: row.id,
    email: row.email || '',
    phone: row.phone || '',
    business_name: row.business_name,
    business_type: row.business_type,
    business_category: row.business_category || 'general',
    token_quota: row.token_quota,
    tokens_used: row.tokens_used,
    message_quota: Number(row.message_quota) || 1000,
    messages_used: Number(row.messages_used) || 0,
    is_platform: row.is_platform,
    is_active: row.is_active !== false,
    whatsapp_enabled: row.is_platform ? true : row.whatsapp_enabled === true,
    whatsapp_status: whatsappStatusLabel(row),
    bulk_enabled: row.bulk_enabled === true,
    whatsapp_fetch_enabled: row.whatsapp_fetch_enabled === true,
    bot_mute_enabled: row.bot_mute_enabled === true,
    reminders_enabled: row.reminders_enabled === true,
    setup_ai_enabled: row.setup_ai_enabled === true,
    leads_enabled: row.leads_enabled === true,
    country: row.country || 'IN',
    dial_code: row.dial_code || '+91',
    timezone: row.timezone || 'Asia/Kolkata',
    requested_plan: normalizePlanPackage(row.requested_plan),
    ...bulkSettingsFromRow(row),
    quota_reset_at: row.quota_reset_at || null,
    plan_expires_at: row.plan_expires_at || null,
    linked_whatsapp: row.linked_whatsapp || null,
    created_at: row.created_at,
    business_description: row.business_description || '',
    knowledge_text: row.knowledge_text || '',
    knowledge_file_path: row.knowledge_file_path || null,
    alert_phone: row.alert_phone || '',
    ai_provider: row.ai_provider || 'deepseek',
    ai_model: row.ai_model || '',
    has_gemini_key: Boolean(gemini),
    has_groq_key: Boolean(groq),
    has_custom_api_key: Boolean(decryptSecret(row.custom_api_key)),
    gemini_api_key_masked: maskSecret(gemini),
    groq_api_key_masked: maskSecret(groq),
    custom_api_key_masked: maskSecret(decryptSecret(row.custom_api_key)),
    provider_keys: publicProviderKeyStatus(row),
    quick_replies: normalizeQuickReplies(row.quick_replies, row.business_category),
  };
}

function parseProviderKeyMap(raw) {
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      obj = {};
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  return obj;
}

export function getTenantProviderKeys(row) {
  const stored = parseProviderKeyMap(row?.ai_provider_keys);
  const keys = {};
  for (const p of TENANT_KEY_PROVIDERS) {
    keys[p.id] = decryptSecret(stored[p.id]) || null;
  }
  if (!keys.gemini) keys.gemini = decryptSecret(row?.gemini_api_key) || null;
  if (!keys.groq) keys.groq = decryptSecret(row?.groq_api_key) || null;
  const preferred = normalizeAiProvider(row?.ai_provider);
  const custom = decryptSecret(row?.custom_api_key);
  if (custom && preferred !== 'master' && !keys[preferred]) {
    keys[preferred] = custom;
  }
  return keys;
}

function publicProviderKeyStatus(row) {
  const keys = getTenantProviderKeys(row);
  const out = {};
  for (const p of TENANT_KEY_PROVIDERS) {
    const value = keys[p.id];
    out[p.id] = {
      id: p.id,
      label: p.label,
      hasKey: Boolean(value),
      masked: maskSecret(value),
    };
  }
  return out;
}

export function getTenantSecrets(row) {
  if (!row) {
    return {
      geminiApiKey: null,
      groqApiKey: null,
      customApiKey: null,
      providerKeys: {
        deepseek: null,
        groq: null,
        gemini: null,
        anthropic: null,
      },
    };
  }
  const providerKeys = getTenantProviderKeys(row);
  return {
    geminiApiKey: providerKeys.gemini,
    groqApiKey: providerKeys.groq,
    customApiKey: decryptSecret(row.custom_api_key),
    providerKeys,
  };
}

export async function createTenant({
  email,
  phone,
  password,
  businessName,
  businessType = 'it_services',
  businessCategory = null,
  geminiApiKey = null,
  groqApiKey = null,
  tokenQuota = 50000,
  isPlatform = false,
  country = null,
  timezone = null,
  plan = 'trial',
}) {
  const pool = await getPool();
  if (!pool) throw new Error('Database is not configured');

  const name = String(businessName || '').trim();
  if (!name) throw new Error('Business name is required.');
  if (!String(password || '') || String(password).length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }

  const geo = resolveCountry(country);
  const tz = String(timezone || geo.timezone).trim() || geo.timezone;
  const phoneNorm = assertValidPhone(phone, geo);
  const emailNorm = normalizeOptionalEmail(email);
  const category = normalizeBusinessCategory(
    businessCategory || (businessType === 'real_estate' ? 'real_estate' : 'general')
  );
  const type = businessTypeFromCategory(category);
  const requestedPlan = normalizePlanPackage(plan);

  const result = await pool.query(
    `
    INSERT INTO tenants
      (email, phone, password_hash, business_name, business_type, business_category, gemini_api_key, groq_api_key, token_quota, is_platform, is_active, whatsapp_enabled, bulk_enabled, whatsapp_fetch_enabled, bot_mute_enabled, reminders_enabled, setup_ai_enabled, leads_enabled, country, dial_code, timezone, requested_plan, quota_reset_at, plan_expires_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, TRUE, $11, FALSE, FALSE, $12, FALSE, $13, $14, $15, $16, $17, $18, NOW(), $19)
    RETURNING *;
    `,
    [
      emailNorm,
      phoneNorm,
      hashPassword(password),
      name,
      type,
      category,
      encryptSecret(geminiApiKey),
      encryptSecret(groqApiKey),
      Number(tokenQuota) || 50000,
      Boolean(isPlatform),
      Boolean(isPlatform),
      Boolean(isPlatform),
      Boolean(isPlatform),
      Boolean(isPlatform),
      geo.code,
      geo.dial,
      tz,
      requestedPlan,
      Boolean(isPlatform) ? null : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    ]
  );
  return publicTenant(result.rows[0]);
}

export async function authenticateTenant(identifier, password) {
  const pool = await getPool();
  if (!pool) return null;
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  const email = raw.toLowerCase();
  const phone = raw.replace(/\D/g, '');
  const result = await pool.query(
    `
    SELECT * FROM tenants
    WHERE (email IS NOT NULL AND email <> '' AND lower(email) = $1)
       OR ($2 <> '' AND (phone = $2 OR right(regexp_replace(phone, '\\D', '', 'g'), 10) = right($2, 10)))
    LIMIT 1
    `,
    [email, phone]
  );
  const row = result.rows[0];
  if (!row || !verifyPassword(password, row.password_hash)) return null;
  if (row.is_active === false) return null;
  return { public: publicTenant(row), row };
}

export async function getTenantById(id) {
  const pool = await getPool();
  if (!pool || !id) return null;
  const result = await pool.query(`SELECT * FROM tenants WHERE id = $1 LIMIT 1`, [id]);
  return result.rows[0] || null;
}

export async function getPublicTenantById(id) {
  return publicTenant(await getTenantById(id));
}

export async function updateTenantSettings(id, patch = {}) {
  const current = await getTenantById(id);
  if (!current) throw new Error('Tenant not found');

  const category =
    patch.business_category !== undefined || patch.businessCategory !== undefined
      ? normalizeBusinessCategory(patch.business_category ?? patch.businessCategory)
      : normalizeBusinessCategory(
          current.business_category ||
            (current.business_type === 'real_estate' ? 'real_estate' : 'general')
        );
  const businessType = businessTypeFromCategory(category);

  const countryPatch = patch.country !== undefined || patch.country_code !== undefined
    ? resolveCountry(patch.country ?? patch.country_code)
    : resolveCountry(current.country);
  const timezonePatch =
    patch.timezone !== undefined
      ? String(patch.timezone || countryPatch.timezone).trim() || countryPatch.timezone
      : patch.country !== undefined || patch.country_code !== undefined
        ? countryPatch.timezone
        : current.timezone || countryPatch.timezone;
  const phoneCtx = {
    ...countryPatch,
    timezone: timezonePatch,
    dial: current.dial_code && patch.country === undefined ? current.dial_code : countryPatch.dial,
    dialDigits: String(
      (patch.country !== undefined ? countryPatch.dial : current.dial_code || countryPatch.dial) || '+91'
    ).replace(/\D/g, ''),
  };
  if (patch.country !== undefined || patch.country_code !== undefined) {
    phoneCtx.dial = countryPatch.dial;
    phoneCtx.dialDigits = countryPatch.dialDigits;
  }

  const phone =
    patch.phone !== undefined
      ? assertValidPhone(patch.phone, phoneCtx)
      : current.phone;
  const email =
    patch.email !== undefined ? normalizeOptionalEmail(patch.email) : current.email;

  const geminiIncoming = patch.geminiApiKey ?? patch.gemini_api_key;
  const groqIncoming = patch.groqApiKey ?? patch.groq_api_key;
  let gemini =
    geminiIncoming === undefined ||
    isUnchangedSecret(geminiIncoming, maskSecret(decryptSecret(current.gemini_api_key)))
      ? current.gemini_api_key
      : encryptSecret(geminiIncoming);
  let groq =
    groqIncoming === undefined ||
    isUnchangedSecret(groqIncoming, maskSecret(decryptSecret(current.groq_api_key)))
      ? current.groq_api_key
      : encryptSecret(groqIncoming);

  const businessName =
    patch.businessName || patch.business_name || current.business_name;

  const alertPhone =
    patch.alertPhone !== undefined || patch.alert_phone !== undefined
      ? String(patch.alertPhone ?? patch.alert_phone ?? '').trim()
      : current.alert_phone;

  const aiProvider =
    patch.ai_provider !== undefined || patch.aiProvider !== undefined
      ? String(patch.ai_provider ?? patch.aiProvider ?? 'deepseek').toLowerCase()
      : current.ai_provider || 'deepseek';
  const aiModel =
    patch.ai_model !== undefined || patch.aiModel !== undefined
      ? String(patch.ai_model ?? patch.aiModel ?? '').trim() || null
      : current.ai_model;

  let customKey = current.custom_api_key;
  if (patch.custom_api_key !== undefined || patch.customApiKey !== undefined) {
    const next = patch.custom_api_key ?? patch.customApiKey;
    const masked = maskSecret(decryptSecret(current.custom_api_key));
    if (!isUnchangedSecret(next, masked)) customKey = encryptSecret(next);
  }

  const currentKeyMap = parseProviderKeyMap(current.ai_provider_keys);
  const nextKeyMap = { ...currentKeyMap };
  const incomingKeys = patch.provider_keys || patch.providerKeys || {};
  const clearKeys = Array.isArray(patch.clear_provider_keys)
    ? patch.clear_provider_keys
    : Array.isArray(patch.clearProviderKeys)
      ? patch.clearProviderKeys
      : [];
  for (const p of TENANT_KEY_PROVIDERS) {
    const id = p.id;
    if (clearKeys.map(String).includes(id) || incomingKeys[id] === '__clear__') {
      nextKeyMap[id] = null;
      continue;
    }
    if (incomingKeys[id] === undefined) continue;
    const masked = maskSecret(decryptSecret(currentKeyMap[id]) || (id === 'gemini' ? decryptSecret(current.gemini_api_key) : id === 'groq' ? decryptSecret(current.groq_api_key) : null));
    if (isUnchangedSecret(incomingKeys[id], masked)) continue;
    nextKeyMap[id] = encryptSecret(incomingKeys[id]);
  }
  if (aiProvider !== 'master' && customKey !== current.custom_api_key) {
    nextKeyMap[aiProvider] = customKey;
  }
  if (clearKeys.includes('gemini') || incomingKeys.gemini === '__clear__') gemini = null;
  else if (nextKeyMap.gemini) gemini = nextKeyMap.gemini;
  if (clearKeys.includes('groq') || incomingKeys.groq === '__clear__') groq = null;
  else if (nextKeyMap.groq) groq = nextKeyMap.groq;

  const quickReplies =
    patch.quick_replies !== undefined || patch.quickReplies !== undefined
      ? normalizeQuickReplies(patch.quick_replies ?? patch.quickReplies, category)
      : normalizeQuickReplies(current.quick_replies, category);

  const pool = await getPool();
  const result = await pool.query(
    `
    UPDATE tenants
    SET business_name = $2,
        business_type = $3,
        business_category = $4,
        phone = $5,
        email = $6,
        gemini_api_key = $7,
        groq_api_key = $8,
        alert_phone = $9,
        ai_provider = $10,
        ai_model = $11,
        custom_api_key = $12,
        quick_replies = $13::jsonb,
        ai_provider_keys = $14::jsonb,
        country = $15,
        dial_code = $16,
        timezone = $17
    WHERE id = $1
    RETURNING *;
    `,
    [
      id,
      businessName,
      businessType,
      category,
      phone,
      email,
      gemini,
      groq,
      alertPhone || null,
      aiProvider || 'deepseek',
      aiModel,
      customKey,
      JSON.stringify(quickReplies),
      JSON.stringify(nextKeyMap),
      phoneCtx.code,
      phoneCtx.dial,
      timezonePatch,
    ]
  );
  return publicTenant(result.rows[0]);
}

const MAX_KNOWLEDGE_CHARS = 80_000;

export async function updateTenantKnowledge(id, patch = {}) {
  const current = await getTenantById(id);
  if (!current) throw new Error('Tenant not found');

  const businessDescription =
    patch.businessDescription !== undefined || patch.business_description !== undefined
      ? String(patch.businessDescription ?? patch.business_description ?? '').slice(0, 20_000)
      : current.business_description;

  let knowledgeText = current.knowledge_text;
  if (patch.knowledgeText !== undefined || patch.knowledge_text !== undefined) {
    knowledgeText = String(patch.knowledgeText ?? patch.knowledge_text ?? '').slice(
      0,
      MAX_KNOWLEDGE_CHARS
    );
  }

  const knowledgeFilePath =
    patch.knowledgeFilePath !== undefined || patch.knowledge_file_path !== undefined
      ? patch.knowledgeFilePath ?? patch.knowledge_file_path ?? null
      : current.knowledge_file_path;

  const pool = await getPool();
  const result = await pool.query(
    `
    UPDATE tenants
    SET business_description = $2,
        knowledge_text = $3,
        knowledge_file_path = $4
    WHERE id = $1
    RETURNING *;
    `,
    [id, businessDescription || null, knowledgeText || null, knowledgeFilePath || null]
  );
  return publicTenant(result.rows[0]);
}

export async function setTenantLinkedWhatsapp(tenantId, jid) {
  const pool = await getPool();
  if (!pool || !tenantId) return null;
  await pool.query(`UPDATE tenants SET linked_whatsapp = $2 WHERE id = $1`, [
    tenantId,
    jid || null,
  ]);
}

export async function listTenantsAdmin() {
  const pool = await getPool();
  if (!pool) return [];
  let result;
  try {
    result = await pool.query(`
    SELECT
      t.*,
      COALESCE(u.prompt_tokens, 0)::int AS prompt_tokens,
      COALESCE(u.reply_tokens, 0)::int AS reply_tokens,
      COALESCE(u.total_tokens, 0)::int AS usage_total_tokens,
      COALESCE(u.calls, 0)::int AS usage_calls,
      u.last_used_at
    FROM tenants t
    LEFT JOIN (
      SELECT
        tenant_id,
        SUM(prompt_token_count)::int AS prompt_tokens,
        SUM(candidates_token_count)::int AS reply_tokens,
        SUM(total_token_count)::int AS total_tokens,
        COUNT(*)::int AS calls,
        MAX(created_at) AS last_used_at
      FROM token_usage
      GROUP BY tenant_id
    ) u ON u.tenant_id = t.id
    ORDER BY t.created_at DESC
  `);
  } catch (err) {
    console.error('listTenantsAdmin query failed:', err);
    throw err;
  }

  return result.rows.map((row) => {
    let gemini = null;
    let groq = null;
    let custom = null;
    try {
      gemini = decryptSecret(row.gemini_api_key);
    } catch {
      gemini = null;
    }
    try {
      groq = decryptSecret(row.groq_api_key);
    } catch {
      groq = null;
    }
    try {
      custom = decryptSecret(row.custom_api_key);
    } catch {
      custom = null;
    }
    const quota = Number(row.token_quota) || 0;
    const usedCounter = Number(row.tokens_used) || 0;
    const burned = Number(row.usage_total_tokens) || 0;
    return {
      id: row.id,
      email: row.email,
      phone: row.phone || '',
      business_name: row.business_name,
      business_type: row.business_type,
      business_category: row.business_category || 'general',
      is_platform: row.is_platform,
      is_active: row.is_active !== false,
      whatsapp_enabled: row.is_platform ? true : row.whatsapp_enabled === true,
      whatsapp_status: whatsappStatusLabel(row),
      bulk_enabled: row.bulk_enabled === true,
      whatsapp_fetch_enabled: row.whatsapp_fetch_enabled === true,
      bot_mute_enabled: row.bot_mute_enabled === true,
      reminders_enabled: row.reminders_enabled === true,
      setup_ai_enabled: row.setup_ai_enabled === true,
      leads_enabled: row.leads_enabled === true,
      country: row.country || 'IN',
      dial_code: row.dial_code || '+91',
      timezone: row.timezone || 'Asia/Kolkata',
      requested_plan: normalizePlanPackage(row.requested_plan),
      ...bulkSettingsFromRow(row),
      quota_reset_at: row.quota_reset_at || null,
      plan_expires_at: row.plan_expires_at || null,
      linked_whatsapp: row.linked_whatsapp || null,
      created_at: row.created_at,
      token_quota: quota,
      tokens_used: usedCounter,
      remaining: Math.max(0, quota - usedCounter),
      message_quota: Number(row.message_quota) || 1000,
      messages_used: Number(row.messages_used) || 0,
      messages_remaining: Math.max(
        0,
        (Number(row.message_quota) || 1000) - (Number(row.messages_used) || 0)
      ),
      api_key_type: Object.values(getTenantProviderKeys(row)).some(Boolean) ? 'BYOK' : 'MASTER',
      has_gemini_key: Boolean(gemini),
      has_groq_key: Boolean(groq),
      has_custom_api_key: Boolean(custom),
      custom_api_key_masked: maskSecret(custom),
      provider_keys: publicProviderKeyStatus(row),
      ai_provider: row.ai_provider || 'deepseek',
      ai_model: row.ai_model || '',
      prompt_tokens: row.prompt_tokens || 0,
      reply_tokens: row.reply_tokens || 0,
      total_tokens: burned,
      usage_calls: row.usage_calls || 0,
      last_used_at: row.last_used_at,
    };
  });
}

function parseTimestamp(value) {
  if (value === null || value === '') return null;
  if (value === undefined) return undefined;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid date');
  return date.toISOString();
}

export const BULK_WARM_DAILY_MAX = 50;
export const BULK_COLD_DAILY_MAX = 20;

function clampInt(value, min, max, fallback) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function bulkSettingsFromRow(row = {}) {
  const start = clampInt(row?.bulk_window_start_hour, 0, 23, 10);
  let end = clampInt(row?.bulk_window_end_hour, 1, 24, 18);
  if (end <= start) end = Math.min(24, start + 1);
  return {
    warm_daily_limit: clampInt(row?.warm_daily_limit, 0, BULK_WARM_DAILY_MAX, 45),
    cold_daily_limit: clampInt(row?.cold_daily_limit, 0, BULK_COLD_DAILY_MAX, 10),
    bulk_window_start_hour: start,
    bulk_window_end_hour: end,
    bulk_cooldown_days: clampInt(row?.bulk_cooldown_days, 0, 365, 7),
  };
}

export function isTenantPlanActive(tenant) {
  if (!tenant) return false;
  if (tenant.is_active === false) return false;
  if (!tenant.plan_expires_at) return true;
  const expires = new Date(tenant.plan_expires_at).getTime();
  if (!Number.isFinite(expires)) return true;
  return Date.now() <= expires;
}

export async function adminUpdateTenant(id, patch = {}) {
  const current = await getTenantById(id);
  if (!current) throw new Error('Tenant not found');
  const pool = await getPool();

  const quota =
    patch.token_quota !== undefined && patch.token_quota !== null && patch.token_quota !== ''
      ? Math.max(0, Number(patch.token_quota))
      : current.token_quota;
  const used =
    patch.tokens_used !== undefined && patch.tokens_used !== null && patch.tokens_used !== ''
      ? Math.max(0, Number(patch.tokens_used))
      : current.tokens_used;
  let isActive =
    patch.is_active === undefined ? current.is_active !== false : Boolean(patch.is_active);
  const messageQuota =
    patch.message_quota !== undefined && patch.message_quota !== null && patch.message_quota !== ''
      ? Math.max(0, Number(patch.message_quota))
      : current.message_quota ?? 1000;
  const messagesUsed =
    patch.messages_used !== undefined && patch.messages_used !== null && patch.messages_used !== ''
      ? Math.max(0, Number(patch.messages_used))
      : current.messages_used ?? 0;

  let planExpiresAt = current.plan_expires_at
    ? new Date(current.plan_expires_at).toISOString()
    : null;
  if (patch.plan_expires_at !== undefined) {
    planExpiresAt = parseTimestamp(patch.plan_expires_at);
  }
  const renewDays = Number(patch.renew_days);
  if (Number.isFinite(renewDays) && renewDays > 0) {
    const base = Math.max(Date.now(), new Date(planExpiresAt || 0).getTime() || 0);
    planExpiresAt = new Date(base + renewDays * 24 * 60 * 60 * 1000).toISOString();
    isActive = true;
  }

  let quotaResetAt = current.quota_reset_at
    ? new Date(current.quota_reset_at).toISOString()
    : new Date().toISOString();
  if (patch.quota_reset_at !== undefined) {
    quotaResetAt = parseTimestamp(patch.quota_reset_at) || new Date().toISOString();
  }

  const aiProvider =
    patch.ai_provider !== undefined
      ? String(patch.ai_provider || 'deepseek').toLowerCase()
      : current.ai_provider || 'deepseek';
  const aiModel =
    patch.ai_model !== undefined ? String(patch.ai_model || '').trim() || null : current.ai_model;
  let customKey = current.custom_api_key;
  if (patch.custom_api_key !== undefined) {
    const masked = maskSecret(decryptSecret(current.custom_api_key));
    if (!isUnchangedSecret(patch.custom_api_key, masked)) {
      customKey = encryptSecret(patch.custom_api_key);
    }
  }
  const nextKeyMap = { ...parseProviderKeyMap(current.ai_provider_keys) };
  if (aiProvider !== 'master' && customKey !== current.custom_api_key) {
    nextKeyMap[aiProvider] = customKey;
  }

  const whatsappEnabled = current.is_platform
    ? true
    : patch.whatsapp_enabled === undefined
      ? current.whatsapp_enabled === true
      : Boolean(patch.whatsapp_enabled);

  const bulkEnabled =
    patch.bulk_enabled === undefined
      ? current.bulk_enabled === true
      : Boolean(patch.bulk_enabled);

  const whatsappFetchEnabled =
    patch.whatsapp_fetch_enabled === undefined
      ? current.whatsapp_fetch_enabled === true
      : Boolean(patch.whatsapp_fetch_enabled);

  const botMuteEnabled =
    patch.bot_mute_enabled === undefined
      ? current.bot_mute_enabled === true
      : Boolean(patch.bot_mute_enabled);

  const remindersEnabled =
    patch.reminders_enabled === undefined
      ? current.reminders_enabled === true
      : Boolean(patch.reminders_enabled);

  const setupAiEnabled =
    patch.setup_ai_enabled === undefined
      ? current.setup_ai_enabled === true
      : Boolean(patch.setup_ai_enabled);

  const leadsEnabled =
    patch.leads_enabled === undefined
      ? current.leads_enabled === true
      : Boolean(patch.leads_enabled);

  const countryResolved =
    patch.country !== undefined
      ? resolveCountry(patch.country)
      : resolveCountry(current.country);
  const dialCode =
    patch.country !== undefined
      ? countryResolved.dial
      : current.dial_code || countryResolved.dial;
  const timezoneValue =
    patch.timezone !== undefined
      ? String(patch.timezone || countryResolved.timezone).trim() || countryResolved.timezone
      : patch.country !== undefined
        ? countryResolved.timezone
        : current.timezone || countryResolved.timezone;

  const bulkCurrent = bulkSettingsFromRow(current);
  const planRaw = patch.plan ?? patch.requested_plan;
  if (planRaw !== undefined && planRaw !== null && planRaw !== '' &&
      !['trial', 'starter', 'growth', 'business'].includes(String(planRaw).trim().toLowerCase())) {
    throw new Error('Plan must be trial, growth, or business.');
  }
  const requestedPlan =
    planRaw !== undefined && planRaw !== null && planRaw !== ''
      ? normalizePlanPackage(planRaw)
      : normalizePlanPackage(current.requested_plan);
  const bulkNext = bulkSettingsFromRow({
    warm_daily_limit: patch.warm_daily_limit ?? bulkCurrent.warm_daily_limit,
    cold_daily_limit: patch.cold_daily_limit ?? bulkCurrent.cold_daily_limit,
    bulk_window_start_hour: patch.bulk_window_start_hour ?? bulkCurrent.bulk_window_start_hour,
    bulk_window_end_hour: patch.bulk_window_end_hour ?? bulkCurrent.bulk_window_end_hour,
    bulk_cooldown_days: patch.bulk_cooldown_days ?? bulkCurrent.bulk_cooldown_days,
  });

  const result = await pool.query(
    `
    UPDATE tenants
    SET token_quota = $2,
        tokens_used = $3,
        is_active = $4,
        message_quota = $5,
        messages_used = $6,
        plan_expires_at = $7,
        quota_reset_at = $8,
        ai_provider = $9,
        ai_model = $10,
        custom_api_key = $11,
        whatsapp_enabled = $12,
        bulk_enabled = $13,
        whatsapp_fetch_enabled = $14,
        bot_mute_enabled = $15,
        reminders_enabled = $16,
        ai_provider_keys = $17::jsonb,
        setup_ai_enabled = $18,
        leads_enabled = $19,
        country = $20,
        dial_code = $21,
        timezone = $22,
        warm_daily_limit = $23,
        cold_daily_limit = $24,
        bulk_window_start_hour = $25,
        bulk_window_end_hour = $26,
        bulk_cooldown_days = $27,
        requested_plan = $28
    WHERE id = $1
    RETURNING *;
    `,
    [
      id,
      quota,
      used,
      isActive,
      messageQuota,
      messagesUsed,
      planExpiresAt,
      quotaResetAt,
      aiProvider,
      aiModel,
      customKey,
      whatsappEnabled,
      bulkEnabled,
      whatsappFetchEnabled,
      botMuteEnabled,
      remindersEnabled,
      JSON.stringify(nextKeyMap),
      setupAiEnabled,
      leadsEnabled,
      countryResolved.code,
      dialCode,
      timezoneValue,
      bulkNext.warm_daily_limit,
      bulkNext.cold_daily_limit,
      bulkNext.bulk_window_start_hour,
      bulkNext.bulk_window_end_hour,
      bulkNext.bulk_cooldown_days,
      requestedPlan,
    ]
  );
  return publicTenant(result.rows[0]);
}

export function isBulkEnabled(tenant) {
  return Boolean(tenant) && tenant.bulk_enabled === true;
}

export function isBotMuteEnabled(tenant) {
  return Boolean(tenant) && tenant.bot_mute_enabled === true;
}

export function isSetupAiEnabled(tenant) {
  return Boolean(tenant) && tenant.setup_ai_enabled === true;
}

export function isLeadsEnabled(tenant) {
  return Boolean(tenant) && tenant.leads_enabled === true;
}

export function isRemindersEnabled(tenant) {
  return Boolean(tenant) && tenant.reminders_enabled === true && tenant.is_active !== false;
}

export async function setTenantWhatsAppEnabled(id, enabled) {
  return adminUpdateTenant(id, { whatsapp_enabled: Boolean(enabled) });
}

export async function setTenantBulkEnabled(id, enabled) {
  return adminUpdateTenant(id, { bulk_enabled: Boolean(enabled) });
}

export async function setTenantWhatsappFetchEnabled(id, enabled) {
  return adminUpdateTenant(id, { whatsapp_fetch_enabled: Boolean(enabled) });
}

export async function setTenantBotMuteEnabled(id, enabled) {
  return adminUpdateTenant(id, { bot_mute_enabled: Boolean(enabled) });
}

export async function setTenantRemindersEnabled(id, enabled) {
  return adminUpdateTenant(id, { reminders_enabled: Boolean(enabled) });
}

export async function setTenantSetupAiEnabled(id, enabled) {
  return adminUpdateTenant(id, { setup_ai_enabled: Boolean(enabled) });
}

export async function setTenantLeadsEnabled(id, enabled) {
  return adminUpdateTenant(id, { leads_enabled: Boolean(enabled) });
}

export async function deleteTenant(id) {
  const current = await getTenantById(id);
  if (!current) throw new Error('Tenant not found');
  if (current.is_platform) {
    throw new Error('The platform tenant cannot be deleted.');
  }

  const pool = await getPool();
  if (!pool) throw new Error('Database is not configured');

  for (const sql of [
    `DELETE FROM reminder_payments WHERE tenant_id = $1`,
    `DELETE FROM reminder_send_logs WHERE tenant_id = $1`,
    `DELETE FROM reminder_cycles WHERE tenant_id = $1`,
    `DELETE FROM reminder_accounts WHERE tenant_id = $1`,
    `DELETE FROM tenant_outbound_locks WHERE tenant_id = $1`,
    `DELETE FROM tenant_muted_contacts WHERE tenant_id = $1`,
    `DELETE FROM bulk_campaign_recipients WHERE tenant_id = $1`,
    `DELETE FROM bulk_campaigns WHERE tenant_id = $1`,
    `DELETE FROM tenant_leads WHERE tenant_id = $1`,
    `DELETE FROM message_logs WHERE tenant_id = $1`,
    `DELETE FROM token_usage WHERE tenant_id = $1`,
    `DELETE FROM baileys_auth WHERE tenant_id = $1`,
  ]) {
    try {
      await pool.query(sql, [id]);
    } catch (err) {
      console.warn('deleteTenant related cleanup skipped:', err?.message || err);
    }
  }
  await pool.query(`DELETE FROM tenants WHERE id = $1`, [id]);

  return { ok: true, id, business_name: current.business_name };
}

export async function expireOverduePlans() {
  const pool = await getPool();
  if (!pool) return [];
  const result = await pool.query(`
    UPDATE tenants
    SET is_active = FALSE
    WHERE is_active = TRUE
      AND COALESCE(is_platform, FALSE) = FALSE
      AND plan_expires_at IS NOT NULL
      AND plan_expires_at < NOW()
    RETURNING id, email, business_name, plan_expires_at
  `);
  return result.rows;
}

export async function resetDueMonthlyQuotas() {
  const pool = await getPool();
  if (!pool) return [];
  const result = await pool.query(`
    UPDATE tenants
    SET messages_used = 0,
        tokens_used = 0,
        quota_reset_at = NOW()
    WHERE is_active = TRUE
      AND COALESCE(quota_reset_at, created_at, NOW()) <= NOW() - INTERVAL '30 days'
      AND (plan_expires_at IS NULL OR plan_expires_at > NOW())
    RETURNING id, email, business_name, quota_reset_at
  `);
  return result.rows;
}

export class MessageQuotaExceededError extends Error {
  constructor(quota, used) {
    super(
      'Your monthly message quota has been exhausted. Please contact support to upgrade your plan.'
    );
    this.name = 'MessageQuotaExceededError';
    this.quota = quota;
    this.used = used;
  }
}

export function isMessageQuotaExceeded(tenant) {
  if (!tenant?.id) return false;
  const used = Number(tenant.messages_used) || 0;
  const quota = Number(tenant.message_quota);
  if (!Number.isFinite(quota)) return false;
  return used >= quota;
}

export const BULK_TERMINAL_STATUSES = ['completed', 'stopped', 'failed', 'interrupted', 'cancelled'];
export const BULK_RESUMABLE_STATUSES = [
  'queued',
  'waiting_next_day',
  'waiting_window',
  'paused_quota',
  'paused_disconnected',
  'paused_failures',
  'paused',
];
const BULK_PENDING_ROW_STATUSES = ['pending', 'queued', 'deferred_daily_cap'];

export function sanitizeBulkError(err) {
  const raw = err == null ? '' : err instanceof Error ? err.message : String(err);
  return String(raw)
    .split('\n')[0]
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function publicBulkRecipient(r) {
  return {
    phone: r.phone,
    name: r.name || '',
    bucket: r.bucket || 'cold',
    status: r.status,
    error: r.error || null,
    at: r.sent_at || r.updated_at,
  };
}

function publicCampaignRow(row, recipients = [], breakdown = null) {
  if (!row) return null;
  const total = Number(row.total) || 0;
  const sent = Number(row.sent) || 0;
  const failed = Number(row.failed) || 0;
  const cancelled = Number(row.cancelled) || 0;
  const skipped = Number(row.skipped) || 0;
  return {
    id: row.id,
    tenantId: row.tenant_id,
    status: row.status,
    message: row.summary || '',
    templatePreview: row.template_preview || '',
    total,
    sent,
    failed,
    cancelled,
    skipped,
    remaining: breakdown ? breakdown.pending : Math.max(0, total - sent - failed - cancelled - skipped),
    warmTotal: Number(row.warm_total) || 0,
    coldTotal: Number(row.cold_total) || 0,
    pauseReason: row.pause_reason || null,
    nextRunAt: row.next_run_at || null,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    breakdown,
    results: recipients.map(publicBulkRecipient),
  };
}

export async function recoverBulkCampaignsOnBoot() {
  const pool = await getPool();
  if (!pool) return { campaigns: 0, recipients: 0 };
  const rows = await pool.query(
    `
    UPDATE bulk_campaign_recipients r
    SET status = 'pending', updated_at = NOW()
    FROM bulk_campaigns c
    WHERE r.campaign_id = c.id
      AND r.status = 'sending'
      AND c.status <> ALL($1::text[])
    `,
    [BULK_TERMINAL_STATUSES]
  );
  const campaigns = await pool.query(
    `
    UPDATE bulk_campaigns
    SET status = 'queued',
        next_run_at = NOW(),
        summary = 'Resuming after server restart…'
    WHERE status = 'running'
    `
  );
  return { campaigns: campaigns.rowCount || 0, recipients: rows.rowCount || 0 };
}

export async function createBulkCampaign({ tenantId, summary, template, recipients = [] }) {
  const pool = await getPool();
  if (!pool || !tenantId) throw new Error('Database is not configured');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const created = await client.query(
      `
      INSERT INTO bulk_campaigns
        (tenant_id, status, summary, template, template_preview, total, sent, failed, cancelled, next_run_at)
      VALUES ($1, 'queued', $2, $3, $4, $5, 0, 0, 0, NOW())
      RETURNING *;
      `,
      [
        tenantId,
        summary || 'Queued…',
        String(template || ''),
        String(template || '').slice(0, 240),
        recipients.length,
      ]
    );
    const campaign = created.rows[0];
    if (recipients.length) {
      await client.query(
        `
        INSERT INTO bulk_campaign_recipients
          (campaign_id, tenant_id, phone, name, status, error, bucket, position)
        SELECT $1, $2, x.phone, x.name, x.status, x.error, x.bucket, x.position
        FROM unnest($3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::int[])
          AS x(phone, name, status, error, bucket, position)
        `,
        [
          campaign.id,
          tenantId,
          recipients.map((r) => r.phone),
          recipients.map((r) => r.name || ''),
          recipients.map((r) => r.status || 'pending'),
          recipients.map((r) => r.error || null),
          recipients.map((r) => (r.bucket === 'warm' ? 'warm' : 'cold')),
          recipients.map((_, i) => i + 1),
        ]
      );
    }
    await client.query('COMMIT');
    await refreshBulkCampaignCounts(campaign.id);
    return getBulkCampaign(campaign.id);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function refreshBulkCampaignCounts(campaignId) {
  const pool = await getPool();
  if (!pool || !campaignId) return null;
  const result = await pool.query(
    `
    WITH c AS (
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'sent')::int AS sent,
        COUNT(*) FILTER (WHERE status = 'failed')::int AS failed,
        COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
        COUNT(*) FILTER (WHERE status LIKE 'skipped%')::int AS skipped,
        COUNT(*) FILTER (WHERE bucket = 'warm' AND status NOT LIKE 'skipped%')::int AS warm_total,
        COUNT(*) FILTER (WHERE bucket = 'cold' AND status NOT LIKE 'skipped%')::int AS cold_total
      FROM bulk_campaign_recipients
      WHERE campaign_id = $1
    )
    UPDATE bulk_campaigns b
    SET total = c.total,
        sent = c.sent,
        failed = c.failed,
        cancelled = c.cancelled,
        skipped = c.skipped,
        warm_total = c.warm_total,
        cold_total = c.cold_total
    FROM c
    WHERE b.id = $1
    RETURNING b.*
    `,
    [campaignId]
  );
  return result.rows[0] || null;
}

export async function getBulkCampaignBreakdown(campaignId) {
  const pool = await getPool();
  const empty = () => ({ pending: 0, sending: 0, sent: 0, failed: 0, skipped: 0, cancelled: 0 });
  const out = { warm: empty(), cold: empty(), pending: 0 };
  if (!pool || !campaignId) return out;
  const result = await pool.query(
    `
    SELECT bucket, status, COUNT(*)::int AS n
    FROM bulk_campaign_recipients
    WHERE campaign_id = $1
    GROUP BY bucket, status
    `,
    [campaignId]
  );
  for (const row of result.rows) {
    const bucket = row.bucket === 'warm' ? out.warm : out.cold;
    const status = BULK_PENDING_ROW_STATUSES.includes(row.status)
      ? 'pending'
      : String(row.status).startsWith('skipped')
        ? 'skipped'
        : row.status;
    if (bucket[status] === undefined) bucket[status] = 0;
    bucket[status] += row.n;
    if (status === 'pending' || status === 'sending') out.pending += row.n;
  }
  return out;
}

export async function getBulkCampaign(campaignId, { withResults = 0 } = {}) {
  const pool = await getPool();
  if (!pool || !campaignId) return null;
  const result = await pool.query(`SELECT * FROM bulk_campaigns WHERE id = $1`, [campaignId]);
  const row = result.rows[0];
  if (!row) return null;
  const breakdown = await getBulkCampaignBreakdown(row.id);
  const recents = withResults ? await listBulkCampaignRecentResults(row.id, withResults) : [];
  return publicCampaignRow(row, recents, breakdown);
}

export async function getOpenBulkCampaignRow(tenantId) {
  const pool = await getPool();
  if (!pool || !tenantId) return null;
  const result = await pool.query(
    `
    SELECT * FROM bulk_campaigns
    WHERE tenant_id = $1 AND status <> ALL($2::text[])
    ORDER BY started_at DESC
    LIMIT 1
    `,
    [tenantId, BULK_TERMINAL_STATUSES]
  );
  return result.rows[0] || null;
}

export async function getLatestBulkCampaignRow(tenantId) {
  const pool = await getPool();
  if (!pool || !tenantId) return null;
  const result = await pool.query(
    `SELECT * FROM bulk_campaigns WHERE tenant_id = $1 ORDER BY started_at DESC LIMIT 1`,
    [tenantId]
  );
  return result.rows[0] || null;
}

export async function listBulkCampaignRecentResults(campaignId, limit = 200) {
  const pool = await getPool();
  if (!pool || !campaignId) return [];
  const result = await pool.query(
    `
    SELECT * FROM bulk_campaign_recipients
    WHERE campaign_id = $1 AND status <> ALL($2::text[])
    ORDER BY updated_at DESC, id DESC
    LIMIT $3
    `,
    [campaignId, BULK_PENDING_ROW_STATUSES, Math.min(Number(limit) || 200, 1000)]
  );
  return result.rows;
}

/** Atomically move a resumable (or stale running) campaign to running. */
export async function claimBulkCampaign(campaignId) {
  const pool = await getPool();
  if (!pool || !campaignId) return null;
  const result = await pool.query(
    `
    UPDATE bulk_campaigns
    SET status = 'running',
        heartbeat_at = NOW(),
        pause_reason = NULL,
        next_run_at = NULL,
        finished_at = NULL
    WHERE id = $1
      AND (
        status = ANY($2::text[])
        OR (status = 'running' AND (heartbeat_at IS NULL OR heartbeat_at < NOW() - INTERVAL '5 minutes'))
      )
    RETURNING *
    `,
    [campaignId, BULK_RESUMABLE_STATUSES]
  );
  return result.rows[0] || null;
}

export async function setBulkCampaignState(
  campaignId,
  { status, summary = null, nextRunAt = null, pauseReason = null, finished = false } = {}
) {
  const pool = await getPool();
  if (!pool || !campaignId) return null;
  const result = await pool.query(
    `
    UPDATE bulk_campaigns
    SET status = $2,
        summary = COALESCE($3, summary),
        next_run_at = $4,
        pause_reason = $5,
        heartbeat_at = NOW(),
        finished_at = CASE WHEN $6 THEN COALESCE(finished_at, NOW()) ELSE NULL END
    WHERE id = $1
    RETURNING *
    `,
    [campaignId, status, summary, nextRunAt, pauseReason, Boolean(finished)]
  );
  return result.rows[0] || null;
}

export async function touchBulkCampaign(campaignId, summary = null) {
  const pool = await getPool();
  if (!pool || !campaignId) return;
  await pool.query(
    `UPDATE bulk_campaigns SET heartbeat_at = NOW(), summary = COALESCE($2, summary) WHERE id = $1`,
    [campaignId, summary]
  );
}

/** Warm rows always come before cold rows; within a bucket, upload order. */
export async function nextPendingBulkRecipient(campaignId) {
  const pool = await getPool();
  if (!pool || !campaignId) return null;
  const result = await pool.query(
    `
    SELECT * FROM bulk_campaign_recipients
    WHERE campaign_id = $1 AND status = ANY($2::text[])
    ORDER BY CASE WHEN bucket = 'warm' THEN 0 ELSE 1 END, position NULLS LAST, id
    LIMIT 1
    `,
    [campaignId, BULK_PENDING_ROW_STATUSES]
  );
  return result.rows[0] || null;
}

export async function updateBulkRecipient(recipientId, { status, error = null, sent = false } = {}) {
  const pool = await getPool();
  if (!pool || !recipientId) return;
  await pool.query(
    `
    UPDATE bulk_campaign_recipients
    SET status = $2,
        error = $3,
        sent_at = CASE WHEN $4 THEN NOW() ELSE sent_at END,
        updated_at = NOW()
    WHERE id = $1
    `,
    [recipientId, status, error ? sanitizeBulkError(error) : null, Boolean(sent)]
  );
}

export async function cancelPendingBulkRecipients(campaignId, reason = 'Stopped by user') {
  const pool = await getPool();
  if (!pool || !campaignId) return 0;
  const result = await pool.query(
    `
    UPDATE bulk_campaign_recipients
    SET status = 'cancelled', error = $2, updated_at = NOW()
    WHERE campaign_id = $1 AND status = ANY($3::text[])
    `,
    [campaignId, sanitizeBulkError(reason), [...BULK_PENDING_ROW_STATUSES, 'sending']]
  );
  return result.rowCount || 0;
}

export function bulkDailyUsage(row, today) {
  const same = row?.bulk_counter_date && String(row.bulk_counter_date) === String(today);
  return {
    warm: same ? Number(row.warm_sent_today) || 0 : 0,
    cold: same ? Number(row.cold_sent_today) || 0 : 0,
  };
}

export async function incrementBulkDailyUsage(tenantId, bucket, today) {
  const pool = await getPool();
  if (!pool || !tenantId) return null;
  const warm = bucket === 'warm' ? 1 : 0;
  const cold = bucket === 'warm' ? 0 : 1;
  const result = await pool.query(
    `
    UPDATE tenants
    SET warm_sent_today = CASE WHEN bulk_counter_date = $2 THEN warm_sent_today ELSE 0 END + $3,
        cold_sent_today = CASE WHEN bulk_counter_date = $2 THEN cold_sent_today ELSE 0 END + $4,
        bulk_counter_date = $2
    WHERE id = $1
    RETURNING warm_sent_today, cold_sent_today, bulk_counter_date
    `,
    [tenantId, String(today), warm, cold]
  );
  return result.rows[0] || null;
}

export async function listRecentBulkSentPhones(tenantId, days) {
  const pool = await getPool();
  const n = Math.max(0, Number(days) || 0);
  if (!pool || !tenantId || !n) return [];
  const result = await pool.query(
    `
    SELECT DISTINCT phone
    FROM bulk_campaign_recipients
    WHERE tenant_id = $1
      AND status = 'sent'
      AND COALESCE(sent_at, updated_at) > NOW() - ($2::int * INTERVAL '1 day')
    `,
    [tenantId, n]
  );
  return result.rows.map((r) => r.phone);
}

/** Local history only (no live WhatsApp calls): handled chats, leads and reminder customers. */
export async function listTenantWarmPhoneSources(tenantId) {
  const pool = await getPool();
  if (!pool || !tenantId) return { chats: [], leads: [], accounts: [] };
  const [chats, leads, accounts] = await Promise.all([
    pool.query(
      `
      SELECT DISTINCT COALESCE(NULLIF(phone, ''), NULLIF(split_part(jid, '@', 1), '')) AS phone
      FROM message_logs
      WHERE tenant_id = $1
        AND COALESCE(source, '') NOT IN ('bulk', 'bulk_failed', 'reminder')
        AND (COALESCE(phone, '') <> '' OR COALESCE(jid, '') <> '')
      `,
      [tenantId]
    ),
    pool.query(
      `SELECT DISTINCT customer_phone AS phone FROM tenant_leads WHERE tenant_id = $1 AND COALESCE(customer_phone, '') <> ''`,
      [tenantId]
    ),
    pool
      .query(`SELECT DISTINCT phone FROM reminder_accounts WHERE tenant_id = $1 AND COALESCE(phone, '') <> ''`, [
        tenantId,
      ])
      .catch(() => ({ rows: [] })),
  ]);
  return {
    chats: chats.rows.map((r) => r.phone).filter(Boolean),
    leads: leads.rows.map((r) => r.phone).filter(Boolean),
    accounts: accounts.rows.map((r) => r.phone).filter(Boolean),
  };
}

export async function listDueBulkCampaigns({ limit = 50 } = {}) {
  const pool = await getPool();
  if (!pool) return [];
  const result = await pool.query(
    `
    SELECT * FROM bulk_campaigns
    WHERE (status = ANY($1::text[]) AND (next_run_at IS NULL OR next_run_at <= NOW()))
       OR (status = 'running' AND (heartbeat_at IS NULL OR heartbeat_at < NOW() - INTERVAL '5 minutes'))
    ORDER BY started_at ASC
    LIMIT $2
    `,
    [BULK_RESUMABLE_STATUSES, Math.min(Number(limit) || 50, 200)]
  );
  return result.rows;
}

export async function listBulkCampaigns(tenantId, { limit = 20, rowsPerCampaign = 200 } = {}) {
  const pool = await getPool();
  if (!pool || !tenantId) return [];
  const campaigns = await pool.query(
    `
    SELECT * FROM bulk_campaigns
    WHERE tenant_id = $1
    ORDER BY started_at DESC
    LIMIT $2
    `,
    [tenantId, Math.min(Number(limit) || 20, 50)]
  );
  if (!campaigns.rows.length) return [];
  const ids = campaigns.rows.map((r) => r.id);
  const recips = await pool.query(
    `
    SELECT * FROM (
      SELECT r.*,
        ROW_NUMBER() OVER (
          PARTITION BY campaign_id
          ORDER BY CASE WHEN status = ANY($3::text[]) THEN 1 ELSE 0 END, updated_at DESC, id DESC
        ) AS rn
      FROM bulk_campaign_recipients r
      WHERE campaign_id = ANY($1::uuid[])
    ) x
    WHERE rn <= $2
    ORDER BY campaign_id, rn
    `,
    [ids, Math.min(Number(rowsPerCampaign) || 200, 1000), BULK_PENDING_ROW_STATUSES]
  );
  const byCampaign = new Map();
  for (const row of recips.rows) {
    const list = byCampaign.get(row.campaign_id) || [];
    list.push(row);
    byCampaign.set(row.campaign_id, list);
  }
  return campaigns.rows.map((row) => publicCampaignRow(row, byCampaign.get(row.id) || []));
}

export async function logBulkMessageOutcome({
  tenantId,
  phone = null,
  jid = null,
  ok = true,
} = {}) {
  const pool = await getPool();
  if (!pool || !tenantId) return null;
  await pool.query(
    `
    INSERT INTO message_logs (tenant_id, jid, phone, direction, source)
    VALUES ($1, $2, $3, 'out', $4)
    `,
    [tenantId, jid, phone || phoneFromJid(jid), ok ? 'bulk' : 'bulk_failed']
  );
  return true;
}

export async function recordTenantMessage({
  tenantId,
  jid = null,
  source = 'whatsapp',
} = {}) {
  const pool = await getPool();
  if (!pool || !tenantId) return null;

  await pool.query(
    `
    INSERT INTO message_logs (tenant_id, jid, phone, direction, source)
    VALUES ($1, $2, $3, 'turn', $4)
    `,
    [tenantId, jid, phoneFromJid(jid), source]
  );

  const result = await pool.query(
    `
    UPDATE tenants
    SET messages_used = COALESCE(messages_used, 0) + 1
    WHERE id = $1
    RETURNING messages_used, message_quota;
    `,
    [tenantId]
  );
  return result.rows[0] || null;
}

export async function incrementTenantTokens(tenantId, amount) {
  const pool = await getPool();
  if (!pool || !tenantId) return null;
  const add = Math.max(0, Number(amount) || 0);
  const result = await pool.query(
    `
    UPDATE tenants
    SET tokens_used = tokens_used + $2
    WHERE id = $1
    RETURNING tokens_used, token_quota;
    `,
    [tenantId, add]
  );
  return result.rows[0] || null;
}

export async function insertTenantLead({
  tenantId,
  customerPhone = null,
  customerName = null,
  leadDetails = null,
}) {
  const pool = await getPool();
  if (!pool || !tenantId) return null;
  const result = await pool.query(
    `
    INSERT INTO tenant_leads (tenant_id, customer_phone, customer_name, lead_details)
    VALUES ($1, $2, $3, $4::jsonb)
    RETURNING *;
    `,
    [
      tenantId,
      customerPhone ? String(customerPhone).trim() : null,
      customerName ? String(customerName).trim() : null,
      JSON.stringify(leadDetails || {}),
    ]
  );
  return result.rows[0] || null;
}

export async function listTenantRecentChatPhones(tenantId, { limit = 2000 } = {}) {
  const pool = await getPool();
  if (!pool || !tenantId) return [];
  const result = await pool.query(
    `
    SELECT
      COALESCE(NULLIF(phone, ''), split_part(jid, '@', 1)) AS phone,
      MAX(created_at) AS last_at
    FROM message_logs
    WHERE tenant_id = $1
      AND (
        COALESCE(NULLIF(phone, ''), '') <> ''
        OR COALESCE(NULLIF(jid, ''), '') <> ''
      )
    GROUP BY 1
    ORDER BY MAX(created_at) DESC
    LIMIT $2
    `,
    [tenantId, Math.min(Number(limit) || 2000, 5000)]
  );
  return result.rows;
}

export function normalizeMutedPhone(raw, countryOrTenant, options = {}) {
  return normalizePhoneForCountry(raw, countryOrTenant || tenantPhoneContext(countryOrTenant), options);
}

function mutedPhoneVariants(raw, countryOrTenant) {
  const ctx = countryOrTenant || tenantPhoneContext(countryOrTenant);
  const variants = new Set(phoneVariantsForCountry(raw, ctx));
  const stored = normalizeStoredPhone(raw, ctx);
  if (stored) for (const v of phoneVariantsForCountry(`+${stored}`, ctx)) variants.add(v);
  return [...variants];
}

/** Set of every stored/legacy variant of the tenant's Bot Off numbers. */
export async function loadTenantMutedPhoneSet(tenantId, countryOrTenant) {
  const ctx = countryOrTenant || (await getTenantById(tenantId));
  const muted = await listTenantMutedContacts(tenantId);
  const set = new Set();
  for (const row of muted) {
    for (const v of mutedPhoneVariants(row.phone, ctx)) set.add(v);
  }
  return set;
}

export async function listTenantMutedContacts(tenantId) {
  const pool = await getPool();
  if (!pool || !tenantId) return [];
  const result = await pool.query(
    `
    SELECT phone, name, created_at
    FROM tenant_muted_contacts
    WHERE tenant_id = $1
    ORDER BY created_at DESC
    `,
    [tenantId]
  );
  return result.rows;
}

export async function isTenantPhoneMuted(tenantId, rawPhone, countryOrTenant) {
  const pool = await getPool();
  const ctx = countryOrTenant || (tenantId ? await getTenantById(tenantId) : null);
  const variants = mutedPhoneVariants(rawPhone, ctx);
  if (!pool || !tenantId || !variants.length) return false;
  const result = await pool.query(
    `
    SELECT 1
    FROM tenant_muted_contacts
    WHERE tenant_id = $1
      AND phone = ANY($2::text[])
    LIMIT 1
    `,
    [tenantId, variants]
  );
  return Boolean(result.rows[0]);
}

export async function upsertTenantMutedContacts(tenantId, entries = []) {
  const pool = await getPool();
  if (!pool || !tenantId) throw new Error('Database is not configured');
  const ctx = await getTenantById(tenantId);
  const added = [];
  const skipped = [];
  const seen = new Set();
  for (const entry of Array.isArray(entries) ? entries : []) {
    const raw = typeof entry === 'string' ? entry : entry?.phone;
    const phone = normalizeMutedPhone(raw, ctx);
    const name = String(typeof entry === 'object' && entry ? entry.name || entry.label || '' : '').trim() || null;
    if (!phone) {
      skipped.push(String(raw || '').trim());
      continue;
    }
    if (seen.has(phone)) continue;
    seen.add(phone);
    await pool.query(
      `
      INSERT INTO tenant_muted_contacts (tenant_id, phone, name)
      VALUES ($1, $2, $3)
      ON CONFLICT (tenant_id, phone)
      DO UPDATE SET name = COALESCE(EXCLUDED.name, tenant_muted_contacts.name)
      `,
      [tenantId, phone, name]
    );
    added.push({ phone, name });
  }
  return { added, skipped };
}

export async function removeTenantMutedContact(tenantId, rawPhone) {
  const pool = await getPool();
  const ctx = await getTenantById(tenantId);
  const variants = mutedPhoneVariants(rawPhone, ctx);
  if (!pool || !tenantId || !variants.length) return false;
  const result = await pool.query(
    `
    DELETE FROM tenant_muted_contacts
    WHERE tenant_id = $1
      AND phone = ANY($2::text[])
    RETURNING phone
    `,
    [tenantId, variants]
  );
  return Boolean(result.rows[0]);
}

export async function listTenantMutedSuggestions(tenantId) {
  const ctx = await getTenantById(tenantId);
  const muted = await listTenantMutedContacts(tenantId);
  const mutedSet = new Set();
  for (const row of muted) {
    for (const variant of mutedPhoneVariants(row.phone, ctx)) mutedSet.add(variant);
  }
  const [chats, leads] = await Promise.all([
    listTenantRecentChatPhones(tenantId, { limit: 400 }),
    listTenantLeads(tenantId, { limit: 200 }),
  ]);
  const map = new Map();
  for (const lead of leads) {
    const phone = normalizeMutedPhone(lead.customer_phone, ctx);
    if (!phone || mutedSet.has(phone)) continue;
    map.set(phone, {
      phone,
      name: String(lead.customer_name || '').trim(),
      source: 'lead',
    });
  }
  for (const chat of chats) {
    const phone = normalizeMutedPhone(chat.phone, ctx, { assumeInternational: true });
    if (!phone || mutedSet.has(phone) || map.has(phone)) continue;
    map.set(phone, { phone, name: '', source: 'chat' });
  }
  return [...map.values()];
}

export async function listTenantLeads(tenantId, { limit = 200 } = {}) {
  const pool = await getPool();
  if (!pool || !tenantId) return [];
  const result = await pool.query(
    `
    SELECT id, tenant_id, customer_phone, customer_name, lead_details, created_at
    FROM tenant_leads
    WHERE tenant_id = $1
    ORDER BY created_at DESC
    LIMIT $2
    `,
    [tenantId, Math.min(Number(limit) || 200, 2000)]
  );
  return result.rows;
}

export async function findRecentTenantLead({ tenantId, customerPhone, withinHours = 6 }) {
  const pool = await getPool();
  if (!pool || !tenantId || !customerPhone) return null;
  const result = await pool.query(
    `
    SELECT * FROM tenant_leads
    WHERE tenant_id = $1
      AND customer_phone = $2
      AND created_at > NOW() - ($3::int * INTERVAL '1 hour')
    ORDER BY created_at DESC
    LIMIT 1
    `,
    [tenantId, String(customerPhone).trim(), Number(withinHours) || 6]
  );
  return result.rows[0] || null;
}

export async function syncPlatformTenantDemoMode(profileId) {
  const pool = await getPool();
  if (!pool) return null;
  const vilasa = String(profileId || '') === 'vilasa';
  const result = await pool.query(
    `
    UPDATE tenants
    SET business_type = $1,
        business_category = $2
    WHERE is_platform = TRUE
    RETURNING id, business_name, business_type, business_category
    `,
    [vilasa ? 'real_estate' : 'it_services', vilasa ? 'real_estate' : 'it_software']
  );
  return result.rows[0] || null;
}

export async function ensurePlatformTenant() {
  const pool = await getPool();
  if (!pool) return null;
  const existing = await pool.query(
    `SELECT * FROM tenants WHERE is_platform = TRUE ORDER BY created_at ASC LIMIT 1`
  );
  if (existing.rows[0]) {
    await pool.query(
      `UPDATE baileys_auth SET tenant_id = $1 WHERE tenant_id IS NULL`,
      [existing.rows[0].id]
    );
    return publicTenant(existing.rows[0]);
  }

  const email = (process.env.PLATFORM_TENANT_EMAIL || 'platform@gsaisolutions.online').toLowerCase();
  const password = process.env.PLATFORM_TENANT_PASSWORD || 'change-me-platform';
  const created = await createTenant({
    email,
    phone: process.env.PLATFORM_TENANT_PHONE || '910000000000',
    password,
    businessName: process.env.PLATFORM_BUSINESS_NAME || 'GS AI Platform',
    businessType: 'it_services',
    businessCategory: 'it_software',
    tokenQuota: Number(process.env.PLATFORM_TOKEN_QUOTA) || 1000000,
    isPlatform: true,
  });
  console.log(`🏢 Platform tenant ready: ${created.email}`);
  return created;
}

function moneyAmount(value, { allowZero = false } = {}) {
  const n = Math.round(Number(value) * 100) / 100;
  if (!Number.isFinite(n) || n < 0) throw new Error('Enter a valid amount.');
  if (!allowZero && n <= 0) throw new Error('Amount must be greater than zero.');
  return n;
}

function parseSchedule(input = {}) {
  const kind = String(input.schedule_kind || input.scheduleKind || '').trim();
  if (kind === 'interval_days' || (!kind && (input.interval_days || input.intervalDays))) {
    const interval = Math.max(1, Math.min(90, Number(input.interval_days || input.intervalDays) || 0));
    if (!interval) throw new Error('interval_days must be between 1 and 90.');
    return { schedule_kind: 'interval_days', day_of_month: null, interval_days: interval };
  }
  const day = Number(input.day_of_month || input.dayOfMonth);
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    throw new Error('Provide day_of_month (1–31) or interval_days.');
  }
  return { schedule_kind: 'day_of_month', day_of_month: day, interval_days: null };
}

async function insertReminderCycle(client, {
  tenantId,
  account,
  totalAmount,
  periodStart = null,
  periodEnd = null,
  dueDate,
}) {
  const total = moneyAmount(totalAmount, { allowZero: true });
  const nextAt = account.is_active === false
    ? null
    : computeInitialRemindAt(account, dueDate);
  const result = await client.query(
    `
    INSERT INTO reminder_cycles (
      tenant_id, account_id, period_start, period_end, due_date,
      total_amount, remaining_amount, status, next_remind_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $6, 'pending', $7)
    RETURNING *
    `,
    [tenantId, account.id, periodStart, periodEnd, dueDate, total, nextAt]
  );
  return result.rows[0];
}

export async function acquireTenantOutboundLock(tenantId, kind, { ttlMs = 120_000, owner } = {}) {
  const pool = await getPool();
  if (!pool || !tenantId) return null;
  const lockOwner = owner || `${kind}:${process.pid}:${Date.now()}`;
  const result = await pool.query(
    `
    INSERT INTO tenant_outbound_locks (tenant_id, owner, kind, locked_at, expires_at)
    VALUES ($1, $2, $3, NOW(), NOW() + ($4::int * INTERVAL '1 millisecond'))
    ON CONFLICT (tenant_id) DO UPDATE
      SET owner = EXCLUDED.owner,
          kind = EXCLUDED.kind,
          locked_at = NOW(),
          expires_at = EXCLUDED.expires_at
      WHERE tenant_outbound_locks.expires_at < NOW()
    RETURNING *
    `,
    [tenantId, lockOwner, kind, ttlMs]
  );
  return result.rows[0] || null;
}

export async function renewTenantOutboundLock(tenantId, owner, { ttlMs = 120_000 } = {}) {
  const pool = await getPool();
  if (!pool || !tenantId || !owner) return false;
  const result = await pool.query(
    `
    UPDATE tenant_outbound_locks
    SET expires_at = NOW() + ($3::int * INTERVAL '1 millisecond')
    WHERE tenant_id = $1 AND owner = $2
    RETURNING tenant_id
    `,
    [tenantId, owner, ttlMs]
  );
  return Boolean(result.rows[0]);
}

export async function releaseTenantOutboundLock(tenantId, owner) {
  const pool = await getPool();
  if (!pool || !tenantId) return;
  if (owner) {
    await pool.query(
      `DELETE FROM tenant_outbound_locks WHERE tenant_id = $1 AND owner = $2`,
      [tenantId, owner]
    );
  } else {
    await pool.query(`DELETE FROM tenant_outbound_locks WHERE tenant_id = $1`, [tenantId]);
  }
}

export async function createReminderAccount(tenantId, input = {}) {
  const pool = await getPool();
  if (!pool || !tenantId) throw new Error('Database is not configured');
  const tenant = await getTenantById(tenantId);
  const name = String(input.name || '').trim();
  const phone = normalizeMutedPhone(input.phone, tenant);
  if (!name) throw new Error('Customer name is required.');
  if (!phone) throw new Error('Enter a valid phone number.');
  const accountType = String(input.account_type || input.accountType || '').trim();
  if (!['recurring', 'udhaar'].includes(accountType)) {
    throw new Error('account_type must be recurring or udhaar.');
  }
  const schedule = parseSchedule(input);
  const installment = moneyAmount(
    input.installment_amount ?? input.installmentAmount ?? input.amount ?? 0,
    { allowZero: accountType === 'udhaar' }
  );
  const opening = moneyAmount(
    input.opening_amount ?? input.openingAmount ?? input.amount ?? installment,
    { allowZero: false }
  );
  const template = String(input.template || DEFAULT_REMINDER_TEMPLATE).trim() || DEFAULT_REMINDER_TEMPLATE;
  const maxCap = Math.min(60, Math.max(0, Number(input.max_reminders_per_cycle ?? input.maxRemindersPerCycle ?? 8)));
  const skipIfMuted = input.skip_if_muted !== false && input.skipIfMuted !== false;
  const timezone = String(input.timezone || tenant?.timezone || DEFAULT_REMINDER_TZ).trim()
    || tenant?.timezone
    || DEFAULT_REMINDER_TZ;
  const notes = String(input.notes || '').trim() || null;
  const dueDate = parseOptionalDueDate(input.due_date ?? input.dueDate);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const accRes = await client.query(
      `
      INSERT INTO reminder_accounts (
        tenant_id, name, phone, account_type, template, schedule_kind,
        day_of_month, interval_days, installment_amount, max_reminders_per_cycle,
        skip_if_muted, timezone, notes, due_date
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
      RETURNING *
      `,
      [
        tenantId,
        name,
        phone,
        accountType,
        template,
        schedule.schedule_kind,
        schedule.day_of_month,
        schedule.interval_days,
        accountType === 'recurring' ? installment : opening,
        maxCap,
        skipIfMuted,
        timezone,
        notes,
        dueDate,
      ]
    );
    const account = accRes.rows[0];
    const now = new Date();
    let cycle;
    if (accountType === 'recurring') {
      const period = currentPeriod(now, timezone);
      const due = schedule.schedule_kind === 'day_of_month'
        ? dueDateForDayOfMonth(now, timezone, schedule.day_of_month)
        : localDateString(now, timezone);
      cycle = await insertReminderCycle(client, {
        tenantId,
        account,
        totalAmount: installment,
        periodStart: period.start,
        periodEnd: period.end,
        dueDate: due,
      });
    } else {
      cycle = await insertReminderCycle(client, {
        tenantId,
        account,
        totalAmount: opening,
        dueDate: localDateString(now, timezone),
      });
    }
    await client.query('COMMIT');
    return { account, cycle };
  } catch (err) {
    await client.query('ROLLBACK');
    if (err?.code === '23505') {
      throw new Error('This phone already has a reminder account of that type.');
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function listReminderAccounts(tenantId) {
  const pool = await getPool();
  if (!pool || !tenantId) return [];
  const result = await pool.query(
    `
    SELECT a.*,
      c.id AS open_cycle_id,
      c.status AS cycle_status,
      c.total_amount AS cycle_total,
      c.remaining_amount AS cycle_remaining,
      c.due_date AS cycle_due_date,
      c.next_remind_at,
      c.reminders_sent_count,
      c.last_reminded_at,
      c.period_start,
      c.period_end,
      c.paid_at
    FROM reminder_accounts a
    LEFT JOIN LATERAL (
      SELECT *
      FROM reminder_cycles
      WHERE account_id = a.id
      ORDER BY
        CASE WHEN status IN ('pending','partial') THEN 0 ELSE 1 END,
        created_at DESC
      LIMIT 1
    ) c ON TRUE
    WHERE a.tenant_id = $1
    ORDER BY a.created_at DESC
    `,
    [tenantId]
  );
  return result.rows;
}

export async function getReminderAccount(tenantId, accountId) {
  const pool = await getPool();
  if (!pool || !tenantId || !accountId) return null;
  const result = await pool.query(
    `SELECT * FROM reminder_accounts WHERE tenant_id = $1 AND id = $2 LIMIT 1`,
    [tenantId, accountId]
  );
  return result.rows[0] || null;
}

export async function updateReminderAccount(tenantId, accountId, patch = {}) {
  const current = await getReminderAccount(tenantId, accountId);
  if (!current) throw new Error('Reminder account not found.');
  const tenant = await getTenantById(tenantId);
  const name = patch.name !== undefined ? String(patch.name || '').trim() : current.name;
  if (!name) throw new Error('Customer name is required.');
  const phone = patch.phone !== undefined ? normalizeMutedPhone(patch.phone, tenant) : current.phone;
  if (!phone) throw new Error('Enter a valid phone number.');
  const schedule = patch.schedule_kind || patch.day_of_month || patch.interval_days || patch.dayOfMonth || patch.intervalDays
    ? parseSchedule({ ...current, ...patch })
    : {
        schedule_kind: current.schedule_kind,
        day_of_month: current.day_of_month,
        interval_days: current.interval_days,
      };
  const installment = patch.installment_amount !== undefined || patch.installmentAmount !== undefined
    ? moneyAmount(patch.installment_amount ?? patch.installmentAmount, { allowZero: true })
    : Number(current.installment_amount);
  const template = patch.template !== undefined
    ? String(patch.template || '').trim() || DEFAULT_REMINDER_TEMPLATE
    : current.template;
  const maxCap = patch.max_reminders_per_cycle !== undefined || patch.maxRemindersPerCycle !== undefined
    ? Math.min(60, Math.max(0, Number(patch.max_reminders_per_cycle ?? patch.maxRemindersPerCycle)))
    : current.max_reminders_per_cycle;
  const skipIfMuted = patch.skip_if_muted !== undefined || patch.skipIfMuted !== undefined
    ? patch.skip_if_muted !== false && patch.skipIfMuted !== false
    : current.skip_if_muted;
  const timezone = patch.timezone !== undefined
    ? String(patch.timezone || tenant?.timezone || DEFAULT_REMINDER_TZ).trim()
      || tenant?.timezone
      || DEFAULT_REMINDER_TZ
    : current.timezone;
  const notes = patch.notes !== undefined ? String(patch.notes || '').trim() || null : current.notes;
  const dueDate =
    patch.due_date !== undefined || patch.dueDate !== undefined
      ? parseOptionalDueDate(patch.due_date ?? patch.dueDate)
      : current.due_date;
  const pool = await getPool();
  const result = await pool.query(
    `
    UPDATE reminder_accounts
    SET name = $3, phone = $4, template = $5, schedule_kind = $6,
        day_of_month = $7, interval_days = $8, installment_amount = $9,
        max_reminders_per_cycle = $10, skip_if_muted = $11, timezone = $12,
        notes = $13, due_date = $14, updated_at = NOW()
    WHERE tenant_id = $1 AND id = $2
    RETURNING *
    `,
    [
      tenantId,
      accountId,
      name,
      phone,
      template,
      schedule.schedule_kind,
      schedule.day_of_month,
      schedule.interval_days,
      installment,
      maxCap,
      skipIfMuted,
      timezone,
      notes,
      dueDate,
    ]
  );
  return result.rows[0];
}

export async function setReminderAccountActive(tenantId, accountId, isActive) {
  const pool = await getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const acc = await client.query(
      `
      UPDATE reminder_accounts
      SET is_active = $3, updated_at = NOW()
      WHERE tenant_id = $1 AND id = $2
      RETURNING *
      `,
      [tenantId, accountId, Boolean(isActive)]
    );
    if (!acc.rows[0]) throw new Error('Reminder account not found.');
    if (!isActive) {
      await client.query(
        `
        UPDATE reminder_cycles
        SET next_remind_at = NULL, claimed_at = NULL, claimed_by = NULL, updated_at = NOW()
        WHERE account_id = $1 AND status IN ('pending','partial')
        `,
        [accountId]
      );
    } else {
      const account = acc.rows[0];
      const open = await client.query(
        `
        SELECT * FROM reminder_cycles
        WHERE account_id = $1 AND status IN ('pending','partial')
        ORDER BY created_at DESC
        `,
        [accountId]
      );
      for (const cycle of open.rows) {
        const nextAt = computeInitialRemindAt(account, cycle.due_date);
        await client.query(
          `
          UPDATE reminder_cycles
          SET next_remind_at = $2, claimed_at = NULL, claimed_by = NULL, updated_at = NOW()
          WHERE id = $1
          `,
          [cycle.id, nextAt]
        );
      }
    }
    await client.query('COMMIT');
    return acc.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteReminderAccount(tenantId, accountId) {
  const pool = await getPool();
  const result = await pool.query(
    `DELETE FROM reminder_accounts WHERE tenant_id = $1 AND id = $2 RETURNING id`,
    [tenantId, accountId]
  );
  if (!result.rows[0]) throw new Error('Reminder account not found.');
  return { ok: true, id: accountId };
}

export async function listReminderCycles(tenantId, { accountId, limit = 50 } = {}) {
  const pool = await getPool();
  if (!pool || !tenantId) return [];
  const params = [tenantId];
  let sql = `SELECT * FROM reminder_cycles WHERE tenant_id = $1`;
  if (accountId) {
    params.push(accountId);
    sql += ` AND account_id = $2`;
  }
  params.push(Math.min(Number(limit) || 50, 200));
  sql += ` ORDER BY created_at DESC LIMIT $${params.length}`;
  const result = await pool.query(sql, params);
  return result.rows;
}

export async function getReminderCycleWithAccount(tenantId, cycleId) {
  const pool = await getPool();
  if (!pool || !cycleId) return null;
  const result = await pool.query(
    `
    SELECT c.*, to_jsonb(a.*) AS account
    FROM reminder_cycles c
    JOIN reminder_accounts a ON a.id = c.account_id
    WHERE c.id = $1 AND ($2::uuid IS NULL OR c.tenant_id = $2)
    LIMIT 1
    `,
    [cycleId, tenantId || null]
  );
  return result.rows[0] || null;
}

export async function listReminderPayments(tenantId, { accountId, cycleId, limit = 100 } = {}) {
  const pool = await getPool();
  if (!pool || !tenantId) return [];
  const params = [tenantId];
  let sql = `SELECT * FROM reminder_payments WHERE tenant_id = $1`;
  if (accountId) {
    params.push(accountId);
    sql += ` AND account_id = $${params.length}`;
  }
  if (cycleId) {
    params.push(cycleId);
    sql += ` AND cycle_id = $${params.length}`;
  }
  params.push(Math.min(Number(limit) || 100, 500));
  sql += ` ORDER BY recorded_at DESC LIMIT $${params.length}`;
  const result = await pool.query(sql, params);
  return result.rows;
}

export async function listReminderSendLogs(tenantId, { accountId, cycleId, limit = 100 } = {}) {
  const pool = await getPool();
  if (!pool || !tenantId) return [];
  const params = [tenantId];
  let sql = `SELECT * FROM reminder_send_logs WHERE tenant_id = $1`;
  if (accountId) {
    params.push(accountId);
    sql += ` AND account_id = $${params.length}`;
  }
  if (cycleId) {
    params.push(cycleId);
    sql += ` AND cycle_id = $${params.length}`;
  }
  params.push(Math.min(Number(limit) || 100, 500));
  sql += ` ORDER BY queued_at DESC LIMIT $${params.length}`;
  const result = await pool.query(sql, params);
  return result.rows;
}

export async function recordReminderPayment(tenantId, cycleId, {
  amount,
  method = null,
  note = null,
  markPaid = false,
} = {}) {
  const pool = await getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      `
      SELECT c.*, to_jsonb(a.*) AS account
      FROM reminder_cycles c
      JOIN reminder_accounts a ON a.id = c.account_id
      WHERE c.id = $1 AND c.tenant_id = $2
      FOR UPDATE OF c
      `,
      [cycleId, tenantId]
    );
    const cycle = found.rows[0];
    if (!cycle) throw new Error('Cycle not found.');
    if (!['pending', 'partial'].includes(cycle.status)) {
      throw new Error('This cycle is already closed.');
    }
    const remaining = moneyAmount(cycle.remaining_amount, { allowZero: true });
    let pay = markPaid && (amount == null || amount === '')
      ? remaining
      : moneyAmount(amount);
    if (pay > remaining) pay = remaining;
    if (pay <= 0) throw new Error('Nothing left to pay on this cycle.');
    const nextRemaining = Math.round((remaining - pay) * 100) / 100;
    const statusAfter = nextRemaining <= 0 ? 'paid' : 'partial';
    await client.query(
      `
      UPDATE reminder_cycles
      SET remaining_amount = $2,
          status = $3,
          paid_at = CASE WHEN $3 = 'paid' THEN NOW() ELSE paid_at END,
          next_remind_at = CASE WHEN $3 = 'paid' THEN NULL ELSE next_remind_at END,
          claimed_at = CASE WHEN $3 = 'paid' THEN NULL ELSE claimed_at END,
          claimed_by = CASE WHEN $3 = 'paid' THEN NULL ELSE claimed_by END,
          updated_at = NOW()
      WHERE id = $1
      `,
      [cycleId, nextRemaining, statusAfter]
    );
    const payRes = await client.query(
      `
      INSERT INTO reminder_payments (
        tenant_id, account_id, cycle_id, amount, method, note, remaining_after, status_after
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *
      `,
      [
        tenantId,
        cycle.account_id,
        cycleId,
        pay,
        method ? String(method).trim() || null : null,
        note ? String(note).trim() || null : null,
        nextRemaining,
        statusAfter,
      ]
    );
    const updated = await client.query(`SELECT * FROM reminder_cycles WHERE id = $1`, [cycleId]);
    await client.query('COMMIT');
    return { payment: payRes.rows[0], cycle: updated.rows[0] };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function topUpReminderCycle(tenantId, cycleId, amount) {
  const add = moneyAmount(amount);
  const pool = await getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      `
      SELECT c.*, a.account_type
      FROM reminder_cycles c
      JOIN reminder_accounts a ON a.id = c.account_id
      WHERE c.id = $1 AND c.tenant_id = $2
      FOR UPDATE OF c
      `,
      [cycleId, tenantId]
    );
    const cycle = found.rows[0];
    if (!cycle) throw new Error('Cycle not found.');
    if (cycle.account_type !== 'udhaar') {
      throw new Error('Top-up is only for Udhaar (balance) accounts.');
    }
    if (!['pending', 'partial'].includes(cycle.status)) {
      throw new Error('Open a new Udhaar account cycle before adding credit. This cycle is closed.');
    }
    const total = moneyAmount(cycle.total_amount, { allowZero: true }) + add;
    const remaining = moneyAmount(cycle.remaining_amount, { allowZero: true }) + add;
    const status = remaining <= 0 ? 'paid' : remaining < total ? 'partial' : 'pending';
    const result = await client.query(
      `
      UPDATE reminder_cycles
      SET total_amount = $2,
          remaining_amount = $3,
          status = $4,
          paid_at = CASE WHEN $4 = 'paid' THEN NOW() ELSE paid_at END,
          next_remind_at = CASE WHEN $4 = 'paid' THEN NULL ELSE next_remind_at END,
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
      `,
      [cycleId, total, remaining, status]
    );
    await client.query('COMMIT');
    return result.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function cancelReminderCycle(tenantId, cycleId) {
  const pool = await getPool();
  const result = await pool.query(
    `
    UPDATE reminder_cycles
    SET status = 'cancelled',
        cancelled_at = NOW(),
        next_remind_at = NULL,
        claimed_at = NULL,
        claimed_by = NULL,
        updated_at = NOW()
    WHERE id = $1 AND tenant_id = $2 AND status IN ('pending','partial')
    RETURNING *
    `,
    [cycleId, tenantId]
  );
  if (!result.rows[0]) throw new Error('Open cycle not found.');
  return result.rows[0];
}

export async function reminderSummary(tenantId) {
  const pool = await getPool();
  if (!pool || !tenantId) {
    return { accounts: 0, openCycles: 0, dueNow: 0, paidThisMonth: 0 };
  }
  const result = await pool.query(
    `
    SELECT
      (SELECT COUNT(*) FROM reminder_accounts WHERE tenant_id = $1) AS accounts,
      (SELECT COUNT(*) FROM reminder_cycles WHERE tenant_id = $1 AND status IN ('pending','partial')) AS open_cycles,
      (SELECT COUNT(*) FROM reminder_cycles
        WHERE tenant_id = $1 AND status IN ('pending','partial')
          AND next_remind_at IS NOT NULL AND next_remind_at <= NOW()) AS due_now,
      (SELECT COUNT(*) FROM reminder_cycles
        WHERE tenant_id = $1 AND status = 'paid' AND paid_at >= date_trunc('month', NOW())) AS paid_this_month
    `,
    [tenantId]
  );
  const row = result.rows[0] || {};
  return {
    accounts: Number(row.accounts) || 0,
    openCycles: Number(row.open_cycles) || 0,
    dueNow: Number(row.due_now) || 0,
    paidThisMonth: Number(row.paid_this_month) || 0,
  };
}

export async function ensureCurrentRecurringCycles() {
  const pool = await getPool();
  if (!pool) return 0;
  const accounts = await pool.query(
    `
    SELECT a.*
    FROM reminder_accounts a
    JOIN tenants t ON t.id = a.tenant_id
    WHERE a.account_type = 'recurring'
      AND a.is_active = TRUE
      AND t.is_active = TRUE
      AND t.reminders_enabled = TRUE
    `
  );
  let created = 0;
  for (const account of accounts.rows) {
    const period = currentPeriod(new Date(), account.timezone || DEFAULT_REMINDER_TZ);
    const existing = await pool.query(
      `
      SELECT id FROM reminder_cycles
      WHERE account_id = $1 AND period_start = $2
      LIMIT 1
      `,
      [account.id, period.start]
    );
    if (existing.rows[0]) continue;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const due = dueDateForDayOfMonth(new Date(), account.timezone, account.day_of_month || 1);
      await insertReminderCycle(client, {
        tenantId: account.tenant_id,
        account,
        totalAmount: account.installment_amount,
        periodStart: period.start,
        periodEnd: period.end,
        dueDate: account.schedule_kind === 'day_of_month' ? due : localDateString(new Date(), account.timezone),
      });
      await client.query('COMMIT');
      created += 1;
    } catch (err) {
      await client.query('ROLLBACK');
      if (err?.code !== '23505') {
        console.warn('recurring cycle rollover skipped:', err?.message || err);
      }
    } finally {
      client.release();
    }
  }
  return created;
}

export async function recoverStaleReminderClaims() {
  const pool = await getPool();
  if (!pool) return { logs: 0, cycles: 0 };
  const logs = await pool.query(
    `
    UPDATE reminder_send_logs
    SET status = 'skipped',
        skip_reason = 'stale_claim',
        finished_at = NOW()
    WHERE status = 'queued'
      AND queued_at < NOW() - INTERVAL '10 minutes'
    `
  );
  const cycles = await pool.query(
    `
    UPDATE reminder_cycles
    SET claimed_at = NULL, claimed_by = NULL, updated_at = NOW()
    WHERE claimed_at IS NOT NULL
      AND claimed_at < NOW() - INTERVAL '10 minutes'
    `
  );
  return { logs: logs.rowCount || 0, cycles: cycles.rowCount || 0 };
}

export async function claimDueReminderCycles({ limit = 20, workerId } = {}) {
  const pool = await getPool();
  if (!pool) return [];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const due = await client.query(
      `
      SELECT c.id
      FROM reminder_cycles c
      JOIN reminder_accounts a ON a.id = c.account_id
      JOIN tenants t ON t.id = c.tenant_id
      WHERE c.status IN ('pending', 'partial')
        AND c.next_remind_at IS NOT NULL
        AND c.next_remind_at <= NOW()
        AND c.claimed_at IS NULL
        AND a.is_active = TRUE
        AND t.is_active = TRUE
        AND t.reminders_enabled = TRUE
      ORDER BY c.next_remind_at ASC
      FOR UPDATE OF c SKIP LOCKED
      LIMIT $1
      `,
      [Math.min(Number(limit) || 20, 50)]
    );
    if (!due.rows.length) {
      await client.query('COMMIT');
      return [];
    }
    const ids = due.rows.map((r) => r.id);
    const updated = await client.query(
      `
      UPDATE reminder_cycles
      SET claimed_at = NOW(), claimed_by = $2, updated_at = NOW()
      WHERE id = ANY($1::uuid[])
      RETURNING *
      `,
      [ids, workerId || `reminder:${process.pid}`]
    );
    await client.query('COMMIT');
    return updated.rows;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function clearReminderClaim(cycleId) {
  const pool = await getPool();
  if (!pool || !cycleId) return;
  await pool.query(
    `
    UPDATE reminder_cycles
    SET claimed_at = NULL, claimed_by = NULL, updated_at = NOW()
    WHERE id = $1
    `,
    [cycleId]
  );
}

export async function setCycleNextRemindAt(cycleId, nextAt) {
  const pool = await getPool();
  await pool.query(
    `
    UPDATE reminder_cycles
    SET next_remind_at = $2, claimed_at = NULL, claimed_by = NULL, updated_at = NOW()
    WHERE id = $1
    `,
    [cycleId, nextAt]
  );
}

export async function insertReminderSendLog({
  tenantId,
  accountId,
  cycleId,
  scheduledSlot,
  status = 'queued',
  skipReason = null,
  error = null,
  messagePreview = null,
}) {
  const pool = await getPool();
  try {
    const result = await pool.query(
      `
      INSERT INTO reminder_send_logs (
        tenant_id, account_id, cycle_id, scheduled_slot, status, skip_reason, error, message_preview,
        finished_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8, CASE WHEN $5 = 'queued' THEN NULL ELSE NOW() END)
      RETURNING *
      `,
      [tenantId, accountId, cycleId, scheduledSlot, status, skipReason, error, messagePreview]
    );
    return { row: result.rows[0], inserted: true };
  } catch (err) {
    if (err?.code === '23505') return { row: null, inserted: false };
    throw err;
  }
}

export async function finishReminderSendLog(logId, { status, skipReason = null, error = null }) {
  const pool = await getPool();
  await pool.query(
    `
    UPDATE reminder_send_logs
    SET status = $2, skip_reason = $3, error = $4, finished_at = NOW()
    WHERE id = $1
    `,
    [logId, status, skipReason, error]
  );
}

export async function markReminderCycleSent(cycleId, account, now = new Date()) {
  const pool = await getPool();
  const nextAt = computeNextRemindAt(account, { now, afterSuccessfulSend: true });
  await pool.query(
    `
    UPDATE reminder_cycles
    SET reminders_sent_count = COALESCE(reminders_sent_count, 0) + 1,
        last_reminded_at = NOW(),
        next_remind_at = $2,
        claimed_at = NULL,
        claimed_by = NULL,
        updated_at = NOW()
    WHERE id = $1
    `,
    [cycleId, nextAt]
  );
}

export class QuotaExceededError extends Error {
  constructor(quota, used) {
    super(`Platform token quota reached (${used}/${quota}). Add your own Gemini API key to continue.`);
    this.name = 'QuotaExceededError';
    this.quota = quota;
    this.used = used;
  }
}

