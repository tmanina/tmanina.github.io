"use client"

import { useLanguage } from "./language-provider"
import * as React from "react"
import { RamadanSky } from "@/components/ramadan-sky"
import { ChevronLeft } from "lucide-react"
import { toArabicNumeral } from "@/components/quran-reader/utils"
import {
  getCairoDateKey,
  getRamadanSeason,
  loadRamadanPrepState,
  RAMADAN_DAILY_TASKS,
  RAMADAN_EVENT,
  type RamadanPrepState,
} from "@/lib/ramadan"

export function RamadanBanner({ onOpen }: { onOpen: () => void }) {
  const { language, t } = useLanguage()
  const [now, setNow] = React.useState<Date>(() => new Date())
  const [prep, setPrep] = React.useState<RamadanPrepState>(() => loadRamadanPrepState())

  React.useEffect(() => {
    const refresh = () => setPrep(loadRamadanPrepState())
    refresh()
    window.addEventListener(RAMADAN_EVENT, refresh)
    window.addEventListener("storage", refresh)
    const clock = window.setInterval(() => setNow(new Date()), 60_000)
    return () => {
      window.removeEventListener(RAMADAN_EVENT, refresh)
      window.removeEventListener("storage", refresh)
      window.clearInterval(clock)
    }
  }, [])

  const season = React.useMemo(() => getRamadanSeason(now), [now])
  const todayKey = getCairoDateKey(now)
  const doneToday = prep.dailyTasks[todayKey]?.length ?? 0
  const totalTasks = RAMADAN_DAILY_TASKS.length

  // Automatically hides outside Rajab, Sha'ban, Ramadan, and 1-3 Shawwal
  if (season.phase === "hidden") return null

  return (
    <button type="button" onClick={onOpen}
      className="group w-full overflow-hidden rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-start shadow-md transition hover:shadow-lg active:scale-[.99] lg:col-span-3">
      <RamadanSky season={season} banner />
      <span className="flex items-center gap-2 px-3 py-3 text-[hsl(var(--primary))] sm:px-7">
        {season.phase === "eid" ? (
          <span className="flex-1 font-bold">{t("سنن العيد وصيام الست من شوال")}</span>
        ) : (
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold">{language === "en" ? `Today · ${doneToday} of ${totalTasks}` : <>طاعات اليوم · {toArabicNumeral(doneToday)} من {toArabicNumeral(totalTasks)}</>}</span>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[hsl(var(--muted))]">
              <span className="block h-full rounded-full bg-[hsl(var(--primary))]" style={{ width: `${doneToday / totalTasks * 100}%` }} />
            </span>
          </span>
        )}
        <span className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-[var(--tint)] px-2 text-sm font-bold sm:px-4">
          {t(season.phase === "eid" ? "عرض السنن" : "جدول اليوم")}
          <ChevronLeft size={17} className="transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
        </span>
      </span>
    </button>
  )
}
