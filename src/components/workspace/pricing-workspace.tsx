"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  Check,
  Copy,
  ExternalLink,
  Lock,
  Search,
  Share2,
  Trash2,
  Unlock,
  Upload,
} from "lucide-react"
import { BuyerPanelSection } from "./buyer-panel-section"
import { CsvUploadModal } from "./csv-upload-modal"
import { RiskBadge } from "./risk-badge"
import {
  formatCurrency,
  formatSignedCurrency,
  formatSignedPct,
  formatUserFacingApiError,
  type BacklashMatchResult,
  type BuyerPanelResponse,
  type RiskTier,
  type SimulationParams,
  type SimulationResult,
} from "./types"

const DEFAULT_COHORT_ID = "default-synthetic-50"

const PRESETS: Array<{
  label: string
  params: Omit<SimulationParams, "cohortId" | "grandfatheredAccountIds">
}> = [
  {
    label: "Uncapped hybrid",
    params: {
      baseFee: 99,
      includedCredits: 25000,
      overagePer1k: 3.5,
      grandfatherCapPct: 100,
      grandfatherMonths: 6,
    },
  },
  {
    label: "+20% cap (6 mo)",
    params: {
      baseFee: 99,
      includedCredits: 25000,
      overagePer1k: 3.5,
      grandfatherCapPct: 20,
      grandfatherMonths: 6,
    },
  },
  {
    label: "Freeze bills (0% cap)",
    params: {
      baseFee: 99,
      includedCredits: 25000,
      overagePer1k: 3.5,
      grandfatherCapPct: 0,
      grandfatherMonths: 12,
    },
  },
]

function readInitialParams(sp: URLSearchParams): SimulationParams {
  const num = (key: string, fallback: number) => {
    const raw = sp.get(key)
    if (!raw) return fallback
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? parsed : fallback
  }
  const lockedRaw = sp.get("locked")
  const locked = lockedRaw
    ? lockedRaw
        .split(",")
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
    : []

  return {
    cohortId: sp.get("cohortId")?.trim() || DEFAULT_COHORT_ID,
    baseFee: num("baseFee", 99),
    includedCredits: num("includedCredits", 25000),
    overagePer1k: num("overagePer1k", 3.5),
    grandfatherCapPct: num("grandfatherCapPct", 100),
    grandfatherMonths: num("grandfatherMonths", 6),
    grandfatheredAccountIds: locked,
  }
}

export function PricingWorkspace() {
  const searchParams = useSearchParams()
  const [params, setParams] = useState<SimulationParams>(() =>
    readInitialParams(searchParams)
  )
  const [ownerToken, setOwnerToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null
    const cid = searchParams.get("cohortId")?.trim() || DEFAULT_COHORT_ID
    if (cid === DEFAULT_COHORT_ID) return null
    return window.sessionStorage.getItem(`ps_owner_${cid}`)
  })

  const [sim, setSim] = useState<SimulationResult | null>(null)
  const [simLoading, setSimLoading] = useState(true)
  const [simError, setSimError] = useState<string | null>(null)
  const [retryCounter, setRetryCounter] = useState(0)

  const [activeTab, setActiveTab] = useState<"accounts" | "analysis">("accounts")
  const [tierFilter, setTierFilter] = useState<"All" | RiskTier>("All")
  const [searchQuery, setSearchQuery] = useState("")

  const [uploadOpen, setUploadOpen] = useState(false)
  const [savingScenario, setSavingScenario] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedSharePath, setSavedSharePath] = useState<string | null>(null)
  const [copiedShare, setCopiedShare] = useState(false)

  const [backlash, setBacklash] = useState<BacklashMatchResult | null>(null)
  const [backlashLoading, setBacklashLoading] = useState(false)
  const [backlashError, setBacklashError] = useState<string | null>(null)

  const [buyerPanel, setBuyerPanel] = useState<BuyerPanelResponse | null>(null)
  const [buyerPanelLoading, setBuyerPanelLoading] = useState(false)
  const [buyerPanelError, setBuyerPanelError] = useState<string | null>(null)
  const [panelLoadedOnce, setPanelLoadedOnce] = useState(false)

  const simAbortRef = useRef<AbortController | null>(null)

  const buildHeaders = useCallback(
    (token: string | null): HeadersInit => {
      const h: Record<string, string> = { "Content-Type": "application/json" }
      if (token) h["x-owner-token"] = token
      return h
    },
    []
  )

  // Debounced Postgres SQL simulation whenever sliders or cohort change
  useEffect(() => {
    const timer = setTimeout(async () => {
      simAbortRef.current?.abort()
      const controller = new AbortController()
      simAbortRef.current = controller

      setSimLoading(true)
      setSimError(null)
      try {
        const res = await fetch("/api/simulate", {
          method: "POST",
          headers: buildHeaders(ownerToken),
          body: JSON.stringify(params),
          signal: controller.signal,
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok) {
          setSimError(
            formatUserFacingApiError(
              res.status,
              json.error,
              "Couldn't load the cohort. Try again."
            )
          )
          return
        }
        setSim(json as SimulationResult)
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setSimError("Couldn't load the cohort. Try again.")
        }
      } finally {
        setSimLoading(false)
      }
    }, 140)

    return () => clearTimeout(timer)
  }, [params, ownerToken, buildHeaders, retryCounter])

  const fetchBacklash = useCallback(async () => {
    setBacklashLoading(true)
    setBacklashError(null)
    try {
      const res = await fetch("/api/backlash-match", {
        method: "POST",
        headers: buildHeaders(ownerToken),
        body: JSON.stringify(params),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setBacklashError(
          formatUserFacingApiError(
            res.status,
            json.error,
            "Couldn't load backlash matches. Try again."
          )
        )
        return
      }
      setBacklash(json as BacklashMatchResult)
    } catch {
      setBacklashError("Couldn't load backlash matches. Try again.")
    } finally {
      setBacklashLoading(false)
    }
  }, [params, ownerToken, buildHeaders])

  const fetchBuyerPanel = useCallback(async () => {
    setBuyerPanelLoading(true)
    setBuyerPanelError(null)
    try {
      const res = await fetch("/api/buyer-panel", {
        method: "POST",
        headers: buildHeaders(ownerToken),
        body: JSON.stringify(params),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setBuyerPanelError(
          formatUserFacingApiError(
            res.status,
            json.error,
            "Couldn't load the buyer panel. Try again."
          )
        )
        return
      }
      setBuyerPanel(json as BuyerPanelResponse)
      setPanelLoadedOnce(true)
    } catch {
      setBuyerPanelError("Couldn't load the buyer panel. Try again.")
    } finally {
      setBuyerPanelLoading(false)
    }
  }, [params, ownerToken, buildHeaders])

  // Load backlash match + precomputed default buyer panel when opening the Analysis tab
  useEffect(() => {
    if (activeTab !== "analysis") return
    fetchBacklash()
    if (!panelLoadedOnce) {
      fetchBuyerPanel()
    }
  }, [activeTab, fetchBacklash, fetchBuyerPanel, panelLoadedOnce])

  const toggleAccountLock = (accountId: number) => {
    setSavedSharePath(null)
    setParams((prev) => {
      const exists = prev.grandfatheredAccountIds.includes(accountId)
      const next = exists
        ? prev.grandfatheredAccountIds.filter((id) => id !== accountId)
        : [...prev.grandfatheredAccountIds, accountId]
      return { ...prev, grandfatheredAccountIds: next }
    })
  }

  const updateParam = <K extends keyof SimulationParams>(
    key: K,
    value: SimulationParams[K]
  ) => {
    setSavedSharePath(null)
    setParams((prev) => ({ ...prev, [key]: value }))
  }

  const applyPreset = (
    presetParams: Omit<SimulationParams, "cohortId" | "grandfatheredAccountIds">
  ) => {
    setSavedSharePath(null)
    setParams((prev) => ({
      ...prev,
      ...presetParams,
      grandfatheredAccountIds: [],
    }))
  }

  const handleSaveScenario = async () => {
    setSavingScenario(true)
    setSaveError(null)
    try {
      const capLabel =
        params.grandfatherCapPct < 100
          ? `Cap +${params.grandfatherCapPct}% (${params.grandfatherMonths}m)`
          : "Uncapped"
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: buildHeaders(ownerToken),
        body: JSON.stringify({
          ...params,
          name: `$${params.baseFee} base + $${params.overagePer1k}/1k (${capLabel})`,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setSaveError(
          formatUserFacingApiError(
            res.status,
            json.error,
            "Couldn't save this scenario. Try again."
          )
        )
        return
      }
      setSavedSharePath(json.sharePath)
    } catch {
      setSaveError("Couldn't save this scenario. Try again.")
    } finally {
      setSavingScenario(false)
    }
  }

  const handleCopyShareLink = async () => {
    if (!savedSharePath) return
    const fullUrl = `${window.location.origin}${savedSharePath}`
    await navigator.clipboard.writeText(fullUrl)
    setCopiedShare(true)
    setTimeout(() => setCopiedShare(false), 2000)
  }

  const handleDeleteUploadedCohort = async () => {
    if (!sim || sim.cohort.isSynthetic || !ownerToken) return
    const cid = sim.cohort.id
    try {
      await fetch(`/api/cohorts?cohortId=${encodeURIComponent(cid)}`, {
        method: "DELETE",
        headers: { "x-owner-token": ownerToken },
      })
      window.sessionStorage.removeItem(`ps_owner_${cid}`)
      setOwnerToken(null)
      setSavedSharePath(null)
      setParams((prev) => ({
        ...prev,
        cohortId: DEFAULT_COHORT_ID,
        grandfatheredAccountIds: [],
      }))
    } catch {
      setSimError("Failed to delete uploaded cohort.")
    }
  }

  const filteredAccounts = useMemo(() => {
    if (!sim) return []
    const q = searchQuery.trim().toLowerCase()
    return sim.accounts.filter((a) => {
      if (tierFilter !== "All" && a.riskTier !== tierFilter) return false
      if (
        q &&
        !a.accountName.toLowerCase().includes(q) &&
        !a.segment.toLowerCase().includes(q) &&
        !String(a.id).includes(q)
      ) {
        return false
      }
      return true
    })
  }, [sim, tierFilter, searchQuery])

  const kpis = sim?.kpis
  const isStalePanel = Boolean(buyerPanel && sim && buyerPanel.scenarioHash !== sim.scenarioHash)
  const capActive = params.grandfatherCapPct < 100 || params.grandfatheredAccountIds.length > 0

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-4 rounded-[16px] border border-[#292D30] bg-[#000000] p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-medium text-[#FFFFFF]">
              {sim?.cohort.name ?? "Synthetic Sample Cohort (50 B2B AI SaaS Accounts)"}
            </span>
            {sim && !sim.cohort.isSynthetic && (
              <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#292D30] px-2 py-0.5 font-mono text-xs text-[#A1A4A5]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#A1A4A5]" aria-hidden="true" />
                PRIVATE_24H
              </span>
            )}
          </div>
          <p className="mt-1 font-mono text-xs text-[#A1A4A5] tabular-nums">
            {sim ? (
              <>
                {sim.cohort.accountCount} accounts / POST /api/simulate ({sim.latencyMs}ms) / hash{" "}
                <span className="text-[#00E5FF]">{sim.scenarioHash.slice(0, 12)}</span>
              </>
            ) : (
              "Loading sample cohort..."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {sim && !sim.cohort.isSynthetic && (
            <button
              type="button"
              onClick={handleDeleteUploadedCohort}
              className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-1.5 px-3.5 text-sm font-medium text-[#F87171] hover:border-[#F87171]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete upload</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-1.5 px-4 text-sm font-medium"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload CSV</span>
          </button>
          <button
            type="button"
            onClick={handleSaveScenario}
            disabled={savingScenario || !sim}
            className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-1.5 px-4 text-sm font-medium"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>{savingScenario ? "Saving..." : "Save scenario link"}</span>
          </button>
        </div>
      </div>

      {/* Shareable Scenario Confirmation Strip */}
      {savedSharePath && (
        <div className="flex flex-col gap-3 rounded-[16px] border border-[#292D30] bg-[#000000] px-5 py-4 sm:flex-row sm:items-center sm:justify-between ps-enter">
          <div className="min-w-0 text-sm text-[#F0F0F0]">
            <span className="inline-flex items-center gap-2 font-mono text-xs text-[#34D399] mr-2">
              <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
              SNAPSHOT_SAVED
            </span>
            <Link
              href={savedSharePath}
              className="font-mono text-xs text-[#00E5FF] underline underline-offset-4 break-all hover:text-[#FFFFFF]"
            >
              {savedSharePath}
            </Link>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-1.5 px-3.5 text-xs font-medium"
            >
              {copiedShare ? (
                <Check className="h-3.5 w-3.5 text-[#34D399]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedShare ? "Copied URL" : "Copy link"}</span>
            </button>
            <Link
              href={savedSharePath}
              className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-1.5 px-3.5 text-xs font-medium"
            >
              <span>Inspect replay</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      {(simError || saveError) && (
        <div
          role="alert"
          className="rounded-[6px] border border-[#F87171] bg-[#000000] p-4 text-sm text-[#F87171]"
        >
          {simError || saveError}
        </div>
      )}

      {/* KPI Strip: Leads with Grandfathering Window Cost, then Steady-State MRR, During-Window MRR, Gross Margin, Bill Shock */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-5">
          <p className="text-[13px] text-[#A1A4A5]">Grandfathering cap cost</p>
          <p
            className={`mt-2 font-mono text-xl font-medium tabular-nums ${
              kpis && kpis.grandfatherCostMonthly > 0 ? "text-[#00E5FF]" : "text-[#FFFFFF]"
            }`}
          >
            {kpis ? `${formatCurrency(kpis.grandfatherCostMonthly)}/mo` : "..."}
          </p>
          <p className="mt-1.5 font-mono text-xs text-[#A1A4A5] tabular-nums">
            {kpis
              ? capActive
                ? `${formatCurrency(kpis.grandfatherTotalWindowCost)} / ${params.grandfatherMonths}m (${kpis.grandfatheredCount} protected)`
                : "Uncapped (no active cap or locks)"
              : ""}
          </p>
        </div>

        <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-5">
          <p className="text-[13px] text-[#A1A4A5]">Steady-state MRR (post-window)</p>
          <p className="mt-2 font-mono text-xl font-medium text-[#FFFFFF] tabular-nums">
            {kpis ? formatCurrency(kpis.projectedMrrSteadyState) : "..."}
          </p>
          <p
            className={`mt-1.5 font-mono text-xs tabular-nums ${
              kpis && kpis.netMrrDeltaSteadyState >= 0 ? "text-[#34D399]" : "text-[#F87171]"
            }`}
          >
            {kpis
              ? `${formatSignedCurrency(kpis.netMrrDeltaSteadyState)} (${formatSignedPct(kpis.netMrrDeltaSteadyStatePct)})`
              : ""}
          </p>
        </div>

        <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-5">
          <p className="text-[13px] text-[#A1A4A5]">During-window MRR</p>
          <p className="mt-2 font-mono text-xl font-medium text-[#F0F0F0] tabular-nums">
            {kpis ? formatCurrency(kpis.projectedMrrDuringWindow) : "..."}
          </p>
          <p
            className={`mt-1.5 font-mono text-xs tabular-nums ${
              kpis && kpis.netMrrDeltaDuringWindow >= 0 ? "text-[#34D399]" : "text-[#F87171]"
            }`}
          >
            {kpis
              ? `${formatSignedCurrency(kpis.netMrrDeltaDuringWindow)} (${formatSignedPct(kpis.netMrrDeltaDuringWindowPct)})`
              : ""}
          </p>
        </div>

        <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-5">
          <p className="text-[13px] text-[#A1A4A5]">Projected gross margin</p>
          <p className="mt-2 font-mono text-xl font-medium text-[#FFFFFF] tabular-nums">
            {kpis ? `${kpis.projectedGrossMarginDuringWindowPct.toFixed(1)}%` : "..."}
          </p>
          <p className="mt-1.5 font-mono text-xs text-[#A1A4A5] tabular-nums">
            {kpis
              ? `steady ${kpis.projectedGrossMarginSteadyStatePct.toFixed(1)}% / now ${kpis.currentGrossMarginPct.toFixed(1)}%`
              : ""}
          </p>
        </div>

        <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-5">
          <p className="text-[13px] text-[#A1A4A5]">Bill shock (&gt;+35%)</p>
          <p
            className={`mt-2 font-mono text-xl font-medium tabular-nums ${
              kpis && kpis.billShockCount > 0 ? "text-[#F87171]" : "text-[#34D399]"
            }`}
          >
            {kpis ? `${kpis.billShockCount} accounts` : "..."}
          </p>
          <p className="mt-1.5 font-mono text-xs text-[#A1A4A5] tabular-nums">
            {kpis
              ? `break-even churn ${kpis.breakEvenChurnDuringWindowPct.toFixed(1)}%`
              : ""}
          </p>
        </div>
      </div>

      {/* Main Split: Left Pricing Sliders Rail + Right Distribution & Data Stage */}
      <div className="grid gap-6 lg:grid-cols-[330px_minmax(0,1fr)] lg:items-start">
        {/* Left Rail: Interactive Sliders */}
        <aside className="rounded-[24px] border border-[#292D30] bg-[#000000] p-6 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-[-0.04em] text-[#FFFFFF]">
              Hybrid pricing rules
            </h2>
            <p className="mt-1 text-xs text-[#A1A4A5]">
              Drag any slider to recalculate all accounts in Postgres SQL.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset.params)}
                className="ps-ghost-btn inline-flex min-h-[44px] items-center px-3 font-mono text-xs"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="slider-base-fee" className="text-sm font-medium text-[#F0F0F0]">
                  Base platform fee
                </label>
                <span className="font-mono text-sm font-medium text-[#FFFFFF] tabular-nums">
                  ${params.baseFee}/mo
                </span>
              </div>
              <input
                id="slider-base-fee"
                type="range"
                min={0}
                max={500}
                step={5}
                value={params.baseFee}
                onChange={(e) => updateParam("baseFee", Number(e.target.value))}
                className="ps-slider"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="slider-included-credits"
                  className="text-sm font-medium text-[#F0F0F0]"
                >
                  Included credits
                </label>
                <span className="font-mono text-sm font-medium text-[#FFFFFF] tabular-nums">
                  {params.includedCredits.toLocaleString()}/mo
                </span>
              </div>
              <input
                id="slider-included-credits"
                type="range"
                min={0}
                max={200000}
                step={5000}
                value={params.includedCredits}
                onChange={(e) => updateParam("includedCredits", Number(e.target.value))}
                className="ps-slider"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="slider-overage" className="text-sm font-medium text-[#F0F0F0]">
                  Overage rate (per 1k)
                </label>
                <span className="font-mono text-sm font-medium text-[#FFFFFF] tabular-nums">
                  ${params.overagePer1k.toFixed(2)}
                </span>
              </div>
              <input
                id="slider-overage"
                type="range"
                min={0}
                max={15}
                step={0.25}
                value={params.overagePer1k}
                onChange={(e) => updateParam("overagePer1k", Number(e.target.value))}
                className="ps-slider"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="slider-gf-cap" className="text-sm font-medium text-[#F0F0F0]">
                  Grandfathering cap
                </label>
                <span className="font-mono text-sm font-medium text-[#00E5FF] tabular-nums">
                  {params.grandfatherCapPct >= 100
                    ? "UNCAPPED"
                    : `+${params.grandfatherCapPct}% MAX`}
                </span>
              </div>
              <input
                id="slider-gf-cap"
                type="range"
                min={0}
                max={100}
                step={5}
                value={params.grandfatherCapPct}
                onChange={(e) => updateParam("grandfatherCapPct", Number(e.target.value))}
                className="ps-slider"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="slider-gf-months" className="text-sm font-medium text-[#F0F0F0]">
                  Cap window duration
                </label>
                <span className="font-mono text-sm font-medium text-[#FFFFFF] tabular-nums">
                  {params.grandfatherMonths} months
                </span>
              </div>
              <input
                id="slider-gf-months"
                type="range"
                min={1}
                max={24}
                step={1}
                value={params.grandfatherMonths}
                onChange={(e) => updateParam("grandfatherMonths", Number(e.target.value))}
                className="ps-slider"
              />
            </div>
          </div>

          {params.grandfatheredAccountIds.length > 0 && (
            <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-4 text-xs text-[#A1A4A5]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[#F0F0F0]">
                  {params.grandfatheredAccountIds.length} account(s) rate-locked
                </span>
                <button
                  type="button"
                  onClick={() => updateParam("grandfatheredAccountIds", [])}
                  className="font-mono text-xs text-[#FFFFFF] underline underline-offset-4"
                >
                  Clear locks
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* Right Stage: Distribution + Tabs */}
        <div className="min-w-0 space-y-6">
          {/* 4-Bucket Distribution Bar */}
          {sim && (
            <section
              aria-label="Bill change distribution"
              className="rounded-[16px] border border-[#292D30] bg-[#000000] p-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-semibold tracking-[-0.04em] text-[#FFFFFF]">
                  Bill change distribution ({sim.kpis.accountCount} accounts)
                </h2>
                <span className="font-mono text-xs text-[#A1A4A5] tabular-nums">
                  median delta{" "}
                  <span className="text-[#00E5FF]">
                    {formatSignedPct(sim.kpis.medianDeltaPct)}
                  </span>
                </span>
              </div>

              <div className="mt-4 flex h-2 w-full overflow-hidden rounded-[6px] bg-[#292D30]">
                {sim.distribution.map((b) => {
                  const color =
                    b.key === "decrease"
                      ? "#34D399"
                      : b.key === "safe"
                      ? "#A1A4A5"
                      : b.key === "watch"
                      ? "#60A5FA"
                      : "#F87171"
                  return (
                    <div
                      key={b.key}
                      style={{ width: `${b.pct}%`, backgroundColor: color }}
                      className="transition-all duration-150 ease-out"
                      title={`${b.label}: ${b.count} (${b.pct}%)`}
                    />
                  )
                })}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {sim.distribution.map((b) => (
                  <div
                    key={b.key}
                    className="rounded-[16px] border border-[#292D30] bg-[#000000] px-3.5 py-3"
                  >
                    <p className="text-xs text-[#A1A4A5]">{b.label}</p>
                    <p className="mt-1 font-mono text-sm font-medium text-[#FFFFFF] tabular-nums">
                      {b.count}{" "}
                      <span className="text-xs font-normal text-[#A1A4A5]">({b.pct}%)</span>
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Workspace Tabs */}
          <div className="rounded-[24px] border border-[#292D30] bg-[#000000]">
            <div
              role="tablist"
              aria-label="Workspace views"
              className="flex border-b border-[#292D30] px-4 pt-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "accounts"}
                onClick={() => setActiveTab("accounts")}
                className={`min-h-[44px] border-b-2 px-4 text-sm font-medium transition-colors duration-150 ease-out ${
                  activeTab === "accounts"
                    ? "border-[#FFFFFF] text-[#FFFFFF]"
                    : "border-transparent text-[#A1A4A5] hover:text-[#FFFFFF]"
                }`}
              >
                Account ledger ({sim?.kpis.accountCount ?? 50})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "analysis"}
                onClick={() => setActiveTab("analysis")}
                className={`min-h-[44px] border-b-2 px-4 text-sm font-medium transition-colors duration-150 ease-out ${
                  activeTab === "analysis"
                    ? "border-[#FFFFFF] text-[#FFFFFF]"
                    : "border-transparent text-[#A1A4A5] hover:text-[#FFFFFF]"
                }`}
              >
                Backlash &amp; buyer panel
              </button>
            </div>

            <div className="p-6 sm:p-8">
              {activeTab === "accounts" ? (
                <div className="space-y-5">
                  {/* Filters & Search */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-2">
                      {(["All", "Bill Shock", "Watch", "Safe", "Grandfathered"] as const).map(
                        (tier) => (
                          <button
                            key={tier}
                            type="button"
                            onClick={() => setTierFilter(tier)}
                            className={`min-h-[44px] rounded-[6px] border px-3 font-mono text-xs transition-colors duration-150 ease-out ${
                              tierFilter === tier
                                ? "border-[#FFFFFF] bg-[#000000] text-[#FFFFFF]"
                                : "border-[#292D30] bg-[#000000] text-[#A1A4A5] hover:border-[#FFFFFF] hover:text-[#FFFFFF]"
                            }`}
                          >
                            {tier}
                          </button>
                        )
                      )}
                    </div>

                    <div className="relative w-full sm:w-60">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A4A5]"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter accounts..."
                        aria-label="Filter accounts by name, segment, or ID"
                        className="min-h-[44px] w-full rounded-[6px] border border-[#292D30] bg-[#000000] pl-9 pr-3 text-sm text-[#FFFFFF] placeholder:text-[#6E727A] focus:border-[#FFFFFF]"
                      />
                    </div>
                  </div>

                  {simLoading && !sim ? (
                    <div aria-busy="true" aria-label="Loading sample cohort">
                      {/* Desktop table skeleton */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#292D30] text-[#A1A4A5]">
                              <th className="py-3 pr-3 font-medium">ID</th>
                              <th className="py-3 pr-3 font-medium">Account</th>
                              <th className="py-3 pr-3 text-right font-medium">Credits/mo</th>
                              <th className="py-3 pr-3 text-right font-medium">Current</th>
                              <th className="py-3 pr-3 text-right font-medium">New bill</th>
                              <th className="py-3 pr-3 text-right font-medium">Delta</th>
                              <th className="py-3 pr-3 font-medium">Status</th>
                              <th className="py-3 text-right font-medium">Rate lock</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#292D30]">
                            {[0, 1, 2, 3, 4].map((i) => (
                              <tr key={i} className="animate-pulse">
                                <td className="py-3.5 pr-3"><div className="h-3.5 w-8 rounded bg-[#181B1D]" /></td>
                                <td className="py-3.5 pr-3"><div className="h-4 w-36 rounded bg-[#181B1D]" /></td>
                                <td className="py-3.5 pr-3"><div className="ml-auto h-3.5 w-16 rounded bg-[#181B1D]" /></td>
                                <td className="py-3.5 pr-3"><div className="ml-auto h-3.5 w-16 rounded bg-[#181B1D]" /></td>
                                <td className="py-3.5 pr-3"><div className="ml-auto h-3.5 w-16 rounded bg-[#181B1D]" /></td>
                                <td className="py-3.5 pr-3"><div className="ml-auto h-3.5 w-14 rounded bg-[#181B1D]" /></td>
                                <td className="py-3.5 pr-3"><div className="h-6 w-20 rounded-[6px] bg-[#181B1D]" /></td>
                                <td className="py-3.5"><div className="ml-auto h-9 w-16 rounded-[6px] bg-[#181B1D]" /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {/* Mobile stacked card skeleton */}
                      <div className="space-y-3 md:hidden">
                        {[0, 1, 2, 3].map((i) => (
                          <div
                            key={i}
                            className="rounded-[16px] border border-[#292D30] bg-[#000000] p-4 space-y-3 animate-pulse"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="h-4 w-36 rounded bg-[#181B1D]" />
                              <div className="h-6 w-20 rounded-[6px] bg-[#181B1D]" />
                            </div>
                            <div className="h-3.5 w-44 rounded bg-[#181B1D]" />
                            <div className="h-10 w-full rounded-[6px] bg-[#181B1D]" />
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : !sim && simError ? (
                    <div
                      role="alert"
                      className="rounded-[16px] border border-[#292D30] bg-[#000000] p-8 text-center space-y-3"
                    >
                      <div className="inline-flex items-center gap-2 font-mono text-xs text-[#F87171]">
                        <span className="h-2 w-2 rounded-full bg-[#F87171]" aria-hidden="true" />
                        <span>LOAD_FAILED</span>
                      </div>
                      <p className="text-sm font-medium text-[#FFFFFF]">{simError}</p>
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setRetryCounter((n) => n + 1)}
                          className="ps-ghost-btn inline-flex min-h-[44px] items-center px-4 text-xs font-medium"
                        >
                          Try again
                        </button>
                      </div>
                    </div>
                  ) : filteredAccounts.length === 0 ? (
                    <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-8 text-center space-y-3">
                      <p className="text-sm font-medium text-[#FFFFFF]">
                        No accounts match this filter.
                      </p>
                      <p className="text-xs text-[#A1A4A5]">
                        Clear the filter to see all accounts.
                      </p>
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setTierFilter("All")
                            setSearchQuery("")
                          }}
                          className="ps-ghost-btn inline-flex min-h-[44px] items-center px-4 text-xs font-medium"
                        >
                          Clear filter
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Desktop Ledger Table */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#292D30] text-[#A1A4A5]">
                              <th className="py-3 pr-3 font-medium">ID</th>
                              <th className="py-3 pr-3 font-medium">Account</th>
                              <th className="py-3 pr-3 text-right font-medium">Credits/mo</th>
                              <th className="py-3 pr-3 text-right font-medium">Current</th>
                              <th className="py-3 pr-3 text-right font-medium">New bill</th>
                              <th className="py-3 pr-3 text-right font-medium">Delta</th>
                              <th className="py-3 pr-3 font-medium">Status</th>
                              <th className="py-3 text-right font-medium">Rate lock</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#292D30]">
                            {filteredAccounts.map((acc) => {
                              const manuallyLocked = params.grandfatheredAccountIds.includes(acc.id)
                              return (
                                <tr key={acc.id}>
                                  <td className="py-3 pr-3 font-mono text-[#A1A4A5] tabular-nums">
                                    #{acc.id}
                                  </td>
                                  <td className="py-3 pr-3">
                                    <p className="text-sm font-medium text-[#FFFFFF]">
                                      {acc.accountName}
                                    </p>
                                    <p className="text-xs text-[#A1A4A5]">{acc.segment}</p>
                                  </td>
                                  <td className="py-3 pr-3 text-right font-mono text-[#A1A4A5] tabular-nums">
                                    {acc.monthlyCredits.toLocaleString()}
                                  </td>
                                  <td className="py-3 pr-3 text-right font-mono text-[#F0F0F0] tabular-nums">
                                    {formatCurrency(acc.currentMrr)}
                                  </td>
                                  <td className="py-3 pr-3 text-right font-mono font-medium text-[#FFFFFF] tabular-nums">
                                    {formatCurrency(acc.newBill)}
                                  </td>
                                  <td
                                    className={`py-3 pr-3 text-right font-mono font-medium tabular-nums ${
                                      acc.deltaPct > 35
                                        ? "text-[#00E5FF]"
                                        : acc.deltaPct > 15
                                        ? "text-[#60A5FA]"
                                        : "text-[#34D399]"
                                    }`}
                                  >
                                    {formatSignedPct(acc.deltaPct)}
                                  </td>
                                  <td className="py-3 pr-3">
                                    <RiskBadge tier={acc.riskTier} />
                                  </td>
                                  <td className="py-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => toggleAccountLock(acc.id)}
                                      className={`ps-ghost-btn inline-flex min-h-[44px] items-center gap-1.5 px-3 font-mono text-xs ${
                                        manuallyLocked
                                          ? "border-[#FFFFFF] text-[#FFFFFF]"
                                          : "text-[#A1A4A5]"
                                      }`}
                                    >
                                      {manuallyLocked ? (
                                        <>
                                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                          <span>LOCKED</span>
                                        </>
                                      ) : (
                                        <>
                                          <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                                          <span>Lock</span>
                                        </>
                                      )}
                                    </button>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile Stacked Cards (zero horizontal scroll at 390px) */}
                      <div className="space-y-3 md:hidden">
                        {filteredAccounts.map((acc) => {
                          const manuallyLocked = params.grandfatheredAccountIds.includes(acc.id)
                          return (
                            <div
                              key={acc.id}
                              className="rounded-[16px] border border-[#292D30] bg-[#000000] p-4 space-y-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-[#FFFFFF]">
                                    <span className="font-mono text-xs text-[#A1A4A5] mr-1.5">
                                      #{acc.id}
                                    </span>
                                    {acc.accountName}
                                  </p>
                                  <p className="mt-0.5 font-mono text-xs text-[#A1A4A5] tabular-nums">
                                    {acc.segment} / {acc.monthlyCredits.toLocaleString()} credits/mo
                                  </p>
                                </div>
                                <RiskBadge tier={acc.riskTier} />
                              </div>

                              <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                                <span className="text-[#A1A4A5]">
                                  {formatCurrency(acc.currentMrr)} -&gt;{" "}
                                  <strong className="font-medium text-[#FFFFFF]">
                                    {formatCurrency(acc.newBill)}
                                  </strong>
                                </span>
                                <span
                                  className={`font-medium ${
                                    acc.deltaPct > 35
                                      ? "text-[#00E5FF]"
                                      : acc.deltaPct > 15
                                      ? "text-[#60A5FA]"
                                      : "text-[#34D399]"
                                  }`}
                                >
                                  {formatSignedPct(acc.deltaPct)}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleAccountLock(acc.id)}
                                className={`ps-ghost-btn inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 px-3 font-mono text-xs ${
                                  manuallyLocked ? "border-[#FFFFFF] text-[#FFFFFF]" : ""
                                }`}
                              >
                                {manuallyLocked ? (
                                  <>
                                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>LOCKED AT {formatCurrency(acc.currentMrr)}</span>
                                  </>
                                ) : (
                                  <>
                                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Lock current rate</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <BuyerPanelSection
                  backlash={backlash}
                  backlashLoading={backlashLoading}
                  backlashError={backlashError}
                  buyerPanel={buyerPanel}
                  buyerPanelLoading={buyerPanelLoading}
                  buyerPanelError={buyerPanelError}
                  isStalePanel={isStalePanel}
                  onRunBuyerPanel={fetchBuyerPanel}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <CsvUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(payload) => {
          window.sessionStorage.setItem(`ps_owner_${payload.cohortId}`, payload.ownerToken)
          setOwnerToken(payload.ownerToken)
          setSavedSharePath(null)
          setPanelLoadedOnce(false)
          setBuyerPanel(null)
          setParams((prev) => ({
            ...prev,
            cohortId: payload.cohortId,
            grandfatheredAccountIds: [],
          }))
        }}
      />
    </div>
  )
}
