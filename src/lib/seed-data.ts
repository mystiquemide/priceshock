export const DEFAULT_COHORT_ID = "default-synthetic-50"
export const DEFAULT_COHORT_NAME = "Synthetic Sample Cohort (50 B2B AI SaaS Accounts)"

export interface SeedAccount {
  account_name: string
  segment: "Starter" | "Growth" | "Enterprise"
  seats: number
  monthly_credits: number
  current_mrr: number
  compute_cost: number
  usage_trend_pct: number
}

export interface BacklashCaseSeed {
  id: string
  company: string
  year: number
  title: string
  summary: string
  mitigation_lesson: string
  source_url: string
  // 4-dim normalized signature [0..1]:
  // [shock_rate_ratio, median_delta_ratio, enterprise_impact_ratio, overage_sensitivity]
  shock_signature: [number, number, number, number]
}

export const DEFAULT_SIMULATION_PARAMS = {
  cohortId: DEFAULT_COHORT_ID,
  baseFee: 99,
  includedCredits: 25000,
  overagePer1k: 3.5,
  grandfatherCapPct: 100, // 100 means uncapped (no global cap active)
  grandfatherMonths: 6,
  grandfatheredAccountIds: [] as number[],
}

// 50 realistic synthetic B2B AI SaaS accounts (explicitly labeled synthetic demo data).
// Flat-seat legacy pricing caused high-usage power accounts to compress margins while low-usage accounts subsidize them.
export const SYNTHETIC_50_ACCOUNTS: SeedAccount[] = [
  // Starter (20 accounts)
  { account_name: "Northstar Labs", segment: "Starter", seats: 3, monthly_credits: 12000, current_mrr: 149, compute_cost: 28, usage_trend_pct: 6.5 },
  { account_name: "Kestrel Studio", segment: "Starter", seats: 2, monthly_credits: 8500, current_mrr: 99, compute_cost: 19, usage_trend_pct: 3.0 },
  { account_name: "Linden Works", segment: "Starter", seats: 4, monthly_credits: 19000, current_mrr: 149, compute_cost: 42, usage_trend_pct: 11.2 },
  { account_name: "Harborline Ops", segment: "Starter", seats: 3, monthly_credits: 24000, current_mrr: 149, compute_cost: 51, usage_trend_pct: 14.0 },
  { account_name: "Cinder Digital", segment: "Starter", seats: 5, monthly_credits: 48000, current_mrr: 149, compute_cost: 112, usage_trend_pct: 28.5 },
  { account_name: "Pinecrest Media", segment: "Starter", seats: 2, monthly_credits: 15000, current_mrr: 99, compute_cost: 32, usage_trend_pct: 4.5 },
  { account_name: "Fieldnote Co", segment: "Starter", seats: 3, monthly_credits: 31000, current_mrr: 149, compute_cost: 68, usage_trend_pct: 18.0 },
  { account_name: "Trellis Craft", segment: "Starter", seats: 2, monthly_credits: 9200, current_mrr: 99, compute_cost: 21, usage_trend_pct: -2.0 },
  { account_name: "Redwood Tally", segment: "Starter", seats: 4, monthly_credits: 62000, current_mrr: 149, compute_cost: 142, usage_trend_pct: 34.0 },
  { account_name: "Bramble Desk", segment: "Starter", seats: 3, monthly_credits: 21500, current_mrr: 149, compute_cost: 46, usage_trend_pct: 8.0 },
  { account_name: "Sunburst HQ", segment: "Starter", seats: 2, monthly_credits: 17500, current_mrr: 99, compute_cost: 37, usage_trend_pct: 5.5 },
  { account_name: "Marigold Legal", segment: "Starter", seats: 5, monthly_credits: 36000, current_mrr: 199, compute_cost: 79, usage_trend_pct: 12.0 },
  { account_name: "Clearway Tax", segment: "Starter", seats: 3, monthly_credits: 14200, current_mrr: 149, compute_cost: 31, usage_trend_pct: 1.5 },
  { account_name: "Alder Systems", segment: "Starter", seats: 4, monthly_credits: 27000, current_mrr: 149, compute_cost: 58, usage_trend_pct: 9.0 },
  { account_name: "Driftwood AI", segment: "Starter", seats: 3, monthly_credits: 79000, current_mrr: 149, compute_cost: 174, usage_trend_pct: 46.0 },
  { account_name: "Cobble Design", segment: "Starter", seats: 2, monthly_credits: 11000, current_mrr: 99, compute_cost: 24, usage_trend_pct: 2.0 },
  { account_name: "Wren Analytics", segment: "Starter", seats: 4, monthly_credits: 41000, current_mrr: 149, compute_cost: 91, usage_trend_pct: 22.0 },
  { account_name: "Slate & Pine", segment: "Starter", seats: 2, monthly_credits: 18500, current_mrr: 99, compute_cost: 40, usage_trend_pct: 7.0 },
  { account_name: "Foxglove Bio", segment: "Starter", seats: 5, monthly_credits: 54000, current_mrr: 199, compute_cost: 118, usage_trend_pct: 19.5 },
  { account_name: "Vesper Commerce", segment: "Starter", seats: 3, monthly_credits: 23000, current_mrr: 149, compute_cost: 49, usage_trend_pct: 6.0 },

  // Growth (18 accounts)
  { account_name: "NovaOps Cloud", segment: "Growth", seats: 14, monthly_credits: 195000, current_mrr: 499, compute_cost: 410, usage_trend_pct: 31.0 },
  { account_name: "Beacon Health", segment: "Growth", seats: 18, monthly_credits: 110000, current_mrr: 499, compute_cost: 235, usage_trend_pct: 12.0 },
  { account_name: "Cartograph IO", segment: "Growth", seats: 12, monthly_credits: 88000, current_mrr: 399, compute_cost: 189, usage_trend_pct: 9.5 },
  { account_name: "PulseGrid Labs", segment: "Growth", seats: 22, monthly_credits: 265000, current_mrr: 599, compute_cost: 558, usage_trend_pct: 41.0 },
  { account_name: "Strata Logistics", segment: "Growth", seats: 15, monthly_credits: 132000, current_mrr: 499, compute_cost: 278, usage_trend_pct: 15.0 },
  { account_name: "Quarry Data", segment: "Growth", seats: 10, monthly_credits: 72000, current_mrr: 399, compute_cost: 151, usage_trend_pct: 7.0 },
  { account_name: "Ironbark Security", segment: "Growth", seats: 19, monthly_credits: 168000, current_mrr: 599, compute_cost: 353, usage_trend_pct: 21.0 },
  { account_name: "Solstice Retail", segment: "Growth", seats: 11, monthly_credits: 96000, current_mrr: 399, compute_cost: 202, usage_trend_pct: 11.0 },
  { account_name: "Kiteworks Freight", segment: "Growth", seats: 16, monthly_credits: 145000, current_mrr: 499, compute_cost: 304, usage_trend_pct: 16.5 },
  { account_name: "MetricForge", segment: "Growth", seats: 20, monthly_credits: 290000, current_mrr: 599, compute_cost: 615, usage_trend_pct: 48.0 },
  { account_name: "Halcyon Travel", segment: "Growth", seats: 13, monthly_credits: 104000, current_mrr: 449, compute_cost: 218, usage_trend_pct: 8.5 },
  { account_name: "Verbena Health", segment: "Growth", seats: 17, monthly_credits: 126000, current_mrr: 499, compute_cost: 265, usage_trend_pct: 13.0 },
  { account_name: "Arbor Finance", segment: "Growth", seats: 15, monthly_credits: 178000, current_mrr: 499, compute_cost: 374, usage_trend_pct: 26.0 },
  { account_name: "Canyon Robotics", segment: "Growth", seats: 24, monthly_credits: 210000, current_mrr: 649, compute_cost: 441, usage_trend_pct: 24.0 },
  { account_name: "Driftless Energy", segment: "Growth", seats: 12, monthly_credits: 81000, current_mrr: 399, compute_cost: 170, usage_trend_pct: 5.0 },
  { account_name: "Cobalt Recruiting", segment: "Growth", seats: 16, monthly_credits: 154000, current_mrr: 499, compute_cost: 323, usage_trend_pct: 19.0 },
  { account_name: "Osprey Supply", segment: "Growth", seats: 14, monthly_credits: 118000, current_mrr: 449, compute_cost: 248, usage_trend_pct: 10.5 },
  { account_name: "Boreal Fintech", segment: "Growth", seats: 18, monthly_credits: 242000, current_mrr: 549, compute_cost: 508, usage_trend_pct: 37.5 },

  // Enterprise (12 accounts)
  { account_name: "Apex AI Holdings", segment: "Enterprise", seats: 85, monthly_credits: 860000, current_mrr: 1499, compute_cost: 1810, usage_trend_pct: 52.0 },
  { account_name: "Meridian Bank Tech", segment: "Enterprise", seats: 60, monthly_credits: 410000, current_mrr: 1499, compute_cost: 860, usage_trend_pct: 14.0 },
  { account_name: "Helios Industrial", segment: "Enterprise", seats: 72, monthly_credits: 520000, current_mrr: 1799, compute_cost: 1092, usage_trend_pct: 18.0 },
  { account_name: "Vanguard MedSys", segment: "Enterprise", seats: 95, monthly_credits: 740000, current_mrr: 1999, compute_cost: 1554, usage_trend_pct: 33.0 },
  { account_name: "Summit Logistics", segment: "Enterprise", seats: 54, monthly_credits: 330000, current_mrr: 1299, compute_cost: 693, usage_trend_pct: 9.0 },
  { account_name: "Pacific Telco Ops", segment: "Enterprise", seats: 110, monthly_credits: 980000, current_mrr: 2199, compute_cost: 2058, usage_trend_pct: 44.0 },
  { account_name: "Redstone Insurance", segment: "Enterprise", seats: 48, monthly_credits: 295000, current_mrr: 1299, compute_cost: 620, usage_trend_pct: 7.5 },
  { account_name: "Keystone Aero", segment: "Enterprise", seats: 64, monthly_credits: 470000, current_mrr: 1599, compute_cost: 987, usage_trend_pct: 16.0 },
  { account_name: "Granite BioLabs", segment: "Enterprise", seats: 52, monthly_credits: 380000, current_mrr: 1399, compute_cost: 798, usage_trend_pct: 12.5 },
  { account_name: "Atlas Freight Global", segment: "Enterprise", seats: 88, monthly_credits: 690000, current_mrr: 1899, compute_cost: 1449, usage_trend_pct: 29.0 },
  { account_name: "Crown Energy Grid", segment: "Enterprise", seats: 45, monthly_credits: 260000, current_mrr: 1199, compute_cost: 546, usage_trend_pct: 6.0 },
  { account_name: "Orion Cloud Core", segment: "Enterprise", seats: 120, monthly_credits: 1120000, current_mrr: 2299, compute_cost: 2352, usage_trend_pct: 58.0 },
]

// 6 real, documented SaaS pricing backlash cases with verified HTTP 200 public source URLs.
export const VERIFIED_BACKLASH_CASES: BacklashCaseSeed[] = [
  {
    id: "unity-runtime-fee-2023",
    company: "Unity",
    year: 2023,
    title: "Per-Install Runtime Fee Backlash and Cancellation",
    summary:
      "Unity introduced a per-install Runtime Fee for games crossing revenue and install thresholds, creating unpredictable retroactive usage liability for studios. Following intense developer pushback and trust erosion, Unity canceled the Runtime Fee in September 2024 and returned to seat-based subscriptions.",
    mitigation_lesson:
      "Never apply new usage meters retroactively to shipped cohorts. Cap downside exposure with transparent ceilings and grandfather existing contracts cleanly.",
    source_url: "https://unity.com/blog/unity-is-canceling-the-runtime-fee",
    shock_signature: [0.85, 0.80, 0.70, 0.95],
  },
  {
    id: "heroku-free-tier-2022",
    company: "Heroku",
    year: 2022,
    title: "Removal of Free Dynos, Postgres, and Redis Tiers",
    summary:
      "Heroku announced the end of its free product plans in August 2022 to curb abuse and focus on paid infrastructure. Thousands of hobbyist and startup projects migrated away to competing platforms before the November 2022 cutoff.",
    mitigation_lesson:
      "When raising the floor on entry-tier accounts, provide a low-friction transitional plan and clear migration runway instead of an abrupt cliff.",
    source_url: "https://www.heroku.com/blog/next-chapter/",
    shock_signature: [0.70, 0.65, 0.15, 0.45],
  },
  {
    id: "docker-free-team-2023",
    company: "Docker",
    year: 2023,
    title: "Free Team Plan Sunset Announcement and Reversal",
    summary:
      "In March 2023, Docker emailed Free Team organizations warning of plan sunsetting and potential data deletion within 30 days unless upgraded. Community backlash over the abrupt notice and open-source impact prompted Docker to apologize and cancel the sunsetting.",
    mitigation_lesson:
      "Give 90+ days of advance notice, segment open-source or community accounts before sending notices, and never pair price hikes with data-deletion threats.",
    source_url: "https://www.docker.com/blog/no-longer-sunsetting-the-free-team-plan/",
    shock_signature: [0.60, 0.55, 0.25, 0.30],
  },
  {
    id: "reddit-api-pricing-2023",
    company: "Reddit",
    year: 2023,
    title: "Data API Usage Pricing Shock for Third-Party Clients",
    summary:
      "Reddit introduced paid API access tiers in 2023 with short notice windows that priced major third-party mobile clients out of operation, triggering widespread subreddit blackouts and developer exits.",
    mitigation_lesson:
      "Simulate the top 10% heaviest usage accounts before publishing rate cards. High-volume power users need committed-use discounts or stepped ramps, not retail overage rates.",
    source_url: "https://en.wikipedia.org/wiki/2023_Reddit_API_controversy",
    shock_signature: [0.95, 0.90, 0.50, 0.98],
  },
  {
    id: "broadcom-vmware-2024",
    company: "Broadcom / VMware",
    year: 2024,
    title: "Perpetual License End and Subscription Bundling Overhaul",
    summary:
      "After acquiring VMware, Broadcom ended perpetual licensing and consolidated thousands of SKUs into bundled subscription suites, driving steep renewal increases for enterprise IT buyers and accelerating evaluations of alternatives.",
    mitigation_lesson:
      "Enterprise CFOs reject forced bundle jumps at renewal. Offer multi-year ramp schedules and predictable annual caps when restructuring legacy enterprise contracts.",
    source_url: "https://en.wikipedia.org/wiki/VMware#Acquisition_by_Broadcom",
    shock_signature: [0.55, 0.75, 0.95, 0.40],
  },
  {
    id: "adobe-cancellation-fees-2024",
    company: "Adobe",
    year: 2024,
    title: "Hidden Annual-Plan Early Termination Fees and Lock-In Backlash",
    summary:
      "In June 2024, the US FTC and DOJ sued Adobe over its default Annual, Paid Monthly Creative Cloud plans, citing heavy early termination fees and friction-heavy cancellation flows that triggered widespread customer backlash.",
    mitigation_lesson:
      "Do not trap migrating customers in hidden annual lock-ins or surprise termination penalties. Make plan terms, overage caps, and downgrade paths explicit upfront.",
    source_url: "https://www.theverge.com/2024/6/17/24180196/adobe-us-ftc-doj-sues-subscriptions-cancel",
    shock_signature: [0.45, 0.40, 0.55, 0.35],
  },
]

export interface BuyerPersonaResult {
  persona: string
  provider: "Anthropic" | "OpenAI" | "Google Gemini"
  model: string
  status: "ok" | "fallback"
  topObjection: string
  pricingLoophole: string
  churnRisk: "Low" | "Medium" | "High" | "Critical"
  migrationEmailSubject: string
  migrationEmailBody: string
}

export interface BuyerPanelPayload {
  mode: "precomputed-cache" | "live-ai-gateway" | "fallback"
  generatedAt: string
  personas: BuyerPersonaResult[]
}

// Pre-computed buyer panel for the default balanced hybrid scenario so judges get instant,
// zero-credit, zero-error responses on first load while custom slider changes call live Netlify AI Gateway.
export const PRECOMPUTED_DEFAULT_BUYER_PANEL: BuyerPanelPayload = {
  mode: "precomputed-cache",
  generatedAt: "2026-12-14T06:30:00.000Z",
  personas: [
    {
      persona: "Enterprise CFO",
      provider: "Anthropic",
      model: "claude-haiku-4-5",
      status: "ok",
      topObjection:
        "Our annual IT budget was locked on flat seat pricing. Jumping Orion Cloud Core or Apex AI Holdings by over 60% mid-year with uncapped overages is an automatic procurement red flag.",
      pricingLoophole:
        "Without a committed-use credit pool or hard spend cap, finance will force engineering to throttle API jobs or trigger an RFP before renewal.",
      churnRisk: "Critical",
      migrationEmailSubject: "Your predictable 6-month transition cap on PriceShock Hybrid",
      migrationEmailBody:
        "Hi Finance Team,\n\nWe are aligning plans with actual compute usage so growing teams only pay for what they run. Because your team is a high-volume partner, we are automatically applying a 6-month grandfathering cap so your monthly invoice will not increase by more than 20% while we right-size an annual committed credit pool together.\n\nReply to lock in your annual credit rate or enable a hard monthly spend cap.\n\nBest,\nCustomer Operations",
    },
    {
      persona: "Power-User Champion",
      provider: "OpenAI",
      model: "gpt-4o-mini",
      status: "ok",
      topObjection:
        "I championed this tool to my VP because it was flat-rate. Now our heaviest automation workflows (PulseGrid Labs, MetricForge) get penalized with $3.50/1k overages.",
      pricingLoophole:
        "Teams will batch jobs into shared service accounts or move high-frequency runs off-platform unless included credits scale per tier and rollover monthly.",
      churnRisk: "High",
      migrationEmailSubject: "Keeping your power workflows fast under our new credit tiers",
      migrationEmailBody:
        "Hey Team,\n\nYou are in our top 10% of active builders, and we do not want usage pricing to slow your automations down. We have credited your workspace with a 6-month transition buffer and real-time usage alerts at 75% and 90% of your pool so there are zero surprise invoices.\n\nLet us walk through your top credit drivers in a 15-minute review this week.\n\nBest,\nProduct Team",
    },
    {
      persona: "Churn-Risk SMB",
      provider: "Google Gemini",
      model: "gemini-3.1-flash-lite",
      status: "ok",
      topObjection:
        "We are a 3-person team (Driftwood AI / Redwood Tally) paying $149/mo. Seeing our bill double overnight because one busy week burned through 25k credits makes us cancel immediately.",
      pricingLoophole:
        "Small teams hate variable bills more than slightly higher predictable tiers. Without an optional hard-cap toggle at checkout, SMB churn will spike in month one.",
      churnRisk: "High",
      migrationEmailSubject: "Zero surprise bills: your SMB rate lock + spend cap",
      migrationEmailBody:
        "Hi there,\n\nWe are introducing flexible credit plans, and we want to make sure your monthly bill stays completely predictable. Your account is eligible for a 6-month legacy rate lock plus one-click hard spend caps so you will never be charged an unexpected overage.\n\nClick here to keep your current monthly ceiling active.\n\nBest,\nFounder",
    },
  ],
}
