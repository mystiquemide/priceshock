# PriceShock - Product Requirements Document (PRD)

**Project:** PriceShock (SaaS Pricing Migration & Bill-Shock War-Room)
**Event:** Netlify Unwrapped Hackathon (Track 2: Work Tools)
**Deadline:** Tue Dec 15, 2026, 07:59 UTC
**Owner:** MystiqueMide (Solo Build)
**Primitives:** Netlify Database (Neon-backed serverless Postgres with SQL analytics and full-text search) and Netlify AI Gateway (Zero Data Retention multi-provider routing: Claude, GPT, Gemini)

---

## 1. Overview

### What It Is
PriceShock is a pre-launch SaaS pricing migration and bill-shock simulator built for founders, Product leads, and RevOps teams moving from flat per-seat subscriptions to hybrid or credit-based pricing.

At its core, PriceShock runs deterministic account-level SQL simulations inside **Netlify Database (Postgres)** over an uploaded customer usage cohort (or a pre-loaded 50-account B2B AI SaaS sample cohort). Dragging pricing sliders (base platform fee, included credits, overage rate, grandfathering cap, grandfathering window) recalculates every account's old bill, new bill, percentage delta, gross margin, break-even churn, and bill-shock risk tier live.

As a secondary, on-demand layer, PriceShock uses **Netlify Database (Postgres full-text search + SQL metric distance)** to match the proposed migration against real historical SaaS pricing backlash patterns and **Netlify AI Gateway (ZDR)** to run a 3-model adversarial buyer panel (Claude as Enterprise CFO, GPT as Power-User Champion, Gemini as Churn-Risk SMB) against the top bill-shock accounts, outputting concrete pricing loopholes and ready-to-send grandfathering emails.

### Why It Matters Now
Many AI and B2B SaaS teams are moving from flat per-seat subscriptions to hybrid or credit-based pricing because variable LLM and compute costs compress flat-rate margins. Billing platforms (Orb, Metronome, Stripe) only meter after you commit, while spreadsheets break on tiered credits, rollover rules, and grandfathering thresholds. PriceShock eliminates blind pricing launches in 60 seconds without ripping out your billing stack.

---

## 2. User Roles

1. **Founder / Head of Product (Primary):** Needs to design a seat-to-hybrid pricing transition, see exact net MRR and gross margin deltas, isolate >35% bill-shock accounts, and test grandfathering rules before presenting to the board or customers.
2. **RevOps / Finance Lead (Secondary):** Needs to upload an account CSV (seats, monthly usage/credits, current MRR, segment), export or share a persisted scenario link (`/s/[id]`), and quantify grandfathering cost per month.
3. **Hackathon Judge / Evaluator (Demo Persona):** Lands on `/` with zero login wall, enters `/workspace` in one click, drags sliders over a pre-loaded 50-account B2B AI SaaS cohort, toggles grandfathering, saves a shareable Postgres scenario, and optionally triggers the 3-model ZDR buyer panel.

---

## 3. Core Features (Prioritized)

### Core Tier (Must-Have - Postgres Math & Live Slider Demo)
1. **Cohort Data Layer & CSV/JSON Upload (Netlify Database Postgres):**
   - Pre-seeded realistic 50-account B2B AI SaaS cohort (`Starter`, `Growth`, `Enterprise` segments with seats, monthly credit usage, current MRR, and estimated compute cost).
   - Forgiving CSV/JSON uploader that validates and persists custom user cohorts into Postgres.
2. **Interactive Hybrid Pricing Rule Controls:**
   - Real-time sliders for: Base Platform Fee ($/mo), Included Credits/mo, Overage Rate ($ per 1k credits), Max Bill-Shock Cap / Grandfathering Cap (% max increase), and Grandfathering Window (months).
   - One-click preset profiles: *Soft Landing*, *Balanced Hybrid*, *Aggressive Usage*.
3. **Deterministic Postgres Bill-Shock Engine:**
   - Server-side SQL computation via `@netlify/database` returning:
     - Top KPI strip: Current MRR, Projected MRR, Net MRR Delta ($ and %), Gross Margin %, Break-Even Churn %, Bill-Shock Account Count (>35% spike), and Monthly Grandfathering Cost ($).
     - Account-level matrix: Account Name, Segment, Seats, Usage, Old Bill, New Bill, $ Delta, % Delta, Risk Tier (`Safe`, `Watch`, `Bill Shock`, `Grandfathered`), and per-account grandfather toggle.
     - Distribution bar chart showing account count across delta buckets (`<0%`, `0-15%`, `15-35%`, `>35%`).
4. **Scenario Persistence & Shareable URLs:**
   - Save any slider configuration + grandfathering overrides to Netlify Database and open a read/clone shareable URL (`/s/[id]`).

### Secondary Tier (High-Impact Differentiator - On-Demand Drawer/Tab)
5. **Historical Pricing Backlash Matcher (Postgres Full-Text Search + Metric Distance):**
   - Seeded corpus of 6 real, documented SaaS pricing backlash cases (Unity, Heroku, Docker, Reddit, Broadcom/VMware, Adobe) with verified public source URLs stored in Postgres with generated `tsvector` search columns and normalized shock signatures.
   - Matches the active scenario's shock profile via Postgres `ts_rank` full-text search plus SQL Euclidean metric distance to surface closest historical failure modes and mitigation lessons.
6. **3-Model ZDR Buyer Revolt Panel & Migration Playbook (Netlify AI Gateway):**
   - On-demand trigger ("Stress-Test With Buyers") calling **Anthropic Claude** (*Enterprise CFO*), **OpenAI GPT** (*Power-User Champion*), and **Google Gemini** (*Churn-Risk SMB*) in parallel through Netlify AI Gateway (ZDR, zero user API keys).
   - Feeds each persona their exact top-shock account numbers from Postgres and returns: concrete objection, pricing loophole/churn trigger, and a copy-ready grandfathering/migration email per cohort.

---

## 4. User Stories

- **US-1:** As a founder, I want to open the workspace with a realistic pre-loaded SaaS cohort so I can drag hybrid pricing sliders and see bill-shock math in under 5 seconds without creating an account.
- **US-2:** As a RevOps lead, I want to upload my own CSV of customer seats, monthly credits, and current MRR so I can run the Postgres bill-shock engine on my real accounts.
- **US-3:** As a founder, I want to adjust Base Fee, Included Credits, Overage Rate, and Grandfathering Cap sliders and watch every account's New Bill, % Delta, Gross Margin, and Break-Even Churn recalculate live from Netlify Database.
- **US-4:** As a Head of Product, I want to toggle grandfathering on individual high-value accounts (or apply a global cap) so I can see the exact monthly revenue cost of protecting key customers from >35% bill shock.
- **US-5:** As a founder, I want to save a scenario snapshot to Postgres and copy a shareable URL (`/s/[id]`) so my co-founder or board can inspect the exact model.
- **US-6:** As a founder, I want to see which historical SaaS pricing backlashes (matched via Postgres full-text search and metric distance) resemble my current shock distribution so I avoid repeating famous pricing mistakes.
- **US-7:** As a Head of Product, I want to click "Stress-Test With Buyers" to get parallel ZDR critiques from Claude (Enterprise CFO), GPT (Power-User Champion), and Gemini (Churn-Risk SMB) plus copy-ready grandfathering emails grounded in my actual Postgres numbers.

---

## 5. Acceptance Criteria

- **AC-1 (Zero-Friction Load):** Visiting `/workspace` loads the 50-account Postgres cohort and renders KPI strip + account matrix + distribution chart in <2 seconds with zero auth wall.
- **AC-2 (Deterministic SQL Math):** `POST /api/simulate` executes parameterized SQL against `@netlify/database` and returns exact account deltas, aggregate MRR delta, gross margin %, break-even churn %, and bill-shock counts matching manual verification within $0.01.
- **AC-3 (CSV Upload):** Uploading a valid CSV (`account_name, segment, seats, monthly_credits, current_mrr, compute_cost`) inserts a new cohort in Postgres and immediately switches the workspace to that cohort; malformed CSVs return a clear 400 validation error.
- **AC-4 (Grandfathering Override):** Toggling grandfathering on an account or setting a global cap (e.g., 20% max increase) immediately updates that account's status to `Grandfathered`, recalculates `new_bill`, and updates `grandfathering_cost_monthly`.
- **AC-5 (Shareable Scenarios):** `POST /api/scenarios` persists a scenario to Postgres and returns an ID; `GET /s/[id]` renders the exact saved sliders, KPIs, and account table.
- **AC-6 (Backlash Match):** `POST /api/backlash-match` queries Netlify Database (Postgres `tsvector` full-text search + SQL Euclidean metric distance) and returns the top 3 matching documented pricing backlash cases with verified source URLs, similarity scores, and mitigation takeaways.
- **AC-7 (3-Model AI Gateway Panel):** `POST /api/buyer-panel` invokes OpenAI, Anthropic, and Google Gemini in parallel via Netlify AI Gateway (zero hardcoded keys), handles partial provider failure gracefully with clear per-model status, and returns structured persona critiques + migration email drafts grounded in the top bill-shock accounts.

---

## 6. RICE Backlog

| Rank | Feature | Reach | Impact | Confidence | Effort (hrs) | RICE Score | Tier |
|---|---|---|---|---|---|---|---|
| 1 | Netlify Database schema + 50-account seed + SQL simulation engine | 10 | 3 | 100% | 3.0 | 10.0 | Core |
| 2 | Interactive Slider Workspace (`/workspace`) + KPI strip + Account Matrix | 10 | 3 | 100% | 4.0 | 7.5 | Core |
| 3 | Grandfathering cap + per-account toggle + presets | 9 | 3 | 95% | 2.0 | 12.8 | Core |
| 4 | Scenario Save & Shareable URL (`/s/[id]`) | 8 | 2 | 100% | 1.5 | 10.7 | Core |
| 5 | CSV/JSON Cohort Uploader with validation | 8 | 2 | 90% | 2.0 | 7.2 | Core |
| 6 | 3-Model ZDR Buyer Revolt Panel & Migration Emails (Netlify AI Gateway) | 9 | 3 | 85% | 3.0 | 7.7 | Secondary |
| 7 | Historical Pricing Backlash Matcher (Postgres FTS + Metric Distance) | 8 | 2 | 85% | 2.0 | 6.8 | Secondary |
| 8 | Fintech Landing Page (`/`) + Live Mini Preview + Primitive Strip | 10 | 2 | 95% | 2.0 | 9.5 | Core |

---

## 7. KPIs

- **Simulation Latency:** `POST /api/simulate` Postgres round-trip < 300ms for 50-500 accounts.
- **Time-to-First-Shock:** Judge lands on `/` and sees live slider-driven bill-shock changes in < 10 seconds.
- **Math Accuracy:** 100% deterministic agreement between Postgres SQL outputs and unit-test fixtures (0.00% LLM arithmetic error).
- **Primitive Utilization:** 100% of core persistence, SQL bill-shock simulation, backlash matching, and caching powered by `@netlify/database` (serverless Postgres), and 100% of live buyer-panel inference routed through **Netlify AI Gateway** across 3 providers (Anthropic, OpenAI, Gemini) with ZDR.
- **End-to-End Reliability:** Zero console errors, zero 500s across all endpoints, clean `next build` and live Netlify production deploy.

---

## 8. Out of Scope (Strict MVP Guardrails)

- User authentication / OAuth / multi-tenant team permissions (zero login wall for hackathon evaluation).
- Direct Stripe / Orb / Metronome live billing writes or production invoice mutations.
- Multi-currency FX conversion (USD only for MVP).
- PDF export or complex BI report builders (use shareable `/s/[id]` URL + copyable migration emails instead).
- Automated email sending (copy-to-clipboard migration email drafts only).

---

## 9. Go-to-Market (Post-Hackathon Path)

- **Hackathon Launch:** Live Netlify URL + 90-second slider-to-shock demo video + X launch thread tagging Netlify Unwrapped.
- **Startup Wedge:** Free pre-migration Bill-Shock Simulator (`priceshock`) -> paid continuous **AI Margin & Credit-Overage Guardrail** ($199-$499/mo) synced read-only with Stripe + LLM usage telemetry for seed-to-Series B AI SaaS teams.
