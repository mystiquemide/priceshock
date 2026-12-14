import Link from "next/link"

export function Nav() {
  return (
    <nav className="fixed top-0 z-40 w-full border-b border-gray-800 bg-gray-950/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="text-base font-semibold text-white tracking-tight">
          PriceShock
        </Link>
        <div className="flex items-center gap-4 text-xs font-mono text-gray-400">
          <Link href="/api/health" className="hover:text-white">
            API Health
          </Link>
        </div>
      </div>
    </nav>
  )
}
