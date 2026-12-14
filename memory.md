# PriceShock - Project Memory

## PROJECT OVERVIEW
- **Name:** PriceShock
- **Tagline:** See the bill shock before you ship the price.
- **Hackathon:** Netlify Unwrapped (Track 2: Work Tools)
- **Official Rules Audited:** https://netlify.com/unwrapped/rules
- **Submission URL:** https://www.netlify.com/unwrapped/submit/
- **Submission Fields Required:** Live public URL (`https://priceshock.netlify.app`), Track/Theme (Track 2: Work Tools), Primitives used (Netlify Database + Netlify AI Gateway), Netlify team slug (`mide27145`). **No video required.**
- **Deadline:** Tue Dec 15, 2026, 07:59 UTC (Mon Dec 14, 11:59 pm PT). **No new production deploys after cutoff.** App must remain free, no-login, and public through Dec 31.
- **Builder:** MystiqueMide (Solo)
- **Repo Path:** `/root/projects/priceshock-app` (fresh private repo `https://github.com/mystiquemide/priceshock-app`, zero boilerplate; legacy `/root/projects/priceshock` left untouched)
- **Git Identity:** `MystiqueMide <splashmediahub@gmail.com>`

## PROJECT STRUCTURE & ARCHITECTURE
- **Core (Built & Verified):** Deterministic Postgres SQL bill-shock engine (`@netlify/database`), 50-account synthetic B2B AI SaaS sample cohort + CSV upload, live hybrid-pricing simulation, shareable persisted scenarios (`/api/scenarios`), and Postgres full-text search (`tsvector`/`ts_rank`) + SQL metric distance historical backlash matcher (`backlash_query_cache`).
- **Secondary (Cached & Fallback-Safe):** 3-model Netlify AI Gateway buyer panel via Netlify AI Gateway (Anthropic `claude-haiku-4-5`, OpenAI `gpt-4o-mini`, Google Gemini `gemini-3.1-flash-lite`), cached in `buyer_panel_cache` by SHA-256 `scenario_hash` with a pre-computed default scenario result and deterministic fallback.
- **Stretch (Cut First If Behind):** Morning "Accounts at Risk" Watchlist (`/watchlist`).

## DATABASE TABLES (`@netlify/database` - Serverless Postgres)
- `cohorts` (id, name, is_synthetic, account_count, created_at)
- `accounts` (id, cohort_id, account_name, segment, seats, monthly_credits, current_mrr, compute_cost, usage_trend_pct)
- `scenarios` (id, cohort_id, name, base_fee, included_credits, overage_per_1k, grandfather_cap_pct, grandfather_months, grandfathered_account_ids, summary_json, created_at)
- `backlash_cases` (id, company, year, title, summary, mitigation_lesson, source_url, shock_signature, search_tsv)
- `buyer_panel_cache` (scenario_hash, payload_json, is_precomputed, created_at)
- `backlash_query_cache` (query_hash, payload_json, created_at)

## APIs (All Live & Verified)
- `GET /api/health` (DB health, table counts, matchingMode, AI Gateway env status)
- `GET /api/cohorts`, `POST /api/cohorts` (list & validated CSV/JSON upload)
- `POST /api/simulate` (deterministic Postgres SQL bill-shock engine)
- `POST /api/scenarios`, `GET /api/scenarios/[id]` (persist & fetch shareable scenarios)
- `POST /api/backlash-match` (Postgres `tsvector` full-text search + SQL metric distance, cached)
- `POST /api/buyer-panel` (scenario-hash cached 3-model Netlify AI Gateway AI Gateway panel + deterministic fallback)

## PRIMITIVES & CREDENTIALS STATUS
- **GitHub CLI (`gh`):** Authenticated as `mystiquemide`. Private repo: `https://github.com/mystiquemide/priceshock`.
- **Netlify MCP & CLI:** Authenticated as `Mystique Mide` (`mide27145@gmail.com`), team slug `mide27145` (`6b1f7ca79a418eee69ce0d59`).
- **Netlify Site:** `priceshock` (`a3f0109f-014a-4cc0-81c1-c261d8c56ae9`), Live Public URL: `https://priceshock.netlify.app`. (`sso_login: false` verified public HTTP 200).
- **Netlify Database:** Provisioned (`database: netlifydb`, `driver: serverless`).
- **Netlify AI Gateway:** Verified live across all 3 chat providers (`gpt-4o-mini`, `claude-haiku-4-5`, `gemini-3.1-flash-lite`). Does not expose an embeddings endpoint, so backlash matching uses Postgres full-text search + SQL metric distance honestly.

## ACTIVE WORK
- **Current Phase:** Backend accepted & neutral-review follow-ups complete. Holding Frontend Tasks 5, 6, 7, 10 pending user go-ahead.

## SESSION LOG
- **2026-12-14 05:34-06:18 UTC:** Completed Steps 1-6 and Master Forge Phases 1 & 2.
- **2026-12-14 06:26-06:48 UTC:** Built, deployed, and verified full backend (Tasks 1, 2, 3, 4, 8, 9 API) live on `https://priceshock.netlify.app` (11/11 checks passed).
- **2026-12-14 07:00 UTC:** Completed neutral-review follow-ups: removed all vector/embedding claims (described matcher honestly as Postgres full-text search + metric distance), removed unsourced stats from docs, cleaned test records from live DB, removed leftover boilerplate files, and replaced README with Judge Quickstart.
