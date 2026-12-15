# PriceShock

[![CI](https://github.com/mystiquemide/priceshock/actions/workflows/ci.yml/badge.svg)](https://github.com/mystiquemide/priceshock/actions/workflows/ci.yml)

**Every SaaS pricing change looks great in a spreadsheet - until your biggest customer's bill doubles.**

When a software team moves from flat per-seat subscriptions to hybrid or credit-based pricing, two bad things happen in the dark: heavy power accounts get slammed with surprise >35% bill spikes, and nobody knows what protecting them with a grandfathering cap will actually cost until renewal emails start bouncing back.

**PriceShock** replays your customer usage cohort in serverless Postgres (**Netlify Database**) so you see every account's bill delta, steady-state MRR, during-window MRR, and exact grandfathering cost before a single customer sees a new invoice. Then an optional, cached 3-model buyer panel (**Netlify AI Gateway**) stress-tests your numbers from three buyer viewpoints and drafts short migration emails.

- **Live URL:** https://priceshock.netlify.app *(free, public, no login required)*
- **Featured Primitive:** Netlify Database (`@netlify/database`, serverless Postgres)
- **AI Layer:** Netlify AI Gateway (zero external keys; [Netlify AI Gateway does not store prompts or outputs](https://docs.netlify.com/build/ai-gateway/overview/))

![PriceShock Pricing Migration Simulator Workspace](docs/workspace-preview.png)

---

## What Happens When You Drag the Slider

Using the pre-loaded **50-account synthetic B2B AI SaaS cohort** (`$31,750/mo` flat-seat MRR, `30.95%` gross margin):

| Scenario | Steady-State MRR (Post-Window) | During-Window MRR | Grandfathering Cost | Gross Margin | Accounts >35% Shock |
|---|---|---|---|---|---|
| **1. Uncapped Hybrid** (`$99 base`, `25k credits`, `$3.50/1k`) | `$37,349.50` (`+17.64%`) | `$37,349.50` | `$0/mo` | `41.30%` | **9** (Apex AI Holdings `+101.57%`, Driftwood AI `+93.29%`) |
| **2. +20% Cap for 6 Months** (same pricing rules) | `$37,349.50` (`+17.64%`) | `$32,782.90` (`+3.25%`) | **`$4,566.60/mo`** (`$27,399.60` total) | `33.13%` (window) / `41.30%` (steady) | **0** (13 accounts protected) |

In one move, you see the real tradeoff: protecting 13 accounts from bill shock costs **`$4,566.60/mo`** (`$27,399.60` over 6 months), still lifts during-window MRR by `+$1,032.90/mo`, and preserves the full `$37,349.50` steady-state run rate once the window ends.

---

## Proof Path (Read-Only, Runs in 2 Minutes)

```bash
# 1. Live DB health, table counts, matching mode, and AI Gateway config
curl -s https://priceshock.netlify.app/api/health

# 2. Uncapped hybrid migration (steady-state MRR $37,349.50, 9 accounts >35% shock)
curl -s -X POST https://priceshock.netlify.app/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5,"grandfatherCapPct":100,"grandfatherMonths":6}'

# 3. Apply +20% cap for 6 months ($4,566.60/mo window cost, $27,399.60 total)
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

All billing math runs inside parameterized Postgres SQL in [src/lib/simulation.ts](src/lib/simulation.ts). No LLM touches arithmetic.

- **Steady-State Bill (`raw_new_bill`):** `base_fee + (GREATEST(0, monthly_credits - included_credits) / 1000.0) * overage_per_1k`
- **During-Window Bill (`new_bill`):** `LEAST(raw_new_bill, current_mrr)` if account-locked; `LEAST(raw_new_bill, current_mrr * (1 + grandfatherCapPct / 100))` if `grandfatherCapPct < 100`; else `raw_new_bill`
- **Steady-State vs. Window MRR:** `projectedMrrSteadyState = SUM(raw_new_bill)` | `projectedMrrDuringWindow = SUM(new_bill)`
- **Cap Cost:** `grandfatherCostMonthly = SUM(GREATEST(0, raw_new_bill - new_bill))` | `grandfatherTotalWindowCost = grandfatherCostMonthly * grandfatherMonths`
- **Break-Even Churn:** `(1 - currentMrr / projectedMrr) * 100` (computed for both steady-state and window MRR)
- **Risk Tiers:** `Grandfathered` | `Bill Shock` (`delta_pct > 35%`) | `Watch` (`15% < delta_pct <= 35%`) | `Safe` (`delta_pct <= 15%`)

---

## Where AI Is Used (and Where It Is Not)

| Capability | Uses AI? | Engine |
|---|---|---|
| Per-account bills, steady-state vs. window MRR, cap cost | **No** | Deterministic Postgres SQL (`@netlify/database`) |
| Saved scenario snapshots & replay hash verification | **No** | Postgres `scenarios` table + SHA-256 `scenarioHash` |
| CSV/JSON upload validation, owner tokens & 24h TTL | **No** | TypeScript parser + Postgres transactions |
| Historical pricing backlash pattern matching | **No** | Postgres `tsvector` (`ts_rank`) + SQL L2 metric distance |
| 3-Model Buyer Revolt Panel & short migration emails | **Yes** | **Netlify AI Gateway** (Anthropic, OpenAI, Gemini), cached in Postgres with deterministic fallback |

---

## Netlify Database (`@netlify/database`)

Netlify's managed serverless Postgres (`getDatabase()` over `NETLIFY_DB_URL`) powers storage, computation, search, privacy, and caching across 7 tables: `cohorts`, `accounts` (`UNIQUE (cohort_id, account_name)`), `scenarios`, `backlash_cases` (stored `search_tsv TSVECTOR`), `buyer_panel_cache`, `backlash_query_cache`, and `ai_rate_limits`.

- **Race-Free Seeding & Migrations:** The 50-account synthetic sample cohort (`default-synthetic-50`, `isSynthetic: true`) seeds inside one Postgres transaction (`INSERT INTO cohorts ... ON CONFLICT DO NOTHING RETURNING id`), inserting accounts only when the cohort is created. Migrations live in `netlify/database/migrations/`.
- **Upload Privacy & 24h TTL:** `GET /api/cohorts` lists only synthetic cohorts publicly. `POST /api/cohorts` returns a random `ownerToken` (`ps_tok_...`, stored hashed) required via `x-owner-token` for simulate, scenario, backlash, and buyer-panel calls on uploaded cohorts. Uploaded cohorts and their scenarios are purged on the next request after 24 hours (or immediately via `DELETE /api/cohorts`).
- **Saved Scenarios & Replay Check:** `POST /api/scenarios` stores a verified snapshot under a 96-bit ID (`ps_<24hex>`). `GET /api/scenarios/[id]` returns both the stored `snapshot` and a live `replayCheck` (`matched`, `snapshotHash`, `replayHash`, `recomputedKpis`).

### API Routes

| Route | Purpose |
|---|---|
| `GET /api/health` | DB health (`503` if unavailable), counts, `matchingMode`, `aiGatewayConfigured` |
| `GET / POST / DELETE /api/cohorts` | List synthetic cohorts, upload private CSV/JSON (`ownerToken` + 24h TTL), or delete own upload |
| `POST /api/simulate` | Deterministic Postgres SQL simulation (~33-80ms measured live on 50 accounts) |
| `GET / POST /api/scenarios`, `GET /api/scenarios/[id]` | Save scenario snapshot and reload with live `replayCheck` |
| `POST /api/backlash-match` | Pattern-match shock profile against 6 documented backlashes (cached in Postgres) |
| `POST /api/buyer-panel` | Cached or live 3-model buyer panel with per-IP live rate limit and fallback |

---

## Netlify AI Gateway (Live vs. Cached)

`POST /api/buyer-panel` runs 3 personas in parallel (`Promise.allSettled`) with zero external API keys:
- **Enterprise CFO:** Anthropic `claude-haiku-4-5`
- **Power-User Champion:** OpenAI `gpt-4o-mini`
- **Churn-Risk SMB:** Google Gemini `gemini-3.1-flash-lite`

- **Cached vs. Live:** Responses cache in Postgres `buyer_panel_cache` by SHA-256 `scenarioHash`. The default uncapped scenario ships precomputed (**15-26ms** measured live, 0 credits). Uncached custom scenarios run live parallel Gateway calls (**3.5-4.1s** measured live; repeat calls hit Postgres cache in **15-30ms**) and return per-persona `model`, `status`, `cached`, and `latencyMs`.
- **Rate Limit & Guardrails:** Live uncached calls are limited to a **global 20/day cap** (falling back cleanly to the cached default buyer panel with a plain notice once reached) and **10 per IP per hour** (`ai_rate_limits`); cached hits are unlimited. Prompts pass exact `grandfatherCapActive`, cap %, and window facts so models never invent a cap when uncapped. Failed providers degrade cleanly to a deterministic fallback.
- **Data Handling:** When you run the buyer panel, the top impacted accounts and summary metrics from your cohort are sent to Anthropic, OpenAI, and Google through Netlify AI Gateway; the gateway itself does not store prompts or outputs ([Netlify AI Gateway docs](https://docs.netlify.com/build/ai-gateway/overview/)).

---

## Backlash Pattern Matching & Scoring Rubric

`POST /api/backlash-match` ranks 6 documented SaaS pricing backlashes without embeddings, returning `patternMatchScore`, `metricScore`, and `textScore` separately:

- **`metricScore` (0-75):** `GREATEST(0, 1 - L2_distance(scenario_sig, case_sig) / 2.0) * 75` across 4 normalized metrics: `[shock_rate, median_delta, enterprise_shock_ratio, overage_sensitivity]`.
- **`textScore` (0-25):** `LEAST(25, ts_rank(search_tsv, websearch_to_tsquery('english', query)) * 100)`.
- **`patternMatchScore` (0-100):** `metricScore + textScore`.

**Documented Sources (all verified HTTP 200):**
[Unity (2023)](https://unity.com/blog/unity-is-canceling-the-runtime-fee) | [Heroku (2022)](https://www.heroku.com/blog/next-chapter/) | [Docker (2023)](https://www.docker.com/blog/no-longer-sunsetting-the-free-team-plan/) | [Reddit (2023)](https://en.wikipedia.org/wiki/2023_Reddit_API_controversy) | [Broadcom/VMware (2024)](https://en.wikipedia.org/wiki/VMware#Acquisition_by_Broadcom) | [Adobe (2024)](https://www.theverge.com/2024/6/17/24180196/adobe-us-ftc-doj-sues-subscriptions-cancel)

---

## Tests

```bash
# Local deterministic SQL-math unit tests (5 tests, zero DB writes)
node --test tests/sql-math.test.mjs

# Production smoke checks (10 checks; no user cohorts or scenarios written; backlash-match uses cached default input)
bash tests/smoke.sh
```

---

## Setup & Deployment

```bash
git clone https://github.com/mystiquemide/priceshock.git
cd priceshock
npm install
cp .env.example .env
npx netlify dev
```

Deploy to Netlify (`netlify.toml` runs `npm run build`, provisions Netlify Database, and applies `netlify/database/migrations/`):
```bash
npx netlify link --id <your-site-id>
npx netlify deploy --prod
```

---

## Honest Limits

- **Synthetic Default Cohort:** The 50-account sample (`default-synthetic-50`) is **synthetic sample data** (`isSynthetic: true`).
- **No Embeddings:** Netlify AI Gateway does not expose an `/embeddings` endpoint; backlash matching uses Postgres `tsvector` full-text search and SQL metric distance.
- **Scope:** USD only; no live writeback to Stripe, Orb, or Metronome; migration emails are short copy-ready drafts.
- **Privacy & Audit:** Uploaded cohorts require `ownerToken` and auto-delete after 24 hours. Unaudited hackathon build; do not upload regulated PII.
