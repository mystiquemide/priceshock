export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-surface py-6">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-2 px-4 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          PriceShock runs deterministic SQL pricing simulations on Netlify Database and optional 3-model buyer critiques on Netlify AI Gateway.
        </p>
        <p className="font-mono">Built for Netlify Unwrapped</p>
      </div>
    </footer>
  )
}
