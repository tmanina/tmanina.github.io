import { useLanguage } from "./language-provider"
import { useId } from "react"
import { toArabicNumeral as ar } from "@/components/quran-reader/utils"
import { formatDaysArabic, getRamadanStageLabel, type RamadanSeasonInfo } from "@/lib/ramadan"
import styles from "./ramadan.module.css"

function NightSky() {
  const glow = useId()
  return (
    <svg viewBox="0 0 234 196" preserveAspectRatio="xMinYMax meet" className="pointer-events-none absolute bottom-0 left-0 h-auto max-h-[68%] w-[39%] max-w-[234px] sm:max-h-full sm:w-[30%]" aria-hidden="true">
      <defs>
        <radialGradient id={glow}>
          <stop stopColor="#ffd991" stopOpacity=".48" />
          <stop offset="1" stopColor="#ffce80" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="83" cy="78" r="78" fill={`url(#${glow})`} />
      <path d="M92 36a35 35 0 1 0 26 54A37 37 0 0 1 92 36Z" fill="#ffe6b1" />
      <g fill="#ffe0a0">
        {[[117,50,1.2],[145,95,.75],[24,41,.85],[48,21,.55],[66,109,.55],[193,82,.6],[129,20,.5],[212,140,.8]].map(([x,y,s]) => (
          <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M0-8 1.7-2 7 0 1.7 2 0 8-1.7 2-7 0-1.7-2Z" />
        ))}
      </g>
      <path fill="var(--ornament)" opacity=".22" d="M0 138Q24 110 65 130T150 141Q183 130 234 196H0Z" />
      <path fill="currentColor" opacity=".32" d="M99 177V139H93Q90 124 112 115Q123 110 127 100Q133 111 145 115Q166 124 161 139H155V170H166V106L162 100H166V85L170 70L174 85V100H178L174 106V156Q197 163 234 196H99Z" />
      <g fill="currentColor">
        <path d="M0 156H13V106L8 99H13V81L18 62L23 81V99H28L23 106V147H33V140H29Q24 119 51 107Q64 101 69 90Q74 101 87 107Q114 119 109 140H105V153H113Q111 142 129 135Q147 142 145 153H153V182H0Z" />
        <path d="M0 169Q121 137 234 196H0Z" />
        <path d="M69 95V81" stroke="currentColor" strokeWidth="2" />
      </g>
      <path fill="#ffda94" d="M62 164V151Q69 138 76 151V164ZM42 158V151Q46 144 50 151V158ZM88 158V151Q92 144 96 151V158ZM16 95V87Q18 83 20 87V95ZM126 162V156Q129 151 132 156V162Z" />
    </svg>
  )
}

export function RamadanSky({ season, banner = false }: { season: RamadanSeasonInfo; banner?: boolean }) {
  const { language, t } = useLanguage()
  const english = language === "en"
  const { phase, daysUntilRamadan: days } = season
  const countdown = phase === "countdown"
  const title = phase === "eid" ? "عيد فطر مبارك" : phase === "ramadan"
    ? `اليوم ${ar(season.ramadanDay)} رمضان المبارك` : "الاستعداد لشهر رمضان المبارك"
  const Block = banner ? "span" : "div"
  const Heading = banner ? "span" : "h1"
  return (
    <Block className={`${styles.sky} relative isolate block overflow-hidden px-4 py-5 sm:px-7 sm:py-6`}>
      <NightSky />
      <svg aria-hidden="true" className="pointer-events-none absolute left-[4%] top-0 max-h-[39%] w-[28%] max-w-[106px] sm:left-[30%] sm:max-h-[60%] sm:w-[12%] sm:max-w-[120px]" preserveAspectRatio="xMidYMin meet" viewBox="0 0 110 102" fill="none" stroke="#ffdf9f" strokeWidth="1.3">
        {[[16, 21, .72], [53, 38, 1], [92, 13, .64]].map(([x, y, scale]) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
            <path d="M0 -80V0" opacity=".65" />
            <circle cy="3" r="3" />
            <path d="M0 6Q-2 10-11 15H11Q2 10 0 6ZM-11 39H11L0 47ZM0 47V54" fill="#b0884a" />
            <path d="M-11 15H11L8 39H-8Z" fill="#f6c669" fillOpacity=".25" />
            <path d="M0 17Q-7 23-3 37H3Q7 23 0 17Z" fill="#fff2bd" />
            <circle cy="55" r="1.5" fill="#ffdb93" />
          </g>
        ))}
      </svg>
      <Block className="relative block w-[66%] sm:w-[69%]">
        <span className="flex items-center gap-2.5 text-sm font-semibold leading-6 text-[#ffebc3] sm:text-base">
          {banner && <span className={styles.light} aria-hidden="true" />}
          {english ? `${season.hijri.day} ${["Rajab", "Sha’ban", "Ramadan", "Shawwal"][season.hijri.month - 7]} ${season.hijri.year} AH` : season.hijriFormatted}
        </span>
        <Heading className="my-2 block text-balance text-xl font-extrabold leading-[1.65] text-white sm:text-2xl sm:leading-relaxed">{english && phase === "ramadan" ? `Ramadan · Day ${season.ramadanDay}` : t(title)}</Heading>
        <span className="block text-[15px] font-semibold leading-7 text-[#ffe1a5] sm:text-lg">
          {countdown && english && `${days} ${days === 1 ? "day" : "days"} until Ramadan`}
          {countdown && !english && <>{days > 2 && <strong className="text-3xl font-black">{ar(days)} </strong>}{formatDaysArabic(days)}</>}
          {phase === "ramadan" && t(getRamadanStageLabel(season.ramadanDay))}
          {phase === "eid" && !english && `اليوم ${ar(season.eidDay)} · تقبّل الله منّا ومنكم`}
          {phase === "hidden" && "زاد الطاعة"}
        </span>
        {countdown && (season.isSunnahFastingWeekday || season.isWhiteDay) && (
          <span className="mt-2 inline-block rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-semibold text-white">
            {season.isWhiteDay ? "الأيام البيض" : "سُنّة الصيام اليوم"}
          </span>
        )}
      </Block>
    </Block>
  )
}
