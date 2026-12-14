-- Gap review fixes: privacy TTL, unique account key, per-IP AI rate limit table,
-- and one-time cleanup of test records + stale precomputed buyer-panel cache.

ALTER TABLE cohorts ADD COLUMN IF NOT EXISTS owner_token_hash TEXT;
ALTER TABLE cohorts ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS ai_rate_limits (
  ip_hash TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count INTEGER NOT NULL DEFAULT 0
);

-- Clean test scenarios and uploaded test cohorts (including cohort_12776d9868 and ps_dc7bad2e)
DELETE FROM scenarios;
DELETE FROM cohorts WHERE is_synthetic = FALSE OR id != 'default-synthetic-50';
DELETE FROM buyer_panel_cache;
DELETE FROM backlash_query_cache;

-- Ensure unique (cohort_id, account_name) on accounts
DELETE FROM accounts a
USING accounts b
WHERE a.id > b.id
  AND a.cohort_id = b.cohort_id
  AND a.account_name = b.account_name;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_accounts_cohort_name'
  ) THEN
    ALTER TABLE accounts ADD CONSTRAINT uq_accounts_cohort_name UNIQUE (cohort_id, account_name);
  END IF;
END $$;
