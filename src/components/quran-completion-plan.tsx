"use client"

import * as React from "react"
import { BellRing, BookOpen, ChevronLeft, Flame, Sparkles, Trophy } from "lucide-react"
import { useTextMushaf } from "@/components/quran-reader/use-text-mushaf"
import { surahNames, TOTAL_PAGES, toArabicNumeral } from "@/components/quran-reader/utils"
import {
  computeKhatmaSummary,
  formatTime12Ar,
  getSurahIdForPage,
  KHATMA_EVENT,
  loadKhatmaState,
  type KhatmaState,
} from "@/lib/khatma"

export function QuranCompletionPlan({ onOpenKhatma }: { onOpenKhatma?: () => void }) {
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
  const nextSurah = surahNames[getSurahIdForPage(summary.nextUnreadPage)]
  const remainingToday = Math.max(0, summary.todayTargetPages - summary.todayReadInAssignment)

  const encouragement = summary.remainingCount === 0
    ? "ما شاء الله! أتممت الختمة كاملة — ابدأ ختمة جديدة مباركة."
    : summary.isTodayComplete
      ? "بارك الله فيك! أتممت ورد اليوم بالكامل، ويمكنك الاستزادة متى شئت."
      : summary.todayReadInAssignment > 0
        ? `ممتاز! بقي لك ${toArabicNumeral(remainingToday)} صفحة فقط لإتمام ورد اليوم.`
        : "خطوة مباركة تبدأ بها يومك مع كتاب الله — القراءة تُحتسب تلقائيًا."

  const radius = 20
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (circumference * summary.overallPercent) / 100

  return (
    <>
      {reader}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
        {/* Theme-Native Header (Matches AdhkarReminders & Home Cards in Light Blue / Dark Gold) */}
        <div className="flex items-center justify-between gap-3 bg-[var(--tint)] px-4 py-3.5 text-foreground">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card text-[hsl(var(--primary))] shadow-sm ring-1 ring-border">
              <BookOpen size={21} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="m-0 truncate text-sm font-extrabold text-foreground">خطة ختم القرآن</h3>
                {summary.streakDays > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-card px-2 py-0.5 text-[11px] font-bold text-[hsl(var(--primary))] ring-1 ring-border">
                    <Flame size={11} aria-hidden="true" />
                    {toArabicNumeral(summary.streakDays)}
                  </span>
                )}
                {state.completedKhatmas > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-card px-2 py-0.5 text-[11px] font-bold text-[hsl(var(--primary))] ring-1 ring-border">
                    <Trophy size={11} aria-hidden="true" />
                    {toArabicNumeral(state.completedKhatmas)}
                  </span>
                )}
              </div>
              <p className="m-0 mt-0.5 truncate text-xs text-muted-foreground">
                {summary.planName} · ص {toArabicNumeral(summary.readCount)} من {toArabicNumeral(TOTAL_PAGES)}
              </p>
            </div>
          </div>

          {/* Theme-Native Circular Progress Ring */}
          <div className="relative h-12 w-12 shrink-0" aria-label={`نسبة الإنجاز ${summary.overallPercent}%`}>
            <svg width="48" height="48" viewBox="0 0 48 48" className="-rotate-90">
              <circle cx="24" cy="24" r={radius} fill="none" stroke="hsl(var(--border))" strokeWidth="4" />
              <circle
                cx="24"
                cy="24"
                r={radius}
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[11px] font-extrabold text-foreground">
              {toArabicNumeral(summary.overallPercent)}٪
            </span>
          </div>
        </div>

        {/* Motivating Body */}
        <div className="space-y-3 p-4">
          <div className="rounded-xl border border-border bg-background/80 p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-foreground">
                ورد اليوم: {summary.todayAssignment.letter ? `(${summary.todayAssignment.letter}) ` : ""}
                ص {toArabicNumeral(summary.todayAssignment.startPage)} ← {toArabicNumeral(summary.todayAssignment.endPage)}
              </span>
              <span className="font-extrabold text-[hsl(var(--primary))]">
                {toArabicNumeral(summary.todayReadInAssignment)} / {toArabicNumeral(summary.todayTargetPages)} صفحة
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-[var(--action)] transition-all duration-500"
                style={{ width: `${summary.todayPercent}%` }}
              />
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span className="truncate">سورة {nextSurah} · التالي ص {toArabicNumeral(summary.nextUnreadPage)}</span>
              {state.reminder.enabled && (
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[hsl(var(--primary))]">
                  <BellRing size={11} aria-hidden="true" />
                  {formatTime12Ar(state.reminder.time)}
                </span>
              )}
            </div>
          </div>

          <p className="m-0 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
            <Sparkles size={14} className="mt-0.5 shrink-0 text-[hsl(var(--primary))]" aria-hidden="true" />
            <span>{encouragement}</span>
          </p>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => openReader({ page: summary.nextUnreadPage, khatmaMode: true })}
              className="flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--action)] px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95 active:scale-[0.98]"
            >
              <BookOpen size={15} aria-hidden="true" />
              <span>افتح ورد اليوم (ص {toArabicNumeral(summary.nextUnreadPage)})</span>
            </button>
            <button
              type="button"
              onClick={onOpenKhatma}
              className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-foreground transition hover:border-[hsl(var(--primary))] hover:bg-[var(--tint)]"
            >
              <span>تفاصيل الختمة والخطط</span>
              <ChevronLeft size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </>
  )
}
