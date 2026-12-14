# PriceShock - Engineering Task Plan

## Backend Tasks
- **Task 1:** Create Netlify site (`priceshock`), deploy `/api/health`, verify `@netlify/database` and AI Gateway configuration.
- **Task 2:** Postgres schema, race-free transactional seed for 50 synthetic accounts (`UNIQUE (cohort_id, account_name)`), 6 documented pricing backlash cases with verified public URLs, and precomputed default buyer-panel cache.
- **Task 3:** Deterministic Postgres SQL bill-shock engine (`POST /api/simulate`) returning steady-state MRR, during-window MRR, monthly and total grandfathering window cost, break-even churn, and account tiers.
- **Task 4:** Private CSV/JSON cohort upload (`POST /api/cohorts` returning `ownerToken` + 24h TTL) and saved scenario snapshots with replay check (`POST /api/scenarios`, `GET /api/scenarios/[id]` with 96-bit IDs).
- **Task 8:** Historical backlash pattern matcher (`POST /api/backlash-match`) using Postgres `tsvector` (`ts_rank`) full-text search + SQL L2 metric distance, returning `patternMatchScore`, `metricScore`, and `textScore`.
- **Task 9 (API):** Cached 3-model buyer panel (`POST /api/buyer-panel`) via Netlify AI Gateway with per-IP live rate limiting, fact-grounded cap prompts, per-persona metadata, and deterministic fallback.
- **Task 11 (Tests):** Read-only `tests/smoke.sh` and local `tests/sql-math.test.mjs`.

## Frontend Tasks
- **Task 5:** Fintech design shell, inline SVG `PriceShock` mark, clean nav and footer.
- **Task 6:** Interactive `/workspace` (sliders, presets, KPI strip leading with grandfathering cap cost, Shockline chart, sortable account matrix + grandfather toggles, CSV upload modal, Save & Share button).
- **Task 7:** Shareable `/s/[id]` scenario page (snapshot + replay badge) and landing page (`/`).
- **Task 9 (UI):** Secondary buyer-panel drawer inside `/workspace`.
