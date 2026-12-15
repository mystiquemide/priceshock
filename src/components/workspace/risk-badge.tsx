import type { RiskTier } from "./types"

const TIER_STYLES: Record<RiskTier, { color: string; label: string }> = {
  "Bill Shock": { color: "#F87171", label: "Bill shock" },
  Watch: { color: "#60A5FA", label: "Watch" },
  Grandfathered: { color: "#A1A4A5", label: "Grandfathered" },
  Safe: { color: "#34D399", label: "Safe" },
}

export function RiskBadge({ tier }: { tier: RiskTier }) {
  const { color, label } = TIER_STYLES[tier]
  return (
    <span className="inline-flex items-center gap-2 rounded-[6px] border border-[#292D30] bg-[#000000] px-2.5 py-1">
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <span className="font-mono text-xs font-medium tracking-tight" style={{ color }}>
        {label}
      </span>
    </span>
  )
}
