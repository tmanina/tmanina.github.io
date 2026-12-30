import { renderHook } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { afterClosingStep, returnToList, useAndroidBack, useBackStep } from "./use-back-step"

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.pushEnv
})

it("handles the front layer first and minimizes only at the root", () => {
  document.documentElement.dataset.pushEnv = "testing"
  let back!: (event: { canGoBack: boolean }) => void
  const minimizeApp = vi.fn()
  const App = { minimizeApp, addListener: vi.fn(async (_, listener) => {
    back = listener
    return { remove: vi.fn() }
  }) }
  vi.stubGlobal("Capacitor", { getPlatform: () => "android", Plugins: { App } })
  const page = vi.fn(), menu = vi.fn(), previous = vi.spyOn(history, "back").mockImplementation(() => {})
  const hook = renderHook(({ level }) => {
    useAndroidBack()
    useBackStep(level > 1, menu, 30)
    useBackStep(level > 0, page)
  }, { initialProps: { level: 2 } })
  back({ canGoBack: true })
  expect(menu).toHaveBeenCalledOnce()
  expect(page).not.toHaveBeenCalled()
  hook.rerender({ level: 1 })
  back({ canGoBack: true })
  expect(page).toHaveBeenCalledOnce()
  expect(previous).not.toHaveBeenCalled()
  hook.rerender({ level: 0 })
  back({ canGoBack: true })
  expect(previous).toHaveBeenCalledOnce()
  back({ canGoBack: false })
  expect(minimizeApp).toHaveBeenCalledOnce()
  hook.unmount()
})

it("reuses a parent list entry and replaces a deep link otherwise", () => {
  const previous = vi.spyOn(history, "back").mockImplementation(() => {})
  const replace = vi.fn()
  vi.stubGlobal("navigation", { currentEntry: { index: 1 }, entries: () => [
    { url: new URL("?view=media", location.href).href },
  ] })
  returnToList("media", { replace })
  expect(previous).toHaveBeenCalledOnce()
  expect(replace).not.toHaveBeenCalled()
  returnToList("adhkar-list", { replace })
  expect(replace).toHaveBeenCalledWith("?view=adhkar-list")
})

it("waits for browser overlay cleanup before following an assistant result", async () => {
  const hook = renderHook(() => useBackStep(true, () => {}))
  await Promise.resolve()
  const navigate = vi.fn()
  afterClosingStep(navigate)
  expect(navigate).not.toHaveBeenCalled()
  hook.unmount()
  await vi.waitFor(() => expect(navigate).toHaveBeenCalledOnce())
  afterClosingStep(navigate)
  expect(navigate).toHaveBeenCalledTimes(2)
})
