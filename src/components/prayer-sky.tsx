import { useId } from "react"

// The horizon follows the upcoming prayer, even before dawn and after Isha.
const skies = {
  fajr: ["#0a2549", "#225986", "#f4b785", "#477ba3", "#183f67", "#081f3e"],
  dhuhr: ["#185783", "#60b1dc", "#e3f9fc", "#7abcd1", "#357899", "#103b63"],
  asr: ["#294c70", "#dea05f", "#ffe3a4", "#cf904f", "#935e47", "#402d3a"],
  maghrib: ["#422f5c", "#dc664b", "#ffb05f", "#ae5260", "#663653", "#271e3e"],
  isha: ["#04132e", "#113667", "#4690b9", "#285990", "#102f58", "#03142e"],
}

export type PrayerKey = keyof typeof skies

export function PrayerSky({ prayer }: { prayer: PrayerKey }) {
  const id = useId().replace(/:/g, "")
  const [top, middle, light, ridge, hill, ink] = skies[prayer]
  const paint = (name: string) => `url(#${id}-${name})`
  const night = prayer === "isha"
  const sunY = { fajr: 62, dhuhr: 20, asr: 37, maghrib: 58, isha: 20 }[prayer]
  return (
    <svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 360 112" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id + "-sky"} x2="0" y2="1">
          <stop stopColor={top} />
          <stop offset=".63" stopColor={middle} />
          <stop offset="1" stopColor={light} />
        </linearGradient>
        <radialGradient id={id + "-halo"}>
          <stop stopColor="#fff2be" />
          <stop offset="1" stopColor={light} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + "-shade"}>
          <stop stopColor={ink} stopOpacity=".91" />
          <stop offset=".27" stopColor={ink} stopOpacity=".71" />
          <stop offset=".45" stopColor={ink} stopOpacity="0" />
          <stop offset=".55" stopColor={ink} stopOpacity="0" />
          <stop offset=".74" stopColor={ink} stopOpacity=".76" />
          <stop offset="1" stopColor={ink} stopOpacity=".92" />
        </linearGradient>
        <linearGradient id={id + "-stone"} x2=".75" y2="1">
          <stop stopColor={light} />
          <stop offset=".48" stopColor={hill} />
          <stop offset="1" stopColor={ink} />
        </linearGradient>
        <linearGradient id={id + "-sand"} x2=".08" y2="1">
          <stop stopColor={ridge} />
          <stop offset="1" stopColor={ink} />
        </linearGradient>
      </defs>
      <rect width="360" height="112" fill={paint("sky")} />
      <rect width="360" height="112" fill={paint("shade")} />
      <svg x="0" y="0" width="360" height="112" viewBox="0 0 360 112" preserveAspectRatio="xMidYMax meet">
        <circle cx="172" cy={sunY} r={night ? 27 : 50} fill={paint("halo")} opacity={night ? 0.26 : 0.87} />
        {night ? (
          <path d="M174 10a10 10 0 1 0 8 15A11 11 0 0 1 174 10" fill="#ffe09b" />
        ) : (
          <circle cx="172" cy={sunY} r={prayer === "dhuhr" ? 10 : 14} fill="#fff2be" />
        )}
        {(night || prayer === "fajr") && (
          <g fill="#ffedbf">
            <path d="m141 27 1 3 3 1-3 1-1 3-1-3-3-1 3-1zM199 13l.8 2.4 2.2.6-2.2.7L199 19l-.8-2.3-2.2-.7 2.2-.6z" />
            {[
              [116, 19],
              [153, 12],
              [213, 30],
              [133, 44],
              [190, 26],
              [120, 39],
              [158, 35],
              [223, 12],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r=".7" />
            ))}
          </g>
        )}
        {!night && (
          <g fill="none" stroke="#fff5db" strokeWidth=".9" strokeLinecap="round" opacity=".76">
            <path d="M191 34q4-1 6 2 2-4 6-4M203 26q3 0 4 1.6 1.5-3 5-3" />
          </g>
        )}
        <g fill={paint("stone")} stroke={light} strokeOpacity=".45" strokeWidth=".45">
          {[-1, 1].map((side) => (
            <g key={side} transform={`translate(172 0) scale(${side} 1)`}>
              <path d="M31 98l1-41h-1v-2h1v-7l2-7 2 7v7h1v2h-1l1 41zM31 64h6l-1 2h-4z" />
              <path d="M42 99l1-29h-1v-2h1v-6l1.5-5 1.5 5v6h1v2h-1l1 29z" />
              <path d="M13 78q-1-7 5-10l5-4 5 4q6 4 4 10z" />
            </g>
          ))}
          <path d="M156 71c-3-17 12-16 16-25 5 9 19 8 16 25Z" />
          <path d="M172 47v-6m2-2a2.3 2.3 0 1 1-3-3 2.5 2.5 0 0 0 3 3" fill="#ffdfa7" />
          <path d="M141 99V77h15v-7h32v7h15v22z" />
        </g>
        <path fill={ink} d="M165 97V83q0-5 7-9 7 4 7 9v14Z" />
        {[146, 153, 160, 184, 191, 198].map((x) => (
          <path key={x} d={`M${x - 1.6} 88v-5q0-2 1.6-3 1.6 1 1.6 3v5z`} fill="#ffe3a6" opacity=".8" />
        ))}
      </svg>
      <g stroke={light} strokeWidth=".45" strokeOpacity=".45">
        <path d="M-2 91Q36 74 97 90T206 88T362 82V114H-2Z" fill={hill} />
        <path d="M-2 78C70 69 100 116 200 95S290 64 362 90V114H-2Z" fill={paint("sand")} />
        <path d="M-2 104Q98 73 170 97T362 84V114H-2Z" fill={ink} opacity=".78" />
        <path d="M89 114C210 116 251 70 362 97V114Z" fill={paint("sand")} />
      </g>
    </svg>
  )
}
