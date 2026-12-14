import { NextResponse } from "next/server"
import { getOrRunBuyerPanel } from "@/lib/ai-gateway"
import { extractOwnerToken, HttpStatusError, isDatabaseError } from "@/lib/cohort-auth"
import { DEFAULT_SIMULATION_PARAMS } from "@/lib/seed-data"
import { runSimulation } from "@/lib/simulation"

export const dynamic = "force-dynamic"

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const ownerToken = extractOwnerToken(req, body)

    const clientIp =
      req.headers.get("x-nf-client-connection-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown"

    const cohortId =
      typeof body.cohortId === "string" && body.cohortId.trim()
        ? body.cohortId.trim()
        : DEFAULT_SIMULATION_PARAMS.cohortId

    const simulation = await runSimulation(
      {
        cohortId,
        baseFee: parseNum(body.baseFee, DEFAULT_SIMULATION_PARAMS.baseFee, 0, 10000),
        includedCredits: Math.round(
          parseNum(body.includedCredits, DEFAULT_SIMULATION_PARAMS.includedCredits, 0, 5000000)
        ),
        overagePer1k: parseNum(body.overagePer1k, DEFAULT_SIMULATION_PARAMS.overagePer1k, 0, 100),
        grandfatherCapPct: parseNum(
          body.grandfatherCapPct,
          DEFAULT_SIMULATION_PARAMS.grandfatherCapPct,
          0,
          100
        ),
        grandfatherMonths: Math.round(
          parseNum(body.grandfatherMonths, DEFAULT_SIMULATION_PARAMS.grandfatherMonths, 0, 36)
        ),
        grandfatheredAccountIds: Array.isArray(body.grandfatheredAccountIds)
          ? body.grandfatheredAccountIds
              .map((v) => Number(v))
              .filter((n) => Number.isInteger(n) && n > 0)
          : [],
      },
      ownerToken
    )

    const panel = await getOrRunBuyerPanel(simulation, clientIp)
    return NextResponse.json(panel)
  } catch (err) {
    if (err instanceof HttpStatusError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    const status = isDatabaseError(err) ? 503 : 400
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status }
    )
  }
}

function parseNum(raw: unknown, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw === null || raw === "") return fallback
  const n = Number(raw)
  if (!Number.isFinite(n)) throw new HttpStatusError(400, `Invalid number: ${String(raw)}`)
  return Math.max(min, Math.min(max, n))
}
