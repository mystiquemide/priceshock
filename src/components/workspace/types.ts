export type RiskTier = "Safe" | "Watch" | "Bill Shock" | "Grandfathered"

export interface SimulationParams {
  cohortId: string
  baseFee: number
  includedCredits: number
  overagePer1k: number
  grandfatherCapPct: number
  grandfatherMonths: number
  grandfatheredAccountIds: number[]
}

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
  projectedMrrSteadyState: number
  netMrrDeltaSteadyState: number
  netMrrDeltaSteadyStatePct: number
  projectedMrrDuringWindow: number
  netMrrDeltaDuringWindow: number
  netMrrDeltaDuringWindowPct: number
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

export interface BacklashMatchItem {
  id: string
  company: string
  year: number
  title: string
  summary: string
  mitigationLesson: string
  sourceUrl: string
  patternMatchScore: number
  metricScore: number
  textScore: number
}

export interface BacklashMatchResult {
  cached: boolean
  matchingMode: "postgres-fts-and-metric-distance"
  rubric: string
  matches: BacklashMatchItem[]
}

export interface BuyerPersonaResult {
  persona: string
  provider: "Anthropic" | "OpenAI" | "Google Gemini"
  model: string
  status: "ok" | "fallback"
  cached: boolean
  latencyMs: number
  topObjection: string
  pricingLoophole: string
  churnRisk: "Low" | "Medium" | "High" | "Critical"
  migrationEmailSubject: string
  migrationEmailBody: string
}

export interface BuyerPanelResponse {
  mode: "precomputed-cache" | "live-ai-gateway" | "fallback"
  generatedAt: string
  personas: BuyerPersonaResult[]
  cached: boolean
  scenarioHash: string
  latencyMs: number
  privacyNote: string
  notice?: string
}

export function formatCurrency(value: number): string {
  const sign = value < 0 ? "-" : ""
  return `${sign}$${Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatSignedCurrency(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : ""
  return `${sign}$${Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatSignedPct(value: number): string {
  const sign = value > 0 ? "+" : ""
  return `${sign}${value.toFixed(1)}%`
}

const INTERNAL_ERROR_PATTERN =
  /netlify|database|connectionstring|getdatabase|ntl\.fyi|postgres|neon|econnrefused|relation\s+"|syntax error/i

export function formatUserFacingApiError(
  status: number,
  rawError: unknown,
  fallback: string
): string {
  if (status >= 500) return fallback
  if (typeof rawError !== "string" || !rawError.trim()) return fallback
  if (INTERNAL_ERROR_PATTERN.test(rawError)) return fallback
  return rawError
}
