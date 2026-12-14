import { getDatabase } from "@netlify/database"
import { assertCohortAccess } from "./cohort-auth"
import { ensureDatabaseReady } from "./db"
import { computeScenarioHash, type SimulationParams } from "./simulation-hash"

export type RiskTier = "Safe" | "Watch" | "Bill Shock" | "Grandfathered"

export interface SimulatedAccount {
  id: number
  accountName: string
  segment: "Starter" | "Growth" | "Enterprise"
  seats: number
  monthlyCredits: number
  currentMrr: number
  computeCost: number
  usageTrendPct: number
  rawNewBill: number
  newBill: number
  deltaDollars: number
  deltaPct: number
  grandfatherDiscount: number
  isGrandfathered: boolean
  grossMarginPct: number
  riskTier: RiskTier
}

export interface SimulationKpis {
  accountCount: number
  currentMrr: number
  // Steady-state MRR after the grandfathering window expires (uncapped new bills)
  projectedMrrSteadyState: number
  netMrrDeltaSteadyState: number
  netMrrDeltaSteadyStatePct: number
  // During-window MRR while grandfathering cap/locks are active
  projectedMrrDuringWindow: number
  netMrrDeltaDuringWindow: number
  netMrrDeltaDuringWindowPct: number
  // Cost of active grandfathering cap/locks
  grandfatherCostMonthly: number
  grandfatherTotalWindowCost: number
  totalComputeCost: number
  currentGrossMarginPct: number
  projectedGrossMarginSteadyStatePct: number
  projectedGrossMarginDuringWindowPct: number
  breakEvenChurnSteadyStatePct: number
  breakEvenChurnDuringWindowPct: number
  billShockCount: number
  watchCount: number
  safeCount: number
  grandfatheredCount: number
  medianDeltaPct: number
}

export interface DistributionBucket {
  key: "decrease" | "safe" | "watch" | "shock"
  label: string
  count: number
  pct: number
}

export interface SimulationResult {
  scenarioHash: string
  latencyMs: number
  cohort: {
    id: string
    name: string
    isSynthetic: boolean
    accountCount: number
  }
  params: SimulationParams
  kpis: SimulationKpis
  distribution: DistributionBucket[]
  shockSignature: [number, number, number, number]
  accounts: SimulatedAccount[]
}

export async function runSimulation(
  params: SimulationParams,
  ownerToken: string | null = null
): Promise<SimulationResult> {
  const started = Date.now()
  await ensureDatabaseReady()

  // Enforce privacy & 24h TTL on uploaded cohorts
  const cohortRecord = await assertCohortAccess(params.cohortId, ownerToken)
  const { pool } = getDatabase()

  const gfIds = [...new Set(params.grandfatheredAccountIds.map(Number).filter(Number.isFinite))]

  // Deterministic Postgres SQL calculation of per-account steady-state bill (raw_new_bill),
  // grandfathering cap/locks (new_bill), deltas, margin, and risk tier.
  const accountsRes = await pool.query(
    `
    WITH calc AS (
      SELECT
        a.id,
        a.account_name,
        a.segment,
        a.seats,
        a.monthly_credits,
        a.current_mrr::float8 AS current_mrr,
        a.compute_cost::float8 AS compute_cost,
        a.usage_trend_pct::float8 AS usage_trend_pct,
        ROUND(
          (
            $2::numeric +
            (GREATEST(0, a.monthly_credits - $3::int)::numeric / 1000.0) * $4::numeric
          )::numeric,
          2
        )::float8 AS raw_new_bill
      FROM accounts a
      WHERE a.cohort_id = $1
    ),
    capped AS (
      SELECT
        c.*,
        (
          c.id = ANY($6::int[])
          OR (
            $5::float8 < 100.0
            AND c.raw_new_bill > ROUND((c.current_mrr * (1.0 + $5::float8 / 100.0))::numeric, 2)::float8
          )
        ) AS is_grandfathered,
        CASE
          WHEN c.id = ANY($6::int[]) THEN LEAST(c.raw_new_bill, c.current_mrr)
          WHEN $5::float8 < 100.0 THEN LEAST(
            c.raw_new_bill,
            ROUND((c.current_mrr * (1.0 + $5::float8 / 100.0))::numeric, 2)::float8
          )
          ELSE c.raw_new_bill
        END AS new_bill
      FROM calc c
    )
    SELECT
      id,
      account_name,
      segment,
      seats,
      monthly_credits,
      current_mrr,
      compute_cost,
      usage_trend_pct,
      raw_new_bill,
      ROUND(new_bill::numeric, 2)::float8 AS new_bill,
      ROUND((new_bill - current_mrr)::numeric, 2)::float8 AS delta_dollars,
      ROUND((CASE WHEN current_mrr > 0 THEN ((new_bill - current_mrr) / current_mrr) * 100.0 ELSE 0 END)::numeric, 2)::float8 AS delta_pct,
      ROUND(GREATEST(0, raw_new_bill - new_bill)::numeric, 2)::float8 AS grandfather_discount,
      is_grandfathered,
      ROUND((CASE WHEN new_bill > 0 THEN ((new_bill - compute_cost) / new_bill) * 100.0 ELSE 0 END)::numeric, 2)::float8 AS gross_margin_pct,
      CASE
        WHEN is_grandfathered THEN 'Grandfathered'
        WHEN current_mrr > 0 AND ((new_bill - current_mrr) / current_mrr) * 100.0 > 35.0 THEN 'Bill Shock'
        WHEN current_mrr > 0 AND ((new_bill - current_mrr) / current_mrr) * 100.0 > 15.0 THEN 'Watch'
        ELSE 'Safe'
      END AS risk_tier
    FROM capped
    ORDER BY delta_pct DESC, id ASC
    `,
    [
      params.cohortId,
      params.baseFee,
      Math.round(params.includedCredits),
      params.overagePer1k,
      params.grandfatherCapPct,
      gfIds,
    ]
  )

  const accounts: SimulatedAccount[] = accountsRes.rows.map((r: Record<string, unknown>) => ({
    id: Number(r.id),
    accountName: String(r.account_name),
    segment: r.segment as SimulatedAccount["segment"],
    seats: Number(r.seats),
    monthlyCredits: Number(r.monthly_credits),
    currentMrr: Number(r.current_mrr),
    computeCost: Number(r.compute_cost),
    usageTrendPct: Number(r.usage_trend_pct),
    rawNewBill: Number(r.raw_new_bill),
    newBill: Number(r.new_bill),
    deltaDollars: Number(r.delta_dollars),
    deltaPct: Number(r.delta_pct),
    grandfatherDiscount: Number(r.grandfather_discount),
    isGrandfathered: Boolean(r.is_grandfathered),
    grossMarginPct: Number(r.gross_margin_pct),
    riskTier: r.risk_tier as RiskTier,
  }))

  const accountCount = accounts.length
  const currentMrr = round2(accounts.reduce((s, a) => s + a.currentMrr, 0))
  const projectedMrrSteadyState = round2(accounts.reduce((s, a) => s + a.rawNewBill, 0))
  const projectedMrrDuringWindow = round2(accounts.reduce((s, a) => s + a.newBill, 0))

  const netMrrDeltaSteadyState = round2(projectedMrrSteadyState - currentMrr)
  const netMrrDeltaSteadyStatePct =
    currentMrr > 0 ? round2((netMrrDeltaSteadyState / currentMrr) * 100) : 0

  const netMrrDeltaDuringWindow = round2(projectedMrrDuringWindow - currentMrr)
  const netMrrDeltaDuringWindowPct =
    currentMrr > 0 ? round2((netMrrDeltaDuringWindow / currentMrr) * 100) : 0

  const grandfatherCostMonthly = round2(
    accounts.reduce((s, a) => s + a.grandfatherDiscount, 0)
  )
  const grandfatherTotalWindowCost = round2(
    grandfatherCostMonthly * params.grandfatherMonths
  )

  const totalComputeCost = round2(accounts.reduce((s, a) => s + a.computeCost, 0))
  const currentGrossMarginPct =
    currentMrr > 0 ? round2(((currentMrr - totalComputeCost) / currentMrr) * 100) : 0
  const projectedGrossMarginSteadyStatePct =
    projectedMrrSteadyState > 0
      ? round2(((projectedMrrSteadyState - totalComputeCost) / projectedMrrSteadyState) * 100)
      : 0
  const projectedGrossMarginDuringWindowPct =
    projectedMrrDuringWindow > 0
      ? round2(((projectedMrrDuringWindow - totalComputeCost) / projectedMrrDuringWindow) * 100)
      : 0

  const breakEvenChurnSteadyStatePct =
    projectedMrrSteadyState > currentMrr && projectedMrrSteadyState > 0
      ? round2((1 - currentMrr / projectedMrrSteadyState) * 100)
      : 0
  const breakEvenChurnDuringWindowPct =
    projectedMrrDuringWindow > currentMrr && projectedMrrDuringWindow > 0
      ? round2((1 - currentMrr / projectedMrrDuringWindow) * 100)
      : 0

  const billShockCount = accounts.filter((a) => a.riskTier === "Bill Shock").length
  const watchCount = accounts.filter((a) => a.riskTier === "Watch").length
  const safeCount = accounts.filter((a) => a.riskTier === "Safe").length
  const grandfatheredCount = accounts.filter((a) => a.riskTier === "Grandfathered").length

  const sortedDeltas = [...accounts].map((a) => a.deltaPct).sort((a, b) => a - b)
  const medianDeltaPct =
    accountCount === 0
      ? 0
      : accountCount % 2 === 1
      ? sortedDeltas[Math.floor(accountCount / 2)]
      : round2(
          (sortedDeltas[accountCount / 2 - 1] + sortedDeltas[accountCount / 2]) / 2
        )

  const decCount = accounts.filter((a) => a.deltaPct < 0).length
  const safeBucketCount = accounts.filter((a) => a.deltaPct >= 0 && a.deltaPct <= 15).length
  const watchBucketCount = accounts.filter((a) => a.deltaPct > 15 && a.deltaPct <= 35).length
  const shockBucketCount = accounts.filter((a) => a.deltaPct > 35).length

  const pctOf = (n: number) => (accountCount > 0 ? round2((n / accountCount) * 100) : 0)

  const distribution: DistributionBucket[] = [
    { key: "decrease", label: "< 0% (Lower Bill)", count: decCount, pct: pctOf(decCount) },
    { key: "safe", label: "0% to +15% (Safe)", count: safeBucketCount, pct: pctOf(safeBucketCount) },
    { key: "watch", label: "+15% to +35% (Watch)", count: watchBucketCount, pct: pctOf(watchBucketCount) },
    { key: "shock", label: "> +35% (Bill Shock)", count: shockBucketCount, pct: pctOf(shockBucketCount) },
  ]

  const shockRateRatio = clamp01(accountCount > 0 ? billShockCount / accountCount : 0)
  const medianDeltaRatio = clamp01(Math.max(0, medianDeltaPct) / 100)
  const enterpriseAccounts = accounts.filter((a) => a.segment === "Enterprise")
  const enterpriseShockCount = enterpriseAccounts.filter(
    (a) => a.riskTier === "Bill Shock" || a.deltaPct > 35
  ).length
  const enterpriseImpactRatio = clamp01(
    enterpriseAccounts.length > 0 ? enterpriseShockCount / enterpriseAccounts.length : 0
  )
  const overageSensitivity = clamp01(params.overagePer1k / 10)

  const shockSignature: [number, number, number, number] = [
    round2(shockRateRatio),
    round2(medianDeltaRatio),
    round2(enterpriseImpactRatio),
    round2(overageSensitivity),
  ]

  return {
    scenarioHash: computeScenarioHash(params),
    latencyMs: Date.now() - started,
    cohort: {
      id: cohortRecord.id,
      name: cohortRecord.name,
      isSynthetic: cohortRecord.isSynthetic,
      accountCount,
    },
    params: {
      ...params,
      grandfatheredAccountIds: gfIds,
    },
    kpis: {
      accountCount,
      currentMrr,
      projectedMrrSteadyState,
      netMrrDeltaSteadyState,
      netMrrDeltaSteadyStatePct,
      projectedMrrDuringWindow,
      netMrrDeltaDuringWindow,
      netMrrDeltaDuringWindowPct,
      grandfatherCostMonthly,
      grandfatherTotalWindowCost,
      totalComputeCost,
      currentGrossMarginPct,
      projectedGrossMarginSteadyStatePct,
      projectedGrossMarginDuringWindowPct,
      breakEvenChurnSteadyStatePct,
      breakEvenChurnDuringWindowPct,
      billShockCount,
      watchCount,
      safeCount,
      grandfatheredCount,
      medianDeltaPct,
    },
    distribution,
    shockSignature,
    accounts,
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n))
}
