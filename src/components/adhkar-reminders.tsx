"use client"

import { isAndroidTest, reminderPermission, overlayEnabled, overlayPermission, previewOverlay, setOverlayEnabled } from "@/lib/android-test"
import * as React from "react"
import { PanelsTopLeft, BellRing, CheckCircle2, Moon, Send, ShieldCheck, Sun } from "lucide-react"
import { FloatingToast } from "@/components/floating-toast"
import type { ToastVariant } from "@/components/floating-toast"
import { sendServerTestPush, syncPushRemindersWithServer } from "@/lib/web-push"

interface ReminderSettings {
  enabled: boolean
  morning: string
  evening: string
  lastChecked: number
}

const REMINDER_STORAGE_KEY = "adhkar_reminder_settings"
const defaultSettings: ReminderSettings = {
  enabled: false,
  morning: "07:00",
  evening: "18:00",
  lastChecked: 0,
}

function loadSettings(): ReminderSettings {
  if (typeof window === "undefined") return defaultSettings

  try {
    const raw = window.localStorage.getItem(REMINDER_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return {
      enabled: Boolean(parsed?.enabled),
      morning: typeof parsed?.morning === "string" ? parsed.morning : defaultSettings.morning,
      evening: typeof parsed?.evening === "string" ? parsed.evening : defaultSettings.evening,
      lastChecked: typeof parsed?.lastChecked === "number" ? parsed.lastChecked : 0,
    }
  } catch {
    return defaultSettings
  }
}

function saveSettings(settings: ReminderSettings) {
  try {
    window.localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // ignore
  }
}

function scheduleViaSW(settings: ReminderSettings) {
  if (!navigator.serviceWorker?.controller) return
  navigator.serviceWorker.controller.postMessage({
    type: settings.enabled ? "SCHEDULE_ADHKAR" : "CANCEL_ADHKAR",
    morning: settings.morning,
    evening: settings.evening,
    enabled: settings.enabled,
  })
}

function checkMissedViaSW(settings: ReminderSettings) {
  if (!navigator.serviceWorker?.controller) return
  navigator.serviceWorker.controller.postMessage({
    type: "CHECK_MISSED_ADHKAR",
    morning: settings.morning,
    evening: settings.evening,
    enabled: settings.enabled,
  })
}

async function showReminder(title: string, body: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return false
  const options = { body, icon: "/icon-192x192.png", badge: "/icon-192x192.png" }
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    if (registration?.active) await registration.showNotification(title, options)
    else new Notification(title, options)
    return true
  } catch {
    return false
  }
}

export function AdhkarReminders({ sectionRef }: { sectionRef?: React.Ref<HTMLElement> }) {
  const [settings, setSettings] = React.useState<ReminderSettings>(() => loadSettings())
  const [permission, setPermission] = React.useState<NotificationPermission | "unsupported">("default")
  const [floating, setFloating] = React.useState(overlayEnabled)
  const [overlayAllowed, setOverlayAllowed] = React.useState(false)
  const [overlayBusy, setOverlayBusy] = React.useState(false)
  const [sendingTest, setSendingTest] = React.useState(false)
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)

  React.useEffect(() => {
    function refresh() {
      void reminderPermission().then(setPermission)
      if (isAndroidTest()) void overlayPermission().then(setOverlayAllowed).catch(() => setOverlayAllowed(false))
    }
    refresh()
    window.addEventListener("focus", refresh)
    return () => window.removeEventListener("focus", refresh)
  }, [])

  // Save + schedule via SW & background Cloudflare Web Push whenever settings change
  React.useEffect(() => {
    saveSettings(settings)
    scheduleViaSW(settings)
    if (isAndroidTest() || (typeof Notification !== "undefined" && Notification.permission === "granted")) {
      void syncPushRemindersWithServer()
    }
  }, [settings])

  // Check missed notifications on app open
  React.useEffect(() => {
    if (!settings.enabled || permission !== "granted") return
    const now = Date.now()
    if (now - settings.lastChecked < 60 * 60 * 1000) return
    checkMissedViaSW(settings)
    setSettings((prev) => ({ ...prev, lastChecked: now }))
  }, [permission, settings.enabled])

  // Client-side fallback timers (work while page is open)
  React.useEffect(() => {
    if (!settings.enabled || permission !== "granted") return

    if (isAndroidTest()) return
    const timers: number[] = []
    const schedule = (kind: "morning" | "evening") => {
      const title = kind === "morning" ? "حان وقت أذكار الصباح" : "حان وقت أذكار المساء"
      const body = "افتح طمأنينة واقرأ وردك اليومي."
      const time = settings[kind]

      const run = () => {
        showReminder(title, body)
        timers.push(window.setTimeout(run, 24 * 60 * 60 * 1000))
      }

      const [hours, minutes] = time.split(":").map(Number)
      const now = new Date()
      const target = new Date(now)
      target.setHours(hours || 0, minutes || 0, 0, 0)
      if (target <= now) target.setDate(target.getDate() + 1)
      const delay = target.getTime() - now.getTime()

      timers.push(window.setTimeout(run, delay))
    }

    schedule("morning")
    schedule("evening")

    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [permission, settings])

  const requestPermission = async () => {
    if (!isAndroidTest() && typeof Notification === "undefined") {
      setPermission("unsupported")
      setToast({ message: "متصفحك لا يدعم التنبيهات.", variant: "warning" })
      return
    }

    const result = await reminderPermission(true)
    setPermission(result)

    if (result === "granted") {
      const newSettings = { ...settings, enabled: true, lastChecked: Date.now() }
      setSettings(newSettings)
      saveSettings(newSettings)
      scheduleViaSW(newSettings)
      const pushRes = await syncPushRemindersWithServer()
      if (isAndroidTest() && !pushRes.synced) {
        setToast({ message: "تعذّر حفظ الموعد على الجهاز. راجع إذن الإشعارات.", variant: "warning" })
        return
      }
      setToast({
        message: pushRes.active
          ? "تم تفعيل تذكير الأذكار في الخلفية حتى والتطبيق مغلق ✓"
          : "تم تفعيل تذكير الأذكار.",
        variant: "success",
      })
    } else {
      setToast({ message: "لم يتم منح إذن التنبيهات.", variant: "warning" })
    }
  }

  const toggleEnabled = () => {
    if (permission !== "granted") {
      void requestPermission()
      return
    }
    setSettings((prev) => ({ ...prev, enabled: !prev.enabled }))
  }

  const updateTime = (key: "morning" | "evening", value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }))
  }

  const handleTestNotification = async () => {
    if (sendingTest) return
    setSendingTest(true)
    try {
      const ok = await sendServerTestPush({
        title: "تذكير أذكار طمأنينة ☀️🌙",
        body: "إشعارات الخلفية لأذكار الصباح والمساء تعمل بنجاح حتى والتطبيق مغلق.",
        targetUrl: "/?view=adhkar-list&id=morning",
      })
      if (isAndroidTest()) {
        setToast({ message: ok ? "تم إرسال إشعار محلي على جهازك." : "راجع إذن الإشعارات في إعدادات الجهاز.", variant: ok ? "success" : "warning" })
      } else if (ok) {
        setToast({ message: "قبلت خدمة الإشعارات طلب الإرسال. راجع إشعارات جهازك.", variant: "success" })
      } else {
        setToast({ message: "تعذّر إرسال إشعار الخلفية. راجع الإنترنت وإذن الإشعارات ثم حاول تاني.", variant: "warning" })
        void showReminder("تذكير أذكار طمأنينة", "تجربة محلية فقط. لم يتأكد إرسال إشعار الخلفية.")
      }
    } finally {
      setSendingTest(false)
    }
  }

  async function toggleFloating() {
    setOverlayBusy(true)
    try {
      const next = !(floating && overlayAllowed)
      if (next && !await overlayPermission(true)) {
        setToast({ variant: "info", message: "لم يُمنح إذن الظهور. تظل إشعارات الأذكار العادية كما هي." })
        return
      }
      setOverlayAllowed(next)
      setOverlayEnabled(next)
      setFloating(next)
      const result = await syncPushRemindersWithServer()
      if (!result.synced) throw new Error("Schedule unavailable")
      setToast({ variant: "success", message: next ? "تم تفعيل أيقونة الأذكار العائمة" : "تم إيقاف الأيقونة العائمة" })
    } catch {
      setToast({ variant: "warning", message: "راجع إذن الظهور فوق التطبيقات وإشعارات طمأنينة في إعدادات الهاتف." })
    } finally { setOverlayBusy(false) }
  }

  const active = settings.enabled && permission === "granted"

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      dir="rtl"
      className="overflow-hidden rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-sm"
    >
      {/* Premium Header */}
      <div className="flex items-center justify-between gap-3 bg-gradient-to-l from-[var(--tint)] via-[var(--tint)]/55 to-transparent px-4 py-4 sm:px-5 dark:from-[hsl(var(--primary)/0.16)] dark:to-transparent">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-sm ring-1 ring-[hsl(var(--border))]">
            <BellRing size={21} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="m-0 text-lg font-extrabold text-[hsl(var(--foreground))]">
              تذكير الأذكار
            </h3>
            <p className="m-0 mt-0.5 text-sm font-semibold text-[hsl(var(--muted-foreground))]">
              {active ? "التذكير اليومي مفعّل" : "التذكير متوقف"}
            </p>
          </div>
        </div>

        {/* Premium Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={active}
          onClick={toggleEnabled}
          aria-label={active ? "تعطيل التذكير" : "تفعيل التذكير"}
          className={`relative inline-flex h-7 w-[52px] before:absolute before:-inset-y-2 before:inset-x-0 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-300 ${
            active
              ? "bg-[var(--action)] dark:bg-[hsl(var(--primary))]"
              : "bg-[hsl(var(--muted-foreground)/0.35)]"
          }`}
        >
          <span
            className={`block size-5 rounded-full bg-white shadow-md transition-transform duration-300 ${
              active ? "-translate-x-6" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {/* Body */}
      <div className="space-y-2 px-3 pb-4 pt-1 sm:px-5">
        <div className="divide-y divide-[hsl(var(--border))]">
          {(["morning", "evening"] as const).map(kind => {
            const morning = kind === "morning"
            const Icon = morning ? Sun : Moon
            const label = morning ? "أذكار الصباح" : "أذكار المساء"
            return (
              <label key={kind} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="flex items-center gap-2 text-sm font-bold">
                  <span className={`grid size-9 place-items-center rounded-xl ${morning
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                    : "bg-[var(--tint)] text-[hsl(var(--primary))]"}`}>
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  {label}
                </span>
                <input
                  type="time"
                  value={settings[kind]}
                  onChange={e => updateTime(kind, e.target.value)}
                  aria-label={`وقت تذكير ${label}`}
                  className="mr-auto h-11 min-w-0 max-w-full cursor-pointer rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-2 font-mono text-base font-bold text-[hsl(var(--foreground))] focus-visible:outline-[hsl(var(--primary))]"
                  dir="ltr"
                />
              </label>
            )
          })}
        </div>
        {active && (
          <button type="button" disabled={sendingTest} onClick={handleTestNotification}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--tint)] text-sm font-bold text-[hsl(var(--primary))] disabled:opacity-60">
            <Send size={16} aria-hidden="true" />
            {sendingTest ? "جارٍ الإرسال..." : "تجربة الإشعار"}
          </button>
        )}

        {isAndroidTest() && (
          <div className="rounded-2xl border border-border bg-[var(--tint)] px-3 py-2">
            <button type="button" role="switch" aria-checked={floating && overlayAllowed} aria-label="أيقونة الأذكار العائمة"
              className="flex min-h-12 w-full items-center gap-2 text-start text-sm font-bold"
              disabled={overlayBusy || (!active && !floating)} onClick={() => void toggleFloating()}>
              <PanelsTopLeft size={18} className="text-[hsl(var(--primary))]" />
              <span className="flex-1">أيقونة الأذكار العائمة</span>
              <span aria-hidden className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${floating && overlayAllowed
                ? "justify-end bg-[var(--action)] dark:bg-[#d9bc77]" : "bg-slate-400 dark:bg-neutral-600"}`}>
                <span className={`size-5 rounded-full bg-white shadow-sm ${floating && overlayAllowed ? "dark:bg-[#231a0c]" : ""}`} />
              </span>
            </button>
            <p className="text-sm leading-6 text-muted-foreground">
              {active ? "تظهر فوق التطبيقات عند موعد الأذكار والشاشة مفتوحة. اسمح بالظهور لطمأنينة TEST فقط إذا رغبت في ذلك." : "فعّل تذكير الأذكار أولًا لإظهار الاختصار وقت الصباح والمساء."}
            </p>
            {active && floating && overlayAllowed && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {[true, false].map(morning => <button key={String(morning)} type="button"
                  className="min-h-11 rounded-xl border border-border bg-card text-xs font-bold"
                  onClick={() => void previewOverlay(morning).catch(() => setToast({ message: "تعذّر عرض الأيقونة. راجع إذن الظهور.", variant: "warning" }))}>
                  {morning ? "معاينة الصباح" : "معاينة المساء"}
                </button>)}
              </div>
            )}
          </div>
        )}

        {/* Helpful Note / Unsupported Warning */}
        {permission === "unsupported" ? (
          <p className="m-0 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-center text-xs font-bold text-rose-600 dark:text-rose-400">
            متصفحك الحالي لا يدعم إشعارات التنبيه.
          </p>
        ) : (
          <p className="m-0 flex items-center gap-2 text-sm leading-6 text-[hsl(var(--muted-foreground))]">
            {active ? (
              <CheckCircle2 className="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
            ) : (
              <ShieldCheck className="size-4 shrink-0 text-[hsl(var(--primary))]" aria-hidden="true" />
            )}
            <span>
              {permission === "denied"
                ? "اسمح بالإشعارات من إعدادات المتصفح لتفعيل التذكير."
                : active ? (isAndroidTest() ? "تعمل التذكيرات على جهازك دون إنترنت." : "تحتاج إشعارات الخلفية إلى اتصال بالإنترنت.") : "اختر الموعدين وفعّل التذكير من أعلى البطاقة."}
            </span>
          </p>
        )}
      </div>

      <FloatingToast
        message={toast?.message || ""}
        variant={toast?.variant || "info"}
        isVisible={toast !== null}
        onClose={() => setToast(null)}
      />
    </section>
  )
}
