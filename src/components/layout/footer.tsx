export function Footer() {
  return (
    <footer className="mt-24 border-t border-[#292D30] bg-[#000000] py-8">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 text-xs text-[#A1A4A5] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          Deterministic SQL pricing migrations on Netlify Database. Optional 3-model buyer stress test via Netlify AI Gateway.
        </p>
        <p className="font-mono text-[#A1A4A5]">Netlify Unwrapped</p>
      </div>
    </footer>
  )
}
