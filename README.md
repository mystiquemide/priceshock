# PriceShock

## The story

SaaS and AI teams moving from flat per-seat plans to hybrid or credit-based pricing usually model the change in a fragile spreadsheet and hope they do not trigger a customer revolt on launch day.
Billing platforms only meter usage after you commit to their stack, and static web calculators cannot show which specific accounts get hit with a >35% bill spike or what grandfathering them actually costs.
There is no dramatic customer invoice receipt yet; this repository ships the live, deterministic Postgres simulation engine and 3-model buyer stress-test API deployed on Netlify so any founder or reviewer can test the math directly.

## One-liner

I did not build a billing engine, a static 3-input pricing calculator, or a single-LLM chat wrapper. I built a Postgres-backed pricing migration war-room where every account's bill delta, gross margin, break-even churn, and grandfathering cost are computed deterministically in SQL before a single customer sees a new invoice.

## How it works

You load a customer usage cohort (either the pre-loaded 50-account synthetic B2B AI SaaS cohort or your own CSV) into **Netlify Database**.
You adjust hybrid pricing rules (base fee, included credits, overage rate, global grandfathering cap, per-account overrides) and Postgres calculates every account's exact old bill, new bill, percentage delta, margin, and bill-shock tier (`> +35%`).
When you want a second opinion, Postgres full-text search plus SQL metric distance matches your shock profile against 6 documented SaaS pricing backlashes, and **Netlify AI Gateway** runs 3 buyer personas in parallel (Anthropic, OpenAI, Google Gemini) with results cached in Postgres by SHA-256 scenario hash.

| Operation | Engine | Result |
|---|---|---|
| `POST /api/simulate` | Netlify Database (Postgres SQL) | Deterministic account-level bills, net MRR delta, gross margin, break-even churn, shock counts in ~40-50ms |
| `POST /api/cohorts` | Netlify Database (Postgres TX) | Validates and persists custom CSV/JSON cohorts (1-500 rows); returns HTTP 400 on malformed rows |
| `POST /api/scenarios` | Netlify Database (Postgres) | Saves verified scenario snapshot and returns a shareable ID (`ps_xxxxxxxx`) |
| `GET /api/scenarios/[id]` | Netlify Database (Postgres) | Reloads saved scenario parameters and re-runs deterministic SQL simulation |
| `POST /api/backlash-match` | Postgres `tsvector` FTS + SQL metric distance | Matches shock profile against 6 documented SaaS backlashes with public source URLs (cached in Postgres) |
| `POST /api/buyer-panel` | Netlify AI Gateway (ZDR, 3 models) + Postgres cache | Returns cached or live parallel critiques + migration emails from Claude, GPT, and Gemini (with clean fallback) |
| `GET /api/watchlist` | Netlify Database (Postgres SQL) | Daily morning watchlist of accounts with inverted/compressed margins or surging usage trends |

## Try it in 2 minutes

**Live URL:** https://priceshock.netlify.app *(free, no login required)*

*(Note: The backend API path below is live in production now; interactive frontend screens are pending and next in the build order.)*

### API path (runnable in 2 minutes)

**1. Check live database state and counts:**
```bash
curl -s https://priceshock.netlify.app/api/health
```

**2. Run the default uncapped hybrid migration (watch 9 accounts hit >35% Bill Shock, led by Apex AI Holdings at +101.57%):**
```bash
curl -s -X POST https://priceshock.netlify.app/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5,"grandfatherCapPct":100,"grandfatherMonths":6}'
```

**3. Apply a +20% grandfathering cap (watch Bill Shock drop from 9 accounts to 0 and see the exact $4,566.60/mo grandfathering cost):**
```bash
curl -s -X POST https://priceshock.netlify.app/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5,"grandfatherCapPct":20,"grandfatherMonths":6}'
```

**4. Match against documented historical pricing backlashes (Postgres full-text search + metric distance):**
```bash
curl -s -X POST https://priceshock.netlify.app/api/backlash-match \
  -H "Content-Type: application/json" \
  -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5}'
```

**5. Call the cached 3-model ZDR buyer panel via Netlify AI Gateway:**
```bash
curl -s -X POST https://priceshock.netlify.app/api/buyer-panel \
  -H "Content-Type: application/json" \
  -d '{}'
```

**6. Check the daily "Accounts at Risk" morning watchlist:**
```bash
curl -s https://priceshock.netlify.app/api/watchlist
```

## 12 ways I tested PriceShock

| Case | Outcome | Verification |
|---|---|---|
| 1. Live DB health & seed counts | PASS - `cohorts: 1`, `accounts: 50`, `backlashCases: 6`, `buyerPanelCache: 1` | `GET /api/health` |
| 2. Synthetic cohort listing | PASS - `default-synthetic-50` flagged `isSynthetic: true` | `GET /api/cohorts` |
| 3. Default 50-account SQL simulation | PASS - MRR `$31,750 -> $37,349.50`, `billShockCount: 9`, Apex AI Holdings `$3,021.50` exact | `POST /api/simulate` |
| 4. Edge case: zero usage (`monthly_credits = 0`) | PASS - every account billed exact `baseFee` (`$99`), `billShockCount: 0` | `POST /api/cohorts` + `POST /api/simulate` |
| 5. Edge case: huge overage (`$25/1k`) | PASS - Orion Cloud Core `$27,849` exact (`99 + 1110 * 25`), `46/50` shock | `POST /api/simulate` |
| 6. Edge case: all increases capped (`grandfatherCapPct = 0%`) | PASS - `billShockCount: 0`, zero accounts exceed `currentMrr` | `POST /api/simulate` |
| 7. Edge case: bad CSV (missing cols & negative MRR) | PASS - rejected cleanly with `HTTP 400` and row-level error details | `POST /api/cohorts` |
| 8. Scenario save, reload & missing ID | PASS - `HTTP 201` save, `HTTP 200` reload matching `projectedMrr`, `HTTP 404` on unknown ID | `POST /api/scenarios` + `GET /api/scenarios/[id]` |
| 9. Backlash matcher + Postgres cache hit | PASS - Call 1 `cached: false` (`postgres-fts-and-metric-distance`), Call 2 `cached: true` | `POST /api/backlash-match` |
| 10. Pre-computed default buyer panel cache | PASS - `HTTP 200`, `cached: true`, `mode: precomputed-cache`, 3 personas | `POST /api/buyer-panel` |
| 11. Live 3-model AI Gateway -> cache hit | PASS - Call 1 live parallel (`Anthropic: ok`, `OpenAI: ok`, `Google Gemini: ok`), Call 2 `cached: true` | `POST /api/buyer-panel` |
| 12. Morning watchlist risk query | PASS - returns margin-inverted and surging-usage accounts ordered by urgency | `GET /api/watchlist` |

## Live proof & endpoints

- **Live Production URL:** https://priceshock.netlify.app
- **Netlify Project:** `priceshock` (`a3f0109f-014a-4cc0-81c1-c261d8c56ae9`)
- **Netlify Team Slug:** `mide27145`
- **Track / Theme:** Netlify Unwrapped - Track 2 (Work Tools)
- **Featured Primitives:**
  - **Netlify Database (`@netlify/database`):** Serverless Postgres powering all deterministic SQL bill-shock math, CSV cohort ingestion, scenario snapshots, Postgres `tsvector` full-text + metric-distance backlash matching, and AI response caching.
  - **Netlify AI Gateway:** Zero-key, Zero Data Retention (ZDR) parallel routing to Anthropic (`claude-haiku-4-5`), OpenAI (`gpt-4o-mini`), and Google Gemini (`gemini-3.1-flash-lite`) for the 3-model buyer revolt panel.
- **Documented Backlash Corpus (6 real cases with verified public links):**
  - Unity (2023) - [Runtime Fee Cancellation](https://unity.com/blog/unity-is-canceling-the-runtime-fee)
  - Heroku (2022) - [Free Tier Removal](https://www.heroku.com/blog/next-chapter/)
  - Docker (2023) - [Free Team Plan Sunset Reversal](https://www.docker.com/blog/no-longer-sunsetting-the-free-team-plan/)
  - Reddit (2023) - [Data API Pricing Controversy](https://en.wikipedia.org/wiki/2023_Reddit_API_controversy)
  - Broadcom / VMware (2024) - [Perpetual-to-Subscription Bundling](https://en.wikipedia.org/wiki/VMware#Acquisition_by_Broadcom)
  - Adobe (2024) - [FTC/DOJ Suit Over Hidden Termination Fees](https://www.theverge.com/2024/6/17/24180196/adobe-us-ftc-doj-sues-subscriptions-cancel)

## Real usage

No external customer companies have run live billing migrations through PriceShock yet. The pre-loaded 50-account B2B AI SaaS dataset (`default-synthetic-50`) is **synthetic sample data** created so anyone can test realistic seat-to-hybrid transitions immediately without uploading private customer financials.

## How this differs

| Alternative | What it does | Why PriceShock is different |
|---|---|---|
| **Orb / Metronome / Stripe Billing** | Production usage metering and invoicing infrastructure | Requires adopting a billing stack first; PriceShock simulates account-level bill shock *before* you touch billing |
| **Monetizely** | Macro revenue forecasting from read-only Stripe subscription data | Models plan-level revenue bands; PriceShock replays per-account credit usage, gross margin, and individual grandfathering overrides in SQL |
| **Stigg / Schematic** | Runtime feature gating and entitlement enforcement | Enforces grandfathering rules in production; PriceShock helps you decide *which* accounts to grandfather and what it costs |
| **Static web calculators / 14-tab spreadsheets** | 3-input ARPA calculators or fragile manual Excel formulas | No persistent cohort database, no shareable scenario snapshots, and no automated buyer-objection stress testing |
| **Single-LLM pricing chat wrapper** | Feeds a prompt to one model and asks it to estimate revenue | LLMs hallucinate pricing arithmetic; PriceShock runs 100% of math deterministically in Postgres SQL and uses 3 ZDR models strictly for qualitative buyer critique |

## Honest limitations

- **Frontend screens pending:** All 8 backend API routes are live and tested on production, while the interactive slider workspace (`/workspace`), shareable scenario UI (`/s/[id]`), and watchlist UI (`/watchlist`) are held for the next phase.
- **No embedding-based vector search:** Netlify AI Gateway does not expose an `/embeddings` endpoint, so backlash matching uses Postgres `tsvector` (`ts_rank`) full-text search combined with SQL Euclidean metric distance rather than vector embeddings.
- **Synthetic default dataset:** The 50-account sample cohort is synthetic demo data (explicitly flagged `isSynthetic: true`).
- **No billing writeback or multi-currency:** USD only; does not push plan changes to Stripe, Orb, or Metronome; migration emails are copy-ready drafts, not auto-sent.
- **Unaudited hackathon build:** Free, public, and login-free for hackathon evaluation; do not upload sensitive regulated PII without adding authentication and tenant isolation first.

## What's real

The Postgres backend API path (all 8 routes on Netlify Database + cached 3-model Netlify AI Gateway buyer panel with deterministic fallback) is real and live on production; the interactive frontend screens are pending.

- **Where the math lives:** 100% deterministic parameterized Postgres SQL in [simulation.ts](src/lib/simulation.ts). No LLM touches billing arithmetic.
- **Where the AI lives:** Optional on-demand 3-model ZDR buyer panel in [ai-gateway.ts](src/lib/ai-gateway.ts), cached in Postgres (`buyer_panel_cache`) by SHA-256 `scenarioHash` with a pre-computed default result and clean per-model deterministic fallback.

## Run locally

```bash
git clone https://github.com/mystiquemide/priceshock-app.git
cd priceshock-app
npm install
cp .env.example .env
npx netlify dev
```
