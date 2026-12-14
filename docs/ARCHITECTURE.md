# PriceShock - System Architecture

**Version:** 1.0
**Target Platform:** Netlify (Next.js 16 App Router + `@netlify/database` + Netlify AI Gateway)
**Submission Deadline:** Dec 15, 2026, 07:59 UTC (no production deploys after cutoff)

---

## 1. System Architecture (C4 Model)

### Context
PriceShock is a public, login-free web application hosted on Netlify that enables SaaS founders, Product leads, and RevOps teams to stress-test flat-seat-to-hybrid/credit pricing migrations before launch.

### Containers
1. **Next.js 16 Web App (Netlify Compute / SSR + Route Handlers):**
   - Serves the landing page (`/`), interactive War-Room workspace (`/workspace`), shareable persisted scenario views (`/s/[id]`), and stretch Morning Watchlist (`/watchlist`).
   - Exposes REST API route handlers under `/api/*`.
2. **Netlify Database (Neon-Backed Serverless Postgres via `@netlify/database`):**
   - Stores customer usage cohorts (`cohorts`, `accounts`), saved pricing scenarios (`scenarios`), verified historical SaaS pricing backlash cases (`backlash_cases`), and cached AI buyer-panel responses (`buyer_panel_cache`).
   - Executes all core bill-shock, net MRR, gross margin, break-even churn, and grandfathering math deterministically in SQL.
   - Uses Postgres Full-Text Search (`tsvector` / `ts_rank`) combined with SQL Euclidean metric distance over normalized cohort shock metrics for historical backlash matching, cached in Postgres.
3. **Netlify AI Gateway (Netlify AI Gateway Multi-Provider Proxy):**
   - Auto-injects zero-key credentials for **Anthropic** (`@anthropic-ai/sdk`), **OpenAI** (`openai`), and **Google Gemini** (`@google/genai`) after the first production Netlify deploy.
   - Routes all buyer-panel requests through no-storage routing (Netlify AI Gateway does not store prompts or outputs) pathways.
   - Strictly gated behind `buyer_panel_cache` (keyed by deterministic SHA-256 `scenario_hash`) to protect free-plan credits and guarantee sub-second repeat loads.

---

## 2. Tech Stack

| Layer | Choice | Reasoning |
|---|---|---|
| Framework | Next.js 16.2.9 (App Router, TypeScript) | Already in boilerplate, seamless Netlify support, fast SSR + API routes |
| Styling | Tailwind CSS v4 (`@theme inline`) | Fast dark-first Fintech tokens, zero runtime CSS overhead |
| Database | `@netlify/database` (Serverless Postgres) | Required Track 2 primitive; `getDatabase()` -> parameterized `sql` tagged templates |
| Search & Matching | Postgres `tsvector` full-text search + SQL Euclidean metric distance | Deterministic, zero external embedding dependency, cached in Postgres |
| AI Inference | Netlify AI Gateway (`@anthropic-ai/sdk`, `openai`, `@google/genai`) | Required Track 2 primitive; zero API keys, no-storage, parallel 3-model buyer panel |
| Icons / Charts | `lucide-react` + pure SVG/CSS tabular distribution bars | Lightweight, zero heavy chart bundle bloat, crisp Fintech aesthetic |

---

## 3. Folder Structure

```text
/root/projects/priceshock/
├── docs/
│   ├── PRD.md                    # Phase 1 Product Requirements
│   ├── ARCHITECTURE.md           # Phase 2 System Architecture & Schema
│   ├── DESIGN.md                 # Phase 2 Fintech Design System & Wireframes
│   └── TASKS.md                  # Phase 2 Ordered Build Plan with Hour Estimates & Cut Lines
├── netlify/
│   └── database/
│       └── migrations/
│           └── 0001_init.sql     # Core Postgres schema reference
├── src/
│   ├── app/
│   │   ├── layout.tsx            # Plus Jakarta Sans + JetBrains Mono, #090B0E dark shell
│   │   ├── globals.css           # Tailwind v4 @theme inline Fintech tokens
│   │   ├── page.tsx              # Landing page with live mini shock preview
│   │   ├── workspace/
│   │   │   └── page.tsx          # Core War-Room (sliders, KPI strip, account matrix, drawer)
│   │   ├── s/[id]/
│   │   │   └── page.tsx          # Shareable persisted scenario view + clone to workspace
│   │   ├── watchlist/
│   │   │   └── page.tsx          # Stretch: Daily "Accounts at Risk" morning view
│   │   └── api/
│   │       ├── health/route.ts           # DB connectivity + table counts + Gateway status
│   │       ├── cohorts/route.ts          # GET cohorts, POST CSV/JSON upload
│   │       ├── simulate/route.ts         # POST deterministic SQL bill-shock simulation
│   │       ├── scenarios/route.ts        # POST save scenario snapshot
│   │       ├── scenarios/[id]/route.ts   # GET saved scenario by ID
│   │       ├── backlash-match/route.ts   # POST Postgres FTS + metric-distance backlash match
│   │       ├── buyer-panel/route.ts      # POST cached 3-model AI Gateway buyer panel
│   │       └── watchlist/route.ts        # Stretch: GET daily accounts-at-risk feed
│   ├── components/
│   │   ├── brand/logo.tsx                # Inline 16px-legible geometric PriceShock SVG mark
│   │   ├── layout/nav.tsx                # Minimal top bar (PriceShock, Workspace, Watchlist)
│   │   ├── workspace/
│   │   │   ├── pricing-controls.tsx      # Sliders, presets, CSV uploader modal
│   │   │   ├── kpi-strip.tsx             # 5 tabular-nums KPI cards
│   │   │   ├── shock-distribution.tsx    # 4-bucket distribution bar chart + Shockline meter
│   │   │   ├── account-matrix.tsx        # Sortable account table + grandfather toggles
│   │   │   └── buyer-panel-drawer.tsx    # Secondary tab: backlash matches + 3-model Netlify AI Gateway panel
│   │   └── ui/                           # Button, Card, Modal, Toast, Skeleton
│   └── lib/
│       ├── db.ts                         # @netlify/database wrapper, lazy schema/seed init
│       ├── seed-data.ts                  # 50 synthetic B2B AI SaaS accounts + verified real backlash cases + pre-computed default buyer panel
│       ├── simulation.ts                 # Deterministic SQL simulation query builder + scenario hash
│       ├── csv-parser.ts                 # Forgiving CSV/JSON cohort parser & validator
│       └── ai-gateway.ts                 # 3-model Netlify AI Gateway caller (Anthropic, OpenAI, Gemini) with cache & fallback
├── .env.example
├── memory.md
├── netlify.toml
└── package.json
```

---

## 4. Data Models (Netlify Database - Postgres)

```sql
-- 1. Cohorts (default synthetic 50-account sample + user CSV uploads)
CREATE TABLE IF NOT EXISTS cohorts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  is_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
  account_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Customer Accounts inside a Cohort
CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  cohort_id TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
  account_name TEXT NOT NULL,
  segment TEXT NOT NULL CHECK (segment IN ('Starter', 'Growth', 'Enterprise')),
  seats INTEGER NOT NULL,
  monthly_credits INTEGER NOT NULL,
  current_mrr NUMERIC(12,2) NOT NULL,
  compute_cost NUMERIC(12,2) NOT NULL,
  usage_trend_pct NUMERIC(6,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_accounts_cohort ON accounts(cohort_id);

-- 3. Saved Scenarios (Shareable /s/[id] links)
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

-- 4. Verified Real Historical SaaS Pricing Backlash Cases
CREATE TABLE IF NOT EXISTS backlash_cases (
  id TEXT PRIMARY KEY,
  company TEXT NOT NULL,
  year INTEGER NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  mitigation_lesson TEXT NOT NULL,
  source_url TEXT NOT NULL,
  -- 4-dim normalized shock signature: [shock_rate_pct, median_delta_pct, enterprise_impact_ratio, overage_sensitivity]
  shock_signature JSONB NOT NULL,
  search_tsv TSVECTOR GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(company, '') || ' ' || coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(mitigation_lesson, ''))
  ) STORED
);
-- Backlash matching uses Postgres search_tsv (tsvector) + SQL Euclidean distance over shock_signature.

-- 5. Cached 3-Model AI Gateway Buyer Panel Results (Protects Free-Plan Credits)
CREATE TABLE IF NOT EXISTS buyer_panel_cache (
  scenario_hash TEXT PRIMARY KEY,
  payload_json JSONB NOT NULL,
  is_precomputed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 5. API Contracts

### `GET /api/health`
Returns database connectivity, row counts, matching mode (`"postgres-fts-and-metric-distance"`), and AI Gateway env status.

### `GET /api/cohorts`
Lists available cohorts (always includes default `default-synthetic-50` labeled `is_synthetic: true`).

### `POST /api/cohorts`
- **Body:** `{ name: string, csvText?: string, accounts?: AccountInput[] }`
- **Validation:** Requires 1 to 500 valid rows with positive `seats`, `monthly_credits`, `current_mrr`, `compute_cost`. Returns `400` with exact row errors on bad input.
- **Returns:** `201 { cohort, accountCount }`.

### `POST /api/simulate`
- **Body:**
  ```json
  {
    "cohortId": "default-synthetic-50",
    "baseFee": 99,
    "includedCredits": 25000,
    "overagePer1k": 3.5,
    "grandfatherCapPct": 100,
    "grandfatherMonths": 6,
    "grandfatheredAccountIds": [4, 12]
  }
  ```
- **SQL Computation (Deterministic in Postgres):**
  - `raw_new_bill = base_fee + GREATEST(0, monthly_credits - included_credits) / 1000.0 * overage_per_1k`
  - If `id` is in `grandfatheredAccountIds` OR (`grandfatherCapPct < 100` AND `raw_new_bill > current_mrr * (1 + grandfatherCapPct / 100.0)`):
    - `is_grandfathered = true`
    - `new_bill = LEAST(raw_new_bill, current_mrr * (1 + grandfatherCapPct / 100.0))` (or `current_mrr` if explicitly locked by account toggle)
  - `delta_dollars = new_bill - current_mrr`
  - `delta_pct = ((new_bill - current_mrr) / NULLIF(current_mrr, 0)) * 100`
  - `risk_tier`: `'Grandfathered'` | `'Bill Shock'` (`> 35%`) | `'Watch'` (`15% to 35%`) | `'Safe'` (`<= 15%`)
  - Aggregates: `currentMrr`, `projectedMrr`, `netMrrDelta`, `netMrrDeltaPct`, `grossMarginPct`, `breakEvenChurnPct`, `billShockCount`, `watchCount`, `safeCount`, `grandfatheredCount`, `grandfatherCostMonthly`, plus 4 distribution buckets and deterministic `scenarioHash`.

### `POST /api/scenarios` & `GET /api/scenarios/[id]`
- Persists or retrieves a scenario snapshot by short URL-safe ID (e.g., `ps_a7f92c`).

### `POST /api/backlash-match`
- **Body:** `{ shockRatePct, medianDeltaPct, enterpriseImpactRatio, overageSensitivity, keywords? }`
- **Behavior:** Queries `backlash_cases` via Postgres `tsvector` (`ts_rank`) full-text search + SQL Euclidean metric distance over normalized cohort shock signatures, cached in `backlash_query_cache`. Returns top 3 verified cases with `sourceUrl`, `patternMatchScore`, `metricScore`, `textScore`, and `matchingMode: "postgres-fts-and-metric-distance"`.

### `POST /api/buyer-panel`
- **Body:** `{ scenarioHash, pricingSummary, topShockAccounts }`
- **Behavior:**
  1. Checks `buyer_panel_cache` by `scenarioHash`. On hit (including the pre-computed default scenario!), returns immediately with `cached: true` (zero AI Gateway credits spent).
  2. On miss, calls **Anthropic Claude** (Enterprise CFO), **OpenAI GPT** (Power-User Champion), and **Google Gemini** (Churn-Risk SMB) in parallel via `Promise.allSettled` through Netlify AI Gateway (Netlify AI Gateway does not store prompts or outputs).
  3. Any individual model failure returns a clean per-card fallback state without crashing the panel; if all 3 fail (e.g., credit exhaustion), returns a clean deterministic rule-based critique fallback labeled `"mode": "fallback"`.
  4. Caches successful responses in `buyer_panel_cache`.

---

## 6. Architecture Decision Records (ADRs)

- **ADR-001 (Early Deploy & Honest Search Architecture):** Netlify AI Gateway activates only after the first production deploy, and does not expose an embeddings endpoint. Deploying early verified live database provisioning and AI Gateway chat providers upfront, and confirmed Postgres Full-Text Search (`tsvector`) + SQL metric distance as the honest, deterministic matching engine.
- **ADR-002 (Deterministic SQL Math in Postgres):** All pricing deltas, gross margins, and break-even churn calculations run in Postgres SQL (`@netlify/database`), never in an LLM. This guarantees 0.00% arithmetic hallucination and makes Netlify Database the unmistakable core primitive.
- **ADR-003 (Scenario-Hash Caching + Pre-Computed Default AI Panel):** Free-plan Netlify credits can be exhausted if judges repeatedly click the 3-model panel. Caching every response in Postgres by SHA-256 `scenario_hash` and seeding a pre-computed response for the default sample scenario guarantees instant, zero-error judge demos while still running live AI Gateway calls on custom slider states.
- **ADR-004 (Verified Real Backlash Corpus + Honest Synthetic Labeling):** Every historical backlash case in `backlash_cases` uses only real, documented pricing events with a verified public source URL. The default 50-account SaaS cohort is explicitly labeled `Synthetic Sample Cohort (50 B2B AI SaaS Accounts)` in the UI and README.
