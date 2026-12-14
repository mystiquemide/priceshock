# PriceShock

**See the bill shock - and what capping it actually costs - before you ship the price.**

PriceShock is a SaaS pricing migration and bill-shock simulator for founders, Heads of Product, RevOps, and Finance teams moving from flat per-seat subscriptions to hybrid or credit-based pricing.

Replaying a 50-account synthetic cohort under a `$99 base + 25k included credits + $3.50/1k overage` rule raises steady-state MRR from `$31,750` to `$37,349.50` (`+17.64%`), while hitting 9 accounts with >35% bill shock. Applying a `+20%` grandfathering cap for 6 months costs **`$4,566.60/month` (`$27,399.60` total over the window)** while holding during-window MRR at `$32,782.90` (`+3.25%`) and eliminating >35% shock spikes. PriceShock computes every dollar of that tradeoff deterministically in **Netlify Database (serverless Postgres)**, then optionally stress-tests the exact numbers with 3 buyer personas via **Netlify AI Gateway**.

- **Live Public URL:** https://priceshock.netlify.app *(free, no login required)*
- **Featured Primitive:** Netlify Database (`@netlify/database`, serverless Postgres)
- **AI Layer:** Netlify AI Gateway (zero external API keys; [Netlify AI Gateway does not store prompts or outputs](https://docs.netlify.com/build/ai-gateway/overview/))

---

## Proof Path (Read-Only, Runs in 2 Minutes)

```bash
# 1. Live DB health, table counts, matching mode, and AI Gateway config
curl -s https://priceshock.netlify.app/api/health

# 2. Uncapped hybrid migration ($31,750 -> $37,349.50 steady-state MRR, 9 accounts >35% shock)
curl -s -X POST https://priceshock.netlify.app/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5,"grandfatherCapPct":100,"grandfatherMonths":6}'

# 3. Apply a +20% grandfathering cap for 6 months ($4,566.60/mo window cost, $27,399.60 total)
curl -s -X POST https://priceshock.netlify.app/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5,"grandfatherCapPct":20,"grandfatherMonths":6}'

# 4. Pattern-match against 6 documented SaaS pricing backlashes (Postgres FTS + metric distance)
curl -s -X POST https://priceshock.netlify.app/api/backlash-match \
  -H "Content-Type: application/json" \
  -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5}'

# 5. Call the cached 3-model buyer panel (Anthropic, OpenAI, Google Gemini)
curl -s -X POST https://priceshock.netlify.app/api/buyer-panel \
  -H "Content-Type: application/json" \
  -d '{}'
```

---

## Formulas (Deterministic Postgres SQL)

All billing arithmetic executes inside parameterized Postgres SQL in [src/lib/simulation.ts](src/lib/simulation.ts). No LLM touches pricing math.

- **Steady-State Account Bill (`raw_new_bill`):**
  `base_fee + (GREATEST(0, monthly_credits - included_credits) / 1000.0) * overage_per_1k`
- **During-Window Account Bill (`new_bill`):**
  - If explicitly locked by `grandfatheredAccountIds`: `LEAST(raw_new_bill, current_mrr)`
  - Else if `grandfatherCapPct < 100`: `LEAST(raw_new_bill, current_mrr * (1 + grandfatherCapPct / 100.0))`
  - Else: `raw_new_bill`
- **Steady-State MRR (`projectedMrrSteadyState`):** `SUM(raw_new_bill)` (post-window run rate)
- **During-Window MRR (`projectedMrrDuringWindow`):** `SUM(new_bill)` (collected while cap/locks apply)
- **Monthly Grandfathering Cost (`grandfatherCostMonthly`):** `SUM(GREATEST(0, raw_new_bill - new_bill))`
- **Total Window Cost (`grandfatherTotalWindowCost`):** `grandfatherCostMonthly * grandfatherMonths`
- **Break-Even Churn (`breakEvenChurnSteadyStatePct` / `breakEvenChurnDuringWindowPct`):** `(1 - currentMrr / projectedMrr) * 100`
- **Risk Tiers:** `Grandfathered` (capped/locked) | `Bill Shock` (`delta_pct > 35%`) | `Watch` (`15% < delta_pct <= 35%`) | `Safe` (`delta_pct <= 15%`)

---

## Where AI Is Used (and Where It Is Not)

| Capability | Uses AI? | Engine |
|---|---|---|
| Per-account bills, deltas, steady-state vs. window MRR | **No** | Deterministic Postgres SQL (`@netlify/database`) |
| Grandfathering caps, monthly & total window cost | **No** | Deterministic Postgres SQL |
| Scenario snapshots & replay verification | **No** | Postgres `scenarios` table + SHA-256 `scenarioHash` |
| CSV/JSON cohort upload, privacy tokens & 24h TTL | **No** | TypeScript parser + Postgres transactions |
| Historical pricing backlash pattern matching | **No** | Postgres `tsvector` (`ts_rank`) + SQL L2 metric distance |
| 3-Model Buyer Revolt Panel & short migration emails | **Yes** | **Netlify AI Gateway** (Anthropic, OpenAI, Gemini), cached in Postgres with deterministic fallback |

---

## Netlify Database (`@netlify/database` - Featured Primitive)

PriceShock runs on Netlify's managed serverless Postgres (`getDatabase()` over `NETLIFY_DB_URL`):

- **Schema (7 tables):** `cohorts`, `accounts` (with `UNIQUE (cohort_id, account_name)`), `scenarios`, `backlash_cases` (with generated `search_tsv TSVECTOR`), `buyer_panel_cache`, `backlash_query_cache`, and `ai_rate_limits`.
- **Race-Free Seeding & Migrations:** Default 50-account synthetic cohort (`default-synthetic-50`, explicitly flagged `isSynthetic: true`) seeds inside a single Postgres transaction using `INSERT INTO cohorts ... ON CONFLICT DO NOTHING RETURNING id`, inserting accounts only when the cohort row is created. Schema updates live under `netlify/database/migrations/`.
- **Upload Privacy & 24h TTL:** `GET /api/cohorts` lists only synthetic cohorts publicly. `POST /api/cohorts` returns a random `ownerToken` (`ps_tok_...`, stored hashed) required via `x-owner-token` header for all simulate, scenario, backlash, and buyer-panel calls on uploaded cohorts. Uploaded cohorts auto-expire and delete after 24 hours.
- **Saved Scenarios & Replay Check:** `POST /api/scenarios` stores a verified `snapshot` under a 96-bit ID (`ps_<24hex>`). `GET /api/scenarios/[id]` returns the stored `snapshot` alongside a fresh `replayCheck` (`matched`, `snapshotHash`, `replayHash`, `recomputedKpis`).

---

## Netlify AI Gateway (Live vs. Cached)

`POST /api/buyer-panel` runs 3 buyer personas in parallel (`Promise.allSettled`) via Netlify AI Gateway with zero external API keys:

- **Enterprise CFO:** Anthropic `claude-haiku-4-5`
- **Power-User Champion:** OpenAI `gpt-4o-mini`
- **Churn-Risk SMB:** Google Gemini `gemini-3.1-flash-lite`

**Live vs. Cached Behavior:**
- **Precomputed Default & Scenario Cache:** Every response is cached in Postgres `buyer_panel_cache` by SHA-256 `scenarioHash`. The default uncapped scenario ships with a precomputed cache entry (`~16-26ms`, 0 AI credits). Repeat calls for any custom scenario also hit Postgres cache (`~15-30ms`).
- **Live Calls & Rate Limit:** Uncached custom scenarios run live parallel Gateway calls (`~3.5-4.1s`), return per-persona `model`, `status`, `cached`, and `latencyMs`, and are rate-limited to **10 live uncached calls per IP per hour** (`ai_rate_limits` table; cached hits are unlimited).
- **Fact-Grounded Prompts & Fallback:** Prompts pass the exact `grandfatherCapActive`, cap %, and window months so models never invent a cap when uncapped. If any provider fails, that persona degrades cleanly to a deterministic fallback.
- **Data Handling:** Netlify AI Gateway does not store prompts or outputs ([Netlify AI Gateway documentation](https://docs.netlify.com/build/ai-gateway/overview/)).

---

## Backlash Pattern Matching & Scoring Rubric

`POST /api/backlash-match` scores 6 documented SaaS pricing backlashes using Postgres full-text search plus SQL Euclidean metric distance (cached in `backlash_query_cache`):

- **Published Rubric (`0-100`):**
  - `metricScore` (**0 to 75**): `GREATEST(0, 1 - L2_distance(scenario_signature, case_signature) / 2.0) * 75` across 4 normalized `[0..1]` metrics: `[shock_rate, median_delta, enterprise_shock_ratio, overage_sensitivity]`.
  - `textScore` (**0 to 25**): `LEAST(25, ts_rank(search_tsv, websearch_to_tsquery('english', query)) * 100)`.
  - `patternMatchScore` = `metricScore + textScore` (both components returned separately in JSON).
- **Verified Real Sources (6 cases):**
  1. **Unity (2023)** - [Runtime Fee Cancellation](https://unity.com/blog/unity-is-canceling-the-runtime-fee)
  2. **Heroku (2022)** - [Free Tier Removal](https://www.heroku.com/blog/next-chapter/)
  3. **Docker (2023)** - [Free Team Plan Sunset Reversal](https://www.docker.com/blog/no-longer-sunsetting-the-free-team-plan/)
  4. **Reddit (2023)** - [Data API Pricing Controversy](https://en.wikipedia.org/wiki/2023_Reddit_API_controversy)
  5. **Broadcom / VMware (2024)** - [Perpetual-to-Subscription Bundling](https://en.wikipedia.org/wiki/VMware#Acquisition_by_Broadcom)
  6. **Adobe (2024)** - [FTC/DOJ Suit Over Hidden Termination Fees](https://www.theverge.com/2024/6/17/24180196/adobe-us-ftc-doj-sues-subscriptions-cancel)

---

## Tests

```bash
# 1. Local deterministic SQL-math unit tests (zero DB mutations)
node --test tests/sql-math.test.mjs

# 2. Read-only production smoke checks (zero rows written to live DB)
bash tests/smoke.sh
```

---

## Setup & Deployment

```bash
git clone https://github.com/mystiquemide/priceshock-app.git
cd priceshock-app
npm install
cp .env.example .env
npx netlify dev
```

Deploy to Netlify (`netlify.toml` provisions Netlify Database and applies `netlify/database/migrations/`):
```bash
npx netlify link --id <your-site-id>
npx netlify deploy --prod
```

---

## Honest Limits

- **Synthetic Default Dataset:** The pre-loaded 50-account B2B AI SaaS cohort (`default-synthetic-50`) is **synthetic sample data** (`isSynthetic: true`).
- **Postgres FTS + Metric Distance (No Embeddings):** Netlify AI Gateway does not expose an `/embeddings` endpoint, so backlash matching uses deterministic Postgres `tsvector` full-text search and SQL metric distance.
- **No Billing Writeback or Multi-Currency:** USD only; does not mutate Stripe, Orb, or Metronome; migration emails are short copy-ready drafts.
- **24-Hour Upload Retention & Unaudited Scope:** Uploaded cohorts require their returned `ownerToken` and auto-delete after 24 hours. This is an unaudited hackathon build; do not upload regulated PII.
