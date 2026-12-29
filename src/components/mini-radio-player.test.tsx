import * as React from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RadioProvider, useRadioContext } from "@/contexts/radio-context"
import { MiniRadioPlayer } from "./mini-radio-player"

function renderPlayer() {
    const view = render(<RadioProvider><MiniRadioPlayer /></RadioProvider>)
    const audio = view.container.querySelector("audio")
    if (!audio) throw new Error("Audio element missing")
    return audio
}

function OtherRadio() {
    const { setActiveRadio } = useRadioContext()
    return <button onClick={() => setActiveRadio(12345, true)}>other radio</button>
}

async function startRadio() {
    fireEvent.click(screen.getByRole("button", { name: "تشغيل الراديو" }))
    await act(async () => { await Promise.resolve() })
}

describe("MiniRadioPlayer reconnects live streams", () => {
    let play: ReturnType<typeof vi.spyOn>

    beforeEach(() => {
        vi.useFakeTimers()
        play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined)
        vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {})
        vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {})
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it("opens the calendar from either date without interrupting the station", async () => {
        const openCalendar = vi.fn()
        render(<RadioProvider><MiniRadioPlayer openCalendar={openCalendar} /></RadioProvider>)
        await startRadio()
        const button = screen.getByRole("button", { name: "فتح التقويم" })
        fireEvent.click(button.firstElementChild!.firstElementChild!)
        fireEvent.click(button.firstElementChild!.lastElementChild!)
        expect(openCalendar).toHaveBeenCalledTimes(2)
        expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled()
    })

    it("reopens a live station when its connection ends", async () => {
        const audio = renderPlayer()
        await startRadio()
        expect(play).toHaveBeenCalledTimes(1)

        fireEvent.ended(audio)
        await act(async () => { await vi.advanceTimersByTimeAsync(2000) })

        expect(play).toHaveBeenCalledTimes(2)
        expect(audio.src).toBe("https://stream.zeno.fm/ru2hqnplhk7uv")
    })

    it("waits for a real stall and cancels recovery when playback resumes", async () => {
        const audio = renderPlayer()
        await startRadio()

        fireEvent.waiting(audio)
        await act(async () => { await vi.advanceTimersByTimeAsync(10000) })
        fireEvent.playing(audio)
        await act(async () => { await vi.advanceTimersByTimeAsync(10000) })
        expect(play).toHaveBeenCalledTimes(1)

        fireEvent.stalled(audio)
        await act(async () => { await vi.advanceTimersByTimeAsync(17000) })
        expect(play).toHaveBeenCalledTimes(2)
    })

    it("recovers from an unexpected browser pause", async () => {
        const audio = renderPlayer()
        await startRadio()

        fireEvent.pause(audio)
        expect(screen.getByRole("button", { name: "إيقاف الراديو" })).toBeInTheDocument()
        await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
        expect(play).toHaveBeenCalledTimes(2)
    })

    it("does not restart after the listener pauses or changes stations", async () => {
        const audio = renderPlayer()
        await startRadio()

        fireEvent.ended(audio)
        fireEvent.click(screen.getByRole("button", { name: "إيقاف الراديو" }))
        await act(async () => { await vi.advanceTimersByTimeAsync(12000) })
        expect(play).toHaveBeenCalledTimes(1)

        fireEvent.click(screen.getByRole("button", { name: "تشغيل الراديو" }))
        await act(async () => { await Promise.resolve() })
        fireEvent.ended(audio)
        fireEvent.click(screen.getByRole("button", { name: "المنشاوي" }))
        fireEvent.pause(audio)
        await act(async () => { await vi.advanceTimersByTimeAsync(12000) })
        expect(play).toHaveBeenCalledTimes(3)
        expect(audio.src).toBe("https://radio.alhuwayni.com/listen/alminshawi/radio.mp3")
    })

    it("cancels recovery when another radio takes over", async () => {
        const view = render(
            <RadioProvider>
                <MiniRadioPlayer />
                <OtherRadio />
            </RadioProvider>,
        )
        const audio = view.container.querySelector("audio")
        if (!audio) throw new Error("Audio element missing")
        await startRadio()

        fireEvent.ended(audio)
        fireEvent.click(screen.getByRole("button", { name: "other radio" }))
        await act(async () => { await vi.advanceTimersByTimeAsync(12000) })
        expect(play).toHaveBeenCalledTimes(1)
    })

    it("asks for another tap when the browser blocks playback", async () => {
        play.mockRejectedValueOnce(new DOMException("blocked", "NotAllowedError"))
        renderPlayer()
        await startRadio()

        expect(screen.getByText("اضغط للتشغيل مجددًا")).toBeInTheDocument()
        await act(async () => { await vi.advanceTimersByTimeAsync(12000) })
        expect(play).toHaveBeenCalledTimes(1)

        await startRadio()
        expect(play).toHaveBeenCalledTimes(2)
    })

    it("stops retrying after repeated connection failures", async () => {
        play.mockRejectedValue(new Error("network"))
        renderPlayer()
        await startRadio()

        await act(async () => { await vi.advanceTimersByTimeAsync(40000) })
        expect(play).toHaveBeenCalledTimes(6)
        expect(screen.getByText("تعذر إعادة الاتصال بالراديو، اضغط للتشغيل مجددًا")).toBeInTheDocument()
        expect(screen.getByRole("button", { name: "تشغيل الراديو" })).toBeInTheDocument()
    })

    it("lets the lock screen pause cancel a pending reconnect", async () => {
        const audio = renderPlayer()
        await startRadio()
        fireEvent.ended(audio)

        const calls = vi.mocked(navigator.mediaSession.setActionHandler).mock.calls
        const pause = [...calls].reverse().find(([action, handler]) => action === "pause" && handler)?.[1]
        expect(pause).toBeTypeOf("function")
        act(() => { pause?.({ action: "pause" }) })

        await act(async () => { await vi.advanceTimersByTimeAsync(12000) })
        expect(play).toHaveBeenCalledTimes(1)
        expect(screen.getByRole("button", { name: "تشغيل الراديو" })).toBeInTheDocument()
    })
})

describe("Android session recovery", () => {
    afterEach(() => {
        delete document.documentElement.dataset.pushEnv
        vi.unstubAllGlobals()
    })

    function bridge() {
        document.documentElement.dataset.pushEnv = "testing"
        type State = import("@/lib/android-audio").ListeningState
        const listeners = new Set<(state: State) => void>()
        const control = vi.fn(async (_options: Record<string, unknown>) => {})
        const addListener = (_event: string, cb: (state: State) => void) => {
            listeners.add(cb)
            return { remove: () => listeners.delete(cb) }
        }
        vi.stubGlobal("Capacitor", {getPlatform: () => "android", Plugins: {Listening: {control, addListener}}})
        const report = (state: Partial<State>) => act(() => listeners.forEach(cb => cb({
            owner: "way2:123", title: "سورة النبأ", artist: "عبد الرحمن مسعد",
            playing: false, loading: false, ended: false, error: false,
            duration: 80000, position: 3000, ...state,
        })))
        return { report, control }
    }

    it("reconnects after a call without starting another player and controls the same session", () => {
        const { report, control } = bridge()
        render(<RadioProvider><MiniRadioPlayer hideWhenIdle /></RadioProvider>)
        fireEvent(document, new Event("visibilitychange"))
        expect(control).toHaveBeenLastCalledWith({action: "status"})
        report({})
        expect(screen.getByText("متوقف مؤقتًا")).toBeVisible()
        expect(screen.getByText("Way2Quran")).toBeVisible()
        fireEvent.click(screen.getByLabelText("استئناف الصوت"))
        expect(control).toHaveBeenLastCalledWith({action: "resume", owner: "way2:123"})
        report({playing:true})
        fireEvent.click(screen.getByLabelText("رجوع عشر ثوانٍ"))
        expect(control).toHaveBeenLastCalledWith({action:"seek", owner:"way2:123", position:0})
        fireEvent.click(screen.getByLabelText("تصغير المشغّل"))
        fireEvent.click(screen.getByLabelText("إغلاق التلاوة"))
        expect(control).toHaveBeenLastCalledWith({action:"stop", owner:"way2:123"})
        report({owner:""})
        expect(screen.queryByText("سورة النبأ")).toBeNull()
    })

    it("keeps the quick station controls for its own live session and suppresses duplicate controls", async () => {
        const { report, control } = bridge()
        render(<RadioProvider><MiniRadioPlayer /></RadioProvider>)
        await startRadio()
        const owner = String(control.mock.calls.find(([c]) => c.action === "play")![0].owner)
        report({ owner, playing:true, live:true })
        expect(screen.getByText("المنشاوي")).toBeVisible()
        expect(screen.getAllByLabelText("المشغّل الحالي")).toHaveLength(1)
        report({owner:"old-live", live:true, title:"إذاعة"})
        expect(screen.queryByText("المنشاوي")).toBeNull()
        expect(screen.queryByLabelText("موضع التشغيل")).toBeNull()
        expect(screen.queryByText("Way2Quran")).toBeNull()
    })

})

describe("quick radio sleep timer", () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined)
        vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {})
        vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {})
    })
    afterEach(() => { vi.useRealTimers() })

    it("keeps a custom deadline across stations and cancels pending reconnects", async () => {
        const audio = renderPlayer()
        await startRadio()
        fireEvent.click(screen.getByLabelText("مؤقت الإذاعة السريعة"))
        fireEvent.change(screen.getByLabelText("مدة المؤقت بالدقائق"), { target: { value: "1" } })
        fireEvent.click(screen.getByText("تأكيد"))
        await act(async () => { await vi.advanceTimersByTimeAsync(59000) })
        fireEvent.click(screen.getByText("المنشاوي"))
        await act(async () => { await Promise.resolve() })
        fireEvent.ended(audio)
        await act(async () => { await vi.advanceTimersByTimeAsync(4000) })
        expect(audio.play).toHaveBeenCalledTimes(2)
        expect(screen.getByLabelText("تشغيل الراديو")).toBeVisible()
        expect(screen.getByText("توقّف البث لانتهاء المؤقّت")).toBeVisible()
    })

    it("can cancel without pausing playback", async () => {
        const audio = renderPlayer()
        await startRadio()
        fireEvent.click(screen.getByLabelText("مؤقت الإذاعة السريعة"))
        fireEvent.click(screen.getByLabelText("5 دقيقة"))
        expect(screen.getByText("5:00")).toBeVisible()
        fireEvent.click(screen.getByLabelText("مؤقت الإذاعة السريعة"))
        fireEvent.click(screen.getByText("إلغاء المؤقّت"))
        await act(async () => { await vi.advanceTimersByTimeAsync(301000) })
        expect(audio.pause).not.toHaveBeenCalled()
    })
})
