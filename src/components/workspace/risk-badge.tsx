import { AlertCircle, AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react"
import type { RiskTier } from "./types"

export function RiskBadge({ tier }: { tier: RiskTier }) {
  if (tier === "Bill Shock") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded bg-danger-bg px-2 py-0.5 text-xs font-medium text-danger">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Bill Shock</span>
      </span>
    )
  }
  if (tier === "Watch") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded bg-watch-bg px-2 py-0.5 text-xs font-medium text-watch">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Watch</span>
      </span>
    )
  }
  if (tier === "Grandfathered") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded bg-protected-bg px-2 py-0.5 text-xs font-medium text-protected">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Grandfathered</span>
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded bg-safe-bg px-2 py-0.5 text-xs font-medium text-safe">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Safe</span>
    </span>
  )
}
