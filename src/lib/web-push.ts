"use client"

import { isAndroidTest, scheduleAndroid, testAndroidReminder } from "@/lib/android-test"
import { webExtras } from "@/lib/test-reminders"
import { loadKhatmaState, getPlanDisplayName } from "@/lib/khatma"
import { resolvePushTarget } from "@/lib/push-target"
import testPush from "../../workers/tmanina-push-test/public.json"

function getPushTarget() {
  const build = document.documentElement.dataset.pushEnv
  if (build !== "testing" && build !== "production") return null
  return resolvePushTarget(window.location.origin, build === "testing", testPush.publicKey)
}

const ADHKAR_STORAGE_KEY = "adhkar_reminder_settings"

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const rawData = window.atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const outputArray = new Uint8Array(buffer)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

function readAdhkarSettings(): { enabled: boolean; morning: string; evening: string } {
  try {
    const raw = window.localStorage.getItem(ADHKAR_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return {
      enabled: Boolean(parsed?.enabled),
      morning: typeof parsed?.morning === "string" ? parsed.morning : "07:00",
      evening: typeof parsed?.evening === "string" ? parsed.evening : "18:00",
    }
  } catch {
    return { enabled: false, morning: "07:00", evening: "18:00" }
  }
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    typeof Notification !== "undefined"
  )
}

type Target = NonNullable<ReturnType<typeof getPushTarget>>

// The test origin may still have a subscription bound to the old shared key.
// Never forward that subscription to either server or rotate a production subscription.
async function prepareSubscription(target: Target, create: boolean): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.ready
  let sub = await registration.pushManager.getSubscription()
  const key = urlBase64ToUint8Array(target.publicKey)
  if (sub && target.publicKey === testPush.publicKey) {
    const previous = sub.options.applicationServerKey
    if (!previous) return null
    const bytes = new Uint8Array(previous)
    if (bytes.length !== key.length || !key.every((byte, i) => byte === bytes[i])) {
      if (!(await sub.unsubscribe())) return null
      sub = null
    }
  }
  if (!sub && create) {
    sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  }
  return sub
}

// Browser registration and push permission services can stall indefinitely.
function bounded<T>(operation: Promise<T>, fallback: T, timeout: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const expiry = new Promise<T>(resolve => {
    timer = setTimeout(() => resolve(fallback), timeout)
  })
  return Promise.race([operation, expiry]).finally(() => clearTimeout(timer))
}

let pending: Promise<PushSubscription | null> | undefined
function getOrCreatePushSubscription(target: Target) {
  // Home and reminder components can start simultaneously.
  pending ??= bounded(prepareSubscription(target, true), null, 10000).catch(() => null).finally(() => { pending = undefined })
  return pending
}

/**
 * Sync both Adhkar (morning/evening) and Khatma daily reminder schedules
 * to the Cloudflare Push Worker so notifications arrive even when the app is closed.
 */
export async function syncPushRemindersWithServer(): Promise<{ synced: boolean; active: boolean }> {
  if (isAndroidTest()) return scheduleAndroid(readAdhkarSettings(), loadKhatmaState().reminder)
  if (!isWebPushSupported()) return { synced: false, active: false }

  const target = getPushTarget()
  if (!target) return { synced: false, active: false }

  const adhkar = readAdhkarSettings()
  const khatmaState = loadKhatmaState()
  const khatma = {
    enabled: Boolean(khatmaState.reminder.enabled),
    time: khatmaState.reminder.time,
    planName: getPlanDisplayName(khatmaState.planId, khatmaState.customDays),
  }

  const extra = document.documentElement.dataset.pushEnv === "testing" ? webExtras() : undefined
  const anyEnabled = adhkar.enabled || khatma.enabled || Boolean(extra?.night || extra?.salawat || extra?.prayers.length)

  if (Notification.permission !== "granted" || !anyEnabled) {
    try {
      const existing = await prepareSubscription(target, false)
      if (existing) {
        const response = await fetch(`${target.url}/unsubscribe`, {
          method: "POST",
          redirect: "error",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        })
        return { synced: response.ok, active: false }
      }
    } catch {
      return { synced: false, active: false }
    }
    return { synced: true, active: false }
  }

  const subscription = await getOrCreatePushSubscription(target)
  if (!subscription) return { synced: false, active: false }

  try {
    const res = await fetch(`${target.url}/subscribe`, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        timezoneOffset: new Date().getTimezoneOffset(),
        adhkar,
        khatma,
        extra,
      }),
    })
    return { synced: res.ok, active: res.ok }
  } catch {
    return { synced: false, active: false }
  }
}

/**
 * Trigger a REAL server-sent encrypted Web Push via Cloudflare Worker
 * to verify closed-app / background notification delivery on this device.
 */
export async function sendServerTestPush(options?: {
  title?: string
  body?: string
  targetUrl?: string
}): Promise<boolean> {
  if (isAndroidTest()) return testAndroidReminder(options)
  if (!isWebPushSupported() || Notification.permission !== "granted") return false
  const target = getPushTarget()
  if (!target) return false
  const subscription = await getOrCreatePushSubscription(target)
  if (!subscription) return false
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)
  try {
    const res = await fetch(`${target.url}/test`, {
      signal: controller.signal,
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        title: options?.title,
        body: options?.body,
        targetUrl: options?.targetUrl,
      }),
    })
    return res.ok
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}
