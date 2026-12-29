"use client"

import { useBackStep } from "./use-back-step"

import { getLocalDateKey } from "@/lib/local-date"
import ed from "./library-edition.module.css"
import ui from "./daily.module.css"
import {Settings2, CalendarDays, BookOpen, Flame, Sparkles} from "lucide-react"
import * as React from "react"

interface DashboardProps {
  compact?: boolean
}

type Stats = {
  todayDhikr: number
  weeklyDhikr: number
  monthlyDhikr: number
  streak: number
  adhkarRead: number
  surahsCompleted: number
}

type ProgressData = {
  history: Record<string, number>
  lastDate?: string
}

type WidgetId =
  | "row1"
  | "row2"
  | "streak_achievements"
  | "weekly_report"
  | "summary"

const WIDGETS: { id: WidgetId; label: string; icon: string }[] = [
  { id: "row1", label: "البطاقات الأساسية", icon: "fa-chart-simple" },
  { id: "row2", label: "إحصائيات إضافية", icon: "fa-chart-line" },
  { id: "streak_achievements", label: "إنجازات الاستمرار", icon: "fa-fire" },
  { id: "weekly_report", label: "التقرير الأسبوعي", icon: "fa-chart-bar" },
  { id: "summary", label: "ملخص الحالة", icon: "fa-list-check" },
]

const WIDGET_STORAGE_KEY = "tmanina_dashboard_widgets"
const DEFAULT_WIDGETS: WidgetId[] = ["row1", "row2", "streak_achievements", "weekly_report", "summary"]
const PROGRESS_STORAGE_KEY = "tmanina_progress"
const COMPLETED_SURAHS_KEY = "completed-surahs"
const STREAK_MILESTONES = [3, 7, 14, 30]

function getNextStreakTarget(streak: number) {
  return STREAK_MILESTONES.find((target) => streak < target) || null
}

function loadWidgetPrefs(): Set<WidgetId> {
  if (typeof window === "undefined") return new Set(DEFAULT_WIDGETS)
  try {
    const raw = localStorage.getItem(WIDGET_STORAGE_KEY)
    if (!raw) return new Set(DEFAULT_WIDGETS)
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set(DEFAULT_WIDGETS)
    return new Set(parsed as WidgetId[])
  } catch {
    return new Set(DEFAULT_WIDGETS)
  }
}

function saveWidgetPrefs(enabled: Set<WidgetId>) {
  localStorage.setItem(WIDGET_STORAGE_KEY, JSON.stringify([...enabled]))
}

function loadProgressFromStorage(): { stats: Stats; weekData: { day: string; value: number }[] } {
  if (typeof window === "undefined") {
    return {
      stats: { todayDhikr: 0, weeklyDhikr: 0, monthlyDhikr: 0, streak: 0, adhkarRead: 0, surahsCompleted: 0 },
      weekData: [],
    }
  }

  let history: Record<string, number> = {}

  const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY)
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as ProgressData
      if (parsed && parsed.history && typeof parsed.history === "object") {
        history = Object.fromEntries(Object.entries(parsed.history).filter(([, n]) => Number.isSafeInteger(n) && n >= 0))
      }
    } catch { /* ignore */ }
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayKey = getLocalDateKey(today)
  const todayDhikr = history[todayKey] ?? 0

  // آخر 7 أيام
  let weeklyDhikr = 0
  const weekData: { day: string; value: number }[] = []
  const weekdayNames = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    const key = getLocalDateKey(d)
    const value = history[key] ?? 0
    weeklyDhikr += value
    const dayName = weekdayNames[d.getDay()]
    weekData.push({ day: dayName, value })
  }

  // هذا الشهر
  const monthPrefix = todayKey.slice(0, 7)
  let monthlyDhikr = 0
  for (const [dateStr, val] of Object.entries(history)) {
    if (dateStr.startsWith(monthPrefix)) {
      monthlyDhikr += val
    }
  }

  // streak: أيام متتالية
  let streak = 0
  while (true) {
    const d = new Date(today)
    d.setDate(today.getDate() - streak)
    const key = getLocalDateKey(d)
    const val = history[key] ?? 0
    if (val > 0) {
      streak++
    } else {
      break
    }
  }

  // الأذكار المقرؤة اليوم (صباح، مساء، نوم)
  const todayStr = today.toDateString()
  const adhkarKeys = ["lastMorningAdhkarRead", "lastEveningAdhkarRead", "lastSleepAdhkarRead"]
  const adhkarRead = adhkarKeys.filter((k) => window.localStorage.getItem(k) === todayStr).length

  // السور المختومة
  let surahsCompleted = 0
  try {
    const rawSurahs = window.localStorage.getItem(COMPLETED_SURAHS_KEY)
    if (rawSurahs) {
      const parsed = JSON.parse(rawSurahs)
      surahsCompleted = Array.isArray(parsed) ? parsed.length : 0
    }
  } catch { /* ignore */ }

  const stats: Stats = {
    todayDhikr,
    weeklyDhikr,
    monthlyDhikr,
    streak,
    adhkarRead,
    surahsCompleted,
  }

  return { stats, weekData }
}

export function Dashboard({ compact = false }: DashboardProps) {
  const [stats, setStats] = React.useState<Stats>({
    todayDhikr: 0,
    weeklyDhikr: 0,
    monthlyDhikr: 0,
    streak: 0,
    adhkarRead: 0,
    surahsCompleted: 0,
  })

  const [weekData, setWeekData] = React.useState<{ day: string; value: number }[]>([])

  React.useEffect(() => {
    if (typeof window === "undefined") return

    const refresh = () => {
      const { stats, weekData } = loadProgressFromStorage()
      setStats(stats)
      setWeekData(weekData)
    }

    refresh()

    const handler = () => refresh()
    window.addEventListener("tmanina-progress-updated", handler)
    window.addEventListener("storage", handler)

    return () => {
      window.removeEventListener("tmanina-progress-updated", handler)
      window.removeEventListener("storage", handler)
    }
  }, [])

  const maxValue = weekData.length ? Math.max(...weekData.map((d) => d.value), 1) : 1
  const nextStreakTarget = getNextStreakTarget(stats.streak)

  // ====== نسخة compact (تُستخدم في الصفحة الرئيسية) ======
  // ========== النسخة الكاملة المطوّرة ==========
  const [enabledWidgets, setEnabledWidgets] = React.useState<Set<WidgetId>>(new Set(DEFAULT_WIDGETS))
  const [showSettings, setShowSettings] = React.useState(false)
  useBackStep(showSettings, () => setShowSettings(false))

  React.useEffect(() => {
    setEnabledWidgets(loadWidgetPrefs())
  }, [])

  if (compact) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="shadow card-hover h-full bg-card border border-border rounded-xl overflow-hidden">
          <div className="gradient-bg" style={{ height: "4px" }}></div>
          <div className="p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">أذكار اليوم</p>
                <h3 className="text-lg mb-0 font-bold gradient-text">{stats.todayDhikr}</h3>
              </div>
              <i className="fas fa-calendar-day text-4xl text-muted-foreground"></i>
            </div>
          </div>
        </div>

        <div className="shadow card-hover h-full bg-card border border-border rounded-xl overflow-hidden">
          <div style={{ height: "4px", background: "var(--action)" }}></div>
          <div className="p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">هذا الأسبوع</p>
                <h3 className="text-lg mb-0 font-bold text-[hsl(var(--primary))]">{stats.weeklyDhikr}</h3>
              </div>
              <i className="fas fa-calendar-week text-4xl text-muted-foreground"></i>
            </div>
          </div>
        </div>

        <div className="shadow card-hover h-full bg-card border border-border rounded-xl overflow-hidden">
          <div style={{ height: "4px", background: "var(--action)" }}></div>
          <div className="p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">هذا الشهر</p>
                <h3 className="text-lg mb-0 font-bold text-[hsl(var(--primary))]">{stats.monthlyDhikr}</h3>
              </div>
              <i className="fas fa-calendar-alt text-4xl text-muted-foreground"></i>
            </div>
          </div>
        </div>

        <div className="shadow card-hover h-full bg-card border border-border rounded-xl overflow-hidden">
          <div style={{ height: "4px", background: "var(--ink)" }}></div>
          <div className="p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">متتالية</p>
                <h3 className="text-lg mb-0 font-bold text-[hsl(var(--primary))]">{stats.streak} يوم</h3>
              </div>
              <i className="fas fa-fire text-4xl text-muted-foreground"></i>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const toggleWidget = (id: WidgetId) => {
    setEnabledWidgets((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      saveWidgetPrefs(next)
      return next
    })
  }

  const isVisible = (id: WidgetId) => enabledWidgets.has(id)

  return (
    <div className={ed.edition+" "+ui.dashboard}>
<header className={ed.hero}>
<div className={ed.kicker}><CalendarDays size={17}/> {new Date().toLocaleDateString("ar-EG",{weekday:"long",day:"numeric",month:"long"})}</div>
<div className="flex items-center justify-between gap-2"><h2>نشاطي</h2>
<button type="button" aria-expanded={showSettings} aria-label="تخصيص" onClick={()=>setShowSettings(!showSettings)} className={ui.soft}><Settings2 size={17}/> تخصيص</button></div>
<p>النشاط خلال آخر ٧ أيام · {weekData.filter(day=>day.value>0).length} من ٧</p>
</header>
      {/* لوحة الإعدادات */}
      {showSettings && (
        <div className="shadow-lg bg-card border border-border rounded-xl p-4">
          <h4 className="text-sm font-bold mb-3 flex items-center gap-2">
            <i className="fas fa-sliders-h text-primary" />
            تخصيص الأقسام الظاهرة
          </h4>
          <div className="flex flex-col gap-2">
            {WIDGETS.map((w) => (
              <label
                key={w.id}
                className="flex items-center justify-between gap-3 cursor-pointer rounded-lg p-2 hover:bg-muted/50 transition-colors"
              >
                <span className="flex items-center gap-2 text-sm">
                  <i className={`fas ${w.icon} text-muted-foreground`} />
                  {w.label}
                </span>
                <button
                  type="button"
                  role="switch" aria-label={w.label}
                  aria-checked={isVisible(w.id)}
                  onClick={() => toggleWidget(w.id)}
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors ${isVisible(w.id) ? "bg-[var(--action)]" : "bg-muted"}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${isVisible(w.id) ? "-translate-x-4" : "translate-x-0"}`}
                  />
                </button>
              </label>
            ))}
          </div>
        </div>
      )}

      {isVisible("row1")&&<div className={ui.metrics}>
{[
 {label:"ذِكر اليوم",value:stats.todayDhikr,Icon:Sparkles},
 {label:"أقسام الأذكار",value:stats.adhkarRead+" / 3",Icon:CalendarDays},
 {label:"السور المكتملة",value:stats.surahsCompleted+" / 114",Icon:BookOpen},
 {label:"أيام متتالية",value:stats.streak,Icon:Flame}
].map(({label,value,Icon})=><article className={ed.card} key={label}><span className={ed.icon}><Icon size={20}/></span><bdi>{value}</bdi><span>{label}</span></article>)}
</div>}
{isVisible("row2")&&<div className={ui.totals}>
<div><b>{stats.weeklyDhikr}</b>آخر ٧ أيام</div>
<div><b>{stats.monthlyDhikr}</b>هذا الشهر</div>
<div><b>{Math.round(stats.weeklyDhikr/7)}</b>المتوسط اليومي</div>
</div>}
      {/* === إنجازات الاستمرار === */}
      {isVisible("streak_achievements") && (
      <div className="border bg-card rounded-3xl overflow-hidden">
        <div className="p-4 md:p-5">
          <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="text-lg font-bold text-foreground mb-1 flex items-center gap-2">
                <i className="fas fa-fire" />
                إنجازات الاستمرار
              </h3>
              <p className="mb-0 text-sm text-muted-foreground">
                {stats.streak > 0
                  ? `أنت مستمر منذ ${stats.streak} يوم.`
                  : "ابدأ اليوم ليظهر تقدمك المتتالي هنا."}
              </p>
            </div>
            <div className="rounded-full bg-[var(--tint)] px-4 py-2 text-sm font-bold text-[hsl(var(--primary))]">
              {nextStreakTarget
                ? `الهدف القادم: ${nextStreakTarget} أيام`
                : "حققت كل أهداف الاستمرار"}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {STREAK_MILESTONES.map((target) => {
              const achieved = stats.streak >= target
              const progress = Math.min((stats.streak / target) * 100, 100)

              return (
                <div
                  key={target}
                  className={`rounded-xl border p-3 transition-colors ${achieved
                    ? "border-emerald-500/30 bg-emerald-500/10"
                    : "border-border bg-muted/40"
                    }`}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className={`text-sm font-bold ${achieved ? "text-[hsl(var(--primary))]" : ""}`}>
                      {target} أيام
                    </span>
                    <i className={`fas ${achieved ? "fa-check-circle text-emerald-500" : "fa-circle text-muted-foreground"} text-sm`} />
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-background">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${progress}%`,
                        background: achieved
                          ? "var(--action)"
                          : "var(--ink)",
                      }}
                    />
                  </div>
                  <p className="mt-2 mb-0 text-xs text-muted-foreground">
                    {achieved ? "مكتمل" : `باقي ${target - stats.streak} يوم`}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </div>
      )}

      {/* === التقرير الأسبوعي === */}
      {isVisible("weekly_report") && (
      <div className="w-full">
        <div className="border bg-card rounded-3xl overflow-hidden">
          <div className="p-4 md:p-6">
            <div className="flex items-center justify-between flex-wrap gap-2 mb-6">
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                <i className="fas fa-chart-bar"></i>
                التقرير الأسبوعي
              </h3>
              <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
                إجمالي: {stats.weeklyDhikr} تسبيحة
              </span>
            </div>

            <div className={ui.chart}>
{weekData.map(({day,value},i)=><div key={day} data-today={i===6}>
<b>{value}</b><div><span style={{height:100*value/maxValue+"%"}}/></div><small>{day}</small></div>)}
</div>
            {/* شريط التقدم الأسبوعي */}
            <div className="mt-6">
              <div className="flex justify-between text-xs text-muted-foreground mb-2">
                <span>تقدم الأسبوع</span>
                <span>{Math.min(Math.round((stats.weeklyDhikr / 100) * 100), 100)}%</span>
              </div>
              <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min((stats.weeklyDhikr / 100) * 100, 100)}%`,
                    background: "var(--action)",
                  }}
                />
              </div>
              <p className="text-xs text-muted-foreground mt-2 text-center">
                الهدف: 100 تسبيحة أسبوعياً
              </p>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* === ملخص الحالة === */}
      {isVisible("summary") && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="border bg-card rounded-3xl overflow-hidden p-4">
          <h4 className="text-sm font-bold mb-3 flex items-center gap-2">
            <i className="fas fa-check-circle text-emerald-500" />
            إنجازات اليوم
          </h4>
          <ul className="space-y-2 mb-0 list-none">
            <li className="flex items-center gap-2 text-sm">
              <i className={`fas ${stats.adhkarRead > 0 ? "fa-check-circle text-emerald-500" : "fa-circle text-muted-foreground"} text-xs`} />
              <span className={stats.adhkarRead > 0 ? "" : "text-muted-foreground"}>
                قراءة الأذكار ({stats.adhkarRead}/3)
              </span>
            </li>
            <li className="flex items-center gap-2 text-sm">
              <i className={`fas ${stats.todayDhikr > 0 ? "fa-check-circle text-emerald-500" : "fa-circle text-muted-foreground"} text-xs`} />
              <span className={stats.todayDhikr > 0 ? "" : "text-muted-foreground"}>
                التسبيح ({stats.todayDhikr} تسبيحة)
              </span>
            </li>
            <li className="flex items-center gap-2 text-sm">
              <i className={`fas ${stats.streak > 0 ? "fa-check-circle text-emerald-500" : "fa-circle text-muted-foreground"} text-xs`} />
              <span className={stats.streak > 0 ? "" : "text-muted-foreground"}>
                استمرار {stats.streak > 0 ? `${stats.streak} يوم متتالي` : "لم تبدأ بعد"}
              </span>
            </li>
          </ul>
        </div>

        <div className="border bg-card rounded-3xl overflow-hidden p-4">
          <h4 className="text-sm font-bold mb-3 flex items-center gap-2">
            <i className="fas fa-trophy text-[hsl(var(--primary))]" />
            السور المختومة
          </h4>
          <div className="text-center py-2">
            <div className="text-4xl font-bold" style={{ color: "var(--gilt)" }}>
              {stats.surahsCompleted}
            </div>
            <p className="text-sm text-muted-foreground mb-3">من 114 سورة</p>
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min((stats.surahsCompleted / 114) * 100, 100)}%`,
                  background: "var(--action)",
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {stats.surahsCompleted >= 114
                ? "🎉 ماشاء الله! ختمت القرآن كاملاً"
                : `${114 - stats.surahsCompleted} سورة متبقية`}
            </p>
          </div>
        </div>
      </div>
      )}
    </div>
  )
}
