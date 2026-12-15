export function Footer() {
  return (
    <footer className="mt-20 border-t border-[#292D30] bg-[#000000] py-8">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 text-xs text-[#A1A4A5] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="leading-relaxed">
          Deterministic SQL pricing migrations on Netlify Database. Optional 3-model buyer stress test via Netlify AI Gateway.
        </p>
        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <a
            href="/api/health"
            className="inline-flex min-h-[44px] items-center font-mono text-xs text-[#F0F0F0] underline underline-offset-4 transition-colors duration-150 ease-out hover:text-[#FFFFFF]"
          >
            API status
          </a>
          <span className="font-mono text-xs text-[#A1A4A5]">Netlify Unwrapped</span>
        </div>
      </div>
    </footer>
  )
}
