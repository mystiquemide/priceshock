-- Double-check fixes: attach cohort_id FK with ON DELETE CASCADE to cache tables
-- so 24h expired-upload purges also clean buyer_panel_cache and backlash_query_cache.

ALTER TABLE buyer_panel_cache
  ADD COLUMN IF NOT EXISTS cohort_id TEXT REFERENCES cohorts(id) ON DELETE CASCADE;

ALTER TABLE backlash_query_cache
  ADD COLUMN IF NOT EXISTS cohort_id TEXT REFERENCES cohorts(id) ON DELETE CASCADE;

UPDATE buyer_panel_cache SET cohort_id = 'default-synthetic-50' WHERE cohort_id IS NULL;
UPDATE backlash_query_cache SET cohort_id = 'default-synthetic-50' WHERE cohort_id IS NULL;
