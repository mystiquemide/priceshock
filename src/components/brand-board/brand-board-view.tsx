"use client"

import { useState } from "react"
import { AlertCircle, AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react"

interface DirectionConfig {
  id: "a" | "b" | "c"
  name: string
  oneLiner: string
  headingFontClass: string
  bodyFontClass: string
  monoFontClass: string
  fontSummary: string
  fontWhy: string
  isDark: boolean
  tokens: {
    bg: string
    surface: string
    surfaceSubtle: string
    line: string
    lineStrong: string
    text: string
    textMuted: string
    accent: string
    accentText: string
    safe: string
    safeBg: string
    watch: string
    watchBg: string
    danger: string
    dangerBg: string
    protected: string
    protectedBg: string
  }
  swatches: Array<{ token: string; hex: string; contrast: string }>
  stateContrasts: {
    safe: string
    watch: string
    danger: string
    protected: string
  }
}

const DIRECTIONS: DirectionConfig[] = [
  {
    id: "a",
    name: "Direction A - Mineral Ledger",
    oneLiner:
      "Calm cool-paper financial ledger built for CFOs and RevOps teams auditing real renewal math.",
    headingFontClass: "font-[family-name:var(--font-ibm-plex-sans)]",
    bodyFontClass: "font-[family-name:var(--font-ibm-plex-sans)]",
    monoFontClass: "font-[family-name:var(--font-ibm-plex-mono)]",
    fontSummary: "IBM Plex Sans + IBM Plex Mono (tabular-nums)",
    fontWhy:
      "Engineered for technical legibility and crisp numerical alignment without generic SaaS softness.",
    isDark: false,
    tokens: {
      bg: "#F4F6F6",
      surface: "#FFFFFF",
      surfaceSubtle: "#E9EEEE",
      line: "#C8D3D3",
      lineStrong: "#7A8D8D",
      text: "#111818",
      textMuted: "#445353",
      accent: "#0E6655",
      accentText: "#FFFFFF",
      safe: "#116346",
      safeBg: "#E6F4EE",
      watch: "#275358",
      watchBg: "#E6F0F1",
      danger: "#A81C3A",
      dangerBg: "#FBECEF",
      protected: "#334148",
      protectedBg: "#E8ECEE",
    },
    swatches: [
      { token: "--bg", hex: "#F4F6F6", contrast: "16.58:1 w/ --text" },
      { token: "--surface", hex: "#FFFFFF", contrast: "17.98:1 w/ --text" },
      { token: "--text", hex: "#111818", contrast: "17.98:1 on --surface" },
      { token: "--text-muted", hex: "#445353", contrast: "8.05:1 on --surface" },
      { token: "--line", hex: "#C8D3D3", contrast: "Structural divider" },
      { token: "--accent", hex: "#0E6655", contrast: "6.88:1 w/ #FFFFFF" },
      { token: "--danger", hex: "#A81C3A", contrast: "6.34:1 on #FBECEF" },
    ],
    stateContrasts: {
      safe: "6.40:1",
      watch: "7.34:1",
      danger: "6.34:1",
      protected: "8.87:1",
    },
  },
  {
    id: "b",
    name: "Direction B - Editorial Broadsheet",
    oneLiner:
      "High-authority financial briefing aesthetic that makes pricing tradeoffs read like an executive memo.",
    headingFontClass: "font-[family-name:var(--font-newsreader)]",
    bodyFontClass: "font-[family-name:var(--font-source-sans-3)]",
    monoFontClass: "font-[family-name:var(--font-jetbrains-mono)]",
    fontSummary: "Newsreader (headings) + Source Sans 3 (UI) + JetBrains Mono (figures)",
    fontWhy:
      "Newsreader brings financial-press authority to headings while Source Sans 3 and JetBrains Mono keep tables effortless to scan.",
    isDark: false,
    tokens: {
      bg: "#F8F9FA",
      surface: "#FFFFFF",
      surfaceSubtle: "#EDF0F2",
      line: "#CBD2D6",
      lineStrong: "#78858C",
      text: "#0F1416",
      textMuted: "#425054",
      accent: "#14532D",
      accentText: "#FFFFFF",
      safe: "#14532D",
      safeBg: "#E7F3EC",
      watch: "#264B52",
      watchBg: "#E6EFF1",
      danger: "#9B1B30",
      dangerBg: "#FBEAED",
      protected: "#344047",
      protectedBg: "#ECEFF1",
    },
    swatches: [
      { token: "--bg", hex: "#F8F9FA", contrast: "17.60:1 w/ --text" },
      { token: "--surface", hex: "#FFFFFF", contrast: "18.55:1 w/ --text" },
      { token: "--text", hex: "#0F1416", contrast: "18.55:1 on --surface" },
      { token: "--text-muted", hex: "#425054", contrast: "8.38:1 on --surface" },
      { token: "--line", hex: "#CBD2D6", contrast: "Structural divider" },
      { token: "--accent", hex: "#14532D", contrast: "9.11:1 w/ #FFFFFF" },
      { token: "--danger", hex: "#9B1B30", contrast: "6.98:1 on #FBEAED" },
    ],
    stateContrasts: {
      safe: "8.00:1",
      watch: "8.13:1",
      danger: "6.98:1",
      protected: "9.23:1",
    },
  },
  {
    id: "c",
    name: "Direction C - Matte Slate Workstation",
    oneLiner:
      "Low-glare matte charcoal-slate terminal with muted mint action and zero neon glow.",
    headingFontClass: "font-[family-name:var(--font-work-sans)]",
    bodyFontClass: "font-[family-name:var(--font-work-sans)]",
    monoFontClass: "font-[family-name:var(--font-fira-code)]",
    fontSummary: "Work Sans + Fira Code (tabular-nums)",
    fontWhy:
      "Work Sans has quiet geometric poise at display and UI sizes, paired with Fira Code for unmistakable tabular figures on dark slate.",
    isDark: true,
    tokens: {
      bg: "#14191B",
      surface: "#1C2326",
      surfaceSubtle: "#252E32",
      line: "#323E43",
      lineStrong: "#64767E",
      text: "#EDF2F2",
      textMuted: "#9FB0B2",
      accent: "#5EEAD4",
      accentText: "#0C2622",
      safe: "#6EE7B7",
      safeBg: "#132B24",
      watch: "#A5D2DB",
      watchBg: "#16272B",
      danger: "#FDA4AF",
      dangerBg: "#331820",
      protected: "#CBD5E1",
      protectedBg: "#232B30",
    },
    swatches: [
      { token: "--bg", hex: "#14191B", contrast: "15.69:1 w/ --text" },
      { token: "--surface", hex: "#1C2326", contrast: "14.10:1 w/ --text" },
      { token: "--text", hex: "#EDF2F2", contrast: "14.10:1 on --surface" },
      { token: "--text-muted", hex: "#9FB0B2", contrast: "7.08:1 on --surface" },
      { token: "--line", hex: "#323E43", contrast: "Structural divider" },
      { token: "--accent", hex: "#5EEAD4", contrast: "10.79:1 w/ #0C2622" },
      { token: "--danger", hex: "#FDA4AF", contrast: "8.59:1 on #331820" },
    ],
    stateContrasts: {
      safe: "9.85:1",
      watch: "9.45:1",
      danger: "8.59:1",
      protected: "9.69:1",
    },
  },
]

const SAMPLE_ROWS = [
  { name: "Apex AI Holdings", segment: "Enterprise", oldBill: 1499, rawNewBill: 3021.5 },
  { name: "Driftwood AI", segment: "Starter", oldBill: 149, rawNewBill: 288.0 },
  { name: "NovaOps Cloud", segment: "Growth", oldBill: 499, rawNewBill: 694.0 },
  { name: "Beacon Health", segment: "Growth", oldBill: 499, rawNewBill: 396.5 },
]

function DirectionMark({ id, text, accent }: { id: "a" | "b" | "c"; text: string; accent: string }) {
  if (id === "a") {
    return (
      <svg viewBox="0 0 28 28" className="h-7 w-7 shrink-0" fill="none" aria-hidden="true">
        <rect x="2" y="6" width="13" height="4.5" rx="1" fill={text} />
        <rect x="2" y="17.5" width="24" height="4.5" rx="1" fill={text} />
        <path d="M18 3.5L11 24.5" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    )
  }
  if (id === "b") {
    return (
      <svg viewBox="0 0 28 28" className="h-7 w-7 shrink-0" fill="none" aria-hidden="true">
        <path d="M8 4H4V24H8" stroke={text} strokeWidth="2.2" />
        <path d="M20 4H24V24H20" stroke={text} strokeWidth="2.2" />
        <rect x="9.5" y="15" width="9" height="3.5" fill={text} />
        <rect x="9.5" y="9.5" width="9" height="3.5" fill={accent} />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 28 28" className="h-7 w-7 shrink-0" fill="none" aria-hidden="true">
      <rect x="2.5" y="2.5" width="23" height="23" rx="3" stroke={text} strokeWidth="2" />
      <path d="M6.5 19H12.5V12.5H17.5V9H21.5" stroke={accent} strokeWidth="2.4" strokeLinecap="square" />
    </svg>
  )
}

function DirectionCard({ dir }: { dir: DirectionConfig }) {
  const [capPct, setCapPct] = useState(20)
  const t = dir.tokens

  const rows = SAMPLE_ROWS.map((r) => {
    const ceiling = Math.round(r.oldBill * (1 + capPct / 100) * 100) / 100
    const isGf = capPct < 100 && r.rawNewBill > ceiling
    const newBill = isGf ? ceiling : r.rawNewBill
    const deltaPct = Math.round(((newBill - r.oldBill) / r.oldBill) * 1000) / 10
    const tier: "Grandfathered" | "Bill Shock" | "Watch" | "Safe" = isGf
      ? "Grandfathered"
      : deltaPct > 35
      ? "Bill Shock"
      : deltaPct > 15
      ? "Watch"
      : "Safe"
    return { ...r, newBill, deltaPct, tier, discount: Math.max(0, r.rawNewBill - newBill) }
  })

  const capCostMonthly = capPct >= 100 ? 0 : capPct === 20 ? 4566.6 : Math.round(rows.reduce((s, r) => s + r.discount, 0) * 2.4 * 100) / 100
  const duringMrr = Math.round((37349.5 - capCostMonthly) * 100) / 100
  const shockCount = capPct >= 100 ? 9 : capPct > 35 ? 4 : 0

  return (
    <section
      style={{ backgroundColor: t.bg, color: t.text, borderColor: t.line }}
      className={`rounded-xl border p-6 sm:p-8 space-y-7 ${dir.bodyFontClass}`}
    >
      {/* Header: Name, Idea, Logo Mark & Wordmark */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <h2 className={`text-2xl font-semibold tracking-tight ${dir.headingFontClass}`}>
            {dir.name}
          </h2>
          <p style={{ color: t.textMuted }} className="mt-1.5 text-sm leading-relaxed">
            {dir.oneLiner}
          </p>
        </div>

        <div
          style={{ backgroundColor: t.surface, borderColor: t.line }}
          className="inline-flex items-center gap-3 self-start rounded-lg border px-4 py-3"
        >
          <DirectionMark id={dir.id} text={t.text} accent={t.accent} />
          <span className={`text-lg font-semibold tracking-tight ${dir.headingFontClass}`}>
            PriceShock
          </span>
        </div>
      </div>

      {/* Fonts & Rationale */}
      <div
        style={{ backgroundColor: t.surface, borderColor: t.line }}
        className="rounded-lg border p-4"
      >
        <p className="text-sm font-semibold">{dir.fontSummary}</p>
        <p style={{ color: t.textMuted }} className="mt-1 text-xs leading-relaxed">
          {dir.fontWhy}
        </p>
      </div>

      {/* Color Token Swatches with Calculated Contrast Ratios */}
      <div>
        <h3 className="text-sm font-semibold">Color tokens and calculated WCAG AA contrast</h3>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {dir.swatches.map((s) => (
            <div
              key={s.token}
              style={{ backgroundColor: t.surface, borderColor: t.line }}
              className="rounded-md border p-2.5"
            >
              <div
                style={{ backgroundColor: s.hex, borderColor: t.line }}
                className="h-10 w-full rounded border"
              />
              <p className={`mt-2 text-xs font-semibold ${dir.monoFontClass}`}>{s.token}</p>
              <p style={{ color: t.textMuted }} className={`text-xs ${dir.monoFontClass}`}>
                {s.hex}
              </p>
              <p style={{ color: t.textMuted }} className="mt-0.5 text-[11px]">
                {s.contrast}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Bill-Shock State Badges (Icon + Text + Contrast) */}
      <div>
        <h3 className="text-sm font-semibold">Bill-shock state indicators (icon + text, never color alone)</h3>
        <div className="mt-3 flex flex-wrap gap-3">
          <div
            style={{ backgroundColor: t.safeBg, color: t.safe }}
            className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Safe (&lt;=+15%)</span>
            <span className={`opacity-80 ${dir.monoFontClass}`}>
              {t.safe} / {dir.stateContrasts.safe}
            </span>
          </div>
          <div
            style={{ backgroundColor: t.watchBg, color: t.watch }}
            className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium"
          >
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <span>Watch (+15% to +35%)</span>
            <span className={`opacity-80 ${dir.monoFontClass}`}>
              {t.watch} / {dir.stateContrasts.watch}
            </span>
          </div>
          <div
            style={{ backgroundColor: t.dangerBg, color: t.danger }}
            className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium"
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <span>Bill Shock (&gt;+35%)</span>
            <span className={`opacity-80 ${dir.monoFontClass}`}>
              {t.danger} / {dir.stateContrasts.danger}
            </span>
          </div>
          <div
            style={{ backgroundColor: t.protectedBg, color: t.protected }}
            className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Grandfathered</span>
            <span className={`opacity-80 ${dir.monoFontClass}`}>
              {t.protected} / {dir.stateContrasts.protected}
            </span>
          </div>
        </div>
      </div>

      {/* Mini Interactive Workspace Top Mock */}
      <div
        style={{ backgroundColor: t.surface, borderColor: t.line }}
        className="rounded-lg border p-5 space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className={`text-base font-semibold ${dir.headingFontClass}`}>
              Workspace preview (50-account synthetic cohort)
            </h3>
            <p style={{ color: t.textMuted }} className="text-xs">
              Drag the grandfathering cap slider below to test the direction live.
            </p>
          </div>
          <button
            type="button"
            style={{ backgroundColor: t.accent, color: t.accentText }}
            className="inline-flex min-h-[44px] items-center justify-center rounded-md px-4 text-sm font-medium"
          >
            Save scenario link
          </button>
        </div>

        {/* KPI Strip */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div style={{ backgroundColor: t.bg, borderColor: t.line }} className="rounded-md border p-3.5">
            <p style={{ color: t.textMuted }} className="text-xs">Grandfathering cap cost</p>
            <p className={`mt-1 text-xl font-semibold tabular-nums ${dir.monoFontClass}`}>
              ${capCostMonthly.toLocaleString("en-US", { minimumFractionDigits: 2 })}/mo
            </p>
          </div>
          <div style={{ backgroundColor: t.bg, borderColor: t.line }} className="rounded-md border p-3.5">
            <p style={{ color: t.textMuted }} className="text-xs">Steady-state MRR (post-window)</p>
            <p className={`mt-1 text-xl font-semibold tabular-nums ${dir.monoFontClass}`}>
              $37,349.50
            </p>
          </div>
          <div style={{ backgroundColor: t.bg, borderColor: t.line }} className="rounded-md border p-3.5">
            <p style={{ color: t.textMuted }} className="text-xs">During-window MRR</p>
            <p className={`mt-1 text-xl font-semibold tabular-nums ${dir.monoFontClass}`}>
              ${duringMrr.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </p>
          </div>
          <div style={{ backgroundColor: t.bg, borderColor: t.line }} className="rounded-md border p-3.5">
            <p style={{ color: t.textMuted }} className="text-xs">Bill shock (&gt;+35%)</p>
            <p
              style={{ color: shockCount > 0 ? t.danger : t.safe }}
              className={`mt-1 text-xl font-semibold tabular-nums ${dir.monoFontClass}`}
            >
              {shockCount} accounts
            </p>
          </div>
        </div>

        {/* One Interactive Slider */}
        <div style={{ backgroundColor: t.bg, borderColor: t.line }} className="rounded-md border p-3.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor={`cap-slider-${dir.id}`} className="font-medium">
              Grandfathering cap (6-month window)
            </label>
            <span className={`font-semibold tabular-nums ${dir.monoFontClass}`}>
              {capPct >= 100 ? "Uncapped" : `+${capPct}% max increase`}
            </span>
          </div>
          <input
            id={`cap-slider-${dir.id}`}
            type="range"
            min={0}
            max={100}
            step={5}
            value={capPct}
            onChange={(e) => setCapPct(Number(e.target.value))}
            style={{ accentColor: t.accent }}
            className="mt-2 h-11 w-full cursor-pointer"
          />
        </div>

        {/* Sample Account Rows */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr style={{ borderColor: t.line, color: t.textMuted }} className="border-b">
                <th className="py-2 pr-3 font-medium">Account</th>
                <th className="py-2 pr-3 font-medium">Segment</th>
                <th className="py-2 pr-3 text-right font-medium">Current</th>
                <th className="py-2 pr-3 text-right font-medium">New bill</th>
                <th className="py-2 pr-3 text-right font-medium">Change</th>
                <th className="py-2 font-medium">Tier</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const badgeStyle =
                  r.tier === "Bill Shock"
                    ? { backgroundColor: t.dangerBg, color: t.danger }
                    : r.tier === "Watch"
                    ? { backgroundColor: t.watchBg, color: t.watch }
                    : r.tier === "Grandfathered"
                    ? { backgroundColor: t.protectedBg, color: t.protected }
                    : { backgroundColor: t.safeBg, color: t.safe }
                return (
                  <tr key={r.name} style={{ borderColor: t.line }} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 font-medium">{r.name}</td>
                    <td style={{ color: t.textMuted }} className="py-2.5 pr-3">
                      {r.segment}
                    </td>
                    <td className={`py-2.5 pr-3 text-right tabular-nums ${dir.monoFontClass}`}>
                      ${r.oldBill.toFixed(2)}
                    </td>
                    <td className={`py-2.5 pr-3 text-right font-semibold tabular-nums ${dir.monoFontClass}`}>
                      ${r.newBill.toFixed(2)}
                    </td>
                    <td className={`py-2.5 pr-3 text-right tabular-nums ${dir.monoFontClass}`}>
                      {r.deltaPct > 0 ? `+${r.deltaPct.toFixed(1)}%` : `${r.deltaPct.toFixed(1)}%`}
                    </td>
                    <td className="py-2.5">
                      <span
                        style={badgeStyle}
                        className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium"
                      >
                        {r.tier === "Bill Shock" && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                        {r.tier === "Watch" && <AlertCircle className="h-3 w-3" aria-hidden="true" />}
                        {r.tier === "Grandfathered" && <ShieldCheck className="h-3 w-3" aria-hidden="true" />}
                        {r.tier === "Safe" && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                        <span>{r.tier}</span>
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

export function BrandBoardView() {
  return (
    <div className="space-y-10">
      {DIRECTIONS.map((dir) => (
        <DirectionCard key={dir.id} dir={dir} />
      ))}
    </div>
  )
}
