import { afterEach, expect, it, vi } from "vitest"
import { connectWidgets, homeWidgets } from "./home-widgets"
import { syncNativeAlarms } from "./test-reminders"
import { KHATMA_EVENT } from "./khatma"

afterEach(() => {
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.pushEnv
})

it("keeps widgets out of web builds and older TEST installations", () => {
  expect(homeWidgets()).toBeUndefined()
  document.documentElement.dataset.pushEnv = "testing"
  vi.stubGlobal("Capacitor", { getPlatform: () => "android", Plugins: {} })
  expect(homeWidgets()).toBeUndefined()
})

it("supplies a complete independent prayer calendar even with adhan disabled", async () => {
  const schedule = vi.fn().mockResolvedValue(undefined)
  const update = vi.fn()
  document.documentElement.dataset.pushEnv = "testing"
  vi.stubGlobal("Capacitor", { getPlatform: () => "android", Plugins: { HomeWidgets: { schedule }, PrayerAlarms: { update } } })
  await syncNativeAlarms()
  const { times, zone } = schedule.mock.calls[0][0]
  expect(zone).toBe("Africa/Cairo")
  expect(times).toHaveLength(370 * 5)
  expect(times.slice(0, 5).map((value: number) => value % 10)).toEqual([0, 1, 2, 3, 4])
  expect(update.mock.calls[0][0].times).toEqual([])
})

it("routes all widget taps and cleans up progress listeners", async () => {
  const progress = vi.fn().mockResolvedValue(undefined)
  const remove = vi.fn()
  const addListener = vi.fn().mockResolvedValue({ remove })
  document.documentElement.dataset.pushEnv = "testing"
  vi.stubGlobal("Capacitor", { getPlatform: () => "android", Plugins: { HomeWidgets: { progress, addListener } } })
  const navigate = vi.fn()
  const stop = connectWidgets(navigate)
  for (const target of [0, 1, 2, 3, 4]) addListener.mock.calls[0][1]({ target })
  expect(navigate.mock.calls).toEqual([["prayer-times"], ["adhkar-list","morning"], ["adhkar-list","evening"], ["khatma"]])
  await vi.waitFor(() => expect(progress).toHaveBeenCalledOnce())
  window.dispatchEvent(new Event(KHATMA_EVENT))
  stop?.()
  window.dispatchEvent(new Event(KHATMA_EVENT))
  expect(progress).toHaveBeenCalledTimes(2)
  await vi.waitFor(() => expect(remove).toHaveBeenCalledOnce())
})
