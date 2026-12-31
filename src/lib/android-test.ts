// The Android project owns the Capacitor dependencies. Web builds use no native plugins.
type Permission = { display: string }
type Notice = {
  id: number
  title: string
  body: string
  channelId?: string
  smallIcon?: string
  largeIcon?: string
  extra: { url: string }
  schedule?: { on: { hour: number; minute: number }; allowWhileIdle: boolean }
}
type LocalNotifications = {
  checkPermissions(): Promise<Permission>
  requestPermissions(): Promise<Permission>
  schedule(options: { notifications: Notice[] }): Promise<unknown>
  cancel(options: { notifications: { id: number }[] }): Promise<unknown>
  addListener(event: "localNotificationReceived", cb: (notice: Notice) => void): { remove(): void }
  addListener(event: "localNotificationActionPerformed", cb: (event: {notification: Notice}) => void): { remove(): void }
}
type NativeWindow = Window & {
  Capacitor?: { getPlatform(): string; Plugins: { LocalNotifications: LocalNotifications } }
}

export function isAndroidTest() {
  return typeof window !== "undefined" && document.documentElement.dataset.pushEnv === "testing" &&
    (window as NativeWindow).Capacitor?.getPlatform() === "android"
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

const routes = ["/?view=adhkar-list&id=morning", "/?view=adhkar-list&id=evening", "/?view=khatma", "/?view=calendar"]

export function listenForReminder() {
  const handle = plugin().addListener("localNotificationActionPerformed", ({ notification }) => {
    const url = notification.extra?.url
    if (routes.includes(url)) window.location.assign(url)
  })
  return () => { void handle.remove() }
}

export function listenForDailyNotice(show: (title: string) => void) {
  if (!isAndroidTest()) return
  const handle = plugin().addListener("localNotificationReceived", notice => {
    if (document.visibilityState !== "visible" || ![701, 702, 703, 704].includes(Number(notice?.id))) return
    if (notice.title) show(notice.title.replace(/^TEST · /, ""))
  })
  return () => { void handle.remove() }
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
    daily.push({ id, ...(index < 2 ? { channelId: "adhkar_daily_v1" } : {}), smallIcon: "ic_listening", largeIcon: "test_mark", title,
      body: ["اقرأ أذكار الصباح.", "اقرأ أذكار المساء.", "تابع وردك من حيث توقّفت."][index],
      extra: { url: routes[index] }, schedule: { on: { hour, minute }, allowWhileIdle: true } })
  }
  add(0, adhkar.enabled, adhkar.morning, "حان وقت أذكار الصباح")
  add(1, adhkar.enabled, adhkar.evening, "حان وقت أذكار المساء")
  add(2, khatma.enabled, khatma.time, "حان موعد وردك القرآني")
  queue = queue.catch(() => {}).then(async () => {
    if (cancel.length) await plugin().cancel({ notifications: cancel })
    if (daily.length) {
      if (await reminderPermission() !== "granted") throw new Error("Notification permission required")
      await plugin().schedule({ notifications: daily })
    }
  })
  return queue.then(() => ({ synced: true, active: daily.length > 0 }), () => ({ synced: false, active: false }))
}

export async function testAndroidReminder(options?: { title?: string; body?: string; targetUrl?: string }) {
  try {
    if (await reminderPermission() !== "granted") return false
    await plugin().schedule({ notifications: [{ id: 704, smallIcon: "ic_listening", largeIcon: "test_mark", title: options?.title || "طمأنينة",
      body: options?.body || "تذكيراتك في طمأنينة", extra: { url: options?.targetUrl || routes[0] } }] })
    return true
  } catch {
    return false
  }
}

export function optionalAsset(path: string) {
  return isAndroidTest() ? "https://tmanina-test.pages.dev" + path : path
}
