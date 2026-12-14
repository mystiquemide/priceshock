import crypto from "crypto"

export interface SimulationParams {
  cohortId: string
  baseFee: number
  includedCredits: number
  overagePer1k: number
  grandfatherCapPct: number // 100 means no global cap; <100 caps bill increases to +X%
  grandfatherMonths: number
  grandfatheredAccountIds: number[]
}

export function computeScenarioHash(params: SimulationParams): string {
  const normalized = {
    cohortId: params.cohortId,
    baseFee: Number(params.baseFee.toFixed(2)),
    includedCredits: Math.round(params.includedCredits),
    overagePer1k: Number(params.overagePer1k.toFixed(4)),
    grandfatherCapPct: Number(params.grandfatherCapPct.toFixed(2)),
    grandfatherMonths: Math.round(params.grandfatherMonths),
    grandfatheredAccountIds: [...new Set(params.grandfatheredAccountIds)].sort((a, b) => a - b),
  }
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(normalized))
    .digest("hex")
    .slice(0, 32)
}
