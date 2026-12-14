export function PriceShockLogo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="24" height="24" rx="4" stroke="#292D30" strokeWidth="1.5" />
      <path d="M6.5 18.5H13.5V12.5H21.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="square" />
      <path d="M13.5 9.5H21.5" stroke="#00E5FF" strokeWidth="1.8" strokeLinecap="square" />
    </svg>
  )
}
