/** A crescent in a mihrab above the two pages of an open book. */
export function TmaninaMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className={className} fill="currentColor">
      <path
        fillRule="evenodd"
        d="M24 1C18 8 6 10 6 23V32Q16 32 24 37Q32 32 42 32V23C42 10 30 8 24 1Z
           M22 12A10 10 0 1 0 34 24A9 9 0 0 1 22 12Z
           M29 12Q29.5 16 33 16.5Q29.5 17 29 21Q28.5 17 25 16.5Q28.5 16 29 12Z"
      />
      <path d="M2 35Q14 34 22.5 39.5V47Q14 41 2 41ZM46 35Q34 34 25.5 39.5V47Q34 41 46 41Z" />
    </svg>
  )
}

/** Keep the geometric border around the verse independent of the wordmark. */
export function VerseOrnament() {
  return (
    <svg
      aria-hidden="true"
      viewBox="-50 -50 100 100"
      className="home-ornament"
      fill="none"
      stroke="currentColor"
      strokeWidth={0.4}
      strokeLinejoin="round"
    >
      {Array.from({ length: 8 }, (_, index) => (
        <g key={index} transform={`rotate(${index * 45})`}>
          <path d="M0 -47 L13 -31 L9 -9 L-9 -9 L-13 -31 Z" />
          <path d="M0 -47 L0 -22 L-13 -31 L-19 -46 L0 -38 L19 -46 L13 -31 L0 -22 L0 -9" />
        </g>
      ))}
      <circle r="4" fill="currentColor" stroke="none" />
    </svg>
  )
}
