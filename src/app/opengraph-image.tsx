import { ImageResponse } from "next/og"

export const alt = "PriceShock - SaaS Pricing Migration and Bill-Shock Simulator"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#F4F6F6",
          color: "#111818",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <svg width="42" height="42" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="5" width="11" height="4" rx="1" fill="#111818" />
            <rect x="2" y="15" width="20" height="4" rx="1" fill="#111818" />
            <path d="M15.5 3L9.5 21" stroke="#0E6655" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <span style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-0.02em" }}>
            PriceShock
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "920px" }}>
          <div style={{ fontSize: 56, fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.03em" }}>
            See the bill shock and what capping it costs before you ship the price.
          </div>
          <div style={{ fontSize: 24, color: "#445353", lineHeight: 1.4 }}>
            Deterministic Postgres SQL pricing migration simulator with account-level grandfathering math and a cached 3-model buyer panel.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            backgroundColor: "#FFFFFF",
            border: "1px solid #C8D3D3",
            borderRadius: "8px",
            padding: "24px 32px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <span style={{ fontSize: 16, color: "#445353" }}>Steady-State MRR</span>
            <span style={{ fontSize: 32, fontWeight: 700, color: "#116346" }}>$37,349.50</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <span style={{ fontSize: 16, color: "#445353" }}>+20% Cap Cost (6 mo)</span>
            <span style={{ fontSize: 32, fontWeight: 700, color: "#111818" }}>$4,566.60/mo</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <span style={{ fontSize: 16, color: "#445353" }}>Bill Shock (&gt;35%)</span>
            <span style={{ fontSize: 32, fontWeight: 700, color: "#A81C3A" }}>9 -&gt; 0 accounts</span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  )
}
