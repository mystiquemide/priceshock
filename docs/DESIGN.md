# PriceShock - Design System & Screen Specifications

**Tone:** Fintech (Bloomberg-clean) meets Linear precision.
**Rules:** Dark-first canvas, 1px hairline borders, `tabular-nums` on every financial figure, zero gradients, zero floating blobs, zero cartoon mascot, zero login wall, zero em dashes.

---

## 1. Design System Tokens (Tailwind v4 `@theme inline`)

### Color Palette
- `--bg-canvas`: `#090B0E` (Obsidian Slate - page background)
- `--bg-surface`: `#11151B` (Carbon Panel - cards, table container, left rail)
- `--bg-elevated`: `#171C24` (Hover rows, active tabs, input fields)
- `--border-subtle`: `#1F2630` (1px hairline structural dividers)
- `--border-strong`: `#2E3746` (Interactive focus/hover borders)
- `--text-primary`: `#F3F5F8` (Headings, primary dollar figures)
- `--text-secondary`: `#8B95A5` (Labels, table headers, helper text)
- `--text-muted`: `#5C6677` (Metadata, timestamps)
- `--accent-cyan`: `#38BDF8` (Primary interactive sliders, active controls, primary CTA)
- `--status-safe`: `#10B981` (Revenue gain, Safe <=15% delta, healthy margin)
- `--status-watch`: `#F59E0B` (Moderate spike +15% to +35%, Watch tier)
- `--status-shock`: `#EF4444` (Bill Shock >+35% spike, churn danger)
- `--status-grandfathered`: `#A78BFA` (Protected / Grandfathered account badge)

### Typography (`next/font/google`)
- **UI & Headings:** `Plus Jakarta Sans` (weights 500, 600, 700), variable `--font-sans`
- **Numbers, Deltas, Pricing Inputs:** `JetBrains Mono` (weights 400, 500, 600), variable `--font-mono`, always paired with `tabular-nums`
- **Type Scale:**
  - Hero Headline: `text-4xl md:text-5xl font-semibold tracking-tight`
  - Section Heading: `text-lg font-semibold tracking-tight`
  - KPI Value: `font-mono text-2xl font-semibold tabular-nums`
  - KPI Label: `text-xs uppercase tracking-wider text-[#8B95A5]`
  - Table Cell: `text-sm` (`font-mono tabular-nums` for numeric columns)

### Spacing, Radius & Borders
- Container max-width: `max-w-[1440px]` on `/workspace`, `max-w-6xl` on `/`.
- Card padding: `p-4` (compact Fintech density).
- Border radius: `rounded-md` (6px) for cards/inputs, `rounded-sm` (4px) for badges/buttons.
- Elevation: Flat hairline borders (`border border-[#1F2630]`), no heavy drop shadows.

---

## 2. Brand Mark & Contextual Badge

- **Logo (`src/components/brand/logo.tsx`):** 24x24 inline SVG (legible at 16px) showing two horizontal stepped slate bars bisected by a sharp `#38BDF8` diagonal threshold line + `PriceShock` wordmark in `Plus Jakarta Sans` 600.
- **Hackathon Contextual Badge (Text-Only, No Fake Official Seal):** Subtle hairline pill in footer/hero: `Built for Netlify Unwrapped | Netlify Database + AI Gateway`.

---

## 3. Component Library & States

1. **PricingSlider (`pricing-controls.tsx`):**
   - Props: `label`, `value`, `min`, `max`, `step`, `unit`, `onChange`
   - States: default, hover (cyan thumb), active dragging (instant UI value + 120ms debounced Postgres `/api/simulate` call), disabled.
2. **KpiCard (`kpi-strip.tsx`):**
   - Props: `label`, `value`, `subtext`, `tone` (`neutral | safe | watch | shock`)
   - States: loaded (mono tabular number), updating (subtle opacity transition, no layout shift), error.
3. **ShocklineMeter & DistributionBar (`shock-distribution.tsx`):**
   - Horizontal 4-segment bar (`Safe`, `Watch`, `Bill Shock`, `Grandfathered`) with crisp count + % labels and a crimson threshold marker at `+35%`.
4. **AccountMatrix (`account-matrix.tsx`):**
   - Columns: Account, Segment, Seats, Monthly Credits, Old Bill, New Bill, Delta %, Risk Tier, Grandfather Toggle.
   - Features: Sort by Delta % (default descending so worst bill-shock accounts sit at the top), filter by Risk Tier (`All`, `Bill Shock`, `Watch`, `Safe`, `Grandfathered`), search by account name, one-click per-account Grandfather switch.
   - Banner note: `Synthetic Sample Cohort (50 B2B AI SaaS Accounts)` when `is_synthetic === true`, or custom filename when CSV uploaded.
5. **BuyerPanelDrawer (`buyer-panel-drawer.tsx`):**
   - Secondary tab/panel on `/workspace` (never blocks the core slider math).
   - Top half: **Historical Backlash Matches** (3 verified real cases with pattern match score, mitigation lesson, and clickable external source link matched via Postgres full-text search + metric distance).
   - Bottom half: **3-Model Netlify AI Gateway Buyer Panel** button ("Stress-Test With Buyers") rendering 3 side-by-side cards:
     - Card 1: **Enterprise CFO** (`Anthropic Claude via Netlify AI Gateway`)
     - Card 2: **Power-User Champion** (`OpenAI GPT via Netlify AI Gateway`)
     - Card 3: **Churn-Risk SMB** (`Google Gemini via Netlify AI Gateway`)
   - Each card shows: Top Objection, Pricing Loophole / Churn Trigger, and a Copy-Ready Migration Email button.
   - States: Pre-computed instant cache badge (`Cached in Netlify DB`), Live loading skeletons per model, Partial success (failed model shows clean inline fallback without breaking the other two), Full fallback if Gateway credits are unavailable.

---

## 4. Screen Specifications

### Screen 1: Landing Page (`/`)
```text
+----------------------------------------------------------------------+
| [SVG] PriceShock                 Workspace   Watchlist   [Open App]  |
+----------------------------------------------------------------------+
|  LEFT (55%)                              RIGHT (45%)                 |
|  Built for Netlify Unwrapped             +------------------------+  |
|                                          | LIVE COHORT SNAPSHOT   |  |
|  See the bill shock                      | Net MRR: +$14,280 +18% |  |
|  before you ship the price.              | Shock (>35%): 9 accts  |  |
|                                          | [====|===|==|==] bar   |  |
|  Simulate flat-seat to hybrid/credit     | Top Spike: Acme +142%  |  |
|  pricing migrations in real Postgres     +------------------------+  |
|  SQL. Catch >35% outliers, model                                     |
|  grandfathering, stress-test with 3                                  |
|  Netlify AI Gateway AI buyer personas.                                              |
|  [ Launch War-Room -> ]  [ Upload CSV ]                              |
+----------------------------------------------------------------------+
|  01 Load Cohort in Postgres | 02 Drag Hybrid Sliders | 03 Netlify AI Gateway Panel  |
+----------------------------------------------------------------------+
```

### Screen 2: Core War-Room (`/workspace`)
```text
+----------------------------------------------------------------------+
| [SVG] PriceShock | Cohort: [Synthetic 50-Acct v] [Upload CSV] [Save] |
+--------------------+-------------------------------------------------+
| PRICING RULES      | [Net MRR] [Margin] [Break-Even] [Shock] [GF $]  |
| Presets:           +-------------------------------------------------+
| [Soft][Bal][Aggr]  | SHOCKLINE DISTRIBUTION (50 accounts)            |
|                    | [Safe 28] [Watch 11] [Bill Shock 9] [GF 2]      |
| Base Fee:   $99    +-------------------------------------------------+
| [====o---------]   | TABS: [ Account Matrix (50) ] [ Buyer Panel ]   |
| Included:  25,000  +-------------------------------------------------+
| [======o-------]   | Filter: [All][Shock][Watch][Safe][GF] [Search]  |
| Overage: $3.50/1k  | Account   Seg   Old    New   Delta   Tier  [GF] |
| [====o---------]   | Apex AI   Ent  $1200  $2910  +142%  SHOCK  [ ]  |
| GF Cap:    None    | NovaOps   Grw   $450   $740   +64%  SHOCK  [ ]  |
| [------------o-]   | ...                                             |
| GF Window:  6 mo   |                                                 |
+--------------------+-------------------------------------------------+
```

### Screen 3: Shareable Scenario (`/s/[id]`)
- Renders the exact saved KPI strip, Shockline distribution, active pricing parameters, and account matrix in read-only inspection mode with a **Clone Into Workspace** button and **Copy Share Link** button.

### Screen 4 (Stretch): Morning Watchlist (`/watchlist`)
- Daily "Accounts at Risk" feed under current pricing: highlights accounts with rising `usage_trend_pct` approaching overage thresholds or negative gross margin (`compute_cost > current_mrr * 0.7`), with a one-click **Simulate Protection Plan** button that opens `/workspace` pre-focused on those accounts.

---

## 5. Responsive Rules
- **Desktop (`>=1024px`):** Fixed 320px left control rail + fluid right workspace canvas; 5-column KPI strip; 3-column Buyer Panel grid.
- **Tablet (`768px-1023px`):** Collapsible top control panel + 2x3 KPI grid + horizontal-scroll table.
- **Mobile (`<768px`):** Stacked sliders -> 2-column KPI grid -> compact account cards (Account + Old/New + Delta badge + GF toggle).
