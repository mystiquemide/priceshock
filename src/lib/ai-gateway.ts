import OpenAI from "openai"
import Anthropic from "@anthropic-ai/sdk"
import { GoogleGenAI } from "@google/genai"
import { getDatabase } from "@netlify/database"
import { ensureDatabaseReady } from "./db"
import type { BuyerPanelPayload, BuyerPersonaResult } from "./seed-data"
import type { SimulationResult } from "./simulation"

export interface BuyerPanelResponse extends BuyerPanelPayload {
  cached: boolean
  scenarioHash: string
  latencyMs: number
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

export async function getOrRunBuyerPanel(
  simulation: SimulationResult
): Promise<BuyerPanelResponse> {
  const t0 = Date.now()
  await ensureDatabaseReady()
  const { pool } = getDatabase()

  // 1. Cache lookup in Netlify Database by scenarioHash
  const cachedRes = await pool.query(
    "SELECT payload_json, is_precomputed FROM buyer_panel_cache WHERE scenario_hash = $1",
    [simulation.scenarioHash]
  )
  if (cachedRes.rows.length > 0) {
    const payload = cachedRes.rows[0].payload_json as BuyerPanelPayload
    return {
      ...payload,
      cached: true,
      scenarioHash: simulation.scenarioHash,
      latencyMs: Date.now() - t0,
    }
  }

  // 2. Build concise grounded context from real Postgres simulation numbers
  const topShock = simulation.accounts.slice(0, 5).map((a) => ({
    account: a.accountName,
    segment: a.segment,
    oldBill: a.currentMrr,
    newBill: a.newBill,
    deltaPct: a.deltaPct,
    tier: a.riskTier,
  }))

  const contextBlock = JSON.stringify({
    rules: {
      baseFee: simulation.params.baseFee,
      includedCredits: simulation.params.includedCredits,
      overagePer1k: simulation.params.overagePer1k,
      grandfatherCapPct:
        simulation.params.grandfatherCapPct < 100
          ? `+${simulation.params.grandfatherCapPct}%`
          : "Uncapped",
      grandfatherMonths: simulation.params.grandfatherMonths,
    },
    kpis: {
      accountCount: simulation.kpis.accountCount,
      currentMrr: simulation.kpis.currentMrr,
      projectedMrr: simulation.kpis.projectedMrr,
      netMrrDeltaPct: simulation.kpis.netMrrDeltaPct,
      billShockCount: simulation.kpis.billShockCount,
      grandfatheredCount: simulation.kpis.grandfatheredCount,
      breakEvenChurnPct: simulation.kpis.breakEvenChurnPct,
    },
    topImpactedAccounts: topShock,
  })

  // 3. Call all 3 providers in parallel via Netlify AI Gateway (ZDR, zero API keys)
  const [cfoRes, champRes, smbRes] = await Promise.allSettled([
    callAnthropicPersona(contextBlock, simulation),
    callOpenAIPersona(contextBlock, simulation),
    callGeminiPersona(contextBlock, simulation),
  ])

  const personas: BuyerPersonaResult[] = [
    cfoRes.status === "fulfilled"
      ? cfoRes.value
      : buildDeterministicFallbackPersona("Enterprise CFO", "Anthropic", MODELS.anthropic, simulation),
    champRes.status === "fulfilled"
      ? champRes.value
      : buildDeterministicFallbackPersona("Power-User Champion", "OpenAI", MODELS.openai, simulation),
    smbRes.status === "fulfilled"
      ? smbRes.value
      : buildDeterministicFallbackPersona("Churn-Risk SMB", "Google Gemini", MODELS.gemini, simulation),
  ]

  const anyLiveSuccess = personas.some((p) => p.status === "ok")
  const payload: BuyerPanelPayload = {
    mode: anyLiveSuccess ? "live-ai-gateway" : "fallback",
    generatedAt: new Date().toISOString(),
    personas,
  }

  // 4. Cache live results in Postgres so repeat clicks cost zero AI Gateway credits
  if (anyLiveSuccess) {
    await pool.query(
      `INSERT INTO buyer_panel_cache (scenario_hash, payload_json, is_precomputed)
       VALUES ($1, $2::jsonb, FALSE)
       ON CONFLICT (scenario_hash) DO NOTHING`,
      [simulation.scenarioHash, JSON.stringify(payload)]
    )
  }

  return {
    ...payload,
    cached: false,
    scenarioHash: simulation.scenarioHash,
    latencyMs: Date.now() - t0,
  }
}

function buildPersonaPrompt(personaRole: string, angle: string, contextBlock: string): string {
  return [
    `You are acting as a real SaaS buyer persona: ${personaRole}.`,
    `Perspective: ${angle}`,
    `Review this exact Postgres pricing migration simulation and react concretely using the real account names and numbers provided.`,
    `Do not use em dashes. Respond ONLY with valid minified JSON matching this exact schema:`,
    `{"topObjection":"string (max 220 chars)","pricingLoophole":"string (max 220 chars)","churnRisk":"Low|Medium|High|Critical","migrationEmailSubject":"string (max 90 chars)","migrationEmailBody":"string (concise 3-4 line migration/grandfathering email from the vendor to this persona)"}`,
    `Simulation Data: ${contextBlock}`,
  ].join("\n")
}

async function callAnthropicPersona(
  contextBlock: string,
  sim: SimulationResult
): Promise<BuyerPersonaResult> {
  const client = new Anthropic()
  const prompt = buildPersonaPrompt(
    "Enterprise CFO",
    "You control annual IT budgets and procurement. You hate uncapped variable bills, surprise overages, and mid-year renewal spikes.",
    contextBlock
  )
  const msg = await client.messages.create({
    model: MODELS.anthropic,
    max_tokens: 450,
    messages: [{ role: "user", content: prompt }],
  })
  const raw = msg.content[0] && msg.content[0].type === "text" ? msg.content[0].text : ""
  const parsed = parsePersonaJson(raw)
  if (!parsed) {
    return buildDeterministicFallbackPersona("Enterprise CFO", "Anthropic", MODELS.anthropic, sim)
  }
  return {
    persona: "Enterprise CFO",
    provider: "Anthropic",
    model: MODELS.anthropic,
    status: "ok",
    ...parsed,
  }
}

async function callOpenAIPersona(
  contextBlock: string,
  sim: SimulationResult
): Promise<BuyerPersonaResult> {
  const client = new OpenAI()
  const prompt = buildPersonaPrompt(
    "Power-User Champion",
    "You championed this product internally. You care about heavy automation workflows, included credit pools, and not getting punished for high adoption.",
    contextBlock
  )
  const res = await client.chat.completions.create({
    model: MODELS.openai,
    max_tokens: 450,
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: prompt }],
  })
  const raw = res.choices[0]?.message?.content ?? ""
  const parsed = parsePersonaJson(raw)
  if (!parsed) {
    return buildDeterministicFallbackPersona("Power-User Champion", "OpenAI", MODELS.openai, sim)
  }
  return {
    persona: "Power-User Champion",
    provider: "OpenAI",
    model: MODELS.openai,
    status: "ok",
    ...parsed,
  }
}

async function callGeminiPersona(
  contextBlock: string,
  sim: SimulationResult
): Promise<BuyerPersonaResult> {
  const ai = new GoogleGenAI({})
  const prompt = buildPersonaPrompt(
    "Churn-Risk SMB",
    "You run a lean 3-5 person startup on a tight card limit. Predictable bills matter more than raw scale; a sudden 50%+ jump triggers instant cancellation.",
    contextBlock
  )
  const res = await ai.models.generateContent({
    model: MODELS.gemini,
    contents: prompt,
    config: {
      maxOutputTokens: 450,
      responseMimeType: "application/json",
    },
  })
  const raw = res.text ?? ""
  const parsed = parsePersonaJson(raw)
  if (!parsed) {
    return buildDeterministicFallbackPersona("Churn-Risk SMB", "Google Gemini", MODELS.gemini, sim)
  }
  return {
    persona: "Churn-Risk SMB",
    provider: "Google Gemini",
    model: MODELS.gemini,
    status: "ok",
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
      migrationEmailSubject: migrationEmailSubject || "Your upcoming pricing transition plan",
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
  sim: SimulationResult
): BuyerPersonaResult {
  const top = sim.accounts[0]
  const shockCount = sim.kpis.billShockCount
  const risk: BuyerPersonaResult["churnRisk"] =
    shockCount >= 8 ? "Critical" : shockCount >= 3 ? "High" : shockCount >= 1 ? "Medium" : "Low"

  return {
    persona,
    provider,
    model,
    status: "fallback",
    topObjection: top
      ? `${shockCount} accounts face >35% bill shock, led by ${top.accountName} (+${top.deltaPct}%). Uncapped overages at $${sim.params.overagePer1k}/1k credits create immediate renewal pushback.`
      : `Transitioning to $${sim.params.baseFee} base + $${sim.params.overagePer1k}/1k credits requires clear spend caps to avoid surprise invoices.`,
    pricingLoophole:
      sim.params.grandfatherCapPct < 100
        ? `A +${sim.params.grandfatherCapPct}% cap softens month-one shock, but accounts need an annual credit commitment path before the ${sim.params.grandfatherMonths}-month window ends.`
        : "No grandfathering cap is active; heavy users will throttle usage or evaluate flat-rate competitors.",
    churnRisk: risk,
    migrationEmailSubject: `Predictable transition plan for your account (${sim.params.grandfatherMonths}-month buffer)`,
    migrationEmailBody: `Hi Team,\n\nWe are introducing hybrid credit pricing ($${sim.params.baseFee}/mo with ${sim.params.includedCredits.toLocaleString()} included credits). To keep your budget predictable, we are offering a ${sim.params.grandfatherMonths}-month transition cap and optional hard spend alerts.\n\nReply to lock in your transition terms.\n\nBest,\nCustomer Operations`,
  }
}
