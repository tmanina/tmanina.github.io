// The Android project owns the Capacitor dependencies. Web builds use no native plugins.
type Permission = { display: string }
type Notice = {
  id: number
  title: string
  body: string
  extra: { url: string }
  schedule?: { on: { hour: number; minute: number }; allowWhileIdle: boolean }
}
type LocalNotifications = {
  checkPermissions(): Promise<Permission>
  requestPermissions(): Promise<Permission>
  schedule(options: { notifications: Notice[] }): Promise<unknown>
  cancel(options: { notifications: { id: number }[] }): Promise<unknown>
  addListener(event: string, cb: (event: {notification: Notice}) => void): { remove(): void }
}
type OverlayPlugin = {
  overlayPermission(options: { request: boolean }): Promise<{ granted: boolean }>
  previewOverlay(options: { morning: boolean }): Promise<void>
  adhkarTimes(options: { morning: number; evening: number }): Promise<void>
  addListener(event: "openAdhkar", listener: (payload: { period: string }) => void): { remove(): void } | Promise<{ remove(): void }>
}
type NativeWindow = Window & {
  Capacitor?: { getPlatform(): string; Plugins: { LocalNotifications: LocalNotifications; PrayerAlarms?: OverlayPlugin } }
}

export function isAndroidTest() {
  return typeof window !== "undefined" && document.documentElement.dataset.pushEnv === "testing" &&
    (window as NativeWindow).Capacitor?.getPlatform() === "android"
}

function overlays() {
  return isAndroidTest() ? (window as NativeWindow).Capacitor?.Plugins.PrayerAlarms : undefined
}

const overlayKey = "tmanina_test_adhkar_overlay"
export function overlayEnabled() {
  try { return isAndroidTest() && window.localStorage.getItem(overlayKey) === "1" }
  catch { return false }
}

export function setOverlayEnabled(enabled: boolean) {
  window.localStorage.setItem(overlayKey, enabled ? "1" : "0")
}

export async function overlayPermission(request = false) {
  return Boolean((await overlays()?.overlayPermission?.({ request }))?.granted)
}

export async function previewOverlay(morning: boolean) {
  const plugin = overlays()
  if (!plugin) throw new Error("Overlay unavailable")
  await plugin.previewOverlay({ morning })
}

function plugin() {
  return (window as NativeWindow).Capacitor!.Plugins.LocalNotifications
}

export async function reminderPermission(request = false): Promise<NotificationPermission | "unsupported"> {
  if (!isAndroidTest()) {
    if (typeof Notification === "undefined") return "unsupported"
    return request ? Notification.requestPermission() : Notification.permission
  }
  try {
    const { display } = await (request ? plugin().requestPermissions() : plugin().checkPermissions())
    return display === "granted" || display === "denied" ? display : "default"
  } catch {
    return "unsupported"
  }
}

const routes = ["/?view=adhkar-list&id=morning", "/?view=adhkar-list&id=evening", "/?view=khatma"]

export function listenForReminder() {
  const handle = plugin().addListener("localNotificationActionPerformed", ({ notification }) => {
    const url = notification.extra?.url
    if (routes.includes(url)) window.location.assign(url)
  })
  const floating = overlays()?.addListener?.("openAdhkar", ({ period }) => {
    if (period === "morning" || period === "evening") window.location.assign(routes[period === "morning" ? 0 : 1])
  })
  return () => {
    void handle.remove()
    if (floating) void Promise.resolve(floating).then(listener => listener.remove())
  }
}

let queue = Promise.resolve()
export function scheduleAndroid(adhkar: {enabled: boolean; morning: string; evening: string},
  khatma: {enabled: boolean; time: string}) {
  const daily: Notice[] = []
  const cancel: {id: number}[] = []
  function add(index: number, enabled: boolean, time: string, title: string) {
    const id = 701 + index
    if (!enabled || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      cancel.push({ id })
      return
    }
    const [hour, minute] = time.split(":").map(Number)
    daily.push({ id, title: "TEST · " + title, body: "افتح طمأنينة لقراءة وردك اليومي.",
      extra: { url: routes[index] }, schedule: { on: { hour, minute }, allowWhileIdle: true } })
  }
  add(0, adhkar.enabled, adhkar.morning, "حان وقت أذكار الصباح")
  add(1, adhkar.enabled, adhkar.evening, "حان وقت أذكار المساء")
  add(2, khatma.enabled, khatma.time, "حان موعد وردك القرآني")
  queue = queue.catch(() => {}).then(async () => {
    const bubble = overlays()
    const enabled = overlayEnabled() && adhkar.enabled
    const minutes = (index: number) => {
      const on = daily.find(item => item.id === 701 + index)?.schedule?.on
      return enabled && on ? on.hour * 60 + on.minute : -1
    }
    if (bubble?.adhkarTimes) {
      await bubble.adhkarTimes({ morning: minutes(0), evening: minutes(1) }).catch(() => {
        // An unavailable overlay must not prevent ordinary notifications.
      })
    }
    if (cancel.length) await plugin().cancel({ notifications: cancel })
    if (daily.length) {
      if (await reminderPermission() !== "granted") throw new Error("Notification permission required")
      await plugin().schedule({ notifications: daily })
    }
  })
  return queue.then(() => ({ synced: true, active: daily.length > 0 }), () => ({ synced: false, active: false }))
}

export async function testAndroidReminder(options?: { title?: string; targetUrl?: string }) {
  try {
    if (await reminderPermission() !== "granted") return false
    await plugin().schedule({ notifications: [{ id: 704, title: "TEST · " + (options?.title || "طمأنينة"),
      body: "إشعار محلي من طمأنينة يعمل دون اتصال بالإنترنت.", extra: { url: options?.targetUrl || routes[0] } }] })
    return true
  } catch {
    return false
  }
}

export function optionalAsset(path: string) {
  return isAndroidTest() ? "https://tmanina-test.pages.dev" + path : path
}
