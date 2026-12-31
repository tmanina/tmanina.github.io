import { beforeEach, describe, it, expect, vi } from "vitest"
import { act, render, screen, fireEvent } from "@testing-library/react"
import React from "react"
import { RadioProvider } from "@/contexts/radio-context"
import { LivePlayer } from "./live-player"

function mount(onBack?: () => void) {
  return render(<RadioProvider><LivePlayer onBack={onBack} /></RadioProvider>)
}

describe("LivePlayer", () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("probably")
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {})
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {})
  })

  it("uses the Makkah live playlist without claiming availability before playback", () => {
    mount()
    expect(screen.getByLabelText("المسجد الحرام")).toHaveAttribute("src", "https://win.holol.com/live/quran/playlist.m3u8")
    expect(screen.getByRole("link")).toHaveAttribute("href", "https://www.mp3quran.net/ar/live/3")
    expect(screen.getByRole("status")).toHaveTextContent("جارٍ الاتصال")
    expect(screen.queryByText(/24\/7/)).toBeNull()
  })

  it("releases the previous stream and keeps the selected channel on reload", () => {
    const { container } = mount()
    const old = screen.getByLabelText("المسجد الحرام")
    fireEvent.click(screen.getByRole("button", { name: "المدينة المنورة" }))
    expect(old).not.toHaveAttribute("src")
    const video = screen.getByLabelText("المسجد النبوي")
    expect(video).toHaveAttribute("src", "https://win.holol.com/live/sunnah/playlist.m3u8")
    expect(screen.getByRole("link")).toHaveAttribute("href", "https://www.mp3quran.net/ar/live/4")
    fireEvent.error(video)
    expect(screen.getByText("تعذّر تشغيل البث")).toBeVisible()
    fireEvent.click(screen.getByText("تحديث البث"))
    expect(screen.getByLabelText("المسجد النبوي")).not.toBe(video)
    expect(container.querySelectorAll("video")).toHaveLength(1)
    expect(screen.queryByText("تعذّر تشغيل البث")).toBeNull()
  })

  it("rejects a finished recording in the native player", () => {
    mount()
    const video = screen.getByLabelText("المسجد الحرام")
    Object.defineProperty(video, "duration", { value: 120 })
    fireEvent.canPlay(video)
    expect(video).not.toHaveAttribute("src")
    expect(screen.getByText("تعذّر تشغيل البث")).toBeVisible()
  })

  it("refuses a non-live playlist reported by HLS.js", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("")
    const destroy = vi.fn()
    vi.doMock("hls.js", () => ({
      default: class {
        static isSupported = () => true
        static Events = { LEVEL_LOADED: "level", ERROR: "error", MANIFEST_PARSED: "parsed" }
        destroy = destroy
        attachMedia = vi.fn()
        level?: (event: string, data: unknown) => void
        on(event: string, handler: (event: string, data: unknown) => void) {
          if (event === "level") this.level = handler
        }
        loadSource() { this.level?.("level", { details: { live: false } }) }
      },
    }))
    try {
      mount()
      expect(await screen.findByText("تعذّر تشغيل البث")).toBeVisible()
      expect(destroy).toHaveBeenCalledOnce()
    } finally {
      vi.doUnmock("hls.js")
    }
  })

  it("times out instead of leaving a permanent spinner", () => {
    vi.useFakeTimers()
    try {
      mount()
      act(() => { vi.advanceTimersByTime(30001) })
      expect(screen.getByText("تعذّر تشغيل البث")).toBeVisible()
    } finally {
      vi.useRealTimers()
    }
  })

  it("defaults to 720, switches to auto, and preserves auto on Madinah channel", () => {
    mount()
    expect(screen.getByLabelText("المسجد الحرام").getAttribute("src")).toBe("https://win.holol.com/live/quran/playlist.m3u8")
    expect(screen.getByLabelText("جودة البث")).toHaveValue("720")

    fireEvent.change(screen.getByLabelText("جودة البث"), { target: { value: "auto" } })
    expect(screen.getByLabelText("المسجد الحرام").getAttribute("src")).toBe("https://cdn-globecast.akamaized.net/live/eds/saudi_quran/hls_roku/index.m3u8")

    fireEvent.click(screen.getByRole("button", { name: "المدينة المنورة" }))
    expect(screen.getByLabelText("المسجد النبوي").getAttribute("src")).toBe("https://cdn-globecast.akamaized.net/live/eds/saudi_sunnah/hls_roku/index.m3u8")
    expect(screen.getByLabelText("جودة البث")).toHaveValue("auto")
  })

  it("switches between 256, 384, and back to 720 master stream", () => {
    mount()

    fireEvent.change(screen.getByLabelText("جودة البث"), { target: { value: "256" } })
    expect(screen.getByLabelText("المسجد الحرام").getAttribute("src")).toContain("saudi_quran-avc1_249984")

    const oldVideo = screen.getByLabelText("المسجد الحرام")
    fireEvent.change(screen.getByLabelText("جودة البث"), { target: { value: "384" } })
    const src384 = screen.getByLabelText("المسجد الحرام").getAttribute("src")
    expect(src384).toContain("saudi_quran-avc1_600000")
    expect(src384).not.toContain("saudi_quran-avc1_249984")
    expect(oldVideo).not.toHaveAttribute("src")

    fireEvent.change(screen.getByLabelText("جودة البث"), { target: { value: "720" } })
    expect(screen.getByLabelText("المسجد الحرام").getAttribute("src")).toBe("https://win.holol.com/live/quran/playlist.m3u8")
  })

  it("switches between primary and backup stream sources with a single click", () => {
    mount()
    expect(screen.getByLabelText("المسجد الحرام").getAttribute("src")).toBe("https://win.holol.com/live/quran/playlist.m3u8")

    // Switch from primary (720p) to backup source (Globecast)
    fireEvent.click(screen.getByRole("button", { name: "تغيير البث" }))
    expect(screen.getByLabelText("المسجد الحرام").getAttribute("src")).toBe("https://cdn-globecast.akamaized.net/live/eds/saudi_quran/hls_roku/index.m3u8")

    // Switch back to primary (720p)
    fireEvent.click(screen.getByRole("button", { name: "تغيير البث" }))
    expect(screen.getByLabelText("المسجد الحرام").getAttribute("src")).toBe("https://win.holol.com/live/quran/playlist.m3u8")
  })

  it("marks only the playing channel live and clears stale state on interruptions", () => {
    mount()
    const video = screen.getByLabelText("المسجد الحرام")
    fireEvent.canPlay(video)
    expect(screen.queryByText("يُعرض الآن")).toBeNull()
    fireEvent.playing(video)
    expect(screen.getByText("يُعرض الآن")).toBeVisible()
    fireEvent.waiting(video)
    expect(screen.queryByText("يُعرض الآن")).toBeNull()
    fireEvent.playing(video)
    fireEvent.pause(video)
    expect(screen.getByText("متوقف مؤقتًا")).toBeVisible()
    expect(screen.queryByText("مباشر")).toBeNull()
    fireEvent.playing(video)
    fireEvent.click(screen.getByRole("button", { name: "المدينة المنورة" }))
    fireEvent.playing(video)
    expect(screen.queryByText("يُعرض الآن")).toBeNull()
    const next = screen.getByLabelText("المسجد النبوي")
    fireEvent.playing(next)
    expect(screen.getByRole("button", { name: "المدينة المنورة" })).toHaveTextContent("يُعرض الآن")
    fireEvent.error(next)
    expect(screen.queryByText("يُعرض الآن")).toBeNull()
  })

  it("shows the selected server and restores the previous backup rendition", () => {
    mount()
    fireEvent.change(screen.getByLabelText("جودة البث"), { target: { value: "256" } })
    expect(screen.getByText("الخادم الاحتياطي")).toBeVisible()
    fireEvent.click(screen.getByText("الخادم الاحتياطي"))
    expect(screen.getByLabelText("جودة البث")).toHaveValue("720")
    fireEvent.error(screen.getByLabelText("المسجد الحرام"))
    fireEvent.click(screen.getByText("جرّب الخادم الاحتياطي"))
    expect(screen.getByLabelText("جودة البث")).toHaveValue("256")
  })

  it("returns to the library", () => {
    const back = vi.fn()
    mount(back)
    fireEvent.click(screen.getByText("العودة إلى المكتبة"))
    expect(back).toHaveBeenCalledTimes(1)
  })
})
