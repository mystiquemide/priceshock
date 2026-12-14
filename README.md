# PriceShock

**See the bill shock before you ship the price.**

PriceShock is a SaaS pricing migration and bill-shock simulator built for founders, Product leads, and RevOps teams moving from flat per-seat subscriptions to hybrid or credit-based pricing.

Instead of modeling tier changes in fragile spreadsheets or guessing which accounts will churn at renewal, PriceShock replays customer usage cohorts in serverless Postgres SQL (**Netlify Database**) to calculate every account's old bill, new bill, percentage delta, gross margin, break-even churn, and grandfathering cost before launch. An optional, cached 3-model buyer panel powered by **Netlify AI Gateway** stress-tests the numbers from three distinct buyer perspectives and drafts cohort-specific migration emails.

- **Live URL:** https://priceshock.netlify.app *(free, no login required)*
- **Featured Primitive:** Netlify Database (`@netlify/database`, serverless Postgres)
- **AI Layer:** Netlify AI Gateway (Zero Data Retention, zero external API keys)

---

## Key Capabilities

- **Deterministic SQL Bill-Shock Engine (`POST /api/simulate`):** Computes per-account `newBill`, dollar and percent deltas, gross margin, break-even churn, 4-bucket shock distribution, and global or per-account grandfathering costs directly in parameterized Postgres SQL.
- **Custom Cohort Ingestion (`GET/POST /api/cohorts`):** Ships with a pre-loaded **synthetic 50-account B2B AI SaaS sample cohort** (`default-synthetic-50`, explicitly flagged `isSynthetic: true`) and supports custom CSV or JSON uploads (1 to 500 accounts) with row-level validation.
- **Shareable Scenario Snapshots (`GET/POST /api/scenarios`, `/api/scenarios/[id]`):** Persists pricing rule sets, grandfathering overrides, and server-verified KPI summaries to Postgres under short shareable IDs (`ps_xxxxxxxx`).
- **Historical Pricing Backlash Matcher (`POST /api/backlash-match`):** Matches your scenario's shock profile against 6 documented SaaS pricing backlashes (Unity, Heroku, Docker, Reddit, Broadcom/VMware, Adobe) with public source links using **Postgres full-text search (`tsvector` / `ts_rank`) + SQL Euclidean metric distance**, cached in Postgres.
- **Cached 3-Model ZDR Buyer Panel (`POST /api/buyer-panel`):** Calls Anthropic (`claude-haiku-4-5` as Enterprise CFO), OpenAI (`gpt-4o-mini` as Power-User Champion), and Google Gemini (`gemini-3.1-flash-lite` as Churn-Risk SMB) in parallel via Netlify AI Gateway. Results are cached in Postgres by SHA-256 `scenarioHash`, with a pre-computed default result and deterministic fallback if any provider fails.
- **Morning Accounts-at-Risk Watchlist (`GET /api/watchlist`):** Queries Postgres for accounts under current flat-seat pricing whose gross margin is inverted/compressed or whose monthly usage trend is surging.

---

## Architecture

- **Framework:** Next.js 16 (App Router, TypeScript) on Netlify
- **Database:** Netlify Database (`@netlify/database`, Neon-backed serverless Postgres)
  - Tables: `cohorts`, `accounts`, `scenarios`, `backlash_cases`, `buyer_panel_cache`, `backlash_query_cache`
  - All financial arithmetic runs deterministically in Postgres SQL; no LLM performs billing math.
- **AI Gateway:** Netlify AI Gateway auto-injects provider credentials at runtime for `@anthropic-ai/sdk`, `openai`, and `@google/genai` with Zero Data Retention (ZDR).

---

## API Reference

| Method & Endpoint | Description |
|---|---|
| `GET /api/health` | Database connectivity, table row counts, matching mode (`postgres-fts-and-metric-distance`), and AI Gateway status |
| `GET /api/cohorts` | List available cohorts (default synthetic 50-account sample + uploaded cohorts) |
| `POST /api/cohorts` | Upload and validate a CSV or JSON customer cohort (1 to 500 accounts) |
| `POST /api/simulate` | Run deterministic Postgres SQL bill-shock simulation for a cohort and pricing rule set |
| `POST /api/scenarios` | Persist a verified scenario snapshot and return a shareable ID |
| `GET /api/scenarios/[id]` | Retrieve a saved scenario and recompute its live simulation |
| `POST /api/backlash-match` | Match a shock profile against 6 documented pricing backlash cases via Postgres full-text search + metric distance |
| `POST /api/buyer-panel` | Return cached or live 3-model ZDR buyer critiques and migration emails |
| `GET /api/watchlist` | Return daily accounts at risk of margin inversion or overage shock under current pricing |

### Quick API Examples

```bash
# 1. Check live health and DB counts
curl -s https://priceshock.netlify.app/api/health

# 2. Simulate uncapped hybrid pricing ($99 base, 25k included credits, $3.50/1k overage)
curl -s -X POST https://priceshock.netlify.app/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5,"grandfatherCapPct":100,"grandfatherMonths":6}'

# 3. Apply a +20% grandfathering cap (drops bill-shock accounts from 9 to 0)
curl -s -X POST https://priceshock.netlify.app/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5,"grandfatherCapPct":20,"grandfatherMonths":6}'

# 4. Run cached 3-model ZDR buyer panel
curl -s -X POST https://priceshock.netlify.app/api/buyer-panel \
  -H "Content-Type: application/json" \
  -d '{}'
```

---

## Documented Backlash Corpus

Every historical case in `backlash_cases` links to a verified public source:

1. **Unity (2023)** - [Runtime Fee Cancellation](https://unity.com/blog/unity-is-canceling-the-runtime-fee)
2. **Heroku (2022)** - [Free Tier Removal](https://www.heroku.com/blog/next-chapter/)
3. **Docker (2023)** - [Free Team Plan Sunset Reversal](https://www.docker.com/blog/no-longer-sunsetting-the-free-team-plan/)
4. **Reddit (2023)** - [Data API Pricing Controversy](https://en.wikipedia.org/wiki/2023_Reddit_API_controversy)
5. **Broadcom / VMware (2024)** - [Perpetual-to-Subscription Bundling](https://en.wikipedia.org/wiki/VMware#Acquisition_by_Broadcom)
6. **Adobe (2024)** - [FTC/DOJ Suit Over Hidden Termination Fees](https://www.theverge.com/2024/6/17/24180196/adobe-us-ftc-doj-sues-subscriptions-cancel)

---

## Local Development

```bash
git clone https://github.com/mystiquemide/priceshock-app.git
cd priceshock-app
npm install
cp .env.example .env
npx netlify dev
```

On Netlify (`npx netlify dev` after first production deploy, or in production), `NETLIFY_DB_URL` and AI Gateway provider variables are injected automatically. See [.env.example](.env.example) for optional BYOK overrides.

---

## Current Status & Scope Notes

- **Backend (Live):** All 8 API routes are deployed and verified on `https://priceshock.netlify.app`.
- **Frontend Screens (In Progress):** Interactive slider workspace, shareable scenario page, and watchlist UI are next in the build order.
- **Data & Matching Notes:** The default 50-account dataset is **synthetic sample data**. Backlash matching uses Postgres `tsvector` full-text search plus SQL metric distance (Netlify AI Gateway does not expose an embeddings endpoint). Modeling is USD-only with no live billing writeback.
