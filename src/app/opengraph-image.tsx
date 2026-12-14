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
          backgroundColor: "#000000",
          color: "#FFFFFF",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <svg width="42" height="42" viewBox="0 0 28 28" fill="none">
              <rect x="2" y="2" width="24" height="24" rx="4" stroke="#292D30" strokeWidth="1.5" />
              <path d="M6.5 18.5H13.5V12.5H21.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="square" />
              <path d="M13.5 9.5H21.5" stroke="#00E5FF" strokeWidth="2" strokeLinecap="square" />
            </svg>
            <span style={{ fontSize: 32, fontWeight: 600, letterSpacing: "-0.04em", color: "#FFFFFF" }}>
              PriceShock
            </span>
          </div>
          <span style={{ fontSize: 18, color: "#00E5FF", fontFamily: "monospace" }}>
            POST /api/simulate
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "960px" }}>
          <div
            style={{
              fontSize: 56,
              fontWeight: 500,
              lineHeight: 1.1,
              letterSpacing: "-0.01em",
              color: "#FFFFFF",
            }}
          >
            Price the migration before renewal emails trigger churn.
          </div>
          <div style={{ fontSize: 22, color: "#A1A4A5", lineHeight: 1.4 }}>
            Deterministic Postgres SQL pricing migration simulator with account-level grandfathering math and a 3-model buyer panel.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            backgroundColor: "#000000",
            border: "1px solid #292D30",
            borderRadius: "16px",
            padding: "24px 32px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <span style={{ fontSize: 15, color: "#A1A4A5" }}>+20% Cap Cost (6 mo)</span>
            <span style={{ fontSize: 30, fontWeight: 600, color: "#00E5FF", fontFamily: "monospace" }}>
              $4,566.60/mo
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <span style={{ fontSize: 15, color: "#A1A4A5" }}>Steady-State MRR</span>
            <span style={{ fontSize: 30, fontWeight: 600, color: "#FFFFFF", fontFamily: "monospace" }}>
              $37,349.50
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <span style={{ fontSize: 15, color: "#A1A4A5" }}>Bill Shock (&gt;+35%)</span>
            <span style={{ fontSize: 30, fontWeight: 600, color: "#F87171", fontFamily: "monospace" }}>
              9 -&gt; 0 accounts
            </span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  )
}
