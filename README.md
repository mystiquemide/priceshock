# PriceShock

**See the bill shock before you ship the price.**

PriceShock is a SaaS pricing migration and bill-shock simulator built for founders, Heads of Product, RevOps, and Finance leads moving from flat per-seat subscriptions to hybrid or credit-based pricing.

Instead of modeling tier changes in fragile spreadsheets or guessing which accounts will churn at renewal, PriceShock replays customer usage cohorts in serverless Postgres SQL (**Netlify Database**) to compute every account's old bill, new bill, percentage delta, gross margin, break-even churn, and grandfathering cost before launch. An optional, cached 3-model buyer panel powered by **Netlify AI Gateway** stress-tests the resulting numbers from three buyer perspectives and drafts cohort-specific migration emails.

- **Live URL:** https://priceshock.netlify.app *(free, public, no login required)*
- **Featured Primitive:** Netlify Database (`@netlify/database`, serverless Postgres)
- **AI Layer:** Netlify AI Gateway (Zero Data Retention, zero external API keys)

---

## Who It Is For

- **SaaS & AI Founders / Heads of Product:** Model base platform fees, included credit pools, overage rates, and grandfathering caps across an entire customer base before announcing a pricing change.
- **RevOps & Finance Leads:** Upload custom account CSVs (seats, monthly credit usage, current MRR, compute cost), isolate >35% bill-shock outliers, quantify monthly grandfathering cost, and share persisted scenario snapshots (`/api/scenarios/[id]`).
- **Customer Success / Operations (Daily Watchlist):** Identify accounts under current flat-seat pricing whose gross margin is already inverted or compressed, or whose monthly usage trend is surging (`GET /api/watchlist`).

---

## Where AI Is Used (and Where It Is Not)

PriceShock enforces a strict boundary between deterministic financial math and qualitative AI critique:

| Layer | Uses AI? | Engine |
|---|---|---|
| Per-account bill-shock math & deltas | **No** | Deterministic parameterized Postgres SQL (`@netlify/database`) |
| Aggregate KPIs (Net MRR, Gross Margin, Break-Even Churn) | **No** | Deterministic Postgres SQL + TypeScript aggregation |
| Global & per-account grandfathering caps | **No** | Deterministic Postgres SQL (`LEAST` / `CASE` rules) |
| Shareable scenario persistence & reload | **No** | Postgres `scenarios` table |
| CSV/JSON cohort parsing & validation | **No** | Deterministic TypeScript parser + Postgres transactions |
| Historical pricing backlash matching | **No** | Postgres `tsvector` (`ts_rank`) full-text search + SQL Euclidean metric distance |
| Daily "Accounts at Risk" watchlist | **No** | Deterministic Postgres SQL margin & usage-trend query |
| 3-Model Buyer Revolt Panel & migration email drafts | **Yes** | **Netlify AI Gateway** (Anthropic, OpenAI, Google Gemini in parallel), cached in Postgres with deterministic fallback |

No LLM ever performs billing arithmetic or decides pricing numbers.

---

## Netlify Integrations

### 1. Netlify Database (`@netlify/database` - Featured Primitive)
PriceShock uses Netlify's managed serverless Postgres (`getDatabase()` over `NETLIFY_DB_URL`, provisioned automatically on deploy) as its core computation, persistence, search, and caching engine:

- **Deterministic SQL Simulation (`src/lib/simulation.ts`):** Runs a parameterized Common Table Expression (`WITH calc AS ... capped AS ...`) directly in Postgres to compute `raw_new_bill`, `is_grandfathered`, `new_bill`, `delta_dollars`, `delta_pct`, `grandfather_discount`, `gross_margin_pct`, and `risk_tier` (`Safe`, `Watch`, `Bill Shock`, `Grandfathered`) for every account in a cohort.
- **Transactional Cohort Ingestion (`src/app/api/cohorts/route.ts`):** Inserts uploaded CSV/JSON cohorts and up to 500 account rows inside a single `BEGIN ... COMMIT` transaction with automatic `ROLLBACK` on error.
- **Postgres Full-Text Search + SQL Metric Distance (`src/lib/backlash.ts`):** Uses a stored `GENERATED ALWAYS AS (to_tsvector(...))` column (`search_tsv`) with `ts_rank(search_tsv, websearch_to_tsquery(...))` combined with SQL Euclidean distance across 4 normalized cohort shock metrics (`shock_rate`, `median_delta`, `enterprise_impact`, `overage_sensitivity`).
- **Scenario & AI Caching:** Persists shareable scenarios (`scenarios`), caches backlash match queries (`backlash_query_cache`), and caches AI buyer-panel outputs by SHA-256 `scenario_hash` (`buyer_panel_cache`).
- **Migrations (`netlify/database/migrations/`):** Supports Netlify Database's built-in migration runner (applied automatically on deploy, e.g. `0001_clean_test_data.sql`), paired with idempotent schema/seed initialization in `src/lib/db.ts`.

### 2. Netlify AI Gateway (Secondary Layer)
PriceShock uses Netlify AI Gateway's zero-key runtime credential injection and Zero Data Retention (ZDR) routing in `src/lib/ai-gateway.ts`:

- **Providers & Models (called in parallel via `Promise.allSettled`):**
  - **Enterprise CFO:** Anthropic `claude-haiku-4-5` (`@anthropic-ai/sdk`)
  - **Power-User Champion:** OpenAI `gpt-4o-mini` (`openai`)
  - **Churn-Risk SMB:** Google Gemini `gemini-3.1-flash-lite` (`@google/genai`)
- **Zero External Keys:** Standard provider SDKs instantiate with no API key arguments; Netlify AI Gateway injects provider credentials and base URLs automatically after the first production deploy.
- **Credit Protection & Caching:** Every response is stored in Postgres `buyer_panel_cache` keyed by the deterministic 32-char SHA-256 `scenarioHash`. The default balanced hybrid scenario ships with a pre-computed cache entry so first-time visitors get instant responses with zero AI credits spent.
- **Per-Model & Full Fallback:** If any single provider fails or returns invalid JSON, that persona degrades to a grounded deterministic critique without failing the other two; if all three providers are unavailable, the endpoint still returns HTTP 200 with `"mode": "fallback"`.

---

## Data Model (Postgres Schema)

| Table | Purpose | Key Columns |
|---|---|---|
| `cohorts` | Customer datasets (default synthetic sample + CSV uploads) | `id (PK)`, `name`, `is_synthetic`, `account_count`, `created_at` |
| `accounts` | Individual customer usage and billing records | `id (PK)`, `cohort_id (FK)`, `account_name`, `segment`, `seats`, `monthly_credits`, `current_mrr`, `compute_cost`, `usage_trend_pct` |
| `scenarios` | Persisted shareable pricing scenarios | `id (PK)`, `cohort_id (FK)`, `name`, `base_fee`, `included_credits`, `overage_per_1k`, `grandfather_cap_pct`, `grandfather_months`, `grandfathered_account_ids (JSONB)`, `summary_json (JSONB)` |
| `backlash_cases` | 6 documented real SaaS pricing backlash cases | `id (PK)`, `company`, `year`, `title`, `summary`, `mitigation_lesson`, `source_url`, `shock_signature (JSONB)`, `search_tsv (TSVECTOR)` |
| `buyer_panel_cache` | Cached 3-model AI Gateway buyer panel results | `scenario_hash (PK)`, `payload_json (JSONB)`, `is_precomputed`, `created_at` |
| `backlash_query_cache` | Cached backlash match responses | `query_hash (PK)`, `payload_json (JSONB)`, `created_at` |

---

## API Routes

| Method & Route | Purpose |
|---|---|
| `GET /api/health` | Database health, driver, matching mode (`postgres-fts-and-metric-distance`), table row counts, and AI Gateway env status |
| `GET /api/cohorts` | List cohorts (default synthetic 50-account sample + uploaded CSV cohorts) |
| `POST /api/cohorts` | Parse, validate (1 to 500 rows), and persist a custom CSV or JSON cohort (`400` with row details on bad input) |
| `POST /api/simulate` | Run deterministic Postgres SQL bill-shock simulation and return KPIs, 4-bucket distribution, shock signature, and sorted accounts |
| `GET /api/scenarios` | List recent saved scenarios (up to 20) |
| `POST /api/scenarios` | Persist a server-verified scenario snapshot and return short shareable ID (`ps_xxxxxxxx`) |
| `GET /api/scenarios/[id]` | Load a saved scenario by ID and recompute its live simulation (`404` if missing) |
| `POST /api/backlash-match` | Match a shock profile against documented backlash cases via Postgres `tsvector` FTS + SQL metric distance (cached) |
| `POST /api/buyer-panel` | Return Postgres-cached or live 3-model ZDR buyer critiques + copy-ready migration emails |
| `GET /api/watchlist` | Return accounts with inverted/compressed gross margins (`>=70%` compute-to-MRR ratio) or surging usage (`>=25%` MoM) |

### Example Requests

```bash
# 1. Check live health and DB counts
curl -s https://priceshock.netlify.app/api/health

# 2. Simulate uncapped hybrid pricing ($99 base, 25k included credits, $3.50/1k overage)
curl -s -X POST https://priceshock.netlify.app/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5,"grandfatherCapPct":100,"grandfatherMonths":6}'

# 3. Apply a +20% grandfathering cap (bill-shock accounts drop from 9 to 0)
curl -s -X POST https://priceshock.netlify.app/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5,"grandfatherCapPct":20,"grandfatherMonths":6}'

# 4. Call the cached 3-model ZDR buyer panel
curl -s -X POST https://priceshock.netlify.app/api/buyer-panel \
  -H "Content-Type: application/json" \
  -d '{}'

# 5. Fetch the morning "Accounts at Risk" watchlist
curl -s https://priceshock.netlify.app/api/watchlist
```

---

## Measured Benchmarks (Live on `https://priceshock.netlify.app`)

All numbers below were measured directly against the live Netlify production deployment on Dec 14, 2026:

| Operation | Measured Latency | Notes |
|---|---|---|
| `POST /api/simulate` (50 accounts, serverless Postgres SQL) | **36ms - 60ms** | Deterministic SQL CTE calculation, zero AI |
| `POST /api/buyer-panel` (pre-computed default cache hit) | **16ms - 24ms** | Served from Postgres `buyer_panel_cache`, 0 AI credits |
| `POST /api/buyer-panel` (live 3-model parallel AI Gateway call) | **3,465ms - 4,114ms** | Anthropic + OpenAI + Gemini in parallel, then cached |
| `POST /api/buyer-panel` (repeat custom scenario cache hit) | **17ms - 19ms** | Served from Postgres `buyer_panel_cache`, ~200x faster |
| Individual provider 1-token Gateway probes (production) | **384ms** (Anthropic), **576ms** (OpenAI), **642ms** (Gemini) | `claude-haiku-4-5`, `gpt-4o-mini`, `gemini-3.1-flash-lite` |

---

## Sample Data & Documented Backlash Sources

- **Synthetic Sample Cohort (`default-synthetic-50`):** The pre-loaded 50-account B2B AI SaaS dataset (20 Starter, 18 Growth, 12 Enterprise) is **synthetic sample data** explicitly flagged `isSynthetic: true`. Teams can upload their own CSV via `POST /api/cohorts`.
- **Documented Historical Backlash Corpus (6 real cases, all verified HTTP 200 public URLs):**
  1. **Unity (2023)** - [Per-Install Runtime Fee Backlash and Cancellation](https://unity.com/blog/unity-is-canceling-the-runtime-fee)
  2. **Heroku (2022)** - [Removal of Free Dynos, Postgres, and Redis Tiers](https://www.heroku.com/blog/next-chapter/)
  3. **Docker (2023)** - [Free Team Plan Sunset Announcement and Reversal](https://www.docker.com/blog/no-longer-sunsetting-the-free-team-plan/)
  4. **Reddit (2023)** - [Data API Usage Pricing Controversy](https://en.wikipedia.org/wiki/2023_Reddit_API_controversy)
  5. **Broadcom / VMware (2024)** - [Perpetual License End and Subscription Bundling Overhaul](https://en.wikipedia.org/wiki/VMware#Acquisition_by_Broadcom)
  6. **Adobe (2024)** - [US FTC/DOJ Suit Over Hidden Annual-Plan Termination Fees](https://www.theverge.com/2024/6/17/24180196/adobe-us-ftc-doj-sues-subscriptions-cancel)

---

## Local Development & Deployment

### Run Locally
```bash
git clone https://github.com/mystiquemide/priceshock-app.git
cd priceshock-app
npm install
cp .env.example .env
npx netlify dev
```
`npx netlify dev` automatically provisions a local Netlify Database instance and injects `NETLIFY_DB_URL` plus AI Gateway environment variables once the project is linked to a Netlify site with at least one production deploy. See [.env.example](.env.example) for optional local BYOK overrides.

### Deploy to Netlify
```bash
npx netlify link --id <your-site-id>
npx netlify deploy --prod
```
`netlify.toml` runs `npm run build` with `@netlify/plugin-nextjs`, provisions Netlify Database automatically, and applies any pending SQL files in `netlify/database/migrations/`.

---

## Current Status & Scope Boundaries

- **Backend (Live & Verified):** All 8 API routes are deployed and verified on https://priceshock.netlify.app (12/12 production backend checks passing).
- **Frontend Screens (Held / Next Phase):** The interactive slider workspace, shareable scenario page, and watchlist UI are next in the build order.
- **Scope Boundaries:** USD only; no live billing writeback to Stripe/Orb/Metronome; migration emails are copy-ready drafts; public and login-free for evaluation (do not upload regulated PII without adding authentication and tenant isolation).
