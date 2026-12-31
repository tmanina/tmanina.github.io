import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { InterfaceUpdateCard, InterfaceUpdates, UpdateDot, needsUpdateCheck, updateKind } from "./interface-updates"
import { dhikrFeedback } from "@/lib/dhikr-feedback"

const current = { ui: 1700, apk: 17, failed: 0, pending: 0, progress: -1 }
const release = { ui: 1701, minimum: 17, apk: 17, size: 2048, notes: "تحديث تجريبي" }

function setup() {
  const api = {
    restart: vi.fn().mockResolvedValue(undefined),
    openApk: vi.fn().mockResolvedValue(undefined),
    ready: vi.fn().mockResolvedValue(current),
    check: vi.fn().mockResolvedValue(release),
    download: vi.fn().mockResolvedValue({ ...current, pending: 1701 }),
    tap: vi.fn().mockResolvedValue(undefined),
  }
  document.documentElement.dataset.pushEnv = "testing"
  vi.stubGlobal("Capacitor", {
    getPlatform: () => "android",
    Plugins: { InterfaceUpdates: api, DhikrFeedback: api },
  })
  return api
}
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.pushEnv
  localStorage.clear()
})

describe("Android TEST", () => {
  it("distinguishes native, failed, pending and compatible releases", () => {
    expect(updateKind(current, release)).toBe("interface")
    expect(updateKind(current, { ...release, ui: 1699 })).toBe("current")
    expect(updateKind(current, { ...release, minimum: 18, apk: 18 })).toBe("apk")
    expect(updateKind({ ...current, failed: 1701 }, release)).toBe("failed")
    expect(updateKind({ ...current, pending: 1701 }, release)).toBe("pending")
  })

  it("automatically stages a compatible release and waits for the next launch", async () => {
    const api = setup()
    localStorage.setItem("test-interface-auto-v1", "on")
    render(
      <InterfaceUpdates>
        <InterfaceUpdateCard />
      </InterfaceUpdates>,
    )
    fireEvent.click(await screen.findByRole("button", { name: "تحديثات التطبيق" }))
    await screen.findByText(/جاهزة للتشغيل التالي/)
    expect(api.download).toHaveBeenCalledWith({ ui: 1701 })
  })

  it("honours manual mode, throttles background checks and allows retrying offline", async () => {
    const api = setup()
    localStorage.setItem("test-interface-auto-v1", "off")
    localStorage.setItem("test-interface-check-v1", String(Date.now()))
    render(
      <InterfaceUpdates>
        <InterfaceUpdateCard />
      </InterfaceUpdates>,
    )
    fireEvent.click(await screen.findByRole("button", { name: "تحديثات التطبيق" }))
    const check = await screen.findByText("التحقق من التحديثات")
    expect(api.check).not.toHaveBeenCalled()
    api.check.mockRejectedValueOnce(new Error("offline"))
    fireEvent.click(check)
    await screen.findByText(/تعذّر التحقق/)
    fireEvent.click(check)
    const download = await screen.findByText(/تحديث الآن/)
    expect(api.download).not.toHaveBeenCalled()
    fireEvent.click(download)
    await screen.findByText(/جاهزة للتشغيل التالي/)
  })

  it("checks again on a new local day even if less than 24 hours elapsed", () => {
    const evening = new Date(2026, 11, 31, 23, 55).getTime()
    expect(needsUpdateCheck(evening, new Date(2026, 11, 31, 23, 59))).toBe(false)
    expect(needsUpdateCheck(evening, new Date(2027, 0, 1, 0, 1))).toBe(true)
  })

  it("checks on resume after an hour and remembers a deferral for this release only", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    const start = new Date(2026, 11, 31, 10).getTime()
    vi.setSystemTime(start)
    const api = setup()
    api.ready.mockResolvedValue({ ...current, apk: 28, ui: 2800 })
    api.check.mockResolvedValueOnce({ ...release, apk: 28, ui: 2800 })
    api.check.mockResolvedValue({ ...release, apk: 29, ui: 2900 })
    const view = <InterfaceUpdates><InterfaceUpdateCard /><UpdateDot /></InterfaceUpdates>
    const first = render(view)
    await screen.findByText("28.00")
    async function resume(minutes: number) {
      vi.setSystemTime(start + minutes * 60_000)
      await act(async () => { fireEvent(document, new Event("visibilitychange")) })
    }
    await resume(59)
    expect(api.check).toHaveBeenCalledTimes(1)
    await resume(60)
    fireEvent.click(await screen.findByText("لاحقًا"))
    expect(api.check).toHaveBeenCalledTimes(2)
    first.unmount()
    render(view)
    await screen.findByRole("status")
    await resume(120)
    expect(api.check).toHaveBeenCalledTimes(3)
    expect(screen.queryByRole("dialog")).toBeNull()
    api.check.mockResolvedValue({ ...release, apk: 30, ui: 3000 })
    await resume(180)
    await screen.findByText("APK · 30")
    expect(api.openApk).not.toHaveBeenCalled()
  })

  it("defers until tomorrow, keeps the menu available and prompts on resume", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(2026, 11, 27, 22))
    const api = setup()
    const view = (
      <InterfaceUpdates>
        <InterfaceUpdateCard />
      </InterfaceUpdates>
    )
    const first = render(view)
    fireEvent.click(await screen.findByRole("button", { name: "لاحقًا" }))
    expect(api.download).not.toHaveBeenCalled()
    first.unmount()
    render(view)
    await screen.findByText("يوجد تحديث متاح")
    expect(api.check).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole("dialog")).toBeNull()
    vi.setSystemTime(new Date(2026, 11, 28, 7))
    fireEvent(document, new Event("visibilitychange"))
    fireEvent(document, new Event("visibilitychange"))
    fireEvent.click(await screen.findByRole("button", { name: "تحديث الآن" }))
    expect(api.check).toHaveBeenCalledTimes(2)
    expect(api.download).toHaveBeenCalledWith({ ui: 1701 })
    await screen.findByText(/جاهزة للتشغيل التالي/)
  })

  it("waits for the opening dialog and opens APK in the browser only on demand", async () => {
    const api = setup()
    localStorage.setItem("test-interface-auto-v1", "on")
    api.check.mockResolvedValue({ ...release, apk: 18, minimum: 18, ui: 1800, size: 0 })
    const blocker = document.createElement("dialog")
    blocker.setAttribute("open", "")
    document.body.appendChild(blocker)
    try {
      await act(async () => {
        render(
          <InterfaceUpdates>
            <InterfaceUpdateCard />
          </InterfaceUpdates>,
        )
      })
      expect(screen.queryByText("تحديث الآن")).toBeNull()
    } finally {
      blocker.remove()
    }
    const button = await screen.findByText("تحديث الآن")
    expect(screen.getByText("تحديث جديد لطمأنينة")).toBeTruthy()
    expect(screen.getByText(/يتطلّب هذا التحديث تنزيل ملف APK/)).toBeTruthy()
    expect(api.openApk).not.toHaveBeenCalled()
    fireEvent.click(button)
    await screen.findByText("أكمل التثبيت من التنزيلات")
    expect(api.openApk).toHaveBeenCalledTimes(1)
    expect(api.download).not.toHaveBeenCalled()
  })

  it("retries if closed behind the reflection, but only presents once even after a forced close", async () => {
    const api = setup()
    api.check.mockResolvedValue({ ...release, apk: 18, minimum: 18 })
    const view = <InterfaceUpdates><InterfaceUpdateCard /></InterfaceUpdates>
    const blocked = render(<><dialog open />{view}</>)
    await screen.findByText("تحديث التطبيق متاح")
    blocked.unmount()
    const shown = render(<><dialog role="dialog" />{view}</>)
    await screen.findByText("تحديث الآن")
    shown.unmount()
    render(view)
    await screen.findByText("يوجد تحديث متاح")
    expect(api.check).toHaveBeenCalledTimes(2)
    expect(api.openApk).not.toHaveBeenCalled()
  })

  it("keeps the daily prompt available after an offline check", async () => {
    const api = setup()
    api.check.mockRejectedValueOnce(new Error("offline"))
    render(
      <InterfaceUpdates>
        <InterfaceUpdateCard />
      </InterfaceUpdates>,
    )
    await screen.findByText("تعذّر التحديث")
    expect(localStorage.getItem("test-interface-check-v1")).toBeNull()
    fireEvent(window, new Event("online"))
    await screen.findByText("يوجد تحديث جديد")
  })

  function setup18() {
    const api = setup()
    const installed = { ...current, apk: 18, ui: 1800 }
    api.ready.mockResolvedValue(installed)
    api.check.mockResolvedValue({ ...release, apk: 18, minimum: 18, ui: 1801 })
    api.download.mockResolvedValue({ ...installed, pending: 1801 })
    return api
  }

  it("checks after an APK upgrade and stages by default without forcing restart", async () => {
    localStorage.setItem("test-interface-check-v1", String(Date.now()))
    const api = setup18()
    render(<InterfaceUpdates><InterfaceUpdateCard /></InterfaceUpdates>)
    await screen.findByText("تحديث تجريبي")
    expect(screen.getByText(/18\.01/)).toBeTruthy()
    fireEvent.click(await screen.findByRole("button", { name: "لاحقًا" }))
    expect(api.download).toHaveBeenCalledWith({ ui: 1801 })
    expect(api.restart).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole("button", { name: "تحديثات التطبيق" }))
    const restart = await screen.findByRole("button", { name: "إعادة التشغيل الآن" })
    await act(async () => { fireEvent.click(restart) })
    expect(api.restart).toHaveBeenCalledTimes(1)
  })

  it("does not automatically retry a failed download on every launch", async () => {
    const api = setup18()
    api.download.mockRejectedValueOnce(new Error("space"))
    const view = <InterfaceUpdates><InterfaceUpdateCard /></InterfaceUpdates>
    const first = render(view)
    await screen.findByText("تعذّر التحديث")
    first.unmount()
    render(view)
    await screen.findByText("يوجد تحديث متاح")
    expect(api.download).toHaveBeenCalledTimes(1)
  })

  it("keeps manual mode on upgrade and gives a fallback if restart fails", async () => {
    localStorage.setItem("test-interface-auto-v1", "off")
    const api = setup18()
    api.restart.mockRejectedValueOnce(new Error("unavailable"))
    render(<InterfaceUpdates><InterfaceUpdateCard /></InterfaceUpdates>)
    const button = await screen.findByRole("button", { name: "تحديث الآن" })
    expect(api.download).not.toHaveBeenCalled()
    fireEvent.click(button)
    fireEvent.click(await screen.findByRole("button", { name: "إعادة التشغيل الآن" }))
    await screen.findByText(/تعذّرت إعادة التشغيل/)
    expect(api.download).toHaveBeenCalledTimes(1)
  })

  it("uses native feedback and respects the vibration setting", () => {
    const api = setup()
    dhikrFeedback(true, 90)
    localStorage.setItem("vibrationEnabled", "false")
    dhikrFeedback(false, 28)
    expect(api.tap).toHaveBeenCalledTimes(1)
    expect(api.tap).toHaveBeenCalledWith({ goal: true })
  })
})
