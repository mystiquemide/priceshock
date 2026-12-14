import { NextResponse } from "next/server"
import { matchBacklashCases } from "@/lib/backlash"
import { extractOwnerToken, HttpStatusError, isDatabaseError } from "@/lib/cohort-auth"
import { DEFAULT_SIMULATION_PARAMS } from "@/lib/seed-data"
import { runSimulation } from "@/lib/simulation"

export const dynamic = "force-dynamic"

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const ownerToken = extractOwnerToken(req)

    const cohortId =
      typeof body.cohortId === "string" && body.cohortId.trim()
        ? body.cohortId.trim()
        : DEFAULT_SIMULATION_PARAMS.cohortId

    let shockSignature: [number, number, number, number]
    let profileText: string
    const keywords = typeof body.keywords === "string" ? body.keywords : undefined

    if (
      Array.isArray(body.shockSignature) &&
      body.shockSignature.length === 4 &&
      body.shockSignature.every((v) => typeof v === "number" && Number.isFinite(v))
    ) {
      shockSignature = [
        body.shockSignature[0],
        body.shockSignature[1],
        body.shockSignature[2],
        body.shockSignature[3],
      ]
      profileText =
        typeof body.profileText === "string" && body.profileText.trim()
          ? body.profileText.trim()
          : `SaaS hybrid pricing migration with shock rate ${(shockSignature[0] * 100).toFixed(0)}%, enterprise impact ${(shockSignature[2] * 100).toFixed(0)}%, overage sensitivity ${(shockSignature[3] * 100).toFixed(0)}%.`
    } else {
      const sim = await runSimulation(
        {
          cohortId,
          baseFee: Number(body.baseFee ?? DEFAULT_SIMULATION_PARAMS.baseFee),
          includedCredits: Number(
            body.includedCredits ?? DEFAULT_SIMULATION_PARAMS.includedCredits
          ),
          overagePer1k: Number(body.overagePer1k ?? DEFAULT_SIMULATION_PARAMS.overagePer1k),
          grandfatherCapPct: Number(
            body.grandfatherCapPct ?? DEFAULT_SIMULATION_PARAMS.grandfatherCapPct
          ),
          grandfatherMonths: Number(
            body.grandfatherMonths ?? DEFAULT_SIMULATION_PARAMS.grandfatherMonths
          ),
          grandfatheredAccountIds: Array.isArray(body.grandfatheredAccountIds)
            ? body.grandfatheredAccountIds.map(Number).filter(Number.isInteger)
            : [],
        },
        ownerToken
      )
      shockSignature = sim.shockSignature
      profileText = `SaaS seat-to-hybrid pricing migration: ${sim.kpis.billShockCount} of ${sim.kpis.accountCount} accounts in bill shock (>35%), steady-state net MRR delta ${sim.kpis.netMrrDeltaSteadyStatePct}%, base fee $${sim.params.baseFee}, overage $${sim.params.overagePer1k}/1k credits, grandfathering cap ${sim.params.grandfatherCapPct < 100 ? `+${sim.params.grandfatherCapPct}%` : "none"}.`
    }

    const result = await matchBacklashCases({
      cohortId,
      shockSignature,
      profileText,
      keywords,
    })

    return NextResponse.json(result)
  } catch (err) {
    if (err instanceof HttpStatusError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    const status = isDatabaseError(err) ? 503 : 500
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status }
    )
  }
}
