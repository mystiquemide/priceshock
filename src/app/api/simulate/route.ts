import { NextResponse } from "next/server"
import { DEFAULT_SIMULATION_PARAMS } from "@/lib/seed-data"
import { runSimulation } from "@/lib/simulation"

export const dynamic = "force-dynamic"

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>

    const cohortId =
      typeof body.cohortId === "string" && body.cohortId.trim()
        ? body.cohortId.trim()
        : DEFAULT_SIMULATION_PARAMS.cohortId

    const baseFee = parseBoundedNumber(body.baseFee, DEFAULT_SIMULATION_PARAMS.baseFee, 0, 10000)
    const includedCredits = parseBoundedNumber(
      body.includedCredits,
      DEFAULT_SIMULATION_PARAMS.includedCredits,
      0,
      5000000
    )
    const overagePer1k = parseBoundedNumber(
      body.overagePer1k,
      DEFAULT_SIMULATION_PARAMS.overagePer1k,
      0,
      100
    )
    const grandfatherCapPct = parseBoundedNumber(
      body.grandfatherCapPct,
      DEFAULT_SIMULATION_PARAMS.grandfatherCapPct,
      0,
      100
    )
    const grandfatherMonths = parseBoundedNumber(
      body.grandfatherMonths,
      DEFAULT_SIMULATION_PARAMS.grandfatherMonths,
      0,
      36
    )

    const grandfatheredAccountIds = Array.isArray(body.grandfatheredAccountIds)
      ? body.grandfatheredAccountIds
          .map((v) => Number(v))
          .filter((n) => Number.isInteger(n) && n > 0)
      : []

    const result = await runSimulation({
      cohortId,
      baseFee,
      includedCredits,
      overagePer1k,
      grandfatherCapPct,
      grandfatherMonths,
      grandfatheredAccountIds,
    })

    return NextResponse.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status = message.startsWith("Cohort not found") ? 404 : 400
    return NextResponse.json({ error: message }, { status })
  }
}

function parseBoundedNumber(
  raw: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (raw === undefined || raw === null || raw === "") return fallback
  const n = Number(raw)
  if (!Number.isFinite(n)) {
    throw new Error(`Invalid numeric parameter: ${String(raw)}`)
  }
  return Math.max(min, Math.min(max, n))
}
