import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { sendServerTestPush, syncPushRemindersWithServer } from "./web-push"
import testPush from "../../workers/tmanina-push-test/public.json"

const url = "https://tmanina-push-test.cheer-icky-runner.workers.dev"
const send = vi.fn()
const getSubscription = vi.fn()
const subscribe = vi.fn()
const fresh = {
  options: { applicationServerKey: Uint8Array.from(atob(testPush.publicKey.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)).buffer },
  endpoint: "https://example.invalid/new",
  toJSON: () => ({ endpoint: "https://example.invalid/new" }),
}

describe("TEST web push", () => {
  beforeEach(() => {
    document.documentElement.dataset.pushEnv = "testing"
    vi.stubGlobal("window", { location: { origin: "https://tmanina-test.pages.dev" }, PushManager: class {}, atob, localStorage })
    vi.stubGlobal("Notification", { permission: "granted" })
    vi.stubGlobal("navigator", { serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription, subscribe } }) } })
    vi.stubGlobal("fetch", send.mockResolvedValue({ ok: true }))
    getSubscription.mockResolvedValue(fresh)
    subscribe.mockResolvedValue(fresh)
  })
  afterEach(() => {
    delete document.documentElement.dataset.pushEnv
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })
  it("routes all three actions to TEST only", async () => {
    await syncPushRemindersWithServer()
    localStorage.setItem("adhkar_reminder_settings", JSON.stringify({ enabled: true }))
    await syncPushRemindersWithServer()
    await sendServerTestPush()
    expect(send.mock.calls.map(([path]) => path)).toEqual([url + "/unsubscribe", url + "/subscribe", url + "/test"])
  })
  it("releases a stalled subscription and allows retry", async () => {
    vi.useFakeTimers()
    try {
      getSubscription.mockReturnValueOnce(new Promise(() => {}))
      const first = sendServerTestPush()
      await vi.advanceTimersByTimeAsync(10001)
      expect(await first).toBe(false)
      expect(await sendServerTestPush()).toBe(true)
      expect(send).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })
  it("blocks mismatched builds before opening a subscription", async () => {
    document.documentElement.dataset.pushEnv = "production"
    await syncPushRemindersWithServer()
    await sendServerTestPush()
    expect(getSubscription).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
  })
  it("replaces an old key on TEST without sending its endpoint to either server", async () => {
    const unsubscribe = vi.fn().mockResolvedValue(true)
    getSubscription.mockResolvedValue({ options: { applicationServerKey: new ArrayBuffer(1) }, unsubscribe })
    await sendServerTestPush()
    expect(unsubscribe).toHaveBeenCalledOnce()
    expect(subscribe).toHaveBeenCalledOnce()
    expect(send).toHaveBeenCalledOnce()
    expect(JSON.parse(send.mock.calls[0][1].body).subscription).toEqual(fresh.toJSON())
  })
})
