import crypto from "crypto"
import { NextResponse } from "next/server"
import { getDatabase } from "@netlify/database"
import { ensureDatabaseReady } from "@/lib/db"
import { parseAccountsCsv } from "@/lib/csv-parser"
import type { SeedAccount } from "@/lib/seed-data"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    await ensureDatabaseReady()
    const { pool } = getDatabase()
    const res = await pool.query(`
      SELECT id, name, is_synthetic, account_count, created_at
      FROM cohorts
      ORDER BY is_synthetic DESC, created_at DESC
      LIMIT 30
    `)

    const cohorts = res.rows.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      name: String(r.name),
      isSynthetic: Boolean(r.is_synthetic),
      accountCount: Number(r.account_count),
      createdAt: String(r.created_at),
    }))

    return NextResponse.json({ cohorts })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady()
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 })
    }

    const nameRaw = typeof body.name === "string" ? body.name.trim() : ""
    const name = nameRaw ? nameRaw.slice(0, 100) : `Uploaded Cohort ${new Date().toISOString().slice(0, 10)}`

    let accounts: SeedAccount[] = []

    if (typeof body.csvText === "string" && body.csvText.trim()) {
      const parsed = parseAccountsCsv(body.csvText)
      if (parsed.errors.length > 0) {
        return NextResponse.json(
          { error: parsed.errors[0], details: parsed.errors.slice(0, 10) },
          { status: 400 }
        )
      }
      accounts = parsed.accounts
    } else if (Array.isArray(body.accounts)) {
      if (body.accounts.length === 0 || body.accounts.length > 500) {
        return NextResponse.json(
          { error: "accounts array must contain between 1 and 500 items." },
          { status: 400 }
        )
      }
      for (let i = 0; i < body.accounts.length; i++) {
        const a = body.accounts[i] as Record<string, unknown>
        const accName = String(a.account_name ?? a.accountName ?? "").trim()
        const seats = Number(a.seats)
        const credits = Number(a.monthly_credits ?? a.monthlyCredits)
        const mrr = Number(a.current_mrr ?? a.currentMrr)
        const cost = Number(a.compute_cost ?? a.computeCost)
        const trend = Number(a.usage_trend_pct ?? a.usageTrendPct ?? 0)
        const seg = String(a.segment ?? "Growth")
        if (!accName || !Number.isFinite(seats) || seats < 1 || !Number.isFinite(credits) || credits < 0 || !Number.isFinite(mrr) || mrr <= 0 || !Number.isFinite(cost) || cost < 0) {
          return NextResponse.json(
            { error: `Invalid account object at index ${i}.` },
            { status: 400 }
          )
        }
        const segment: SeedAccount["segment"] =
          seg === "Starter" || seg === "Growth" || seg === "Enterprise" ? seg : "Growth"
        accounts.push({
          account_name: accName.slice(0, 120),
          segment,
          seats: Math.round(seats),
          monthly_credits: Math.round(credits),
          current_mrr: Math.round(mrr * 100) / 100,
          compute_cost: Math.round(cost * 100) / 100,
          usage_trend_pct: Number.isFinite(trend) ? Math.round(trend * 100) / 100 : 0,
        })
      }
    } else {
      return NextResponse.json(
        { error: "Provide either csvText or accounts array." },
        { status: 400 }
      )
    }

    const cohortId = `cohort_${crypto.randomBytes(5).toString("hex")}`
    const { pool } = getDatabase()
    const client = await pool.connect()

    try {
      await client.query("BEGIN")
      await client.query(
        `INSERT INTO cohorts (id, name, is_synthetic, account_count)
         VALUES ($1, $2, FALSE, $3)`,
        [cohortId, name, accounts.length]
      )
      for (const acc of accounts) {
        await client.query(
          `INSERT INTO accounts
            (cohort_id, account_name, segment, seats, monthly_credits, current_mrr, compute_cost, usage_trend_pct)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            cohortId,
            acc.account_name,
            acc.segment,
            acc.seats,
            acc.monthly_credits,
            acc.current_mrr,
            acc.compute_cost,
            acc.usage_trend_pct,
          ]
        )
      }
      await client.query("COMMIT")
    } catch (txErr) {
      await client.query("ROLLBACK")
      throw txErr
    } finally {
      client.release()
    }

    return NextResponse.json(
      {
        cohort: {
          id: cohortId,
          name,
          isSynthetic: false,
          accountCount: accounts.length,
        },
        accountCount: accounts.length,
      },
      { status: 201 }
    )
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    )
  }
}
