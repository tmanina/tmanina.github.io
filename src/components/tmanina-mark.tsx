export const markPaths = [
  "M24 1C18 8 6 10 6 23V32Q16 32 24 37Q32 32 42 32V23C42 10 30 8 24 1Z M22 12A10 10 0 1 0 34 24A9 9 0 0 1 22 12Z",
  "M2 35Q14 34 22.5 39.5V47Q14 41 2 41ZM46 35Q34 34 25.5 39.5V47Q34 41 46 41Z",
]

/** A crescent in a mihrab above the two pages of an open book. */
export function TmaninaMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className={className} fill="currentColor">
      <path
        fillRule="evenodd"
        d={markPaths[0]}
      />
      <path d={markPaths[1]} />
    </svg>
  )
}

/** Keep the skyline at the edges so longer verses have room to wrap. */
export function VerseLandscape() {
  return (
    <div aria-hidden="true" className="verse-landscape pointer-events-none absolute inset-0 -z-10">
      <svg className="absolute left-[6%] top-[10%] w-[9%] max-w-12" viewBox="0 0 48 44" fill="currentColor">
        <path d="M25 4a17 17 0 1 0 14 26A18 18 0 0 1 25 4Z" />
        <path d="m36 5 1.7 5.3L43 12l-5.3 1.7L36 19l-1.7-5.3L29 12l5.3-1.7Z" />
      </svg>
      <svg className="absolute right-[9%] top-[10%] w-[11%] max-w-16" viewBox="0 0 64 42" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M6 23q8-1 13 5 2-8 11-10M32 8q7-1 11 5 4-6 12-5M40 33q4-1 7 3 2-5 7-5" />
      </svg>
      <svg className="absolute inset-x-0 bottom-0 h-1/4 w-full" viewBox="0 0 480 60" preserveAspectRatio="none" fill="currentColor">
        <path opacity=".24" d="M0 15Q92 17 185 47T480 9V60H0Z" />
        <path opacity=".35" d="M0 53Q120 28 194 47T480 28V60H0Z" />
        <path opacity=".52" d="M0 33Q134 64 281 52T480 44V60H0Z" />
      </svg>
      <svg className="absolute bottom-0 left-0 w-1/4 max-w-40" viewBox="0 0 144 135" fill="currentColor">
        <path opacity=".58" d="M0 74h32V51l-3-5h3V32l-2-4 6-21 6 21-2 4v14h3l-3 5v45h40v39H0Z" />
        <path d="M0 98h7V87H4C-2 67 22 60 28 51c6 9 30 16 24 36h-3v11h7q1-11 14-16 13 5 14 16h5v20h8q1-8 11-12 10 4 11 12h6v17H0Z" />
        <path d="M28 53V41M5 90h46M58 100h24" stroke="currentColor" strokeWidth="2" />
        <path d="M19 135v-21q9-19 18 0v21m26-7v-14q6-12 12 0v14" fill="var(--sky)" opacity=".6" />
      </svg>
      <svg className="absolute bottom-0 right-0 w-[22%] max-w-28" viewBox="0 0 120 148" fill="currentColor">
        <path opacity=".65" d="M0 148v-10h15v-10q2-9 12-12 10 3 12 12h4V94h9V53h-3l8-23 8 23h-3v41h22v54Z" />
        <path d="M78 148V68l-5-8h5V43l-3-5 9-27 9 27-3 5v17h5l-5 8v80Z" />
        <path d="M84 18V4m-10 52h20m-17 18h14" stroke="currentColor" strokeWidth="2" />
        <path d="M36 148v-22h9q1-15 20-24 14 6 18 15V98h-5c-2-13 18-23 26-32 7 9 27 19 26 32h-4v50Z" />
        <path d="M97 148v-23q7-15 14 0v23m-52-3v-12q5-11 10 0v12" fill="var(--sky)" opacity=".6" />
      </svg>
    </div>
  )
}
