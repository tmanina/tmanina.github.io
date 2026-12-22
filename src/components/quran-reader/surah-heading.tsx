import { useEffect, useState } from "react"
import { surahNames } from "./utils"
import styles from "./text-mushaf.module.css"

// The locally bundled QCF_BSML font has two runs of chapter titles,
// separated by punctuation and ornamental glyphs after As-Saffat.
function headingGlyph(chapter: number) {
  return "\ufb8c" + String.fromCharCode(chapter <= 37 ? 0xfb8c + chapter : 0xfbd3 + chapter - 38)
}

function FloralBorder() {
  return (
    <svg className={styles.frame} viewBox="0 0 1000 112" preserveAspectRatio="none" aria-hidden="true">
      <rect x="2" y="2" width="996" height="108" fill="#c3dbb6" stroke="currentColor" strokeWidth="3" />
      <rect x="10" y="9" width="980" height="94" fill="#589558" stroke="currentColor" strokeWidth="2" />
      {[false, true].map(mirror => (
        <g key={String(mirror)} transform={mirror ? "translate(1000 0) scale(-1 1)" : undefined}
          stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path fill="#096a49" d="M54 56Q84 55 103 32T150 12Q183 12 200 32T262 56Q220 56 200 80T150 100Q120 100 103 80T54 56Z" />
          {[false, true].map(flip => (
            <g key={String(flip)} transform={flip ? "translate(0 112) scale(1 -1)" : undefined}>
              <path fill="#fff9ed" d="M14 51Q14 32 23 31Q16 28 21 17Q24 23 34 20Q47 17 50 29Q42 24 38 32Q34 42 28 36Q27 49 14 51Z" />
              <path fill="#fff9ed" d="M27 42C44 60 72 55 89 35S121 7 138 15C105 20 108 41 79 51C60 59 36 61 27 42Z" />
              {[57, 244].map(x => (
                <g key={x} transform={`translate(${x} 30)`}>
                  <path fill="#fff9ed" d="M0 25C-6 18 -5 4 -14 9S-27 2 -19 -5Q-20 3 -13 0Q-8 -2 -8 -7Q-5 -18 0 -19Q5 -18 8 -7Q8 -2 13 0Q20 3 19 -5C27 2 23 14 14 9S6 18 0 25Z" />
                  <path fill="#ef6fa1" d="M0 -12Q9 0 0 12Q-9 0 0 -12Z" />
                  <path fill="#fff9ed" d="M8 -11C18 -26 40 -16 36 -5C28 -13 25 0 19 -4Q19 -13 8 -11Z" />
                </g>
              ))}
              <path fill="#fff9ed" d="M165 14C202 4 206 55 262 52C240 61 207 44 201 35Q186 16 165 14Z" />
              <path fill="#fff9ed" d="M101 37Q116 36 117 24Q135 13 145 24Q132 22 134 34Q124 29 119 36Q110 46 101 37ZM199 37Q184 36 183 24Q165 13 155 24Q168 22 166 34Q176 29 181 36Q190 46 199 37Z" />
            </g>
          ))}
          <g transform="translate(150 56)">
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} transform={`rotate(${30 * i})`} fill={i % 2 ? "#ead7ac" : "#eda5bf"}
                d="M0 0C-4 -9 -18 -27 -5 -32Q0 -32 0 -37Q0 -32 5 -32C18 -27 4 -9 0 0Z" />
            ))}
            <circle r="6.5" fill="#d51270" />
          </g>
          <circle cx="264" cy="56" r="9" fill="#ec75a4" />
        </g>
      ))}
      <path fill="var(--paper)" stroke="currentColor" strokeWidth="2.3"
        d="M270 56Q281 55 297 35Q305 24 320 29Q322 12 337 17Q341 4 352 4H648Q659 4 663 17Q678 12 680 29Q695 24 703 35Q719 55 730 56Q719 57 703 77Q695 88 680 83Q678 100 663 95Q659 108 648 108H352Q341 108 337 95Q322 100 320 83Q305 88 297 77Q281 57 270 56Z" />
    </svg>
  )
}

export function SurahHeading({ chapter }: { chapter?: number }) {
  const [ready, setReady] = useState(false)
  const label = chapter ? `سورة ${surahNames[chapter]}` : "﷽"

  useEffect(() => {
    let cancelled = false
    document.fonts.load("32px MushafHeadings").then(fonts => {
      if (!cancelled && fonts.length) setReady(true)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  return (
    <div className={chapter ? styles.title : styles.basmala}>
      {chapter && <FloralBorder />}
      <span className={ready ? "sr-only" : styles.plainHeading}>{label}</span>
      {ready && <span aria-hidden="true" className={styles.calligraphy}
        data-script={chapter ? headingGlyph(chapter) : "\ufc21"} />}
    </div>
  )
}
