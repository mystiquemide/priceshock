# PriceShock - Master Build Plan & Task Breakdown

**Deadline:** Tue Dec 15, 2026, 07:59 UTC (~25 hours remaining, solo build)
**Total Core Budget:** ~13.5 hours (leaves ~11.5 hours buffer for QA, polish, and unforeseen Netlify platform issues)
**Submission Requirements:** Live public Netlify URL, Track 2 (Work Tools), Primitives (`Netlify Database` + `Netlify AI Gateway`), Team slug (`mide27145`). No video required. No production deploys after Dec 15 07:59 UTC.

---

## Cut Priority Legend
- `DO NOT CUT`: Required for a winning, reliable submission.
- `CUT THIRD`: High-value secondary primitive differentiator; keep unless severely blocked.
- `CUT SECOND`: Nice-to-have polish/upload flexibility; keep if core finishes on schedule.
- `CUT FIRST`: Stretch item; build ONLY after core + secondary are deployed and verified.

---

## Phase A: Hour-1 Platform Verification & Early Production Deploy (2.0h)

### Task 1: Create Netlify Site, Early Production Deploy & Platform Probe
- **Owner:** DevOps / Backend
- **Estimate:** 1.5h | **Complexity:** S | **Cut Priority:** `DO NOT CUT` (CRITICAL PATH)
- **Depends on:** None
- **What:** Add `netlify.toml`, create `/api/health` route that connects via `@netlify/database` (`getDatabase()`), and reports live DB health and AI Gateway status. Create the Netlify site via Netlify CLI and run the first production deploy so **Netlify Database** provisions and **Netlify AI Gateway** activates immediately.
- **Done when:** Live Netlify production URL returns HTTP 200 on `/api/health` with confirmed `db: "ok"`.

### Task 2: Database Schema, 50-Account Synthetic Seed & Verified Real Backlash Corpus
- **Owner:** Backend
- **Estimate:** 1.5h | **Complexity:** S | **Cut Priority:** `DO NOT CUT` (CRITICAL PATH)
- **Depends on:** Task 1
- **What:** Write `src/lib/db.ts` (lazy-init schema creation + idempotent seed) and `src/lib/seed-data.ts`:
  - 50 realistic synthetic B2B AI SaaS accounts (`Starter`, `Growth`, `Enterprise`, explicitly flagged `is_synthetic = true`) designed to show clear bill-shock outliers when moving from flat seats to hybrid/credit pricing.
  - 6 real, documented SaaS pricing backlash cases (Unity 2023 runtime fee, Heroku 2022 free-tier removal, Figma 2023-24 Dev Mode seat pricing, Reddit 2023 API pricing, Broadcom/VMware 2024 subscription bundling, HashiCorp/Terraform BSL/pricing friction) with verified public source URLs and normalized shock signatures.
  - Pre-computed default buyer-panel cache entry in `buyer_panel_cache` for the default scenario hash.
- **Done when:** `/api/health` reports `cohorts: 1`, `accounts: 50`, `backlash_cases: 6`, `buyer_panel_cache >= 1` on real Netlify Database.

---

## Phase B: Core Backend - Deterministic SQL Bill-Shock Engine (3.0h)

### Task 3: Deterministic Postgres SQL Simulation API (`POST /api/simulate`)
- **Owner:** Backend
- **Estimate:** 2.0h | **Complexity:** M | **Cut Priority:** `DO NOT CUT` (CRITICAL PATH)
- **Depends on:** Task 2
- **What:** Build `src/lib/simulation.ts` and `src/app/api/simulate/route.ts`. Execute parameterized Postgres SQL to compute per-account `new_bill`, `delta_dollars`, `delta_pct`, `risk_tier`, grandfathering overrides (both global cap and per-account IDs), aggregate KPIs (`currentMrr`, `projectedMrr`, `netMrrDelta`, `grossMarginPct`, `breakEvenChurnPct`, `billShockCount`, `grandfatherCostMonthly`), 4-bucket distribution counts, and SHA-256 `scenarioHash`.
- **Done when:** `curl -X POST /api/simulate` returns exact deterministic numbers matching hand-verified math across 3 slider presets and grandfathering toggles in <300ms.

### Task 4: Scenario Persistence (`POST /api/scenarios`, `GET /api/scenarios/[id]`) & CSV Cohort Upload (`POST /api/cohorts`)
- **Owner:** Backend
- **Estimate:** 1.5h | **Complexity:** S | **Cut Priority:** Scenarios `DO NOT CUT`; CSV upload `CUT SECOND`
- **Depends on:** Task 3
- **What:** Persist scenario snapshots to Postgres with short shareable IDs (`ps_xxxxxx`), fetch saved scenarios by ID, and implement forgiving CSV/JSON cohort upload with row-level 400 validation.
- **Done when:** `curl` round-trips saving + loading a scenario by ID and uploading a valid 5-row CSV creates a new queryable cohort in Postgres.

---

## Phase C: Core Frontend - Interactive Slider War-Room & Shareable Views (4.5h)

### Task 5: Fintech Design System Shell, Brand Mark & Minimal Nav
- **Owner:** Frontend
- **Estimate:** 1.0h | **Complexity:** S | **Cut Priority:** `DO NOT CUT`
- **Depends on:** Task 1
- **What:** Configure `Plus Jakarta Sans` + `JetBrains Mono` in `src/app/layout.tsx`, apply `#090B0E` / `#11151B` / `#1F2630` Tailwind v4 tokens in `src/app/globals.css`, create inline SVG `PriceShock` logo mark, and clean up `nav.tsx` and `footer.tsx` (removing all boilerplate copy and `/api/auth/signin` links).
- **Done when:** `npx next build` passes with zero errors and `/` renders dark Fintech shell cleanly.

### Task 6: Interactive War-Room Workspace (`/workspace`)
- **Owner:** Frontend
- **Estimate:** 2.5h | **Complexity:** M | **Cut Priority:** `DO NOT CUT` (CRITICAL PATH)
- **Depends on:** Tasks 3, 4, 5
- **What:** Build the full `/workspace` experience:
  - Left rail: 5 live sliders (Base Fee, Included Credits, Overage Rate, Grandfathering Cap, Grandfathering Window), 3 presets (*Soft Landing*, *Balanced Hybrid*, *Aggressive Usage*), cohort switcher + CSV upload modal, and **Save & Share Scenario** button.
  - Top KPI strip: 5 `tabular-nums` cards (Net MRR Delta, Gross Margin, Break-Even Churn, Bill Shock Count, Grandfathering Cost).
  - Shockline 4-bucket distribution bar chart.
  - Sortable/filterable Account Matrix with per-account Grandfather toggle and explicit `Synthetic Sample Cohort (50 B2B AI SaaS Accounts)` badge.
- **Done when:** Dragging any slider recalculates all 50 accounts and KPIs live from `/api/simulate` with smooth UI updates and zero console errors.

### Task 7: Shareable Scenario Page (`/s/[id]`) & Landing Page (`/`)
- **Owner:** Frontend
- **Estimate:** 1.5h | **Complexity:** S | **Cut Priority:** `/s/[id]` `DO NOT CUT`; Landing polish `CUT SECOND`
- **Depends on:** Task 6
- **What:** Build `/s/[id]` (renders saved scenario KPIs, rules, and account table + "Clone Into Workspace" button) and rebuild `/` with sharp Fintech hero, live mini cohort preview card, 3-step workflow strip, and Netlify Database + AI Gateway architecture strip.
- **Done when:** Saving a scenario on `/workspace` yields a working `/s/[id]` URL that survives page reload, and `/` links cleanly into `/workspace`.

### Checkpoint 1 (Core Complete & Deployed - ~Hour 9.5)
- Deploy Core to Netlify production, smoke-test live URL (`/`, `/workspace`, `/s/[id]`, `/api/simulate`). At this point we already have a complete, rock-solid, submittable Netlify Database Work Tool.

---

## Phase D: Secondary Differentiators - Backlash Matcher & Cached 3-Model AI Gateway Panel (3.0h)

### Task 8: Historical Backlash Matcher (`POST /api/backlash-match`)
- **Owner:** Backend
- **Estimate:** 1.0h | **Complexity:** S | **Cut Priority:** `CUT THIRD`
- **Depends on:** Task 2
- **What:** Query `backlash_cases` via Postgres full-text search (`tsvector` / `ts_rank`) + SQL Euclidean metric distance over normalized cohort shock metrics, cached in `backlash_query_cache`. Return top 3 real documented cases with clickable `sourceUrl`, similarity %, and `matchingMode: "postgres-fts-and-metric-distance"`.
- **Done when:** `curl -X POST /api/backlash-match` returns 3 real cases with valid external URLs and deterministic similarity rankings.

### Task 9: Cached 3-Model ZDR Buyer Revolt Panel (`POST /api/buyer-panel` + Drawer UI)
- **Owner:** Backend + Frontend
- **Estimate:** 2.0h | **Complexity:** M | **Cut Priority:** `CUT THIRD`
- **Depends on:** Tasks 3, 6, 8
- **What:** Implement `src/lib/ai-gateway.ts` calling Anthropic Claude (*Enterprise CFO*), OpenAI GPT (*Power-User Champion*), and Google Gemini (*Churn-Risk SMB*) in parallel via Netlify AI Gateway (ZDR, zero API keys). Cache results in `buyer_panel_cache` by `scenarioHash`; return pre-computed cache instantly on the default scenario; gracefully degrade per-model or to deterministic fallback if Gateway fails. Wire into the secondary **Buyer Panel** tab in `/workspace` with copy-ready migration emails.
- **Done when:** Default scenario returns instant cached 3-model panel; modified slider scenario executes live Netlify AI Gateway calls, caches the result in Postgres, and displays all 3 personas + copyable emails.

---

## Phase E: Stretch Work-Tool Feature (1.5h - Cut First If Behind)

### Task 10 (STRETCH): Morning "Accounts at Risk" Watchlist (`/watchlist`)
- **Owner:** Backend + Frontend
- **Estimate:** 1.5h | **Complexity:** S | **Cut Priority:** `CUT FIRST`
- **Depends on:** Task 6, Checkpoint 1 deployed
- **What:** Add `GET /api/watchlist` and `/watchlist` showing accounts whose current `usage_trend_pct` or `compute_cost / current_mrr` ratio puts them at risk of margin inversion or overage shock this week, with a one-click "Simulate Protection Plan" button into `/workspace`. Makes PriceShock feel like an everyday morning Work Tool.
- **Done when:** `/watchlist` renders live Postgres risk rows and links directly into `/workspace`.

---

## Phase F: Final QA, Audit, README & Production Freeze (1.5h)

### Task 11: End-to-End QA, Security/Audit Pass, README & Final Production Deploy
- **Owner:** QA + DevOps
- **Estimate:** 1.5h | **Complexity:** S | **Cut Priority:** `DO NOT CUT`
- **Depends on:** Tasks 1-9 (and 10 if completed)
- **What:** Run `npx next build`, verify every endpoint on the live Netlify URL via `curl`, check mobile/desktop layout and zero console errors, update `README.md` with architecture diagram, live URL, honest synthetic-data + `vectorMode` notes, and Netlify primitives breakdown. Freeze production deploys well before **Dec 15, 07:59 UTC** and verify app is free, no-login, and public.
- **Done when:** Live Netlify production URL passes all acceptance criteria and is ready for submission at `https://www.netlify.com/unwrapped/submit/`.
