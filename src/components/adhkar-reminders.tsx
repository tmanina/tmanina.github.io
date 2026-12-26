"use client"

import * as React from "react"
import { BellRing, CheckCircle2, Moon, Send, ShieldCheck, Sun } from "lucide-react"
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

function showReminder(title: string, body: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return
  new Notification(title, {
    body,
    icon: "/icon-192x192.png",
    badge: "/icon-192x192.png",
  })
}

export function AdhkarReminders({ sectionRef }: { sectionRef?: React.Ref<HTMLElement> }) {
  const [settings, setSettings] = React.useState<ReminderSettings>(() => loadSettings())
  const [permission, setPermission] = React.useState<NotificationPermission | "unsupported">("default")
  const [sendingTest, setSendingTest] = React.useState(false)
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)

  React.useEffect(() => {
    setPermission(typeof Notification === "undefined" ? "unsupported" : Notification.permission)
  }, [])

  // Save + schedule via SW & background Cloudflare Web Push whenever settings change
  React.useEffect(() => {
    saveSettings(settings)
    scheduleViaSW(settings)
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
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
    if (typeof Notification === "undefined") {
      setPermission("unsupported")
      setToast({ message: "متصفحك لا يدعم التنبيهات.", variant: "warning" })
      return
    }

    const result = await Notification.requestPermission()
    setPermission(result)

    if (result === "granted") {
      const newSettings = { ...settings, enabled: true, lastChecked: Date.now() }
      setSettings(newSettings)
      saveSettings(newSettings)
      scheduleViaSW(newSettings)
      const pushRes = await syncPushRemindersWithServer()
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
      if (!ok) {
        showReminder("تذكير أذكار طمأنينة", "تم إرسال إشعار محلي تجريبي.")
      }
      setToast({
        message: ok ? "تم إرسال إشعار خلفية حقيقي لجهازك ✓" : "تم إرسال إشعار محلي تجريبي.",
        variant: "success",
      })
    } finally {
      setSendingTest(false)
    }
  }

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
            <h3 className="m-0 truncate text-base font-extrabold text-[hsl(var(--foreground))]">
              تذكير الأذكار
            </h3>
            <p className="m-0 mt-0.5 truncate text-xs font-semibold text-[hsl(var(--muted-foreground))]">
              {settings.enabled
                ? "إشعارات يومية تلقائية للصباح والمساء"
                : "فعّل التذكير ليصلك تنبيه وردك اليومي"}
            </p>
          </div>
        </div>

        {/* Premium Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          onClick={toggleEnabled}
          aria-label={settings.enabled ? "تعطيل التذكير" : "تفعيل التذكير"}
          className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-300 ${
            settings.enabled
              ? "bg-[var(--action)] dark:bg-[hsl(var(--primary))]"
              : "bg-[hsl(var(--muted-foreground)/0.35)]"
          }`}
          style={{ width: "52px" }}
        >
          <span
            className={`block size-5 rounded-full bg-white shadow-md transition-transform duration-300 ${
              settings.enabled ? "-translate-x-6" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {/* Body */}
      <div className="space-y-4 p-4 sm:p-5">
        {/* Live Status Pill + Test Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--background))]/70 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-bold">
            <span
              className={`size-2 rounded-full ${
                settings.enabled
                  ? "bg-emerald-500 animate-pulse"
                  : "bg-[hsl(var(--muted-foreground)/0.5)]"
              }`}
            />
            <span className={settings.enabled ? "text-[hsl(var(--primary))]" : "text-[hsl(var(--muted-foreground))]"}>
              {settings.enabled ? "التذكير مفعّل (يعمل في الخلفية)" : "التذكير متوقف حالياً"}
            </span>
          </div>

          {settings.enabled && permission === "granted" && (
            <button
              type="button"
              disabled={sendingTest}
              onClick={handleTestNotification}
              className="inline-flex items-center gap-1.5 rounded-full border border-[hsl(var(--primary)/0.35)] bg-[var(--tint)] px-3 py-1 text-xs font-extrabold text-[var(--ink)] transition hover:bg-[var(--action)] hover:text-white active:scale-95 disabled:opacity-60 dark:bg-[hsl(var(--primary)/0.18)] dark:text-[hsl(var(--primary))] dark:hover:bg-[hsl(var(--primary))] dark:hover:text-[#1c1608]"
            >
              <Send className="size-3" aria-hidden="true" />
              <span>{sendingTest ? "جارٍ الإرسال..." : "تجربة الإشعار"}</span>
            </button>
          )}
        </div>

        {/* Morning & Evening Time Pickers */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="group flex items-center gap-3 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] p-3.5 transition focus-within:border-[hsl(var(--primary))] focus-within:ring-2 focus-within:ring-[hsl(var(--primary)/0.18)]">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Sun className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-[hsl(var(--muted-foreground))]">
                أذكار الصباح
              </span>
              <input
                type="time"
                value={settings.morning}
                onChange={(e) => updateTime("morning", e.target.value)}
                aria-label="وقت تذكير أذكار الصباح"
                className="mt-0.5 w-full cursor-pointer border-0 bg-transparent p-0 font-mono text-base font-extrabold text-[hsl(var(--foreground))] outline-none"
                dir="ltr"
              />
            </div>
          </label>

          <label className="group flex items-center gap-3 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] p-3.5 transition focus-within:border-[hsl(var(--primary))] focus-within:ring-2 focus-within:ring-[hsl(var(--primary)/0.18)]">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--tint)] text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))]">
              <Moon className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-[hsl(var(--muted-foreground))]">
                أذكار المساء
              </span>
              <input
                type="time"
                value={settings.evening}
                onChange={(e) => updateTime("evening", e.target.value)}
                aria-label="وقت تذكير أذكار المساء"
                className="mt-0.5 w-full cursor-pointer border-0 bg-transparent p-0 font-mono text-base font-extrabold text-[hsl(var(--foreground))] outline-none"
                dir="ltr"
              />
            </div>
          </label>
        </div>

        {/* Helpful Note / Unsupported Warning */}
        {permission === "unsupported" ? (
          <p className="m-0 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-center text-xs font-bold text-rose-600 dark:text-rose-400">
            متصفحك الحالي لا يدعم إشعارات التنبيه.
          </p>
        ) : (
          <p className="m-0 flex items-center gap-2 text-xs text-[hsl(var(--muted-foreground))]">
            {settings.enabled ? (
              <CheckCircle2 className="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
            ) : (
              <ShieldCheck className="size-4 shrink-0 text-[hsl(var(--primary))]" aria-hidden="true" />
            )}
            <span>
              يتم حفظ أوقاتك على جهازك ومزامنتها لإرسال التذكير في موعده حتى والتطبيق مغلق.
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
