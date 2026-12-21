/** Eight interlocking petals, also used as the border motif on the home page. */
export function TmaninaMark({ className, ornament = false }: { className?: string; ornament?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-50 -50 100 100"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={ornament ? 0.4 : 4.5}
      strokeLinejoin="round"
    >
      {Array.from({ length: 8 }, (_, index) => (
        <g key={index} transform={`rotate(${index * 45})`}>
          <path d="M0 -47 L13 -31 L9 -9 L-9 -9 L-13 -31 Z" />
          {ornament && <path d="M0 -47 L0 -22 L-13 -31 L-19 -46 L0 -38 L19 -46 L13 -31 L0 -22 L0 -9" />}
        </g>
      ))}
      <circle r="4" fill="currentColor" stroke="none" />
    </svg>
  )
}
