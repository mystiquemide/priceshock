import OpenAI from "openai"
import Anthropic from "@anthropic-ai/sdk"
import { GoogleGenAI } from "@google/genai"
import { getDatabase } from "@netlify/database"
import { hashSecret, HttpStatusError } from "./cohort-auth"
import { ensureDatabaseReady } from "./db"
import {
  PRECOMPUTED_DEFAULT_BUYER_PANEL,
  type BuyerPanelPayload,
  type BuyerPersonaResult,
} from "./seed-data"
import type { SimulationResult } from "./simulation"

export interface BuyerPanelResponse extends BuyerPanelPayload {
  cached: boolean
  scenarioHash: string
  latencyMs: number
  privacyNote: string
  notice?: string
}

interface ParsedPersonaJson {
  topObjection: string
  pricingLoophole: string
  churnRisk: "Low" | "Medium" | "High" | "Critical"
  migrationEmailSubject: string
  migrationEmailBody: string
}

const MODELS = {
  anthropic: "claude-haiku-4-5",
  openai: "gpt-4o-mini",
  gemini: "gemini-3.1-flash-lite",
} as const

const LIVE_RATE_LIMIT_MAX_PER_HOUR = 10
const DAILY_LIVE_CAP = 20
const PRIVACY_NOTE =
  "When you run the buyer panel, the top impacted accounts and summary metrics from your cohort are sent to Anthropic, OpenAI, and Google through Netlify AI Gateway; the gateway itself does not store prompts or outputs."

async function tryConsumeDailyLiveBudget(): Promise<boolean> {
  const { pool } = getDatabase()
  const dayKey = `global_daily_${new Date().toISOString().slice(0, 10)}`

  const res = await pool.query(
    `INSERT INTO ai_rate_limits (ip_hash, window_start, request_count)
     VALUES ($1, NOW(), 1)
     ON CONFLICT (ip_hash) DO UPDATE SET
       request_count = ai_rate_limits.request_count + 1
     RETURNING request_count`,
    [dayKey]
  )

  const count = Number(res.rows[0]?.request_count ?? 1)
  return count <= DAILY_LIVE_CAP
}

async function enforceLiveIpRateLimit(clientIp: string): Promise<void> {
  const { pool } = getDatabase()
  const ipHash = hashSecret(clientIp || "unknown")

  const res = await pool.query(
    `INSERT INTO ai_rate_limits (ip_hash, window_start, request_count)
     VALUES ($1, NOW(), 1)
     ON CONFLICT (ip_hash) DO UPDATE SET
       request_count = CASE
         WHEN ai_rate_limits.window_start < NOW() - INTERVAL '1 hour' THEN 1
         ELSE ai_rate_limits.request_count + 1
       END,
       window_start = CASE
         WHEN ai_rate_limits.window_start < NOW() - INTERVAL '1 hour' THEN NOW()
         ELSE ai_rate_limits.window_start
       END
     RETURNING request_count`,
    [ipHash]
  )

  const count = Number(res.rows[0]?.request_count ?? 1)
  if (count > LIVE_RATE_LIMIT_MAX_PER_HOUR) {
    throw new HttpStatusError(
      429,
      `Live AI buyer-panel rate limit reached (${LIVE_RATE_LIMIT_MAX_PER_HOUR} uncached runs per hour per IP). Cached scenarios remain unlimited.`
    )
  }
}

export async function getOrRunBuyerPanel(
  simulation: SimulationResult,
  clientIp: string
): Promise<BuyerPanelResponse> {
  const t0 = Date.now()
  await ensureDatabaseReady()
  const { pool } = getDatabase()

  // 1. Cache lookup in Netlify Database by scenarioHash (never rate-limited)
  const cachedRes = await pool.query(
    "SELECT payload_json FROM buyer_panel_cache WHERE scenario_hash = $1",
    [simulation.scenarioHash]
  )
  if (cachedRes.rows.length > 0) {
    const payload = cachedRes.rows[0].payload_json as BuyerPanelPayload
    const elapsed = Date.now() - t0
    return {
      ...payload,
      personas: payload.personas.map((p) => ({
        ...p,
        cached: true,
        latencyMs: p.latencyMs ?? 0,
      })),
      cached: true,
      scenarioHash: simulation.scenarioHash,
      latencyMs: elapsed,
      privacyNote: PRIVACY_NOTE,
    }
  }

  // 2. Enforce global 20/day live AI budget first; fall back cleanly to cached default panel
  const withinDailyBudget = await tryConsumeDailyLiveBudget()
  if (!withinDailyBudget) {
    return {
      ...PRECOMPUTED_DEFAULT_BUYER_PANEL,
      personas: PRECOMPUTED_DEFAULT_BUYER_PANEL.personas.map((p) => ({
        ...p,
        cached: true,
      })),
      cached: true,
      scenarioHash: simulation.scenarioHash,
      latencyMs: Date.now() - t0,
      privacyNote: PRIVACY_NOTE,
      notice: `Daily live AI budget reached (${DAILY_LIVE_CAP} new scenarios/day). Showing the cached default buyer panel.`,
    }
  }

  // 3. Enforce per-IP hourly rate limit on live (uncached) AI Gateway calls
  await enforceLiveIpRateLimit(clientIp)

  // 3. Build grounded context with explicit cap AND per-account lock facts
  const globalCapActive = simulation.params.grandfatherCapPct < 100
  const lockedAccounts = simulation.accounts.filter((a) =>
    simulation.params.grandfatheredAccountIds.includes(a.id)
  )
  const locksActive = lockedAccounts.length > 0
  const anyProtectionActive = globalCapActive || locksActive

  const capFactParts: string[] = []
  if (globalCapActive) {
    capFactParts.push(
      `Global grandfathering cap ACTIVE: +${simulation.params.grandfatherCapPct}% max bill increase for ${simulation.params.grandfatherMonths} months.`
    )
  } else {
    capFactParts.push("Global grandfathering cap: NONE (uncapped).")
  }
  if (locksActive) {
    capFactParts.push(
      `Individual account locks ACTIVE for ${lockedAccounts.length} account(s) (${lockedAccounts.map((a) => a.accountName).slice(0, 5).join(", ")}): capped at current MRR for ${simulation.params.grandfatherMonths} months.`
    )
  }
  if (anyProtectionActive) {
    capFactParts.push(
      `Total protection window cost: $${simulation.kpis.grandfatherCostMonthly}/mo ($${simulation.kpis.grandfatherTotalWindowCost} over ${simulation.params.grandfatherMonths} months).`
    )
  } else {
    capFactParts.push(
      "CRITICAL: NO cap, NO spend cap, NO rate lock, and NO transition buffer exist in this scenario. Do NOT offer or imply any cap, spend cap, or transition buffer in the migration email."
    )
  }
  const capFact = capFactParts.join(" ")

  const enterpriseAccount =
    simulation.accounts.find((a) => a.segment === "Enterprise") ?? simulation.accounts[0]
  const growthAccount =
    simulation.accounts.find((a) => a.segment === "Growth" && a.id !== enterpriseAccount?.id) ??
    simulation.accounts[1] ??
    simulation.accounts[0]
  const starterAccount =
    simulation.accounts.find(
      (a) =>
        a.segment === "Starter" &&
        a.id !== enterpriseAccount?.id &&
        a.id !== growthAccount?.id
    ) ??
    simulation.accounts[2] ??
    simulation.accounts[0]

  const buildAccountContext = (acc: SimulationResult["accounts"][number]) =>
    JSON.stringify({
      customerAccount: {
        accountName: acc.accountName,
        segment: acc.segment,
        seats: acc.seats,
        monthlyCredits: acc.monthlyCredits,
        currentMonthlyBill: acc.currentMrr,
        newMonthlyBill: acc.newBill,
        billDeltaDollars: acc.deltaDollars,
        billDeltaPct: acc.deltaPct,
        riskTier: acc.riskTier,
        isGrandfathered: acc.isGrandfathered,
      },
      newPricingRules: {
        baseFee: simulation.params.baseFee,
        includedCredits: simulation.params.includedCredits,
        overagePer1k: simulation.params.overagePer1k,
        grandfatherCapActive: globalCapActive,
        grandfatherCapPct: globalCapActive ? simulation.params.grandfatherCapPct : null,
        accountLocked: simulation.params.grandfatheredAccountIds.includes(acc.id),
        grandfatherMonths: anyProtectionActive ? simulation.params.grandfatherMonths : null,
      },
    })

  // 4. Call all 3 providers in parallel via Netlify AI Gateway (no external API keys)
  const [cfoRes, champRes, smbRes] = await Promise.allSettled([
    callAnthropicPersona(buildAccountContext(enterpriseAccount), enterpriseAccount, capFact, simulation),
    callOpenAIPersona(buildAccountContext(growthAccount), growthAccount, capFact, simulation),
    callGeminiPersona(buildAccountContext(starterAccount), starterAccount, capFact, simulation),
  ])

  const personas: BuyerPersonaResult[] = [
    cfoRes.status === "fulfilled"
      ? cfoRes.value
      : buildDeterministicFallbackPersona("Enterprise CFO", "Anthropic", MODELS.anthropic, enterpriseAccount, simulation, 0),
    champRes.status === "fulfilled"
      ? champRes.value
      : buildDeterministicFallbackPersona("Power-User Champion", "OpenAI", MODELS.openai, growthAccount, simulation, 0),
    smbRes.status === "fulfilled"
      ? smbRes.value
      : buildDeterministicFallbackPersona("Churn-Risk SMB", "Google Gemini", MODELS.gemini, starterAccount, simulation, 0),
  ]

  const anyLiveSuccess = personas.some((p) => p.status === "ok")
  const payload: BuyerPanelPayload = {
    mode: anyLiveSuccess ? "live-ai-gateway" : "fallback",
    generatedAt: new Date().toISOString(),
    personas,
  }

  // 5. Cache live results in Postgres tied to cohort_id (cascades on 24h expiry)
  if (anyLiveSuccess) {
    await pool.query(
      `INSERT INTO buyer_panel_cache (scenario_hash, cohort_id, payload_json, is_precomputed)
       VALUES ($1, $2, $3::jsonb, FALSE)
       ON CONFLICT (scenario_hash) DO NOTHING`,
      [simulation.scenarioHash, simulation.cohort.id, JSON.stringify(payload)]
    )
  }

  return {
    ...payload,
    cached: false,
    scenarioHash: simulation.scenarioHash,
    latencyMs: Date.now() - t0,
    privacyNote: PRIVACY_NOTE,
  }
}

function buildPersonaPrompt(
  personaRole: string,
  account: SimulationResult["accounts"][number],
  angle: string,
  capFact: string,
  contextBlock: string
): string {
  return [
    `You are playing ONE customer buyer at ${account.accountName} (${account.segment} customer): ${personaRole}.`,
    `Perspective: ${angle}`,
    `Your account bill is changing from $${account.currentMrr}/mo to $${account.newBill}/mo (${account.deltaPct >= 0 ? "+" : ""}${account.deltaPct}%) on ${account.monthlyCredits.toLocaleString()} monthly credits.`,
    `Grandfathering / Lock Fact: ${capFact}`,
    `Strict rules:`,
    `1. topObjection: Speak strictly in FIRST PERSON ("I", "my team", "our invoice") as the buyer at ${account.accountName} reacting to YOUR OWN bill change. Never speak as the SaaS vendor, never mention cohort totals, and never frame uncapped pricing or "no caps" as a perk.`,
    `2. pricingLoophole: Describe ONE concrete, realistic way ${account.accountName} could game, arbitrage, or escape the new pricing structure (for example: splitting workloads across multiple base accounts to harvest included credits, caching/batching calls outside the platform, or moving heavy jobs to a flat-rate rival).`,
    `3. migrationEmailSubject & migrationEmailBody: Write a short, plain, honest VENDOR-TO-CUSTOMER email addressed to ${account.accountName} that the vendor could actually send (2 to 3 crisp sentences max). State the real old/new bill numbers plainly. No marketing hype or ad language.`,
    `4. Only mention a grandfathering cap, account lock, or transition window if grandfatherCapActive is true or accountLocked is true. If neither is true, do NOT offer or imply any cap, spend cap, discount, or transition buffer.`,
    `5. Never use em dashes and never use bracket placeholders like [date] or [name]; write "next billing cycle" instead.`,
    `Respond ONLY with valid minified JSON matching:`,
    `{"topObjection":"string (max 200 chars)","pricingLoophole":"string (max 200 chars)","churnRisk":"Low|Medium|High|Critical","migrationEmailSubject":"string (max 80 chars)","migrationEmailBody":"string (2-3 sentences max)"}`,
    `Account Data: ${contextBlock}`,
  ].join("\n")
}

async function callAnthropicPersona(
  contextBlock: string,
  account: SimulationResult["accounts"][number],
  capFact: string,
  sim: SimulationResult
): Promise<BuyerPersonaResult> {
  const t0 = Date.now()
  const client = new Anthropic()
  const prompt = buildPersonaPrompt(
    "Enterprise CFO",
    account,
    "You control annual IT budgets and procurement. You reject uncapped variable bills and mid-year renewal spikes.",
    capFact,
    contextBlock
  )
  const msg = await client.messages.create({
    model: MODELS.anthropic,
    max_tokens: 380,
    messages: [{ role: "user", content: prompt }],
  })
  const latencyMs = Date.now() - t0
  const raw = msg.content[0] && msg.content[0].type === "text" ? msg.content[0].text : ""
  const parsed = parsePersonaJson(raw)
  if (!parsed) {
    return buildDeterministicFallbackPersona("Enterprise CFO", "Anthropic", MODELS.anthropic, account, sim, latencyMs)
  }
  return {
    persona: "Enterprise CFO",
    provider: "Anthropic",
    model: MODELS.anthropic,
    status: "ok",
    cached: false,
    latencyMs,
    ...parsed,
  }
}

async function callOpenAIPersona(
  contextBlock: string,
  account: SimulationResult["accounts"][number],
  capFact: string,
  sim: SimulationResult
): Promise<BuyerPersonaResult> {
  const t0 = Date.now()
  const client = new OpenAI()
  const prompt = buildPersonaPrompt(
    "Power-User Champion",
    account,
    "You championed this product inside your company and run heavy daily automations. You resent being penalized with overages for high adoption.",
    capFact,
    contextBlock
  )
  const res = await client.chat.completions.create({
    model: MODELS.openai,
    max_tokens: 380,
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: prompt }],
  })
  const latencyMs = Date.now() - t0
  const raw = res.choices[0]?.message?.content ?? ""
  const parsed = parsePersonaJson(raw)
  if (!parsed) {
    return buildDeterministicFallbackPersona("Power-User Champion", "OpenAI", MODELS.openai, account, sim, latencyMs)
  }
  return {
    persona: "Power-User Champion",
    provider: "OpenAI",
    model: MODELS.openai,
    status: "ok",
    cached: false,
    latencyMs,
    ...parsed,
  }
}

async function callGeminiPersona(
  contextBlock: string,
  account: SimulationResult["accounts"][number],
  capFact: string,
  sim: SimulationResult
): Promise<BuyerPersonaResult> {
  const t0 = Date.now()
  const ai = new GoogleGenAI({})
  const prompt = buildPersonaPrompt(
    "Churn-Risk SMB",
    account,
    "You run a lean 3-5 person team on a strict company card limit. A sudden bill jump forces you to cancel or switch immediately.",
    capFact,
    contextBlock
  )
  const res = await ai.models.generateContent({
    model: MODELS.gemini,
    contents: prompt,
    config: {
      maxOutputTokens: 380,
      responseMimeType: "application/json",
    },
  })
  const latencyMs = Date.now() - t0
  const raw = res.text ?? ""
  const parsed = parsePersonaJson(raw)
  if (!parsed) {
    return buildDeterministicFallbackPersona("Churn-Risk SMB", "Google Gemini", MODELS.gemini, account, sim, latencyMs)
  }
  return {
    persona: "Churn-Risk SMB",
    provider: "Google Gemini",
    model: MODELS.gemini,
    status: "ok",
    cached: false,
    latencyMs,
    ...parsed,
  }
}

function parsePersonaJson(raw: string): ParsedPersonaJson | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim()
    const start = cleaned.indexOf("{")
    const end = cleaned.lastIndexOf("}")
    if (start === -1 || end === -1) return null
    const obj = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>
    const riskRaw = String(obj.churnRisk ?? "Medium")
    const churnRisk: ParsedPersonaJson["churnRisk"] =
      riskRaw === "Low" || riskRaw === "Medium" || riskRaw === "High" || riskRaw === "Critical"
        ? riskRaw
        : "Medium"

    const topObjection = stripEmDash(String(obj.topObjection ?? "")).trim()
    const pricingLoophole = stripEmDash(String(obj.pricingLoophole ?? "")).trim()
    const migrationEmailSubject = stripEmDash(String(obj.migrationEmailSubject ?? "")).trim()
    const migrationEmailBody = stripEmDash(String(obj.migrationEmailBody ?? "")).trim()

    if (!topObjection || !migrationEmailBody) return null
    return {
      topObjection,
      pricingLoophole,
      churnRisk,
      migrationEmailSubject: migrationEmailSubject || "Upcoming hybrid pricing update",
      migrationEmailBody,
    }
  } catch {
    return null
  }
}

function stripEmDash(s: string): string {
  return s.replace(/\u2014/g, " - ")
}

function buildDeterministicFallbackPersona(
  persona: string,
  provider: BuyerPersonaResult["provider"],
  model: string,
  acc: SimulationResult["accounts"][number],
  sim: SimulationResult,
  latencyMs: number
): BuyerPersonaResult {
  const capActive = sim.params.grandfatherCapPct < 100
  const accountLocked = sim.params.grandfatheredAccountIds.includes(acc.id)
  const risk: BuyerPersonaResult["churnRisk"] =
    acc.deltaPct > 60 ? "Critical" : acc.deltaPct > 35 ? "High" : acc.deltaPct > 15 ? "Medium" : "Low"

  const emailSubject = capActive
    ? `${acc.accountName}: pricing update with +${sim.params.grandfatherCapPct}% transition cap`
    : accountLocked
    ? `${acc.accountName}: your current rate is locked for ${sim.params.grandfatherMonths} months`
    : `${acc.accountName}: upcoming hybrid credit pricing update`

  const emailBody = capActive
    ? `Hi ${acc.accountName} team,\n\nWe are moving to $${sim.params.baseFee}/mo + $${sim.params.overagePer1k}/1k credits above ${sim.params.includedCredits.toLocaleString()}. Based on your ${acc.monthlyCredits.toLocaleString()} monthly credits, your bill moves from $${acc.currentMrr} to $${acc.newBill}/mo under a +${sim.params.grandfatherCapPct}% cap for ${sim.params.grandfatherMonths} months.`
    : accountLocked
    ? `Hi ${acc.accountName} team,\n\nWe are moving to hybrid credit pricing, but your account stays locked at $${acc.currentMrr}/mo for ${sim.params.grandfatherMonths} months. Let us know when you want to review your ${acc.monthlyCredits.toLocaleString()} monthly credit usage.`
    : `Hi ${acc.accountName} team,\n\nNext cycle we are moving to $${sim.params.baseFee}/mo + $${sim.params.overagePer1k}/1k credits above ${sim.params.includedCredits.toLocaleString()}. At your current ${acc.monthlyCredits.toLocaleString()} monthly credits, your invoice moves from $${acc.currentMrr} to $${acc.newBill}/mo; reply if you want to review usage before renewal.`

  return {
    persona,
    provider,
    model,
    status: "fallback",
    cached: false,
    latencyMs,
    topObjection: `My ${acc.accountName} invoice jumps from $${acc.currentMrr}/mo to $${acc.newBill}/mo (${acc.deltaPct >= 0 ? "+" : ""}${acc.deltaPct}%) on ${acc.monthlyCredits.toLocaleString()} credits, which was not in our approved budget.`,
    pricingLoophole: `We can split workloads across multiple $${sim.params.baseFee}/mo accounts to harvest ${sim.params.includedCredits.toLocaleString()} included credits each, or cache heavy calls off-platform to avoid $${sim.params.overagePer1k}/1k overages.`,
    churnRisk: risk,
    migrationEmailSubject: emailSubject,
    migrationEmailBody: emailBody,
  }
}
