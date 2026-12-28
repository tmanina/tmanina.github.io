import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { InterfaceUpdateCard, InterfaceUpdates, updateKind } from "./interface-updates"
import { dhikrFeedback } from "@/lib/dhikr-feedback"

const current = { ui: 1700, apk: 17, failed: 0, pending: 0, progress: -1 }
const release = { ui: 1701, minimum: 17, apk: 17, size: 2048, notes: "تحديث تجريبي" }

function setup() {
  const api = {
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

  it("uses native feedback and respects the vibration setting", () => {
    const api = setup()
    dhikrFeedback(true, 90)
    localStorage.setItem("vibrationEnabled", "false")
    dhikrFeedback(false, 28)
    expect(api.tap).toHaveBeenCalledTimes(1)
    expect(api.tap).toHaveBeenCalledWith({ goal: true })
  })
})
