"use client"

import { loadKhatmaState, getPlanDisplayName } from "@/lib/khatma"

// Public Cloudflare Worker endpoint & public VAPID applicationServerKey (no secrets here!)
export const PUSH_WORKER_URL = "https://tmanina-push.cheer-icky-runner.workers.dev"
export const VAPID_PUBLIC_KEY =
  "BCQW9uloU7vn3jXk5oPb6dJN8EjSVlsvEeRk-Cf4C49bWAfzbYg4qCyaSKNb71_WeYCF1NWGqveaaRFENKdir48"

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

async function getOrCreatePushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported() || Notification.permission !== "granted") return null
  try {
    const registration = await navigator.serviceWorker.ready
    let sub = await registration.pushManager.getSubscription()
    if (!sub) {
      sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      })
    }
    return sub
  } catch {
    return null
  }
}

/**
 * Sync both Adhkar (morning/evening) and Khatma daily reminder schedules
 * to the Cloudflare Push Worker so notifications arrive even when the app is closed.
 */
export async function syncPushRemindersWithServer(): Promise<{ synced: boolean; active: boolean }> {
  if (!isWebPushSupported()) return { synced: false, active: false }

  const adhkar = readAdhkarSettings()
  const khatmaState = loadKhatmaState()
  const khatma = {
    enabled: Boolean(khatmaState.reminder.enabled),
    time: khatmaState.reminder.time,
    planName: getPlanDisplayName(khatmaState.planId, khatmaState.customDays),
  }

  const anyEnabled = adhkar.enabled || khatma.enabled

  if (Notification.permission !== "granted" || !anyEnabled) {
    try {
      const registration = await navigator.serviceWorker.ready
      const existing = await registration.pushManager.getSubscription()
      if (existing) {
        await fetch(`${PUSH_WORKER_URL}/unsubscribe`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        }).catch(() => {})
      }
    } catch {
      // ignore cleanup errors
    }
    return { synced: true, active: false }
  }

  const subscription = await getOrCreatePushSubscription()
  if (!subscription) return { synced: false, active: false }

  try {
    const res = await fetch(`${PUSH_WORKER_URL}/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        timezoneOffset: new Date().getTimezoneOffset(),
        adhkar,
        khatma,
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
  const subscription = await getOrCreatePushSubscription()
  if (!subscription) return false
  try {
    const res = await fetch(`${PUSH_WORKER_URL}/test`, {
      method: "POST",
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
  }
}
