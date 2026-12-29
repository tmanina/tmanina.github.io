import { renderHook, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { useMushafWakeLock } from "./use-mushaf-wake-lock"

const original = Object.getOwnPropertyDescriptor(navigator, "wakeLock")
function provide(request?: () => Promise<unknown>) {
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: request && { request } })
}
function sentinel() {
  return { released: false, release: vi.fn().mockResolvedValue(undefined) }
}

afterEach(() => {
  if (original) Object.defineProperty(navigator, "wakeLock", original)
  else Reflect.deleteProperty(navigator, "wakeLock")
  vi.restoreAllMocks()
})

it("holds one screen lock across rerenders and releases it when hidden or closed", async () => {
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible")
  const first = sentinel(), second = sentinel()
  const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second)
  provide(request)
  const { rerender, unmount } = renderHook(useMushafWakeLock)
  await waitFor(() => expect(request).toHaveBeenCalledWith("screen"))
  rerender()
  window.dispatchEvent(new Event("pageshow"))
  expect(request).toHaveBeenCalledTimes(1)
  visibility.mockReturnValue("hidden")
  document.dispatchEvent(new Event("visibilitychange"))
  expect(first.release).toHaveBeenCalledOnce()
  visibility.mockReturnValue("visible")
  document.dispatchEvent(new Event("visibilitychange"))
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2))
  unmount()
  expect(second.release).toHaveBeenCalledOnce()
  window.dispatchEvent(new Event("pageshow"))
  expect(request).toHaveBeenCalledTimes(2)
})

it("releases a late request if the reader has already closed", async () => {
  const lock = sentinel()
  provide(() => Promise.resolve(lock))
  const { unmount } = renderHook(useMushafWakeLock)
  unmount()
  await waitFor(() => expect(lock.release).toHaveBeenCalledOnce())
})

it("keeps reading available after denial and retries on return", async () => {
  const lock = sentinel()
  const request = vi.fn().mockRejectedValueOnce(new Error("denied")).mockResolvedValueOnce(lock)
  provide(request)
  const { unmount } = renderHook(useMushafWakeLock)
  await waitFor(() => expect(request).toHaveBeenCalledOnce())
  window.dispatchEvent(new Event("pagehide"))
  window.dispatchEvent(new Event("pageshow"))
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2))
  unmount()
  expect(lock.release).toHaveBeenCalledOnce()
})

it("does not require a wake lock API on older devices", () => {
  provide()
  const { unmount } = renderHook(useMushafWakeLock)
  unmount()
})
