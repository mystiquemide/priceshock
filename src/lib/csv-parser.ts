import type { SeedAccount } from "./seed-data"

export interface CsvParseResult {
  accounts: SeedAccount[]
  errors: string[]
}

const MAX_ROWS = 500

export function parseAccountsCsv(csvText: string): CsvParseResult {
  const errors: string[] = []
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0)

  if (lines.length < 2) {
    return {
      accounts: [],
      errors: ["CSV must include a header row and at least one account row."],
    }
  }

  const headers = splitCsvLine(lines[0]).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]/g, "")
  )

  const colIdx = {
    name: findHeader(headers, ["accountname", "account", "company", "customer", "name"]),
    segment: findHeader(headers, ["segment", "tier", "plan", "cohort"]),
    seats: findHeader(headers, ["seats", "users", "licenses"]),
    credits: findHeader(headers, ["monthlycredits", "credits", "usage", "monthlyusage", "tokens"]),
    mrr: findHeader(headers, ["currentmrr", "mrr", "currentbill", "monthlybill", "revenue"]),
    cost: findHeader(headers, ["computecost", "cost", "cogs", "infracost"]),
    trend: findHeader(headers, ["usagetrendpct", "trendpct", "trend", "growthpct"]),
  }

  const missing: string[] = []
  if (colIdx.name === -1) missing.push("account_name")
  if (colIdx.seats === -1) missing.push("seats")
  if (colIdx.credits === -1) missing.push("monthly_credits")
  if (colIdx.mrr === -1) missing.push("current_mrr")
  if (colIdx.cost === -1) missing.push("compute_cost")

  if (missing.length > 0) {
    return {
      accounts: [],
      errors: [
        `Missing required CSV columns: ${missing.join(", ")}. Expected: account_name, segment, seats, monthly_credits, current_mrr, compute_cost.`,
      ],
    }
  }

  const dataLines = lines.slice(1)
  if (dataLines.length > MAX_ROWS) {
    return {
      accounts: [],
      errors: [`CSV has ${dataLines.length} rows; maximum supported is ${MAX_ROWS}.`],
    }
  }

  const accounts: SeedAccount[] = []

  dataLines.forEach((line, idx) => {
    const rowNum = idx + 2
    const cols = splitCsvLine(line)

    const accountName = (cols[colIdx.name] ?? "").trim()
    if (!accountName) {
      errors.push(`Row ${rowNum}: account_name is empty.`)
      return
    }

    const seats = parseNumber(cols[colIdx.seats])
    const monthlyCredits = parseNumber(cols[colIdx.credits])
    const currentMrr = parseNumber(cols[colIdx.mrr])
    const computeCost = parseNumber(cols[colIdx.cost])
    const trendRaw = colIdx.trend !== -1 ? parseNumber(cols[colIdx.trend]) : 0

    if (seats === null || seats < 1) {
      errors.push(`Row ${rowNum} (${accountName}): seats must be a positive number.`)
      return
    }
    if (monthlyCredits === null || monthlyCredits < 0) {
      errors.push(`Row ${rowNum} (${accountName}): monthly_credits must be >= 0.`)
      return
    }
    if (currentMrr === null || currentMrr <= 0) {
      errors.push(`Row ${rowNum} (${accountName}): current_mrr must be > 0.`)
      return
    }
    if (computeCost === null || computeCost < 0) {
      errors.push(`Row ${rowNum} (${accountName}): compute_cost must be >= 0.`)
      return
    }

    const rawSegment = colIdx.segment !== -1 ? (cols[colIdx.segment] ?? "").trim() : ""
    const segment = normalizeSegment(rawSegment, currentMrr)

    accounts.push({
      account_name: accountName.slice(0, 120),
      segment,
      seats: Math.round(seats),
      monthly_credits: Math.round(monthlyCredits),
      current_mrr: Math.round(currentMrr * 100) / 100,
      compute_cost: Math.round(computeCost * 100) / 100,
      usage_trend_pct:
        trendRaw !== null && Number.isFinite(trendRaw)
          ? Math.max(-100, Math.min(500, Math.round(trendRaw * 100) / 100))
          : 0,
    })
  })

  return { accounts, errors }
}

function findHeader(headers: string[], candidates: string[]): number {
  for (const c of candidates) {
    const i = headers.indexOf(c)
    if (i !== -1) return i
  }
  return -1
}

function parseNumber(raw: string | undefined): number | null {
  if (raw === undefined) return null
  const cleaned = raw.replace(/[$,\s%]/g, "")
  if (!cleaned) return null
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : null
}

function normalizeSegment(raw: string, mrr: number): SeedAccount["segment"] {
  const lower = raw.toLowerCase()
  if (lower.includes("ent")) return "Enterprise"
  if (lower.includes("grow") || lower.includes("mid") || lower.includes("pro") || lower.includes("team")) {
    return "Growth"
  }
  if (lower.includes("start") || lower.includes("smb") || lower.includes("free") || lower.includes("basic")) {
    return "Starter"
  }
  if (mrr >= 1000) return "Enterprise"
  if (mrr >= 300) return "Growth"
  return "Starter"
}

function splitCsvLine(line: string): string[] {
  const out: string[] = []
  let cur = ""
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim())
      cur = ""
    } else {
      cur += ch
    }
  }
  out.push(cur.trim())
  return out
}
