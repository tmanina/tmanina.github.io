import { useLanguage } from "@/components/language-provider"
import { BookOpen, Bookmark, CheckCircle2 } from "lucide-react"
import { surahNames, TOTAL_PAGES, toArabicNumeral as ar } from "@/components/quran-reader/utils"
import { getSurahIdForPage, type KhatmaSummary } from "@/lib/khatma"

type ProgressProps = {
  summary: KhatmaSummary
  onRead: () => void
  detailed?: boolean
  children?: React.ReactNode
}

export function KhatmaProgress({ summary, onRead, detailed, children }: ProgressProps) {
  const { t } = useLanguage()
  const Heading = detailed ? "h1" : "h3"
  const day = summary.todayAssignment
  const page = summary.nextUnreadPage
  const finished = summary.remainingCount === 0

  return (
    <section dir="rtl" className="overflow-hidden rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] shadow-sm">
      <div className="relative isolate flex flex-wrap items-center justify-between gap-2 overflow-hidden bg-gradient-to-bl from-[#173650] to-[#35648b] px-4 py-5 text-white sm:px-6 dark:from-[#181611] dark:to-[#45351c]">
        <div className="min-w-0 flex-[1_1_9rem] space-y-1">
          <Heading className="m-0 text-xl font-extrabold leading-relaxed sm:text-2xl">{t("خطة ختم القرآن")}</Heading>
          <div className="flex items-start gap-1.5 text-base font-bold text-[#ffe0a0]">
            <Bookmark className="mt-1 shrink-0" size={16} aria-hidden="true" />
            {summary.planName}
          </div>
          <p className="m-0 text-[15px] leading-7">{ar(summary.readCount)} من {ar(TOTAL_PAGES)} صفحة</p>
        </div>
        <div role="progressbar" aria-label={t("إنجاز الختمة")} aria-valuenow={summary.overallPercent}
          className="relative grid size-[84px] shrink-0 place-items-center sm:size-24">
          <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute w-full overflow-visible" fill="none">
            <g stroke="#ffdf9b" strokeWidth=".7">
              {Array.from({ length: 16 }, (_, i) => (
                <g key={i} transform={`rotate(${i * 22.5} 50 50)`}>
                  <path opacity=".18" d="M50 5 29 -16 50 -37 71 -16Z M50 -37V-65" />
                  <path opacity=".65" d="M41 6 50 -5 59 6 50 1Z" />
                </g>
              ))}
            </g>
            <circle cx="50" cy="50" r="40" stroke="white" strokeOpacity=".23" strokeWidth="6" />
            <circle cx="50" cy="50" r="40" stroke="#ffda8c" strokeWidth="6" strokeLinecap="round"
              transform="rotate(-90 50 50)" pathLength="100" strokeDasharray="100"
              strokeDashoffset={100 - summary.overallPercent} className="motion-safe:transition-all" />
          </svg>
          <strong className="text-xl">{ar(summary.overallPercent)}٪</strong>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <strong className="text-lg">{t("ورد اليوم")}{day.letter && ` · ${day.letter}`}</strong>
            <span className="text-base font-bold text-[hsl(var(--primary))]">
              {summary.isTodayComplete ? t("مكتمل بحمد الله") : `${ar(summary.todayReadInAssignment)} من ${ar(summary.todayTargetPages)} صفحة`}
            </span>
          </div>
          <div role="progressbar" aria-label={t("إنجاز ورد اليوم")} aria-valuenow={summary.todayPercent}
            className="my-3 h-2.5 overflow-hidden rounded-full bg-[hsl(var(--muted))]">
            <div className="h-full rounded-full bg-[hsl(var(--primary))] motion-safe:transition-all" style={{ width: `${summary.todayPercent}%` }} />
          </div>
          {detailed && <p className="m-0 text-base leading-7">{day.title} · {day.subtitle}</p>}
          <p className="m-0 text-base leading-7 text-[hsl(var(--muted-foreground))]">{t("من صفحة")} {ar(day.startPage)} إلى صفحة {ar(day.endPage)}</p>
        </div>
        <button type="button" onClick={onRead}
          className="flex min-h-14 w-full flex-col flex-wrap items-center justify-center sm:flex-row sm:justify-between gap-x-4 gap-y-1 rounded-2xl bg-[var(--action)] px-4 py-3 text-base text-white transition hover:brightness-110 active:scale-[.99] dark:bg-[#e4c58b] dark:text-[#211907]">
          <span className="inline-flex items-center gap-2 font-extrabold">
            <BookOpen size={21} aria-hidden="true" />
            {finished ? t("فتح المصحف") : summary.readCount ? t("متابعة القراءة") : t("ابدأ القراءة")}
          </span>
          <span className="text-[15px] font-semibold">{t("سورة")} {surahNames[getSurahIdForPage(page)]} · ص {ar(page)}</span>
        </button>
        {finished && <p className="flex items-center gap-2 text-base font-bold text-[hsl(var(--primary))]"><CheckCircle2 size={20} />{t("ما شاء الله، أتممت الختمة كاملة!")}</p>}
        {!detailed && !finished && (
          <p className="m-0 text-[15px] leading-7 text-[hsl(var(--muted-foreground))]">
            {summary.isTodayComplete ? t("بارك الله فيك، أتممت ورد اليوم.") : summary.todayReadInAssignment
              ? `باقي ورد اليوم · ${ar(summary.todayTargetPages - summary.todayReadInAssignment)} صفحة`
              : t("تُسجّل الصفحات تلقائيًا أثناء القراءة.")}
          </p>
        )}
        {children}
      </div>
    </section>
  )
}
