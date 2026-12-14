-- One-time cleanup of smoke-test and review-test records before frontend build.
-- Applied automatically once by Netlify Database during production deploy.
DELETE FROM scenarios;
DELETE FROM cohorts WHERE id != 'default-synthetic-50';
DELETE FROM buyer_panel_cache WHERE is_precomputed = FALSE;
DELETE FROM backlash_query_cache;
ALTER TABLE backlash_cases DROP COLUMN IF EXISTS embedding;
