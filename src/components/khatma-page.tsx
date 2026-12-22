"use client"

import * as React from "react"
import {
  ArrowRight,
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react"
import { FloatingToast, type ToastVariant } from "@/components/floating-toast"
import { useTextMushaf } from "@/components/quran-reader/use-text-mushaf"
import { surahNames, TOTAL_PAGES, toArabicNumeral } from "@/components/quran-reader/utils"
import {
  computeKhatmaSummary,
  formatTime12Ar,
  getLocalDateKey,
  getSurahIdForPage,
  KHATMA_EVENT,
  KHATMA_PLANS,
  loadKhatmaState,
  markPageRangeRead,
  SAHABA_SCHEDULE,
  saveKhatmaState,
  showKhatmaNotification,
  type KhatmaPlanId,
  type KhatmaState,
} from "@/lib/khatma"
import { sendServerTestPush, syncPushRemindersWithServer } from "@/lib/web-push"

const REMINDER_PRESETS = [
  { label: "بعد الفجر", time: "05:30" },
  { label: "بعد العصر", time: "16:30" },
  { label: "بعد المغرب", time: "19:00" },
  { label: "قبل النوم", time: "22:00" },
]

export function KhatmaPage({ onBack }: { onBack: () => void }) {
  const [state, setState] = React.useState<KhatmaState>(() => loadKhatmaState())
  const [customDaysInput, setCustomDaysInput] = React.useState(() => String(loadKhatmaState().customDays))
  const [showSahabaDetails, setShowSahabaDetails] = React.useState(() => loadKhatmaState().planId === "sahaba")
  const [showAllDays, setShowAllDays] = React.useState(false)
  const [confirmReset, setConfirmReset] = React.useState(false)
  const [permission, setPermission] = React.useState<NotificationPermission | "unsupported">("default")
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)
  const { reader, openReader } = useTextMushaf()

  React.useEffect(() => {
    setPermission(typeof Notification === "undefined" ? "unsupported" : Notification.permission)
    const refresh = () => setState(loadKhatmaState())
    window.addEventListener(KHATMA_EVENT, refresh)
    window.addEventListener("storage", refresh)
    return () => {
      window.removeEventListener(KHATMA_EVENT, refresh)
      window.removeEventListener("storage", refresh)
    }
  }, [])

  const summary = React.useMemo(() => computeKhatmaSummary(state), [state])
  const readSet = React.useMemo(() => new Set(state.readPages), [state.readPages])
  const maxChartCount = Math.max(
    summary.todayTargetPages,
    ...summary.last7Days.map(d => d.count),
    1
  )

  const commitState = (next: KhatmaState, feedback?: string, variant: ToastVariant = "success") => {
    setState(next)
    saveKhatmaState(next)
    if (feedback) setToast({ message: feedback, variant })
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      void syncPushRemindersWithServer()
    }
  }

  const selectPlan = (planId: KhatmaPlanId, customDays?: number) => {
    const days = customDays ? Math.min(365, Math.max(3, Math.round(customDays))) : state.customDays
    const next: KhatmaState = {
      ...state,
      planId,
      customDays: days,
    }
    if (planId === "sahaba") setShowSahabaDetails(true)
    const label =
      planId === "custom"
        ? `تم اعتماد خطة ${toArabicNumeral(days)} يومًا`
        : `تم اعتماد ${KHATMA_PLANS.find(p => p.id === planId)?.name}`
    commitState(next, label)
  }

  const applyCustomDays = (e: React.FormEvent) => {
    e.preventDefault()
    const normalized = customDaysInput.trim().replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    const num = Number(normalized)
    if (!Number.isFinite(num) || num < 3 || num > 365) {
      setToast({ message: "أدخل عدد أيام بين ٣ و٣٦٥ يومًا.", variant: "warning" })
      return
    }
    selectPlan("custom", Math.round(num))
  }

  const handleMarkTodayComplete = () => {
    const { startPage, endPage } = summary.todayAssignment
    const next = markPageRangeRead(state, startPage, endPage)
    commitState(
      next,
      next.readPages.length >= TOTAL_PAGES
        ? "🎉 ما شاء الله! أتممت ختمة القرآن الكريم بالكامل!"
        : "✓ تم تسجيل ورد اليوم كمقروء في مسارك اليومي"
    )
  }

  const handleResetKhatma = () => {
    const next: KhatmaState = {
      ...state,
      startedAt: getLocalDateKey(),
      readPages: [],
    }
    setConfirmReset(false)
    commitState(next, "تم بدء ختمة جديدة بحمد الله — نسأل الله لك التوفيق")
  }

  const requestAndEnableReminder = async () => {
    if (typeof Notification === "undefined") {
      setPermission("unsupported")
      setToast({ message: "متصفحك الحالي لا يدعم إشعارات النظام.", variant: "warning" })
      return
    }

    const result = await Notification.requestPermission()
    setPermission(result)

    if (result === "granted") {
      const next: KhatmaState = {
        ...state,
        reminder: {
          ...state.reminder,
          enabled: true,
        },
      }
      setState(next)
      saveKhatmaState(next)
      const pushRes = await syncPushRemindersWithServer()
      setToast({
        message: pushRes.active
          ? `تمت الموافقة وتفعيل تذكير الخلفية يوميًا الساعة ${formatTime12Ar(state.reminder.time)} ✓`
          : `تمت الموافقة وتفعيل التذكير اليومي الساعة ${formatTime12Ar(state.reminder.time)}`,
        variant: "success",
      })
      const sentPush = pushRes.active
        ? await sendServerTestPush({
            title: "تم تفعيل تذكير ختمة القرآن 📖",
            body: `سنذكّرك يوميًا الساعة ${formatTime12Ar(state.reminder.time)} حتى عند إغلاق التطبيق.`,
            targetUrl: "/?view=khatma",
          })
        : false
      if (!sentPush) {
        await showKhatmaNotification(
          "تم تفعيل تذكير ختمة القرآن 📖",
          `سنذكّرك يوميًا الساعة ${formatTime12Ar(state.reminder.time)} لقراءة وردك في مصحف المدينة.`
        )
      }
    } else if (result === "denied") {
      setToast({
        message: "تم رفض إذن الإشعارات — يمكنك السماح بها من إعدادات المتصفح.",
        variant: "warning",
      })
    } else {
      setToast({ message: "لم تتم الموافقة على الإشعارات بعد.", variant: "info" })
    }
  }

  const toggleReminder = () => {
    if (state.reminder.enabled) {
      commitState(
        { ...state, reminder: { ...state.reminder, enabled: false } },
        "تم إيقاف تذكير الختمة مؤقتًا",
        "info"
      )
      return
    }
    if (permission !== "granted") {
      void requestAndEnableReminder()
      return
    }
    commitState(
      { ...state, reminder: { ...state.reminder, enabled: true } },
      `تم تفعيل التذكير اليومي الساعة ${formatTime12Ar(state.reminder.time)}`
    )
  }

  const updateReminderTime = (time: string) => {
    commitState({
      ...state,
      reminder: {
        ...state.reminder,
        time,
        lastNotifiedDate: undefined,
      },
    })
  }

  const sendTestNotification = async () => {
    if (permission !== "granted") {
      await requestAndEnableReminder()
      return
    }
    const pushOk = await sendServerTestPush({
      title: "حان موعد وردك القرآني 📖",
      body: `ورد اليوم (${summary.planName}): من ص ${toArabicNumeral(summary.todayAssignment.startPage)} إلى ص ${toArabicNumeral(summary.todayAssignment.endPage)} — يعمل حتى والتطبيق مغلق ✓`,
      targetUrl: "/?view=khatma",
    })
    if (pushOk) {
      setToast({
        message: "تم إرسال إشعار خلفية حقيقي من الخادم إلى جهازك ✓",
        variant: "success",
      })
      return
    }
    const ok = await showKhatmaNotification(
      "حان موعد وردك القرآني 📖",
      `ورد اليوم (${summary.planName}): من ص ${toArabicNumeral(summary.todayAssignment.startPage)} إلى ص ${toArabicNumeral(summary.todayAssignment.endPage)} — افتح مصحف المدينة الآن.`
    )
    setToast({
      message: ok ? "تم إرسال إشعار تجريبي محلي إلى جهازك ✓" : "تعذّر إظهار الإشعار — تأكد من إعدادات الجهاز.",
      variant: ok ? "success" : "warning",
    })
  }

  const customDaysNum = Math.min(
    365,
    Math.max(3, Number(customDaysInput.replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))) || 30)
  )
  const customPagesPerDay = Math.ceil(TOTAL_PAGES / customDaysNum)
  const customMinutesPerDay = Math.max(3, Math.round(customPagesPerDay * 1.5))

  const visibleSchedule = showAllDays ? summary.schedule : summary.schedule.slice(0, 7)

  const heroRadius = 42
  const heroCirc = 2 * Math.PI * heroRadius
  const heroDash = heroCirc - (heroCirc * summary.overallPercent) / 100

  return (
    <>
      {reader}
      <div className="mx-auto max-w-4xl space-y-5 pb-10">
        {/* Top Return Bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-bold text-foreground transition hover:border-[hsl(var(--primary))] hover:bg-[var(--tint)]"
          >
            <ArrowRight size={17} aria-hidden="true" />
            <span>العودة للرئيسية</span>
          </button>
          {state.completedKhatmas > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[hsl(var(--primary))]/35 bg-[var(--tint)] px-3 py-1 text-xs font-extrabold text-[hsl(var(--primary))]">
              <Trophy size={14} aria-hidden="true" />
              {toArabicNumeral(state.completedKhatmas)} ختمة مكتملة
            </span>
          )}
        </div>

        {/* 1) LUXURY THEME-NATIVE HERO CARD */}
        <section className="relative overflow-hidden rounded-3xl border border-[var(--ornament)]/50 bg-gradient-to-bl from-[#284a69] via-[#365f84] to-[#4879a5] p-5 text-[#f2f8ff] shadow-xl sm:p-7 dark:border-[#dcc18a]/25 dark:from-[#16130b] dark:via-[#261f11] dark:to-[#3f3218] dark:text-[#f6efe0]">
          <div className="pointer-events-none absolute -left-12 -top-12 h-44 w-44 rounded-full bg-[var(--ornament)]/20 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 right-8 h-48 w-48 rounded-full bg-white/10 blur-2xl" />

          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-bold text-white dark:border-[#dcc18a]/35 dark:bg-[#dcc18a]/15 dark:text-[#f2d69b]">
                <Sparkles size={13} aria-hidden="true" />
                {summary.planName}
              </span>
              <h1 className="m-0 text-2xl font-extrabold tracking-tight text-white sm:text-3xl dark:text-[#fffaf1]">
                مسار ختم القرآن الكريم
              </h1>
              <p className="m-0 max-w-xl text-xs leading-relaxed text-white/85 sm:text-sm dark:text-[#e1d7c1]">
                مربوط مباشرة بمصحف المدينة بنظام قراءة ذكي يُدوّن صفحاتك تلقائيًا بعد القراءة الفعلية دون احتساب التقليب السريع أو البحث.
              </p>
            </div>

            {/* Large Progress Ring */}
            <div className="relative mx-auto h-24 w-24 shrink-0 sm:mx-0">
              <svg width="96" height="96" viewBox="0 0 96 96" className="-rotate-90">
                <circle cx="48" cy="48" r={heroRadius} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="7" />
                <circle
                  cx="48"
                  cy="48"
                  r={heroRadius}
                  fill="none"
                  stroke="var(--ornament)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={heroCirc}
                  strokeDashoffset={heroDash}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-black text-white">{toArabicNumeral(summary.overallPercent)}٪</span>
                <span className="text-[10px] text-[var(--ornament)]">
                  {toArabicNumeral(summary.readCount)}/{toArabicNumeral(TOTAL_PAGES)}
                </span>
              </div>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="relative mt-5 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-white/12 p-3 backdrop-blur-sm">
              <div className="text-[11px] text-[var(--ornament)]">المتبقي للختمة</div>
              <div className="mt-0.5 text-base font-extrabold">{toArabicNumeral(summary.remainingCount)} صفحة</div>
            </div>
            <div className="rounded-2xl bg-white/12 p-3 backdrop-blur-sm">
              <div className="flex items-center gap-1 text-[11px] text-[var(--ornament)]">
                <Flame size={12} aria-hidden="true" /> الالتزام المتتالي
              </div>
              <div className="mt-0.5 text-base font-extrabold">
                {toArabicNumeral(summary.streakDays)} {summary.streakDays === 1 ? "يوم" : "أيام"}
              </div>
            </div>
            <div className="rounded-2xl bg-white/12 p-3 backdrop-blur-sm">
              <div className="flex items-center gap-1 text-[11px] text-[var(--ornament)]">
                <CalendarDays size={12} aria-hidden="true" /> الختم المتوقع
              </div>
              <div className="mt-0.5 truncate text-sm font-extrabold sm:text-base">{summary.estimatedFinishLabel}</div>
            </div>
          </div>

          {/* Primary Open-in-Mushaf CTA */}
          <div className="relative mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => openReader({ page: summary.nextUnreadPage, khatmaMode: true })}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-[#224361] shadow-md transition hover:bg-[#f2f8ff] active:scale-[0.98] dark:bg-[#e5c583] dark:text-[#171206] dark:hover:bg-[#f1d8a3]"
            >
              <BookOpen size={18} aria-hidden="true" />
              <span>
                متابعة القراءة في مصحف المدينة — ص {toArabicNumeral(summary.nextUnreadPage)} (سورة{" "}
                {surahNames[getSurahIdForPage(summary.nextUnreadPage)]})
              </span>
            </button>
          </div>
        </section>

        {/* 2) TODAY'S WIRD + SMART TRACKER EXPLAINER */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {summary.todayAssignment.letter ? (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[hsl(var(--primary))]/35 bg-[var(--action)] font-serif text-2xl font-bold text-white">
                  {summary.todayAssignment.letter}
                </div>
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--tint)] text-[hsl(var(--primary))]">
                  <BookOpen size={22} aria-hidden="true" />
                </div>
              )}
              <div>
                <h2 className="m-0 text-base font-extrabold text-foreground">
                  ورد اليوم · {summary.todayAssignment.title}
                </h2>
                <p className="m-0 mt-0.5 text-xs text-muted-foreground">
                  {summary.todayAssignment.subtitle} — الصفحات {toArabicNumeral(summary.todayAssignment.startPage)} إلى{" "}
                  {toArabicNumeral(summary.todayAssignment.endPage)} ({toArabicNumeral(summary.todayTargetPages)} صفحة)
                </p>
              </div>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                summary.isTodayComplete
                  ? "bg-[hsl(var(--primary))]/15 text-[hsl(var(--primary))]"
                  : "bg-[var(--tint)] text-[hsl(var(--primary))]"
              }`}
            >
              {summary.isTodayComplete
                ? "مكتمل بحمد الله ✓"
                : `${toArabicNumeral(summary.todayReadInAssignment)} / ${toArabicNumeral(summary.todayTargetPages)} صفحة`}
            </span>
          </div>

          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-[var(--action)] transition-all duration-500"
              style={{ width: `${summary.todayPercent}%` }}
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => openReader({ page: summary.nextUnreadPage, khatmaMode: true })}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--action)] px-4 py-2 text-xs font-bold text-white transition hover:opacity-95"
            >
              <BookOpen size={15} aria-hidden="true" />
              <span>قراءة ورد اليوم في مصحف المدينة</span>
            </button>
            {!summary.isTodayComplete && (
              <button
                type="button"
                onClick={handleMarkTodayComplete}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2 text-xs font-bold text-foreground transition hover:border-[hsl(var(--primary))] hover:bg-[var(--tint)]"
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>أتممته من مصحف ورقي</span>
              </button>
            )}
          </div>

          <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-[hsl(var(--primary))]/25 bg-[var(--tint)]/60 px-3 py-2.5 text-xs text-foreground">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[hsl(var(--primary))]" aria-hidden="true" />
            <span>
              <strong>التتبع الذكي مفعّل:</strong> تُحتسب الصفحة تلقائيًا في مسارك اليومي بعد بقائك عليها للقراءة الفعلية (٢٥ ثانية)، لذلك تقليب الصفحات السريع أو البحث في المصحف لا يُحتسب أبدًا.
            </span>
          </div>
        </section>

        {/* 3) PLANS STUDIO — SAHABA KHATMA + PRESETS + CUSTOM CALCULATOR */}
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div>
            <h2 className="m-0 text-base font-extrabold text-foreground">اختر خطة الختم أو احسبها بالمدة</h2>
            <p className="m-0 mt-0.5 text-xs text-muted-foreground">
              تغيير الخطة يحتفظ بجميع الصفحات التي قرأتها ويعيد توزيع الباقي تلقائيًا.
            </p>
          </div>

          {/* FEATURED: SAHABA KHATMA (FAMI BI-SHAWQ) */}
          <div
            className={`rounded-2xl border-2 p-4 transition ${
              state.planId === "sahaba"
                ? "border-[hsl(var(--primary))] bg-[var(--tint)]/45"
                : "border-border bg-background"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[var(--action)] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                    سُنّة الصحابة
                  </span>
                  <h3 className="m-0 text-sm font-extrabold text-foreground">
                    ختمة الصحابة في ٧ أيام — تحزيب «فَمِي بِشَوْقٍ»
                  </h3>
                </div>
                <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                  عن أوس بن حذيفة رضي الله عنه قال: سألت أصحاب رسول الله ﷺ كيف تحزّبون القرآن؟ قالوا: «ثلاث، وخمس، وسبع، وتسع، وإحدى عشرة، وثلاث عشرة، وحزب المفصّل من ق حتى يُختم» (رواه أحمد وأبو داود وابن ماجه).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => selectPlan("sahaba")}
                  className={`min-h-9 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                    state.planId === "sahaba"
                      ? "bg-[var(--action)] text-white"
                      : "border border-[hsl(var(--primary))] text-[hsl(var(--primary))] hover:bg-[var(--action)] hover:text-white"
                  }`}
                >
                  {state.planId === "sahaba" ? "مُفعّلة ✓" : "اعتماد ختمة الصحابة"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSahabaDetails(v => !v)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border px-2.5 text-xs font-bold text-muted-foreground hover:text-foreground"
                >
                  <span>التفصيل</span>
                  {showSahabaDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </div>
            </div>

            {showSahabaDetails && (
              <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SAHABA_SCHEDULE.map(item => {
                  const total = item.endPage - item.startPage + 1
                  let doneCount = 0
                  let firstUnread = item.startPage
                  let found = false
                  for (let p = item.startPage; p <= item.endPage; p++) {
                    if (readSet.has(p)) doneCount++
                    else if (!found) {
                      firstUnread = p
                      found = true
                    }
                  }
                  const completed = doneCount >= total
                  return (
                    <button
                      key={item.day}
                      type="button"
                      onClick={() => openReader({ page: firstUnread, khatmaMode: true })}
                      className={`flex items-center gap-3 rounded-xl border p-2.5 text-start transition hover:border-[hsl(var(--primary))] ${
                        completed ? "border-[hsl(var(--primary))]/50 bg-[var(--tint)]/50" : "border-border bg-card"
                      }`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--action)] font-serif text-lg font-bold text-white">
                        {item.letter}
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-xs font-extrabold text-foreground">
                          {item.title} ({item.surahRange})
                        </strong>
                        <small className="block text-[11px] text-muted-foreground">
                          ص {toArabicNumeral(item.startPage)} – {toArabicNumeral(item.endPage)} ·{" "}
                          {toArabicNumeral(doneCount)}/{toArabicNumeral(total)}
                        </small>
                      </span>
                      {completed && <Check size={16} className="shrink-0 text-[hsl(var(--primary))]" />}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* DURATION PRESETS (5, 6, 10, 15, 30, 60 days) */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {KHATMA_PLANS.filter(p => p.id !== "sahaba" && p.id !== "custom").map(plan => {
              const active = state.planId === plan.id
              const pagesPerDay = Math.ceil(TOTAL_PAGES / plan.days)
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => selectPlan(plan.id)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-start transition ${
                    active
                      ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary))]/10 ring-1 ring-[hsl(var(--primary))]"
                      : "border-border bg-background hover:border-[hsl(var(--primary))]/50"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-sm font-extrabold text-foreground">{plan.shortName}</span>
                    {active && <CheckCircle2 size={15} className="text-[hsl(var(--primary))]" />}
                  </div>
                  <span className="mt-1 text-xs font-bold text-[hsl(var(--primary))]">
                    ~{toArabicNumeral(pagesPerDay)} صفحة / يوم
                  </span>
                  <span className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{plan.description}</span>
                </button>
              )
            })}
          </div>

          {/* CUSTOM DURATION CALCULATOR */}
          <form
            onSubmit={applyCustomDays}
            className="rounded-2xl border border-border bg-[var(--tint)]/50 p-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="m-0 text-sm font-extrabold text-foreground">احسب خطتك بأي مدة تناسبك</h3>
                <p className="m-0 mt-0.5 text-xs text-muted-foreground">
                  معدل القراءة: <strong>{toArabicNumeral(customPagesPerDay)} صفحة يوميًا</strong> (نحو{" "}
                  {toArabicNumeral(customMinutesPerDay)} دقيقة يوميًا)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-bold">
                  <span>المدة</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={3}
                    max={365}
                    value={customDaysInput}
                    onChange={e => setCustomDaysInput(e.target.value)}
                    className="w-16 bg-transparent text-center text-sm font-extrabold text-foreground outline-none"
                    aria-label="عدد أيام الختمة المخصصة"
                  />
                  <span>يوم</span>
                </label>
                <button
                  type="submit"
                  className="min-h-10 rounded-xl bg-[var(--action)] px-4 py-2 text-xs font-extrabold text-white transition hover:opacity-95"
                >
                  اعتماد
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* 4) DAILY READING REMINDER WITH EXPLICIT PERMISSION */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--tint)] text-[hsl(var(--primary))]">
                {state.reminder.enabled ? <BellRing size={20} /> : <Bell size={20} />}
              </div>
              <div>
                <h2 className="m-0 text-base font-extrabold text-foreground">تذكير الورد اليومي بالإشعارات</h2>
                <p className="m-0 mt-0.5 text-xs text-muted-foreground">
                  اختر الوقت المناسب لك ووافق على الإشعارات لنذكّرك يوميًا بموعد وردك.
                </p>
              </div>
            </div>

            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                state.reminder.enabled && permission === "granted"
                  ? "bg-[var(--tint)] text-[hsl(var(--primary))]"
                  : permission === "denied"
                    ? "bg-red-500/15 text-red-700 dark:text-red-300"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {permission === "unsupported"
                ? "غير مدعوم"
                : permission === "denied"
                  ? "محظور من المتصفح"
                  : state.reminder.enabled && permission === "granted"
                    ? `مفعّل · ${formatTime12Ar(state.reminder.time)}`
                    : "بانتظار التفعيل والموافقة"}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-foreground">
                <Clock size={16} className="text-[hsl(var(--primary))]" aria-hidden="true" />
                وقت التذكير اليومي
              </span>
              <input
                type="time"
                value={state.reminder.time}
                onChange={e => updateReminderTime(e.target.value)}
                className="rounded-lg border border-border bg-card px-2.5 py-1 text-sm font-extrabold text-foreground outline-none focus:border-[hsl(var(--primary))]"
                dir="ltr"
              />
            </label>

            <div className="flex flex-wrap items-center gap-1.5">
              {REMINDER_PRESETS.map(preset => (
                <button
                  key={preset.time}
                  type="button"
                  onClick={() => updateReminderTime(preset.time)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                    state.reminder.time === preset.time
                      ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary))]/10 text-[hsl(var(--primary))]"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={toggleReminder}
              disabled={permission === "unsupported"}
              className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                state.reminder.enabled && permission === "granted"
                  ? "border border-border bg-background text-foreground hover:bg-muted"
                  : "bg-[var(--action)] text-white hover:opacity-95"
              }`}
            >
              {state.reminder.enabled && permission === "granted" ? (
                <>
                  <BellOff size={15} aria-hidden="true" />
                  <span>إيقاف التذكير</span>
                </>
              ) : (
                <>
                  <BellRing size={15} aria-hidden="true" />
                  <span>
                    {permission === "granted" ? "تفعيل التذكير بهذا الموعد" : "الموافقة على الإشعارات وتفعيل التذكير"}
                  </span>
                </>
              )}
            </button>

            {permission === "granted" && (
              <button
                type="button"
                onClick={() => void sendTestNotification()}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground transition hover:border-[hsl(var(--primary))] hover:bg-[var(--tint)]"
              >
                <Bell size={14} aria-hidden="true" />
                <span>تجربة الإشعار الآن</span>
              </button>
            )}
          </div>
        </section>

        {/* 5) DAILY READING LOG (7-DAY CHART) + FULL SCHEDULE */}
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="m-0 text-base font-extrabold text-foreground">المسار اليومي للقراءة</h2>
              <p className="m-0 mt-0.5 text-xs text-muted-foreground">
                عدد الصفحات المقروءة فعليًا خلال آخر ٧ أيام (اليوم: {toArabicNumeral(summary.todayTotalPagesRead)} صفحة)
              </p>
            </div>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-xs font-bold text-muted-foreground transition hover:border-red-400 hover:text-red-600"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>بدء ختمة جديدة</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetKhatma}
                  className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  تأكيد التصفير
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-xl border border-border px-3 py-1.5 text-xs font-bold"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>

          {/* 7-Day Visual Bar Chart */}
          <div className="grid grid-cols-7 gap-2 rounded-2xl border border-border/70 bg-background p-3.5">
            {summary.last7Days.map((day, idx) => {
              const heightPct = day.count > 0 ? Math.max(14, Math.round((day.count / maxChartCount) * 100)) : 6
              const isToday = idx === summary.last7Days.length - 1
              return (
                <div key={day.dateKey} className="flex flex-col items-center gap-1.5">
                  <span className="text-[11px] font-bold text-muted-foreground">
                    {day.count > 0 ? toArabicNumeral(day.count) : "٠"}
                  </span>
                  <div className="flex h-24 w-full max-w-[34px] items-end rounded-lg bg-muted/60 p-1">
                    <div
                      className={`w-full rounded-md transition-all duration-500 ${
                        day.count === 0
                          ? "bg-border/60"
                          : isToday
                            ? "bg-[var(--action)]"
                            : "bg-[hsl(var(--primary))]/75"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className={`text-[10px] font-bold ${isToday ? "text-[hsl(var(--primary))]" : "text-muted-foreground"}`}>
                    {day.label}
                  </span>
                </div>
              )
            })}
          </div>

          {/* Schedule Breakdown */}
          <div className="space-y-2">
            <h3 className="m-0 text-sm font-extrabold text-foreground">
              جدول الخطة ({toArabicNumeral(summary.totalDays)} يومًا)
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {visibleSchedule.map((day, idx) => {
                const total = day.endPage - day.startPage + 1
                let doneCount = 0
                let nextPage = day.startPage
                let found = false
                for (let p = day.startPage; p <= day.endPage; p++) {
                  if (readSet.has(p)) doneCount++
                  else if (!found) {
                    nextPage = p
                    found = true
                  }
                }
                const isDone = doneCount >= total
                const isCurrent = idx === summary.currentDayIndex
                return (
                  <div
                    key={day.day}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                      isCurrent
                        ? "border-[hsl(var(--primary))] bg-[var(--tint)]/55"
                        : isDone
                          ? "border-[hsl(var(--primary))]/35 bg-[var(--tint)]/25"
                          : "border-border bg-background"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <strong className="truncate text-xs font-extrabold text-foreground">{day.title}</strong>
                        {isCurrent && (
                          <span className="rounded-full bg-[var(--action)] px-2 py-0.5 text-[10px] font-bold text-white">
                            ورد اليوم
                          </span>
                        )}
                      </div>
                      <p className="m-0 mt-0.5 truncate text-[11px] text-muted-foreground">
                        {day.subtitle} · ص {toArabicNumeral(day.startPage)}–{toArabicNumeral(day.endPage)} (
                        {toArabicNumeral(doneCount)}/{toArabicNumeral(total)})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openReader({ page: nextPage, khatmaMode: true })}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        isDone
                          ? "bg-[var(--tint)] text-[hsl(var(--primary))]"
                          : "bg-[var(--action)] text-white hover:opacity-95"
                      }`}
                    >
                      {isDone ? "مكتمل ✓" : "قراءة"}
                    </button>
                  </div>
                )
              })}
            </div>

            {summary.schedule.length > 7 && (
              <button
                type="button"
                onClick={() => setShowAllDays(v => !v)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-background py-2 text-xs font-bold text-foreground transition hover:bg-[var(--tint)]"
              >
                <span>
                  {showAllDays
                    ? "إخفاء باقي الأيام"
                    : `عرض جميع الأيام (${toArabicNumeral(summary.schedule.length)} يومًا)`}
                </span>
                {showAllDays ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
            )}
          </div>
        </section>
      </div>

      <FloatingToast
        message={toast?.message || ""}
        variant={toast?.variant || "info"}
        isVisible={toast !== null}
        onClose={() => setToast(null)}
      />
    </>
  )
}
