import { getDatabase } from "@netlify/database"
import {
  DEFAULT_COHORT_ID,
  DEFAULT_COHORT_NAME,
  DEFAULT_SIMULATION_PARAMS,
  PRECOMPUTED_DEFAULT_BUYER_PANEL,
  SYNTHETIC_50_ACCOUNTS,
  VERIFIED_BACKLASH_CASES,
} from "./seed-data"
import { computeScenarioHash } from "./simulation-hash"

let initPromise: Promise<void> | null = null

export async function ensureDatabaseReady(): Promise<void> {
  if (!initPromise) {
    initPromise = runDatabaseInit().catch((err) => {
      initPromise = null
      throw err
    })
  }
  return initPromise
}

async function runDatabaseInit(): Promise<void> {
  const { pool } = getDatabase()

  // 1. Ensure core Postgres tables exist
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cohorts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      is_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
      account_count INTEGER NOT NULL DEFAULT 0,
      owner_token_hash TEXT,
      expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE cohorts ADD COLUMN IF NOT EXISTS owner_token_hash TEXT;
    ALTER TABLE cohorts ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

    CREATE TABLE IF NOT EXISTS accounts (
      id SERIAL PRIMARY KEY,
      cohort_id TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
      account_name TEXT NOT NULL,
      segment TEXT NOT NULL CHECK (segment IN ('Starter', 'Growth', 'Enterprise')),
      seats INTEGER NOT NULL,
      monthly_credits INTEGER NOT NULL,
      current_mrr NUMERIC(12,2) NOT NULL,
      compute_cost NUMERIC(12,2) NOT NULL,
      usage_trend_pct NUMERIC(6,2) NOT NULL DEFAULT 0,
      CONSTRAINT uq_accounts_cohort_name UNIQUE (cohort_id, account_name)
    );

    CREATE INDEX IF NOT EXISTS idx_accounts_cohort ON accounts(cohort_id);

    CREATE TABLE IF NOT EXISTS scenarios (
      id TEXT PRIMARY KEY,
      cohort_id TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      base_fee NUMERIC(10,2) NOT NULL,
      included_credits INTEGER NOT NULL,
      overage_per_1k NUMERIC(10,4) NOT NULL,
      grandfather_cap_pct NUMERIC(6,2) NOT NULL,
      grandfather_months INTEGER NOT NULL,
      grandfathered_account_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      summary_json JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS backlash_cases (
      id TEXT PRIMARY KEY,
      company TEXT NOT NULL,
      year INTEGER NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      mitigation_lesson TEXT NOT NULL,
      source_url TEXT NOT NULL,
      shock_signature JSONB NOT NULL,
      search_tsv TSVECTOR GENERATED ALWAYS AS (
        to_tsvector(
          'english',
          coalesce(company, '') || ' ' ||
          coalesce(title, '') || ' ' ||
          coalesce(summary, '') || ' ' ||
          coalesce(mitigation_lesson, '')
        )
      ) STORED
    );

    CREATE TABLE IF NOT EXISTS buyer_panel_cache (
      scenario_hash TEXT PRIMARY KEY,
      cohort_id TEXT REFERENCES cohorts(id) ON DELETE CASCADE,
      payload_json JSONB NOT NULL,
      is_precomputed BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE buyer_panel_cache
      ADD COLUMN IF NOT EXISTS cohort_id TEXT REFERENCES cohorts(id) ON DELETE CASCADE;

    CREATE TABLE IF NOT EXISTS backlash_query_cache (
      query_hash TEXT PRIMARY KEY,
      cohort_id TEXT REFERENCES cohorts(id) ON DELETE CASCADE,
      payload_json JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE backlash_query_cache
      ADD COLUMN IF NOT EXISTS cohort_id TEXT REFERENCES cohorts(id) ON DELETE CASCADE;

    CREATE TABLE IF NOT EXISTS ai_rate_limits (
      ip_hash TEXT PRIMARY KEY,
      window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      request_count INTEGER NOT NULL DEFAULT 0
    );
  `)

  // 2. Race-free transactional seed for default 50-account synthetic cohort:
  // accounts are inserted ONLY if the cohort INSERT actually returned a row.
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const inserted = await client.query(
      `INSERT INTO cohorts (id, name, is_synthetic, account_count)
       VALUES ($1, $2, TRUE, $3)
       ON CONFLICT (id) DO NOTHING
       RETURNING id`,
      [DEFAULT_COHORT_ID, DEFAULT_COHORT_NAME, SYNTHETIC_50_ACCOUNTS.length]
    )

    if (inserted.rows.length > 0) {
      for (const acc of SYNTHETIC_50_ACCOUNTS) {
        await client.query(
          `INSERT INTO accounts
            (cohort_id, account_name, segment, seats, monthly_credits, current_mrr, compute_cost, usage_trend_pct)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (cohort_id, account_name) DO NOTHING`,
          [
            DEFAULT_COHORT_ID,
            acc.account_name,
            acc.segment,
            acc.seats,
            acc.monthly_credits,
            acc.current_mrr,
            acc.compute_cost,
            acc.usage_trend_pct,
          ]
        )
      }
    }
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK")
    throw err
  } finally {
    client.release()
  }

  // 3. Upsert the 6 verified real pricing backlash cases
  for (const item of VERIFIED_BACKLASH_CASES) {
    await pool.query(
      `INSERT INTO backlash_cases
        (id, company, year, title, summary, mitigation_lesson, source_url, shock_signature)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         company = EXCLUDED.company,
         year = EXCLUDED.year,
         title = EXCLUDED.title,
         summary = EXCLUDED.summary,
         mitigation_lesson = EXCLUDED.mitigation_lesson,
         source_url = EXCLUDED.source_url,
         shock_signature = EXCLUDED.shock_signature`,
      [
        item.id,
        item.company,
        item.year,
        item.title,
        item.summary,
        item.mitigation_lesson,
        item.source_url,
        JSON.stringify(item.shock_signature),
      ]
    )
  }

  // 4. Upsert pre-computed buyer-panel cache for the default uncapped scenario hash
  const defaultHash = computeScenarioHash(DEFAULT_SIMULATION_PARAMS)
  await pool.query(
    `INSERT INTO buyer_panel_cache (scenario_hash, cohort_id, payload_json, is_precomputed)
     VALUES ($1, $2, $3::jsonb, TRUE)
     ON CONFLICT (scenario_hash) DO UPDATE SET
       cohort_id = EXCLUDED.cohort_id,
       payload_json = EXCLUDED.payload_json,
       is_precomputed = TRUE
     WHERE buyer_panel_cache.is_precomputed = TRUE`,
    [defaultHash, DEFAULT_COHORT_ID, JSON.stringify(PRECOMPUTED_DEFAULT_BUYER_PANEL)]
  )
}
