"use client"

import { useLanguage } from "@/components/language-provider"
import * as React from "react"
import { BellRing, ChevronLeft, Flame, Trophy } from "lucide-react"
import { useTextMushaf } from "@/components/quran-reader/use-text-mushaf"
import { KhatmaProgress } from "@/components/khatma-progress"
import { toArabicNumeral } from "@/components/quran-reader/utils"
import {
  computeKhatmaSummary,
  formatTime12Ar,
  KHATMA_EVENT,
  loadKhatmaState,
  type KhatmaState,
} from "@/lib/khatma"

export function QuranCompletionPlan({ onOpenKhatma }: { onOpenKhatma?: () => void }) {
  const { t } = useLanguage()
  const [state, setState] = React.useState<KhatmaState>(() => loadKhatmaState())
  const { reader, openReader } = useTextMushaf()

  React.useEffect(() => {
    const refresh = () => setState(loadKhatmaState())
    refresh()
    window.addEventListener(KHATMA_EVENT, refresh)
    window.addEventListener("storage", refresh)
    return () => {
      window.removeEventListener(KHATMA_EVENT, refresh)
      window.removeEventListener("storage", refresh)
    }
  }, [])

  const summary = React.useMemo(() => computeKhatmaSummary(state), [state])

  return (
    <>
      {reader}
      <KhatmaProgress summary={summary} onRead={() => openReader({ page: summary.nextUnreadPage, khatmaMode: true })}>
        {(summary.streakDays > 0 || state.completedKhatmas > 0 || state.reminder.enabled) && (
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[15px] font-semibold text-[hsl(var(--primary))]">
            {summary.streakDays > 0 && <span className="inline-flex items-center gap-1"><Flame size={17} />{t("أيام متتالية")} {toArabicNumeral(summary.streakDays)}</span>}
            {state.completedKhatmas > 0 && <span className="inline-flex items-center gap-1"><Trophy size={17} />{t("ختمات مكتملة")} {toArabicNumeral(state.completedKhatmas)}</span>}
            {state.reminder.enabled && <span className="inline-flex items-center gap-1"><BellRing size={17} />{formatTime12Ar(state.reminder.time)}</span>}
          </div>
        )}
        <button type="button" onClick={onOpenKhatma}
          className="flex min-h-11 w-full items-center justify-between gap-2 border-t border-[hsl(var(--border))] pt-3 text-base font-bold text-[hsl(var(--primary))] hover:underline">
          {t("تفاصيل الختمة والخطط")}
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
      </KhatmaProgress>
    </>
  )
}
