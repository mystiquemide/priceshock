export function PriceShockLogo({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="5" width="11" height="4" rx="1" fill="#111818" />
      <rect x="2" y="15" width="20" height="4" rx="1" fill="#111818" />
      <path
        d="M15.5 3L9.5 21"
        stroke="#0E6655"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  )
}
