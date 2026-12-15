"use client"

import { useState } from "react"
import { Check, Copy, ExternalLink, RefreshCw } from "lucide-react"
import type { BacklashMatchResult, BuyerPanelResponse, BuyerPersonaResult } from "./types"

interface BuyerPanelSectionProps {
  backlash: BacklashMatchResult | null
  backlashLoading: boolean
  backlashError: string | null
  buyerPanel: BuyerPanelResponse | null
  buyerPanelLoading: boolean
  buyerPanelError: string | null
  isStalePanel: boolean
  onRunBuyerPanel: () => void
}

function ChurnRiskTag({ risk }: { risk: BuyerPersonaResult["churnRisk"] }) {
  const color =
    risk === "Critical" || risk === "High"
      ? "#F87171"
      : risk === "Medium"
      ? "#60A5FA"
      : "#34D399"
  return (
    <span className="inline-flex items-center gap-2 rounded-[6px] border border-[#292D30] bg-[#000000] px-2.5 py-1">
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <span className="font-mono text-xs font-medium" style={{ color }}>
        {risk} risk
      </span>
    </span>
  )
}

export function BuyerPanelSection({
  backlash,
  backlashLoading,
  backlashError,
  buyerPanel,
  buyerPanelLoading,
  buyerPanelError,
  isStalePanel,
  onRunBuyerPanel,
}: BuyerPanelSectionProps) {
  const [copiedPersona, setCopiedPersona] = useState<string | null>(null)

  const handleCopyEmail = async (p: BuyerPersonaResult) => {
    const full = `Subject: ${p.migrationEmailSubject}\n\n${p.migrationEmailBody}`
    await navigator.clipboard.writeText(full)
    setCopiedPersona(p.persona)
    setTimeout(() => setCopiedPersona(null), 2000)
  }

  return (
    <div className="space-y-12">
      {/* 1. Documented Backlash Pattern Match */}
      <section aria-labelledby="backlash-heading">
        <div className="space-y-2">
          <h2
            id="backlash-heading"
            className="font-display text-2xl font-semibold tracking-[-0.04em] text-[#FFFFFF]"
          >
            Documented pricing backlash pattern match
          </h2>
          <details className="group">
            <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center gap-2 text-[13px] text-[#A1A4A5] transition-colors duration-150 ease-out hover:text-[#FFFFFF]">
              <span className="underline underline-offset-4">How this was scored</span>
            </summary>
            <div className="mt-1 rounded-[16px] border border-[#292D30] bg-[#000000] p-4 text-[13px] text-[#A1A4A5] space-y-1.5">
              <p>
                Scored in Postgres via SQL metric distance (<span className="font-mono">0..75</span>)
                plus full-text search rank (<span className="font-mono">0..25</span>).
              </p>
              {backlash && (
                <p className="font-mono text-xs text-[#F0F0F0]">
                  {backlash.cached ? "CACHE_HIT" : "FRESH_SQL"} / POST /api/backlash-match
                </p>
              )}
            </div>
          </details>
        </div>

        {backlashError && (
          <div
            role="alert"
            className="mt-4 rounded-[6px] border border-[#F87171] bg-[#000000] p-3 text-sm text-[#F87171]"
          >
            {backlashError}
          </div>
        )}

        {backlashLoading && !backlash ? (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-44 rounded-[16px] border border-[#292D30] bg-[#000000] animate-pulse"
              />
            ))}
          </div>
        ) : backlash && backlash.matches.length > 0 ? (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {backlash.matches.map((m) => (
              <article
                key={m.id}
                className="flex flex-col justify-between rounded-[16px] border border-[#292D30] bg-[#000000] p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#FFFFFF]">
                      {m.company}{" "}
                      <span className="font-mono text-xs font-normal text-[#A1A4A5]">
                        ({m.year})
                      </span>
                    </h3>
                    <span className="font-mono text-sm font-medium text-[#00E5FF] tabular-nums">
                      {m.patternMatchScore.toFixed(1)}/100
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-[13px] text-[#A1A4A5] tabular-nums">
                    metric {m.metricScore.toFixed(1)}/75 + text {m.textScore.toFixed(1)}/25
                  </p>
                  <p className="mt-3 text-sm font-medium text-[#F0F0F0]">{m.title}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#A1A4A5]">
                    {m.mitigationLesson}
                  </p>
                </div>
                <div className="mt-5 pt-2">
                  <a
                    href={m.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 font-mono text-xs text-[#F0F0F0] transition-colors duration-150 ease-out hover:text-[#FFFFFF] underline underline-offset-4"
                  >
                    <span>Read primary source</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-[#A1A4A5]">
            No matches yet. Adjust the pricing rules to see which documented backlashes they resemble.
          </p>
        )}
      </section>

      {/* 2. 3-Model Buyer Panel (Netlify AI Gateway) */}
      <section aria-labelledby="buyer-panel-heading">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="buyer-panel-heading"
              className="font-display text-2xl font-semibold tracking-[-0.04em] text-[#FFFFFF]"
            >
              3-model buyer stress test (Netlify AI Gateway)
            </h2>
            <p className="mt-1 text-sm text-[#A1A4A5]">
              Sends your top impacted accounts and cap settings to Anthropic, OpenAI, and Google Gemini.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunBuyerPanel}
            disabled={buyerPanelLoading}
            className="ps-ghost-btn inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 px-4 text-sm font-medium"
          >
            <RefreshCw
              className={`h-4 w-4 ${buyerPanelLoading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>
              {buyerPanelLoading
                ? "Running 3 models..."
                : isStalePanel
                ? "Run stress test"
                : "Refresh stress test"}
            </span>
          </button>
        </div>

        <div className="mt-4 rounded-[16px] border border-[#292D30] bg-[#000000] px-4 py-3 text-[13px] leading-relaxed text-[#A1A4A5]">
          <p>
            {buyerPanel?.privacyNote ??
              "When you run the buyer panel, the top impacted accounts and summary metrics from your cohort are sent to Anthropic, OpenAI, and Google through Netlify AI Gateway; the gateway itself does not store prompts or outputs."}
          </p>
          <a
            href="https://docs.netlify.com/build/ai-gateway/overview/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex min-h-[44px] items-center font-mono text-xs text-[#F0F0F0] underline underline-offset-4 hover:text-[#FFFFFF]"
          >
            Netlify AI Gateway docs
          </a>
        </div>

        {buyerPanel?.notice && (
          <div className="mt-3 rounded-[6px] border border-[#292D30] bg-[#000000] px-4 py-3 text-xs text-[#F0F0F0]">
            <span className="inline-flex items-center gap-2 font-mono text-[#60A5FA] mr-2">
              <span className="h-2 w-2 rounded-full bg-[#60A5FA]" aria-hidden="true" />
              CACHED_FALLBACK
            </span>
            <span>{buyerPanel.notice}</span>
          </div>
        )}

        {isStalePanel && buyerPanel && (
          <p className="mt-3 text-[13px] text-[#60A5FA]">
            Rules changed since the last run. Run the stress test to update buyer reactions.
          </p>
        )}

        {buyerPanelError && (
          <div
            role="alert"
            className="mt-4 rounded-[6px] border border-[#F87171] bg-[#000000] p-3 text-sm text-[#F87171]"
          >
            {buyerPanelError}
          </div>
        )}

        {buyerPanelLoading && !buyerPanel ? (
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-64 rounded-[16px] border border-[#292D30] bg-[#000000] animate-pulse"
              />
            ))}
          </div>
        ) : buyerPanel ? (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[#A1A4A5] tabular-nums">
              <span>mode: {buyerPanel.mode}</span>
              <span>
                response: {buyerPanel.cached ? "cached" : "live"} ({buyerPanel.latencyMs}ms)
              </span>
              <span>
                hash:{" "}
                <span className="text-[#00E5FF]">{buyerPanel.scenarioHash.slice(0, 12)}</span>
              </span>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {buyerPanel.personas.map((p) => (
                <article
                  key={p.persona}
                  className="flex min-w-0 flex-col justify-between rounded-[16px] border border-[#292D30] bg-[#000000] p-6"
                >
                  <div className="min-w-0 space-y-4">
                    <div className="space-y-2">
                      <h3 className="text-base font-semibold text-[#FFFFFF]">{p.persona}</h3>
                      <p className="font-mono text-xs text-[#A1A4A5] break-words">
                        {p.provider} / {p.model}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <ChurnRiskTag risk={p.churnRisk} />
                        <span className="font-mono text-xs text-[#A1A4A5] tabular-nums">
                          {p.status} / {p.cached ? "cached" : "live"} / {p.latencyMs}ms
                        </span>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-[#FFFFFF]">Main objection</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#A1A4A5]">
                        {p.topObjection}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-[#FFFFFF]">Pricing loophole</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#A1A4A5]">
                        {p.pricingLoophole}
                      </p>
                    </div>

                    <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-4">
                      <p className="text-xs font-medium text-[#FFFFFF]">
                        {p.migrationEmailSubject}
                      </p>
                      <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#A1A4A5]">
                        {p.migrationEmailBody}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => handleCopyEmail(p)}
                      className="ps-ghost-btn inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 px-3 text-xs font-medium"
                    >
                      {copiedPersona === p.persona ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                          <span>Email copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy migration email</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  )
}
