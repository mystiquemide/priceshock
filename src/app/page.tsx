export default function Home() {
  return (
    <main className="mx-auto max-w-4xl px-4 pt-28 pb-16">
      <p className="text-xs font-mono uppercase tracking-wider text-sky-400">
        Built for Netlify Unwrapped | Netlify Database + AI Gateway
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white">
        PriceShock
      </h1>
      <p className="mt-4 max-w-2xl text-base text-gray-400">
        See the bill shock and what capping it costs before you ship the price.
        Deterministic Postgres SQL bill-shock simulation for SaaS seat-to-hybrid
        pricing migrations, paired with a cached 3-model buyer panel via Netlify
        AI Gateway.
      </p>
      <div className="mt-8 rounded-md border border-gray-800 bg-gray-900/60 p-4 font-mono text-xs text-gray-300">
        <p className="text-gray-400">Live Backend APIs:</p>
        <ul className="mt-2 space-y-1">
          <li>GET /api/health</li>
          <li>GET /api/cohorts | POST /api/cohorts | DELETE /api/cohorts</li>
          <li>POST /api/simulate</li>
          <li>GET /api/scenarios | POST /api/scenarios | GET /api/scenarios/[id]</li>
          <li>POST /api/backlash-match</li>
          <li>POST /api/buyer-panel</li>
        </ul>
      </div>
    </main>
  )
}
