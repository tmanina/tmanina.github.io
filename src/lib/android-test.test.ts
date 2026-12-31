import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { listenForDailyNotice, optionalAsset, scheduleAndroid } from "./android-test"
import { sendServerTestPush, syncPushRemindersWithServer } from "./web-push"
import { MUSHAF_CACHE_NAME, removeAndroidMushaf } from "@/components/quran-reader/mushaf-cache"

const addListener = vi.fn()
const schedule = vi.fn()
const cancel = vi.fn()
const erase = vi.fn()
const fetchMock = vi.fn()

describe("Android TEST", () => {
  beforeEach(() => {
    document.documentElement.dataset.pushEnv = "testing"
    vi.stubGlobal("Capacitor", { getPlatform: () => "android", Plugins: { LocalNotifications: {
      checkPermissions: async () => ({ display: "granted" }), schedule, cancel, addListener,
    } } })
    vi.stubGlobal("caches", { delete: erase })
    vi.stubGlobal("fetch", fetchMock)
  })
  afterEach(() => {
    delete document.documentElement.dataset.pushEnv
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it("schedules daily reminders by local clock and cancels disabled slots", async () => {
    await scheduleAndroid({enabled:true, morning:"07:05", evening:"19:00"}, {enabled:false, time:"12:00"})
    expect(schedule.mock.calls[0][0].notifications[0]).toMatchObject({ channelId: "adhkar_daily_v1", smallIcon: "ic_listening", largeIcon: "test_mark" })
    expect(cancel).toHaveBeenCalledWith({notifications: [{id:703}]})
    expect(schedule.mock.calls[0][0].notifications.map((n: {schedule: {on: unknown}}) => n.schedule.on))
      .toEqual([{hour:7,minute:5},{hour:19,minute:0}])
  })

  it("uses the actual reminder and activation messages without a test label", async () => {
    await scheduleAndroid({enabled:true, morning:"07:05", evening:"19:00"}, {enabled:true, time:"12:00"})
    expect(schedule.mock.calls[0][0].notifications).toMatchObject([
      {title: "حان وقت أذكار الصباح", body: "اقرأ أذكار الصباح."},
      {title: "حان وقت أذكار المساء", body: "اقرأ أذكار المساء."},
      {title: "حان موعد وردك القرآني", body: "تابع وردك من حيث توقّفت."},
    ])
    const title = "تم تفعيل تذكير ختمة القرآن"
    const body = "سنذكّرك يوميًا الساعة ٧ صباحًا لقراءة وردك القرآني."
    await sendServerTestPush({ title, body, targetUrl: "/?view=khatma" })
    expect(schedule.mock.calls[1][0].notifications[0]).toMatchObject({title, body, extra: {url: "/?view=khatma"}})
  })

  it("shows the foreground notice without cancelling the tray notification", () => {
    const remove = vi.fn()
    addListener.mockReturnValue({ remove })
    const show = vi.fn()
    const stop = listenForDailyNotice(show)
    const [event, receive] = addListener.mock.calls[0]
    expect(event).toBe("localNotificationReceived")
    receive({ id: 701, title: "TEST · حان وقت أذكار الصباح" })
    receive({ id: 999, title: "other" })
    expect(show).toHaveBeenCalledOnce()
    expect(show).toHaveBeenCalledWith("حان وقت أذكار الصباح")
    expect(cancel).not.toHaveBeenCalled()
    stop?.()
    expect(remove).toHaveBeenCalledOnce()
  })

  it("does not contact Web Push for tests or sync", async () => {
    expect(await sendServerTestPush()).toBe(true)
    expect((await syncPushRemindersWithServer()).synced).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("removes only the native Mushaf download and preserves web paths", async () => {
    expect(optionalAsset("/books/a")).toBe("https://tmanina-test.pages.dev/books/a")
    await removeAndroidMushaf()
    expect(erase).toHaveBeenCalledWith(MUSHAF_CACHE_NAME)
    document.documentElement.dataset.pushEnv = "production"
    expect(optionalAsset("/books/a")).toBe("/books/a")
    await expect(removeAndroidMushaf()).rejects.toThrow()
    expect(erase).toHaveBeenCalledOnce()
  })
})
